import { stat, open } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "dist", "onnx");
const requiredAssets = [
  "ort-wasm-simd-threaded.wasm",
  "ort-wasm-simd-threaded.mjs"
];

for (const name of requiredAssets) {
  const assetPath = path.join(output, name);
  let details;
  try {
    details = await stat(assetPath);
  } catch (error) {
    throw new Error(
      "Vite did not copy required ONNX Runtime asset into dist/onnx: " + name,
      { cause: error }
    );
  }
  if (!details.isFile() || details.size === 0) {
    throw new Error("Built ONNX Runtime asset is empty or invalid: " + assetPath);
  }
}

const wasmPath = path.join(output, "ort-wasm-simd-threaded.wasm");
const wasmHandle = await open(wasmPath, "r");
try {
  const header = Buffer.alloc(4);
  const { bytesRead } = await wasmHandle.read(header, 0, 4, 0);
  if (bytesRead !== 4 || !header.equals(Buffer.from([0x00, 0x61, 0x73, 0x6d]))) {
    throw new Error("Built ONNX Runtime asset does not have a valid WebAssembly signature.");
  }
} finally {
  await wasmHandle.close();
}

console.log("Verified ONNX Runtime CPU WASM and MJS assets in dist/onnx.");
