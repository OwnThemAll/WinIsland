import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  InterruptableStoppingCriteria,
  StoppingCriteriaList
} from "@huggingface/transformers";

const workerSource = (await readFile(new URL("../src/qwen.worker.ts", import.meta.url), "utf8")).replace(/\r\n/g, "\n");
const appSource = (await readFile(new URL("../src/App.tsx", import.meta.url), "utf8")).replace(/\r\n/g, "\n");
const loadReturn = workerSource.indexOf('if (request.type === "load")');
const overlapGuard = workerSource.indexOf("if (activeGeneration) {", loadReturn);
const generationSetup = workerSource.indexOf("const messages = Array.isArray(request.messages)", loadReturn);

assert.ok(loadReturn >= 0, "Qwen Worker must keep model loading separate from generation.");
assert.ok(overlapGuard > loadReturn, "Qwen Worker must reject a second generation after model loading.");
assert.ok(generationSetup > overlapGuard, "The overlap guard must run before a new generation is prepared.");

assert.ok(
  appSource.includes('pending.reject(new Error("Фоновый поток Qwen вернул неподдерживаемый тип ответа."));'),
  "Qwen UI must reject unknown terminal worker messages instead of deleting the pending request and leaving its Promise unresolved."
);

assert.ok(
  workerSource.includes('if (generationState.interrupted) {\n        return { generatedText: "", interrupted: true };\n      }'),
  "The shared generation helper must convert a rejection after an interrupt into an interrupted result."
);
assert.ok(
  workerSource.includes('if (generation.interrupted) {\n      send({ type: "cancelled", id: request.id });\n      return;'),
  "Qwen Worker must send a terminal cancellation event to the UI after the helper reports an interrupt."
);
assert.ok(
  workerSource.includes('if (activeGeneration?.requestId === requestId) activeGeneration = null;'),
  "The active generation handle must be released after success, failure or cancellation."
);

const interrupt = new InterruptableStoppingCriteria();
const criteria = new StoppingCriteriaList();
criteria.push(interrupt);

const inputIds = [[1, 2, 3]];
const scores = [];

assert.deepEqual(criteria(inputIds, scores), [false], "Generation should continue before interrupt().");
interrupt.interrupt();
assert.deepEqual(criteria(inputIds, scores), [true], "Generation should stop after interrupt().");
interrupt.reset();
assert.deepEqual(criteria(inputIds, scores), [false], "Generation should resume after reset().");

console.log("Verified Qwen generation serialization and stopping criteria: continue -> interrupt -> reset.");
