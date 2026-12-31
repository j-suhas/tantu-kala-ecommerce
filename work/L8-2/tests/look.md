# L8-2 look test (tk-test-look), 24 Dec

Scope: `/shipping-returns/`, `/privacy/`, `/terms/`, seller details on `/contact/`. Narrow run as briefed.
Branch `task/L8-2-t-look` from `task/L8-2-policies`. Built site served by `astro preview` on port 4481 (slot 16).

## Result
No Blocker, no Major. 1 Minor, 3 Nit.

## Findings

### L1 (Minor): a wrapped [OWNER] note is cut open at the line ends
- Steps: open `/terms/` or `/shipping-returns/` at 390 px.
- Expected: brief, "markers look deliberate and do not break lines badly"; mockup `policies.html` markers
  are plain bold text with no box, so they wrap cleanly.
- Actual: the dashed box is sliced. The first line has no right edge, the second no left edge. On
  shipping-returns at 390 px, three notes above the seller box wrap this way, and two inside it.
- Proof: screenshots `test-results/l8-2-look/terms-390.png` and `shipping-returns-390.png` (from
  `measure.mjs`); `e2e/l8-2-look.spec.mjs` (marked expected failure).
- Fix idea: `box-decoration-break: clone` (with `-webkit-`) on `.owner` in `OwnerNote.astro`. The product page
  note (ProductFacts) is said to look the same, so check it too (not checked here).
- Only visible while owner values are empty.

### N1 (Nit): section headings are 26/28 px, the mockup draws 22/24 px
The build uses the site token `--text-h2`, which matches DESIGN-SYSTEM (H2 26-28 px). The difference is not in
the handoff parity table. "Seller details" stays 22 px at 1280 px (mockup 24 px). No change needed beyond a
row in the table.

### N2 (Nit): gaps differ from the mockup
Page links to h1: 24 px (mockup 12). Seller box to WhatsApp button: 24 px (mockup 12). Both widths.

### N3 (Nit): "no refund" sits next to "refund you in full"
Terms, Cancelling: "There is no refund once we start making your order. If your parcel arrives damaged or
wrong, ... we will replace it or refund you in full." The second sentence is an exception but is not worded as
one. For tk-brand or the professional check (IN-05); wording only.

## Checked, no fault
- Mockup against build at 390 and 1280 px (`measure.mjs`): column x and width, page links, h1, body text,
  seller box padding, radius and colours, dt/dd, button height and border are the same. Differences are
  L1, N1, N2, the longer marker texts (the "Last updated" line takes two lines at 390 px) and the marker style.
- Header text and footer HTML identical on the three pages, `/contact/` and `/about/`.
- No sideways scroll at 390 and 1280 px; 320 and 360 px with 200% text pass (`l8-2-policies.spec.mjs`, 16/16).
- Links in main and footer at least 44 px; keyboard focus is a 3 px umber outline on the page links and button.
- Titles, descriptions, canonical, og:title/description/url/image, twitter card present and specific per page;
  `og/default.jpg` answers 200; the three pages are in the sitemap.
- design-gates Floor: no invented fact found beyond what the rulings already list (48 hours, 5 to 7 working
  days and the 10-day quote are inherited). Reflex: nothing new in these pages (the promo bar is out of scope).
- Spelling and grammar of the page sentences, titles and descriptions: no error found.

## Ran
`npm run build` (42 pages, check-csp OK); `measure.mjs`; `focus.mjs`; Playwright `l8-2-*` specs, 17/17
(L1 as expected failure), 360 px Chromium; vitest 32 files, 795 passed, 2 skipped.
No `node_modules` in this worktree: tools ran from the main checkout's modules, nothing installed, and the
fake order server was not started (static pages only).

## Not covered
WebKit/iPhone and real phones, in-app browsers, screen reader, pages with `legal.mjs` filled or markers off,
768 px, print, wildcard rounds (narrow brief).
