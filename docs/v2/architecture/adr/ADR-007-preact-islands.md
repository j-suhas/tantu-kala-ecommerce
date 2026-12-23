# ADR-007: Preact for the interactive islands

- Status: **Proposed** (versions and limits). Preact itself is already decided: D-27 (9 Oct), D-61
  (12 Oct) and D-111 (Suhas, 18 Dec: "Preact is approved ... ADR-007 records versions, size and
  rollback"). Drafted by tk-architect, 18 Dec 2026. Registry facts below were read with `npm view`
  on 18 Dec 2026.

## Context

A few parts of the site need to remember things while the customer uses them: the filter bar on
listing pages, the add-to-cart box with personalisation fields, and later the checkout. LLD-02
section 4 calls these islands. Everything else on the site ships no framework JavaScript.

D-27 chose Preact (TSX) for islands with state and plain TypeScript for tiny ones. Nothing is
installed yet. `scripts/ci/check-deps.mjs` fails any pull request that adds a dependency not on its
approved list, and `SECURITY.md` T9 asks for an ADR per new dependency. This ADR is that record. The
first two islands, `FilterBar` (L1-1) and `AddToCart` (L1-2), need it.

What the repo uses today (read from `package.json` and `package-lock.json`):

| Package | `package.json` | Lockfile resolves |
| --- | --- | --- |
| `astro` | `^4.16.18` | 4.16.19 |
| `vite` (comes with Astro) | not listed | 5.4.21 |
| `@babel/core` (comes with Astro) | not listed | 7.29.7 |
| Node | `engines: ">=26"` | n/a |

`npm view astro dist-tags` shows Astro 4.16.19 under the `legacy` tag; `latest` is 7.5.2. This ADR
does not upgrade Astro.

## Decision

Install exactly these two packages as runtime `dependencies`, pinned to exact versions like
`@astrojs/sitemap` already is:

| Package | Version | License | `dist.unpackedSize` | Published |
| --- | --- | --- | --- | --- |
| `preact` | **10.29.8** | MIT | 1,561,257 bytes | 1 Aug 2026 |
| `@astrojs/preact` | **3.5.4** | MIT | 19,211 bytes | 21 Nov 2024 |

`dist.unpackedSize` is the size of the whole package on disk after install (every build format,
type files and source maps). It is not what a phone downloads. The browser bundle is measured in
the first island PR (see Test plan).

### Why this pair

None of the `@astrojs/preact` versions read here list `astro` as a peer dependency, so the match
has to come from the Vite version each one is built for:

| `@astrojs/preact` | Needs Vite | Peer `preact` | `engines.node` | Fits Astro 4.16 (Vite 5)? |
| --- | --- | --- | --- | --- |
| 3.5.4 (last 3.x) | `^5.4.10` | `^10.6.5` | `^18.17.1 \|\| ^20.3.0 \|\| >=21.0.0` | **Yes** |
| 4.0.0 | `^6.0.1` | `^10.6.5` | `^18.17.1 \|\| ^20.3.0 \|\| >=22.0.0` | No |
| 5.1.5 | `^7.3.2` | `^10.6.5` | `>=22.12.0` | No |
| 6.1.7 (`latest`) | via `@preact/preset-vite ^2.10.6` | `^10.6.5 \|\| ^11.0.0` | `>=22.23.4` | No |

- `astro@4.16.18` depends on `vite ^5.4.11`; `@astrojs/preact@3.5.4` depends on `vite ^5.4.10`. Both
  resolve to the one Vite 5 copy already in the lockfile.
- `@astrojs/preact@4.0.0` was published on 3 Dec 2024 at 10:57:52, two seconds before
  `astro@5.0.0` (10:57:54), and both depend on `vite ^6.0.1`. So 4.x is the Astro 5 line.
  Inference, not tested: with Astro 4 it would pull a second Vite and not work.
- `npm view ... deprecated` returned nothing for `@astrojs/preact@3.5.4` and `preact@10.29.8`.
- Node 26 satisfies `>=21.0.0`.

Why Preact 10.29.8 and not the `latest` 11.3.0: `@astrojs/preact@3.5.4` pulls in
`@preact/signals ^1.3.0`, which resolves to 1.3.4 with peer `preact: "10.x"`. Preact 11 would break
that peer. 10.29.8 is the newest 10.x on the registry.

The rest of what `@astrojs/preact@3.5.4` brings in, and how each fits:

| Its dependency | Resolves to (read) | Peer needs | Already in lockfile? |
| --- | --- | --- | --- |
| `@preact/preset-vite` | 2.8.2 (exact) | `vite 2.x-5.x`, `@babel/core 7.x` | vite 5.4.21, @babel/core 7.29.7: yes |
| `@preact/signals` | `^1.3.0`, newest 1.3.4 | `preact 10.x` | no |
| `preact-render-to-string` | `^6.5.11`, newest 6.8.4 | `preact >=10` | no |
| Babel JSX plugins (3) | `^7.25.9` / `^1.0.2` | none read | no |

Their own nested packages (for example `@prefresh/vite`, `@preact/signals-core`) were not
measured. Most of this tree runs only at build time; only Preact and the island code reach the
browser.

### Where Preact may be used

- Islands are the files in `src/islands/` and nowhere else (LLD-02 section 2). Only they get a
  `client:*` directive.
- Hydration per island, copied from LLD-02 section 4:

  | Island | Directive | Page |
  | --- | --- | --- |
  | `FilterBar` | `client:idle` | `/shop/`, type, occasion, combo, collection pages |
  | `AddToCart` | `client:visible` | product page |
  | `RequestForm` | `client:visible` | `/custom-order/`, `/bulk-order/` |
  | `CheckoutApp` | `client:load` | `/cart/` |
  | `StatusLookup` | `client:load` | `/order-status/` |
  | `PayPage` | `client:load` | `/pay/` |
  | `ReviewForm` | `client:load` | `/reviews/new/` (R4) |

- The `ui/` pieces (Button, Chip, Price and so on) may be written in Preact TSX (D-61 C-1), but
  pages render them with no directive, so they become plain HTML and ship no JavaScript.
- `components/` never import from `islands/`; an island never imports another island; islands
  share state only through the cart store (`lib/cart.ts`, the `tk:cart` event).
- Tiny scripts (cart badge, countdown, share, first-touch, the card "Add" buttons) stay plain
  TypeScript, as D-27 says.
- No `preact/compat`: keep the integration's default, so no React package can sneak in.
- Budget: NFR-1 sets about 15 KB gzipped of island JS per page unless the PR justifies more.

## Options considered

- **(A) Preact through `@astrojs/preact` (chosen, D-27/D-61/D-111).** Components with state, the
  same TSX style for static `ui/` pieces and islands, and Astro handles loading.
- **(B) Plain TypeScript for every island, the v1 pattern.** No new package. v1's checkout is
  written this way: `src/scripts/checkout.ts` is 911 lines (counted with `wc -l`). That works
  for one page, but filters, personalisation fields and a five-step checkout would each need their
  own hand-written DOM updates, and the `ui/` pieces could not be shared between static pages and
  islands.
- **(C) A heavier framework (React, Vue, Svelte).** Same island model, but a bigger browser
  runtime for no need we have. Sizes not measured here.

The honest cost of A: one more browser runtime, loaded once on pages that have an island, plus a
build-time tree of Babel and Vite plugins that must be kept up to date. Pages without an island pay
nothing, because Astro only adds the island loader where a directive is used. The exact gzipped
size Preact adds to a page is not known yet; it is the first number the L1-1 PR must report against
the NFR-1 budget. If it is over budget, option B is still open for that island.

## Consequences

- ₹0 recurring cost (rule 2). The cost is upkeep: two more Dependabot streams, and the
  `@astrojs/preact` major version must move with every Astro major (3.x for Astro 4, 4.x for
  Astro 5, and so on).
- `@astrojs/preact@3.5.4` has had no release since 21 Nov 2024 because the Astro 4 line is in
  maintenance. Fixes come only after an Astro upgrade, which is a separate decision.
- "Zero JavaScript" means no framework code. Every page already ships Astro's small prefetch
  script, because `astro.config.mjs` sets `prefetch: { prefetchAll: true }`; this ADR does not
  change that.
- Moving to Cloudflare Workers + D1 later (A4) does not touch this: Preact runs in the browser and
  at build time only.
- Files that change on the install branch:
  - `package.json` and `package-lock.json`: two new `dependencies`.
  - `astro.config.mjs`: `import preact from '@astrojs/preact';` and `preact()` added to
    `integrations`.
  - `tsconfig.json`: `"jsx": "react-jsx"` and `"jsxImportSource": "preact"` under
    `compilerOptions`. Assumption: these are the settings Astro's Preact guide gives. They were not
    read from the package here (`npm view @astrojs/preact@3.5.4 readme` returned nothing), so the
    build in step 5 below confirms them.
  - `scripts/ci/check-deps.mjs`: add `'@astrojs/preact'` to `APPROVED`. Today the list has
    `preact` but not the integration, so `check:deps` would fail without this.

### Install commands (the lead or Suhas runs them once, on the first branch that needs Preact)

```sh
# 1. on the first island branch (L1-1), working tree clean
npm install --save-exact preact@10.29.8 @astrojs/preact@3.5.4
# 2. confirm one Vite, one Preact, no peer errors
npm ls vite preact @preact/signals @astrojs/preact
# 3. edit astro.config.mjs, tsconfig.json and check-deps.mjs as listed above
# 4. confirm the lockfile installs cleanly from scratch
npm ci
# 5. build and the existing checks
npm run build
npm run check:deps -- origin/v2
npm test
```

Do not run `npx astro add preact` or an unpinned `npm install preact @astrojs/preact`. Unpinned,
the registry's `latest` tags give `preact@11.3.0` and `@astrojs/preact@6.1.7`, neither of which fits
Astro 4 (see the tables above).

### Rollback

1. Preferred: `git revert` the install commit, then `npm ci` and `npm run build`.
2. By hand: `npm uninstall preact @astrojs/preact`; remove the `preact()` line and its import from
   `astro.config.mjs`; remove the two JSX lines from `tsconfig.json`; rewrite or delete any file in
   `src/islands/` (option B); then `npm ci` and `npm run build`. The `APPROVED` entry may stay.

## Test plan

The first island (`FilterBar`, L1-1) ships with a Vitest test of its filter logic in `src/lib/`
and reports its gzipped JS size; then this command, run after `npm run build`, must print nothing,
which proves a page without an island has no island loader:

```sh
grep -l "<astro-island" dist/about/index.html dist/shipping-returns/index.html
```

`src/pages/about.astro` and `src/pages/shipping-returns.astro` exist today, and with
`build.format: 'directory'` they build to the paths above. Assumption: neither gets an island. If
one does, the L1-1 PR names another island-free page.

## Revisit

When Astro is upgraded (move `@astrojs/preact` to the matching major), or if the L1-1 size
measurement breaks the NFR-1 budget.
