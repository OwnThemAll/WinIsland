import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = (await readFile(new URL("../src/App.tsx", import.meta.url), "utf8")).replace(/\r\n/g, "\n");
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
  ': "Медиаплеер"'
]) {
  assert.ok(resolver.includes(marker), "Missing media activity mapping: " + marker);
}
const youtubeMetadata = /\byoutube(?:\.com|\s+music)?\b|\byoutu\.be\b/i;
for (const sample of ["YouTube", "YouTube - Track title", "YouTube Music", "youtube.com/watch?v=123", "youtu.be/abc"]) {
  assert.ok(youtubeMetadata.test(sample), "Expected YouTube metadata to be recognized: " + sample);
}
for (const sample of ["Spotify", "Chrome", "a generic video"]) {
  assert.equal(youtubeMetadata.test(sample), false, "Unrelated metadata must not be labeled as YouTube: " + sample);
}
assert.ok(resolver.includes(String.raw`/\byoutube(?:\.com|\s+music)?\b|\byoutu\.be\b/`),
  "The resolver must use the tested YouTube matcher.");
assert.ok(source.includes("resolveActivityName(media.available, media.appId, media.title, media.artist, media.album)"),
  "The media UI must use the shared activity resolver.");

console.log("Verified media activity labels use available source IDs and explicit YouTube metadata only.");
