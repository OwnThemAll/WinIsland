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
- Removed the duplicate `build-windows.yml` workflow from the PR branch so the repository can converge on one Windows build workflow.

## Next tasks

1. Verify that PR #1 builds successfully on Windows x64 after the COM initialization dependency fix.
2. Review and merge the media-session integration only after its Windows build passes.
3. Consolidate the Windows CI workflow configuration and keep EXE/MSI artifacts mandatory.
4. Add and validate launch-at-startup support.
5. Improve configurable appearance and notification settings.
6. Add automated frontend/Rust checks where practical.
7. Test installation, first launch, update/uninstall behavior, media controls, battery reporting, and window positioning on Windows 10 and Windows 11.
8. Publish the first test release only after a successful Windows x64 installer build and real-device smoke test.

## Release gate

WinIsland is **not yet declared ready for testing or release**. A successful CI artifact is necessary but does not replace installation and runtime validation on Windows 10/11.
