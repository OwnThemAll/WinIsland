import { mkdir, readdir, copyFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "node_modules", "onnxruntime-web", "dist");
const destination = path.join(root, "public", "onnx");

const requiredAssets = [
  "ort-wasm-simd-threaded.wasm",
  "ort-wasm-simd-threaded.mjs"
];

let files;
try {
  files = await readdir(source);
} catch (error) {
  throw new Error(
    "ONNX Runtime Web was not installed. Run npm install before starting or building WinIsland.",
    { cause: error }
  );
}

const missingAssets = requiredAssets.filter((name) => !files.includes(name));
if (missingAssets.length) {
  throw new Error(
    "Required local ONNX Runtime CPU assets are missing: " + missingAssets.join(", ") +
    ". Check the pinned onnxruntime-web dependency before building WinIsland."
  );
}

await mkdir(destination, { recursive: true });

for (const name of requiredAssets) {
  const sourcePath = path.join(source, name);
  const destinationPath = path.join(destination, name);
  const details = await stat(sourcePath);
  if (!details.isFile() || details.size === 0) {
    throw new Error("Invalid ONNX Runtime asset: " + sourcePath);
  }
  await copyFile(sourcePath, destinationPath);
}

console.log("Copied and verified ONNX Runtime CPU WASM and MJS assets in public/onnx.");
