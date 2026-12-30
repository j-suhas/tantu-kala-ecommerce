# Brief: PAY-DEVICE, everything that can go wrong on the way to paying

Risk: high (money path). Model: Opus 5.6. Branch: `task/PAY-DEVICE-fix`, cut from `release/launch`, PR base `release/launch`.
Source: Suhas, 31 Dec 2026: "work on each of the functional issue, fix them". GitHub issue 127, `work/release-launch/LATER.md`.

## Files
Yours: `src/lib/upi.ts`, `src/components/checkout/**`, `src/components/paylink/**`, `src/components/status/**`,
`src/styles/checkout.css`, `src/pages/cart.astro`, the tests of these (`tests/**`, `e2e/l3-*`, `e2e/pay-shop.mjs`).
Not yours (another agent works there now): `src/components/layout`, `shop`, `home`, `request`, `policy`,
`ProductCard`, `src/scripts`, `src/pages` other than cart, `apps-script/`. Never edit product data.

## Hard rules that stay true
The shown total = recorded total = UPI amount. Nothing says "saved" or "paid" unless the script said so.
"I've paid" is never sent by accident. Threats R-xx in `THREATS.md` for checkout stay closed.
Phones look as today unless an item below says otherwise. Checkout script: not more than 1 KB (gzip) bigger.

## Known faults to repair
1. **Issue 127.** `isMobile()` reads only the user agent, so an iPad and a phone in "desktop site" mode get the QR code first
   and the app button folded at the very bottom, below "I've paid".
   Ruling: decide by what the device can do. Phone user agent → app button first. Else touch without a mouse
   (`(hover: none) and (pointer: coarse)`, or a "Macintosh" with `maxTouchPoints > 1`) → app button first. Else QR first.
   In every case both ways to pay stand ABOVE "I've paid", and the second one is visible as a clear button or heading, not only
   as a fold at the end. A touch laptop with a mouse keeps QR first. The test at `e2e/l3-3-pay.spec.mjs` line 608 asserts the
   fault: correct it. The same on the payment link page.
2. "I've paid" on a weak connection: the button is off for 7.5 seconds without a word. Say that it is being sent, within 300 ms.
3. `taps.ts`: remember presses by `pointerId`. With two fingers, or a key pressed while a finger is held, an early press can count.
4. An unpaid order comes back with each reload after "Back to your cart". Remember the choice for this visit.
5. The QR code library (9.6 KB) loads on phones before anybody asks for the code. Load it when the code is shown.
6. `/pay/`: when the first script file is lost, "Loading" stays forever and the key stays in the address. Order status page: when its
   script does not load, the button is dead without a word. Both must show a clear next step (WhatsApp) by themselves.
7. Words for the device: "saved on this phone" (`CheckoutApp.tsx`), "from this phone" (`Placed.tsx`), "Tap I've paid", "Tap this
   after" , "Tap Apply" (`UpiPay.tsx`, `Placed.tsx`, `CheckoutApp.tsx`, payment link). Say "this device" and "press" or name the button.
8. Cart and pay at 768 to 1023 px: "Place order" and the total must not need a hunt. Only if it is a small change; else say so.

## Then look for more yourself
Before you repair, use the whole path yourself in a real browser as a fresh, suspicious tester: cart, every field, every error,
offers, wrap and gift, Place order (also slow, lost, refused, doubled, two tabs, Back, Forward, reload at each step, rotate the
screen, zoom 200%, private storage blocked), pay screen, "I've paid", coming back the next day, payment link, order status.
Android, iPhone and desktop projects, and the shapes 820x1180, 1180x820, 980x1743 (desktop site), 844x390, 1920x1080.
List what you find with steps and proof, repair what is a fault in your files, hand the rest back.
