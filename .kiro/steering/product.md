# Product: Necromancer
Raise dead COBOL. Input: legacy COBOL source. Output, in this order:
1. Autopsy: size, paragraphs, fields, decisions, loops, rules.
2. Skeleton: paragraph flow graph and business rules in plain words, each citing its source line.
3. Resurrection: readable TypeScript plus a Kiro requirements spec.
4. Proof of life: the TypeScript prints exactly what the real COBOL compiler printed, byte for byte.
Rules: never claim equivalence without a golden recording; report unsupported constructs with their line instead of guessing; visual first, minimal text.
