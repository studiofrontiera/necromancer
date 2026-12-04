// Skeleton: the program's call graph, data usage, and its business rules in plain words,
// plus a Kiro-style spec. Deterministic, no AI needed, every rule points to its source line.
import type { Cond, Expr, Program, Stmt, DataItem } from "./cobol.js";

export type Node = { id: string; stmts: number; reads: string[]; writes: string[]; entry: boolean; line: number };
export type Edge = { from: string; to: string; kind: "call" | "loop" | "jump"; label: string };
export type Rule = { when: string[]; then: string; line: number; constants: string[]; para: string };
export type Skeleton = {
  stats: { lines: number; paragraphs: number; fields: number; statements: number; rules: number; decisions: number; loops: number };
  nodes: Node[]; edges: Edge[]; rules: Rule[];
  inputs: { name: string; human: string; type: string }[];
  outputs: string[];
  constants: { value: string; uses: number }[];
  spec: string;
};

export const human = (n: string) => n.replace(/^(WS|W|E|WK|L|LS)-/, "").toLowerCase().replace(/-/g, " ");

export function describePic(d: DataItem): string {
  const p = d.pic;
  if (!p) return "group";
  if (p.kind === "X") return `text, ${p.len} chars`;
  if (p.kind === "9") {
    const ints = p.digits - p.scale;
    const max = (ints ? "9".repeat(ints).replace(/\B(?=(\d{3})+(?!\d))/g, ",") : "0") + (p.scale ? "." + "9".repeat(p.scale) : "");
    return `${p.signed ? "signed " : ""}number up to ${max}`;
  }
  return `formatted for print as ${p.pic}`;
}

const OPW: Record<string, string> = { "+": "+", "-": "−", "*": "×", "/": "÷", "**": "^" };
export function words(e: Expr, top = true): string {
  switch (e.k) {
    case "lit": return e.v.k === "str" ? `"${e.v.v}"` : e.v.k === "fig" ? (e.v.v === "ZERO" ? "0" : "blank") : e.v.v.replace(/^\./, "0.");
    case "ref": return human(e.name);
    case "neg": return `−${words(e.a, false)}`;
    case "bin": { const s = `${words(e.a, false)} ${OPW[e.op]} ${words(e.b, false)}`; return top || e.op === "*" || e.op === "/" || e.op === "**" ? s : `(${s})`; }
  }
}
const REL: Record<string, string> = { "=": "=", "<>": "≠", ">": ">", "<": "<", ">=": "≥", "<=": "≤" };
const INV: Record<string, string> = { "=": "<>", "<>": "=", ">": "<=", "<": ">=", ">=": "<", "<=": ">" };
export function condWords(c: Cond, p?: Program): string {
  switch (c.k) {
    case "rel": return `${words(c.a)} ${REL[c.op]} ${words(c.b)}`;
    case "and": return `${condWords(c.a, p)} and ${condWords(c.b, p)}`;
    case "or": return `${condWords(c.a, p)} or ${condWords(c.b, p)}`;
    case "not": return c.a.k === "rel" ? condWords({ ...c.a, op: INV[c.a.op] as any }, p) : `not (${condWords(c.a, p)})`;
    case "cond88": return human(c.name);
    case "sign": return `${words(c.a)} is ${c.sign.toLowerCase()}`;
    case "class": return `${words(c.a)} is ${c.cls.toLowerCase()}`;
  }
}
const negate = (c: Cond): Cond => (c.k === "rel" ? { ...c, op: INV[c.op] as any } : { k: "not", a: c });

function constantsOf(x: unknown, out: string[] = []): string[] {
  if (!x || typeof x !== "object") return out;
  const o = x as any;
  if (o.k === "lit" && o.v?.k === "num") { const v = o.v.v.replace(/^\./, "0."); if (!["0", "1"].includes(v)) out.push(v); }
  for (const k of Object.keys(o)) if (k !== "v" || o.k !== "lit") constantsOf(o[k], out);
  return out;
}

export function skeleton(p: Program): Skeleton {
  const fields = new Map(p.data.map((d) => [d.name, d]));
  const isPrint = (n: string) => fields.get(n)?.pic?.kind === "E";
  const nodes: Node[] = p.paragraphs.map((x, i) => ({ id: x.name, stmts: 0, reads: [], writes: [], entry: i === 0, line: x.line }));
  const node = new Map(nodes.map((n) => [n.id, n]));
  const edges: Edge[] = [];
  const rules: Rule[] = [];
  const inputs: Skeleton["inputs"] = [];
  const outputs: string[] = [];
  let statements = 0, decisions = 0, loops = 0;

  const refs = (x: unknown, out: Set<string>) => { if (!x || typeof x !== "object") return; const o = x as any; if (o.k === "ref") out.add(o.name); for (const k of Object.keys(o)) refs(o[k], out); };
  const precision = (name: string, rounded: boolean) => {
    const pic = fields.get(name)?.pic;
    if (!pic || pic.kind !== "9") return "";
    return pic.scale ? ` (${pic.scale} decimal${pic.scale > 1 ? "s" : ""}, ${rounded ? "rounded" : "truncated"})` : rounded ? " (rounded to whole number)" : " (whole number, decimals dropped)";
  };

  const walk = (body: Stmt[], ctx: Cond[], para: string) => {
    const n = node.get(para)!;
    for (const s of body) {
      statements++; n.stmts++;
      const r = new Set<string>(), w = new Set<string>();
      const rule = (then: string, extra: unknown) => rules.push({ when: ctx.map((c) => condWords(c, p)), then, line: s.line, constants: [...new Set([...constantsOf(ctx), ...constantsOf(extra)])], para });
      switch (s.k) {
        case "accept": w.add(s.target); { const d = fields.get(s.target); inputs.push({ name: s.target, human: human(s.target), type: d ? describePic(d) : "?" }); } break;
        case "display": refs(s.items, r); outputs.push(s.items.map((e) => (e.k === "lit" ? (e.v.k === "str" ? e.v.v : words(e)) : `‹${human((e as any).name ?? "")}›`)).join("").trim()); break;
        case "move": refs(s.src, r); s.targets.forEach((t) => w.add(t)); if (!s.targets.every(isPrint)) rule(`set ${s.targets.filter((t) => !isPrint(t)).map(human).join(", ")} to ${words(s.src)}`, s.src); break;
        case "compute": refs(s.expr, r); s.targets.forEach((t) => { w.add(t.name); rule(`${human(t.name)} = ${words(s.expr)}${precision(t.name, t.rounded)}`, s.expr); }); break;
        case "arith": {
          refs(s.expr, r);
          s.targets.forEach((t) => {
            w.add(t.name);
            if (s.giving) rule(`${human(t.name)} = ${words(s.expr)}${precision(t.name, t.rounded)}`, s.expr);
            else { const op = { ADD: "add", SUBTRACT: "subtract", MULTIPLY: "multiply", DIVIDE: "divide" }[s.verb]; const prep = { ADD: "to", SUBTRACT: "from", MULTIPLY: "by", DIVIDE: "by" }[s.verb]; rule(`${op} ${words(s.expr)} ${prep} ${human(t.name)}${precision(t.name, t.rounded)}`, s.expr); }
          });
          if (s.remainder) w.add(s.remainder.name);
          break;
        }
        case "if": decisions++; refs(s.cond, r); walk(s.then, [...ctx, s.cond], para); if (s.else.length) walk(s.else, [...ctx, negate(s.cond)], para); break;
        case "evaluate": {
          decisions++;
          let prev: Cond[] = [];
          for (const wh of s.whens) {
            const conds: Cond[] = wh.objs.filter((o) => o !== "OTHER").map((o) => (s.subject === "TRUE" ? (o as Cond) : (o as any).k === "thru" ? ({ k: "and", a: { k: "rel", op: ">=", a: s.subject, b: (o as any).a }, b: { k: "rel", op: "<=", a: s.subject, b: (o as any).b } } as Cond) : ({ k: "rel", op: "=", a: s.subject, b: o as Expr } as Cond)));
            const own = conds.length ? [conds.reduce((a, b) => ({ k: "or", a, b }))] : [];
            refs(conds, r);
            const label: Cond[] = own.length ? own : prev.length ? [{ k: "not", a: prev.reduce((a, b) => ({ k: "or", a, b })) }] : [];
            walk(wh.body, [...ctx, ...label], para);
            prev = [...prev, ...own];
          }
          break;
        }
        case "perform": {
          const lp = s.loop;
          if (lp.k !== "once") { loops++; refs(lp, r); }
          const label = lp.k === "times" ? `× ${words(lp.n)}` : lp.k === "until" ? `until ${condWords(lp.cond, p)}` : lp.k === "varying" ? `for each ${human(lp.v)} until ${condWords(lp.cond, p)}` : "";
          if (lp.k === "varying") w.add(lp.v);
          if (s.para) {
            const names = p.paragraphs.map((x) => x.name);
            const a = names.indexOf(s.para), b = s.thru ? names.indexOf(s.thru) : a;
            for (const t of names.slice(a, b + 1)) edges.push({ from: para, to: t, kind: lp.k === "once" ? "call" : "loop", label });
            if (lp.k !== "once") rule(`repeat ${s.para ? human(s.para) : "steps"} ${label}`, lp);
          } else {
            if (lp.k !== "once") rule(`repeat the steps below ${label}`, lp);
            walk(s.body!, ctx, para);
          }
          break;
        }
        case "goto": edges.push({ from: para, to: s.para, kind: "jump", label: "GO TO" }); break;
        case "initialize": s.targets.forEach((t) => w.add(t)); break;
      }
      r.forEach((x) => fields.has(x) && !n.reads.includes(x) && n.reads.push(x));
      w.forEach((x) => fields.has(x) && !n.writes.includes(x) && n.writes.push(x));
    }
  };
  p.paragraphs.forEach((x) => walk(x.body, [], x.name));

  const counts = new Map<string, number>();
  rules.forEach((r) => r.constants.forEach((c) => counts.set(c, (counts.get(c) ?? 0) + 1)));
  const constants = [...counts].map(([value, uses]) => ({ value, uses })).sort((a, b) => b.uses - a.uses);
  const fieldCount = p.data.filter((d) => d.pic).length;

  const sk: Skeleton = {
    stats: { lines: p.lines, paragraphs: p.paragraphs.length, fields: fieldCount, statements, rules: rules.length, decisions, loops },
    nodes, edges, rules, inputs, outputs, constants, spec: "",
  };
  sk.spec = specMarkdown(p, sk);
  return sk;
}

export function specMarkdown(p: Program, sk: Skeleton): string {
  const L: string[] = [];
  L.push(`# ${p.id}: resurrected requirements`, "", `Extracted by Necromancer from the original COBOL source (${sk.stats.lines} lines, ${sk.stats.paragraphs} paragraphs). Every rule cites its source line.`, "");
  L.push("## Inputs (read in this order)", "");
  sk.inputs.forEach((x, i) => L.push(`${i + 1}. **${x.human}**: ${x.type}`));
  L.push("", "## Requirements", "");
  sk.rules.forEach((r, i) => {
    const cond = r.when.length ? `WHEN ${r.when.join(" AND ")} ` : "";
    L.push(`${i + 1}. ${cond}THE SYSTEM SHALL ${r.then.replace(/^([a-z ]+) = /, "set $1 to ")}. _(line ${r.line}, ${human(r.para)})_`);
  });
  L.push("", "## Business parameters found in the code", "");
  sk.constants.forEach((c) => L.push(`- \`${c.value}\` used in ${c.uses} rule${c.uses > 1 ? "s" : ""}`));
  L.push("", "## Data", "");
  p.data.filter((d) => d.pic).forEach((d) => L.push(`- **${human(d.name)}** (${d.name}): ${describePic(d)}${d.value ? `, starts as ${d.value.k === "fig" ? d.value.v.toLowerCase() : d.value.v}` : ""}`));
  L.push("", "## Acceptance", "", "- For every recorded case, the resurrected program SHALL print exactly the same lines as the original COBOL program (golden master, byte for byte).", "- Arithmetic SHALL keep COBOL fixed-point semantics: decimals beyond a field are dropped unless the statement says ROUNDED; digits beyond a field's size are dropped.");
  if (p.warnings.length) { L.push("", "## Needs a human", ""); p.warnings.forEach((w) => L.push(`- ${w}`)); }
  return L.join("\n") + "\n";
}
