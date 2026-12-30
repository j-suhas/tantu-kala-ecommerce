# SHOP-FIX: what the fresh check found

Checked on 31 Dec 2026 on the built test shop (release/launch at 82982f1), before any repair. Browsers: Chromium as Android
360x800 and desktop 1366x768, WebKit as iPhone 14. Real phones were not used.

All 42 built pages were opened at 360x800, 820x1180, 1180x820, 980x1743, 844x390, 1920x1080 and at 320 px with text twice as large.
No page error, broken link, broken picture, sideways scroll, control under 44 px or double id.

## Known faults, seen again

| No | Seen |
| --- | --- |
| 1 | The menu stays open after a press outside. After that press Escape does not close it either: it listens only inside the menu. |
| 2 | `/shop/rakhis/`, `/occasions/diwali/`: "Filter and sort (1)" before anything was chosen. |
| 3 | `/occasions/diwali/`, `navratri`, `ganesh-chaturthi`: "Filter and sort (1)", "Showing 0 pieces: Diwali", "Nothing for Diwali yet". |
| 4 | The message has 2 lines at 360 and 390 px and lies over the text. Its corners are already small, not an oval. |
| 5 | One press and then a quick double press: 3 in the cart. |
| 6 | Script files blocked: the button stays off for good and nothing says why. |
| 7 | No sign of an unpaid order on the cart icon. |
| 8 | The words "phone", "tap" as listed in the brief. |
| 9 | `tsc` names `UpiPay.tsx` (2), `products.ts`, `site-data.ts`, `api-send.ts` (2), `content.ts` (2), `build.json.ts`. |
| 10 | The test of the kept page skips itself in 2 of 6 runs on android-small ("masked"), and passes in the others. |
| 11 | `make-placeholders.mjs` writes a .jpg only. |

## New faults

| No | Level | Steps | Seen | Expected |
| --- | --- | --- | --- | --- |
| N1 | Major | `/shop/`, chip "Gifts & combos", reload, Back | "Showing 26 pieces" over 3 cards, heading "Gifts & combos" | all 26 cards |
| N2 | Minor | Keyboard: "Clear all", or a button of the empty list | The focus is lost (back to the top of the page) | it stays at the filter |
| N3 | Minor | `/shop/?sort=new` while no piece has a date | The sort box is blank | "Featured" |
| N4 | Minor | JavaScript off, `/shop/rakhis/`, chip "Raksha Bandhan" | `/shop/?type=...&occasion=...` shows every piece | a page that holds what the chip says |
| N5 | Minor | `/contact/`, "Copy", the browser refuses | Nothing happens | she is told, and can copy by hand |
| N6 | Major | Storage blocked, "Add to cart" | "added to cart", number 1; the cart is empty | she is told, with a way to order |
| N7 | Minor | `/occasions/raksha-bandhan/` (it holds every piece), the chip "Raksha Bandhan" taken off | The address is `/shop/`, heading and title still say "Raksha Bandhan" | the page of that address |
| N8 | Major | A filter chosen, then "Skip to content" (or any link inside the page) | All pieces come back while the address still names the filter | the choice stays |
| N9 | Minor | A piece with 4 photos, three small photos pressed, Back | Back goes photo by photo, 3 presses before she leaves | Back leaves the page |
| N10 | Minor | Keyboard: Menu open, Tab past the last link | The menu stays open over the page | it closes |
| N11 | Minor | `/contact/`, "Copy" on iPhone | "Copied" is drawn across the edge of the button; screen readers find the word before anything was copied | the button itself says it |

## For the drawings

- The message "added to cart" lies over the text at the bottom of the page.
- "See all pieces: 26 pieces" says pieces twice.
- iPhone, only when the page is loaded anew on Back: with the filter panel open before, the list comes back about one panel higher.

Fine in all three browsers: odd addresses (`?type=` empty, twice, capitals, broken signs, `utm_`), 404, quantity 0, -3, 2.7, 1e3, 99999 and empty,
a piece with stock 3, a piece with choices (missing, too long, right), the festival page with a running festival, menu at 844x390 with
large text, Back to a sorted list. The custom and bulk forms were tested in a throwaway build with the switch on: 50 and 71 tests on android-small.

## What became of them

| No | Result | Proof |
| --- | --- | --- |
| 1, 2, 3, 5, 6, 7, N1 to N11 | repaired | `e2e/shop-fix-device.spec.mjs`: 19 of 22 tests red before (android-small), 66 of 66 green after on android-small, iphone, desktop |
| 4 | repaired: one line, a long name is cut with "...", "added to cart" always shows | the same file, at 320 px (also with large text) and 360 px |
| 8 | repaired in the files of this task | "There is another order from this phone" is on the pay screen, not in this task |
| 9 | nothing to repair here: the 3 errors are in `UpiPay.tsx` (1) and `src/lib/content.ts` (2), both outside the file scope. The others went away once Astro had written its types | `npx tsc --noEmit` |
| 10 | repaired: the page was always fine, the test left it with the cursor in a filled field, and Chromium then keeps no page (IgnoreEventAndEvict) | 16 of 16 on android-small and desktop, no skip left |
| 11 | repaired, not tested | see rulings.md, 1 |
