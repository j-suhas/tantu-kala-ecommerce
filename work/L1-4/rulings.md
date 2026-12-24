# Rulings, L1-4 part A (tk-data, 24 Dec)

Each: what. Why. Cost if wrong.

1. `occasions` in a query takes only pieces tagged with that occasion, not `occasion:any`; `any` is refused as a value. Why: same as combo pages; a festival collection would otherwise fill up with everyday pieces. Cost: a collection shows fewer pieces than expected; one line in `matchesCollection`.
2. A tag in `tags` that no product has: error when none of the listed tags is in use, warning when only some are. Why: brief asks for "at least one tag that some product has". Cost: a misspelled second tag narrows the page, with a notice only.
3. An empty query, an empty list in a field, and `type:`/`occasion:` written among `tags` are errors. Why: the first two widen silently, the third gets round the single-type rule. Cost: none found.
4. One page needs one visible piece, not three as in LLD-01 line 57 and LLD-03 line 99, and no match is a warning, not the failure of LLD-03 section 6. Why: the brief wins. Cost: thin pages; the LLD text is out of date (docs task).
5. The export is `COLLECTIONS`, like the other config files. `validateCollections` in `content.ts` is removed, its tests replaced. Why: two checks would disagree. Cost: none; only the content check called it.
6. Lead, after the review: only one type alone is refused. Any collection that shows exactly the pieces of a type page, a festival page, the whole shop or an earlier collection gives a warning. Why: that catches every copy, also by tag, and a new product can never stop a release. Cost: a copy can go live if the warning is not read.
