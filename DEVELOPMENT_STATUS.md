# WinIsland development status

Last reviewed: 2026-11-23

## Current baseline

- Application: Tauri 2 + Rust + React + TypeScript.
- Target: Windows 10/11 x64.
- Installer targets: NSIS (EXE) and WiX (MSI).
- The Windows build workflow runs on pull-request updates targeting `main` and supports manual dispatch. The earlier PR run #128 was cancelled because push and PR events shared one concurrency group; the push trigger has now been removed and concurrency is scoped per PR. A successful replacement run and matching EXE/MSI artifact are still pending.
- An earlier revision passed Rust unit tests, frontend dependency installation, EXE/MSI packaging, installer-output verification, and artifact upload. Those results do not validate the latest redesign commit.
- A successful CI build confirms compilation and packaging, not installation or runtime behavior on a user's PC.

## Work completed in this development pass

- Restored the eight-tab desktop panel: media, quick launch, clipboard, AI chat shell, combined notes/timer, weather, system, and appearance.
- Notes and Timer share one tab in a side-by-side layout; Quick Launch is a separate tab so the overall navigation remains eight tabs.
- Replaced the compact header logo with current track artwork when available.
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
- Removed the duplicate push trigger and scoped workflow concurrency per pull request after run #128 was cancelled by competing push/PR runs.
- Updated the PR description to reflect current behavior and limitations.

## Known limitations

- AI chat is a local interface only. A real provider and secure API-key configuration are not connected.
- Clipboard history stores text only. Background capture is opt-in and disabled by default; manual capture remains available, and the history can be cleared from the clipboard tab.
- Bluetooth reports adapter availability where Web Bluetooth is exposed; connected-device enumeration is not implemented.
- Weather location is selected manually by entering a city or settlement. Windows geolocation is not used.
- Media-session behavior depends on Windows and the active media application's support for System Media Transport Controls.
- Saved physical window coordinates may need to be reset if the display arrangement changes substantially.

## Validation status

- [ ] Latest redesign Rust tests confirmed.
- [ ] Latest redesign frontend build confirmed.
- [ ] Latest redesign NSIS EXE and WiX MSI packaging confirmed.
- [ ] Latest redesign installer outputs uploaded as a GitHub Actions artifact.
- [ ] Install and launch on Windows 10.
- [ ] Install and launch on Windows 11.
- [ ] Verify media metadata and transport controls against supported media apps.
- [ ] Verify drag position persistence, battery reporting, weather lookup, and saved preferences.
- [ ] Verify uninstall and clean reinstall behavior.

## Next tasks

1. Run a real-device smoke test with the generated EXE or MSI.
2. Fix runtime issues discovered during testing, especially media-session behavior on the user's Windows setup.
3. Verify the eight tabs, weather lookup, clipboard controls, timer, tray menu, autostart, and persistence.
4. Complete the AI provider integration only after choosing a provider and a safe way to store credentials.

## Release gate

WinIsland is still a development preview. Do not treat the current branch as release-ready until installation and runtime checks have been completed on Windows 10/11.
