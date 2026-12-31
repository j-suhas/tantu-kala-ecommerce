# Verify: SEO-F part 1, robots.txt (23 Dec 2026)

| Check | Result |
| --- | --- |
| `npm run build`; `dist/robots.txt` read by eye | exit 0; 7 blocked names in one group, then `*` allowed, one sitemap line |
| `npx vitest run` | 772 passed | 2 skipped (774) |
| `npm run test:uat` | 72 pass, 0 fail, 10 todo |
| All 8 `check:*` | exit 0 |
| The test fails on the old file, and with an extra `Disallow: /products/` | seen |

No tester team: one text file, no page or order code. Not verified: the live file and Cloudflare's settings (launch checklist).

Result: PASS
