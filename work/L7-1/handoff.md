# L7-1 step 1 handoff (tk-data, 23 Dec)

## Branch
`task/L7-1-a-data`, one commit, new files only. It was NOT cut from `release/launch`: the worktree
started at 3322fdb (four unmerged R2-TESTISO commits, one `release/launch` commit behind).
Cherry-pick the single L7-1 commit onto `release/launch`; do not merge the branch.

Hook refusals in this run:
1. `git switch -c task/L7-1-a-data release/launch`: "worker agents stay on their own task branch;
   the lead combines release branches". Branch was created from HEAD instead (see above).
2. A command writing these notes: "reading or writing .env files is forbidden". The note only named
   two environment files in a check result; no such file was opened. Names removed.

## Built
`src/lib/seo-jsonld.ts`, `tests/unit/seo-jsonld.test.ts` (25 tests). No page imports it yet.

## How tk-frontend calls it
```ts
productLd(product, { siteUrl: SITE.url, brand: SITE.name, currency: SITE.currency, image: productOgImage(product) })
breadcrumbLd({ siteUrl: SITE.url, crumbs, path: productPath(product.slug) })  // crumbs as the page builds them
organizationLd({ siteUrl: SITE.url, name: SITE.name, description: SITE.description, sameAs: [SITE.instagram, SITE.facebook] })
itemListLd({ siteUrl: SITE.url, items: list.map((p) => ({ name: p.name, path: productPath(p.slug) })) })  // null when empty
jsonLdText(data)  // replaces the JSON.stringify(...).replace(...) in Seo.astro
```
`productPath` is `product` from `src/lib/urls`. Filter a `null` out of the `jsonLd` array.

## Differences from today's hand-built JSON-LD
No field is dropped for a priced product.
- A product without a price has no `offers` (today: price 0, OutOfStock). One product in the data is
  like that (`pastel-flower-rakhi-blue`), so step 4 tests must not expect an offer on every page.
  Google's Rich Results Test will probably not accept a Product with no offer, review or rating
  (not checked).
- `made_to_order` changes from PreOrder to InStock (no product has that status today).
- Organization `url` now ends in `/`, like the canonical.

## Availability: needs the lead's eye
Google's documented list (page dated 2026-09-08) has no made-to-order value. I used InStock; see
`rulings.md`.

## Verification (run in this worktree; `src/` is the same as on `release/launch`)
```
npx vitest run            Test Files  25 passed (25)   Tests  413 passed (413)
npm test                  exit 0; vitest as above; node tests 66, pass 56, fail 0, todo 10
npm run build             exit 0; 40 page(s) built
check:scope               check-scope OK: no owner-only paths changed.
check:deps                check-deps OK: no unapproved new dependencies.
check:pii                 check-pii OK: no personal data or secrets in tracked files. (2 report-only lines, known files)
check:seo                 seo-lint: 39 pages, 0 errors, 1 warnings (title length, moti-bracelet-rakhi-terracotta)
check:urls                URL registry OK: 31 URLs, all built or redirected.
check:csp                 check-csp OK: every inline script on 40 pages is covered by the CSP.
check:content             Content check passed.
check:ui                  exit 0; Score 6.4/10, 33 findings, none naming seo-jsonld
tsc --noEmit (filtered)   no error in the two new files
```
Not checked: `astro check` (`@astrojs/check` is not installed); Playwright (no page changed);
Rich Results Test (needs a public URL); brutal-test and `verify.md` (lead / tk-qa).

## Lesson for the lead
- Concept: check what a worktree was actually cut from (`git rev-parse HEAD release/launch`) before
  building on it.
- Check: the hook also refuses a release branch used only as the start point of a new task branch,
  so a worker cannot fix a wrong base. Cut the worktree from the release tip when spawning, or
  change the rule (owner only).
- Mistake: my first test file had a type error that Vitest and the build both passed; only `tsc`
  showed it. Nothing in the standard checks type-checks tests or `lib/`.

# L7-1 steps 2 to 4 handoff (tk-frontend, 23 Dec)

Branch `task/L7-1-b-pages`, cut from release/launch plus the step 1 commit (8ab89e6).

## Built
- Pages use `seo-jsonld.ts`: Product and breadcrumb (product), Organization (home), ItemList (shop, type,
  occasion), breadcrumb (type, occasion; new).
- Product pages: `og:type` product, `og:price:amount` and `currency` from `payablePrice`, price first in the
  share description. A piece without a price gets none of these.
- `site.ts`: `tk_entry` gains `source`, `medium`, `campaign`, `content`; all values cleaned, 80 characters.
- `tests/unit/built-seo.test.ts` (10 tests, skips without `dist/`).
- `work/L7-1/l7-1-seo.spec.mjs`: **lead, move to `e2e/`** (outside my scope; no relative imports).

## For the lead: cart noindex (not done)
LLD-01 3.2: `/cart/` is `noindex` and never in the sitemap. Today it is indexable and listed. Both changes
must land in one commit (either alone: the first fails `check:seo`, the second too). Not run.
1. `src/pages/cart.astro`, on `<StoreLayout`: add `robots="noindex, nofollow"`, and add
   `robots?: string;` to the Props of `src/layouts/StoreLayout.astro`.
2. `astro.config.mjs`: replace `sitemap()` with
   `sitemap({ filter: (page) => new URL(page).pathname !== '/cart/' })`.

## Availability source
https://developers.google.com/search/docs/appearance/structured-data/merchant-listing, "Last updated
2026-09-08 UTC", as read in step 1 (not re-read here). No made-to-order value: InStock.

## Verification
```
npm run build      40 page(s) built; csp-hashes: 1 distinct inline script hash (as before)
npx vitest run     Test Files 26 passed (26), Tests 423 passed (423)
check:scope        OK: no owner-only paths changed
check:deps         OK: no unapproved new dependencies
check:pii          OK (2 report-only lines, known files)
check:seo          39 pages, 0 errors, 1 warnings (title length, moti-bracelet-rakhi-terracotta)
check:urls         OK: 31 URLs
check:csp          OK: every inline script on 40 pages is covered
check:content      Content check passed
check:ui           exit 0; Score 6.4/10, 33 findings (same numbers as step 1)

playwright, l7-1-seo.spec.mjs, android-small + iphone     10 passed (38.5s)
playwright, core-order, android-small + iphone             2 passed (46.2s)

measured on dist/: html pages 40 | distinct preview images 27, all 1200x630 |
sitemap addresses 39 = built pages except 404.html 39
```
Against the unchanged build the new tests failed first: 4 of 10 build tests and 3 of 5 browser tests.

Nothing visible changed (build before vs after, 40 pages):
```
files before 155 after 155
only before / only after: 4 _astro/hoisted.*.js each (the script bundle that holds the capture)
changed non-HTML []
differ after removing JSON-LD, og/twitter meta and the script file name: 0
body differs: 0
changed/added share tags: og:type 26, og:description 25, og:price:amount 25,
  og:price:currency 25, twitter:description 25
```
The spec ran through a temporary config in `work/L7-1/` (deleted, not committed). `TK_UAT_SLOT=12` is
capped to 9 by `playwright.config.mjs`, so these runs used slot 9's ports (4411/8877).

## Not verified
WhatsApp and Instagram previews and the Rich Results Test (need a public address). No screenshots: no
visible change. `astro check` (not installed). Brutal-test and `verify.md` (lead / tk-qa).

## Later
- A new product needs `npm run optimize` for `public/og/<slug>.jpg`; `built-seo.test.ts` now fails if
  it is missing (only when `dist/` exists). ADD-CONTENT.md should say so.
- WhatsApp may keep an old preview, so an old price, after a price change (not checked).

## Lesson for the lead
- Concept: a link preview draws only title, description and image. A price tag no app shows passes a
  tag check and still fails the requirement.
- Check: paste a product link into WhatsApp on the preview address and look for the ₹ price.
- Mistake: the browser-test slot I was given (12) is silently capped to 9; hand out slots 1 to 9.
