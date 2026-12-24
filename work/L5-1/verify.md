# L5-1, script half: verify

Commit a4b19ed, run by the lead on 25 Dec, 05:07 to 05:12.

| Check | Result |
| --- | --- |
| `npm run build` | ok |
| `npx vitest run` | 3947 passed, 0 failed, 1 todo |
| `npm run test:uat`, alone | 88 passed, 0 failed, 12 todo (known findings of the old cart) |
| all eight `check:*` | ok |

- The builder broke 43 rules on purpose; four went unnoticed, three got a test, the fourth is a second check of the same thing.
- No separate tester ran for the script half: guessing, lock-out, copied and sorted rows are in `tests/gs/status.test.mjs`. The page half gets its own testers.

Not checked: anything at Google, tries of the very same moment, real courier number formats. Steps: `handoff.md`.

Result: PASS
