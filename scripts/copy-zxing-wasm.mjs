import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const source = require.resolve("zxing-wasm/reader/zxing_reader.wasm");
const targetDir = path.join(process.cwd(), "public", "zxing");
const target = path.join(targetDir, "zxing_reader.wasm");

mkdirSync(targetDir, { recursive: true });
copyFileSync(source, target);
console.log(`zxing-wasm copiado a ${path.relative(process.cwd(), target)}`);
