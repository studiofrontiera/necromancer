// Necromancer runtime: COBOL-exact fixed-point numbers and fields, used by the
// resurrected (generated) code. Small on purpose, so the generated code stays readable.

/** Exact decimal: value = m / 10^s. */
export class Dec {
  constructor(readonly m: bigint, readonly s: number) {}
  static of(x: Dec | number | string | bigint): Dec {
    if (x instanceof Dec) return x;
    if (typeof x === "bigint") return new Dec(x, 0);
    const t = String(x).trim();
    const mt = /^([+-])?(\d*)(?:\.(\d*))?$/.exec(t);
    if (!mt || (mt[2] === "" && !mt[3])) return new Dec(0n, 0);
    const frac = mt[3] ?? "";
    const m = BigInt((mt[2] || "0") + frac);
    return new Dec(mt[1] === "-" ? -m : m, frac.length);
  }
  scaleTo(s: number, round = false): Dec {
    if (s >= this.s) return new Dec(this.m * 10n ** BigInt(s - this.s), s);
    const f = 10n ** BigInt(this.s - s);
    let q = this.m / f; // truncates toward zero
    if (round) { const r = this.m % f; const twice = (r < 0n ? -r : r) * 2n; if (twice >= f) q += this.m < 0n ? -1n : 1n; }
    return new Dec(q, s);
  }
  add(o: Dec): Dec { const s = Math.max(this.s, o.s); return new Dec(this.scaleTo(s).m + o.scaleTo(s).m, s); }
  sub(o: Dec): Dec { return this.add(new Dec(-o.m, o.s)); }
  mul(o: Dec): Dec { return new Dec(this.m * o.m, this.s + o.s); }
  div(o: Dec, s = DIV_SCALE): Dec {
    if (o.m === 0n) throw new RangeError("SIZE ERROR: division by zero");
    // (a/10^as) / (b/10^bs) at scale s  =>  a * 10^(s - as + bs) / b
    const k = s - this.s + o.s;
    const num = k >= 0 ? this.m * 10n ** BigInt(k) : this.m / 10n ** BigInt(-k);
    return new Dec(num / o.m, s);
  }
  pow(o: Dec): Dec {
    const n = Number(o.scaleTo(0).m);
    if (n < 0) return Dec.of(1).div(this.pow(Dec.of(-n)));
    let r = Dec.of(1); for (let i = 0; i < n; i++) r = r.mul(this);
    return r;
  }
  cmp(o: Dec): number { const s = Math.max(this.s, o.s); const a = this.scaleTo(s).m, b = o.scaleTo(s).m; return a < b ? -1 : a > b ? 1 : 0; }
  neg(): Dec { return new Dec(-this.m, this.s); }
  isZero(): boolean { return this.m === 0n; }
  toString(): string {
    const neg = this.m < 0n, d = (neg ? -this.m : this.m).toString().padStart(this.s + 1, "0");
    return (neg ? "-" : "") + (this.s ? d.slice(0, -this.s) + "." + d.slice(-this.s) : d);
  }
}
/** Scale used for intermediate division results (GnuCOBOL keeps enough digits for 2-decimal money). */
export const DIV_SCALE = 18;

export type Pic =
  | { kind: "X"; len: number }
  | { kind: "9"; digits: number; scale: number; signed: boolean }
  | { kind: "E"; pic: string; len: number };

/** Expand "9(3)V99" into "999V99" and classify it. */
export function parsePic(raw: string): Pic {
  const p = raw.toUpperCase().replace(/(.)\((\d+)\)/g, (_, c, n) => c.repeat(Number(n)));
  if (/^[XA]+$/.test(p)) return { kind: "X", len: p.length };
  if (/^S?[9V]+$/.test(p) && (p.match(/V/g) ?? []).length <= 1) {
    const [i, f = ""] = p.replace("S", "").split("V");
    return { kind: "9", digits: i.length + f.length, scale: f.length, signed: p.startsWith("S") };
  }
  return { kind: "E", pic: p, len: p.replace(/V/g, "").length + (/CR|DB/.test(p) ? 0 : 0) };
}

export class NumField {
  value = new Dec(0n, 0);
  constructor(readonly digits: number, readonly scale: number, readonly signed: boolean) { this.value = new Dec(0n, scale); }
  /** COBOL store: drop extra decimals (or round), drop high-order digits, drop sign if unsigned. */
  set(x: Val, rounded = false): void {
    let d = Dec.of(num(x)).scaleTo(this.scale, rounded);
    const lim = 10n ** BigInt(this.digits);
    let m = d.m % lim;
    if (!this.signed && m < 0n) m = -m;
    this.value = new Dec(m, this.scale);
  }
  display(): string {
    const neg = this.value.m < 0n, a = (neg ? -this.value.m : this.value.m).toString().padStart(this.digits, "0");
    const body = this.scale ? a.slice(0, this.digits - this.scale) + "." + a.slice(this.digits - this.scale) : a;
    return (this.signed ? (neg ? "-" : "+") : "") + body;
  }
}
export class AlphaField {
  value: string;
  constructor(readonly len: number) { this.value = " ".repeat(len); }
  set(s: string): void { this.value = s.slice(0, this.len).padEnd(this.len, " "); }
  display(): string { return this.value; }
}
export class EditedField {
  value: string;
  constructor(readonly pic: string) { this.value = " ".repeat(pic.length); }
  set(x: Val): void { this.value = formatEdited(this.pic, Dec.of(num(x))); }
  display(): string { return this.value; }
}
export type Field = NumField | AlphaField | EditedField;
export type Val = Field | Dec | number | string | Figurative;
export type Figurative = { fig: "ZERO" | "SPACE" | "HIGH" | "LOW" };
export const ZERO: Figurative = { fig: "ZERO" }, SPACES: Figurative = { fig: "SPACE" };

/** Numeric value of anything. */
export function num(x: Val): Dec {
  if (x instanceof Dec) return x;
  if (x instanceof NumField) return x.value;
  if (x instanceof AlphaField || x instanceof EditedField) return Dec.of(x.value.replace(/[^0-9.+-]/g, ""));
  if (typeof x === "object") return Dec.of(0);
  return Dec.of(x);
}
function text(x: Val, len?: number): string {
  if (x instanceof AlphaField || x instanceof EditedField) return x.value;
  if (x instanceof NumField) return x.display().replace(/[+.-]/g, "");
  if (typeof x === "object" && "fig" in x) return (x.fig === "ZERO" ? "0" : " ").repeat(len ?? 1);
  if (x instanceof Dec) return x.toString();
  return String(x);
}

/** MOVE source TO target, with COBOL conversion rules. */
export function move(src: Val, ...targets: Field[]): void {
  for (const t of targets) {
    if (t instanceof AlphaField) t.set(typeof src === "object" && "fig" in src ? text(src, t.len) : text(src));
    else if (t instanceof NumField) t.set(src instanceof AlphaField ? Dec.of(src.value.trim() || "0") : typeof src === "object" && "fig" in src ? 0 : src);
    else t.set(typeof src === "object" && "fig" in src ? 0 : src);
  }
}
export function initialize(...targets: Field[]): void { for (const t of targets) move(t instanceof AlphaField ? SPACES : ZERO, t); }

/** Comparison with COBOL rules: numbers numerically, text space-padded. */
export function compare(a: Val, b: Val): number {
  const isNum = (x: Val) => x instanceof NumField || x instanceof Dec || typeof x === "number" || (typeof x === "object" && "fig" in x && x.fig === "ZERO");
  const isText = (x: Val) => x instanceof AlphaField || typeof x === "string" || x instanceof EditedField;
  if (isNum(a) && isNum(b) && !(typeof a === "string") && !(typeof b === "string")) return num(a).cmp(num(b));
  if (isText(a) || isText(b)) {
    const len = Math.max(text(a).length, text(b).length);
    const sa = (typeof a === "object" && "fig" in a ? text(a, len) : text(a)).padEnd(len, " ");
    const sb = (typeof b === "object" && "fig" in b ? text(b, len) : text(b)).padEnd(len, " ");
    return sa < sb ? -1 : sa > sb ? 1 : 0;
  }
  return num(a).cmp(num(b));
}
export const eq = (a: Val, b: Val) => compare(a, b) === 0;
export const ne = (a: Val, b: Val) => compare(a, b) !== 0;
export const gt = (a: Val, b: Val) => compare(a, b) > 0;
export const lt = (a: Val, b: Val) => compare(a, b) < 0;
export const ge = (a: Val, b: Val) => compare(a, b) >= 0;
export const le = (a: Val, b: Val) => compare(a, b) <= 0;

export const add = (a: Val, b: Val) => num(a).add(num(b));
export const sub = (a: Val, b: Val) => num(a).sub(num(b));
export const mul = (a: Val, b: Val) => num(a).mul(num(b));
export const div = (a: Val, b: Val) => num(a).div(num(b));
export const pow = (a: Val, b: Val) => num(a).pow(num(b));
export const neg = (a: Val) => num(a).neg();
export const d = (s: string) => Dec.of(s);

/** Program I/O: ACCEPT reads lines, DISPLAY writes lines. */
export class IO {
  out: string[] = [];
  private i = 0;
  constructor(private lines: string[]) {}
  accept(t: Field): void {
    const line = this.lines[this.i++] ?? "";
    if (t instanceof AlphaField) t.set(line);
    else t.set(Dec.of(line.trim() || "0"));
  }
  display(...items: Val[]): void { this.out.push(items.map((x) => (x instanceof NumField || x instanceof AlphaField || x instanceof EditedField ? x.display() : x instanceof Dec ? x.toString() : typeof x === "object" ? text(x) : String(x))).join("")); }
}
export class StopRun extends Error { constructor() { super("STOP RUN"); } }

/** Numeric-edited formatting: Z 9 , . $ + - * B 0 / CR DB, fixed and floating symbols. */
export function formatEdited(pic: string, v: Dec): string {
  const negv = v.m < 0n;
  let p = pic;
  let tail = "";
  if (p.endsWith("CR") || p.endsWith("DB")) { tail = negv ? p.slice(-2) : "  "; p = p.slice(0, -2); }
  const chars = [...p];
  const pointAt = chars.findIndex((c) => c === "." || c === "V");
  // floating symbol: 2+ of the same $ + - at the start (commas allowed in between)
  let fl = "", flCount = 0;
  for (const c of chars) { if (c === "," || c === "B" || c === "0" && flCount === 0 && false) continue; if (fl === "" && "$+-".includes(c)) { fl = c; flCount = 1; continue; } if (c === fl) { flCount++; continue; } break; }
  if (flCount < 2) { fl = ""; flCount = 0; }
  let intPos = 0, fracPos = 0, seenFl = 0;
  chars.forEach((c, i) => {
    const after = pointAt >= 0 && i > pointAt;
    const isDigit = c === "9" || c === "Z" || c === "*" || (fl && c === fl && ++seenFl > 1);
    if (isDigit) after ? fracPos++ : intPos++;
  });
  const a = (negv ? -v.m : v.m);
  const scaled = new Dec(a, v.s).scaleTo(fracPos).m.toString().padStart(intPos + fracPos, "0");
  const digits = scaled.slice(-(intPos + fracPos) || undefined);
  let k = 0, sig = false, flSeen = 0, firstFlAt = -1;
  const out: string[] = [];
  chars.forEach((c, i) => {
    if (fl && c === fl) {
      flSeen++;
      if (flSeen === 1) { firstFlAt = i; out.push(" "); return; }
      const dg = digits[k++];
      if (!sig && dg === "0") out.push(" "); else { sig = true; out.push(dg); }
      return;
    }
    switch (c) {
      case "9": { sig = true; out.push(digits[k++]); break; }
      case "Z": case "*": { const dg = digits[k++]; if (!sig && dg === "0" && !(pointAt >= 0 && i > pointAt)) out.push(c === "*" ? "*" : " "); else { sig = true; out.push(dg); } break; }
      case ",": out.push(sig ? "," : fl || chars.includes("*") ? (chars.includes("*") ? "*" : " ") : " "); break;
      case ".": case "V": if (c === ".") out.push("."); sig = true; break;
      case "B": out.push(" "); break;
      case "0": out.push("0"); break;
      case "/": out.push("/"); break;
      case "$": out.push("$"); break;
      case "+": out.push(negv ? "-" : "+"); break;
      case "-": out.push(negv ? "-" : " "); break;
      default: out.push(c);
    }
  });
  if (fl) {
    const sym = fl === "$" ? "$" : fl === "+" ? (negv ? "-" : "+") : negv ? "-" : " ";
    // place the symbol just left of the first significant character in the floating zone
    let j = out.findIndex((ch, i) => i > firstFlAt && ch !== " " && ch !== ",");
    if (j < 0) j = out.length;
    out[Math.max(firstFlAt, j - 1)] = sym;
  }
  return out.join("") + tail;
}

export const ROUNDED = true;
export const toInt = (x: Val) => Number(num(x).scaleTo(0).m);
export const isNumeric = (x: Val) => (x instanceof NumField ? true : /^\d+$/.test(x instanceof AlphaField ? x.value : String(x)));
export const isAlphabetic = (x: Val) => /^[A-Za-z ]*$/.test(x instanceof AlphaField ? x.value : String(x));
