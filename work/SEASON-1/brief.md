# Task brief: SEASON-1, one value switches the season

Rewritten by the lead on 23 Dec from `work/R2/SEASON-1/brief.md`. This version wins.

- Requirement IDs: CMP-1 to CMP-3 (data-driven festivals)
- Role: tk-data (part A), then tk-frontend (part B)   Release: launch   Risk: medium (home page and shop order)   Size: M
- Branches: `task/SEASON-1-a-data`, then `task/SEASON-1-b-pages` · PR base: `release/launch`
- Depends on: L2-1 (campaigns, home tiles). Not at the same time as L1-4 or any task that changes `ProductCard.astro` or the home page.
- Mockups: `homepage.html`, `shop-listing.html` if present, `patterns.html`

## Decisions quoted

> D-120: Rakhi is the season customers land on until another is picked; changing it must take one change in a data file.
> D-50: sold-out products stay visible, last.
> D-133, D-141: no product text, images or lists change; frameworks are tested with fixtures.

## Part A: data and logic (tk-data)

1. `src/config/seasons.mjs`: `activeSeason` (an occasion slug from `taxonomy.mjs`, today `raksha-bandhan`) and an optional list of home page choices per season: hero product, hero alt text, featured products. The Rakhi entry holds exactly what `src/pages/index.astro` has today.
2. `src/lib/season.ts`, pure: a product is `in-season` when it has `occasion:<active>`, `year-round` when it has `occasion:any` or no occasion tag, otherwise `out-of-season`. Sort order: in season, year-round, out of season; sold out last inside the whole list; otherwise the order in the data.
3. Home choices for a season without an entry: the first four orderable in-season pieces with a photo, then year-round ones. The hero is the first of them, with the product name as alt text.
4. Build check with plain messages: unknown season, a hero or featured product that does not exist or is hidden.

## Part B: pages (tk-frontend)

5. The home hero, featured grid and tiles follow the season. If a season has no piece at all, show everyday pieces. If there are none of those either, leave the featured section out. Never an empty grid.
6. `/shop/` uses the part A order for "Featured". Price and newest sorting stay as they are. The browser filter script and the built page must give the same order.
7. Out-of-season note on the card and product page: "Made for Raksha Bandhan" (the occasion's own label). It informs; the piece can still be ordered.

## Acceptance criteria

- [ ] With today's value, the home page and shop list the same pieces in the same order as before, compared against the build of `release/launch`.
- [ ] Changing only `activeSeason` in a test build changes home and shop order, and Rakhi-only pieces get the note.
- [ ] A season with no products still gives a complete home page.
- [ ] Each invalid entry fails the build and says what to write.
- [ ] No JavaScript added. No sideways scroll at 320 to 1280 px, targets at least 44 px. `design-gates` and mockup parity recorded.
- [ ] `src/data/products.json` and `src/lib/types.ts` are unchanged.

## Threats

None of its own. Text from config is escaped by Astro; no `set:html`.
