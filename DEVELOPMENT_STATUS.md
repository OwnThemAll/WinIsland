# WinIsland development status

Last reviewed: **2026-12-05**

## Current candidate

- Application version: **0.2.8** (Windows x64 preview).
- Stack: Tauri 2, Rust, React and TypeScript.
- Source branch: `feature/eight-tab-island`.
- Pull request: [#4 — WinIsland redesign](https://github.com/OwnThemAll/WinIsland/pull/4).
- Default branch: `main`.
- Repository visibility: **private**.
- Current head before documentation/license preparation: `b5bfb574482123909dd6a2c11304ef510ebd3c95`.
- PR #4 is open, targets `main`, and has not been merged.

## Current-head CI results

### Windows Build #369 — passed

[Open Windows Build #369](https://github.com/OwnThemAll/WinIsland/actions/runs/47538388001)

- All **16 Rust unit tests** passed.
- Locked frontend dependencies installed with `npm ci`.
- Production frontend build and source-level regression checks passed.
- Tauri produced both Windows x64 installers: NSIS EXE and MSI.
- The workflow verified both installer outputs and uploaded `WinIsland-Windows-x64`.
- The uploaded workflow artifact is temporary and expires on **2026-12-19**.

### Secret history scan #175 — passed

[Open Secret history scan #175](https://github.com/OwnThemAll/WinIsland/actions/runs/47538388031)

- The TruffleHog workflow completed successfully on the current candidate.
- No potential secret candidates were reported by this scan.
- Scanner output is suppressed in workflow logs to avoid exposing credential values.

These checks validate source compilation, automated tests and installer packaging. They do **not** prove that every feature works on a user's Windows device.

## Feature inventory in 0.2.8

- Compact and expandable island interface with eight sections.
- Windows media-session metadata, artwork, progress and playback controls.
- User-configurable website/app shortcuts.
- Qwen3 0.6B chat in a dedicated Web Worker with ONNX CPU/WASM inference, streaming, cancellation and diagnostics.
- User-started AudD track recognition through microphone capture and F8.
- Notebook, local clipboard history and optional clipboard auto-capture.
- Timer with a repeating completion alarm, custom audio, volume control and notification.
- Open-Meteo forecast and a separate weather-effects overlay.
- Full-screen and region screenshot selection, plus QR scanning.
- System information, optional startup, themes, wallpaper and tray integration.

## Implementation and runtime caveats

- The first Qwen model download is approximately 1 GB and requires access to Hugging Face and its CDN. The weights are not bundled in the installer.
- Qwen inference runs locally in a Web Worker after download. The build checks the worker and ONNX runtime assets, but a real model download/generation test on Windows is still required.
- AudD recognition requires the user to provide an AudD token. The app captures approximately nine seconds only after the user presses the recognition button or F8 and sends that sample to AudD.
- Clipboard auto-capture is optional and disabled by default. When enabled, the app polls the clipboard while it is running.
- Weather searches use Open-Meteo. The app uses the entered place name and returned coordinates; it does not request Windows precise location.
- Local persistence and external-service data flows are documented in [PRIVACY.md](PRIVACY.md).

## Publication and release gates

1. **Windows runtime smoke tests:** install EXE and MSI on Windows 10 and Windows 11; verify launch, update/upgrade behavior, uninstall, media, Qwen download/generation/cancel/retry, F8 microphone permissions, timer alarm, weather overlay, screenshots, QR and clean shutdown.
2. **Commit identity review:** a personal non-GitHub email domain appears in author/committer metadata on `main` and the feature branch. Do not publish until the owner decides whether to rewrite history across all refs. A rewrite changes commit SHAs and affects every open PR and branch.
3. **License:** MIT has been selected and added to `LICENSE` on this feature branch. Confirm that the project owner has rights to license the code/assets before merging or publishing; third-party dependencies/assets keep their own terms.
4. **Branch rules:** `main` was listed as unprotected in the last branch listing. See [BRANCH_PROTECTION.md](BRANCH_PROTECTION.md); enforcement must be enabled in GitHub Settings.
5. **Old pull requests:** review PRs #1, #2, #3 and draft #6. Confirm their useful changes are accounted for before closing PRs or deleting branches.
6. **Final public review:** manually inspect all refs, commit history, release assets, issue templates, privacy text, documentation and repository settings.
7. **Release:** merge only the reviewed candidate, rerun current-main checks, and create a tagged release only from the commit that passed CI and device testing.

No merge, tag or visibility change has been performed as part of this review.
