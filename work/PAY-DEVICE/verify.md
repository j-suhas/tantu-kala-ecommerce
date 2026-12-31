# Verify: PAY-DEVICE (31 Dec 2026)

**Lead, full run at 19:19 to 19:23** on f9ca71b (code of fc4b772 with the release merged in): build with a made-up order address ok; vitest 5509 passed, 1 todo,
154 files; `npm run test:uat` 50 of 50; all eight `check:*` ok.

**Browser tests**, android-small, iphone and desktop, group by group in `handoff.md`. The large groups ran on f191408 and were not repeated on fc4b772, whose change is
one message and one link. On fc4b772 again: `l3-1-journey`, `l3-1-press`, the four new specs, and `l3-3-device-twice` complete (exit 0 on all three).

**Failed tests:** five, each looked at alone and against the checkout of the release. One spec waits for old words and is replaced. Four are not faults of the shop: a race
in a test, a time limit, the laptop asleep, and a finger test in a project without a touch screen. The table is in `handoff.md`.

**Deep test of buying** (tk-test-breaker, Opus, `work/QA-SCREENS/tests/b.md`): one Blocker (F1, amounts on a translated page), one Major (F3), four Minor. All repaired, F1 and F3 with
lasting tests in `e2e/qa-buy-device.spec.mjs`. Amounts equal to the rupee in cart, button, pay screen, link, QR code and sheet; no changed total was accepted.

**Not proven here:** real iPhone, iPad and Android, a real UPI app, a real translation by the browser, the order script at Google. They stand in `work/release-launch/UAT.md`.

## The test lead's part, and the last run (31 Dec, 21:00)

tk-qa (Opus, `tests/qa.md`), no fault of the shop: the four new specs judged and taken into `e2e/`, one hidden fault in a test corrected. On android-small, iphone and desktop:
beside and twice 102 passed; publish and translated 69; qa-buy-device, l3-1-press and l3-3-device-ways 147 passed, 9 skipped. Without the guard in `order()` 11 of 41 tests turn red, without `fresh.ts` 6 of 17.

The list for pull requests is shorter: what only looks, and what another project proves already, runs in the full list only. So **the full list has to run once on the release before Suhas merges it.**

Lead, on 1fc9e16 (this work, the tests and the release together): build ok; vitest 5509 passed, 1 todo; `test:uat` 51 of 51; all eight `check:*` ok.

Result: PASS
