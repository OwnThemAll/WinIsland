# WinIsland development status

Last reviewed: **2026-12-05**

## Current candidate

- Application version: **0.2.8** (Windows x64 preview).
- Stack: Tauri 2, Rust, React and TypeScript.
- Verified release-candidate branch: `feature/eight-tab-island`.
- Candidate commit after metadata cleanup and fast-forward to `main`: the current tip of `main` and `feature/eight-tab-island`.
- Default/release branch: `main`. It has been fast-forwarded to the verified candidate; the candidate is now on the default branch.
- Repository visibility: **private** at the time of this review.
- GitHub Pull Requests feature: **disabled**. GitHub hides all existing pull requests and prevents new ones while this feature is disabled. Re-enabling it makes the previous pull requests visible again. The Issues feature remains enabled.

## Automated validation

### Windows Build #376 — passed

[Open Windows Build #376](https://github.com/OwnThemAll/WinIsland/actions/runs/47548804741)

- All **16 Rust unit tests** passed.
- Locked frontend dependencies installed with `npm ci`.
- Production frontend build and source-level regression checks passed.
- Tauri produced both Windows x64 installers: NSIS EXE and MSI.
- The workflow verified both installer outputs and uploaded `WinIsland-Windows-x64`.
- This run used the same Git tree as the rewritten candidate commit `eff4959b680c5c8b668519ed5e1295af3108b35c`; the later change was to Git metadata, not application files.

### Windows Build #379 — post-rewrite verification

[Open Windows Build #379](https://github.com/OwnThemAll/WinIsland/actions/runs/47554590066)

- The run is on the rewritten candidate commit.
- Rust unit tests completed successfully.
- Locked dependency checks and frontend dependency installation completed successfully.
- The Windows EXE/MSI packaging step was still running at the last inspection. Verify the final run conclusion and both installer uploads before treating this as a completed package.

### Secret history scan #187 — passed after the history rewrite

[Open Secret history scan #187](https://github.com/OwnThemAll/WinIsland/actions/runs/47555968905)

- The scan ran on the fast-forwarded `main` commit after the metadata rewrite.
- The workflow log explicitly reported no potential secret candidates in the scanned Git history and refs.
- Repeat the scan on the final `main` commit after any later history or source changes.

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
2. [x] **Commit identity review:** all ten active branch refs were rewritten atomically. The 1,143 owner-authored/committed Proton-domain metadata entries were changed to `314487577+OwnThemAll@users.noreply.github.com`; GitHub-generated identities were preserved. The post-rewrite check found no remaining Proton-domain author/committer emails. Branch trees were checked for unexpected changes.
3. [x] **License selected:** MIT has been selected by the repository owner and added to `LICENSE`. Before publication, confirm that all project-owned files and assets are eligible for MIT licensing; third-party dependencies/assets keep their own terms.
4. **Pull request visibility:** Pull Requests are disabled at repository level to hide all PRs while the repository is made public. Keep this setting disabled if old PRs must remain hidden; enabling it restores the prior PRs.
5. **Branch rules:** the owner saved the `Main Branch Protection` ruleset. GitHub warned that it was not enforced on the private repository under the current plan. GitHub also documents that changing a repository from private to public disables all push rulesets. Check and re-enable the ruleset after the visibility change. With Pull Requests disabled, do not enable a rule that requires PRs unless the feature is intentionally re-enabled.
6. [x] **Main branch:** `main` has been fast-forwarded to the reviewed candidate.
7. **Post-rewrite CI:** the full-history scan passed on `main`; the current Windows build must finish successfully on the final `main` commit.
8. **Public branch review:** all ten branch refs become visible when the repository is public. Review their contents and delete obsolete branches only after deciding they are no longer needed.
9. **Release:** create a tagged stable release only after final CI, device testing, third-party notices and license-rights review.

No repository visibility change or stable release tag has been performed by this review.
