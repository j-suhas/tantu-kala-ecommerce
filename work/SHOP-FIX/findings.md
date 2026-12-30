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
| 10 | The test of the kept page skips itself in 1 of 6 runs on android-small ("masked"), and passes in the others. |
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
| N7 | Minor | A piece's topic chip taken off on its own page | Heading and address no longer agree (read in the code, to be tested) | the page of that address |
| N8 | Minor | A filter chosen, then "Skip to content" | The choice may be lost (read in the code, to be tested) | it stays |

## For the drawings

- The message "added to cart" lies over the text at the bottom of the page.
- "See all pieces: 26 pieces" says pieces twice.
