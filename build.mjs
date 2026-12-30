import { build } from "esbuild"; import { readFileSync, readdirSync, rmSync } from "node:fs"; import { gzipSync } from "node:zlib";
rmSync("public/js", { recursive: true, force: true });
await build({ entryPoints: ["src/main.js"], bundle: true, splitting: true, format: "esm", minify: true, outdir: "public/js", target: "es2022" });
for (const f of readdirSync("public/js")) console.log(f, (gzipSync(readFileSync("public/js/" + f)).length / 1024).toFixed(1), "КиБ gzip");
