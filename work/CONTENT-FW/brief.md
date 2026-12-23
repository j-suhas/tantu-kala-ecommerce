# Task brief: CONTENT-FW, owner content guide and plain-English content errors

- Requirements: C-3, NFR-6, CAT-1, CAT-4, CAT-5, CAT-8, CMP-1; D-141
- Role: tk-data (errors), then tk-docs (guide)   Release: launch   Risk: low   Size: M
- Branches: `task/CONTENT-FW-errors`, `task/CONTENT-FW-guide` · PR base: `release/launch`

> D-141: combos, sets, collections, festivals, seasons and personalisation ship as data-driven frameworks that a non-technical person fills by editing product data; they hide when empty, are tested with fixtures, and are documented in `docs/v2/guides/ADD-CONTENT.md`. Agents add no real products or sets (D-133).

## Part 1: errors (tk-data)
Every mistake a non-technical person can make in `products.json` gives a message that names the
product, says what is wrong and says what to write instead. Example: "Combo `diwali-set` includes
`abc`, which is not a product. Check the spelling against the `slug` of the piece."
- [ ] A broken JSON file (missing comma, extra comma, curly quotes) gives the line number and a plain hint, not a stack trace.
- [ ] Unknown field names are reported with the nearest known name ("`shortDescripton`: did you mean `shortDescription`?").
- [ ] `personalisation`, `includes`, `pieces`, `discountPercent`, `stock`, `leadTimeDays`, `status` each have a check and a test. `personalisation`: unique ids, `text` or `choice`, a choice has 2 or more options, text has a length limit of at most 60.
- [ ] A combo that includes a hidden or sold-out piece is a warning that says what the customer will see.
- [ ] The current `products.json` still passes with no change.

## Part 2: guide (tk-docs)
`docs/v2/guides/ADD-CONTENT.md` for someone who does not code: a product, photos (sizes, names),
a combo, a personalised piece, collections, a festival, a season. One table per kind of entry
(field, needed or optional, what to write, example), one example to copy, and how to check it.
Sections for features not merged yet carry the line "Arrives with <task ID>"; that task fills them in.
- [ ] Every example is run through the real check, in a test, so the guide cannot go stale.

## Not to touch
`src/data/products.json`, `public/images/products/`, `src/lib/types.ts`.

## Added 23 Dec, from the F-5 testers

- A typing slip that breaks the JSON, such as `20%` without quotes, stops the build with a raw `SyntaxError`. Say which product it is near and what to write, in the same plain style as the other messages.
- The last line of a failed check is only "Content check FAILED: 1 error(s)." and the reason is far above it, over the tag warnings. Print errors last, after the warnings.
- F-5 already checks `price` and `discountPercent` in `src/lib/content.ts`. Extend it, do not repeat it.
