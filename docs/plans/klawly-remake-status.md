# Klawly remake: where we are (2026-12-05)

## In one line
We are getting the **Klawly blueprint canvas** good enough that someone can rebuild the whole app from it alone. It is not there yet. Once it passes, you approve it **once**, and then the rebuild runs to an alpha without asking you again.

## Where this is heading
```
Review ✅ → As-is canvas ✅ → To-be canvas (exam loop) ⏸ ← we are here
       → your one approval → rebuild from scratch → alpha release
```

| Phase | What | State |
|---|---|---|
| 0. Review | What went wrong in the first build: [klawly-history#1661](https://github.com/MehdiMamas/klawly-history/issues/1661) | ✅ done |
| 1. Postmortem | Root causes, each with a fix the rebuild must carry | ✅ done |
| 2. Competitor capture top-up | Kept private, builders never open it. The paid screens were skipped (your answer **A**) and marked "not captured" | ✅ done |
| 3. Klawly As-is (v7) | The current app, captured as a canvas, tag `klawly/v7` | ✅ done |
| 4. To-be (v8) | The design to rebuild from: feature map, architecture, budgets and decisions, checked by the rebuild exam | ⏸ **paused mid exam loop** |
| 5. Rebuild | Fresh from Code - OSS 1.149.0. Builders read only the canvas. Each phase is tested and compared old vs new | not started |
| 6. Alpha | Ships once everything is green (pre-approved by you) | not started |

Canvas: http://127.0.0.1:7420/local/a/klawly (Studio, on the Mac). Tracking issue: [klawly#171](https://github.com/MehdiMamas/klawly/issues/171).

## What "the exam" is and why it takes long
The rule for any blueprint: before anyone builds from it, a helper that has **never seen the code** answers 40 fresh questions using **only the canvas**. The questions are written from the code by another helper and cover UI, user tasks, server, background jobs, data, installers and deploy.

**Pass** = 0 wrong facts on the canvas and 0 missing facts that a design decision rests on. Small missing values (a timeout, a version) do not fail; they get listed as "residual".

You picked **C: keep looping until a set passes.** Each loop goes: grade → sweep the thin *areas* from the code (not just the asked facts) → a brand new question set from a new writer.

## Scores so far
| Set | Score | Result |
|---|---|---|
| 2 | 80% | fail |
| 3 | 55% | fail |
| 4 | 67.5% | fail |
| 5 | 71.25% | fail |
| 6 | 81.25% | fail |
| 7 | 58.75% → 95% on retake after fixes | fail (1 wrong fact, 1 gap) |
| 8 | 93.6% | fail (0 wrong, 2 gaps) |
| 9 | 90% | fail (0 wrong; 5 gaps, of which the advisor says only **2** are real gaps and 3 are residual) |

The trend is good (no wrong facts in sets 8 and 9), but every new set finds a new "tail" of missing behaviour.

## What I did in the last rounds
- **Round 6:** the value extractor now pulls every literal (strings, template text, arrays, object keys) from Klawly's code; 16,971 of 16,971 found on the canvas. Added a 63-page **search index** so the reader finds facts.
- **Round 7:** swept in-chat find (50 rules), the package checks (51 → 102 rules) and the relay's versions. Flagged one shipped help text as stale (it says sharing ends on restart; really only an explicit stop ends it).
- **Advisor (Fable) review after set 9:**
  - The grader had drifted, counting small missing values as gaps. Fixed in the rules frame.
  - Sampling more sets won't end the tail. The real gaps all share one shape: the values are there, but **what the function does** is not.
  - New pass bar: every function Klawly exports has a behaviour row on the canvas (100%), then one fresh set at 0/0.
  - Check the question keys against the code *before* the taker runs (set 9 had 7 key errors).
- **Round 8 (stopped by you mid-run):** generated frames for number thresholds, fallbacks that matter, every CI/release step, and the per-function behaviour rows. It is committed as WIP (`b3649ff8` in the canvas repo); its final checks have **not** run.

## What's next when you say go
1. Finish round 8: run the function-coverage check and fill rows to 100%, run the validator.
2. Set 10: a new writer, keys verified first, a fresh taker, grading under the corrected rules.
3. If it passes: list the residuals on #171, mark the cover checked, tag `klawly/v8`, and ask for **your one approval** (here and on the phone) with the Studio link.
4. Then the rebuild and the alpha run without further asks, except for money, anything public, deleting data or secrets.

## Open things you should know
- **Main build is broken** (a dependency format clash between minimatch and brace-expansion). Reported on #171, not fixed. The rebuild starts fresh, so it doesn't block.
- **Disk is low:** about 12.6 GB free on the Mac.
- **Cost:** every loop is roughly 5 helper runs (fix, writer, taker, grader, sometimes advisor). That is the reason to switch to the coverage check instead of more sampling.
- **Rule friction:** the blueprint skill caps fix rounds at 3 before the advisor; we are at round 8 because you chose "loop until pass".
