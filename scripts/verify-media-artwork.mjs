import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../src/styles.css", import.meta.url), "utf8");

function rule(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp("(?:^|\\n)\\s*" + escaped + "\\s*\\{([^}]*)\\}"));
  assert.ok(match, `Missing CSS rule: ${selector}`);
  return match[1].toLowerCase().replace(/\\s+/g, "");
}

function requireDeclarations(selector, declarations) {
  const body = rule(selector);
  for (const declaration of declarations) {
    assert.ok(body.includes(declaration.replace(/\\s+/g, "").toLowerCase()),
      `${selector} must contain ${declaration}`);
  }
}

for (const selector of [".compact-cover", ".hero-art"]) {
  requireDeclarations(selector, ["aspect-ratio:1/1", "overflow:hidden"]);
  requireDeclarations(selector + " img", [
    "width:100%",
    "height:100%",
    "aspect-ratio:1/1",
    "object-fit:cover",
    "object-position:center",
    "border-radius:inherit"
  ]);
}

console.log("Verified compact and expanded media artwork use square 1:1 frames with centered cover cropping.");
