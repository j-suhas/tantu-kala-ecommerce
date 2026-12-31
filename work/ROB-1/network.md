# ROB-1 part B: every network call of the site

Read from `src/` on 26 Dec 2026. "Unit" means `tests/unit/api-actions.test.ts` and `api-envelope.test.ts`: for every
action of the order script they prove the time per try, the retries with the same bytes, and that no network, no answer,
a half answer and a page instead of JSON end as `OFFLINE`, `TIMEOUT` or `BAD_REPLY`. The HTTP status is not read, so a
500 is whatever its body is. The columns below prove what the customer then sees, in a browser.

New: `R` = `e2e/rob-1-network.spec.mjs`, `RC` = `work/ROB-1/e2e-proposed/rob-1-closed.spec.mjs` (closed pages),
`N` = `tests/unit/network-limits.test.ts` (a new `fetch(` without a limit is red).

## Calls to the order script and the pincode service

| Call | Limit and retry | At a fault she reads | Way out | Proof in a browser |
| --- | --- | --- | --- | --- |
| `order.create` | 15 s, once more after 2 s | that we do not know if it arrived; nothing to pay | Try again (same key), WhatsApp | R: no answer, cut off, line dropped, 500, slow 3G, offline then back, double tap, Enter held. `l3-1-orders`: page left or closed, two tabs, lost answer. `l3-3-pay`: other bad answers |
| `order.claimPaid` | 10 s, once more after 2 s; a second copy when the page is hidden | that we do not know if it reached us; never asked to pay again | Try again, WhatsApp, "I have not paid yet" | R: no answer, cut off, 500, double tap, Enter held, slow 3G. `l3-3-pay`: offline, codes, reload, page closed |
| `order.status` (closed) | 10 s, once more after 1 s | "We could not check just now"; what she typed stays | Retry, WhatsApp | `l5-1-journey`: offline then back, no answer, double tap, reload, Back. RC: cut off, 500, Enter held |
| `order.payInfo` (closed) | 10 s, once more after 1 s | "offline" or "fault" screen; nothing to pay | Try again, WhatsApp | `l6-1-pay`: offline, no answer, double tap, Back, reload. RC: cut off, 500 |
| `request.create` (closed) | 15 s, once more after 2 s | "We do not know if your request arrived"; words stay | Retry (same key), WhatsApp | `l4-1-journey`: offline, lost answer, reload, Back, copied tab, double tap. `l4-2-bulk`: double tap, reload. RC: no answer, cut off, 500, Enter held (custom and bulk) |
| `request.uploadPhoto` (closed) | 30 s, once more after 2 s; one extra try after a busy script, about 60 s in all | which photo is unsure; the request is saved | Retry photo, Finish without, WhatsApp | `l4-1-journey`, `l4-1-round1`, `l4-1-round3`: lost, never answers, fault, reload. RC: slow 3G |
| `event.log` | 10 s, never again | nothing | none needed | `tests/unit/api-events.test.ts` |
| `review.create`, `campaign.remaining` | 10 s and 8 s | no page calls them yet | | unit only |
| `api.postalpincode.in` (`Details.tsx`) | 5 s, no retry | "We couldn't look this up. Type your city and state below." | type them; never blocks | R: no answer, 500. `l3-1-bag`: down, unknown. `l3-1-hostile`, `l3-1-journey`: slow, hostile |

`/pricing.json` is read by the order script, not by any page. `/search.json` does not exist in this build.

## Files of the site that load later

The browser gives these no time limit of ours. The page says or keeps something useful while they are missing.

| File | When it does not come | Way out | Proof |
| --- | --- | --- | --- |
| checkout (`mount`) | "Getting your cart ready" stays | WhatsApp link in the page | `l3-1-bag` (all files blocked) |
| screens of an order (`Placed`) | failed: "Your order is saved. This page did not load completely." Held: "Getting your order ready." with her number | Load the page again (failed only), WhatsApp | `l3-3-pay`, `l3-3-breaker`; R: held |
| `add-to-bag` | a tap says "That did not work. Please load the page again." | load again | R |
| QR maker | "The QR code did not load. Copy the UPI ID instead." (held: "Making the QR code") | UPI ID, app button | `l3-3-pay`, `l3-3-breaker` |
| status page | the built form stays, its button off; no words say why | WhatsApp link | RC |
| request forms | "Getting the form ready" stays | WhatsApp link | `l4-1-journey`, `l4-2-bulk` |
| payment link page | "This page did not load" (held: "Loading") | WhatsApp | `l6-1-pay` |
| pincode, events | see above | | |

## Faults found (no page code changed)

| # | Level | Steps | Smallest repair |
| --- | --- | --- | --- |
| B1 | Minor | Place an order while the file `_astro/Placed.*.js` is asked for and never answers: "Getting your order ready." stays, with no word that the order is saved and no reload. Number and WhatsApp are there, nothing to pay | In `CheckoutApp.tsx`, where `loadOrderScreens()` is awaited: after 10 s without the file set `stuck: true`. The later `.then` already takes it back |
| B2 | Minor (page closed) | Open `/order-status/` when its script fails: the button stays off and no words say why. The WhatsApp link is there | A "Not loading? Ask us on WhatsApp" line in the built form, as the cart and request pages have |
| B3 | Minor (tests) | `npx playwright test -c work/L4-2/e2e-proposed/playwright.config.mjs` and the L6-1 one do not start: they import `work/L3-1/…/bag-shop.mjs` and `work/L3-3/…/qr-read.mjs`, which moved to `e2e/` | Change the three import lines |

## Earlier suites, run again (26 Dec, android-small, slot 21)

| Suite | Result |
| --- | --- |
| `l3-1-bag`, `-orders`, `-press`, `-journey`, `-hostile`, `l3-3-pay`, `-breaker`, `-tabs` | 246 passed |
| L4-1 | 71 passed |
| L5-1 | 78 passed |
| L4-2, from a throwaway copy with the import paths repaired (B3) | 49 passed, 1 skipped |
| L6-1, the same way | 96 passed |
