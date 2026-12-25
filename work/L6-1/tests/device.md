# device and look: L6-1 part B, `/pay/` (2026-12-25) · model Sonnet 5.6

Code tested: `task/L6-1-b-page` at 83424bc. Rounds: core charters of devices, speed and access; look against `pay-link.html`; two persona rounds from the brief (in place of the two drawn wildcards, `owner-ops` and `data`, which were not run). The `core.md` order run was not done: the page places no order.

**Result: 0 Blocker, 1 Major, 8 Minor, 4 Nit. Not ready until Major 1 is repaired.**

Tests: `l6-1-device.spec.mjs`, 3 tests, all red now (Major 1 twice, Minor 1).
`TK_UAT_SLOT=49 npx playwright test -c work/L6-1/tests/playwright.config.mjs --project=android-small`

## Major

**1. No "Do not pay again" when she pays without the UPI button and is back within a minute.**
- Steps: 360 x 640 (also iPhone 14). Open the link, tap "Copy UPI ID" (or open the QR code to save it), leave for the UPI app, come back after 30 s.
- Expected (brief): the line "shows after every new check with the same amount and on return from the UPI app".
- Actual: no line, no new question. The page is where she left it: "Paid already?" is above the screen (Chromium: -179 to -84 px; iPhone: -85 to 11 px) and the pay button is on screen (iPhone: 85 to 133 px). The page itself sends her this way ("Copy the UPI ID and the amount into your UPI app, or scan the QR code from another phone").
- Cause: `paying` in `PayLinkApp.tsx` is set only by a click on the `upi:` link.
- Smallest repair: set `paying.current = true` whenever the page becomes hidden on the pay screen (in `seen`), in place of the click handler. Back from WhatsApp or the terms then shows the line too, which does no harm.

## Minor

1. **320 px: "Message us" hangs outside the warning box**, at x = 1 px (box from 16); at 200% text at x = -3, partly off the screen. `checkout.css` pulls links in every notice left to stand under an icon (below 340 px); this box has no icon. Repair: `:global(.pl-line .co-link) { margin-left: 0 }` in `paylink.css`, after that rule wins.
2. **A tap on an old answer does nothing and does not say so.** Read for more than a minute, tap "Copy amount" or "Pay": it asks, then says "Have you just paid? Do not pay again ... Not paid yet? The amount is still right." Nothing was copied and no app opened; nothing says "tap once more". With the keyboard the focus goes to the warning. A slow reader may think she has paid, or paste something older. Repair: one sentence in the box after such a tap ("Nothing was copied yet"). Word it so that it does not invite a second payment.
3. **"Pending" is not covered.** A UPI app that says "pending" leaves her asking whether she has "just paid"; "Not paid yet? The amount is still right." can read as yes, pay. Repair (text): "Paid, or does your app say pending? Do not pay again."
4. **A changed amount is silent for a screen reader.** After the new check the focus goes to the heading "Pay for your order"; "The amount of this order has changed" is a `role="note"` that nothing reads out. Repair: focus that notice.
5. **The warning is likely read twice the first time**: the line is inside `role="status"` and gets the focus in the same change (observed: one focus event and one live change). Not heard on a real screen reader. Repair: drop one of the two for the warning.
6. **Laptop 1366 x 768 (657 px of page): the QR code is cut off** on the first screen (446 to 686 px), and after a click back on the window 497 to 737. A parent must scroll before the phone can read it. Repair: less space above the code on wide screens (the sentence under the reference).
7. **Back from the UPI app with no network, the order number is gone.** The "could not open" screen shows no reference, and its WhatsApp message says only "my payment link does not open", although an earlier answer had confirmed the link. She may just have paid. Repair: keep reference in screen and message when `amount` is already known.
8. **If the first script file is lost, the page says "Loading" for ever**, with the key still in the address and no "This page did not load". "Not loading? Message us" is there, and a reload works. Repair: none cheap under the policy; accept and write it down.

## Nit

1. While it checks again, landscape 740 x 360 has "Checking your order again" below the screen (374 px) when she is at the top; at 200% text neither it nor "Paid already?" is in sight. The warning is in sight after the answer, in every size tried.
2. While it checks, "This is the full total for your order" stands with no total.
3. A second link in the same tab leaves one Back press that does nothing.
4. "Not valid" and "Too many tries" have no "if you have paid, do not pay again" (no way to pay there).

## Held up (run, seen)

- 320, 360, 412, 568x320, 740x360, 915x412 at 100, 130 and 200% text, long payee, ₹1,00,000: no sideways scroll; 2 px overflow inside the pay column at two landscape sizes, not visible.
- Back after 5 s, 2 min, 15 min through the UPI button (Chromium, iPhone WebKit): warning in sight without scrolling, no control at the old finger position. Turning the phone while it asks: same.
- Three returns: warning each time. Two tabs, two links: each keeps its own order. Second link while the first loads: only the second shows. Reload while loading: "open your link again". Offline in the middle and back: offline screen, then pay screen with the warning.
- Three taps on an old answer send no `upi:` link. A double tap on a fresh answer sends two (as in the checkout).
- Keyboard: order logical, ring visible on every control, Enter and Space open and close the QR code. Lowest text contrast measured 5.48:1 (pay, hover, copied, copy refused, changed, rest). Forced dark readable.
- 400 kbit/s, 2 s delay, CPU 4x: heading 2.4 s, address clean 6.9 s, pay screen 12.5 s (2 s of it the pretend script), QR 15.5 s, about 213 KB.
- Switch closed, this branch against 8cd7752: same list of files, no `/pay/`, nothing of it in the sitemap or any asset. Differences: build ID, random `astro-island` ids, and the `/pay/*` rule in `_headers`.

## Not covered

A real phone, a real UPI app, TalkBack, VoiceOver, the WhatsApp in-app browser, Samsung Internet, the script at Google, Cloudflare's headers, Lighthouse, axe (not installed), forced colours. Widths 768 and 1024, reduced motion, no-JavaScript and the frame block were left to the builder's suite, which was not run again.
