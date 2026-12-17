# Task brief: RT-1, URL builders, URL registry, redirects generator

- Requirement IDs: SEO-2 (and CAT-2, REQ-1/3 through the builders); design: LLD-01 sections 5 to 8
- Owner role: data (tk-data)
- Branch: `task/RT-1-url-builders`, cut from the F-2 branch (this branch already has F-2's `src/config/taxonomy.mjs`, which the builders read). Merge order into `release/r1`: F-2 first, then RT-1.
- Depends on: F-1 (Done), F-2 (built, on its branch)
- Files to create: `src/lib/urls.ts`, `tests/unit/urls.test.ts`, `src/data/url-registry.json`, `src/config/redirects.mjs`, `scripts/gen-redirects.mjs`, `scripts/check-url-registry.mjs`, `tests/unit/redirects.test.ts`
- The lead wires any `package.json` script. Do not edit `package.json`, pages, components or `public/`. Do not commit a generated `_redirects`.
- Read only: `docs/v2/architecture/lld/LLD-01-ROUTES.md` sections 3 to 8 (the LLDs win over ARCHITECTURE.md); `src/config/taxonomy.mjs`; `src/lib/content.ts` (F-2, for how a product index is read); `work/RT-1/live-sitemap-2026-12-18.txt`
- Model: agent default (Sonnet)

## Why

A link shared on Instagram or WhatsApp must never stop working, and every internal link must come from one place so a later move (new route, Workers) is a change in one file.

## Part A: URL builders (`src/lib/urls.ts`, pure TypeScript, no file access)

Quote of LLD-01 section 7: `home()`, `shop(state?)`, `typePage(type)`, `occasionPage(occasion)`, `comboPage(occasion, type)`, `product(slug)`, `collection(slug)`, `guide(slug)`, `cart()`, `pay(ref)`, `orderStatus(ref?)`, `newReview(ref)`, `absolute(path)` (adds the site URL), plus `parseShopQuery(search)` returning state.

Rules (LLD-01 sections 3 and 5):
- Every path ends with a slash, except files. Routes: `/`, `/shop/`, `/shop/<type>/`, `/occasions/`, `/occasions/<occasion>/`, `/occasions/<occasion>/<type>/`, `/products/<slug>/`, `/collections/<slug>/`, `/guides/<slug>/`, `/cart/`, `/pay/?ref=`, `/order-status/` (optional `?ref=`), `/reviews/new/?ref=`.
- `shop(state)`: one type gives `/shop/<type>/`; one occasion gives `/occasions/<occasion>/`; one of each with a built combo gives the combo page; otherwise `/shop/?type=a,b&occasion=c&sort=price-asc` with values lowercase, de-duplicated and sorted; default sort `featured` is left out. Sort values: `featured`, `price-asc`, `price-desc`, `new`.
- Builders learn which landing pages exist from an index you pass in (a plain object built from the products and taxonomy by an exported `buildSiteIndex(products, taxonomy)`), so the combo rule never links to a page that is not built. A combo page exists only with 3 or more products tagged with both explicitly (`occasion:any` does not count).
- `parseShopQuery(search)` ignores unknown or invalid values and reports them (return `{ state, ignored: string[] }`) so the page can say "Some filters weren't recognised". It never throws.
- Tracking parameters (`utm_*`, `igsh`, `fbclid`) are accepted and ignored by `parseShopQuery`; builders never add them.
- `pay`, `orderStatus` and `newReview` take only an order reference, never a phone number. Reference format: letters, digits and dashes only; anything else throws a clear error (a phone number must not be able to enter a URL).
- `absolute(path, siteUrl)` takes the site URL as a parameter (no import of the config in this file).

## Part B: URL registry and redirects

1. `src/data/url-registry.json`: every URL ever published. Seed it from the live shop's sitemap fetched on 18 Dec 2026 (`work/RT-1/live-sitemap-2026-12-18.txt`: 31 paths). Shape: `{ "version": 1, "seededFrom": "live sitemap 2026-12-18", "urls": [ { "path": "/about/", "since": "v1" }, ... ] }`.
2. `src/config/redirects.mjs`: exports `redirects`, an array of `{ from, to, status }` (status 301 only), empty today, with a comment on the shape and the rule in LLD-01 section 6 (renames and discontinued or hidden products go to the primary type page).
3. `scripts/gen-redirects.mjs`: writes `public/_redirects` from the config (Cloudflare format: `from to status`), refuses duplicates, refuses a rule whose `from` equals its `to`, refuses chains (a `to` that is itself a `from`), refuses `from` or `to` without a leading slash. A `--check` flag prints what it would write and exits 1 if the committed file differs (the file itself is generated at build and is not committed; `--check` with no file is fine and says so).
4. `scripts/check-url-registry.mjs`: for every registry URL, it must be a page the site builds (a `dist/<path>/index.html` or `dist/<file>`; the script takes the folder as an argument and defaults to `dist`) or the `from` of a redirect. Exit 1 and list each missing URL otherwise. If the folder does not exist, say "run npm run build first" and exit 2.

## Lead rulings

1. **The `_redirects` versus trailing-slash precedence spike is NOT part of this task.** It needs `wrangler dev`, which is not installed here, and installing it is a new dependency. The lead records it as "not verified; test on the preview deploy" in the release UAT. Do not try to install anything.
2. The product pages' URLs stay exactly as they are (`/products/<slug>/`, trailing slash).
3. `/cart/` stays in the registry (it was published). It becomes `noindex` and leaves the sitemap in a later page task, not here.
4. No page links are changed here. The "no internal link written by hand" CI grep is a later task once pages use the builders.

## Acceptance criteria

- [ ] Each builder has a test. `shop(parseShopQuery(x))` round-trips: the same state and a normalised URL (order, case, duplicates). State to URL picks the clean landing URL whenever one exists and never a combo page that is not built (LLD-01 section 8, items 3 and 4).
- [ ] `parseShopQuery` on junk (`?type=<script>`, `?sort=zzz`, a 5000-character value, repeated keys) never throws and reports what it ignored.
- [ ] `pay("0123456789")` style input (a phone number) and `pay("a b")` throw; `pay("TK-1812-E607")` works.
- [ ] The registry has all 31 live paths and no duplicates; every one of them is covered by the real build (run `npm run build` once and `node scripts/check-url-registry.mjs`, expect exit 0).
- [ ] `gen-redirects` tests: the four refusal rules, the happy path, the output format.
- [ ] `npx vitest run` passes. `npm run build` unchanged.

## Out of scope

Pages, sitemap, canonical tags (SEO tasks), the precedence spike, any `package.json` change.
