# ROB-1 part A: verify

Run by the lead on 25 Dec on 550b11c, with release/launch (payment links) merged in.

| Check | Result |
| --- | --- |
| Build | ok |
| check: seo, deps, pii, urls, csp, content, ui, scope | all ok |
| vitest | 4673 passed, 1 todo |
| test:uat | 88 passed, 0 failed, 12 todo (known) |

The builder broke 14 rules on purpose: 11 were caught, 2 got a new test, 1 showed a needless parameter, now removed.
A tester (tk-test-data) attacked it together with MIG-1; findings in `tests/data.md`, repaired in fix round 2.

**Not checked:** anything at Google itself. The steps for the test Sheet are in handoff.md; one real restore is in the launch checklist.

See `work/MIG-1/verify.md`: both tasks go on together from there.

Result: PASS

# ROB-1 part B: verify (tk-qa, 26 Dec, `task/ROB-1-b-pages`)

No file in `src/` changed. The table of calls and the faults are in `network.md`.

| Check | Result |
| --- | --- |
| Build (local script address) | ok: 42 pages, check-csp and check-dist OK |
| vitest | 133 files, 5202 passed, 1 todo |
| test:uat | 48 passed, 0 failed |
| check: seo, deps, pii, urls, csp, content, scope, ui | all exit 0 (ui: score 5.5/10, report only) |
| `rob-1-network`: android-small, iphone, desktop | 15 passed; 29 passed, 1 skipped (slow line, WebKit) |
| `rob-1-closed`: android-small, iphone, desktop | 11 passed; 21 passed, 1 skipped (slow line, WebKit) |
| Earlier suites, android-small | see `network.md`; all pass, two only with the import paths repaired (B3) |

Tests shown to fail: time limits of order, "I've paid" and pincode taken out of the built files: the three "no answer"
tests failed. A second key after the fault: the "same order" test failed with two rows. The scan turns red on the real
files with `signal` removed (in the test itself).

Findings: B1, B2, B3 Minor. No Blocker, no Major.

**Not checked:** anything at Google (redirect and CORS of the real script, its real speed); a real phone or a real
network; slow line on WebKit; a double tap guard removed (no mutation for those two tests); the QR and "Add to cart"
files that never answer (read in the code only); no type check, `package.json` has no script for it.

Result: PASS
