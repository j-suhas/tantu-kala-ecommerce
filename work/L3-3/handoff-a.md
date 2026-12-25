# Handoff: L3-3, part A

- Branch / PR: `task/L3-3-a-pay`, no PR yet. The switch stays `'old'`
- Status: done, with fix round 1

## Done

- `src/components/checkout/pay.ts`: the rules, without a page: which screen an order gets at a moment, what an answer to "I've paid" means, all texts of the closed screens
- `Placed.tsx`, `UpiPay.tsx`, `Claimed.tsx`: the screens. They and the QR maker load only with an order
- `CheckoutApp.tsx`: a page keeps the order it shows. `CheckoutPage.astro`: the build stops without the address of the order script
- Design points M1, M2, N4, N5, N6, N9 and N10 of L3-1 part B
- Tests: `tests/unit/checkout-pay.test.ts`, and `work/L3-3/e2e-proposed/` (`l3-3-pay`, `l3-3-tabs`, `l3-3-look`). `qr-read.mjs` reads the QR code from a picture of the page

## Not done / known gaps

- The checkout's own script is 18,040 bytes; L3-1 ended at 17,711. The lead allows 18,044 (ruling 33)
- "I've paid" by mistake: once the server took it, the page has no way back. WhatsApp only
- Nothing was tried on a real phone with a real UPI app, nor in the browsers inside WhatsApp and Instagram
- The QR code was read by our own reader, not by a payment app

## Verified by

All at commit 11170d0. After it only pictures and this file changed.

- `npm run build`: exit 0. Against the build of f084ab5 (`compare-old.sh`): only `build.json` differs. Build both from the same folder path: Astro puts the path into the `uid` of its islands, so builds from two folders differ in eight pages
- `npx vitest run`: 102 files, 3,960 passed, 1 todo
- `check:` scope, deps, pii, seo, urls, csp, content, ui: exit 0
- `npm run test:uat`: 88 passed, 0 failed, 12 todo (known before)
- Browser, L3-3: 120 of 120 on android-small, desktop and iphone
- Browser, testers' files: breaker 40 of 40 on each device, the two device findings 2 of 2 on android-small only
- Browser, L3-1: 112 passed on android-small; 111 and 1 skipped on desktop (a touch test); 111 and **1 failed** on iphone
- The failed one is `l3-1-press` C4: "One more" by the Enter key did nothing within 5 seconds. Repeated on the same commit it passed 15 of 15 alone and 120 of 120 with three runs side by side. The cause is not known; its saved page was gone before I read it
- Size, gzip: `mount` 18,040; only with an order: `Placed` 6,026 and the QR maker 9,523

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

- Concept: one fact, one place. "She said that she paid" was kept in a second key with its own life. Four testers found four holes, and all were the same one: the two places could disagree
- What to check: for every fact on a money screen, ask where it is written, who may take it back, and what a second tab sees
- Mistakes: I made the page say "not paid yet", which it cannot know. And in the first round I read a failed test as a slow laptop; its saved page showed an order without a way to pay

## Observation

kind: check-caught
skill/agent: debug, tk-frontend
what happened: one of many equal tests failed once, and it was a real fault
what should change: "repeat it alone first" needs a second half: read the saved page of the failure before the repeat
evidence: commit a1b5e0b, test "the pay screen arrives between the drawing of the page and what it does after the drawing"
