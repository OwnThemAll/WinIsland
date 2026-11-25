# Security Policy

WinIsland is currently a preview application for Windows 10/11. Security fixes should be reported privately.

## Reporting a vulnerability

Please do not publish an unpatched vulnerability in a public issue, discussion, pull request or social post.

When GitHub private vulnerability reporting is enabled for this repository, use the repository's **Security** tab to submit a private report. If that option is unavailable, contact the repository maintainer privately through GitHub and ask for a secure reporting channel.

Include:
- A concise description of the affected component and impact.
- The affected WinIsland version or commit.
- Reproduction steps that do not expose another person's data.
- A suggested mitigation, if known.

Do not attach API tokens, passwords, private keys, signing certificates, model caches or unredacted personal data.

## Supported versions

Security fixes are focused on the latest preview branch. Older preview installers may not receive updates; use the newest release once a stable release process is established.

## Secrets and local data

- AudD tokens are entered by the user and are intended to remain in application memory.
- Notes, clipboard history, preferences and timer audio are stored locally in the application's WebView storage.
- Do not include real tokens or private user data in test fixtures, screenshots, issue reports or commits.
