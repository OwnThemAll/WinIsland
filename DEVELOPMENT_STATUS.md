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

### Windows Build #374 — passed

[Open Windows Build #374](https://github.com/OwnThemAll/WinIsland/actions/runs/47545936930)

- All **16 Rust unit tests** passed.
- Locked frontend dependencies installed with `npm ci`.
- Production frontend build and source-level regression checks passed.
- Tauri produced both Windows x64 installers: NSIS EXE and MSI.
- The workflow verified both installer outputs and uploaded `WinIsland-Windows-x64`.
- The uploaded workflow artifact expires on **2026-12-19**.

### Secret history scan #181 — passed

[Open Secret history scan #181](https://github.com/OwnThemAll/WinIsland/actions/runs/47548451340)

- The TruffleHog workflow completed successfully on the PR head before the current CI action-version update.
- The workflow log explicitly reported no potential secret candidates in the scanned Git history and refs.
- This scan does not identify personal email addresses in Git commit metadata; those are tracked separately in the publication gates below.

### Current-head validation

The current branch adds Open-Meteo attribution links and clarifies external-service terms. CI is being refreshed to use Node 24-compatible GitHub Actions and Node.js 24 for the frontend build. The newest Windows build and full-history scan on the resulting branch head must both pass before PR #4 is merged.

The last completed Windows package is Build #374; it predates the small weather-attribution update and should be treated as the last verified installer, not as a package containing that UI change.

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
- AudD recognition requires the user to provide an AudD token. The app captures approximately nine seconds only after the user presses the recognition button or F8 and sends that sample to AudD. See AudD's terms for rights and permissions covering submitted audio.
- Clipboard auto-capture is optional and disabled by default. When enabled, the app polls the clipboard while it is running.
- Weather searches use Open-Meteo. The app uses the entered place name and returned coordinates; it does not request Windows precise location. The weather panel links to Open-Meteo and its CC BY 4.0 data license. The free API is for non-commercial use.
- Local persistence and external-service data flows are documented in [PRIVACY.md](PRIVACY.md).

## Publication and release gates

1. [x] **Windows runtime testing:** the maintainer confirms that the 0.2.8 build was tested on Windows 10 and Windows 11 and worked without errors. No detailed per-feature test log was added to the repository.
2. **Commit identity review:** personal non-GitHub email metadata appears throughout the histories on all 10 active branch refs checked. This is separate from the secret scan, which does not report ordinary email metadata as a secret. Do not publish until the owner decides whether to rewrite all affected refs. A rewrite changes commit SHAs and affects every open PR and branch. No history rewrite has been performed.
3. [x] **License selected:** MIT has been selected by the repository owner and added to `LICENSE` on this feature branch. Before publication, confirm that all project-owned files and assets are eligible for MIT licensing; third-party dependencies/assets keep their own terms.
4. **Branch rules configured:** the owner saved the `Main Branch Protection` ruleset with status **Active**, target set to the default branch `main`, an empty bypass list, and these options enabled: **Restrict deletions**, **Require a pull request before merging**, and **Block force pushes**. GitHub displays a warning that rulesets will not be enforced on this private repository until it is moved to a GitHub Team organization account. Required status checks are not currently enabled. See [BRANCH_PROTECTION.md](BRANCH_PROTECTION.md).
5. [x] **Older pull requests:** PRs #1, #2, #3 and #6 were reviewed against the current candidate and closed as superseded. Their source branches remain intact as historical references; no branch was deleted.
6. **CI maintenance:** workflows have been updated to Node 24-compatible action versions and Node.js 24 for project builds. Confirm the new current-head CI run passes.
7. **Final public review:** manually inspect all refs, commit history, release assets, issue templates, privacy text, documentation and repository settings.
8. **Release:** merge only the reviewed candidate, rerun current-main checks, and create a tagged release only from the commit that passed CI and device testing.

No merge, tag or visibility change has been performed as part of this review.
