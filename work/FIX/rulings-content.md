# Rulings: final review, areas 3 and 4 (findings 3.1, 3.2, 3.3, 3.4, 3.7)

## Apply with the branch

`guide.patch`, `seo-lint.patch` and `lld-01.patch`. Without `guide.patch` one test is red on purpose
(`guide-examples`: the four examples of the guide share one `shortDescription`).

## Rulings to confirm

- Ruling (3.1): `scripts/build-site.mjs` runs `gen-redirects.mjs` before Astro; `package.json` is not changed. Why: the build's step list is pinned by a test, and this needs no patch. Cost if wrong: one step moves.
- Ruling (3.2): "published" is the list in `url-registry.json` plus the products and lists of `origin/main`, `origin/v2` and the pull request's base (`GITHUB_BASE_REF`, set by GitHub; the CI file is unchanged). Why: nobody has to remember anything. Cost if wrong: a product that was merged into a release and removed before launch turns the check red, and needs a redirect (none is owed, the address was never live).
- Ruling (3.2): the eight landing addresses of this release are added to the registry as `r2`. Cost if wrong: a page renamed before launch needs its line taken out again.
- Ruling (3.3): names with "price", "discount" or "mrp" in them, the words offer, sale, percent, deal, cost, amount, rupees, rs, and a name ending in "off" stop the check. Why: a warning leaves the piece at full price. Cost if wrong: a harmless note such as `costPrice` must be deleted (it would be public in the repository anyway).
- Ruling (3.4): replaces the CONTENT-FW ruling "empty or missing `shortDescription` warns". Why: its premise was wrong, the SEO check already failed such a build. A hidden product is left alone (it has no page). `description` still only warns.
- Ruling (3.7): allowed pairs are a closed status page with any `ordering`, or an open one with `whatsapp` or `site`. Cost if wrong: `whatsapp` orders are only found if the shop writes them into the sheet.

## Not checked

- 3.4 was not rebuilt end to end: the hook refuses an edit of a product file outside the repository. Checked by reading `[slug].astro`, `Seo.astro` (an empty text is not replaced by the default) and the lint's own tests.
- The URL check on GitHub itself (refs after `fetch-depth: 0`); a change pushed without a pull request is not checked by CI.
- A redirect's target is not checked to be a built page.
- The `_redirects` precedence on a Cloudflare preview (as before, in the release checklist).
