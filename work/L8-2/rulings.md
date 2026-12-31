# L8-2 rulings

Format: what, why, cost if wrong.

1. While `confirmPayee` is false, Terms shows only `[OWNER: confirm the payee name and UPI ID]`, not the "received by embox" sentences. The pay screen names a different payee today (`SITE.upi.payeeName`), so the sentence would be false. Cost: one line to change.
2. The free-delivery sentence does not say "after any offer". `checkout.ts` and `Code.gs` compare the limit with the subtotal before the coupon. L3-1 or F-5 must add the words if the rule changes. Cost: one sentence.
3. Tracking says only "we tell you on WhatsApp", with no courier or tracking number: the live page promised updates, not a number. Cost: a slightly weaker sentence.
4. Privacy describes what happens today: no request forms, reviews or photo uploads (the mockup lists them; none exist). It adds the technical details sent with an order, which the mockup leaves out, and the last order and source link kept in the browser. L2/L5 tasks must extend the page when those features ship. Cost: an outdated privacy page if they forget.
5. The live page's payment check sentence and "small variations are not defects" moved to Terms. Cost: none to customers.
6. Terms names the Shipping and returns page without an inline link (the top links already go there); an inline link would be under 44 px.
7. No breadcrumbs on the three pages, as in the mockup.
8. "Fixture shows and marker goes" is tested on the pure functions (`policy.ts`), not by rendering Astro: the Vitest setup has no Astro plugin and its config is outside my scope.
9. The browser spec lives in `work/L8-2/` with a small config, because `e2e/` is outside the tk-frontend scope.
10. `tests/sd1-look.test.mjs` L2 changed from `it.fails` to `it`: the fault it recorded (festival date) is fixed.

## Lead, 23 Dec

11. Delivery times: the brief was wrong to keep "2 working days" and "5 to 9 days". D-114 says no day count until the owner gives one (IN-35), and the product page already shows a marker. New field `deliveryTimes` in `legal.mjs`.
12. The deletion and backup sentences stay: ROB-1 builds both in this release. The release does not ship with the sentences and without the functions.
13. Quotes of 10 days for custom requests too: DEFAULTS row 29.
14. The browser spec is in `e2e/`; ruling 9 is settled.
