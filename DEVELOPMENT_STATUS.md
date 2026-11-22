# WinIsland development status

Last reviewed: 2026-11-22

## Current baseline

- Application: Tauri 2 + Rust + React + TypeScript.
- Target: Windows 10/11 x64.
- Installer targets: NSIS (EXE) and WiX (MSI).
- The Windows x64 GitHub Actions build for PR #1 completed successfully.
- The build uploaded both installer formats: EXE and MSI.
- A successful CI build confirms compilation and packaging, not successful installation or runtime behavior on a user's PC.

## Work completed during this development pass

- Audited the repository structure, Tauri configuration, frontend entry points, Rust commands, and Windows CI workflows.
- Fixed the PR's Windows compile failure by updating `windows-core` from `0.62` to `0.100`, which provides the `init_mta` API used by the integration.
- Fixed COM apartment lifetime: media reads and transport commands keep the MTA initialization guard alive until WinRT objects and async operations have completed.
- Implemented Windows System Media Transport Controls session reading and play/pause/previous/next commands.
- Added current track, artist, source app, optional artwork, and transport controls to the frontend.
- Preserved and merged the existing preferences/settings UI.
- Disabled unfinished Command bar and Focus mode tiles so preview controls no longer appear operational when they are placeholders.
- Removed the duplicate Windows workflow and retained the canonical `windows-build.yml`.
- Synced the feature branch with the latest `main`.
- Verified successful Windows x64 CI run #44966557009 (commit `2090ff7b2e85cdd300484dcd7cdc3c3a8e08fcaf`).
- Confirmed the uploaded artifact contains:
  - `nsis/WinIsland_0.1.0_x64-setup.exe`
  - `msi/WinIsland_0.1.0_x64_en-US.msi`

## Current validation status

- [x] Windows x64 compile and bundle completed in GitHub Actions.
- [x] NSIS EXE installer artifact uploaded.
- [x] MSI installer artifact uploaded.
- [x] Unfinished quick-tool placeholders are visibly disabled.
- [ ] Install and launch on Windows 10.
- [ ] Install and launch on Windows 11.
- [ ] Verify media metadata and playback controls against supported media apps.
- [ ] Verify battery reporting, window placement, hover behavior, and persisted preferences.
- [ ] Verify uninstall and clean reinstall behavior.

## Next tasks

1. Run a real-device smoke test using the generated EXE or MSI.
2. Fix any runtime or installation issues found during that test.
3. Audit startup behavior, notification permission handling, and decide which quick tools should be implemented next.
4. Add automated frontend/Rust checks where practical.
5. Merge PR #1 only after the build remains green and the implementation has been reviewed.
6. Publish the first test release only after installation and runtime validation on Windows 10/11.

## Release gate

The project has a successful Windows installer build and is ready for an initial installation test. It is **not yet declared release-ready**: real Windows 10/11 installation and runtime checks are still outstanding.
