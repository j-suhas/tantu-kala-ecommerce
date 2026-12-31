# Review: L1-4

## Part A

| Who | Commit | Result |
| --- | --- | --- |
| tk-reviewer (Sonnet) | 6b516e0 | Request changes: 2 Major, 2 Minor. Both Majors were about the lead's own rule for copied pages |

All four were repaired in 19ec8da, with tests: only one type alone is refused, and copies are found by comparing the pieces and give a warning. Only the lead has read that repair.

For part B: once a collection address is in the address list of `check:urls`, a collection that loses its last piece would fail that check. Decide there what its address leads to.

Verdict: approve
