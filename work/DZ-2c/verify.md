# Verify: DZ-2c redrawn shop, about, contact and 404 mockups (18 Dec 2026)

Tier (D-112): a design file task with no code, one look tester (`work/DZ-2c/tests/look.md`).

The builder measured at 320, 360, 412, 768 and with doubled text. The look tester re-measured 320 and 412 and read 360 and 768: horizontal scroll, tap targets, text sizes, broken images, header at 200% text, the eight `[OWNER]` markers and prose-lint all held. Computed contrast has no failure (lowest 4.68:1, the dimmed chips). All 26 shop names, prices and images match `src/data/products.json`; chip counts match the tags (26, 6, 3, 26); About and Contact hold no invented fact.

Result of the look test: 0 Blocker, 0 Major, 7 Minor, 7 Nit.

Lead ruling on the shared parts (header, menu, footer): the built components `SiteHeader.astro` and `SiteFooter.astro` are the reference. The mockups only guide page bodies; the page tasks use `StoreLayout`, so header, menu and footer come from the build, never from a mockup. The old header and breadcrumb left in `homepage.html` and `product-detail.html` are not redrawn.

Carried into the page tasks (L1-1b and L8-1): the shop page markup must not copy the sample states (duplicate ids `ft`, `fo`, `sort`; no jump from h1 to h3; no button that removes a filter and gives 0 pieces); Contact and 404 align to the page column at 768 px; About wording stays inside its sources ("one knot at a time" is not true for every craft; no "made after payment"); alt text uses no hype words (see CONTENT-2, ticket 66); no menu or footer link to a type with no pieces or an unapproved label ("Home decor" has 0 pieces today). Three unapproved type labels and the four occasion labels stay `[OWNER]` markers.

Result: PASS
