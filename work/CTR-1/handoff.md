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

## Fix round 2: what the lead moves (round 1 was moved on 23 Dec)

Only changed files are in `work/CTR-1/next/`; nothing is new and nothing is deleted.

| File in `work/CTR-1/next/` | Goes to |
| --- | --- |
| `contracts/contract.json`, `guards.mjs`, `order.create.json`, `request.uploadPhoto.json`, `review.create.json` | `tests/contracts/`, same names |
| `unit/contracts.test.ts` | `tests/unit/contracts.test.ts` |

```
cp work/CTR-1/next/contracts/* tests/contracts/
cp work/CTR-1/next/unit/contracts.test.ts tests/unit/contracts.test.ts
git rm -rq work/CTR-1/next
npm test
```

Until then 3 tests in the old `tests/unit/contracts.test.ts` are red: "limits table", "rules table" and "every example
fits its type".

Changed in place: `LLD-04` §3, §4a, §5 to §7; `LLD-05` §2 to §5, §7, §9a, §10; `LLD-06` §1 to §7, §10; `LLD-07` §2 to §4;
one line in `ARCHITECTURE.md`; `src/lib/types.ts` (`index` in the price lines, `ClientErrorCode`, `ApiResult`, no
`capacityUnits`, `site.export` is not an event action).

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

- **Both:** LLD-05 §2, §2a, §3, §4, §4a, §10; every file in `tests/contracts/` through `load.mjs`; `guards.mjs`.
- **F-6:** LLD-06 §2 to §5 and §7, LLD-05 §9a, `envelope.json`, `legacy.json`, `pricing-feed.json`, F-5's handoff.
- **L3-3:** LLD-04 §4a.
- **API-1:** LLD-05 §5 to §8, `ApiRequest`, `ApiResponse` and `ApiErrorExtras` in `src/lib/types.ts`.

## Verification, fix round 2 (23 Dec, this worktree)

Contract tests, with the changed files laid over a scratch copy of `tests/contracts/`:

```
      Tests  306 passed | 2 skipped (308)
      Tests  308 passed (308)          with the engine from task/F-5-pricing-engine
```

Two proofs, each undone after:

```
expireOrderHours 96 in LLD-06, 72 in contract.json
 FAIL  … > LLD-05 and LLD-06 say the same > LLD-06: hours, days and other numbers
the old retryable line back in guards.mjs
 FAIL  … > replies > retryable must be true or false, and fit its code
```

`npx vitest run` (old test file, see above):

```
 Test Files  1 failed | 24 passed (25)
      Tests  3 failed | 678 passed | 2 skipped (683)
```

`npm run build`: `40 page(s) built`. `npx tsc --noEmit -p .`: the 2 old errors, and one in `work/CTR-1/next/` because
`load.mjs` is not copied there. `test:uat`: 56 pass, 0 fail, 10 todo. `check:content`, `pii`, `seo` (1 old warning),
`urls`, `csp`, `scope`, `deps`, `ui` (6.4/10, no page changed): all exit 0.

## Verification, fix round 1 (23 Dec, this worktree)

Contract tests in `work/CTR-1/next/` (`npx vitest run --config work/CTR-1/next/vitest.config.mjs`):

```
      Tests  293 passed | 2 skipped (295)
```

In a scratch copy with the engine from `task/F-5-pricing-engine` the 2 skipped ones run too: `Tests 295 passed (295)`.

`npx vitest run` (old test files, see above):

```
 FAIL  tests/unit/contracts.test.ts > LLD-05 says the same > limits table
AssertionError: expected [ …(78) ] to deeply equal [ …(76) ]
 Test Files  1 failed | 24 passed (25)
      Tests  1 failed | 646 passed | 2 skipped (649)
```

**The guard goes red (row 8).** Scratch copy, deleted after: `recipient` added to one `order.status` example and
to `contract.json`, and taken off the list of personal names, so that only the fixed list can catch it:

```
+   "order.status recipient: not in the fixed list in guards.mjs",
      Tests  17 failed | 276 passed | 2 skipped (295)
```

`npm run build`: `40 page(s) built`. `npx tsc --noEmit -p .`: 2 errors, in `checkout.ts` and
`csp-hashes.test.ts`; both were there before.

| Check | Output |
| --- | --- |
| `test:uat` | 66 tests: 56 pass, 0 fail, 10 todo |
| `check:pii` (new files staged) | OK: no personal data or secrets in tracked files |
| `check:content`, `check:urls`, `check:csp` | passed; 31 URLs; 40 pages |
| `check:seo` | 39 pages, 0 errors, 1 warning (product title, old) |
| `check:scope`, `check:deps` against `origin/release/launch` | OK, OK |
| `check:ui` | exit 0, 6.4/10, 33 findings (no page changed here) |

## Verification, first round (23 Dec)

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

- Fix round 2: that a price list fits the tab `PriceList` as described, how `onEdit` behaves in the real Sheet, and
  that one Script Property would be too small for the list.

- No limit in LLD-06 §2a was measured. How well `CacheService` counts under load is an assumption.
- How Sheets stores "1/2" as plain text: F-6 shows it on the test Sheet.
- That `statusAt` changes when the owner edits a status by hand. Ruling 42 needs it; F-6 must make sure of it.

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
- Fix round 1: "nothing changes" in a contract is a warning sign. For a claim on an expired order it was true for
  the Sheet and wrong for the customer, who had paid. For each such line ask who is told.
- Fix round 2: a rule with a number ("72 hours") has to name what it is for. It was right for shop orders and wrong
  for quotes. After fixing one place, look for every other rule that reads the same status or date: the same
  mistake sat in the reminder and in reviving an order.
