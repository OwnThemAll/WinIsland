# Public repository readiness checklist

This checklist records the state of the repository before its visibility is changed. It does not itself change repository visibility.

## Repository state reviewed on 2026-11-25

- Repository visibility: **private**.
- Default branch: **main**.
- Current application work: **feature/eight-tab-island**, proposed through PR #4 (0.2.7). The current branch already contains the shared full-screen screenshot/QR selection flow.
- The feature branch is not yet merged into main.
- README.md, DEVELOPMENT_STATUS.md, CONTRIBUTING.md and SECURITY.md are present on the feature branch.
- The current tracked file tree contains no .env file, private-key file, signing certificate or local user-data export. A path/name scan across all 10 branches found none of these patterns. This is not a substitute for reviewing commit contents and personal information.
- .gitignore excludes .env files, local credentials, signing material, editor folders and test output.
- A full-history TruffleHog v3.100.0 scan passed on an earlier 0.2.7 candidate in PR run #47, with no candidate findings. The latest scan attempt (#72) did not execute because GitHub did not assign a runner. Scans run without credential verification against provider APIs and suppress raw output. Static PR-diff patterns also found no common token formats, private-key headers, local Windows user paths or email addresses in the diff; this does not inspect Git author/committer metadata.
- A review of 400 commit records on the feature branch found multiple distinct author/committer email addresses, including an address domain outside GitHub's noreply domains. This metadata is separate from file contents and must be reviewed before publication; the exact addresses are intentionally not reproduced here.
- No LICENSE file is present. No license has been selected on the maintainer's behalf.
- Windows CI run #252 passed on earlier commit `0a5fb13678794be4b7391c9f5d7cadcefdb9d165` (0.2.7): lockfile verification, Rust tests, `npm ci`, frontend build, Qwen Worker/ONNX asset verification, EXE/MSI packaging, output checks and artifact upload. This is not the current PR head. The latest build run #276 did not execute because GitHub did not assign a runner. Both npm and Cargo lockfiles are committed and used in locked mode.

## Blocking items before changing visibility

- [ ] Choose a license and add the corresponding LICENSE file. Until this decision is made, public visibility does not grant others permission to reuse, modify or redistribute the code.
- [ ] Run a successful full-history TruffleHog scan on the current PR head. Earlier scan #47 passed on a prior candidate; the latest scan attempt failed before the scanner step because no runner was assigned. Manual review of the history for non-secret private/personal data remains outstanding.
- [ ] Review author/committer email metadata across the complete commit history and all refs. Decide whether non-GitHub addresses should remain visible or whether the history should be rewritten to use GitHub noreply addresses; assess the impact on contributors, tags, branches and open pull requests before any rewrite.
- [ ] Review the complete commit history and remove private information or sensitive material before publishing. Rewrite history only after reviewing the impact on contributors and existing pull requests.
- [x] Commit the generated npm/Cargo lockfiles and require `npm ci` plus `cargo --locked` in Windows CI.
- [ ] Merge the current feature branch into main; confirm main contains the intended public source and README.
- [ ] Decide which historical feature/fix branches should remain. Do not delete branches until their useful changes are accounted for.
- [ ] Complete Windows 10 and Windows 11 smoke tests for the latest WinIsland build: Qwen model download, streamed chat generation, cooperative cancellation/retry and UI responsiveness; WASM and MJS asset resolution; repeating timer alarm/manual stop; full-screen screenshot/QR selection; media controls; F8 microphone permissions; weather overlay; and EXE/MSI install/uninstall. CI #252 verified an earlier 0.2.7 candidate compiles and packages; it does not validate the current PR head or runtime behavior.
- [ ] Confirm the installer and application use the supplied star logo on a clean Windows installation.
- [ ] Review README screenshots, links, feature checkboxes and release notes against the tested build.
- [ ] Enable and verify appropriate repository protections and security features, including issue templates, private vulnerability reporting, Dependabot alerts, branch protection and secret scanning where available.
- [ ] Create a tagged release only from the commit that passed the final Windows CI and runtime checks.

## Current 0.2.7 validation notes

- Qwen3 0.6B Instruct runs in a dedicated module Worker; the worker bundle and local ONNX WASM/MJS assets are checked by the production build. This proves packaging, not successful model inference on Windows.
- The current feature branch contains the shared full-screen screenshot/QR selection implementation. The separate draft PR #6 is an older divergent branch; its CI runs #193/#194 failed TypeScript compilation because `scanQrOnScreen` was declared twice. Do not use that branch as the 0.2.7 release source.
- The existing Windows CI artifact contains both 0.2.7 installers from the earlier successful commit `0a5fb136`; it is available for manual testing but does not include the current follow-up changes.
- Do not publish the repository or create a release while the license decision, full-history privacy review, merge-to-main, and Windows runtime tests remain incomplete.

## Final publication step

- [ ] Confirm with the repository owner that the license, history review, main branch, security settings and release contents are ready.
- [ ] Only then change repository visibility from private to public in GitHub repository settings.

## Important distinction

The private field in package.json only prevents accidental npm publishing. It does not control whether the GitHub repository is public or private.


## Latest follow-up — 2026-11-25 17:59 Europe/Warsaw

- The feature branch includes the latest `main` commit through merge commit `700d4a2dba14a2a2500a85ac50bd16bee2569503`; comparison at synchronization was **365 commits ahead, 0 behind**. The current `main` README was preserved in the merge tree. The PR head later advanced to `eaa98d74fef30e77dacc209e2140bbaab573819c` with checklist updates.
- Media artwork CSS explicitly fixes both compact and expanded cover slots to square 1:1 geometry. Images use centered `object-fit: cover` and inherit the rounded-square frame.
- Qwen chat UI exposes a single explicit active-request stop action. The redundant model-load cancel is disabled while `chatBusy`; the assistant text now says the request was stopped by the **Прервать** button instead of implying an unexplained automatic stop.
- At PR head `eaa98d7`, Windows build runs #255/#256 and secret history scans #54/#56 failed before the first job step. The job records have empty step lists, no assigned runner name, and no available logs. This does **not** provide a source-code compiler diagnostic. Investigate GitHub Actions runner availability and repository billing/usage settings before interpreting these as code failures.
- Rerunning failed jobs #255 and #54 reproduced the same pre-step failure. No new installer was produced from these heads. The existing 0.2.7 artifact was built from the earlier successful CI candidate and does not include these follow-up changes.
- Do not merge or publish on the basis of these checks. Re-run CI after runner availability is restored, then complete real Windows smoke tests for Qwen and the other release-critical features.


## Latest follow-up — 2026-11-25 (Qwen cancellation and CI status)

- Qwen generation Stop now uses Transformers.js `InterruptableStoppingCriteria` inside the existing Worker. The UI posts an interrupt message for the active generation; the worker ends that generation and reports a cancellation without being terminated. The loaded pipeline/model remains in memory for the next prompt. Manually cancelling the initial model download still terminates that loading Worker.
- The package lock pins `@huggingface/transformers@3.8.1`; the 3.8.1 distribution includes `InterruptableStoppingCriteria`. The model's streaming path still uses `TextStreamer` and the worker continues to keep inference off the React UI thread.
- Secret-history scanning no longer runs on every push to `feature/eight-tab-island`. It still runs for PRs to `main` and pushes to `main`, avoiding duplicate push + PR scan runs for each feature commit.
- Latest source head when these notes were written: `af5b30b16c8663347d768b6f81d4646ac7abc9ab`. PR #4 remains open and GitHub reports it mergeable.
- Windows build run #260 and secret-history scan run #66 both failed before executing any workflow step. The jobs report `runner_id: 0`, an empty `steps` array, and an empty `runner_name`; this is a pre-runner dispatch failure, not a compiler diagnostic. The exact GitHub-side rejection message is not available through the connected GitHub API.
- GitHub documents that private-repository standard hosted-runner costs draw from the account's included monthly compute usage, and additional usage may be blocked by account budgets. This is a plausible cause to check, not a confirmed diagnosis. Review the repository owner's Billing/Usage/Budgets and Actions settings before retrying CI.
- No installer has been generated from this latest head. The existing 0.2.7 installers belong to an earlier commit and do not include these follow-up source changes. Do not merge or release until a green Windows build, secret scan, and actual Windows runtime tests are available.


### Qwen and CI follow-up — latest source head

- Qwen Stop during generation now uses `InterruptableStoppingCriteria` in the existing Web Worker. The worker sends a `cancelled` response and stays alive with the loaded model, so a later prompt does not need to download the model again.
- The model row exposes **Отменить загрузку** while the model is loading, including when a chat request is waiting for it. The composer Stop button remains disabled until the model is ready. Chat history now distinguishes model-load cancellation from generation interruption.
- The secret-history workflow now scans pushes to `main` and PRs targeting `main`; it no longer starts an additional duplicate scan for every push to `feature/eight-tab-island`.
- Current head at this note: `27ccd90502df84a64abfb5e385fd5a3c22f48f2b`; PR #4 remains open and is reported mergeable.
- Latest Windows build run #263 and secret scan #69 both ended before the first step, with `runner_id: 0`, empty `runner_name`, and `steps: []`. This indicates GitHub did not assign a runner; it is not a TypeScript/Rust build diagnostic. The underlying platform rejection reason is not exposed in the available job records.
- No updated installer was produced. The existing 0.2.7 installers come from an earlier successful commit and do not contain these latest Qwen changes. Do not merge or tag a release until CI produces a current installer and Windows runtime smoke tests pass.


## Latest follow-up — 2026-11-25 (latest source verification)

- Latest source head: `4a470bb9ae55ecfa5a7c006fb44dca9285d9d60a` (PR #4, `feature/eight-tab-island`). GitHub comparison reports **378 commits ahead, 0 behind** relative to `main`; PR is open and reported mergeable.
- Qwen generation cancellation now uses Transformers.js `InterruptableStoppingCriteria` in the existing Worker. The worker returns a `cancelled` message without terminating the worker/model. The UI shows **Останавливаю…** while the worker finishes the current inference step, and prevents repeated Stop clicks until the terminal response arrives.
- Model download cancellation remains a separate action (**Отменить загрузку**). The chat composer Stop is disabled until the model is ready; cancellation messages distinguish model download from generated text.
- The secret-history workflow was checked in the current branch: it runs on pull requests targeting `main`, pushes to `main`, and manual dispatch; feature-branch pushes do not start duplicate scans.
- Latest Windows build run #265 and secret-history scan run #71 both failed before any workflow step. Both job records have `runner_id: 0`, empty `runner_name`, and `steps: []`; no compiler or test output exists. The official GitHub Status page showed **All Systems Operational** at the time of the check, so a broad public Actions outage was not indicated.
- Private repository Actions usage is charged against the repository owner's included compute usage; account budgets can block additional usage. This is a plausible account/repository-level cause, not a confirmed diagnosis. Review **Settings → Billing and plans → Usage / Budgets** and **Repository Settings → Actions → General**. See https://docs.github.com/en/actions/concepts/billing-and-usage and https://docs.github.com/en/billing/concepts/product-billing/github-actions.
- No installer has been produced from this latest source head. The older 0.2.7 installers do not contain these changes. A green Windows build and Windows 10/11 runtime smoke test are still release blockers.


## Latest follow-up — 2026-11-25 (CI run #266 / #72)

- Current PR head is documentation-only commit `c4de6d0b9defd8184508253ea1173a943abbc470`; latest functional source change remains `4a470bb9ae55ecfa5a7c006fb44dca9285d9d60a`. The feature branch is 379 commits ahead and 0 behind `main`; PR #4 is open and reported mergeable.
- Windows build #266 and secret-history scan #72 both failed before any workflow step. Job metadata again shows `runner_id: 0`, empty runner name and `steps: []`. No compiler or secret-scan result was produced.
- The official GitHub Status page showed all systems operational when checked; no broad Actions outage was indicated. Account/repository-level limits or Actions settings remain possible causes, but neither can be confirmed from the available GitHub API data.
- Private-repository hosted-runner costs draw from the repository owner's included compute usage; budgets can block additional usage. Verify the repository owner's Billing and Plans → Usage/Budgets and repository Settings → Actions → General.
- No current installer exists for the latest code. The 0.2.7 artifact from #252 predates the Qwen cooperative cancellation/UI changes and the latest artwork styling. Keep release blocked until current Windows CI, secret scan and actual Windows smoke tests pass.


## Latest follow-up — 2026-11-25 (Qwen regression guard)

- Functional source commit: `1c072cfac128e65d580ec121cc98ae0758b49894` adds `scripts/verify-qwen-stopping.mjs` and invokes it from `npm run build` before TypeScript and Vite. It checks the installed Transformers.js API in sequence: continue, interrupt, reset.
- The current `package-lock.json` pins `@huggingface/transformers@3.8.1`. The versioned Transformers.js 3.8.1 API reference lists both `InterruptableStoppingCriteria` and `StoppingCriteriaList`, including `interrupt()`, `reset()`, `push()`, and `extend()`: https://huggingface.co/docs/transformers.js/v3.8.1/api/generation/stopping_criteria.
- The Qwen Worker now passes the interrupt criterion through a `StoppingCriteriaList`. The main UI sends a cooperative interrupt, retains the Worker/model after generation Stop, and waits for the terminal response before allowing another Stop click. Model-download cancellation remains separate.
- The feature branch was advanced with a no-change synchronization commit `3cf0cbe83c91fb339dcd31993921b96d7ef0fcf0` so PR #4's synthetic head ref reflects the branch's latest Qwen build-test commit.
- On PR head `3cf0cbe`, Windows build run #270 and secret scan #76 both failed before any workflow step: `runner_id: 0`, empty runner name, and `steps: []`. No TypeScript, Rust, or test output exists. Logs are unavailable because the jobs never entered a runner.
- The new regression test has **not** been executed in this environment: the local container has no npm registry network access, and GitHub Actions has not assigned a runner. The presence of the test and its build integration are verified from the repository; runtime success is not yet verified.
- The only available Windows installers remain the older 0.2.7 artifacts from successful CI run #252. They predate the Qwen cancellation changes and the regression test. Do not represent them as installers for this branch.
