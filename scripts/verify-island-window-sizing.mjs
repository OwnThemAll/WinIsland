import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const rust = readFileSync(new URL("../src-tauri/src/lib.rs", import.meta.url), "utf8");
const cargo = readFileSync(new URL("../src-tauri/Cargo.toml", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const config = JSON.parse(readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8"));
const mainWindow = config.app.windows.find(window => window.label === "main");

const headerStart = app.indexOf('<header className="island-compact"');
const headerTagEnd = app.indexOf(">", headerStart);
const headerEnd = app.indexOf("</header>", headerStart);
assert.ok(headerStart >= 0 && headerTagEnd > headerStart && headerEnd > headerTagEnd, "the compact island header must render");
const compactHeader = app.slice(headerStart, headerEnd);
const headerOpeningTag = app.slice(headerStart, headerTagEnd + 1);

assert.doesNotMatch(headerOpeningTag, /onMouseDown/, "the header element itself must not initiate native dragging, or it can steal clicks from its buttons");
assert.match(compactHeader, /className="drag-grip"[^>]*onMouseDown=/, "the dedicated grip must remain the only drag target");
assert.match(compactHeader, /className="compact-cover" onClick=\{\(\) => \{ setTab\("home"\); expandIsland\(\); \}\}/, "clicking the compact logo must open the island");
assert.match(compactHeader, /className="compact-track" onClick=\{\(\) => \{ setTab\("home"\); expandIsland\(\); \}\}/, "clicking the title must open the island");
assert.match(compactHeader, /className="drag-grip"[^>]*onMouseDown=\{event => \{[^}]*startDragging\(\)/, "only the dedicated grip must start native window dragging");
assert.match(css, /\.compact-track\{cursor:pointer\}/, "the title must look clickable");
assert.doesNotMatch(css, /\.island-compact\{cursor:grab\}/, "the entire header must not look like a drag handle");

assert.ok(app.includes("onPointerEnter={() => {") && app.includes("if (prefs.expandOnHover) void expandIsland();") && app.includes("onMouseEnter={() => {") && app.includes("onMouseMove={() => {"), "pointer and mouse movement over the island must trigger expansion");
const expandStart = app.indexOf("const expandIsland = () => {");
const expandEnd = app.indexOf("const collapseIsland", expandStart);
const expandBody = app.slice(expandStart, expandEnd);
assert.ok(expandBody.includes("setExpanded(true);") && expandBody.includes("void getCurrentWindow().setSize(") && !expandBody.includes("await getCurrentWindow().setSize(") && app.includes("const height = Math.ceil(735 * scale + 11);"), "the island must become visible immediately without waiting for native resizing");
assert.ok(app.includes('invoke<boolean>("is_cursor_over_main_window")') && app.includes("window.setInterval(() => { void pollCursor(); }, 120)") && app.includes("collapseIsland();"), "native cursor polling must expand on hover and collapse after leaving");
assert.ok(rust.includes("fn is_cursor_over_main_window"), "the native cursor command must exist");
const windowsCommandIndex = rust.indexOf("fn is_cursor_over_main_window");
const windowsHitTestStart = rust.lastIndexOf('#[cfg(target_os = "windows")]', windowsCommandIndex);
const windowsHitTestEnd = rust.indexOf('#[cfg(not(target_os = "windows"))]', windowsCommandIndex);
const windowsHitTest = rust.slice(windowsHitTestStart, windowsHitTestEnd);
assert.ok(windowsCommandIndex >= 0 && windowsHitTestStart >= 0 && windowsHitTestEnd > windowsHitTestStart, "the native Windows hit-test block must be isolated for verification");
for (const required of [
  "main.hwnd()",
  "GetCursorPos(&mut cursor)",
  "GetWindowRect(hwnd, &mut rect)",
  "cursor.x >= rect.left",
  "cursor.x < rect.right",
  "cursor.y >= rect.top",
  "cursor.y < rect.bottom"
]) assert.ok(windowsHitTest.includes(required), "Windows hit-test must include " + required);
assert.ok(cargo.includes("Win32_UI_WindowsAndMessaging"), "native cursor hit-testing must include the Windows messaging API");
assert.ok(!windowsHitTest.includes("main.cursor_position()"), "Windows hit-testing must not mix Tauri and raw Win32 coordinate spaces");
assert.ok(app.includes("setTimeout(scheduleResize, 520)"), "native resizing must settle after the panel transition");
assert.match(app, /<header className="island-compact" onMouseEnter=/, "the visible compact capsule header must independently receive hover events");
assert.match(app, /expandOnHover: true/, "hover expansion must be enabled by default");
assert.match(app, /winisland\.preferencesVersion/, "the hover default migration must be versioned");
assert.match(app, /storedVersion < 6/, "existing installations must receive the hover-enabled migration");
assert.match(app, /preferencesVersion", "6"/, "the hover preference migration must be versioned for existing installs");
assert.match(app, /migrateHoverDefault\s*\?\s*true/, "existing installations must migrate from the old off-by-default setting");

assert.match(css, /zoom:var\(--island-scale,\.56\)/, "island scale must participate in layout and native hit testing");
assert.doesNotMatch(css, /transform:scale\(var\(--island-scale/, "island scale must not be a paint-only transform");
assert.match(css, /\.desktop-shell:not\(\.is-expanded\) \.island \{[^}]*border-radius: 999px !important;/, "the compact island must remain a rounded pill");
assert.match(css, /\.desktop-shell\.is-expanded \.island \{[^}]*border-radius: 26px !important;/, "the expanded island must keep rounded corners");
assert.match(css, /\.desktop-shell \{\s*clip-path: none !important;/, "the transparent root must not clip the island during native window resizing");
assert.doesNotMatch(css, /\.desktop-shell(?::not\(\.is-expanded\)|\.is-expanded)?\s*\{[^}]*clip-path: inset/, "root-level clip-path must not shear the island when collapsing");
assert.match(app, /island\.getBoundingClientRect\(\)/, "native sizing must use the island's rendered bounds");
assert.match(app, /window\.getComputedStyle\(shell\)/, "native sizing must include computed shell padding");
assert.match(app, /paddingLeft[\s\S]*paddingRight[\s\S]*paddingTop[\s\S]*paddingBottom/, "all four shell gutters must be included");
assert.match(app, /panel\?\.addEventListener\("transitionend"/, "the native window must be resized after the panel animation");
assert.match(app, /event\.propertyName === "max-height"/, "the final panel height must be measured after max-height finishes");
assert.match(app, /panel\?\.removeEventListener\("transitionend"/, "the transition listener must be cleaned up");
assert.match(app, /Не удалось изменить размер острова/, "native resize failures must be visible instead of silently ignored");
assert.doesNotMatch(app, /Math\.ceil\(686 \* scale \+ 8\)/, "the stale fixed expanded-height formula must not return");

assert.ok(mainWindow, "the main WinIsland window must be configured");
const defaultScale = 0.56;
const expectedWidth = Math.ceil(640 * defaultScale + 20);
const expectedHeight = Math.ceil(78 * defaultScale + 11);
assert.equal(mainWindow.width, expectedWidth, "the initial width must fit the default scaled island");
assert.equal(mainWindow.height, expectedHeight, "the initial height must include the compact island borders and shell padding");

console.log("Verified island hover expansion, clickable compact header, dedicated drag grip and native sizing.");

assert.match(css, /\.desktop-shell \{\s*clip-path: none !important;/, "the transparent WebView surface must not apply a root-level rounded mask");
assert.doesNotMatch(css, /\.desktop-shell:not\(\.is-expanded\) \{[^}]*clip-path: inset|\.desktop-shell\.is-expanded \{[^}]*clip-path: inset/, "the transparent root must not be clipped during the collapse transition");

assert.match(app, /setAlwaysOnTop\(true\)/, "the floating island must remain above other windows while its panel expands");
