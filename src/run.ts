// Run resurrected JavaScript with the runtime injected (browser and Node).
import * as R from "./runtime.js";

export type RunResult = { out: string[]; error?: string; ms: number };

export function runResurrected(js: string, entry: string, input: string[], maxMs = 2000): RunResult {
  const names = Object.keys(R).filter((k) => k !== "default");
  const t0 = performance.now();
  try {
    const guard = `const __t0 = Date.now();\n`;
    const body = guard + js.replace(/while \(/g, "while (__tick() && ").replace(/for \(([^;]*); /g, "for ($1; __tick() && ") + `\nreturn ${entry}(input);`;
    const tick = () => { if (performance.now() - t0 > maxMs) throw new Error(`stopped after ${maxMs} ms (endless loop?)`); return true; };
    const fn = new Function(...names, "__tick", "input", body);
    const out = fn(...names.map((n) => (R as any)[n]), tick, input) as string[];
    return { out, ms: performance.now() - t0 };
  } catch (e: any) {
    return { out: [], error: e?.message ?? String(e), ms: performance.now() - t0 };
  }
}
