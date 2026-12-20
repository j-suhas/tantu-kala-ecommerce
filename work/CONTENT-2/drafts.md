# CONTENT-2 drafts (not applied; products.json untouched)

Scope found: the never-list matches only 3 products (lines 68, 297, 309), not 6. "vibrant" is not on VOICE-never.txt, so it was left alone. See the open question at the end.

## 1. moti-crochet-bracelet-rakhi-evil-eye-floral (banned: "exquisite")

Old shortDescription: An exquisite hand-crocheted bracelet-style Rakhi featuring a central evil eye medallion flanked by delicate blue-and-white floral accents.

New shortDescription: A hand-crocheted bracelet-style Rakhi with an evil eye medallion at the centre and a small blue-and-white crochet flower on each side.

Facts used: hand-crocheted, bracelet-style, central evil eye, blue and white flowers (description: two tiny crochet flowers).

## 2. pearl-shell-rakhi (banned: "exquisite")

Old shortDescription: An exquisite hand-crafted Rakhi combining natural shell accents and lustrous pearls

New shortDescription: A hand-crafted Rakhi with natural shell and pearl details on a comfortable band.

Facts used: hand-crafted, natural shell elements, pearl details, comfortable band (description).

## 3. bhaiya-bhabhi-rakhi-set (banned: "curated")

Old shortDescription: A lovingly curated matching Rakhi set designed especially for Bhaiya and Bhabhi, featuring artisanal crochet details

New shortDescription: A matching pair of rakhis for Bhaiya and Bhabhi, crocheted by hand with bead accents.

Facts used: matching set, two pieces (pieces: 2), for brother and sister-in-law, crochet, bead accents.

## Open question for the owner

The brief says six descriptions; the never-list finds three. Which other three did DZ-2c flag? If it meant softer words such as "vibrant" (about 6 lines use it) or "lustrous", please confirm and add those words to VOICE-never.txt or name the slugs. No new facts are needed for the three above.

## Checks

humanize: done by hand (removed praise adjectives, kept every fact, plain words). prose-lint: could not run (no shell in this run); lead to run `node .claude/scripts/prose-lint.mjs work/CONTENT-2/drafts.md`.


## Lead ruling (20 Dec, after the brand review)

The brand review approved all three; draft 3 now says "bead accents" without "small", because the product data gives no size. "vibrant" and "lustrous" are not on VOICE-never.txt, so they stay. Owner choices left: replace "lustrous" in the two moti rakhis (lines 117 and 129 of products.json) with "pearl-like" or "shiny"; add "meticulous" to VOICE-never.txt or change "Meticulously" in warkari-tilak-rakhi-yellow (line 189) to "hand-crocheted". Nothing is applied to `src/data/products.json` until Suhas approves.
