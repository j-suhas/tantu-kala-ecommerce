# Handoff: L3-3, part B (the switch)

- Branch: `task/L3-3-b-switch`, not pushed
- Status: done in my folders; four patches and one folder wait for the lead (below)

## For the lead: put these in, in this order

Until then the branch alone does not build a shop that takes orders: the switch itself is in `b-lib.patch`.

1. `git apply work/L3-3/b-lib.patch` (`src/config`, `src/lib`, `src/data`): the switch, prices and offers as before, the old library files go.
2. `git apply work/L3-3/b-e2e.patch`: `playwright.config.mjs`, 24 old test files go, 11 others change.
3. `git apply work/L3-3/b-scripts.patch`: `scripts/build-site.mjs`.
4. `git apply work/L3-3/b-docs.patch`: `README.md` and `docs/v2/guides/ADD-CONTENT.md`.
5. `git mv work/L3-3/e2e-proposed/* e2e/`; `core-order.spec.mjs` replaces the old file of that name.

`.gitattributes` in this folder keeps the line ends of the patches. Without it `b-lib` and `b-docs` do not apply after a checkout.

## Merging with `release/launch` (looked at 8cd7752)

The four patches apply there too. Two of my files changed on both sides:

- `src/pages/privacy.astro`: keep both. The word `old` is gone here: in the sentence about the bulk form, `!old &&` can go, because that sentence is always true now. Everything else that the release added stays as it is.
- `src/scripts/site.ts`: keep the blocks for the status page and the bulk form. Leave out the imports of `SITE` and `addItem`, and the note about the visitor's source, which is now in `entry.ts`.
- `src/components/request/bulk-form.tsx` is new there and says "bag" to customers in five or more places. The site says "cart" now (N8).

## Done

- **Tests that failed by chance:** the answer of the fake waits until the test lets it go, in the four named tests, the two-tab tests and "Try again". `00-slots` and the phone test follow the scripts of the cart that load later.
- **Switch:** `'site'` is the default. One word in `site.mjs` goes back to `'whatsapp'`; both positions are built and tested.
- **Old tests:** `old-tests.md` has a line for each file. `core-order` and `l3-3-shop-journey` are new and prove what nothing else did.
- **Old cart:** the page, its script and three library files are gone. A cart from before joins the new one, and an unpaid order from before stays visible for 3 days.
- **Texts:** the offer bar comes from the settings, stock 0 is "Sold out", `/contact/` and `/privacy/` are true in both positions, "cart" everywhere, no unconfirmed days.
- **`/pricing.json`:** the same before and after, except `buildId`, which is the commit number and changes with every build. With the same number the files were equal byte for byte.
- **Found by a moved test and fixed:** only the old cart brought along the script that notes where a visitor came from. An order from somebody who opened `/cart/` first lost its source.

## What Suhas must set

| Where | What | Without it |
| --- | --- | --- |
| Cloudflare, build variables | `PREVIEW_API_URL` = address of the **test** Apps Script | The cart of the preview leads to WhatsApp (changed by the lead at the merge) |
| Committed production settings, before the release goes to `main` | `PUBLIC_API_URL` and `PUBLIC_ORDER_WEBHOOK_URL` | The live build stops, and the live site stays as it is |
| His computer | Nothing for `npm run uat`. `npm run uat:sheet` needs `PUBLIC_API_URL` (test script) in the development settings | `uat:sheet` cannot send an order |

## Verified (fresh clone, patches put in by the steps above)

| Check | Result |
| --- | --- |
| Build, `check:content`, `csp`, `seo`, `urls`, `pii`, `ui`, `scope`, `deps` | OK. `pii` was red once (a made-up address in a test) and is OK after the repair |
| vitest | 4,728 passed, 1 todo |
| `test:uat` | 88 passed, 0 failed, 12 todo that were there before |
| android-small, all files | 531 passed, 9 skipped |
| iPhone, the files of CI | 287 passed, 13 skipped, 2 failed: `f3-device` DEV-2 and DEV-3 |
| desktop, the files of CI | 169 passed, 2 skipped, 1 failed (the QR test); repaired and repeated: passed |
| android 412 px | 2 passed |

- The two iPhone failures: WebKit on Windows does not go to links with Tab. The build from before this task does the same here, and at GitHub both tests passed.
- After the full runs only tests changed: the `pii` line, the phone test and the QR test. Each was repeated.
- Time at GitHub, worked out and not measured: 7 to 11 minutes for the browser job, from the times here and how much faster the same tests ran there.
- Without `CI`, iPhone also runs `l3-1-tabs`: it passed alone and ran out of time next to other runs.
- Not checked: a real phone, a real UPI app, the test Google Sheet, a build at Cloudflare, the state after merging with today's release.

## Later (not done)

- `apps-script/Router.gs` line 12 still says "bag" in a message that a customer can see.
- `minDays` and `rakhiDateISO` in `site.mjs` are not used any more.
- LLD-02 and `apps-script/README` name files that are gone.
- The box for old orders can go some days after the launch.
- `npx astro check` cannot run here (`@astrojs/check` is not installed). `tsc` shows errors in `src/lib/content.ts` and for `qrcode`; those files did not change here.

## How I worked, so that you can judge it

- Before a hook refused such an edit, I had changed files outside my folders with a script in a throwaway copy, never in this repo. Since then these changes exist only as patches made from the committed text.
- An age limit moved: the old cart offered to pay an unpaid order for 24 hours. The new box shows it for 72 hours and never offers to pay.

## Lesson for the lead

- **Concept:** when an old part goes, what it brought along goes too. The old cart page loaded a script for the whole site; nobody had written down that the order needed it.
- **What to check in this PR:** open `/cart/` first in a new window, order, and look at the source columns of the order in the Sheet.
- **Mistakes and near misses:** I first took a red test for a slow computer. Its saved page showed a missing field in the order. Waits of 3 seconds in tests failed for the opposite reason: there the computer was too slow, and the page was right.

## Observation

kind: check-caught
skill/agent: tk-frontend
what happened: a test of the exact order message found a field that was lost through a changed page layout.
what should change: when a page gets another layout, compare which scripts load before and after.
evidence: commit "the cart page notes where a visitor came from"
