import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const native = readFileSync(new URL("../src-tauri/src/lib.rs", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
const capability = JSON.parse(readFileSync(new URL("../src-tauri/capabilities/default.json", import.meta.url), "utf8"));

for (const provider of ["qwen", "deepseek", "chatgpt", "claude", "gemini"]) {
  assert.match(app, new RegExp('id: "' + provider + '"'), "the picker must show " + provider);
}
assert.match(app, /function AiProviderMark/);
assert.match(app, /AI_PROVIDER_CARDS\.map/);
assert.match(app, /provider\.accessible/);
assert.match(app, /function AiBrowserToolbar/);
assert.match(app, /Вернуться к выбору ИИ/);
assert.match(app, /Открыть в браузере/);
assert.match(app, /invoke\("open_ai_provider_view", \{ provider \}\)/);
assert.doesNotMatch(app, /if \(tab === "chat" && qwenStatus === "idle"/, "opening the AI tab must not load the retired local Qwen model");

assert.match(native, /fn open_ai_provider_view/);
assert.match(native, /"chatgpt" => "https:\/\/chatgpt\.com\//, "the only enabled provider must use the official ChatGPT origin");
assert.match(native, /fn close_ai_provider_view/);
assert.match(native, /ai-browser-toolbar/);
assert.match(native, /main\.hide\(\)/);
assert.match(native, /main\.show\(\)/);
// Native commands use a fixed provider allowlist; arbitrary URLs cannot be passed from the UI.
assert.doesNotMatch(native, /provider\.as_str\(\)[\s\S]{0,220}https:\/\/qwen|https:\/\/claude|https:\/\/deepseek|https:\/\/gemini/);

assert.match(main, /params\.get\("aiBrowserToolbar"\) === "1"/);
assert.ok(capability.windows.includes("ai-browser-toolbar"), "the local return toolbar must have a Tauri capability");

console.log("Verified AI provider picker, fixed ChatGPT navigation and return-to-picker toolbar.");
