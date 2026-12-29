import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const native = readFileSync(new URL("../src-tauri/src/lib.rs", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const capability = JSON.parse(readFileSync(new URL("../src-tauri/capabilities/default.json", import.meta.url), "utf8"));

for (const provider of ["qwen", "deepseek", "chatgpt", "claude", "gemini"]) {
  assert.match(app, new RegExp('id: "' + provider + '"'), "the picker must show " + provider);
}
assert.match(app, /AI_PROVIDER_CARDS\.map/);
assert.match(app, /provider\.accessible/);
assert.match(app, /function AiBrowserToolbar/);
assert.match(app, /providerId = new URLSearchParams\(window\.location\.search\)\.get\("provider"\)/);
assert.match(app, /AI_PROVIDER_URLS/);
assert.match(app, /invoke\("open_ai_provider_view", \{ provider \}\)/);
assert.match(app, /Вернуться к выбору ИИ/);
assert.match(app, /Открыть в браузере/);
assert.match(app, /Открыть официальную страницу/);
assert.match(css, /\.ai-provider-copy strong\{font-size:16px/);
assert.match(css, /\.ai-provider-copy small\{[^}]*font-size:12px/);
assert.match(css, /\.ai-provider-copy em\{[^}]*font-size:11px/);
assert.match(css, /\.chat-message\{[^}]*font-size:14px/);
assert.match(css, /\.chat-compose input\{[^}]*font-size:14px/);

assert.match(native, /fn open_ai_provider_view/);
for (const [provider,providerName,url] of [
  ["deepseek", "DeepSeek", "https://chat.deepseek.com/"],
  ["chatgpt", "ChatGPT", "https://chatgpt.com/"],
  ["gemini", "Gemini", "https://gemini.google.com/app"]
]) assert.ok(native.includes('"' + provider + '" => ("' + providerName + '", "' + url + '")'), "native routing must open " + provider);
assert.match(app, /id: "qwen", name: "Qwen", note: "Сервис устанавливает минимальный возраст 18\+", accessible: false/);
assert.match(app, /id: "claude", name: "Claude", note: "Сервис устанавливает минимальный возраст 18\+", accessible: false/);
assert.doesNotMatch(native, /"qwen" =>|"claude" =>/, "18+ services must remain visible but not clickable for a teen");
assert.match(native, /let browser_width =/);
assert.match(native, /let browser_height =/);
assert.match(native, /monitor_size\.width\.saturating_sub/);
assert.match(native, /\.inner_size\(browser_width, browser_height\)/);
assert.match(native, /\.inner_size\(browser_width, toolbar_height\)/);
assert.match(native, /provider={provider}/);
assert.match(native, /main\.hide\(\)/);
assert.match(native, /fn close_ai_provider_view/);
assert.match(app, /WinIsland opens official pages|официальные страницы/i, "the picker must not claim to override provider eligibility");
assert.match(main, /params\.get\("aiBrowserToolbar"\) === "1"/);
assert.ok(capability.windows.includes("ai-browser-toolbar"));

console.log("Verified the supervised AI provider choices, larger browser window and readable picker typography.");
