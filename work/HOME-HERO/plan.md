# Plan: HOME-HERO

Brief: `work/HOME-HERO/brief.md`   Branch: `task/HOME-HERO-scene`   One worktree. Built by the lead, mockup by tk-design.

Approved: lead, 29 Dec 2026, inside the scope Suhas approved in chat (D-143).

1. Web copies: `scripts/optimize-scene.mjs` (`npm run scene -- <picture> <name>`) writes `public/images/home/<name>-<width>.webp|jpg`. Verify: sizes, crop, nothing wider than the source.
2. tk-design: `docs/design/mockups/home-hero.html` at the seven widths and with 200% text; the lead approves in `work/HOME-HERO/design-gates.md`.
3. Test first, then `src/lib/season.ts`, `src/config/seasons.mjs`, `scripts/check-season.mjs`: default scene, season scene, missing file, missing alt.
4. `src/components/home/Hero.astro`, `src/pages/index.astro`, size tokens. Verify against the mockup.
5. Guide, `PRODUCT.md`, `DESIGN.md`, terms page and its test.
6. `e2e/home-hero.spec.mjs`: widths, strips, objects, contrast, 200% text, which files load. Lighthouse.
7. All suites; tk-test-device and tk-test-look; tk-reviewer; task PR into `release/hero`.
