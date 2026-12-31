# Review: R2-TESTISO (tk-reviewer, 23 Dec 2026)

The fix is correct. A request the test server has already received cannot write after a reset. The 8 new tests fail without it. No existing test is weakened. Nothing is dropped unless a reset happens, so it cannot hide a lost order.

| # | Severity | Finding | Result |
| --- | --- | --- | --- |
| 1 | Major | No clean full run in one command; the second split run had 16 unexpected failures | Ruling 1 |
| 2 | Minor | A data folder per slot was not in the brief | Ruling 2 |
| 3 | Minor | A stale request still fetches the price list before it is dropped, up to 4 s | CI-E2E |
| 4 | Nit | Dropped requests leave no trace | CI-E2E |
| 5 | Nit | A claim the page still holds is sent after the reset; it writes no row or email | No change |

The reviewer asked for changes, with one condition for approval: "findings 1 and 2 recorded as above. The diff can then pass as it is." The lead recorded both in `rulings.md`.

Verdict: approve
