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
