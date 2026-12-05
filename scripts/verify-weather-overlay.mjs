import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = (await readFile(new URL("../src/WeatherEffectsOverlay.tsx", import.meta.url), "utf8")).replace(/\r\n/g, "\n");
const registration = source.indexOf("const stop = await listen<Partial<EffectConfig>>");
const show = source.indexOf("await overlayWindow.show()", registration);
const cleanup = source.indexOf("unlisten?.()", show);

assert.ok(registration >= 0, "Weather overlay must await event listener registration");
assert.ok(show > registration, "Weather overlay must be shown only after listener registration");
assert.ok(source.includes("if (!active) {\n          stop();\n          return;"), "Late listener registration must be disposed after unmount");
assert.ok(cleanup > show, "Weather overlay must dispose its event listener on unmount");

console.log("Verified weather overlay registers before showing and disposes its listener safely.");
