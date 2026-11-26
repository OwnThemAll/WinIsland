import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/App.tsx", import.meta.url), "utf8");
const start = source.indexOf("onPointerDown={event => {");
const move = source.indexOf("onPointerMove={event => {", start);
const up = source.indexOf("onPointerUp={event => {", move);
const cancel = source.indexOf("onPointerCancel={() => {", up);
const image = source.indexOf("<img ref={screenshotImageRef}", cancel);

assert.ok(start >= 0 && move > start && up > move && cancel > up && image > cancel,
  "Screenshot area-selection pointer handlers must exist in order.");

const downHandler = source.slice(start, move);
assert.ok(downHandler.includes("if (!event.isPrimary || event.button !== 0) return;"),
  "Only the primary left mouse/touch/pen pointer may begin a selection.");
assert.ok(downHandler.includes("event.preventDefault()"),
  "Starting a drag must prevent browser-native pointer behavior.");
assert.ok(downHandler.indexOf("event.currentTarget.setPointerCapture(event.pointerId)") >
  downHandler.indexOf("selectionStartRef.current = point"),
  "The selection surface must capture the pointer after the drag starts.");

const moveHandler = source.slice(move, up);
assert.ok(moveHandler.includes("if (!event.isPrimary) return;"),
  "Non-primary pointers must not alter the active selection.");

const upHandler = source.slice(up, cancel);
assert.ok(upHandler.includes("if (!event.isPrimary) return;") &&
  upHandler.includes("selectionStartRef.current = null"),
  "Only the active primary pointer may complete the drag, and completion must clear its start point.");

const cancelHandler = source.slice(cancel, image);
assert.ok(/onPointerCancel=\{\(\) => \{\s*selectionStartRef\.current = null;\s*setCaptureSelection\(null\);\s*\}\}/.test(cancelHandler),
  "Pointer cancellation must clear both the drag origin and the visible selection rectangle.");

assert.ok(source.includes("disabled={!captureSelection || captureSelection.width < 4 || captureSelection.height < 4}"),
  "Saving must remain disabled when there is no valid selection.");

const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
assert.ok(packageJson.scripts?.build?.includes("scripts/verify-screenshot-selection-lifecycle.mjs"),
  "Screenshot selection regression guard must run as part of npm run build.");

console.log("Verified screenshot selection start, pointer capture, completion and cancellation.");
