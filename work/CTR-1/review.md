# Review: CTR-1

## tk-security (Opus), 23 Dec, on a4c7c2b: changes requested

Read, nothing run. The base is sound: 128-bit tokens, one refusal per lookup, no payee in replies, key and payload hash.

| # | Severity | Finding | Fix | Where |
| --- | --- | --- | --- | --- |
| 1 | High | Paying for an expired order. The pay screen comes back for 7 days, orders expire after 3. A claim then returns ok with `Expired`, saves nothing and nobody is told | A claim on `Expired` or `Cancelled` keeps the status, stamps `claimedAt` and goes in the owner digest. The page shows "message us on WhatsApp" for those two. Example. L3-3: no UPI button on a restored order older than 3 days | this PR, L3-3 |
| 2 | Medium | Orders row written, OrderItems fails, retry finds the key and says ok: an order with no items gets paid | OrderItems first, Orders row last, or the repeat completes it. F-6: `SpreadsheetApp.flush()` before the lock is released | this PR, F-6 |
| 3 | Medium | The rate limit runs before the token check, so a stranger can lock out the real customer from `order.payInfo`, or block `site.export` | For `claimPaid`, `payInfo`, `uploadPhoto`, `site.export`: token first. Only wrong tokens count; a right one is never refused by that count. The daily photo total stays | this PR |
| 4 | Medium | LLD-06 §2 step 6 refuses orders per phone, against R-14 and R-15; no column for the `Check` mark | Phone and soft limits only mark; only the daily ceiling refuses; add the column to Orders and Requests | this PR |
| 5 | Medium | References can be walked for a known phone; `review.create` is a second way in | Count failures per reference and per phone hash, shared by `order.status` and `review.create`; count unknown references the same way | this PR |
| 6 | Medium | Bad JSON, v1 messages and filled hidden fields each add a Log row before any limit | Refused messages share a daily row cap, then only a counter | this PR, F-6 test |
| 7 | Medium | Personalisation field names have no rule; a long one breaks the write | Slug-like names, at most 40 characters, in `order.create` and `request.create` | this PR |
| 8 | Medium | The guard misses a new personal field with an unexpected name when contract and example both change | A fixed list of reply fields per action inside the test; `replyProblems` in a shared file so F-6 can run it on real replies | this PR |
| 9 | Medium | Late v1 orders land in the old Sheet unwatched after the switch | Watch the old Sheet daily, run the migration again before retiring v1, keep v1 longer if in doubt | LAUNCH-CHK, MIG-1 |
| 10 | Low | `ALREADY_PAID` text lacks "If you have not paid yet, message us on WhatsApp"; the example says "already paid" | Use the lead's sentence in both | this PR |
| 11 | Low | "Upsert" of customers contradicts R-29 | `order.create` may add a customer row, never change one | this PR |
| 12 | Low | The size cap depends on the action, unknown before parsing | 600,000 before parsing, then 100,000 for the other actions; an example body that is JSON | this PR, F-6 |
| 13 | Low | Invisible text passes: U+3164, U+061C, U+E0100 to U+E01EF | Extend `clean.remove`; require one visible character | this PR |
| 14 | Low | Sheets can turn "1/2" into a date; impossible dates pass | Store all customer text as text; check dates | F-6 (rule in LLD-06 now) |
| 15 | Low | The price list is fetched inside the lock | Fetch first, then lock and check the key again | F-6 (rule in LLD-06 now) |

Answers for F-6: one secret is sound if the signed text is `purpose|ID|index` with fixed purposes `claim`, `pay` and `upload`; a missing or short secret is refused; tokens are compared as 22-character text before the Sheet is read; upload age comes from the row; the index is below its `photoCount`. A leaked pay link shows the amount, then only paid or closed. API-1: a filled hidden field leads to WhatsApp only, never Retry. L4-1: an upload retry after an hour offers WhatsApp; the EXIF refusal (R-40) is still open. ROB-1: erase also blanks `key` and `payloadHash`.

Lead: all 15 accepted.
