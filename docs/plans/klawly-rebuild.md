# Klawly rebuild

## Goal
Rebuild Klawly from scratch as its own desktop IDE on the newest stable Code - OSS (1.149.0). Claude is native to the workbench and runs through the user's own installed `claude` CLI (headless, stream-json). Every feature of today's app is kept, and old-vs-new parity checks prove it. The build follows the group's rebuild-from-spec method (blueprint skill, `references/rebuild-method.md`, claude-sync-tools #4). That method replaced the 40-question rebuild exam on 2026-12-05.

## Scope
- In: every part Klawly ships:
  - workbench UI;
  - the runtime and CLI bridge;
  - the permission bridge and checkpoints;
  - the relay and update feed;
  - installers for Windows, macOS and Linux;
  - the /klawly skill and plugin;
  - GitHub sign-in and Open VSX;
  - settings, scripts and CI.
- Out:
  - bundling any Anthropic package (no Agent SDK, no API SDK);
  - any other product's markup, CSS, icons or wording;
  - reusing old code as a base. Builders never see the old code before the final score.

## Approach
1. **Postmortem.** Group what went wrong by cause (lag, crashes, poor engineering, process). Each cause becomes a rule the rebuild must meet: a perf budget, a required test or a gate. The result goes on the canvas decisions page.
2. **Reference capture top-up.**
   - Audit the private reference canvas against the current release notes.
   - Capture only what is missing: light themes, the agents window, inline edit, terminal inline edit, and edge and error states.
   - Paid-only states wait on an owner decision.
3. **Spec pinned to one commit.**
   - The As-is canvas `klawly/v7` is the spec: every screen and state rebuilt from the running app, every non-UI part described. Its old-system commit is `main` at `bd4764f1cd`, recorded in `rebuild/trace.json`.
   - Later commits on main come in as a delta pass, never as a re-read of "the latest".
   - On top of v7, the extractor (the main session) writes four things:
     - **Inventory.** A mechanical list of every route, data store, screen, control, timed job, setting name, permission, signing and store setting, script, CI job and user-facing text. It adds a `seen` line per on-screen behaviour that has no file of its own, found by walking every state of the running app. A second count, from the running app and a second extractor, settles any line that only one count found.
     - **Requirement list.** `R<n>`, each written as given / when / then, with its class, its frame, its build step and its check.
     - **Fixed classes.** signing, permissions, config, security (including sign-in revocation), spend, seeds, scripts-ci, release and rollback, logging, and migration (with a dry run on a copy of a real profile). Each has its own build step or a written "none" with a reason.
     - **Fix-on-purpose list.** Old defects with the wanted behaviour, plus every To-be change (phase 4). Closed before the build starts.
     - **Trace.** `rebuild/trace.json`, checked by `rebuild-trace.mjs`.
4. **To-be canvas (tag `klawly/v8`, gated with `--base klawly/v7`).** It holds:
   - a parity row per reference screen (Port, Covered or Skip, with the reason);
   - the Klawly design spec: `design/LANGUAGE.md`, `design/DECISIONS.md`, `design/PRACTICES.md`, and the Klawly Dark and Light themes;
   - a fresh architecture on 1.149.0 with the CLI runtime.

   Owner-decided To-be change (2026-12-08): **a window owns its processes.** Everything a window starts (terminals, dev servers, the agent and its background commands, and their children) is killed when the window closes or crashes. A reload or update restart keeps them. How: a kill-on-close Job Object on Windows, a cgroup/systemd scope on Linux, process-tree tracking on macOS. VS Code's persistent terminal sessions are off, and each window lists what is running in it. Check on each OS: start a dev server, a detached child and an agent command; close the window; all three are gone. Reload, and all three are still there.

   Every To-be change is either a requirement on the "fix on purpose" list (old behaviour, wanted behaviour) or a named drop with its reason. One issue per change, and one owner approval.
5. **Frozen scorecard and budgets, before the build.**
   - Measured on the old app first: source size, share of tests that run against real services, cost-relevant reads and writes (CLI calls, relay traffic), startup time, input latency, memory, known defects, crash-free sessions, and the list of things that are hard to change. Startup, latency, memory and crash budgets moved here from the old To-be phase.
   - Each build step gets a target. Every phase (1 to 7) gets a token budget written before it starts; one that goes over stops and is reported.
   - One feature is held out of the spec. A fresh builder adds it at the end, and the tokens and lines that takes are the "easy to extend" score.
6. **Rebuild behind the wall.** Four roles: extractor, test-writer, builder and monitor.
   - **Builder.** Works only in a new empty repo: no copied folder, no shared history, no old remote. Each build step it gets one pack: that step's requirements, frames and visible checks.
   - **Monitor.** Screens every message to the builder for old code, old paths and old identifiers.
   - **Test-writer.** Records characterization checks from the old app as a black box, with a fixed clock and fixed ids. 3 in 10 per class are held back from the builder.
   - **Checks the test-writer adds on purpose:** concurrency, moved-clock and offline/online.
   - **Screens** are pixel-compared per step against the v8 frames.
   - The monitor checks and writes on #171: the second count, held-back checks, fix-on-purpose list, scorecard, held-out feature and budgets.
7. **Alpha** as soon as the done rule holds.

Rejected:
- **Keep the 40-question exam as the gate.** The group method dropped it on 2026-12-05: a sample of 40 facts passed canvases that missed whole behaviours. Klawly's sets scored 80%, 55%, 67.5%, 71.25% and 58.75%, and every miss was a gap, not a wrong fact. The exam survives only as the 5-question check in phase 3.
- **Continue on `v5-remake` (1.142.0).** It fell back onto the old code, and an old base keeps the old debt.
- **Bundle the Agent SDK.** It is not open source and not allowed for redistribution; the user's own CLI is.
- **Extension or webview agent.** Claude must be part of the core workbench.

## Phases and proof
| Phase | Done when |
|---|---|
| 1 Postmortem | the decisions page lists every cause with its rule; a reviewer passes it |
| 2 Reference top-up | audit list closed; new frames tagged; paid states captured or marked not captured |
| 3 Spec and trace | `rebuild-trace.mjs rebuild/trace.json` passes. Inventory: 100% of lines map to a requirement or a named drop, and both counts are settled. Every check is recorded failing on an empty repo. A helper with no code access answers 5 "how do I..." questions from the canvas, and each miss is fixed on its frame |
| 4 To-be v8 | `studio-check.mjs --base klawly/v7` passes; trace still passes; every change is on the fix-on-purpose list or a named drop; owner approval recorded |
| 5 Scorecard | old-app numbers measured and written on #171; per-step targets, token budgets and the held-out feature written down before step 1; each later phase's budget written before it starts |
| 6 Rebuild | each step at 100% of its own checks on GitHub runners, held-back checks included at step end; pixel compare passes; a fresh reviewer reads each step's diff; a monitor log shows no old code reached the builder |
| 7 Alpha | done rule: trace passes; parity 100% including held-back checks (minus fix-on-purpose); scorecard met or each miss listed; release signed, installs, starts and runs a first chat through a real `claude` CLI on each OS; permission prompts appear in the real app; one real call per faked service (GitHub sign-in, Open VSX, relay, update feed); the same daily task run in both apps; every drop and "not provable" item listed for the owner before the switch |

## Rules the rebuild runs on
- Fewer than 20 upstream edits, each listed in `UPSTREAM.md`.
- No file over 800 lines (lint).
- The UI never sees stream-json: one small typed adapter owns the CLI protocol.
- Perf budgets are checked on GitHub runners (xvfb + fake CLI) on every PR.
- Every reported bug becomes a saved check before its issue closes.
- Owner decisions live in `DECISIONS.md`; a PR that contradicts one fails review.
- Heavy jobs run off the Mac: laptop WSL first, then the desktop, then runners.
- A rebuild stopped part-way is reported by requirement number: done, in progress, not started.

## Edge cases
- **Old app does not build clean on main.** `build/package-lock.json` pins minimatch 3.1.5, but `build/lib/asar.ts` needs v11. Fix that first as a small change on main, then re-pin the spec to the fixed commit on purpose, recorded in `rebuild/trace.json` (the only allowed move off `bd4764f1cd`). If the fix is not ready, record checks against the last released build instead.
- **`claude` CLI missing or signed out:** a first-run install and sign-in step, no crash.
- **CLI stream-json changes shape:** the adapter's contract tests fail, not the UI.
- **Upstream security release after 1.149.0:** merge cost stays low because upstream edits are few.
- **Reference capture needs a paid seat:** the owner decides; otherwise those frames are marked not captured.
- **A builder question** (a requirement is missing, contradictory or impossible) goes to the monitor, then the extractor. The answer is added to the spec and the requirement list, and the rest of the build continues meanwhile.
- **macOS process that detaches itself on purpose** (a real daemon) can escape the window's process tree. The window lists it as still running instead of hiding it.
- **Not provable by this method:** behaviour under load and behaviour over weeks. Both are listed for the owner and watched in the alpha.
