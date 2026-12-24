# Handoff: L3-3, part A

- Branch / PR: `task/L3-3-a-pay`, no PR yet. The switch stays `'old'`
- Status: done

## Done

- `src/components/checkout/pay.ts`: the rules, without a page: which screen an order gets at a moment, what an answer to "I've paid" means, all texts of the closed screens
- `Placed.tsx`, `UpiPay.tsx`, `Claimed.tsx`: the screens. They and the QR maker load only with an order
- `CheckoutApp.tsx`: a page keeps the order it shows. `CheckoutPage.astro`: the build stops without the address of the order script
- Design points M1, M2, N4, N5, N6, N9 and N10 of L3-1 part B
- Tests: `tests/unit/checkout-pay.test.ts`, and `work/L3-3/e2e-proposed/` (`l3-3-pay`, `l3-3-tabs`, `l3-3-look`). `qr-read.mjs` reads the QR code from a picture of the page

## Not done / known gaps

- The checkout's own script is 18,044 bytes, L3-1 ended at 17,711. Patch 1 brings most of it back (measured: 61 bytes less, and 284 less in `form-checks`, which the checkout also loads)
- Nothing was tried on a real phone with a real UPI app, nor in the browsers inside WhatsApp and Instagram
- The QR code was read by our own reader, not by a payment app

## Verified by

Product code at commit 23866dd (`build` and the comparison ran at fb02c9a, vitest too; only a test constant changed after it):

- `npm run build`: exit 0, 42 pages. Against the build from before my changes: only the build number and time differ
- `npx vitest run`: 86 files, 3,600 passed, 1 todo
- `check:` scope, deps, pii, seo, urls, csp, content: exit 0. `check:ui` too; its one finding in `checkout.css` is the tick of the checkbox from L3-1, not a text
- `npm run test:uat`: 88 passed, 0 failed, 12 todo (known before)
- Browser, L3-3: 109 of 109 on android-small, on desktop and on iphone
- Browser, L3-1: 103 passed on each device; the others (9, 8 and 9) failed on old expectations. After the changes listed below those tests were run again: 10, 9 and 10 passed
- Size, gzip: `mount` 18,044; only with an order: `Placed` 5,604 and the QR maker 9,523

- Pictures: `work/L3-3/screens/` (360 px, 1280 px, 320 px with text at 200%). Opened and looked at

## Changed tests of L3-1

- `l3-1-journey`, `l3-1-press`: "Your total is now ₹…" without the full stop (N6), six places
- `l3-1-journey`: "no way to pay here yet" is gone, because there is one now
- `l3-1-journey`: five presses on "Start a new order" or "Back to your bag" now wait 0.75 seconds after the screen appeared (ruling 17)
- `tests/unit/checkout-view.test.ts`: two titles without the full stop

## Patches for files outside my scope (`work/L3-3/patches/`)

1. `1-lib-size.patch` (`api.ts`, `api-guards.ts`, `checkout-store.ts`): each action brings its own reply rule and times, so a page carries only what it sends. `checkReply` stays for the tests. 1,165 tests of these files pass with it, in a copy
2. `2-upi-spaces.patch` (`upi.ts`): spaces in the UPI link as `%20`. Now they are `+`, and an app that does not read web forms may show "Tantu+Kala". It changes the old cart's link too. Tests that compare the whole link may need the same change

## What part B must know

- `tk_claim_v2` holds an order number between "I've paid" and the answer: privacy page, and LLD-04 §6
- The build with `'site'` needs `PUBLIC_API_URL`, also for previews. The comment about L3-3 in `src/config/site.mjs` is then out of date
- The payee sentence reads `SITE.upi.payeeName`; the policy pages name embox in their own text
- On Windows `Pay.tsx` and `pay.ts` are one file name. That is why the component is `UpiPay.tsx`
- Browser tests wait 0.75 seconds before a press; an earlier press is ignored on purpose

## For the owner's list (a real phone, point g)

1. Double tap "Place order": the pay screen must stay, no UPI app may open
2. Change a number of pieces, then tap "Place order" at once: the first tap may do nothing
3. Let the phone fill in name and address: the order must go through (the hidden field stays empty)
4. Pay ₹1 to yourself by the button and by the QR code: name, amount and note in GPay, PhonePe and Paytm
5. Open the shop from WhatsApp and Instagram: does the pay button open an app, does copying work?

## Follow-ups (`later`)

- `order_placed` and `checkout_start` of LLD-04 are not logged by anybody yet
- An iPad says that it is a computer. She gets the QR code first; the app button is one tap away

## Lesson for the lead

- Concept: a file that loads late can arrive between "the page was drawn" and "the page watches for it". Then nobody draws again. The page asked the variable, not what it had drawn
- What to check: that a test for such a fault first fails on the old code. My first test for this one tried ten moments and passed on the faulty code; the second one holds the moment still, and it failed there
- Mistakes: I read the first failure as a slow laptop. The saved page text said "Getting your order ready" 20 seconds after the order. It was a real fault: that order had no way to pay. One test of 76 ended that way, probably two

## Observation

kind: check-caught
skill/agent: debug, tk-frontend
what happened: one of many equal tests failed once, and it was a real fault
what should change: "repeat it alone first" needs a second half: read the saved page of the failure before the repeat
evidence: commit a1b5e0b, test "the pay screen arrives between the drawing of the page and what it does after the drawing"
