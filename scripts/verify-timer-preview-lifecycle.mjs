import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = (await readFile(new URL("../src/App.tsx", import.meta.url), "utf8")).replace(/\r\n/g, "\n");
const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));

assert.ok(source.includes("const timerPreviewAudioRef = useRef<HTMLAudioElement | null>(null)"),
  "Custom sound preview must have its own audio ref.");

const stopPreviewStart = source.indexOf("const stopTimerSoundPreview =");
const stopPreviewEnd = source.indexOf("\n  };", stopPreviewStart);
assert.ok(stopPreviewStart >= 0 && stopPreviewEnd > stopPreviewStart,
  "A reusable preview stop helper must exist.");
const stopPreview = source.slice(stopPreviewStart, stopPreviewEnd);
for (const required of ["timerPreviewAudioRef.current = null", "audio.pause()", 'audio.removeAttribute("src")', "audio.load()"]) {
  assert.ok(stopPreview.includes(required), "Preview cleanup must include: " + required);
}

const volumeEffectStart = source.indexOf("if (timerPreviewAudioRef.current) timerPreviewAudioRef.current.volume");
assert.ok(volumeEffectStart >= 0, "Preview volume must follow the timer volume slider.");

const soundUrlEffectStart = source.indexOf("if (!timerSoundUrl)");
const soundUrlEffectEnd = source.indexOf("}, [timerSoundUrl]);", soundUrlEffectStart);
assert.ok(soundUrlEffectStart >= 0 && soundUrlEffectEnd > soundUrlEffectStart,
  "Timer sound URL lifecycle effect must exist.");
assert.ok(source.slice(soundUrlEffectStart, soundUrlEffectEnd).includes("stopTimerSoundPreview()"),
  "Changing/removing the sound URL must stop and release the previous preview.");

const unmountStart = source.indexOf("useEffect(() => () => {");
const unmountEnd = source.indexOf("}, []);", unmountStart);
assert.ok(unmountStart >= 0 && unmountEnd > unmountStart &&
  source.slice(unmountStart, unmountEnd).includes("stopTimerSoundPreview()"),
  "Unmount cleanup must stop preview audio.");

const previewStart = source.indexOf("const playTimerCompletionSound = async");
const previewEnd = source.indexOf("const startTimerAlarm =", previewStart);
assert.ok(previewStart >= 0 && previewEnd > previewStart, "Timer preview handler must exist.");
const previewHandler = source.slice(previewStart, previewEnd);
const previewStop = previewHandler.indexOf("stopTimerSoundPreview()");
const createAudio = previewHandler.indexOf("new Audio(soundUrl)");
const bindAudio = previewHandler.indexOf("timerPreviewAudioRef.current = audio");
assert.ok(previewStop >= 0 && createAudio > previewStop && bindAudio > createAudio,
  "A new preview must stop the previous one and register its audio element.");
assert.ok(previewHandler.includes("audio.onended =") && previewHandler.includes("audio.load()"),
  "Completed preview audio must release its media source.");

const alarmStart = source.indexOf("const startTimerAlarm =");
const alarmEnd = source.indexOf("const ensureTimerNotificationPermission", alarmStart);
assert.ok(alarmStart >= 0 && alarmEnd > alarmStart &&
  source.slice(alarmStart, alarmEnd).includes("stopTimerSoundPreview()"),
  "Starting the repeating alarm must stop a preview.");
assert.ok(source.includes("disabled={timerAlarmActive} aria-label=\"Прослушать звук таймера\""),
  "Preview must not interrupt an active alarm.");

const buildScript = packageJson.scripts?.build ?? "";
assert.ok(buildScript.includes("scripts/verify-timer-preview-lifecycle.mjs"),
  "Timer preview regression guard must run as part of npm run build.");

console.log("Verified timer preview playback, replacement, volume, alarm handoff and cleanup.");
