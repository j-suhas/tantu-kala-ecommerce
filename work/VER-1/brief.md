# VER-1: full verification of release R1 (ticket #53)

Release R1 preview storefront (v2.0.0): home, shop and filters, product pages, cart restyle with the existing order flow, about, contact, 404, header, footer, fonts and colours, the FIX-1 order intake and Apps Script fixes, the photo clean-up. Under test: `release/r1` at the commit the lead gives each tester.

Out of R1 on purpose (do not report as findings): checkout redesign, policy pages other than the old Shipping & Returns page, collections, seasons, the [OWNER] home markers, the delivery line wording, jewellery and decor tiles (hidden), two-filter pages without JavaScript (R2). Waivers already on record are in `work/CART-R/verify.md`, `work/F-3/rulings.md` and the "not done" lines of ticket #67.

Rules: skill `brutal-test` (core charter, your angle's charters, two seeded wildcard rounds with `node .claude/skills/brutal-test/pick.mjs --seed VER-1 --tester <name>`). Evidence or no finding. Every Blocker or Major gets a failing test in `e2e/` or `tests/` (node:test files for Node go in `tests/uat/`, never directly in `tests/`). Never edit feature code. Severity as in the skill. Use only the fake phone 9000000001 and no email-shaped text.
Pass rule for the release: 0 Blocker and 0 Major open (fixed or waived on the record by the lead). Minor and Nit are listed, not blocking.
