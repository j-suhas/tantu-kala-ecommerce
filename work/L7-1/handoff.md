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
