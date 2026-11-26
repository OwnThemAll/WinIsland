import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/App.tsx", import.meta.url), "utf8");
const chooseStart = source.indexOf("const chooseTimerSound = async");
const clearStart = source.indexOf("const clearTimerSound = async", chooseStart);
const stopStart = source.indexOf("const stopTimerAlarm =", clearStart);

assert.ok(chooseStart >= 0 && clearStart > chooseStart && stopStart > clearStart,
  "Timer sound selection, removal and stop handlers must exist.");

const chooseHandler = source.slice(chooseStart, clearStart);
const mimeCheck = chooseHandler.indexOf("if (!supportedMimeTypes.includes(file.type) && !supportedExtension)");
const sizeCheck = chooseHandler.indexOf("if (file.size > 4 * 1024 * 1024)");
const save = chooseHandler.indexOf("await saveTimerSoundAsset({ name, blob: file })");
const stopAfterSave = chooseHandler.indexOf("stopTimerAlarm()", save);

assert.ok(mimeCheck >= 0 && sizeCheck > mimeCheck,
  "Timer sound type and size must be validated before saving.");
assert.ok(save > sizeCheck,
  "Timer sound validation must finish before persistent storage is changed.");
assert.ok(stopAfterSave > save,
  "The active alarm must stop only after a replacement sound is saved successfully.");
assert.equal(chooseHandler.indexOf("stopTimerAlarm()"), stopAfterSave,
  "Invalid or failed replacement files must not stop the active alarm.");

const clearHandler = source.slice(clearStart, stopStart);
const remove = clearHandler.indexOf("await deleteTimerSoundAsset()");
const stopAfterRemove = clearHandler.indexOf("stopTimerAlarm()", remove);

assert.ok(remove >= 0 && stopAfterRemove > remove,
  "The active alarm must stop only after sound removal succeeds.");
assert.equal(clearHandler.indexOf("stopTimerAlarm()"), stopAfterRemove,
  "Failed sound removal must leave the active alarm running.");

console.log("Verified timer alarm remains active when a sound change or removal fails.");
