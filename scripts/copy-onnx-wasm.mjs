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

if (!wasmFiles.some((name) => name.endsWith(".wasm")) ||
    !wasmFiles.some((name) => name.endsWith(".mjs"))) {
  throw new Error("The ONNX Runtime WebAssembly files were not found in node_modules/onnxruntime-web/dist.");
}

for (const name of wasmFiles) {
  await copyFile(path.join(source, name), path.join(destination, name));
}

console.log(`Copied ${wasmFiles.length} ONNX Runtime WebAssembly assets to public/onnx.`);
