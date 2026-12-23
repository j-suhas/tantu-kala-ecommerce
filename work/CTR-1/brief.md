# Task brief: CTR-1, API contracts and shared types

- Requirements: LLD-05 §2 to §4 and §10, LLD-06 §3 to §5, LLD-07 §3 (`site.export`), CAT-5, CMP-4, PST-2
- Role: tk-architect on Opus   Release: launch   Risk: high (money and customer data depend on it)   Size: S
- Branch: `task/CTR-1-contracts` · PR base: `release/launch`
- Depends on: F-5 merged, SEC-TM merged. Blocks: F-6, API-1.
- Read only: LLD-05, LLD-06 §2 to §5, `work/release-launch/THREATS.md`.

## Goal
The client and the Apps Script are built by two agents at once. Both test against the same example
requests and replies, so they agree before they meet.

## Known gaps between `src/lib/types.ts` and the LLDs
- `order.payInfo` has no pay-link token (D-66, B-3). `review.create` has no display name.
- `order.create`: gift message, personalisation, source signals, and the error detail that lets the page refresh totals or remove an item.
- No `site.export` action (LLD-07): token, settings, approved reviews, version.
- `Campaign`, `Collection` and settings types against L2-1, L1-4 and `src/config/settings.mjs`.
- `/pricing.json`: today `products`, `coupons`, `shipping`. The new script needs `settings`, shipping class and a build ID. The old fields stay until the production script is replaced, because the live script reads this file from the live site.

## Acceptance criteria
- [ ] `src/lib/types.ts` covers every action; plain types, no imports, no runtime code. Existing uses still compile.
- [ ] `tests/contracts/<action>.json`: at least one good request and reply and every error an action can return, with obviously fake data (a phone value the PII check allows; see `scripts/ci/check-pii.mjs`).
- [ ] `tests/unit/contracts.test.ts` checks each example against hand-written guards: known action, required fields, no personal field in any reply, size limits.
- [ ] Every field has a maximum length and an allowed-character rule in one table in LLD-05, used by both sides.
- [ ] LLD-05 and LLD-06 say the same as the types. Differences from the approved LLDs are listed as rulings with the reason.

## Threats to close (work/release-launch/THREATS.md)

R-06, R-10, R-21, R-23, R-27, R-47. Read those rows in full. Each needs an example or a guard test here, and the server test in its own task.

## Lead's rulings on where THREATS.md differs from the approved LLDs, 23 Dec

- R-06: `order.create` returns a claim token and `order.claimPaid` needs ref and token.
- R-10: a repeated key with a different payload returns an error and nothing of the first order.
- R-20, R-21: capacity is a banded value, exact only at 10 or fewer; unpaid orders hold a small capped share. Revenue targets are never exported.
- R-23, R-24: `order.payInfo` needs a token. Pay links carry ref and token after `#`, not `?`, so servers and referrers never see them.
- Reason for all: they tighten what LLD-05 §10a already promises (nothing personal in URLs, no guessing). Cost if wrong: small, one contract edit before launch.

## From F-5 (pricing engine)

`/pricing.json` and `src/data/products.ts` drop `shippingClass`, and the feed carries no settings. Both must be in the contract, or a large item is priced as a normal order. Result shape: `work/F-5/handoff.md`.

Since fix round 1 the engine can also refuse with `bad-settings` and `bad-time`. Map every refusal reason to a reply code; these two are our fault, so the customer sees `SERVER` and the WhatsApp route, never "check your details".

## From the mockups (DES-R3 part B, lead rulings, 23 Dec)

- `order.status` also returns the courier's tracking number, only when reference and phone both match (R-22: nothing else is added).
- `order.payInfo` gets two more replies, "already paid" and "closed", only for a correct token (R-09, R-23). A wrong or unknown token always gets `NOT_FOUND`.
- The pay page has no "I've paid"; `order.claimPaid` keeps needing the claim token.
- `review.create`: display name (optional, 40 characters), consent (true or false, stored), up to 3 photos through the same upload rules as requests, 500 characters of text. Every refusal is the same `NOT_FOUND` (R-30).
- `request.create`: 1,000 characters of description, up to 5 photos.
- A combo that includes a sold-out piece is `UNAVAILABLE`.
- `request.uploadPhoto`: the same token with the same photo again returns the stored result, so a lost reply can be retried. A different photo on a used token is refused.
- `request.create`: a retry with the same key finishes what is missing (for example the photo folder) before it answers ok.
- `order.create` checks the pieces inside a combo, not only the combo itself.
- `request.create` has an optional occasion (60 characters).
- Reviews belong to an order. The Sheet row lists the order's products and has a `productSlug` column: filled in when there is one product, chosen by the owner at approval when there are more. No slug means not published. The form does not list the order's products, because that would show what someone bought (R-30).
