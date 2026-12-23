# Verify: L7-1 (23 Dec 2026)

Run by the lead on `task/L7-1-b-pages`, with the lead's three edits: the bag page is `noindex` and out of the sitemap (LLD-01 section 3.2), the browser spec moved to `e2e/`, and a stored tracking value never starts with `-`.

| Check | Result |
| --- | --- |
| `npm run build` | exit 0 |
| `npx vitest run` | 424 passed, including the checks on built pages |
| `npm run test:uat` | 56 pass, 0 fail, 10 todo |
| All 8 `check:*` | exit 0 |
| Browser: `l7-1-seo`, `core-order` on android-small, iphone, desktop | 18 passed, 0 failed |
| Sitemap | 38 addresses, no `/cart/`; equals the indexable built pages (tested) |

Reported by the builder, not rerun: the visible part of all 40 pages is unchanged before and after; every preview image is 1200 × 630.

No brutal-test team: nothing visible changes, and the capture is covered by hostile-value tests. The order script must still clean these values itself (F-6, SECURITY T5).

Not verified: a real preview in WhatsApp and Instagram, and Google's Rich Results Test. Both need a public address, so they go in UAT.md.

Result: PASS
