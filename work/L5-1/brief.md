# Task brief: L5-1, order status page

- Requirements: the order-status rows of REQUIREMENTS.md (search "status page"), NFR-3, OPS-8; LLD-05 and LLD-06 §3 (`order.status`)
- Mockup (approved): `docs/design/mockups/order-status.html`   Release: launch   Risk: high (customer data)
- Branch: `task/L5-1-status` · PR base: `release/launch` · one builder for both halves, Opus

## What to build

1. **Script**, own file `apps-script/Status.gs`: `order.status` by the contract. Answers only for the right reference **and** phone together, and with nothing but status, time, courier, number and link. Wrong reference and wrong phone give the same answer in the same way. Limits on tries on values the caller does not choose, as F-6 does it. The link comes from the courier helpers of `Shipped.gs` (OPS-MENU part A, on `task/OPS-MENU-a-daily`): merge that branch into yours for the work if it is not on `release/launch` yet.
2. **Page**: reference and phone in a form, never in the address; the states of the mockup; where to ask on WhatsApp. `Payment claimed` reads as "we are checking", never as paid. v1 references (`TK-ddMM-xxxx`) get the way to WhatsApp if the script does not know them.
3. Behind one value in its own small config file, off for now, like the custom order page (`task/L4-1-a-page`, `src/config/requests.mjs`). Off means: no page, no link.

## Threats, each with a test

R-22, R-24, R-25, R-48 (the page checks `https` and the host again).

## Acceptance

- [ ] Right pair: each status with its text. Wrong pair, unknown reference, closed order: no hint which part was wrong.
- [ ] Nothing personal in the address, the storage, the console or the reply. 
- [ ] Offline, slow, too many tries, script off: a true text and WhatsApp.
- [ ] 320 to 1280 px, text twice as large, targets of 44 px, focus and spoken status. `design-gates` and parity table.
- [ ] With the switch off `dist/` is the same as before.

## Not to touch

Other `.gs` files, `tests/gs/harness.mjs`, `tests/contracts/`, `SiteHeader`, `src/config/site.mjs`, `public/_headers`. Lines needed there go as a patch in the handoff. No new npm package.
