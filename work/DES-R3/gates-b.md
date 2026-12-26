# DES-R3 part B: design gates

Files in `docs/design/mockups/`: `custom-order`, `bulk-order`, `order-status`, `pay-link`,
`policies`, `review`, `product-combo`, `states` (`.html`).
Status: proposal. Sample data only. Look, CSS, captions and build notes follow part A.

## States drawn

- custom-order (10): ready, loading and script off, photos chosen, photo problems, form errors,
  sending per photo, one photo failed, success, could not send, limit reached.
- bulk-order (7): bag prefilled, no bag, errors, sending and failed photo, success, could not send,
  loading.
- order-status (16): form, checking, placed, payment claimed, paid, in making, shipped with link,
  shipped without link, delivered, cancelled, expired, not found, field errors, too many tries,
  could not reach, loading and script off.
- pay-link (8): phone pay, desktop QR, opening, already paid, closed, not valid, could not reach,
  script off.
- policies (3): shipping and returns, privacy, terms.
- review (9): form, errors, refused, could not send, sending, thanks, product page with none, one
  and many.
- product-combo (7): ready, errors, bad character, added, piece sold out, no personalisation,
  loading and script off.
- states (7): sold out page, sold out card, capacity left, one left, full, unknown, Good to know.

## Checks run

| Check | Result |
| --- | --- |
| `ui-lint.mjs --fonts "Fraunces,Karla"` (320, 360, 412) | 0 errors, 0 warnings on all eight |
| `prose-lint.mjs --extra docs/truth/VOICE-never.txt` | 0 errors, 0 warnings on all eight |
| Sideways scroll and overflowing elements, Chromium, 320, 360, 412, 1280 px | none (closed menu panel left out of the element scan) |
| Root text 200% at 360 and 320 px | none |
| Duplicate ids | none |
| `npm run check:pii` | pass |
| Screenshots looked at | 360 and 1280 px for all eight; 200% for custom-order, order-status, pay-link, review |
| Fonts | Fraunces and Karla loaded from `public/fonts` |

Screenshots and scripts were temporary and are not committed.

Not checked: a real Android phone, Instagram and WhatsApp in-app browsers, the keyboard open,
screen readers, the keyboard focus ring, the native date and file pickers, 200% screenshots of
bulk-order, policies, product-combo and states (measured only).

Seen at 200%: the order reference wraps at its hyphens onto three lines, and the word "Photo" is
clipped inside the small placeholder boxes. The first still reads; the second goes away with real
photos.

## Floor

Pass, as far as checked above. No sticky bar, no `100vh`, no hover-only action, no card inside a
card, no struck price, motion stops under reduced motion, errors are Umber with an icon and words.
No invented reviews (all say they are samples), counts, times, addresses, UPI ID or phone numbers.
Photo boxes are placeholders that must not ship.

## Reflex (fixed or waived)

- No three equal columns, hero-with-three-cards, emoji or uppercase labels.
- Waive: ivory, serif and terracotta look. DESIGN.md, approved brand.
- Waive: every page a single column. These are forms and text pages; desktop splits the request
  forms and the combo page into two.

## Finish

- Line length: policy prose capped at 65ch, notes at 70ch.
- Empty, loading and error states: drawn. A product with no reviews shows no section.
- In-app browser fallbacks: WhatsApp route on every form and on the pay page, copy rows for UPI and
  tracking number. Behaviour there is not tested.

## Pre-show critique (1 to 5)

Purpose 5, Hierarchy 4, Specificity 3, Restraint 4, Mobile 4, Truth 4.
Weakest: specificity, because photos, colour names and owner facts are placeholders. Fix: real data
at build time. Truth is 4 because the policy text is a draft nobody has approved.

## Open for the lead

1. Contract gaps: `order.status` has no tracking number; `order.payInfo` has no "already paid" or
   "closed" reply; `review.create` has no display name, consent or photos; `order.claimPaid` needs a
   claim token a pay link lacks, so the pay page has no "I've paid".
2. Photo progress is a status word and a moving bar, not a percentage (assumption, not tested).
3. A full festival capacity warns and does not block; a combo with a sold-out piece is sold out.
4. Suggested limits, none confirmed: 1,000 characters for a request, 500 for a review, 3 review
   photos.
5. The shared footer gains Order status, Privacy and Terms.
