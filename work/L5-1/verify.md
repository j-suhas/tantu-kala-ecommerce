# L5-1, script half: verify

Commit 02e2b45 with `release/launch` of 25 Dec, 05:13 (publishing) merged in. Run by the lead on 25 Dec, 05:13 to 05:20; build, order tests and checks at 36c0ced, before a rename in the script.

| Check | Result |
| --- | --- |
| `npm run build` | ok |
| `npx vitest run` | 4376 passed, 0 failed, 1 todo |
| `npm run test:uat`, alone | 88 passed, 0 failed, 12 todo (known findings of the old cart) |
| all eight `check:*` | ok |

- The builder broke 43 rules on purpose; four went unnoticed, three got a test, the fourth is a second check of the same thing.
- Together with publishing two functions had one name, and three tests failed. Renamed, and a test now refuses a name that stands twice in the script.
- No separate tester ran for the script half: guessing, lock-out, copied and sorted rows are in `tests/gs/status.test.mjs`. The page half gets its own testers.

Not checked: anything at Google, tries of the very same moment, real courier number formats. Steps: `handoff.md`.

Result: PASS

# L5-1, page half: verify

Run by the lead on 25 Dec on fa277fc (release/launch merged in).

| Check | Result |
| --- | --- |
| Build; check: seo, deps, pii, urls, csp, content, ui, scope | all ok |
| vitest | 4666 passed, 1 todo |
| test:uat | 88 passed, 0 failed |
| Browser suite, page opened by the test build | 78 of 78 on each of android-small, iphone, desktop |
| Device tests | 3 passed on android-small, 2 on iphone and desktop; D2 set aside (review.md), D3 on one engine only |

**Not checked:** real phones, screen readers, in-app browsers, the real script at Google.

Result: PASS
