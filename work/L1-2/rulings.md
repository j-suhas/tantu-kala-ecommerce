# Rulings: L1-2

- Ruling: spec lives in work/L1-2/ not e2e/ -- the guard hook blocks tk-frontend writing in e2e/ -- lead moves it (one path edit) if e2e/ is wanted.
- Ruling: custom-order button links to /contact/ and the tweak link to /cart/ (order note) -- no request page exists yet -- cost: change two hrefs when the custom-order page ships.
- Ruling: no `[OWNER]` markers shown (owner has not asked for them in preview, D-114); size, weight, "no metal" not shown.
- Ruling: Share button and the mobile sticky Add bar dropped -- the approved mockup has neither (sticky bar covers fields when the keyboard opens) -- cost: re-add if owner wants share.
- Ruling: "Made to order" without day count; delivery text hidden when sold out -- D-114 and "delivery wording from config only".
- Ruling: combo shows only "A set of N pieces" -- the catalog has a `pieces` count but no contents list or links (CAT-4 contents needs data).
- Ruling: extra photos read from an optional `images` array in products.json (raw import in the page) -- the typed loader drops unknown fields and src/data is out of scope.
