# LLD-06 — Backend (Apps Script + Google Sheets/Drive)

Version 0.2 · 23 Dec 2026 · Status: **approved** (owner, 12 Oct — B-1…B-6 accepted, D-66; B-7 → IN-17).
Version 0.2 (CTR-1) brings §2 to §5 in line with LLD-05 §2 to §4a. What changed and why:
`work/CTR-1/rulings.md`.

Server side of LLD-05. Covers OPS-1…OPS-8, CHK-1/9/10/11, REQ-1…4, PST-1/2, CMP-4, METRICS,
SECURITY T1–T15, D-25 (test environment), D-29 (Apps Script in TypeScript, shared pricing), D-30
(readable replies), K-1…K-7. Implemented by `tk-apps-script`; reviewed by `tk-architect` and
`tk-security`; deployed **only by the owner**.

## 1. Project layout and deployments

```
apps-script/
  src/             TypeScript: router, handlers, adapters (Sheet, Drive, Mail, Cache, Lock, Clock), owner menu
  dist/Code.js     esbuild bundle (includes shared src/lib/pricing.ts and validation) — generated
  appsscript.json  time zone Asia/Kolkata, explicit OAuth scopes (B-6), web-app settings
  .clasp.test.json / .clasp.prod.json   two script IDs, one per Sheet (B-4)
```

- **Two copies of the same code:** one script bound to the **test** Sheet, one to the **production**
  Sheet. Each has its own Script Properties (`ENV`, `SITE_URL`, `DRIVE_FOLDER_ID`, `OWNER_EMAIL`,
  `PAY_TOKEN_SECRET`). The owner pushes and deploys with `clasp` from his own machine; agents never
  hold Google credentials (guardrails).
- Web app setting: runs as the owner, accessible to anyone (needed for a public shop). Because it
  runs with the owner's permissions, its OAuth scopes are kept to the minimum (B-6).
- Handlers are written against small adapter interfaces so the same logic runs in Node with fakes
  for unit tests (no Google account needed in CI).

## 2. Request pipeline (`doPost`)

The steps run in this order; the first that fails gives the reply. The examples in `tests/contracts/`
show every reply.

1. Body longer than 600,000 characters → `SERVER`, before parsing (LLD-05 §4a).
2. Parse JSON; check that it is an object with `v: 1`, a payload and an action on the fixed list
   (own-property check, R-41); then the 100,000 limit for every action except `request.uploadPhoto`.
   Anything else, a v1 message too, → `SERVER`, `retryable: false`, always the same reply. Nothing is saved
   but the Log row (§2b); a v1 message is logged with action `legacy` (LLD-05 §2a).
3. Honeypot `hp` filled → `{ ok: true, data: {} }`, save nothing, Log code `SPAM` (§2b).
4. `ORDERS_OPEN` off (R-16): `order.create` → `SERVER`, `retryable: false`.
5. Clean and check fields (LLD-05 §4a) → `INVALID_FIELD`, or `NOT_FOUND` for lookups and reviews.
6. **Token first.** For `order.claimPaid`, `order.payInfo` and `request.uploadPhoto` the script works out the
   token from the reference or ID in the message and compares it; for `site.export` it compares the build token
   with the one in Script Properties. This needs no Sheet, so a stranger without a token can never make the
   script read one. A wrong token → `NOT_FOUND`, or `RATE_LIMITED` past the limit in §2a. A right token goes on
   and never looks at that count.
7. The lookup, `campaign.remaining` and `event.log` counters of §2a → `RATE_LIMITED`, also before any Sheet
   read.
8. Slow work without the lock: look up the key, fetch `/pricing.json`, compute the totals, decode a photo.
9. For writes: take the **script lock** (`LockService`, wait up to ~10 s). Inside it: look up the key
   **again**, check the daily total (→ `RATE_LIMITED`), make the reference, append the rows,
   `SpreadsheetApp.flush()`, and only then release it. No fetch, email or Drive work inside the lock. Lock not free → `SERVER`,
   `retryable: true`, nothing saved (R-12).
10. After the lock: email, Drive, cache. Append one Log row (`time, action, result code, ms, buildId`, no
    personal data; §2b).
11. Reply with the LLD-05 envelope. Unexpected exceptions → `SERVER` with the fixed message; the Log tab's
    error column holds a fixed error name, never the exception text or the body (R-27).

### 2a. Counters and limits

The numbers are first settings, kept in one constant so they are easy to change. None is measured.

| What is counted                                             | Limit                                        | Past the limit                                                                           |
| ----------------------------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `order.create`, one phone                                   | 3 saved in 1 hour                            | Saved; `check` = `phone`                                                                 |
| `order.create`, everybody                                   | 30 saved in 1 hour                           | Saved; `check` = `many`                                                                  |
| `order.create`, everybody                                   | 300 saved in a day                           | `RATE_LIMITED`                                                                           |
| `request.create`, one phone / everybody                     | 3 / 20 saved in 1 hour                       | Saved; `check` as above                                                                  |
| `request.create`, everybody                                 | 100 saved in a day                           | `RATE_LIMITED`                                                                           |
| `order.status` and `review.create` together, one reference  | 5 failed tries in 10 minutes                 | `RATE_LIMITED` until 10 minutes after the first failed try                               |
| `order.status` and `review.create` together, one phone hash | 5 failed tries in 10 minutes                 | The same                                                                                 |
| `review.create`, everybody                                  | 50 saved in a day                            | `RATE_LIMITED`                                                                           |
| Wrong tokens, for each of the four token actions            | 30 in 10 minutes                             | `RATE_LIMITED` for wrong tokens only                                                     |
| `request.uploadPhoto`, everybody                            | 200 photos in a day (R-38)                   | `RATE_LIMITED`, right tokens too                                                         |
| `campaign.remaining`, everybody                             | 300 answers not from the cache in 10 minutes | `RATE_LIMITED`; the page leaves the line out                                             |
| `event.log`, everybody                                      | 2,000 rows in a day (R-19)                   | `RATE_LIMITED`; the page drops the events                                                |

- **Orders and requests are marked, not refused** (R-14, R-15). A `check` value changes nothing for the
  customer: same reply, same pay screen. The owner gets it in the digest instead of a single email. Only the
  daily total refuses, and the page then offers WhatsApp with the order filled in.
- **Each action has its own counters** (R-15). The one exception is the pair `order.status` and
  `review.create`: both answer the question "do this reference and phone belong together", so they share.
- **What counts as a failed try:** every message that passes step 5 and ends in `NOT_FOUND`. That includes a
  review for an order that is not delivered or already has one: if those did not count, the sixth reply would
  show that reference and phone match. A bad shape is refused in step 5 and does not count; it tells nobody
  anything.
- **An unknown reference is counted like a known one,** under the text that was typed and before the Sheet is
  read. The sixth try gets the same reply whether the order exists or not, and also when the details are now
  right.
- **Why 5 and 10 minutes.** Five leaves room for a customer who mistypes; the page checks the shape first, so
  only a well-formed wrong value uses up a try. The window starts at the first failed try and a refused try does
  not make it longer, so the wait is never more than 10 minutes, and WhatsApp is on the screen meanwhile. For
  a stranger who knows a phone, 5 in 10 minutes is 720 tries a day against 1,048,576 references for each date
  (32⁴): about two years on average for one known date, for a status and a tracking number. Old v1
  references have 65,536 endings, so about 45 days. The cost: somebody who knows a phone can keep its status
  lookup blocked by failing on purpose. That is accepted; the order itself is not touched.
- **How to count.** `CacheService` holds `{ count, endsAt }`. Write it back with the time that is left, not a
  new 10 minutes. A cache value lives 6 hours at most and can go earlier, and tries sent at the same moment
  can be missed; for these limits that is accepted. The key of a phone counter holds a hash, never the
  phone. Daily totals for orders, requests, reviews and photos are counted from the Sheet rows inside the
  lock, so they cannot be lost. Once a total is reached, a cache value says so and later messages are refused
  in step 8, after the key lookup, without taking the lock.

### 2b. Log rows

Saved orders, requests, reviews, claims and photos always get their Log row. Other messages cannot fill the
Sheet (R-19):

- **Refused in steps 1 to 3** (bad JSON, too long, unknown action, v1 message, hidden field): together
  200 rows a day.
- **Every other message that saves nothing:** together 1,000 rows a day.
- Past a cap only a counter in `CacheService` goes up, one for each of `legacy`, `SPAM` and other. The
  first `legacy` message of a day always gets a row. The digest shows the three numbers when they are not zero.

F-6 needs a test for each cap: send more than the cap, the row count stops, and an order is still saved.

## 3. Handlers

| Action                | Key steps                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `order.create`        | Check fields (LLD-05 §4a). Known key: same payload hash → first result with the current status, other hash → `INVALID_FIELD` on `key`. Load `/pricing.json` (cached ~5 min; last good copy kept, R-02) and its `settings`. Check combo pieces and personalisation. Recompute with the shared pricing rules and map the result (LLD-05 §4). Totals differ → `PRICE_CHANGED` with `detail`. In the lock: key again, daily total, ref (B-1), rows in the order below. Fill `check` (§2a). Add a Customers row if the phone has none; never change one that is there (R-29). Owner email (B-2; quota-aware) unless `check` is filled. Return `{ ref, total, status, claimToken }` |
| `order.claimPaid`     | Claim token must be right (else `NOT_FOUND`), then find the row. `Placed` → `Payment claimed` + `claimedAt`. `Expired` or `Cancelled` → the status stays, `claimedAt` gets the time if it is empty or older than `statusAt`, and the order goes in the digest (see below). Any other status: nothing changes. Return the status. Idempotent                                                                                                                                                                                                                                                         |
| `order.status`        | Ref + phone must both match (else `NOT_FOUND`, same message either way); return status, last update, courier, tracking number, tracking URL from the courier template — nothing personal                                                                                                                                                                                                                                                                                                                                                                            |
| `order.payInfo`       | Pay-link token (B-3) must be right (else `NOT_FOUND`), then find the row. `Placed` and inside the quote date → `{ amount }`. `Payment claimed`, `Paid`, `In making`, `Shipped`, `Delivered` → `ALREADY_PAID`. `Cancelled`, `Expired` or past the quote date → `CLOSED`. Total not the sum of its parts → `SERVER` (R-08)                                                                                                                                                                                                                                            |
| `request.create`      | Check fields. Known key as for `order.create`; a repeat first finishes what is missing. Create Requests row (status `New`); return requestId + one upload token per photo. Cart lines are saved as asked, also when sold out. The Drive sub-folder is made with the first photo, not here (R-38)                                                                                                                                                                                                                                                                    |
| `request.uploadPhoto` | Token matches the request or review ID and the index; then, from the row: it exists, `index` is below its `photoCount`, and its `createdAt` is under 1 hour ago (else `NOT_FOUND`). Token already used: same photo hash → ok, other photo → `NOT_FOUND`. First bytes are JPEG or PNG and size is inside the cap (else `INVALID_FIELD`). Save to the private folder under a server-made name; add the Uploads row                                                                                                                                                    |
| `review.create`       | Any refusal is `NOT_FOUND` (R-30): bad field, no match, not `Delivered`, already reviewed, key reused. Stored with `approved = FALSE` whatever the message says. `productSlug` is filled in when the order has one product, otherwise the owner picks it. Return reviewId + upload tokens                                                                                                                                                                                                                                                                           |
| `campaign.remaining`  | Capacity minus units in orders tagged with the campaign; `Paid` and later count in full, unpaid ones hold a small capped share for 24 hours (R-20); cached 1 min. Return 0 to 10 as a number, more as `'plenty'` (R-21). Unknown campaign → `NOT_FOUND`                                                                                                                                                                                                                                                                                                             |
| `event.log`           | Keep only listed events and fields, drop values that look like a phone or email (R-27); append up to 20 rows to Log; daily cap to protect the Sheet (R-19)                                                                                                                                                                                                                                                                                                                                                                                                          |
| `site.export`         | Build token must match (else `NOT_FOUND`). Build the reply from the fixed field list in LLD-05: settings, and reviews where `approved` and `consent` are truly TRUE and `productSlug` is filled in. Settings that fail validation → `SERVER` (R-47)                                                                                                                                                                                                                                                                                                                 |

**Tokens.** One secret (`PAY_TOKEN_SECRET`) is enough for claim, pay and upload tokens, on these conditions:

- The signed text is `purpose|ID|index`. The purpose is one of the fixed words `claim`, `pay` and `upload`;
  the index is empty except for `upload`. So one kind of token never works as another.
- A missing secret, or one shorter than 32 characters, is refused: `SERVER`, `retryable: false`, no order and
  no link. There is no default.
- A token is compared as text of exactly 22 characters, before the Sheet is read (§2 step 6).
- A token holds no time. The age of an upload comes from the row's `createdAt`, and the index must be below the
  row's `photoCount`.
- A pay link that leaks shows the amount of an unpaid order, and after that only "paid" or "closed".

**Order of the rows (`order.create`).** All OrderItems rows in one write, then the Orders row, then
`SpreadsheetApp.flush()`, then the lock is released. The key is on the Orders row, so a key that is found
means the order is complete. If the script stops in between, the customer gets no `ok`, and the same message
again makes a full new order. The items left behind have a reference without an Orders row: every count and
total starts from Orders and ignores them, and the nightly scan lists them. The cached key → ref is set after
the flush. A fault after the flush (customer row, email) is logged and the reply is still `ok`; Mark paid
adds a customer row that is missing.

**A claim on a closed order: what the owner sees.** The order keeps its status in the Sheet, with a time in
`claimedAt` that is later than `statusAt`. The daily digest starts with "Says they paid, but the order was closed", one line for each:
reference, status, total, time of the claim. No name or phone (B-2). An order that was claimed first and closed
by the owner later is not listed. A line stays in the digest for 7 days, or
until the owner changes the status. The owner looks for the payment in the UPI app: found → Mark paid, which
works from `Expired` and `Cancelled`, or a refund; not found → a WhatsApp message to the customer.

**Writing cells.** Every value goes to the Sheet through one helper; no other code writes there (R-32).

- Text that starts with `=`, `+`, `-`, `@`, tab, CR or LF is stored as text (`safeCell`), so Sheets never runs
  it as a formula (T5).
- All text a customer typed is stored as text, whatever it looks like. Otherwise Sheets may turn "1/2" into a
  date, "0012" into 12 and "TRUE" into a tick. F-6 picks the way (plain-text format on the column, or a
  leading apostrophe) and shows on the **test Sheet** that `1/2`, `0012`, `1e5`, `TRUE` and `=1+1` come back
  exactly as typed. A fake Sheet in Node cannot show this.
- A date is checked for a real day before it is written (LLD-05 §4a, rule 8).

## 4. Sheet schema (production and test identical)

| Tab                 | Key columns                                                                                                                                                                                                                                                                                                                                                                                         | Notes                                                                                                               |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Orders              | ref · key (idempotency) · payloadHash · createdAt · channel · source · campaign · name · phone (+91…) · address · pincode · city · state · note · giftMessage · giftWrap · itemsSubtotal · offerLabel · discount · delivery · wrapFee · total · **status** · statusAt · claimedAt · paidAt · shippedAt · deliveredAt · quoteValidUntil · courier · consignment · receiptUrl · labelUrl · ownerNotes · check | Owner edits only the bold/editable columns (B-5). `quoteValidUntil` only for orders made from a quote. `check` is empty, `phone` or `many` (§2a)               |
| OrderItems          | ref · slug · name · type · occasion · qty · pieces · units · unitPrice · lineTotal · personalisation                                                                                                                                                                                                                                                                                                | One row per line (METRICS units)                                                                                    |
| Customers           | phone · name · firstOrderAt · paidOrders · netRevenue · lastOrderAt · channelFirst                                                                                                                                                                                                                                                                                                                  | `order.create` adds a missing row; only Mark paid changes one (R-29). Loyalty fields later (D-51)                                                                      |
| Requests            | id · key · payloadHash · type (custom/bulk) · createdAt · name · phone · email · company · quantity · budget · occasion · neededBy · description · cart · address · pincode · city · state · photosFolderUrl · photoCount · **status** · quotedValue · quoteValidUntil · orderRef · check                                                                                                                   | Quote valid 10 days (D-07). `cart` is text, one line per piece; address only when a cart became a quote             |
| Reviews             | id · key · payloadHash · ref · createdAt · products · **productSlug** · rating · text · displayName · consent · photosFolderUrl · photoCount · **approved**                                                                                                                                                                                                                                         | Rows with approved, consent and a product are pulled at publish (C-6)                                               |
| Uploads             | id (request or review) · index · createdAt · photoHash · fileId                                                                                                                                                                                                                                                                                                                                     | One row per saved photo: used tokens and the daily total (R-38)                                                     |
| Settings            | key · value · notes                                                                                                                                                                                                                                                                                                                                                                                 | Owner-managed values pulled at build (D-24): threshold, wrap fee, offers, size limits, couriers' tracking templates |
| Log                 | time · action · code · ms · buildId · error                                                                                                                                                                                                                                                                                                                                                         | No personal data. `code` is an LLD-05 code, `OK` or `SPAM`; action `legacy` for v1 messages                         |
| Ops, Dashboard, SEO | Per `METRICS.md` and `SEO.md`                                                                                                                                                                                                                                                                                                                                                                       | Formulas only on Dashboard                                                                                          |

**Order statuses:** `Placed` → `Payment claimed` → `Paid` → `In making` → `Shipped` → `Delivered`;
`Cancelled` from any state before Shipped; `Expired` after 3 unpaid days (K-7, owner can revive). Only
`Placed` orders older than 72 hours expire, never `Payment claimed`; the job takes the script lock, so a claim
at the same moment is not lost.
**Request statuses:** `New` → `Quoted` → `Accepted` (→ order created with the quote) / `Declined` /
`Expired` (quote older than 10 days). Status columns use dropdown validation.

## 5. References, keys and locking

- **Order ref (B-1):** `TK-YYMMDD-XXXX`, where `XXXX` is 4 random characters from an unambiguous
  alphabet (no 0/O/1/I). Generated inside the lock and checked unique. Random rather than
  sequential, so refs can't be guessed and don't reveal order volume. v1 refs (`TK-ddMM-xxxx`) stay
  valid as `channel = legacy`.
- **Other IDs:** requests are `RQ-YYMMDD-XXXX` and reviews `RV-YYMMDD-XXXX`, made the same way.
- **Idempotency:** the key and a hash of the payload (keys sorted) are stored on the row; `CacheService` maps
  key → ref for 6 hours as a fast path; a column search is the fallback. The same key with the same hash
  returns the first result; with another hash nothing of it (R-10). A refused message stores no key. Keys
  belong to one action.
- **Tokens** (claim, pay link, upload) are 22 characters of base64url, 128 bits: the first 16 bytes of an
  HMAC-SHA-256 with `PAY_TOKEN_SECRET` over `purpose|ID|index`, so a repeat gives the same token and none
  is stored. The conditions are in §3 (R-23).
- **Lock discipline:** short critical sections only (check key → make ref → append rows → flush). The price
  list is fetched before the lock, and the key is checked again inside it: two copies of one message can
  both pass the first check. Email and Drive work happen after the lock is released.

## 6. Owner tools (Sheet menu, runs as the owner — not reachable from the web)

| Menu item                        | Does                                                                                                            |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Log off-site order               | Sidebar form → same validation and pricing as `order.create`, with channel WhatsApp/Instagram/in-person (OPS-1) |
| Make payment link                | `https://tantukala.embox.in/pay/#ref=…&t=<token>` + a ready WhatsApp message to copy (OPS-2, R-24)              |
| Mark paid                        | Status `Paid` + paidAt; adds to Customers totals. Also from `Expired` and `Cancelled` (§3)                      |
| Mark shipped                     | Courier + consignment → tracking link from the courier template (OPS-8); status `Shipped`                       |
| Receipt PDF / Shipping label PDF | From Docs templates into Drive; link saved on the row; receipt is not a GST invoice (OPS-4/5)                   |
| Request a review                 | Opens a WhatsApp message with the review link for delivered orders                                              |
| Quote a request                  | Sets quoted value, valid-until (+10 days), makes the payment link                                               |

## 7. Scheduled jobs (time-driven triggers)

| When            | Job                                                                                                                         |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Daily 9:00 IST  | Expire `Placed` orders older than 72 hours; email the owner a digest: claims on closed orders (§3) first, then orders and requests with a `check` mark, day-1 unpaid orders to remind, quotes expiring, requests waiting, refused-message counts (§2b) |
| Nightly         | Sanity scan (bad statuses, missing totals, rows edited into invalid values, items without an order) → one summary email if anything is wrong        |
| Weekly          | Copy the spreadsheet to a private dated backup folder; keep the last 8                                                      |
| Each email send | If today's sends approach the consumer limit (100 recipients/day), switch to the daily digest                               |

## 8. Security (server side)

1. **Access:** the Sheet, Drive folders and backups are shared only with named owners — never
   "anyone with the link". 2-factor login on the owner's Google account (SECURITY checklist).
2. **Least privilege (B-6):** explicit OAuth scopes in `appsscript.json`; Drive access limited to
   files the script creates (`drive.file`) if the spike confirms it covers the upload folder;
   spreadsheets limited to the bound Sheet; mail send only.
3. **Secrets:** pay-link token secret and IDs live in Script Properties, never in the repo.
4. **Input safety:** strict validation and length limits on every field; formula-injection escaping
   (`safeCell`); MIME and size checks on photos.
5. **Output minimisation:** lookups return status/tracking only; generic "not found" messages; no
   personal data in Log rows or `console` output.
6. **Abuse:** honeypot, rate limits, idempotency, nothing made or shipped before the owner verifies
   payment (the strongest control of all).
7. **Environments:** test and production never share a Sheet, folder or script; agents only ever
   touch test data, and never real customer data (guardrails).
8. **Retention (B-7 input):** how long full addresses and phone numbers are kept after delivery —
   needs the owner and a professional (DPDP Act). Until decided, nothing is deleted automatically.

## 9. Migration from v1

A one-time owner-run menu item maps v1 order rows and the existing off-site log (column layout:
IN-12) into Orders/OrderItems with `channel = legacy` and builds Customers. It runs on a **copy**
first; the original v1 Sheet is kept unchanged.

## 10. Tests

- **Unit (Node, Vitest, fake adapters):** every handler's success and error paths; pricing fixtures
  shared with the site; formula escaping; idempotent replay; lock-protected ref uniqueness under
  simulated concurrency; status transitions; expiry job.
- **Contract:** the same `tests/contracts/*.json` examples as the client, read through `load.mjs`, and
  `replyProblems` from `guards.mjs` on every reply a handler gives (LLD-05 §10).
- **Manual on the test Sheet** (owner, per release): the integration agent supplies a step list with
  expected rows.

## 11. Decisions needed from the owner

| ID  | Decision                                                                                                         | Recommendation                                                                     |
| --- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| B-1 | Order references with a random part (`TK-261012-7KQ4`) instead of a running number                               | **Yes** — can't be guessed; doesn't reveal how many orders you get                 |
| B-2 | Order emails to you carry only ref, items, total and city; full address and phone stay in the Sheet              | **Yes** — less personal data sitting in email; you open the Sheet for full details |
| B-3 | Payment links you send include a random token, so nobody can look up an order amount by guessing references      | **Yes**                                                                            |
| B-4 | Two script copies, each bound to its own Sheet (test and production), pushed with `clasp` by you only            | **Yes**                                                                            |
| B-5 | You edit only the status, tracking and notes columns; ID, price and formula columns are protected with a warning | **Yes** — prevents accidental damage to the records the dashboard depends on       |
| B-6 | The script asks Google for the smallest set of permissions it needs                                              | **Yes**                                                                            |
| B-7 | Data retention period for addresses and phone numbers (see §8)                                                   | Add to your inputs list; decide with a professional                                |
