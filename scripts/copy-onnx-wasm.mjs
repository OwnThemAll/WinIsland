import { mkdir, readdir, copyFile, stat, open } from "node:fs/promises";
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
  const sourceDetails = await stat(sourcePath);
  if (!sourceDetails.isFile() || sourceDetails.size === 0) {
    throw new Error("Invalid ONNX Runtime asset: " + sourcePath);
  }
  await copyFile(sourcePath, destinationPath);
  const copiedDetails = await stat(destinationPath);
  if (!copiedDetails.isFile() || copiedDetails.size !== sourceDetails.size) {
    throw new Error("ONNX Runtime asset copy verification failed: " + destinationPath);
  }
}

const wasmPath = path.join(destination, "ort-wasm-simd-threaded.wasm");
const wasmHandle = await open(wasmPath, "r");
try {
  const header = Buffer.alloc(4);
  const { bytesRead } = await wasmHandle.read(header, 0, 4, 0);
  if (bytesRead !== 4 || !header.equals(Buffer.from([0x00, 0x61, 0x73, 0x6d]))) {
    throw new Error("Copied ONNX Runtime CPU file is not a valid WebAssembly binary: " + wasmPath);
  }
} finally {
  await wasmHandle.close();
}

console.log("Copied and verified ONNX Runtime CPU WASM and MJS assets in public/onnx.");
