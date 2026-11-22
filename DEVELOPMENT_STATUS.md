# WinIsland development status

Last reviewed: 2026-11-23

## Current baseline

- Application: Tauri 2 + Rust + React + TypeScript.
- Target: Windows 10/11 x64.
- Installer targets: NSIS (EXE) and WiX (MSI).
- Latest Windows x64 validation: GitHub Actions run #65 on commit c3043b285d6272b80bd16ba7b4340aa5a1492692.
- Rust unit tests, frontend dependency installation, EXE/MSI packaging, installer-output verification, and artifact upload all completed successfully.
- Uploaded artifact: WinIsland-Windows-x64 (contains both NSIS EXE and WiX MSI installers; artifact ID 14775060154).
- A successful CI build confirms compilation and packaging, not installation or runtime behavior on a user's PC.

## Work completed in this development pass

- Added the eight-tab desktop panel: media home, clipboard, AI chat shell, notes, timer, weather, system, and appearance.
- Replaced the compact header logo with current track artwork when available.
- Added the draggable island handle and smooth panel/page transitions with reduced-motion support.
- Added manually selected weather locations using Open-Meteo geocoding and forecast APIs, with a 15-second request deadline, cancellation of superseded searches, safe unmount cleanup, and validation of geocoding/forecast response fields.
- Added weather condition labels and matching icons based on the WMO weather code.
- Added local persistence for notes, clipboard history, appearance preferences, weather location, and moved window coordinates; storage reads and writes now fail safely when WebView storage is unavailable or full.
- Made clipboard background capture opt-in (off by default), prevented overlapping clipboard reads, and added a one-click history clear control.
- Added Escape and Ctrl+Down panel shortcuts.
- Reworked the timer to count against an absolute deadline, so background-window throttling does not accumulate countdown drift; added custom durations from 1 to 180 minutes.
- Added periodic battery status refresh with a guard against overlapping native reads and state updates after unmount.
- Hardened weather requests against slow or malformed API responses; a timed-out lookup now shows a recoverable message instead of leaving the weather panel busy.
- Improved media polling to avoid overlapping frontend requests; the Rust media reader also guards against overlapping Windows media-session work.
- Cached the last valid media snapshot so a temporarily busy Windows media provider does not blank the player UI.
- Cached album artwork by media-session metadata so the same image is not repeatedly opened, read, and base64-encoded on every poll.
- Added a native guard against overlapping playback-control commands.
- Made the playback progress display advance smoothly between Windows metadata refreshes using the local clock.
- Queued refresh requests that arrive during an active poll, so a refresh requested immediately after a playback command is not silently dropped.
- Fixed track time formatting for durations longer than one hour.
- Updated the PR description to reflect current behavior and limitations.

## Known limitations

- AI chat is a local interface only. A real provider and secure API-key configuration are not connected.
- Clipboard history stores text only. Background capture is opt-in and disabled by default; manual capture remains available, and the history can be cleared from the clipboard tab.
- Bluetooth reports adapter availability where Web Bluetooth is exposed; connected-device enumeration is not implemented.
- Weather location is selected manually by entering a city or settlement. Windows geolocation is not used.
- Media-session behavior depends on Windows and the active media application's support for System Media Transport Controls.
- Saved physical window coordinates may need to be reset if the display arrangement changes substantially.

## Validation status

- [x] Latest Windows x64 Rust unit tests passed.
- [x] Frontend dependencies installed successfully.
- [x] Latest source produced an NSIS EXE installer.
- [x] Latest source produced a WiX MSI installer.
- [x] Both installer outputs were verified as present and non-empty.
- [x] Windows installers uploaded as GitHub Actions artifact.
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
