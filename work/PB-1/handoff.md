# Handoff: PB-1 (steps 1 to 3 and 5 to 7; step 4 in part)

Step 4 waits for L2-1 part B, which is not in `release/launch` yet. Until it is done, **pulled settings and
reviews reach no page**: `src/data/site-data.ts` exists and is tested, but `/pricing.json` still reads the
committed settings, and `/build.json` does not exist.

## What is left in step 4

`src/pages` and `src/components` are outside the write scope of tk-data (`.claude/hooks/policy.mjs`), so the
lead or tk-frontend must apply these.

1. `src/pages/pricing.json.ts`: import `{ settings } from '../data/site-data'` instead of `SETTINGS`, and write `settings,`.
2. `src/components/CutoffBanner.astro` (L2-1 part B): the same import instead of `SETTINGS`.
3. New file `src/pages/build.json.ts`:

```ts
import type { APIRoute } from 'astro';
import { products } from '../data/products';
import { settingsVersion, source } from '../data/site-data';

/** Which build is online (LLD-07 section 3). `source` says whether the Sheet was read (R-49). */
export const GET: APIRoute = () =>
  new Response(
    JSON.stringify({
      buildId: import.meta.env.PUBLIC_BUILD_ID || 'dev',
      builtAt: new Date().toISOString(),
      gitSha: import.meta.env.PUBLIC_GIT_SHA || '',
      settingsVersion,
      source,
      productCount: products.length,
    }),
    { headers: { 'content-type': 'application/json' } },
  );
```

`PUBLIC_GIT_SHA` is one more line in `siteEnv` of `scripts/build-site.mjs` (mine). Tests to add then:
`/pricing.json` and `/build.json` show the same ID, and settings of the Sheet arrive in `/pricing.json`.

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

Found by running `tests/fixtures/settings-cases.json` through the `.gs` code in a sandbox (16 of 61 refused cases):

- names it does not know, in every group, in an offer and in a code; also `upi.*` and a revenue target. It
  leaves them out of the export, so they never arrive, but it does not tell the owner;
- offers not in order, and a bigger order that gets less off;
- a label with `<` or `>`, a line break, a hidden character or a space at the end (it cleans the last three);
- a code of 51 to 99 percent; a last day before the first day.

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

## What LLD-07 should now say

- Section 3: one file, `site-data.json`, not two; the steps are pull, content check, `build-site`, CSP hashes, CSP check, `check-dist`. "Any failure stops the build" is no longer true for a Sheet that does not answer. `/build.json` has `source`.
- Section 4: percent 1 to 50 for codes too; offers lowest minimum first, never falling; `quoteAboveQty` at most 1,000.
- Section 6: `PREVIEW_API_URL` and `PREVIEW_BUILD_TOKEN`.

## Later

- On a preview without an address the **old** cart saves nothing but still shows its UPI step (`src/lib/order.ts:97` only skips the saving). "WhatsApp only" is true for the new cart alone. The lead should decide whether the old cart needs it before it goes.
- Two `npm run uat` runs in one folder, one of them with sample data, share the generated file.
