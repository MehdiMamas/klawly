# Klawly rebuild

## Goal
Rebuild Klawly from scratch as its own desktop IDE on the newest stable Code - OSS (1.149.0), with Claude native to the workbench and driven through the user's own installed `claude` CLI (headless, stream-json). Every feature of today's app is kept, checked by an old-vs-new parity diff. The build works only from one approved design canvas.

## Scope
- In: every part Klawly ships: workbench UI, runtime and CLI bridge, permission bridge and checkpoints, relay and update feed, installers for Windows, macOS and Linux, the /klawly skill and plugin, GitHub sign-in, Open VSX, settings, scripts and CI.
- Out: bundling any Anthropic package (no Agent SDK, no API SDK); any other product's markup, CSS, icons or wording; reusing old code as a base (it is reference only after the final score).

## Approach
1. Postmortem: group what went wrong by cause (lag, crashes, poor engineering, process); each cause becomes a rule the rebuild must meet (a perf budget, a required test, or a gate). Recorded on the canvas decisions page.
2. Reference capture top-up: audit the private reference canvas against current release notes and capture only what is missing (light themes, agents window, inline edit, terminal inline edit, edge and error states). Paid-only states wait on an owner decision.
3. As-is canvas of today's Klawly from `main` (tag `klawly/v7`), every screen and state rebuilt from the running app, every non-UI part described, passing the rebuild exam.
4. To-be canvas (tag `klawly/v8`): a parity row per reference screen (Port, Covered or Skip, with reason), the Klawly design spec (`design/LANGUAGE.md`, `design/DECISIONS.md`, `design/PRACTICES.md`, Klawly Dark and Light themes), a fresh architecture on 1.149.0 with the CLI runtime, and budgets for startup, input latency, memory and crash-free sessions. One issue per change. One owner approval.
5. Rebuild in phases from the approved canvas only; builders never read the old code until the final score.
6. Ship an alpha as soon as the work is green.

Rejected:
- Continue on `v5-remake` (1.142.0): it fell back onto the old code; an old base keeps the old debt.
- Bundle the Agent SDK: not open source and not allowed for redistribution; the user's own CLI is.
- Extension or webview agent: Claude must be part of the core workbench.

## Phases and proof
| Phase | Done when |
|---|---|
| 1 Postmortem | decisions page lists every cause with its rule; reviewer passes it |
| 2 Reference top-up | audit list closed; new frames tagged; paid states captured or marked not captured |
| 3 As-is v7 | `studio-check.mjs` passes; rebuild exam passes (0 wrong facts, 0 decision gaps) at the frozen tag SHA |
| 4 To-be v8 | gate and a new exam set pass; owner approval recorded |
| 5 Rebuild | per-phase tests green on GitHub runners; parity diff of every feature empty; daily-task run in both apps; fresh review of the diff |
| 6 Alpha | release built and signed; install and first chat checked on each OS |

## Rules the rebuild runs on
- Upstream edits under 20, each listed in `UPSTREAM.md`.
- No file over 800 lines (lint).
- The UI never sees stream-json: one small typed adapter owns the CLI protocol.
- Perf budgets checked on GitHub runners (xvfb + fake CLI) on every PR.
- Every bug reported becomes a saved check before its issue closes.
- Owner decisions live in `DECISIONS.md`; a PR that contradicts one fails review.
- Heavy jobs run off the Mac (laptop WSL first, then desktop, then runners).

## Edge cases
- `claude` CLI missing or signed out: first-run install and sign-in step, no crash.
- CLI stream-json changes shape: the adapter's contract tests fail, not the UI.
- Upstream security release after 1.149.0: merge cost stays low because upstream edits are few.
- Reference capture needs a paid seat: owner decides; otherwise those frames are marked not captured.
