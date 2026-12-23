# Verify: RT-1 URL builders, registry, redirects (18 Dec 2026)

Branch `task/RT-1-url-builders` (builder commits 568f54b and 4dc7ebe, then the lead's merge of `release/r1`). The lead ran every check below. No five-tester pass: ruling in `rulings.md`.

| Check | Result |
| --- | --- |
| `npx vitest run` (whole repo, with `release/r1` merged in) | 14 files, 185 tests passed. RT-1's own: 31 for the builders and 14 for the redirect rules, the registry and the script exit codes. |
| `npm run build` | Completed, no errors. |
| `node scripts/check-url-registry.mjs` after the build | Exit 0: all 31 registry URLs are built or redirected. |
| `node scripts/gen-redirects.mjs --check` | Runs; there is no `public/_redirects` yet (it is generated at build, ignored by git). |
| Files changed against `release/r1` | `src/lib/urls.ts`, `src/lib/redirects.mjs`, `src/config/redirects.mjs`, `src/data/url-registry.json`, `scripts/gen-redirects.mjs`, `scripts/check-url-registry.mjs`, two test files, `work/RT-1/*`. Nothing under `src/pages`, `src/components`, `apps-script`, `public` or `package.json`. |
| Live sitemap seed | Fetched from the public shop on 18 Dec 2026: 31 paths (4 pages, the shipping page and 26 products); the 26 products match `products.json`. |

Not run: the `_redirects` versus trailing-slash precedence spike (needs `wrangler`, which is not installed; installing it is a new dependency). It goes into the release UAT as "test on the preview deploy". No page uses the builders yet.

Result: PASS
