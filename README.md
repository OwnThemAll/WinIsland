# WinIsland

A Windows desktop companion inspired by Dynamic Island-style interfaces. Built independently with Tauri 2, Rust, React and TypeScript.

## Branding

- The application mark, browser icon and Windows executable icon use the WinIsland logo.
- The compact island uses the current media artwork when a Windows media session provides it.

## Requirements

### For developers
- Node.js 20+ and npm
- Rust stable with the MSVC toolchain
- WebView2 Runtime for running the app locally on Windows

### For users
- Windows 10 or Windows 11 (64-bit)
- WebView2 Runtime. The Windows installer is configured to download the WebView2 bootstrapper when needed; an internet connection may be required during installation.

## Current feature status

- [x] Compact draggable island with expandable panel and smooth transitions
- [x] Eight sections: media, clipboard, AI chat interface, notes, timer, weather, system and appearance
- [x] Live clock and date
- [x] Windows media-session metadata, cached artwork, guarded playback controls and smoothed progress display
- [x] Network connectivity and battery indicators
- [x] Manual text clipboard capture and optional background history (off by default)
- [x] Local notes and preferences
- [x] Manually selected weather location and current forecast through Open-Meteo, with request timeout, cancellation and response validation
- [x] Appearance accents, custom image/GIF background and 24-hour clock option
- [x] Optional launch at Windows startup
- [x] Windows notification-area icon with Show/Hide and Quit actions
- [x] Escape and Ctrl+Down shortcuts
- [x] Timer with custom 1–180 minute durations and deadline-based countdown
- [ ] AI provider connection (the current chat is a local UI shell)
- [ ] Bluetooth connected-device enumeration
- [ ] Latest-commit Windows installer validation and real-device smoke tests

## Data and limitations

- Notes, clipboard history, preferences, selected weather location and island position are stored locally in the app's WebView storage. Storage access failures are handled without crashing the interface; writes may not persist if the WebView storage quota is exhausted.
- Clipboard history stores text only. Background capture is opt-in and disabled by default; the history can be cleared at any time from the clipboard tab.
- Weather uses the city or settlement entered by the user; Windows location services are not accessed.
- AI chat does not send messages to an AI service until a provider integration is configured.
- Media controls depend on the active player's Windows System Media Transport Controls support.

## Development

```powershell
npm install
npm run tauri dev
```

## Build

```powershell
npm run tauri build
```

## Project structure

- `src/` — React interface
- `src-tauri/` — Tauri and Rust desktop shell
- `.github/workflows/` — Windows CI build

This project is an independent implementation. It does not contain or redistribute source code from exuupery/island.
