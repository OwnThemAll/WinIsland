import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const readText = path => readFile(new URL(path, import.meta.url), "utf8");
const packageJson = JSON.parse(await readText("../package.json"));
const packageLock = JSON.parse(await readText("../package-lock.json"));
const tauriConfig = JSON.parse(await readText("../src-tauri/tauri.conf.json"));
const cargoToml = await readText("../src-tauri/Cargo.toml");
const cargoLock = await readText("../src-tauri/Cargo.lock");

const expected = packageJson.version;
assert.match(expected, /^\d+\.\d+\.\d+$/,
  "The app package must use a stable semantic version.");
assert.equal(packageLock.version, expected,
  "package-lock.json top-level version must match package.json.");
assert.equal(packageLock.packages?.[""]?.version, expected,
  "package-lock.json root package version must match package.json.");
assert.equal(tauriConfig.version, expected,
  "Tauri bundle version must match package.json.");

const cargoPackage = cargoToml.match(/\[package\][\s\S]*?^version\s*=\s*"([^"]+)"/m);
assert.ok(cargoPackage, "Cargo.toml must declare a package version.");
assert.equal(cargoPackage[1], expected,
  "Cargo package version must match package.json.");

const lockedCargoPackage = cargoLock.match(/\[\[package\]\]\s*\nname\s*=\s*"winisland"\s*\nversion\s*=\s*"([^"]+)"/);
assert.ok(lockedCargoPackage, "Cargo.lock must contain the WinIsland package.");
assert.equal(lockedCargoPackage[1], expected,
  "Cargo.lock WinIsland version must match package.json.");

console.log("Verified synchronized WinIsland package, npm, Cargo and Tauri versions:", expected);
