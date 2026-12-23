# Search intent map (SEO-A)

23 Dec 2026 · input for SEO-B · covers SEO-1, 2, 3, 6, 11 · nothing here promises a ranking.

## 1. How pieces were counted

Source: `src/data/products.json`, read by eye and with line searches. A piece counts when it is not
`hidden` and carries the tag itself. Sold-out pieces count (they stay visible, D-50). `occasion:any`
does not count towards the 3 (assumption, SEO-B to keep; no piece has it today).

26 visible pieces (25 orderable, 1 sold out). `type:rakhis` 26, `type:jewellery` 6 (all six are
Moti bracelet rakhis), `type:gifts-combos` 3 (all three are rakhi sets). `occasion:raksha-bandhan` 26.
Home, car and office decor: 0. Ganesh Chaturthi, Navratri, Diwali: 0.
Tags `evil-eye` 5, `shankh` 4.

**Qualify now: 4 type and occasion pages.** `/shop/rakhis/`, `/shop/jewellery/`,
`/shop/gifts-combos/`, `/occasions/raksha-bandhan/`. Two collections would also qualify once L1-4
exists. **Hidden: 3** built occasion pages (Ganesh Chaturthi, Navratri, Diwali). The three decor
type pages are not built.

## 2. Where the phrasing comes from

Four searches with the agent's web search tool (US only), 23 Dec 2026. They show words sellers use.
They say nothing about search volume, or about what an Indian phone user sees.

| Phrase | Seen on |
| --- | --- |
| crochet rakhi | [Zwende](https://www.zwende.com/collections/crochet-rakhis), [iTokri](https://itokri.com/collections/handmade-crochet-work-rakhi) |
| Bhaiya Bhabhi rakhi, set of 2, lumba | [Zwende](https://www.zwende.com/products/handmade-crochet-red-flower-bhaiya-bhabhi-rakhi-with-roli-chawal-set-of-2), [Pernia's](https://www.perniaspopupshop.com/rakhi/bhaiya-bhabhi-rakhi) |
| set of 2 rakhis | [Pernia's](https://www.perniaspopupshop.com/rakhi/set-of-2-rakhis) |
| evil eye rakhi | [India Handmade](https://www.indiahandmade.com/evil-eye-rakhi.html) |

The one search for shankh and Warkari tilak rakhis showed neither. Demand for them is unknown.
Every other example search below is an assumption, to be checked against Search Console.

## 3. Map

| Intent | Example searches | Page | 3+ today? |
| --- | --- | --- | --- |
| Brand | tantu kala, tantukala rakhi | `/`, `/about/` | n/a |
| Browse the range | tantu kala shop, handmade gifts online | `/shop/` | yes (26) |
| Rakhi by craft | crochet rakhi, handmade crochet rakhi online | `/shop/rakhis/` | yes (26) |
| Festival | rakhi for Raksha Bandhan online, rakhi for brother, crochet rakhi bhai ke liye | `/occasions/raksha-bandhan/` | yes (26) |
| Bracelet style | moti bracelet rakhi, crochet bracelet rakhi | `/shop/jewellery/` | yes (6) |
| Sets | Bhaiya Bhabhi rakhi set, rakhi set of 2 | `/shop/gifts-combos/` | yes (3) |
| Motif | evil eye rakhi | `/collections/evil-eye-rakhi/` (L1-4) | yes (5) |
| Motif | shankh rakhi | `/collections/shankh-rakhi/` (L1-4) | yes (4) |
| One design | Warkari tilak rakhi, Vitthal Rakhumai rakhi, butterfly rakhi | that product page | n/a |
| Ganpati | Ganpati decoration handmade | `/occasions/ganesh-chaturthi/` | no (0) |
| Navratri | Navratri jewellery handmade | `/occasions/navratri/` | no (0) |
| Diwali | handmade Diwali gifts, crochet diya | `/occasions/diwali/` | no (0) |
| Decor | macramé wall hanging, car hanging, desk decor | `/shop/home-decor/` and the other decor types | no (0) |
| Custom, bulk | custom crochet gift, bulk handmade return gifts | `/custom-order/`, `/bulk-order/` | not built yet; publish when the form works |
| Care | how to wash a crochet rakhi | a guide (SEO-6) | not built; needs care facts from the owner |
| Local | handmade gifts in Delhi, in Pune | `/about/` and footer only | no city pages |

Do not target "crochet jewellery", "crochet earrings" or "jhumka": nothing in the catalogue is one.

## 4. Page plan

Titles below get ` · Tantu Kala` added by `Seo.astro` (13 characters). Lengths include it
(counted by hand; the SEO lint is the real check).

### `/shop/rakhis/` (26 pieces)

- Title (43): Handmade crochet rakhis online
- Description (118): Handmade rakhis with crochet flowers, evil eye charms and shankh shells, plus bracelet styles and sets. Made to order.
- H1: Handmade rakhis
- Intro: Most of these rakhis are crocheted. You'll find flowers, evil eye charms, shankh shells, a butterfly and Warkari tilak designs. Each rakhi is made to order.

### `/occasions/raksha-bandhan/` (26)

- Title (51): Rakhi for Raksha Bandhan, made by hand
- Description (115): Choose a handmade rakhi for your brother, or a matching pair such as the Bhaiya Bhabhi set. Each is made to order.
- H1: Rakhis for Raksha Bandhan
- Intro: Pick one rakhi for your brother, or a set of two if you are tying for bhaiya and bhabhi. They are made to order, so order early.
- Add the order-by date here only when the owner sets it (L2-1). `SITE.rakhiDateISO` is 2026 and past.

### `/shop/jewellery/` (6)

- Title (41): Moti crochet bracelet rakhis
- Description (103): Bracelet-style rakhis crocheted by hand, in colours from forest and mint green to terracotta and pink.
- H1: Bracelet-style rakhis
- Intro: These rakhis are crocheted as bracelets. Colours include forest green, mint green, terracotta with ivory, and pink with white. One has an evil eye at the centre.
- The type label stays "Jewellery" in chips and breadcrumbs (frozen slug, R-1).

### `/shop/gifts-combos/` (3)

- Title (49): Rakhi sets of 2, Bhaiya Bhabhi rakhi
- Description (91): Rakhi sets of two, made by hand: Bhaiya Bhabhi, Vitthal Rakhumai and pastel rainbow pairs.
- H1: Rakhi sets
- Intro: There are three pairs here. The Bhaiya Bhabhi set is for a couple, the Vitthal Rakhumai set pairs a yellow tilak with a maroon crescent, and the rainbow set is two flower rakhis.

### `/collections/evil-eye-rakhi/` (5, needs L1-4)

- Title (36): Crochet evil eye rakhis
- Description (86): Rakhis with an evil eye charm set in crochet: star, flower, crescent and round shapes.
- H1: Evil eye rakhis
- Intro: Each of these has an evil eye at the centre of a crochet design. One is a bracelet style with a small flower on either side.

### `/collections/shankh-rakhi/` (4, needs L1-4)

- Title (26): Shankh rakhis
- Description (79): Rakhis with a small shankh shell on crochet: blossom, leaf and ocean wave work.
- H1: Shankh rakhis
- Intro: These rakhis carry a small shankh shell. Choose a layered blossom, a green leaf, three shells on a pink flower, or blue waves.

### `/shop/` and `/`

- `/shop/` title (37): Shop all handmade pieces. Description (68): Rakhis and rakhi sets from Tantu Kala, made by hand and made to order. H1: Shop.
  Its current description and lede name macramé and pipe cleaner gifts; no such piece is listed today.
- `/`: keep the current brand title and description.

### Hidden until 3 tagged pieces

`/occasions/ganesh-chaturthi/`, `/occasions/navratri/`, `/occasions/diwali/`, and any type page with
1 or 2 pieces. "Hidden" means the address still loads (D-54 R-2), with `noindex, follow`, out of the
sitemap, and no home tile or footer link. It switches on by itself at 3. No title or intro is written
now, since there is nothing true to say about pieces that don't exist. SEO-B keeps the current
generated text for them.

## 5. Filter addresses (SEO-2)

`Seo.astro` builds the canonical from the path only, so the query is already ignored.

| Address | Canonical | noindex? |
| --- | --- | --- |
| `/shop/?type=one` or `?occasion=one` | `/shop/` (site links use the clean landing address instead) | no |
| `/shop/?` with two or more values, type plus occasion, or `sort` | `/shop/` | no |
| Landing page with `?sort=`, `utm_*`, `igsh`, `fbclid` | that landing page | follows the page |
| Hidden occasion or thin type page | itself | yes |
| `/cart/`, later `/pay/`, `/order-status/`, `/reviews/new/`, and the 404 page | n/a | yes |

- A static page cannot send a different canonical per query. Google advises against
  [changing the canonical with JavaScript](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics)
  and against [noindex as a way to pick a canonical](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls).
  So no script should rewrite these tags.
- This follows LLD-01 §5. It is weaker than SEO-2's wording for a hand-typed `?type=jewellery`,
  which points to `/shop/` and not to the landing page. The lead should record that as a ruling.

## 6. Overlap check

| Pair | Shared pieces | Ruling proposed |
| --- | --- | --- |
| `/shop/`, `/shop/rakhis/`, `/occasions/raksha-bandhan/` | all 26, identical | Keep all three (R-7). Shop is browse, type page is the craft, occasion page is the festival. Different title, H1 and intro. The 80% warning will fire until the lists differ. Watch Search Console; if the two rakhi pages swap for the same query, give the occasion page a canonical to the type page. |
| `/shop/jewellery/` in `/shop/rakhis/` | 6 of 26 | Separate intent (bracelet style). Keep. |
| `/shop/gifts-combos/` in `/shop/rakhis/` | 3 of 26 | Separate intent (sets). Keep. |
| Combo pages `/occasions/raksha-bandhan/<type>/` | same list as each type page | Do not build. Add a rule: no combo whose list is over 80% of a type or occasion page. |
| L1-4 "Rakhis + one per Type with 3+" | same list as the type pages | Do not build these. Home tiles link to `/shop/<type>/`. Use collections for motifs (evil eye, shankh), later materials. |
| L1-3 sets | 3 set products | Each set keeps its product page; the list lives on `/shop/gifts-combos/`. No second sets page. |
| L2-1 festival pages | same address | The campaign changes `/occasions/<slug>/`. No year-stamped pages. |

Internal links: rakhi type page links to the occasion page, sets and both collections; each of those
links back. Product breadcrumbs stay on the primary type.

## 7. What SEO-B must test

1. A page is indexable and in the sitemap only with 3+ visible, explicitly tagged pieces. Fixtures at
   0, 2, 3; hidden and `occasion:any` pieces do not count; sold-out ones do.
2. Fixture that reaches 3 removes `noindex` and adds the sitemap entry with no code edit (D-141).
3. Every `noindex` page is absent from the sitemap, and no query address is in it.
4. Canonical on `/shop/` and landing pages has no query. No script edits canonical or robots tags.
5. Title, description and H1 are unique; full title 60 or fewer characters, description 155 or fewer.
6. Copy goes stale: an intro that names a piece or a number falls back to the generated line when
   that claim stops being true. Test by removing or hiding a named piece.
7. Intro, H1, piece names and prices are in the built HTML without JavaScript (SEO-11).
8. No internal link points to an unbuilt page; no combo or duplicate collection is generated.
9. `ItemList` matches the visible list, sold-out last.
10. Alt text on every product image; identical product descriptions fail the lint (SEO-5, SEO-6).

## 8. Not checked

The built site, live indexing, Search Console, mobile results from India, Core Web Vitals, keyword
volume, and Hindi or Marathi script searches.

## 9. Lead's rulings (23 Dec)

- Counts in §1 checked again by script: the same.
- Collections: never a copy of a type page. The L1-4 brief already refuses one. The two motif collections in §4 go into the owner guide as examples to copy; Suhas decides whether to add them.
- `/shop/`, `/shop/rakhis/` and `/occasions/raksha-bandhan/` all stay.
- A hand-typed `/shop/?type=jewellery` keeps `/shop/` as canonical. A static page cannot do better, and our own links use the clean addresses.
- `occasion:any` does not count towards the 3.
- tk-brand reads the titles and intros in SEO-B, before they are used.
