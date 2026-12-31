# CONTENT-FW part 1: handoff (tk-data)

Branch `task/CONTENT-FW-errors`. New: `src/lib/content-json.ts`, `scripts/image-plan.mjs`,
`tests/unit/content-messages.test.ts`, `tests/unit/image-plan.test.ts`.
Changed: `src/lib/content.ts`, `scripts/validate-content.mjs`, `scripts/optimize-images.mjs`,
`tests/unit/content-build.test.ts`, `tests/unit/content.test.ts`.
Exported signatures are unchanged. No shared type changed. No new dependency.

## Verified (run in this worktree after `npm ci`)
Final run (after fix round 3): `npm run build` OK; `npx vitest run` 45 files, 1846 passed;
`npm run test:uat` 88 pass, 0 fail, 12 todo; `check:scope deps pii seo urls csp content ui` OK.

## The one finding in the current catalogue
`triple-shankh-blossom-rakhi-pink` has a space at the end of its name. It is a **warning**, not an
error, so the file passes unchanged. The owner can delete the space (product text is owner-only).

## Every mistake and its message (for the guide)
"stops" fails the build; "warns" is listed in the report and the build goes on.
The examples use a made-up piece `blue-rakhi`. Collection messages are unchanged.

| Mistake | Build | Message |
|---|---|---|
| File is not a list | stops | `products.json: the file must be a list: it starts with [ and ends with ], with one { ... } for each product` |
| Entry is not a product | stops | `entry 1: each product must be written between { and }, found null` |
| Misspelt field name | stops | `blue-rakhi: shortDescripton: is not a field name; did you mean "shortDescription"?` |
| Misspelt field name when the right one is there too | stops | `blue-rakhi: imags: is not a field name, and "image" is already there; check which field you meant before changing it` |
| Field the shop does not read | warns | `blue-rakhi: colour: the shop does not read this field, so it changes nothing; remove it` |
| No slug | stops | `entry 1 ("Blue rakhi"): slug: missing; write a short web name in small letters, numbers and hyphens, such as "blue-flower-rakhi"` |
| Slug with capitals or spaces | stops | `"Blue Rakhi ": slug: must be small letters, numbers and hyphens, at most 60 characters; write "blue-rakhi"` |
| Same slug twice | stops | `blue-rakhi: slug: two products use it ("Blue rakhi" and "Red rakhi"); give the newer one a different slug, or delete it only if it is the same piece pasted twice` |
| No name | stops | `blue-rakhi: name: missing; write the name customers will read, in quotes` |
| Space around a name | warns | `blue-rakhi: name: "Blue rakhi " has a space at the start or end; write "Blue rakhi"` |
| Price is text or 0 | stops | `blue-rakhi: price: "149" must be a whole number of rupees above 0, such as 149, or null when the price is not set yet` |
| Discount with % or quotes | stops | `blue-rakhi: discountPercent: "20%" must be a whole number from 1 to 99, such as 10, without quotes or a % sign; for no discount write 0 or leave it out` |
| Unknown status | stops | `blue-rakhi: status: "soldout" is not a known status; write "available", "made-to-order", "sold-out" or "hidden"` |
| No status | stops | `blue-rakhi: status: missing; write "available", "made-to-order", "sold-out" or "hidden"` |
| Unknown size class | stops | `blue-rakhi: shippingClass: "huge" is not one of standard, large` |
| Picture missing | stops | `blue-rakhi: image: file "red.jpg" not found in public/images/products/ (names are case-sensitive); put the original photo in image-masters/ under that name and run "npm run optimize"` |
| Picture missing, name not ending .jpg | stops | `blue-rakhi: image: file "red.png" not found in public/images/products/ (names are case-sensitive); put the original photo in image-masters/ under that name and run "npm run optimize", then write "red.jpg" here` |
| Picture copied in by hand, no .webp | stops | `blue-rakhi: image: "blue-rakhi.webp" is missing beside "blue-rakhi.jpg", so the site would show a broken picture; put the original photo in image-masters/ under that name and run "npm run optimize"` |
| Picture name with wrong capitals or spaces | stops | `blue-rakhi: image: file "Blue-Rakhi.JPG" not found in public/images/products/ (names are case-sensitive); write "blue-rakhi.jpg"` |
| No picture name | stops | `blue-rakhi: image: needs a file name in quotes, such as "blue-rakhi.jpg"` |
| Picture name with a folder | stops | `blue-rakhi: image: "a/blue-rakhi.jpg" must be a plain file name, without any folder` |
| `images` not a list | stops | `blue-rakhi: images: must be a list of file names, such as ["side.jpg", "back.jpg"]` |
| `size` not text | stops | `blue-rakhi: size: must be text in quotes, such as "4 cm wide"` |
| Description not text | stops | `blue-rakhi: description: must be text in quotes` |
| Description empty | warns | `blue-rakhi: description: empty, so the page shows no text there; write one or two sentences` |
| Tags not a list | stops | `blue-rakhi: tags: must be a list of tags, such as ["type:rakhis"]` |
| Tag not text | stops | `blue-rakhi: tags: 5 is not text; write each tag in quotes, such as "type:rakhis"` |
| Tag written `Type:` | stops | `blue-rakhi: tags: "Type:rakhis" is not a valid tag; did you mean "type:rakhis"?` |
| No type tag | stops | `blue-rakhi: tags: needs at least one type: tag; add the one that fits: "type:rakhis", "type:jewellery", "type:home-decor", "type:car-decor", "type:office-decor", "type:gifts-combos"` |
| Misspelt type | stops | `blue-rakhi: tags: unknown type "type:rakhi"; did you mean "type:rakhis"?` |
| Unknown type | stops | `blue-rakhi: tags: unknown type "type:toys"; use one of "type:rakhis", "type:jewellery", "type:home-decor", "type:car-decor", "type:office-decor", "type:gifts-combos"` |
| Misspelt occasion | stops | `blue-rakhi: tags: unknown occasion "occasion:diwalli"; did you mean "occasion:diwali"?` |
| Unknown occasion | stops | `blue-rakhi: tags: unknown occasion "occasion:eid"; use one of "occasion:raksha-bandhan", "occasion:ganesh-chaturthi", "occasion:navratri", "occasion:diwali", "occasion:any"` |
| `stock` wrong | stops | `blue-rakhi: stock: "5" must be a whole number without quotes, such as 5, or null when you do not count it` |
| `leadTimeDays` wrong | stops | `blue-rakhi: leadTimeDays: "1 week" must be a whole number of days from 1 to 365, such as 7, without quotes; or leave it out` |
| `pieces` wrong | stops | `blue-rakhi: pieces: "2" must be a whole number of 1 or more without quotes, such as 2; for a single piece leave it out` |
| `addedOn` wrong | stops | `blue-rakhi: addedOn: "1/12/2026" must be a real date written year-month-day in quotes, such as "2026-12-01"` |
| `includes` not a list | stops | `diwali-set: includes: must be a list of slugs, such as ["first-piece", "second-piece"]` |
| Unknown piece in a set | stops | `diwali-set: includes: "abc" is not a product; check the spelling against the "slug" of the piece` |
| Misspelt piece in a set | stops | `diwali-set: includes: "blue-rakh" is not a product; did you mean "blue-rakhi"? Check that it is the piece you want` |
| A whole product inside includes | stops | `diwali-set: includes: {"slug":"blue-rakhi"} is not a slug; write only the slug in quotes, such as "blue-rakhi"` |
| Piece listed twice | stops | `diwali-set: includes: "blue-rakhi" is listed twice; list it once` |
| Set includes itself | stops | `diwali-set: includes: a product cannot include itself; remove "diwali-set" from the list` |
| Sets include each other | stops | `diwali-set: includes: cycle diwali-set -> b -> diwali-set; a set cannot contain itself, so take one of these out of "includes"` |
| Hidden or sold-out piece in a set | warns | `diwali-set: includes: "blue-rakhi" is hidden, but customers still see "diwali-set" on sale; mark the set "sold-out"; take the piece out of "includes" only if the set is now sold without it, and check the price` |
| Set piece count wrong | warns | `diwali-set: pieces: the set includes at least 2 pieces but says 1; write "pieces": 2, or more if it has two of one piece` |
| `personalisation` not a list | stops | `blue-rakhi: personalisation: must be a list of fields between [ and ]` |
| Field not in braces | stops | `blue-rakhi: personalisation: field 1 must be written between { and }` |
| More than 5 fields | stops | `blue-rakhi: personalisation: has 6 fields; keep at most 5` |
| Field with no good id | stops | `blue-rakhi: personalisation: field 1 needs an "id" in small letters, numbers and hyphens (at most 40), such as "initials"` |
| Same id twice | stops | `blue-rakhi: personalisation: two fields use the id "initials"; give each its own` |
| Field with no label | stops | `blue-rakhi: personalisation: field "initials" needs a "label", the question the customer reads, such as "Initials"` |
| Misspelt name inside a field | stops | `blue-rakhi: personalisation: field "initials": "maxlength" is not a field name; use "id", "label", "type", "options" or "maxLength"` |
| Wrong type | stops | `blue-rakhi: personalisation: field "initials": "type" must be "text" or "choice"` |
| Choice with fewer than 2 options | stops | `blue-rakhi: personalisation: field "colour" needs "options" with 2 or more different choices, such as ["Red", "Blue"]` |
| Choice longer than 60 | stops | `blue-rakhi: personalisation: field "colour": each choice must be at most 60 characters` |
| Text limit over 60 | stops | `blue-rakhi: personalisation: field "initials": "maxLength" must be a whole number from 1 to 60 without quotes, or leave it out for 20` |
| Options on a text field | stops | `blue-rakhi: personalisation: field "initials" is "text", so remove "options", or write "type": "choice"` |
| `%` or `₹` on a number | stops | `products.json, line 4, in product "blue-rakhi": write only the number, without quotes, % or ₹` |
| Comma inside a number | stops | `products.json, line 4, in product "blue-rakhi": a number is written without commas: 1000, not 1,000` |
| Text without quotes | stops | `products.json, line 4, in product "blue-rakhi": text needs straight double quotes around it: "available"` |
| Curly quotes | stops | `products.json, line 4, in product "blue-rakhi": curly quotes (“ ”) do not work; type straight quotes (")` |
| Single quotes | stops | `products.json, line 4, in product "blue-rakhi": use double quotes ("), not single quotes` |
| Field name without quotes | stops | `products.json, line 4, in product "blue-rakhi": put straight double quotes around the field name: "status"` |
| Closing quote missing | stops | `products.json, line 4, in product "blue-rakhi": a closing double quote (") is missing on this line; text must stay on one line` |
| Comma after the last entry | stops | `products.json, line 4, in product "blue-rakhi": remove the comma after the last entry, before }` |
| Comment | stops | `products.json, line 4, in product "blue-rakhi": notes and comments are not allowed in this file; remove the note (to hide a product, write "status": "hidden")` |
| Quote inside text | stops | `products.json, line 4, in product "blue-rakhi": a comma is missing, or there is a " inside the text (write it as \")` |
| Colon missing | stops | `products.json, line 4, in product "blue-rakhi": a colon (:) is missing after "price"` |
| Value missing | stops | `products.json, line 4, in product "blue-rakhi": a value is missing` |
| Field written twice | stops | `products.json, line 4, in product "blue-rakhi": "price" is written twice; keep one` |
| A list written twice (`images`, `includes`, `tags`, `personalisation`, `options`) | stops | `products.json, line 4, in product "blue-rakhi": "tags" is written twice; join them into one list` |
| Comma missing between lines | stops | `products.json, line 4, in product "blue-rakhi": a comma is missing at the end of this line` |
| Two commas | stops | `products.json, line 4, in product "blue-rakhi": there are two commas in a row; remove one` |
| Number starting with 0 | stops | `products.json, line 4, in product "blue-rakhi": a number cannot start with 0; write it without the 0 in front` |
| Invisible space | stops | `products.json, line 4, in product "blue-rakhi": there is an invisible space here; delete it, and type a normal space if one is needed` |
| Backslash in text | stops | `products.json, line 4, in product "blue-rakhi": a \ inside the text must be written \\` |
| Tab in text | stops | `products.json, line 4, in product "blue-rakhi": there is a tab inside the text; use a space` |
| Missing ] | stops | `products.json, line 1, in product "a": a ] is missing before this }` |
| Brackets that do not match (cause not certain) | stops | `products.json, line 2, in product "a": the brackets do not match here; compare with another product that works` |
| One `{` too many | stops | `products.json, line 2, in product "a": there is a { too many here; remove it` |
| A list without its `[` | stops | `products.json, line 2, in product "a": "y" stands alone here: a field needs a colon (:) and a value, and a list needs [ before its first word` |
| Two products run together | stops | `products.json, line 2, in product "a": "slug" is written twice in one product; if two products have run together, put }, { between them, if not, keep one` |
| A `:` inside a list | stops | `products.json, line 1, in product "a": "type" is followed by a : inside a list; compare with another product that works` |
| Two numbers for one field | stops | `products.json, line 2, in product "a": there is a number here with no field name; a field takes one number` |
| A `/` that is not a note | stops | `products.json, line 2, in product "a": a / does not belong here` |
| Product pasted after the closing `]` | stops | `products.json, line 2: there are products after the ] that ends the list; do not delete them: move them above the closing ], or remove the ] that comes too early` |
| No `[` before the first product | stops | `products.json, line 1: the list of products must start with [ before the first one and end with ] after the last` |
| Product pasted without its { | stops | `products.json, line 3, in product "b": a { is missing before "slug"` |
| The }, between two products deleted | stops | `products.json, line 4, in product "a": a } (and a comma) is missing before this {` |
| Extra } between products | stops | `products.json, line 1, in product "a": there is a } too many here; remove it` |
| Comma before the first product | stops | `products.json, line 1: there is a comma with nothing before it; remove it` |
| Empty file | stops | `products.json, line 1: the file is empty` |
| File ends early | stops | `products.json, line 2: the file ends too early, so its end is missing; check that no product was lost, then close it with } and ]` |
| Text after the list | stops | `products.json, line 1: there is extra text after the end of the list; remove it` |
| Saved with a byte-order mark | stops | `products.json, line 1: the file starts with an invisible mark; save it as "UTF-8", not "UTF-8 with BOM"` |

An optional field written as `null` counts as left out: `images`, `includes`, `pieces`, `personalisation`,
`discountPercent`, `stock`, `leadTimeDays`, `shippingClass`, `size`, `addedOn`, `description`.
Required fields (and `shortDescription`) still stop on `null`; `price: null` means not set yet.

## Photos, in this order (main photo and gallery)
1. Master photo: put the original in `image-masters/<name>.<ext>` (JPG, PNG, WebP; not HEIC). This folder
   stays on the owner's computer and is not committed. Do not copy photos into `public/` by hand.
2. In the product, write `"<name>.jpg"` as `image` (main photo) or add it to `images` (gallery), for
   example `"images": ["blue-rakhi-side.jpg"]`.
3. Optimize: `npm run optimize`. It writes `public/images/products/<name>.jpg` and `<name>.webp`. Only
   `image` also makes the share picture `public/og/<slug>.jpg`. This run deletes nothing.
4. Check: `npm run check:content`.

Removing old pictures (optional): a normal run lists the pictures no product uses.
`npm run optimize -- --prune` deletes them, and deletes nothing while the product file has a mistake.
A picture named by any text in the product file is kept. Read the list before pruning: with a misspelt
photo name, the real photo shows up as unused.

## Later
- The warning for a hidden or sold-out piece in a set says customers still see the set on sale. That is
  true of the pages today. F-6 will make the order script refuse such an order; recheck the wording then.
- `/pricing.json` does not send `includes`, `pieces` or `personalisation` yet (LLD-05 §9a). Not this task.
- F-6: `/pricing.json` must treat a `null` optional field as left out (default `standard`, `[]`, 1).
- Campaign checks are not connected: the lead does that in `scripts/validate-content.mjs`.

## Lesson for the lead
- Concept: a check that rejects bad data also has to say what good data looks like, and it should be
  tested with the sentence the owner reads, not only with "it failed".
- What to check: add a slip to a copy of `products.json`, run `npm run check:content`, read the last line.
- Mistakes made: I skipped `npm ci`, so the first run borrowed the parent checkout's packages and one
  UAT test failed for that reason alone. I also called `python3`, which hung until I stopped it.
