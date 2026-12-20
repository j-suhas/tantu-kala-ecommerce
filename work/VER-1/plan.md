# Plan: VER-1

Approved: lead, 20 Dec 2026 (sprint plan approved by Suhas, D-132).

Testers (Sonnet 5.5, medium effort, two at a time, each in its own harness worktree cut from `release/r1`; plain `npm ci` first; slot = TK_UAT_SLOT):
1. tk-test-journey (slot 1) and tk-test-device (slot 2): round A.
2. tk-test-look (slot 3) and tk-test-breaker (slot 4): round B.
3. tk-test-data (slot 5): round C. Money path: cart totals 162, 562 and 879, order to the local fake sheet, the email text, Code.gs checks.
Each writes `work/VER-1/tests/<angle>.md` (format in the skill) and commits on its branch; the lead copies the reports and tests into `release/r1`.
Then: the lead (or tk-qa) merges the reports into `work/VER-1/verify.md` with `Result: PASS` or `FAIL`, one fix task for all Blocker and Major findings, re-run of the failing tests, and `work/release-r1/verify.md` for the release gate. Fix rounds stop at 3.
Hook rules for workers (learned): no `cd ... &&`, no shell redirects or heredocs, no compound sed edits; use Read, Write and Edit; plain `npm ci`, not `--prefix`.
