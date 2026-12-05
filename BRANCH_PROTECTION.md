# Protecting the main branch

This document records the repository owner's current GitHub Ruleset configuration and the remaining verification steps.

## Current configuration

On **2026-12-05**, the repository owner saved the following ruleset in **Settings → Rules → Rulesets**:

| Setting | Current value |
| --- | --- |
| Ruleset name | `Main Branch Protection` |
| Enforcement status | Active |
| Target | Default branch (`main`) |
| Bypass list | Empty |
| Restrict deletions | Enabled |
| Require a pull request before merging | Enabled |
| Block force pushes | Enabled |
| Required status checks | Not enabled |
| Other advanced rules | Not enabled |

The ruleset page confirmed that it applies to one target, `main`. The current configuration does not require signed commits, linear history, deployment success, code scanning, code quality or code coverage.

## Important private-repository limitation

When the ruleset was saved, GitHub displayed this warning:

> Your rulesets won't be enforced on this private repository until you move to GitHub Team organization account.

The GitHub API also refused to read the private repository's ruleset configuration with a plan-related 403 response. Therefore, **Active means the ruleset is saved and switched on in the UI; it does not mean GitHub is currently enforcing it on this private repository under the present plan**.

Do not rely on this ruleset to block direct pushes, force pushes or deletion while that warning remains. Enforcement must be verified after moving to an eligible plan or making the repository public.

## Recommended next step: require CI checks

The current Windows build job is named **Build WinIsland (Windows x64)**, and the secret-history scan job is named **Scan all Git refs and history**.

After these jobs have passed on the candidate PR and GitHub offers them in the status-check selector, consider editing the ruleset and enabling **Require status checks to pass** for both jobs. Do not select similarly named stale checks. The current ruleset does not require either check yet.

For a solo-maintained repository, zero required approvals is a practical starting point: pull requests remain required, but the owner is not blocked waiting for a second reviewer. Add an approval requirement later if another trusted maintainer becomes available.

## Verification after enforcement becomes available

1. Confirm the ruleset still targets only the default branch, `main`.
2. Confirm the status is Active and the bypass list remains empty.
3. Open a test pull request and verify that the expected Windows build and secret-history checks appear.
4. Verify that a failing or pending required check blocks merging once those checks have been configured.
5. Verify that direct pushes, force pushes and deletion of `main` are rejected by GitHub.
6. Re-check the ruleset after any repository visibility or plan change.

Keep `main` as the default/release branch. Continue doing development in feature branches and merging reviewed pull requests into `main`.
