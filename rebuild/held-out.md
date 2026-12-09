# Held-out feature

Held-out: R77

R77 (step S9): import VS Code or Cursor settings, keybindings, snippets, extensions and rules, with Keep Mine, Overwrite and New Profile modes, a backup first, and Undo Import. Spec text: `requirements.md` line 464, canvas frame `architecture/arch-cf-settings-import`.

## Why this one
- Self-contained: it reads another editor's files and writes Klawly settings through the file service. No other requirement calls it (`grep R77` finds it only in its own entry, the inventory and the trace).
- Absence blocks no step: the only other touch at the pin is the first-run setup card offering an Import button (`claudeSetupCard.ts`); a build without R77 simply has no such button.
- Large enough to be a real test: 1,761 lines in `claudeImport.ts` at the pin, a defined check (fixture import, skip reasons, byte-identical undo).

## What it is for
After the rebuild passes its other checks, one unseen builder run is given R77's spec only and judged on its check. If it passes, the spec is complete enough to rebuild a feature nobody practised on. If it fails, the spec text, not the builder, is what to fix.

## Rule
The builder pack generator (`rebuild/tools/pack.mjs`) never includes the ids on the `Held-out:` line. `node rebuild/tools/pack.mjs --self-test` fails if one leaks. The held-out entry stays in `requirements.md` so the trace still covers it; only builder packs omit it.
