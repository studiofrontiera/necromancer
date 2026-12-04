// Record the ORIGINAL behaviour: compile each COBOL sample with GnuCOBOL and save its output
// for every input case. These golden files are the proof the resurrected code is checked against.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "necro-"));
const version = execFileSync("cobc", ["--version"]).toString().split("\n")[0];
const run = (src: string, inputs: string[][]) => {
  const exe = join(dir, src.replace(/\W/g, "_"));
  execFileSync("cobc", ["-x", "-o", exe, src], { stdio: ["ignore", "ignore", "ignore"] });
  return inputs.map((input) => ({ input, output: execFileSync(exe, { input: input.join("\n") + "\n" }).toString().replace(/\n$/, "").split("\n") }));
};
const cases = JSON.parse(readFileSync("samples/cases.json", "utf8")) as Record<string, string[][]>;
const golden: Record<string, unknown> = { compiler: version, recordedAt: new Date().toISOString(), programs: {} };
for (const [name, inputs] of Object.entries(cases)) (golden.programs as any)[name] = run(`samples/${name}.cbl`, inputs);
(golden.programs as any).torture = run("test/fixtures/torture.cbl", [["23", "B"], ["5", "F"], ["120", "Z"]]);
writeFileSync("samples/golden.json", JSON.stringify(golden, null, 1) + "\n");
console.log("recorded", Object.keys(golden.programs as object).length, "programs with", version);
