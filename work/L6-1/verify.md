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

## Part B, the page `/pay/` (closed by `PAYLINK_OPEN`)

Final code 4c0cabb, with `release/launch` 70ef988 merged in.

| Check | By | Result |
| --- | --- | --- |
| Build, all eight `check:*` | builder, final code | ok |
| vitest | builder, final code | 5175 passed, 1 todo |
| test:uat | lead, on 83424bc; after it only files of this page changed | 88 passed, 0 failed |
| Browser tests of the page | builder, final code | android-small 96, iphone 95, desktop 84 passed; 1, 2 and 13 skipped |
| Device and look test (tk-test-device, Sonnet) | on 83424bc | 1 Major, 8 Minor, 4 Nit: `tests/device.md`. The Major, 7 Minors and 2 Nits repaired in round 2; its three red tests pass now |

**Not checked:** a real phone, a UPI app, WhatsApp's own browser, a screen reader, the script at Google, Cloudflare's headers. No tester looked at round 2 again; the lead read the whole change.

Result: PASS
