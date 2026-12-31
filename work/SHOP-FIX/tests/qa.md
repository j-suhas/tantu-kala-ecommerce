# SHOP-FIX round 2: the test lead's look at `e2e/`

31 Dec 2026, on 9d48a09 plus the review repairs (f8ea1c5). Slot 27, built site. Playwright's Chromium and WebKit, no real phone. Model Opus 5.6.

**Result: no Blocker, no Major. 1 Minor, 3 Nit, and one test of the closed custom form that failed once without a known cause.** The proposal is in `e2e/`, with changes.

## 1. The edits of round 1

| Edit | Judgement |
| --- | --- |
| `l3-1-press`, `l3-3-shop-journey`: "phone" is "device" | right: follows the text of the page, nothing weaker |
| `l1-1b-shop`: "Clear all: 26 pieces" is "See all pieces" | right: the button changed. What it does is tested in N2 |
| `l1-1b-shop`: the empty occasion page left the layout test | **weaker**. The new test looked at 320 px only, without double ids. Corrected: 320, 360, 412 and 768 px, ids unique |
| `r1-pages-look`: the `fixme` R1P-LOOK-3 removed as "repaired" | **half true**. The old test wanted the pieces of both filters. The chip now opens the page of one. That follows LLD-03 4.3, but the number on the chip is wrong (finding 1). Comment and test name corrected, a test added |
| `shop-fix-device`: new, 22 tests | good. Its skips depend on product data and say why; its waits prove "no loop" or "never shows" |
| `work/L4-2`: the kept-page test fails now, where it skipped before | stricter |
| `scripts/make-placeholders.mjs` | read only, outside my scope. It does what it says. Gaps: finding 4 |

## 2. The proposal of round 2

| Claim | Decision |
| --- | --- |
| Move `shop-fix-made-up-device.spec.mjs` to `e2e/` | accepted, changed: plain imports, two screenshot lines and the extra config removed, "Newest" added to A3, an upper limit added to A4 (the title says "the real height", the test had only a lower limit), the two texts of the review |
| Take the marks off A1, A2, A4 | accepted: all pass without the mark. A1 skips on iPhone (no Tab over links there); the new A1 moves the focus by script and covers iPhone |
| Remove the old A3 | accepted. It asked `groupForOccasion`, which is right to make two groups and has unit tests. The page is what failed, and the new A3 reads the page: price up, price down, newest, featured, and the occasion page with its two groups |

## 3. Numbers (android-small, iphone, desktop)

| Specs | Passed | Skipped | Failed |
| --- | --- | --- | --- |
| shop-fix-made-up, qa-screens-a | 59 | 1 | 0 |
| shop-fix-device | 81 (3 of them the expected failure of finding 1) | 0 | 0 |
| l1-1b-shop, l1-2-product, r1-pages-look, home-hero | 197 | 1 | 0 |
| l2-1, f4-device, f4-look, f3-device | 77 | 1 | 3, the known F3-DEV-2, F3-DEV-3, F4-LOOK-1 on iPhone |
| Custom form, switch on, android-small and iphone | 141 | 1 | 0 |
| Bulk form, switch on, android-small and iphone | 99 | 1 | 0 |
| Custom form, switch on, desktop | 70 | 0 | 1 (below) |
| Bulk form, switch on, desktop | 50 | 0 | 0 |
| `npm run test:uat` | 50 | 0 | 0 |

The failure: L4-1 "a day that is over, or typed halfway", desktop. After "1" typed in the day field and Send, no message came. Repeated alone 8 of 8 good.
Cause not found, and the picture of it is overwritten. The form is switched off, so nothing is open to buyers. Look at it before the switch goes on.

A mistake of mine on the way: "N6: storage is full" stalled twice on iPhone. My first test for finding 1 left a page open, and WebKit then waited for ever. With the page closed it passes on all three.

## 4. One repair taken out at a time (android-small, in memory, nothing in `src/` changed)

| Out | Red |
| --- | --- |
| A2, the old check in `site.ts` back | 2: A2, and A6 "all choices together" |
| A6, the check of the stock | 3: all three A6 tests |
| A1, the room for focused controls in `global.css` | 4: all four A1 tests |

With everything back in: 16 of 16.

## Findings

| No | Level | Steps | Seen | Expected |
| --- | --- | --- | --- | --- |
| 1 | Minor | JavaScript off, `/shop/gifts-combos/`, chip "Raksha Bandhan" | The chip says 3, the page it opens has 26 | The number of the page it opens, or no number. Marked `test.fail` in `shop-fix-device` (N4) |
| 2 | Nit, older than this task | `/shop/` with an occasion, "Featured", a sold-out piece of the occasion and one for any occasion | The sold-out piece stands before a piece she can buy. Seen by calling the functions, not on a page | Sold out last (D-50, LLD-03 section 3) |
| 3 | Nit | `add-to-bag.ts`, nothing in the cart, more than the limit | The quantity box never asks for more than the limit, so the short message of the review cannot be reached by hand. Tested through the button | nothing to do |
| 4 | Nit | `make-placeholders.mjs`, read only | A piece that has its `.jpg` but no `.webp` is passed over, and extra photos (`images`) get none. Not run, no test | the content check then still fails; `npm run optimize` helps |

## Not covered

- Real phones, a real Hindi or Marathi keyboard (A10 on iPhone is a made-up key event), a page kept in the memory of a real iPhone.
- Text made larger without the root size changing (ruling 12). A1 with the Tab key on iPhone.
- The take-out trials ran on android-small only. The old A1 and A2 in `qa-screens-a` were not tried without the repair.
- The order path, vitest and the `check:*` scripts were not run here.

## Lesson for the lead

- Concept: "expected to fail" is a state to manage. The mark must go when the fault goes, and a failing test must still clean up.
- What to check: when a test is removed as "repaired", ask which sentence of the old test the new one still proves.
- Mistake made: I first took the stall for a busy laptop. The picture of the failure showed the page left open.
