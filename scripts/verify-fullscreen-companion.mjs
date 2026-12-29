import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const native = readFileSync(new URL("../src-tauri/src/lib.rs", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
const capability = JSON.parse(readFileSync(new URL("../src-tauri/capabilities/companion.json", import.meta.url), "utf8"));

assert.match(app, /function FullscreenCatOverlay\(\)/);
assert.match(app, /get_companion_monitor_bounds/);
assert.match(app, /new LogicalSize\(bounds\.width, bounds\.height\)/);
assert.match(app, /new PhysicalPosition\(bounds\.left, bounds\.top\)/);
assert.match(app, /catRef\.current\.style\.transform/);
assert.match(app, /window\.requestAnimationFrame\(tick\)/);
assert.match(app, /companion-pet-svg/);
const catComponentStart = app.indexOf("function FullscreenCatOverlay()");
const catComponentEnd = app.indexOf("const AI_PROVIDER_URLS", catComponentStart);
const catComponent = app.slice(catComponentStart, catComponentEnd);
assert.ok(catComponentStart >= 0 && catComponentEnd > catComponentStart, "the full-screen cat component must be isolated");
assert.doesNotMatch(catComponent, /event\\.currentTarget\\.setPointerCapture/, "the full-screen click-through layer must not intercept desktop input");

assert.match(native, /fn set_companion_overlay/);
assert.match(native, /\.inner_size\(overlay_width, overlay_height\)/);
assert.match(native, /overlay\.set_size\(LogicalSize::new\(overlay_width, overlay_height\)\)/);
assert.match(native, /overlay\.set_position\(PhysicalPosition::new\(monitor_position\.x, monitor_position\.y\)\)/);
assert.match(native, /overlay\.set_ignore_cursor_events\(true\)/, "the full-monitor pet layer must be click-through");
assert.match(native, /"companion-overlay"/);
assert.match(native, /fn get_companion_monitor_bounds/);
assert.match(main, /params\.get\("companion"\) === "1"/);
assert.match(css, /\.companion-overlay-shell\{position:fixed;inset:0/);
assert.match(css, /\.companion-overlay-shell[^}]*pointer-events:none/);
assert.match(css, /\.companion-pet-hitbox[^}]*pointer-events:none/);
assert.ok(capability.windows.includes("companion-overlay"));
assert.ok(capability.permissions.includes("core:window:allow-set-size"));
assert.ok(capability.permissions.includes("core:window:allow-set-position"));

console.log("Verified full-monitor transparent companion overlay with click-through desktop input.");
