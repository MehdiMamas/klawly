# Source dumps for tools/gen.mjs

`gen.mjs` reads these files so the spec can be rebuilt from the repo alone. They are text dumps of the As-is canvas, not hand-written.

- Hub: the `studio-hub` git repo (Artifact Studio, read only), folder `klawly/`. Every dump below was taken at hub commit `b3649ff8f66f967c02c11deb3afd92209037aa9d` ("klawly v8 wip: round 8"). Hub commit `c2693fda70c97925762121f2e704f5bde7deebca` (2026-12-09) only adds postmortem frames; the dumped frames are the same. Run each hub command from the root of that repo.
- Frame text: the frame HTML with `<style>` and `<script>` blocks removed, `</tr>`, `</p>`, `</div>`, `</h1..6>` and `</li>` turned into line breaks, `</td>` and `</th>` into ` | `, other tags removed, and the entities `&amp; &lt; &gt; &quot; &#39;` decoded.
- `arch-settings.txt`: text of the architecture frame `architecture/arch-settings` (one row per setting: key, default, type, scope, source). Extract: `git show b3649ff8:klawly/pages/architecture/frames/arch-settings.html`, then the frame-text rule above. One row, `claude.maker.active`, was corrected by hand to read `claudeMakerService.ts:48` (the hub row says "not verified").
- `screens.txt`: file names of `pages/screens/frames/*.html` (420 screens, `index.html` left out). Extract: `git ls-tree --name-only b3649ff8 klawly/pages/screens/frames/`, then drop the folder and the `.html` suffix.
- `frames.txt`: every `page/frame` name on the canvas (architecture, flow, decisions, plan, design, cover, screens); a requirement's frame must be listed here. Extract: `git ls-tree -r --name-only b3649ff8 klawly/pages`, keep the lines containing `/frames/`, rewrite `klawly/pages/<page>/frames/<name>.html` as `<page>/<name>`.
- `features.json`: facts for the 11 `klawly_*` tools and 12 feature services, read from the old code at the pin (`bd4764f1`) with `git show bd4764f1:<file>` for each file named in the entry, with the architecture frame each one is drawn on. There is no hub command for it.

The old code itself is read with git at the pin (`git show`, `git grep`, `git ls-tree`); there is no checkout. Run `node rebuild/tools/gen.mjs`, then `node rebuild/tools/rebuild-trace.mjs rebuild/trace.json`.

The command and setting lists are not scraped with regexes. `tools/old-code.mjs` extracts `src/vs` at the pin with `git archive` into a temp folder (`<tmp>/klawly-rebuild-<pin10>`, never the repo) and runs `tools/scan-ts.mjs`, which walks every non-test file with the TypeScript 6 checker (`@typescript/typescript6`, installed in `<tmp>/klawly-rebuild-ts`, never in the repo; `npm install @typescript/typescript6` there). Each registerAction2, registerEditorAction, registerCommand, registerCommandAndKeybindingRule and registerCommandAlias site gives an id or a recorded problem, and generation fails on any problem. A site is kept when it is in a Klawly folder or its id starts with claude., klawly., agentsVoice. or agents.. Settings come from every registerConfiguration and are compared both ways with `arch-settings.txt`.

- `tools/known-misses.txt`: ids earlier reviews found lost; `gen.mjs` fails if any is missing from the inventory.
- `strings.json` (one level up): every localize and localize2 call in the Klawly files at the pin (key, text, file); each file must have a text rule.
- A literal census of command-shaped strings was tried and dropped: 51 such strings are not registered commands (internal menu and webview action ids), more than the 40 allowed for an allowlist, so the allowlist size is 0.
- The `seen: pending` lines need the running old app: its live CommandsRegistry and ConfigurationRegistry dump must equal the inventory.
