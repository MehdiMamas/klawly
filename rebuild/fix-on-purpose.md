# Fix on purpose

The rebuild differs from the old app here, on purpose. Numbers marked proposal are frozen at phase 5 from old-app measurements. Seeded from the canvas postmortem (decisions page, pm2 frames) and the plan change "a window owns its processes".

| id | old app | rebuild | source | step | requirement |
|---|---|---|---|---|---|
| F1 | Turn killed after 10 minutes of silence, no warning | Stall notice by 60 s, no kill while a background command runs, turn resumable | pm2 row 5 | S2 | R6 |
| F2 | Agent looks stuck; head agent never resumes; chat restarts after Stop | Stop ends the turn and all it started; a waiting parent always resumes | pm2 row 6 | S5 | R21 |
| F3 | Child processes outlive their window (many terminal windows, orphans) | A window owns its processes: a per-user process host kills the whole tree within 5 s of a close or crash (Job Object, systemd user scope, tracked tree), a reload or update restart keeps it for a 60 s grace, VS Code persistent terminal sessions off, window lists what runs | pm2 row 7 and the plan To-be change | S7 | R27 |
| F4 | Crash card has no Review changes button | Crash card offers Review changes; crash-free sessions at least 99.5% (proposal) | pm2 row 8 | S2 | R7 |
| F5 | State lost on update (sign-in lost after a Windows update) | Profile survives update, checked on a profile copy per OS | pm2 row 9 | S13 | R46 |
| F6 | Stream and thinking rows not painted live; part ids repeat per turn | Unique part ids; first token painted within 100 ms (proposal) | pm2 row 3 | S4 | R14 |
| F7 | Send Feedback uploads heavy payloads on the UI path | Upload in background, screenshot at most 1 MB (proposal), form never locks | pm2 row 4 | S11 | R39 |
| F8 | Package bloat (Copilot payload, up to 1.7 GB) | Ceiling 2,432 files and 647 MB, target 500 MB, no Copilot or SDK payload; macOS measured before release | pm2 row 2 | S12 | R44 |
| F9 | Blue icon shipped in places | Every icon generated from one source mark and pixel-checked per OS | pm2 row 11 | S12 | R44 |
| F10 | Files over 800 lines (claudeAgentService.ts 3,625); UI depends on stream-json shapes | No file over 800 lines (proposal); UI never imports stream-json types | pm2 row 12 | S1 | R80 |
| F11 | Flaky, time-dependent tests; leaks; red main | Fake clock, no frame waits, leak check, full typecheck per PR | pm2 row 13 | S13 | R47 |
| F12 | Fork drift: about 100 upstream edits | Fewer than 20 listed upstream edits (proposal) | pm2 row 14 | S1 | R48 |
| F13 | Parity check never rendered the app | Per-frame pixel compare, at most 0.1% differing pixels (proposal) | pm2 row 17 | S1 | R2 |
| F14 | Same bug fixed again and again (Send Feedback, Allow Everything) | A fix lands with a saved check for its whole class | pm2 row 10 | S12 | R79 |
| F15 | Dependabot bump broke the clean build (minimatch) | CI runs npm ci and typecheck in each touched folder | pm2 row a; delta ed49a65b | S12 | R43 |
