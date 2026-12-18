# Verify: combined page pass R1-pages (L1-1b shop pages, L1-2 product page, L8-1 home, about, contact, 404) (18 Dec 2026)

Tier (D-112): page and UI tasks, two testers once on the combined branch: device (`work/R1-pages/tests/device.md`) and look (`work/R1-pages/tests/look.md`). No wildcard rounds (they run once at the release pass).

Round 1 found: device 0 Blocker, 1 Major, 3 Minor, 5 Nit; look 0 Blocker, 2 Major, 9 Minor, 6 Nit.

Fixed by the lead on `task/R1-pages-lead` (each with the tester's failing test now passing):
- R1P-LOOK-1 (Major): the header menu and footer "Shop" links opened the home page. They open `/shop/`, and the menu marks Shop as current on `/shop/`.
- R1P-LOOK-2 (Major): the home tiles, "See all rakhis" and About's "See the crochet rakhis" opened the whole shop. They open their type pages.
- R1D-1 (Major): at 200% text the sheet-style product card cut its own content off (name, "Available", list price, Add). The card grids on home and "You may also like" now use `auto-fill` columns that drop to one column at large text, and the card body can shrink.
- R1D-2 (Minor): the add-to-cart toast and the cart sticky bar animated under reduced motion; both now have `motion-reduce:transition-none`.
- R1D-3 (Minor): shop card links read the product name twice; the card photo is decorative (`alt=""`, `role="presentation"`).
- Look 4: the product page breadcrumb data matches the visible trail (Home, type page, product).
- Look 5: an empty occasion page no longer says "0 pieces to browse" in its description.
- Look 11: combo pages no longer say "made together" (not in the catalog), heading now "About this set".

Checks after the fixes (all on `task/R1-pages-lead`): build 40 pages; `npm test` 355 pass; `npm run test:uat` 39 pass, 0 fail, 2 todo; seo-lint 0 errors, 1 old warning (61-character title); URL registry OK (31 URLs); check:pii, check:deps, check:content OK. Browser specs (device, look, L1-1b, L1-2, L8-1, core-order, F-3 and F-4 device): android-small 63 pass, 1 skipped (LOOK-3 is marked `fixme`); later reruns android-small 30 pass; iphone 49 pass, 1 skipped (Tab in WebKit) plus device and look specs 8 pass; desktop 44 pass. Order path (R1D-MONEY): cart badge 1, 3, 5; the UPI amount equals the shown total; the sheet row has `Match? = YES`. The tester measured the island at 10.3 KB gzip (limit 15 KB); pages without the island load no Preact.

Carried, not fixed (all Minor or Nit; ticket 67):
- LOOK-3: with JavaScript off, a chip that adds a second filter lands on `/shop/?type=...&occasion=...` and shows all 26 pieces. It needs pages for two-filter choices; test is `fixme`.
- R1D-4: `/shop/` fetches 22 of 26 photos (2.1 MB) before any scroll, one 600 px file each, no `srcset`; first photo at 7.3 s on slow 3G.
- R1D-5 to R1D-9 (Space on a chip scrolls the page; the filter toggle name includes the plus or minus sign; a type page ignores a stray query string; some links lack the trailing slash; three labels are 14 px).
- Look 6 to 10, 12 to 17: macramé and pipe-cleaner wording (owner-approved mockup, D-13); page left edges differ at 768 px; one home tile has about 250 px of empty space at 768 and repeats the hero photo; the Add button is 22 px lower in a card whose name takes three lines; four `[OWNER]` markers show on home by design (D-114) and must go before release; About is "Our story" in its title and "About" in the menu; the list name uses a comma where the product page uses a dash; "Price soon" and "Tell me when it is back" on the sold-out piece; the 404 page has a canonical; the WhatsApp row on Contact is plain text; the delivery line "about 5 to 9 days across India" comes from `site.mjs` and has no decision behind it (owner to confirm).
- Not covered by testers: a real phone, a real screen reader, real Cloudflare behaviour, the test Google Sheet.

Result: PASS
