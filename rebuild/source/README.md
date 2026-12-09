# Source dumps for tools/gen.mjs

`gen.mjs` reads these files so the spec can be rebuilt from the repo alone. They are text dumps of the As-is canvas, not hand-written.

- Hub: `~/studio-hub/klawly` (Artifact Studio, read only). Canvas: `klawly/v7` plus the `v8 wip` rounds 6 to 8.
- `arch-settings.txt`: text of the architecture frame `architecture/arch-settings` (one row per setting: key, default, type, scope, source).
- `screens.txt`: file names of `pages/screens/frames/*.html` (420 screens, `index.html` left out).
- `frames.txt`: every `page/frame` name on the canvas (architecture, flow, decisions, plan, design, cover, screens); a requirement's frame must be listed here.
- `features.json`: facts for the 11 `klawly_*` tools and 12 feature services, read from the old code at the pin (`bd4764f1`) with `git show`, with the architecture frame each one is drawn on.

The old code itself is read with git at the pin (`git show`, `git grep`, `git ls-tree`); there is no checkout. Run `node rebuild/tools/gen.mjs`, then `node rebuild/tools/rebuild-trace.mjs rebuild/trace.json`.
