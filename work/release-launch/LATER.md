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
