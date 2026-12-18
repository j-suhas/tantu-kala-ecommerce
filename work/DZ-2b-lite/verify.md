# Verify: DZ-2b-lite (18 Dec 2026)

Checks: builder measured both mockups at 320, 360, 412 and 768 px (no sideways scroll, tap targets at least 43.5 px, no broken image). One look tester (D-112: a design file task, no code) re-measured 320 and 412, computed contrast on every text run (0 failures), compared names and prices with `src/data/products.json` and searched for the banned phrases. Report: `work/DZ-2b-lite/tests/look.md`.

Result: 0 Blocker, 0 Major, 7 Minor, 4 Nit.

Lead ruling on the open point: the brief's "no text under 16 px" was stricter than every governing rule. The rule is body text and inputs 16 px or more, labels 12 px or more (MOBILE-UX-STANDARD section 3, D-90, the Floor gate). The four runs that are body sentences (the "final total" line, the "Made to order" and "Sold out" status, the gallery hint, the home tile caption) go to 16 px in the page builds.

Carried into the page tasks (tickets L1-2 and L8-1): one-image gallery case, no static "Photo 1 of 2", header at 200% text (fix belongs in the patterns sheet), breadcrumb orphan slash at 360 px, hero side gutter at 768 px and up, a real photo for the making story, and the three collection tiles need photos that do not exist yet (jewellery and decor).

Result: PASS
