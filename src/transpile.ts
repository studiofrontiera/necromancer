// Resurrection: turn the COBOL AST into readable TypeScript that calls the exact runtime.
// The same generator emits plain JavaScript (no type annotations) so the browser can run it.
import { CobolError, type Cond, type Expr, type Program, type Stmt, type Lit } from "./cobol.js";

const camel = (s: string) => s.toLowerCase().replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase()).replace(/^(\d)/, "_$1");
const RESERVED = new Set(["break", "case", "class", "const", "continue", "default", "delete", "do", "else", "export", "for", "function", "if", "in", "new", "return", "switch", "this", "throw", "try", "var", "void", "while", "with", "io", "ws", "d"]);

export type Resurrected = { ts: string; js: string; fieldNames: Record<string, string>; fnNames: Record<string, string>; entry: string };

export function resurrect(p: Program): Resurrected {
  // field names: drop a shared "WS-" style prefix when it stays unique
  const fieldNames: Record<string, string> = {};
  const used = new Set<string>();
  for (const it of p.data) {
    if (!it.pic || it.name === "FILLER") continue;
    let n = camel(it.name.replace(/^WS-/, ""));
    if (RESERVED.has(n) || used.has(n)) n = camel(it.name);
    if (RESERVED.has(n) || used.has(n)) n = n + "_" + it.line;
    used.add(n); fieldNames[it.name] = n;
  }
  const fnNames: Record<string, string> = {};
  for (const para of p.paragraphs) { let n = camel(para.name); if (RESERVED.has(n) || used.has(n)) n = n + "Para"; used.add(n); fnNames[para.name] = n; }
  const entry = camel(p.id);
  const items = new Map(p.data.map((d) => [d.name, d]));
  const cond88 = new Map(p.data.flatMap((d) => d.conditions.map((c) => [c.name, { parent: d.name, values: c.values }] as const)));

  const gen = (ts: boolean) => {
    const T = (s: string) => (ts ? s : "");
    const L: string[] = [];
    let ind = 0;
    const w = (s: string) => L.push(s ? "  ".repeat(ind) + s : "");
    const ref = (name: string, line: number) => {
      const f = fieldNames[name];
      if (!f) {
        if (items.has(name)) throw new CobolError(`${name} is a group item; group moves are not resurrected yet`, line);
        throw new CobolError(`unknown data name ${name}`, line);
      }
      return `ws.${f}`;
    };
    const lit = (v: Lit) => (v.k === "str" ? JSON.stringify(v.v) : v.k === "fig" ? (v.v === "ZERO" ? "ZERO" : "SPACES") : /^[+-]?\d+$/.test(v.v) ? String(Number(v.v)) : `d("${v.v}")`);
    const ex = (e: Expr, line: number): string => {
      switch (e.k) {
        case "lit": return lit(e.v);
        case "ref": return ref(e.name, line);
        case "neg": return `neg(${ex(e.a, line)})`;
        case "bin": return `${({ "+": "add", "-": "sub", "*": "mul", "/": "div", "**": "pow" })[e.op]}(${ex(e.a, line)}, ${ex(e.b, line)})`;
      }
    };
    const cond = (c: Cond, line: number): string => {
      switch (c.k) {
        case "rel": return `${({ "=": "eq", "<>": "ne", ">": "gt", "<": "lt", ">=": "ge", "<=": "le" })[c.op]}(${ex(c.a, line)}, ${ex(c.b, line)})`;
        case "and": return `${wrap(c.a, "or", line)} && ${wrap(c.b, "or", line)}`;
        case "or": return `${cond(c.a, line)} || ${cond(c.b, line)}`;
        case "not": return `!(${cond(c.a, line)})`;
        case "cond88": { const k = cond88.get(c.name)!; const r = ref(k.parent, line); const parts = k.values.map((v) => `eq(${r}, ${lit(v)})`); return parts.length > 1 ? `(${parts.join(" || ")})` : parts[0]; }
        case "sign": return c.sign === "POSITIVE" ? `gt(${ex(c.a, line)}, 0)` : c.sign === "NEGATIVE" ? `lt(${ex(c.a, line)}, 0)` : `eq(${ex(c.a, line)}, 0)`;
        case "class": return c.cls === "NUMERIC" ? `isNumeric(${ex(c.a, line)})` : `isAlphabetic(${ex(c.a, line)})`;
      }
    };
    const wrap = (c: Cond, k: string, line: number) => (c.k === k ? `(${cond(c, line)})` : cond(c, line));
    const set = (name: string, val: string, rounded: boolean, line: number) => w(`${ref(name, line)}.set(${val}${rounded ? ", ROUNDED" : ""});`);
    const calls = (from: string, thru: string | undefined, line: number) => {
      const names = p.paragraphs.map((x) => x.name);
      const a = names.indexOf(from), b = thru ? names.indexOf(thru) : a;
      if (a < 0 || b < a) throw new CobolError(`PERFORM ${from}${thru ? " THRU " + thru : ""}: paragraph not found`, line);
      return names.slice(a, b + 1).map((n) => `${fnNames[n]}();`);
    };
    const block = (body: Stmt[]) => { ind++; body.forEach(stmt); ind--; };
    function stmt(s: Stmt): void {
      const ln = s.line;
      switch (s.k) {
        case "display": w(`io.display(${s.items.map((e) => ex(e, ln)).join(", ")});`); break;
        case "accept": w(`io.accept(${ref(s.target, ln)});`); break;
        case "move": w(`move(${ex(s.src, ln)}, ${s.targets.map((t) => ref(t, ln)).join(", ")});`); break;
        case "compute": s.targets.forEach((t) => set(t.name, ex(s.expr, ln), t.rounded, ln)); break;
        case "arith": {
          if (s.giving) { s.targets.forEach((t) => set(t.name, ex(s.expr, ln), t.rounded, ln)); if (s.remainder) set(s.remainder.name, ex(s.remainder.expr, ln), false, ln); break; }
          const fn = { ADD: "add", SUBTRACT: "sub", MULTIPLY: "mul", DIVIDE: "div" }[s.verb];
          s.targets.forEach((t) => set(t.name, `${fn}(${ref(t.name, ln)}, ${ex(s.expr, ln)})`, t.rounded, ln));
          break;
        }
        case "if": {
          w(`if (${cond(s.cond, ln)}) {`); block(s.then);
          if (s.else.length) { w("} else {"); block(s.else); }
          w("}"); break;
        }
        case "evaluate": {
          s.whens.forEach((wh, k) => {
            const tests = wh.objs.map((o) => {
              if (o === "OTHER") return "true";
              if (s.subject === "TRUE") return cond(o as Cond, ln);
              const subj = ex(s.subject, ln);
              if ((o as any).k === "thru") return `(ge(${subj}, ${ex((o as any).a, ln)}) && le(${subj}, ${ex((o as any).b, ln)}))`;
              return `eq(${subj}, ${ex(o as Expr, ln)})`;
            });
            const other = tests.includes("true");
            if (other) w(k === 0 ? "{" : "} else {"); else w(`${k === 0 ? "" : "} else "}if (${tests.join(" || ")}) {`);
            block(wh.body);
          });
          if (s.whens.length) w("}");
          break;
        }
        case "perform": {
          const body = () => { if (s.para) calls(s.para, s.thru, ln).forEach((c) => w(c)); else block0(s.body!); };
          const block0 = (b: Stmt[]) => b.forEach(stmt);
          const lp = s.loop;
          if (lp.k === "once") { if (s.para) body(); else { w("{"); block(s.body!); w("}"); } break; }
          if (lp.k === "times") { w(`for (let n = toInt(${ex(lp.n, ln)}); n > 0; n--) {`); ind++; body(); ind--; w("}"); break; }
          if (lp.k === "until") {
            if (lp.after) { w("do {"); ind++; body(); ind--; w(`} while (!(${cond(lp.cond, ln)}));`); }
            else { w(`while (!(${cond(lp.cond, ln)})) {`); ind++; body(); ind--; w("}"); }
            break;
          }
          const v = ref(lp.v, ln);
          w(`for (move(${ex(lp.from, ln)}, ${v}); !(${cond(lp.cond, ln)}); ${v}.set(add(${v}, ${ex(lp.by, ln)}))) {`);
          ind++; body(); ind--; w("}");
          break;
        }
        case "stop": w("throw new StopRun(); // STOP RUN"); break;
        case "exit": w("// EXIT"); break;
        case "continue": w("// CONTINUE"); break;
        case "initialize": w(`initialize(${s.targets.map((t) => ref(t, ln)).join(", ")});`); break;
        case "goto": w(`${fnNames[s.para] ?? camel(s.para)}(); return; // was GO TO ${s.para}: review by hand`); break;
      }
    }

    if (ts) {
      w(`// Resurrected from COBOL program ${p.id} by Necromancer.`);
      w(`// Numbers use exact fixed-point decimals with COBOL truncation and ROUNDED rules.`);
      w(`import { NumField, AlphaField, EditedField, IO, StopRun, ROUNDED, ZERO, SPACES, d, move, initialize, add, sub, mul, div, pow, neg, eq, ne, gt, lt, ge, le, toInt, isNumeric, isAlphabetic } from "./runtime";`);
      w("");
    }
    w(`${ts ? "export " : ""}function ${entry}(input${T(": string[]")})${T(": string[]")} {`);
    ind++;
    w("const io = new IO(input);");
    w("const ws = {");
    ind++;
    for (const it of p.data) {
      const f = fieldNames[it.name]; if (!f || !it.pic) continue;
      const pic = it.pic;
      const ctor = pic.kind === "X" ? `new AlphaField(${pic.len})` : pic.kind === "9" ? `new NumField(${pic.digits}, ${pic.scale}, ${pic.signed})` : `new EditedField(${JSON.stringify(pic.pic)})`;
      w(`${f}: ${ctor},`.padEnd(46) + ` // ${it.name} PIC ${it.picRaw}`);
    }
    ind--;
    w("};");
    for (const it of p.data) { const f = fieldNames[it.name]; if (f && it.value) w(`move(${lit(it.value)}, ws.${f});`); }
    w("");
    for (const para of p.paragraphs) {
      w(`function ${fnNames[para.name]}()${T(": void")} {`.replace("()" + T(": void") + " {", `()${T(": void")} {`) + `  // ${para.name}`);
      ind++; para.body.forEach(stmt); ind--;
      w("}");
      w("");
    }
    w("// COBOL runs paragraphs top to bottom until STOP RUN.");
    w("try {");
    ind++; w(p.paragraphs.map((x) => `${fnNames[x.name]}();`).join(" ")); ind--;
    w(`} catch (e) {`);
    ind++; w("if (!(e instanceof StopRun)) throw e;"); ind--;
    w("}");
    w("return io.out;");
    ind--;
    w("}");
    return L.join("\n") + "\n";
  };
  return { ts: gen(true), js: gen(false), fieldNames, fnNames, entry };
}
