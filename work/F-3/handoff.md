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

## Lesson for the lead
Concept: a design token is one named value that every page reads, so changing the brand later touches one file. What to check: after a token swap, any Tailwind class with an opacity suffix (`/70`) still generates CSS, because a plain `var(--hex)` colour silently breaks it. Mistakes made: I first put heading and body rules in the token file, where Tailwind's reset would have overridden them; they belong in the base layer.
