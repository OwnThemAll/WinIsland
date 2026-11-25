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

const diagnosticMatcherLine = workerSource.split("\n")
  .find(line => line.includes("test(message)"));
assert.ok(
  diagnosticMatcherLine?.includes("no available backend found") &&
  diagnosticMatcherLine.includes("[wasm]"),
  "Qwen Worker should append runtime diagnostics to ONNX WASM backend errors."
);

console.log("Verified Qwen Worker WebAssembly SIMD probe and ONNX backend diagnostic matcher.");
