# WinIsland

A Windows desktop companion inspired by Dynamic Island-style interfaces. Built independently with Tauri 2, Rust, React and TypeScript.

## Branding

- The application mark, browser icon and Windows executable icon use the supplied four-point WinIsland logo.

## Requirements

### For developers
- Node.js 20+ and npm
- Rust stable with the MSVC toolchain
- WebView2 Runtime for running the app locally on Windows

### For users
- Windows 10 or Windows 11 (64-bit)
- WebView2 Runtime. The Windows installer is configured to download the WebView2 bootstrapper when needed; an internet connection may be required during installation.

## Current feature status

- [x] Animated compact island and expandable panel
- [x] Live clock and date
- [x] Network connectivity indicator
- [x] Native battery status when hardware exposes it
- [x] Quick tools: notification permission
- [ ] Command bar and Focus mode (planned)
- [x] Persistent local preferences (clock format, hover behavior, shortcut hint, accent color)
- [x] Appearance accents: violet, blue, teal and rose
- [x] Windows media session integration and playback controls
- [x] Optional launch at Windows startup (user-controlled)
- [x] Windows notification-area icon with Show/Hide and Quit actions
- [ ] Expanded appearance settings (additional themes and layout options)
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
