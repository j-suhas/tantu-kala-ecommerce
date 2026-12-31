# Review: PB-1

| Who | Commit | Result |
| --- | --- | --- |
| tk-security (Opus) | a8d661c | Approve: no Blocker, no Major, 3 Minor, 1 Low, 1 Nit |
| tk-reviewer (Opus) | a8d661c | Request changes: 1 Major (the comparison of the pages was not shown), 7 Minor, 3 Nit. "The main code needs no second full review" |

The comparison is in `verify.md`. The other points were repaired in fix round 2 (73d4d92) and by the lead (guide, LLD-07). Only the builder and the lead have read that round. Left for PB-2: the script must name the row of a wrong setting, and its own check must be as strict as the build's (list in `handoff.md`).

Threats: R-05, R-21, R-47, R-48 (settings) and R-49 closed. R-34 closed for labels; reviews come with L5-2. R-43 closed in the build; on previews it needs `PREVIEW_API_URL`, and the old cart stays a gap until L3-3. R-03 public by design, the guide says so.

Verdict: approve
