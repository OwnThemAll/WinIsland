# WinIsland privacy and data flows

Last reviewed: **2026-12-05**  
Source reviewed: WinIsland 0.2.8 candidate, `feature/eight-tab-island`.

This document describes behavior visible in the reviewed source code. It is not a legal privacy notice and cannot describe third-party services' privacy practices. Their terms and policies apply when you use them.

## Local storage

WinIsland stores application data in the local WebView profile on the Windows device. The reviewed implementation stores:

- Preferences and appearance settings, including selected wallpaper.
- Notes and up to 100 recent chat messages.
- Clipboard history (up to 30 text entries) and the clipboard auto-capture setting.
- Quick-launch shortcut names, URLs and small image avatars.
- Timer preferences and a custom timer sound in IndexedDB.

The reviewed implementation does not synchronize these items to a WinIsland account or project-operated cloud service. The application does not add its own encryption layer to WebView storage. Other software or users with access to the same Windows account/profile may be able to access local application data.

## Clipboard

Clipboard access is user-controlled:

- The user can press **Считать** to read the current text.
- Optional **Автосохранение** is off by default.
- When enabled, WinIsland polls the clipboard while the app is running and saves changed text to the local clipboard history.
- The local history is limited to 30 text entries and can be cleared in the app.

Do not enable auto-capture on a device where sensitive clipboard content should not be retained.

## AI chat (Qwen)

- Qwen3 0.6B model configuration and model files are downloaded from Hugging Face on first use. The Q4 model download is approximately 1 GB.
- After the model is downloaded, text generation runs locally in a Web Worker with the ONNX CPU/WASM runtime.
- The reviewed code does not send chat prompts to a remote AI inference API. Chat history is stored locally in the WebView profile.
- Network access is required for the initial model download and any required remote model assets.

## Track recognition (AudD)

- Track recognition does not run as continuous background listening.
- The user starts it using the recognition button or F8.
- WinIsland requests microphone access, captures approximately nine seconds, then sends the audio sample and the user's AudD API token to the AudD recognition API (`https://api.audd.io/`).
- The token is held in application memory and is not saved by the reviewed code.
- If recording is cancelled during microphone permission or capture, the app stops the media tracks; the UI states that the audio sample was not sent.
- AudD processes the sample under its own [Terms of Service](https://audd.io/legal/terms/) and privacy policy. Its terms place responsibility for the necessary rights, licenses, permissions, notices, consents and lawful basis for submitted audio on the customer. Use recognition only for audio you are authorized to submit.

## Weather (Open-Meteo)

- The user types a place name into the weather search.
- The place name is sent to Open-Meteo's geocoding service.
- The coordinates returned by geocoding are sent to Open-Meteo's forecast service.
- The reviewed implementation does not request the device's precise Windows location.
- Weather data is provided under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The weather panel credits and links to Open-Meteo and the CC BY 4.0 license.
- Open-Meteo's free API is for non-commercial use; commercial use requires an appropriate Open-Meteo plan. See the [Open-Meteo terms](https://open-meteo.com/en/terms).

## Windows media and system features

- Media-session information is read through the Windows media-session APIs on the device.
- Battery and system-volume information are read through local Windows APIs.
- Screenshots and QR recognition are processed by the local app/Rust code; the reviewed QR decoder does not upload the image to a remote recognition service.
- User-added shortcuts open the URL or application link the user supplied. The destination website or application may collect data under its own policy.

## Permissions and user controls

- Microphone access is requested only when the user starts track recognition. Windows privacy settings remain authoritative.
- Clipboard auto-capture can be disabled in the clipboard tab.
- The user can remove local notes, clipboard history, shortcuts, wallpaper and timer audio from the app.
- Network access is used for Hugging Face model downloads, AudD recognition and Open-Meteo weather lookups.

## Scope and limitations

This summary is based on a source review of the 0.2.8 candidate and may become outdated as code changes. It does not constitute a formal security audit. For security issues, see [SECURITY.md](SECURITY.md). For third-party data handling, review the applicable service policies before enabling those integrations.
