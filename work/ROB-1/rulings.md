# Rulings: ROB-1, part A

Form: what, why, cost if wrong.

## What exists already (step 1)

| Threat | There | Missing |
| --- | --- | --- |
| R-12 | v2: key check, reference and rows in one lock; a busy lock gives a retryable error and no row (`Saving.gs`) | v1 (`Code.gs`) still records when the lock is busy. Ends with L3-3 |
| R-18 | v2: recipients only from properties, 20 emails kept back (`emailReserve`), marked orders send none, a failed email never fails an order | v1 sends an email for each order without looking at what is left of the day. Ends with L3-3 |
| R-19 | 20 events a call, 2,000 event rows, 200 refused, 1,000 others a day; Log rows older than 90 days go each night | The caps live in the cache, which Google may empty early. Accepted in LLD-06 section 2a |
| NFR-5 | Daily limits for orders, requests, photos | `order.status` is limited for one reference and one phone, not for all together: a robot with a new pair each time makes the script read all of Orders each time. Needs a new number in `Contract.gs` (LLD-05, LLD-06), so it is not built here |

Photos: folder named after the request inside "Tantu Kala photos", file `<id>-photo-<n>`, ID of the file in Uploads (`Uploads.gs`).

## Rulings

1. **Limits: nothing built.** The two gaps of v1 end with L3-3, and the third needs a change of the contract. Cost: until then as it is today.
