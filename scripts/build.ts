// Bundle the engine for the browser and copy the demo samples + golden proof next to it.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
execFileSync("node_modules/.bin/esbuild", ["src/index.ts", "--bundle", "--format=esm", "--outfile=public/lib/necro.js"], { stdio: "inherit" });
mkdirSync("public/samples", { recursive: true });
for (const f of readdirSync("samples")) if (/\.(cbl|json)$/.test(f)) copyFileSync(`samples/${f}`, `public/samples/${f}`);
copyFileSync("src/runtime.ts", "public/lib/runtime.ts");
console.log("built public/lib/necro.js and copied samples");
