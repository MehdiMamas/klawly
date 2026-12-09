# Scorecard (phase 5, frozen before step 1)

Old code is the pin `bd4764f1cd` (`rebuild/trace.json`), measured with `git archive`, never main HEAD. Issue counts are today's (2026-12-09), not at the pin. Re-run the static counts with `node rebuild/tools/scorecard-count.mjs`. Umbrella issue: #171. Plan: `docs/plans/klawly-rebuild.md` section 5.

## 1. Old-app numbers (static, measured)

### Source size
Method: `npx cloc` 2.12 on the extracted folders (lines are code lines; blanks and comments excluded); files by `find`.

| Part | Files | Code lines |
|---|---|---|
| Klawly core (5 folders below) | 1,032 | 183,734 (TypeScript 173,133, CSS 10,594) |
| platform/claude | 427 | 69,810 (raw lines) |
| services/claude | 110 | 29,900 |
| contrib/claude | 448 | 113,905 |
| contrib/claudeBackground | 21 | 2,992 |
| contrib/agentsVoice | 38 | 15,937 |
| Other Klawly-owned (theme-klawly, build/klawly, 2 build tests, resources/klawly, plugins, 8 workflows) | 52 | 9,312 |
| `design/` prototype (separate) | 204 | 38,477 |

- Per-folder rows are raw `wc -l`, so they add to more than the cloc total.
- Production TypeScript in the 5 folders (no tests): 599 files, 139,783 lines. Files over 800 lines: 27; over 1,500: 8. Largest: `claudeAgentService.ts` 3,625; `claudeSettingsEditor.ts` 3,267; `claudeTimelineRenderer.ts` 2,809; `claudeComposer.ts` 2,697; `claudeAgentRunner.ts` 2,395. (Matches postmortem row 12, which counted 32 of 1,005 claude-path files.)
- Whole old repo: 21,923 files (`git ls-tree -r`). Upstream size not measured; the copilot extension snapshot dominates it.
- Upstream files edited: UPSTREAM.md names 145 existing files and 4 folders outside Klawly-owned paths; 83 more entries do not exist at the pin (the upstream snapshot commit is not in this repo, so a diff count is impossible). R48 and the postmortem say about 100 edits; the 145 is a ceiling from the list, not a diff. Target: under 20 (R48).

### Tests
Method: `*.test.ts` in the Klawly folders, `build/klawly/test` and 2 `build/lib/test/klawly*` files; cases = lines matching `^\s*(test|it)(\.skip|\.only)?\(`; each file classified by imports and calls (first match wins: child_process, then fetch/server, then fs/tmpdir, else none). Heuristic, not a trace.

| Class | Files | Cases | Share of cases |
|---|---|---|---|
| No process, network or files (fakes, pure logic) | 350 | 2,294 | 82.3% |
| Real temp files | 58 | 371 | 13.3% |
| Real child processes (git, node) | 4 | 46 | 1.7% |
| Real loopback network (own servers) | 6 | 76 | 2.7% |
| Real external service (real `claude`, GitHub, relay) | 0 | 0 | 0% |
| Total | 418 | 2,787 | |

10 more helper or fixture files. 0 static skips, 2 conditional skips (`this.skip()`: `claudePermissionGate.test.ts:491` and `claudeSampleRepo.integration.test.ts:243`). The second is 1 opt-in live-CLI test (`claudeSampleRepo.integration.test.ts:241`, builds a real `createClaudeCliQuery`, runs only with `KLAWLY_LIVE_CLAUDE=1`) that CI never runs, so CI-run tests reach the real CLI 0 times. The 5 files that call `fetch` hit loopback servers only. So the CI-run suite proves nothing about the real CLI or relay; that is a gap the rebuild's seeded-CLI tests (phase 4) must close. Tests that sit in upstream folders are not counted.

### Cost-relevant calls (non-test code at the pin)
- Real `claude` spawns, 6 sites: `claudeCliQuery.ts:189` (turn), `claudeMachineSessionService.ts:49` (60 s timeout), `claudeRuntime.ts:227` (`--version`) and `:290` (`auth status`), `claudeExecutionTarget.ts:439` and `:445` (WSL/SSH wrap). Probe timeout 5 s (`claudeRuntime.ts:14`).
- Relay endpoints, 3: update feed `product.json:36` `updateUrl` (used `darwinSquirrelUpdateService.ts:22`); `POST /api/feedback` (`claudeFeedbackRelay.ts:26`); `GET /api/feedback/status` (`claudeFeedbackRelay.ts:69`). Other network: plugin marketplace `claudePluginService.ts:27,47`; GitHub REST `claudeGitHubRest.ts:25`; sync `klawlySyncNodeHttp.ts:19`.
- Other spawns (not `claude`; complete list of the sites found by grep for `spawn(`, `execFile(`, `execFileSync(`): `gh` at `claudeCheckInvestigator.ts:26`, `claudeGist.ts:60`, `claudeGitHubApi.ts:84`; `git` at `claudeWorktreeGit.ts:26`, `claudeReviewCli.ts:32`, `claudeReviewHost.ts:23`; ssh `claudeRemoteFiles.ts:139`; `git` also at `claudeMachineSessionService.ts:61`; npm and tools in `claudeNoModelHost.ts:27`; OS scheduler `claudeOsScheduleService.ts:28`; hooks `claudeKlawlyHookRunner.ts:130`; worktree setup `claudeWorktreeSetupRunner.ts:90`; status line command `claudeStatusLineRunner.ts:83`; runtime probes `claudeRuntime.ts:181`.

Polling and timers (file:line, period, what it costs):

| Where | Period | Cost |
|---|---|---|
| `claudeUsageRow.ts:109` | 5 min, focused window only | `claude` CLI account overview |
| `claudeSettingsEditor.ts:107` | 60 s, Plan page visible and focused | usage refresh |
| `claudeMachineSessionsViewPane.ts:31` | 15 s | `claude` CLI list per refresh |
| `claudeAutomationService.ts:142`, setting at `:452`, default `claudeAutomationGitHub.ts:20` | 3 min (setting `claude.automations.githubPollMinutes`) | `gh api` per automation |
| `klawlySyncScheduler.ts:11,35` | 5 min | GitHub gist |
| `common/claudeTendPullRequest.ts:45-50`, polled `browser/chat/claudeTendPullRequest.ts:200` | 90 s default (30 to 600, setting `claude.tend.pollSeconds`) | `gh` |
| `common/claudeNoModelTools.ts:28` (used `:170`, `:221`) | 30 s while Watch CI runs | `gh` checks |
| `claudeRuntimeStatus.ts:54`, `claudeSetup.ts:315` | 2 s, install only, stall at 3 min | install probe |
| upstream `abstractUpdateService.ts:449` | 60 min | relay update feed |
| UI-only: `claudeUsageIndicator.ts:19` 60 s; `claudeWorkersViewPane.ts:58` 60 s; `claudeDelegateCard.ts:103` 1 s; status line 300 ms debounce | | no network (status line runs the user's command) |

Rebuild target: no idle poll of the `claude` CLI at all (events or on-demand), every remaining poll listed with its period in one file; relay calls limited to the 3 above.

### Known defects (open issues today)
Method: `gh issue list --state open --limit 1000 --json number,labels`. 47 open: `rebuild-to-be` 15, `enhancement` 14, `bug` 9, no label 9. Open bugs: #123, #120, #113, #106, #104, #102, #100, #98, #87 (two unlabelled test-flake bugs: #144, #145). Closed bug-labelled: 6. The wider history is in the `klawly-history` repo (postmortem: 141 bug and 77 user-feedback issues, 774 issues and PRs in all).

### Hard to change (links)
- Postmortem frames (hub canvas, decisions page): `pm2-lag`, `pm2-crashes`, `pm2-engineering`, `pm2-process`, `pm2-overview` (26 causes, each with rule and check).
- `rebuild/fix-on-purpose.md` F1 to F15 (huge files F10, fork drift F12, package bloat F8, and the rest).
- Postmortem row 12: 13 UI files depend on the stream-json shape; row 14: fork drift, every merge; row 2: package size.
- The 8 files over 1,500 lines above, led by `claudeAgentService.ts` (3,625).

## 2. Runtime budgets

Old-app column is **pending: needs the old app running (laptop)**; nothing was run on this PC. Phase 5 is therefore not complete for runtime: the baselines below are filled by `perf-run.mjs` on the same GitHub runners that judge the gate, and frozen in S13 (R47).

**Reference machine (the only place a budget is judged):** a GitHub-hosted runner, `windows-2022` for the Windows job and `macos-14` for the Mac job, plus `ubuntu-22.04` under xvfb for the portable perf job, each running the build against the seeded fake CLI (plan rule: "Perf budgets are checked on GitHub runners (xvfb + fake CLI) on every PR"). Baseline and gate are measured on the same machines: the old app's baseline comes from `perf-run.mjs` run against the old build on these same runners (never from the laptop, whose hardware differs). Laptop numbers are reference only, never a baseline and never a gate. Every budget must pass on each named runner it applies to (`windows-2022`, `macos-14`, `ubuntu-22.04`); passing on one is not enough.

**Harness and method:** one script, `rebuild/tools/perf-run.mjs` (written in phase 6 step S1, not yet in the repo), launches the app with a clean profile, reads the startup timers from the app's own performance marks, drives a recorded 500-turn chat through the fake CLI, records key-to-paint and longest main-thread task with the Chromium tracing API, samples RSS of all app processes once a second, and runs 10 times; the value judged is the median of 10 (p95 inside the run for latency).

**Which wins:** until a baseline exists, the absolute target is the gate. Once the baseline is frozen, the gate is the stricter of the two: the absolute target, or baseline + 10%. A build that misses either fails the PR check.

| Budget | Old app | Target (gate) | Reference |
|---|---|---|---|
| Start to usable composer | pending | at most 3 s, median of 10 | VS Code docs list 1.6 GHz and 1 GB RAM minimum and a disk footprint under 500 MB ([requirements](https://code.visualstudio.com/docs/supporting/requirements)); no published Code - OSS startup number; our own target |
| Key to paint, p95, 500-turn chat | pending | at most 50 ms | our own target |
| Longest main-thread task, S6 review open on a 1,000-file diff | pending | at most 50 ms | our own target (the 50 ms long-task line used by browsers) |
| Idle memory (one window, no folder) | pending | interim cap: at most 600 MB RSS, all app processes summed, until the baseline is frozen; then the stricter of the cap or baseline + 10% | our own number, set only so a gross regression fails before a baseline exists (an Electron window with the renderer, main and extension host starts near a few hundred MB); the VS Code wiki gives no values ([Performance Issues](https://github.com/microsoft/vscode/wiki/Performance-Issues)). Revisit once S13 freezes the baseline |
| 8 agents running | pending | at most 2 GB RSS (all processes, summed) | our own target (postmortem row 1) |
| First streamed token painted | pending | at most 100 ms after the fake CLI emits it | our own target |
| Crash-free sessions | pending | at least 99.5%; **watched in alpha, not a build gate**: a session is one app launch to quit, counted from the relay's crash reports (h#1252 shows the report path) against launches seen by the update feed | our own target (postmortem row 8) |
| Package | 2,432 files and 647 MB (Windows, h#659); macOS never measured | at most 2,432 files and 647 MB, target 500 MB; `check-package` fails above | VS Code download under 200 MB ([requirements](https://code.visualstudio.com/docs/supporting/requirements)) |

Honest note: no authoritative published Code - OSS startup, latency, memory or crash-rate numbers exist; the Microsoft pages only describe how to measure. So the only real baseline is the old app run through `perf-run.mjs` on the GitHub runners.

## 3. Per-step targets (S1 to S13)
Every step also keeps: no file over 800 lines; typecheck and `check-names` clean; the step's checks from `requirements.md` pass; no new upstream edit beyond the shared cap (fewer than 20 across the whole build, R48).

| Step | Requirements | Target for the step |
|---|---|---|
| S1 Shell and upstream base | R1, R2, R48, R80 | Klawly code only in the 6 allowed folders (R1); upstream edits under 20 and counted by a script; app launches |
| S2 Runtime and CLI bridge | R3 to R7 | Turn runs against a seeded fake CLI and once against the real CLI; stall notice at 60 s, no kill while a command runs; no idle CLI polling |
| S3 Permissions and secret guard | R8 to R13, R69, R71 | Permission matrix test covers every mode and tool; 0 secret leaks in the guard tests; 0 high CodeQL findings |
| S4 Chat surface | R14 to R18, R56, R57, R62, R66, R73 | First token painted at most 100 ms; key to paint p95 at most 50 ms in a 500-turn chat; pixel diff at most 0.1% per approved frame |
| S5 Sessions, history, checkpoints | R19 to R21 | Profile and history survive restart and update; restore is byte-identical |
| S6 Review, git, GitHub | R22 to R24, R70, R75 | Review open on a 1,000-file diff with longest main-thread task at most 50 ms; every spawned `git`/`gh` has a timeout |
| S7 Agents | R25 to R27, R49 to R55, R58, R59, R61, R65, R72 | Stop ends the turn and all it started; 0 child processes alive 5 s after window close; 8 agents at most 2 GB RSS |
| S8 Automations, jobs, limits, spend | R28 to R31, R68 | Every poll listed with its period; spend numbers match CLI output in a test; no poll when window unfocused |
| S9 Settings, accounts, customization, CLI, deeplinks | R32 to R35, R63, R64, R67, R74, R77 | Settings round-trip tests; deeplink matrix passes. R77 is held out (see `held-out.md`) |
| S10 Plugins, skill, sign-in, Open VSX, hooks | R36 to R38, R76 | Sign-in token never in logs; hooks time-limited; plugin fetch has a timeout |
| S11 Relay, feedback, update feed, sync | R39, R40, R60, R78 | Feedback screenshot at most 1 MB, upload does not lock the form; 3 relay endpoints only |
| S12 Installers, signing, release, CI and scripts | R41 to R44, R79 | Package at most 2,432 files and 647 MB (target 500); PR check at most 15 min; icons identical by hash on every OS |
| S13 Cross-cutting: logging, seeds, migration | R45 to R47 | Old profile migrates losslessly; baseline numbers in section 2 filled in and frozen |

## 4. Token budgets per phase
"Tokens" are model tokens spent by builder and helper sessions, not human time. Budgets are ceilings; a phase that hits 80% stops and reports. Sizes are from section 1.

| Phase | Budget |
|---|---|
| 1 to 4 | done, actual not tracked |
| 5 (this scorecard) | 1.5 M. Mostly reading and counting; the static counts are scripted, so rerunning costs ~0 |
| 6 per step | 8 M for a small step (S1, S5, S10, S13), 15 M for a mid step (S2, S3, S8, S9, S11, S12), 25 M for a large step (S4, S6, S7). Reason: the old code is 140 k production lines; a rebuild writes about the same lines at 10 to 15 tokens each (about 1.5 to 2 M for output), and reading the spec, writing tests (2,787 old cases) and two fix rounds multiply that by about 5; large steps carry the most requirements (S7 has 15) |
| 7 (parity, perf, polish) | 10 M. Pixel-diff and old-vs-new comparison runs, plus two fix rounds per failing frame; capped so polish cannot grow into a second build |

Sum ceiling for phases 5 to 7: 208.5 M (5: 1.5; 6: 4 small steps x 8 = 32, 6 mid x 15 = 90, 3 large x 25 = 75, so 197; 7: 10). If a step is on track to exceed its budget, stop and report; do not widen scope.

Overall: the held-out feature's own 4 M tokens (section 5) are on top of that ceiling, so 208.5 M + 4 M = **212.5 M overall**.

## 5. Held-out feature
R77 (settings import), spec in `requirements.md` line 464, rules in `held-out.md`. Builder packs are built by `rebuild/tools/pack.mjs` from requirements, inventory lines, frames and strings, with R77 and everything it owns removed (the 4 import commands, the setup-card import link in R3, the R15 count, the import frame and its strings); `node rebuild/tools/pack.mjs --self-test` fails on any leak. No pack generator existed before this phase; `pack.mjs` is new.

**Score ("easy to extend"):** a fresh builder adds R77 after S13 from its spec alone. Budget: at most 4 M tokens, at most 2,000 production lines (the old feature was 2,804 lines in 3 files: 1,761 + 918 + 125), no file over 800 lines, 0 upstream edits, 0 edits to other features' files except the one place that registers its commands and the setup-card link. Its check (fixture import, skip reasons and counts, byte-identical undo) must pass first try or within 1 fix round.

## Counters (why numbers differ)
- Files in the 5 core folders: 1,044 by `find` (every file), 1,032 by cloc (recognised languages only: 1,017 TypeScript, 14 CSS, 1 SVG; 12 are other types).
- Code lines: 183,734 is the cloc sum including 7 SVG lines; TypeScript plus CSS alone is 183,727.
- Other Klawly-owned: 53 files by `find` and `git ls-tree` (51 in the 5 folders plus 2 build tests), 52 by cloc.
- `design/`: 207 files by `ls-tree`, 204 by cloc.
- Per-folder rows in section 1 are `wc -l` raw lines (blanks and comments included); production TypeScript lines are also `wc -l`. `scorecard-count.mjs` gives the tests, skips, production size, over-800 count and the upstream count; cloc gives the code-line table.

## Pending
- Old-app startup, key-to-paint, long-task, idle memory, 8-agent RSS, crash-free rate: need the old app run through `perf-run.mjs` on the GitHub runners. **Phase 5 runtime part is not done.**
- `rebuild/tools/perf-run.mjs` is named in the method but is written in phase 6.
- macOS package size (h#697 open).
- Issue counts at the pin (only today's counted).
- UPSTREAM.md count is a path list, not a diff, because the upstream snapshot commit is missing.
