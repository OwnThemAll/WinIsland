# WinIsland

A Windows desktop companion inspired by Dynamic Island-style interfaces. Built independently with Tauri 2, Rust, React and TypeScript.

## Current milestone

The first milestone is a lightweight, always-on-top island shell with an animated compact state and an expandable quick panel. Native Windows integrations will be added incrementally.

## Requirements

### For developers
- Node.js 20+ and npm
- Rust stable with the MSVC toolchain
- WebView2 Runtime for running the app locally on Windows

### For users
- Windows 10 or Windows 11 (64-bit)
- WebView2 Runtime. The Windows installer is configured to download and run Microsoft's WebView2 bootstrapper if the runtime is missing. Node.js and Rust are **not** required to install or run WinIsland.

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
