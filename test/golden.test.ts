// The proof: resurrected code must print exactly what GnuCOBOL printed for the original.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse, resurrect, runResurrected, skeleton } from "../src/index.js";

const golden = JSON.parse(readFileSync("samples/golden.json", "utf8"));
const srcOf = (n: string) => readFileSync(n === "torture" ? "test/fixtures/torture.cbl" : `samples/${n}.cbl`, "utf8");

for (const [name, cases] of Object.entries(golden.programs as Record<string, { input: string[]; output: string[] }[]>)) {
  test(`${name}: byte-for-byte equal to GnuCOBOL on ${cases.length} cases`, () => {
    const p = parse(srcOf(name));
    const r = resurrect(p);
    for (const c of cases) {
      const res = runResurrected(r.js, r.entry, c.input);
      assert.equal(res.error, undefined);
      assert.deepEqual(res.out, c.output, `input ${JSON.stringify(c.input)}`);
    }
  });
}

test("skeleton finds the payroll rules and parameters", () => {
  const sk = skeleton(parse(srcOf("payroll")));
  assert.equal(sk.stats.paragraphs, 4);
  assert.ok(sk.rules.some((r) => r.when.join() === "hours > 40" && r.then.startsWith("set reg hours to 40")));
  assert.deepEqual(sk.constants.slice(0, 1), [{ value: "40", uses: 3 }]);
  assert.deepEqual(sk.inputs.map((i) => i.human), ["name", "hours", "rate"]);
  assert.match(sk.spec, /WHEN gross > 5000 THE SYSTEM SHALL set tax rate to 0.250/);
});

test("loops and calls become graph edges", () => {
  const sk = skeleton(parse(srcOf("invoice")));
  assert.deepEqual(sk.edges.map((e) => [e.to, e.kind]), [["READ-LINE", "loop"], ["APPLY-DISCOUNT", "call"]]);
});

test("generated TypeScript keeps names readable", () => {
  const r = resurrect(parse(srcOf("payroll")));
  assert.match(r.ts, /function calcGross\(\): void/);
  assert.match(r.ts, /ws\.gross\.set\(add\(mul\(ws\.regHours, ws\.rate\)/);
});
