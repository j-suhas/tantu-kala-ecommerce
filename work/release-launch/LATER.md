# Later (not in this sprint)

- PG-3 playful items (Could)
- SEO-D evergreen guides (content, owner approval)
- SEO-E Search Console and Bing (owner, at launch); SEO-9 monthly search matrix
- NFR-8 Prettier baseline (IN-15 not approved)
- Lighthouse as a CI job (`.github/` is owner-only); NFR-PASS measures it locally
- PST-3a stamp card (D-18)
- Dependabot #81, `@astrojs/sitemap` 3.7.8: the build fails because it needs a newer Astro than 4.16. Take it together with an Astro upgrade (owner decision).
- A non-breaking `npm audit fix` for 13 build-time packages (list in `work/DEP-1/handoff.md`).
- One `sharp` version: an override would remove Astro's own older copy. This site does not use that copy.
- CI-E2E (Sourcery, PR #90): close the fake sheet to other devices in `uat:phone`; reserve test slots; device name in screenshot names. For Suhas: a time limit on the browser install step in `ci.yml`, so a slow download fails fast
- `scripts/make-placeholders.mjs` makes no `.webp`, so its placeholders fail the content check (CONTENT-FW)
- Two tests pin today's offer and fail with other products (`money-decisions`, `promo-and-tiles`; found by `scripts/uat/other-shop.mjs`, FIX content)
- `/pay/`: when the first script file is lost, "Loading" stays and the key stays in the address; the WhatsApp link and a reload work (L6-1)
- Cart icon: a dot while an unpaid order is kept on the phone, so she finds the pay screen the next day (L3-3 J9)
- An old page left open in a second tab after go-live: its "Place order" does nothing until it is loaded again, the pieces are safe (L3-3 F9). No safe repair on our side; it can only happen in the first days
- Rules written twice in the page code: order reference pattern, phone rule, 7 days, `MAX_LINES` (review area 2, point 11)
- "I've paid" with a weak connection: the button is off for 7.5 seconds without a word (L5-1 N2)
- `minDays` and `rakhiDateISO` are read by nothing; the box about an order of the old shop can go some days after go-live
