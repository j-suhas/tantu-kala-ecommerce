# release/launch merge log

Cut from `v2` at bfe7418 on 23 Dec 2026.

| Task | PR | Commit | Conflicts | Re-test after merge |
| --- | --- | --- | --- | --- |
| DES-R3 part A | #83 | a1a4007 | none | `check:pii` OK; design files only, so no build or tests. The CI browser job had not finished |
| DES-R3 part B | #84 | 72eb239 | `work/DES-R3/{verify,review}.md` (kept part B's text, which includes part A's) | `check:pii` OK; design files only, so no build or tests. Sourcery: 13 findings triaged in review.md |
| DEP-1 | #85 | c4a2a96 | none | build, 388 unit and 48 local-fake tests pass after the merge. Sourcery: 3 licence findings rejected (development tool, same licence as before) |
| R2-TESTISO | #86 | 44127b5 | none | fake backend 56 pass, 0 fail, 10 todo after the merge; test tools only, so no new build. One-command full browser run still going (ruling 1). Sourcery: 5 points, 2 to CI-E2E, 1 watched, 2 rejected |
| L7-1 | #87 | 78adcc8 | none | build, 425 unit and 56 order tests, every `check:*` pass after the merge. Browser: 15 of 15 on the branch, not repeated. CI `checks` passed; the CI browser job had not finished. Sourcery: 7 comments, 4 fixed, 2 later, 1 rejected |
| CTR-1 | #88 | 8e4a53b | none | build, 733 unit (2 wait for F-5) and 56 order tests, every `check:*` pass after the merge. No page or script changed, so no browser run. Sourcery refused: over its 2,500-line limit, so the outside look comes with the final review. CI `checks` passed; the browser job had not finished |
| R2-HARDEN | #89 | f21e456 | none | build, 746 unit (2 wait for F-5) and 56 order tests, every `check:*` pass after the merge. Browser: `r2-harden` 9 of 9 on the branch, not repeated (only tests and documents changed after it). Sourcery: 6 comments, 2 fixed, 2 to F-6 and L3-3, 2 rejected |
| CI-E2E | #90 | 59b2020 | none | build, 746 unit (2 wait for F-5) and 72 order tests, every `check:*` pass after the merge. CI browser job: 521 passed, 127 skipped, 7 minutes 9 seconds, with F3-DEV-2/3 passing on iPhone. Sourcery: 7 comments, 1 wrong, 6 for later |
| SEO-F (robots.txt) | #91 | e4be042, b9c23a8 | none | The first commit went in with one red test: the lead's script did not stop on a failure. Not pushed until the second commit repaired the test. Then build, 772 unit (2 wait for F-5) and 72 order tests, every `check:*` pass. Sourcery: 2 comments, 1 fixed, 1 is a launch step for Suhas |
| API-1 | #93 | 12286e4 | none | Build, 1405 unit (2 wait for F-5), 87 order tests, every `check:*` pass; CI browser job green. Sourcery: 5 comments, no code change, reasons in `work/API-1/review.md` |
| F-5 | #92 | 2ab11ca | none | Build, all 1616 unit tests (none waiting any more), 88 order tests, every `check:*` pass; CI browser job green on the third run. Run 1: a test only worked on the development server. Run 2: a sorting test read the cards before they moved (30 of 30 after the fix). Sourcery refused: over 2,500 lines |
| L8-2 | #94 | 5444204 | none | Build, 1641 unit and 88 order tests, every `check:*` pass on the merged code; CI browser job green on 6597164, the branch with the review fixes but before the release (API-1, F-5) was merged in. Sourcery: 10 comments, 4 fixed, 4 assigned (F-6, L3-1, L3-2, L3-3, ROB-1), 2 rejected, reasons in `work/L8-2/review.md` |
| L2-1 part A | #95 | 574c42d | none | Build, 1735 unit and 88 order tests, every `check:*` pass; built site unchanged; CI all green. No review comments on the PR |
| CONTENT-FW errors | #96 | 2beac01 | none | Build, 1846 unit and 88 order tests, every `check:*` pass; CI all green (browser job 20 minutes, 12 of them a slow download). No review comments on the PR |
| F-6 | #97 | 9822ffe | none | Build, 2286 unit and 88 order tests, every `check:*` pass; CI all green. No review comments on the PR. Not run on Google yet |
| L3-1 part A | #98 | a4bf368 | none | Build, 2989 unit and 88 order tests, every `check:*` pass on the merged code; CI all green. Sourcery did not review it (over its line limit) |
| CONTENT-FW guide | #99 | b611e69 | none | Build, 3009 unit and 88 order tests, every `check:*` pass on the merged code; CI all green on c588be3, before the checkout logic (no page uses it) was merged in. Sourcery: no review, its free lines for this month are used up |
| L2-1 part B | #100 | 9e20c93 | none | Build, 3055 unit and 88 order tests, every `check:*`, festival browser spec 57 of 57 on three screens; CI all green on 331b215, after one real fix it found (missing space on desktop). The lead's fixes of the review findings were read by nobody else |
| L3-2 | #101 | 29dbfa6 | none | Build, 3164 unit and 88 order tests, every `check:*` pass on the merged code; CI all green. Sourcery: no review, no free lines left this month. Not run on Google yet |
| PB-1 | #102 | 83c6686 | none | Build, 3408 unit and 88 order tests, every `check:*`; 157 pages compared before and after: identical; CI all green. No Cloudflare build with the Sheet yet |
| SEASON-1 A | #103 | 43efb1f | none | Build, 3451 unit and 88 order tests, every `check:*`; pages unchanged; CI all green |
| VIDEO-1 | #104 | 446da6c | none | Build, 3470 unit and 88 order tests, every `check:*`; CI all green |
| L1-4 A | #105 | 2c93a49 | none | Build, 3498 unit and 88 order tests, every `check:*`; pages unchanged; CI all green |
| L3-1 B | #106 | 02ed11c | none | Build, 3550 unit and 88 order tests, every `check:*`, 335 browser tests with the page switched on; old pages unchanged; CI all green |
| OPS-MENU A | #107 | 17a582d | `envelope.test.mjs` with PB-2, solved there | With L3-1 B: build, 3786 unit and 88 order tests, every `check:*`; CI all green |
| L4-1 B | #108 | 6f8f982 | page half taken out, comes with part A | Build, 3874 unit and 88 order tests, every `check:*`; CI all green |
| PB-2 | #109 | 48e55b7 | none | Build, 4302 unit and 88 order tests, every `check:*`; CI all green (first browser run stopped at 20 minutes, download of browsers) |
| L5-1 script | #110 | 6597c22 | `holdsPhone_` stood twice (with PB-2), renamed, a test refuses it now | With PB-2: build, 4376 unit and 88 order tests, every `check:*`; CI all green |
| L4-1 A | #111 | f5173b4 | none | With L5-1 script: build, 4420 unit and 88 order tests, every `check:*`; CI all green before the last merge of the release |
| L6-1 A | #112 | aaf8433 | none | Build, 4596 unit and 88 order tests, every `check:*`; CI all green |
| L3-3 A | #113 | 1e467a1 | none | Build, 4685 unit and 88 order tests, every `check:*`; CI all green. Four iphone tests of L3-1 depend on the speed of the computer, repair in part B |
| L5-1 B | #114 | 5cc1480 | none | With L3-3 A: build, 2979 unit tests of tests/unit and 88 order tests, every `check:*`; CI all green before the last merge of the release |
| MIG-1, ROB-1 A | #115 | 0034041 | none | With L5-1: build, 5001 unit tests, every `check:*`; 88 order tests before that merge; CI all green |
| L4-2 | #116 | 597e7ab | none | With MIG-1: build, 5029 unit tests, every `check:*`; 88 order tests before that merge; CI all green |
| FIX, script | #117 | af54820 | none | Final review area 1. With L4-2: build, 5061 unit tests, 88 order tests, every `check:*`; CI all green |
| FIX, content | #118 | 18bf98b | none | Final review areas 3 and 4. Build, 5110 unit tests, 88 order tests, every `check:*`; CI all green |
| L6-1 part B | #119 | 86e0db3 | none | Build, 5175 unit tests, 88 order tests, every `check:*`, the page's browser tests on three devices; CI all green |
| L3-3 B | #120 | 07a8971 | none | Build, unit tests, 48 order tests, every `check:*`; the browser suite is green at GitHub on #121, which contains all of #120. On #120 itself one test failed that depends on speed (three tabs), repaired in REL |
| FIX, old order path | #121 | a765c63 | three files changed twice, taken from the branch | Same tree as the branch; CI all green, browser suite too |
| SEC-REL, DES-REL, ROB-1 B, NFR-PASS | #122 | 629968f | release merged into the branch first | CI all green, browser suite too |
| OPS-MENU B, LAUNCH-CHK guides | #123 | db240b0 | none | Build, 5308 unit and 48 order tests, every `check:*`; CI all green |
| REL, repairs of the release test | #124 | 85e3c0a | none | Same tree as the branch. Build, 5334 unit and 49 order tests, every `check:*`; CI all green |
| REL, test repair | #124 | 8f445cf | none | Only a test file. `test:uat` 49 passed, three times; the quick checks at GitHub green |
| L3-2, look of the order email | in #125 | c9e162f | none | Asked for by Suhas on 26 Dec, straight into the release. Build, 5346 unit and 49 order tests, every `check:*`; tk-security approve |
| REL, early tap on the pay screen | in #125 | 1fdb5c8 | none | Found by the browser tests of #125. 5346 unit and 49 order tests, every `check:*`; tk-reviewer approve |
| SCRIPT-FIX | #131 | see git log | none | Same tree as the branch. 5421 unit and 50 order tests, build, every `check:*`. GitHub could not start its run for an hour (delays at GitHub), so its checks run with #125 |
| SHOP-FIX | #132 | see git log | none | Same tree as the branch. 5421 unit and 50 order tests, build, every `check:*`, 417 browser tests by the builder. Delays at GitHub, so its checks run with #125 |
| SCRIPT-FIX, round 2 | #133 | 34c8015 | none | Findings C3 to C11 of the deep test; test script pushed to Google afterwards (deployment 9) |
| SHOP-FIX, round 2 | #134 | 7e253c7 | none | Same tree as the branch. 5453 unit and 50 order tests, build, every `check:*`; tk-qa judged the browser tests |
| PAY-DEVICE | #135 | 55373d2 | none | Same tree as the branch. 5509 unit and 51 order tests, build, every `check:*`; tk-security approve after three readings, tk-qa on the browser tests |
| REL, four test repairs | in #125 | see git log | none | Only `e2e/`: two tabs, the money test, fast taps (red without the guard), the Tab test on Safari. No shop file |
