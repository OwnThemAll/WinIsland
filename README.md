# WinIsland

A Windows desktop companion inspired by Dynamic Island-style interfaces. Built independently with Tauri 2, Rust, React and TypeScript.

**Version:** 0.2.7 (Windows preview; Qwen runs in a dedicated Worker; Windows CI pending)

## Branding

- The application, notification-area (tray), NSIS installer and uninstaller icons use the supplied silver four-point star.
- The browser favicon uses the matching WinIsland mark.
- The compact island shows current media artwork when a Windows media session provides it.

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
- [x] Eight navigation tabs: Media, Clipboard, AI Chat, Shazam, Notebook, Weather, System and Appearance
- [x] Live clock and date
- [x] Windows media metadata, cached artwork, play/pause/next/previous controls, smoothed timeline display, and last-known track fallback on transient timeouts
- [x] Spotify, browser, VLC, and generic media activity labels
- [x] Windows master-output volume control
- [x] Network connectivity and battery indicators in the system section, with bounded background battery reads
- [x] Manual text clipboard capture, optional background history (off by default), and native Windows clipboard writes from saved history
- [ ] Qwen3 0.6B Instruct ONNX chat is integrated locally through Transformers.js in a dedicated Web Worker on the CPU WASM backend; the model download and chat template are wired, and the matching .wasm/.mjs runtime files are bundled locally. Actual model download, inference and WASM asset resolution still require a Windows runtime smoke test. Worker generation has a five-minute safety timeout and can be stopped manually
- [x] Microphone-based music identification through AudD, with a user-supplied API token, explicit nine-second recording and a main-window-only Tauri microphone permission handler
- [x] F8 music-recognition shortcut registered during native plugin setup; pressing it opens WinIsland and starts microphone capture when an AudD token is configured
- [x] Notebook and timer share one split-screen tab; notes, selected timer duration and quick-launch shortcuts are locally stored; timer alarm repeats until manually stopped, with a custom sound, volume and optional Windows notification
- [x] Manually selected weather location and current forecast through Open-Meteo
- [x] Dark, light, winter, autumn, Christmas and custom themes; selectable rain, orange autumn leaves, snow, and sakura-petal overlays with full-screen mode
- [x] Custom accent, panel, background and text colors, plus a custom image/GIF background
- [x] Optional liquid-glass island with animated highlights and contour movement; compatible with saved wallpapers and reduced-motion settings
- [x] Adjustable island scale and pin-to-top control for the expanded panel
- [x] Animated pixel-cat companion with adjustable color; its animation responds to music, notebook and timer activity
- [x] Compact island shows track title and artist/source beside the larger clock; expanded text and controls are enlarged
- [x] Optional launch at Windows startup
- [x] Windows notification-area icon with Show/Hide and Quit actions
- [x] Local toast feedback for supported in-app actions
- [x] Full-screen drag-to-select screen-region screenshots and QR scanning of the selected region; QR image-file upload is not included
- [x] Escape and Ctrl+Down panel shortcuts
- [ ] Verify Qwen download, inference and memory use on real Windows 10/11 devices
- [ ] Verify microphone permissions and an actual AudD recognition request with a valid user token
- [ ] Verify media metadata and playback controls against the user's supported media apps
- [ ] Verify installer icon display, install, uninstall and clean reinstall on Windows 10/11

## Data and limitations

- Notes, clipboard history, preferences, shortcuts, selected timer duration, weather location and island position are stored locally in the app's WebView storage. The countdown itself stops when WinIsland exits; the last selected duration is restored on the next launch.
- Qwen3 Instruct Q4 model files (about 1 GB) are intended to download from Hugging Face on first use; loading and generation run in a dedicated Web Worker so the island UI stays responsive. Once cached, text generation is designed to run locally on the bundled WASM CPU backend; successful model loading and response generation are still pending real Windows verification.
- Music recognition records nine seconds only after the user presses the recognition button or F8. The audio fragment is sent to AudD for matching. The API token remains in memory and is not persisted by WinIsland. Windows microphone privacy settings must allow desktop applications to access a microphone.
- Clipboard history stores text only. Background capture is opt-in and disabled by default; the history can be cleared at any time from the clipboard tab.
- The app does not currently manage file downloads or file copies. Its toast messages are limited to actions that already exist inside WinIsland.
- Weather uses the city or settlement entered by the user; Windows location services are not accessed.
- The Windows volume slider changes the master output volume, not an individual application's volume.
- Browser media sessions do not expose a reliable active-tab URL through the Windows media-session API, so the source label is shown as Browser rather than guessing a website or domain.
- Bluetooth reports adapter availability where Web Bluetooth is exposed; connected-device enumeration is not implemented.
- Media controls depend on Windows and the active media application's support for System Media Transport Controls.

## Development

Install the exact dependency versions recorded in the committed lockfiles:

```powershell
npm ci
cargo test --locked --manifest-path src-tauri/Cargo.toml --lib
npm run build
npm run tauri dev
```

## Build

```powershell
npm run tauri build
```

GitHub Actions builds the Windows x64 NSIS EXE and WiX MSI installers on pull-request updates targeting `main` (or via manual dispatch). The workflow also runs Rust library tests, verifies both installer outputs, and uploads them as a build artifact.

## License

No LICENSE file is included yet. Before making this repository public, the maintainer must choose and add an explicit license. Until then, public visibility must not be interpreted as permission to reuse, modify or redistribute the code.

## Project structure

- `src/` — React interface
- `src-tauri/` — Tauri and Rust desktop shell
- `.github/workflows/` — Windows CI build

This project is an independent implementation. It does not contain or redistribute source code from exuupery/island.
