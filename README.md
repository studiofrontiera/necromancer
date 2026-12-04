# ⚰️ Necromancer

**Raise dead COBOL.** Paste a legacy program and watch it come back to life:

1. **Autopsy:** lines, paragraphs, fields, decisions, loops, business rules.
2. **Skeleton:** how the program flows, and the business rules nobody remembered, in plain words with source lines.
3. **Resurrection:** readable TypeScript with exact COBOL arithmetic, plus a Kiro requirements spec.
4. **Proof of life:** the new code prints exactly what the original printed under the real GnuCOBOL compiler, byte for byte.

```
COBOL ─► tokenize/parse ─► AST ─┬─► skeleton: graph · rules · parameters · EARS spec
                                └─► TypeScript + exact fixed-point runtime
GnuCOBOL (cobc) ─► golden outputs ─► tests: resurrected == original, byte for byte
```

## Why
Banks, insurers and governments still run core calculations in COBOL, and the people who wrote it are retiring. Modernization fails when nobody can prove the new system behaves like the old one. Necromancer makes the logic visible and makes equivalence testable.

## Why TypeScript (and what's next)
Most bank modernization projects target **Java** or C#. Necromancer emits TypeScript first for one reason: it runs in the browser, so the proof (original vs resurrected, byte for byte) happens live in front of you with no server. The generator works from a language-neutral AST with an exact decimal runtime, so a **Java target (BigDecimal)** is the next output on the roadmap.

## What it supports today
WORKING-STORAGE with PIC/VALUE/88-levels; DISPLAY, ACCEPT, MOVE, COMPUTE, ADD, SUBTRACT, MULTIPLY, DIVIDE (GIVING, REMAINDER, ROUNDED); IF/ELSE; EVALUATE; PERFORM (paragraph, THRU, TIMES, UNTIL, VARYING, inline); edited pictures. Anything else is reported with its line number, never guessed. Roadmap: tables (OCCURS), files, copybooks, intrinsic functions.

## Run
```
npm install
npm test           # golden + unit + property tests
npm run golden     # re-record originals (needs GnuCOBOL: apt install gnucobol)
npm run build      # bundle the engine for the browser
npx serve public
```

## Built with Kiro
Steering, specs and hooks are in [`.kiro/`](.kiro). See [KIRO.md](KIRO.md).

MIT license. Sample programs were written for this demo in classic style.
