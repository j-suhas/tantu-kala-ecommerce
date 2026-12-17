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

## After fix round 1 (18 Dec 2026, lead re-run on the branch merged with `release/r1`)

| Check | Result |
| --- | --- |
| `node scripts/ci/check-pii.mjs` on the real tree | `check-pii OK`; the same two report-only webhook lines. The merged tree first failed on RT-1 files (spaced example numbers in a test and two notes); the lead rebuilt the test values at runtime and reworded the notes. |
| `npx vitest run` | 14 files, 237 tests passed (195 before the round; 32 of the new tests failed on the old scanner). |
| `npm run test:uat` | 41 tests: 39 passed, 0 failed, 2 todo (both todo tests are old, in `tests/uat/fix1-data.test.mjs`). |
| Lead probes (synthetic values built at runtime) | Caught: ten digits, two groups of five (space, brackets, `+91-`, leading 0, zero-width space, en dash), a random 40-character token, a token glued after a known webhook URL, `sk-`, a JWT shape, a PEM header, a 39-character `AIza` key, a 40-character hex string. Clean: dates, prices like 1,00,000, versions, order references, UUIDs, ordinary prose, a `data:` image URI. Not caught, as accepted in `rulings.md`: a number with a dot directly before it, 4+3+3 splits, numbers split over two lines, non-ASCII digits. Seven pathological 200,000-character lines each scanned in under 15 ms. |

Result: PASS
