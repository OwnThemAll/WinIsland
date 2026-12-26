import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const config = JSON.parse(readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8"));
const mainWindow = config.app.windows.find(window => window.label === "main");

assert.match(app, /onMouseDown=\{event => \{[\s\S]*target\.closest\("\.compact-cover, \.always-on-top-toggle, \.effects-compact-exit, \.expand-button"\)/, "the free area of the header must start native window dragging");
assert.match(app, /className="compact-cover" onClick=\{\(\) => \{ setTab\("home"\); setExpanded\(true\); \}\}/, "clicking the compact logo must open the island");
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

console.log("Verified island native sizing uses rendered bounds, transition completion and matching startup dimensions.");
