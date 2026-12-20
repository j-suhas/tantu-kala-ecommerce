# R1-POLISH: Minor findings carried from the page passes (ticket #67)

Minor and Nit findings carried out of the combined page pass (`work/R1-pages/verify.md`, section "Carried"). Pick up after the cart restyle; none blocks the R1 preview.

- Two-filter chips without JavaScript land on a page that shows all pieces (needs two-filter pages; spec `R1P-LOOK-3` is `fixme`).
- `/shop/` loads 22 of 26 photos (2.1 MB) before any scroll: add `srcset` smaller files and fewer eager loads.
- Space on a filter chip scrolls the page; the filter toggle name includes the plus or minus sign; a type page ignores a stray query string; some links lack the trailing slash.
- Page left edges differ at 768 px; home tile with empty space and the hero photo repeated; the card Add button is not pinned to the card bottom; About is "Our story" in the title and "About" in the menu; list name uses a comma where the product page uses a dash; "Price soon" and "Tell me when it is back" on a sold-out piece; WhatsApp row on Contact is plain text.
- Owner to confirm: the delivery line "about 5 to 9 days across India" (from `site.mjs`, no decision behind it); the four `[OWNER]` markers on home go before release.

## Scope for this run (lead ruling, 20 Dec)
Do: chip Space key must not scroll the page; filter toggle accessible name without the plus/minus sign; type page ignores a stray query string; add missing trailing slashes on internal links; About titled the same in menu and title ("About"); list name and product page use the same dash style; card Add button pinned to the card bottom; /shop/ loads fewer eager images (use loading="lazy" below the first row; do NOT generate new image files); page left edges the same at 768 px.
Do not do: anything in src/lib, src/data, apps-script, money or order code; two-filter pages without JS (R2); the delivery line and [OWNER] markers (owner inputs); hero photo repeat and home tile spacing if it needs design choices (list them in the handback instead).
Effort: tk-frontend medium. Tests: keep `npm test`, `npm run test:uat` (39 pass, 2 todo) and the build green; add an e2e spec only if a fix is behaviour (Space on chip).
