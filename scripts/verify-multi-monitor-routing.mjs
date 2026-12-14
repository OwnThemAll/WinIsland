import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const rust = await readFile(new URL("../src-tauri/src/lib.rs", import.meta.url), "utf8");
const app = await readFile(new URL("../src/App.tsx", import.meta.url), "utf8");

assert.match(rust, /fn monitor_contains_point\([\s\S]*?-> bool/);
assert.match(rust, /fn capture_monitor_at\(target_position: Option<\(i32, i32\)>\)/);
assert.match(rust, /monitor\.x\(\), monitor\.y\(\), monitor\.width\(\), monitor\.height\(\)/,
  "The screenshot must select the xcap display matching WinIsland's monitor origin");
assert.match(rust, /window\.current_monitor\(\)[\s\S]*?monitor\.position\(\)/,
  "The capture target must be resolved from the main window before it is hidden");
assert.match(rust, /spawn_blocking\(move \|\| capture_monitor_at\(target_position\)\)/);
assert.doesNotMatch(rust, /fn capture_primary_monitor\(/,
  "The old primary-only capture helper must not remain");

assert.match(rust, /fn align_effects_overlay_to_main_monitor\([\s\S]*?overlay\.set_position\(PhysicalPosition::new\(position\.x, position\.y\)\)/);
assert.match(rust, /overlay\.set_size\(PhysicalSize::new\(size\.width, size\.height\)\)/);
assert.match(rust, /\.fullscreen\(false\)[\s\S]*?align_effects_overlay_to_main_monitor\(&app, &window\)/,
  "The effects overlay must use explicit monitor bounds rather than implicit primary fullscreen");
assert.match(rust, /fn reposition_effects_overlay\(app: tauri::AppHandle\)/);
const registeredCommands = rust.match(/\.invoke_handler\(tauri::generate_handler!\[([\s\S]*?)\]\)/)?.[1] ?? "";
for (const command of ["set_effects_overlay", "reposition_effects_overlay", "set_companion_overlay", "set_capture_overlay"]) {
  assert.ok(
    registeredCommands.split(",").map(value => value.trim()).includes(command),
    `The ${command} command must be registered with Tauri`
  );
}
assert.match(rust, /monitor_hit_testing_supports_negative_coordinates/);
assert.match(rust, /monitor_hit_testing_excludes_right_and_bottom_edges/);

assert.match(app, /let overlayRepositionTimer: number \| null = null/);
assert.match(app, /if \(effectsFullscreenRef\.current\)[\s\S]*?invoke\("reposition_effects_overlay"\)/,
  "Moving WinIsland while the weather layer is active must reposition the overlay");
assert.match(app, /if \(overlayRepositionTimer !== null\) window\.clearTimeout\(overlayRepositionTimer\)/,
  "Rapid movement events must be debounced");
assert.match(app, /if \(overlayRepositionTimer !== null\) window\.clearTimeout\(overlayRepositionTimer\);\s*unlisten\?\.\(\);/,
  "The debounce timer and listener must be cleaned up on unmount");

const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
assert.ok(packageJson.scripts?.build?.includes("scripts/verify-multi-monitor-routing.mjs"),
  "Multi-monitor regression guard must run during the production build");

console.log("Verified monitor-specific screenshots, weather overlay placement and move handling.");
