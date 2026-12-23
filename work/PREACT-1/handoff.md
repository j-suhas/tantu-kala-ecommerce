# PREACT-1: install Preact once (lead, 18 Dec 2026)

Approved by the owner on 18 Dec (D-111), design in ADR-007.

## What changed
- `package.json`: `preact` 10.29.8 and `@astrojs/preact` 3.5.4, exact pins, as ADR-007 says. Not the registry `latest` tags (preact 11 and integration 6 do not fit Astro 4).
- `package-lock.json`: the two packages and their dependencies (one Vite 5.4.21, one Preact). 14 existing Babel helper packages moved from 7.29.7 to 7.29.17 or 7.29.20 because the new packages need them (patch updates inside their ranges).
- `astro.config.mjs`: `preact()` added. `tsconfig.json`: `jsx: react-jsx`, `jsxImportSource: preact`. `scripts/ci/check-deps.mjs`: `@astrojs/preact` added to the approved list.

## Checks run
- `npm ci` from scratch: installs. `npm ls vite preact @astrojs/preact`: one of each, no peer errors.
- `npm run build`: 32 pages, 0 pages with an `astro-island`, no Preact chunk in `dist/_astro`: the site is still zero-JS until an island is added.
- Probe: a throwaway Preact component with `client:visible` on a throwaway page built (33 pages), the page held one `astro-island`, chunks `client` and `preact.module` appeared. The probe was then deleted and the build repeated: 32 pages.
- `npm test`: 318 passed. `check-deps`: OK. The JSX settings from the ADR were an assumption; the probe confirms them.

## Not covered
- A real browser run of the probe island (hydration was shown by the built `astro-island` and chunks, not by clicking it). The first real island (L1-1 filter) is tested with Playwright.
- `npm audit` reports moderate findings in Vite and Vitest (dev tools) that exist on `release/r1` too; not changed here.
- npm 11 prints a warning that `esbuild` and `sharp` have install scripts not covered by `allowScripts`. The build works; the warning also appears on a plain `npm ci`. Owner or lead may decide on an `allowScripts` entry later.

## Lesson for the lead
Concept: a lockfile pins the whole tree of packages, not just the two you asked for. What to check: the diff of `package-lock.json` for existing packages that changed version, not only new entries. Here 14 small Babel updates came along, which is normal but worth knowing.
