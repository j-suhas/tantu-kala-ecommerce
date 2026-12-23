# journey: F-5 after fix round 1 (2026-12-23) · model Opus 5.6 · seed F-5-journey

Rounds: core; journey (flows, explorer); device; look; retest of fix round 1; wildcard 1 attack (first-time buyer from a reel); wildcard 2 devices (bulk buyer, 25 pieces). Both wildcards: Samsung Internet user agent, 360x780, offline after submit.

Tested: `task/F-5-pricing-engine` at 1b94448, local fake only, slot 7.

**Result: 0 Blocker, 0 Major, 4 Minor, 0 Nit.** J4 was found in the follow-up and becomes Major when free delivery goes live.

## Path map

Home → card → product page → Add → bag → order form → pay screen → "I've paid". Other ways in: a product link with Instagram tags, and `/cart/` opened directly with an old bag. Back, forward and reload were tried in the bag and on the pay screen.

## Findings

No customer can meet J1 on a site built with `npm run build`: the content check stops that build.

| # | Sev | Finding | Steps | Expected (source) | Actual | Proof | Test added |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F5-J1 | Minor (behind the build check) | A piece with a refused discount can still be ordered, for ₹0 | Made-up ₹100 piece with discount 150, 100 or 13.6, built without the content check: product page, Add, bag, Place order | "never offered at 0 rupees" (`catalog.ts`); "treat it as sold out (so nothing tries to sell it at ₹0)" (`products.ts`). Ruling 19 says "nothing wrong is shown" and names only the product page button | The bag says "₹0 each" and To pay ₹0. The pay screen opens at ₹0 with `am=0.00`. An old bag says "now costs ₹0 each (it was ₹90)". The search-engine price is 0 | Table below | none (Minor) |
| F5-J2 | Minor, older than F-5 | 20% typed without quotes gives a program error, not our message | Product entry with `"discountPercent": 20%,` then `npm run check:content` | Messages "say what to write" (ruling 16) | The build stops, but with `SyntaxError: Expected ',' or '}' after property value in JSON` and a stack trace. It gives the line number and shows the line, but not the piece or what to write | Output below | none |
| F5-J3 | Minor, older than F-5 | The reason for a failed check is not where the owner looks | `npm run build` with a discount of 150 | A non-technical owner can follow it (this brief) | The last line is "Content check FAILED: 1 error(s)." The reason is line 7 of 22, above the tag warnings and "Report saved to" | Output below | none |
| F5-J4 | Minor today, **Major once delivery is charged**; older than F-5 | At 200% text the free-delivery note runs off the screen | Delivery 89, free from 599, a bag of ₹900, 360 px, 200% text | No sideways scroll (design-gates Floor) | "₹79 FREE over ₹599" sticks out of its card and the page is 429 px wide on a 360 px screen. 100%, 130% and 150% are fine at 360 px | Follow-up section | `f5-journey` "never cut off" (passes today, goes red with those settings) |

Possible fixes, for the lead to decide:

- **J1:** mark a piece sold out when `priceInfo` gives 0, where `products.ts` and `catalog.ts` already do it for a bad price.
- **J2:** catch the parse error and name the line and the likely slip.
- **J3:** print the errors again after "FAILED".
- **J4:** let the amount in `.ct-line` wrap; `flex: none` in `cart.astro` stops it.

## Fix round 1 from the customer's side

A made-up ₹100 piece, added in memory at build time. `products.json` was not edited. "Before" is release/launch.

| Discount | Card and product page | Bag and pay screen | Before | Build check |
| --- | --- | --- | --- | --- |
| 20 (control) | ₹80, was ₹100 | ₹80 | same | passes (run with 10) |
| `"20%"` | ₹100, no discount shown | ₹100 | same | stops |
| 150 | no price, Add button works | ₹0 | ₹-50 | stops |
| 100 | no price, Add button works | ₹0 | same | not run here |
| 13.6 | no price, Add button works | ₹0 | ₹87 | stops |
| -5 | ₹100 | ₹100 | same | stops |

The real script, exit code 1:

```
- uat-f5-piece: discountPercent: "20%" must be a whole number from 1 to 99, such as 10, without quotes or a % sign; for no discount write 0 or leave it out
```

The same sentence appears for 150, 13.6, -5, `"10"` and `true`. It names the piece, the field, the value and what to write, so it can be followed once found (J3). `npm run build` with 150 stopped before making any pages.

## Journey

Totals were worked out separately from `/pricing.json`, in whole numbers. Same results on android-small, iPhone and desktop.

| Step | Bag | To pay |
| --- | --- | --- |
| Closest two-piece bag under the offer | 2 x 162 + 171 = 495 | 495, note says ₹5 more |
| Back, forward, reload | same | 495 |
| One more piece, then one fewer | 657, then 495 | 526, then 495 |
| Remove a line, add it again | 171, then 495 | 171, then 495 |
| Closest bag over the offer | 162 + 2 x 171 = 504 | 404 |
| Pay screen, UPI link, sheet To Pay and Verified Total | | 404, `Match? = YES` |
| Pay screen after a reload, and after leaving and Back | | 404, still one order |

No two-piece bag (up to 6 of each) costs from ₹496 to ₹503, so exactly ₹500 can't be shown with today's prices this way.

**Returning customer:** one price ₹1 too high, one ₹1 too low, and one piece no longer sold. The bag named all three, charged today's prices (₹404), and the total held after a reload.

## Device

- No amount was cut off and nothing scrolled sideways in the bag or on the pay screen, at each device's own width and at 320 px, with 100% and 200% text. Tried with ₹864 and with ₹4,32,000 (2,000 pieces).
- The footer was left out of the sideways check: its overflow at 200% text is the known CART-R-DEV-1.

## Look

48 full-page screenshots, 24 pairs: bag and pay screen, below and above the offer, own width and 320 px with 200% text, three devices. **0 pixels differ** from release/launch in every pair, allowing a tiny colour tolerance. The order number was fixed so the QR codes could be compared too.

## Wildcards

- **Attack:** a price of ₹1 put on the Add button was corrected in the bag (2 x ₹162 = ₹324). A price of ₹1 written to storage under the open bag stopped the order with "Your cart changed", but the bag then showed ₹2 until a reload. I didn't place that order. FIX-1's breaker report covers this case: the sheet marks it MISMATCH.
- **Attack, offline:** "I've paid" shows the thank-you screen while the row stays NEW. Known since VER-1.
- **Devices:** 25 x ₹225 = ₹5,625, to pay ₹4,500, with the processor slowed four times, a turn to landscape, a Devanagari address, then offline and a reload. One order, same amount.
- `checkout.ts` is the same as on release/launch, so none of this comes from F-5.

## Tests

- New: `e2e/f5-journey.spec.mjs`. android-small 6 passed; iPhone 4 and desktop 4 passed. The two wildcards run on android-small only.
- `core-order` passed on the same three. `vitest run`: 700 of 700.
- My first run failed on a false alarm: I counted hidden up and down arrows as part of the quantity box. The screenshot showed 1000 fits, so I corrected the measure.
- The new spec was not Prettier-formatted when checked.
- The large-amount test now uses up to ₹2,00,000 a line (see the follow-up); the ₹4,32,000 above is from the first version.

## Follow-up: no real piece or price in the F-5 specs

- `e2e/f5-shop.mjs` (new) reads `/pricing.json`, picks pieces by rule and works out unit price, offer, delivery and total. All three F-5 specs use it. It leaves out pieces with a stock number, because the feed doesn't show that limit.
- `f5-data` has three bags: the cheapest piece; two different pieces just under the offer; enough of one piece to reach it. With no offer in the feed, the last two are skipped with a reason.
- F1 (expected to fail) uses the live offer and delivery rules. The mark now sits just before the last check, so a broken setup turns it red.
- Its ₹100, 45% and ₹55 belong to a made-up piece.

Proof on android-small. The changed feeds were served by a temporary site that altered the price list and `site.mjs` in memory, so page, bag, feed and order script all saw the same change. No data or config file was edited.

| Feed | Passed | Skipped | Failed |
| --- | --- | --- | --- |
| Today | 13 | 0 | 0 |
| One price 217, delivery 89, free from 599 | 11 | 0 | 2, both J4 |
| One price 1,499, same delivery, no offer | 9 | 2 (no offer) | 2, both J4 |

- Every money check passed on all three. With delivery on: ₹495 + 89 = ₹584, and ₹504 less 20% + 89 = ₹493, the same in the bag, pay screen, sheet and email.
- The third feed also showed that 1,000 of the dearest piece made ₹16,38,000, too wide for the pay screen at 320 px and 200% text. That came from my test, so the large bag is now capped by value.
- The reworked specs were not rerun on iPhone or desktop.
- The specs follow today's rules: the offer applies to every piece, and free delivery is judged before the offer. When L3-1 switches to the new engine, `cost` in `f5-shop.mjs` must change with it.
- An offer percentage where the old and new rounding differ (18%, for example) would turn them red by ₹1.

## Not covered

- The older e2e specs, including the known failures (fix1, sd1, cart-r, r1-pages-device). Not run, so not compared.
- The 412 px android project, real phones, real Samsung Internet, a real UPI app.
- The node tests (`npm run test:uat`).
- What the order script does with a ₹0 order (J1).
- Orders that never reach the script: offline started after the order was recorded.
- `computeTotals` in the browser: no page uses it.
- The test Google Sheet: not in the brief.

## Hook blocks and slips

1. `git merge-base` was read as a merge. Left out.
2. I put `.env.production` in a read command. The hook blocked it and nothing was read. My first unpacked copy of release/launch held env files too; I deleted it unread and unpacked again without them.
3. I ran `npx prettier --check` once. Prettier isn't in this project's `node_modules`, so npx used or fetched a copy outside it. No project file changed.

Every comparison build used the local fake order address; I searched the output and found no real one.

## Lesson for the lead

- Concept: a safe value in one place can be unsafe in the next. ₹0 is blank on a card but a real amount in a bag.
- What to check: when a ruling says "nothing wrong is shown", follow the value to the last screen, the pay screen.
- Mistakes made: my first width check raised a false alarm. A screenshot settled it.
