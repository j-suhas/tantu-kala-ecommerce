# Handoff: DZ-2c (tk-design)

Files changed: `docs/design/mockups/catalog-nav.html` (shop listing; name kept), `about.html`, `contact.html`, `404.html`, `patterns.html` (header and breadcrumb fix, new section "Filter bar, sort and empty results"). Built by `work/DZ-2c/gen.mjs`; measured by `work/DZ-2c/measure.mjs`. Nothing under `src/` touched. Proposals until the owner approves.

## Measured (Chromium, all four pages)
| Width | Horizontal scroll | Taps under 44 px | Text under 12 px | Broken images |
| --- | --- | --- | --- | --- |
| 320 | none | 0 | 0 | 0 of 26 (shop), 0 of 1 (about) |
| 360 | none | 0 | 0 | same |
| 412 | none | 0 | 0 | same |
| 768 | none | 0 | 0 | same |
| 200% text, 320 and 360 | none | not measured | not applicable | not applicable |

Header at 200% text, 360 px: logo whole, no overlap, buttons on a second row (129 px; at 320: 121 px). Screenshot: `work/DZ-2c/catalog-nav-360-200pct-top.png` (same for the other pages: `about-`, `contact-`, `404-360-200pct-top.png`). `prose-lint`: 0 errors, 0 warnings on all five files.

## `[OWNER]` markers (8 in total: shop 3, about 5, contact 0, 404 0)
| Page | Marker | Why |
| --- | --- | --- |
| Shop | approve the three labels Home decor, Car decor, Office decor | `taxonomy.mjs` comment: placeholders until the owner approves |
| Shop | show the 10% price cut on cards, or not (D-09) | catalog has `discountPercent` 10 on some pieces; cards show the catalog price |
| Shop | which pieces are good for every occasion? | no piece has the any-occasion tag, so "Also good for" is empty |
| About | who makes the pieces | no founder or team fact exists in the files |
| About | a real photo of a piece being made | `public/images` has product photos only |
| About | what you make in macramé | no macramé text or product exists |
| About | what you make with pipe cleaner | same |
| About | how long a piece takes to make and reach the buyer (IN-35) | D-114: no day count until the owner gives one |

## Where each fact comes from
- Shop: 26 pieces, 25 available, 1 sold out (last, no price: the catalog has none): `src/data/products.json`. Counts (Rakhis 26, Jewellery 6, Gifts & combos 3, all else 0) computed from its tags. Types and occasions: `src/config/taxonomy.mjs`. Rules: `LLD-03-FILTERS.md` sections 3 and 4.
- About: "the art of thread", cotton yarn and hook start, small batches, no two alike, soft cotton, colour and finish: `src/pages/about.astro`. Three crafts, made to order, Delhi and Pune, order steps, India Post Speed Post as default courier: `docs/truth/PRODUCT.md` (D-12, D-13, D-60, rule 5). Custom order sentence: product page, D-04.
- Contact: WhatsApp 918999282304, Instagram, Facebook link, email: `src/config/site.mjs` (the phone is shown as "+91 89992 82304", spacing only). "Delivery only, no shop": `docs/truth/PRODUCT.md`. "You do not need to message us first": `src/pages/contact.astro`. No response-time line: config has none.
- 404: no facts; three links.

## Left out on purpose
A response-time line on Contact, "deliver across India" (no file says it), any day count, any founder or year.

## Hook blocks
None. One command of mine used a `>` redirect (`measure.mjs ... > /dev/null`) and ran without a block. I did not rely on it.

## For the build (frontend agent)
- Header must wrap (`flex-wrap: wrap`, no `overflow: hidden` on the logo). Breadcrumb slash is an `::after` on every item but the last.
- Chips are `<a>`; selected has `aria-current="true"`; a zero-count chip stays a link to the reason line. Sort is a native select; the island applies it.
- Footer group "Say hello" is part of the same grid as the other groups.

## Lesson for the lead
A mockup is checked twice: once for the layout and once for the words inside it. The prose-lint only failed because six product descriptions in the catalog carry words our own voice rules ban, and the first draft copied them straight into the picture descriptions (alt text). When a design takes text from data, lint the data's text too, and ask the owner to reword those six descriptions at the source.
