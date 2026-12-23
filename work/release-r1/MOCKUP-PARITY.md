# Mockup parity, R1 (22 Dec 2026)

Built pages next to the approved mockups at 390 and 1280 px, from the production build. To see the pairs yourself: `npm run build`, then `node work/R1-PARITY/shots.mjs <folder>`. The left half is the build, the right half is the mockup.

| Page | Element | Mockup | Built now | Verdict |
| --- | --- | --- | --- | --- |
| All | Top bar | none | promo bar | **Waits for Q1** |
| All | Logo | 26 px Fraunces | same (18 px under 340 px wide, as in the mockup) | match |
| All | Menu | Collections, types, Custom orders | Shop, About, Contact | difference, see note 1 |
| All | Footer | Shop, Tantu Kala, Say hello | same three groups; no Home decor (no such page yet); "All pieces" and WhatsApp added; the old Facebook link left the footer and stays on Contact | match, small changes |
| All with a breadcrumb | Left edge | in the content column | same, measured at 390 and 1280 px (PAR-1) | match |
| Home | Hero, story band, order of sections | as drawn | same | match |
| Home | Collections | Rakhis, Jewellery, Home decor | Rakhis, Gifts & combos; empty space beside the large tile on desktop | **Waits for Q3** |
| Home, shop, product | Card | photo, name, price, "Made to order", no button | same card everywhere | match |
| Home, shop, product | Card price | one price | struck price; "10% off" pill on home and product pages only, as before | **Waits for Q1** |
| Shop | Heading, filter, count, 2 and 4 columns | as drawn | same | match |
| Product | Photos | strip, "Photo 1 of 2", thumbnails | built and tried with three photos; every product has one photo today, so nothing shows (CAT-3) | match, needs photos |
| Product | Size, Delivery, Shipping rows | with [OWNER] markers | same; Shipping says "Free across India" because `site.mjs` charges 0 | match |
| Product | Status | Made to order | same | match |
| Product | Extra parts | none | "Go to cart and checkout" link, "About this piece" text | kept: useful, not in the mockup |
| Cart | Whole page | old style (studio boxes, capitals, category pills) | new tokens; total sits above Place order, nothing floats | mockup is out of date, see note 2 |
| Cart | Shipping line | Rs 89 standard | Rs 79 struck, FREE | **Waits for Q1** |
| About | Sections | three crafts, maker photo slot | crochet only; no empty photo slot | needs the owner's facts and photos |
| Contact | Custom box | "Start a custom order" button | same; opens WhatsApp until the request form is built in R3 | match |
| 404 | Buttons | Shop, Start a custom order, Home | same | match |
| Shipping and returns | Whole page | new style | still the old layout | planned (L8-2), not R1 |

Note 1. The mockup menu lists pages that do not exist yet (Collections, Home decor, Custom orders). The menu was not in the review's fix list, so it is unchanged.
Note 2. The cart mockup should be redrawn in the new style before the next cart change.
