# journey — REL (26 Dec 2026) · model Sonnet 5.6 · seed REL

Branch tested: `origin/task/NFR-PASS-measure` at 69deebb. UAT.md read from `origin/release/launch` (it is not on the
tested branch). Slot 18, local fake sheet, made-up names (`UAT-…`) and phone numbers from `tests/contracts/load.mjs`.
Public pincodes (411001, 110001, 560001) went to the real pincode service.

Rounds: core, flows, explorer, wildcard owner-ops (pay less than shown; 320 px, 200 % text, sheet 5 s slow),
wildcard devices (double taps, leaves mid-payment; Samsung Internet user agent 360x780, dark, landscape).

## Path map
Entry (home, shop, product link with utm, occasion URL, unknown URL) → product → toast / "Go to cart and checkout"
→ /cart/ (bag, code, gift, details, total) → placing → pay screen → "I've paid" → thank you → "Start a new order".
Side paths: unpaid order kept → /cart/ → old pay screen → "Back to your cart"; not confirmed → "Try again";
26 pieces → quote on WhatsApp; sold-out or removed piece in an old bag → button off.

## Findings

| # | Sev | Finding | Steps | Expected (source) | Actual | Proof | Test |
|---|---|---|---|---|---|---|---|
| J-1 | Major | The owner's test run has no "Test shop" line, and shows the real UPI ID, a working UPI link and a QR code | `npm run uat` or `uat:phone`, place an order | UAT.md: "Do not pay in any test. Every test page says so at the top." | No such line on /, /shop/, /cart/, /terms/ or the pay screen; `upi://pay?pa=…` is live. The line is built only with `PUBLIC_PREVIEW=1` (Cloudflare previews) | `data-testid="test-shop"` count 0 on dev, built and network-address runs | `tests/uat/rel-journey-test-banner.test.mjs` (fails now) |
| J-2 | Minor | The run names the wrong checklist | `npm run uat` | UAT.md is the launch checklist | "What to test: work\release-r1\UAT.md" (newest file time wins, `scripts/uat/uat.mjs:136-143`) | seen on dev and phone runs. Not checked in a fresh folder of release/launch, where both files exist (worktrees are lead-only) | none |
| J-3 | Minor | With an unpaid order on the phone, the cart hides new pieces behind the old pay screen | place, do not tap "I've paid", add another piece, open the cart | the new piece is easy to reach | old order's pay screen first; "Back to your cart" is at y=1360 on a 740 px screen. The same for a second person on a shared phone | `journey-J3-cart-after-order.png`; `Placed.tsx:223-224` | none |
| J-4 | Minor | A gift sender has one phone field and no way to tell whose number to give | fill the form for someone else | updates reach the buyer, the gift stays a surprise (no requirement says which; owner's call) | "a mobile number in India", "We use it for updates about this order" | `Details.tsx:141` | none |
| J-5 | Nit | A double tap on "Add to cart" adds two | product page, double tap | one tap's worth | quantity 2, seen in the bag and total before ordering | run p1: order of 2 sets, ₹593 | none |
| J-6 | Nit | `uat:phone` while `uat` still runs ends in a raw `EADDRINUSE` crash | run both | a plain sentence | Node stack trace | run on slot 18 | none |
| J-7 | Nit (test run only) | Over `uat:phone` (plain http) the Copy buttons fail and the contact Copy button is hidden | phone address, pay screen, "Copy UPI ID" | UAT.md does not say so | "Copying did not work here…" | run on the network address, `isSecureContext` false | none |

Smallest repair for J-1: `scripts/uat/uat.mjs`, after line 81: `if (!ci) env.PUBLIC_PREVIEW = '1';` (not tried).
The test needs about a minute, because it builds the site. If the lead prefers to change only the words of
UAT.md, drop the test.

## Corrections for UAT.md
1. Start: say that on the computer and phone runs no page says "Test shop", and that the UPI ID is real: do not scan or tap Pay.
2. Start: stop `npm run uat` (Ctrl+C) before `npm run uat:phone`. On the phone the Copy buttons do not work; that is the test address.
3. Start: the printed "What to test" line can name `release-r1`; use `work/release-launch/UAT.md`.
4. Section 1: no link leads to a festival page, and Diwali is dimmed in the shop filter (it cannot be picked).
   Give the addresses: `<Site>/occasions/raksha-bandhan/` and `<Site>/occasions/diwali/`.
5. Section 3, "Wi-Fi off": the message is "Your order is not confirmed"; turn Wi-Fi on again and press "Try again".
6. Section 4: `[OWNER: …]` also shows on the home page, product pages and the cart.

## What held
- Sections 1 to 4 otherwise match: filter and sort counts and price order; no sideways scroll; total follows
  quantity and wrap (₹30 once); pincode fills city and state; pay amount = button = sheet row = link `am=`;
  one row and one email; "I've paid" gives `Payment claimed`, once, also with double taps.
- Core sum by hand: 162 + 153 + 89 + 30 = 434, the same everywhere.
- Offline and leaving during a 5 s send: "not confirmed", bag kept, "Try again" gives exactly one order.
- A total changed on the wire is refused ("Prices were updated"); a price written into the stored bag and a
  negative quantity change nothing in the server's sum.
- utm names reach the row; "+91", leading 0 and spaced phone numbers are accepted; Devanagari digits are refused
  with a clear sentence; Devanagari and emoji text is kept.
- Back, Forward, reload, next day: the unpaid order comes back with its number. After "I've paid" new pieces open
  the bag directly. Form fields are empty after an order.
- Shared phone, two tabs: "There is another order from this phone"; each claim lands on its own row.
- 200 % text, 360 and 320 px: no overflow, focus goes to the problem box and the title.
- /pay/, /order-status/, custom and bulk addresses answer 404. 26 pieces becomes a WhatsApp quote.

## Not covered
UAT section 5 (test Google Sheet) · Cloudflare preview · real Android, Samsung Internet, Instagram or iPhone, and
WebKit (Chromium with user agents only) · a real UPI app · adding or editing a product and owner edits in the
Sheet (owner-ops charter: only the tamper part was run) · order ages of 72 hours and 7 days · a running festival
(the list is empty) · a fresh `tk-uat` folder.
