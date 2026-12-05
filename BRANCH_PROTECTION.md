# Protecting the main branch

Configure protection for **`main`** before merging the candidate or changing repository visibility. Feature branches should remain available for pull requests; the primary release gate belongs on `main`.

## Recommended GitHub ruleset

In GitHub, open:

**Repository → Settings → Rules → Rulesets → New ruleset → New branch ruleset**

Use these settings:

1. **Ruleset name:** `protect-main`.
2. **Enforcement status:** Active.
3. **Target branches:** include the default branch `main`.
4. **Bypass list:** leave empty unless a specific automation requirement is documented. Avoid adding the repository owner as a bypass actor if the rule should apply to routine owner pushes too.
5. Enable **Require a pull request before merging**. For a solo-maintained repository, start with zero required approvals so the owner is not blocked from merging their own PR. Consider one approval when another trusted maintainer is available.
6. Enable **Require status checks to pass** and select these checks after GitHub has detected them on a recent PR:
   - `Build WinIsland (Windows x64)`
   - `Scan all Git refs and history`
7. Enable **Require conversation resolution**.
8. Enable **Block force pushes** and **Restrict deletions**.
9. Do not require signed commits or linear history unless the project deliberately adopts those workflows.

If using classic branch protection instead, open **Settings → Branches → Add branch protection rule**, set the pattern to `main`, then configure equivalent pull-request, status-check, conversation-resolution and force-push/deletion options.

## Why these checks

- The Windows build runs Rust unit tests, locked npm install, frontend production checks and creates/verifies the x64 EXE and MSI.
- The secret-history scan checks repository history for potential secret candidates.
- Both checks matter: successful compilation does not replace secret scanning, and secret scanning does not replace a real Windows build.

The current workflow job names are the check names to look for. GitHub may display a workflow/job combination; choose the corresponding required checks shown on a recent PR.

## Verification after saving

- Open a test PR targeting `main` and confirm both status checks appear.
- Confirm GitHub blocks merging while a required check is failing or pending.
- Confirm direct pushes and force pushes to `main` are rejected.
- Confirm the repository owner can still administer the repository and recover from a misconfiguration.
- Record the active ruleset in the release checklist.

## Current status

The connected GitHub integration can inspect repository branches but does not expose a branch-protection/ruleset creation action. The branch listing last checked showed no protected branches. This document is the exact setup guide; the enforcement itself still needs to be activated in the repository Settings UI by an administrator.
