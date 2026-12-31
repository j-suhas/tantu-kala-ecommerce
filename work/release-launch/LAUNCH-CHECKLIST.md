# Launch checklist (draft, 25 Dec, corrected by SEC-REL)

For Suhas. In this order; each step says how you know it worked. Nothing here is done by an agent.
The details of the new Sheet are in `docs/v2/guides/GO-LIVE-SHEET.md`.

## 1. Try it on the test copy

| # | Step | It worked when |
| --- | --- | --- |
| 1 | With the lead at the laptop: the lead pushes the test script, you open the TEST Sheet, choose Tantu Kala → Take orders on the site and agree with every box ticked | The Sheet says that the script takes orders now |
| 2 | Fill in the Script Properties of the test copy (`apps-script/README.md`, setup list). You make the secrets yourself, never in a chat, and other ones than for the live copy | Tantu Kala → Check finds nothing |
| 3 | In Cloudflare, only these two build variables: `PREVIEW_API_URL` (address of the test script) and `PREVIEW_BUILD_TOKEN` (same as `BUILD_TOKEN` of the test copy). **Not** `PUBLIC_ORDER_WEBHOOK_URL`: Cloudflare gives a variable to every branch, and a test address there stops the live build | An order on the preview stands in the TEST Sheet |
| 4 | Order on your phone, pay page, "I've paid", then Mark paid, Mark shipped, the status page. Steps: `UAT.md` | Each step of UAT.md is ticked |
| 5 | A custom request with one photo from an iPhone | The photo opens in Drive |
| 6 | Back up now, open the file in Google Sheets, bring one row back | The row is as before |

## 2. Before the switch

| # | Step | It worked when |
| --- | --- | --- |
| 7 | Seller facts, payee name, UPI ID, phone, address, delivery days: every `[OWNER: …]` marker, one line each in `src/config/legal.mjs` and `src/config/site.mjs`. `DEFAULTS.md` lists them | No marker is left on the preview |
| 8 | Drop the 10% sale or the 20% offer: today no piece can get the 20% | The offer bar says what a bag really gets |
| 9 | Look who may edit the Sheet, its script, the Drive folders, GitHub and Cloudflare. Whoever can edit the Sheet can read all its secrets | Only people who may know them |
| 10 | Protect `main` and `v2` on GitHub (Settings → Branches), with a review by the code owner. On the shop's phone: screen lock, and the two-step PIN of WhatsApp | GitHub refuses a direct change on both |
| 11 | New live Sheet and new script at a **new** address. The old ones stay as they are | Tantu Kala → Check says "No mistakes found" after the Settings tab is filled in (GO-LIVE-SHEET, step 5), time zone is India |
| 12 | Properties of the live copy: `OWNER_EMAIL`, `ENV` = production, the site address, the deploy hook, your own new secrets. Then old orders into the new Sheet, trial first, **before** the daily jobs are set up | Counts and sums are the same |
| 13 | Set up the daily jobs; Back up now | A morning email, a backup file |
| 14 | The address of the new live script goes into `.env.production` as `PUBLIC_API_URL`, as a small change on GitHub that you approve. It is **not** a Cloudflare variable, and without it the live build stops. In Cloudflare add only `BUILD_TOKEN` (same as in the live copy) | The build of that change is green |
| 15 | On the live copy: Tantu Kala → Take orders on the site, and `REQUESTS_OPEN` = `true` in its Script Properties if the request pages open too | The Sheet says that the script takes orders now |

The order status page and the payment link page open only after orders go to the new script.

## 3. The switch

| # | Step | It worked when |
| --- | --- | --- |
| 16 | Approve and merge the release PR into `v2`. Then open a pull request from `v2` into `main` and wait for the check named CodeQL: the lead looks at what it says. No such check there? Tell the lead before you merge. Then merge it | No High in CodeQL, and Cloudflare shows a green build |
| 17 | Choose Publish once in the live Sheet | Is it live? says yes after the build |
| 18 | On the live address: one real order of a cheap piece, scan the QR code with a UPI app, read the payee and amount, pay it | Order in the new Sheet, email there, amount right |
| 19 | Mark paid, then the refund steps of the README for this test order | Status page follows, once it is open |
| 20 | Open `robots.txt` once and compare it with Cloudflare's AI Crawl Control | Both let search in and keep training out |
| 21 | Search Console: send in the new sitemap | It reads the pages |

## 4. The days after

| # | Step |
| --- | --- |
| 22 | Look at the **old** Sheet every day. Bring its new orders over with a second run. Turn the old script off only after 7 days live and 2 days without an order there. Do many made-up orders come in there? If both scripts run in one Google account, they use up the emails Google allows for a day, also those of the new shop: tell the lead, and look at the new Sheet by hand until it is solved. No order gets lost |
| 23 | After a rollback at Cloudflare choose Publish once |
| 24 | Somebody had the old shop open in a second tab during the switch? "Place order" there does nothing until they load the page again. Their pieces are safe. It can only happen in the first days |
| 25 | Close the task pull requests that GitHub still shows as open (`STATE.md` has the numbers) |

## If something goes wrong

- Orders fail: Tantu Kala → Stop orders on the site. Customers then get WhatsApp.
- The new site is broken: Cloudflare → Deployments → go back to the last one. The old script still runs, so the old site takes orders again.
- A wrong payee or UPI ID on the site: go back to the last good deployment first, then look for the cause.
