# Handoff: PB-2, publish from the Sheet

Branch `task/PB-2-publish`, with OPS-MENU part A in it. Decisions are in `rulings.md`, the owner's text is the last section of
`apps-script/README.md`.

| File | What |
| --- | --- |
| `apps-script/SettingsCheck.gs` | Settings and approved reviews, as strict as the build |
| `apps-script/Publish.gs` | Check, Publish, the deploy address, the tab Publish log |
| `apps-script/Live.gs` | Is it live? |
| `apps-script/Restore.gs` | Restore settings |
| `apps-script/Actions.gs` | `site.export` gives the last publish, never the open tab |
| `tests/gs/export-build.test.mjs` | the build's own first step asks the real script; orders against the prices of the live site |
| `tests/gs/`: `settings-check`, `publish`, `live`, `restore` and `publish-kit.mjs` | tests; windows come from `harness.mjs`, the kit makes only the web |

## Patch (`git apply`)

`lld-06.patch`: the row `site.export` in LLD-06 says how the last publish is proven.

## What a build gets

| State | `site.export` | The site |
| --- | --- | --- |
| Nothing published yet | `SERVER`, retryable | committed settings, no reviews, `source: fallback` |
| Published | settings of the last publish (version and hash agree) that is not `Not sent`; reviews approved now | those |
| Published, and the row is gone, copied, changed or not allowed | `SERVER`, not retryable | build stops, site stays |
| Google has a fault three times | `SERVER`, retryable | `main` stops when the live site has settings from the Sheet, or when that cannot be seen; else committed settings |

`PriceList.gs` is unchanged: it reads `SITE_URL/pricing.json` only, never the Sheet's settings. Tests show that customers can go on
ordering after a publish that is not built yet, was refused or got no answer.

## New permission

None. The call to Cloudflare uses `script.external_request`, which is there.

## Before the steps (Suhas)

1. The lead pushes the test script, as a new version of the same deployment.
2. At Cloudflare: Workers & Pages, the shop, Settings, Builds, Deploy Hooks: one for the branch of the test site.
3. In the **test** script: Project Settings, Script Properties: `DEPLOY_HOOK_TEST` with that address. No `DEPLOY_HOOK_PRODUCTION` there.
4. `SITE_URL` is the site which that hook builds; `PREVIEW_API_URL` and `PREVIEW_BUILD_TOKEN` are set at Cloudflare (PB-1).

## Steps on the test Sheet (about 15 minutes, most of it waiting)

| # | Do | Expect |
| --- | --- | --- |
| 1 | Empty **Settings** below row 1, choose **Check** | A window with 8 missing rows, each with what to write |
| 2 | Fill the 8 rows from the README, then **Check** | "No mistakes found" |
| 3 | `giftWrap.fee` to `501`, **Check**. Then format that cell as plain text, type `30`, **Check** | Its row, "from 0 to 500". Then the help with Format, Number, Automatic. Repair it as it says |
| 4 | Add a row `upi.vpa`, **Publish** | Refused, "Nothing was sent to the site". Delete the row |
| 5 | Rename the property `DEPLOY_HOOK_TEST` to `DEPLOY_HOOK_PRODUCTION`, **Publish** | Refused, names that property. Rename it back |
| 6 | **Publish**, then No | No tab **Publish log**, or no new row in it |
| 6b | **Is it live?**, before the first publish | "Nothing was published from this Sheet yet", also when the site was never connected |
| 7 | **Publish**, then Yes. Look at Cloudflare | "Publishing has started for the TEST site". One row `Sent`. **One** new build |
| 8 | **Publish** again at once | Refused, with the time from which it works |
| 9 | **Is it live?** at once | "Not yet", with the time ten minutes after step 7. Not "the Sheet did not answer" |
| 10 | Every minute from the third: **Is it live?** | "Yes" with the time of step 7, the row says `Live`. **Write down the minutes** (LLD-07 says 2 to 4, not measured) |
| 11 | `shipping.standard` to another allowed amount, **do not publish**. At Cloudflare, retry the last build. When it is done, **Is it live?** | "Yes", and "Changed in Settings and not published yet: Delivery charge". The site has the old amount |
| 11b | **Publish**, Yes, and at once an order from the site with its old total | The order is saved. After the build, a new page shows the new amount, and an order from it is saved too |
| 12 | **Restore settings**, `2`, Yes | Old values in **Settings**, the site unchanged. Then **Publish** |
| 12b | In **Publish log** change one amount in `snapshot` of the last row (Google asks whether you are sure: OK), then **Is it live?** | "It cannot be said". At Cloudflare, retry the last build: it stops, the site stays. **Publish** repairs it |
| 13 | **Log** | `publish`, `publish.check`, `publish.live`, `publish.restore` with one word each. No address |
| 14 | Open the test Sheet on a phone, in the Google Sheets app and then in the browser | Is the menu **Tantu Kala** there? We expect no. Write down what you see: the README says "use a computer" |

Look at step 7 in the editor too (Executions): the address must not be in the run's record.

## What the stand-in assumes

Read on Cloudflare's page about deploy hooks (24 Dec): the form of the address, the reply, no second build while one waits. From
memory, not looked up: Google does not write the address of a fetch in the record of a run when the script catches the fault; a
number written in a cell with the format plain text becomes text.

## Not closed

- When the last row of the Publish log is deleted, the build's own message speaks of the Settings tab. The step is **Publish**.
- For up to 15 seconds after a new build an order can still be checked against the old prices (`PriceList.gs`, F-6).
- LAUNCH-CHK: choose **Publish** once on the live Sheet before the first live build, or the site opens without reviews.
- Is it live? cannot see reviews: no page of the site says which ones it has.
- A production hook pasted under the name for the test is only noticed from the reply, after one build of the live site.
- When she sorts Settings in the moment between look and write, another row can get a value. Restore sees it and names the row.
- One rule has no test that fails without it: Restore also stops when only a row of her own changed and all settings are right
  (`checkWritten_`). I found no way to get there.

## For L5-2

- An approved review with a `productSlug` that no product has passes Check and Publish, and the build decides what happens to it. Check
  cannot see the list of products (security review, point 5).

## Later

- A phone number written with the minus sign U+2212 passes the build and the Sheet alike (`holdsPhone` in `scripts/site-export.mjs`).
- A tab for offers and codes with one row each, in place of the JSON text.

## Lesson for the lead

- Concept: a version number says which publish, not what is in it. "Live" is true only when the prices themselves are compared.
- What to check: ask of every "it worked" which other explanation was ruled out.
- Mistakes made: with a time typed by hand, Is it live? could have said "did not arrive in -2880 minutes". No test failed. I found it by
  breaking rules on purpose: 8 of 37 stayed green. Seven got a test, the eighth changes nothing the owner sees.
- Round 2, concept: "use a default when nothing is there" needs a second question: was there something before? Without it a deleted row
  would have put the first prices on the live site.
- Fix round 1, concept: a check that something is there is not a check that it is the same. The row was found by its version and then
  chosen by its time, and both are cells that anybody can type in.
- What to check: for each value that decides money, where the proof is kept, and who can change that place.
- Fix round 2, concept: a window that names a cause must have seen that cause. "The Sheet did not answer" was concluded from the default
  prices, which the site has anyway before the first publish.
- What to check: run each window through the very first use, not only through a shop that already works.
