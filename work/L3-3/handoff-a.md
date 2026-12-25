# Handoff: L3-3, part A

- Branch / PR: `task/L3-3-a-pay`, no PR yet. The switch stays `'old'`
- Status: done, with fix rounds 1 and 2. **`work/L3-3/lib.patch` still has to be applied** (`git apply`): without it a late answer can take "I've paid" back

## Done

- `src/components/checkout/pay.ts`: the rules, without a page: which screen an order gets at a moment, what an answer to "I've paid" means, all texts of the closed screens
- `Placed.tsx`, `UpiPay.tsx`, `Claimed.tsx`: the screens. They and the QR maker load only with an order
- `CheckoutApp.tsx`: a page keeps the order it shows. `CheckoutPage.astro`: the build stops without the address of the order script
- Design points M1, M2, N4, N5, N6, N9 and N10 of L3-1 part B
- Tests: `tests/unit/checkout-pay.test.ts`, and `work/L3-3/e2e-proposed/` (`l3-3-pay`, `l3-3-tabs`, `l3-3-look`). `qr-read.mjs` reads the QR code from a picture of the page

## Not done / known gaps

- The checkout's own script is 18,037 bytes with `lib.patch`; L3-1 ended at 17,711. The lead allows 18,044 (ruling 33)
- "I've paid" by mistake: once the server took it, the page has no way back. WhatsApp only
- A tab that the browser had frozen or thrown out of memory gets no news of other tabs. If the order in it was claimed elsewhere and a new order placed since, it still shows the way to pay, with the notice about the other order and "If you have already paid, please don't pay again"
- Nothing was tried on a real phone with a real UPI app, nor in the browsers inside WhatsApp and Instagram
- The QR code was read by our own reader, not by a payment app

## Verified by

Code at commit 5c32344; after it only `l3-3-tabs.spec.mjs`, pictures and notes changed. Browser suites and sizes: a copy of that commit with `lib.patch`.

- `npm run build`: exit 0. Against the build of 35625e5, from the same folder path: only `build.json` differs
- `npx vitest run`: 114 files, 4,508 passed, 1 todo. In the copy `tests/unit`: 2,887 passed; 22 skipped, because the copy has no `dist/`
- `check:` scope, deps, pii, seo, urls, csp, content, ui: exit 0. `npm run test:uat`: 88 passed, 0 failed, 12 todo (known before)
- android-small and desktop: L3-3 130 of 130 each, breaker 40 of 40 each, device findings 2 of 2 (android-small), L3-1 112 and 111 passed (1 skipped on desktop, a touch test)
- iphone, on a computer at 100%: L3-3 128 of 130, breaker 37 of 40, L3-1 with seven failures. See below
- Size, gzip: `mount` 18,037; only with an order: `Placed` 6,258 and the QR maker 9,523

### Unsteady on iphone (WebKit) when the computer is busy

- Passed when repeated: the two of L3-3 (their file is now 19 of 19 on iphone and android-small, with more time), and H1, H2 and H3 of the breaker (time-outs)
- Open, `l3-1-journey` line 84, `l3-1-press` lines 54, 70 and 106: they need two steps within 0.3 to 0.7 seconds. The traces read for lines 84 and 70 show the page doing the right thing. Lines 84, 54 and 70 failed again in the repeats
- Open, `l3-1-tabs` line 55, four of its eight cases: tab B must press within 2.5 or 3 seconds of tab A. "Refused as a known key after it" failed 3 of 4 repeats. One trace shows the press 20 ms after A was saved; for the others that is likely, not proven
- C4 of round 1 passed on all three devices. Its one failure is still without a cause; failed tests now keep a trace

- Pictures: `work/L3-3/screens/` (360 px, 1280 px, 320 px with text at 200%). Opened and looked at

## Changed tests of L3-1

- `l3-1-journey`, `l3-1-press`: "Your total is now ₹…" without the full stop (N6), six places
- `l3-1-journey`: "no way to pay here yet" is gone, because there is one now
- `l3-1-journey`: five presses on "Start a new order" or "Back to your bag" now wait 0.75 seconds after the screen appeared (ruling 17)
- `tests/unit/checkout-view.test.ts`: two titles without the full stop

## What part B must know

- Browser specs of L3-1 and L3-3 (`work/*/e2e-proposed/`, and the testers' in `work/L3-3/tests/`) go into `e2e/` and into CI, or nothing keeps these screens right after the merge
- Patches of `work/L3-1/handoff-b.md`: `CutoffBanner.astro` with `promo.ts`, and `ProductCard`
- M3: `/contact/` and `/privacy/` tell the truth in each position of the switch. N8: one word, "bag" or "cart", on the whole site
- L3 of `work/SD-1/tests/look.md`: time promises nobody confirmed stand as facts on the product page and in shipping
- Privacy text. This phone keeps of the last order: number, total, status, its times, a token that lets the phone say "I've paid", and `claimed` (when she said that she paid). No name, phone or address. The next visit to the bag after 7 days removes it; without a visit it stays until she clears the browser. The token is a key to one action on one order: it must not be called "nothing personal"
- LLD-04 §4a (lines 125 and 132): "We don't know yet if this reached us" after no readable answer or a fault; "could not save" only after a refusal (ruling 35). `saveStatus` in `src/lib` has no user left but its tests
- LLD-04 §6 needs the field `claimed`. §4a: "had no payment" became "had no payment noted"; no sentence says "not paid"
- The build with `'site'` needs `PUBLIC_API_URL`, also for previews. The comment about L3-3 in `src/config/site.mjs` is then out of date
- The payee sentence is `payeeText()` in `pay.ts`; the policy pages name embox in their own text
- On Windows `Pay.tsx` and `pay.ts` are one file name. That is why the component is `UpiPay.tsx`
- Browser tests wait 0.75 seconds before a press; an earlier press is ignored on purpose

## For L6-1, `/pay/`

- `UpiPay` takes `orderRef`, `total`, `payee`, and `onPaid` only if the page has "I've paid". `canPay()` and `payeeText()` are in `pay.ts`. It still needs `check`, `copyButton` and `copyError` from its page; those are in `Placed.tsx`

## Changed tests of the breaker (`work/L3-3/tests/breaker.spec.mjs`)

- F8: the second message is a `fetch` now, so it is counted by order and not by kind. H5: the lost message is only the one without `keepalive`
- `playwright.config.mjs` there also takes `device-findings`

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

- Concept: a test tool can be kinder than a phone. In Playwright every tab is visible at once; on a phone only one is. All my two-tab tests passed with both tabs awake, so none could find the hole in the tab behind
- What to check: ask of a test with two tabs, two people or two devices whether the second one is in the state it has in real life. `front()` in `pay-shop.mjs` does that for tabs
- Mistakes: I read the shared record after the news came, and not the news. By then the record can be about something else

## Observation

kind: check-caught
skill/agent: debug, tk-frontend
what happened: one of many equal tests failed once, and it was a real fault
what should change: "repeat it alone first" needs a second half: read the saved page of the failure before the repeat
evidence: commit a1b5e0b, test "the pay screen arrives between the drawing of the page and what it does after the drawing"
