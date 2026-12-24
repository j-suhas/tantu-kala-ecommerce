# breaker: L3-1 part B (24 Dec 2026) · Opus 5.6 · seed L3-1-B

Under test: `origin/task/L3-1-b-pages` at `11f872f`. Slot 27, own configuration in this folder (ports 4591 to 4594, fake 9057).
Run: `npx playwright test -c work/L3-1/tests/b/playwright.config.mjs`. Do not run `orders` and `memory` side by side: they share one fake sheet.
Rounds: core up to the saved order, edge, attack; wildcard 1 devices (Marathi, 412x915, offline after the press); wildcard 2 perf (careful buyer, 360x800,
offline after the press). Both engines: Chromium 360 px, WebKit iPhone 14.

| # | Sev | Finding | Steps | Expected | Actual | Test (fails now) |
| --- | --- | --- | --- | --- | --- | --- |
| B1 | Major | An order for a total she has not seen. The press itself takes the cursor out of the quantity field, the bag changes, and the click then counts for the new total | One piece of 200. Type 2 in the quantity, tap "Place order for ₹289" | Hard rule 5: final total shown, then recorded. `CheckoutApp.tsx` `place()`: "what she sees must be what is sent" | Order saved for ₹489. The total cannot change after that. With 4 pieces the offer line appears, the button moves away and nothing is sent, by luck | `money` "quantity 2 typed" (3 cases, both engines) |
| B2 | Major | New pincode, old city and state in the order | Order fails once (busy or no answer), "Back to your bag and details", correct the pincode. The lookup works. Place order. The same after a page load | The hint at the field: "City and state fill in from this." | Sent: 700001, Old City, Old State. `usePlace` in `Details.tsx` forgets which city it filled in itself when the form is drawn anew, and takes it for typed text. Also, when the lookup fails after a correction, the old city stays (without any reload) under "We couldn't look this up. Type your city and state below" | `hostile`, three tests with "pincode" |
| B3 | Minor | The notice at the button goes on naming an old total | "Prices were updated. Your new total is ₹640", then one piece more | One total on the page | Notice ₹640, button ₹800. The order is right (800). The same with "A piece sold out. Remove it from your bag" after she removed it | `money` "new prices, then another bag"; `wild` "A piece sold out" |
| B4 | Minor | A message of the server moves to another piece | Server refuses `items[0]`, she removes that piece | The message goes with it | The next piece now says "Please check this piece, or remove it" and the notice names it: she may remove a good piece | `hostile` "a message of the server at line 1" |
| B5 | Minor | "Not confirmed" for an order that is there | The same bag in two tabs, both pressed; tab 2 loses all its answers | Tab 2 shows the order of tab 1, as it does when it is not busy | Tab 2: "Try again" without that button, then "Your bag is empty" without a link to the unpaid order. Its WhatsApp text has only name and city: no pieces, no reference. Her name and city also stay in that tab. A page load repairs it. `onStorage` is skipped while busy and not made up for | `orders` "two tabs press together and one"; `privacy` "one answer lost" |
| B6 | Minor | A failure screen goes away by itself | Tab 1 shows "Your order is not confirmed" after a refusal. A checkout starts in tab 2 | It stays until she acts | Tab 1 is back at the bag with a working button and no word about the failure. Her text is still there | `privacy` "typing goes on" |

Result: 0 Blocker, 2 Major, 4 Minor, 0 Nit

## What held

1. **Two orders or none.** Six presses, Enter and submit from a script; reload, closing and leaving while sending; two and three tabs; offline and online; three lost
   answers; 20-second answers; a second order for the same piece (rightly two). After a closed tab the same details give the same order, other details give
   "We may already have this order", never a second row. Real page memory of Chromium while sending: one order and its number.
2. **Amounts.** 60 random steps (50 messages) on each engine, bag changed in another tab, code that ended at midnight, new prices then another bag, code typed over or cleared:
   sent = button. Those steps leave the field first, so they do not see B1. Button, sheet and screen agree (real script). 33 kinds of rubbish in storage: no crash; an amount
   written into storage by hand goes to the server as it is shown, and the server decides.
3. **Personal data.** After an order and after "I have sent it": nothing in both storages, history, address, title, cookies, databases, page text, links or console, also after a load and
   Back. The pincode service gets the pincode only, no referrer. WhatsApp gets name, city, pieces with choices, total and six signs of the key; no phone, address, note or gift words.
   After closing the tab only the bag stays, with its engraving (LLD-04 section 6).
4. **Hostile text.** Tags, direction signs, 500 signs without a space, emoji, Marathi, Tamil in every field, product name, label, option, offer label, pincode reply and server message: shown as
   text, nothing runs, nothing sticks out at 320 px. Marathi digits get a message that helps.
5. **'whatsapp' and 'Site' (unknown word).** With an old draft and a waiting order in storage, forced submits and Enter: no request but GET.
6. **'old' build.** 42 pages; none of the storage names, texts, classes or `order.create` in it; the same search finds them in the 'site' build.

Slow phone (400 ms delay, 4 times slower): button ready after 6.5 s, layout shift 0. No answer: gives up after 32.5 s.

## Not covered

- A real phone, a real iPhone keyboard (whether a tap there leaves the quantity field), TalkBack, in-app browsers, storage limits, the test Google Sheet.
- Page memory (Back) of an old bag page after a later order: Chromium would not use its memory there and Playwright's WebKit did not in my try. Tested with a made-up event only.
- Autofill of the hidden "Company" field by a browser: filled by hand it gives "We can't take this order on the site just now"; the next press works.
- Two tabs that write the key in the same millisecond. Orders at midnight on the server. Festival warning.
- Payment, by order of the lead.

## Later

- LLD-04 section 2 names the events `checkout_start`, `order_placed`, `place_failed`, `bulk_pitch_shown`; no page sends them yet.
