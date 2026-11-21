# WinIsland

A Windows desktop companion inspired by Dynamic Island-style interfaces. Built independently with Tauri 2, Rust, React and TypeScript.

## Current milestone

The first milestone is a lightweight, always-on-top island shell with an animated compact state and an expandable quick panel. Native Windows integrations will be added incrementally.

## Requirements

- Windows 10/11
- Node.js 20+
- Rust stable with the MSVC toolchain
- WebView2 Runtime (normally included with Windows 11)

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
