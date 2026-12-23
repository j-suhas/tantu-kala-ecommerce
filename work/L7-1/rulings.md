# L7-1 rulings (step 1, tk-data)

Format: Ruling: what — why — cost if wrong.

- Ruling: an orderable piece (`available`, `made_to_order`) says `https://schema.org/InStock` — Google's merchant-listing page (developers.google.com/search/docs/appearance/structured-data/merchant-listing, "Last updated 2026-09-08 UTC", read 23 Dec) lists BackOrder, Discontinued, InStock, InStoreOnly, LimitedAvailability, OnlineOnly, OutOfStock, PreOrder, PreSale, SoldOut; no MadeToOrder. InStock is what the 25 priced pieces print today and they can be ordered now. `PreOrder` and `BackOrder` both say something the pages don't — cost if wrong: Google shows "In stock" for a piece that is made after ordering; change one constant (`ORDERABLE`).
- Ruling: sold out says `OutOfStock`, not `SoldOut` — both are on Google's list, the page offers "Notify me", and it is today's value — cost: one constant.
- Ruling: an unlisted status is not orderable — same fail-closed rule as `normalize` in `src/data/products.ts` — cost: none today.
- Ruling: `itemListLd` returns `null` for an empty list — no empty block on a page with nothing to show — cost: the caller filters it out.
- Ruling: the offer URL is built from the slug with `urls.product` — one route definition — cost: a bad slug stops the build (content check already refuses one).
- Ruling: task branch created from the worktree's HEAD, not from `release/launch` — the guard hook refused `git switch -c task/L7-1-a-data release/launch`, and HEAD carried unmerged R2-TESTISO commits; no hash or rebase used to get round it — cost: the lead cherry-picks the one commit.

## Steps 2 to 4 (tk-frontend)

- Ruling: on a priced product page the price also leads `og:description` and `twitter:description` ("₹288. ..."); the `<title>`, meta description and page are unchanged — RCH-3 asks for the price in the WhatsApp and Instagram preview, and to our knowledge those previews do not draw `og:price:*` (not checked on a phone) — cost if wrong: remove one line in `Seo.astro`.
- Ruling: a sold-out piece that has a price keeps the price tags — the page shows its price too — cost: one condition.
- Ruling: every `tk_entry` value is cleaned to ASCII letters, digits, space `. _ - /`, cut to 80, including `ref`, `utm` (the joined string too) and `landing`; keys and the `source/medium/campaign` shape of `utm` are unchanged — the lead's correction says each value — cost: a Hindi or Marathi campaign name would be stored empty.
- Ruling: `ref` stores the referrer's `hostname`, not `host` — `:` is not an allowed character, so a port would fuse into the name — cost: the port is lost.
- Ruling: shop, type and occasion pages list their pieces in `ItemList` in card order (main group, then "Also good for") — it matches what the visitor sees — cost: one expression per page.
- Ruling: `/cart/` is left indexable and in the sitemap in this commit (LLD-01 3.2 says `noindex`) — the tag without the sitemap filter in `astro.config.mjs` fails `check:seo`, and that file is outside my scope — cost: the cart stays in the sitemap until the handoff's change lands.
