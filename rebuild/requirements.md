# Requirements at bd4764f1cd

Each is given / when / then, with class, canvas frame, build step and check. The check text says what the test-writer role must write in phase 4; none exists yet (failsOnEmpty is declared, not proven).

## S1 Shell and upstream base

### R1 (behaviour)
- Given: a fresh install of the fork with the agent turned on
- When: the window opens
- Then: Klawly code lives in the Claude platform, service and workbench-contribution folders only, and edits to upstream files stay a short listed set
- Frame: architecture/arch-er
- Check: a count check of listed upstream edits (target under 20) and a launch check on the merge PR

### R2 (behaviour)
- Given: the workbench is open in dark or light
- When: any workbench screen is drawn
- Then: it matches the approved frame within 0.1% differing pixels
- Frame: screens/app-keyboard-agent-empty
- Check: per-frame pixel compare against the approved screen frame

## S2 Runtime and CLI bridge

### R3 (behaviour)
- Given: the user has no claude program, or is signed out
- When: the app starts
- Then: a setup card replaces the composer in phases missing, signed-out and waiting-sign-in, and the composer returns on ready
- Frame: architecture/arch-setup-runtime
- Check: state test over the five phases with a fake claude probe

### R4 (behaviour)
- Given: a chat turn is started
- When: the runtime spawns the CLI
- Then: one stream-json process per chat; Stop sends SIGINT; close sends SIGTERM then SIGKILL after 3000 ms; the UI never imports the agent SDK or child_process
- Frame: architecture/arch-runtime-cli
- Check: fake CLI test for spawn, stop, close and stream normalization; import-boundary lint

### R5 (behaviour)
- Given: the CLI reports a rate limit or credits out
- When: a turn fails with a usage limit
- Then: a calm warning banner (not the red error) with the window title, the reset time and Retry; the partial answer is kept
- Frame: architecture/arch-limits
- Check: normalizer test over the window and status maps with a fake CLI

### R6 (behaviour)
- Given: a turn is silent for a long time
- When: 60 s pass with no output
- Then: a stall notice shows by 60 s, nothing is killed while a background command runs, and the turn can resume (old app killed at 600 s with no warning)
- Frame: decisions/pm2-crashes
- Check: silent fake CLI: notice by 60 s, no kill, resume works

### R7 (behaviour)
- Given: the CLI dies mid-turn
- When: the process exits unexpectedly
- Then: a crash card offers Review changes and the session stays recoverable
- Frame: decisions/pm2-crashes
- Check: kill fake CLI mid-turn test

## S3 Permissions and secret guard

### R8 (permissions)
- Given: Claude asks to use a tool
- When: the local bridge receives POST /mcp/{token}/klawly_permission or POST /hook/{token}/{event}
- Then: the request is answered per the active permission mode and stored grants (session and workspace), and a GET returns 405
- Frame: architecture/arch-permission-bridge
- Check: bridge test over modes and grants with a fake CLI client

### R9 (permissions)
- Given: a chat is in one of the permission modes
- When: a tool call needs approval
- Then: the mode matrix decides allow, ask or deny exactly as in the As-is matrix, including Allow Everything
- Frame: architecture/arch-permissions-modes
- Check: matrix test and key-event test for the approval controls

### R10 (security)
- Given: the bridge is listening
- When: any other process connects
- Then: only 127.0.0.1 with the random per-run token in the path is served; a wrong token is refused
- Frame: architecture/arch-permission-bridge
- Check: loopback and token test

### R11 (security)
- Given: an attachment, paste, diff or MCP form answer is about to leave for Claude
- When: a secret-like value is found and the setting is not exactly false
- Then: a warning dialog offers Send Anyway, Remove Secrets (replaced with [redacted]) or Cancel; with the setting off or no match nothing shows
- Frame: architecture/arch-secret-guard
- Check: secret fixtures through chat send, action send and MCP form

### R12 (security)
- Given: a sign-in or session exists
- When: the user signs out or the token is revoked
- Then: no credential file is read by the UI and a revoked sign-in is shown as signed out, not retried silently
- Frame: architecture/arch-signin-marketplace
- Check: credential-read lint plus a revoked-token test

### R13 (behaviour)
- Given: Auto is on
- When: a tool call or plan step is judged
- Then: the Auto guards act at their fixed amounts and hand control back to the user otherwise
- Frame: architecture/arch-auto-guards
- Check: guard state test

## S4 Chat surface

### R14 (behaviour)
- Given: the Agent pane is open
- When: the user types, sends, stops, and attaches
- Then: the composer, timeline, tool rows and thought rows render and repaint live; the first streamed token paints within 100 ms (proposal); part ids are unique per turn
- Frame: screens/app-agent-at-terminal
- Check: streaming UI test with a fake CLI

### R15 (behaviour)
- Given: the user uses the keyboard
- When: any Klawly command id is invoked
- Then: each of the 69 command ids and its keybinding does what the As-is canvas shows
- Frame: screens/app-keyboard-agent-empty
- Check: command-id table test

### R16 (behaviour)
- Given: the composer holds text and attachments
- When: Enter, mode switch, model and effort pickers are used
- Then: the envelope sent matches the picked mode, model and effort; a link never sends, it only fills the composer
- Frame: architecture/arch-sw-e-composer-strips
- Check: composer envelope test

### R17 (behaviour)
- Given: any chat overlay, palette or menu opens
- When: the user opens, searches and dismisses it
- Then: each overlay shows the same rows, empty states and focus order as the As-is frame
- Frame: screens/app-agent-bypass-mode-menu
- Check: frame pixel compare plus focus-order test

### R18 (behaviour)
- Given: voice is enabled
- When: the user dictates or speaks to an agent
- Then: the voice keys (agents.voice.*, claude.voice.*) keep their effect: hands free, progress, language, turn rules
- Frame: architecture/arch-dictation
- Check: voice setting test with a fake backend

## S5 Sessions, history, checkpoints

### R19 (behaviour)
- Given: chats exist on disk
- When: the app restarts or the user searches
- Then: chats reload from events.jsonl, session.json and reviews.json; search needs 3 characters, bounds 20,000 chars per entry, and removes secrets
- Frame: architecture/arch-cf-persistence
- Check: session store and search-index test

### R20 (behaviour)
- Given: a turn is about to change files
- When: the agent writes or a shell command may change files
- Then: original bytes are stored per turn (content-addressed blobs, 30 day retention); Rewind restores working-tree bytes only, lists later user edits as conflicts first and never touches the git index
- Frame: architecture/arch-checkpoints
- Check: checkpoint capture and restore test with conflict case

### R21 (behaviour)
- Given: the CLI session is Stopped or a parent waits on helpers
- When: Stop is pressed
- Then: Stop ends the turn and everything it started and a waiting parent always resumes (old app: stuck agents)
- Frame: decisions/pm2-crashes
- Check: state-machine test for Stop and resume

## S6 Review, git, GitHub

### R22 (behaviour)
- Given: a diff exists
- When: the user opens Review
- Then: findings, severities, accept and reject behave as in the As-is frames, and klawly review exits 0, 1, 2 or 3 as specified
- Frame: architecture/arch-sw-d-review-panels
- Check: review model test plus CLI exit-code test

### R23 (behaviour)
- Given: a repo is open
- When: the git actions, merge conflicts and pull request actions run
- Then: branch, commit, push, PR and conflict helpers keep their prompts and results
- Frame: architecture/arch-sw-h-merge-status
- Check: git fixture repo test

### R24 (behaviour)
- Given: a PR is being watched
- When: checks change
- Then: the CI wait polls every 30 s and the GitHub poll runs every 3 minutes with conditional (ETag) requests
- Frame: architecture/arch-sw-h-github-cards
- Check: fake GitHub server test

## S7 Agents: background, worktrees, delegates, machine sessions, remote, plans, compare, goal loop

### R25 (behaviour)
- Given: several agents run
- When: background agents, helpers, worktrees, machine sessions, remote files, plans, compare and the goal loop are used
- Then: each keeps its state machine, limits and screens as in the As-is frames
- Frame: architecture/arch-sw-c-workers-view
- Check: state-machine tests per feature

### R26 (behaviour)
- Given: a chat delegates work
- When: the ladder, tier models and cost watcher run
- Then: delegation keys (klawly.delegation.*) decide the worker, model and when to stop
- Frame: architecture/arch-sw-a-delegate-tiers
- Check: delegation table test

### R27 (behaviour)
- Given: a window owns processes
- When: the window closes, reloads or updates
- Then: processes started by the window are gone 5 s after close and survive a reload (kill-on-close job object on Windows, scope on Linux, process-tree tracking on macOS); the window lists what runs in it
- Frame: architecture/arch-sw-i-process-lifetime
- Check: per-OS job: start dev server, detached child and agent command, close, count alive at +5 s

## S8 Automations, jobs, limits, spend

### R28 (behaviour)
- Given: automations exist
- When: the minute tick fires
- Then: schedules use five-field local-time cron, refuse the listed bad forms with the exact messages, catch up a gap over 5 minutes, and use a 60 s lease with a 20 s heartbeat
- Frame: architecture/arch-jobs
- Check: cron grammar table test and lease test with a fake clock

### R29 (behaviour)
- Given: an automation has an OS schedule or run-at-login
- When: it is saved
- Then: a launchd plist, a Windows task or a systemd timer is written per OS and klawly automations run is the entry
- Frame: architecture/arch-automations-schedule
- Check: per-OS schedule writer test

### R30 (spend)
- Given: Auto is on and a chat tree spends money
- When: the cost reaches the notify amount (default 25 USD) or the stop amount (default 50 USD, range 1 to 10000)
- Then: notify shows a notice and Auto carries on; stop halts every helper and waits; Raise Limit adds the amount again; invalid values fall back to the default
- Frame: architecture/arch-auto-guards
- Check: cost guard table test including stop-before-notify

### R31 (behaviour)
- Given: plan usage is shown
- When: the usage poll runs every 5 minutes with focus
- Then: limit windows session, week, weekOpus, weekSonnet map as in the As-is table and never invent a status
- Frame: flow/sc-limit
- Check: limit map test

## S9 Settings, accounts, customization, CLI, deeplinks

### R32 (config)
- Given: a user has settings from the old app
- When: the new app reads them
- Then: all 168 setting keys keep key, default, type and scope (APPLICATION or WINDOW) so old settings still apply
- Frame: architecture/arch-settings
- Check: settings schema diff of old vs new key list

### R33 (behaviour)
- Given: a klawly:// link is opened
- When: agent/new, agent/open or agent/import arrives
- Then: params are clipped and validated (prompt 8000, folder 1024, absolute path, session id rules), the composer is filled but never sent, and an agent-off window shows the notice
- Frame: architecture/arch-deeplinks-handoff
- Check: link parser table test

### R34 (behaviour)
- Given: the user runs the klawly command line
- When: chat, review, automations run, --agents-layout or --background-start is passed
- Then: each command behaves as in the As-is table
- Frame: architecture/arch-cli
- Check: CLI argument test

### R35 (behaviour)
- Given: Settings is open
- When: any Klawly settings group is shown
- Then: group names, labels and defaults match the As-is frames
- Frame: architecture/arch-sw-e-settings-editor
- Check: frame pixel compare

## S10 Plugins, skill, sign-in, Open VSX, hooks

### R36 (behaviour)
- Given: the plugin catalog is shown
- When: install, enable and remove run
- Then: the catalog is cached 5 minutes with ETag fetch and the bundled klawly skill is offered
- Frame: architecture/arch-plugins-skill
- Check: plugin service test with a fake catalog

### R37 (behaviour)
- Given: the user signs in or opens Open VSX
- When: sign-in and marketplace run
- Then: the sign-in terminal flow and the Open VSX marketplace entries match the As-is flow
- Frame: architecture/arch-signin-marketplace
- Check: sign-in state test with a fake CLI

### R38 (behaviour)
- Given: Claude fires a hook event
- When: the bridge receives it
- Then: a registered handler answers JSON 200 and an unknown event answers as specified
- Frame: architecture/arch-hooks
- Check: hook table test

## S11 Relay, feedback, update feed, sync

### R39 (behaviour)
- Given: a tester sends feedback or the app checks for updates
- When: the relay is called
- Then: feedback posts to /api/feedback with a bearer token and client key, status checks ban and sign-in, auto-send retries at 5 min, 30 min then hourly, and the alpha update feed answers the app
- Frame: architecture/arch-relay-update
- Check: fake relay test including throttled upload that keeps the UI interactive (screenshot up to 1 MB proposal)

### R40 (behaviour)
- Given: sync is turned on (default off)
- When: a pass runs every 5 minutes or 3 s after a change
- Then: resources merge 3-way with retries, conflicts are kept as files, the token is OS-encrypted, and secrets are not pushed
- Frame: architecture/arch-klawly-sync
- Check: sync engine test with a fake GitHub store

## S12 Installers, signing, release, CI and scripts

### R41 (signing)
- Given: a macOS build is made
- When: package.yml runs with mac-signing auto
- Then: a Developer ID identity and the notary profile are used when present, otherwise ad-hoc; Windows is unsigned and Linux is a tar.gz; the old gaps are recorded, not hidden
- Frame: architecture/arch-installers
- Check: signing-mode selection test and a codesign or file check per OS artifact

### R42 (release)
- Given: a release tag is given
- When: the package workflow runs
- Then: tag format v<version>-alpha.<n> or -beta.<n> is checked, quality alpha is stamped, notes and held-feature checks run, SHA256SUMS.txt is uploaded and the beta link is in the notes
- Frame: architecture/arch-installers
- Check: release check scripts plus a dry-run workflow

### R43 (scripts-ci)
- Given: a PR is opened
- When: CI runs
- Then: the eight workflows (ci, codeql, dependency-scan, heavy-tests, klawly-capture, package, pr-ripple, scorecard) and the build/klawly scripts keep their jobs, and a build/ dependency bump runs npm ci and typecheck in its folder
- Frame: architecture/arch-ci-gates-1
- Check: workflow list diff old vs new and a per-script smoke test

### R44 (behaviour)
- Given: a package is built
- When: check-package runs
- Then: every shipped icon is generated from one source mark and package size stays at or under the measured Windows ceiling (2,432 files, 647 MB; proposal target 500 MB, no Copilot or SDK payload)
- Frame: decisions/pm2-lag
- Check: check-icons and check-package jobs

## S13 Cross-cutting: logging, seeds, migration, process ownership

### R45 (logging)
- Given: the app runs in production
- When: an error or a CLI death happens
- Then: it is logged with the session id and no secret, reaches the crash card and can be attached to a feedback report
- Frame: decisions/pm2-engineering
- Check: log redaction test with secret fixtures

### R46 (migration)
- Given: a profile made by the old app
- When: the new app starts or updates
- Then: settings migrations (long-paste, keybindings preset, Auto enable), agent database schemaVersion 2, checkpoint schema and the sign-in all survive
- Frame: decisions/pm2-crashes
- Check: dry run on a copy of a real profile on each OS

### R47 (behaviour)
- Given: tests run
- When: any test is written
- Then: tests use a fake clock, wait on no animation frames, and leak checks fail on any undisposed store
- Frame: decisions/pm2-engineering
- Check: leak and fake-clock lint
