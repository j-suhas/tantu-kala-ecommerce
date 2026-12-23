# Task brief: L1-4, collections

Rewritten by the lead on 23 Dec from `work/R2/L1-4/brief.md`. This version wins.

- Requirement ID: CAT-8, "Collections = saved tag queries in config. Adding a product never edits collections."
- Role: tk-data (part A), then tk-frontend (part B)   Release: launch   Risk: low   Size: S
- Branches: `task/L1-4-a-data`, then `task/L1-4-b-pages` · PR base: `release/launch`
- Depends on: SEASON-1 (home page), L7-1 (sitemap, structured data)
- Mockups: the type page as built (`src/pages/shop/[type].astro`), `patterns.html`

## Decisions quoted

> D-54, R-4: material pages are collection pages; which materials is still open.
> D-141: ships as a framework, hides when empty, tested with fixtures.

## Lead's ruling

The seed default was "Rakhis, plus one per Type with 3 or more products". Those would be copies of `/shop/rakhis/` and the other type pages, and search engines treat copies as one page. So a collection that matches exactly one type and nothing else is refused by the build, with a message pointing to the type page. Home tiles already show the types (L2-1). The list ships empty until Suhas names a real collection. DEFAULTS row 7.

## Part A (tk-data)

1. `src/config/collections.mjs`: a list using the existing `Collection` type. Ships empty, with a comment showing how to add one.
2. `src/lib/collections.ts`, pure: which visible products match. Values inside one field are "any of"; different fields are "all of". Sold out last.
3. Build check: unique valid slug, title and blurb present, known types and occasions, at least one tag that some product has, and the single-type rule above. A collection with no match is a warning, not an error: the page is not built and nothing links to it, so one sold-out-and-hidden piece cannot stop a release.

## Part B (tk-frontend)

4. `/collections/<slug>/` through `collection()` in `urls.ts`: heading, blurb, cards. Own canonical, breadcrumb, in the sitemap. No JavaScript.
5. Home: collection tiles after the type tiles, only for collections that have a page and a photo.

## Acceptance criteria

- [ ] Empty list: no collection page, link or sitemap entry in `dist/`.
- [ ] With fixture collections, the page lists exactly the matching pieces.
- [ ] A new fixture product with the right tags appears without a config edit.
- [ ] Hidden products never appear. Sold-out ones are last.
- [ ] No sideways scroll at 320 to 1280 px, targets at least 44 px. `design-gates` recorded.
