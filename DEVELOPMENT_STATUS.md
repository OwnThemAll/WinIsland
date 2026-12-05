# WinIsland development status

Last reviewed: 2026-12-05

## Current candidate

- Version: **0.2.8** (Windows preview candidate).
- Stack: Tauri 2, Rust, React and TypeScript.
- Active development branch: `feature/eight-tab-island`.
- Pull request: [#4](https://github.com/OwnThemAll/WinIsland/pull/4), targeting `main`.
- Repository visibility remains **private**.
- PR #4 remains open and targets `main`; merge and publication are blocked on a successful current-head CI run, Windows device testing, license selection and maintainer review of the full history and diff.
- Windows build run #366 on commit `f053d6e95404fb9fef5f4c6b4605831d7184c3b8` received a runner but remained active on `cargo test` without producing logs or artifacts. The next attempt adds a 20-minute step timeout and verbose Cargo output so a stalled test step is bounded and easier to diagnose.
- Windows build #367 on commit `08fa1cd0fdc9a2938e6912b30b09bdbde026d333` passed all 16 Rust unit tests and `npm ci`; production build then stopped at `verify-qwen-stopping.mjs`. The multiline source assertion assumed LF-only checkout files, while the Windows worktree can use CRLF. The verifier now normalizes line endings before checking source structure.
- A follow-up scan of the production regression scripts found four additional Windows CRLF-sensitive source checks (media activity labels, Qwen/WASM preflight, timer preview lifecycle and weather overlay). Their file reads now normalize CRLF to LF before multiline source inspection, alongside the Qwen stopping verifier fix.

## Latest verified Windows build

- The latest successful Windows CI build is run **#252**, on commit `0a5fb13678794be4b7391c9f5d7cadcefdb9d165` (WinIsland 0.2.7). Lockfile verification, Rust tests, `npm ci`, frontend production build, Qwen Worker/ONNX asset checks, NSIS EXE/MSI packaging, installer checks and artifact upload succeeded.
- Run #252 produced `WinIsland_0.2.7_x64-setup.exe` and `WinIsland_0.2.7_x64_en-US.msi`.
- Historical Windows CI run #234 produced the 0.2.6 EXE/MSI and ZIP whose SHA-256 digests were checked at that time. Those old digests do not describe the 0.2.7 artifacts.
- The previous verified installer was version 0.2.7. The current 0.2.8 candidate uses synchronized package, Cargo, Tauri and lockfile versions; a current 0.2.8 installer has not yet been verified.
- Windows CI checks for committed lockfiles, uses `npm ci` and `cargo test --locked`. It fails early if either lockfile is missing.
- CI confirms compilation and installer packaging, not runtime behavior on a user's Windows device.

## Qwen runtime

- Version 0.2.7 adds watchdogs and manual cancellation on top of the dedicated module Worker introduced in the previous commit. Model load is capped at 15 minutes; generation is capped at 5 minutes. The user can cancel loading or generation without restarting the island. A cancelled automatic load remains paused until the user explicitly retries.
- The production verification script now requires the Qwen Worker bundle to exist in `dist/assets`, in addition to the ONNX WASM/MJS pair.

- Qwen3 0.6B Instruct uses Transformers.js with the CPU WASM backend and an explicit Qwen3 chat template.
- The app bundles the matching CPU pair `ort-wasm-simd-threaded.wasm` and `ort-wasm-simd-threaded.mjs` into `public/onnx`.
- Version 0.2.6 configures explicit absolute `wasm` and `mjs` URLs, checks HTTP status/content type and validates the WASM signature before loading the model.
- Tauri CSP `connect-src` includes `'self'` to permit same-origin runtime asset requests.
- These changes address the reported `no available backend found` / `Unexpected token '<'` failure path with explicit diagnostics. **Qwen model download and response generation have not yet been verified on a real Windows installation.**
- The Qwen Worker now checks WebAssembly SIMD support in the actual WebView before loading ONNX Runtime. If unsupported, it reports that the Microsoft Edge WebView2 Runtime needs updating; WASM backend errors also include a compact capability diagnostic. This check improves diagnosis but does not replace a Windows model-load and inference smoke test.
- The first Q4 model download is about 1 GB; model loading and inference performance depend on the machine.

## Timer and compact logo

- Timer completion repeats a custom audio file with `loop = true`, or repeats the built-in tone on an interval.
- The UI exposes **«Отключить звук»** while the alarm is active.
- Reset/restart, changing/removing the custom sound and application exit stop the alarm.
- The active built-in oscillator is tracked and can be stopped immediately; the custom audio element's volume follows the slider while playing.
- The compact island logo image fills the logo tile rather than remaining a small inset mark.
- The latest timer code passed the Windows build, but actual playback and stop behavior still need a Windows audio smoke test.

## Other application features

- Eight tabs: Media, Clipboard, AI Chat, Shazam, Notebook, Weather, System and Appearance.
- Windows media-session metadata, artwork and playback controls.
- Quick Launch with custom shortcuts and avatars.
- AudD microphone recognition with a user-supplied token and global F8 shortcut.
- Notebook, local notes, timer and Windows notifications.
- Clipboard history, manual capture and optional background text capture (off by default).
- Manual weather location, Open-Meteo forecasts and a separate transparent weather-effects overlay.
- Full-screen area screenshot selection and QR scanning through the shared selection flow.
- Themes, glass/liquid effects, wallpapers, tray icon, autostart and persisted preferences.

## Public-repository preparation

- Added `CONTRIBUTING.md`, `SECURITY.md`, `PUBLIC_RELEASE_CHECKLIST.md`, issue templates, a PR template and Dependabot configuration.
- Added local credential/signing-file patterns to `.gitignore`.
- Committed npm and Cargo lockfiles; CI now uses locked installs.
- Added `.github/workflows/secret-history-scan.yml` using TruffleHog v3.100.0. It runs with read-only repository permissions, checks full Git history/refs without verifying candidate credentials against provider APIs, and suppresses raw scanner output from CI logs.
- Historical full-history scans passed on commit `deb0796` in push run **#5** and PR run **#6**, with no candidate findings. Later history-scan runs on updated PR heads have failed before a runner starts; see the current follow-up below.
- A filename/path scan across all 10 current branches found no `.env`, private-key, certificate or similarly named secret files. A pattern scan of the PR diff did not find common token formats, private-key headers, local Windows user paths or email addresses. These checks do not replace manual review of the history and diff for private/personal information.
- No `LICENSE` file exists. No license has been selected on the owner's behalf.
- The repository remains private; the current feature branch has not been merged into `main`.
- Branch-protection and repository security settings could not be fully verified with the current GitHub integration permissions.

## Release blockers

1. Review the complete PR diff and 385-commit history for private/personal information and decide whether any history cleanup is needed.
2. Choose and add a license.
3. Complete Windows 10 and Windows 11 smoke tests: Qwen model download and chat generation, WASM/MJS loading, repeating timer alarm/manual stop, screenshot selection, QR decode, media controls, F8 microphone permissions, weather overlay, installer icon, install/uninstall and clean reinstall.
4. Review the historical feature/fix branches and decide which should remain.
5. Verify the intended repository security features and branch protections with an account that has the required permissions.
6. Merge the reviewed feature branch into `main`.
7. Create a tagged release only from the commit that passes final CI and device tests.

**Do not change repository visibility until the owner has chosen the license and approved the history/security review.**


## Qwen stability follow-up (0.2.7)

- Dedicated module Worker is implemented and its initial bundle passed Windows CI #239 on commit `9066e26` (version 0.2.6). This confirms Vite/TypeScript can build the worker and both NSIS/MSI installers can package it.
- Added manual cancellation for model loading and inference, plus 15-minute load and 5-minute generation watchdogs that terminate an unresponsive worker and return the UI to a retryable state.
- Added a pause flag so cancelling automatic first-load does not immediately trigger another background load; the user can explicitly retry from the chat.
- Bumped all package/Tauri/Cargo/npm lockfile versions consistently to 0.2.7.
- The production verification script now checks that the Qwen worker bundle was emitted alongside the ONNX WASM/MJS assets.
- The 0.2.7 follow-up (watchdogs, cancellation, pause behavior, worker-bundle verification and version bump) is awaiting its own Windows CI run. A Windows 10/11 runtime test is still required to confirm the island remains responsive under CPU/memory load.


## Current development follow-up — 2026-11-25

- PR #4 head and `feature/eight-tab-island` are being kept in sync. The current PR is not merged and the repository remains private.
- Qwen model loading and generation cancellation are separate operations. Cancelling a model load now reports that the model download was cancelled; cooperative Stop during generation reports that generation was stopped. The loaded Worker/model remains available after generation Stop.
- The Qwen Worker uses Transformers.js `InterruptableStoppingCriteria` through a `StoppingCriteriaList`. The dependency lock pins Transformers.js 3.8.1. A small regression script is included in `npm run build` to verify continue → interrupt → reset against the installed package.
- The regression script has only had a JavaScript syntax check locally; it has not yet executed against installed dependencies because the local environment cannot reach the npm registry.
- Latest PR checks observed on head `18fbfd787f64b3796d052af84a1698318accffaf`: Windows build run #275 and secret-history scan run #81 both failed before their first step with no runner assigned (runner ID 0, no runner name, empty step lists). No compiler/test output was produced. This is a runner dispatch failure, not evidence of a source compilation error.
- The successful 0.2.7 build #252 predates the recent cooperative Qwen Stop changes. It is not an installer for the current PR head.
- Current release gate: obtain a successful CI run on the latest head, then test Qwen load/generate/Stop/retry on Windows 10/11 and complete the documented public-release review.


## Latest Qwen preflight and CI check — 2026-11-25

- Latest code commit covered by this update: `78eb1a9872dd0190060c6a12620a9c0cc46708cd`; subsequent commits update this status document only. PR #4 remains open and unmerged; repository visibility remains private.
- Strengthened `scripts/verify-qwen-wasm-simd.mjs`: it now validates the SIMD probe bytes, checks that SIMD and both local ONNX runtime assets are preflighted before pipeline creation, verifies that the matching `.wasm` / `.mjs` paths are configured before ONNX initialization, and checks that backend errors retain the runtime diagnostic.
- The Transformers.js 3.8.1 stopping-criteria source was reviewed: `StoppingCriteriaList` is a callable object and the existing continue → interrupt → reset test uses the package's callable API correctly.
- The ONNX Runtime Web documentation confirms the configured `wasmPaths: { wasm, mjs }` override, the `numThreads = 1` single-thread setting, and that proxy workers are not suitable for CSP-restricted contexts. The app keeps inference in its own Worker and leaves ONNX's nested proxy disabled.
- The Worker source was checked against the preflight assertions. The standalone preflight regression script was exercised with Node 22 against an isolated fixture matching the Worker setup; this is not a full dependency-backed production build.
- Windows build run **#286**, attempt 2, and secret-history scan run **#92**, attempt 2, both failed before any step executed. The job records show `runner_id: 0`, an empty runner name, and an empty step list. No compiler, test, or secret-scan result was produced.
- The failed runner dispatch is not evidence of a source build failure. The reason GitHub did not assign runners remains unknown from the available job metadata.
- No installer has been produced from this head. The successful historical 0.2.7 build #252 is older and does not include these latest changes.
- Do not merge or publish based on the historical installer. Release gates remain: successful current-head Windows CI and secret scan, Windows 10/11 Qwen/runtime smoke tests, license selection, and the maintainer's history/diff review.

## Artwork regression guard and CI retry — 2026-11-25

- Added `scripts/verify-media-artwork.mjs` to assert that both compact and expanded media artwork use square 1:1 containers, centered `object-fit: cover`, and inherited rounded corners.
- Added this check to the production `npm run build` chain, immediately after the Qwen stopping-criteria regression check.
- Reviewed the current CSS selectors and confirmed the required declarations are present in both artwork variants. The new script is wired into the build, but has not yet run in a dependency-backed build.
- Reviewed the current Qwen Worker interrupt path and UI cancellation path: the interrupt targets the active generation request; the Worker uses Transformers.js interruptable stopping criteria; a cancelled generation clears the pending request without discarding the loaded model. This is a source review, not a Windows runtime test.
- Current PR head: `006c79557538d5291712ebe199f38014ed153eb7`; PR #4 remains open and unmerged.
- Retried the failed Windows build run #293 and secret-history scan run #99 (attempt 2). Both again failed before any workflow step ran; their job records have empty step lists. The retry did not produce a build, installer, or secret-scan result. This remains a GitHub runner dispatch issue with no diagnostic detail exposed by the available job metadata.
- A direct source-level check of the CSS declarations and build-script hook passed through the repository inspection. Do not treat this as a replacement for `npm run build` or Windows CI.
- Next release gate: restore GitHub Actions runner assignment or run the locked build in a working Windows environment, then complete the Windows 10/11 smoke tests. No current-head installer is available.

## CI dispatch check — 2026-11-25 (latest head)

- Checked the current PR head `01203c5b3b6989021c3a9612dff917fd8c8b4bdd`. PR #4 remains open, unmerged, and GitHub reports it mergeable; the branch is 409 commits ahead of `main` and 0 behind.
- Windows build run #294 and Secret history scan run #100 both completed with failure. Their jobs have no assigned runner, no recorded steps, and no downloadable logs.
- Queried the job-step endpoint directly: both returned an empty step list. The log endpoint returned 404 because no log blob exists. This confirms the workflows did not reach checkout, compilation, packaging, or secret scanning.
- Reviewed both workflow definitions. They use standard GitHub-hosted runners (`windows-latest` and `ubuntu-latest`), have valid pull-request triggers targeting `main`, and include `workflow_dispatch`. No workflow-level configuration change can be justified from the available evidence; the failure occurs before a job step starts.
- The source checks for square media artwork and Qwen cancellation remain present in the production build chain, but the current branch has no dependency-backed build result.
- No current-head installer or fresh secret-scan result exists. Do not merge or publish until runner dispatch works and both checks pass.

## Qwen generation overlap guard — 2026-11-25

- Source commit: `fbeb51e39fd012eb8337485a3747f8babe11142c`.
- The dedicated Qwen Worker now rejects a second generation request while another generation is active. This protects the shared Transformers.js pipeline, token streamer and active interrupt handle from overlapping generation calls.
- Extended `scripts/verify-qwen-stopping.mjs` to assert that the overlap guard runs before generation setup, while retaining the continue → interrupt → reset check for Transformers.js stopping criteria. The script is already part of `npm run build`.
- The regression script has been updated in source but has **not** run against installed dependencies or in a production build in this environment.
- After the two source commits, no workflow run was yet reported for the updated PR head. The immediately preceding Windows build run **#298** and Secret history scan run **#104** failed before any step executed; both job records had no runner, steps or logs.
- PR #4 remains open and unmerged. No new installer is available: successful 0.2.7 build #252 predates these changes. Do not treat it as a build of the current branch.

## QR scanner memory bound — 2026-11-25

- Source commits: `803a6a240864e0d692fc4a87659d38152615e86c` and `02a7309797af20ae67a3032692466ae9539058a7`.
- Reduced the QR decoder's maximum accepted image size from 80 megapixels to 20 megapixels. The previous limit could allow a compressed image to expand to hundreds of megabytes during RGBA decoding and grayscale conversion.
- Added a shared Rust dimension validator and unit tests for accepted dimensions, the exact over-limit boundary, and zero-sized images. The tests are part of the existing Cargo test suite.
- This is a source-level change only; Cargo tests and the Windows build have not yet run on this updated head because GitHub Actions runner assignment has repeatedly failed before job steps.
- The branch still has no current-head installer. Historical Windows build #252 predates this change.

## Screenshot capture reliability — 2026-11-25

- Source commit: `50b6ebe79552bb9a710530af7ea4b7263bfebdb1`.
- Screenshot capture no longer ignores failures to hide the main island or the transparent weather overlay. It aborts instead of silently saving a capture that may contain WinIsland itself.
- If hiding the weather overlay fails after the main window was hidden, it attempts to restore the main window before returning the error.
- After capture, both previously visible windows are restored independently; failure to restore one does not prevent attempting to restore the other. Restoration failures are returned to the UI rather than silently ignored.
- This has only been reviewed in source. No current-head Rust build or Windows runtime test is available yet.

## Media artwork cache recovery — 2026-11-25

- Source commit: `2ef925b1ac61dd2f35030fd4057dd8e8090247fb`.
- The SMTC thumbnail cache previously stored `None` with no expiry. When Windows exposed track metadata before its artwork stream became available, the missing-artwork result could remain cached for the entire track.
- Negative thumbnail entries now expire after five seconds; valid artwork remains cached for the track key. This allows a temporarily unavailable cover to appear later without repeatedly reopening the thumbnail stream on every refresh.
- Added unit tests for positive cache reuse, expiry of missing-artwork entries and track-key isolation.
- The regression tests have been added to the Rust test suite but have not run on the current head. A Windows build and media runtime smoke test remain required.

### Screenshot visibility error handling — 2026-11-25

- Source commit: `cb90f090ad7c760aac8a1faaacaca19dd0752327`.
- Screenshot capture now treats failures to query either window's visibility as errors instead of assuming that window is hidden. This prevents an uncertain visibility state from silently allowing WinIsland or the effects overlay into a capture.
- If hiding the effects overlay fails after the main window was hidden, the rollback now reports a failure to restore the main window instead of discarding that error.
- Source review only; current-head Rust and Windows runtime validation remain outstanding.

## Timer sound change safety — 2026-11-26

- Source commits: `16133d04eb29f2a442aa911bc98488fb00d61b36`, `d85376ce27fa55454d574398a8890cbcc4ab92af`, and `f3f93af9819aa4dc4023d94dbf2cd21994cf27c4`.
- Choosing an unsupported, oversized or unsaved timer sound no longer silences an alarm that is already active. The alarm stops only after the replacement asset has been saved successfully.
- Removing a saved sound now stops the alarm only after persistent deletion succeeds; a storage failure leaves the current alarm running.
- Added `scripts/verify-timer-audio-lifecycle.mjs` to assert both ordering guarantees, and included it in the production `npm run build` chain.
- The source and build wiring have been reviewed on GitHub. The regression script, full frontend build and Windows installer have not yet been executed on this updated head.


## Timer preview audio lifecycle — 2026-11-26

- Added a dedicated audio reference for custom sound previews. Repeated preview requests stop and release the previous preview instead of allowing multiple samples to overlap.
- Preview audio now follows the timer volume slider, releases its media source when playback ends, and is stopped when the selected sound changes, an alarm starts, or the React window unmounts.
- The shared built-in tone now stops an earlier oscillator before starting a new one, preventing rapid previews from leaving overlapping Web Audio contexts.
- The preview control is disabled while the repeating timer alarm is active, so it cannot interrupt the alarm.
- Added `scripts/verify-timer-preview-lifecycle.mjs` to the production build checks. The source-level guard is wired into `npm run build`; a dependency-backed frontend build and Windows runtime test have not yet been run on this head.


## Media activity labels — 2026-11-26

- Replaced the generic browser label with the actual publishing application name when the Windows media-session app ID identifies Brave, Chrome, Microsoft Edge or Firefox.
- YouTube is shown only when the source app ID or the browser-published title/artist/album metadata explicitly identifies YouTube; the code does not guess a website from browser playback alone.
- Spotify, VLC and the Windows music app retain dedicated labels. Missing media sessions continue to show "Нет активности".
- Added `scripts/verify-media-activity-labels.mjs` to the production build chain to guard the source-to-label mapping.
- This is a source-level correction. The current branch still requires a dependency-backed frontend build and Windows media-session smoke test to confirm the labels against real player metadata.


## Screenshot selection cancellation — 2026-11-26

- Pointer cancellation now clears both the active drag origin and the visible selection rectangle. A partial region left behind by a cancelled gesture can no longer be saved accidentally.
- Only the primary pointer and left mouse button may start or update a selection; pointer capture keeps an accepted drag attached to the screenshot surface.
- Added `scripts/verify-screenshot-selection-lifecycle.mjs` to guard pointer start, completion and cancellation behavior in the production build.
- Source-level checks have been added. A dependency-backed build and Windows high-DPI / multi-monitor runtime test are still required.


### YouTube metadata matcher follow-up — 2026-11-26

- Corrected browser metadata matching so a title containing the standalone word "YouTube" is recognized, in addition to youtube.com, YouTube Music and youtu.be.
- Expanded the activity-label regression guard with positive cases for those metadata formats and negative cases for unrelated player/browser names.
- This is a source-level verification update; real Windows browser-session metadata still needs a device smoke test.

## Shazam microphone cancellation — 2026-11-26

- Shazam can now be cancelled while the Windows microphone permission prompt is open or during the nine-second recording. The countdown wait is abortable, and the UI shows an explicit **«Отменить»** control only during those phases.
- If Windows grants microphone access after the user has cancelled, WinIsland immediately stops every track from that late-arriving stream instead of leaving the microphone active.
- Cancelling before recording completes prevents the audio fragment from being prepared or submitted to AudD. Once audio processing and the AudD request begin, the cancel control is intentionally hidden because the current Tauri invoke flow does not expose a cancellable HTTP request.
- Added `scripts/verify-shazam-cancellation.mjs` to the production build checks. The source and build-chain wiring have been reviewed; this regression script, dependency-backed frontend build, and Windows microphone/F8 smoke test still need to run in a working Windows CI environment.

## Multi-monitor screenshot and weather overlay routing — 2026-11-26

- Screenshot capture now resolves the monitor containing the main WinIsland window before hiding the app and captures that monitor instead of always capturing the primary display. When the window's monitor cannot be read, the previous primary-monitor fallback remains available.
- Added monitor hit-testing that uses physical display coordinates and handles monitors to the left/above the primary display (negative coordinates), with right/bottom edges treated as exclusive boundaries.
- The transparent weather-particle window now uses the active WinIsland monitor's physical position and dimensions. It no longer relies on an implicit fullscreen placement that could put it on the primary display.
- While weather effects are active, moving WinIsland between monitors triggers a debounced overlay reposition. The timer and native move listener are cleaned up when the React window unmounts.
- Added Rust unit tests for negative monitor coordinates and screen-boundary handling, plus `scripts/verify-multi-monitor-routing.mjs` in the frontend production build chain.
- Source/API checks confirm the code uses Tauri's current-monitor position and physical size and xcap 0.9.10 monitor geometry. The Rust tests, full Tauri build, Windows mixed-DPI multi-monitor runtime test and screenshot/overlay visual checks have not yet run because the current GitHub Actions jobs continue to fail before runner assignment.

## Qwen model source routing — 2026-11-26

- The Qwen Worker now explicitly sets `env.allowLocalModels = false` and `env.allowRemoteModels = true` before creating the Transformers.js pipeline. WinIsland does not bundle a model directory. In a Web Worker, Transformers.js documents a different environment default from a Window-backed browser; leaving local lookup enabled can probe the default `/models/` path first. A missing path served by a desktop app's SPA fallback can return `index.html` (HTML) where a model/config file is expected, producing an `Unexpected token '<'` parse error.
- Remote Hugging Face loading remains enabled and Transformers.js browser caching is not disabled, so already cached assets can still be reused. The official Qwen ONNX model card demonstrates the same Transformers.js text-generation pipeline; its `model_q4.onnx` artifact is listed at about 997 MB.
- Extended `scripts/verify-qwen-wasm-simd.mjs` to assert that local model lookup is disabled and remote loading is enabled before pipeline creation. This guard is already part of `npm run build`.
- This is a source-level fix for a plausible HTML-fallback failure path, not yet a confirmed root-cause diagnosis from a Windows WebView network trace. The regression guard, full frontend/Tauri build, clean model download, cached restart and Windows Qwen inference smoke test still need to run.

## Qwen remote metadata preflight and visible load phases — 2026-11-26

- Added a small remote preflight for the model's `config.json` before Transformers.js starts downloading model weights. The request follows Hugging Face redirects, rejects HTTP errors and HTML fallback responses, bounds the metadata body to 256 KiB, parses JSON and checks that the repository still declares `model_type: qwen3` and `Qwen3ForCausalLM`.
- The preflight downloads only the small model configuration; it does not fetch the approximately 997 MB Q4 ONNX weight file. It helps separate Hub/CDN access, HTML fallback, bad metadata and architecture problems from ONNX Runtime initialization.
- The Worker now sends explicit phase events for the SIMD/ONNX check, successful model-config validation and per-file model download progress. The chat's model row displays the current file/phase and percentage instead of showing only a generic loading percentage.
- Expanded `scripts/verify-qwen-wasm-simd.mjs` to validate the remote config guard, expected Qwen architecture, Hugging Face CSP allowlist and the UI progress wiring. The check remains in `npm run build`.
- Source inspection confirms the Q4 model file exists in the official ONNX repository, and its model card demonstrates the Transformers.js text-generation pipeline. Official Transformers.js 3.8.1 docs confirm remote model loading defaults to enabled, local lookup defaults to enabled outside a normal browser Window, and Cache API use defaults to enabled when supported.
- No Windows WebView2 request trace or successful build is available yet. This diagnostic path is intended to make the next Windows run report the failing stage clearly; it is not proof that the entire model download/inference path now works.

- Follow-up: the Qwen progress bridge also handles Transformers.js `progress_total` aggregate events and the `ready` event, so the percent can represent the overall model download and the label switches to ONNX initialization after files are loaded. The production guard checks these UI event mappings.

- Follow-up: the ONNX preflight now imports the locally served `.mjs` module before pipeline creation, not merely checking its first bytes. This catches WebView2 JavaScript module parsing/MIME failures (including HTML returned in place of the module) before Qwen model initialization. The production regression guard asserts that this import preflight remains in place.

- Follow-up: the load/generation watchdog now measures inactivity instead of total elapsed time. Each download progress event and each streamed generation token renews its deadline; a genuinely stalled load still errors after 15 minutes without progress, and stalled generation after 5 minutes without a token.
- Extended `scripts/verify-qwen-wasm-simd.mjs` to guard the resettable watchdog and its load/generation inactivity messages.

## Current-head verification and Actions dispatch — 2026-11-26

- Audited the Qwen Worker, React request/timeout bridge, ONNX asset-copy script, Vite output verification and Tauri CSP on the current source head. The request watchdog renews only on actual progress/token messages; the worker's local ONNX module import and remote Qwen metadata preflight run before pipeline creation.
- Re-ran the source-level regression review against the current files: 22/22 targeted invariants passed. Separately validated the embedded WebAssembly SIMD probe with Node's `WebAssembly.validate`; it is a valid 43-byte SIMD module. These checks do not replace `npm run build`, Rust tests or a Windows WebView2 smoke test.
- Current PR #4 head: `f7a5ab4a47bba9ed06b7c74571b4400773f40ce7`. The branch is 483 commits ahead / 0 behind `main`; GitHub currently reports the PR open and mergeable.
- Windows build run #350 and Secret history scan #156 both completed as failures before their first step. Their job records have no runner assignment, no steps and no source diagnostics. This is an Actions dispatch/infrastructure failure, not evidence that the current source compiled or failed compilation.
- No installer has been produced from this head. The previously successful 0.2.7 installers are from an older commit and must not be used to validate the current Qwen, timer, screenshot, Shazam or multi-monitor changes.
- Release gates remain: restore a working Actions runner, obtain a green current-head Windows build and secret-history scan, then test installation and the changed features on Windows 10/11. Do not merge or publish the repository before those checks and the outstanding manual history/privacy review.

## Qwen Worker protocol hardening — 2026-11-26

- The React bridge now explicitly rejects an unknown terminal message type from the Qwen Worker. Previously, an unexpected protocol message could clear a request's watchdog and remove its pending entry without resolving or rejecting the Promise, leaving the chat request waiting indefinitely.
- Extended `scripts/verify-qwen-stopping.mjs` to guard this failure path. The script is already part of the production `npm run build` chain.
- Source changes: `a2f7150d97c166a139bd90d5ffb6cac1face1ab5` and `62aa66389e9bbd43f501b637202c45521a1fd675`.
- This is a defensive protocol fix verified by source inspection. The dependency-backed regression script and full Windows build still require a working GitHub Actions runner; no installer is claimed for this head.


## Qwen cancellation error-path hardening — 2026-11-26

- The Worker now treats a generation rejection as a cancellation when an interrupt was already requested. This avoids surfacing a backend interruption as an ordinary Qwen error and ensures the UI receives the expected terminal `cancelled` message.
- Extended `scripts/verify-qwen-stopping.mjs` to guard the rejection-after-interrupt path; the existing stopping-criteria behavior checks remain intact.
- Commits: `ec31825972241129d34828bc0716057234aaac65` and `2690d17c9f10dec3836b99bd75ce1ff4a81ccfcd`.
- Validation is source-level only here; the dependency-backed script and Windows build still need a working Actions runner.


## Documentation update — 2026-11-26

- Expanded `README.md` with the current preview status, verified feature inventory, Windows/developer requirements, setup/build commands, Qwen model-download and local-inference notes, CI limitations, and security/licensing guidance.
- Explicitly states that the current feature-branch head has no verified installer and that the previous CI artifacts must not be treated as current.
- Clarifies that WebView2 is provisioned by the Windows installer bootstrapper when required, while local development still needs the runtime.
- No license was selected and no repository visibility or merge settings were changed.
- Documentation commit: `0e7a8f8873b14fc56330d9c9281a1dd41e318740`.


## Timer alarm regression coverage — 2026-11-26

- Extended `scripts/verify-timer-audio-lifecycle.mjs`, which is already included in `npm run build`.
- The check now guards both repeating alarm paths: custom audio must restart at the beginning and loop; the built-in tone must be rescheduled while active.
- It also checks that stopping the alarm clears the built-in repeat interval and pauses/resets custom audio.
- Existing checks continue to ensure failed sound replacement/removal does not silence an alarm already in progress.
- This is regression-test coverage for the existing timer implementation; it does not claim a new Windows runtime test.
- Commit: `7eb4fdb058336f53145d4c01c5e7d0910f902014`.


## CI recheck — 2026-11-26

- PR #4 / `feature/eight-tab-island` is open. The latest branch head is `a067c24a6319b104facec5170b28aa522ec1af2f`; its Windows build run **#361** (run ID `45856891761`) and Secret history scan run **#167** (run ID `45856891753`) also failed before any workflow step.
- Windows build run **#359** (run ID `45850673537`) and Secret history scan run **#165** (run ID `45850673428`) both failed. Each failed job was retried once.
- The raw Actions API confirms that the two retry jobs for run #359/#165 and the fresh jobs for run #361/#167 all failed within about two seconds with `runner_id: 0`, an empty `runner_name`, and `steps: []`. Job-log downloads return `BlobNotFound`. This points to runner assignment/provisioning failing before any workflow step, not to a reported source-code or test failure. The exact account-side cause is not confirmed because repository Actions/billing settings are not accessible through the available integration.
- The Windows workflow is configured for `windows-latest`; it verifies committed npm/Cargo lockfiles, runs Rust tests, installs dependencies with `npm ci`, invokes the Tauri Windows build, verifies non-empty EXE/MSI outputs and uploads the installers.
- The latest timer-audio regression guard is part of `npm run build`. Source checks assert that custom audio loops, the built-in tone repeats, and stopping the alarm clears the interval and resets audio. This is source-level coverage only; it has not been executed on the current head in Windows CI because no runner was assigned.
- No installer has been produced from this head. Do not treat artifacts from the earlier successful 0.2.7 build as containing these changes.
- Avoid further blind retries until GitHub Actions runner availability and account billing/usage are checked.

## CI and branch refresh — 2026-11-26

- Current PR #4 / `feature/eight-tab-island` head observed through GitHub: `4958754ecfd68c70ec0e7bf897ad09e477796d9e`.
- Current comparison against `main`: **497 commits ahead / 0 behind**. PR #4 is still open and GitHub reports it mergeable; it has not been merged.
- Latest PR-triggered Windows build is run **#362** (run ID `45856970078`); latest Secret history scan is run **#168** (run ID `45856970108`). Both completed with failure.
- The corresponding jobs (IDs `140037792742` and `140037793176`) returned no step details, and GitHub's job-log download returned `BlobNotFound`. Therefore there is no compiler, test, or secret-scan output to diagnose. The precise platform-side failure remains unknown.
- This is not evidence that the current source fails to compile. It also does not establish that the current source builds successfully.
- The last verified installer remains the older 0.2.7 build #252; it does not represent the current head.
- Next gate: resolve GitHub Actions runner/billing/policy availability, then obtain a successful current-head Windows build and secret scan. Do not merge or publish until those checks and the Windows 10/11 runtime checks are complete.

## Qwen answer relevance and chat readability — 2026-12-05

- The chat system instruction now explicitly prioritizes the latest user message, discourages generic/canned replies and tells Qwen not to repeat an earlier answer unless the user asks for it.
- Qwen generation now samples a longer response with moderately higher diversity. If a completed answer is an exact normalized repeat of the previous assistant answer while the user's question has changed, the Worker clears the discarded streamed draft and retries once with a more specific instruction and stronger sampling. The existing cooperative Stop/cancellation path is used by both attempts.
- Chat messages now use a Windows-first Segoe UI Variable/Segoe UI font stack at 16 px with increased line spacing; the composer and status copy are also easier to read.
- Added scripts/verify-chat-quality.mjs to the production build chain. It checks the per-turn prompt, duplicate-response retry/reset protocol and typography. This is a source-level regression guard, not a substitute for running the model on Windows.
- Latest observed Actions runs before this update: Windows build #363 (run ID 45860900175) and Secret history scan #169 (run ID 45860900371), on the prior head 00205b17f9eb4280ec526fc82edab72b8ea3206b. Both failed before any step ran; their jobs had runner_id 0, empty runner names and no steps.
- The most recent verified installer remains the older 0.2.7 build #252. No installer is claimed for the updated source until a current-head Windows workflow succeeds.

## Qwen near-duplicate answer guard — 2026-12-05

- Extended the repeated-answer guard beyond exact normalized equality. Long answers (at least 60 characters and eight meaningful words) now use token-set Jaccard similarity; a similarity of 0.84 or higher triggers one retry when the user's latest question differs from the previous question.
- Short answers are excluded from approximate matching to avoid retrying common one-line responses. The retry still clears the discarded streamed draft and keeps the existing cancellation flow.
- Added regression assertions for the near-duplicate threshold to scripts/verify-chat-quality.mjs.
- Windows build #364 (run ID 47535553114) was still reported in progress at the time of this update, with cargo test shown as the active step and no artifacts published. The GitHub Actions run metadata had not advanced beyond its 2026-12-05 15:19:45Z update; current-head EXE/MSI are not available yet.

## Windows build #365 — diagnosed build-gate mismatch and version reset — 2026-12-05

- Run #365 (commit 3b1f016871e568f4ce4a54ff12d56352e06861ba) successfully assigned a Windows runner. All 16 Rust unit tests passed and npm ci installed 133 packages.
- The production build stopped before TypeScript/Vite because scripts/verify-qwen-stopping.mjs still asserted the Worker’s former inline cancellation catch. The Qwen generation refactor now converts that rejection into an interrupted result inside the shared generator helper, then sends the terminal cancelled event from the request handler. The app code path is consistent; the regression assertion was stale.
- Updated the cancellation regression guard to validate the current helper/result/terminal-event flow and cleanup of the active generation handle.
- Bumped the new candidate from 0.2.7 to **0.2.8** across package.json, package-lock.json, Cargo.toml, Cargo.lock, Tauri config and the visible app footer. The older successful installer remains 0.2.7 and must not be presented as this candidate.
- Added scripts/verify-version-sync.mjs to the production build chain so npm, Cargo, Tauri and both lockfiles cannot silently diverge.
- No 0.2.8 installer exists yet. The updated Windows workflow must pass the full production build, package both NSIS EXE and MSI installers, verify both files and upload the artifacts.

