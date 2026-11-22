# WinIsland

A Windows desktop companion inspired by Dynamic Island-style interfaces. Built independently with Tauri 2, Rust, React and TypeScript.

## Branding

- The application mark, browser icon and Windows executable icon use the WinIsland logo.
- The compact island uses current media artwork when a Windows media session provides it.

## Requirements

### For developers
- Node.js 20+ and npm
- Rust stable with the MSVC toolchain
- WebView2 Runtime for running the app locally on Windows

### For users
- Windows 10 or Windows 11 (64-bit)
- WebView2 Runtime. The Windows installer is configured to download the WebView2 bootstrapper when needed; an internet connection may be required during installation.

## Current feature status

- [x] Compact draggable island with an expandable panel, glass blur and smooth transitions
- [x] Eight tabs: media, quick launch, clipboard, local AI chat shell, combined notes and timer, weather, system, and appearance
- [x] Live clock and date
- [x] Windows media metadata, cached artwork, play/pause/next/previous controls, smoothed timeline display, and last-known track fallback on transient timeouts
- [x] Spotify, browser, VLC, and generic media activity labels
- [x] Windows master-output volume control
- [x] Network connectivity and battery indicators in the system section, with bounded background battery reads
- [x] Manual text clipboard capture, optional background history (off by default), and native Windows clipboard writes from saved history
- [x] Notes and timer share one split-screen tab; notes, selected timer duration, and quick-launch shortcuts are locally stored
- [x] Manually selected weather location and current forecast through Open-Meteo
- [x] Dark, light, winter, autumn, Christmas and custom themes; winter snowfall can be disabled
- [x] Custom accent, panel, background and text colors, plus a custom image/GIF background
- [x] Optional launch at Windows startup
- [x] Windows notification-area icon with Show/Hide and Quit actions
- [x] Local toast feedback for supported in-app actions
- [x] Escape and Ctrl+Down panel shortcuts
- [ ] AI provider connection (the current chat is a local UI shell)
- [ ] Bluetooth connected-device enumeration
- [ ] File download manager and file-operation tracking
- [ ] Latest-commit Windows installer validation and real-device smoke tests

## Data and limitations

- Notes, clipboard history, preferences, shortcuts, selected timer duration, weather location and island position are stored locally in the app's WebView storage. The countdown itself stops when WinIsland exits; the last selected duration is restored on the next launch.
- Clipboard history stores text only. Background capture is opt-in and disabled by default; the history can be cleared at any time from the clipboard tab.
- The app does not currently manage file downloads or file copies. Its toast messages are limited to actions that already exist inside WinIsland.
- Weather uses the city or settlement entered by the user; Windows location services are not accessed.
- The Windows volume slider changes the master output volume, not an individual application's volume.
- Browser media sessions do not expose a reliable active-tab URL through the Windows media-session API, so the source label is shown as Browser rather than guessing a website or domain.
- AI chat does not send messages to an AI service until a provider integration is configured.
- Media controls depend on Windows and the active media application's support for System Media Transport Controls.

## Development

```powershell
npm install
npm run tauri dev
```

## Build

```powershell
npm run tauri build
```

GitHub Actions builds the Windows x64 NSIS EXE and WiX MSI installers on pushes to the development branch and on pull-request updates targeting `main`. The workflow also runs the Rust library tests and uploads both installers as a build artifact.

## Project structure

- `src/` — React interface
- `src-tauri/` — Tauri and Rust desktop shell
- `.github/workflows/` — Windows CI build

This project is an independent implementation. It does not contain or redistribute source code from exuupery/island.
