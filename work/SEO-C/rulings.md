# Rulings: SEO-C (tk-qa)

Small decisions made while building `scripts/ci/seo-lint.mjs`. None changes the brief.

1. **Rule names.** The brief's nine checks map to `title`, `description`, `h1`, `canonical`, `img-alt`, `links`, `sitemap`, `jsonld`, `noindex-listed`, plus `js-link` for a `javascript:` link. Duplicate titles and descriptions use the rule `title` / `description` with the detail "duplicate", reported on every page that shares the value.
2. **Output line.** `ERROR|WARN rule file - detail`. The detail holds only a length, a count or a link target path, never page text.
3. **`img-alt` and `js-link` are aggregated per page** (one finding with a count) so a page with many images gives one line, not many.
4. **Head only.** Title, description, canonical and robots are read only before `</head>`, so an SVG `<title>` in the body is not taken for the page title.
5. **JSON-LD shape.** A block is an object or an array of objects. Each needs `@context` and `@type`. A block with a `@graph` array needs `@context` at the top and `@type` on each graph item (not on the wrapper). Anything else is an error.
6. **Pages without a trailing slash.** `legal.html` is the page `/legal`; the sitemap match ignores a missing trailing slash on both sides.
7. **Same site test for links.** A link is "own site" when its host equals the home canonical's host (http or https). If the home page has no canonical the host is unknown, and only relative links are checked.
8. **Scanner stops at an unterminated tag.** The rest of that file is treated as garbage; this keeps the reader linear on hostile input (tested with a 200 KB tag).
9. **Redirects.** `src/config/redirects.mjs` is imported statically (plain `.mjs`, no Astro syntax). `lintSite` takes a `redirects` option so tests need no real redirect.
10. **`check-pii` fails on the plan, not on my files.** `node scripts/ci/check-pii.mjs` reports `email at work/SEO-C/plan.md:28` (the `Co-Authored-By` line quoted in the lead's plan). I may not edit `plan.md`; the lead needs to reword that line.

## Real-site run (`npm run build`, then `node scripts/ci/seo-lint.mjs`, 18 Dec 2026)

31 indexable pages, 0 errors, 1 warning. Finished in well under a second.

| Rule | Level | Count | File |
| --- | --- | --- | --- |
| title | WARN | 1 | `products/moti-bracelet-rakhi-terracotta/index.html` (61 characters, limit about 60) |

With `--strict` the same warning is an error (exit 1). The build now makes `sitemap-index.xml` and `sitemap-0.xml`, so the sitemap checks were live and found every page listed. `/cart/` has no `noindex` today and is in the sitemap, so it counts as indexable.
