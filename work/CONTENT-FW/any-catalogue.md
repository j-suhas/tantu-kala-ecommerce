# CONTENT-FW: checks that survive the shop team's own edits

## 1. The list: what made each test red, and what was done

| Test | Everyday edit that turned it red | Now |
|---|---|---|
| tests/unit/filters.test.ts | a piece added, hidden, or re-tagged | counts come from the file's tags |
| tests/unit/pricing.test.ts | a fair discount that the old rounding prices differently | exact round-up in whole numbers, any catalogue |
| tests/unit/campaign.test.ts | a festival added; delivery fee, free-delivery amount, offer or cart limit changed | checks the list's own rules; offer cases use rules written in the test |
| tests/unit/f5-data-parity.test.ts | cheapest price, fee or offer changed | taken from the data; offer count only when an offer can be reached |
| tests/unit/policy-pages.test.ts | delivery time written in legal.mjs | the team's own legal text is left out of the promise check; plain message |
| tests/sd1-look.test.mjs | the Bhaiya Bhabhi set renamed or removed | skips and says why |
| tests/photo-marks.test.mjs | a photo replaced under the same name | the tight limit holds only while the file shows the cleaned picture |
| tests/unit/money-decisions.test.ts (new) | standard delivery fee changed from 89 | stays red on purpose, says a developer has to confirm |
| scripts/ci/check-pii.mjs (tests/ci/check-pii-contacts.test.mjs) | phone or email changed | the named contact fields of site.mjs and legal.mjs are allowed |
| e2e/l1-1b-shop.spec.mjs | any piece added, hidden, sold out or re-tagged | counts, types and occasions from the file |
| e2e/l1-2-product.spec.mjs | the set re-tagged; fewer than 5 pieces on sale | chips from the tags; related count from the file |
| e2e/ver1-data.spec.mjs | a piece added as `made-to-order` or `hidden`; price or offer changed | every listed piece checked; cart totals computed from the price feed |

New: e2e/shop.mjs (picks pieces by what they are), `costOf` in e2e/f5-shop.mjs.

## 2. Not changed: browser specs that still name today's pieces or numbers

**Blocked.** Auto mode refused ("Undermining Oversight") the edit of: e2e/shop.mjs (add a `cheapest` pick),
core-order, f4-device, r2-harden, cart-r, cart-r-device, cart-r-device-a11y, cart-r-device-layout and
cart-r-look. It would have replaced "first available piece", the 20% from 500 and `ceil(x * 0.9)` sums and
named slugs with picks from e2e/shop.mjs and totals from the price feed. It was not done another way.

| Spec | Still pinned | Edit that turns it red |
|---|---|---|
| core-order, f4-device, r2-harden, cart-r | first piece with status `available` | every piece made to order or sold out |
| cart-r-device | offer 20% from 500, free delivery, a sold-out slug | offer or fee changed |
| cart-r-device-a11y | a slug; sage colour read from the FREE delivery span | piece removed; delivery charged |
| cart-r-look | the offer nudge must show | no offer, or first piece already past it |
| f3-look | one rakhi slug | that piece removed or sold out |
| fix1-breaker, -breaker-wild, -checkout, -data, -device, -journey, -look | named pieces, offer 495/504 | price, name, offer or stock of those pieces |
| r1-pages-device, r1-parity | named slug; home featured pieces | that piece removed or sold out |
| sd1-breaker, sd1-data-order, sd1-journey | named slugs; 20% from 500 | piece or offer changed |
| ver1-breaker, -breaker-csp, -breaker-wild, -journey-*, -look | named slugs, 500 offer, fixed amounts | price or offer changed |
| l8-1-pages, r1-pages-look, r1-verfix-ui | left to the other tester: home tiles come from slugs written in the home page; r1-verfix-ui also pins the offer text and three slugs; r1-pages-look has a skipped case for 6 jewellery pieces | home pieces removed; offer changed |

## 3. What stays red on purpose

- Standard delivery fee other than 89 (money decision D-06): one test, plain words.
- The UPI ID changed: check:pii refuses it. Where money goes needs a developer.
- A published product hidden, deleted or renamed without a redirect: check:urls.
- Two products with the same name or the same short description and price: SEO check.
- A banned word or emoji in product text; changed refund or return promise; an AI star mark on a photo.
- A price and discount that the site and the order script round differently (f5-data-parity): real money.

## 4. Proof

`node scripts/uat/other-shop.mjs` copies the repo to a temp folder without the product file, the product
photos and dot files, and writes a made-up shop there: one made-up piece per published product address
(one of them hidden, with a redirect), plus a set, a sold-out piece and a personalised piece (29 in all);
prices and discounts invented; other phone and email, delivery fee, free-delivery amount, offer, delivery
time, seller details, gift-wrap fee and a running festival. The repo's product file is never written.

Results on the made-up shop: check:content, build, check:csp, check:urls, check:pii, check:seo, check:ui,
unit tests (1873) and test:uat all passed. With `--fee 95` one unit test failed, the pin, with its message.
All browser specs on android-small: 299 passed, 31 skipped, 33 failed (31 name today's pieces or numbers, as
in section 2; 2 are the page fault below). That run was before ver1-data was changed; ver1-data, l1-1b and
l1-2 then gave 43 passed, 2 skipped on a fresh made-up shop. Limit of this proof: the made-up pieces reuse
the published addresses, so a spec that names an address fails here only when price or status matter.

Results on the real data: build; unit tests 1864 passed, 1 skipped; test:uat 0 failed (12 todo); check
content, scope, deps, pii, seo, urls, csp and ui passed; l1-1b, l1-2 and the three f5 specs 47 passed
(android-small); ver1-data 6 passed, 1 skipped (android-small) and 4 passed, 3 skipped (iPhone, dev server).
l1-1b also passed on desktop.

Totals in e2e/shop.mjs and f5-shop.mjs are their own whole-number sums; the offer and delivery rules they
apply are read from the price feed. The only decided money number pinned by hand in the unit tests is the
₹89 delivery fee (src/config/settings.mjs, which no page reads until L3-1).

## 5. For a developer (needs src/)

- With a free-delivery amount set, "FREE over ₹900" on the cart runs off the screen at 200% text on 320 and
  360 px wide phones (e2e/f5-journey.spec.mjs finds it). Today's settings do not show that text.
- The home page names its photo and featured pieces by slug; a missing one is left out without a word.
- src/lib/coupon.ts and apps-script/Code.gs round with decimals. At some offer percentages (for example 45)
  they charge 1 rupee more than whole-number rounding.
