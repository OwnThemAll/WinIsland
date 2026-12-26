import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workerPath = path.join(root, "src", "qwen.worker.ts");
const appPath = path.join(root, "src", "App.tsx");
const workerSource = (await readFile(workerPath, "utf8")).replace(/\r\n/g, "\n");
const appSource = (await readFile(appPath, "utf8")).replace(/\r\n/g, "\n");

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
const runtimeAssetStart = workerSource.indexOf("async function checkRuntimeAsset(");
const runtimeAssetEnd = workerSource.indexOf("\nasync function checkRemoteModelConfig", runtimeAssetStart);
assert.ok(runtimeAssetStart >= 0 && runtimeAssetEnd > runtimeAssetStart, "Qwen Worker must preflight local ONNX Runtime assets.");
const runtimeAssetSource = workerSource.slice(runtimeAssetStart, runtimeAssetEnd);
assert.ok(runtimeAssetSource.includes("await import(/* @vite-ignore */ url)"),
  "Qwen Worker must actually import the ONNX JavaScript module before pipeline startup.");
assert.ok(runtimeAssetSource.includes("Не удалось импортировать локальный модуль ONNX Runtime"),
  "ONNX module parse/import failures must produce a direct diagnostic.");

const metadataStart = workerSource.indexOf("async function checkRemoteModelConfig(");
const metadataEnd = workerSource.indexOf("\nasync function getGenerator", metadataStart);
assert.ok(metadataStart >= 0 && metadataEnd > metadataStart, "Qwen Worker must validate remote model metadata before pipeline initialization.");
const metadataSource = workerSource.slice(metadataStart, metadataEnd);
assert.ok(metadataSource.includes('fetch(configUrl, { cache: "no-store", redirect: "follow" })'),
  "Qwen model metadata preflight must follow Hugging Face redirects.");
assert.ok(metadataSource.includes('contentType.toLowerCase().includes("text/html")') &&
  metadataSource.includes('preview.startsWith("<")'),
  "Qwen model metadata preflight must reject HTML responses.");
assert.ok(metadataSource.includes('JSON.parse(preview)') &&
  metadataSource.includes('model_type?: unknown') &&
  metadataSource.includes('"qwen3"') &&
  metadataSource.includes('"Qwen3ForCausalLM"'),
  "Qwen model metadata preflight must validate the expected architecture.");
assert.ok(metadataSource.includes("256 * 1024"),
  "Qwen metadata preflight must bound the response size.");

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
const metadataIndex = generatorSource.indexOf("await checkRemoteModelConfig(modelId)");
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
  ["remote Qwen model metadata preflight", metadataIndex],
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
  remoteModelPolicyIndex < metadataIndex &&
  metadataIndex < pipelineIndex,
  "Qwen Worker must preflight SIMD and ONNX assets, select remote-only model loading and validate the remote Qwen config before pipeline creation."
);
assert.ok(
  generatorSource.includes("ort-wasm-simd-threaded.wasm") &&
  generatorSource.includes("ort-wasm-simd-threaded.mjs"),
  "Qwen Worker must load the matching pinned ONNX Runtime WASM/MJS asset pair."
);

const tauriConfig = JSON.parse(await readFile(path.join(root, "src-tauri", "tauri.conf.json"), "utf8"));
const connectSrc = String(tauriConfig.app?.security?.csp || "");
assert.ok(connectSrc.includes("https://huggingface.co") &&
  connectSrc.includes("https://*.huggingface.co") &&
  connectSrc.includes("https://*.hf.co"),
  "Tauri CSP must allow the Hugging Face Hub and its model storage/CDN subdomains.");

const diagnosticMatcherLine = workerSource.split("\n")
  .find(line => line.includes("no available backend found") && line.includes("test(message)"));
assert.ok(
  diagnosticMatcherLine?.includes("no available backend found") &&
  diagnosticMatcherLine.includes("wasm"),
  "Qwen Worker should append runtime diagnostics to ONNX WASM backend errors."
);
assert.ok(workerSource.includes('if (/Unexpected token [\'"]?</i.test(message) && message.includes("<"))') &&
  workerSource.includes("Сервер вернул HTML вместо JSON или JavaScript-файла модели Qwen/ONNX"),
  "Unexpected HTML responses during model/tokenizer downloads must have an actionable explanation.");

assert.ok(workerSource.includes('status: "runtime-check"') &&
  workerSource.includes('status: "model-config-ready"') &&
  workerSource.includes("file: info.file") &&
  workerSource.includes("progress_callback: (info: { status: string; progress?: number; file?: string; name?: string })"),
  "Qwen Worker must emit explicit runtime, metadata and file-download progress stages.");
assert.ok(appSource.includes("setQwenProgressLabel") &&
  appSource.includes('message.status === "runtime-check"') &&
  appSource.includes('message.status === "model-config-ready"') &&
  appSource.includes('message.status === "progress"') &&
  appSource.includes('message.status === "progress_total"') &&
  appSource.includes('message.status === "ready"'),
  "The dormant Qwen worker handler must retain its download-progress protocol without requiring the removed Qwen-only chat row.");
assert.ok(appSource.includes("AI_PROVIDER_CARDS") &&
  !appSource.includes('qwenProgressLabel + (qwenProgress > 0 ? " · " + qwenProgress + "%" : "")'),
  "The AI tab must render the provider picker instead of the retired Qwen-only model row.");

assert.ok(appSource.includes("timeoutMs: number;") &&
  appSource.includes("onTimeout: () => void;") &&
  appSource.includes("pending.timeoutId = window.setTimeout(pending.onTimeout, pending.timeoutMs)"),
  "Qwen requests must keep a resettable inactivity watchdog.");
assert.ok(appSource.includes("refreshPendingTimeout();") &&
  appSource.includes("Qwen не сообщал о прогрессе загрузки в течение 15 минут") &&
  appSource.includes("Qwen не отправлял новые токены в течение 5 минут"),
  "The inactivity watchdog must renew on download progress and generated tokens, and report inactivity rather than total elapsed time.");

console.log("Verified Qwen SIMD, local ONNX assets, remote model preflight, Hugging Face CSP, UI progress stages and backend diagnostics.");
