# Handoff: PB-1

Everything is built. The three edits under `src/pages` and `src/components` came as a patch, because the write scope of
tk-data does not hold those folders. The lead applied it on 24 Dec.

## Lines for L3-1 part B

Read on `task/L3-1-b-pages`: `src/components/checkout/CheckoutPage.astro:6` and
`src/components/policy/amounts.ts:2` import `SETTINGS`. Both should import `{ settings }` from
`src/data/site-data`. Only build-time code may do that: in a browser script it would send every review along.

## For the guide (ADD-CONTENT.md)

> The Settings tab of the Google Sheet holds the delivery charge, the free-delivery limit, the gift-wrap fee,
> the bulk limits, the offers and the codes. A change there reaches the site only after a new build. If a
> value is not allowed, the build stops, says which one, and the site stays as it was.
>
> Anyone can read your codes. They are in a public file of the site, also before their first day. Give a code
> a last day and a minimum, and do not use one for a discount that only one person may have.

## For PB-2: what the Google side allows and the build refuses

Found by running `tests/fixtures/settings-cases.json` through the `.gs` code in a sandbox (21 of 67 refused cases):

- names it does not know, in every group, in an offer and in a code; also `upi.*` and a revenue target. It
  leaves them out of the export, so they never arrive, but it does not tell the owner;
- offers not in order, and a bigger order that gets less off;
- a label with `<` or `>`, a line break, a hidden character or a space at the end (it cleans the last three);
- a code of 51 to 99 percent; a last day before the first day.
- a free-delivery limit from ₹1 up to the delivery charge (0, never free, stays allowed);
- a label with a damaged sign (U+FFFD, half an emoji) or a joiner between Latin letters.

Its rule for phone numbers and emails in reviews (`looksPersonal_`) also needs: joiners (U+200C, U+200D) and
other invisible signs taken out first, all dashes counted as separators, and the wide @ (U+FF20) read as @.
Until then such a review stops the build, with a message that names it.

It is nowhere stricter than the build on these cases.

## What Suhas sets at Cloudflare

Workers & Pages > the shop > Settings > Build > Build variables and secrets. No values here on purpose.

| Name | What | Without it |
| --- | --- | --- |
| `BUILD_TOKEN` (secret) | The same as `BUILD_TOKEN` in the Script Properties of the live script | Live site uses the committed settings, no reviews |
| `PREVIEW_API_URL` | Web app address of the **test** script | Previews cannot save orders |
| `PREVIEW_BUILD_TOKEN` (secret) | The same as `BUILD_TOKEN` in the test script; another value than the live one | Previews use the committed settings |

The build command there must be `npm run build`. `SITE_DATA_FIXTURE`, `PUBLIC_API_URL` and
`PUBLIC_ORDER_WEBHOOK_URL` must not be set there.

## For LAUNCH-CHK: the right script in the right place

A build cannot know which Sheet an address belongs to (B8). By hand, once before launch and after every new
deployment of a script:

1. **Which address goes where.** Live Sheet > Extensions > Apps Script > Deploy > Manage deployments: its web
   app address belongs in the committed production settings, for both carts. The same place in the **test**
   Sheet: that address belongs in `PREVIEW_API_URL` at Cloudflare. Never a second deployment of the live script:
   it has its own address, so the build cannot tell.
2. **Two different tokens.** `BUILD_TOKEN` differs between the two scripts. Then a wrong pair stops the build.
3. **How Suhas checks it.** Open `/build.json` on the live site and on the preview: `source` must be `sheet`.
   With two different tokens this shows that each site reads its own script.
4. Place one order on the preview link: it must appear in the test Sheet and not in the live one. After launch
   place one on the live site: it must appear in the live Sheet and not in the test one. Cancel it there.

## What LLD-07 should now say

- Section 3: one file, `site-data.json`, not two; the steps are pull, content check, `build-site`, CSP hashes, CSP check, `check-dist`. "Any failure stops the build" is no longer true for a Sheet that does not answer. `/build.json` has `source`.
- Section 4: percent 1 to 50 for codes too; `freeAbove` 0 or more than `standard`; offers lowest minimum first, never falling; `quoteAboveQty` at most 1,000.
- Section 6: `PREVIEW_API_URL` and `PREVIEW_BUILD_TOKEN`.

## Later

- On a preview without an address the **old** cart saves nothing but still shows its UPI step (`src/lib/order.ts:97` only skips the saving). "WhatsApp only" is true for the new cart alone. The lead should decide whether the old cart needs it before it goes.
- Two `npm run uat` runs in one folder, one of them with sample data, share the generated file.
