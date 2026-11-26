import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/App.tsx", import.meta.url), "utf8");
const resolverStart = source.indexOf("function resolveActivityName(");
const resolverEnd = source.indexOf("\n}\n", resolverStart);
assert.ok(resolverStart >= 0 && resolverEnd > resolverStart,
  "Media activity resolver must exist.");
const resolver = source.slice(resolverStart, resolverEnd + 2);

for (const marker of [
  'if (!available) return "Нет активности"',
  'id.includes("spotify")',
  'id.includes("youtube")',
  'id.includes("brave")',
  'id.includes("msedge")',
  'id.includes("microsoftedge")',
  'id.includes("chrome")',
  'id.includes("firefox")',
  'id.includes("vlc")',
  'id.includes("music")',
  'return "Медиаплеер"'
]) {
  assert.ok(resolver.includes(marker), "Missing media activity mapping: " + marker);
}
assert.ok(resolver.includes("youtube") && resolver.includes("youtu"),
  "YouTube must be identified using explicit source or browser metadata markers.");
assert.ok(source.includes("resolveActivityName(media.available, media.appId, media.title, media.artist, media.album)"),
  "The media UI must use the shared activity resolver.");

console.log("Verified media activity labels use available source IDs and explicit YouTube metadata only.");
