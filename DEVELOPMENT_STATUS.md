# WinIsland development status

Last reviewed: 2026-11-22

## Current baseline

- Application: Tauri 2 + Rust + React + TypeScript.
- Target: Windows 10/11 x64.
- Installer targets are configured for NSIS (EXE) and WiX (MSI).
- The main branch has produced successful Windows x64 installer artifacts in GitHub Actions.
- Real-device installation and runtime behavior still require validation.

## Work completed during this development pass

- Audited the repository structure, Tauri configuration, frontend entry points, Rust commands, and Windows CI workflows.
- Verified successful Windows x64 CI runs and confirmed that installer artifacts were uploaded.
- Reviewed PR #1 (`feature/windows-media-sessions`) and identified its Windows CI compile failure.
- Root cause: the PR used `windows_core::init_mta()` while depending on `windows-core 0.62`, where that function is not available.
- Updated the PR dependency to `windows-core 0.100`, which provides the documented `init_mta` API.
- Removed the duplicate `build-windows.yml` workflow and restored the canonical `windows-build.yml` workflow on the feature branch.
- Fixed COM apartment lifetime: media reads and transport commands now keep the MTA initialization guard alive until all WinRT objects and async operations have completed.
- Reconciled the feature branch with the latest main-branch preferences/settings UI, README feature checklist, and matching CSS so existing functionality is preserved.

## Next tasks

1. Obtain a fresh Windows x64 Actions run for the reconciled branch and verify the EXE/MSI build. The connector-authored commits have not produced a new Actions run yet.
2. Confirm PR mergeability after syncing with main; merge only after the Windows build passes.
3. Consolidate the Windows CI workflow configuration and keep EXE/MSI artifacts mandatory.
4. Add and validate launch-at-startup support.
5. Improve configurable appearance and notification settings.
6. Add automated frontend/Rust checks where practical.
7. Test installation, first launch, update/uninstall behavior, media controls, battery reporting, and window positioning on Windows 10 and Windows 11.
8. Publish the first test release only after a successful Windows x64 installer build and real-device smoke test.

## Release gate

WinIsland is **not yet declared ready for testing or release**. A successful CI artifact is necessary but does not replace installation and runtime validation on Windows 10/11.


## Validation note

The previously observed PR build failed because `windows_core::init_mta()` was unavailable in `windows-core 0.62`. The dependency was raised to `0.100`, and the COM guard lifetime was corrected. These source-level changes have not yet been confirmed by a new Windows CI run. The earlier successful main-branch builds predate this media integration.
