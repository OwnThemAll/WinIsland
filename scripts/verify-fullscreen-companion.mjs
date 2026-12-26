import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
const native = readFileSync(new URL("../src-tauri/src/lib.rs", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const capability = JSON.parse(readFileSync(new URL("../src-tauri/capabilities/companion.json", import.meta.url), "utf8"));

assert.match(app, /fullscreenCompanion/);
assert.match(app, /companionSize/);
assert.match(app, /function FullscreenCatOverlay\(\)/);
assert.match(app, /windowHandle\.setPosition\(new PhysicalPosition/);
assert.match(app, /event\.currentTarget\.setPointerCapture\(event\.pointerId\)/, "the visible cat window must capture its own drag input");
assert.match(app, /winisland\.companionPosition/);
assert.match(app, /winisland-companion-update/);
assert.match(app, /companion-pet-svg/);
assert.doesNotMatch(app, /FullscreenCatControl|companion-control/, "the pet must use one window rather than a second transparent drag surface");

assert.match(native, /fn set_companion_overlay/);
assert.match(native, /"companion-overlay"/);
assert.match(native, /LogicalSize::new\(cat_width, cat_height\)/, "the visible cat window must be only as large as the cat");
assert.match(native, /overlay\.set_ignore_cursor_events\(false\)/, "the cat itself must accept mouse input for dragging");
assert.match(native, /fn get_companion_monitor_bounds/);
assert.match(native, /app\.get_webview_window\("main"\)/, "monitor discovery must use the always-present main window");
assert.doesNotMatch(native, /companion-control/, "the native companion must not create a second control window");

assert.match(css, /\.companion-overlay-shell/);
assert.match(css, /\.companion-pet-hitbox\{[^}]*pointer-events:auto/s);
assert.doesNotMatch(css, /companion-control-shell/);
assert.match(css, /@keyframes companion-tail-sway/);
assert.ok(capability.windows.includes("companion-overlay"), "the movable cat window must have its own Tauri capability");
assert.equal(capability.windows.includes("companion-control"), false, "the old drag-only window must be removed");

// Only the dedicated grip is draggable; title and logo clicks must remain usable.
assert.match(app, /className="drag-grip"[^>]*onMouseDown=\{event => \{[^}]*getCurrentWindow\(\)\.startDragging\(\)/);
const compactHeaderStart = app.indexOf('<header className="island-compact">');
const compactHeaderTagEnd = app.indexOf(">", compactHeaderStart);
const compactHeaderEnd = app.indexOf("</header>", compactHeaderStart);
assert.ok(compactHeaderStart >= 0 && compactHeaderTagEnd > compactHeaderStart && compactHeaderEnd > compactHeaderTagEnd);
assert.doesNotMatch(app.slice(compactHeaderStart, compactHeaderTagEnd + 1), /onMouseDown/, "the header element itself must not initiate dragging");
assert.match(app.slice(compactHeaderStart, compactHeaderEnd), /className="drag-grip"[^>]*onMouseDown=/, "the dedicated grip remains the only drag target");

// Transparent companion and AI toolbar windows must not render the opaque startup splash.
assert.match(main, /params\.get\("companion"\) === "1"/);
assert.match(main, /params\.get\("aiBrowserToolbar"\) === "1"/);
assert.match(main, /const isDesktopOverlay = isWeatherOverlay \|\| isCompanionWindow \|\| isAiBrowserToolbar;/);
assert.match(main, /if \(isDesktopOverlay\) \{\s*document\.getElementById\("boot-screen"\)\?\.remove\(\);/);
assert.match(main, /if \(!isDesktopOverlay\)/);

console.log("Verified single-window movable desktop cat, monitor routing and draggable island header.");
