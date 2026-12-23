# CONTENT-FW rulings (tk-data)

- Ruling: a field name close to a known one stops the build; any other unknown name only warns. Why: a slip such as `discountPercnt` changes a price silently, an extra note field does not. Cost if wrong: an owner's own field close to a known name stops a build.
- Ruling: a space around a name warns. Why: one current product has it and the file must pass unchanged. Cost if wrong: a stray space reaches the page.
- Ruling: empty or missing `shortDescription` / `description` warns; non-text stops. Cost if wrong: a bare product page is published.
- Ruling: personalisation limits follow LLD-05 §4a: at most 5 fields, id a slug of at most 40, choice at most 60, `maxLength` optional (20) and at most 60. Cost if wrong: a field the order service refuses, or a build stopped too early.
- Ruling: a combo whose `pieces` differs from the sum of its parts warns. Why: ARCHITECTURE §3.1 says it is the sum; it only feeds the order sheet. Cost if wrong: wrong piece counts in OrderItems.
- Ruling: `leadTimeDays` is 1 to 365, `stock` is null or 0 and up, `addedOn` is a real YYYY-MM-DD date. Cost if wrong: a build stopped for a value the owner meant.
- Ruling: the broken-file reader is its own module, `src/lib/content-json.ts`. Why: it reads text, `content.ts` reads products. A key written twice stops the build, because JSON silently keeps the last.
- Ruling (fix round 1): `null` on an optional product field is left out. Checked readers (`products.ts`, `catalog.ts`, `[slug].astro`, `pricing.ts`): each tests the type or uses `??`. `shortDescription` is required, so `null` there still stops. `options` and `maxLength` inside personalisation keep their checks, as the order service that reads them is not built.
- Ruling (fix round 1): a set's `pieces` warns only when below the number of slugs' pieces, since two identical pieces list one slug.
- Ruling (fix round 2): a message names a fix only when the cause is certain; otherwise it says what is there ("the brackets do not match here"). Why: an owner does what the message says, and a wrong fix can drop a product. Cost if wrong: a vaguer message than needed.
- Ruling (fix round 2): `npm run optimize` never deletes a listed file, also when the product has no slug or `images` is typed as text. Cost if wrong: an extra picture stays in the folder.
