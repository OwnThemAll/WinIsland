import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/App.tsx", import.meta.url), "utf8");

assert.match(source, /recognitionAbortRef = useRef<AbortController \| null>/, "Shazam must keep an abort controller for the active microphone capture");
assert.match(source, /const cancelTrackRecognition = \(\) => \{/);
assert.match(source, /recognitionPhase === "permission" \|\| recognitionPhase === "recording"/, "Cancellation must be available while requesting microphone access or recording");
assert.match(source, /const mediaRequest = navigator\.mediaDevices\.getUserMedia/);
assert.match(source, /grantedStream\.getTracks\(\)\.forEach\(track => track\.stop\(\)\)/, "A stream granted after cancellation must be stopped immediately");
assert.match(source, /controller\.signal\.addEventListener\("abort", onAbort, \{ once: true \}\)/, "The permission prompt must race cancellation");
assert.match(source, /await waitForRecordingSecond\(\)/, "The nine-second recording countdown must be abortable");
assert.match(source, /const recordedAudio = await recording;\s*throwIfAborted\(\);/, "Cancellation during the recorder stop event must still prevent submission");
assert.match(source, /Запись отменена\. Аудиофрагмент не отправлялся в AudD\./, "Cancellation must explain that the captured audio was not submitted");

const recognitionStart = source.indexOf("const identifyTrack = async () =>");
const processingStart = source.indexOf('setRecognitionPhase("processing")', recognitionStart);
const auddInvoke = source.indexOf('invoke<RecognizedTrack>("recognize_song"', recognitionStart);
assert.ok(recognitionStart >= 0 && processingStart > recognitionStart && auddInvoke > processingStart, "The processing phase must start only after microphone capture and before AudD submission");

assert.match(source, /recognitionAbortRef\.current\?\.abort\(\)/, "Unmount must release an in-progress permission prompt or recording");
assert.match(source, /className="secondary-button identify-cancel-button"[^>]*onClick=\{cancelTrackRecognition\}/, "The Shazam panel must expose a cancel button during permission and recording phases");

console.log("Verified Shazam permission and recording cancellation lifecycle.");
