# Brief: SHOP-FIX, every control of the shop pages works on every device

Risk: medium. Model: Opus 5.6. Branch: `task/SHOP-FIX-controls`, cut from `release/launch`, PR base `release/launch`.
Source: Suhas, 31 Dec 2026: "work on each of the functional issue, fix them". GitHub issue 128, `work/release-launch/LATER.md`.

## Files
Yours: `src/components/layout`, `shop`, `home`, `request`, `policy`, `campaign`, `ProductCard.astro`, `RelatedProducts.astro`,
`src/layouts`, `src/scripts`, `src/styles` except `checkout.css`, `src/pages` except `cart.astro`, `scripts/`, their tests.
Not yours (another agent works there now): `src/components/checkout`, `paylink`, `status`, `src/lib/upi.ts`, `apps-script/`.
Never edit product data, product text or product pictures (owner only).

## Only function tonight
How things LOOK on tablets and computers (menu links in a row, page column, card row, hover, hero) comes after this task with
new drawings that Suhas approves. Do not redesign here. Repair what does not work, misleads or gets in the way.

## Known faults to repair
1. Header menu: a press outside does not close it. Close on a press outside, on focus leaving it, and when coming Back to the page
   from the browser's memory. Escape keeps working. Without JavaScript it works as today.
2. "Filter and sort (1)" counts the topic of the page itself on type and occasion pages.
3. Empty festival and occasion pages (`/occasions/diwali/`, `navratri`, `ganesh-chaturthi`): the buyer chose no filter. Look at what they
   say now; it must read as "no pieces yet" with one clear way on, never as a failed filter.
4. "Added to cart" message: long names make a three-line oval over the text (`BaseLayout.astro`, `#toast`). Reduced motion stays respected.
5. "Add to cart" pressed twice within about half a second adds two. Ruling: count it once, and say so on the button for that moment.
   Plus and minus stay exact.
6. "Add to cart" does nothing when the script file did not load. The buyer must see a way to order (WhatsApp).
7. Cart icon: while an unpaid order is kept on the device, show it (small dot, and in the accessible name), so she finds the pay
   screen the next day. Read the key through the existing function; do not change the checkout files.
8. Words for the device: `bulk-form.tsx` ("on this phone"), `PhotoField.tsx` and `privacy.astro` ("on your phone", "from this phone"),
   `Gallery.astro` ("Swipe or tap"). Say "this device"; "Swipe or press".
9. The type checker names 3 errors in `src/` (run `npx tsc --noEmit`). Repair those in your files.
10. The bulk page coming back from the browser's memory: its test is skipped. Repair and switch it on.
11. `scripts/make-placeholders.mjs` makes no `.webp`, so its placeholders fail the content check.

## Then look for more yourself
Before you repair, use every page as a fresh, suspicious tester in a real browser: every link, button, chip, fold, plus and minus,
copy button, share, sort, filter combinations with Back, Forward and reload, sold-out piece, search engine address with odd query,
404, custom and bulk forms (they are switched off by `open.ts`; test them with the switch on in a throwaway build, never commit it on),
photos of all kinds, keyboard only, 200% text, JavaScript off, slow line, storage blocked.
Android, iPhone and desktop projects, and the shapes 820x1180, 1180x820, 980x1743 (desktop site), 844x390, 1920x1080.
List what you find with steps and proof, repair what is a fault in your files, hand the rest back. Put pure looks in a separate list
"for the drawings".
