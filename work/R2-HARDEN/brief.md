# Task brief: R2-HARDEN, keep the R1 fixes from being undone (#77)

- Source: `work/R1-VERFIX/review.md`, notes 1 to 7
- Role: data (scripts, unit tests), then frontend (one browser test)   Release: R2   Risk: low   Size: S
- Branch: `task/R2-HARDEN-guards`
- Depends on: #78 (a full run we can trust)

## Why

R1 fixed three things customers would notice: scripts blocked by the security headers, sold-out pieces shown wrongly, and a lost "I've paid" tap. Some of those fixes have no test that would catch a step backwards.

## What to produce

1. A test that runs the content check on a fixture with `price: 0` and expects a failure.
2. `check:csp` runs as the last step of `npm run build`, after `scripts/csp-hashes.mjs`.
3. A test that pins the number of distinct inline-script hashes, and a build failure when the CSP line in `dist/_headers` is over 1,900 characters. Measure today's count and length first and paste both.
4. A product with no `status`: test what happens today, then propose the default. If the proposal changes how a product is added, stop; that is the owner's decision (hard rule 3).
5. A browser test: tap "I've paid", then a footer link at once. The order row still becomes `CLAIMED PAID`.
6. Confirm from the repository what it says about the build command and Node version (`package.json` has `node >=26`). The Cloudflare side is owner ticket #55.

## Files

- Change: `package.json` (the `build` script line only, no dependency), `scripts/check-csp.mjs`, `scripts/validate-content.mjs` if a test needs it importable
- Create: tests under `tests/unit/`, `e2e/r2-harden.spec.mjs`
- Not to touch: `public/_headers`, `src/data/products.json`, `apps-script/`, `wrangler.jsonc`, `.github/`

## Done means

- [ ] Each new test is shown failing with its fix removed, then passing.
- [ ] `npm run build`, `npm test` and every `check:*` pass; the browser test passes on android-small, iphone and desktop.
- [ ] tk-security reads the CSP part.

## Needs from the owner

Nothing to start. Item 4 may bring one question.

## Lead's corrections, 23 Dec (these win over the text above)

- PR base: `release/launch`. Work folder: `work/R2-HARDEN/`. Depends on R2-TESTISO and DEP-1 (both touch the build or the test setup).
- Item 4 is settled, so do not ask: a product with no `status` counts as made to order, as today. Pin today's behaviour with a test. If today's behaviour is anything else, report it in the handoff and keep it.
- Item 6: the repository part only. Cloudflare settings are Suhas's.
- Do not add or edit products in `src/data/products.json`; use fixtures.
- No browser test may wait on a fixed sleep. Find orders by their reference, never by row position.
