# Rulings: L3-1, part A

| # | Ruling | Reason | Cost if wrong |
| --- | --- | --- | --- |
| 1 | A comma in a name is refused with a message. The task text says it is fine | The `name` rule of `contract.json` has no comma, so the server would refuse the order | One character in the contract, the form and the script |
| 2 | Phone: +91, 91, one leading 0, spaces, hyphens and hidden characters go. 0091, brackets, dots and Devanagari digits get "Please write only the 10 digits of your mobile number, using 0 to 9." | LLD-05 §4a rule 4 lists what the client removes, and the brief wants a message for the rest | One pattern |
| 3 | Pincode: spaces and hidden characters go ("110 001") | Common way to write it; no digit changes, and what is sent fits the contract | One line |
| 4 | `tk_last_order_v2` also holds `status`, which LLD-04 §6 does not list | Without it, a reload after "I've paid", or after a repeat that came back as Paid, would show the pay screen again. It is not personal | Remove one field |
| 5 | Extra arrows, not in the drawing of LLD-04 §2: `back`, `unfinished` (page loaded again while placing), `expired`, `cancelled`, `tooOld` with the state `closed`. More with 26 and 30 | §4a and §7 ask for these screens; the handoff of API-1 lets the customer edit after a failure | One table |
| 6 | An offer code is sent only when it gives the offer that is shown | A code of 3 characters or an ended one would otherwise block the order | One line |
| 7 | `orderSaved()` also takes the ordered pieces out of the bag. Changed by 15. Since then a bag can hold pieces after an order, which 26 now deals with | Engraved text must go too (R-26), and a page cannot forget it | One line |
| 8 | After every refusal without Retry (F11) the stored payload goes; key and draft stay. Since round 2 this tab keeps that key too (28). After `INVALID_FIELD` the first send time stays too | The server refused that payload, so sending it again cannot help | One condition |
| 9 | `INVALID_FIELD` on something the customer cannot see (`items`, `clientTotals…`) leads to WhatsApp only | A message at a field that is not there is a dead end | One condition |
| 10 | "Add X more" shows only when every amount from X up gives free delivery | People add pieces, not exact amounts. With some offers 599 is free and 600 is not | Remove one condition |
| 11 | "Add X more" is one more piece, so a bag of 25 pieces shows nothing | The next piece makes it a quote | None |
| 12 | The v1 bag is removed after the move, and only when the new one is really stored | "Moved over once" | A switch back to `'old'` starts with an empty bag |
| 13 | A choice the product no longer has gives a message for the whole piece | Dropping it silently would make another piece than the one asked for | A few lines |
| 14 | `source` (utm values) is not filled in | The brief does not name it and nothing collects it yet | Later task |

## Fix round 1, 24 Dec

| # | Ruling | Reason | Cost if wrong |
| --- | --- | --- | --- |
| 15 | F4: pieces are compared by slug and cleaned choices, and taken out once for each key | Two tabs can get the same order back. The second answer must not take out pieces that were added since | One list of five old keys |
| 16 | F3: when an order is saved the stored key is replaced by a new one, not just removed. `done` keeps the last five keys whose order is saved | An open tab can then tell "ordered elsewhere" (another key) from "storage was cleared" (no key), and keeps its own key only in the second case, or while its own message has no answer (28) | A few lines |
| 17 | F3: a clock that was set back does not end a key | A key that stays can only lead to the question "Is this another order?"; a key that goes can make a second order. Still true with 28 | One condition |
| 18 | Replaced by 27. It said: the page trusts its own memory, because nobody else writes in `sessionStorage` | Wrong: two pages of one tab share it, and the browser can bring the first one back | Personal details came back after an order |
| 19 | F2: a payload that cannot be stored removes the one before, and the draft with it. Its key is written on its own (28) | After a reload Retry would send the details from before the edit | She types her details again |
| 20 | F9: an applied code that breaks the contract also gives a message at the code field | Otherwise every order with it ends in WhatsApp only. The settings test should make it impossible | Three lines |
| 21 | F12: `orderTotals()` replaces `computeTotals()` on the page. It gives the server's numbers for the refused bag, and since 29 also uses its prices for another bag | One object is both shown and sent, so a total she has not seen is never sent | One function |
| 22 | F12: after `PRICE_CHANGED` the "Add X more" line is not shown any more, for any bag, until the page is loaded again | X would come from the old prices | One condition |
| 23 | F10: a line whose choices do not fit is left out whole; the message then says "…and 2 more items" and "Some details are missing here." | Half an engraving looks like a whole one | Text only |
| 24 | F7: only the name gets normal spaces. Other texts keep a no-break space | The contract accepts it there, and texts must arrive unchanged | One line |
| 25 | F13: no "Add X more" above 25 lines | Today that is a quote anyway | One number |

## Fix round 2, 24 Dec

| # | Ruling | Reason | Cost if wrong |
| --- | --- | --- | --- |
| 26 | After a load a message without an answer comes first, then an order that can still be paid, then the bag. The lead's decision names only the last two | She pressed for order B, got no answer and loads again. If the pay screen of the older order A came first, she could pay A's amount for B (the same harm as F1). From there `back` leads to the bag, and the bag links to A | Swap two conditions in `firstStep` |
| 27 | An order leaves its key as `ended` in `sessionStorage`. A page that finds another `ended` there drops what it remembers. After an order drafts are ignored until `checkoutKey()` is called | Works also when the page forgets `pageshow` or a delayed draft fires late | A few lines |
| 28 | A tab whose message has no answer keeps that key, also after 24 hours, after a refusal, and when another tab has a newer key. It ends when the order is saved in any tab, or with `freshCheckout()` | The question "Is this another order?" must come before a second order | One line |
| 29 | After `PRICE_CHANGED` the unit prices, the delivery charge and the wrap fee of the server also count for another bag. New offers and a new free-delivery line do not: the reply does not say them | The next press corrects those, once more for each bag | One function |
| 30 | A refusal without Retry has its own event `refused` and state `placeRefused` | The machine then cannot retry what cannot work | One state |
| 31 | After `QUOTE_REQUIRED` the same bag, or more of it, stays a quote until the page is loaded again. With less of any piece it can be ordered | Both reasons, a large piece and too many pieces, stay true when more is added | One condition |
| 32 | `INVALID_FIELD` on `offerCode` gives a message at the code field. Before it led to WhatsApp only | She can change the code | One word |

## Fix round 3, 24 Dec

| # | Ruling | Reason | Cost if wrong |
| --- | --- | --- | --- |
| 33 | Ruling 26 is confirmed by the lead. New: a message without an answer whose text this tab does not have (closed tab, full storage, refused as a known key) puts the bag before an order that can still be paid. The bag links to that order | She could pay the older order A for B. The lead named the closed tab; the other two cases carry the same risk | One condition in `firstStep` |
| 34 | A stored message counts only with a list of pieces that have a slug as text and a whole quantity, a name as text, a city as text or none, and a whole total. The slug and the quantity are more than the lead asked | A number as slug still made `orderMessage` throw | One function |
| 35 | When another tab saved the order this tab sent, draft and message go here too, on the `storage` event and in `firstStep`. Drafts then wait for `checkoutKey()`, as in 27 | R-26: the next person must not see them | A few lines |
| 36 | Accepted by the lead: a late answer for order A can replace the record of a newer, unpaid order B on this phone | Both orders are in the Sheet; needs two orders with an answer lost for minutes | B's pay screen is gone on this phone; WhatsApp helps |

# Rulings: L3-1, part B

| # | Ruling | Reason | Cost if wrong |
| --- | --- | --- | --- |
| 37 | The new checkout is started by a script (`render`) and not as an Astro island with `client:load`, which LLD-02 §4 names | An island leaves an unused file in the `'old'` build and `client:load` adds an inline script that `check-csp` refuses. Tried, see `handoff-b.md` | One file |
| 38 | `checkout.ts` keeps its code, inside one condition on the switch | Astro 4 puts every script of a page into the build, also of parts that are not shown. L3-3 removes the file | One condition |
| 39 | "Ask for a quote" and "Ask for bulk rates" open WhatsApp with the bag filled in | `/bulk-order/` (L4-2) does not exist on this branch | Two links |
| 40 | Bag, details and total are one page, as in the mockup. There is no "Continue"; the first change in the form or "Place order" enters the state `details` | One button less, and the key exists before anything is sent | One function |
| 41 | A code that is typed but not applied stops the order with "Tap Apply to use this code, or clear the field" | Otherwise she pays more than she expects | One condition |
| 42 | More pieces than there are in stock stop the order. The line says how many there are | The server would refuse them | One condition |
| 43 | In the mode `'whatsapp'` there are no gift fields, no form and no payee text | Nothing is saved there; she writes it in the message | One condition |
| 44 | A switch word that nobody knows acts as `'whatsapp'` | A typing error must not start orders on the site | One word |
| 45 | The old cart moved into `OldCartPage.astro` without a change; L3-3 removes it | With both carts in one file, Astro kept scripts and changed spaces of the old page | One file |
| 46 | The rules of `checkout.css` carry `:global(...)` and come in through the scoped style of `CheckoutPage.astro` | The only form that disappears from an `'old'` build and still reaches the elements Preact makes. Without the mark the page works but has no design (found by the layout tests, not by the others) | One file |
| 47 | The screens for a closed order (`Expired`, `Cancelled`) show the total of the record, but no way to pay | She may ask us about it with that number | One line |
| 48 | A quiet "Not loading? Order on WhatsApp" link while the script loads | A slow or blocked script must not leave her with a dead button (R-25) | One link |
| 49 | Festival warning: as the later message of the lead asks. It uses `arrivesAfterEnd` with `deliveryEstimate().maxDays`, which nobody confirmed. No number of days is shown, and it only says "may not" | A wrong number can only warn too often or too rarely | One value |
| 50 | The warning leaves out the mockup's sentence "The order date for the festival was …" | The warning also comes when that date is still ahead | One sentence |
| 51 | A changed focus is set in `useLayoutEffect` | On iPhone the late `useEffect` lost it at "Prices were updated", 12 of 12 times | One word |

## Fix round 1 of part B, 24 Dec

| # | Ruling | Reason | Cost if wrong |
| --- | --- | --- | --- |
| 52 | The press begins at `pointerdown`, `touchstart` or the first `keydown` on the button. A press without any of these (a screen reader, a script) counts with the total of the last drawing. The second click of a double tap is not a new press | A double tap would otherwise order the new total before she can read it | A few lines |
| 53 | One notice for each cause on this phone: "Your total is now ₹489. …". It replaces "Your bag changed", also when the bag was changed in another tab. "Prices were updated" stays for the answer of the server | The lead's words; one text less | Text only |
| 54 | City and state that came from a pincode go empty with the first changed digit, not only after a failed lookup | Otherwise she can place the order while the lookup runs, with the old city | Two fields are empty for a moment |
| 55 | Which of the two came from the lookup is kept beside the draft, in its own `sessionStorage` entry `tk_checkout_looked_v2` (`{"city":true}`, nothing personal). Typing in a field ends it | `readDraft` in `src/lib` drops unknown fields, and `src/lib` is outside this task | One small entry |
| 56 | B6 has one exception: when another tab got the very order this tab failed to confirm, the failure screen gives way to that order | "Not confirmed" is then no longer true, and B5 asks that her details go. A second order would be the risk | One condition |
| 57 | A new key from another tab does not draw this page again; only a new order does | Before, a notice or a typed code could go because another tab began a checkout | One condition |
| 58 | D6: only `loading="lazy"` from the fourth piece on. No small pictures | The build makes none for a product. A small one needs a new image step (more files, or a script outside this task). For three pieces the 422 KB stay; they do not hold up ordering | Data on a slow phone |
| 59 | The hidden field is called "Website" | Meant to give address autofill nothing to match, while simple bots still fill it. Not tried on a real phone | One word |
| 60 | On screens under 340 px the links in a notice start under its icon | Room for "(WhatsApp)" when the text is twice as large | One rule |
| 61 | After a double tap the focus is not on the notice, because the second tap moves it. The notice is an alert, so it is read out by itself | See 52 | None known |
| 62 | `source` is tied to the key of the order: the first try writes it to `localStorage` (`tk_checkout_source_v2`), every repeat takes it from there, also in another tab, and also when the first had none | The script hashes the whole message, source included. `tk_entry` belongs to one tab, so a new tab would get "We may already have this" for the same order | One small entry; it holds link names, nothing personal |

## Fix round 2 of part B, 24 Dec

| # | Ruling | Reason | Cost if wrong |
| --- | --- | --- | --- |
| 63 | The tab that gets the answer writes `{ key, sum }` to `localStorage` (`tk_checkout_saved_v2`); `sum` is a 32-bit check number of the message with its key. Another tab shows the order as its own only when both match what it sent and that was not refused. Anything else counts as another order | Two tabs have no other way to compare messages, and `src/lib` is outside this task | One small file, `tabs.ts` |
| 64 | A tab that only typed, and sent nothing, no longer jumps to the order of the other tab. It says "Another tab placed an order", with the number and the link to that order. This replaces what 57 did there | The rule of S1: it sent no message | One condition |
| 65 | After the other tab's order the bag holds what that order left. Its pieces are not put back | The bag belongs to all tabs; putting pieces back invites the same order twice | She adds the piece again |
| 66 | After a load a tab still shows the last unpaid order of this phone first (part A, ruling 33), also when it was placed in another tab. The other tab's details are kept behind it | `firstStep` in `src/lib`; it names no pieces | One condition in the store |
| 67 | A press with a finger or mouse within 700 ms after the total, the kind of screen or an answer changed is ignored, without a message. Keys and screen readers are not held up | The lead's S3. A message would be in the way of the next, right press | One number |
| 68 | A first try also keeps the page as it was: changes of the bag in another tab are drawn after the answer | The same fault as C3, on the first press | One line |
| 69 | "Try again" has its own small screen, "Placing your order", with the name, city, pieces and total that are sent | The bag of now can be another one, or need a quote | One block |
| 70 | An emptied code field takes the code off at once, not at "Place order" | The button then shows the new total before she presses | One line |
