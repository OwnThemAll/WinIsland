# WinIsland development status

Last reviewed: 2026-11-25

## Current baseline

- Version candidate: **0.2.6**. The current PR branch includes the Qwen3 instruct model with an explicit chat template, a shared screen-region picker for screenshots and QR scanning, a transparent weather overlay without native title/shadow, and scoped microphone permission handling for global F8 recognition.

- Application: Tauri 2 + Rust + React + TypeScript.
- Target: Windows 10/11 x64.
- Installer targets: NSIS (EXE) and WiX (MSI).
- Work is being developed on `feature/eight-tab-island`; the branch is proposed through PR #4 and has not been merged into `main`.
- The Windows build workflow runs on pull-request updates targeting `main` and supports manual dispatch. It runs Rust library tests, builds both installer formats, verifies the output files and uploads a `WinIsland-Windows-x64` artifact.
- Windows CI run #190 **passed** on commit `b1c7f08` (2026-11-24) for version 0.2.4. Rust library tests, frontend installation/build, NSIS EXE and WiX MSI packaging, installer-output verification and artifact upload all completed successfully.
- Version 0.2.5 Windows CI #208 passed Rust tests, frontend build, EXE/MSI creation, output verification and artifact upload. The user then reported Unexpected token '<' from Qwen. Version 0.2.6 now uses explicit absolute URLs for both ONNX CPU .wasm and .mjs files and checks HTTP status, content type and file signatures before initializing the model. This runtime correction still needs a Windows device test.
- Windows CI run #223 **passed** for version 0.2.6 on commit `2230da1`: Rust tests, npm lockfile generation, npm installation, frontend build, NSIS EXE/MSI packaging, installer-output verification and artifact upload all succeeded. The generated `package-lock.json` and `src-tauri/Cargo.lock` are available in the separate `WinIsland-dependency-lockfiles` artifact; they are not yet committed to the branch.
- A successful CI build confirms compilation and packaging, not installation or runtime behavior on a user's PC.

## Work completed

- Main navigation has **eight tabs**: Media, Clipboard, AI Chat, Shazam, Notebook, Weather, System and Appearance. Quick Launch is placed below the volume slider in Media.
- The supplied silver four-point star is used for the Windows application/tray icon and the NSIS installer and uninstaller icon. The matching browser favicon and all in-app brand marks use `public/winisland-star.png`, a new filename to prevent stale W-icon cache reuse.
- The compact island uses current track artwork when available; compact mode shows track title, artist/source, a larger clock, and a pixel-cat companion.
- Added an animated pixel-cat companion with adjustable color; its animation responds to playback, notebook and timer activity.
- Added eight navigation pages, including local Qwen chat and AudD-based music recognition.
- Qwen3 0.6B Instruct ONNX text generation is integrated through Transformers.js on the WASM CPU backend. WinIsland supplies the Qwen3 chat template explicitly because the model repository stores it in a separate chat_template.jinja file. The first Q4 model download is about 1 GB. Runtime loading and inference remain unverified on a live Windows device; the 0.2.6 URL preflight is designed to expose the exact HTTP/MIME failure instead of the previous generic Unexpected token '<'.
- Music recognition records a nine-second microphone clip only after the user presses the button or F8, converts it to mono 16 kHz WAV, and sends it to AudD. The user supplies an AudD API token; the token is kept in memory only. The main WebView has a scoped Tauri permission handler for microphone requests; Windows privacy settings still control whether desktop apps may access a microphone.
- Notes and Timer remain together in one side-by-side Notebook tab.
- Added Dark, Light, Winter, Autumn, Christmas and Custom Palette themes; configurable rain, autumn leaves, snow and sakura effects; optional full-screen weather effects; liquid-glass mode; adjustable island scale; and an animated pixel-cat companion.
- Added glass/blur and liquid-glass toggles, adjustable blur strength, pin-to-top control for the expanded panel, and retained custom photo/GIF backgrounds. Liquid mode preserves wallpapers across themes and respects reduced-motion settings.
- Added manually selected weather locations using Open-Meteo geocoding and forecast APIs, with request deadlines, cancellation of superseded searches, safe unmount cleanup and response validation.
- Added weather condition labels and matching icons based on WMO weather codes.
- Added local persistence for notes, clipboard history, appearance preferences, weather location, timer duration, shortcut list and moved window coordinates.
- Made clipboard background capture opt-in (off by default), prevented overlapping clipboard reads, added one-click history clearing, and routed saved-item copy actions through Tauri's native clipboard plugin.
- Added Escape and Ctrl+Down panel shortcuts.
- Kept the timer deadline-based so background-window throttling does not accumulate countdown drift; added custom durations from 1 to 180 minutes and local persistence for the selected duration. The active countdown intentionally stops on exit.
- Added periodic battery status refresh with a guard against overlapping native reads and state updates after unmount.
- Moved battery hardware reads to a bounded blocking worker so slow device queries do not run on Tauri's UI thread.
- Improved media polling to avoid overlapping frontend requests; the Rust media reader also guards against overlapping Windows media-session work.
- Cached the last valid media snapshot so a temporarily busy Windows media provider does not blank the player UI.
- Preserved the last valid frontend media snapshot through transient Tauri bridge timeouts and native media-worker timeouts; a confirmed empty session still clears it.
- Added explicit image-read error handling and data-URI validation for custom wallpapers, and reset the file picker so the same image can be selected again.
- Cached album artwork by media-session metadata so the same image is not repeatedly opened, read and base64-encoded on every poll.
- Added a native guard against overlapping playback-control commands.
- Moved Windows Core Audio volume reads and writes to bounded blocking workers so COM initialization and endpoint calls do not block Tauri's UI thread.
- Committed the exact range-input value on pointer/keyboard release instead of relying on a potentially stale React state closure; a failed volume write refreshes the slider from Windows.
- Made the playback progress display advance smoothly between Windows metadata refreshes using the local clock.
- Queued refresh requests that arrive during an active poll, so a refresh requested immediately after a playback command is not silently dropped.
- Fixed track time formatting for durations longer than one hour.
- Normalized Windows media timelines against their actual StartTime, and added Rust unit tests for non-zero starts, out-of-range positions and reversed ranges.
- Added explicit Tauri ACL permissions for window pinning, fullscreen weather effects, clipboard writes and user-configured external shortcuts.
- Kept hardware/COM calls off Tauri's UI thread and bounded native worker wait times.

## Known limitations

- Qwen is a compact local model. The Q4 ONNX weight file is about 1 GB, so the first-use download needs internet access and sufficient storage; generation speed depends on the user's hardware. The model has not yet been smoke-tested on the user's Windows setup.
- AudD recognition requires the user to obtain and paste an API token. Recognition depends on microphone permissions and AudD availability; the app sends the explicit nine-second recording to AudD.
- Clipboard history stores text only; it does not copy or monitor files.
- There is no download manager or general file manager, so WinIsland cannot currently notify about downloads or arbitrary file copy/delete operations.
- Windows media sessions do not provide a reliable active browser-tab URL. Browser sessions are labeled Browser because Windows does not expose a reliable active-tab URL.
- The volume control changes Windows master output volume, not a per-application level.
- Bluetooth connected-device enumeration is not implemented.
- Weather location is selected manually by entering a city or settlement. Windows geolocation is not used.
- Media-session behavior depends on Windows and the active media application's support for System Media Transport Controls.
- Saved physical window coordinates may need to be reset if the display arrangement changes substantially.

## Validation status

- [x] Windows CI run #190 passed Rust tests, frontend build, EXE/MSI packaging, output verification and artifact upload for version 0.2.4 (`b1c7f08`).
- [ ] Validate the 0.2.5 restored CPU WASM copy step, app/tray/installer icon and branding in a new Windows CI run.
- [ ] Install and launch the new 0.2.5 EXE or MSI from the follow-up CI run on Windows 10.
- [ ] Install and launch the new 0.2.5 EXE or MSI from the follow-up CI run on Windows 11.
- [ ] Verify the eight navigation tabs, Qwen model download/inference, AudD recording/recognition and microphone permission behavior.
- [ ] Verify media metadata and transport controls against supported media apps.
- [ ] Verify drag position persistence, battery reporting, weather lookup and saved preferences.
- [ ] Verify installer icon, uninstall and clean reinstall behavior.

## Next tasks

1. Complete CI validation of version 0.2.5, including TypeScript/Vite bundling of the WASM file and EXE/MSI packaging.
2. Install and smoke-test the new EXE or MSI on Windows 10/11, including the silver-star application and installer icons.
3. Verify Qwen model download, memory use, local response generation and recovery from an interrupted download.
4. Verify screenshots, QR decoding, the transparent weather overlay, F8 microphone permissions and AudD recognition.
5. Verify media metadata and transport controls in the user's supported media applications; fix any runtime issues discovered.

## System tools and Qwen runtime follow-up (2026-11-24)

- Added native primary-monitor PNG capture and a preview/save flow for full-screen screenshots.
- Added area selection on the captured frame and PNG export of the selected region.
- Added one full-screen drag-to-select workflow shared by area screenshots and QR scanning. QR decoding runs only on the selected region; the file-upload/image-scanning option has been removed. Decoded contents are displayed as text and are not opened automatically.
- Added a compact pin toggle for the always-on-top preference and a matching control in System settings.
- Renamed the media-cover preference to “Обложка текущей активности на фон” and explicitly reset the island wallpaper CSS value when the preference is disabled.
- Removed the startup splash from the transparent fullscreen effects webview.
- Switched Qwen to the local ONNX Runtime CPU WASM backend to avoid the failing WebGPU initialization path. The initial manual `/onnx/` WASM path used in 0.2.4 was later found to conflict with Vite's hashed production asset URL; see the 0.2.5 correction below.
- The weather overlay is created without a visible title/decorations/shadow and is shown only after its transparent React view mounts. The island's outer shadow is disabled while its glass blur remains available.
- These changes are pending Windows CI and real-device verification. The CPU path may be slower than a working GPU backend.

## Release gate

WinIsland is still a development preview. Do not treat the current branch as release-ready until installation and runtime checks have been completed on Windows 10/11.


## Follow-up fixes (2026-11-23)

- Disabled Qwen3 thinking mode in the Transformers.js text-generation chat template using `tokenizer_encode_kwargs.enable_thinking = false`, supported by the pinned Transformers.js 3.8.1 API.
- Require WebGPU `shader-f16` support before selecting the Q4F16 GPU model path; otherwise use the Q4 CPU path. If WebGPU initialization fails, retry on CPU.
- Respect the operating system's reduced-motion preference in the liquid-glass SVG filter animation.
- Added a native system-wide F8 hotkey for microphone music recognition; it brings the island forward and opens the Shazam tab, while a debounced local-key fallback remains available if global registration conflicts.
- These changes require the next Windows CI run and a real Windows smoke test before their runtime behavior is considered verified.


## Runtime fixes (2026-11-23, 0.2.2)

- Run #205 exposed a Vite resolution failure because the pinned ONNX package did not export the attempted deep WASM import. The correction removes that import, restores a validated copy step for `ort-wasm-simd-threaded.wasm` and its matching `.mjs` companion, runs it for both dev and production builds, and keeps the CPU runtime pointed at the resulting `/onnx/` directory with one thread and proxy mode disabled.
- Register the system-wide F8 shortcut with the documented global-shortcut plugin builder API. Missing AudD tokens now produce an explicit status and toast instead of silently ignoring the shortcut.
- Raise normal-mode weather particles above the island surface while preserving click-through behavior; keep toast messages above the particles.
- Add a compact startup splash with the WinIsland logo and fade it out after React mounts.
- These changes require successful Windows CI packaging and a real Windows smoke test before runtime behavior is considered verified.


## Visual follow-up (2026-11-23, 0.2.3)

- Corrected the remaining desktop-shell stacking rule that forced the in-window weather overlay behind the island. The particles now render above the island surface while remaining click-through.
- Increased the startup logo's size and minimum visible duration so the splash is perceptible during app launch.
- Windows CI build and runtime smoke tests are required before this version is considered fully verified.


## Timer sound and notification settings (2026-11-24)

- Added a dedicated timer settings foldout in the Notebook tab.
- Added user-selected MP3, WAV, OGG, WEBM, M4A and AAC timer sounds (up to 4 MB), stored locally in IndexedDB rather than embedding audio in localStorage. Timer alarms now repeat continuously until the user presses «Отключить звук» or resets/starts the timer again.
- Added an independent 0–100% timer sound volume control, a preview button and a manual alarm-stop control; the built-in tone repeats when no custom sound is selected.
- Added Windows toast notifications for timer completion, a notification enable/disable switch and a test-notification action. Permission is requested only after the user enables notifications or starts the timer.
- Added the Tauri notification plugin and the required default capability.
- Pending Windows CI and runtime verification; native Windows toast notifications require an installed application package.


## Qwen, screen selection and microphone follow-up (2026-11-24)

- Selected the instruction-tuned ONNX Qwen3 0.6B model and added an explicit Qwen3 chat template through `tokenizer.apply_chat_template`; this avoids relying on an automatically discovered tokenizer template when the model stores it in a separate Jinja file.
- For area screenshots and QR scanning, the same full-screen selection UI is used. The selected image region is cropped before saving or passing it to the local QR decoder.
- Removed the image-file QR scanning option as requested.
- Added a main-window-only Tauri microphone permission response and delayed the F8 recognition event until after the main window is shown/focused. Windows microphone privacy settings remain authoritative.
- Improved messages for denied/missing microphone access.
- These paths still require a real Windows smoke test. CI confirms compilation and packaging only; it cannot verify microphone permission prompts, Qwen model download/inference, or the selection UI on a live desktop.


## Qwen WASM and branding correction (0.2.5–0.2.6)

- The initial 0.2.5 URL-import approach failed Windows CI because the pinned ONNX Runtime package does not export that deep-import subpath.
- The working build path copies the exact CPU pair (ort-wasm-simd-threaded.wasm and ort-wasm-simd-threaded.mjs) from the installed ONNX Runtime package into public/onnx, checks their presence and WASM signature, then confirms Vite copied them into dist/onnx.
- Version 0.2.6 sets explicit absolute ONNX Runtime paths for both wasm and mjs, then preflights the HTTP responses. The check reports HTTP status, content type and the failing URL if Tauri serves HTML instead of the expected runtime file.
- The runtime error reported by the user (no available backend found with Unexpected token '<') is not considered fixed until this build is installed and Qwen successfully downloads the model and generates a response on Windows.
- The supplied silver star artwork is used by the app UI and favicon; the Windows ICO is derived from the same artwork. The old build-time W-icon generator has been removed.


## Public-repository preparation and 0.2.6 work

- Version candidate: 0.2.6. The Qwen loader sets explicit absolute ONNX Runtime URLs for both the CPU .wasm and its matching .mjs module, then preflights the HTTP responses before calling Transformers.js. This is intended to identify an HTML fallback/404 that previously appeared as Unexpected token '<'; device verification is still pending.
- The compact island's fallback star logo now fills the entire 46×46 artwork tile.
- Timer completion uses a repeating custom audio loop or a repeating built-in tone, with an explicit «Отключить звук» button. Reset, restart, replacing/removing the custom sound and application exit stop the alarm.
- Added committed npm and Cargo dependency lockfiles for reproducible public builds; the lockfiles are based on the successful Windows CI #208 dependency resolution and updated to package version 0.2.6.
- Added contributor/security/public-release documentation and issue templates. No license was selected on the maintainer's behalf; choosing and adding a LICENSE remains a publication blocker.
- Repository is still private. The current PR #4 feature branch is not yet merged into the default main branch. Do not change visibility until CI, device testing, license selection and history/security review are complete.


- Removed the temporary lockfile sync workflow after committing the npm and Cargo lockfiles; the Windows build now fails early if either lockfile is missing and installs strictly in locked mode.
