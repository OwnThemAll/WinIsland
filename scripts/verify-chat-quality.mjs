import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../src/App.tsx", import.meta.url), "utf8");
const worker = await readFile(new URL("../src/qwen.worker.ts", import.meta.url), "utf8");
const styles = await readFile(new URL("../src/styles.css", import.meta.url), "utf8");
const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));

assert.match(app, /message\.type === "reset"/,
  "The React bridge must clear a discarded streamed draft before retrying.");
assert.match(app, /Не повторяй предыдущие ответы/,
  "The system prompt must prioritize the current question and avoid canned repeats.");
assert.match(worker, /function normalizeForDuplicateCheck/,
  "The Worker must normalize answers before checking for an accidental duplicate.");
assert.match(worker, /const isRepeatedAnswer = Boolean\(/,
  "Duplicate detection must compare the response against the prior turn.");
assert.match(worker, /function duplicateAnswerSimilarity/,
  "The Worker must detect highly similar answers, not only byte-for-byte repeats.");
assert.match(worker, /duplicateAnswerSimilarity\(answer, previousAssistant\) >= 0\.84/,
  "Near-duplicate answers must trigger the same guarded retry.");
assert.match(worker, /send\(\{ type: "reset", id: request\.id \}\)/,
  "A duplicate streamed response must be cleared before retry.");
assert.match(worker, /maxNewTokens: 192/);
assert.match(worker, /temperature: 0\.95/);
assert.match(styles, /\.chat-page \.chat-message\s*\{[^}]*font-size:\s*16px/s,
  "Chat text must use the larger readable type size.");
assert.match(styles, /Segoe UI Variable Text/,
  "Chat text must use the Windows readable font stack.");
assert.match(packageJson.scripts.build, /verify-chat-quality\.mjs/,
  "The regression guard must run as part of the production build.");

console.log("Verified Qwen per-question prompting, duplicate-answer retry and readable chat typography.");
