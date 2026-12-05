# WinIsland development status

Last reviewed: **2026-12-05**

## Current candidate

- Application version: **0.2.8** (Windows x64 preview).
- Stack: Tauri 2, Rust, React and TypeScript.
- Source branch: `feature/eight-tab-island`.
- Pull request: [#4 — WinIsland redesign](https://github.com/OwnThemAll/WinIsland/pull/4).
- Default branch: `main`.
- Repository visibility: **private**.
- PR #4 is open, targets `main`, and has not been merged.

## Automated validation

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

- The TruffleHog workflow completed successfully on the application candidate.
- No potential secret candidates were reported by this scan.

### Documentation-preparation checks

- [Secret history scan #177](https://github.com/OwnThemAll/WinIsland/actions/runs/47544677360) passed on the first documentation-preparation PR head with no potential secret candidates reported.
- Windows Build #371 was still packaging the installers when it was last inspected; Rust tests and frontend checks had passed, but installer verification and upload had not yet completed.
- The subsequent documentation corrections trigger another PR validation. Check the newest run on PR #4 before merging; do not treat Build #369 as validation of later commits.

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

1. [x] **Windows runtime testing:** the maintainer confirms that the 0.2.8 build was tested on Windows 10 and Windows 11 and worked without errors. No detailed per-feature test log was added to the repository.
2. **Commit identity review:** a personal non-GitHub email domain appears in author/committer metadata on `main` and the feature branch. Do not publish until the owner decides whether to rewrite history across all refs. A rewrite changes commit SHAs and affects every open PR and branch. No history rewrite has been performed.
3. [x] **License selected:** MIT has been selected by the repository owner and added to `LICENSE` on this feature branch. Before publication, confirm that all project-owned files and assets are eligible for MIT licensing; third-party dependencies/assets keep their own terms.
4. **Branch rules configured:** the owner saved the `Main Branch Protection` ruleset with status **Active**, target set to the default branch `main`, an empty bypass list, and these options enabled: **Restrict deletions**, **Require a pull request before merging**, and **Block force pushes**. GitHub displays a warning that rulesets will not be enforced on this private repository until it is moved to a GitHub Team organization account. Required status checks are not currently enabled. See [BRANCH_PROTECTION.md](BRANCH_PROTECTION.md).
5. [x] **Older pull requests:** PRs #1, #2, #3 and #6 were reviewed against the current candidate and closed as superseded. Their source branches remain intact as historical references; no branch was deleted.
6. **Final public review:** manually inspect all refs, commit history, release assets, issue templates, privacy text, documentation and repository settings.
7. **Release:** merge only the reviewed candidate, rerun current-main checks, and create a tagged release only from the commit that passed CI and device testing.

No merge, tag or visibility change has been performed as part of this review.
