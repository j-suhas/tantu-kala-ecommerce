# Task brief: SEO-A, what people search for and which page answers it

- Source: LAUNCH-SPRINT wave 6, moved forward (documents only); SEO-1, SEO-2, SEO-3, SEO-11; `docs/v2/standards/SEO.md`
- Role: tk-seo   Release: R4   Risk: low
- Output: `docs/v2/reports/seo/SEARCH-INTENT-MAP.md`. The lead commits it

## Why

SEO-B builds landing pages for types and occasions. It needs a list that says which searches deserve a page, what the page is called, and which thin pages must not exist.

## What to produce

One document, at most 200 lines:

1. **Map:** search intent, example searches in Indian English, the page that answers it (existing address, or a new one from `src/config/taxonomy.mjs`), and whether today's catalogue has at least 3 pieces for it.
2. **Page plan** for each page that qualifies: address, title (up to 60 characters), description (up to 155), H1, and an intro of 2 or 3 sentences that is true for today's pieces. Pages under the 3-piece rule: listed as hidden until there are enough.
3. **Filter rules (SEO-2):** which filter addresses point to a landing page as canonical, and which get noindex.
4. **Overlap check:** no two pages aim at the same search. Festival pages (L2-1), collections (L1-4) and combos (L1-3) included.
5. **What SEO-B must test.**

## Rules

- Count pieces in `src/data/products.json`; never edit it. Say how you counted.
- No invented search volumes, rankings or claims. Without a source, write "assumption".
- No fact about a piece that is not in the data. Text follows `docs/truth/VOICE.md`; `humanize` as the last pass.
- D-60 wording for places. No page for something the shop does not sell.

## Review

tk-brand reads titles and intros; the lead checks counts and addresses.

Approved: lead, 23 Dec 2026
