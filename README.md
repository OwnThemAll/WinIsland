# WinIsland

WinIsland is a Windows desktop companion built with **Tauri 2, Rust, React and TypeScript**. It provides a compact always-on-top island with media controls, quick tools and system information.

> **Preview status:** WinIsland 0.2.8 is under active development. The current feature branch has not completed its Windows 10/11 device smoke tests, and its latest source revision does not yet have a verified installer. Do not treat older CI artifacts as builds of the current source.

## Features

- **Media:** Windows media-session title, artist, source application, playback state, album artwork and transport controls.
- **Quick Launch:** custom application shortcuts with user-selected avatars.
- **AI chat:** Qwen3 0.6B Instruct through Transformers.js and the local ONNX CPU/WASM runtime. Model files are downloaded from Hugging Face on first use (the Q4 model is approximately 1 GB); inference runs locally after download.
- **Shazam:** microphone-based track recognition through AudD, with a configurable API token and global F8 shortcut.
- **Notebook and clipboard:** local notes, clipboard history and optional background text capture.
- **Weather:** Open-Meteo forecasts and a separate transparent effects overlay.
- **Screen tools:** full-screen capture selection, area screenshots and QR scanning through the shared selection interface.
- **System and appearance:** battery/network status, notifications, optional autostart, themes, glass/liquid effects, wallpapers and a notification-area tray icon.
- **Timer:** repeating completion alarm with built-in or custom audio.

Feature availability depends on Windows permissions, connected services and device capabilities.

## Requirements

### Running an installer

- Windows 10 or Windows 11, 64-bit.
- WebView2 Runtime. The Windows installer is configured to download the WebView2 bootstrapper when required.

### Developing locally

- Node.js 20 or newer and npm.
- Rust stable with the MSVC toolchain and Windows C++ build tools.
- WebView2 Runtime.

## Development

Run these commands from the repository root in PowerShell:

```powershell
npm ci
npm run tauri dev
```

To create a production build locally:

```powershell
npm run tauri build
```

The production build runs source-level regression checks for Qwen, media artwork, timer audio lifecycle, media activity labels, screenshot selection, Shazam cancellation and multi-monitor routing before TypeScript/Vite packaging.

## Qwen notes

- The first model download requires internet access to Hugging Face and its CDN. Subsequent launches may reuse the browser cache.
- Model weights are not bundled with the application installer.
- Qwen generation runs in a dedicated Web Worker using the ONNX CPU/WASM backend so inference does not run on the React UI thread.
- If the model cannot load, check network access and ensure WebView2 is up to date. The chat displays the failing stage and a diagnostic message; retry after resolving the reported issue.
- A successful frontend build does not prove that model download and inference work on a particular Windows device. Those require a runtime smoke test.

## CI and release status

The Windows GitHub Actions workflow runs Rust unit tests, installs the locked npm dependencies, builds the NSIS EXE and MSI installers, and uploads them as workflow artifacts. A separate workflow scans Git history for potential secrets.

The latest feature-branch CI attempts have failed before any workflow step starts because GitHub did not assign a runner. This is not a compiler result. No installer is currently verified for the latest source head. See [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) for the detailed validation history and outstanding release gates.

## Project structure

- `src/` — React interface and Qwen Worker.
- `src-tauri/` — Tauri configuration, Rust commands and Windows integrations.
- `scripts/` — production regression checks and asset verification.
- `.github/workflows/` — Windows build and secret-history scan.

## Security and licensing

Do not commit API tokens, signing keys, certificates, personal data or local machine configuration. See [SECURITY.md](SECURITY.md) for vulnerability-reporting guidance and [CONTRIBUTING.md](CONTRIBUTING.md) for contribution expectations.

**No license has been selected for this repository yet.** Until a license is added, do not assume that redistribution, modification or reuse is permitted.
