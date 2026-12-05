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

- [x] Windows Build #374 passed on PR commit `f43f116f21cc2d34b1cf962ef069448da4ff0fc9`.
- [x] All 16 Rust unit tests passed in that run.
- [x] Frontend production checks and TypeScript/Vite build passed.
- [x] NSIS EXE and MSI installers were created, checked for non-empty output and uploaded.
- [x] Secret history scan #181 completed successfully on the subsequent PR head; its log reported no potential secret candidates.
- [ ] Confirm the newest Windows build and secret-history scan on the current PR head pass before merging.
- [ ] Run a new full-history secret scan after any history rewrite and immediately before publication.
- [ ] Complete manual review of every ref and commit. Automated secret scans do not identify every personal-data or copyright concern.
- [x] Update GitHub Actions to Node 24-compatible action versions and use Node.js 24 for frontend CI.

Build links: [Windows Build #374](https://github.com/OwnThemAll/WinIsland/actions/runs/47545936930) · [Secret scan #181](https://github.com/OwnThemAll/WinIsland/actions/runs/47548451340)

The uploaded installer artifact from Build #374 expires on **2026-12-19**. It is the last fully verified package before the small weather-attribution change. It is not a permanent GitHub Release.

## Blocking items

### 1. Commit metadata and history

- [ ] Decide whether to remove personal non-GitHub email metadata found across the histories of all 10 active branch refs checked.
- [ ] If rewriting, plan a coordinated rewrite of all affected refs (branches and tags), preserving intended source and confirming contributor consent where applicable.
- [ ] Notify collaborators before force-updating refs; update open PRs and local clones after the rewrite.
- [ ] Rerun the full-history secret scan after the rewrite.
- [ ] Do not publish the current history until this decision is complete. Individual addresses are intentionally not repeated in this file.

A history rewrite changes commit IDs, so it must not be started casually or while another person is pushing to the repository. No history rewrite has been performed. The successful secret-history scan does not remove or conceal email metadata.

### 2. License — selected

- [x] MIT License selected by the repository owner.
- [x] Standard MIT text added in `LICENSE` on the feature branch.
- [ ] Confirm the owner has the rights to license all project-owned code and assets under MIT.
- [ ] Confirm third-party code/assets and bundled fonts/icons retain any separate licenses/notices they require.
- [ ] Merge the candidate so the license is present on `main` before public visibility is enabled.

MIT does not require purchasing or registering a license. It grants broad permission to use, modify, distribute, sublicense and sell copies, subject to preserving the copyright and permission notice. It includes a warranty/liability disclaimer.

### 3. Windows device testing

- [x] The maintainer confirms that WinIsland 0.2.8 was tested on Windows 10 and Windows 11 and worked without errors.
- [ ] Add a concise test record before the stable release, including exact OS builds, installer formats and any known limitations.

The Windows testing item is marked complete based on the maintainer's report; CI packaging and the user's device testing are separate kinds of evidence.

### 4. Branch protection and repository security

- [x] The owner saved the `Main Branch Protection` ruleset with status **Active** and target set to the default branch, `main`.
- [x] The ruleset bypass list is empty.
- [x] **Restrict deletions**, **Require a pull request before merging**, and **Block force pushes** are enabled in the ruleset.
- [ ] Confirm effective enforcement after changing to an eligible plan or making the repository public. GitHub currently warns that the saved ruleset will not be enforced on this private repository under the present plan.
- [ ] Consider enabling **Require status checks to pass** for `Build WinIsland (Windows x64)` and `Scan all Git refs and history` after confirming the latest checks are available and passing.
- [ ] Verify that GitHub blocks direct pushes, force pushes and deletion of `main` once enforcement is available.
- [ ] Enable Dependabot alerts and security updates.
- [ ] Enable private vulnerability reporting, then verify the link in `SECURITY.md`.
- [ ] Review Actions permissions, secrets and workflow permissions.
- [ ] Check that no unintended collaborator has write or admin access.
- [ ] Keep `main` as the only intended stable/default branch.

The saved ruleset is documented in [BRANCH_PROTECTION.md](BRANCH_PROTECTION.md). Its Active UI status must not be confused with effective enforcement while GitHub shows the private-repository warning.

### 5. Third-party service terms and attribution

- [x] Add visible Open-Meteo attribution in the weather panel with links to the provider and the CC BY 4.0 data license.
- [x] Document that Open-Meteo's free API is limited to non-commercial use; use an appropriate plan for commercial use.
- [x] Link AudD's Terms of Service and explain that the customer is responsible for rights, permissions and consent covering submitted audio.
- [ ] Before any commercial distribution or monetization, re-check Open-Meteo's current plan requirements and AudD's applicable API terms.

### 5. Pull requests and branches

- [x] Reviewed PR #1 (Windows media session integration), PR #2 (startup settings) and PR #3 (visual polish). Their branch tips are ancestors of `feature/eight-tab-island`; the changes are already included in the current candidate.
- [x] Reviewed draft PR #6 (screenshot/QR overlay). Its older divergent implementation is superseded by the current shared selection flow and regression checks in PR #4.
- [x] Closed PRs #1, #2, #3 and #6 with explanations. Their branches are intentionally retained as historical references.
- [x] Kept PR #4 as the sole open implementation PR targeting `main`.
- [ ] Delete obsolete branches only after the history/privacy review is complete and a rollback plan is agreed.

### 6. Public-facing documentation and release

- [x] Update README to version 0.2.8 and link a verified CI build.
- [x] Document external services and local data flows in PRIVACY.md.
- [x] Document contribution and security reporting expectations.
- [x] Document the actual saved main-branch ruleset and its enforcement limitation.
- [ ] Verify documentation against the final tested build.
- [ ] Add screenshots only after checking them for private information.
- [ ] Create release notes and attach stable EXE/MSI assets to a tagged GitHub Release.
- [ ] Ensure LICENSE and release assets are part of the same reviewed main-branch commit.

## Final publication gate

- [ ] Commit metadata/privacy review is complete.
- [x] MIT license is selected on the feature branch.
- [ ] Main contains the reviewed and tested candidate.
- [ ] Branch protection is effectively enforced and verified.
- [ ] Current-main Windows CI and secret-history scan pass.
- [x] The maintainer reports that Windows 10 and Windows 11 runtime tests are complete and the app worked without errors.
- [ ] Maintainer explicitly confirms that the repository is ready to become public.
- [ ] Only then change repository visibility in GitHub Settings → General → Danger Zone → Change visibility.

**Do not make the repository public while any blocker above remains unresolved.**
