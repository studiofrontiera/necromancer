# How Kiro was used

This file only lists what actually happened.

- `.kiro/steering/product.md` and `tech.md`: product rules (no equivalence claim without a golden recording, report unsupported code by line) and the stack.
- `.kiro/specs/cobol-core`, `resurrection`, `roadmap-files`: EARS requirements and task lists. Checked tasks are done; open tasks are the roadmap.
- `.kiro/hooks/golden-on-save.kiro.hook`: when the engine changes, run the golden-master tests and rebuild.

## Kiro sessions
- **4 Dec 2026, Kiro IDE 1.6.42 on Windows (Free plan, about 0.7 credits, 1 min 39 s).** Prompt: implement task 4 of `.kiro/specs/resurrection/tasks.md`. Kiro read the spec, the steering and the `Rule` type in `src/analyze.ts`, then added `scrollToLine()` and a click handler in `public/app.js` so that clicking a business rule selects and scrolls to its COBOL source line, and marked task 4 done. Its test run failed only because dependencies were not installed on that machine; the change was then verified with `npm test` (16/16) and a browser check (the selected line matches the rule's cited line). Commit `99196f1`, accepted unchanged.

## Honest disclosure
The COBOL engine, the first specs and the steering files were drafted with an AI coding assistant (Claude) before the Kiro session above. Kiro was used for spec-driven implementation of the open UI task. No MCP servers or custom agents were used (`.kiro/settings/mcp.json` is empty). Property-based tests (fast-check) cover the decimal runtime: truncation, ROUNDED and digit overflow.
