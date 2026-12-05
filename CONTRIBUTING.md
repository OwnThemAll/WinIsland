# Contributing to WinIsland

Thanks for taking an interest in WinIsland. The project is a Windows desktop companion built with Tauri 2, Rust, React and TypeScript.

## Contribution channel

The GitHub Issues feature is enabled and is the current channel for bug reports and feature requests.

The repository's Pull Requests feature is currently disabled. GitHub hides all existing pull requests and prevents new ones while it is disabled. Re-enabling the feature makes previous pull requests visible again.

## Before opening an issue

Please check the existing issue list first. For bug reports include:
- WinIsland version and installer type (EXE or MSI).
- Windows version and display scaling, if relevant.
- A short sequence of steps to reproduce the issue.
- Expected and actual behavior.
- Relevant logs with personal information, local paths, API tokens and other secrets removed.

Do not post AudD tokens, access tokens, private keys, model cache contents or unredacted personal data in public issues.

## Development setup

Requirements:
- Windows 10 or Windows 11 x64.
- Node.js 24+ and npm.
- Stable Rust with the MSVC toolchain.
- WebView2 Runtime.

Clone the repository, then run:

```powershell
npm ci
cargo test --locked --manifest-path src-tauri/Cargo.toml --lib
npm run build
npm run tauri dev
```

To produce the Windows installers:

```powershell
npm run tauri build
```

The Windows CI workflow builds both NSIS EXE and WiX MSI installers.

## Code expectations

- Prefer typed TypeScript and explicit error handling.
- Keep native OS operations in the Tauri/Rust layer.
- Make permission requests explicit and user initiated where possible.
- Keep private credentials in memory or a local secure store; never add them to source code or logs.
- Do not commit generated output, local model caches, .env files, API tokens, signing keys, certificates, or personal test data.
- Keep `package-lock.json` and `src-tauri/Cargo.lock` in sync with their manifests.
