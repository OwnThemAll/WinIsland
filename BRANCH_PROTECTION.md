# Protecting the main branch

This document records the repository owner's saved GitHub Ruleset and the settings that must be checked after publication.

## Saved configuration

On **2026-12-05**, the repository owner saved the following ruleset in **Settings → Rules → Rulesets**:

| Setting | Saved value |
| --- | --- |
| Ruleset name | `Main Branch Protection` |
| Enforcement status | Active |
| Target | Default branch (`main`) |
| Bypass list | Empty |
| Restrict deletions | Enabled |
| Require a pull request before merging | Enabled |
| Block force pushes | Enabled |
| Required status checks | Not enabled |

The ruleset page confirmed that it applies to one target, `main`.

## Current limitations

When the ruleset was saved, GitHub warned:

> Your rulesets won't be enforced on this private repository until you move to GitHub Team organization account.

The GitHub API also refused to read the private repository's ruleset configuration with a plan-related 403 response. **Active in the UI therefore did not mean the ruleset was enforced on this private repository.**

GitHub's repository-visibility documentation states that changing a repository from private to public disables all push rulesets. After changing visibility, inspect **Settings → Rules → Rulesets** and re-enable `Main Branch Protection` if it is disabled.

## Compatibility with Pull Requests being disabled

The repository owner has disabled the GitHub **Pull Requests** feature. GitHub hides existing pull requests and prevents new ones while this feature is disabled; if it is enabled again, previous pull requests become visible again.

Because Pull Requests are disabled, the saved rule **Require a pull request before merging** is not compatible with normal direct updates to `main`. If keeping Pull Requests disabled, turn off that one requirement before enforcing the ruleset. Keep **Restrict deletions** and **Block force pushes** enabled, and consider adding required status checks after they pass on `main`.

If the repository owner later re-enables Pull Requests, previous PRs will reappear. Only then consider restoring **Require a pull request before merging**.

## Verification after public visibility is enabled

1. Confirm `Main Branch Protection` is enabled and targets only `main`.
2. Confirm the bypass list remains empty.
3. Confirm deletion and force-push restrictions are active.
4. Confirm status checks refer to the current Windows build and full-history scan workflows.
5. Do not require PR-based merging while the Pull Requests feature remains disabled.
6. Re-check the ruleset after any repository visibility or plan change.

Keep `main` as the default/release branch. All branch refs will be visible when the repository is public, so review the remaining branches before publishing.
