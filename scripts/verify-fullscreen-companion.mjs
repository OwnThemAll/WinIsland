import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
const native = readFileSync(new URL("../src-tauri/src/lib.rs", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const capability = JSON.parse(readFileSync(new URL("../src-tauri/capabilities/companion.json", import.meta.url), "utf8"));

assert.match(app, /fullscreenCompanion/);
assert.match(app, /companionSize/);
assert.match(app, /const bounds = island\.getBoundingClientRect\(\)/, "the native island window must be sized from the rendered island bounds");
assert.match(app, /paddingLeft[\s\S]*paddingRight/, "the native window must include both horizontal shell gutters");
assert.match(app, /prefs\.fullscreenCompanion\)\.catch\(\(\) => \{\}\)/, "the island must stay above the full-screen cat while it is enabled");
assert.match(app, /winisland\.companionPosition/);
assert.match(app, /winisland-companion-update/);
assert.match(app, /companion-pet-svg/);
assert.match(native, /fn set_companion_overlay/);
assert.match(native, /"companion-overlay"/);
assert.match(native, /set_companion_overlay/);
assert.match(native, /fn get_companion_monitor_bounds/);
assert.match(native, /PhysicalSize::new\(monitor_size\.width, monitor_size\.height\)/, "the pet visual window must cover the whole monitor");
assert.match(native, /overlay\.set_ignore_cursor_events\(true\)/, "the full-screen visual layer must pass desktop clicks through");
assert.match(native, /"companion-control"/, "a separate compact window must capture drag input");
assert.match(native, /control\.show\(\)[\s\S]*main\.set_always_on_top\(true\)/, "the island must be raised after the drag window appears");
assert.match(app, /function FullscreenCatControl\(\)/);
assert.match(app, /emitTo\("companion-overlay", "winisland-companion-position"/);
assert.match(app, /emitTo\("companion-control", "winisland-companion-position"/);
assert.match(app, /invoke<CompanionMonitorBounds>\("get_companion_monitor_bounds"\)/);
assert.doesNotMatch(app, /windowHandle\.currentMonitor\(\)/, "monitor discovery must use the typed native command");
assert.match(css, /\.companion-overlay-shell/);
assert.match(css, /@keyframes companion-tail-sway/);
assert.ok(capability.windows.includes("companion-overlay"), "the full-screen visual window must have its own Tauri capability");
assert.ok(capability.windows.includes("companion-control"), "the drag surface must have its own Tauri capability");

// Transparent full-monitor companion windows must not render the opaque startup splash.
assert.match(main, /params\.get\("companion"\) === "1"/);
assert.match(main, /params\.get\("companionControl"\) === "1"/);
assert.match(main, /const isDesktopOverlay = isWeatherOverlay \|\| isCompanionWindow;/);
assert.match(main, /if \(isDesktopOverlay\) \{\s*document\.getElementById\("boot-screen"\)\?\.remove\(\);/);
assert.match(main, /if \(!isDesktopOverlay\)/);

console.log("Fullscreen desktop companion wiring verified.");
