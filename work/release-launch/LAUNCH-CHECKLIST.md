# Launch checklist (draft, 25 Dec)

For Suhas. In this order; each step says how you know it worked. Nothing here is done by an agent.
Still open in this draft: the steps of the new Sheet come from MIG-1 (`GO-LIVE-SHEET.md`), the opening of the request, status and payment pages from their reviews.

## 1. Try it on the test copy

| # | Step | It worked when |
| --- | --- | --- |
| 1 | With the lead at the laptop: the lead pushes the test script, you open the TEST Sheet, choose Tantu Kala → Take orders on the site and agree with every box ticked | The Sheet says that the script takes orders now |
| 2 | Fill in the Script Properties of the test copy (`apps-script/README.md`, setup list). You make the secrets yourself, never in a chat | Tantu Kala → Check finds nothing |
| 3 | In Cloudflare, for preview builds: `PREVIEW_API_URL` (test script), `PREVIEW_BUILD_TOKEN` (same as `BUILD_TOKEN` of the test copy) and `PUBLIC_ORDER_WEBHOOK_URL` (test script). Until then place no order on a preview: it can reach the live Sheet | An order on the preview stands in the TEST Sheet |
| 4 | Order on your phone, pay page, "I've paid", then Mark paid, Mark shipped, the status page. Steps: `UAT.md` | Each step of UAT.md is ticked |
| 5 | A custom request with one photo from an iPhone | The photo opens in Drive |
| 6 | Back up now, open the file in Google Sheets, bring one row back | The row is as before |

## 2. Before the switch

| # | Step | It worked when |
| --- | --- | --- |
| 7 | Seller facts, payee name, UPI ID, phone, address, delivery days: every `[OWNER: …]` marker, one line each in `src/config/legal.mjs` and `src/config/site.mjs`. `DEFAULTS.md` lists them | No marker is left on the preview |
| 8 | Drop the 10% sale or the 20% offer: today no piece can get the 20% | The offer bar says what a bag really gets |
| 9 | Protect `main` on GitHub (Settings → Branches) | GitHub refuses a direct change on `main` |
| 10 | New live Sheet and new script at a **new** address. The old ones stay as they are | Tantu Kala → Check finds nothing, time zone is India |
| 11 | Properties of the live copy: `OWNER_EMAIL`, `ENV` = production, the site address, your secrets | An order email reaches you in step 16 |
| 12 | Old orders into the new Sheet, trial first, **before** the daily jobs are set up | Counts and sums are the same |
| 13 | Set up the daily jobs; Back up now | A morning email, a backup file |
| 14 | In Cloudflare, for production: `PUBLIC_API_URL` (new script), `BUILD_TOKEN`, deploy hooks. Then choose Publish once | Is it live? says yes after the first build |

The order status page opens only after orders go to the new script: before that it would call today's orders old.

## 3. The switch

| # | Step | It worked when |
| --- | --- | --- |
| 15 | Approve and merge the release PR into `v2`, then `v2` into `main` | Cloudflare shows a green build |
| 16 | On the live address: one real order of a cheap piece, scan the QR code with a UPI app, read the payee and amount, pay it | Order in the new Sheet, email there, amount right |
| 17 | Mark paid, then the refund steps of the README for this test order | Status page follows |
| 18 | Open `robots.txt` once and compare it with Cloudflare's AI Crawl Control | Both let search in and keep training out |
| 19 | Search Console: send in the new sitemap | It reads the pages |

## 4. The days after

| # | Step |
| --- | --- |
| 20 | Look at the **old** Sheet every day. Bring its new orders over with a second run. Turn the old script off only after 7 days live and 2 days without an order there |
| 21 | After a rollback at Cloudflare choose Publish once |
| 22 | Close the task pull requests that GitHub still shows as open (83 to 112 so far) |

## If something goes wrong

- Orders fail: Tantu Kala → Stop orders on the site. Customers then get WhatsApp.
- The new site is broken: Cloudflare → Deployments → go back to the last one. The old script still runs, so the old site takes orders again.
