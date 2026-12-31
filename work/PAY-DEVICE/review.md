# Review: PAY-DEVICE

tk-security (Opus, by reading, on 669e118): approve, no Blocker, no Major.

| # | Level | Finding | Outcome |
| --- | --- | --- | --- |
| 1 | Minor | A scan of the QR leaves no trace, so a reload within 30 minutes could invite a second payment on a computer | repaired in the next round |
| 2 | Minor | After a reload nothing said that a second order was not confirmed | repaired in the next round |
| 3 | Minor | Blank page when the first drawing breaks | repaired in the next round |
| 4 | Nit | Payment link page: "load again" when the key is already out of the address (page is closed today) | repaired in the next round |
| 5 | Nit | "Your cart and details stay" where nothing is stored | repaired in the next round |

Ruling 7 (the key stays in the address when the first script of `/pay/` is lost) is accepted while the page is closed, and has to be solved before `PAYLINK_OPEN`.

## After the buying test (31 Dec)

tk-security (Opus, by reading) read the repairs of F1 to F6 three times. The first two readings said "changes needed":

| On | Level | Finding | Outcome |
| --- | --- | --- | --- |
| e103ba9 | Major | A total that changes during the press: nothing ordered, and no word why | 05962b3 |
| e103ba9 | Minor, Minor, Nit | A second tap before the message is read; the doubt missing after "Start a new order"; a text that takes a press | d8353c1 |
| d8353c1 | Major | A second press while the order is on its way said "Nothing has been ordered yet", with WhatsApp beside it: a possible second order | f191408, the guard now stands in `order()` |
| d8353c1 | Minor | The doubt missing on a phone after "Start a new order" | f191408 |
| f191408 | | approve, if the browser tests pass on it | they did; the failed ones are explained in `handoff.md` |

fc4b772 came after the last reading: no new order by WhatsApp while an order has no answer. The lead read that change.
`src/lib/upi.ts` is outside the folders of tk-frontend and stood in the lead's brief by mistake. Both readers saw the change, and it has unit tests.

Verdict: approve
