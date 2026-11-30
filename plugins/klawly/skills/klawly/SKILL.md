---
name: klawly
description: Carry this terminal Claude Code session into Klawly (the IDE) as the same conversation. Use when the user types /klawly or says "continue this in Klawly". Writes a small handoff file, then opens a klawly://agent/import link; Klawly asks the user before it opens anything.
---

# /klawly

Hand this session to Klawly. Klawly resumes the same Claude Code session (same transcript) in the folder's window and puts a note in the message box. It is never sent for the user.

## Steps

1. **Session id**: the newest `*.jsonl` in `~/.claude/projects/<this folder, with / \ : replaced by ->/`. Its file name without `.jsonl` is the id (a UUID). If you cannot tell, say so and stop.
2. **Folder**: the current working directory, absolute. Use the main checkout or worktree you are working in.
3. **Handoff file**: write `$CLAUDE_JOB_DIR/tmp/klawly-handoff.json` (or `~/.claude/tmp/klawly-handoff.json`), absolute path, UTF-8 JSON, under 64 KB:
   ```json
   { "version": 1, "summary": "<one or two lines>", "branch": "<git branch>",
     "goals": [], "open": [], "waitingOnUser": [], "decisions": [] }
   ```
   Fill the lists from `manager_notes` and the session-manager handoff if you have them; else from this chat. At most 20 short items per list. No secrets.
4. **Open the link** (percent-encode the values):
   `klawly://agent/import?session=<id>&folder=<folder>&handoff=<handoff path>`
   - Windows: `cmd /c start "" "<link>"`
   - macOS: `open "<link>"`
5. Tell the user in one line that Klawly will ask before it opens. Do not wait for it.
