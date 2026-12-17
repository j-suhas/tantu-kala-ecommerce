# C-1 part 1: tagging proposal for the 26 products

Status: a proposal for you to accept or correct. Nothing in `src/data/products.json` has changed.

## In short

All 26 products are Rakhis, and all of them suit Raksha Bandhan. That part is easy. Seven rows need one word from you (the six moti bracelet rakhis, plus the Bhaiya Bhabhi set). Two more rows depend on one yes or no about sets. Sizes and parcel class are not in the product data, so I did not guess them.

## 1. The table

Type is always `type:rakhis` unless a row says otherwise. Occasion is `occasion:raksha-bandhan`. "Any" means `occasion:any`. Pieces come only from the words in the product data; "1" is the default for a single item. Parcel class is "unknown: owner to say" on every row (see question 5).

| # | Slug | Name | Type | Occasion | Any | Pieces | Parcel class | Confidence | Reason (the product's own words) |
|---|------|------|------|----------|-----|--------|--------------|-----------|-----------------|
| 1 | crescent-evil-eye-rakhi-navy | Crescent Evil Eye Rakhi, Navy & White | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | high | Name says "Rakhi"; "This unique Rakhi showcases a neatly crocheted crescent". |
| 2 | vitthal-rakhumai-rakhi-set | Vitthal Rakhumai Rakhi Set | rakhis | raksha-bandhan | no | 2 | unknown: owner to say | medium | "A sacred matching pair of hand-crocheted Rakhis"; a Tilak Rakhi and a Chandrakor Rakhi. Medium only because of question 4 (sets). |
| 3 | evil-eye-flower-rakhi-blue | Flower Evil Eye Rakhi, Sky Blue | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | high | "this Rakhi features an open-weave crochet flower in soft sky blue". |
| 4 | evil-eye-star-rakhi-yellow | Star Evil Eye Rakhi, Mustard Yellow | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | high | "this star-shaped Rakhi comes in a festive mustard shade". |
| 5 | moti-crochet-bracelet-rakhi-evil-eye-floral | Moti Crochet Bracelet Rakhi, Evil Eye | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | medium | "bracelet-style Rakhi"; "styled with a sophisticated bracelet band". Question 1. |
| 6 | moti-bracelet-rakhi-forest-green | Moti Crochet Bracelet Rakhi, Forest Green | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | medium | "Perfect for brothers who prefer minimal yet sophisticated designs, this Rakhi". Question 1. |
| 7 | moti-bracelet-rakhi-terracotta | Moti Crochet Bracelet Rakhi, Terracotta & Ivory | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | medium | "Capturing the core palette of the season, this Rakhi showcases". Question 1. |
| 8 | moti-bracelet-rakhi-mint-green | Moti Crochet Bracelet Rakhi, Mint Green | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | medium | "A light and cheerful take on our textured band collection". Question 1. |
| 9 | moti-bracelet-rakhi-red-brown | Moti Crochet Bracelet Rakhi, Red & Brown | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | medium | "elegant hand-crocheted bracelet-style Rakhi in red and brown". Question 1. |
| 10 | moti-bracelet-rakhi-pink-white | Moti Crochet Bracelet Rakhi, Pink & White | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | medium | "elegant hand-crocheted bracelet-style Rakhi in pink and white". Question 1. |
| 11 | shankh-blossom-rakhi-purple-peach | Blossom Shankh Rakhi, Purple & Peach | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | high | "This Rakhi features a soft, layered crochet flower framing a small, natural white Shankh". |
| 12 | shankh-leaf-rakhi-deep-green | Leaf Shankh Rakhi, Herbal Green | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | high | "this Rakhi features a neatly crocheted leaf medallion". |
| 13 | flower-rakhi-red-mustard | Classic Flower Rakhi, Deep Red & Mustard | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | high | Name says "Rakhi"; "deep festive red with warm mustard for a traditional touch". |
| 14 | triple-shankh-blossom-rakhi-pink | Triple Shankh Blossom Rakhi, Pink | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | high | "this striking Rakhi features a richly textured, scalloped crochet flower". One rakhi with three shells, so 1 piece. |
| 15 | warkari-tilak-rakhi-yellow | Warkari Tilak Rakhi | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | high | "A traditional Warkari Tilak-shaped crochet rakhi"; "this special rakhi is shaped like the sacred Tilak". |
| 16 | pastel-rainbow-rakhi | Pastel Rainbow Rakhi | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | high | Name says "Rakhi"; "A bright and happy twist on our signature layered floral design". |
| 17 | triple-flower-garland-rakhi | Flower Garland Rakhi, Maroon & Yellow | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | high | "this Rakhi features three interconnected crochet flowers". One rakhi, so 1 piece. |
| 18 | butterfly-rakhi-sky-blue | Sky Blue Butterfly Rakhi | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | high | "this delicate Rakhi features an open-weave crochet butterfly". |
| 19 | circular-evil-eye-rakhi-blue-beige | Circular Evil Eye Rakhi, Beige & Blue | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | high | "this Rakhi features a traditional protective evil eye amulet". |
| 20 | pastel-rainbow-rakhi-set | Pastel Rainbow Rakhi Set (Set of 2) | rakhis | raksha-bandhan | no | 2 | unknown: owner to say | medium | Name says "(Set of 2)"; "Double the handmade love with this set of two". Medium only because of question 4. |
| 21 | rosebud-duo-rakhi-pink-mauve | Rosebud Duo Rakhi, Pink & Mauve | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | high | "this Rakhi features two tiny, hand-stitched rosebuds". One rakhi with two flowers, so 1 piece. |
| 22 | blossom-duo-rakhi-peach-pink | Blossom Duo Rakhi, Peach & Pink | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | high | "this Rakhi features two tiny, five-petal crochet flowers". One rakhi, so 1 piece. |
| 23 | ocean-waves-shankh-rakhi-blue | Ocean Waves Shankh Rakhi, Blue | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | high | "this unique Rakhi features tiered crochet ocean waves". |
| 24 | pearl-shell-rakhi | Pearl Shell Rakhi | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | high | "festive tradition, this Rakhi incorporates natural shell elements". |
| 25 | bhaiya-bhabhi-rakhi-set | Bhaiya Bhabhi Rakhi Set | rakhis | raksha-bandhan | no | 2 | unknown: owner to say | medium | "a bold design for the brother with an elegant, bracelet-style Lumba-inspired or matching floral piece for the bhabhi". Questions 3 and 4. |
| 26 | pastel-flower-rakhi-blue | Pastel Flower Rakhi, Blue & White | rakhis | raksha-bandhan | no | 1 | unknown: owner to say | high | "this Rakhi features a beautiful layered floral pattern". Status is sold out; it keeps its tags and stays visible. |

Totals: 17 high, 9 medium, 0 low.

Note on row 26: its price is empty in the data. That is not a tagging matter, so I left it alone. You may want to add the price back.

## 2. Needs your call

Each one can be answered in a word.

1. **Moti bracelet rakhis (rows 5 to 10).** These are described as "bracelet-style". Are they Rakhi only, or also Jewellery? Answer: `rakhi` or `both`. If `both`, I add `type:jewellery` as a second type on those six.
2. **Same six rows.** Should they also show under every festival, as everyday pieces (`occasion:any`)? Answer: `yes` or `no`. I would say no unless you tell me they are worn outside Raksha Bandhan. The data does not say.
3. **Bhaiya Bhabhi set (row 25).** The words describe one piece for the brother and one for the bhabhi. Is it 2 pieces? Answer: `2` or the right number.
4. **Sets (rows 2, 20, 25).** Should the three sets also appear under Gifts & combos? Answer: `yes` or `no`. I proposed `no`, because they are rakhis sold as pairs. If `yes`, Gifts & combos gets 3 products, which is enough for its own page.
5. **Parcel class (all 26).** The data has no sizes. Do all 26 ship as `standard`? Answer: `yes`, or list the slugs that are `large`.

## 3. Counts

I could not run the content check in this session (no shell). I worked these numbers out by hand from the 26 products and from `taxonomy.mjs`. Please treat them as my reading until someone runs `node scripts/validate-content.mjs`.

| Type | Products | Under 3? |
|------|----------|----------|
| Rakhis | 26 | no |
| Jewellery | 0 (6 if question 1 is `both`) | yes |
| Home decor | 0 | yes |
| Car decor | 0 | yes |
| Office decor | 0 | yes |
| Gifts & combos | 0 (3 if question 4 is `yes`) | yes |

The type column counts a product once per type it has. Rakhis is 26 of 26.

| Occasion | Products | Under 3? |
|----------|----------|----------|
| Raksha Bandhan | 26 | no |
| Ganesh Chaturthi | 0 | yes |
| Navratri | 0 | yes |
| Diwali | 0 | yes |
| Any (`occasion:any`) | 0 (6 if question 2 is `yes`) | not an occasion page |

Every product has exactly one main occasion, so the occasion column adds up to 26.

**What this does to the 36 warnings today.** My reading of the audit rules is that today's 36 are 26 products with no occasion, plus 6 types with fewer than 3 products, plus 4 occasions with fewer than 3 products. If that is right, this proposal removes the 26 and leaves 8: five empty types and three empty occasions. The 8 are not tagging mistakes. They show that the shop has no jewellery, decor or combo pieces yet. They will only clear when you add products of those kinds, or if you answer `both` and `yes` above.

## 4. What changes in the data file

For each of the 26 products, only these fields are added or changed. No other field is touched.

- `tags`: add `type:rakhis` and `occasion:raksha-bandhan` to the existing list. The old free tags (such as "evil-eye" or "pair-set") stay.
- Rows 5 to 10 only if question 1 is `both`: also add `type:jewellery`. Only if question 2 is `yes`: also add `occasion:any`.
- Rows 2, 20 and 25 only if question 4 is `yes`: also add `type:gifts-combos`.
- `pieces`: add `2` on rows 2, 20 and 25 (row 25 pending question 3). On the other 23 rows, leave it out, because the default is already 1.
- `shippingClass`: add `standard` or `large` on each row once you answer question 5. Until then, the field is left out.

Adding a product stays one JSON entry plus images. No new required fields.

## 5. What I assumed

- "Rakhi" in the product's own name or words means `type:rakhis`.
- A product that is a rakhi belongs under Raksha Bandhan. The Warkari and Vitthal pieces use the same word, so I did the same. There is no Ashadhi or Warkari occasion in the taxonomy, and I did not make one up.
- Duo and triple rakhis (rows 14, 17, 21, 22) are one rakhi with several flowers or shells, so 1 piece.
- Sold-out stays tagged and visible.

## 6. Checks I could not run

I could not run `prose-lint` or the audit script in this session. I did the humanize pass by hand: plain short sentences, no em dashes, no filler words. Please run `node .claude/scripts/prose-lint.mjs work/C-1/tag-proposal.md` and `node scripts/validate-content.mjs` before this goes to the owner.

## 7. Lead check (18 Dec 2026)

The lead spot-checked seven of the quoted phrases against `src/data/products.json` (all found) and confirmed that all 26 products have no `pieces` or `shippingClass` field today and that row 26 is the only one with an empty price. The audit's current output (26 products without an occasion and 10 empty facets, 36 in all) matches the reading in section 3. `prose-lint` reports 0 errors. Nothing in the product data has changed.
