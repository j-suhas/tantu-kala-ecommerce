# Repairs from the final review, areas 3 and 4 (`task/FIX-review-content`, tk-data)

Table of findings: `work/release-launch/FINAL-REVIEW.md`. Tests first, each red before the repair. A commit after each group.

1. **3.1** The build writes `_redirects` from `src/config/redirects.mjs`, and the built site holds it. `check:urls` and `check:seo` count a redirect only if it stands in `dist/_redirects`.
2. **3.2** `check:urls` also knows the product and landing addresses of the base branch, or an equally safe way that needs nobody to remember it. The registry gets the addresses that this release adds. A closed page is not in it. Where git has no base (a build at Cloudflare), the check says that it looked at the list only.
3. **3.3** Names that look like a price or a discount and are not known stop the build, and the message says which field to use. Other unknown names keep their warning.
4. **3.4** An empty `shortDescription`, or one that two visible products share, stops in the product check, with the names of the products and what to write. The guide's table and its "still goes through" sentence as a patch.
5. **3.7** A test of the switch pairs: the status page is not open while the old checkout is.

At the end: build, then every `check:*` and vitest side by side, `test:uat` alone.

Approved: lead, 25 Dec 2026
