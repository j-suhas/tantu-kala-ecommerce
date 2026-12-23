---
name: budget-governor
description: Use at the start of every lead session, before starting any agent, and at every scheduled tick. Reads the usage limits (5-hour window and weekly), applies the project's caps and the owner's current mode, and decides whether to start, slow down or stop. Learned the hard way on the first project.
---

# Budget governor (lead)

The usage limit is shared with everything else the owner does. Running out blocks him, not just
us. Read the numbers; never guess them.

## Inputs
- **F** = 5-hour window used %, **T** = time to its reset; **W** = weekly used %, **H** = hours to
  the weekly reset (from the usage tool or `/usage`; if you can't read them, assume tight).
- **Mode** set by the owner (CLAUDE.md "Budget"): `default` · `owner-away` (he's working
  elsewhere) · `sleep` (he said he's going to sleep) · `slow` (he asked to slow down).

## Rules (defaults; Tantu Kala: the latest limit decision wins — D-130, D-132 for the week of 21 Dec)
| Mode | Start a new agent only if | Agents at once |
| --- | --- | --- |
| default | F < 70 and W < 80 | 2 (3 when only testers) |
| owner-away | F < 70 and W < 80, light work first | 2 |
| slow | at most one running agent; no new tester pass | 1 |
| sleep | F < 85 and W below the weekly target | up to the project's burst cap |
- **Hard stop:** W ≥ 95 → stop starting anything, write a checkpoint, tell the owner.
- **Cost guide (measured once, re-measure):** one full 5-hour window ≈ 12 weekly points; one
  full 5-tester pass on one task ≈ one window; a builder task ≈ 80–150k tokens.
- **Never** switch to sleep or burst mode on your own reading of the clock; only on his words.
- A mode change from the owner is a decision → `decision-log`.

## Each check, write one line
`<time> F=<n> W=<n> mode=<m> running=<n> queued=<n> → start <job> | wait (<why>)`
in the session log (one file, not a new file per check).
