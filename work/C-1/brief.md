# Task brief: C-1 (part 1), a tagging PROPOSAL for the 26 existing products

- Requirement IDs: CAT-1 (Type and Occasion tags), CAT-4/5 (pieces), size class (`shippingClass`)
- Owner role: content (tk-content) proposes; the owner decides; data applies later
- Branch: `task/C-1-tag-proposal` (already created from `release/r1`; you only `git switch` to it)
- Depends on: F-2 (merged: `src/config/taxonomy.mjs` and the validator)
- Files to create: `work/C-1/tag-proposal.md` ONLY
- Files NOT to touch: `src/data/products.json` (you may read it; changing it is the next step and needs the owner's yes), everything else
- Read only: `docs/truth/PRODUCT.md`, `docs/truth/VOICE.md` (for names and the products' real facts), `src/config/taxonomy.mjs` (the allowed slugs), `src/lib/types.ts` (fields `tags`, `pieces`, `shippingClass`), `src/data/products.json`, `docs/v2/architecture/lld/LLD-01-ROUTES.md` section 4 and `LLD-03-FILTERS.md` section 3 (how Type, Occasion and `occasion:any` are used)
- Model: agent default (Sonnet)

## Why

Today none of the 26 products has a `type:` or `occasion:` tag, so the content check (F-2) runs in warning mode and the new catalog filters, landing pages and sitemap cannot be built. The owner should not have to tag 26 products by hand: propose, he accepts or corrects in one pass, then the data agent applies it.

## What to produce: `work/C-1/tag-proposal.md`

1. A table with one row per product, in the order of `products.json`: slug, name, proposed `type:` tag (exactly one primary type, plus a second only if clearly justified), proposed `occasion:` tags, `occasion:any` yes or no, proposed `pieces`, proposed `shippingClass` (`standard` or `large`), a confidence (high, medium or low), and one short reason that quotes the product's OWN existing words (name, description or tags) so the owner can check it.
2. A "needs your call" list: every row with medium or low confidence, as a plain question the owner can answer with a word (for example "Is the moti bracelet rakhi a Rakhi or Jewellery? It is worn as a bracelet after the festival").
3. A count table: products per type and per occasion, and which facets would have fewer than 3 products (the F-2 audit prints this; say how the proposal changes the 36 audit warnings today, by running or reading `node scripts/validate-content.mjs` output and the taxonomy).
4. A short "what changes in the data file" description (the exact `tags`, `pieces` and `shippingClass` fields that would be added; no code).

## Rules

- Use only the allowed slugs in `src/config/taxonomy.mjs`. If a product needs a slug that does not exist (for example a "bracelet" type), do NOT invent one: put it in the needs-your-call list.
- Facts only from the product data and `docs/truth/PRODUCT.md`. Never invent materials, sizes, weights, delivery times or what is in a set. Where `pieces` or `shippingClass` cannot be known from the data, write "unknown: owner to say" instead of a number.
- The brand rule: real product photos only; no copy that claims anything the data does not say.
- Plain language for the owner, who is not a developer. Finish with `humanize` and `prose-lint` (`node .claude/scripts/prose-lint.mjs work/C-1/tag-proposal.md`).

## Acceptance criteria

- [ ] All 26 products have a row, and every proposed slug exists in `taxonomy.mjs`.
- [ ] Every row's reason quotes the product's own words.
- [ ] Every medium or low confidence row appears in the needs-your-call list as a question answerable in a word.
- [ ] No file other than `work/C-1/tag-proposal.md` changed.
- [ ] prose-lint reports 0 errors.

## Out of scope

Editing `products.json`, new taxonomy slugs, new products, descriptions or SEO text.
