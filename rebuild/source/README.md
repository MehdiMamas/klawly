# Source dumps for tools/gen.mjs

`gen.mjs` reads these files so the spec can be rebuilt from the repo alone. They are text dumps of the As-is canvas, not hand-written.

- Hub: the `studio-hub` git repo (Artifact Studio, read only), folder `klawly/`. Every dump below was taken at hub commit `b3649ff8f66f967c02c11deb3afd92209037aa9d` ("klawly v8 wip: round 8"). Hub commit `c2693fda70c97925762121f2e704f5bde7deebca` (2026-12-09) only adds postmortem frames; the dumped frames are the same. Run each hub command from the root of that repo.
- Frame text: the frame HTML with `<style>` and `<script>` blocks removed, `</tr>`, `</p>`, `</div>`, `</h1..6>` and `</li>` turned into line breaks, `</td>` and `</th>` into ` | `, other tags removed, and the entities `&amp; &lt; &gt; &quot; &#39;` decoded.
- `arch-settings.txt`: text of the architecture frame `architecture/arch-settings` (one row per setting: key, default, type, scope, source). Extract: `git show b3649ff8:klawly/pages/architecture/frames/arch-settings.html`, then the frame-text rule above. One row, `claude.maker.active`, was corrected by hand to read `claudeMakerService.ts:48` (the hub row says "not verified").
- `screens.txt`: file names of `pages/screens/frames/*.html` (420 screens, `index.html` left out). Extract: `git ls-tree --name-only b3649ff8 klawly/pages/screens/frames/`, then drop the folder and the `.html` suffix.
- `frames.txt`: every `page/frame` name on the canvas (architecture, flow, decisions, plan, design, cover, screens); a requirement's frame must be listed here. Extract: `git ls-tree -r --name-only b3649ff8 klawly/pages`, keep the lines containing `/frames/`, rewrite `klawly/pages/<page>/frames/<name>.html` as `<page>/<name>`.
- `features.json`: facts for the 11 `klawly_*` tools and 12 feature services, read from the old code at the pin (`bd4764f1`) with `git show bd4764f1:<file>` for each file named in the entry, with the architecture frame each one is drawn on. There is no hub command for it.

The old code itself is read with git at the pin (`git show`, `git grep`, `git ls-tree`); there is no checkout. Run `node rebuild/tools/gen.mjs`, then `node rebuild/tools/rebuild-trace.mjs rebuild/trace.json`.
