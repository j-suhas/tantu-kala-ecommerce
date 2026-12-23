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
- [ ] `tests/contracts/<action>.json`: at least one good request and reply and every error an action can return, with obviously fake data (phone 90000 00000).
- [ ] `tests/unit/contracts.test.ts` checks each example against hand-written guards: known action, required fields, no personal field in any reply, size limits.
- [ ] Every field has a maximum length and an allowed-character rule in one table in LLD-05, used by both sides.
- [ ] LLD-05 and LLD-06 say the same as the types. Differences from the approved LLDs are listed as rulings with the reason.
