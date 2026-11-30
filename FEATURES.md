# Klawly features

What Klawly adds on top of a regular **VS Code + Claude Code extension** setup, and how it compares with **Claude Code** and **VS Code + Copilot**.

> **Status:** Phases 1–23 and 27–30 are merged, so a row citing only those phases is built. Phases 24 (testing), 25 (signed builds and updates, blocked on signing certificates) and 26 (acceptance) are not done. Phase numbers refer to the archived plans in the archived phase plans; rows marked "UI rework" came after the phases.
>
> **Comparison columns** describe Claude Code as publicly documented around October 2026. It changes quickly, so re-check it before quoting this page anywhere public. Last re-check, 2026-10-10: the Claude Code column against Claude Code 2.1.296 (`claude --version`, `claude --help`). The VS Code + Copilot column and section 6 come from the Code - OSS source Klawly merges (1.141.0) and are re-decided after every upstream merge (rule 38).

Spec references (`§n`) point to [`KLAWLY_MASTER_PLAN.md`](KLAWLY_MASTER_PLAN.md).

---

## 1. The short version

| | VS Code + Claude Code extension | VS Code + Copilot | **Klawly** |
|---|---|---|---|
| What it is | Editor + an extension that talks to Claude Code | Editor with Copilot chat, agent mode and the Agents window built in | Open-source Code - OSS fork with Claude Code built into the core |
| Agent engine | Claude Code | Copilot's agent, many model providers; the Agents window also hosts Claude and Codex harnesses (its Claude harness goes through Copilot's API, so it needs a Copilot subscription) | Claude Code via the official Agent SDK |
| Where the AI lives | Extension host, limited to the extension API | Core product (chat, Agents window, agent host process) and the built-in Copilot extension | Core product (`src/vs/platform|workbench/.../claude`) |
| Your Claude setup (`CLAUDE.md`, skills, hooks, MCP, settings) | Yes | Partly (reads `CLAUDE.md` and Claude hooks when `chat.useClaudeMdFile` / `chat.useClaudeHooks` are on; has its own instruction and prompt files, MCP) | Yes, loaded as-is (§35) |
| Who controls edits & permissions | Claude Code | VS Code (tool approvals, Keep / Undo per edit) | **The IDE** (permission bridge, checkpoints, review) |
| Can you see exactly what is sent to the model? | Partly (transcripts on disk) | Partly (Agent Debug panel, exported debug logs) | **Yes**, per turn and per event |
| Source | Editor open, extension closed | Editor and Copilot extension open (MIT), Copilot service closed | Open (MIT base) |
| Extensions marketplace | Visual Studio Marketplace | Visual Studio Marketplace | Open VSX / VSIX (§2) |

**In one sentence:** Klawly keeps Claude Code's agent loop and your Claude setup untouched, and adds the IDE parts an extension can't fully build.

---

## 2. Everything Klawly adds over VS Code + Claude Code extension

### 2.1 Product shell
| Feature | What it means | Phase |
|---|---|---|
| Standalone desktop IDE | Own app, name, icons, installers, update channel; no separate Claude terminal ever needed | 1, 2, 25 |
| Runtime discovery & install | Finds or installs Claude Code, runs the supported sign-in flow, shows its state in the status bar | 5, 22 (§6, §47) |
| Onboarding | Detect / install / sign in, or skip and use a plain IDE | 22 (§72) |
| Klawly profile: sign in with GitHub | Your GitHub account is your Klawly profile. Sign In with GitHub (the Accounts entry, the palette, Klawly Settings > General, or the optional link on the setup card) runs GitHub's device-code sign-in with Klawly's own GitHub app, asking only for `read:user`; the token stays in the GitHub sign-in's secret storage. The Accounts entry then shows your GitHub avatar, and its menu starts with `@login (GitHub)` and Sign Out of GitHub, with one smaller row under it, `Claude: <plan or kind>`, holding Claude's own Switch Account..., Log Out or Log In. Klawly Settings shows the same two levels at the top of its nav and on General. Signing out of GitHub never signs Claude out, and logging out of Claude never signs GitHub out; signed out of GitHub everything still works | Issue 446 |
| Signed builds & auto-update | Windows x64/ARM64, macOS (Apple Silicon/Intel), Linux x64/ARM64 (`.deb`, `.rpm`, AppImage) | 25 (§59–62) |

### 2.2 Agent pane
| Feature | What it means | Phase |
|---|---|---|
| Canvas | Claude can show a live page beside the chat, such as a dashboard, an audit or a sortable table built from data it gathered: it calls Klawly's `klawly_canvas` tool with one HTML file, Klawly saves it under `~/.klawly/canvases/<session>/` and opens it in a Canvas tab. The page runs sealed: its own inline scripts only, no network, no workbench access. Calling the tool again with the same name rewrites the file, and the open tab reloads. The tool card shows the title with Open Canvas and Edit Source; the tab has Reload, Edit Source and Save to Workspace...; Open Canvas... in the Command Palette opens any saved page. Nothing is published | Issue 493 (part) |
| Images Claude writes | An SVG file Claude writes shows under its tool card as an image (in an image element, so its scripts never run), with Save To... and Open; larger than 2 MB shows none. Raster images need an image-generation MCP server and MCP content rendering (#513); there is no non-Anthropic image model | Issue 494 (part) |
| Native agent pane | Right-side pane built into the workbench, not a webview | 6 (§10) |
| Streaming timeline | Text renders at animation-frame cadence with the editor's Markdown renderer | 7 (§15) |
| Tool cards | Read, search, edit, shell (live stdout/stderr, exit code), web, skill, MCP, and sub-agent cards | 14 (§16) |
| ADHD mode | Settings > Agents > Reply Style > ADHD Mode (`claude.agent.replyStyle`, off by default) adds an instruction to Claude's system prompt: a one- or two-line TL;DR first, the answer or next action before the detail, short bullets, no filler, recaps or preambles, and long detail folded away. A `<details>` section in any reply draws collapsed under its summary; click it to open it | issue 462 |
| Thinking line | Claude's extended thinking shows as one quiet "Thinking" line while it streams, then "Thought for 4s"; click it to read the thinking. It stays out of the output log and transcript exports | UI rework, shipped 2026-10-07 |
| Subagent chats | When Claude starts subagents on its own, each gets a live card in the chat; click it to watch it as its own read-only chat, stop it, and see its result flow back into the main chat | 3, 4, 14, 17 (§16a) |
| Plan / todo view | Claude's todos rendered as a live checklist | 14 (§30) |
| Plan files and Build | Open a chat's plan as a `*.plan.md` file in the plan editor (kept in `~/.klawly/plans/`, out of the project; Save Plan to Workspace moves it into the workspace's `.klawly/plans/`): tick and add to-dos, see which chats wrote or built it, then Build in this window or in a background worktree | UI rework, shipped 2026-10-06 |
| Build in Parallel | The plan editor's Build chevron has Build in Parallel: each open to-do that doesn't wait on another starts as its own background agent and worktree (up to eight, as one multitask whose combined answer comes back to the chat). A to-do's indented `Depends: 1, 3` line makes it wait, shown as "Waits for to-do 1"; to-dos spin while their agent works and are ticked in the file when it completes. Run it again for the to-dos that were waiting | Issue 495 (part), 2026-10-13 |
| Projects | Klawly: New Project... takes a goal, keeps it as a project file in `~/.klawly/projects/` and opens its coordinator chat in Plan mode: it reads the code and plans to-dos for background agents with `Files:` and `Depends:` lines, and never edits files. Build in Parallel on its plan starts the agents; Open Project... opens a project's chat again | Issue 496 (part), 2026-10-13 |
| Pull request and issue cards | A GitHub pull request or issue URL in Claude's answer or in `gh pr create` / `gh issue create` output shows as a card with its live title, state, checks, branches and author (the description on hover), through the accounts menu's GitHub sign-in or anonymously for a public repository, with no Copilot sign-in; a private repository without a sign-in offers one, and offline the card shows the URL. The pull request a session opened shows as a pill on its tab and Agents row in its state's git color. A card opens in GitHub Pull Requests when that extension is installed, otherwise in the browser | Issue 430, 2026-10-10 |
| Investigate Failing Check | On a pull request card whose checks failed (and from the command palette for the pull request the chat opened), reads the failed GitHub Actions job's log through the user's own GitHub CLI (`gh pr checks`, `gh run view --log-failed`; read-only), trims it to the lines around errors and the end, and asks Claude in the same chat for the root cause and a fix on the pull request's branch. The fix is a normal turn with reviewable changes; nothing is committed, pushed or posted | Issue 505, 2026-10-11 |
| Suggest Reviewers | Under an open pull request card (and from the command palette for the pull request the chat opened), reads the changed files, CODEOWNERS (last matching pattern wins) and the last year of commits to those files from GitHub, with no Claude turn, then shows up to three reviewers with a reason each and a Low, Medium or High risk note on the card itself. The same input always gives the same answer; ties break by files, commits, latest commit and then login. Request Review on the card asks GitHub for those reviews (needs your GitHub sign-in); Klawly never approves a pull request | Sprint 9, 2026-10-13 (part of #508) |
| Agent / Ask / Plan modes | Real execution modes with different permission policies, not just prompt wording | 9 (§14) |
| Queue & steer | Queue a message for after the turn, or steer the running turn. A setting picks which one Enter does; Ctrl/Cmd+Enter does the other | 18 (§27); Enter choice in the UI rework, 2026-10-07 |
| MCP Apps | An MCP tool whose server names a `ui://` app draws it under the tool's card, in a sandboxed webview with the server's CSP and the editor's theme: the app gets the call's input, then its text result. Links it opens must be http or https and open in the browser; a message or tool call it asks for goes into the composer for the user to send, so nothing reaches Claude without the user. The app sets its height, up to 560 px. Needs a running session (the app is read through Claude Code) | Issue 513 (part) |
| MCP forms and sign-ins | When an MCP server asks for input, the chat shows its form (text, number, checkbox and dropdown fields, required markers and inline checks, or one JSON field when the schema needs it) or a sign-in link that names the server and its full host, with a warning when that host is not the server's; answers are checked for secrets before they go, and the agent row says "Waiting for your input" | Issue 428, 2026-10-10 |
| Questions from Claude | When Claude asks a question, the chat shows a card in place of the tool row: each option with its description, an Other choice with a text field, checkboxes and Submit for a multi-select, several questions answered in one reply and option previews beside the options. A note can go with any answer (Add a Note), and Reply Instead sends text in place of the answers when Claude asked the wrong thing; Claude reads it and goes on. Numbers or arrows pick, Enter sends, Esc closes the reply field, then declines; the pane badge and the background toast say Claude is waiting, and an answered card collapses to its choices and notes, or to one "Replied:" line | Issue 477, 2026-10-11 |
| Voice input | A microphone in the composer (and Ctrl/Cmd+Alt+V in the agent): hold or click to dictate, with a level meter and live text at the caret; Enter finishes, Escape cancels, nothing is sent unless Send When Dictation Ends is on. Speech is transcribed on this machine by the on-device model VS Code ships, with no account; where it cannot run, the composer points to macOS Dictation or Windows Voice Typing. Klawly Settings > General > Voice turns it off or deletes the model | Sprint 8 (issue 429), needs real dictation testing |
| Side question | Ask about the chat without adding to it, while a turn runs or when the chat is idle: Ask a Side Question in the composer's More menu, the chat More menu or the Command Palette. Claude answers from an unsaved fork of the conversation in plan mode and may only read workspace files; insert the answer as a quote or discard it | Issue 433, 2026-10-10 |
| Select and quote chat text | Any text in the chat selects with a drag, double-click or triple-click, and a drag past the top or bottom edge scrolls the chat and keeps selecting. Right-click a selection for Copy or Quote in Reply, which adds it after your draft as a Markdown quote | Issues 732 and 468, 2026-10-14 |
| Chat outline and Go to Turn | Go to Turn (chat More menu or Command Palette) lists the chat's prompts with each turn's plan, to-do updates, edited files and subagents under them, and scrolls the chat to the one picked. A chat in an editor shows the same outline in the Outline view and Go to Symbol in Editor | Issue 433, 2026-10-10 |
| Agent notifications | A system notification when an agent needs approval or finishes or fails while Klawly is in the background, and an opt-in sound; each can be turned off in Klawly Settings > Agents | 22 (§48); settings in the UI rework, 2026-10-07 |
| Stop / retry / regenerate | With failure recovery when the runtime crashes or auth expires | 18 (§28) |

### 2.3 Context
| Feature | What it means | Phase |
|---|---|---|
| Context chips | File, folder, symbol, selection, diagnostics, git diff, terminal output, image; hover shows the exact source and range | 8 (§11) |
| `@` picker | Fuzzy picker backed by files, LSP symbols, open editors, SCM, Problems, terminals, search | 8 (§13) |
| Unsaved buffers | Sends what's in the editor, not the stale file on disk | 8 (§39) |
| "Show exactly what will be sent" | Preview of the compiled prompt before sending | 8 |
| Paste editor code → reference | Pasting lines you copied in the editor inserts `file.ts:12-20` instead of the code; **Cmd/Ctrl+Shift+V** pastes plain text | 8 (§34a) |
| Paste pill | A paste of five lines or more (or past the long-paste length) becomes a `[Pasted text #1 +12 lines]` pill in the message; type on both sides, one Backspace removes it | Sprint 10 (issue 737) |
| Drop → reference | Dropping a file/folder/tab adds a path chip, Claude reads it with its own tools | 8 (§34a) |
| Mention a chat | `@` a past chat, or drag a chat, a subagent, or a single turn into the composer; Claude gets a summary plus a redacted transcript file it can read | 17 (§26a) |

### 2.4 One-click actions (§34a)
Buttons across the IDE run the matching Claude command or skill if your session has it, or a built-in prompt if not. The turn shows which one ran ("via `/review`").

| Where | Action | Phase |
|---|---|---|
| Source Control view | Review changes | 16 |
| Commit message box | Generate commit message | 16 |
| Source Control view title, Review editor More menu, `/split-into-prs` | Split into pull requests (`/split-to-prs` if you have one): Claude groups the uncommitted hunks by purpose without editing, asks you to confirm the groups, commits each group on its own branch in its own worktree (your checkout is never switched), and asks again before it pushes and opens draft pull requests | Sprint 9 (issue 504, part) |
| Merge Changes group, merge editor title | Resolve with Claude (`/resolve` if you have one): sends the merge base, both sides and both branches' recent commits; edits land as Keep/Undo hunks, nothing staged | Sprint 9 (issue 501) |
| Changed-files card | Review all changes | 12 |
| Problems / lightbulb | Fix with Agent | 15 |
| Failed terminal command | Fix this error | 15 |
| Editor context menu, Cmd/Ctrl+L | Add to chat, Explain selection | 8 |

### 2.5 Models (§34b)
| Feature | What it means | Phase |
|---|---|---|
| One-click model picker | Header control lists your enabled models by name and version (no "Default" row); switching applies to the next turn, and a new agent starts on the model you last picked | 3, 4, 6 |
| Auto model | Auto at the top of the model list, with three strategies (Cost, Balance, Intelligence), or `claude.models.auto` for new agents: before each message a one-turn Claude Haiku query rates it simple, moderate or complex, and the message runs on the enabled Haiku, Sonnet or Opus row and effort the strategy maps it to (a timeout or failure falls back to a local estimate from its length; a retry after a failed turn rates one level up). The pill and the turn name the pick, and the turn's hover says why. Slash commands stay on the last pick; picking a model turns Auto off. Once the chat has a conversation, a message Auto sends to another model goes to a read-only delegated chat on that model (through the `klawly-delegate` Claude Code plugin Klawly ships and loads in every local session), with the same permission level, folder, tools, MCP servers, skills, plugins and mode; its answer comes back to the chat and its cost adds to the chat's. The turn shows a delegate card ("Model · effort · time · cost", Working, Done or Stopped, the start of the answer, Open Chat, Stop); a delegated chat can delegate again (up to 3 deep) and its card nests inside. Open Chat shows the delegated chat read only with a crumb back. Stop on a card stops everything under it and asks once "Switch from Auto to <model> for this chat?": Yes turns Auto off and keeps the model, No keeps Auto and offers Rerun, never rerunning on its own | issues 521, 693 |
| Effort that sticks | The effort menu lists only the levels the model takes (no "Default" row); a fresh install starts at Medium, then each new agent starts at the effort you last picked (Max and Ultracode stay with their session); the pill names the effort actually sent | UI rework |
| Klawly Settings editor | One settings tab with General, Plan & Usage, Agents, Models, Customize, Tab and Beta pages, search across them, and a narrow icon rail | UI rework |
| Plan limits | Plan & Usage shows the plan and a meter for each limit Claude Code reports (session, week, per model family), with reset times | UI rework |
| Switch Account and Log Out | Plan & Usage's Sign-In row, the settings account menu, the status-bar menu and the palette. Switch Account... lists every Claude account signed in through Klawly with its plan, a check on the one in use, a sign-out button per row and Add Account... last. Add Account runs `claude auth login` in a terminal inside a new folder under Klawly's user data (`CLAUDE_CONFIG_DIR`), linked to Claude Code's own folder so transcripts, plans, skills, agents, commands, rules, output styles, plugins, CLAUDE.md and settings stay shared; several accounts stay signed in side by side. A switch applies to every window and never stops a running turn: it finishes on the old account and the next message resumes the same chat under the new one. Log Out runs `claude auth logout` for the account in use (it confirms first and stops running agents). A turn that stops on a plan limit shows an amber banner naming the limit and its reset, with Switch Account... first, then Turn On Extra Usage and Upgrade on Pro and Max, Add Credits for Console credits, or an ask-your-admin line on Team and Enterprise. Klawly never reads or deletes the credentials and never writes `~/.claude`. With an API key, Bedrock, Vertex or a managed sign-in the actions are left out and Plan & Usage says why | Issue 536, issue 527, 2026-10-11; several accounts and the limit banner issue 450 (user-scope MCP servers in `~/.claude.json` and the integrated-terminal `claude` stay on the default account) |
| Usage row under the composer | A slim row under the chat composer shows the session and weekly plan limits, turns to the warning and full colors like the Settings meters, updates after each turn and on rate-limit events, opens Plan & Usage when clicked, and hides without plan limits | UI rework |
| Title bar and layout | The view switcher sits on top of the side bar; the title bar shows the project name, the side bar, panel and agent toggles, a New Agent button and an Agents Window pill | UI rework |
| Panel and notifications | Panel tabs (Terminal, Problems, Output) are pills with no underline and a quiet hover; the notification center has a compact header | UI rework |
| Quick Open and pickers | A wider quick input with an unboxed filter, 24px rows and teal match highlights, for Quick Open, the command palette and every picker | UI rework |
| Editor widgets | Find and replace, suggest, hover, peek references, rename and split use the Klawly surfaces in both themes: a raised card with a hairline, amber matches in find and peek, no colored peek frame, and a line-number lane that matches the editor | UI rework, shipped 2026-10-07 |
| Settings and shortcuts editors | The classic Settings editor, Keyboard Shortcuts table and default keybindings JSON use the Klawly colors in both themes: theme-ink headings, an amber bar on changed settings, Klawly fields and a teal focus ring | UI rework, shipped 2026-10-07 |
| Diff editor | Side-by-side, inline and multi-file diffs use the Klawly colors in both themes: rose and green fills, a hatched empty side, quiet hidden-line bars, neutral moved-code frames that turn amber when active, and raised file headers in the Changes view | UI rework, shipped 2026-10-07 |
| Side views | Explorer, search, source control, Run and Debug and Extensions use the Klawly colors in both themes: flat section headers, indigo primary buttons and badges, amber, teal and rose git letters, and no inherited blue | UI rework, shipped 2026-10-07 |
| Menus | File has New Agent and Open Agents Window, View has Agent; the editor menu adds the selection to the current or a new agent; the Explorer and editor tabs add files to the current or a new agent | UI rework |
| Home and watermark | An empty window opens on Home (account, Open Project, Clone Repository, New Agent, Agents Window, recent projects); an empty editor shows the Klawly mark over clickable shortcuts | UI rework |
| Customize | Lists the MCP servers, skills, subagents, commands, hooks and CLAUDE.md memory Claude Code loads, with filters; adds and removes MCP servers through `claude mcp` and hooks in Claude Code's settings files; opens or creates CLAUDE.md | UI rework |
| MCP server controls | On each MCP server a session loaded, in Customize: Reconnect and Turn Off for This Session (Turn On again) through the running Claude Code query, and Show Logs, which puts the server's newest log from Claude Code's cache folder, secrets removed, in the Claude MCP Logs output. A failed server's row shows its error | Issue 512 |
| Customize: Discover | Lists the plugins in the marketplaces Claude Code has, plus Anthropic's official marketplace (`claude.plugins.builtInMarketplaces`), with search, kind filters and a details view (every skill, subagent, command, hook command, MCP server command and allowed tool, and the README); Install, Update and Remove run `claude plugin`, and Install shows the hooks and servers first | Issue 427 |
| Hooks on Klawly's own AI | `KlawlyTabRead` (before Tab sends a file; exit 2 keeps it out), `KlawlyInlineEdit` (before an inline edit, which a denial blocks, and after it) and `KlawlyWorkspaceOpen`, in Claude Code's hook format from the same settings files; command hooks only, run node-side and only in a trusted workspace; denials, errors and messages go to the Claude Agent output channel; Customize lists them with the other hooks | Issue 514 |
| Customize: create | Add Skill, Add Subagent, Add Command and Add Rule write a new file in Claude Code's format (`skills/<name>/SKILL.md`, `agents/<name>.md` with model and tools, `commands/<name>.md`, `rules/<name>.md` with `paths:` globs) in the project's or the user's `.claude` folder and open it; Create with Claude starts a chat with a built-in prompt instead; the Rules group lists `.claude/rules` files with their globs | Issue 500 |
| Team setup | A marketplace the project's shared `.claude/settings.json` or Claude Code's managed settings list under `extraKnownMarketplaces` shows a Team badge in Discover; a plugin the project's `enabledPlugins` turns on shows Default On, and one the managed settings turn on shows Required with no Remove. Customize > Memory lists the organization's managed `CLAUDE.md` and `managed-settings.json` (and its `managed-settings.d` fragments feed Discover), marked "Managed by your organization" | Issue 523 |
| Settings → Models page | Every model the runtime reports, each with an on/off toggle and a default effort ("Last Used" when unset); refresh; add a custom model ID; default model, Auto Model, Fast and Ultracode for new agents | 22, UI rework |
| Per-feature models | Separate model settings for Tab and inline edit | 20, 13, 22 |
| Model shown per turn | Each answer records which model produced it | 3, 6 |
| Model switch warning | Picking another model (the pill, Klawly: Pick Model or the cycle keybinding) in a chat with a finished turn shows a notice above the composer: the new model reads the whole chat again without Claude Code's cache, so the next message uses more of the plan, with the token count when the context meter has one. Keep, Switch Back, New Chat with the new model (takes the draft, leaves this chat on its old model) and Don't Show Again; it never blocks sending and goes away on the next turn. Empty chats, Auto's own picks and background agents never show it. Klawly Settings > Models > Warn When Switching Mid-Chat (`claude.models.warnOnSwitch`) turns it off | issue 703 |
| Cycle / pick model keybindings | Switch without the mouse | 22 |

### 2.5b Edits, review, and safety
| Feature | What it means | Phase |
|---|---|---|
| IDE-owned permission bridge | Every Claude tool request goes through the IDE's policy (`canUseTool`), with Allow once / always / Deny cards | 10 (§17) |
| Allow Everything is bypass permissions | The confirmed Allow Everything level runs Claude Code in its bypass permissions mode in Agent mode in a trusted workspace: no cards, no checks, switched live without a restart. The mode pill and menu say "Bypass" in the error tone; Ask and Plan keep their limits; questions and leaving plan mode still ask; checkpoints still snapshot writes. A managed policy that turns the mode off makes the level ask before edits, and the menu says why. Allow Everything Except Credentials stays on Klawly's checks | issue 694 |
| Auto permission level | Edits like Accept Edits; every other request that would show a card goes first to a one-turn Claude Haiku check, with your own allow and block instructions, and a routine one runs without a card. A slow or failed check shows the card, and credentials, destructive commands, paths outside the workspace and untrusted workspaces always ask. Two opt-in settings, both off, let the check also review a plain delete (`rm`, `del`, `Remove-Item` with literal paths, inside the workspace) and a file write outside the workspace (`claude.agent.autoMode.reviewDeletions`, `claude.agent.autoMode.reviewOutsideWrites`; their descriptions warn that a wrong call cannot be undone); credentials, `.git`, chained or globbed commands and untrusted workspaces still ask | issues 510, 908 |
| Independent change capture | Klawly detects file changes itself, without trusting Claude's description of what it did | 12 (§18) |
| Native diff review | Accept / reject per hunk, per file, or all, in the real diff editor | 12 (§19) |
| Notebook edits | When Claude edits a Jupyter notebook, each cell it changes is its own edit card that names the cell ("Cell 3", "New Markdown cell", "Deleted cell 7") and opens to the cell itself, Markdown rendered and code in the editor font, with Keep and Undo. Open Diff and the Review editor open the notebook diff editor, not the JSON; checkpoints restore the notebook. Inline edit inside a notebook cell is not there yet | Issue 526 (part) |
| Review editor | One tab with every file a chat changed, for one turn or all of them: Keep / Undo per file, ask Claude for a review or a security review of the diff, and commit one turn's kept changes | UI rework, shipped 2026-10-07 |
| Keep All and Auto-Keep | Keep All Changes and Undo All Changes (Command Palette, also found as accept all, approve all, reject all and discard all; same shortcuts as before) cover every change waiting for review, in every chat and background agent; Undo All asks first and lists the files. Labels say what they cover ("Keep 14 Changes in 6 Files from 3 Chats"): the changes bar's Keep All when more than one turn or chat waits, the review editor's Keep with This Turn, This Chat or Everything, a status bar item "N changes to review" with Keep All, Undo All and Open Review, and Keep File and Keep All in the title bar of a file with waiting changes. Auto-Keep (`claude.review.autoKeep`: off, chats you turn it on for, every chat; a toggle in the mode menu) keeps edits as they land: the changes card says "Kept automatically" with Undo per file and per turn, and an Auto-Keep pill sits in the composer. Auto-Accept is about asking before an edit; Auto-Keep is about reviewing after it | Issue 706, 2026-10-13 |
| Review comments | Comment for Claude on lines in the Review editor; the comments collect in a tray and Send to Agent sends them as one message of `path:line` references (queued, or steered into a running turn) | issue 431 |
| Review findings | Review in the Review editor runs your project's own `/review` command or review skill if it has one; otherwise Claude reviews the diff read-only and the findings appear worst first as threads on their lines, in problem colors, each with Fix with Agent and Dismiss. An answer that is not findings goes to the chat | issue 431 |
| Review after commit | Settings > Git > Review After Commit (`claude.git.reviewAfterCommit`: Off, Quick, Deep). When a commit lands in the first folder of a trusted workspace (a plain, amend or merge commit; not a checkout, reset or rebase step), Claude reviews that commit's patch read-only, following the project's `REVIEW.md` or `.claude/review.md` when there is one. Deep uses Opus. Findings replace the last review's in the Problems panel on their lines, with the commit id as the source, and a notice says how many there are with Show Problems | Issue 502 |
| Review rules | `.claude/review.json` (the file name is Settings > Git > Review Config File, `claude.review.configFile`), and the same file in any subfolder, holds `ignore` globs (files the review skips), `rules` (`id`, `text`, optional `scope` globs), `disabledRules` (rule IDs to turn off) and `minSeverity`. The nearer folder wins; ignore and turned-off lists add up; a rule with the same ID in a nearer folder replaces the farther one. Review after commit sends Claude only the rules that match the changed files and drops findings for turned-off rule IDs or below the file's minimum severity (critical always stays). Bad parts of the file are skipped. The Command Palette command Show Effective Review Config for This File lists what applies to the open file | issue 922 |
| Review branch against base | Command Review Branch Against Base (`claude.review.branchAgainstBase`) and a button in the Review with Claude section of Source Control. A picker lists the default branch first (marked Default), then other branches, then Staged Changes Only. Claude reviews the diff since the merge base (`git diff base...HEAD`), or the index, read-only, following `REVIEW.md` or `.claude/review.md`; Deep (`claude.git.reviewAfterCommit`) uses Opus. A diff over 200 000 characters is cut with a notice. Findings show in Problems and the status bar with Fix All with Agent | Issue 932 |
| Drift guard | Rejecting a hunk that you have since edited opens a conflict review instead of clobbering it | 12 (§90) |
| Checkpoints | Snapshot before each turn; restore respects your own staged/unstaged changes. Restore Checkpoint sits in the prompt of every finished turn that wrote files | 11, 16 (§20); prompt button 2026-10-07 |
| Edit an earlier message | Edit on a sent message's hover toolbar puts its text back in the message box under an "Editing an earlier message" strip (Cancel or Escape brings the draft back). Send stops a running turn and, when files changed after the message, asks whether to undo them (Undo Changes, Keep Files, Cancel; kept files are named to Claude). Then the message and every later one leave the chat and the edit is sent; Claude Code continues from a copy of the conversation as it was, so the original stays whole. Edit is faded, with the reason on hover, after a compaction or when the reply before the message has no saved point (a stopped or failed reply, a reply handed to another chat, chats from before this). Stop pressed right after Send, before Claude showed anything, takes the message back too: it leaves the chat and its text and attachments return to the message box (a typed draft is kept below it). Not there yet: changes made by shell commands, choosing files one by one, and the Agents window | Issues 702 (part), 948 |
| Undo/redo coexistence | AI edits use proper undo stops alongside your own edits | 13 (§38) |
| Secret guard | Scans outgoing context for secrets: Send / Remove / Cancel | 23 (§41) |
| Privacy page | Settings > Privacy lists what leaves the machine and where it goes (prompts and files to Anthropic, Bedrock or Vertex through Claude Code; feedback reports and alpha update checks to Klawly's relay; extensions from Open VSX; GitHub cards and plugin catalogs from GitHub; nothing else from Klawly), names the account Claude Code signed in with and its data terms, and links to that account's privacy settings or terms. The secret check and Claude Code reporting moved there from General | issue 522 |
| Workspace Trust & path guard | Untrusted folders and symlink escapes are blocked | 23 (§40) |
| Sandbox, policies and OpenTelemetry | Settings > Agents turns on Claude Code's sandbox (a turn fails instead of running unsandboxed when it cannot start), an organization's policy can lock it and hand Claude Code managed settings (rows say "Managed by your organization"), a row says whether this machine has what the sandbox needs, Customize > Network Domains allows or denies a domain as a WebFetch rule and a sandbox network entry, Developer: Policy Diagnostics has a Claude section, and Telemetry Export sends Claude Code's metrics and events to your OTLP collector | Issue 432 |
| Run in: dev containers and SSH hosts | The composer's Run in pill picks where a new agent's Claude Code runs: Local, New Worktree, the workspace's Dev Container (after Workspace Trust) or a host from your SSH config. The choice is remembered per workspace; the Agents column and the session tab say where each agent runs. The host signs in to Claude itself (your credentials never go there), Klawly checks `claude --version` and the sign-in first, and when Claude Code is missing it offers to run the official installer there in a terminal after you confirm. Klawly still decides every tool call in the IDE. The target is saved with the agent, so a resumed agent runs there again; if the host or container is gone, the agent runs on this computer in a new conversation and a notice says why. Files an agent changes on an SSH host are captured over SSH and shown in Review, and Reject and Restore put them back on the host; in a dev container the workspace mount is captured on this disk | Issue 425 (cloud machines are a later phase) |
| Cloud agents: Claude Code cloud sessions | Run in > Cloud... (or Klawly: Start Cloud Agent...) starts a Claude Code cloud session for the workspace folder's GitHub remote with `claude --cloud`, in a terminal after showing the exact command. It runs on your Claude account and keeps going when Klawly closes. Klawly: Bring Back Cloud Session... runs `claude --teleport` in a new worktree, so the session's branch and conversation come back without touching the workspace folder; Klawly: Send to Cloud Session... queues a follow-up with `claude -p --cloud <id>`. Klawly reads `claude --help` first and says which update is needed when an option is missing | Issue 516 (a cloud session streamed into a chat, Continue in Cloud from a local chat and keep-running SSH sessions under tmux are later) |
| Share to Phone: Claude Code Remote Control | More > Share to Phone... (or Klawly: Share Chat to Phone...) turns on Claude Code's Remote Control for the running chat, after a confirmation. The Claude app and claude.ai/code on your Claude account then list the chat, follow it and can send it messages; tool permissions still ask in Klawly. A notification offers Open Link, Copy Link and Stop Sharing; Klawly: Stop Sharing Chat to Phone stops it, and it ends when the chat's query restarts or Klawly quits. Klawly runs no relay and no Slack or GitHub bot. History has a Cloud row that runs Bring Back Cloud Session with Claude Code's own picker, for sessions started on claude.ai, in the Claude app, from Slack or from the GitHub app. | Issue 517 (a QR code, sharing that survives a query restart, and a listed Cloud group in History are later) |

### 2.6 Editor-native AI
| Feature | What it means | Phase |
|---|---|---|
| Inline edit (Cmd/Ctrl+K) | Prompt inside the editor, inline diff with Accept/Reject toolbar. After a result, a follow-up input asks for more on top of the edit; Reject undoes the whole chain | 13 (§21–22); follow-up in the UI rework, 2026-10-07 |
| Inline ask (Alt+Enter) | In the inline edit box, Ask (Alt+Enter) answers a question about the selection (or the cursor's line) in the card without editing: a fresh unsaved query in plan mode with read-only tools. Copy, Send to Agent (question and quoted answer) or Edit Instead | Issue 491, 2026-10-11 |
| Claude-powered Tab | Multi-line autocomplete and next-edit suggestions from the Claude backend | 20 (§31–32) |
| Tab status item | A Tab item in the status bar opens a popover: turn Tab on or off, choose its model, snooze it for 30 minutes or resume, open the Tab settings. Snooze and Resume are also commands | UI rework, shipped 2026-10-07 |
| First run | The setup card is a calm centered column: the mark, a title and one line about what is needed, the steps with their state, then stacked Install or Sign in and Detect Again buttons, the location and import links, and Continue without AI at the foot | UI rework, shipped 2026-10-07 |
| Selection toolbar | Select text and Add to Agent or Edit float above it, with their keys | UI rework, shipped 2026-10-07 |
| Terminal to Agent | Right-click a terminal: Add Selection to Agent adds the selected text as a chip; with nothing selected, Add Last Command to Agent adds the last command and its output (shell integration), else the last 200 lines. Also Klawly: Add Terminal Selection or Last Command to Agent in the Command Palette. `@terminal` (or `@shell`) lists every open terminal whatever its title | Issues 734, 736 |
| Terminal Ctrl+K | Describe a command in the terminal; Claude writes one for that shell and folder and types it at the prompt without running it. Quick Question answers in place | UI rework, shipped 2026-10-07 |
| Interactive commands | When a command needs you (a sign-in like `gh auth login`, a prompt), Claude runs it in a visible terminal and waits; the tool card says "Waiting for you in the terminal" with Open Terminal and Cancel. The exit code, the last output or a cancel goes back to Claude. Same permissions as Bash; a sign-in always asks | #452 |
| Claude's commands in a terminal | Every shell command Claude runs also prints in a read-only "Claude" terminal in the Terminal panel, under the chat's name: the command, its output, done or failed, and which commands still run in the background and when they end. It opens on its own without taking focus; closed, it comes back with Klawly: Show Claude's Commands in Terminal. `claude.terminal.mirrorCommands` turns it off. Background shells in the chat read "Background command" | Issue 742 |
| Diagnostics integration | Problems feed context; "fix" flows from errors | 15 (§24) |
| Git integration | `@Git Changes`, explain diff/commit, commit message generation, optional commit of accepted changes (never by default) | 16 (§25) |
| Line attribution | Off by default. With `claude.editor.lineAttribution` on (or Klawly: Toggle Line Attribution), a thin gutter mark shows which lines a kept Claude change wrote, dashed while the change waits for review and neutral once a person changed the line; the line number hover names the turn, model and session and opens the turn in the chat. Lines accepted from a Klawly Tab suggestion or an inline edit are marked too, and their hover says where they came from. The record follows the text like blame, stays in the workspace's local storage and never leaves the machine; Clear Line Attribution for This Workspace drops it | Sprint 9, 2026-10-12; Tab and inline edits Sprint 12 |
| Browser preview | Local dev server preview in the IDE, with screenshots as context | 21 (§37) |
| Preview design mode | Design in the preview toolbar (Ctrl+Shift+D) keeps the picker on: click an element, Shift-click to add up to 10. Add selected element to Agent sends one chip per pick with its XPath, computed styles (layout, spacing, color, font), trimmed HTML and, in a React or Vue dev build, the component name, file and props, plus a crop of the element as an image. Props and HTML go through the secret guard. Needs the page bridge in the local page | Sprint 9, 2026-10-13 (part of #485) |

### 2.7 Sessions and parallel work
| Feature | What it means | Phase |
|---|---|---|
| Session history | Open, rename, fork from a turn, export (Markdown/JSON, redacted), delete. History drops down from the pane's History button (and Klawly: Open Agent History): search, pinned chats first, day groups of one-line rows with Pin, Archive and More on hover, and archived chats folded at the end. Archiving closes the tab; opening an archived chat brings it back | 17 (§26), #82 |
| Share a chat | Copy Chat as Markdown (More menu, and Copy as Markdown on a History row): the redacted transcript with the secret guard on top. Share Link…, off until `claude.share.links`: after a confirmation that says what the guard removed, publishes it as a secret GitHub gist with your own GitHub CLI and copies the link; no Klawly server. Open Shared Chat… (F1): paste a gist link, it is read with your own GitHub CLI, passes the secret guard, and opens as read-only Markdown or forks into a new chat | Issues 490 (part), 684 |
| Crash-safe storage | Append-only `events.jsonl` per session, tolerant of a cut-off last line, with schema migrations | 17 (§50) |
| Background agents | Each parallel agent runs in its own Git worktree, with a merge flow back | 19 (§29, §94) |
| Worktree setup and cleanup | A trusted project's `.klawly/worktree-setup.json` copies files git leaves out (`copy`, such as `.env*`) from the main checkout into each new background agent worktree and runs its `setup` commands there (a list, or one per OS) before the first turn; a failing command stops the start and shows its output. At most `claude.worktrees.max` (20) worktrees per repository; Klawly: Clean Up Worktrees removes finished agents with nothing left to apply; Klawly: Apply Worktree and Klawly: Delete Worktree do one worktree from the Command Palette | Issue 511 (part) |
| Compare Models | Klawly: Compare Models (or Compare Models... in the model list) runs one prompt on 2 to 4 model and effort pairs, each a background agent in its own worktree with a spend cap per run (`claude.compare.maxBudgetUsd`, $2 by default; a run that reaches it fails and says so). An optional judge model ranks the runs from their diffs and final messages. A Compare editor tab shows one column per run (status, diff summary, cost, time, the judge's rank, score and reasons, the last message) with Keep, which reviews and applies one run and deletes the others, Review Changes, Open as Chat and Discard All. History lists each comparison as one entry that reopens the editor | issue 424 |
| Multitask | `/multitask` with one prompt per line (2 to 8) runs each prompt at once as a background agent in its own worktree instead of sending or queueing it; with two or more queued messages, Run Queued in Parallel (or Klawly: Run Queued Messages in Parallel) does the same with the queue. Runs past `claude.agent.maxParallelSessions` wait for a slot. Live rows above the composer show each run (done, running, waiting, failed, its diff) and open its chat; Stop All stops them. When every run ended, one combined turn goes to the chat with each run's result and branch, so Claude merges the findings; changes stay on each branch until applied from the Background view. Find it as Klawly: Run Parallel Agents (Multitask) in the Command Palette (also found by "parallel agents", "multi agent" or "run several prompts") or Run Parallel Agents in the composer's ... menu; both start `/multitask` in the composer, with any typed text as its first prompts. A multitask sent in Ask or Plan runs read-only: each prompt gets its own chat in this chat's folder, with no worktree, and the cards say "read-only tasks done in this folder"; in Agent or Debug each prompt is a background agent in that mode. Chips attached to a `/multitask` message go to the prompts that name them (a file's name, a symbol, a terminal or chat title), or to every prompt when none does. The cards survive a window reload (per workspace): runs the reload cut off say "Interrupted by a window reload." and the combined turn waits for Send Results instead of sending on its own. A chat with no message of its own does not reopen after a reload, so its waiting cards show in whichever chat is open, and Send Results sends there | issue 487 (part), issue 686 |
| Automations | Background agents that start on their own, defined in `.klawly/automations.json` (workspace, read only when trusted) or `~/.klawly/automations.json`: on a cron schedule, on save of a glob, when a task or a test run fails (its output goes into the prompt), or by hand with Klawly: Run Automation. Each run is a background agent in its own worktree with the automation's model, effort, mode, spend cap and turn cap; tools outside its `allowedTools` are denied and the run shows "Needs you". Off until `claude.automations.enabled` (Run Automation works anyway); runs missed while Klawly was closed are offered once with Run Now. Klawly Settings > Agents > Automations lists them with their trigger, next and last run and state, and adds, edits, runs, turns off and removes them in a form that shows only the fields its trigger uses. The agents sidebar lists each automation's runs under its name and trigger icon, after the day groups | issue 426 (part) |
| Automation GitHub triggers and memory | An automation can start when a GitHub pull request is opened, gets new commits, gets a label or gets a comment that contains a phrase (`githubPullRequest`), when a branch gets new commits (`githubPush`), or when a GitHub Actions workflow run fails (`githubCheckFailed`). The window that runs automations polls `gh api` in the shared process with ETags every `claude.automations.githubPollMinutes` (3); the first answer is the baseline, events wait while the automation is busy and go into the prompt marked untrusted; bot comments and comments with the Klawly marker are ignored. `memory: true` keeps `~/.klawly/automations/<id>/memory.md`: each run reads it, marked untrusted, and may rewrite it without asking; the form edits it | issue 518 (part) |
| Pull request review automation | New Automation > Start From > Review Pull Requests fills the form with a read-only reviewer: it starts when a pull request is opened, gets new commits or gets a comment containing `@klawly review`; it reads the diff with `gh pr diff`, follows `REVIEW.md` (root and nested) or `.claude/review.md`, and answers with `path:line [severity]` findings in Klawly. Its allowed tools cannot post, so `gh pr review` waits for you. Name the repository and Add Automation; nothing runs before that. For a hosted reviewer, use Claude Code's own GitHub Action | Sprint 9, 2026-10-13 (part of #506) |
| Security automations | New Automation > Start From offers **Security Scan** (every Monday at 9:00, whole repository, read-only; `npm audit` or `pip-audit` when the project has them, only advisories the code can reach) and **Security Review on Pull Requests** (each new or updated pull request, security problems the change brings in). Both answer `path:line [critical\|high\|medium\|low] category: ...` lines in the run, and their allowed tools cannot edit, push or post; a fix is a turn you ask for from the run | Sprint 9, 2026-10-13 (part of #507) |
| Git and pull request settings | Klawly Settings > Git and Pull Requests: turn off Claude Code's commit or pull request attribution, or its built-in commit and pull request steps (for a CLAUDE.md that has its own); set the background agents' branch prefix (`agent/` by default; one git would refuse falls back to it); pick whether Claude Code's own worktrees start from the default branch or the current commit. Each applies to agent sessions started after the change | UI rework, shipped 2026-10-07 |
| Goals and loops | `/goal <outcome>` keeps the chat working: after each turn Klawly runs the check (a command named in the outcome, such as "make npm test pass", one in backticks or after `--check`, run in a terminal of the window; or, with no command, Claude's own "Goal met" line) and sends another turn while it fails, up to `claude.goal.maxTurns` turns (10) and `claude.goal.maxBudgetUsd` dollars ($5). `/loop 10m <prompt>` repeats a prompt on a timer; `/loop <prompt>` lets Claude pick each wait (`ScheduleWakeup` or a "Next run in" line, 1 to 60 minutes) until it says "Loop done". A row above the composer shows each with Pause, Resume and Stop; Stop, a failed turn or an approval card pauses a goal, and `/goal stop` or `/loop stop` ends it. Both run while the chat is open | issue 486 (part) |
| Agents column | Sessions sit as tabs on top by default; the header's Agents Sidebar button, the Toggle Agents Sidebar command or `claude.agents.sessionListLocation: "side"` adds a column beside a wide pane (640px or more) that lists local and background agents by day. Each row says what its agent is doing now ("Editing todo.ts", "Waiting for your approval") or what it left ("+40 −12 · 3 files"). Search, filter, Stop, Rename and the session menu; History always opens Session History. The footer shows the runtime and how you are signed in | UI rework, shipped 2026-10-07 |
| Chat in an editor tab or its own window | Open Chat in Editor puts the chat in a tab named after the session; Open Chat in New Window gives it a window of its own. The chat lives in one place at a time: while the tab is open the Agent view says so and offers Show Chat and Move Chat Here, and every chat command goes to the tab. The tab comes back after a reload | UI rework, shipped 2026-10-07 |

### 2.8 Transparency
| Feature | What it means | Phase |
|---|---|---|
| "Claude Agent" output channel | Redacted runtime log | 5 (§51) |
| Show sent prompt per turn | The compiled prompt + SDK options for any past turn | 8, 17 |
| Session inspector | Every event: what was sent, replies, tool calls/results, permission decisions; redacted | 14, 17 |
| Diagnostics export | Redacted ZIP for bug reports | 5, 23 (§51) |

### 2.9 Your Claude setup, surfaced
| Feature | What it means | Phase |
|---|---|---|
| `CLAUDE.md`, settings, skills, hooks, MCP | Loaded through `settingSources: ['user','project']`; no parallel rule format | 4 (§35) |
| `/` menu | Grouped into Claude commands, Skills, and IDE commands, read from the session's init data | 8 (§34) |
| Custom modes | Use as Mode (or Alt+Enter) on a command or skill in the `/` menu pins it to the chat: every message then runs it, as `/name` first, until its pill next to the mode is clicked; a message with its own slash command runs that one; saved with the chat, nothing written to `.claude` | Issue 488 |
| Keyboard parity | Klawly Keys preset (`claude.keybindings.klawlyKeys`) | 22 (§45) |
| Ask About Klawly | Help > Ask About Klawly... (and the palette) asks your question in a new chat through the built-in `klawly-guide` subagent, which answers from this file's sections 1 to 4 with no tools; `npm run guide-bundle` refreshes its copy, and a test fails while it is out of date | Issue 524 |
| Claude changes settings | Ask Claude to change a Klawly or editor setting: `klawly_settings_find` (Klawly's own MCP tool, no card) finds the key, description and value; `klawly_settings_set` changes it at user or workspace scope after a permission card that names the setting and value, every time. Permissions, the sandbox, trust, the runtime, telemetry, sharing, updates and extensions are refused | Issue 525 |
| From the terminal and links | `klawly chat [-m agent|plan|ask] [-w] "prompt"` opens a new Klawly chat in that mode and sends the prompt, after workspace trust; `-w` / `--worktree` runs that chat in a new git worktree. `klawly://agent/new?prompt=...&mode=plan` opens a new chat with the prompt in the composer, never sent (add `&folder=<absolute path>` and Klawly asks first, then opens that folder and puts the prompt in a new chat there, still never sent); `klawly://agent/open?session=<id>` opens a saved chat. `klawly://agent/import?session=<Claude Code session id>&folder=<absolute path>&handoff=<text>` asks first, then opens that folder and continues the terminal's Claude Code session there as a new chat (Claude remembers the earlier turns; the terminal still shows them), with the handoff text waiting in the composer; `klawly chat --resume <session id> ["text"]` does the same for the current window's folder. Klawly never writes `~/.claude`. Headless runs stay Claude Code's own (`claude -p`) | Issue 519 (part), 861, 1186 |
| Coming from the terminal | "Klawly: Browse Terminal Sessions..." lists your Claude Code terminal sessions and continues one as a new chat; "Klawly: Show Terminal Session Workers..." lists a session-manager manager's workers and opens each one's latest report; a first-run prompt offers both and "Add /klawly". Terminal command to Klawly equivalent: `claude --resume <id>` is `klawly chat --resume <id>`; `/klawly` in a session opens it in Klawly; `CLAUDE.md`, settings, skills, hooks and MCP load as they are; plan mode is the Plan mode. Full table in docs/terminal-migration.md | Issue 1186 |
| Status line | Claude Code's `statusLine` command from your Claude settings runs after each turn with the same JSON on stdin, and its first line shows under the composer in its ANSI colors; a project's command runs only in a trusted workspace (`claude.statusLine.enabled`) | Issue 515 |

---

## 3. Claude Code vs Klawly

Klawly **is** Claude Code underneath, so this is not a competition. Klawly adds an IDE around it.

**Same in both (Klawly does not reimplement these):** the model loop, Claude's tools (Read, Edit, Bash, Grep…), slash commands, skills, hooks, sub-agents, MCP servers, `CLAUDE.md`, user/project settings, your Claude sign-in or API key.

**What Klawly adds:**
- Everything in section 2: native pane, tool cards, context chips, `@` picker, inline edit, Tab, hunk-level review, worktree agents, browser preview, one-click actions.
- **The IDE is the safety authority.** Permissions, change capture, checkpoints, and review are enforced by Klawly, independent of what the model reports.
- **IDE context Claude can't see from the terminal:** unsaved buffers, LSP symbols, Problems, the current selection with an exact range, terminal output.
- **Transparency in the UI** instead of only in transcript files.

**What stays better in plain Claude Code:**
- Works in any terminal, over SSH, in CI, and headless (`claude -p`).
- New Claude Code features arrive there first. Klawly gets them through the SDK, but its UI may need an update to display them well (§69).
- Things the CLI does that Klawly does not surface yet (Claude Code 2.1.296, `claude --help`): cloud sessions (`--cloud`, `--teleport`), Remote Control (`--remote-control`), its own background sessions (`--bg`, `claude agents`, `attach`, `logs`), Claude in Chrome (`--chrome`), plugins (`claude plugin`, `--plugin-dir`) and `claude ultrareview`. Sprint 8 ports some of them: plugins in #427, cloud machines in #425.

---

## 4. Klawly's own choices

**The interaction model:** right-side agent pane, composer with chips, `@` references, inline Cmd+K, Tab, tool cards, diff review, checkpoints, parallel agents and the Klawly Keys preset, all designed and built clean-room (§2).

| | Klawly |
|---|---|
| Agent | Claude Code, unchanged; your `CLAUDE.md`, skills, hooks, and MCP work exactly as in the terminal |
| Models | Claude models only, one picker with per-model toggles (§34b) |
| Account | Your own Claude account / API access (subject to Anthropic's terms, §2) |
| Source | Open, on an MIT base |
| Transparency | Sent prompt and raw events viewable |
| Session data | Local files you can read (`events.jsonl`) |
| Parallel agents | Local worktrees only |
| Codebase search | IDE metadata + LSP + Claude's own search tools; embeddings only if measured to help (§33) |
| Tab | Claude backend; likely higher latency and cost than a dedicated completion model |
| Extras | None hosted; everything runs locally |
| Team admin | Team marketplaces and rules through Claude Code's own project and managed settings (issue 523). Skip: dashboard, SCIM, analytics and admin APIs (Klawly has no server); Claude Team and Enterprise admins use Anthropic's console |

**Features Klawly decided on** (Sprint 9, tracker #483). Decisions use section 6's words: Covered, Port, Wait, Skip.

| Feature | Decision | Klawly |
|---|---|---|
| An SDK that runs the agent from code, locally or in the cloud | Covered | The Claude Agent SDK is Anthropic's, and Klawly is built on it (section 1). Build agents with the Agent SDK; Claude Code and the SDK already are the programmable agent, so a Klawly SDK would only wrap them (#520) |
| A REST API that manages cloud agents | Wait | No Klawly API of its own. Automate Klawly with `klawly chat "prompt"` and klawly:// links (#519). Becomes a Port if extensions need to start a Klawly agent: a local-only extension API (`vscode.klawly.startAgent(prompt, options)`) behind a permission prompt (#520, left open) |
| Agent Client Protocol (ACP) | Skip | ACP would mean hosting other agents, against the Claude-only rule; Klawly is neither an ACP client nor an ACP server (#520) |
| An editor vendor's own git host, chat bots, models and plan tiers | Skip | Products and pricing, not editor features. Klawly uses GitHub and runs Claude models only, on the user's own Claude plan or API access (section 2.5, #528) |
| Plugins for other IDEs (JetBrains, Xcode) | Skip | Klawly is the IDE, so plugins for other IDEs do not apply (#528) |
| An Open VSX proxy with malware scanning | Wait | Klawly uses Open VSX directly, and extension allowlist policies come from upstream (`extensions.allowed`). Extension details show the publisher, verified badge and download count from Open VSX (upstream). Becomes a Port if Open VSX adds scanning results to its API (#528) |
| Analytics and AI code tracking APIs | Skip | They need a server and telemetry, and Klawly sends no telemetry (#528) |
| Watch a deploy after a merge (rollouts) | Wait | Investigate Failing Check (#505) reads any failed GitHub Actions run with `gh`; a post-merge watch that runs `gh run watch` on the deploy workflow becomes a Port if users ask for it (#509) |
| A fast local search index (instant grep) | Wait | Measured, not needed: Claude Code's own ripgrep answers Claude's real Grep calls in this repository in 0.03 s at the median and under 0.75 s at worst, and a whole 31,000-file repository in about 0.55 s; the slow calls in session logs were slow outside the search. Becomes a Port if replayed searches on a user's repository take over 2 s at p90 ([decision 0002](docs/decisions/0002-instant-grep.md), #498) |
| Approve a pull request automatically | Skip | A person approves; Klawly suggests reviewers and notes the risk, and never approves on its own (#508) |

---

## 4b. Where to find things

Each job has a place you can see and a Command Palette command (Ctrl+Shift+P, Cmd+Shift+P on macOS); every Klawly command starts with "Klawly:". The palette also finds them by other words: "yolo" or "auto approve" finds the permission level, "usage" or "limits" finds Plan & Usage, "skills" or "MCP" finds Customize, "model" lists Pick Model first, "accounts" finds Switch Claude Account and "remote control" finds Share Chat to Phone. Help > Ask About Klawly answers "where do I...?" in a chat. The sprint UX check keeps this table current (issue 723).

| I want to... | Where you see it | Command Palette |
|---|---|---|
| Start a new chat | The + (New Agent) button at the top of the agent pane, the title bar, or File > New Agent | Klawly: New Agent |
| Find an old chat | The clock (Agent History) button at the top of the agent pane | Klawly: Open Agent History |
| Switch the model | The model pill under the message box; Klawly Settings > Models picks which models it lists | Klawly: Pick Model, Klawly: Manage Models |
| Plan first, or only ask | The mode pill under the message box (Agent, Plan, Ask, Debug); Shift+Tab cycles through them | Klawly: Pick Mode |
| Stop Claude asking for permission | The mode pill's menu, under Permissions in Every Session, or Klawly Settings > Agents > Permission Level | Klawly: Change Permission Level |
| Keep or undo Claude's edits | Keep All and Undo All above the message box, or the review editor; a turn's checkpoint rolls it back | Klawly: Keep All Changes, Klawly: Undo All Changes, Klawly: Restore Checkpoint (also found as rewind) |
| Edit a message I sent | Hover the message and pick Edit | Klawly: Edit Last Message |
| Give Claude a goal, or repeat a prompt | Type /goal or /loop in the message box | Klawly: Start Goal, Klawly: Start Loop |
| Remove the lines Debug mode added | Remove Instrumentation in the notification after a Debug turn | Klawly: Remove Instrumentation |
| Build a plan | Build on the plan card in the chat | Klawly: Build Plan |
| Run several agents | Type /multitask in the message box to split one prompt into parallel agents; the Agents Window pill in the title bar, or File > Open Agents Window, shows them all | Klawly: Run Parallel Agents (Multitask), Klawly: Open Agents Window |
| Agents window | Klawly: Open Agents Window, `--agents` and the taskbar task open a window of its own with only the side bar and the chat (no editor, panel, activity bar or status bar). It stays open when every IDE window closes, and a second request focuses it. It replaces the upstream Agents window | Klawly: Open Agents Window; issue 1255 |
| See my plan's usage and limits | Klawly Settings > Plan & Usage | Klawly: Show Plan & Usage |
| Add skills, MCP servers, hooks, rules or CLAUDE.md | Customize at the top of the agents list, or Klawly Settings > Customize | Klawly: Open Customize, Klawly: Create Skill |
| Change any Klawly setting | The gear (Klawly Settings) in the title bar | Klawly: Open Klawly Settings |
| Sign in | The Accounts menu at the bottom of the activity bar | Klawly: Sign In to Claude, Klawly: Sign In with GitHub |
| Report a bug or send feedback | Send Feedback in the status bar, or Help > Send Feedback | Klawly: Send Feedback (needs a GitHub sign-in; a banned account sees the reason and the appeal email) |
| Update Klawly | The update notification when a new alpha is out; Help > Check for Updates on Windows, Klawly > Check for Updates on macOS | Check for Updates |

---

## 5. Keeping this file honest

- When a phase gate passes, change its rows from **planned** to **shipped**, with the date.
- Re-check the comparison columns before each public release.
- After every upstream merge, list the new Copilot and Agents-window features and decide each one in section 6 (rule 38).

---

## 6. VS Code Copilot vs Klawly

Each Code - OSS merge brings new Copilot, Agents-window and editor-AI features. Klawly hides upstream chat (`chat.disableAIFeatures`), so this section records each one and what Klawly decided (rule 38):

- **Port**: Klawly builds it for Claude, on the user's own Claude account; the issue holds the design.
- **Covered**: Klawly already has it; the Klawly column names the feature (section 2).
- **Wait**: worth having, not now; the reason says what would make it a Port.
- **Skip**: Klawly will not have it, with the reason.

Upstream code is a reference for behavior only. Nothing is ported by routing Claude through Copilot services.

### 1.141 (merged 2026-10-10, PR #422)

Listed from the new files under `src/vs/workbench/contrib/chat/**`, `src/vs/sessions/**` and `src/vs/platform/agentHost/**` between the 1.140.0 and 1.141.0 snapshots, their new settings, and the Sprint 8 gap list (#435). Changed files were only skimmed through the Sprint 8 issues, so a feature that 1.141 added inside an existing file may be missing here.

| VS Code Copilot feature | Upstream reference | Decision | Klawly |
|---|---|---|---|
| Claude harness in the agent host | `platform/agentHost/node/claude/`, agent host metadata (`common/meta/`) | Port (spike) | #423: can Klawly's Claude runtime run as an agent host harness on the user's own account? Upstream's harness sends Claude traffic to Copilot's API |
| Compare models: one prompt on several models side by side, optional judge, and the session grid that shows them | `sessions/contrib/sessionComparison/`, `sessionComparisonPrompts.ts`, `sessionGridLayout.ts` | Port | #424 |
| Where a session runs: worktree, branch, dev container (with samples), remote host, cloud sandbox | `devContainerSamples.ts`, `cloudSandboxModels.ts`, `cloudSandboxSessionConfig.ts`, `remoteAgentHost` | Port | #425 (Klawly today: the project or a local worktree, section 2.7) |
| Automations: agents that start on a schedule or a trigger | `sessions/contrib/automations/`, `agentHostAutomationCustomizations.ts` | Port | #426 |
| Customization marketplace: discover, details, install, migration | `aiCustomization/embeddedMarketplaceDetail.ts`, `chat.customizations.migration.enabled` | Port | #427, for Claude Code's own formats (skills, plugins, subagents, MCP servers). Klawly today: Customize (section 2.5) |
| MCP forms, sign-in and connector auth inside a response | `chatMcpAuthenticationContentPart`, the agent host's Claude elicitation bridge | Port | #428 |
| Voice input and on-device transcription | `chat/browser/speechToText`, `platform/localTranscription/` | Port | #429 |
| GitHub in chat: pull request and issue cards, pull request pill, GitHub Enterprise hosts | `agentHostGitHubService.ts`, `sessionPullRequestPill.ts`, `platform/github/` | Port | #430 |
| Comment on a diff line to steer the agent, and a review pass whose findings land on the diff | `sessions/contrib/agentFeedback/`, `sessions/contrib/codeReview/` | Port | #431 |
| Agent sandbox, allowed and denied network domains, managed settings and policy readiness, OpenTelemetry | `chatNetworkConfiguration.ts`, `agentHostPolicyReadiness.ts`, `agentHostPolicySupport.ts`, `chat.agentHost.otel.captureIdentity` | Port | #432, through Claude Code's own sandbox, managed settings and telemetry |
| Side question and chat outline | `chatSideChat.ts`, `chatOutline.ts` | Port | #433 |
| Subagents pill (in progress, completed) | `sessionSubagentsPill.ts` | Covered | Subagent chats (2.2) |
| Usage summary per model and session | `chatUsage.ts`, `agentsWindowUsage.ts` | Covered | Plan limits and the usage row under the composer (2.5) |
| Tabbed model picker steps | `modelPickerWorkflow.ts`, `chatInputPicker.css` | Covered | One-click model picker and Effort that sticks (2.5) |
| Session titles from the agent or a utility model | `titleGenerationConfiguration.ts` | Covered | Klawly names a fresh chat after its first turn (session history, 2.7) |
| New Session action in the Agents window | `newSessionAction.ts` | Covered | New Agent in the title bar and menus (2.5) |
| Failed turns kept, worktree failures explained | `persistedFailedTurnsContribution.ts`, `worktreeFailureContribution.ts` | Covered | Stop / retry / regenerate with failure recovery (2.2), background agents (2.7) |
| Sessions list filters by harness and by local or cloud | `sessionsListFilters.ts`, `sessionApplication.ts` | Covered | Session history search, pins and archive, and the Agents column's local and background agents (2.7). Klawly has one harness, so a harness filter has nothing to filter |
| Agents-window welcome phrases | `welcomePhrases.ts` | Covered | Home and watermark (2.5) |
| Background shells: list running shells, live output, accessible view | `sessionBackgroundShellsControl.ts`, `sessionBackgroundShellOutputView.ts`, `agentHostBackgroundShells.ts` | Wait | Shell tool cards mark background commands (`run_in_background`), but there is no list of running shells with live output and stop. Becomes a Port if long-running dev servers from chat turn out to be common |
| Worktree storage cleanup: disk use per session, cleanup editor, notice | `sessionWorktreeCleanup*.ts`, `worktreeDiskUsage.ts`, `sessionStorageCleanupNotice.ts` | Wait | Klawly removes a background agent's worktree when you delete the agent, and asks first if it holds unapplied changes. Becomes a Port if leftover worktrees pile up |
| Undo notice after archiving or marking sessions done | `sessionsListNotification.ts` | Wait | Small; Klawly's archive is reversible from History |
| Canvases: a model-opened live page in an editor | `sessions/contrib/canvases/`, `channels-canvas`, `chat.canvases.enabled` | Covered | Canvas (2.2, issue 493): Claude writes one sealed HTML page that opens in a Canvas tab and reloads when it is rewritten |
| Codex usage dashboard and status | `codexStatusDashboard.ts`, `codexStatusEntry.ts`, `node/codex/` | Skip | Codex-only |
| Copilot agent host internals: MCP tool routing cache, turn preparation overlap, relay activity, Copilot session discovery | `node/copilot/`, `common/meta/copilotd/`, `relayActivity.ts`, `chat.agentHost.experimental.*` settings | Skip | Copilot-only service; Claude Code handles MCP and its own session lifecycle |
| File-name snapshot of the workspace in the first turn | `chat.experimental.workspaceSnapshot` | Skip | Copilot harness only; Claude Code orients itself with its own tools and `CLAUDE.md` |
| Microsoft account probe in chat setup | `chatSetupMicrosoftProbe.ts` | Skip | Copilot sign-in |
| Agents window on a phone | `mobileWorkbench.ts` | Skip | Klawly is a desktop app; Claude Code's Remote Control covers using a session from a phone |
| Pet colors and the working-logo animation | `chatPetColors*.ts`, `chatWorkingLogoDraw.ts` | Skip | Upstream branding |
| Session, account and marketplace telemetry | `sessionsAccountTelemetry.ts`, `customizationsTelemetryService.ts`, `customizationMarketplaceInstallTelemetry.ts` | Skip | Klawly sends no telemetry |

### 1.142 (merged 2026-10-19, PR in #820)

Listed from the new files under `src/vs/workbench/contrib/chat/**`, `src/vs/sessions/**`, `src/vs/platform/agentHost/**` and `src/vs/platform/chat/**` between the 1.141.0 and 1.142.0 snapshots. Changed files were only skimmed.

| VS Code Copilot feature | Upstream reference | Decision | Klawly |
|---|---|---|---|
| Mission Control: share a session or environment with another machine through a relay, sealed credentials | `node/missionControl/`, `remoteAgentHost/missionControl*.ts`, `common/missionControlEnvironment.ts` | Skip | Needs Copilot's Mission Control service and a GitHub-hosted relay. Claude Code's Remote Control covers using a session from another device |
| Codex continuation: carry a Codex session on in the Copilot harness | `codexContinuation*.ts`, `codexAccountPlan.ts`, `codexModelSelection.ts` | Skip | Codex-only |
| Agents window invitation and its onboarding tour | `agentsWindowInvitation.ts`, `agentsWindowInvitationOnboarding.ts`, `agentsWindowInvitationTour.ts` | Skip | Promotes upstream's Agents window. Klawly's first run is its own setup flow (2.1) |
| Customization marketplace: welcome, install links, installs tied to a marketplace entry | `customizationMarketplaceWelcome.ts`, `aiCustomizationUrlHandler.ts`, `customizationMarketplaceInstallationAssociation.ts`, `agentHostCustomizationMarketplaceInstallProvider.ts` | Wait | Klawly installs plugins, skills and MCP servers through Claude Code's own marketplaces. Becomes a Port if a marketplace deep link is asked for |
| Image generation in chat: batch and progress parts, reveal animation | `chatImageGenerationBatchPart.ts`, `chatImageGenerationProgressPart.ts`, `chatImageReveal.ts`, `agentImageGenerationMeta.ts` | Skip | Claude has no image generation tool |
| Tool group summary line and artifact pills | `chatToolGroupSummary.ts`, `toolInvocationSummary.ts`, `chatArtifactPillSource.ts` | Covered | Grouped tool cards and the changed-files pill (2.2) |
| Sessions list notice and cloud automation store | `sessionsListNotice.ts`, `cloudAutomationStore.ts`, `githubCloudAutomationStore.ts` | Skip | Copilot cloud automations; Klawly's Agents column has its own notices |
| Chat layout owner keys, editor working set per session, grid gap | `chatLayout.ts`, `chatLayoutOwnerKeys.ts`, `sessionEditorWorkingSet.ts`, `gridGap.ts` | Covered | Upstream layout plumbing for the Agents window. Klawly's agents-only layout keeps its own state (2.5) |
| MCP server configuration form with accessibility, environment variable expansion | `mcpServerConfigurationForm.ts`, `mcpServerConfigurationFormAccessibility.ts`, `mcpEnvironmentVariableExpansion.ts` | Covered | Klawly reads MCP servers from Claude Code's config; the form is the stock VS Code MCP UI, kept as is |
| Dev container sandbox, session isolation tools, pull request resolver, background work stop | `devContainerSandbox.ts`, `sessionIsolationTools.ts`, `pullRequestResolver.ts`, `agentHostBackgroundWorkStopMeta.ts` | Skip | Agent host (Copilot harness) internals. Where a session runs is tracked in #425 |
| Agent host chat catalog v2 and storage migration, protocol compatibility | `agentHostChatCatalogV2.ts`, `agentHostChatCatalogMigration.ts`, `agentHostProtocolCompatibility.ts` | Skip | Agent host storage; Klawly keeps sessions in Claude Code's own history |
| Terminal sandbox engine no longer uses the mxc sandbox runtime | `platform/sandbox/`, `terminalSandboxEngine` | Covered | Klawly never shipped mxc-sdk; Claude Code's own sandbox is used (#432) |

### 1.145 (merged 2026-11-30, issue #96)

Listed from the new files under `src/vs/workbench/contrib/chat/**`, `src/vs/sessions/**`, `src/vs/platform/agentHost/**` and `src/vs/platform/chat/**` between the 1.142.0 and 1.145.2 snapshots, and the release notes. Changed files were only skimmed.

| VS Code Copilot feature | Upstream reference | Decision | Klawly |
|---|---|---|---|
| Signed-out operation always on | `chat.shared.contribution.ts`, `agentHostPolicyReadiness.ts` | Covered | Klawly needs no Copilot sign-in; its own allow-signed-out setting is removed |
| Extension API `vscode.github` | `extHost.api.impl.ts` (`createGitHubApi`) | Covered | Ships with the workbench API next to the `klawly` namespace |
| Multiple chat providers setting | `ChatProvidersSettingId`, `seedMultipleChatProvidersFromEnvironment` | Skip | Klawly's one chat is Claude Code |
| Agent host wire log in JSONL | `chat.agentHost.ahpJsonlLoggingEnabled`, `chatDebugWireLogView.ts` | Skip | Copilot agent host debugging; Klawly's Claude protocol has its own log |
| Computer use setting | agent host computer-use config | Wait | Revisit when the Claude Code CLI exposes it headless |
| Chat pet widget | `/pet` slash command | Skip | Decoration, not part of Klawly's agent pane |
| Customization migration dashboard and migrate with agent | `customizationMigration*.ts` | Skip | Moves Copilot customizations; Klawly reads Claude Code's own files |
| Saved Claude chat reader through the Agent SDK | `agentHost/node/claude/claudeSavedChatReader.ts` | Skip | Klawly drives the installed CLI and bundles no Agent SDK (issue 1654) |
| `core-ci-pr` task, Copilot CLI shim | `.vscode/tasks.json`, `extensions/copilot` | Skip | Not shipped by Klawly |

No row is a Port, so no follow-up issue is filed.
