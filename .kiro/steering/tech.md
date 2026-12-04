# Tech
- `src/cobol.ts` tokenizer + parser (fixed and free format) into an AST. Unsupported features throw `CobolError` with a line.
- `src/runtime.ts` exact fixed-point `Dec` (BigInt) and COBOL fields: truncation by default, ROUNDED = half away from zero, high-order digit loss, edited pictures.
- `src/transpile.ts` AST to TypeScript (and plain JS for the browser). `src/analyze.ts` graph, rules, spec.
- Golden master: `npm run golden` compiles samples with GnuCOBOL (`cobc`) and records outputs in `samples/golden.json`. Tests compare against it.
- Never use JavaScript floats for money. Every new statement needs a golden case in `test/fixtures` or `samples/cases.json`.
- Static site in `public/`; `npm run build` bundles the engine to `public/lib/necro.js`.
