import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const native = readFileSync(new URL("../src-tauri/src/lib.rs", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const capability = JSON.parse(readFileSync(new URL("../src-tauri/capabilities/companion.json", import.meta.url), "utf8"));

assert.match(app, /fullscreenCompanion/);
assert.match(app, /companionSize/);
assert.match(app, /winisland\.companionPosition/);
assert.match(app, /winisland-companion-update/);
assert.match(app, /companion-pet-svg/);
assert.match(native, /fn set_companion_overlay/);
assert.match(native, /"companion-overlay"/);
assert.match(native, /set_companion_overlay/);
assert.match(native, /fn get_companion_monitor_bounds/);
assert.match(app, /invoke<CompanionMonitorBounds>\("get_companion_monitor_bounds"\)/);
assert.doesNotMatch(app, /windowHandle\.currentMonitor\(\)/, "monitor discovery must use the typed native command");
assert.match(css, /\.companion-overlay-shell/);
assert.match(css, /@keyframes companion-tail-sway/);
assert.ok(capability.windows.includes("companion-overlay"), "the companion window must have its own Tauri capability");

console.log("Fullscreen desktop companion wiring verified.");
