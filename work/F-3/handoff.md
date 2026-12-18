# Handoff: F-3, tokens, fonts, base layout

## What changed
- New `src/styles/tokens.css` (colours, rgb channels, spacing s1 to s7, radius, focus ring, type scale with a 1024 px block, skip link, one 150 ms fade under no-preference) and `src/styles/fonts.css` (Fraunces and Karla, latin and latin-ext, `/fonts/` only).
- `tailwind.config.mjs` reads the tokens; V1 names kept as aliases (map in `rulings.md`). `global.css` imports both files and sets body, heading sizes and the focus ring in `@layer base`.
- New `src/layouts/BaseLayout.astro` (two latin preloads, skip link to `#main`, `robots` prop, no Google host); `Base.astro` is a thin wrapper with unchanged props.
- `public/_headers` NOT edited (lead only). Change two CSP parts: `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com` to `style-src 'self' 'unsafe-inline'`, and `font-src 'self' https://fonts.gstatic.com` to `font-src 'self'`.

## Checks (TK_UAT_SLOT=1)
- `npm run build`: 32 pages built. `dist` holds the four fonts; the only `fonts.g` match left is `dist/_headers` (copied from the file above).
- vitest: 16 files, 318 tests pass. `test:uat`: 41 tests, 39 pass, 0 fail, 2 marked todo (existing).
- seo-lint: 31 pages, 0 errors, 1 warning (a 61-character title, existing). check-pii, check-deps, check-scope: OK.
- Home page font bytes: 99,496 (two latin files, under 100 KB); latin-ext loads only if a character needs it.
- Playwright `core-order` (cart order flow, android-small 360 px): 1 passed. The full 4-project e2e suite ran over 15 minutes and I stopped it (my own process), so it is not run.

## Unexpected
- No browser screenshot taken (no browser tool in this run); the look change is unchecked by eye. V1 pages now use the new palette through aliases; `text-ink/50` and `/40` style opacity text may sit under 4.5:1, as in V1.
- `unicode-range` values typed from the standard Google ranges, not downloaded.
- `npm ci` was needed in the worktree (no node_modules); lockfile unchanged.

## Fix round 1
Home page font bytes in the first section (99,496) are right only after this round: before it, latin-ext also loaded (114,728 on home, 174,200 on a product page).
- F3-DEV-1 (fonts): U+20B9 out of all four latin-ext ranges. Home and a product page now load only the two latin files (67,380 + 32,116 = 99,496 bytes). Test `F3-DEV-1` passes. Fraunces latin-ext does draw the rupee (checked with `work/F-3/rupee-in-font.mjs`), so Fraunces prices now show it in the system font. Font stacks end in system-ui, Segoe UI, Noto Sans.
- F3-DEV-2, F3-LOOK-1 (focus on dark): `--focus-on-dark` ivory; 10.68:1 on umber, 5.48:1 on `#9A4D2C`. Tests `F3-DEV-2` and `F3-LOOK-1` pass.
- F3-DEV-3 (skip link): `--header-h: 92px` (today's measured header; F-4 sets 64px) as `scroll-margin-top` on `main` and `[id]`. Test `F3-DEV-3` passes.
- F3-LOOK-2 (small-text colour): `saffron` now `#9A4D2C`. Measured: small terracotta text 5.48:1 on ivory, 4.68:1 on sand (was 4.05 and 3.69); white on the fill 6.05:1 (was 4.47); sage badge text 5.09:1 (was 4.34). The 6 `F3-LOOK-2` page tests pass.
- Faded ink: 15 class edits in 7 files, all to `text-ink/75`: 6.21:1 on ivory, 6.57:1 on white, 5.90:1 on sand cards (was 2.28 to 3.95). `git diff --stat`: 11 files, 35 insertions, 20 deletions (before the docs).
- Heading weight 600 in the base layer; type-token scope ruling in `rulings.md` (F3-R6).
- Results: `f3-device`, `f3-look` and `core-order` on android-small: 11 passed. vitest 318 pass; test:uat 41 tests, 39 pass, 0 fail (2 todo); seo-lint 0 errors; check-deps and check-scope OK. check-pii FAILS on `work/F-3/tests/look-flow.mjs:12` (a phone number in the look tester's committed script, not my file); the lead should fix or whitelist it.
- Screenshots (home, product, cart at 360 px, read by eye): `work/F-3/shots/`. No overflow; headings in Fraunces semibold; rupee shows in all prices; promo bar is a deeper terracotta with readable white text. Not checked: 412 px and 1366 px by eye, WebKit, hover colours.

## Lesson for the lead
Concept: a design token is one named value that every page reads, so changing the brand later touches one file. What to check: after a token swap, any Tailwind class with an opacity suffix (`/70`) still generates CSS, because a plain `var(--hex)` colour silently breaks it. Mistakes made: I first put heading and body rules in the token file, where Tailwind's reset would have overridden them; they belong in the base layer.
