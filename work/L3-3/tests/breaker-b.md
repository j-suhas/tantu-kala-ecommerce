# breaker, L3-3 part B (26 Dec 2026) · model Opus 5.6 · seed L3-3-b

Tested: 780f0b6, with the fake Sheet of 934f262. Every result that needs an order was made with that newer fake.
Rounds: core (the whole path), edge, attack, wildcard visual (impatient, 360 x 800, dark, less motion, no signal after the press), wildcard devices (25 pieces, 320 px, 200% text, about Fast 3G).

How: the site of `origin/main` was built and served, the new site took its place under the same address while pages stayed open. Old pages sent to the old `Code.gs`, new ones to the new files. Unit attacks: `tests/unit/l3-3-switch-breaker.test.ts`. Browser: `e2e/l3-3-switch-wild.spec.mjs`. Whole path and stock: `work/L3-3/tests/switch/` (commands at the top of `run.mjs`).

| # | Sev | Finding | Steps | Expected | Actual and proof | Test |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | Major | Pieces of the old cart double | A page of the new site is open. A tab of the old site adds 2 pieces. The cart opens in another new tab | 2 pieces (ruling 41: "joins the new cart, once") | 4 pieces. Chromium 25 of 25, WebKit 0 of 25. Also when two new tabs load in the same moment with an old cart: 11 of 15 (0 of 15 when 100 ms apart). Cause: `getBag` writes the new cart, then removes the old one; the other tab hears of the first step, and its `storage` listener calls `getBag` while the old cart is still there | e2e F1, unit F1 |
| F3 | Major | The live build accepts any text as `PUBLIC_API_URL` | Build as `main` with an example, a word, another host, http, `/dev`, the editor's address, no `/exec`, or the address of the old script | The build stops, as it does for `PREVIEW_API_URL` (`checkShapes`), so that no live site without orders goes out (ruling 6) | `orderAddresses` takes all eight; a build with the word `later` ends with exit 0 and `check-dist` finds nothing. In the shop every order then ends in "Your order is not confirmed" and WhatsApp. No wrong payment | unit F3 (8) |
| F2 | Minor | The box about the old order pushes the pay button off the first screen | Old unpaid order on the phone, then a new order, 360 x 640 | Ruling 30: pay button on the first screen | Button ends at 733 px, without the box at 532. The first thing after "Place order" is another order with another amount; on the failure screen it stands above "Your order is not confirmed" | e2e F2 |
| F4 | Minor | Storage full while the cart moves: pieces double or come back | Old cart, no room for the new one, then room again and a change; or an order with a piece left | Never double, never back after an order | 4 instead of 2 on the next page; the ordered pieces are back. Only with a storage of a set size in unit tests, not in a browser | unit F4a, b, c |
| F5 | Minor | Offer bar for a piece nobody can order | The only full-price piece is made to order with `stock: 0` | No bar: every page and the cart say "Sold out" | The bar shows. `mostOf` in `campaign.ts` looks at stock only for `available` | unit F5 |
| F6 | Minor | Festival shown with nothing to order | The only piece with its tag has `stock: 0` | Hidden, as with `sold-out` (`campaign/pieces.ts`: "listed and not sold out") | Header line and `/occasions/diwali/` are there | unit F6 |
| F7 | Minor | The order script takes an order for a piece with `stock: 0` | Send the order a page would send that was opened before the stock went to 0 | `ADD-CONTENT.md` line 61: "nobody can order it" | Saved, ₹720. `/pricing.json` says `available`. DEFAULTS row 33 leaves stock out of the script on purpose; the guide promises more | `switch/run.mjs` |
| F9 | Minor | The form of an old page goes dead | Fill in the old form, open the new site in another tab, go back, "Place order" | The old path still takes the order | Nothing happens and nothing is said: the new page took the cart away. After a reload the pieces are there, the typed address is not | seen with the real old site, no test |
| F10 | Minor | `LAUNCH-CHECKLIST.md` steps 3 and 14 do not fit the build | Follow them | A live build | Step 14 puts `PUBLIC_API_URL` at Cloudflare, but the build wants it in the committed settings. Step 3 puts the test script in `PUBLIC_ORDER_WEBHOOK_URL`, and Cloudflare gives that to `main` too. Both stop the live build; nothing wrong goes online | read, and `build-target.test.ts` |
| F8 | Nit | An old order with a date in the future stays | `ts` 400 days ahead | Gone after 3 days | Stays until that date. The box cannot be closed | unit F8 |

## Smallest repairs

- F1 and F4: in `getBag`, `if (v1.set(v1.get())) v1.clear(); else moved = true; stored.set(all);`. The first call only proves that storage can be written. Tried in a throwaway copy: all tests of F1 and F4 and all 46 of `bag.test.ts` pass, and the race in Chromium went from 25 of 25 wrong to 0 of 25.
- F3: run the shape check of `PREVIEW_API_URL` on `PUBLIC_API_URL` for `main` too, with host `script.google.com` and `/exec` at the end, and stop when it is the same script as `PUBLIC_ORDER_WEBHOOK_URL`.
- F2: put the box after `#checkout`, or show it only above the cart.
- F5, F6: count `stock: 0` as sold out there. F7: write `sold_out` in `/pricing.json` when `stock` is 0; both scripts know that word.
- F8: also refuse a `ts` more than an hour ahead. F9: nothing safe on our side; tell Suhas.

## Held

- Whole path, sale piece x 2, full-price piece, wrap, code of 30%: by hand ₹704 = cart = button = pay screen = UPI link = QR code read from the picture = sheet (824, 150, 0, 30, 704) = email = Mark paid. Status Placed, Payment claimed, Paid, one row. After a reload no way to pay.
- An old page that orders after the switch: ₹800 shown = UPI = sheet = verified, `Match?` YES, with the old `Code.gs` and with the one of this branch, both against the new `/pricing.json`. "I've paid" reaches the row. Pieces and prices of the shop did not change since `origin/main`.
- The old tab adds a piece while the new cart stands there: the first press orders nothing and shows the new total, the second orders all of it once.
- Old and new order together: one UPI amount, that of the new order. The old one has no way to pay.
- Builds: `main` as committed today stops; `main` and a laptop with the preview flag stop; a preview without an address leads to WhatsApp, with one it orders there.
- Stock 0: shop list, page, search data and cart all say sold out, without a button.
- No answer after a double tap: no way to pay, one key, then one order; a piece added later stays in the cart.
- 25 pieces can be ordered, 26 is a quote; nothing cut at 320 px and 200% text.

## Not covered

- That `origin/main` is what is live today is assumed, not checked. No real phone, UPI app, Google Sheet or Cloudflare build.
- What the live copy of the old script answers to a new message (F3) is read from its code ("no items"); in the test the fake failed first.
- `PUBLIC_PREVIEW_WITHOUT_ORDERS` inside the committed production settings: agents may not edit that file.
- A misspelt word at the switch and `'whatsapp'`: the tests of the builder cover them, I ran no attack of my own.
- A full storage in a real browser; mockup comparison in the visual round.

Result: 0 Blocker, 2 Major, 7 Minor, 1 Nit
