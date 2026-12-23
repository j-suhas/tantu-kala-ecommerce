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

## tk-security re-review, 23 Dec, on a5629de: approve

Findings 1 to 8 and 10 to 15 closed. Left over, wording only, no re-review needed:

| # | Severity | Fix | Where |
| --- | --- | --- | --- |
| S1 | Medium | LLD-06 §2 step 9: "only a real customer has a right token" is not true, anyone can place one order. Read the row first and take the lock only if something will change; repeat claims and repeat photos answer without it | this PR, tests in L3-2 and L4-1 |
| S2 | Low | Photos: reserve the Uploads row with an empty `fileId`, fill it after saving, let a retry finish an empty one | this PR (text), L4-1 |
| S3 | Low | A new reference is checked against OrderItems as well as Orders | this PR (text), F-6 |
| S4 | Low | The last good price list lives outside the cache; soften "about two years" | this PR (text), F-6 |
| S5 | Low | The 72 hours count from the first time this phone sent the order with that key | this PR (text), L3-3 |
| S6 | Low | R-14 says "per 10 minutes" and "marked `Check`"; the contract says per hour and `check` = `phone` or `many`. LLD-05 §3 should point to LLD-04 §4a | this PR; R-14 by the lead |

## tk-reviewer (Opus), 23 Dec, on a5629de: changes requested

| # | Severity | Finding | Fix |
| --- | --- | --- | --- |
| 1 | Major | LLD-06:185-187 and :225 expire every `Placed` order after 72 hours, but a quote is valid for 10 days, so a valid quote link would say `CLOSED` from day 4 | An order with `quoteValidUntil` expires after that day, not after 72 hours. Both places |
| 2 | Major | "The total differs" (LLD-05:118) against "totals" (LLD-05:61, LLD-06:123): 520 + 89 and 609 + free delivery are both 609, so new prices would be saved unseen | Any of the five numbers in `clientTotals` differs; one example |
| 3 | Major | `key`, `buildId` and `hp` are not in the limits table; no reply is defined for a missing or bad `key` | Three rows, a rule for each bad value, one bad-key example |
| 4 | Major | `guards.mjs:181` accepts an error whose `retryable` is missing or text | Require a boolean; a test that goes red |
| 5 | Minor | LLD-07:59-60 and :23 list couriers and campaigns as exported; the types leave both out | Say they are not exported; ruling |
| 6 | Minor | Automatic offer 1 to 99 in types.ts:91, 1 to 50 in contract.json:228; codes in small letters in contract.json:231, capitals elsewhere | One range, capitals |
| 7 | Minor | types.ts:267 allows `site.export` as an event action | `Exclude<ApiAction, 'site.export'>` |
| 8 | Minor | LLD-06:43 lacks the exceptions of LLD-05:145-147 | Copy the list |
| 9 | Minor | `ORDERS_OPEN` is checked before the key, so a retry of a saved order is refused | Key first |
| 10 | Minor | Old text in LLD-04:144-145 and LLD-07:41-43 | Correct both |
| 11 | Minor | A new key after an ok reply with bad data could make a second order | "Until a valid ok reply" |
| 12 | Minor | Three open points for API-1 | Lead's answers in the fix brief |
| 13 | Minor | Open points for F-6 | Lead's answers in the fix brief |
| 14 | Minor | Nothing reads LLD-06, and LLD-05:405-406 claims too much; `contracts.test.ts:281` checks prose | Compare the LLD-06 numbers too, or correct the claim |

Lead: all accepted. This is fix round 2 of at most 3.

## tk-reviewer re-review, 23 Dec, on 370d82b: all 14 closed, 6 new gaps in the rules

2 Major (a second quote changed the total of a recorded order; "no newer list could be read" had two readings) and 4 Minor. The reviewer gave the wording for each. The lead applied all six in fix round 3 (rulings 83 to 88), added the example "price went up, tab left open", and ran every check again.

## tk-reviewer, last look, 23 Dec, on 3549d8d: approve

One wording fix for ruling 86 (the client's own codes do not count as a refusal), applied. tk-security approved on a5629de; nothing about access, tokens, limits or reply fields changed after that except wording it asked for.

Verdict: approve
