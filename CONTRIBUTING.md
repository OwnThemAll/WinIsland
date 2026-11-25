# Contributing to WinIsland

Thanks for taking an interest in WinIsland. The project is a Windows desktop companion built with Tauri 2, Rust, React and TypeScript.

## Before opening an issue

Please check existing issues and pull requests first. For bug reports include:
- WinIsland version and installer type (EXE or MSI).
- Windows version and display scaling, if relevant.
- A short sequence of steps to reproduce the issue.
- Expected and actual behavior.
- Relevant logs with personal information, local paths, API tokens and other secrets removed.

Do not post AudD tokens, access tokens, private keys, model cache contents or unredacted personal data in public issues.

## Development setup

Requirements:
- Windows 10 or Windows 11 x64.
- Node.js 20+ and npm.
- Stable Rust with the MSVC toolchain.
- WebView2 Runtime.

Clone the repository, then run:

```powershell
npm install
cargo test --manifest-path src-tauri/Cargo.toml --lib
npm run build
npm run tauri dev
```

To produce the Windows installers:

```powershell
npm run tauri build
```

The Windows CI workflow builds both NSIS EXE and WiX MSI installers.

## Pull requests

- Base changes on the current main branch unless a maintainer asks otherwise.
- Keep pull requests focused and describe the user-visible effect.
- Include steps used to test the change and any remaining limitations.
- Update README.md and DEVELOPMENT_STATUS.md when feature status or user-facing behavior changes.
- Do not commit generated output, local model caches, .env files, API tokens, signing keys, certificates, or personal test data.
- Do not commit generated output, local model caches, .env files, API tokens, signing keys, certificates, or personal test data. npm and Cargo lockfiles are a public-release prerequisite and should be committed when prepared.

## Code expectations

- Prefer typed TypeScript and explicit error handling.
- Keep native OS operations in the Tauri/Rust layer.
- Make permission requests explicit and user initiated where possible.
- Keep private credentials in memory or a local secure store; never add them to source code or logs.
