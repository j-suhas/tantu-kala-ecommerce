# Task brief: DES-R3, mockups for the screens this release builds

- Requirements: CMP-2, CMP-3, CHK-1 to CHK-13, REQ-1 to REQ-3, PST-1, PST-2, OPS-2, PG-2, PG-4, CAT-4, CAT-5, NFR-2, NFR-9
- Role: tk-design   Release: launch   Risk: medium (every later UI task is compared with these)   Size: M, two parts
- Branches: `task/DES-R3-a-checkout` then `task/DES-R3-b-requests` · PR base: `release/launch`

## Why

PR #79 drifted from its mockups because nobody compared them. In this release each UI task is
built from a mockup and checked against it. `festival-landing.html`, `cart-checkout.html` and
`custom-order.html` are from 13 October, before the approved pattern sheet, so they are redrawn.

## Follow

`docs/truth/DESIGN.md`, `docs/truth/VOICE.md`, `docs/design/mockups/patterns.html` (header, footer,
buttons, fields, notices, errors), and the finished look of `homepage.html` and
`product-detail.html`. Use the real page tokens in `src/styles/tokens.css`.

## Decisions (quoted)

> D-90: Small labels in sentence case. D-91: one shared header. D-89: text shades for small text.

> D-139: promo bar kept; one discount signal per card; the struck ₹79 shipping dropped; home tiles follow the mockup, with Gifts & combos hidden until combo data exists.

> D-64: K-1 wait for server confirmation before the pay screen; K-2 keep whichever offer saves more; K-4 gift wrap once per order; K-5 free delivery judged after the offer; K-6 form details remembered only for the open tab.

> D-04: Custom orders = request, no price/payment on site.

> D-08: Full advance payment; non-refundable unless not yet made or T&C allows.

> D-114: "Made to order" with no day count.

CX-10: customers see the payee is not named Tantu Kala, so checkout says so plainly.

## Part A (needed first): one HTML file each, phone layout first, desktop below it

1. `festival-landing.html` (redraw): announcement line, Rosewood band, cutoff callout with days and hours, pieces grid, after-cutoff state, off-season state.
2. `cart-checkout.html` (redraw, LLD-04 §4): bag lines, offer line and code field with each result message, free-delivery progress, bulk pitch, gift message with counter, gift wrap, details form with error state, summary with total, terms line, payee note, festival late warning, WhatsApp-only mode, empty bag, sold-out line, quote-only mode. No sticky bar over fields.
3. `order-placed.html` (new): placing state, order placed with a large reference, pay on phone, pay on desktop with QR, copy buttons, "I've paid" and what happens next, failure with Retry and Send on WhatsApp.

## Part B

4. `custom-order.html` (redraw) with photo picker, per-photo progress, one failed photo, success. 5. `bulk-order.html` with cart prefill. 6. `order-status.html`: form, each status, courier link, courier without a link (number and Copy), not found. 7. `pay-link.html`: amount and pay, already paid, link not valid. 8. `policies.html`: one text-page pattern for shipping, privacy and terms with a seller-details block of [OWNER] markers. 9. `review.html`: form, thanks, and approved reviews on a product page with none, one and many. 10. `product-combo.html`: a combo's contents and personalisation fields, with errors. 11. `states.html`: sold out and notify, capacity left, a "Good to know" block.

## Acceptance criteria

- [ ] Every state above is drawn and labelled. Sample data is clearly a sample: "Sample piece A", `TK-000000-XXXX`, and "Sample phone" in place of a number. No invented reviews, delivery times, addresses or counts; owner facts are [OWNER: …] markers.
- [ ] 360 px wide: no sideways scroll, targets at least 44 px, inputs 16 px. Contrast AA. Errors use Umber, an icon and words, not red (IN-37 default).
- [ ] `node .claude/scripts/ui-lint.mjs <file> --fonts "Fraunces,Karla"` and `node .claude/scripts/prose-lint.mjs <file> --extra docs/truth/VOICE-never.txt` are clean or each hit has a reason.
- [ ] `design-gates` answered in `work/DES-R3/gates-a.md` / `gates-b.md`, with screenshots looked at, not only produced.
- [ ] A short "build notes" list at the end of each file for the builder: components to reuse, exact button and message wording.
