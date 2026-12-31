# NFR-PASS: speed, accessibility and phone sizes (26 Dec 2026, tk-qa)

Built site of `task/NFR-PASS-measure` (page code as in `ab9ebab`), Chromium through Playwright, Android phone identity.
No page code was changed. Two other agents were using the same 8-core computer: it was 62% busy with nothing of this
task running, and 37 to 98% busy during the speed loads.

## Faults

| No | Level | Where | What | Smallest repair |
| --- | --- | --- | --- | --- |
| 1 | Major | `/shop/rakhis/`, `/occasions/raksha-bandhan/`, 412 x 823 | Largest paint 3.9 to 4.2 s, target 2.5 s. A card is 184 px wide and gets a picture 928 to 1195 px wide (47 to 186 KB); 12 pictures, 1.28 MB, share the line. | A copy of about 500 px for cards, offered by `srcset` and `sizes` in `src/components/ProductCard.astro:31-43`. Make the copy at build time, or in `scripts/optimize-images.mjs:112-113` (that adds files to the product picture folder, which needs the owner's approval gate). |
| 2 | Major | `/contact/`, all widths | The word "Copied", not yet shown (opacity 0), lies over the Copy button and takes taps: 23% of the button at 100% text, 55% at 200%, where a tap in the middle does nothing. The address can still be selected and "Email us" works. | `pointer-events: none` on `.done`, `src/pages/contact.astro:78`. |
| 3 | Minor | home, product, about, contact, not found | `.btn` still shrinks over 0.15 s with "reduce motion" on. | `motion-reduce:transition-none` on `.btn`, `src/styles/global.css:53`. |
| 4 | Minor, not proven | cart with pieces, pay screen, home | Blocking time over 200 ms (table 1). Most of it is page layout, not our script, on a busy computer. | None yet. Read the real number on the preview link first. |
| 5 | Minor (later) | pay screen on a phone | The QR library (9.6 KB) is loaded while the code is still hidden behind a press. | Load it when the code is shown, `src/components/checkout/UpiPay.tsx:18-21`. Money screen, so a task of its own. |

Trial of repair 1 (a test server changes the answer in memory, median of 3, largest paint in seconds):

| Page | As built | First four not lazy | Pictures 400 px | Both |
| --- | --- | --- | --- | --- |
| `/shop/rakhis/` | 3.90 | 3.02 | 2.24 | 1.64 |
| `/occasions/raksha-bandhan/` | 4.07 | 2.86 | 2.16 | 1.64 |
| `/shop/` | 2.11 | 2.47 | 1.63 | 1.63 |

Smaller pictures are enough by themselves. "Not lazy" alone is not, and makes `/shop/` worse. The trial used 400 px
copies; a phone with a denser screen than the test's (1.75) needs about 500 px.

## 1. Speed

412 x 823, pixel density 1.75, CPU 4 times slower, 150 ms, 1.6 Mbit/s, empty cache, text sent with brotli over
HTTP/1.1. Median of 3 (lowest to highest). This is not a Lighthouse score, and Speed Index was not measured.

| Page | First paint s | Largest paint s (2.5) | Shift (0.1) | Blocking ms (200) | Page KB | Script KB sent | Font KB | Picture KB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| home | 1.65 (1.31 to 1.71) | 1.71 (1.69 to 1.72) | 0.000 | 213 (0 to 239) | 676 | 7 | 100 | 559 |
| shop | 1.58 (1.48 to 1.65) | 2.13 (1.90 to 2.18) | 0.000 | 16 (0 to 45) | 1409 | 17 | 100 | 1280 |
| type page (rakhis) | 1.46 (1.42 to 1.48) | **3.92** (3.87 to 3.93) | 0.000 | 7 (0 to 55) | 1409 | 17 | 100 | 1280 |
| festival page (raksha bandhan) | 1.66 (1.44 to 1.68) | **4.24** (3.86 to 4.25) | 0.000 | 19 (0 to 20) | 1409 | 17 | 100 | 1280 |
| product, 1 photo | 1.87 (1.70 to 2.08) | 2.26 (2.13 to 2.55) | 0.000 | 0 (0 to 406) | 463 | 8 | 100 | 345 |
| product, 5 photos (test build) | 1.82 (1.72 to 1.86) | 2.52 (2.35 to 2.53) | 0.000 | 0 | 1241 | 8 | 100 | 1122 |
| cart, empty | 1.02 (0.97 to 1.06) | 1.54 (1.48 to 1.55) | 0.000 | 85 (69 to 88) | 140 | 31 | 100 | 0 |
| cart, 3 pieces | 1.03 (1.02 to 1.06) | 2.10 (2.00 to 2.11) | 0.000 | **600** (593 to 645) | 480 | 31 | 100 | 340 |
| pay screen | 1.04 (1.04 to 1.05) | 2.28 (2.14 to 2.40) | 0.000 | **674** (423 to 700) | 154 | 46 | 100 | 0 |
| privacy | 1.48 (1.43 to 1.53) | 1.48 (1.43 to 1.53) | 0.000 | **215** (184 to 249) | 115 | 7 | 100 | 0 |

Repeated later, the failing pages alone with a text-only control page (0.33 s, 0 ms blocking): type page 3.98 s,
festival page 4.02 s, cart with pieces 579 ms, pay screen 587 ms, home 221 ms, privacy 186 ms. The product page with
5 photos is at the line (2.52 s): no piece has more than one photo today.

## 2. Script per page, gzipped (1 KB = 1000 bytes)

What the browser asked for, sized from the built files. Every page loads about 6.9 KB of shared script; "over that" is
the total minus 6.9.

| Page | All scripts KB | Over the shared part | Largest files |
| --- | --- | --- | --- |
| home, product, contact, privacy | 6.9 to 7.3 | under 1 | form-checks 2.6, bag 1.3 |
| shop, festival page | 18.7 | 11.8 (under 15) | preact 4.5, FilterBar 2.7 |
| cart | 32.8 | 25.9 | checkout 19.1, preact 4.5 |
| pay screen | 48.8 | 41.9 | checkout 19.1, QR 9.6, Placed 6.3 |
| custom order (closed) | 25.0 | 18.1 | form 9.0, preact 4.5 |
| bulk order (closed) | 28.3 | 21.4 | form 9.0, preact 4.5, bulk-form 4.4 |
| order status (closed) | 20.0 | 13.1 | page 4.6, preact 4.5 |
| payment link (closed) | 32.8 | 25.9 | QR 9.6, preact 4.5 |

Against the known numbers: only the checkout's own file can be compared (19.0 then, 19.1 now). The other records count
different sets of files, so no growth is claimed or ruled out for them.

## 3. Contrast, names, focus, targets, motion

36 states: every open page, menu open, filters open, occasions without pieces, product sold out and added, cart empty,
full, with form errors and with a failed order, pay screen with and without the code, and the closed pages (custom,
bulk, status, payment link) with their errors and results.

| Check | Result |
| --- | --- |
| Text contrast 4.5 (large 3) | pass, no text under the line; dark-phone setting tried on 4 states, pass |
| Name for each control and picture (Chromium's accessibility tree) | pass |
| Language, title, one h1, heading order, main, ids | pass |
| Focus ring on every Tab stop, at least 3:1 | pass |
| Targets 24 px (AA) and 44 px (our standard), links inside sentences left out | pass |
| Hover | pass by reading the code: `:hover` only changes colour |
| Reduced motion | fail: fault 3 |
| 200% text | fail: fault 2 |
| Keyboard open (cart fields, 360 x 380) | pass |

## 4. Phones

Each state at 320, 360, 390, 412 and 430 px, and 320 and 360 with 200% text: no page scrolls sideways, nothing is cut
off, no control is covered at its middle except fault 2.

Seen and not counted as faults: the cart's count badge stands 8 px outside its button on purpose; at 320 px with 200%
text "Jewellery" and "Raksha Bandhan" reach into the margin but stay on screen; one sentence each on terms and shipping
is 1 to 3 px wider than its box; on contact the email address breaks inside "gmail.com" at 200%.

## 5. New tests

`e2e/nfr-pass.spec.mjs` (27 tests) with the checks in `e2e/nfr-scan.mjs`. They run on android-small only; 20 to 42 s
with one worker. One test shows that each check finds a planted fault. Two are marked `test.fail` for faults 2 and 3;
with the repair put into the built copy they reported "expected to fail, but passed", and a pale colour put into the
built about page turned its test red. `playwright.config.mjs`: one line in `NOT_ON_IPHONE`.

Screenshots are not compared in CI (fonts differ between Windows and Linux), so that line of NFR-9 is still open.

## Not checked

A real phone, a screen reader, Instagram and WhatsApp in-app browsers, iPhone Safari, landscape, a real keyboard, the
real Lighthouse score, `/shop/jewellery/` and `/shop/gifts-combos/` for speed (same cards as rakhis), the test Google
Sheet, the whole Playwright suite.

## Run again

`npm run build` with a local `PUBLIC_API_URL`, then `node work/NFR-PASS/measure/serve.mjs dist:4551 ...` and the
scripts beside it; the head of each script says what it needs. The closed pages were built into `uat/` with the switch
changed only in what Vite reads (the configs of L4-1, L5-1 and L6-1).
