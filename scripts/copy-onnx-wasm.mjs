import { mkdir, readdir, copyFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "node_modules", "onnxruntime-web", "dist");
const destination = path.join(root, "public", "onnx");

await mkdir(destination, { recursive: true });

let files;
try {
  files = await readdir(source);
} catch (error) {
  throw new Error(
    "ONNX Runtime Web was not installed. Run npm install before starting or building WinIsland.",
    { cause: error }
  );
}

const wasmFiles = files.filter((name) =>
  name.startsWith("ort-wasm") && (name.endsWith(".wasm") || name.endsWith(".mjs"))
);

const requiredAssets = [
  "ort-wasm-simd-threaded.wasm",
  "ort-wasm-simd-threaded.mjs"
];
const missingAssets = requiredAssets.filter((name) => !wasmFiles.includes(name));
if (missingAssets.length) {
  throw new Error(
    "Required local ONNX Runtime CPU assets are missing: " + missingAssets.join(", ") +
    ". Reinstall the dependencies before building WinIsland."
  );
}

for (const name of wasmFiles) {
  await copyFile(path.join(source, name), path.join(destination, name));
}

console.log(`Copied ${wasmFiles.length} ONNX Runtime WebAssembly assets to public/onnx.`);
