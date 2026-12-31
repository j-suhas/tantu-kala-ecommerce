# Task brief: L8-2, policy pages

- Source: LAUNCH-SPRINT wave 4, moved forward because it does not wait for F-5; PG-2, PG-4, CX-10, CX-11, D-52, D-59, D-60, D-107; threat R-57
- Role: tk-frontend   Release: R2 to R4   Risk: medium (legal text, privacy promises; no money or data code)
- Branch: `task/L8-2-policies`   PR base: `release/launch`

## Why

Before paying in advance, a customer wants to know what happens if a parcel is damaged, who the seller is and what is done with their details. The rules for online shops ask for the same things.

## What to produce

1. `/shipping-returns/` rebuilt, and new `/privacy/` and `/terms/`, on one shared layout, as in `docs/design/mockups/policies.html`: one column, links to the three pages on top, no script, no accordion.
2. One `SellerDetails` component on the three pages and on `/contact/`, fed by `src/config/legal.mjs` (made by the lead; do not change it).
3. Privacy and Terms in the site footer, the URL registry and the sitemap; titles and descriptions like the other pages.
4. The delivery and gift wrap amounts in one component with props. Today it is fed by `SITE.shipping`, so the page says what the shop charges today. L3-1 feeds it from the new settings.

## Wording

Take the mockup's wording. Exceptions, in this order:

- **Keep what is already promised on the live page** (`src/pages/shipping-returns.astro` before your change): damaged or wrong parcel, message within 48 hours of delivery with a photo, replacement or full refund; refunds usually within 5 to 7 working days; usually sent within 2 working days, most arrive in about 5 to 9 days. These replace the mockup's `[OWNER: what you offer …]` marker. Drop the Raksha Bandhan date.
- "There is no refund once we start making your order" must not contradict the damaged-parcel promise: say that the promise still holds.
- Add D-107 to Terms, under Handmade pieces: the backgrounds and lighting of product photos are made with AI; the piece itself is real and not changed.
- Privacy, backups: "A deleted record can stay in our weekly backups for up to 8 weeks" (R-57), instead of the marker.
- Gift wrap: only when the setting exists; today it is not sold, so no sentence.
- "Tracking" says WhatsApp today, because the order status page does not exist yet (L5-1 changes the sentence). Do not link to pages that do not exist.
- An empty value in `legal.mjs` shows its `[OWNER: …]` marker with the class used on the product page, and nothing when `SITE.showOwnerMarkers` is off.
- Never invent a fact, a law, a time or a name. If a sentence needs one, use a marker and tell the lead.

## Acceptance

- [ ] Unit or build test: each empty value gives its marker; each filled value (fixture) shows and the marker goes; markers off and empty gives no empty row or heading.
- [ ] Test: the delivery sentence is right for free delivery, for a charge, and for a charge with a free limit.
- [ ] Test: no page says something the site does not do (no link that answers 404, no "order status page").
- [ ] All text readable with JavaScript off; headings in order; footer links at least 44 px high; 320 px wide and 200% text without sideways scrolling.
- [ ] `design-gates` and a parity table against the mockup in `work/L8-2/handoff.md`, with screenshots in `work/L8-2/shots/` (mobile and desktop).
- [ ] `humanize` and `prose-lint` on the three pages.
- [ ] Build, `npm test`, every `check:*`.

## Not in this task

Prices or settings (L3-1), status page (L5-1), `/pay/`, request forms. No product text or images.

## Review

tk-brand on the text, tk-reviewer, then `tk-test-device` and `tk-test-look`. Suhas approves the wording in the release test (D-52); a professional checks privacy and terms (IN-05).

Needs from the owner: the values in `src/config/legal.mjs` (DEFAULTS rows 15 and 28). They do not block the build.
