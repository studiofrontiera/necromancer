var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/runtime.ts
var runtime_exports = {};
__export(runtime_exports, {
  AlphaField: () => AlphaField,
  DIV_SCALE: () => DIV_SCALE,
  Dec: () => Dec,
  EditedField: () => EditedField,
  IO: () => IO,
  NumField: () => NumField,
  ROUNDED: () => ROUNDED,
  SPACES: () => SPACES,
  StopRun: () => StopRun,
  ZERO: () => ZERO,
  add: () => add,
  compare: () => compare,
  d: () => d,
  div: () => div,
  eq: () => eq,
  formatEdited: () => formatEdited,
  ge: () => ge,
  gt: () => gt,
  initialize: () => initialize,
  isAlphabetic: () => isAlphabetic,
  isNumeric: () => isNumeric,
  le: () => le,
  lt: () => lt,
  move: () => move,
  mul: () => mul,
  ne: () => ne,
  neg: () => neg,
  num: () => num,
  parsePic: () => parsePic,
  pow: () => pow,
  sub: () => sub,
  toInt: () => toInt
});
var Dec = class _Dec {
  constructor(m, s) {
    this.m = m;
    this.s = s;
  }
  m;
  s;
  static of(x) {
    if (x instanceof _Dec) return x;
    if (typeof x === "bigint") return new _Dec(x, 0);
    const t = String(x).trim();
    const mt = /^([+-])?(\d*)(?:\.(\d*))?$/.exec(t);
    if (!mt || mt[2] === "" && !mt[3]) return new _Dec(0n, 0);
    const frac = mt[3] ?? "";
    const m = BigInt((mt[2] || "0") + frac);
    return new _Dec(mt[1] === "-" ? -m : m, frac.length);
  }
  scaleTo(s, round = false) {
    if (s >= this.s) return new _Dec(this.m * 10n ** BigInt(s - this.s), s);
    const f = 10n ** BigInt(this.s - s);
    let q = this.m / f;
    if (round) {
      const r = this.m % f;
      const twice = (r < 0n ? -r : r) * 2n;
      if (twice >= f) q += this.m < 0n ? -1n : 1n;
    }
    return new _Dec(q, s);
  }
  add(o) {
    const s = Math.max(this.s, o.s);
    return new _Dec(this.scaleTo(s).m + o.scaleTo(s).m, s);
  }
  sub(o) {
    return this.add(new _Dec(-o.m, o.s));
  }
  mul(o) {
    return new _Dec(this.m * o.m, this.s + o.s);
  }
  div(o, s = DIV_SCALE) {
    if (o.m === 0n) throw new RangeError("SIZE ERROR: division by zero");
    const k = s - this.s + o.s;
    const num2 = k >= 0 ? this.m * 10n ** BigInt(k) : this.m / 10n ** BigInt(-k);
    return new _Dec(num2 / o.m, s);
  }
  pow(o) {
    const n = Number(o.scaleTo(0).m);
    if (n < 0) return _Dec.of(1).div(this.pow(_Dec.of(-n)));
    let r = _Dec.of(1);
    for (let i = 0; i < n; i++) r = r.mul(this);
    return r;
  }
  cmp(o) {
    const s = Math.max(this.s, o.s);
    const a = this.scaleTo(s).m, b = o.scaleTo(s).m;
    return a < b ? -1 : a > b ? 1 : 0;
  }
  neg() {
    return new _Dec(-this.m, this.s);
  }
  isZero() {
    return this.m === 0n;
  }
  toString() {
    const neg2 = this.m < 0n, d2 = (neg2 ? -this.m : this.m).toString().padStart(this.s + 1, "0");
    return (neg2 ? "-" : "") + (this.s ? d2.slice(0, -this.s) + "." + d2.slice(-this.s) : d2);
  }
};
var DIV_SCALE = 18;
function parsePic(raw) {
  const p = raw.toUpperCase().replace(/(.)\((\d+)\)/g, (_, c, n) => c.repeat(Number(n)));
  if (/^[XA]+$/.test(p)) return { kind: "X", len: p.length };
  if (/^S?[9V]+$/.test(p) && (p.match(/V/g) ?? []).length <= 1) {
    const [i, f = ""] = p.replace("S", "").split("V");
    return { kind: "9", digits: i.length + f.length, scale: f.length, signed: p.startsWith("S") };
  }
  return { kind: "E", pic: p, len: p.replace(/V/g, "").length + (/CR|DB/.test(p) ? 0 : 0) };
}
var NumField = class {
  constructor(digits, scale, signed) {
    this.digits = digits;
    this.scale = scale;
    this.signed = signed;
    this.value = new Dec(0n, scale);
  }
  digits;
  scale;
  signed;
  value = new Dec(0n, 0);
  /** COBOL store: drop extra decimals (or round), drop high-order digits, drop sign if unsigned. */
  set(x, rounded = false) {
    let d2 = Dec.of(num(x)).scaleTo(this.scale, rounded);
    const lim = 10n ** BigInt(this.digits);
    let m = d2.m % lim;
    if (!this.signed && m < 0n) m = -m;
    this.value = new Dec(m, this.scale);
  }
  display() {
    const neg2 = this.value.m < 0n, a = (neg2 ? -this.value.m : this.value.m).toString().padStart(this.digits, "0");
    const body = this.scale ? a.slice(0, this.digits - this.scale) + "." + a.slice(this.digits - this.scale) : a;
    return (this.signed ? neg2 ? "-" : "+" : "") + body;
  }
};
var AlphaField = class {
  constructor(len) {
    this.len = len;
    this.value = " ".repeat(len);
  }
  len;
  value;
  set(s) {
    this.value = s.slice(0, this.len).padEnd(this.len, " ");
  }
  display() {
    return this.value;
  }
};
var EditedField = class {
  constructor(pic) {
    this.pic = pic;
    this.value = " ".repeat(pic.length);
  }
  pic;
  value;
  set(x) {
    this.value = formatEdited(this.pic, Dec.of(num(x)));
  }
  display() {
    return this.value;
  }
};
var ZERO = { fig: "ZERO" };
var SPACES = { fig: "SPACE" };
function num(x) {
  if (x instanceof Dec) return x;
  if (x instanceof NumField) return x.value;
  if (x instanceof AlphaField || x instanceof EditedField) return Dec.of(x.value.replace(/[^0-9.+-]/g, ""));
  if (typeof x === "object") return Dec.of(0);
  return Dec.of(x);
}
function text(x, len) {
  if (x instanceof AlphaField || x instanceof EditedField) return x.value;
  if (x instanceof NumField) return x.display().replace(/[+.-]/g, "");
  if (typeof x === "object" && "fig" in x) return (x.fig === "ZERO" ? "0" : " ").repeat(len ?? 1);
  if (x instanceof Dec) return x.toString();
  return String(x);
}
function move(src, ...targets) {
  for (const t of targets) {
    if (t instanceof AlphaField) t.set(typeof src === "object" && "fig" in src ? text(src, t.len) : text(src));
    else if (t instanceof NumField) t.set(src instanceof AlphaField ? Dec.of(src.value.trim() || "0") : typeof src === "object" && "fig" in src ? 0 : src);
    else t.set(typeof src === "object" && "fig" in src ? 0 : src);
  }
}
function initialize(...targets) {
  for (const t of targets) move(t instanceof AlphaField ? SPACES : ZERO, t);
}
function compare(a, b) {
  const isNum = (x) => x instanceof NumField || x instanceof Dec || typeof x === "number" || typeof x === "object" && "fig" in x && x.fig === "ZERO";
  const isText = (x) => x instanceof AlphaField || typeof x === "string" || x instanceof EditedField;
  if (isNum(a) && isNum(b) && !(typeof a === "string") && !(typeof b === "string")) return num(a).cmp(num(b));
  if (isText(a) || isText(b)) {
    const len = Math.max(text(a).length, text(b).length);
    const sa = (typeof a === "object" && "fig" in a ? text(a, len) : text(a)).padEnd(len, " ");
    const sb = (typeof b === "object" && "fig" in b ? text(b, len) : text(b)).padEnd(len, " ");
    return sa < sb ? -1 : sa > sb ? 1 : 0;
  }
  return num(a).cmp(num(b));
}
var eq = (a, b) => compare(a, b) === 0;
var ne = (a, b) => compare(a, b) !== 0;
var gt = (a, b) => compare(a, b) > 0;
var lt = (a, b) => compare(a, b) < 0;
var ge = (a, b) => compare(a, b) >= 0;
var le = (a, b) => compare(a, b) <= 0;
var add = (a, b) => num(a).add(num(b));
var sub = (a, b) => num(a).sub(num(b));
var mul = (a, b) => num(a).mul(num(b));
var div = (a, b) => num(a).div(num(b));
var pow = (a, b) => num(a).pow(num(b));
var neg = (a) => num(a).neg();
var d = (s) => Dec.of(s);
var IO = class {
  constructor(lines) {
    this.lines = lines;
  }
  lines;
  out = [];
  i = 0;
  accept(t) {
    const line = this.lines[this.i++] ?? "";
    if (t instanceof AlphaField) t.set(line);
    else t.set(Dec.of(line.trim() || "0"));
  }
  display(...items) {
    this.out.push(items.map((x) => x instanceof NumField || x instanceof AlphaField || x instanceof EditedField ? x.display() : x instanceof Dec ? x.toString() : typeof x === "object" ? text(x) : String(x)).join(""));
  }
};
var StopRun = class extends Error {
  constructor() {
    super("STOP RUN");
  }
};
function formatEdited(pic, v) {
  const negv = v.m < 0n;
  let p = pic;
  let tail = "";
  if (p.endsWith("CR") || p.endsWith("DB")) {
    tail = negv ? p.slice(-2) : "  ";
    p = p.slice(0, -2);
  }
  const chars = [...p];
  const pointAt = chars.findIndex((c) => c === "." || c === "V");
  let fl = "", flCount = 0;
  for (const c of chars) {
    if (c === "," || c === "B" || c === "0" && flCount === 0 && false) continue;
    if (fl === "" && "$+-".includes(c)) {
      fl = c;
      flCount = 1;
      continue;
    }
    if (c === fl) {
      flCount++;
      continue;
    }
    break;
  }
  if (flCount < 2) {
    fl = "";
    flCount = 0;
  }
  let intPos = 0, fracPos = 0, seenFl = 0;
  chars.forEach((c, i) => {
    const after = pointAt >= 0 && i > pointAt;
    const isDigit = c === "9" || c === "Z" || c === "*" || fl && c === fl && ++seenFl > 1;
    if (isDigit) after ? fracPos++ : intPos++;
  });
  const a = negv ? -v.m : v.m;
  const scaled = new Dec(a, v.s).scaleTo(fracPos).m.toString().padStart(intPos + fracPos, "0");
  const digits = scaled.slice(-(intPos + fracPos) || void 0);
  let k = 0, sig = false, flSeen = 0, firstFlAt = -1;
  const out = [];
  chars.forEach((c, i) => {
    if (fl && c === fl) {
      flSeen++;
      if (flSeen === 1) {
        firstFlAt = i;
        out.push(" ");
        return;
      }
      const dg = digits[k++];
      if (!sig && dg === "0") out.push(" ");
      else {
        sig = true;
        out.push(dg);
      }
      return;
    }
    switch (c) {
      case "9": {
        sig = true;
        out.push(digits[k++]);
        break;
      }
      case "Z":
      case "*": {
        const dg = digits[k++];
        if (!sig && dg === "0" && !(pointAt >= 0 && i > pointAt)) out.push(c === "*" ? "*" : " ");
        else {
          sig = true;
          out.push(dg);
        }
        break;
      }
      case ",":
        out.push(sig ? "," : fl || chars.includes("*") ? chars.includes("*") ? "*" : " " : " ");
        break;
      case ".":
      case "V":
        if (c === ".") out.push(".");
        sig = true;
        break;
      case "B":
        out.push(" ");
        break;
      case "0":
        out.push("0");
        break;
      case "/":
        out.push("/");
        break;
      case "$":
        out.push("$");
        break;
      case "+":
        out.push(negv ? "-" : "+");
        break;
      case "-":
        out.push(negv ? "-" : " ");
        break;
      default:
        out.push(c);
    }
  });
  if (fl) {
    const sym = fl === "$" ? "$" : fl === "+" ? negv ? "-" : "+" : negv ? "-" : " ";
    let j = out.findIndex((ch, i) => i > firstFlAt && ch !== " " && ch !== ",");
    if (j < 0) j = out.length;
    out[Math.max(firstFlAt, j - 1)] = sym;
  }
  return out.join("") + tail;
}
var ROUNDED = true;
var toInt = (x) => Number(num(x).scaleTo(0).m);
var isNumeric = (x) => x instanceof NumField ? true : /^\d+$/.test(x instanceof AlphaField ? x.value : String(x));
var isAlphabetic = (x) => /^[A-Za-z ]*$/.test(x instanceof AlphaField ? x.value : String(x));

// src/cobol.ts
var CobolError = class extends Error {
  constructor(msg, line) {
    super(`line ${line}: ${msg}`);
    this.line = line;
  }
  line;
};
function normalise(src) {
  const raw = src.replace(/\t/g, "    ").split(/\r?\n/);
  const free = /SOURCE\s+FORMAT\s+(IS\s+)?FREE/i.test(src) || raw.filter((l) => l.trim()).some((l) => /^\S/.test(l) && !/^[\d ]{6}[ *\/-]/.test(l) && !/^\*/.test(l));
  const out = [];
  raw.forEach((l, i) => {
    if (/^\s*>>/.test(l)) return;
    if (free) {
      const t = l.replace(/\*>.*$/, "");
      if (/^\s*\*/.test(t)) return;
      out.push({ text: t, line: i + 1 });
      return;
    }
    if (l.length > 6 && (l[6] === "*" || l[6] === "/")) return;
    if (/^\*/.test(l)) return;
    out.push({ text: l.slice(7, 72), line: i + 1 });
  });
  return out;
}
function tokenize(src) {
  const toks = [];
  for (const { text: text2, line } of normalise(src)) {
    let i = 0;
    while (i < text2.length) {
      const c = text2[i];
      if (c === " " || c === ";" || c === "," && (text2[i + 1] === " " || i + 1 === text2.length)) {
        i++;
        continue;
      }
      if (c === '"' || c === "'") {
        let j = i + 1, s = "";
        while (j < text2.length) {
          if (text2[j] === c) {
            if (text2[j + 1] === c) {
              s += c;
              j += 2;
              continue;
            }
            break;
          }
          s += text2[j++];
        }
        toks.push({ t: "str", v: s, line });
        i = j + 1;
        continue;
      }
      const prev = toks[toks.length - 1];
      if (prev && prev.t === "word" && (prev.v === "PIC" || prev.v === "PICTURE" || prev.v === "IS" && ["PIC", "PICTURE"].includes(toks[toks.length - 2]?.v))) {
        const m = /^\S+/.exec(text2.slice(i));
        let p = m[0];
        let dot = false;
        if (p.endsWith(".")) {
          p = p.slice(0, -1);
          dot = true;
        }
        toks.push({ t: "pic", v: p.toUpperCase(), line });
        if (dot) toks.push({ t: "dot", v: ".", line });
        i += m[0].length;
        continue;
      }
      const num2 = /^[+-]?(\d+(\.\d+)?|\.\d+)(?=[\s,.;)]|$)/.exec(text2.slice(i));
      if (num2 && !(/[+-]/.test(c) && prev && (prev.t === "num" || prev.t === "word" && !KEYWORDS.has(prev.v) || prev.v === ")"))) {
        const v = num2[0];
        toks.push({ t: "num", v, line });
        i += v.length;
        continue;
      }
      const word = /^[A-Za-z0-9][A-Za-z0-9-]*[A-Za-z0-9]|^[A-Za-z0-9]/.exec(text2.slice(i));
      if (word) {
        toks.push({ t: "word", v: word[0].toUpperCase(), line });
        i += word[0].length;
        continue;
      }
      const op = /^(\*\*|>=|<=|<>|[()+\-*\/=<>:])/.exec(text2.slice(i));
      if (op) {
        toks.push({ t: "op", v: op[0], line });
        i += op[0].length;
        continue;
      }
      if (c === ".") {
        toks.push({ t: "dot", v: ".", line });
        i++;
        continue;
      }
      throw new CobolError(`unexpected character '${c}'`, line);
    }
  }
  return toks;
}
var VERBS = /* @__PURE__ */ new Set(["DISPLAY", "ACCEPT", "MOVE", "COMPUTE", "ADD", "SUBTRACT", "MULTIPLY", "DIVIDE", "IF", "ELSE", "END-IF", "EVALUATE", "WHEN", "END-EVALUATE", "PERFORM", "END-PERFORM", "STOP", "GOBACK", "EXIT", "CONTINUE", "INITIALIZE", "GO", "NEXT", "SET", "STRING", "UNSTRING", "INSPECT", "OPEN", "CLOSE", "READ", "WRITE", "REWRITE", "CALL", "SEARCH", "SORT", "END-READ", "END-COMPUTE", "END-ADD", "END-SUBTRACT", "END-MULTIPLY", "END-DIVIDE", "NOT", "ON", "AT"]);
var KEYWORDS = /* @__PURE__ */ new Set([...VERBS, "TO", "FROM", "BY", "INTO", "GIVING", "ROUNDED", "REMAINDER", "UNTIL", "VARYING", "TIMES", "THRU", "THROUGH", "THEN", "AND", "OR", "IS", "EQUAL", "GREATER", "LESS", "THAN", "OTHER", "ALSO", "TRUE", "FALSE", "WITH", "TEST", "BEFORE", "AFTER", "UPON", "ADVANCING", "NO", "RUN", "SIZE", "ERROR", "POSITIVE", "NEGATIVE", "NUMERIC", "ALPHABETIC", "END", "VALUE", "VALUES", "ARE"]);
var FIGS = { ZERO: { k: "fig", v: "ZERO" }, ZEROS: { k: "fig", v: "ZERO" }, ZEROES: { k: "fig", v: "ZERO" }, SPACE: { k: "fig", v: "SPACE" }, SPACES: { k: "fig", v: "SPACE" }, "HIGH-VALUES": { k: "fig", v: "HIGH" }, "LOW-VALUES": { k: "fig", v: "LOW" } };
var UNSUPPORTED = /* @__PURE__ */ new Set(["SET", "STRING", "UNSTRING", "INSPECT", "OPEN", "CLOSE", "READ", "WRITE", "REWRITE", "CALL", "SEARCH", "SORT"]);
function parse(src) {
  const toks = tokenize(src);
  let i = 0;
  const warnings = [];
  const peek = (o = 0) => toks[i + o];
  const at = (v, o = 0) => toks[i + o]?.v === v && toks[i + o]?.t !== "str";
  const take = () => toks[i++];
  const line = () => (toks[i] ?? toks[toks.length - 1])?.line ?? 0;
  const expect = (v) => {
    if (!at(v)) throw new CobolError(`expected ${v} but found ${peek()?.v ?? "end of file"}`, line());
    return take();
  };
  const accept = (...vs) => {
    if (vs.some((v) => at(v))) {
      take();
      return true;
    }
    return false;
  };
  const skipToDot = () => {
    while (i < toks.length && peek().t !== "dot") i++;
    if (i < toks.length) i++;
  };
  let id = "PROGRAM";
  const pidAt = toks.findIndex((t) => t.v === "PROGRAM-ID");
  if (pidAt >= 0) {
    const n = toks[pidAt + 1]?.v === "." ? toks[pidAt + 2] : toks[pidAt + 1];
    if (n) id = n.v;
  }
  const wsAt = toks.findIndex((t, k) => t.v === "WORKING-STORAGE" && toks[k + 1]?.v === "SECTION");
  const procAt = toks.findIndex((t, k) => t.v === "PROCEDURE" && toks[k + 1]?.v === "DIVISION");
  if (procAt < 0) throw new CobolError("no PROCEDURE DIVISION found", 1);
  const data = [];
  if (wsAt >= 0) {
    i = wsAt + 3;
    while (i < procAt) {
      const t = peek();
      if (t.t === "word" && toks[i + 1]?.v === "SECTION") {
        i += 3;
        continue;
      }
      if (t.t !== "num" || !/^\d+$/.test(t.v)) {
        skipToDot();
        continue;
      }
      const level = Number(take().v);
      const name2 = peek().t === "word" && !["PIC", "PICTURE", "VALUE", "VALUES"].includes(peek().v) ? take().v : "FILLER";
      const item = { level, name: name2, line: t.line, conditions: [] };
      while (i < procAt && peek().t !== "dot") {
        if (accept("PIC", "PICTURE")) {
          accept("IS");
          const p = take();
          item.picRaw = p.v;
          item.pic = parsePic(p.v);
          continue;
        }
        if (accept("VALUE", "VALUES")) {
          accept("IS", "ARE");
          item.value = lit();
          while (level === 88 && peek().t !== "dot") {
            const extra = lit();
            item.more = [...item.more ?? [], extra];
          }
          continue;
        }
        if (at("OCCURS") || at("REDEFINES")) {
          warnings.push(`line ${peek().line}: ${peek().v} on ${name2} is not resurrected yet (tables/redefines)`);
        }
        if (at("USAGE") || at("COMP") || at("COMP-3") || at("COMPUTATIONAL") || at("BINARY") || at("PACKED-DECIMAL")) {
        }
        take();
      }
      accept(".");
      if (level === 88) {
        const parent = [...data].reverse().find((d2) => d2.level !== 88);
        if (parent) parent.conditions.push({ name: name2, values: [item.value, ...item.more ?? []] });
        continue;
      }
      data.push(item);
    }
  }
  function lit() {
    const t = take();
    if (t.t === "num") return { k: "num", v: t.v };
    if (t.t === "str") return { k: "str", v: t.v };
    if (t.v === "ALL") {
      const s = take();
      return { k: "str", v: s.v };
    }
    if (FIGS[t.v]) return FIGS[t.v];
    throw new CobolError(`expected a literal but found ${t.v}`, t.line);
  }
  const cond88 = new Set(data.flatMap((d2) => d2.conditions.map((c) => c.name)));
  i = procAt + 2;
  while (i < toks.length && !at(".")) i++;
  accept(".");
  const procStart = i;
  const paraNames = /* @__PURE__ */ new Set();
  for (let k = procStart; k < toks.length; k++) {
    const startOfSentence = k === procStart || toks[k - 1].t === "dot";
    if (startOfSentence && toks[k].t === "word" && !VERBS.has(toks[k].v) && (toks[k + 1]?.t === "dot" || toks[k + 1]?.v === "SECTION" && toks[k + 2]?.t === "dot")) paraNames.add(toks[k].v);
  }
  const paragraphs = [];
  let cur = null;
  while (i < toks.length) {
    const t = peek();
    if (t.t === "word" && paraNames.has(t.v) && (toks[i + 1]?.t === "dot" || toks[i + 1]?.v === "SECTION")) {
      take();
      accept("SECTION");
      accept(".");
      cur = { name: t.v, line: t.line, body: [] };
      paragraphs.push(cur);
      continue;
    }
    if (t.t === "dot") {
      take();
      continue;
    }
    if (!cur) {
      cur = { name: "MAIN", line: t.line, body: [] };
      paragraphs.push(cur);
    }
    cur.body.push(...statements(/* @__PURE__ */ new Set()));
  }
  function statements(stop) {
    const out = [];
    while (i < toks.length) {
      const t = peek();
      if (t.t === "dot") break;
      if (t.t === "word" && stop.has(t.v)) break;
      if (t.t === "word" && paraNames.has(t.v) && toks[i + 1]?.t === "dot" && toks[i - 1]?.t === "dot") break;
      out.push(statement());
    }
    return out;
  }
  function isStmtEnd() {
    const t = peek();
    return !t || t.t === "dot" || t.t === "word" && VERBS.has(t.v);
  }
  function statement() {
    const t = take(), ln = t.line;
    if (t.t !== "word") throw new CobolError(`expected a statement but found '${t.v}'`, ln);
    switch (t.v) {
      case "DISPLAY": {
        const items = [];
        while (!isStmtEnd() && !at("UPON") && !at("WITH")) items.push(primary());
        if (accept("UPON")) take();
        if (accept("WITH")) {
          accept("NO");
          accept("ADVANCING");
          warnings.push(`line ${ln}: DISPLAY WITH NO ADVANCING is shown on its own line`);
        }
        return { k: "display", items, line: ln };
      }
      case "ACCEPT": {
        const target = name();
        if (accept("FROM")) {
          const src2 = take().v;
          warnings.push(`line ${ln}: ACCEPT FROM ${src2} reads the next input line instead`);
        }
        return { k: "accept", target, line: ln };
      }
      case "MOVE": {
        accept("CORRESPONDING");
        const src2 = primary();
        expect("TO");
        const targets = names();
        return { k: "move", src: src2, targets, line: ln };
      }
      case "COMPUTE": {
        const targets = [];
        while (!at("=") && !at("EQUAL")) targets.push({ name: name(), rounded: accept("ROUNDED") });
        take();
        const expr = arith();
        sizeError();
        accept("END-COMPUTE");
        return { k: "compute", targets, expr, line: ln };
      }
      case "ADD":
      case "SUBTRACT":
      case "MULTIPLY":
      case "DIVIDE":
        return arithStmt(t.v, ln);
      case "IF": {
        const cond = condition();
        accept("THEN");
        const then = statements(/* @__PURE__ */ new Set(["ELSE", "END-IF"]));
        let els = [];
        if (accept("ELSE")) els = statements(/* @__PURE__ */ new Set(["END-IF"]));
        accept("END-IF");
        return { k: "if", cond, then, else: els, line: ln };
      }
      case "EVALUATE": {
        const subject = accept("TRUE") ? "TRUE" : arith();
        const whens = [];
        while (accept("WHEN")) {
          const objs = [];
          for (; ; ) {
            if (accept("OTHER")) objs.push("OTHER");
            else if (subject === "TRUE") objs.push(condition());
            else {
              const a = arith();
              if (accept("THRU") || accept("THROUGH")) objs.push({ k: "thru", a, b: arith() });
              else objs.push(a);
            }
            if (at("WHEN") && !isBodyAhead()) {
              take();
              continue;
            }
            break;
          }
          whens.push({ objs, body: statements(/* @__PURE__ */ new Set(["WHEN", "END-EVALUATE"])) });
        }
        accept("END-EVALUATE");
        return { k: "evaluate", subject, whens, line: ln };
      }
      case "PERFORM": {
        let para, thru;
        if (peek()?.t === "word" && paraNames.has(peek().v)) {
          para = take().v;
          if (accept("THRU") || accept("THROUGH")) thru = name();
        }
        const loop = loopClause();
        if (para) return { k: "perform", para, thru, loop, line: ln };
        const body = statements(/* @__PURE__ */ new Set(["END-PERFORM"]));
        expect("END-PERFORM");
        return { k: "perform", body, loop, line: ln };
      }
      case "STOP":
        expect("RUN");
        return { k: "stop", line: ln };
      case "GOBACK":
        return { k: "stop", line: ln };
      case "EXIT":
        accept("PROGRAM") ? null : accept("PARAGRAPH") || accept("SECTION");
        return { k: "exit", line: ln };
      case "CONTINUE":
        return { k: "continue", line: ln };
      case "NEXT":
        expect("SENTENCE");
        warnings.push(`line ${ln}: NEXT SENTENCE treated as CONTINUE`);
        return { k: "continue", line: ln };
      case "INITIALIZE":
        return { k: "initialize", targets: names(), line: ln };
      case "GO": {
        accept("TO");
        const p = name();
        warnings.push(`line ${ln}: GO TO ${p} is a haunted jump; resurrected as a call, review by hand`);
        return { k: "goto", para: p, line: ln };
      }
    }
    if (UNSUPPORTED.has(t.v)) throw new CobolError(`${t.v} is not supported yet (files, strings and calls are on the roadmap)`, ln);
    throw new CobolError(`unknown statement '${t.v}'`, ln);
  }
  function isBodyAhead() {
    return false;
  }
  function sizeError() {
    if (at("ON") || at("SIZE")) {
      accept("ON");
      expect("SIZE");
      expect("ERROR");
      warnings.push(`line ${line()}: ON SIZE ERROR branch ignored`);
      statements(/* @__PURE__ */ new Set(["NOT", "END-COMPUTE", "END-ADD", "END-SUBTRACT", "END-MULTIPLY", "END-DIVIDE"]));
    }
    if (at("NOT") && at("ON", 1)) {
      take();
      take();
      expect("SIZE");
      expect("ERROR");
      statements(/* @__PURE__ */ new Set(["END-COMPUTE", "END-ADD", "END-SUBTRACT", "END-MULTIPLY", "END-DIVIDE"]));
    }
  }
  function loopClause() {
    let after = false;
    if (accept("WITH")) {
      expect("TEST");
      after = accept("AFTER");
      if (!after) expect("BEFORE");
    }
    if (accept("UNTIL")) return { k: "until", cond: condition(), after };
    if (accept("VARYING")) {
      const v = name();
      expect("FROM");
      const from = arith();
      expect("BY");
      const by = arith();
      expect("UNTIL");
      return { k: "varying", v, from, by, cond: condition(), after };
    }
    if (!isStmtEnd() && (peek().t === "num" || peek().t === "word") && at("TIMES", 1)) {
      const n = primary();
      take();
      return { k: "times", n };
    }
    return { k: "once" };
  }
  function arithStmt(verb, ln) {
    const srcs = [];
    const sep = verb === "ADD" ? ["TO", "GIVING"] : verb === "SUBTRACT" ? ["FROM"] : verb === "MULTIPLY" ? ["BY"] : ["INTO", "BY"];
    while (!sep.some((s) => at(s))) srcs.push(primary());
    const kw = take().v;
    const targetsOrOps = [];
    while (!isStmtEnd() && !at("GIVING") && !at("REMAINDER") && !at("ON") && !at("SIZE")) {
      const e = primary();
      targetsOrOps.push({ name: e.k === "ref" ? e.name : "", rounded: accept("ROUNDED"), e });
    }
    const sum = (xs) => xs.reduce((a, b) => ({ k: "bin", op: "+", a, b }));
    let res;
    if (kw === "GIVING") {
      res = { k: "arith", verb, targets: targetsOrOps.map((x) => ({ name: x.name, rounded: x.rounded })), expr: sum(srcs), giving: true, line: ln };
    } else if (accept("GIVING")) {
      const targets = [];
      while (!isStmtEnd() && !at("REMAINDER") && !at("ON") && !at("SIZE")) targets.push({ name: name(), rounded: accept("ROUNDED") });
      const other = targetsOrOps.map((x) => x.e);
      let expr;
      if (verb === "ADD") expr = sum([...srcs, ...other]);
      else if (verb === "SUBTRACT") expr = { k: "bin", op: "-", a: other[0], b: sum(srcs) };
      else if (verb === "MULTIPLY") expr = { k: "bin", op: "*", a: srcs[0], b: other[0] };
      else expr = kw === "INTO" ? { k: "bin", op: "/", a: other[0], b: srcs[0] } : { k: "bin", op: "/", a: srcs[0], b: other[0] };
      let remainder;
      if (accept("REMAINDER")) {
        const r = name();
        const dividend = kw === "INTO" ? other[0] : srcs[0], divisor = kw === "INTO" ? srcs[0] : other[0];
        remainder = { name: r, expr: { k: "bin", op: "-", a: dividend, b: { k: "bin", op: "*", a: { k: "ref", name: targets[0].name }, b: divisor } } };
      }
      res = { k: "arith", verb, targets, expr, giving: true, remainder, line: ln };
    } else {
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
  function name() {
    const t = take();
    if (!t || t.t !== "word") throw new CobolError(`expected a data name but found ${t?.v}`, t?.line ?? line());
    if (accept("OF") || accept("IN")) take();
    return t.v;
  }
  function names() {
    const n = [name()];
    while (!isStmtEnd() && peek().t === "word" && !KEYWORDS.has(peek().v)) n.push(name());
    return n;
  }
  function primary() {
    const t = peek();
    if (!t) throw new CobolError("unexpected end of program", line());
    if (t.t === "num") {
      take();
      return { k: "lit", v: { k: "num", v: t.v } };
    }
    if (t.t === "str") {
      take();
      return { k: "lit", v: { k: "str", v: t.v } };
    }
    if (t.t === "word" && FIGS[t.v]) {
      take();
      return { k: "lit", v: FIGS[t.v] };
    }
    if (t.v === "(") {
      take();
      const e = arith();
      expect(")");
      return e;
    }
    if (t.v === "-") {
      take();
      return { k: "neg", a: primary() };
    }
    if (t.v === "+") {
      take();
      return primary();
    }
    if (t.t === "word" && t.v === "FUNCTION") throw new CobolError(`intrinsic FUNCTION ${toks[i + 1]?.v} is not supported yet`, t.line);
    if (t.t === "word") return { k: "ref", name: name() };
    throw new CobolError(`unexpected '${t.v}'`, t.line);
  }
  function arith() {
    let a = term();
    while (at("+") || at("-")) {
      const op = take().v;
      a = { k: "bin", op, a, b: term() };
    }
    return a;
  }
  function term() {
    let a = factor();
    while (at("*") || at("/")) {
      const op = take().v;
      a = { k: "bin", op, a, b: factor() };
    }
    return a;
  }
  function factor() {
    const a = primary();
    if (at("**")) {
      take();
      return { k: "bin", op: "**", a, b: factor() };
    }
    return a;
  }
  function condition() {
    let a = andCond();
    while (accept("OR")) a = { k: "or", a, b: andCond() };
    return a;
  }
  function andCond() {
    let a = notCond();
    while (accept("AND")) a = { k: "and", a, b: notCond() };
    return a;
  }
  function notCond() {
    if (at("NOT") && !isRelAhead()) {
      take();
      return { k: "not", a: notCond() };
    }
    if (at("(") && parenIsCondition()) {
      take();
      const c = condition();
      expect(")");
      return c;
    }
    return relation();
  }
  function isRelAhead() {
    return false;
  }
  function parenIsCondition() {
    let depth = 0;
    for (let k = i; k < toks.length; k++) {
      const v = toks[k].v;
      if (v === "(") depth++;
      else if (v === ")") {
        depth--;
        if (depth === 0) return false;
      } else if (depth >= 1 && toks[k].t !== "str" && ["=", ">", "<", ">=", "<=", "<>", "AND", "OR", "EQUAL", "GREATER", "LESS", "NOT"].includes(v)) return true;
      if (toks[k].t === "dot") return false;
    }
    return false;
  }
  function relation() {
    const t = peek();
    if (t.t === "word" && cond88.has(t.v)) {
      take();
      return { k: "cond88", name: t.v };
    }
    const a = arith();
    accept("IS");
    let negate2 = accept("NOT");
    if (at("POSITIVE") || at("NEGATIVE") || at("ZERO") && !at("=", -1)) {
      const sign = take().v;
      const c2 = { k: "sign", a, sign };
      return negate2 ? { k: "not", a: c2 } : c2;
    }
    if (at("NUMERIC") || at("ALPHABETIC")) {
      const cls = take().v;
      const c2 = { k: "class", a, cls };
      return negate2 ? { k: "not", a: c2 } : c2;
    }
    let op;
    if (accept("=") || accept("EQUAL") && (accept("TO"), true)) op = "=";
    else if (accept("<>")) op = "<>";
    else if (accept(">=")) op = ">=";
    else if (accept("<=")) op = "<=";
    else if (accept(">")) op = ">";
    else if (accept("<")) op = "<";
    else if (accept("GREATER")) {
      accept("THAN");
      if (accept("OR")) {
        expect("EQUAL");
        accept("TO");
        op = ">=";
      } else op = ">";
    } else if (accept("LESS")) {
      accept("THAN");
      if (accept("OR")) {
        expect("EQUAL");
        accept("TO");
        op = "<=";
      } else op = "<";
    } else throw new CobolError(`expected a comparison after ${show(a)} but found ${peek()?.v}`, line());
    if (accept("TO")) {
    }
    const b = arith();
    const c = { k: "rel", op, a, b };
    if (negate2) return op === "=" ? { ...c, op: "<>" } : { k: "not", a: c };
    return c;
  }
  return { id, data, paragraphs, warnings, lines: src.split(/\r?\n/).length };
}
function show(e) {
  switch (e.k) {
    case "lit":
      return e.v.k === "str" ? `"${e.v.v}"` : e.v.k === "fig" ? e.v.v : e.v.v;
    case "ref":
      return e.name;
    case "neg":
      return `-${show(e.a)}`;
    case "bin":
      return `${show(e.a)} ${e.op} ${show(e.b)}`;
  }
}

// src/transpile.ts
var camel = (s) => s.toLowerCase().replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase()).replace(/^(\d)/, "_$1");
var RESERVED = /* @__PURE__ */ new Set(["break", "case", "class", "const", "continue", "default", "delete", "do", "else", "export", "for", "function", "if", "in", "new", "return", "switch", "this", "throw", "try", "var", "void", "while", "with", "io", "ws", "d"]);
function resurrect(p) {
  const fieldNames = {};
  const used = /* @__PURE__ */ new Set();
  for (const it of p.data) {
    if (!it.pic || it.name === "FILLER") continue;
    let n = camel(it.name.replace(/^WS-/, ""));
    if (RESERVED.has(n) || used.has(n)) n = camel(it.name);
    if (RESERVED.has(n) || used.has(n)) n = n + "_" + it.line;
    used.add(n);
    fieldNames[it.name] = n;
  }
  const fnNames = {};
  for (const para of p.paragraphs) {
    let n = camel(para.name);
    if (RESERVED.has(n) || used.has(n)) n = n + "Para";
    used.add(n);
    fnNames[para.name] = n;
  }
  const entry = camel(p.id);
  const items = new Map(p.data.map((d2) => [d2.name, d2]));
  const cond88 = new Map(p.data.flatMap((d2) => d2.conditions.map((c) => [c.name, { parent: d2.name, values: c.values }])));
  const gen = (ts) => {
    const T = (s) => ts ? s : "";
    const L = [];
    let ind = 0;
    const w = (s) => L.push(s ? "  ".repeat(ind) + s : "");
    const ref = (name, line) => {
      const f = fieldNames[name];
      if (!f) {
        if (items.has(name)) throw new CobolError(`${name} is a group item; group moves are not resurrected yet`, line);
        throw new CobolError(`unknown data name ${name}`, line);
      }
      return `ws.${f}`;
    };
    const lit = (v) => v.k === "str" ? JSON.stringify(v.v) : v.k === "fig" ? v.v === "ZERO" ? "ZERO" : "SPACES" : /^[+-]?\d+$/.test(v.v) ? String(Number(v.v)) : `d("${v.v}")`;
    const ex = (e, line) => {
      switch (e.k) {
        case "lit":
          return lit(e.v);
        case "ref":
          return ref(e.name, line);
        case "neg":
          return `neg(${ex(e.a, line)})`;
        case "bin":
          return `${{ "+": "add", "-": "sub", "*": "mul", "/": "div", "**": "pow" }[e.op]}(${ex(e.a, line)}, ${ex(e.b, line)})`;
      }
    };
    const cond = (c, line) => {
      switch (c.k) {
        case "rel":
          return `${{ "=": "eq", "<>": "ne", ">": "gt", "<": "lt", ">=": "ge", "<=": "le" }[c.op]}(${ex(c.a, line)}, ${ex(c.b, line)})`;
        case "and":
          return `${wrap(c.a, "or", line)} && ${wrap(c.b, "or", line)}`;
        case "or":
          return `${cond(c.a, line)} || ${cond(c.b, line)}`;
        case "not":
          return `!(${cond(c.a, line)})`;
        case "cond88": {
          const k = cond88.get(c.name);
          const r = ref(k.parent, line);
          const parts = k.values.map((v) => `eq(${r}, ${lit(v)})`);
          return parts.length > 1 ? `(${parts.join(" || ")})` : parts[0];
        }
        case "sign":
          return c.sign === "POSITIVE" ? `gt(${ex(c.a, line)}, 0)` : c.sign === "NEGATIVE" ? `lt(${ex(c.a, line)}, 0)` : `eq(${ex(c.a, line)}, 0)`;
        case "class":
          return c.cls === "NUMERIC" ? `isNumeric(${ex(c.a, line)})` : `isAlphabetic(${ex(c.a, line)})`;
      }
    };
    const wrap = (c, k, line) => c.k === k ? `(${cond(c, line)})` : cond(c, line);
    const set = (name, val, rounded, line) => w(`${ref(name, line)}.set(${val}${rounded ? ", ROUNDED" : ""});`);
    const calls = (from, thru, line) => {
      const names = p.paragraphs.map((x) => x.name);
      const a = names.indexOf(from), b = thru ? names.indexOf(thru) : a;
      if (a < 0 || b < a) throw new CobolError(`PERFORM ${from}${thru ? " THRU " + thru : ""}: paragraph not found`, line);
      return names.slice(a, b + 1).map((n) => `${fnNames[n]}();`);
    };
    const block = (body) => {
      ind++;
      body.forEach(stmt);
      ind--;
    };
    function stmt(s) {
      const ln = s.line;
      switch (s.k) {
        case "display":
          w(`io.display(${s.items.map((e) => ex(e, ln)).join(", ")});`);
          break;
        case "accept":
          w(`io.accept(${ref(s.target, ln)});`);
          break;
        case "move":
          w(`move(${ex(s.src, ln)}, ${s.targets.map((t) => ref(t, ln)).join(", ")});`);
          break;
        case "compute":
          s.targets.forEach((t) => set(t.name, ex(s.expr, ln), t.rounded, ln));
          break;
        case "arith": {
          if (s.giving) {
            s.targets.forEach((t) => set(t.name, ex(s.expr, ln), t.rounded, ln));
            if (s.remainder) set(s.remainder.name, ex(s.remainder.expr, ln), false, ln);
            break;
          }
          const fn = { ADD: "add", SUBTRACT: "sub", MULTIPLY: "mul", DIVIDE: "div" }[s.verb];
          s.targets.forEach((t) => set(t.name, `${fn}(${ref(t.name, ln)}, ${ex(s.expr, ln)})`, t.rounded, ln));
          break;
        }
        case "if": {
          w(`if (${cond(s.cond, ln)}) {`);
          block(s.then);
          if (s.else.length) {
            w("} else {");
            block(s.else);
          }
          w("}");
          break;
        }
        case "evaluate": {
          s.whens.forEach((wh, k) => {
            const tests = wh.objs.map((o) => {
              if (o === "OTHER") return "true";
              if (s.subject === "TRUE") return cond(o, ln);
              const subj = ex(s.subject, ln);
              if (o.k === "thru") return `(ge(${subj}, ${ex(o.a, ln)}) && le(${subj}, ${ex(o.b, ln)}))`;
              return `eq(${subj}, ${ex(o, ln)})`;
            });
            const other = tests.includes("true");
            if (other) w(k === 0 ? "{" : "} else {");
            else w(`${k === 0 ? "" : "} else "}if (${tests.join(" || ")}) {`);
            block(wh.body);
          });
          if (s.whens.length) w("}");
          break;
        }
        case "perform": {
          const body = () => {
            if (s.para) calls(s.para, s.thru, ln).forEach((c) => w(c));
            else block0(s.body);
          };
          const block0 = (b) => b.forEach(stmt);
          const lp = s.loop;
          if (lp.k === "once") {
            if (s.para) body();
            else {
              w("{");
              block(s.body);
              w("}");
            }
            break;
          }
          if (lp.k === "times") {
            w(`for (let n = toInt(${ex(lp.n, ln)}); n > 0; n--) {`);
            ind++;
            body();
            ind--;
            w("}");
            break;
          }
          if (lp.k === "until") {
            if (lp.after) {
              w("do {");
              ind++;
              body();
              ind--;
              w(`} while (!(${cond(lp.cond, ln)}));`);
            } else {
              w(`while (!(${cond(lp.cond, ln)})) {`);
              ind++;
              body();
              ind--;
              w("}");
            }
            break;
          }
          const v = ref(lp.v, ln);
          w(`for (move(${ex(lp.from, ln)}, ${v}); !(${cond(lp.cond, ln)}); ${v}.set(add(${v}, ${ex(lp.by, ln)}))) {`);
          ind++;
          body();
          ind--;
          w("}");
          break;
        }
        case "stop":
          w("throw new StopRun(); // STOP RUN");
          break;
        case "exit":
          w("// EXIT");
          break;
        case "continue":
          w("// CONTINUE");
          break;
        case "initialize":
          w(`initialize(${s.targets.map((t) => ref(t, ln)).join(", ")});`);
          break;
        case "goto":
          w(`${fnNames[s.para] ?? camel(s.para)}(); return; // was GO TO ${s.para}: review by hand`);
          break;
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
      const f = fieldNames[it.name];
      if (!f || !it.pic) continue;
      const pic = it.pic;
      const ctor = pic.kind === "X" ? `new AlphaField(${pic.len})` : pic.kind === "9" ? `new NumField(${pic.digits}, ${pic.scale}, ${pic.signed})` : `new EditedField(${JSON.stringify(pic.pic)})`;
      w(`${f}: ${ctor},`.padEnd(46) + ` // ${it.name} PIC ${it.picRaw}`);
    }
    ind--;
    w("};");
    for (const it of p.data) {
      const f = fieldNames[it.name];
      if (f && it.value) w(`move(${lit(it.value)}, ws.${f});`);
    }
    w("");
    for (const para of p.paragraphs) {
      w(`function ${fnNames[para.name]}()${T(": void")} {`.replace("()" + T(": void") + " {", `()${T(": void")} {`) + `  // ${para.name}`);
      ind++;
      para.body.forEach(stmt);
      ind--;
      w("}");
      w("");
    }
    w("// COBOL runs paragraphs top to bottom until STOP RUN.");
    w("try {");
    ind++;
    w(p.paragraphs.map((x) => `${fnNames[x.name]}();`).join(" "));
    ind--;
    w(`} catch (e) {`);
    ind++;
    w("if (!(e instanceof StopRun)) throw e;");
    ind--;
    w("}");
    w("return io.out;");
    ind--;
    w("}");
    return L.join("\n") + "\n";
  };
  return { ts: gen(true), js: gen(false), fieldNames, fnNames, entry };
}

// src/run.ts
function runResurrected(js, entry, input, maxMs = 2e3) {
  const names = Object.keys(runtime_exports).filter((k) => k !== "default");
  const t0 = performance.now();
  try {
    const guard = `const __t0 = Date.now();
`;
    const body = guard + js.replace(/while \(/g, "while (__tick() && ").replace(/for \(([^;]*); /g, "for ($1; __tick() && ") + `
return ${entry}(input);`;
    const tick = () => {
      if (performance.now() - t0 > maxMs) throw new Error(`stopped after ${maxMs} ms (endless loop?)`);
      return true;
    };
    const fn = new Function(...names, "__tick", "input", body);
    const out = fn(...names.map((n) => runtime_exports[n]), tick, input);
    return { out, ms: performance.now() - t0 };
  } catch (e) {
    return { out: [], error: e?.message ?? String(e), ms: performance.now() - t0 };
  }
}

// src/analyze.ts
var human = (n) => n.replace(/^(WS|W|E|WK|L|LS)-/, "").toLowerCase().replace(/-/g, " ");
function describePic(d2) {
  const p = d2.pic;
  if (!p) return "group";
  if (p.kind === "X") return `text, ${p.len} chars`;
  if (p.kind === "9") {
    const ints = p.digits - p.scale;
    const max = (ints ? "9".repeat(ints).replace(/\B(?=(\d{3})+(?!\d))/g, ",") : "0") + (p.scale ? "." + "9".repeat(p.scale) : "");
    return `${p.signed ? "signed " : ""}number up to ${max}`;
  }
  return `formatted for print as ${p.pic}`;
}
var OPW = { "+": "+", "-": "\u2212", "*": "\xD7", "/": "\xF7", "**": "^" };
function words(e, top = true) {
  switch (e.k) {
    case "lit":
      return e.v.k === "str" ? `"${e.v.v}"` : e.v.k === "fig" ? e.v.v === "ZERO" ? "0" : "blank" : e.v.v.replace(/^\./, "0.");
    case "ref":
      return human(e.name);
    case "neg":
      return `\u2212${words(e.a, false)}`;
    case "bin": {
      const s = `${words(e.a, false)} ${OPW[e.op]} ${words(e.b, false)}`;
      return top || e.op === "*" || e.op === "/" || e.op === "**" ? s : `(${s})`;
    }
  }
}
var REL = { "=": "=", "<>": "\u2260", ">": ">", "<": "<", ">=": "\u2265", "<=": "\u2264" };
var INV = { "=": "<>", "<>": "=", ">": "<=", "<": ">=", ">=": "<", "<=": ">" };
function condWords(c, p) {
  switch (c.k) {
    case "rel":
      return `${words(c.a)} ${REL[c.op]} ${words(c.b)}`;
    case "and":
      return `${condWords(c.a, p)} and ${condWords(c.b, p)}`;
    case "or":
      return `${condWords(c.a, p)} or ${condWords(c.b, p)}`;
    case "not":
      return c.a.k === "rel" ? condWords({ ...c.a, op: INV[c.a.op] }, p) : `not (${condWords(c.a, p)})`;
    case "cond88":
      return human(c.name);
    case "sign":
      return `${words(c.a)} is ${c.sign.toLowerCase()}`;
    case "class":
      return `${words(c.a)} is ${c.cls.toLowerCase()}`;
  }
}
var negate = (c) => c.k === "rel" ? { ...c, op: INV[c.op] } : { k: "not", a: c };
function constantsOf(x, out = []) {
  if (!x || typeof x !== "object") return out;
  const o = x;
  if (o.k === "lit" && o.v?.k === "num") {
    const v = o.v.v.replace(/^\./, "0.");
    if (!["0", "1"].includes(v)) out.push(v);
  }
  for (const k of Object.keys(o)) if (k !== "v" || o.k !== "lit") constantsOf(o[k], out);
  return out;
}
function skeleton(p) {
  const fields = new Map(p.data.map((d2) => [d2.name, d2]));
  const isPrint = (n) => fields.get(n)?.pic?.kind === "E";
  const nodes = p.paragraphs.map((x, i) => ({ id: x.name, stmts: 0, reads: [], writes: [], entry: i === 0, line: x.line }));
  const node = new Map(nodes.map((n) => [n.id, n]));
  const edges = [];
  const rules = [];
  const inputs = [];
  const outputs = [];
  let statements = 0, decisions = 0, loops = 0;
  const refs = (x, out) => {
    if (!x || typeof x !== "object") return;
    const o = x;
    if (o.k === "ref") out.add(o.name);
    for (const k of Object.keys(o)) refs(o[k], out);
  };
  const precision = (name, rounded) => {
    const pic = fields.get(name)?.pic;
    if (!pic || pic.kind !== "9") return "";
    return pic.scale ? ` (${pic.scale} decimal${pic.scale > 1 ? "s" : ""}, ${rounded ? "rounded" : "truncated"})` : rounded ? " (rounded to whole number)" : " (whole number, decimals dropped)";
  };
  const walk = (body, ctx, para) => {
    const n = node.get(para);
    for (const s of body) {
      statements++;
      n.stmts++;
      const r = /* @__PURE__ */ new Set(), w = /* @__PURE__ */ new Set();
      const rule = (then, extra) => rules.push({ when: ctx.map((c) => condWords(c, p)), then, line: s.line, constants: [.../* @__PURE__ */ new Set([...constantsOf(ctx), ...constantsOf(extra)])], para });
      switch (s.k) {
        case "accept":
          w.add(s.target);
          {
            const d2 = fields.get(s.target);
            inputs.push({ name: s.target, human: human(s.target), type: d2 ? describePic(d2) : "?" });
          }
          break;
        case "display":
          refs(s.items, r);
          outputs.push(s.items.map((e) => e.k === "lit" ? e.v.k === "str" ? e.v.v : words(e) : `\u2039${human(e.name ?? "")}\u203A`).join("").trim());
          break;
        case "move":
          refs(s.src, r);
          s.targets.forEach((t) => w.add(t));
          if (!s.targets.every(isPrint)) rule(`set ${s.targets.filter((t) => !isPrint(t)).map(human).join(", ")} to ${words(s.src)}`, s.src);
          break;
        case "compute":
          refs(s.expr, r);
          s.targets.forEach((t) => {
            w.add(t.name);
            rule(`${human(t.name)} = ${words(s.expr)}${precision(t.name, t.rounded)}`, s.expr);
          });
          break;
        case "arith": {
          refs(s.expr, r);
          s.targets.forEach((t) => {
            w.add(t.name);
            if (s.giving) rule(`${human(t.name)} = ${words(s.expr)}${precision(t.name, t.rounded)}`, s.expr);
            else {
              const op = { ADD: "add", SUBTRACT: "subtract", MULTIPLY: "multiply", DIVIDE: "divide" }[s.verb];
              const prep = { ADD: "to", SUBTRACT: "from", MULTIPLY: "by", DIVIDE: "by" }[s.verb];
              rule(`${op} ${words(s.expr)} ${prep} ${human(t.name)}${precision(t.name, t.rounded)}`, s.expr);
            }
          });
          if (s.remainder) w.add(s.remainder.name);
          break;
        }
        case "if":
          decisions++;
          refs(s.cond, r);
          walk(s.then, [...ctx, s.cond], para);
          if (s.else.length) walk(s.else, [...ctx, negate(s.cond)], para);
          break;
        case "evaluate": {
          decisions++;
          let prev = [];
          for (const wh of s.whens) {
            const conds = wh.objs.filter((o) => o !== "OTHER").map((o) => s.subject === "TRUE" ? o : o.k === "thru" ? { k: "and", a: { k: "rel", op: ">=", a: s.subject, b: o.a }, b: { k: "rel", op: "<=", a: s.subject, b: o.b } } : { k: "rel", op: "=", a: s.subject, b: o });
            const own = conds.length ? [conds.reduce((a, b) => ({ k: "or", a, b }))] : [];
            refs(conds, r);
            const label = own.length ? own : prev.length ? [{ k: "not", a: prev.reduce((a, b) => ({ k: "or", a, b })) }] : [];
            walk(wh.body, [...ctx, ...label], para);
            prev = [...prev, ...own];
          }
          break;
        }
        case "perform": {
          const lp = s.loop;
          if (lp.k !== "once") {
            loops++;
            refs(lp, r);
          }
          const label = lp.k === "times" ? `\xD7 ${words(lp.n)}` : lp.k === "until" ? `until ${condWords(lp.cond, p)}` : lp.k === "varying" ? `for each ${human(lp.v)} until ${condWords(lp.cond, p)}` : "";
          if (lp.k === "varying") w.add(lp.v);
          if (s.para) {
            const names = p.paragraphs.map((x) => x.name);
            const a = names.indexOf(s.para), b = s.thru ? names.indexOf(s.thru) : a;
            for (const t of names.slice(a, b + 1)) edges.push({ from: para, to: t, kind: lp.k === "once" ? "call" : "loop", label });
            if (lp.k !== "once") rule(`repeat ${s.para ? human(s.para) : "steps"} ${label}`, lp);
          } else {
            if (lp.k !== "once") rule(`repeat the steps below ${label}`, lp);
            walk(s.body, ctx, para);
          }
          break;
        }
        case "goto":
          edges.push({ from: para, to: s.para, kind: "jump", label: "GO TO" });
          break;
        case "initialize":
          s.targets.forEach((t) => w.add(t));
          break;
      }
      r.forEach((x) => fields.has(x) && !n.reads.includes(x) && n.reads.push(x));
      w.forEach((x) => fields.has(x) && !n.writes.includes(x) && n.writes.push(x));
    }
  };
  p.paragraphs.forEach((x) => walk(x.body, [], x.name));
  const counts = /* @__PURE__ */ new Map();
  rules.forEach((r) => r.constants.forEach((c) => counts.set(c, (counts.get(c) ?? 0) + 1)));
  const constants = [...counts].map(([value, uses]) => ({ value, uses })).sort((a, b) => b.uses - a.uses);
  const fieldCount = p.data.filter((d2) => d2.pic).length;
  const sk = {
    stats: { lines: p.lines, paragraphs: p.paragraphs.length, fields: fieldCount, statements, rules: rules.length, decisions, loops },
    nodes,
    edges,
    rules,
    inputs,
    outputs,
    constants,
    spec: ""
  };
  sk.spec = specMarkdown(p, sk);
  return sk;
}
function specMarkdown(p, sk) {
  const L = [];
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
  p.data.filter((d2) => d2.pic).forEach((d2) => L.push(`- **${human(d2.name)}** (${d2.name}): ${describePic(d2)}${d2.value ? `, starts as ${d2.value.k === "fig" ? d2.value.v.toLowerCase() : d2.value.v}` : ""}`));
  L.push("", "## Acceptance", "", "- For every recorded case, the resurrected program SHALL print exactly the same lines as the original COBOL program (golden master, byte for byte).", "- Arithmetic SHALL keep COBOL fixed-point semantics: decimals beyond a field are dropped unless the statement says ROUNDED; digits beyond a field's size are dropped.");
  if (p.warnings.length) {
    L.push("", "## Needs a human", "");
    p.warnings.forEach((w) => L.push(`- ${w}`));
  }
  return L.join("\n") + "\n";
}
export {
  CobolError,
  condWords,
  describePic,
  human,
  normalise,
  parse,
  resurrect,
  runResurrected,
  runtime_exports as runtime,
  show,
  skeleton,
  specMarkdown,
  tokenize,
  words
};
