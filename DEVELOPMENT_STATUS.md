# WinIsland development status

Last reviewed: 2026-11-23

## Current baseline

- Application: Tauri 2 + Rust + React + TypeScript.
- Target: Windows 10/11 x64.
- Installer targets: NSIS (EXE) and WiX (MSI).
- The Windows build workflow runs on pull-request updates targeting `main` and supports manual dispatch. Concurrency is scoped per PR, and the optional Rust cache action was removed after it stalled a validation run.
- Baseline run #136 passed Rust unit tests, frontend dependency installation, EXE/MSI packaging, output verification, and artifact upload. That artifact predates the current UI redesign and must not be treated as its installer.
- Final UI revision commit `e221df2df1e5f5dee158096f31d3326849397a98` passed Windows CI run #143: Rust tests, frontend dependency installation, NSIS EXE/WiX MSI packaging, installer-output checks, and artifact upload.
- A successful CI build confirms compilation and packaging, not installation or runtime behavior on a user's PC.

## Work completed in this development pass

- Main navigation now has seven tabs: Media, Clipboard, AI Chat, Notebook, Weather, System, and Appearance. Quick Launch is integrated directly below the volume slider in Media.
- Notes and Timer remain together in one side-by-side Notebook tab.
- Replaced the compact header logo with current track artwork when available; compact mode now shows track title, artist/source, a larger clock, and a pixel-cat companion whose animation responds to playback, notebook, and timer activity.
- Increased typography and spacing for the compact and expanded island, and added a user-adjustable island scale saved in local preferences.
- Added a pin control for the expanded island; its always-on-top state is persisted, with the required Tauri window ACL permission.
- Added an optional liquid-glass visual treatment with animated highlights and a gently changing contour. It preserves user wallpapers, adapts to light/winter/custom themes, and respects reduced-motion preferences.
- Added a dedicated Weather Phenomena sub-tab under Appearance with rain, orange autumn leaves, snow, and sakura petals. The overlay is click-through and can expand to a full-screen native window, with the required fullscreen ACL permission.
- Added the draggable island handle and smooth panel/page transitions with reduced-motion support.
- Added manually selected weather locations using Open-Meteo geocoding and forecast APIs, with a 15-second request deadline, cancellation of superseded searches, safe unmount cleanup, and validation of geocoding/forecast response fields.
- Added weather condition labels and matching icons based on the WMO weather code.
- Added local persistence for notes, clipboard history, appearance preferences, weather location, and moved window coordinates; storage reads and writes now fail safely when WebView storage is unavailable or full.
- Made clipboard background capture opt-in (off by default), prevented overlapping clipboard reads, added one-click history clearing, and routed saved-item copy actions through Tauri's native clipboard plugin.
- Added Escape and Ctrl+Down panel shortcuts.
- Kept the timer deadline-based so background-window throttling does not accumulate countdown drift; added custom durations from 1 to 180 minutes and local persistence for the selected duration. Notes and timer are presented together in one split-screen tab.
- Added periodic battery status refresh with a guard against overlapping native reads and state updates after unmount.
- Moved battery hardware reads to a bounded blocking worker so slow device queries do not run on Tauri's UI thread.
- Restored the selected timer duration and custom-minute input on launch; an active countdown is intentionally not resumed after the app exits.
- Hardened weather requests against slow or malformed API responses; a timed-out lookup now shows a recoverable message instead of leaving the weather panel busy.
- Improved media polling to avoid overlapping frontend requests; the Rust media reader also guards against overlapping Windows media-session work.
- Cached the last valid media snapshot so a temporarily busy Windows media provider does not blank the player UI.
- Preserved the last valid frontend media snapshot when a transient Tauri bridge timeout occurs; a confirmed empty session still clears it.
- Preserved the last valid Rust media snapshot when the native media-session worker exceeds its 8-second command timeout.
- Added explicit image-read error handling and data-URI validation for custom wallpapers, and reset the file picker so the same image can be selected again.
- Cached album artwork by media-session metadata so the same image is not repeatedly opened, read, and base64-encoded on every poll.
- Added a native guard against overlapping playback-control commands.
- Moved Windows Core Audio volume reads and writes to bounded `spawn_blocking` workers so COM initialization and endpoint calls do not block Tauri's UI thread.
- Committed the exact range-input value on pointer/keyboard release instead of relying on a potentially stale React state closure; a failed volume write refreshes the slider from Windows.
- Made the playback progress display advance smoothly between Windows metadata refreshes using the local clock.
- Queued refresh requests that arrive during an active poll, so a refresh requested immediately after a playback command is not silently dropped.
- Fixed track time formatting for durations longer than one hour.
- Normalized Windows media timelines against their actual StartTime, and added Rust unit tests for non-zero starts, out-of-range positions, and reversed ranges.
- Added a `pull_request` trigger to the Windows build workflow so every update to PR #4 targeting `main` is tested automatically.
- Removed the duplicate push trigger, scoped workflow concurrency per pull request, and removed the optional cache action after it stalled a validation run.
- Updated the PR description to reflect current behavior and limitations.

## Known limitations

- AI chat is a local interface only. A real provider and secure API-key configuration are not connected.
- Clipboard history stores text only. Background capture is opt-in and disabled by default; manual capture remains available, and the history can be cleared from the clipboard tab.
- Bluetooth reports adapter availability where Web Bluetooth is exposed; connected-device enumeration is not implemented.
- Weather location is selected manually by entering a city or settlement. Windows geolocation is not used.
- Media-session behavior depends on Windows and the active media application's support for System Media Transport Controls.
- Saved physical window coordinates may need to be reset if the display arrangement changes substantially.

## Validation status

- [x] Latest redesign Rust tests confirmed (run #143).
- [x] Latest redesign frontend dependencies installed and Tauri frontend build completed (run #143).
- [x] Latest redesign NSIS EXE and WiX MSI packaging confirmed (run #143).
- [x] Latest redesign installer outputs uploaded as artifact `WinIsland-Windows-x64` (run #143, artifact ID `14779600835`).
- [ ] Install and launch on Windows 10.
- [ ] Install and launch on Windows 11.
- [ ] Verify media metadata and transport controls against supported media apps.
- [ ] Verify drag position persistence, battery reporting, weather lookup, and saved preferences.
- [ ] Verify uninstall and clean reinstall behavior.

## Next tasks

1. Install the run #143 EXE or MSI and perform a real-device smoke test on Windows 10/11.
2. Verify compact media metadata, the seven navigation tabs, Quick Launch placement, liquid mode, weather overlays/fullscreen, pinning, scale control, companion animation, timer, tray menu, autostart, and persistence.
3. Fix runtime issues discovered during testing, especially media-session behavior on the user's Windows setup.
4. Complete AI provider integration only after choosing a provider and a safe way to store credentials.

## Release gate

WinIsland is still a development preview. Do not treat the current branch as release-ready until installation and runtime checks have been completed on Windows 10/11.
