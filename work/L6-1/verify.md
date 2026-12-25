# L6-1 part A: verify

Commit e31dc77, with `release/launch` of 25 Dec, 09:24 merged in. Run by the lead on 25 Dec, 09:52 to 09:56.

| Check | Result |
| --- | --- |
| `npm run build` | ok |
| `npx vitest run` | 4596 passed, 0 failed, 1 todo |
| `npm run test:uat`, alone | 88 passed, 0 failed, 12 todo (known findings of the old cart) |
| all eight `check:*` | ok |

- The builder broke 42 rules on purpose: two went unnoticed and have no test (the flush before the duplicate check, a second check of checked values). The 7 newest were caught, with a control.
- The three tests for the review's findings fail on the code before the repair.
- No separate tester ran: the reviewer attacked token, amounts and windows by reading. The steps for the test Sheet are in `handoff.md`.

Not checked: anything at Google, above all how long a window may stay open and copying from it.

Result: PASS
