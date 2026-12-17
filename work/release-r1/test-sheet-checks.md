# Test-Sheet checks of the new order script (FIX-1), 18 Dec 2026 00:30

Who ran it: the lead, on the owner's go-ahead ("deployed the new code.gs"). The owner had pasted the FIX-1 `Code.gs` (tip a39f3ca) into the TEST Apps Script project. Site: `npm run uat:sheet` on its own port, orders going to the TEST spreadsheet. Four orders, all with fake names starting `UAT-`, a fake phone and a fake Pune address. Nothing touched the production Sheet. `SITE_URL` was not set, so the script compared prices with the live shop's price list.

How: orders 1 was placed through the normal checkout. Orders 2 to 4 used the real checkout page, with the browser changed to alter the request on its way out (a test of what a tampered or buggy request does; the page itself cannot send these values).

| # | Check | What was sent | What the Sheet and the email show | Result |
| --- | --- | --- | --- | --- |
| 1 | Marathi name is accepted | Name `UAT-सुहास जयभाये` | Row recorded, name intact, Match? YES, 144 = 144. Email "No risk flags". | PASS |
| 2 | An address that starts with `=` stays text | Address `=1+1 UAT Lane, Pune` | Stored as the text `=1+1 UAT Lane, Pune, Pune, Maharashtra`, not as a calculated value or an error. The phone `+91…` is also kept as text. | PASS (read through the Drive connector's text view, not opened by eye in Sheets) |
| 3 | Quantity 1.5 is flagged | `qty: 1.5` for a 144 rupee item | Row recorded with "1.5x", Verified Total 216 against 144 from the page, Match? MISMATCH. Email subject "⚠ (2 flags)", flags "Amount mismatch · Check items". | PASS |
| 4 | The same order sent twice gives one row | Identical request sent twice | One row, one email. | PASS (both requests left the page; the replies cannot be read from the browser, so "second one dropped by the script" is inferred from one row and one email) |
| 5 | An item the shop does not sell is flagged | Item `uat-no-such-item`, 144 | Row recorded, Verified Total 0, Match? MISMATCH, email "(2 flags)". | PASS |

Not tested: a sold-out item (the price list has no stock field the script can read; covered by the local tests only), the owner menu actions, a very long note or address, two orders landing at the same moment.

Rows left in the test Sheet: orders `TK-1812-E607`, `-3315`, `-B9A1`, `-C62B`, plus the owner's earlier `TK-1712-7B5E`. The four emails are in the owner's inbox (unread).

Next for the owner: the same file can now be pasted into the live script. Until then the live script is the old one (anyone can still put a formula into the order sheet through it).
