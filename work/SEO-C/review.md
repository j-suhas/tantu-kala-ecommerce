# Review: SEO-C

Verdict: approve

Reviewer: tk-reviewer (18 Dec 2026), read-only; it executed nothing (its shell blocks redirects and git), so its findings on HTML reading come from reading the code. No Blocker, no Major, eight Minor and three Nit. The lead fixed the ones that matter in one round (below) and re-ran everything.

## Spec fit (reviewer, by reading)

All of checks 1 to 9, `js-link`, `--dir`, `--strict`, `--allow-local`, the exit codes 0, 1 and 2 and the "indexable page" rule are done, each with a line reference. Scope: only the script, its test file and `work/SEO-C/*` changed; `package.json` has no `seo` entry; no dependency added.

## Findings and what was done

| # | Level | Finding | Result |
| --- | --- | --- | --- |
| 1 | Minor | The "started directly" guard compared the real path with `argv[1]`, so through a symlink or junction the script did nothing: no output, exit 0 (a silent false pass in CI). The same guard is in `check-pii.mjs`, `check-deps.mjs` and `check-scope.mjs`. | Fixed in all four scripts (the path is resolved with `realpathSync` first). The lead first proved it: the old script run through a junction printed nothing and exited 0. New test `tests/ci/guards-via-link.test.mjs` runs each script through a junction. |
| 2 | Minor | Links, image alt, `js-link` and JSON-LD were checked only on indexable pages, so putting `noindex` on the cart would have hidden a broken link there. | Fixed: those checks run on every page except `404.html`; title, description, H1, canonical and sitemap stay indexable-only. Tests added; the old test that said the opposite was rewritten. |
| 3 | Minor | `content="none"` and a `googlebot` meta were not read as noindex. | Fixed, with a test. |
| 4 | Minor | A canonical with a query or fragment passed. | Fixed: an error, with a test. |
| 5 | Minor | Folder names with non-ASCII characters would compare encoded against decoded paths. | Not fixed: all slugs are ASCII; logged. |
| 6 | Minor | Only six named HTML entities are decoded, so `&rsquo;` counts as 7 characters in a title. | Not fixed: can give a false "over 60" warning only; logged. |
| 7 | Minor | The sitemap `<loc>` pattern was quadratic on a very long run of white space. | Fixed (trim after capturing); a 300,000-character test runs in linear time. |
| 8 | Nit | A hostile link target could put a newline or a wall of text in the log. | Fixed: the encoded path, cut to 120 characters; test added. |
| 9 | Nit | `role="none"` was not read as decorative. | Fixed, with a test. |
| 10 | Nit | A page with no `</head>` counts the whole file as head. | Not fixed: Astro always writes `</head>`; logged. |
| 11 | Nit | A test name promised an upper-case scheme case it did not test. | Fixed: the case is tested now. |

Also noted by the reviewer and accepted: a literal `<script` or `<!--` inside a quoted attribute value, `<!-->`, an `<img>` inside `<template>` and an `<h1>` inside `<svg>` are read wrongly; none occurs in Astro output. The scanner stops at an unterminated tag and says nothing, which hides later findings on that page (the reviewer suggests a "malformed markup" finding; logged for a later pass).

Checked by the reviewer: all files in the brief, `check-pii.mjs`, `redirects.mjs`, `package.json`. Not checked: any run.

Lesson for the lead: a lint that silently exits 0 is worse than none. Check that the script prints its summary even when it finds nothing, and run it once through the exact command CI will use.
