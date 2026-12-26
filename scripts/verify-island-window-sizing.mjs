import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const config = JSON.parse(readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8"));
const mainWindow = config.app.windows.find(window => window.label === "main");

const headerStart = app.indexOf('<header className="island-compact">');
const headerTagEnd = app.indexOf(">", headerStart);
const headerEnd = app.indexOf("</header>", headerStart);
assert.ok(headerStart >= 0 && headerTagEnd > headerStart && headerEnd > headerTagEnd, "the compact island header must render");
const compactHeader = app.slice(headerStart, headerEnd);
const headerOpeningTag = app.slice(headerStart, headerTagEnd + 1);

assert.doesNotMatch(headerOpeningTag, /onMouseDown/, "the header element itself must not initiate native dragging, or it can steal clicks from its buttons");
assert.match(compactHeader, /className="drag-grip"[^>]*onMouseDown=/, "the dedicated grip must remain the only drag target");
assert.match(compactHeader, /className="compact-cover" onClick=\{\(\) => \{ setTab\("home"\); setExpanded\(true\); \}\}/, "clicking the compact logo must open the island");
assert.match(compactHeader, /className="compact-track" onClick=\{\(\) => \{ setTab\("home"\); setExpanded\(true\); \}\}/, "clicking the title must open the island");
assert.match(compactHeader, /className="drag-grip"[^>]*onMouseDown=\{event => \{[^}]*startDragging\(\)/, "only the dedicated grip must start native window dragging");
assert.match(css, /\.compact-track\{cursor:pointer\}/, "the title must look clickable");
assert.doesNotMatch(css, /\.island-compact\{cursor:grab\}/, "the entire header must not look like a drag handle");

assert.match(app, /onMouseEnter=\{\(\) => \{ if \(prefs\.expandOnHover\) setExpanded\(true\); \}\}/, "hovering the island must expand it when the setting is enabled");
assert.match(app, /onMouseLeave=\{\(\) => \{ if \(prefs\.expandOnHover\) setExpanded\(false\); \}\}/, "leaving the island must collapse it when hover expansion is enabled");
assert.match(app, /expandOnHover: true/, "hover expansion must be enabled by default");
assert.match(app, /winisland\.preferencesVersion/, "the hover default migration must be versioned");
assert.match(app, /migrateHoverDefault\s*\?\s*true/, "existing installations must migrate from the old off-by-default setting");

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
