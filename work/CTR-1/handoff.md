# Handoff: CTR-1, API contracts and shared types

Branch `task/CTR-1-contracts`. The contract is in `src/lib/types.ts`, LLD-05 §2 to §4a and §9a, LLD-06 §2 to
§5, and the examples. Choices and differences: `rulings.md`.

## For the lead: move the test files first (done by the lead, 23 Dec: 647 unit tests pass, 2 wait for F-5)

The scope hook refused `tests/`. Until these commands are run, 2 old tests are red: they were marked
"expected to fail" for gaps that this task closes.

```
git mv work/CTR-1/contracts tests/contracts
git mv work/CTR-1/unit/contracts.test.ts tests/unit/contracts.test.ts
git apply work/CTR-1/existing-tests.patch
git rm work/CTR-1/existing-tests.patch work/CTR-1/vitest.config.mjs
npm test
```

The patch changes `tests/sd1-data-types.test.mjs` and `tests/sd1-device-types.test.mjs` (`.fails` removed) and
`src/lib/types.test-d.ts` (claim token, tenth action).

Then `src/pages/pricing.json.ts` and `src/data/products.ts` need the fields of LLD-05 §9a. `products.ts` drops
`shippingClass`, `includes`, `personalisation` and `pieces` today.

## Actions and codes

| Action | Error codes |
| --- | --- |
| `order.create` | INVALID_FIELD, PRICE_CHANGED, UNAVAILABLE, QUOTE_REQUIRED, RATE_LIMITED, SERVER |
| `order.claimPaid`, `order.status` | NOT_FOUND, RATE_LIMITED, SERVER |
| `order.payInfo` | NOT_FOUND, ALREADY_PAID, CLOSED, RATE_LIMITED, SERVER |
| `request.create` | INVALID_FIELD, RATE_LIMITED, SERVER |
| `request.uploadPhoto` | INVALID_FIELD, NOT_FOUND, RATE_LIMITED, SERVER |
| `review.create`, `campaign.remaining`, `site.export` | NOT_FOUND, RATE_LIMITED, SERVER |
| `event.log` | RATE_LIMITED, SERVER |

## What to read

- **Both:** LLD-05 §2, §2a, §3, §4, §4a, §10; every file in `tests/contracts/` through `load.mjs`.
- **F-6:** LLD-06 §2 to §5, LLD-05 §9a, `envelope.json`, `legacy.json`, `pricing-feed.json`, F-5's handoff.
- **API-1:** LLD-05 §5 to §8, `ApiRequest`, `ApiResponse` and `ApiErrorExtras` in `src/lib/types.ts`.

## Verification (23 Dec, this worktree)

`npx vitest run`:

```
 FAIL  tests/sd1-data-types.test.mjs > sd1-data-F4: the order.payInfo payload carries the pay-link token
Error: Expect test to fail
 FAIL  tests/sd1-device-types.test.mjs > SD1-D8 ApiRequest keeps action and payload together > rejects a wrong pair when no type argument is given
Error: Expect test to fail
 Test Files  2 failed | 22 passed (24)
      Tests  2 failed | 386 passed (388)
```

`npx vitest run --config work/CTR-1/vitest.config.mjs`:

```
 Test Files  1 passed (1)
      Tests  259 passed | 2 skipped (261)
```

The 2 skipped tests compare the examples with F-5's engine and start by themselves when
`src/lib/pricing.ts` has `computeTotals`. I ran them once against the file from `task/F-5-pricing-engine`:
both passed.

The guard goes red. With `"name": "Sample Customer"` added to one `order.status` reply:

```
      Tests  6 failed | 253 passed | 2 skipped (261)
 FAIL  … > replies > order.status: being made: only listed fields, nothing personal
+   "data.name: personal field",
+   "name: not in the table",
 FAIL  … > src/lib/types.ts says the same > every example fits its type
```

The other four are the guard's own tests, which start from that reply. Restored: 259 passed.

`npx tsc --noEmit -p .`: one new error, in `src/lib/types.test-d.ts` (no claim token), closed by the patch;
compiled in memory with the patch it has none. Three errors were there before (`products.ts`, `checkout.ts`,
`csp-hashes.test.ts`).

`npm run build`: `40 page(s) built`, exit 0.

| Check | Output |
| --- | --- |
| `test:uat` | 66 tests: 56 pass, 0 fail, 10 todo (already marked so; not touched) |
| `check:content` | Content check passed. |
| `check:pii` | OK: no personal data or secrets in tracked files |
| `check:seo` | 39 pages, 0 errors, 1 warnings (title length of an existing product) |
| `check:urls` | OK: 31 URLs, all built or redirected |
| `check:csp` | OK: every inline script on 40 pages is covered |
| `check:scope`, `check:deps` against `origin/release/launch` | OK, OK |
| `check:ui` | exit 0, score 6.4/10, 33 findings (no page changed here) |

## Not verified

- Nothing ran on Google. Message sizes, the 400 KB photo, HMAC tokens and `\p{L}` patterns in Apps Script are
  design, not measured.
- The files were not run from `tests/`; the relative paths are the same there.
- No test shows that a real server or client follows the examples. That is F-6 and API-1.

## Later

- L5-2: a way to bring approved review photos into the build (ruling 29).
- L2-2: the server needs each campaign's capacity, occasion and dates. They are not in `/pricing.json`.
- L1-3: a piece inside a combo needs its own price and may not be hidden, or the combo cannot be ordered.
- L6-1: the pay-link mockup says payee and UPI ID come from the reply; ruling 2 says `SITE.upi`.
- F-5 has its own copies of `AutoOffer`, `OfferCode` and `CodeStatus` in `pricing.ts`. They match today; one
  copy could go.

## Lesson for the lead

- Concept: a contract is only shared when a machine compares the copies. Here the document, the types and
  the examples are checked against each other, so a change in one turns the test red.
- What to check: ask of every "looks like success" reply what a real customer would do next. The old rule for
  the hidden field could have shown a pay screen for an order that was never saved.
- Mistakes made: I first planned to write into `tests/` although the plan already said the hook would refuse it,
  and I wrote the example generator in the scratch folder, which my role may not use. Reading the role's scope
  before the first file would have saved both.
