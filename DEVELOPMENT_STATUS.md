# WinIsland development status

Last reviewed: 2026-11-25

## Current candidate

- Version: **0.2.6** (Windows preview).
- Stack: Tauri 2, Rust, React and TypeScript.
- Active development branch: `feature/eight-tab-island`.
- Pull request: [#4](https://github.com/OwnThemAll/WinIsland/pull/4), targeting `main`.
- Repository visibility remains **private**.
- The current feature branch contains 334 commits ahead of `main` and is one commit behind it. The PR is mergeable at the time of this review, but its full history and diff need owner review before merging or publishing.

## Latest verified Windows build

- Windows CI run **#223** passed for version 0.2.6 on commit `2230da1`: Rust unit tests, npm lockfile generation, npm installation, frontend build, NSIS EXE/MSI packaging, installer-output verification and artifact upload all succeeded.
- The artifact contained `WinIsland_0.2.6_x64-setup.exe` and `WinIsland_0.2.6_x64_en-US.msi`.
- The CI-generated `package-lock.json` (lockfile v3) and `src-tauri/Cargo.lock` are now committed on the feature branch. Their root package/crate version is 0.2.6.
- Windows CI now requires both committed lockfiles, runs `npm ci` and uses `cargo test --locked`. It no longer silently generates missing lockfiles during the Windows build.
- The latest timer stop-response code and strict locked-mode workflow are being checked by Windows CI run **#231**. Run #223 predates the final immediate-stop change to the built-in timer tone.
- A successful CI run proves compilation and installer packaging, not runtime behavior on a user's Windows device.

## Qwen runtime

- Qwen3 0.6B Instruct uses Transformers.js with the CPU WASM backend and an explicit Qwen3 chat template.
- The app bundles the matching CPU pair `ort-wasm-simd-threaded.wasm` and `ort-wasm-simd-threaded.mjs` into `public/onnx`.
- Version 0.2.6 configures explicit absolute `wasm` and `mjs` URLs, checks HTTP status/content type and validates the WASM signature before loading the model.
- Tauri CSP `connect-src` includes `'self'` to permit same-origin runtime asset requests.
- These changes are intended to diagnose the user's `no available backend found` / `Unexpected token '<'` report. The error is **not considered fixed** until Qwen loads the model and generates an answer on Windows 10/11.
- The first Q4 model download is about 1 GB; model loading and inference performance depend on the machine.

## Timer and compact logo

- Timer completion repeats a custom audio file with `loop = true`, or repeats the built-in tone on an interval.
- The UI exposes **«Отключить звук»** while the alarm is active.
- Reset/restart, changing/removing the custom sound and application exit stop the alarm.
- The active built-in oscillator is tracked and can be stopped immediately; the custom audio element's volume follows the slider while playing.
- The compact island logo image fills the logo tile rather than remaining a small inset mark.
- Timer playback and logo appearance still require a real Windows visual/audio smoke test.

## Other application features

- Eight tabs: Media, Clipboard, AI Chat, Shazam, Notebook, Weather, System and Appearance.
- Windows media-session metadata, artwork and playback controls.
- Quick Launch with custom shortcuts and avatars.
- AudD microphone recognition with a user-supplied token and global F8 shortcut.
- Notebook, local notes, timer and Windows notifications.
- Clipboard history, manual capture and optional background text capture (off by default).
- Manual weather location, Open-Meteo forecasts and a separate transparent weather-effects overlay.
- Full-screen area screenshot selection and QR scanning through the shared selection flow.
- Themes, glass/liquid effects, wallpapers, tray icon, autostart and persisted preferences.

## Public-repository preparation

- Added `CONTRIBUTING.md`, `SECURITY.md`, `PUBLIC_RELEASE_CHECKLIST.md`, issue templates, a PR template and Dependabot configuration.
- Added local credential/signing-file patterns to `.gitignore`.
- Committed npm and Cargo lockfiles; CI now uses locked installs.
- Added `.github/workflows/secret-history-scan.yml` using TruffleHog v3.100.0. It runs with read-only repository permissions, checks full Git history/refs and is triggered on PRs, pushes to the feature/default branches and manual dispatch. The scan result is still pending.
- A path/name scan across all 10 current branches found no `.env`, private-key, certificate or similarly named secret files. Static content searches did not identify obvious literal Hugging Face or AudD tokens. These checks are **not a substitute** for a completed full history scan.
- No `LICENSE` file exists. No license has been selected on the owner's behalf.
- The repository remains private; the current feature branch has not been merged into `main`.

## Release blockers

1. Complete the TruffleHog history scan and triage any findings. Revoke/rotate a credential if it was ever committed; deleting it later is not enough.
2. Review the complete PR diff and 334-commit history for private material and decide whether any history cleanup is needed.
3. Choose and add a license.
4. Complete Windows 10 and Windows 11 smoke tests: Qwen model download and chat generation, WASM/MJS loading, repeating timer alarm/manual stop, screenshot selection, QR decode, media controls, F8 microphone permissions, weather overlay, installer icon, install/uninstall and clean reinstall.
5. Confirm the lockfiles and strict build workflow on the latest successful Windows CI run.
6. Merge the reviewed feature branch into `main`; decide which historical branches should remain.
7. Verify repository security features and branch protections before changing visibility.
8. Create a tagged release only from the commit that passes final CI and device tests.

**Do not change repository visibility until the owner has chosen the license and approved the history/security review.**
