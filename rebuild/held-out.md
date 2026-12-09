# Held-out feature

Held-out: R77

R77 (step S9): import another editor's settings, keybindings, snippets, extensions and rules, with Keep Mine, Overwrite and New Profile modes, a backup first, and Undo Import. Spec text: `requirements.md` line 464, canvas frame `architecture/arch-cf-settings-import`.

## Why this one
- Self-contained once its other mentions are removed. R77 is not alone in the spec: it also appears in R3 (S2, the "Import settings from..." link on the setup card), R15 (S4, the command-id count and the 4 import commands: claude.importFromVSCode, claude.importFromCursor, claude.importFromClaudeCode, claude.undoImport), the rules (`rules.mjs:88,116`), the feature map (`source/features.json:592`), the inventory (4 command lines, 3 text lines, 1 feature line) and `strings.json`.
- Absence blocks no step because `pack.mjs` removes all of those from every other step's pack: the link from R3, the 4 commands and the count from R15 (219 becomes 215), the frame `architecture/arch-cf-settings-import`, and the strings. With them gone, no other requirement mentions import.
- Large enough to be a real test: 1,761 lines in `claudeImport.ts` at the pin, a defined check (fixture import, skip reasons, byte-identical undo).

## What it is for
After the rebuild passes its other checks, one unseen builder run is given R77's spec only and judged on its check. If it passes, the spec is complete enough to rebuild a feature nobody practised on. If it fails, the spec text, not the builder, is what to fix.

## Rule
The builder pack generator (`rebuild/tools/pack.mjs`) builds each pack from requirements, inventory lines, frames and strings, and drops the ids on the `Held-out:` line and everything listed above. `node rebuild/tools/pack.mjs --self-test` greps every pack and the strings output for all of those markers and fails on any hit. The held-out entry stays in `requirements.md` so the trace still covers it; only builder packs omit it.
