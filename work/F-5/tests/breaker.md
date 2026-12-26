# breaker: F-5 (2026-12-23) · model Opus · seed F-5

Rounds: core; edge; attack; wildcard 1 devices + returning customer with an old cart + Android Chrome 412x915 + order script 5 s late; wildcard 2 regression + the same customer + Android Chrome 360x800, dark, reduced motion + fast wifi.

Covered: `computeTotals`, `priceInfo`, the settings file, the shared fixture, `unitPrice_` and `expectedTotal_` in `Code.gs` (run through the local fake), `/pricing.json`, product page, cart, pay screen, sheet row, owner email.

Slot 4, commit under test `24e98d9`.

## Findings

All four Majors are latent: no customer can meet them today. No page calls `computeTotals`, and no current product has an affected price. They are rated Major because each gives a wrong amount or a wrong warning once L3-1, F-6 or a new product arrives.

| # | Sev | Finding | Steps | Expected (source) | Actual | Proof | Test added |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F5-B1 | Major | A product discount typed as text gives an accepted order with total `NaN`, or a price the card doesn't show | `computeTotals` with `discountPercent: "20%"` on a ₹100 piece, qty 2; then `"20"`, `[20]`, `true` | Refused as `unpriced` ("refuse rather than guess a price", ruling 9) | `"20%"`: `ok: true, total: NaN`. `"20"`: ₹160 of goods while `priceInfo` (card, product page) says ₹200. The content check says nothing about `discountPercent` at all | `lineProblem` tests `NaN <= 0`, which is false | `tests/unit/f5-breaker.test.ts`, F5-B1 (6 fail) |
| F5-B2 | Major | A mistyped setting gives an accepted order with a text, negative, paise or `NaN` total | Delivery `"89"` or missing or 89.5, wrap `"30"` or missing, offer 150% | "Whole rupees only" (rule 1); total "a whole number ≥ 0" (acceptance criterion 3) | ₹400 of goods with delivery `"89"` and wrap 30 gives the text `4008930`. An offer of 150% gives -81. 89.5 gives 519.5 | test output | same file, F5-B2 (6 fail) |
| F5-B3 | Major | The site and the order script disagree on 2,893 of 495,000 price and percent pairs (prices 1 to 5,000, 1 to 99%). They agreed before F-5 | Price list with 18% off ₹150, or 45% off ₹180; place an honest order | "the site and Apps Script must reach the same total from the same inputs" (brief, Why) | See the next section | real `Code.gs` in the local fake | `tests/uat/f5-breaker-server.test.mjs` (2 fail, 1 control passes) and F5-B3 in the unit file |
| F5-B4 | Major | The shared fixture passes a script that breaks three of the rules | Change the engine, run the 85 cases | "each rule above" has cases (acceptance criterion 2); rules 4 and 6 | Zero cases fail when wrap is charged per line, when the offer is rounded per line, or when the old rounding stays in the offer only | 50 changed engines run; list below | same file, F5-B4 (3 fail) |
| F5-B5 | Minor | An invalid `now` throws `RangeError` whenever a code is typed, even an unknown or undated one | `now: "garbage"` or `NaN`, any code | A refusal the page can show | Crash. With no code, the same `now` is ignored | probe | none |
| F5-B6 | Minor | `lines` null or `[null]`, a null product, or missing `offers` throw `TypeError` instead of returning a problem | `lines: [null]` | A refusal | Crash. The site's `cart.ts` already drops such lines; a hostile POST in F-6 has no such filter | probe | none |
| F5-B7 | Minor | The content check accepts a discount of 100, 150, -5 or 13.6, and a price of 99.5. A discount of 150 gives `priceInfo` a price of ₹-50. This is older than F-5 | `validateProducts` with each value | Whole percent, 1 to 99; whole rupees | No error for any of them | probe | none |
| F5-B8 | Nit | `priceInfo` is ₹1 too high for some fractional percents: 13.6% off ₹375 gives 325, exact is 324 | as stated | Rounded up exactly (rule 1) | 176 of the one-decimal percents have at least one such price up to ₹2,000. No percent ending in .5 does | exact integer comparison | none; whole percents in the check would close it |

Result: 0 Blocker, 4 Major, 3 Minor, 1 Nit

## F5-B3: what the owner and the customer see

- **No product today is affected.** All 25 priced products use 10% or no discount. For the prices in the list now, the only whole percents that differ are 70, 85 and 95 on the ₹80 piece.
- **Safe percents:** 5, 10, 12, 15, 20, 25, 30, 33, 35, 40, 50, 60, 75, 80 and 90 never differ, checked up to ₹100,000.
- **Percents that can differ:** 18, 19, 41 to 46, 57 to 59, 69 to 73, 82 to 86, 94 to 99. The script is always the higher one per piece.
- **18% off ₹150, one piece.** Customer sees ₹123 and pays ₹123; nothing looks wrong. The sheet says Verified Total 124, `Match? = MISMATCH`. The email says "Do NOT ship until you confirm the correct amount" and "price 123 is not Rs.124".
- **45% off ₹180, five pieces.** The gap is not always ₹1. The site makes it 5 x ₹99 = ₹495, under the ₹500 offer line. The script makes it 5 x ₹100 = ₹500, takes 20% off and tells the owner the verified total is ₹400. The customer paid ₹495, which is the right amount. An owner who trusts the email could refund ₹95 or hold a good order. The largest gap found was ₹98 (70% off ₹830, two pieces).

Fix: change `unitPrice_` and the offer line in `expectedTotal_` to `Math.ceil(price * (100 - percent) / 100)`. It is outside F-5's allowed files, so it belongs to F-6 or a small ticket before it. Until the owner deploys that script, new products should use a percent from the safe list.

## Who should refuse each odd input

| Input | Today | Who should refuse |
| --- | --- | --- |
| Quantity as text, `NaN`, `Infinity`, -0, 0, 1.5, 1001, 1e21, object, list, `true` | refused, `bad-quantity` | engine: done |
| Slug `__proto__`, `constructor`, null, object, wrong case, outer space | refused, `unknown` | engine: done |
| One piece over many lines | 26 lines of 1 is a quote; 25 lines is payable, ₹2,000 | engine: done. Two lines of 1,000 are payable only if the quote limit is above 1,000, so PB-1 should cap it at 1,000 |
| Null lines, null line, wrong types | crash | server (F-6) before the engine; engine as second line |
| Empty cart | refused, `empty-cart` | engine: done |
| Product discount as text, list or `true` | wrong total (F5-B1) | engine, and the content check |
| Product discount 100 or more; price as text, 0, negative or 99.5 | refused, `unpriced` | engine: done; content check should say it earlier |
| Price beyond safe whole numbers | inexact total | content check (a sane maximum) |
| `shippingClass: "Large"` | priced as a normal parcel | content check: done, it fails the build |
| Offer or code percent 0, negative or text such as `"20%"` | never wins, silently no offer | PB-1 (1 to 50) |
| Offer or code percent over 100 | negative or too-low total (F5-B2). 105% on ₹1,000 gives +₹39, so a check on the final total alone would miss it | engine and PB-1 |
| Percent 100 | goods ₹0, customer pays delivery | PB-1 |
| Code with a percentage and free delivery | both are given: ₹300 becomes ₹210 | PB-1 ("exactly one benefit each") |
| Delivery or wrap as text, missing, negative or 89.5 | wrong total (F5-B2) | engine and PB-1 |
| `quoteAboveQty` missing or text | 1,000 pieces are payable, ₹80,000 | PB-1 |
| Two tiers with the same minimum | first in the list wins | PB-1 ("no overlaps") |
| Duplicate codes | first wins; an expired first copy hides a live second one | PB-1 |
| Code stored in small letters | never matches | PB-1 |
| `validUntil` as `31-12-2025`, `2026-12-5` or `31 Jan 2026` | an expired code keeps working | PB-1, strict YYYY-MM-DD |
| `now` from the customer's phone | a wrong phone clock revives an expired code on screen | server uses its own clock (F-6) |
| Invalid `now` | crash with a code (F5-B5) | engine |

## What held

- **Fixture answers.** I wrote a second calculator from the eight rules in the brief, with exact integers and no engine code. It agrees with all 85 expected answers, and with the engine on 200,000 random carts that included bad quantities, up to four tiers in any order, and dates on both sides of a code's validity.
- **Offers.** Two offers never combined and an offer never raised the total. `freeAbove: 0` never gave free delivery.
- **Midnight in India.** A code ending 31 December works at 23:59:59.999 IST and is expired at 00:00:00.000.
- **Exact rounding.** `priceInfo` matched the exact answer for all 495,000 whole pairs.

## Changed engines the fixture missed

50 changes run, 6 missed. Three are F5-B4 material or close to it:

- wrap per line (F5-B4);
- the first tier in the list wins, because the fixture lists its tiers highest first while LLD-07 wants them sorted;
- wrap added for the text `"false"`. A POST body can hold that, so F-6 needs the case.

The other three are open choices, not rule breaks: the last of two equal tiers wins, the last duplicate code wins, and a bad quantity is reported before a missing price. Offer rounding per line and old rounding in the offer were checked separately against every case's own numbers: no case tells them apart.

Cases that would close it: wrap on a cart of `test-299` + `test-301`; the same cart with the 20% offer (₹480 of goods, not ₹481); a tier or code of 18% on ₹150 (₹123, not ₹124); tiers listed lowest first; `giftWrap: "false"`.

## Core check

`e2e/core-order.spec.mjs` passed on all four device projects: total shown = UPI amount = sheet amount, `Match? = YES`, one email, `CLAIMED PAID`.

Money, recomputed by hand from `/pricing.json` in both wildcard rounds (new test `e2e/f5-breaker-wild.spec.mjs`, passes):

| Step | Amount |
| --- | --- |
| 3 x ₹179 less 10% | 3 x ₹162 = ₹486 |
| 1 x ₹249 less 10% (224.10, rounded up) | ₹225 |
| Subtotal | ₹711 |
| 20% offer, rounded up | ₹569 |
| Shipping (live settings) | ₹0 |
| Cart, pay screen, sheet `To Pay`, sheet `Verified Total` | ₹569 each, `Match? = YES` |

- **Wildcard 1:** the old bag held one price ₹1 too high and one of ₹1. Both were corrected before ordering. With the script 5 s late, one row was recorded at ₹569.
- **Wildcard 2:** same result in dark mode with reduced motion, no sideways scroll. `npm test`'s vitest part passed 484 of 484 before I added tests. Build made 40 pages; URL, CSP, dependency, scope and personal-data checks passed; `dist/` holds no fake-server address, UAT text or engine code.
- **Full browser suite, 360x800 only:** 274 passed, 24 skipped, 1 failed. Fifteen of the passes are older findings marked as expected failures. `npm run test:uat`: 49 passed, 10 marked todo, 2 failed (both F5-B3). The failure is `fix1-journey` J14, which reads the sheet before the order lands. It failed 1 of 2 runs on `6861420`, before F-5, and passed 1 of 1 rerun on this branch, so F-5 did not cause it. It needs a wait (Minor, test only).

## Not covered

- The full browser suite on the other three device projects. They ran only the core order, plus the wildcard on 412x915.
- F5-B3 through a real product page: `products.json` is owner-only, so it was proved with the site's own price function and the real `Code.gs`.
- Real devices, Samsung Internet, text-size and landscape settings from the devices charter. F-5 changes no layout.
- The name, phone, pincode and address part of the edge charter, and double-submit, honeypot and formula injection from the attack charter. F-5 doesn't touch them.
- The test Google Sheet: not in the brief.
- PB-1 and F-6 don't exist yet, so the table above says what they should do, not what they do.

## Later

- Content check: `discountPercent` a whole number from 1 to 99, price a whole number (F5-B7).
- `coupon.ts` still has the old rounding. At 20% it is exact for every subtotal from 500 to 200,000; it goes when L3-1 lands.

## Lesson for the lead

A shared fixture proves only what its cases can tell apart. Break the engine on purpose and count how many cases notice: a rule nobody notices is a rule the second program is free to get wrong.
