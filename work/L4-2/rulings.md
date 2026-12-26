# Rulings: L4-2

What was decided for the custom form (`work/L4-1/rulings.md`) holds here too. Each one: what, why, cost if wrong. The
lead confirms the ones marked **confirm**.

1. While `SITE.ordering` is `'old'` the bulk form does not read the bag. `getBag()` would move the old cart into the new bag and empty it. The form then asks which pieces. Decided by the lead, 25 Dec. Cost: no prefill until the new bag is on.
2. **confirm** The form fills itself whenever the bag has pieces, also when the page was opened directly. Knowing where someone came from would need a mark in the address. Cost: someone with one piece in the bag removes it first.
3. "Pieces in all" that nobody typed is not sent. The script writes the sum of the pieces, which is the number on the page. A sum over 10,000 does not fit into the field, and this way it still goes through. Cost: none, the Sheet has the same number.
4. A piece that left the shop is shown, but neither sent nor counted, and the page says so. A sold-out piece is sent: the contract wants that, because the owner prices by hand. Cost: the customer types the old piece as words.
5. **confirm** 50 kinds of pieces fit in one request. With more, the first 50 are filled in, and the page says how many are missing. Cost: a second request.
6. When the bag changes elsewhere, the list stays and a line says so, with "Fill in my bag again". An empty bag says nothing, as there is nothing to fill in. "Fill in my bag again" also comes when all pieces were removed here. Cost: one tap.
7. A piece takes 1 to 1,000, as in the contract. More is an error with a hint to "Pieces in all". It is not cut to 1,000 in silence. Cost: none.
8. Without a bag there are two texts in the mockup and one in the contract. They go as one text, with an empty line between them, and share 1,000 characters. After a reload they come back as one. Cost: none seen.
9. **confirm** The mockup has no delivery address, the brief has. It stands after the email, optional, with a pincode. One needs the other. City and state are not asked, because the address and the pincode tell them. Cost: two empty cells in the Sheet.
10. "What should we know?" is marked optional. The contract needs no words when there are pieces, and without a bag "Which pieces?" is the needed one. Cost: text only.
11. **confirm** On WhatsApp the company stands next to the name. Address, phone and email stay out, as in the custom form. `RequestMessage` in `src/lib` has no field for a company. Cost: a long company name is cut at 60 characters together with the name.
12. The form keeps its own place in the tab, `tk_bulk_v1`. A bulk request without words is kept there too. Cost: none.
13. The page state no longer uses `preact/hooks`. Splitting the form had made the custom page 551 bytes larger, and this made it 1,239 bytes smaller. Drawing still happens after the tap, all changes of one tap at once. Cost: the next developer finds a small own function and no hook.
14. "One more" and "One less" count every quick tap. The rule "two taps at one place are one" holds for everything else. Cost: none seen.
15. "Two taps at one place are one" now covers the whole page, not only the form, on both request pages. After "Send" the page gets short and the footer can stand under the finger: a second tap opened its WhatsApp link and left the page while the request was on its way. Found in the final run, and shown by a test on both pages before the repair. Cost: none seen.
16. The bulk page has no way in from the custom page, the footer or the contact page. The brief names the two in the checkout. Cost: until the patch is in, only the address leads there.

## Fix round 1 (25 Dec)

18. Every change of the form checks all fields that show a mistake again. A mistake that only the server found stays until its own field changes, because the page cannot tell whether it is right now. Cost: none seen.
19. This tab now also keeps the bag that a failed bulk request was filled from. After a reload the page then still says what did not fit and that the bag has changed. It goes when the request goes, and it is not sent. A piece that had left the shop is not shown again after a reload. Cost: none seen.
20. Up to three kinds that did not fit are named with their choices, if the names stay within 160 characters. Else the page gives the number. Cost: none.
21. While an order is being placed, the link in the bulk card stays in its place without an address (patch). Taking it away would move the page under the finger. Cost: none.

22. A field that is taller than 70% of the visible screen has its input scrolled to the middle, on both request pages. Smaller ones still go to the top with their label. Cost: with large text the label can stand above the screen.
23. Under a number the customer typed, the hint says "You typed this. The pieces above make 20." Cost: none.

## Back on a shared phone (asked by the lead, 25 Dec)

Tested on both pages, with a real Back and with dispatched `pagehide` and `pageshow`. No code change was needed.

| Moment | Back loads the page again | The browser kept the page |
| --- | --- | --- |
| Sent | Empty form | "Request sent" with the number. No name, phone, email or address in text, fields, links or storage |
| Half filled in, never sent | Empty form. Nothing was stored | The form as it was, in this tab only |
| Tried, no saved request | The request is still there for 24 hours, in this tab only, until "Clear this page" | The same |

17. **confirm** A half-filled form in a kept page stays as it was. Only the same tab can bring it back, and only while the browser keeps the page. Emptying it would take the typed words from everyone who reads the Terms and comes back. Cost: on a shared phone the next person can press Back right after.
