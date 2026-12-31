# PAY-DEVICE: the test lead's look at the proposed specs

31 Dec 2026, on f9ca71b, slot 23, built site, Playwright's Chromium and WebKit, sample order script. No real phone. No feature code changed.

**Result: the four specs are in `e2e/`. No fault of the shop found.** Not weaker than before; the new words in `publish` follow ruling 13 and point 1 of the review.

| Spec | Judgement | Changed |
| --- | --- | --- |
| publish | proves what it says; stricter than the old one (amount and first way to pay in sight) | two "click if it is there" lines are now fixed steps; "refused" in a name was "no answer" |
| beside | good | it tried the last link of the message only, now all four; F4 is named where it is tested |
| translated | good; Chrome's translation is imitated | nothing |
| twice | good, one place hid a fault: after a changed total it pressed once more when the first press ordered nothing | one press has to order, two pieces for ₹800. A lost file also has to say "Nothing has been ordered". Extra browser windows are closed also when a test fails |

## Numbers

| Specs | android-small, iphone, desktop |
| --- | --- |
| beside, twice | 102 passed |
| publish, translated | 69 passed |
| qa-buy-device, l3-1-press, l3-3-device-ways | 147 passed, 9 skipped (tests for one kind of device) |
| `npm run test:uat` | 51 passed |

One repair out at a time, in memory, android-small: the guard in `order()` turns 11 of 41 red (translated 3, twice 8); `./fresh` turns 6 of 17 red (translated 4, qa-buy 2).
Both are back; `src/` is as in f9ca71b.

## The pull-request list

From run 52974405388: 1,254 tests, 17.2 minutes of tests, 18.3 for the job. Names and reasons stand in `playwright.config.mjs`; all stays in the full run.

- Out everywhere: l3-3-look, l3-1-look, home-hero.
- Out on iphone: shop-fix-device, shop-fix-made-up, l2-1, l8-2-device, r1-parity. Out on desktop: l3-3-pay, l3-1-wild, l1-1b-shop, shop-fix-device, shop-fix-made-up, l2-1.
- `twice`, `translated` and `beside` run on android-small only.
- `tests/uat/ci-projects.test.mjs` knows the lists, and holds the specs of paying to both phones and, for four of them, the computer.

Estimate, not measured on GitHub: about 4 minutes out, about 3 minutes in (this branch also brings `publish`, `ways` and `qa-buy-device` on three projects). So the
job ends near 17 to 18 minutes, **not 3 minutes below today**. The run that was cut off lost about 12 minutes to a slow Ubuntu download in "playwright install", which no list can repair.

## Not covered

- Chrome's real translation, real phones, iPad, UPI apps. The CI list on GitHub itself.
- `l3-3-pay` on desktop only in the full run: refused and lost answers on a computer are then seen by no pull request.
- `twice` and `translated` on WebKit only in the full run.
- The take-out trials ran on android-small only.

## Lesson for the lead

- Concept: "if it is there, click it" in a test makes two stories out of one, and the test passes for both.
- What to check: a time limit that is hit once. Read where the minutes went before cutting tests.
- Mistake made: I guessed that the message has five links or more; it has four, and 21 tests were red for it.
