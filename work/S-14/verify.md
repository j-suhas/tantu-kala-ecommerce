# Verify: S-14 PII scanner gaps (18 Dec 2026)

Branch `task/S-14-pii-gaps`: the builder's commit e36fc63, then the lead's merge of `release/r1` and two follow-ups (the old known-file test updated to the new rule; three tracked files reworded so the stricter scanner passes). The lead ran every check below. No five-tester pass: ruling in `rulings.md` (a security review by tk-security stands in).

| Check | Result |
| --- | --- |
| `node scripts/ci/check-pii.mjs` on the real tree | `check-pii OK`. The two known files still print their REPORT-ONLY webhook lines as before. |
| The same command before the three rewordings | It FAILED on three tracked files (a Script ID in OWNER-INPUTS and two spaced phone examples in `work/SD-1`). That is the stricter scanner doing its job on the real tree; see `rulings.md`. |
| `npx vitest run` | 12 files, 150 tests passed. The scanner file has 21 tests, none marked `it.fails`; the old known-file test in `tests/ci/checks.test.mjs` was rewritten for the new rule (it failed before the rewrite). |
| `npm run test:uat` (node:test, order script) | 39 passed, 0 failed. |
| Gaps closed | (l) spaced and hyphenated 5+5 phone numbers; (i/j) tokens with `/`, `_`, `-` and prefixed tokens (ghp_, github_pat_, glpat-, xox, AKIA); (k) unreadable, NUL-byte and UTF-16 files now fail by name; (h) the two known env files tolerate only the two webhook URLs they hold today, by hash. |
| False-positive tests | New tests show ordinary paths, dates, version numbers, prices, https URLs with long paths and camelCase names are not flagged. |

Not run: a scan of git history (out of scope), a "revert the fix, watch the tests fail" pass for every new test (the old `it.fails` marks passing were the proof they failed before), Windows and Linux line-ending differences.

Result: PASS
