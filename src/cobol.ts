// COBOL autopsy: normalise fixed/free source, tokenise, and parse a practical subset
// (WORKING-STORAGE + PROCEDURE DIVISION) into an AST. Unsupported constructs are reported,
// never silently dropped.
import { parsePic, type Pic } from "./runtime.js";

export type Tok = { t: "word" | "num" | "str" | "op" | "dot" | "pic"; v: string; line: number };

export type DataItem = { level: number; name: string; pic?: Pic; picRaw?: string; value?: Lit; line: number; conditions: { name: string; values: Lit[] }[] };
export type Lit = { k: "num"; v: string } | { k: "str"; v: string } | { k: "fig"; v: "ZERO" | "SPACE" | "HIGH" | "LOW" };

export type Expr =
  | { k: "lit"; v: Lit }
  | { k: "ref"; name: string }
  | { k: "bin"; op: "+" | "-" | "*" | "/" | "**"; a: Expr; b: Expr }
  | { k: "neg"; a: Expr };
export type Cond =
  | { k: "rel"; op: "=" | "<>" | ">" | "<" | ">=" | "<="; a: Expr; b: Expr }
  | { k: "and" | "or"; a: Cond; b: Cond }
  | { k: "not"; a: Cond }
  | { k: "cond88"; name: string }
  | { k: "sign"; a: Expr; sign: "POSITIVE" | "NEGATIVE" | "ZERO" }
  | { k: "class"; a: Expr; cls: "NUMERIC" | "ALPHABETIC" };

export type Loop =
  | { k: "once" }
  | { k: "times"; n: Expr }
  | { k: "until"; cond: Cond; after: boolean }
  | { k: "varying"; v: string; from: Expr; by: Expr; cond: Cond; after: boolean };

export type Stmt = { line: number } & (
  | { k: "display"; items: Expr[] }
  | { k: "accept"; target: string }
  | { k: "move"; src: Expr; targets: string[] }
  | { k: "compute"; targets: { name: string; rounded: boolean }[]; expr: Expr }
  | { k: "arith"; verb: "ADD" | "SUBTRACT" | "MULTIPLY" | "DIVIDE"; targets: { name: string; rounded: boolean }[]; expr: Expr; giving: boolean; remainder?: { name: string; expr: Expr } }
  | { k: "if"; cond: Cond; then: Stmt[]; else: Stmt[] }
  | { k: "evaluate"; subject: Expr | "TRUE"; whens: { objs: (Cond | Expr | { k: "thru"; a: Expr; b: Expr } | "OTHER")[]; body: Stmt[] }[] }
  | { k: "perform"; para?: string; thru?: string; body?: Stmt[]; loop: Loop }
  | { k: "stop" }
  | { k: "exit" }
  | { k: "continue" }
  | { k: "initialize"; targets: string[] }
  | { k: "goto"; para: string }
);
export type Paragraph = { name: string; line: number; body: Stmt[] };
export type Program = { id: string; data: DataItem[]; paragraphs: Paragraph[]; warnings: string[]; lines: number };

export class CobolError extends Error { constructor(msg: string, readonly line: number) { super(`line ${line}: ${msg}`); } }

/** Fixed format: cols 1-6 sequence, col 7 indicator, cols 8-72 code. Free format if marked or obviously not fixed. */
export function normalise(src: string): { text: string; line: number }[] {
  const raw = src.replace(/\t/g, "    ").split(/\r?\n/);
  const free = /SOURCE\s+FORMAT\s+(IS\s+)?FREE/i.test(src) || raw.filter((l) => l.trim()).some((l) => /^\S/.test(l) && !/^[\d ]{6}[ *\/-]/.test(l) && !/^\*/.test(l));
  const out: { text: string; line: number }[] = [];
  raw.forEach((l, i) => {
    if (/^\s*>>/.test(l)) return;
    if (free) { const t = l.replace(/\*>.*$/, ""); if (/^\s*\*/.test(t)) return; out.push({ text: t, line: i + 1 }); return; }
    if (l.length > 6 && (l[6] === "*" || l[6] === "/")) return;
    if (/^\*/.test(l)) return;
    out.push({ text: l.slice(7, 72), line: i + 1 });
  });
  return out;
}

export function tokenize(src: string): Tok[] {
  const toks: Tok[] = [];
  for (const { text, line } of normalise(src)) {
    let i = 0;
    while (i < text.length) {
      const c = text[i];
      if (c === " " || c === ";" || (c === "," && (text[i + 1] === " " || i + 1 === text.length))) { i++; continue; }
      if (c === '"' || c === "'") {
        let j = i + 1, s = "";
        while (j < text.length) { if (text[j] === c) { if (text[j + 1] === c) { s += c; j += 2; continue; } break; } s += text[j++]; }
        toks.push({ t: "str", v: s, line }); i = j + 1; continue;
      }
      const prev = toks[toks.length - 1];
      if (prev && prev.t === "word" && (prev.v === "PIC" || prev.v === "PICTURE" || (prev.v === "IS" && ["PIC", "PICTURE"].includes(toks[toks.length - 2]?.v)))) {
        const m = /^\S+/.exec(text.slice(i))!;
        let p = m[0]; let dot = false;
        if (p.endsWith(".")) { p = p.slice(0, -1); dot = true; }
        toks.push({ t: "pic", v: p.toUpperCase(), line }); if (dot) toks.push({ t: "dot", v: ".", line });
        i += m[0].length; continue;
      }
      const num = /^[+-]?(\d+(\.\d+)?|\.\d+)(?=[\s,.;)]|$)/.exec(text.slice(i));
      if (num && !(/[+-]/.test(c) && prev && (prev.t === "num" || prev.t === "word" && !KEYWORDS.has(prev.v) || prev.v === ")"))) {
        const v = num[0];
        // "40." at end of sentence: the regex stops before the dot, so the dot becomes a terminator
        toks.push({ t: "num", v, line }); i += v.length; continue;
      }
      const word = /^[A-Za-z0-9][A-Za-z0-9-]*[A-Za-z0-9]|^[A-Za-z0-9]/.exec(text.slice(i));
      if (word) { toks.push({ t: "word", v: word[0].toUpperCase(), line }); i += word[0].length; continue; }
      const op = /^(\*\*|>=|<=|<>|[()+\-*\/=<>:])/.exec(text.slice(i));
      if (op) { toks.push({ t: "op", v: op[0], line }); i += op[0].length; continue; }
      if (c === ".") { toks.push({ t: "dot", v: ".", line }); i++; continue; }
      throw new CobolError(`unexpected character '${c}'`, line);
    }
  }
  return toks;
}

const VERBS = new Set(["DISPLAY", "ACCEPT", "MOVE", "COMPUTE", "ADD", "SUBTRACT", "MULTIPLY", "DIVIDE", "IF", "ELSE", "END-IF", "EVALUATE", "WHEN", "END-EVALUATE", "PERFORM", "END-PERFORM", "STOP", "GOBACK", "EXIT", "CONTINUE", "INITIALIZE", "GO", "NEXT", "SET", "STRING", "UNSTRING", "INSPECT", "OPEN", "CLOSE", "READ", "WRITE", "REWRITE", "CALL", "SEARCH", "SORT", "END-READ", "END-COMPUTE", "END-ADD", "END-SUBTRACT", "END-MULTIPLY", "END-DIVIDE", "NOT", "ON", "AT"]);
const KEYWORDS = new Set([...VERBS, "TO", "FROM", "BY", "INTO", "GIVING", "ROUNDED", "REMAINDER", "UNTIL", "VARYING", "TIMES", "THRU", "THROUGH", "THEN", "AND", "OR", "IS", "EQUAL", "GREATER", "LESS", "THAN", "OTHER", "ALSO", "TRUE", "FALSE", "WITH", "TEST", "BEFORE", "AFTER", "UPON", "ADVANCING", "NO", "RUN", "SIZE", "ERROR", "POSITIVE", "NEGATIVE", "NUMERIC", "ALPHABETIC", "END", "VALUE", "VALUES", "ARE"]);
const FIGS: Record<string, Lit> = { ZERO: { k: "fig", v: "ZERO" }, ZEROS: { k: "fig", v: "ZERO" }, ZEROES: { k: "fig", v: "ZERO" }, SPACE: { k: "fig", v: "SPACE" }, SPACES: { k: "fig", v: "SPACE" }, "HIGH-VALUES": { k: "fig", v: "HIGH" }, "LOW-VALUES": { k: "fig", v: "LOW" } };
const UNSUPPORTED = new Set(["SET", "STRING", "UNSTRING", "INSPECT", "OPEN", "CLOSE", "READ", "WRITE", "REWRITE", "CALL", "SEARCH", "SORT"]);

export function parse(src: string): Program {
  const toks = tokenize(src);
  let i = 0;
  const warnings: string[] = [];
  const peek = (o = 0) => toks[i + o];
  const at = (v: string, o = 0) => toks[i + o]?.v === v && toks[i + o]?.t !== "str";
  const take = () => toks[i++];
  const line = () => (toks[i] ?? toks[toks.length - 1])?.line ?? 0;
  const expect = (v: string) => { if (!at(v)) throw new CobolError(`expected ${v} but found ${peek()?.v ?? "end of file"}`, line()); return take(); };
  const accept = (...vs: string[]) => { if (vs.some((v) => at(v))) { take(); return true; } return false; };
  const skipToDot = () => { while (i < toks.length && peek().t !== "dot") i++; if (i < toks.length) i++; };

  // ---------- divisions ----------
  let id = "PROGRAM";
  const pidAt = toks.findIndex((t) => t.v === "PROGRAM-ID");
  if (pidAt >= 0) { const n = toks[pidAt + 1]?.v === "." ? toks[pidAt + 2] : toks[pidAt + 1]; if (n) id = n.v; }
  const wsAt = toks.findIndex((t, k) => t.v === "WORKING-STORAGE" && toks[k + 1]?.v === "SECTION");
  const procAt = toks.findIndex((t, k) => t.v === "PROCEDURE" && toks[k + 1]?.v === "DIVISION");
  if (procAt < 0) throw new CobolError("no PROCEDURE DIVISION found", 1);

  // ---------- data ----------
  const data: DataItem[] = [];
  if (wsAt >= 0) {
    i = wsAt + 3;
    while (i < procAt) {
      const t = peek();
      if (t.t === "word" && toks[i + 1]?.v === "SECTION") { i += 3; continue; }
      if (t.t !== "num" || !/^\d+$/.test(t.v)) { skipToDot(); continue; }
      const level = Number(take().v);
      const name = peek().t === "word" && !["PIC", "PICTURE", "VALUE", "VALUES"].includes(peek().v) ? take().v : "FILLER";
      const item: DataItem = { level, name, line: t.line, conditions: [] };
      while (i < procAt && peek().t !== "dot") {
        if (accept("PIC", "PICTURE")) { accept("IS"); const p = take(); item.picRaw = p.v; item.pic = parsePic(p.v); continue; }
        if (accept("VALUE", "VALUES")) { accept("IS", "ARE"); item.value = lit(); while (level === 88 && peek().t !== "dot") { const extra = lit(); (item as any).more = [...((item as any).more ?? []), extra]; } continue; }
        if (at("OCCURS") || at("REDEFINES")) { warnings.push(`line ${peek().line}: ${peek().v} on ${name} is not resurrected yet (tables/redefines)`); }
        if (at("USAGE") || at("COMP") || at("COMP-3") || at("COMPUTATIONAL") || at("BINARY") || at("PACKED-DECIMAL")) { /* storage format only; values behave the same */ }
        take();
      }
      accept(".");
      if (level === 88) {
        const parent = [...data].reverse().find((d) => d.level !== 88);
        if (parent) parent.conditions.push({ name, values: [item.value!, ...((item as any).more ?? [])] });
        continue;
      }
      data.push(item);
    }
  }
  function lit(): Lit {
    const t = take();
    if (t.t === "num") return { k: "num", v: t.v };
    if (t.t === "str") return { k: "str", v: t.v };
    if (t.v === "ALL") { const s = take(); return { k: "str", v: s.v }; }
    if (FIGS[t.v]) return FIGS[t.v];
    throw new CobolError(`expected a literal but found ${t.v}`, t.line);
  }

  const cond88 = new Set(data.flatMap((d) => d.conditions.map((c) => c.name)));

  // ---------- procedure ----------
  i = procAt + 2;
  while (i < toks.length && !at(".")) i++; // USING ...
  accept(".");
  const procStart = i;
  // paragraph names: WORD '.' at the start of a sentence (or WORD SECTION '.')
  const paraNames = new Set<string>();
  for (let k = procStart; k < toks.length; k++) {
    const startOfSentence = k === procStart || toks[k - 1].t === "dot";
    if (startOfSentence && toks[k].t === "word" && !VERBS.has(toks[k].v) && (toks[k + 1]?.t === "dot" || (toks[k + 1]?.v === "SECTION" && toks[k + 2]?.t === "dot"))) paraNames.add(toks[k].v);
  }
  const paragraphs: Paragraph[] = [];
  let cur: Paragraph | null = null;
  while (i < toks.length) {
    const t = peek();
    if (t.t === "word" && paraNames.has(t.v) && (toks[i + 1]?.t === "dot" || toks[i + 1]?.v === "SECTION")) {
      take(); accept("SECTION"); accept(".");
      cur = { name: t.v, line: t.line, body: [] }; paragraphs.push(cur); continue;
    }
    if (t.t === "dot") { take(); continue; }
    if (!cur) { cur = { name: "MAIN", line: t.line, body: [] }; paragraphs.push(cur); }
    cur.body.push(...statements(new Set()));
  }

  function statements(stop: Set<string>): Stmt[] {
    const out: Stmt[] = [];
    while (i < toks.length) {
      const t = peek();
      if (t.t === "dot") break;
      if (t.t === "word" && stop.has(t.v)) break;
      if (t.t === "word" && paraNames.has(t.v) && toks[i + 1]?.t === "dot" && toks[i - 1]?.t === "dot") break;
      out.push(statement());
    }
    return out;
  }
  function isStmtEnd() { const t = peek(); return !t || t.t === "dot" || (t.t === "word" && VERBS.has(t.v)); }

  function statement(): Stmt {
    const t = take(), ln = t.line;
    if (t.t !== "word") throw new CobolError(`expected a statement but found '${t.v}'`, ln);
    switch (t.v) {
      case "DISPLAY": {
        const items: Expr[] = [];
        while (!isStmtEnd() && !at("UPON") && !at("WITH")) items.push(primary());
        if (accept("UPON")) take();
        if (accept("WITH")) { accept("NO"); accept("ADVANCING"); warnings.push(`line ${ln}: DISPLAY WITH NO ADVANCING is shown on its own line`); }
        return { k: "display", items, line: ln };
      }
      case "ACCEPT": { const target = name(); if (accept("FROM")) { const src = take().v; warnings.push(`line ${ln}: ACCEPT FROM ${src} reads the next input line instead`); } return { k: "accept", target, line: ln }; }
      case "MOVE": { accept("CORRESPONDING"); const src = primary(); expect("TO"); const targets = names(); return { k: "move", src, targets, line: ln }; }
      case "COMPUTE": {
        const targets: { name: string; rounded: boolean }[] = [];
        while (!at("=") && !at("EQUAL")) targets.push({ name: name(), rounded: accept("ROUNDED") });
        take();
        const expr = arith();
        sizeError();
        accept("END-COMPUTE");
        return { k: "compute", targets, expr, line: ln };
      }
      case "ADD": case "SUBTRACT": case "MULTIPLY": case "DIVIDE": return arithStmt(t.v, ln);
      case "IF": {
        const cond = condition(); accept("THEN");
        const then = statements(new Set(["ELSE", "END-IF"]));
        let els: Stmt[] = [];
        if (accept("ELSE")) els = statements(new Set(["END-IF"]));
        accept("END-IF");
        return { k: "if", cond, then, else: els, line: ln };
      }
      case "EVALUATE": {
        const subject: Expr | "TRUE" = accept("TRUE") ? "TRUE" : arith();
        const whens: Extract<Stmt, { k: "evaluate" }>["whens"] = [];
        while (accept("WHEN")) {
          const objs: Extract<Stmt, { k: "evaluate" }>["whens"][number]["objs"] = [];
          for (;;) {
            if (accept("OTHER")) objs.push("OTHER");
            else if (subject === "TRUE") objs.push(condition());
            else { const a = arith(); if (accept("THRU") || accept("THROUGH")) objs.push({ k: "thru", a, b: arith() }); else objs.push(a); }
            if (at("WHEN") && !isBodyAhead()) { take(); continue; }
            break;
          }
          whens.push({ objs, body: statements(new Set(["WHEN", "END-EVALUATE"])) });
        }
        accept("END-EVALUATE");
        return { k: "evaluate", subject, whens, line: ln };
      }
      case "PERFORM": {
        let para: string | undefined, thru: string | undefined;
        if (peek()?.t === "word" && paraNames.has(peek().v)) { para = take().v; if (accept("THRU") || accept("THROUGH")) thru = name(); }
        const loop = loopClause();
        if (para) return { k: "perform", para, thru, loop, line: ln };
        const body = statements(new Set(["END-PERFORM"]));
        expect("END-PERFORM");
        return { k: "perform", body, loop, line: ln };
      }
      case "STOP": expect("RUN"); return { k: "stop", line: ln };
      case "GOBACK": return { k: "stop", line: ln };
      case "EXIT": accept("PROGRAM") ? null : accept("PARAGRAPH") || accept("SECTION"); return { k: "exit", line: ln };
      case "CONTINUE": return { k: "continue", line: ln };
      case "NEXT": expect("SENTENCE"); warnings.push(`line ${ln}: NEXT SENTENCE treated as CONTINUE`); return { k: "continue", line: ln };
      case "INITIALIZE": return { k: "initialize", targets: names(), line: ln };
      case "GO": { accept("TO"); const p = name(); warnings.push(`line ${ln}: GO TO ${p} is a haunted jump; resurrected as a call, review by hand`); return { k: "goto", para: p, line: ln }; }
    }
    if (UNSUPPORTED.has(t.v)) throw new CobolError(`${t.v} is not supported yet (files, strings and calls are on the roadmap)`, ln);
    throw new CobolError(`unknown statement '${t.v}'`, ln);
  }
  // WHEN a WHEN b  body  — a second WHEN directly after an object means "also this value"
  function isBodyAhead() { return false; }
  function sizeError() {
    if (at("ON") || at("SIZE")) { accept("ON"); expect("SIZE"); expect("ERROR"); warnings.push(`line ${line()}: ON SIZE ERROR branch ignored`); statements(new Set(["NOT", "END-COMPUTE", "END-ADD", "END-SUBTRACT", "END-MULTIPLY", "END-DIVIDE"])); }
    if (at("NOT") && at("ON", 1)) { take(); take(); expect("SIZE"); expect("ERROR"); statements(new Set(["END-COMPUTE", "END-ADD", "END-SUBTRACT", "END-MULTIPLY", "END-DIVIDE"])); }
  }
  function loopClause(): Loop {
    let after = false;
    if (accept("WITH")) { expect("TEST"); after = accept("AFTER"); if (!after) expect("BEFORE"); }
    if (accept("UNTIL")) return { k: "until", cond: condition(), after };
    if (accept("VARYING")) { const v = name(); expect("FROM"); const from = arith(); expect("BY"); const by = arith(); expect("UNTIL"); return { k: "varying", v, from, by, cond: condition(), after }; }
    if (!isStmtEnd() && (peek().t === "num" || peek().t === "word") && at("TIMES", 1)) { const n = primary(); take(); return { k: "times", n }; }
    return { k: "once" };
  }
  function arithStmt(verb: "ADD" | "SUBTRACT" | "MULTIPLY" | "DIVIDE", ln: number): Stmt {
    const srcs: Expr[] = [];
    const sep = verb === "ADD" ? ["TO", "GIVING"] : verb === "SUBTRACT" ? ["FROM"] : verb === "MULTIPLY" ? ["BY"] : ["INTO", "BY"];
    while (!sep.some((s) => at(s))) srcs.push(primary());
    const kw = take().v;
    const targetsOrOps: { name: string; rounded: boolean; e: Expr }[] = [];
    while (!isStmtEnd() && !at("GIVING") && !at("REMAINDER") && !at("ON") && !at("SIZE")) { const e = primary(); targetsOrOps.push({ name: e.k === "ref" ? e.name : "", rounded: accept("ROUNDED"), e }); }
    const sum = (xs: Expr[]) => xs.reduce((a, b) => ({ k: "bin", op: "+", a, b }) as Expr);
    let res: Stmt;
    if (kw === "GIVING") {
      res = { k: "arith", verb, targets: targetsOrOps.map((x) => ({ name: x.name, rounded: x.rounded })), expr: sum(srcs), giving: true, line: ln };
    } else if (accept("GIVING")) {
      const targets: { name: string; rounded: boolean }[] = [];
      while (!isStmtEnd() && !at("REMAINDER") && !at("ON") && !at("SIZE")) targets.push({ name: name(), rounded: accept("ROUNDED") });
      const other = targetsOrOps.map((x) => x.e);
      let expr: Expr;
      if (verb === "ADD") expr = sum([...srcs, ...other]);
      else if (verb === "SUBTRACT") expr = { k: "bin", op: "-", a: other[0], b: sum(srcs) };
      else if (verb === "MULTIPLY") expr = { k: "bin", op: "*", a: srcs[0], b: other[0] };
      else expr = kw === "INTO" ? { k: "bin", op: "/", a: other[0], b: srcs[0] } : { k: "bin", op: "/", a: srcs[0], b: other[0] };
      let remainder: { name: string; expr: Expr } | undefined;
      if (accept("REMAINDER")) {
        const r = name();
        const dividend = kw === "INTO" ? other[0] : srcs[0], divisor = kw === "INTO" ? srcs[0] : other[0];
        remainder = { name: r, expr: { k: "bin", op: "-", a: dividend, b: { k: "bin", op: "*", a: { k: "ref", name: targets[0].name }, b: divisor } } };
      }
      res = { k: "arith", verb, targets, expr, giving: true, remainder, line: ln };
    } else {
      // in-place form: each target gets target (op) sources
      const targets = targetsOrOps.map((x) => ({ name: x.name, rounded: x.rounded }));
      const s = sum(srcs);
      const op = verb === "ADD" ? "+" : verb === "SUBTRACT" ? "-" : verb === "MULTIPLY" ? "*" : "/";
      res = { k: "arith", verb, targets, expr: s, giving: false, line: ln };
      void op;
    }
    sizeError();
    accept(`END-${verb}`);
    return res;
  }
  function name(): string { const t = take(); if (!t || t.t !== "word") throw new CobolError(`expected a data name but found ${t?.v}`, t?.line ?? line()); if (accept("OF") || accept("IN")) take(); return t.v; }
  function names(): string[] { const n = [name()]; while (!isStmtEnd() && peek().t === "word" && !KEYWORDS.has(peek().v)) n.push(name()); return n; }

  // ---------- expressions ----------
  function primary(): Expr {
    const t = peek();
    if (!t) throw new CobolError("unexpected end of program", line());
    if (t.t === "num") { take(); return { k: "lit", v: { k: "num", v: t.v } }; }
    if (t.t === "str") { take(); return { k: "lit", v: { k: "str", v: t.v } }; }
    if (t.t === "word" && FIGS[t.v]) { take(); return { k: "lit", v: FIGS[t.v] }; }
    if (t.v === "(") { take(); const e = arith(); expect(")"); return e; }
    if (t.v === "-") { take(); return { k: "neg", a: primary() }; }
    if (t.v === "+") { take(); return primary(); }
    if (t.t === "word" && t.v === "FUNCTION") throw new CobolError(`intrinsic FUNCTION ${toks[i + 1]?.v} is not supported yet`, t.line);
    if (t.t === "word") return { k: "ref", name: name() };
    throw new CobolError(`unexpected '${t.v}'`, t.line);
  }
  function arith(): Expr {
    let a = term();
    while (at("+") || at("-")) { const op = take().v as "+" | "-"; a = { k: "bin", op, a, b: term() }; }
    return a;
  }
  function term(): Expr {
    let a = factor();
    while (at("*") || at("/")) { const op = take().v as "*" | "/"; a = { k: "bin", op, a, b: factor() }; }
    return a;
  }
  function factor(): Expr { const a = primary(); if (at("**")) { take(); return { k: "bin", op: "**", a, b: factor() }; } return a; }

  function condition(): Cond {
    let a = andCond();
    while (accept("OR")) a = { k: "or", a, b: andCond() };
    return a;
  }
  function andCond(): Cond {
    let a = notCond();
    while (accept("AND")) a = { k: "and", a, b: notCond() };
    return a;
  }
  function notCond(): Cond {
    if (at("NOT") && !isRelAhead()) { take(); return { k: "not", a: notCond() }; }
    if (at("(") && parenIsCondition()) { take(); const c = condition(); expect(")"); return c; }
    return relation();
  }
  function isRelAhead() { return false; }
  function parenIsCondition(): boolean {
    let depth = 0;
    for (let k = i; k < toks.length; k++) {
      const v = toks[k].v;
      if (v === "(") depth++;
      else if (v === ")") { depth--; if (depth === 0) return false; }
      else if (depth >= 1 && toks[k].t !== "str" && ["=", ">", "<", ">=", "<=", "<>", "AND", "OR", "EQUAL", "GREATER", "LESS", "NOT"].includes(v)) return true;
      if (toks[k].t === "dot") return false;
    }
    return false;
  }
  function relation(): Cond {
    const t = peek();
    if (t.t === "word" && cond88.has(t.v)) { take(); return { k: "cond88", name: t.v }; }
    const a = arith();
    accept("IS");
    let negate = accept("NOT");
    if (at("POSITIVE") || at("NEGATIVE") || (at("ZERO") && !at("=", -1))) { const sign = take().v as "POSITIVE" | "NEGATIVE" | "ZERO"; const c: Cond = { k: "sign", a, sign }; return negate ? { k: "not", a: c } : c; }
    if (at("NUMERIC") || at("ALPHABETIC")) { const cls = take().v as "NUMERIC" | "ALPHABETIC"; const c: Cond = { k: "class", a, cls }; return negate ? { k: "not", a: c } : c; }
    let op: Extract<Cond, { k: "rel" }>["op"];
    if (accept("=") || (accept("EQUAL") && (accept("TO"), true))) op = "=";
    else if (accept("<>")) op = "<>";
    else if (accept(">=")) op = ">=";
    else if (accept("<=")) op = "<=";
    else if (accept(">")) op = ">";
    else if (accept("<")) op = "<";
    else if (accept("GREATER")) { accept("THAN"); if (accept("OR")) { expect("EQUAL"); accept("TO"); op = ">="; } else op = ">"; }
    else if (accept("LESS")) { accept("THAN"); if (accept("OR")) { expect("EQUAL"); accept("TO"); op = "<="; } else op = "<"; }
    else throw new CobolError(`expected a comparison after ${show(a)} but found ${peek()?.v}`, line());
    if (accept("TO")) { /* EQUAL TO handled */ }
    const b = arith();
    const c: Cond = { k: "rel", op, a, b };
    if (negate) return op === "=" ? { ...c, op: "<>" } : { k: "not", a: c };
    return c;
  }
  return { id, data, paragraphs, warnings, lines: src.split(/\r?\n/).length };
}

export function show(e: Expr): string {
  switch (e.k) {
    case "lit": return e.v.k === "str" ? `"${e.v.v}"` : e.v.k === "fig" ? e.v.v : e.v.v;
    case "ref": return e.name;
    case "neg": return `-${show(e.a)}`;
    case "bin": return `${show(e.a)} ${e.op} ${show(e.b)}`;
  }
}
