# Handoff: L3-1 part B, the bag and checkout pages

Status: stopped at the design of step 6, as the task text asks. The two patches below are needed before the pages can be
built and tested with the switch on. No page code is written yet.

## Patch 1: `src/config/site.mjs` (needed)

Put this directly above the line `// ---- SHIPPING ----`:

```js
  // ---- HOW ORDERS ARE TAKEN ----
  // 'old': the cart page and order script of version 1.
  // 'site': the new bag and checkout. Do not use it before task L3-3 is merged: until then a customer
  //   can place an order there but cannot pay for it.
  // 'whatsapp': the bag and the totals work, and the customer sends the order on WhatsApp.
  /** @type {'old' | 'site' | 'whatsapp'} */
  ordering: 'old',
```

Keep it a plain word, not an environment variable: the build then drops the code of the other modes, and no build setting can
switch the shop over by accident.

## Patch 2: `src/lib/whatsapp.ts` (needed)

Replace

```ts
export function orderMessage(m: OrderMessage): string {
  return build(
    ['Hello, I tried to place an order on your site, but I did not get a confirmation.'],
```

with

```ts
const NO_ANSWER = 'Hello, I tried to place an order on your site, but I did not get a confirmation.';

/** `first`: the opening sentence when nothing went wrong, such as an order that starts on WhatsApp. */
export function orderMessage(m: OrderMessage, first = NO_ANSWER): string {
  return build(
    [first],
```

Calls without a second argument give the same text as today. The pages pass "Hello, I would like to order these pieces." in the
mode `'whatsapp'`, and "Hello, I would like a quote for these pieces." for a bag that needs a quote. In both cases `name` is
`''` and `key` is `null`; the message then leaves those lines out.

## Request 3: `scripts/uat/uat.mjs` (not needed to build; needed for Suhas's own test run)

It gives the site the address of the local fake script for version 1 only. The new checkout reads `PUBLIC_API_URL`. Where the local
branch sets `PUBLIC_ORDER_WEBHOOK_URL`, set `PUBLIC_API_URL` to the same value. Until then I pass it myself in my test runs.

## Question for the lead

To test the modes `'site'` and `'whatsapp'` while the file says `'old'`, I plan a test configuration in `work/L3-1/e2e-proposed/`
that changes the word during the test build only. It changes no file and cannot ship. Say so if you want another way.

## Design of step 6

| File | What |
| --- | --- |
| `src/pages/cart.astro` | Old page or new page, by the switch. In new modes: loading notice, a disabled "Place order", the WhatsApp way in `<noscript>`, and the data as a JSON block |
| `src/layouts/TransactionalLayout.astro` | Slim header, no footer, `noindex`, `no-referrer`, never analytics (R-24) |
| `src/components/checkout/CheckoutApp.tsx` | State machine, bag, totals; one Preact tree |
| `src/components/checkout/` `Bag`, `Details`, `Summary`, `Failure`, `Placed`, `mount.tsx` | One file for each part. `BagNotice` is the named place for one line of notice |
| `src/styles/checkout.css` | From the mockup, tokens only |
| `src/scripts/checkout.ts` | Its body inside `if (SITE.ordering === 'old') { … }`, nothing else changed |

- **Started by a script, not by `client:load`.** `if (SITE.ordering !== 'old') import('../components/checkout/mount')`. Astro puts
  the file of an island into the build even when no page shows it, and `client:load` would add a second inline script, which
  `check-csp` refuses. The import disappears from an `'old'` build.
- **Quote and bulk links go to WhatsApp.** `/bulk-order/` does not exist on this branch.
- **The embox sentence** shows only with `LEGAL.confirmPayee`, else the `[OWNER: …]` marker (DEFAULTS rows 14 and 22).
- Also to change with the switch: `ProductFacts.astro` (says free delivery from `SITE.shipping`), `CutoffBanner.astro` (offer from
  `SITE.coupons`), shipping page, privacy page, header count, "Add to cart".

## Results so far

A trial with an existing setting in place of the switch, removed again afterwards:

| Trial | Result |
| --- | --- |
| Off, started by a script | Only the cart's script file differs from the build before (40 bytes, the added condition), and its name in `/cart/`. All other files are the same |
| Off, as an Astro island | An unused file for the island, and other script names on 8 shop and occasion pages |
| On, started by a script | Builds, `check-csp` passes. The old order code and its QR code are gone; about 18 KB (not gzipped) of old script with the product list stays until L3-3 removes `checkout.ts` |

After patch 1 the cart's script also holds the new word, so its file name changes once more.

## Not verified

The patches are not applied or tested. Nothing was seen in a browser yet.

## Lesson for the lead

- **Concept:** a switch for unfinished work should remove the unfinished code from the build, not only hide it.
- **What to check:** compare the build before and after, file by file. "The page looks the same" does not show an extra script.
- **Mistakes made:** one of my read commands also named an environment file. The guard stopped it and nothing was read.
