// Hand-authored spec: steps, requirements, fixed classes, fix-on-purpose rows.
// Frame ids are canvas frames (page/frame) of the As-is canvas, tag klawly/v7 plus the v8 wip rounds.
export const PIN = 'bd4764f1cdda5394b2b58c9ba686e15dab898104';
export const steps = [
  ['S1', 'Shell and upstream base'], ['S2', 'Runtime and CLI bridge'], ['S3', 'Permissions and secret guard'],
  ['S4', 'Chat surface'], ['S5', 'Sessions, history, checkpoints'], ['S6', 'Review, git, GitHub'],
  ['S7', 'Agents: background, worktrees, delegates, machine sessions, remote, plans, compare, goal loop'],
  ['S8', 'Automations, jobs, limits, spend'], ['S9', 'Settings, accounts, customization, CLI, deeplinks'],
  ['S10', 'Plugins, skill, sign-in, Open VSX, hooks'], ['S11', 'Relay, feedback, update feed, sync'],
  ['S12', 'Installers, signing, release, CI and scripts'], ['S13', 'Cross-cutting: logging, seeds, migration, process ownership'],
].map(([id, title]) => ({ id, title }));

const A = 'architecture/';
// [class, step, frame, given, when, then, check]
export const reqs = [
  ['behaviour','S1',A+'arch-er','a fresh install of the fork with the agent turned on','the window opens','Klawly code lives in the Claude platform, service and workbench-contribution folders only, and edits to upstream files stay a short listed set','a count check of listed upstream edits (target under 20) and a launch check on the merge PR'],
  ['behaviour','S1','screens/app-keyboard-agent-empty','the workbench is open in dark or light','any workbench screen is drawn','it matches the approved frame within 0.1% differing pixels','per-frame pixel compare against the approved screen frame'],
  ['behaviour','S2',A+'arch-setup-runtime','the user has no claude program, or is signed out','the app starts','a setup card replaces the composer in phases missing, signed-out and waiting-sign-in, and the composer returns on ready','state test over the five phases with a fake claude probe'],
  ['behaviour','S2',A+'arch-runtime-cli','a chat turn is started','the runtime spawns the CLI','one stream-json process per chat; Stop sends SIGINT; close sends SIGTERM then SIGKILL after 3000 ms; the UI never imports the agent SDK or child_process','fake CLI test for spawn, stop, close and stream normalization; import-boundary lint'],
  ['behaviour','S2',A+'arch-limits','the CLI reports a rate limit or credits out','a turn fails with a usage limit','a calm warning banner (not the red error) with the window title, the reset time and Retry; the partial answer is kept','normalizer test over the window and status maps with a fake CLI'],
  ['behaviour','S2','decisions/pm2-crashes','a turn is silent for a long time','60 s pass with no output','a stall notice shows by 60 s, nothing is killed while a background command runs, and the turn can resume (old app killed at 600 s with no warning)','silent fake CLI: notice by 60 s, no kill, resume works'],
  ['behaviour','S2','decisions/pm2-crashes','the CLI dies mid-turn','the process exits unexpectedly','a crash card offers Review changes and the session stays recoverable','kill fake CLI mid-turn test'],
  ['permissions','S3',A+'arch-permission-bridge','Claude asks to use a tool','the local bridge receives POST /mcp/{token}/klawly_permission or POST /hook/{token}/{event}','the request is answered per the active permission mode and stored grants (session and workspace), and a GET returns 405','bridge test over modes and grants with a fake CLI client'],
  ['permissions','S3',A+'arch-permissions-modes','a chat is in one of the permission modes','a tool call needs approval','the mode matrix decides allow, ask or deny exactly as in the As-is matrix, including Allow Everything','matrix test and key-event test for the approval controls'],
  ['security','S3',A+'arch-permission-bridge','the bridge is listening','any other process connects','only 127.0.0.1 with the random per-run token in the path is served; a wrong token is refused','loopback and token test'],
  ['security','S3',A+'arch-secret-guard','an attachment, paste, diff or MCP form answer is about to leave for Claude','a secret-like value is found and the setting is not exactly false','a warning dialog offers Send Anyway, Remove Secrets (replaced with [redacted]) or Cancel; with the setting off or no match nothing shows','secret fixtures through chat send, action send and MCP form'],
  ['security','S3',A+'arch-signin-marketplace','a sign-in or session exists','the user signs out or the token is revoked','no credential file is read by the UI and a revoked sign-in is shown as signed out, not retried silently','credential-read lint plus a revoked-token test'],
  ['behaviour','S3',A+'arch-auto-guards','Auto is on','a tool call or plan step is judged','the Auto guards act at their fixed amounts and hand control back to the user otherwise','guard state test'],
  ['behaviour','S4','screens/app-agent-at-terminal','the Agent pane is open','the user types, sends, stops, and attaches','the composer, timeline, tool rows and thought rows render and repaint live; the first streamed token paints within 100 ms (proposal); part ids are unique per turn','streaming UI test with a fake CLI'],
  ['behaviour','S4','screens/app-keyboard-agent-empty','the user uses the keyboard','any Klawly command id is invoked','each of the 69 command ids and its keybinding does what the As-is canvas shows','command-id table test'],
  ['behaviour','S4',A+'arch-sw-e-composer-strips','the composer holds text and attachments','Enter, mode switch, model and effort pickers are used','the envelope sent matches the picked mode, model and effort; a link never sends, it only fills the composer','composer envelope test'],
  ['behaviour','S4','screens/app-agent-bypass-mode-menu','any chat overlay, palette or menu opens','the user opens, searches and dismisses it','each overlay shows the same rows, empty states and focus order as the As-is frame','frame pixel compare plus focus-order test'],
  ['behaviour','S4','architecture/arch-dictation','voice is enabled','the user dictates or speaks to an agent','the voice keys (agents.voice.*, claude.voice.*) keep their effect: hands free, progress, language, turn rules','voice setting test with a fake backend'],
  ['behaviour','S5',A+'arch-cf-persistence','chats exist on disk','the app restarts or the user searches','chats reload from events.jsonl, session.json and reviews.json; search needs 3 characters, bounds 20,000 chars per entry, and removes secrets','session store and search-index test'],
  ['behaviour','S5',A+'arch-checkpoints','a turn is about to change files','the agent writes or a shell command may change files','original bytes are stored per turn (content-addressed blobs, 30 day retention); Rewind restores working-tree bytes only, lists later user edits as conflicts first and never touches the git index','checkpoint capture and restore test with conflict case'],
  ['behaviour','S5','decisions/pm2-crashes','the CLI session is Stopped or a parent waits on helpers','Stop is pressed','Stop ends the turn and everything it started and a waiting parent always resumes (old app: stuck agents)','state-machine test for Stop and resume'],
  ['behaviour','S6','architecture/arch-sw-d-review-panels','a diff exists','the user opens Review','findings, severities, accept and reject behave as in the As-is frames, and klawly review exits 0, 1, 2 or 3 as specified','review model test plus CLI exit-code test'],
  ['behaviour','S6',A+'arch-sw-h-merge-status','a repo is open','the git actions, merge conflicts and pull request actions run','branch, commit, push, PR and conflict helpers keep their prompts and results','git fixture repo test'],
  ['behaviour','S6',A+'arch-sw-h-github-cards','a PR is being watched','checks change','the CI wait polls every 30 s and the GitHub poll runs every 3 minutes with conditional (ETag) requests','fake GitHub server test'],
  ['behaviour','S7',A+'arch-sw-c-workers-view','several agents run','background agents, helpers, worktrees, machine sessions, remote files, plans, compare and the goal loop are used','each keeps its state machine, limits and screens as in the As-is frames','state-machine tests per feature'],
  ['behaviour','S7',A+'arch-sw-a-delegate-tiers','a chat delegates work','the ladder, tier models and cost watcher run','delegation keys (klawly.delegation.*) decide the worker, model and when to stop','delegation table test'],
  ['behaviour','S7',A+'arch-sw-i-process-lifetime','a window owns processes','the window closes, reloads or updates','processes started by the window are gone 5 s after close and survive a reload (kill-on-close job object on Windows, scope on Linux, process-tree tracking on macOS); the window lists what runs in it','per-OS job: start dev server, detached child and agent command, close, count alive at +5 s'],
  ['behaviour','S8',A+'arch-jobs','automations exist','the minute tick fires','schedules use five-field local-time cron, refuse the listed bad forms with the exact messages, catch up a gap over 5 minutes, and use a 60 s lease with a 20 s heartbeat','cron grammar table test and lease test with a fake clock'],
  ['behaviour','S8',A+'arch-automations-schedule','an automation has an OS schedule or run-at-login','it is saved','a launchd plist, a Windows task or a systemd timer is written per OS and klawly automations run is the entry','per-OS schedule writer test'],
  ['spend','S8',A+'arch-auto-guards','Auto is on and a chat tree spends money','the cost reaches the notify amount (default 25 USD) or the stop amount (default 50 USD, range 1 to 10000)','notify shows a notice and Auto carries on; stop halts every helper and waits; Raise Limit adds the amount again; invalid values fall back to the default','cost guard table test including stop-before-notify'],
  ['behaviour','S8','flow/sc-limit','plan usage is shown','the usage poll runs every 5 minutes with focus','limit windows session, week, weekOpus, weekSonnet map as in the As-is table and never invent a status','limit map test'],
  ['config','S9',A+'arch-settings','a user has settings from the old app','the new app reads them','all 168 setting keys keep key, default, type and scope (APPLICATION or WINDOW) so old settings still apply','settings schema diff of old vs new key list'],
  ['behaviour','S9',A+'arch-deeplinks-handoff','a klawly:// link is opened','agent/new, agent/open or agent/import arrives','params are clipped and validated (prompt 8000, folder 1024, absolute path, session id rules), the composer is filled but never sent, and an agent-off window shows the notice','link parser table test'],
  ['behaviour','S9',A+'arch-cli','the user runs the klawly command line','chat, review, automations run, --agents-layout or --background-start is passed','each command behaves as in the As-is table','CLI argument test'],
  ['behaviour','S9','architecture/arch-sw-e-settings-editor','Settings is open','any Klawly settings group is shown','group names, labels and defaults match the As-is frames','frame pixel compare'],
  ['behaviour','S10',A+'arch-plugins-skill','the plugin catalog is shown','install, enable and remove run','the catalog is cached 5 minutes with ETag fetch and the bundled klawly skill is offered','plugin service test with a fake catalog'],
  ['behaviour','S10',A+'arch-signin-marketplace','the user signs in or opens Open VSX','sign-in and marketplace run','the sign-in terminal flow and the Open VSX marketplace entries match the As-is flow','sign-in state test with a fake CLI'],
  ['behaviour','S10',A+'arch-hooks','Claude fires a hook event','the bridge receives it','a registered handler answers JSON 200 and an unknown event answers as specified','hook table test'],
  ['behaviour','S11',A+'arch-relay-update','a tester sends feedback or the app checks for updates','the relay is called','feedback posts to /api/feedback with a bearer token and client key, status checks ban and sign-in, auto-send retries at 5 min, 30 min then hourly, and the alpha update feed answers the app','fake relay test including throttled upload that keeps the UI interactive (screenshot up to 1 MB proposal)'],
  ['behaviour','S11',A+'arch-klawly-sync','sync is turned on (default off)','a pass runs every 5 minutes or 3 s after a change','resources merge 3-way with retries, conflicts are kept as files, the token is OS-encrypted, and secrets are not pushed','sync engine test with a fake GitHub store'],
  ['signing','S12',A+'arch-installers','a macOS build is made','package.yml runs with mac-signing auto','a Developer ID identity and the notary profile are used when present, otherwise ad-hoc; Windows is unsigned and Linux is a tar.gz; the old gaps are recorded, not hidden','signing-mode selection test and a codesign or file check per OS artifact'],
  ['release','S12',A+'arch-installers','a release tag is given','the package workflow runs','tag format v<version>-alpha.<n> or -beta.<n> is checked, quality alpha is stamped, notes and held-feature checks run, SHA256SUMS.txt is uploaded and the beta link is in the notes','release check scripts plus a dry-run workflow'],
  ['scripts-ci','S12',A+'arch-ci-gates-1','a PR is opened','CI runs','the eight workflows (ci, codeql, dependency-scan, heavy-tests, klawly-capture, package, pr-ripple, scorecard) and the build/klawly scripts keep their jobs, and a build/ dependency bump runs npm ci and typecheck in its folder','workflow list diff old vs new and a per-script smoke test'],
  ['behaviour','S12','decisions/pm2-lag','a package is built','check-package runs','every shipped icon is generated from one source mark and package size stays at or under the measured Windows ceiling (2,432 files, 647 MB; proposal target 500 MB, no Copilot or SDK payload)','check-icons and check-package jobs'],
  ['logging','S13','decisions/pm2-engineering','the app runs in production','an error or a CLI death happens','it is logged with the session id and no secret, reaches the crash card and can be attached to a feedback report','log redaction test with secret fixtures'],
  ['migration','S13','decisions/pm2-crashes','a profile made by the old app','the new app starts or updates','settings migrations (long-paste, keybindings preset, Auto enable), agent database schemaVersion 2, checkpoint schema and the sign-in all survive','dry run on a copy of a real profile on each OS'],
  ['behaviour','S13','decisions/pm2-engineering','tests run','any test is written','tests use a fake clock, wait on no animation frames, and leak checks fail on any undisposed store','leak and fake-clock lint'],
];

export const classes = {
  signing: { step: 'S12' }, permissions: { step: 'S3' }, config: { step: 'S9' }, security: { step: 'S3' },
  spend: { step: 'S8' }, seeds: { none: 'The old app ships no seed or demo data: a search of the Klawly platform, services, contributions and build/klawly folders found only the ordinary word in code and tests. Test fixtures belong to the test-writer role, not to the product.' },
  'scripts-ci': { step: 'S12' }, release: { step: 'S12' }, logging: { step: 'S13' }, migration: { step: 'S13' },
};

// Fix-on-purpose: [id, what the old app does, what the rebuild does, source, requirement-step]
export const fixes = [
  ['F1','Turn killed after 10 minutes of silence, no warning','Stall notice by 60 s, no kill while a background command runs, turn resumable','pm2 row 5','S2'],
  ['F2','Agent looks stuck; head agent never resumes; chat restarts after Stop','Stop ends the turn and all it started; a waiting parent always resumes','pm2 row 6','S5'],
  ['F3','Child processes outlive their window (many terminal windows, orphans)','A window owns its processes: kill-on-close per OS, VS Code persistent terminal sessions off, window lists what runs, reload keeps them','pm2 row 7 and the plan To-be change','S7'],
  ['F4','Crash card has no Review changes button','Crash card offers Review changes; crash-free sessions at least 99.5% (proposal)','pm2 row 8','S2'],
  ['F5','State lost on update (sign-in lost after a Windows update)','Profile survives update, checked on a profile copy per OS','pm2 row 9','S13'],
  ['F6','Stream and thinking rows not painted live; part ids repeat per turn','Unique part ids; first token painted within 100 ms (proposal)','pm2 row 3','S4'],
  ['F7','Send Feedback uploads heavy payloads on the UI path','Upload in background, screenshot at most 1 MB (proposal), form never locks','pm2 row 4','S11'],
  ['F8','Package bloat (Copilot payload, up to 1.7 GB)','Ceiling 2,432 files and 647 MB, target 500 MB, no Copilot or SDK payload; macOS measured before release','pm2 row 2','S12'],
  ['F9','Blue icon shipped in places','Every icon generated from one source mark and pixel-checked per OS','pm2 row 11','S12'],
  ['F10','Files over 800 lines (claudeAgentService.ts 3,625); UI depends on stream-json shapes','No file over 800 lines (proposal); UI never imports stream-json types','pm2 row 12','S1'],
  ['F11','Flaky, time-dependent tests; leaks; red main','Fake clock, no frame waits, leak check, full typecheck per PR','pm2 row 13','S13'],
  ['F12','Fork drift: about 100 upstream edits','Fewer than 20 listed upstream edits (proposal)','pm2 row 14','S1'],
  ['F13','Parity check never rendered the app','Per-frame pixel compare, at most 0.1% differing pixels (proposal)','pm2 row 17','S1'],
  ['F14','Same bug fixed again and again (Send Feedback, Allow Everything)','A fix lands with a saved check for its whole class','pm2 row 10','S12'],
  ['F15','Dependabot bump broke the clean build (minimatch)','CI runs npm ci and typecheck in each touched folder','pm2 row a; delta ed49a65b','S12'],
];

export const delta = [
  { commit: '3fd9f0bc', pr: 'klawly#172', change: 'Adds the rebuild plan (docs only)', effect: 'none on the spec: no product file touched' },
  { commit: 'ed49a65b', pr: 'klawly#173', change: 'build/package.json depends on minimatch ^11.0.10 and drops @types/minimatch; package-lock updated', effect: 'build tooling only; no inventory line changes. The plan allows exactly this move off the pin, so the pin stays bd4764f1cd and this is recorded as a delta, not a re-read' },
];
