# WinIsland

WinIsland is a Windows desktop companion built with **Tauri 2, Rust, React and TypeScript**. It provides a compact, always-on-top island with media controls, quick tools and system information.

> **Preview build: 0.2.8.** The current source was packaged successfully by Windows CI on December 5, 2026. The maintainer reports that the 0.2.8 build was tested on Windows 10 and Windows 11 and worked without errors. This is still a preview rather than a stable release.

## Features

- **Media controls:** Windows media-session title, artist, source application, playback state, album artwork, timeline and transport controls.
- **Quick Launch:** user-added websites and app links with custom avatars.
- **AI chat:** Qwen3 0.6B Instruct through Transformers.js and the ONNX CPU/WASM runtime. Model downloads from Hugging Face on first use; generation runs locally in a Web Worker after download.
- **Track recognition:** microphone capture started by the user or with F8, then recognition through AudD. An AudD API token is required.
- **Notebook and clipboard:** local notes, clipboard history and optional clipboard auto-capture.
- **Weather:** Open-Meteo geocoding and forecasts, plus a separate transparent weather-effects overlay.
- **Screen tools:** full-screen capture selection, region screenshots and QR scanning.
- **System and appearance:** battery/network information, optional autostart, themes, wallpaper, glass/liquid effects and a notification-area tray icon.
- **Timer:** repeating completion alarm with built-in or custom audio.

Feature availability depends on Windows permissions, connected services and device capabilities.

## Download the preview

The latest completed, fully verified Windows x64 build is [Windows Build #374](https://github.com/OwnThemAll/WinIsland/actions/runs/47545936930). Open the run, scroll to **Artifacts**, and download **WinIsland-Windows-x64**. This build passed all 16 Rust unit tests, frontend production checks, installer verification and artifact upload. The artifact is the last fully verified installer package; a later weather-attribution change is being revalidated on the current PR head. Open the run, scroll to **Artifacts**, and download **WinIsland-Windows-x64**. The ZIP contains:

- `WinIsland_0.2.8_x64-setup.exe` — NSIS installer.
- `WinIsland_0.2.8_x64_en-US.msi` — MSI installer.

GitHub Actions artifacts expire, so this workflow artifact is temporary rather than a permanent release download. A tagged GitHub Release will be created only after the remaining publication and Windows runtime checks are complete.

## Requirements

### Running an installer

- Windows 10 or Windows 11, 64-bit.
- WebView2 Runtime. The Windows installer is configured to download the WebView2 bootstrapper when required.

Users do **not** need Node.js or Rust installed to run the packaged application.

### Developing locally

- Node.js 24 or newer and npm.
- Rust stable with the MSVC toolchain and Windows C++ build tools.
- WebView2 Runtime.

## Development

Run from the repository root in PowerShell:

```powershell
npm ci
npm run tauri dev
```

Run the Rust unit tests and frontend production checks:

```powershell
cargo test --locked --manifest-path src-tauri/Cargo.toml --lib
npm run build
```

To produce both Windows installers locally:

```powershell
npx tauri build --bundles nsis,msi
```

The production build runs source-level regression checks for Qwen, media artwork, timer audio lifecycle, media activity labels, screenshot selection, Shazam cancellation and multi-monitor routing before TypeScript/Vite packaging.

## Qwen notes

- The first model download requires internet access to Hugging Face and its CDN. The Q4 model is approximately 1 GB.
- Model weights are not bundled in the application installer.
- Qwen generation runs in a dedicated Web Worker using the ONNX CPU/WASM backend; the prompt is processed locally by the downloaded model.
- If the model cannot load, check network access and ensure WebView2 is up to date. The chat displays the failing stage and a diagnostic message.
- A successful build does not prove that model download and inference work on a particular Windows device. Those require a runtime smoke test.

## Privacy and external services

WinIsland has no project-operated account or cloud sync. Notes, chat history, preferences, shortcuts, clipboard history and timer audio are stored in the local WebView profile. Clipboard auto-capture is optional and disabled by default.

Some features contact third-party services: the user-started track-recognition audio sample is sent to AudD; weather place searches and forecast coordinates are sent to Open-Meteo; model assets are downloaded from Hugging Face. See [PRIVACY.md](PRIVACY.md) for the implementation-level data-flow summary.

## CI and release status

[Windows Build #374](https://github.com/OwnThemAll/WinIsland/actions/runs/47545936930) passed on the preceding 0.2.8 candidate (16 Rust unit tests, frontend production checks, Tauri packaging, EXE/MSI verification and artifact upload). The workflow ran all 16 Rust unit tests, installed locked frontend dependencies, built the production app, packaged the NSIS EXE and MSI, verified both outputs and uploaded the artifact.

[Secret history scan #181](https://github.com/OwnThemAll/WinIsland/actions/runs/47548451340) also passed on the subsequent PR head with no potential secret candidates reported. CI and automated secret scanning do not replace manual review of commit metadata, privacy-sensitive content or Windows runtime behavior. See [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) and [PUBLIC_RELEASE_CHECKLIST.md](PUBLIC_RELEASE_CHECKLIST.md).

## Project structure

- `src/` — React interface and Qwen Worker.
- `src-tauri/` — Tauri configuration, Rust commands and Windows integrations.
- `scripts/` — production regression checks and asset verification.
- `.github/workflows/` — Windows build and secret-history scan.

## Contributing, security and licensing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development and pull-request guidance, [SECURITY.md](SECURITY.md) for vulnerability reporting and [PRIVACY.md](PRIVACY.md) for data flows.

WinIsland is licensed under the **MIT License**. See [LICENSE](LICENSE). The license applies to the project code and project-owned materials; third-party dependencies and assets remain subject to their own licenses and terms.
