import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { Dec, NumField, formatEdited, parsePic } from "../src/runtime.js";
import { parse, CobolError } from "../src/cobol.js";

test("parsePic", () => {
  assert.deepEqual(parsePic("S9(5)V99"), { kind: "9", digits: 7, scale: 2, signed: true });
  assert.deepEqual(parsePic("X(20)"), { kind: "X", len: 20 });
  assert.deepEqual(parsePic("V999"), { kind: "9", digits: 3, scale: 3, signed: false });
  assert.equal(parsePic("ZZ,ZZ9.99").kind, "E");
});

test("edited pictures match GnuCOBOL output", () => {
  assert.equal(formatEdited("ZZ,ZZ9.99", Dec.of("1234.5")), " 1,234.50");
  assert.equal(formatEdited("-ZZZ9.99", Dec.of("-12.5")), "-  12.50");
  assert.equal(formatEdited("$ZZ,ZZ9.99", Dec.of("1234.5")), "$ 1,234.50");
  assert.equal(formatEdited("$$$,$$$,$$9.99", Dec.of("932.81")), "       $932.81");
  assert.equal(formatEdited("ZZZ9", Dec.of("7")), "   7");
});

test("COBOL store: truncation, rounding, size, sign", () => {
  const f = new NumField(5, 2, false);
  f.set(Dec.of("123456.789")); assert.equal(f.display(), "456.78");
  f.set(Dec.of("1.005"), true); assert.equal(f.display(), "001.01");
  f.set(Dec.of("-5")); assert.equal(f.display(), "005.00");
  const s = new NumField(5, 2, true);
  s.set(Dec.of("-1.005"), true); assert.equal(s.display(), "-001.01");
});

const dec = fc.tuple(fc.bigInt({ min: -(10n ** 15n), max: 10n ** 15n }), fc.integer({ min: 0, max: 6 })).map(([m, s]) => new Dec(m, s));

test("property: a + b - b = a exactly (no float drift)", () => {
  fc.assert(fc.property(dec, dec, (a, b) => a.add(b).sub(b).cmp(a) === 0));
});

test("property: a field never holds more digits than its picture", () => {
  fc.assert(fc.property(dec, fc.integer({ min: 1, max: 12 }), fc.integer({ min: 0, max: 4 }), fc.boolean(), (v, digits, scale, rounded) => {
    const f = new NumField(digits + scale, scale, true);
    f.set(v, rounded);
    const m = f.value.m < 0n ? -f.value.m : f.value.m;
    return f.value.s === scale && m < 10n ** BigInt(digits + scale);
  }));
});

test("property: truncation moves toward zero by less than one unit", () => {
  fc.assert(fc.property(dec, fc.integer({ min: 0, max: 4 }), (v, s) => {
    const t = v.scaleTo(s);
    const diff = v.sub(t);
    const unit = new Dec(1n, s);
    return diff.cmp(unit) < 0 && diff.neg().cmp(unit) < 0 && (v.m >= 0n ? diff.m >= 0n : diff.m <= 0n);
  }));
});

test("unsupported statements are reported with their line", () => {
  const src = "       IDENTIFICATION DIVISION.\n       PROGRAM-ID. X.\n       PROCEDURE DIVISION.\n           OPEN INPUT F.\n";
  assert.throws(() => parse(src), (e: any) => e instanceof CobolError && /line 4/.test(e.message) && /OPEN/.test(e.message));
});

test("free-format source is accepted", () => {
  const p = parse(">>SOURCE FORMAT FREE\nIDENTIFICATION DIVISION.\nPROGRAM-ID. HI.\nPROCEDURE DIVISION.\nDISPLAY \"HELLO\".\nSTOP RUN.\n");
  assert.equal(p.paragraphs[0].body[0].k, "display");
});
