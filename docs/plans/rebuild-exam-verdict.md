# Is the blueprint exam the right check for a 1:1 rebuild? (2026-12-05)

## Answer
No. The 40-question exam measures whether a reader can find facts on the canvas. It cannot prove the canvas holds everything. That flaw was found and fixed today in the ACES work, but the fix never reached this Mac, so Klawly kept looping on the retired rule.

## Where "40 questions" came from
- claude-sync#224 (2026-11-26). You picked "0 wrong facts, 0 decision gaps" over a 100% score, because a canvas at 92% passes a fresh 100% set only about 0.5% of the time.
- The number 40 was a sample size. Nothing proved it was enough, and no sample size could: a sample never shows what was never asked.
- Klawly's evidence: sets 2 to 9 scored 55% to 93.6%. Every fresh set found a new tail of missing behaviour.

## What your goal needs
"The same app, one to one, with better code underneath" breaks down into four checks:
1. **Everything is listed.** Every behaviour of the old app appears in the spec, or is dropped by name with a reason.
2. **Each behaviour is checked against the old app.** The check fails on an empty build and passes on the old app.
3. **The spec says what, not how.** It describes behaviour, never the old algorithm, so the builder is free to write it better.
4. **Better is measured.** Speed, size and defects are scored against the old app before the switch.

The exam does none of these. It samples instead of listing (1), it grades answers instead of running checks (2), and it measures neither 3 nor 4.

## What the other chats did (ACES)
- **Postmortem.** ACES's failed rebuild left 93 gaps:
  - 14 were in the spec, but the builder skipped them.
  - 13 pointed at old code the builder can't read.
  - 16 were parts no screen shows (signing, permissions, CI) that no step owned.
  - Only 8 were truly missing from the spec.
  - The exam would have caught at most those 8.
- **Fix, merged today.** [claude-sync-tools PR 5](https://github.com/MehdiMamas/claude-sync-tools/pull/5) replaces the exam with `references/rebuild-method.md`:
  - an inventory of every behaviour, each mapped to a numbered requirement or a named drop;
  - `rebuild-trace.mjs` fails if any link is missing;
  - one check per requirement, recorded from the old app as a black box;
  - 3 in 10 checks held back from the builder;
  - old-vs-new runs on the same inputs;
  - a builder that never sees the old code;
  - fixed classes for the non-screen parts;
  - a scorecard frozen before the build (size, start-up time, defects, plus one held-out feature to measure how easy the code is to extend).
- **Better algorithms are allowed by design.** Requirements must use behaviour words with no names from the old code. Known bugs go on a "fix on purpose" list.
- **Proof so far:**
  - On the small path, 3 of 3 fresh runs gave 0 unexplained differences on 2,000 to 21,500 inputs.
  - On the ACES full path, step S1 has 54 of 54 requirements with checks.
  - The full path on a whole app is still unproven. The ACES phase 4 rebuild is the first test.
- **The Potato and slim-down chats** changed the rules and the sync. They did not touch the exam.

## Does the outside world do it this way? Yes
- **Characterization ("golden master") tests** record what the old system actually does, so a change can't silently alter it ([Wikipedia](https://en.wikipedia.org/wiki/Characterization_test), Feathers' term).
- **Differential, or back-to-back, testing** gives the old and new systems the same input and treats the old one as the oracle. It catches what nobody wrote down ([Wikipedia](https://en.wikipedia.org/wiki/Differential_testing)). GitHub's [Scientist](https://github.com/github/scientist) does this in production.
- Both match the method's "checks from the old system" and "old-vs-new" parts. A sampled Q&A exam has no counterpart in this practice.

## Gaps still open
1. **This Mac runs old copies.** The installed blueprint skill dates from Nov 30, and the group rules copy in `~/.claude-sync` still says "40 questions". So any session here still runs the exam. Klawly's exam loop was the result.
2. **The method is unproven at Klawly's size.** Klawly has about 146k lines of its own code plus the Code - OSS upstream. Wait for the ACES phase 4 result before trusting the full path at that scale.
3. **Speed checks are too thin for Klawly.** The scorecard only has start-up time, and Klawly's history is about lag. Klawly needs its own targets: chat scroll in a long session, memory after 1 hour, time to first token. The method also says it can't prove behaviour under load or over weeks.

## When Klawly resumes
- Stop the exam loop. The v8 canvas is kept as the spec.
- Build the inventory and trace from Klawly's own code. Upstream stays pinned by its tag.
- Record the checks from the running old app. Add the Klawly speed targets. Build in an empty repository.
