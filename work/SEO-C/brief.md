# Task brief: SEO-C, SEO lint over the built site

- Requirement IDs: SEO-8 (SEO lint in CI for every release), SEO-4 (JSON-LD checked in build tests); standard: `docs/v2/standards/SEO.md` section 4; CI list: `docs/v2/process/CI-CD.md` row "SEO lint"; build step: `docs/v2/architecture/lld/LLD-07-BUILD-PUBLISH.md` section 3, step 4 (post-check)
- Owner role: qa (tk-qa), with the SEO standard as the source of rules
- Branch: `task/SEO-C-seo-lint`, cut from `release/r1` (tip 015fe1b or later). PR base: `release/r1`. Do not open a PR, do not push.
- Depends on: F-7 (Done)
- Files to create: `scripts/ci/seo-lint.mjs` (exports pure checks, with a small `main()`, the same pattern as `scripts/ci/check-pii.mjs`), `tests/ci/seo-lint.test.mjs` (Vitest; builds small fixture folders in a temp directory)
- The lead wires any `package.json` script (`seo:lint`) and any CI step. Do not edit `package.json`, pages, components, `public/`, `.github/` or `.claude/`. Do not add a dependency.
- Read only: `docs/v2/standards/SEO.md` section 4; `scripts/ci/check-pii.mjs` (the pattern to copy: exported pure functions, `main()` only when run directly, exit codes); `src/config/redirects.mjs` and `src/lib/redirects.mjs` (RT-1: a redirect's `from` counts as a valid link target); `work/RT-1/rulings.md` (cart and 404 rulings).
- Model: agent default (Sonnet)

## Why

A page that loses its title, its one H1, its canonical or its image text, or a link that points nowhere, costs search visits and is invisible to the owner. This check runs over the finished build, so every release is checked the same way, by a script and not by memory.

## What the script does

`node scripts/ci/seo-lint.mjs [--dir dist] [--strict]`. It reads the built HTML only (no network, no browser, no new dependency, no Astro import: the site config uses Astro-only syntax, so take the site URL from the home page's canonical tag). If the folder does not exist: print "run npm run build first" and exit 2. Exit 0 when there are no errors, exit 1 when there is at least one error. Output: one line per finding, `ERROR|WARN rule file`, then a one-line summary (counts of pages, errors, warnings). Never print page text beyond what a finding needs (a title length, a link target path).

Indexable pages: every `.html` file under the folder except `404.html` and any page whose robots meta says `noindex`. A page's own path comes from its file path (`about/index.html` is `/about/`).

Checks (error unless marked warn; `--strict` turns every warn into an error):

1. **title**: present and not empty. Unique across indexable pages. Longer than 60 characters is a warn (the standard says "about 60").
2. **description**: a `<meta name="description">` present and not empty; unique across indexable pages; longer than 155 characters is a warn.
3. **h1**: exactly one `<h1>` per indexable page.
4. **canonical**: exactly one `<link rel="canonical">`, an absolute `https` URL (an `http://localhost` canonical is an error on a production build; accept `http://localhost` only with `--allow-local`), same origin as the home page's canonical, and its path equals the page's own path.
5. **img-alt**: every `<img>` has an `alt` attribute. An empty `alt=""` is a warn unless the tag has `aria-hidden="true"` or `role="presentation"`.
6. **links**: every `<a href>` that is relative or points at the site's own origin must resolve to a built page or file (`<path>/index.html`, `<path>.html` or the file itself) or be the `from` of a redirect in `src/config/redirects.mjs`. Ignore `mailto:`, `tel:`, `#...`, `javascript:` (an error on its own: report `js-link`) and every other origin. Strip the query and the fragment before looking up the path.
7. **sitemap**: look for `sitemap-index.xml`, `sitemap-0.xml` or `sitemap.xml`. If one exists: every indexable page must be listed and no `noindex` page may be. If none exists: a single warn "no sitemap yet (task L7-1)" (the site has none today); `--strict` makes it an error.
8. **jsonld**: every `<script type="application/ld+json">` block parses as JSON and has `@context` and `@type`. (Full schema.org validation is out of scope; the Rich Results Test stays a manual UAT item.)
9. **noindex-listed**: a `noindex` page that appears in the sitemap is an error (covers check 7's second half separately so the message is clear).

## Acceptance criteria

- [ ] Each check has a passing-case test and a failing-case test on a small fixture folder built in a temp directory (create it in the test, remove it after; no committed fixtures).
- [ ] The HTML reading survives real-world markup: attributes in any order, single or double quotes, upper-case tags, line breaks inside a tag, `<img>` self-closed or not. A tag name inside an HTML comment or inside a `<script>` or `<style>` block is not counted (test it: an `<h1>` inside a comment must not count as a second H1).
- [ ] Exit codes 0, 1 and 2 are each tested by running the script as a child process on a fixture folder.
- [ ] Run `npm run build` once, then `node scripts/ci/seo-lint.mjs` on the real `dist/`. Hand back the findings it prints on today's site (rule and file only, grouped by rule with counts). Do NOT fix any page and do NOT lower a check to make the real site pass: the real findings are information for the lead.
- [ ] `npx vitest run` passes. `npm run build` is unchanged. The scanner `node scripts/ci/check-pii.mjs` still passes (build test values from pieces if a literal looks like a phone number or token).

## Out of scope

Lighthouse (needs a CI job and a Chrome; `.github/` is owner-only), live-site checks, hreflang, schema.org type validation, image dimension checks, fixing any page, the `package.json` script.

## Lead rulings

1. Length limits are warns, not errors: the standard says "about 60" and "about 155".
2. A missing sitemap is a warn today because the site has none until task L7-1; the sitemap checks switch on by themselves once a sitemap file exists.
3. `/cart/` is not special-cased here. When a later page task adds `noindex` to it, the check will accept that.
4. No five-tester pass for this task (D-72): a script with unit tests, a reviewer and the lead's re-run stand in.
