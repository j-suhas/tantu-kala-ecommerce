# Task brief: F-2, content validation (tags, includes, size class, minimal product)

- Requirement IDs: CAT-1, CAT-4, NFR-6
- Owner role: data (tk-data)
- Branch: `task/F-2-content-validation` (the lead creates it from `release/r1`; you only `git switch` to it)
- Depends on: F-1 (Done, `src/lib/types.ts`)
- Files to create: `src/config/taxonomy.mjs`, `src/lib/content.ts` (pure checks), `scripts/validate-content.mjs` (the build check and audit report), `tests/unit/content.test.ts`
- The lead adds the `package.json` script line `"validate:content": "node scripts/validate-content.mjs"` (out of your scope). Do not edit `package.json`.
- Files NOT to touch: `src/pages/`, `src/components/`, `apps-script/`, `src/data/products.json` (read it; do not change it), `scripts/ci/`
- Read only: `docs/v2/architecture/lld/LLD-03-FILTERS.md` section 6; `LLD-01-ROUTES.md` section 4 (taxonomy slugs); `src/lib/types.ts`; `src/data/products.ts` (how products load)
- Model: agent default (Sonnet)

## Why

A wrong product entry should stop the build, not show up as a broken page. Add a product = one JSON entry
plus images; this check is what makes that safe (hard rule 3).

## Requirements (verbatim from REQUIREMENTS.md)

> **CAT-1**: Products carry at least one Type and 0+ Occasion via prefixed tags (`type:jewelry`, `occasion:diwali`). Build fails if a product has no `type:` tag; no occasion = "Everyday"
> **CAT-4**: Bundles/combos: a product with `includes: [slug…]` shows its contents and links to them. One JSON entry; included products must exist (build check)
> **NFR-6**: Content safety: build-time validation of products, campaigns, collections

## Rules from LLD-03 section 6 (the LLDs win over ARCHITECTURE.md)

**Build fails on:** missing `type:` tag; unknown type or occasion slug (not in `taxonomy.mjs`); duplicate product slug; missing image file; `includes[]` pointing to an unknown slug; a collection query with no match.
**Audit report (warnings only):** product with no occasion tag and no `occasion:any`; occasion or type with fewer than 3 visible products; landing pages overlapping more than 80%; products marked `hidden`; a product whose primary type page would be its only listing.

`taxonomy.mjs` starts with the slugs in LLD-01 section 4: Type `rakhis`, `jewellery`, `home-decor`, `car-decor`, `office-decor`, `gifts-combos`; Occasion `raksha-bandhan`, `ganesh-chaturthi`, `navratri`, `diwali`. These are the approved design's starting slugs; the owner may change the set later, so keep them in this one file only. Slug rules: a-z, 0-9, hyphens, at most 60 characters, unique.

## Lead rulings for this task

1. **Today's data has no type tags** (tagging the 26 existing products is task C-1, owner + data). So the script has two modes: default prints errors as WARNINGS and exits 0 for products that have no `tags` field at all ("legacy product"), and `--strict` fails on them too. Wiring `--strict` into `npm run build` is part of C-1, not this task.
2. "Minimal product" means a product with only the required fields must still validate (a test with the smallest valid product).
3. The audit report is printed and saved to `node_modules/.cache/tantu-kala/content-audit.md`, never into `dist/` (public).
4. Collections and campaigns config files do not exist yet (L1-4). Write `validateCollections` as a pure function with tests on made-up data; the script checks collections only if `src/config/collections.mjs` exists.
5. Size class: validate it against the values `types.ts` defines; if `types.ts` has none, report that as a finding and stop; do not invent values.

## Acceptance criteria

- [ ] Each "build fails on" rule has a test that fails first (on a fixture that breaks the rule) and then passes; the error message names the product slug and the field.
- [ ] A minimal valid product passes; the 26 real products produce a report (warnings) and exit 0 in default mode.
- [ ] `--strict` exits 1 on the real data today (no type tags), and the message says "run task C-1".
- [ ] Every audit-report rule has a test.
- [ ] `src/lib/content.ts` has no file access (pure); the script does the file reading.
- [ ] `npx vitest run` passes; `npm run build` unchanged.

## Out of scope

Tagging products (C-1), campaigns beyond the pure function, any page.
