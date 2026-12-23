# DES-R3 part A: design gates

Files: `docs/design/mockups/festival-landing.html`, `cart-checkout.html`, `order-placed.html`.
Status: proposal. Sample data only.

## States drawn

- festival-landing: running with countdown, last day, after cutoff, off season, script off.
- cart-checkout: ready, loading (submit disabled), script off, empty bag, ordering paused, rate
  limited, sold-out line, eight offer-code results, free delivery reached (and progress in state 1),
  bulk pitch, gift message at limit, festival warning, form errors, pincode lookup failed, prices
  changed, quote only.
- order-placed: placed with phone payment, placing, desktop QR, copied and copy blocked, payment
  claimed, offline or timeout, server error, rate limited, reopened later.

## Checks run

| Check | Result |
| --- | --- |
| `ui-lint.mjs --fonts "Fraunces,Karla"` (320, 360, 412) | 0 errors, 0 warnings on all three |
| `prose-lint.mjs --extra docs/truth/VOICE-never.txt` | 0 errors, 0 warnings on all three |
| Sideways scroll at 320, 360, 412, 1280 px (Chromium) | none |
| Root text size 200% at 360 px | no sideways scroll; one overflow on the offer-code row found and fixed |
| Screenshots looked at | 360 and 1280 px, all three files; parts of the 200% shots (cart, order placed) |
| Real fonts in screenshots | Fraunces and Karla loaded from `public/fonts` |

Screenshots were temporary and are not committed.

Not checked: a real Android phone, the Instagram and WhatsApp in-app browsers, the keyboard open,
screen readers, the focus ring by keyboard. Contrast was checked by ui-lint on visible text only.

## Floor

Pass, as far as checked above. Targets 44 px or more, inputs 16 px, no `100vh`, no sticky bar, no
card inside a card, no struck price, spinner stops under reduced motion, errors are Umber with an
icon and words. No invented reviews, delivery times, addresses, UPI ID or phone numbers. Photo boxes
are labelled placeholders that must not ship.

## Reflex (fixed or waived)

- Three equal columns: none. No hero-with-three-cards template.
- Waive: "ivory, serif and terracotta look" — DESIGN.md — approved brand.
- Waive: "boxed Your total panel on sand" — cart-checkout state 1 — the one place money is read, so
  it is set apart; it holds no inner card.

## Finish

- Prose line length: short lines on phone; notes capped at 70ch.
- Price and total readable at arm's length: total in 20 px Fraunces, pay amount 32 px.
- Empty, loading and error states: drawn.
- Image crops: 1:1 throughout.
- In-app browser fallbacks: UPI ID copy rows, "App did not open?" line, copy-blocked message.
  Behaviour there is not tested.

## Pre-show critique (1 to 5)

Purpose 5 · Hierarchy 4 · Specificity 3 · Restraint 4 · Mobile 4 · Truth 4.
Weakest: specificity, because there are no real photos or festival name yet. Fix: real product
photos and campaign data at build time.

## Open for the lead

1. (Lead: settled, shown only when set in config.) The payee sentence names embox (CX-10), but DEFAULTS row 14 keeps the UPI ID now on the live
   site until the embox merchant ID arrives. With that ID the sentence may be untrue. Confirm with
   Suhas before this copy ships.
2. "Your current offer is better, so we kept it." replaces the dashed LLD-04 wording.
3. Place order button carries the amount ("Place order for ₹679").
4. No hero photo on the festival page; countdown is in days and hours.
5. "Festival orders have closed. You can still order these pieces, but they may reach you after the
   festival." assumes ordering stays open after the cutoff.
