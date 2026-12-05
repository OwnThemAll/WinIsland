# Public repository readiness checklist

Last reviewed: **2026-12-05**  
Repository: [OwnThemAll/WinIsland](https://github.com/OwnThemAll/WinIsland)

This checklist records the publication gates. It does not itself change repository visibility.

## Current repository state

- [x] Repository is still private at the time of this review.
- [x] Default branch is `main`.
- [x] Release candidate is WinIsland 0.2.8 on `feature/eight-tab-island` at commit `eff4959b680c5c8b668519ed5e1295af3108b35c`.
- [x] The GitHub Pull Requests feature has been disabled. While disabled, GitHub hides existing PRs and prevents new ones; re-enabling the feature makes previous PRs visible again.
- [x] GitHub Issues remain enabled.
- [x] `main` has been fast-forwarded to the reviewed 0.2.8 candidate.
- [x] README, contributing guidance, security policy, issue templates and Dependabot configuration exist on the candidate branch.
- [x] npm and Cargo lockfiles are committed and CI uses locked dependency installation.

## Current automated validation

- [x] Windows Build #376 passed on the same Git tree as the rewritten candidate. All 16 Rust tests, frontend production checks, installer packaging, installer verification and artifact upload succeeded.
- [ ] Windows Build #379 on rewritten candidate commit `eff4959b680c5c8b668519ed5e1295af3108b35c` must complete successfully and upload both installers.
- [x] Secret history scan #182 passed before the metadata rewrite.
- [x] Secret history scan #187 passed on the rewritten, fast-forwarded `main` commit with no potential secret candidates.
- [ ] Confirm the current-main Windows build passes on the final documentation/source commit before changing visibility.
- [ ] Complete manual review of all ten branch refs, Actions history/logs, issue templates, third-party notices and repository settings.

Build links: [Windows Build #376](https://github.com/OwnThemAll/WinIsland/actions/runs/47548804741) · [Secret history scan #187](https://github.com/OwnThemAll/WinIsland/actions/runs/47555968905)

The temporary installer artifact from Build #374 expires on **2026-12-19**. Build #376 is the last fully verified installer package for the latest source tree before the metadata-only rewrite. Build #379 re-tests the rewritten candidate.

## Blocking items

### 1. Commit metadata and hidden pull requests

- [x] Replace owner-authored Proton-domain author/committer metadata across all ten active branch refs with the account's numeric GitHub noreply address.
- [x] Preserve GitHub-generated identities.
- [x] Verify rewritten branch trees and remote branch refs.
- [x] Disable the repository's Pull Requests feature. This hides all PRs while disabled.
- [ ] Keep Pull Requests disabled while the repository is public if old PRs must remain hidden. GitHub restores previous PRs if the feature is enabled again.

The old closed PR records are hidden by the repository feature setting, not deleted. Do not re-enable Pull Requests if the intention is to keep those records out of public view.

### 2. License — selected

- [x] MIT License selected by the repository owner.
- [x] Standard MIT text added in `LICENSE`.
- [ ] Confirm the owner has the rights to license all project-owned code and assets under MIT.
- [ ] Confirm third-party code/assets and bundled fonts/icons retain any separate licenses/notices they require.
- [x] LICENSE is part of the candidate branch and will be included in `main` by the planned fast-forward.

MIT does not require purchasing or registering a license. It grants broad permission to use, modify, distribute, sublicense and sell copies, subject to preserving the copyright and permission notice. It includes a warranty/liability disclaimer.

### 3. Windows device testing

- [x] The maintainer confirms that WinIsland 0.2.8 was tested on Windows 10 and Windows 11 and worked without errors.
- [ ] Add a concise test record before the stable release, including exact OS builds, installer formats and any known limitations.

The Windows testing item is marked complete based on the maintainer's report; CI packaging and device testing are separate kinds of evidence.

### 4. Branch protection and repository security

- [x] The owner saved the `Main Branch Protection` ruleset with status **Active** and target set to `main`.
- [x] The ruleset bypass list is empty.
- [x] Restrict deletions, Require a pull request before merging and Block force pushes were selected in the ruleset.
- [ ] After switching the repository from private to public, inspect **Settings → Rules → Rulesets** and re-enable protection if GitHub disabled the push ruleset. GitHub documents that private-to-public visibility changes disable all push rulesets.
- [ ] Because Pull Requests are currently disabled, remove the **Require a pull request before merging** requirement while that feature remains off; otherwise, enforced branch protection may prevent direct updates to `main`.
- [ ] Enable required status checks only after confirming the corresponding Windows build and secret-history jobs are passing on `main`.
- [ ] Verify that GitHub blocks force pushes and deletion of `main` after protection is re-enabled.
- [ ] Enable Dependabot alerts and security updates.
- [ ] Enable private vulnerability reporting, then verify the link in `SECURITY.md`.
- [ ] Review Actions permissions, secrets and workflow permissions.
- [ ] Check that no unintended collaborator has write or admin access.

### 5. Public visibility consequences

- [ ] Review every active branch. All ten branch refs will be visible in a public repository; no obsolete branch has been deleted as part of this preparation.
- [ ] Review GitHub Actions history and logs. They become visible to everyone after the repository is made public.
- [ ] Confirm the PR feature remains disabled after the visibility change.
- [ ] Confirm repository visibility reports `public`.

### 6. Public-facing documentation and release

- [x] README describes version 0.2.8, requirements, features and the temporary Actions installer artifacts.
- [x] Document external services and local data flows in PRIVACY.md.
- [x] Document contribution and security reporting expectations.
- [x] Document Open-Meteo attribution and external-service terms.
- [ ] Verify documentation against the final tested build and updated `main`.
- [ ] Create release notes and attach stable EXE/MSI assets to a tagged GitHub Release only after final review.

## Final publication gate

- [x] Active branch commit metadata cleaned.
- [x] Pull Requests feature disabled.
- [x] Main contains the reviewed 0.2.8 candidate.
- [x] Full-history secret scan #187 passed on current main.
- [ ] Current-main Windows build completes successfully on the final commit.
- [ ] MIT rights review is complete.
- [ ] Branch protection is re-enabled and verified with settings compatible with Pull Requests being disabled.
- [ ] All ten branches and Actions history/logs have been reviewed for publication.
- [ ] Review the last ten active branches and Actions history/logs; then the maintainer can change visibility in GitHub Settings.
- [ ] Only then change repository visibility in GitHub Settings → General → Danger Zone → Change visibility.

**Do not make the repository public while any release gate above remains unresolved.**
