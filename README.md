# WinIsland

A Windows desktop companion inspired by Dynamic Island-style interfaces. Built independently with Tauri 2, Rust, React and TypeScript.

## Current milestone

The first milestone is a lightweight, always-on-top island shell with an animated compact state and an expandable quick panel. The current prototype includes a live clock, network state, native battery status, a notification permission flow, a local Focus mode toggle, and a Preferences tab. Preferences are persisted locally and currently control 12/24-hour time, expand-on-hover behavior, and the keyboard shortcut hint. Media-session controls, startup integration, and deeper Windows integrations are still in development.

## Requirements

### For developers
- Node.js 20+ and npm
- Rust stable with the MSVC toolchain
- WebView2 Runtime for running the app locally on Windows

### For users
- Windows 10 or Windows 11 (64-bit)
- WebView2 Runtime. The Windows installer is configured to download and run Microsoft's WebView2 bootstrapper if the runtime is missing. Node.js and Rust are **not** required to install or run WinIsland.

## Current feature status

- [x] Animated compact island and expandable panel
- [x] Live clock and date
- [x] Network connectivity indicator
- [x] Native battery status when hardware exposes it
- [x] Quick tools: notification permission and local Focus mode
- [x] Persistent local preferences (clock format, hover behavior, shortcut hint)
- [ ] Windows media session integration and playback controls
- [ ] Launch at Windows startup
- [ ] Configurable notification and appearance settings
- [ ] Release installer validation on Windows 10/11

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
