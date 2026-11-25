# Public repository readiness checklist

This checklist records the state of the repository before its visibility is changed. It does not itself change repository visibility.

## Repository state reviewed on 2026-11-25

- Repository visibility: **private**.
- Default branch: **main**.
- Current application work: **feature/eight-tab-island**, proposed through PR #4.
- The feature branch is not yet merged into main.
- README.md, DEVELOPMENT_STATUS.md, CONTRIBUTING.md and SECURITY.md are present on the feature branch.
- The current tracked file tree contains no .env file, private-key file, signing certificate or local user-data export. A path/name scan across all 10 branches found none of these patterns.
- .gitignore excludes .env files, local credentials, signing material, editor folders and test output.
- Full-history TruffleHog v3.100.0 scans passed on current commit `deb0796` in push run #5 and PR run #6, with no candidate findings. Scans ran without credential verification against provider APIs and suppressed raw output. Static PR-diff patterns also found no common token formats, private-key headers, local Windows user paths or email addresses; manual privacy review remains separate.
- No LICENSE file is present. No license has been selected on the maintainer's behalf.
- Windows CI run #234 passed on commit `deb0796`: committed lockfile verification, Rust tests, `npm ci`, frontend build, EXE/MSI packaging, output checks and artifact upload. The artifact contains `WinIsland_0.2.6_x64-setup.exe` and `WinIsland_0.2.6_x64_en-US.msi`. Both npm and Cargo lockfiles are committed and used in locked mode.

## Blocking items before changing visibility

- [ ] Choose a license and add the corresponding LICENSE file. Until this decision is made, public visibility does not grant others permission to reuse, modify or redistribute the code.
- [x] Run full-history TruffleHog scans on the current PR head from both push and pull-request workflows; no candidate findings were reported. Manual review of the history for non-secret private/personal data remains outstanding.
- [ ] Review the complete commit history and remove private information or sensitive material before publishing. Rewrite history only after reviewing the impact on contributors and existing pull requests.
- [x] Commit the generated npm/Cargo lockfiles and require `npm ci` plus `cargo --locked` in Windows CI.
- [ ] Merge the current, tested feature branch into main; confirm main contains the intended public source and README.
- [ ] Decide which historical feature/fix branches should remain. Do not delete branches until their useful changes are accounted for.
- [ ] Complete Windows 10 and Windows 11 smoke tests for the 0.2.6 build: Qwen model download and chat generation, WASM and MJS asset resolution, repeating timer alarm/manual stop, screenshot selection, QR decoding, media controls, F8 microphone permissions, weather overlay and EXE/MSI install/uninstall. CI #234 verifies compilation and packaging only.
- [ ] Confirm the installer and application use the supplied star logo on a clean Windows installation.
- [ ] Review README screenshots, links, feature checkboxes and release notes against the tested build.
- [ ] Enable and verify appropriate repository protections and security features, including issue templates, private vulnerability reporting, Dependabot alerts, branch protection and secret scanning where available.
- [ ] Create a tagged release only from the commit that passed the final Windows CI and runtime checks.

## Final publication step

- [ ] Confirm with the repository owner that the license, history review, main branch, security settings and release contents are ready.
- [ ] Only then change repository visibility from private to public in GitHub repository settings.

## Important distinction

The private field in package.json only prevents accidental npm publishing. It does not control whether the GitHub repository is public or private.
