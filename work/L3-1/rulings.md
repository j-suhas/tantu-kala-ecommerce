# Rulings: L3-1, part A

| # | Ruling | Reason | Cost if wrong |
| --- | --- | --- | --- |
| 1 | A comma in a name is refused with a message. The task text says it is fine | The `name` rule of `contract.json` has no comma, so the server would refuse the order | One character in the contract, the form and the script |
| 2 | Phone: +91, 91, one leading 0, spaces, hyphens and hidden characters go. 0091, brackets, dots and Devanagari digits get "Please write only the 10 digits of your mobile number, using 0 to 9." | LLD-05 §4a rule 4 lists what the client removes, and the brief wants a message for the rest | One pattern |
| 3 | Pincode: spaces and hidden characters go ("110 001") | Common way to write it; no digit changes, and what is sent fits the contract | One line |
| 4 | `tk_last_order_v2` also holds `status`, which LLD-04 §6 does not list | Without it, a reload after "I've paid", or after a repeat that came back as Paid, would show the pay screen again. It is not personal | Remove one field |
| 5 | Extra arrows, not in the drawing of LLD-04 §2: `back`, `unfinished` (page loaded again while placing), `expired`, `cancelled`, `tooOld` with the state `closed` | §4a and §7 ask for these screens; the handoff of API-1 lets the customer edit after a failure | One table |
| 6 | An offer code is sent only when it gives the offer that is shown | A code of 3 characters or an ended one would otherwise block the order | One line |
| 7 | `orderSaved()` also takes the ordered pieces out of the bag. Changed by 15 | Engraved text must go too (R-26), and a page cannot forget it | One line |
| 8 | After every refusal without Retry (F11) the stored payload goes; key and draft stay. After `INVALID_FIELD` the first send time stays too | The server refused that payload, so sending it again cannot help | One condition |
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
| 16 | F3: when an order is saved the stored key is replaced by a new one, not just removed. `done` keeps the last five keys whose order is saved | An open tab can then tell "ordered elsewhere" (another key) from "storage was cleared" (no key), and keeps its own key only in the second case | A few lines |
| 17 | F3: a clock that was set back does not end a key | A key that stays can only lead to the question "Is this another order?"; a key that goes can make a second order | One condition |
| 18 | F2: after the first read the page trusts its own memory, not `sessionStorage` | Nobody else writes there | None |
| 19 | F2: a payload that cannot be stored removes the one before, and the draft with it | After a reload Retry would send the details from before the edit | She types her details again |
| 20 | F9: an applied code that breaks the contract also gives a message at the code field | Otherwise every order with it ends in WhatsApp only. The settings test should make it impossible | Three lines |
| 21 | F12: `orderTotals()` replaces `computeTotals()` on the page. It gives the server's numbers for the refused bag | One object is both shown and sent, so a total she has not seen is never sent | One function |
| 22 | F12: with corrected prices the "Add X more" line is not shown | X would come from the old prices | One condition |
| 23 | F10: a line whose choices do not fit is left out whole; the message then says "…and 2 more items" and "Some details are missing here." | Half an engraving looks like a whole one | Text only |
| 24 | F7: only the name gets normal spaces. Other texts keep a no-break space | The contract accepts it there, and texts must arrive unchanged | One line |
| 25 | F13: no "Add X more" above 25 lines | Today that is a quote anyway | One number |
