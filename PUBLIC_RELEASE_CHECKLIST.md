# Public repository readiness checklist

This checklist records the state of the repository before its visibility is changed. It does not itself change repository visibility.

## Repository state reviewed on 2026-11-25

- Repository visibility: **private**.
- Default branch: **main**.
- Current application work: **feature/eight-tab-island**, proposed through PR #4.
- The feature branch is not yet merged into main.
- README.md, DEVELOPMENT_STATUS.md, CONTRIBUTING.md and SECURITY.md are present on the feature branch.
- The current tracked file tree contains no .env file, private-key file, signing certificate or local user-data export.
- .gitignore excludes .env files, local credentials, signing material, editor folders and test output.
- A static source review did not identify a literal Hugging Face or AudD credential. Search results for common token/secret markers were empty; this is not a substitute for a full history scan.
- No LICENSE file is present. No license has been selected on the maintainer's behalf.
- Windows CI run #223 passed all Rust tests, frontend build, EXE/MSI packaging, output checks and upload for 0.2.6. The run generated package-lock.json (lockfile v3, package 0.2.6) and src-tauri/Cargo.lock; both are available as a separate CI artifact but are not yet committed in the current repository tree.

## Blocking items before changing visibility

- [ ] Choose a license and add the corresponding LICENSE file. Until this decision is made, public visibility does not grant others permission to reuse, modify or redistribute the code.
- [ ] Run GitHub secret scanning across the complete repository history, including all branches and deleted files. If a credential was ever committed, revoke/rotate it; deleting the file in a later commit is not sufficient.
- [ ] Review the complete commit history and remove private information or sensitive material before publishing. Rewrite history only after reviewing the impact on contributors and existing pull requests.
- [ ] Commit the generated, CI-verified dependency lockfiles (package-lock.json and src-tauri/Cargo.lock) and keep CI in locked mode.
- [ ] Merge the current, tested feature branch into main; confirm main contains the intended public source and README.
- [ ] Decide which historical feature/fix branches should remain. Do not delete branches until their useful changes are accounted for.
- [ ] Complete Windows 10 and Windows 11 smoke tests for the 0.2.6 build: Qwen model download and chat generation, WASM and MJS asset resolution, repeating timer alarm/manual stop, screenshot selection, QR decoding, media controls, F8 microphone permissions, weather overlay and EXE/MSI install/uninstall.
- [ ] Confirm the installer and application use the supplied star logo on a clean Windows installation.
- [ ] Review README screenshots, links, feature checkboxes and release notes against the tested build.
- [ ] Enable and verify appropriate repository protections and security features, including issue templates, private vulnerability reporting, Dependabot alerts, branch protection and secret scanning where available.
- [ ] Create a tagged release only from the commit that passed the final Windows CI and runtime checks.

## Final publication step

- [ ] Confirm with the repository owner that the license, history review, main branch, security settings and release contents are ready.
- [ ] Only then change repository visibility from private to public in GitHub repository settings.

## Important distinction

The private field in package.json only prevents accidental npm publishing. It does not control whether the GitHub repository is public or private.
