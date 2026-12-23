# Verify: L7-1 (23 Dec 2026)

Run by the lead on `task/L7-1-b-pages`, with the lead's three edits: the bag page is `noindex` and out of the sitemap (LLD-01 section 3.2), the browser spec moved to `e2e/`, and a stored tracking value never starts with `-`.

| Check | Result |
| --- | --- |
| `npm run build` | exit 0 |
| `npx vitest run` | 425 passed after a build; before the last test was added, 413 passed and 11 skipped without `dist/`, as in the CI unit test step |
| `npm run check:seo` | exit 0 with the 12 built-page tests; exit 2 without `dist/`, so it cannot pass by skipping |
| `npm run test:uat` | 56 pass, 0 fail, 10 todo |
| All 8 `check:*` | exit 0 |
| Browser: `l7-1-seo` on android-small, iphone, desktop | 45 passed (15 tests, three times each), after the test fix below; "blocked storage" also 20 of 20 on iphone |
| Browser: `core-order` on the same three | passed on the fixed site code (0e73ead) |
| Sitemap | 38 addresses, no `/cart/`; equals the indexable built pages (tested) |

One browser test, "blocked storage", failed on the iPhone profile in 1 of 1 and then 2 of 15 runs. Cause: Astro prefetches a hovered link with `fetch()` in WebKit and the click cuts it off ("Load failed"). It is not caused by this task and a customer sees nothing. The test now opens the product page by address and still fails on any page error.

After the Sourcery fixes (PR 87): build, unit tests, order tests, every `check:*` and the 15 browser runs of `l7-1-seo` were run again, all clean.

Reported by the builder, not rerun: the visible part of all 40 pages is unchanged before and after; every preview image is 1200 × 630.

No brutal-test team (ruling in `rulings.md`): price tags are compared with the engine for every product, stored values are tested with hostile input on three devices, and no page or order changes. The order script must still clean these values itself (F-6, SECURITY T5).

Not verified: a real preview in WhatsApp and Instagram, and Google's Rich Results Test. Both need a public address, so they go in UAT.md.

Result: PASS
