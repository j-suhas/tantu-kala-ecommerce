# Owner operations — Suhas's side of the shop (owner: tk-test-data)

Mission: what the owner does every week still works and is hard to get wrong.

- Add a product = one JSON entry + image file(s): add a new product with only required fields,
  build, see it on the catalog, product page, filters, sitemap. Then a product with every field.
- Edit price/discount/stock in data: the site, `/pricing.json` and the server re-check agree.
- Mark sold out / back in stock; remove a product (old URL → redirect or honest 404).
- Sheet work: owner changes a status, sorts or filters the sheet, adds a column at the end —
  orders and claim-paid must keep working (header lookups, not fixed positions, where the code
  allows).
- Publish/build steps described in LLD-07 that exist in this change: run them; check the error
  messages make sense to a non-developer.
- Every owner-facing message (email subject, sheet status, build error) is plain and specific.
