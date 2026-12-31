# Review: SHOP-FIX

tk-reviewer (Opus, by reading, on ce54d5d): no Blocker, no Major, approve with seven Minor points.

| # | Finding | Outcome |
| --- | --- | --- |
| 1 | Back from the whole shop to a topic page kept the wrong heading and filter count | fixed, tested in both directions |
| 2 | With storage blocked the cart icon counted a piece that was not kept | fixed |
| 3 | With storage full, "added" was said for a piece that was not kept | fixed |
| 4 | Two "Clear all" went to different places | the second one says "See all pieces" |
| 5 | "One order not paid yet" is not known for sure and invites a second payment | "one order to finish" |
| 6 | The empty occasion page had no check at 320 px | added; it found a heading 17 px too wide, fixed |
| 7 | `make-placeholders.mjs` was never run | accepted: a tool for programmers, the hook does not allow the trial, only its syntax is checked |

The builder found and repaired one more: Back pressed before the filter was ready left the old pieces.
The lead agrees with the rulings in `rulings.md`. Three type warnings outside this task's files stay for PAY-DEVICE and later.

Verdict: approve
