# Requirements at bd4764f1cd

Each is given / when / then, with class, canvas frame, build step and check. The check text says what the test-writer role must write in phase 4; no check exists yet.

## S1 Shell and upstream base

### R1 (behaviour)
- Given: the rebuild adds Klawly code
- When: a source file is added or moved
- Then: Klawly code lives only in src/vs/platform/claude, src/vs/workbench/services/claude, src/vs/workbench/contrib/claude, contrib/claudeBackground, contrib/agentsVoice and contrib/klawly; every other folder is upstream and untouched here
- Frame: architecture/arch-er
- Check: folder-membership lint: a new source file path starts with one of those six folders or the build fails

### R2 (behaviour)
- Given: the workbench is open in dark or light
- When: any workbench screen is drawn
- Then: it matches the approved frame within 0.1% differing pixels
- Frame: screens/app-keyboard-agent-empty
- Check: per-frame pixel compare against the approved screen frame

### R48 (behaviour)
- Given: a rebuild is merged onto a new upstream release
- When: the upstream-edit list is counted
- Then: fewer than 20 upstream files are edited, each listed in UPSTREAM.md with its reason (proposal; the old app edited about 100)
- Frame: architecture/arch-er
- Check: script that counts files changed against the upstream tag that are not in the six Klawly folders and fails at 20 or more or when one is not listed, plus a launch check on the merge PR

### R80 (behaviour)
- Given: the source tree is built
- When: the size and import checks run
- Then: no source file is longer than 800 lines (proposal; the old claudeAgentService.ts had 3,625) and the UI never imports stream-json types, only the normalized Claude protocol
- Frame: decisions/pm2-engineering
- Check: line-count lint over the six Klawly folders and an import-boundary lint on the stream-json type names

## S2 Runtime and CLI bridge

### R3 (behaviour)
- Given: the user has no claude program, or is signed out
- When: the app starts
- Then: there are five phases. checking: no probe has answered yet, no card, the composer stays. missing: Claude Code is not installed, a card replaces the composer, heading "Set up Claude to use the agent", buttons "Install Claude Code" and "Detect Again", link "Choose Claude Code Location...", intro line "The agent runs on Claude Code, installed on this computer.". While the installer runs the card has "Show Installer" and "Cancel Install" and no "Choose Claude Code Location..." link; after a failed install it has "Retry Install", "Show Installer" and "Detect Again"; otherwise (a stalled install) "Retry Install", "Show Installer" and "Cancel Install". signed-out: installed but not authenticated, a card replaces the composer, heading "Sign in to Claude", intro line "Your Claude account powers the agent and sets its usage limits.", buttons "Sign in to Claude" and "Detect Again". waiting-sign-in: a sign-in terminal is open, a card replaces the composer, heading "Finish signing in to Claude", note "Complete the sign-in in the terminal and your browser. Klawly checks again when the sign-in ends or when you come back to this window.", buttons "Check Again" and "Cancel". ready: installed and authenticated, the composer returns. "Continue without AI" shows in missing and signed-out and is hidden while the installer runs. Two optional links sit under the buttons: "Import settings from EDITORS..." (only when another editor with settings was found and the import is not done) and "Sign in with GitHub (optional)" (only when GitHub sign-in is available)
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
- Then: a crash card offers a Review changes button (the old card has none) and the session stays recoverable; target crash-free sessions at least 99.5% (proposal, frozen at phase 5)
- Frame: decisions/pm2-crashes
- Check: kill fake CLI mid-turn test: the card shows Review changes and Resume works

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
- Then: the decision is mode policy first, then host level. Mode policy (tool class: Agent and Debug / Ask / Plan): read files: allow / allow / allow; write files in the workspace: host level decides / deny with "Denied by the IDE: Ask mode never changes files (TOOL). Nothing was changed and the mode was not switched. Answer by reading, searching and running commands only. The user can switch the mode to Agent to allow changes." (source claudeModePolicy.ts:180). When a path is known the message is "Denied by the IDE: Ask mode never changes files, TOOL then PATH. Nothing was changed and the mode was not switched. Answer without editing; the user can switch to Agent to allow changes." (source claudeToolPolicy.ts:576) / allow only for plan files (the *.plan.md suffix, the .claude/plans folder and the legacy .klawly/plans folder (both accepted), Klawly plan folder, Claude plan folders), else deny with "Plan mode only writes plan files." and the model message "Denied by the IDE: Plan mode only writes plan files (*.plan.md, .claude/plans/, Klawly's plan folder, or Claude's plan folder), not PATH. Nothing was changed and the mode was not switched. Put the plan in your reply or in a plan file. Press Build to run the plan in Agent mode, or switch the mode yourself." (claudeToolPolicy.ts:582); shell command: ask / ask / ask; network and web tools: ask / allow / allow; Klawly merge gate: allowed / denied unless dry_run is true / allowed; snapshots: yes / no / yes; NotebookEdit, Write, Edit and MultiEdit are also disallowed to the SDK in Ask, and NotebookEdit in Plan. Host level defaults: read workspace allow, write workspace ask, write outside workspace ask, safe shell allow (read-only commands such as cat, ls, grep and read-only git subcommands), destructive shell ask, network ask. Levels: strict (the default of claude.agent.defaultPermissionMode: outside-workspace writes, destructive shell and network all deny), prompt, acceptEdits and auto (workspace writes allow; auto needs a trusted workspace), allowEverythingExceptCredentials and allowEverything (fall back to prompt when the workspace is untrusted or the warning is not acknowledged; allowEverything runs unasked only in Agent mode). Credential paths and blocked read-rule paths always ask or deny. claude.agent.autoApproveWorkspaceReads false makes reads ask. TodoWrite, Task, Agent, NotebookRead, BashOutput and Klawly own tools need no card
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
- Given: a sign-in exists and the CLI reports it revoked or expired
- When: the account status is read (claude auth status, 15 s timeout) or the user signs out
- Then: the account shows as signed out and the setup card phase signed-out appears, with no silent retry; Sign In runs claude auth login with CLAUDE_CONFIG_DIR set per account; the UI never reads a credential file
- Frame: architecture/arch-signin-marketplace
- Check: credential-read lint plus a revoked-token test with a fake claude probe

### R13 (behaviour)
- Given: Auto is on and a chat grows large or a plan step is judged
- When: the context size is checked after each turn
- Then: Context guard: cap setting claude.auto.context.capTokens default 150000, min 20000, max 1000000; an invalid value falls back to 150000 and a valid one is rounded down. Effective cap = min(cap, 80% of the model window, rounded down). A nudge "Context Is Getting Large" shows at 80% of the effective cap. At or above the cap, when idle, /compact runs once per chat and logs "[auto] context handoff: session <id> compacted at <used> of <cap> tokens". Other Auto guards (cost) are R30 and review rounds are claude.auto.review.maxRounds 1 to 5, default 2
- Frame: architecture/arch-auto-guards
- Check: guard table test with a fake clock: values 19999, 20000, 150000.5, 1000001 and NaN; nudge at 80%; one /compact per chat

### R69 (permissions)
- Given: A managed-settings file or policy value is present on the machine.
- When: A chat starts or the user picks Allow Everything.
- Then: Pass the policy tier with the sandbox keys above to Claude Code, and refuse Allow Everything whenever disableBypassPermissionsMode is disable in any managed source. Facts: claude.managedSettings is read from the policy value only, as JSON text or an object; invalid JSON or a non-object means unset. The policy tier handed to Claude Code is the settings object; sandboxEnabled true adds sandbox.enabled=true and sandbox.failIfUnavailable=true; allowUnsandboxedCommands false adds sandbox.allowUnsandboxedCommands=false; undefined when empty. Defaults: sandbox.enabled false, autoAllowBash true (anything but false is true), allowUnsandboxedCommands true, allowLocalBinding false; OTLP protocol options grpc, http/protobuf, http/json, default http/protobuf. Unasked (Allow Everything) is blocked when permissions.disableBypassPermissionsMode equals disable in the policy settings. The same block applies to managed-settings.json or any .json in managed-settings.d (lower-case compare, folders skipped); a missing or unreadable file turns nothing off. Managed directory: Windows C:\Program Files\ClaudeCode; macOS /Library/Application Support/ClaudeCode; other /etc/claude-code. Diagnostics report has Effective Sandbox (Setting | Value | Source: Policy or Settings), Permission Rules by Source, and Managed Settings; file states (no file) and (not valid JSON); with no policy: No policy sets a Claude setting. Settings a policy can lock: claude.sandbox.enabled, claude.sandbox.allowUnsandboxedCommands, claude.managedSettings.
- Frame: architecture/arch-sw-g-permission-auto
- Check: A test writes managed-settings.json and a managed-settings.d/x.json with the disable value in a temp dir and expects Allow Everything refused, and invalid JSON expecting the mode allowed.

### R71 (security)
- Given: A settings file with some permissions and sandbox lists.
- When: The user adds or removes a domain rule.
- Then: Edit the permissions rule and the sandbox list together, keep comments, never duplicate, and refuse a malformed file or domain without writing. Facts: A rule is one domain in a Claude Code settings file as a WebFetch(domain:X) entry in permissions.allow or permissions.deny and in sandbox.network.allowedDomains or deniedDomains; Klawly keeps no list of its own. A domain is valid when trimmed, 1 to 253 characters, labels of letters, digits and hyphens up to 63 characters, with an optional leading *. ; no scheme or path. Reading returns allow rules first then deny, in file order; a domain in both places is one rule with both flags set; unreadable settings give no rules; non-string items are dropped. Adding writes both entries and never repeats an entry; a blank file starts from {}. Adding writes nothing when the file is not valid JSON, the domain is invalid, or a parent is not a plain object or the final value is not an array. Removing deletes both entries, rewrites the whole list, drops an emptied list key and each parent left empty; it returns undefined when neither entry is found. Bad domain text: Enter a host name such as github.com or *.github.com, without https:// or a path. Sandbox probe states: ready, setup, missing, unsupported. Linux needs bwrap and socat (WSL 2 is reported missing on Windows without it), macOS needs /usr/bin/sandbox-exec, Windows needs Git for Windows.
- Frame: architecture/arch-cf-platform-2e
- Check: A test adds github.com and *.github.com as allow and deny to a file with comments, expects both lists changed once, then removes them and expects the original text.

## S4 Chat surface

### R14 (behaviour)
- Given: the Agent pane is open
- When: the user types, sends, stops, and attaches
- Then: the composer, timeline, tool rows and thought rows render and repaint live; the first streamed token paints within 100 ms (proposal); part ids are unique per turn (the old app repeated them)
- Frame: screens/app-agent-at-terminal
- Check: streaming UI test with a fake CLI

### R15 (behaviour)
- Given: the user uses the keyboard
- When: any Klawly command id is invoked
- Then: every command id registered with registerAction2 or registerCommand in the Klawly folders (the inventory lists them; ids starting claude., klawly., agentsVoice. or agents., and any other id registered from a Klawly folder) keeps its id, title and keybinding exactly as in the As-is canvas; the count at the pin is 219, the number of control lines of kind command in inventory.json
- Frame: screens/app-keyboard-agent-empty
- Check: command-id table test: the registered id set equals the inventory list, no id missing, none extra

### R16 (behaviour)
- Given: the composer holds text and attachments
- When: Enter, mode switch, model and effort pickers are used
- Then: the envelope sent matches the picked mode, model and effort; a link never sends, it only fills the composer
- Frame: architecture/arch-sw-e-composer-strips
- Check: composer envelope test

### R17 (behaviour)
- Given: any chat overlay, palette or menu opens
- When: the user opens, searches and dismisses it
- Then: each overlay shows the same rows, empty states and focus order as its As-is frame. The items are: menus app-agent-mode-menu, app-agent-bypass-mode-menu, app-agent-effort-menu, app-agent-model-menu, app-agent-reply-selection-menu, app-review-auto-keep-menu, app-rewind-restore-picker, app-ux-chat-more-menu, app-ux-help-menu, app-overlay-accounts-menu, app-overlay-terminal-menu, app-overlay-terminal-selection-bar; pickers app-chat-slash-menu, app-context-at-picker, app-workbench-quick-open; palettes app-keyboard-command-palette, app-overlay-command-palette and the app-ux-palette-* family (agents-window, allow-everything, auto-approve, autocomplete, billing, bug, bypass, checkpoint, copy-chat, customize, export-chat, feedback, github, help, history, hooks, keep-all, limits, login, mcp, model, new-agent, new-chat, old-chats, opus, parallel, permissions, plan-mode, plugin, report, resume, revert, rules, save-chat, share-chat, skill, settings, undo, update, usage, voice, yolo); overlays app-overlay-dialog, app-overlay-hover, app-overlay-notification, app-overlay-notification-center, app-workbench-menus. Each has an app-light-* twin
- Frame: screens/app-agent-bypass-mode-menu
- Check: frame pixel compare plus focus-order test

### R18 (behaviour)
- Given: voice is enabled
- When: the user dictates or speaks to an agent
- Then: Dictation keeps these values: 16000 Hz mono capture, 4096 samples per chunk (256 ms), microphone request channelCount 1 with echoCancellation and noiseSuppression on, analyser fftSize 256 with smoothing 0.75, level meter = RMS x 4 capped at 1 over 5 bars; settings claude.voice.enabled (default true) and claude.voice.autoSend (default false); command claude.voice.toggle on Ctrl or Cmd+Alt+V; hints "Listening. Enter finishes, Escape cancels." and "Transcribing."; with no local model macOS says to use Dictation, Windows says Windows+H; Delete Voice Model asks "Delete the downloaded voice model?" then says "Deleted the voice model."; upstream agents.voice.* keys (enabled false, showButton true) keep their effect
- Frame: architecture/arch-dictation
- Check: voice test with a fake capture node: chunk size, meter values for silence and full scale, both hints, both OS fallbacks and the delete dialog texts

### R56 (behaviour)
- Given: A chat session owned by a window, with a browser host available.
- When: Claude calls klawly_browser with an action and the fields it needs.
- Then: A rebuild must offer the 12 actions with the same timeouts (30000 ms open, 10000 ms click/type/scroll), 30000-char output cap, 200-entry log buffers, JPEG q70 screenshot image items, one page per session, localhost-free and network-policy-gated URLs, and the exact error texts. Arguments: action: enum (required); url: string; selector: string; text: string; submit: boolean; x: number; y: number; width: number; height: number; expression: string; format: 'tree'|'html'; keep: boolean. No numeric or length limits in the zod schema (not found). alwaysLoad true. Actions: open: needs url; opens a tab (closes the session's previous page unless keep=true), waits up to 30000 ms for ready, returns page summary + JPEG screenshot; navigate: needs url; page.goto waitUntil load (acts like open if no page is open); click: selector or text (getByText), first match, 10000 ms timeout; error 'The click action needs a selector or text.'; type: needs selector; fill text (default ''), 10000 ms timeout, Enter if submit=true; scroll: selector scrollIntoView (10000 ms) else wheel x,y (default 0,0); snapshot: ariaSnapshot of body, or page HTML if format='html'; text only; console: drain console/pageerror lines since last read; 'Nothing new since the last read.' if empty; network: drain response/requestfailed lines; same empty text; evaluate: needs expression; string returned as is else JSON; text only; resize: width,height default 1280x800; screenshot: JPEG quality 70; close: closes the page and Playwright session; 'No page was open.' if none Limits and replies: Text result cut at 30000 chars with '[cut: N more characters]'. Console and network buffers keep the last 200 entries each. One page per session. Only http/https ('Only http and https addresses can be opened.'); local = localhost, *.localhost, 127.0.0.1, ::1, 0.0.0.0 (other hosts checked against network allow list again in the handler, refusal returned as error text). Permission (claudeToolPolicy.ts:679): no url or local url = allow without card; other url follows the network setting: allow / deny ('Denied by the IDE: network access is turned off. The browser did not open <url>.') / ask card. Results: text plus image item (JPEG base64) except for snapshot, console, network, evaluate. Errors: 'The browser could not do that: <msg>'; 'The <action> action needs a url.'; 'The type action needs a selector.'; 'The evaluate action needs an expression.'; 'No page is open. Use the open action with a url first.'; 'Unknown action <a>.'. Screenshots and console are filed as evidence on the running turn.
- Frame: architecture/arch-endpoints
- Check: Test each action against a local page: open returns text plus image, console drains once then says 'Nothing new since the last read.', a 40000-char snapshot is cut at 30000 with the cut note, and a non-http url is refused.

### R57 (behaviour)
- Given: A session with a canvas host.
- When: Claude calls klawly_canvas with name and html.
- Then: A rebuild must save <name>.html under canvases/<session>/, refuse html over 2 MB or an empty slug, cap slug at 60 and title at 120, reload on same name, return the two header lines plus the opened/updated sentence, and run the page sealed. Arguments: name: string (required; becomes file name); title: string (optional); html: string (required, the whole page). alwaysLoad true. Actions: not found (no action argument) Limits and replies: File name = name NFKD, lowercased, non [a-z0-9] runs to '-', trimmed, max 60 chars, + '.html'; saved at <data folder>/canvases/<session>/<name>.html. Title one line, whitespace collapsed, max 120 chars ('…' cut), default name. HTML max 2 MB (2*1024*1024 bytes, UTF-8) else 'The page is larger than 2 MB. Show less data, or summarize it.'. Empty name slug: 'Give the canvas a name with letters or digits, such as "slow-tests".'. Empty html: 'Give the HTML of the page.'. Success text lines: 'Canvas file: <path>', 'Canvas title: <title>', then 'Klawly opened the canvas beside the chat. Call klawly_canvas again with the name "<name>" to update it.' or 'Klawly updated the canvas and reloaded its tab. ...'. Same name rewrites the file and tab reloads. Page runs sealed (no network, no workbench access). Permission: in no-card tool list (claudeModePolicy.ts:89) so no card. Failures return the host message as error.
- Frame: architecture/arch-endpoints
- Check: Call twice with the same name and see updated text and one file; a 2 MB+1 page returns the size error; name '!!!' returns the name error.

### R62 (behaviour)
- Given: A chat with a mode state getter.
- When: Claude calls klawly_mode.
- Then: A rebuild must return exactly those six keys as pretty JSON with the level and replyStyle derivation rules. Arguments: none (empty shape). alwaysLoad true. Actions: not found (no action argument) Limits and replies: Returns JSON.stringify(state, undefined, 2) with keys chatMode (agent|ask|plan|debug), permissionLevel (ask-each-time|allow-all-commands|allow-everything; everything wins over all-commands), runsUnasked (bool), allowCredentials (bool), workspaceTrusted (bool), replyStyle (default|adhd; anything else = default). Read-only; in no-card tool list, no card. Errors: thrown message returned as error.
- Frame: architecture/arch-endpoints
- Check: Unit-test claudeModeState for each permission combo and an unknown replyStyle giving 'default'.

### R66 (behaviour)
- Given: A chat tab that can show a status.
- When: Claude calls klawly_status with text and kind.
- Then: A rebuild must show one trimmed line of at most 120 chars with a kind dot on the tab, clear it when the user writes, and return 'Shown on the chat tab.'. Arguments: text: string (required); kind: info|attention|done, default 'info'. alwaysLoad true. Actions: info: progress; attention: the user is needed soon; done: the work is finished (kind shows as a coloured dot on the tab, text on hover) Limits and replies: Text whitespace collapsed to one line, trimmed, max 120 chars (119 + '…'); empty = error 'The status line was empty, so nothing was shown.'. Success text 'Shown on the chat tab.'. Line clears when the user writes next. Changes nothing in the project. In no-card tool list, no card.
- Frame: architecture/arch-endpoints
- Check: Send a 300-char text and see 120 chars on the tab; send '   ' and see the empty error; write a message and see the line cleared.

### R73 (behaviour)
- Given: A source file in the workspace with autocomplete on.
- When: The user stops typing for the debounce time.
- Then: Ask one tool-less turn with 2000/1000 characters of context, show the suggestion only if nothing moved, and shrink the context when P95 exceeds 900 ms over 20 samples. Facts: enabled defaults true (only explicit false turns it off); model defaults empty; debounceMs defaults 300, min 100, max 500, rounded and clamped, non-number gives 300. Prompt context: 2000 characters of prefix and 1000 of suffix; at most 8 recent edits, each side cut to 200; at most 4 related snippets cut to 400; a file over 256000 characters is identified by uri:version. Cache holds 32 entries, oldest dropped first; latency keeps 200 samples with nearest-rank percentiles. Budget: P95 above 900 ms shrinks context one step, at or below 650 ms grows one step; window 20 samples, 8 needed per decision, samples clear after a change; steps 1, 0.75, 0.5, 0.25 (2000/1000, 1500/750, 1000/500, 500/250). One turn (maxTurns 1) and no tools: 14 tools refused (Bash, Write, Edit, MultiEdit, NotebookEdit, Read, Grep, Glob, WebFetch, WebSearch, Skill, Task, TodoWrite, ToolSearch); permission requests answered deny; any failure gives no suggestion and no error; no request timeout. Skipped when off or snoozed, for a non-file scheme, or a secret-looking surface (dotenv/env language, .env*, credentials, secret(s), id_rsa, pem/key/p12/pfx, or a cursor line with password, secret, api key, access token, private key or client secret followed by : or =). Snooze is 30 minutes and not saved; status bar id claude.tab.status; toggle text AI autocomplete is on. / AI autocomplete is off. shown 3000 ms. A NEXT header needs a path, an integer line of at least 1 and a non-empty body; a target with .. or outside the workspace is rejected; stale results are dropped when the setting turned off, the request was cancelled, the generation changed, or version, line or column moved.
- Frame: architecture/arch-autocomplete
- Check: A test with a fake clock and a fake query expects one request at 300 ms, a dropped result after a cursor move, and the 0.75 step after 8 samples at 950 ms.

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
- Then: klawly review [status] [--base <branch>] [--depth quick|deep] [--json|--text] [--fail-on critical|high|medium|low]: defaults base main, depth quick, fail-on high; text on a terminal, JSON otherwise. Exit 0 = clean or empty diff, 1 = a finding at or above fail-on, 2 = bad arguments (stderr: the error line, then the usage line: "--base needs a branch name", "--depth is quick or deep", "--fail-on is critical, high, medium or low", "Unknown argument <arg>"), 3 = the review did not finish ("The review did not finish (<kind>).") or any thrown error; severities are critical, high, medium, low (setting Lowest Severity Shown takes the same four). Accept and reject: per file "Accept File" and "Reject File", per hunk "Accept Hunk" and "Reject Hunk"; Keep Change at Cursor is Alt+Y (Cmd+Alt+Y on macOS) and Undo Change at Cursor is Alt+N (Cmd+Alt+N on macOS) while the cursor is in a waiting change. A file is reviewed once kept or undone; when only some files are reviewed the buttons read "Keep Rest" and "Undo Rest", and they hide when all are. Row icons: check = kept, discard = undone, warning = conflicted, new-file icon = new file. The docked turn stays docked while any file is waiting or while it is the latest turn. "Undo Turn" shows only for an auto-kept turn. A stopped turn asks "Keep the changes this turn made?" with "Keep Changes" and "Undo Changes" and remembers the answer. The PR description is open, sent ("Sent to the chat. Claude asks before it edits the pull request.") or dismissed ("Description dismissed." with Undo)
- Frame: architecture/arch-sw-d-review-panels
- Check: CLI test that asserts exit codes 0, 1, 2, 3 and the exact stderr lines, plus a review model test

### R23 (behaviour)
- Given: a repo is open
- When: the git actions, merge conflicts and pull request actions run
- Then: Klawly writes no commit, push or PR prompt of its own: Claude Code runs the git steps and these settings steer them. claude.git.commitAttribution (default true; false sends attribution.commit as empty); claude.git.prAttribution (default true; false sends attribution.pr as empty); claude.git.workflowInstructions "Built-In Git Steps" (default true; false sends includeGitInstructions false); claude.git.worktreeBase (fresh = the remote default branch, head = the current commit, sends worktree.baseRef head); claude.git.branchPrefix (default agent/; must match ^[A-Za-z0-9][A-Za-z0-9._/-]*$ with no .., //, /., ./, .lock or trailing dot, else it resets to the default; a slash is added unless it ends in /, _ or -); Review After Commit (off, quick, deep); Send Review Fixes at Once. Merge conflicts: the As-is table is canvas frame architecture/arch-sw-h-merge-status, with these rows: command Resolve with Claude (inline on the Merge Changes group and first in the merge editor title bar, also in the palette, only while the agent is on); targets = files of the clicked group, else of the active merge editor, else every conflicted file in every git repository; none gives "There are no merge conflicts to resolve."; our side is read from HEAD and the incoming side takes the first ref that returns commits; each file is read as the working copy plus git stages 1, 2 and 3 (an unreadable stage is left out); chunks are attached as pasted text with line counts; stage-after-keep runs only when that setting is exactly true and stages a file only when it is in the Merge group, every change is accepted or rejected, and it is saved
- Frame: architecture/arch-sw-h-merge-status
- Check: git fixture repo test: one conflicted file, a group with none, a stage that cannot be read, stage-after-keep off and on

### R24 (behaviour)
- Given: a PR is being watched
- When: checks change
- Then: the CI wait polls every 30 s and the GitHub poll runs every 3 minutes with conditional (ETag) requests
- Frame: architecture/arch-sw-h-github-cards
- Check: fake GitHub server test

### R70 (behaviour)
- Given: A file Claude edited, then a person edited some lines, with the setting on.
- When: The editor shows the file.
- Then: Mark Claude and person lines with the colors above, merge neighbours, and refresh 250 ms after each text change. Facts: Toggle flips the user setting; anything other than true is off; off removes every mark. Claude line colors: dark #dd8f52, light #9e5522 (high contrast #f0a487 dark, #8f3c1c light). Person lines: dark #8b949e, light #6e7781 (high contrast #c9d1d9 dark, #424a53 light). Neighbouring lines with the same owner share one mark; Claude lines also show in the left lane of the overview ruler, a person's lines do not. Marks update 250 ms after a text change. Hover texts: Changed by hand after Claude's last kept change. / Written by Claude, waiting for review. / Written by Claude. Tooltips: Changed by hand / Written by Claude: {0}. Origin labels: Accepted from Klawly Tab, Accepted from an inline edit, Turn {0}, A past turn. Open Turn does nothing for a chat no longer in the list; otherwise selects the chat and scrolls to the turn; Tab and inline-edit lines have no Open Turn link.
- Frame: architecture/arch-sw-h-attribution
- Check: A test with a fake clock changes text and expects marks unchanged at 249 ms and updated at 250 ms, and a color test per theme.

### R75 (behaviour)
- Given: A chat that opened a pull request with checks running.
- When: Tending is started and the poll runs.
- Then: Poll every 90 s by default, queue one work turn per new failure or comment up to 5 turns, and stop on merged, closed, clean or the turn cap, never pushing or replying by itself. Facts: pollSeconds default 90, range 30 to 600, rounded and clamped, non-number gives 90; maxTurns default 5, range 1 to 20. Each poll decides in order: merged stop; closed stop; new failures or comments; clean stop; turn cap reached with new work stop; otherwise queue one work turn. Clean means no check pending, none failing, at least one passing, and review decision not CHANGES_REQUESTED; a PR with no checks is never clean. A failure is new unless handed over on the same head commit (key head commit, workflow, check name); a comment is new unless a reply, already handed over, or its author is ignored (case-insensitive). Limits: a comment cut to 2000 characters; at most 3 failed checks with logs per turn; one poll at a time; first 100 line comments read (per_page=100) with gh api read only. Start message: Tending #{0}: Klawly checks it every {1} seconds and asks you before every push or reply. Stop Tending This PR ends it. Errors: This chat hasn't opened a pull request. Open one from the chat first. / This chat isn't tending a pull request. / Open a local folder before tending a pull request. End messages: ...every check passed and nothing is left to address. / it was merged. / it was closed. / Stopped tending #{0} after {1} turns. Run Tend This PR again to go on, or raise the Turn Limit in Settings. / GitHub CLI missing or signed out (a warning; others are information). Status bar: Tending #{0} / Tending {0} PRs.
- Frame: architecture/arch-sw-i-tend
- Check: A test with a fake gh feeds merged, closed, failing, clean and no-checks states and expects the decision order above, and 6 turns of new work expecting a stop after 5.

## S7 Agents: background, worktrees, delegates, machine sessions, remote, plans, compare, goal loop

### R25 (behaviour)
- Given: several agents run
- When: background agents are started
- Then: Background agents: claude.agent.maxParallelSessions default 4 (min 1) agents run at once and further starts wait queued; a card shows one state chosen in this order: conflicts, waiting for approval, complete (done), failed (stopped), starting, running; the Workers pane (label "Workers", empty text "No workers yet. When Claude hands work to a worker, it shows here.") is a tree with aria-level = depth + 1, redrawn every 60 s; a click opens a collapsed row and a second click opens the detail page; meta line "{0} · context {1}k tokens · {2}"; flag chips "Finished, still open" (klawly.delegation.workers.finishedMinutes, default 5), "May be stuck" (klawly.delegation.workers.hungMinutes, default 10), "Messages waiting", "No report"; 0 turns a flag off, a non-negative finite value is rounded down, anything else uses the default. Context menu: Stop Worker, Message Worker, Copy Handoff, Restart Worker (Stop, Message and Restart are greyed with a reason tooltip when not allowed; Copy Handoff is always on). Detail page: back button "All workers", headings "Needs attention", "What it did", "Report". Stop asks "Stop {0}?" / "Its work in progress is lost." only while working and ends with "{0} stopped."; Restart asks "Restart {0}?" / "Its work in progress is lost and its task is sent again in the chat."
- Frame: architecture/arch-sw-c-workers-view
- Check: state-machine test: five starts with a limit of 4 queue the fifth; every card state order case

### R26 (behaviour)
- Given: a chat delegates work
- When: the ladder, tier models and cost watcher run
- Then: Delegation keys klawly.delegation.* decide the worker, model and when to stop: codingCap default 4 (min 1, max 16), maxDepth default 2 (min 1, max 4), tierModel small "haiku", medium "sonnet", large "" (empty = the chat model), ladder workerFailedCalls 4, sessionFailedCalls 3, sessionSteps 30 (min 0 each), costWatcher enabled true, cadence 10 (min 1), refuse false, workerProfile "lean" or "full" (default lean)
- Frame: architecture/arch-sw-a-delegate-tiers
- Check: delegation table test over each key at the default, at min, below min and above max

### R27 (behaviour)
- Given: a window owns processes
- When: the window closes, reloads or updates
- Then: a window owns its processes: closing or crashing a window kills its whole process tree within 5 s; a reload or an update restart keeps it. A per-user process host (a small separate process, like the existing pty host) owns every window's processes: a Job Object per window on Windows, a systemd user scope per window on Linux and a tracked process tree on macOS. Windows register with it and send heartbeats. On a close, or when heartbeats are lost (a crash), it kills that window's tree. Before a reload or an update restart the window sends "keep", which gives a 60 s grace period for the same window id to re-register; after that the tree is killed. The process host survives an update restart and the new version adopts it. VS Code persistent terminal sessions are off, and the window lists what runs in it (the old app left orphan processes and many terminal windows)
- Frame: architecture/arch-v8-process-owner
- Check: per-OS job: start dev server, detached child and agent command; close and kill the window process, count alive at +5 s (expect 0); reload and update restart, count alive (expect all); 'keep' then no re-register, count alive at +60 s (expect 0)

### R49 (behaviour)
- Given: an agent starts work in its own worktree
- When: a worktree is created, counted or cleaned up
- Then: claude.worktrees.max default 20 (min 1) caps the worktrees; claude.worktrees.cleanupAfterDays default 30 (min 0, max 3650); the agent path is <userData>/worktrees/<repo-hash>/<task-id> with a 12-character SHA1 repo hash and the branch agent/<task-id>; split-out branches live in <repo>/.worktrees/<branch>; commands claude.cleanUpWorktrees, claude.deleteWorktree, claude.applyWorktree and claude.showWorktreeDiskUse keep their ids
- Frame: architecture/arch-worktrees
- Check: git fixture test: the 21st worktree is refused, the path and branch names match, a 31-day-old worktree is cleaned up

### R50 (behaviour)
- Given: Claude sessions run outside Klawly on the machine
- When: the sessions view (view id claude.sessions) is opened
- Then: the list comes from claude agents --json --all; the actions are list, stop, kill, remove and resume; commands claude.sessions.show and claude.sessions.cleanUp keep their ids
- Frame: architecture/arch-machine-sessions
- Check: fake claude agents output test for each of the five actions

### R51 (behaviour)
- Given: a session has a target of kind local, worktree, devcontainer or ssh
- When: the session is started or its files are opened
- Then: only devcontainer and ssh are remote; the target can be set only before the session starts; a malformed target falls back to local; remote files go through the claude-remote scheme with stat, read, write and delete over ssh
- Frame: architecture/arch-remote-targets
- Check: target parser table test (all four kinds, a malformed one, a change after start) and a fake ssh file test

### R52 (behaviour)
- Given: a plan with several to-dos exists
- When: Build or run queued is used, or a cloud agent is started
- Then: at most 8 to-dos start at once (the multitask limit) and the rest queue; a cloud agent task is at most 8000 characters; commands claude.multitask.start, claude.multitask.runQueued, klawly.plan.build, klawly.plan.saveToWorkspace, klawly.plan.openFromChat, klawly.cloud.send, klawly.cloud.start and klawly.cloud.bringBack keep their ids
- Frame: architecture/arch-split-plan
- Check: plan test: 9 to-dos start 8 and queue 1; a task of 8001 characters is refused

### R53 (behaviour)
- Given: the user compares models on one prompt
- When: a comparison runs
- Then: at most 4 runs; budget claude.compare.maxBudgetUsd default 2 USD; history keeps the last 50; each answer preview is cut to 600 characters; commands claude.compareModels and claude.openComparison keep their ids
- Frame: architecture/arch-sw-c-compare-models
- Check: compare test: 5 models refused, budget stop, 51st entry drops the oldest, a 601-character answer is cut

### R54 (spend)
- Given: a goal loop is started
- When: it runs turn after turn
- Then: claude.goal.maxTurns default 10 (min 1) and claude.goal.maxBudgetUsd default 5 (min 0, 0 means no limit); the command forms --turns N (at least 1, --turns 0 becomes 1) and --budget N (0 = no limit) are read; commands claude.startGoal, claude.stopGoal, claude.resumeGoal and claude.editGoal keep their ids
- Frame: architecture/arch-sw-i-goal-loop-grammar
- Check: goal loop test with a fake CLI: stops at 10 turns, stops at 5 USD, --turns 0 runs 1 turn, --budget 0 never stops on money

### R55 (behaviour)
- Given: helpers (workers) run under a chat
- When: the workers view shows them
- Then: a finished helper stays listed for klawly.delegation.workers.finishedMinutes (default 5) and a helper silent for hungMinutes (default 10) is marked hung; commands claude.workers.stop, claude.workers.message, claude.workers.restart and claude.workers.handoff keep their ids; workerProfile is lean or full
- Frame: architecture/arch-sw-c-workers-view
- Check: workers view test with a fake clock: listed until minute 5, hung at minute 10, each command acts

### R58 (behaviour)
- Given: A chat at delegation depth below 2.
- When: Claude calls klawly_delegate with a task or a template.
- Then: A rebuild must validate args with the exact messages, expand templates to small tier with 25-call budget, run a worker with the contract prompt, wait, and return its report capped at 8000 chars, with 80%/100% budget notice/stop and depth cap 2. Arguments: task: string default '' ; template: enum watch-ci|run-tests|merge-pr|find; args: string; model: string (haiku|sonnet|opus or full id); effort: low|medium|high|xhigh|max; title: string; objective: string; files: string[]; approach: string; acceptance: string; budget: {calls: int>0, usd: number>0}; retries: int>=0; tier: small|medium|large; reason: string; name: string; profile: lean|full; orchestrates: boolean. All except task optional. alwaysLoad true. Actions: template watch-ci: args = PR number, 'repo #N' or run id/URL (regex ^(#?\d+|\S+\s+#?\d+|https?://\S+)$), waits via CI-wait tool; template run-tests: args = test command (required); template merge-pr: args = PR number (^#?\d+$), dry_run first via merge-gate tool; template find: args = question (required), read-only search; profile lean (default per Settings > Agents > Delegation): file and shell tools plus delegation tools, no MCP/plugins/slash commands; profile full: same tools, MCP servers, skills as the chat; tier small|medium|large: model capability; large needs a reason, runs Sonnet under an Opus chat unless orchestrates=true; no tier/model = task is rated Limits and replies: Errors before run: 'Give the task to delegate.' (empty task, no template); 'template is one of watch-ci, run-tests, merge-pr, find.'; template-specific: 'Watch CI needs a pull request number or a run id.', 'Run Tests needs the test command.', 'Merge Pull Request needs a pull request number.', 'Find needs the question.'; contract: 'budget.calls is a whole number above zero.', 'budget.usd is a number above zero.', 'retries is a whole number, zero or more.', 'tier is small, medium or large.', 'profile is lean or full.', 'orchestrates is true or false.'. Template expansion forces tier small, budget default {calls:25}, report failures only max 100 words, reason 'Template <t>: a cheap job with a fixed brief.'. Contract worker report max 300 words; notice at 80% of budget, stop at 100%; '[[quiet]]' marker = nothing to say. Max nesting depth 2 (manager, coordinator, helper). Result cut at 8000 chars with '[The answer is cut here.]'. Returns 'The delegated chat on <model> answered:\n\n<text>' (empty: 'The delegated chat finished without an answer.'). Stopped by user: error 'The user stopped the delegated chat before it finished. Do not delegate this task again unless the user asks.'. Failure: 'Klawly could not run the delegated chat: <msg>'. Blocks until the worker ends. Permission: in no-card tool list (no card) and exempt from the cost watcher; cost watcher refuses after more than its ignored-nudge limit with 'Refused by the cost watcher: ...'.
- Frame: architecture/arch-endpoints
- Check: Unit-test claudeDelegateArgsProblem messages and template expansion (tier small, budget 25), and an integration run that stops a worker and sees the stopped error.

### R59 (behaviour)
- Given: Another open or known project folder.
- When: Claude calls klawly_department with project, brief, userWords.
- Then: A rebuild must fuzzy-match the project with the 3/2/1 score, ask the user on a tie, open or reuse that project's top-level chat, send the banner message, return at once with the exact result texts, and show a status card. Arguments: project: string (required); brief: string (required); facts: string (optional); userWords: string (required). alwaysLoad true. Actions: not found (no action argument) Limits and replies: Project match: names = folder name, repo name, owner/repo, normalised to lowercase [a-z0-9]; score 3 exact, 2 prefix, 1 contains, 0 none; best unique wins, tie = ambiguous (user picks), empty query = none. Errors: 'Name the project this request belongs to.', 'Write the request for the other chat in brief.', 'Pass what the user said, word for word, in userWords.'. Message to receiving chat: 'From <project> chat. This is a hand-off from another project's chat, not a worker: nobody waits for a reply.' + 'The user said: <userWords>' + brief + 'Known so far: <facts>'. Results: delivered 'Handed to the <project> chat (opened a new one). It is a peer: no reply will come back. Tell the user it was handed over.'; needsPick 'More than one project fits (a, b). The user is asked to pick; do not hand it over again unless they ask.' (not an error); failed 'Klawly could not hand the request over: <msg>' (error). Card statuses: Delivered, Working, Waiting on you, Done, Failed. Not in no-card tool list: falls to the generic MCP ask (not found whether a special rule exists).
- Frame: architecture/arch-endpoints
- Check: Test matching (exact beats prefix beats contains, tie gives ambiguous) and that an empty userWords returns the exact error.

### R61 (behaviour)
- Given: This chat has at least one helper card.
- When: Claude calls klawly_message_helper with helper and text.
- Then: A rebuild must find the helper by card id or title, queue or start a turn with the text, return at once with the exact success text, and error on empty fields. Arguments: helper: string (required, card id or title); text: string (required, whole message). alwaysLoad true; registered only when delegation is available. Actions: not found (no action argument) Limits and replies: Both trimmed; empty either = error 'Give the helper and the message.'. A running helper gets the message queued behind its current step; an idle one starts a turn. Reply arrives in this chat as its report. Success text: 'The message is with <helper>. Its reply arrives in this chat as its report.'. Failure: 'Klawly could not run the delegated chat: <msg>'. Permission: in no-card tool list, no card. Implemented through ClaudeDelegationService.messageHelper (issue 1380).
- Frame: architecture/arch-endpoints
- Check: Message a running and an idle helper and see queued vs new turn; empty text returns 'Give the helper and the message.'.

### R65 (behaviour)
- Given: A trusted or untrusted local chat.
- When: Claude calls klawly_start_agent with prompt (and optional project, title).
- Then: A rebuild must open a new local chat with the first message, same mode and permissions, return at once with the exact texts, ask once per chat except under Auto in a trusted workspace. Arguments: prompt: string (required); project: string (optional, same matching as klawly_department; omitted = this chat's project); title: string (optional). alwaysLoad true. Actions: not found (no action argument) Limits and replies: Empty prompt: 'Write the first message for the new chat in prompt.'. New chat gets the starter's mode and permission level (never widened). Not in no-card tool list: asks once per chat on a permission card; under the Auto level (autoReview) in a trusted workspace it starts without a card (claudeAgentRunner.ts:1612). Cloud starts out of scope. Results: started 'Started the chat "<title>" in <project>. It runs on its own with this chat's mode and permissions; no reply will come back. Tell the user it was started.'; needsPick 'More than one project fits (a, b). Ask the user which one, then call this tool again with a more exact project.' (not an error); failed 'Klawly could not start the chat: <msg>' (error).
- Frame: architecture/arch-endpoints
- Check: Start with and without project: new chat appears with the same permission level; ambiguous project returns needsPick text; an Auto trusted chat starts with no card.

### R72 (behaviour)
- Given: Two project folders open, one named klawly-relay.
- When: Claude calls klawly_department with project relay, a brief and userWords.
- Then: Resolve the single best match, open a new chat there with the formatted first message, record one inbox entry capped at 100, and tell Claude nothing will come back. Facts: Tool klawly_department (mcp__klawly__klawly_department): project, brief and userWords required, facts optional; an empty one gives: Name the project this request belongs to. / Write the request for the other chat in brief. / Pass what the user said, word for word, in userWords. Matching lower-cases and strips to letters and digits; score 3 exact, 2 prefix, 1 contained, 0 none, against folder name, repository name and owner/name; one best score wins, a tie is ambiguous. No match: No project named "{name}" is open or was opened recently. Ambiguous returns needsPick with a result starting More than one project fits. Success opens a new chat in the target folder without selecting it; Claude is told Handed to the {project} chat (opened a new one). It is a peer: no reply will come back. Tell the user it was handed over. Failures: Klawly could not hand the request over: {message}; The call was cancelled.; The chat was stopped.; Klawly closed. There is no timeout. First message of the new chat: From {sender} chat. This is a hand-off from another project's chat, not a worker: nobody waits for a reply., a blank line, The user said: {userWords}, the brief, and Known so far: {facts} only when facts is non-empty. Inbox key claude.departmentInbox, application scope, machine target, JSON array capped at 100 records (newest kept), one per chatId with chatId, from, folder, project, at, read; bad data gives an empty list. Departments group (id departments) shows a badge for waiting chats; tooltips {0} waiting on you / {0} unread hand-offs; unread dot title Handed over, not opened yet; card states handing, delivered, pick, failed.
- Frame: architecture/arch-departments
- Check: A test with folders relay and relay-old expects a tie to return needsPick, a unique prefix to open one chat, and 101 hand-offs to keep 100.

## S8 Automations, jobs, limits, spend

### R28 (behaviour)
- Given: automations exist
- When: the minute tick fires
- Then: schedules use five-field local-time cron, refuse the bad forms with the exact messages. Accepted: five fields (minute 0-59, hour 0-23, day-of-month 1-31, month 1-12 or jan-dec, day-of-week 0-7 or sun-sat, 7 = Sunday), each field a *, number, name, list a,b, range a-b or step */n, a-b/n, a/n; if both day fields are limited, either matching runs; the next run is searched 5 years ahead. Refused (the automation is skipped and listed by id): not five fields; minute 60, hour 24, day 0 or 32, month 13, weekday 8; step 0; backwards range 5-1; any of ? L W # @daily; a duplicate id. OS scheduler refusals (notice Could not schedule "ID" to run when Klawly is closed: REASON., a warning shown once per distinct text): "The schedule is not a valid cron expression." / "A schedule that limits both the day of the month and the day of the week cannot be registered with the system scheduler." / "Task Scheduler cannot limit a schedule to some months." / "Task Scheduler cannot repeat an uneven set of minutes every hour." / "Task Scheduler needs fixed hours and minutes for a schedule that is limited to some days." / "The schedule needs N system tasks; the most is 24." / "The schedule needs N launchd entries; the most is 1440." / "The system scheduler is only supported on Windows and macOS." At most 24 Task Scheduler tasks or 1440 launchd entries per automation and 24 automations are handed to the OS; each schtasks or launchctl call times out at 30 s, catch up a gap over 5 minutes, and use a 60 s lease with a 20 s heartbeat
- Frame: architecture/arch-jobs
- Check: cron grammar table test and lease test with a fake clock

### R29 (behaviour)
- Given: an automation has an OS schedule or run-at-login
- When: it is saved
- Then: a launchd plist, a Windows task or a systemd timer is written per OS and klawly automations run is the entry
- Frame: architecture/arch-automations-schedule
- Check: per-OS schedule writer test

### R30 (spend)
- Given: Auto is on and a chat tree (the root plus all its descendants) spends money
- When: the cost reaches the notify amount (default 25 USD) or the stop amount (default 50 USD, range 1 to 10000)
- Then: Cost guard: notify setting claude.auto.cost.notifyUsd default 25, stop setting claude.auto.cost.stopUsd default 50, both min 1 and max 10000; an invalid or non-finite value falls back to its default without rounding; stop is checked first. Notify shows the chip "{0} Used" and Auto carries on; stop halts every helper and shows "Waiting for You: {0} Used" with buttons Continue, Stop, Raise Limit (new limit = current limit + the stop setting, for this chat tree only) and Hand Off With a Summary (runs /compact). Amounts show two decimals under $10 and whole dollars rounded down from $10. Log line "[auto] cost stop: session <id> stopped at $<cost to 2 decimals> of $<stop>"
- Frame: architecture/arch-auto-guards
- Check: cost guard table test: costs 9.99, 10.99, 24.99, 25, 49.99, 50, invalid settings, Raise Limit, stop-before-notify, and the log line

### R31 (behaviour)
- Given: plan usage is shown
- When: the usage poll runs every 5 minutes with focus
- Then: The As-is table in canvas frames architecture/arch-limits and flow/sc-limit: window map five_hour=session, seven_day and seven_day_overage_included=week, seven_day_opus=weekOpus, seven_day_sonnet=weekSonnet, overage=overage, other=unknown; status map allowed, allowed_warning=warning, rejected; any other status drops the whole limit; percent 0..1 is a fraction x100, larger is a percent, clamped 0 to 100; a reset below 1e12 is seconds (x1000), else ms (plan usage limits use 1e12; the fast-mode reset in R68 uses 1e11), zero or negative or non-finite is dropped; model is opus for weekOpus, sonnet for weekSonnet, else none; a text result containing "rate limit", "usage limit" or "429" is also a usage-limit failure with no limit object; the plan usage poll runs every 5 minutes while the window has focus
- Frame: flow/sc-limit
- Check: limit map table test with every row above and a fake CLI rate_limit_info event

### R68 (spend)
- Given: A turn with token usage for a known model family.
- When: The usage is normalized for the cost display.
- Then: Compute cost from the table in USD per million tokens, format it by the under-10/over-10 rule, and keep the cost undefined for an unknown family. Facts: USD per million tokens (input/output/cache read/cache write): Opus 15/75/1.5/18.75; Sonnet 3/15/0.3/3.75; Haiku 1/5/0.1/1.25. Cache read is 0.1 times input; cache write is 1.25 times input. Family is the first of opus, sonnet, haiku found anywhere in the model id or name, any case; no match gives undefined cost, never a guess. Cost = (in*inP + out*outP + cacheRead*rP + cacheWrite*wP) / 1,000,000; a missing count is 0. The main loop uses total_cost_usd from Claude Code when finite; a subagent run with no cost is estimated from tokens. Cost format: under $10 two decimals ($1.60); from $10 whole dollars rounded down ($12 for $12.99). Auto cost guard defaults: notify at 25 USD, stop at 50 USD. Budget stop message: Claude Code stopped this run at its spending limit. Fast mode states: off, on, cooldown, unavailable (reasons rate-limit, overloaded, not-enabled, billing, model, other); badges Fast, Fast (cooling down), Fast (unavailable); only on to cooldown or on to unavailable fires a notice; a sub-agent never changes it; a repeated status is dropped. A positive fast-mode reset time below 1e11 is epoch seconds (times 1000), larger is milliseconds (the plan usage reset in R31 uses 1e12). Auto-title: haiku, max 60 characters, prompt excerpt 2000 characters, longer title cut to 59 then to the last space plus an ellipsis.
- Frame: architecture/arch-title-fastmode
- Check: A table-driven test feeds each family's token counts and expects the exact dollars, plus an unknown model expecting undefined and 12.99 expecting $12.

## S9 Settings, accounts, customization, CLI, deeplinks

### R32 (config)
- Given: a user has settings from the old app
- When: the new app reads them
- Then: all 169 settings plus 2 migrated keys (claude.composer.longPasteCharacters to claude.composer.longPasteChipChars, claude.keybindings.cursorLike to claude.keybindings.klawlyKeys) keep key, default, type, min, max and scope (APPLICATION or WINDOW), so old settings still apply; each is one inventory line
- Frame: architecture/arch-settings
- Check: settings schema diff of the old and new key list: 169+2 keys (169 settings plus the 2 migrated ones), same defaults and ranges

### R33 (behaviour)
- Given: a klawly:// link is opened
- When: agent/new, agent/open or agent/import arrives
- Then: params are clipped and validated (prompt 8000, folder 1024, absolute path, session id rules: agent/open needs a session matching ^[\w-]{1,128}$ else the link is invalid; agent/import needs a UUID (8-4-4-4-12 hex digits, any case, stored lower case), a folder, and a handoff text clipped to 8000 or a .json path, and a bad or missing session or folder is silently ignored; agent/new takes prompt (clipped to 8000), mode (agent, edit = agent, plan, ask; case-insensitive, else none) and folder, and a bad folder is dropped while the prompt still opens; a folder is an absolute local path of at most 1024 characters with no control characters and no .. part. A bad resume id shows "That is not a Claude Code session id: {0}. Run `claude --resume` in the terminal to see yours." The chat handoff lives 2 minutes; the terminal handoff file is at most 64 KiB, 20 items of 300 characters, a 1000-character summary and a 200-character branch), the composer is filled but never sent, and an agent-off window shows the notice
- Frame: architecture/arch-deeplinks-handoff
- Check: link parser table test

### R34 (behaviour)
- Given: the user runs the klawly command line
- When: chat, review, automations run, --agents-layout or --background-start is passed
- Then: CLI table: klawly review (R22); klawly automations run --scope <user|workspace> --id <id> [--folder <dir>] exits 0 ran, 1 failed, 2 wrong arguments, uses only Read, Grep and Glob, turn cap = automation.maxTurns or 32, and when Klawly is closed refuses with "A run while Klawly is closed can only read files."; klawly chat takes --worktree/-w, --resume <session-id>, --mode/-m; internal flags --agents-layout and --background-start; tunnel, serve-web and agent print "'<subcommand>' command not supported in Klawly"
- Frame: architecture/arch-cli
- Check: CLI argument test over every row, including the three unsupported subcommands and the exit codes

### R35 (behaviour)
- Given: Settings is open
- When: any Klawly settings group is shown
- Then: pages and sections match the As-is frames, with labels and defaults from the settings table. Pages (id: title: sections): general: General: Your Account, Version and Updates, Preferences, Agent, Voice, Runtime; plan: Plan & Usage: usage; agents: Agents: defaults, Permissions, Sandbox, Telemetry Export, Chat, Notifications, Review and Checkpoints, Subagents, Tend This PR, Automations; auto: Auto: switch, autoPermissions, autoAdvanced; privacy: Privacy: What Leaves This Machine, What Klawly Tells Claude, Before It Is Sent, New Agents; models: Models: start, list; git: Git and Pull Requests: Commits and Pull Requests, Branches; customize: Customize: claudeCodeSetup, customize; tab: Tab; beta: Beta. The Settings tab is one singleton resource klawly-settings:/settings titled "{0} Settings"; claude.openSettings takes a page id or an object with page, query, form (hooks or a known create kind) and automationTemplate
- Frame: architecture/arch-sw-e-settings-editor
- Check: frame pixel compare

### R63 (behaviour)
- Given: A window with the configuration registry.
- When: Claude calls klawly_settings_find with words.
- Then: A rebuild must return up to 20 matching settings, one JSON object per line with the listed fields, blocked ones flagged. Arguments: query: string (required). alwaysLoad true. Actions: not found (no action argument) Limits and replies: Query split on whitespace and '.', lowercased; every word must appear in key + description; deprecated or included=false settings skipped; sorted by number of words in the key then key alphabetically; max 20 results. Each result one JSON line: {key, description, value, default, type?, allowed? (enum), blocked? true}. Empty query matches everything (first 20). No match: 'No setting matches. Try other words.' (not an error). Runs in the window that owns the chat; no card (in no-card tool list).
- Frame: architecture/arch-endpoints
- Check: Search 'font size' returns at most 20 lines, each parseable, with editor.fontSize present; a nonsense word returns the no-match text.

### R64 (behaviour)
- Given: A key from klawly_settings_find and a user who approves.
- When: Claude calls klawly_settings_set with key, value, scope.
- Then: A rebuild must ask on a card each time, deny blocked prefixes outright, validate enum/type/min/max and scope, write at user or workspace target, and return the exact changed text. Arguments: key: string (required, exact key); value: unknown (required); scope: user|workspace, default user. alwaysLoad true. Actions: user: all windows (default); workspace: this folder; refused when no folder is open or the setting scope is application or machine Limits and replies: Every change asks on a permission card showing '<key> = <json value> (<scope>)' (claudeToolPolicy.ts:665); missing key = refuse 'The setting key is missing.'. Blocked prefixes (denied without a card, 'Denied by the IDE: <key> controls permissions, trust or what leaves the machine, so Claude cannot change it. Ask the user to change it in Settings.'): claude.agent.permissions, claude.agent.defaultPermissionMode, claude.agent.autoApprove, claude.agent.allowEverything, claude.agent.runtime, claude.agent.autoMode, claude.security, claude.sandbox, claude.network, claude.readRules, claude.telemetry, claude.share, claude.otel, claude.instructions, claude.automations, security., telemetry., update., extensions., http., terminal.integrated.env, terminal.integrated.profiles, terminal.integrated.defaultProfile, terminal.integrated.automationProfile, terminal.integrated.shell, git.path, npm., task., remote., workbench.trust (plain startsWith). Handler refusals: 'There is no setting <key>. Use klawly_settings_find for the exact key.'; '<key> takes one of <enum>.'; '<key> takes a <types>, not <value>.'; '<key> must be at least <min>.' / 'at most <max>.'; 'No folder is open, so there are no workspace settings. Use user scope.'; '<key> applies to every window, so it can only be a user setting.'. Success: 'Changed <key> from <prev> to <new> (<scope> settings).'.
- Frame: architecture/arch-endpoints
- Check: Set editor.fontSize to 14 after approval and see the old and new values; set claude.sandbox.x and see the denial without a card; set a string on an integer setting and see the type refusal.

### R67 (behaviour)
- Given: A chat with a running Claude session and Claude Code that supports Remote Control.
- When: The user runs Share Chat to Phone and confirms.
- Then: Start Remote Control with the 80-character session name, show a sticky notice with the https claude.ai link and a QR code (version 1 to 6, level L, 4-module quiet zone), and stop sharing on request or at quit. Facts: Session name is the chat title collapsed to one line and cut to 80 characters; an empty title sends no name. With no running session the message is: Remote Control shares a running chat. Send a message first, then share it. Needs-update message: Claude Code {0} has no Remote Control. Update Claude Code, then try again. Shown only when claude --help was read and lists no Remote Control. Confirm dialog title: Share This Chat to Your Phone?, button Share; an already shared chat shows the link notice again with no question. The link is the session URL, else the connect URL; both are kept only if https on claude.ai. Notice buttons: Open Link, Copy Link, Show QR Code, Stop Sharing; the notice is sticky; Show QR Code appears only if the link fits. QR: byte mode, error correction level L, versions 1 to 6 (up to 134 bytes), quiet zone 4 modules, module 6 px by default, black on white in every theme; text that does not fit gives no code. Sharing stops when the user stops it or Klawly quits; if the chat restarts, Klawly shares it again. Stopped message: This chat is no longer shared to your phone.
- Frame: architecture/arch-sw-c-share-phone-qr
- Check: A unit test encodes a 134-byte link and a 135-byte text and expects a code for the first and none for the second, and a test with a mocked runtime checks the 80-character name and the exact messages.

### R74 (behaviour)
- Given: A trusted workspace with a statusLine command in project settings.
- When: A turn ends.
- Then: Run the command once within 5000 ms with the stdin JSON, and show its first non-empty line cut to 500 characters with ANSI colors. Facts: Defaults: enabled true (application scope), showCost true. The command comes from the statusLine entry {type: command, command}; order local, project, Klawly user layer, then Claude Code's user settings; project and local count only in a trusted workspace. It runs in a shell (user's SHELL else /bin/sh; cmd on Windows via Node) in the session folder with JSON on stdin and env CLAUDE_PROJECT_DIR. Stdin JSON: hook_event_name Status, session_id, cwd, model {id, display_name}, workspace {current_dir, project_dir}, version, and cost {total_cost_usd} only when showCost is on. Timeout 5000 ms kills it with: The status line command took longer than 5 seconds. Output limit 16 KiB; the first non-empty line after stripping ANSI is kept, trailing whitespace removed, cut to 500 characters. Failures: The status line command printed nothing. / The status line command exited with {code}.; a non-zero exit with non-blank output still counts as a line. ANSI: 16 colors, bright colors, 256-color indexes under 16, and 24-bit as #rrggbb, bold and dim; other escapes dropped. It runs after each turn with a 300 ms debounce.
- Frame: architecture/arch-sw-h-agent-status
- Check: A test runs a script that sleeps 6 s and expects the 5-second message, and one printing red text expecting the line with a color span.

### R77 (behaviour)
- Given: VS Code or Cursor is installed with settings, keybindings, snippets, extensions and rules.
- When: The user imports in Keep Mine mode and later runs Undo Import.
- Then: Preview, apply parts in order with a backup taken first, skip the listed kinds with reasons, and undo to the exact prior texts. Facts: Modes: Keep Mine (adds only what is not set), Overwrite (replaces differing values, equal kept), New Profile (planned against an empty profile, created only after confirm, named <editor> (Imported), then name 2, 3 while taken). Reads only allowlisted files; limits 5 MB per file, extension manifest 1 MB, at most 1000 extension folders, first 50 rules candidates (empty or over 200000 characters dropped), at most 100 MCP servers per file. Settings skipped by reason: cursor, ai (copilot, chat., inlinechat., mcp., claudecode.), klawly (claude.*), updates (update.*), telemetry (telemetry.*), workspace-trust, executable (terminal profiles, git.path, keys ending .path and similar). Extensions skipped: anysphere.*, Microsoft-only (ms-vscode-remote.*, cpptools, pylance, csdevkit, github.copilot*), already installed, not in the gallery or gallery unreachable. MCP: name already in Klawly .mcp.json is kept never replaced; secret-looking keys and values become a ${NAME} placeholder and are listed as left out; http streamable-http means http. Backup under key claude.import.backup (profile scope, machine target) is taken before the first write; New Profile never saves one (undo is deleting the profile); claude.import.done marks that an import ran. Unsaved settings.json or keybindings.json is skipped with a message; CLAUDE.md changed while deciding refuses the write: changed while you were deciding. Run the import again. Undo restores file texts exactly, removes only the appended CLAUDE.md block and added MCP servers, uninstalls extensions the import installed, always removes the backup; no backup gives: There is no import to undo in this profile.
- Frame: architecture/arch-cf-settings-import
- Check: A test over a fake file service imports a fixture, expects the skip reasons and counts, then undoes and expects byte-identical files.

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
- Then: The As-is table is canvas frame architecture/arch-signin-marketplace: Claude sign-in is the Sign In terminal running claude auth login with CLAUDE_CONFIG_DIR set per account, status read with claude auth status (15 s timeout), credential files never read; GitHub calls go through the gh CLI with GH_PROMPT_DISABLED=1, a 30 s timeout and allow-listed API paths (only repos/OWNER/NAME/... matching ^repos/[A-Za-z0-9-]+/[A-Za-z0-9._-]+(/[A-Za-z0-9._%/-]*)?(\?[A-Za-z0-9._%&=-]*)?$ with no .., else "Not a GitHub API path Klawly polls: ENDPOINT"), plus the editor GitHub session with scope repo for details; Klawly Sync uses the GitHub App device flow (POST login/device/code, then login/oauth/access_token) with no repo scope and no client secret; the login item keeps background automations alive and is not the Claude sign-in; Open VSX is the extension gallery: serviceUrl https://open-vsx.org/vscode/gallery, itemUrl https://open-vsx.org/vscode/item, resourceUrlTemplate https://open-vsx.org/vscode/asset/{publisher}/{name}/{version}/Microsoft.VisualStudio.Code.WebResources/{path}; the build fails if serviceUrl is not on open-vsx.org
- Frame: architecture/arch-signin-marketplace
- Check: sign-in state test with a fake claude and gh, asserting the environment variable, both timeouts and the device-flow endpoints

### R38 (behaviour)
- Given: Claude fires a hook event
- When: the bridge receives it
- Then: Bridge and hook replies: a wrong token or method = 404 empty body; GET with the right token = 405; an unknown hook event = 404 with an empty body; an unknown kind or server = 404; a body that is not a request = 400 with JSON-RPC -32600 "Invalid request"; an unknown method = 200 with -32601 "Method not found: <method>"; an unknown tool = 200 with -32602 "Unknown tool: <name>"; the token is 24 random bytes as 48 hex characters, the first path segment. Claude events PreToolUse, PostToolUse, UserPromptSubmit, Notification, Stop, SubagentStop, SessionStart, SessionEnd, PreCompact, PermissionRequest and Klawly events KlawlyTabRead, KlawlyInlineEdit, KlawlyWorkspaceOpen answer JSON 200 from a registered handler; timeouts 5 s for tab read and 60 s otherwise; output cap 64 KiB; command length cap 4096; verdict cache 30000 ms; hooks run only in a trusted workspace
- Frame: architecture/arch-hooks
- Check: hook and bridge table test with a fake client: every status and body above, and one event name per list

### R76 (behaviour)
- Given: An MCP server that asks for input or serves a ui:// app resource.
- When: Claude Code sends the elicitation or the user opens the app.
- Then: Show the card, end it as cancel after 480000 ms, decline unsafe URLs at once, and draw app HTML only up to 2 MB. Facts: Elicitation modes: form, url, question; answers accept (with content, notes or reply), decline, cancel; sources user, timeout, session-stopped. Timeout is 8 minutes (480000 ms); on timeout the request ends as cancel with source timeout. A URL request whose link is not http(s) is declined at once without a wait; a server URL lookup waits 2000 ms; the card warns when the link host differs from the server host. Form schema becomes fields only when it is an object with properties and every property maps: string (optional format email/uri/date/date-time, minLength, maxLength), number or integer (min, max), boolean, enum (enum/enumNames or oneOf const), array of enums (minItems, maxItems); anything else falls back to a raw JSON form. MCP app: tool metadata ui.resourceUri (or ui/resourceUri) must start with ui://; visibility keeps only model and app; tool id is mcp__<server>__<tool> with characters outside [a-zA-Z0-9_-] replaced by _. App HTML limit is 2 MB (2*1024*1024). Errors: The {server} MCP server returned nothing for {uri}. / ...returned no HTML for {uri}. / The app in {uri} is larger than Klawly draws (2 MB). The HTML resource is the first content with a text/html mime type, else the first content; a blob is base64; CSP keys connectDomains, resourceDomains, frameDomains, baseUriDomains plus prefersBorder.
- Frame: architecture/arch-cf-platform-2d
- Check: A test with a fake clock expects cancel with source timeout at 8 minutes, a javascript: URL declined immediately, and a 2 MB + 1 byte resource giving the size error.

## S11 Relay, feedback, update feed, sync

### R39 (behaviour)
- Given: a tester sends feedback or the app checks for updates
- When: the relay is called
- Then: feedback posts to /api/feedback with a bearer token and client key, status checks ban and sign-in, auto-send retries at 5 min, 30 min then hourly, and the alpha update feed answers the app; the upload runs in the background and never blocks the UI, the screenshot is at most 1 MB (proposal) and the form never locks (the old app uploaded heavy payloads on the UI path)
- Frame: architecture/arch-relay-update
- Check: fake relay test including throttled upload that keeps the UI interactive (screenshot up to 1 MB proposal)

### R40 (behaviour)
- Given: sync is turned on (default off)
- When: a pass runs every 5 minutes or 3 s after a change
- Then: resources merge 3-way; a failed write is retried up to 5 times per kind with wait = 500 ms x 2^attempt x random(1 to 2), after which the outcome is "waiting" and sync continues by itself; a delete clash allows 3 attempts; conflicts are kept as files; the token is OS-encrypted; secrets are not pushed
- Frame: architecture/arch-klawly-sync
- Check: sync engine test with a fake GitHub store and fake clock: attempt waits, the 6th failure becoming waiting, and the delete clash

### R60 (behaviour)
- Given: A window that owns the chat.
- When: Claude calls klawly_feedback with title, description, kind.
- Then: A rebuild must open the feedback form prefilled (title <=200, description <=30000, kind default bug), never send, and return the exact result sentence, or the empty error. Arguments: title: string (required); description: string (required); kind: bug|idea|other, default 'bug'. alwaysLoad true. Actions: bug; idea; other (all fill the form kind; no behaviour difference found) Limits and replies: Title collapsed to one line, trimmed, max 200 chars; description trimmed, max 30000 chars; empty either = error 'The title or the description was empty, so the form was not opened.'. Success text: 'The Send Feedback form is open on the user's screen with your text. Nothing has been sent: the user sends it themselves with the Send button, or cancels. Do not say it was sent.' Never sends. Tool description tells Claude: no secrets, tokens or personal paths; one call per topic. Permission: in no-card tool list, no card.
- Frame: architecture/arch-endpoints
- Check: Call with a 300-char title and see 200 in the form and no network send; call with whitespace description and see the error.

### R78 (behaviour)
- Given: A signed and notarized macOS build whose commit is older than the newest alpha.
- When: The 30-second check runs, then the user presses Update and Restart to Update.
- Then: Ask the feed for the zip platform, show the rows in order, download only after Update, install on restart, and fail quietly to Idle on feed errors. Facts: Feed address is <updateUrl>/api/update/<platform>/<quality>/<commit>; quality is alpha (also for betas); macOS platform is darwin-zip (Intel) or darwin-arm64-zip; the relay keeps serving the dmg to older apps. First check 30 seconds after start, then every 1 hour; mode start does one check only; an explicit check overwrites on a 5-minute interval; background checks send bg=true. A check only reads the feed; Squirrel starts only after the user presses Update; the download asks the feed for the commit the app runs. Relay answers 204 when the caller runs the newest commit, is not a published release, or has no file for the platform; 200 fields url, name, version, productVersion, sha256hash (optional), timestamp. Download links are signed (HMAC-SHA256), valid 7 days, redirect 302 to GitHub; bad or expired gives 403: This download link is not valid or has expired. Check for updates again. Row texts: Checking..., Up to date, Couldn't check: {0} (button Try Again), A new version is available (Update), Downloading..., Downloaded, ready to install (Install Update), Installing..., Ready: restart to finish updating (Restart to Update), Restarting... Failures: an answer missing url, version or productVersion counts as no update; a feed error returns to Idle with no message; the error text shows only for a check the user started; an unsigned app logs Failed to set update feed URL and returns to Idle. Disabled states: from source, mode none, policy, administrator, no feed (updateUrl and commit needed). With no window and an explicit check that finds nothing the dialog says: There are currently no updates available.
- Frame: architecture/arch-relay-update
- Check: A test with a fake relay expects 200 for an old commit and 204 for the newest, a first check at 30 s and the next at 1 h, and no download before Update.

## S12 Installers, signing, release, CI and scripts

### R41 (signing)
- Given: a macOS build is made
- When: package.yml runs with mac-signing auto
- Then: macOS is signed with a Developer ID identity and notarized with the notary profile when present, otherwise ad-hoc; Windows is unsigned and Linux ships as a tar.gz; the old gaps are recorded, not hidden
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
- Then: every shipped icon is generated from one source mark and pixel-checked per OS (the old app shipped the blue icon in places); package size stays at or under the measured Windows ceiling of 2,432 files and 647 MB (proposal target 500 MB, no Copilot or SDK payload; the old package reached 1.7 GB); macOS is measured before release
- Frame: decisions/pm2-lag
- Check: check-icons and check-package jobs

### R79 (behaviour)
- Given: a bug is fixed
- When: the fix is merged
- Then: the fix lands with a saved check that covers the whole class of the bug, not one case (the old app fixed Send Feedback and Allow Everything again and again)
- Frame: decisions/pm2-engineering
- Check: CI job: a PR that fixes a bug must add or change a test file, or the check fails

## S13 Cross-cutting: logging, seeds, migration

### R45 (logging)
- Given: the app runs in production
- When: an error or a CLI death happens
- Then: it is logged with the session id and no secret, reaches the crash card and can be attached to a feedback report
- Frame: decisions/pm2-engineering
- Check: log redaction test with secret fixtures

### R46 (migration)
- Given: a profile made by the old app
- When: the new app starts or updates
- Then: two settings move on start: claude.composer.longPasteCharacters becomes claude.composer.longPasteChipChars (default 2000, min 1) and claude.keybindings.cursorLike becomes claude.keybindings.klawlyKeys; each is moved only if the new key is unset, then the old key is removed, with includeApplication true, once per start; the agent database schemaVersion 2, the checkpoint schema and the sign-in all survive an update
- Frame: decisions/pm2-crashes
- Check: dry run on a copy of a real profile on each OS, plus a table test of both old keys: new key unset, new key set, neither set

### R47 (behaviour)
- Given: tests run
- When: any test is written
- Then: tests use a fake clock, wait on no animation frames, leak checks fail on any undisposed store, and every PR runs the full typecheck (the old app had flaky time-dependent tests, leaks and a red main)
- Frame: decisions/pm2-engineering
- Check: leak and fake-clock lint
