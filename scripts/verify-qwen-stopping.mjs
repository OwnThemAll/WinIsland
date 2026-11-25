import assert from "node:assert/strict";
import {
  InterruptableStoppingCriteria,
  StoppingCriteriaList
} from "@huggingface/transformers";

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

console.log("Verified Transformers.js Qwen stopping criteria: continue -> interrupt -> reset.");
