# Public repository readiness checklist

Last reviewed: **2026-12-05**  
Repository: [OwnThemAll/WinIsland](https://github.com/OwnThemAll/WinIsland)

This checklist is a release gate. It does not change repository visibility.

## Current repository state

- [x] Repository is still private.
- [x] Default branch is `main`.
- [x] Current candidate is WinIsland 0.2.8 on `feature/eight-tab-island`.
- [x] PR [#4](https://github.com/OwnThemAll/WinIsland/pull/4) is open and targets `main`.
- [ ] PR #4 has not been merged; main does not yet contain the complete candidate.
- [x] README, contributing guidance, security policy, issue templates and Dependabot configuration exist on the candidate branch.
- [x] npm and Cargo lockfiles are committed and CI uses locked dependency installation.

## Current automated validation

- [x] Windows Build #369 passed on commit `b5bfb574482123909dd6a2c11304ef510ebd3c95`.
- [x] All 16 Rust unit tests passed in that run.
- [x] Frontend production checks and TypeScript/Vite build passed.
- [x] NSIS EXE and MSI installers were created, checked for non-empty output and uploaded.
- [x] Secret history scan #175 completed successfully on the current candidate; no potential secret candidates were reported.
- [ ] Run a new full-history secret scan after any history rewrite and immediately before publication.
- [ ] Complete manual review of every ref and commit. Automated secret scans do not identify every personal-data or copyright concern.

Build links: [Windows Build #369](https://github.com/OwnThemAll/WinIsland/actions/runs/47538388001) · [Secret scan #175](https://github.com/OwnThemAll/WinIsland/actions/runs/47538388031)

The uploaded installer artifact expires on **2026-12-19**. It is not a permanent GitHub Release.

## Blocking items

### 1. Commit metadata and history

- [ ] Decide whether to remove the personal non-GitHub email address present in author/committer metadata on `main` and the feature branch.
- [ ] If rewriting, plan a coordinated rewrite of all affected refs (branches and tags), preserving intended source and confirming contributor consent where applicable.
- [ ] Notify collaborators before force-updating refs; update open PRs and local clones after the rewrite.
- [ ] Rerun the full-history secret scan after the rewrite.
- [ ] Do not publish the current history until this decision is complete. The address itself is not repeated in this file.

A history rewrite changes commit IDs, so it must not be started casually or while another person is pushing to the repository.

### 2. License — selected

- [x] MIT License selected by the repository owner.
- [x] Standard MIT text added in `LICENSE` on the feature branch.
- [ ] Confirm the owner has the rights to license all code and project-owned assets under MIT.
- [ ] Confirm any third-party code/assets and bundled fonts/icons retain any separate licenses/notices they require.
- [ ] Merge the candidate so the license is present on `main` before public visibility is enabled.

MIT does not require purchasing or registering a license. It grants broad permission to use, modify, distribute, sublicense and sell copies, subject to preserving the copyright and permission notice. It includes a warranty/liability disclaimer.

### 3. Windows device testing

- [ ] Install the 0.2.8 EXE on Windows 10 and verify clean startup and uninstall.
- [ ] Install the 0.2.8 MSI on Windows 11 and verify clean startup and uninstall.
- [ ] Test Qwen model download, generation, streaming, tab switching, cancel/retry and UI responsiveness.
- [ ] Test media-session discovery, correct source label, artwork, progress and playback controls.
- [ ] Test F8 and button-triggered microphone permission, cancellation and AudD recognition.
- [ ] Test timer sound repeat, custom sound, volume adjustment, stop and notification.
- [ ] Test weather forecast, each effects mode, overlay visibility and monitor behavior.
- [ ] Test full-screen screenshot, region screenshot, QR selection and multi-monitor coordinates.
- [ ] Verify app logo on launch, shortcut and installer.
- [ ] Record Windows versions, test results and known limitations before tagging a release.

### 4. Branch protection and repository security

- [ ] Activate the `protect-main` ruleset using [BRANCH_PROTECTION.md](BRANCH_PROTECTION.md).
- [ ] Require pull requests before merging.
- [ ] Require the Windows build and secret-history checks to pass.
- [ ] Block force pushes and branch deletion on `main`.
- [ ] Enable Dependabot alerts and security updates.
- [ ] Enable private vulnerability reporting, then verify the link in `SECURITY.md`.
- [ ] Review Actions permissions, secrets and workflow permissions.
- [ ] Check that no unintended collaborator has write or admin access.
- [ ] Keep `main` as the only intended stable/default branch.

### 5. Pull requests and branches

- [ ] Review open PR #1 (Windows media session integration).
- [ ] Review open PR #2 (startup settings).
- [ ] Review open PR #3 (visual polish).
- [ ] Review draft PR #6 (screenshot/QR overlay); do not merge its older divergent source without checking it against PR #4.
- [ ] Confirm all desired changes are represented in the final candidate.
- [ ] Only then close superseded PRs and delete obsolete branches. Preserve any branch needed for history or rollback.

### 6. Public-facing documentation and release

- [x] Update README to version 0.2.8 and link the current CI run.
- [x] Document external services and local data flows in PRIVACY.md.
- [x] Document contribution and security reporting expectations.
- [x] Document branch-protection settings.
- [ ] Verify documentation against the final tested build.
- [ ] Add screenshots only after checking them for private information.
- [ ] Create release notes and attach stable EXE/MSI assets to a tagged GitHub Release.
- [ ] Ensure LICENSE and release assets are part of the same reviewed main-branch commit.

## Final publication gate

- [ ] Commit metadata/privacy review is complete.
- [x] MIT license is selected on the feature branch.
- [ ] Main contains the reviewed and tested candidate.
- [ ] Branch protection and security settings are enabled and verified.
- [ ] Current-main Windows CI and secret-history scan pass.
- [ ] Windows 10 and Windows 11 runtime tests are complete.
- [ ] Maintainer explicitly confirms that the repository is ready to become public.
- [ ] Only then change repository visibility in GitHub Settings → General → Danger Zone → Change visibility.

**Do not make the repository public while any blocker above remains unresolved.**
