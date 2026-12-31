# Plan: L8-2, policy pages
Brief: `work/L8-2/brief.md`   Agent: tk-frontend

## Step 1: tests
Files: a test in `tests/` for markers, delivery sentence and links; an e2e spec `e2e/l8-2-policies.spec.mjs` (no script, 320 px, 200% text, heading order).
Verify: they fail for the right reason.

## Step 2: layout and components
Files: `src/layouts/` or `src/components/policy/`: page frame, `SellerDetails`, `DeliveryTerms`.
Verify: marker and delivery tests pass.

## Step 3: the three pages, contact, footer, URL registry
`src/data/url-registry.json` is outside the role's scope: write the exact lines in the handoff first and ask the lead, or let the registry script add them if it does that.
Verify: `npm run build`, `check:urls`, `check:seo`.

## Step 4: text pass and design
`humanize`, `prose-lint`, `design-gates`, parity table, screenshots.
Verify: `npm test`, all `check:*`, the new spec on android-small, iphone and desktop.

## Done when
The acceptance list holds; `handoff.md` and `rulings.md` written; committed, not pushed.

Approved: lead, 23 Dec 2026
