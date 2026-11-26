import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workerPath = path.join(root, "src", "qwen.worker.ts");
const workerSource = await readFile(workerPath, "utf8");

const probeMatch = workerSource.match(
  /const WASM_SIMD_PROBE = Uint8Array\.from\(\[([\s\S]*?)\]\);/
);
assert.ok(probeMatch, "Qwen Worker must define the WebAssembly SIMD probe.");

const tokens = probeMatch[1].match(/0x[\da-f]+|\.\.\.Array\(\d+\)\.fill\(0\)/gi) ?? [];
const consumed = tokens.join("");
const normalizedBody = probeMatch[1].replace(/[\s,]/g, "");
const normalizedTokens = consumed.replace(/[\s,]/g, "");
assert.equal(
  normalizedTokens.length,
  normalizedBody.length,
  "SIMD probe must contain only byte literals and the explicit zero-byte sequence."
);

const probeBytes = tokens.flatMap(token => {
  const repeated = token.match(/^\.\.\.Array\((\d+)\)\.fill\(0\)$/);
  if (repeated) return Array(Number(repeated[1])).fill(0);
  return [Number.parseInt(token, 16)];
});

assert.ok(
  WebAssembly.validate(Uint8Array.from(probeBytes)),
  "Qwen Worker's SIMD capability probe must be a valid WebAssembly SIMD module."
);

// Keep the runtime setup before pipeline creation. A broken/missing local
// ONNX asset should fail with a useful preflight error, not an Emscripten
// SyntaxError after the model loader has already started.
const generatorStart = workerSource.indexOf("async function getGenerator(");
const generatorEnd = workerSource.indexOf("\nfunction applyQwenChatTemplate", generatorStart);
assert.ok(generatorStart >= 0 && generatorEnd > generatorStart, "Qwen Worker must define getGenerator().");
const generatorSource = workerSource.slice(generatorStart, generatorEnd);

const preflightIndex = generatorSource.indexOf("assertWasmSimdSupport();");
const wasmCheckIndex = generatorSource.indexOf('checkRuntimeAsset(wasmUrl, "wasm")');
const mjsCheckIndex = generatorSource.indexOf('checkRuntimeAsset(mjsUrl, "mjs")');
const pathsIndex = generatorSource.indexOf("wasmRuntime.wasmPaths = { wasm: wasmUrl, mjs: mjsUrl };");
const threadsIndex = generatorSource.indexOf("wasmRuntime.numThreads = 1;");
const proxyIndex = generatorSource.indexOf("wasmRuntime.proxy = false;");
const localModelPolicyIndex = generatorSource.indexOf("env.allowLocalModels = false;");
const remoteModelPolicyIndex = generatorSource.indexOf("env.allowRemoteModels = true;");
const pipelineIndex = generatorSource.indexOf('pipeline("text-generation"');

for (const [name, index] of [
  ["SIMD preflight", preflightIndex],
  ["WASM asset preflight", wasmCheckIndex],
  ["MJS asset preflight", mjsCheckIndex],
  ["explicit WASM/MJS paths", pathsIndex],
  ["single-threaded ONNX setting", threadsIndex],
  ["disabled ONNX proxy", proxyIndex],
  ["local model lookup disabled for Tauri Web Worker", localModelPolicyIndex],
  ["remote Hugging Face model loading enabled", remoteModelPolicyIndex],
  ["text-generation pipeline", pipelineIndex]
]) {
  assert.ok(index >= 0, "Qwen Worker is missing its " + name + " setup.");
}
assert.ok(
  preflightIndex < wasmCheckIndex &&
  wasmCheckIndex < pathsIndex &&
  mjsCheckIndex < pathsIndex &&
  pathsIndex < threadsIndex &&
  threadsIndex < proxyIndex &&
  proxyIndex < localModelPolicyIndex &&
  localModelPolicyIndex < remoteModelPolicyIndex &&
  remoteModelPolicyIndex < pipelineIndex,
  "Qwen Worker must preflight SIMD and both local runtime assets, configure ONNX and explicitly select remote-only model loading before pipeline creation."
);
assert.ok(
  generatorSource.includes("ort-wasm-simd-threaded.wasm") &&
  generatorSource.includes("ort-wasm-simd-threaded.mjs"),
  "Qwen Worker must load the matching pinned ONNX Runtime WASM/MJS asset pair."
);

const diagnosticMatcherLine = workerSource.split("\n")
  .find(line => line.includes("test(message)"));
assert.ok(
  diagnosticMatcherLine?.includes("no available backend found") &&
  diagnosticMatcherLine.includes("wasm"),
  "Qwen Worker should append runtime diagnostics to ONNX WASM backend errors."
);

console.log("Verified Qwen Worker SIMD support, ONNX asset preflight/order, runtime configuration and backend diagnostics.");
