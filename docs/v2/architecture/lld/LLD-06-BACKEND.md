# LLD-06 — Backend (Apps Script + Google Sheets/Drive)

Version 0.2 · 23 Dec 2026 · Status: **approved** (owner, 12 Oct — B-1…B-6 accepted, D-66; B-7 → IN-17).
Version 0.2 (CTR-1) brings §2 to §5 in line with LLD-05 §2 to §4a. What changed and why:
`work/CTR-1/rulings.md`.

Server side of LLD-05. Covers OPS-1…OPS-8, CHK-1/9/10/11, REQ-1…4, PST-1/2, CMP-4, METRICS,
SECURITY T1–T15, D-25 (test environment), D-29 (shared pricing; its TypeScript build is skipped, §1), D-30
(readable replies), K-1…K-7. Implemented by `tk-apps-script`; reviewed by `tk-architect` and
`tk-security`; deployed **only by the owner**.

## 1. Project layout and deployments

```
apps-script/
  *.gs             plain Apps Script files: router, handlers, pricing, checks, Sheet/Drive/mail helpers, owner menu
  appsscript.json  time zone Asia/Kolkata, explicit OAuth scopes (B-6), web-app settings
```

- **Plain `.gs`, no TypeScript and no build step** (DEFAULTS row 6; the D-29 build is skipped). Apps Script
  puts all files in one global scope, so there is no `import`. The pricing rules and the field checks are
  written again in `.gs`; the site's engine is `src/lib/pricing.ts`. What keeps the two the same are tests:
  both run `tests/fixtures/pricing-cases.json` (F-5), and both follow `tests/contracts/`.
- **Two copies of the same code:** one script bound to the **test** Sheet, one to the **production**
  Sheet (B-4). The lead pushes to the test one, the owner to the production one. Agents never hold Google
  credentials (guardrails).
- **Setup list: Script Properties of each copy.** No property has a default in the code. Google limits how often an
  account may read them in a day, so no file reads one while it loads, and a run reads each one when it needs it, once
  (`Props.gs`). Only what another run can write meanwhile is read again (`LAST_PUBLISHED`).
- **Take orders on the site** refuses on every copy that has an older `Code.gs`, which takes orders of the old shop (R-59), and
  says when the daily jobs are not set up from this account.

| Property           | Holds                                                             | Missing or wrong                                                                                      |
| ------------------ | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `ENV`              | `test` or `production`                                            | Migrate and reset do nothing (R-44)                                                                   |
| `TEST_SHEET_ID`    | Test copy only: the ID of the test Sheet                          | The same                                                                                              |
| `SITE_URL`         | Address of the site whose `/pricing.json` counts, without a `/` at the end | `order.create` gives `SERVER`, `retryable: false`                                                   |
| `ORDERS_OPEN`      | Exactly `true` to take orders. A menu item switches it (R-16)     | **Closed.** Not set, `TRUE`, `yes` or anything else means closed, so a half-finished setup takes no orders |
| `PAY_TOKEN_SECRET` | Random text of at least 32 characters, another one in each copy   | Every action that makes or checks a token gives `SERVER`, `retryable: false` (§3)                     |
| `BUILD_TOKEN`      | 22 to 64 characters of `A-Z a-z 0-9 _ -`, another one in each copy; the same text is a secret build variable `BUILD_TOKEN` at Cloudflare, never `PUBLIC_…` (R-47) | Every `site.export` gives `NOT_FOUND`                  |
| `OWNER_EMAIL`      | Who gets emails, separated by commas (`NOTIFY_EMAIL` in v1)                              | No email; the order is still saved                                                                    |
| `REQUESTS_OPEN`    | Exactly `true` to take custom and bulk requests and their photos. Set by hand | **Closed:** `request.create` and a new photo give `SERVER`, `retryable: false`. A repeat still gets its answer, and a photo that has its row is finished |

- Web app setting: runs as the owner, accessible to anyone (needed for a public shop). Because it
  runs with the owner's permissions, its OAuth scopes are kept to the minimum (B-6).
- Google services are called only in small helper functions, so tests load the `.gs` files in Node with fakes
  in their place, as `scripts/uat/fake-apps-script.mjs` does today (no Google account needed in CI).

## 2. Request pipeline (`doPost`)

The steps run in this order; the first that fails gives the reply. The examples in `tests/contracts/`
show every reply.

1. Body longer than 600,000 characters → `SERVER`, before parsing (LLD-05 §4a).
2. Parse JSON; check that it is an object with `v: 1`, a payload and an action on the fixed list
   (own-property check, R-41); then the 100,000 limit for every action except `request.uploadPhoto`.
   Anything else, a v1 message too, → `SERVER`, `retryable: false`, always the same reply. Nothing is saved
   but the Log row (§2b); a v1 message is logged with action `legacy` (LLD-05 §2a).
3. Honeypot `hp` filled → `{ ok: true, data: {} }`, save nothing, Log code `SPAM` (§2b).
4. Clean and check the key and the fields (LLD-05 §2, §4a) → `INVALID_FIELD`, except:
   - `order.claimPaid`, `order.status`, `order.payInfo`, `review.create`, `site.export` and
     `campaign.remaining` → `NOT_FOUND`;
   - `event.log` drops what it does not accept and answers ok, also when nothing is left;
   - a bad value in `source` is dropped, a bad `buildId` counts as another build.
5. **Token first.** For `order.claimPaid`, `order.payInfo` and `request.uploadPhoto` the script works out the
   token from the reference or ID in the message and compares it; for `site.export` it compares the build token
   with `BUILD_TOKEN`. This needs no Sheet, so a stranger without a token can never make the script read one.
   A wrong token → `NOT_FOUND`, or `RATE_LIMITED` past the limit in §2a. A right token goes on and never looks at
   that count.
6. The lookup, `campaign.remaining` and `event.log` counters of §2a → `RATE_LIMITED`, also before any Sheet
   read.
7. **Read first, without the lock, and answer if nothing has to change.** A known key: the first result, or the
   refusal for another message. A claim that would not change the row: its status. A photo that is already
   saved: ok. Lookups end here. Anyone can place one order and so own one right token; repeats must not be able
   to keep the lock busy.
8. `ORDERS_OPEN` (`order.create`) or `REQUESTS_OPEN` (`request.create`, `request.uploadPhoto` of a request) is not `true` → `SERVER`, `retryable: false` (R-16). Because step 7 comes
   first, a retry of an order that is saved still gets its answer. Then the slow work, still without the lock:
   price list, totals, decoding a photo.
9. Take the **script lock** (`LockService`, wait `lockWaitSeconds`). Inside it: first `SpreadsheetApp.flush()`, so
   that nothing is answered from what this run read before the lock; then do the reads of step 7
   **again**, check the daily total (→ `RATE_LIMITED`), make the reference, write the rows,
   `SpreadsheetApp.flush()`, and only then release it. No fetch, email or Drive work inside the lock. Lock not
   free → `SERVER`, `retryable: true`, nothing saved (R-12).
10. After the lock: email, Drive, cache. Append one Log row (`time, action, result code, ms, buildId`, no
    personal data; §2b).
11. Reply with the LLD-05 envelope. Unexpected exceptions → `SERVER`, `retryable: true`, with the fixed message;
    the Log tab's error column holds a fixed error name, never the exception text or the body (R-27).

`doGet` answers a fixed line of text and reads nothing.

### 2a. Counters, limits and other numbers

The numbers are first settings, kept in one constant so they are easy to change. None is measured. The same two
tables are in `tests/contracts/contract.json`, and `tests/unit/contracts.test.ts` compares them. The rest of
this document uses the names; if a sentence somewhere gives another number, the table is right.

| Counter          | Count | Window     | Past it    | What is counted                                                                                     |
| ---------------- | ----- | ---------- | ---------- | --------------------------------------------------------------------------------------------------- |
| `order.phone`    | 3     | 1 hour     | mark       | Orders saved for one phone. The next one is saved with `check` = `phone`                            |
| `order.all`      | 30    | 1 hour     | mark       | Orders saved for everybody. `check` = `many`                                                        |
| `order.day`      | 300   | 1 day      | refuse     | Orders saved for everybody                                                                          |
| `request.phone`  | 3     | 1 hour     | mark       | Requests saved for one phone. `check` = `phone`                                                     |
| `request.all`    | 20    | 1 hour     | mark       | Requests saved for everybody. `check` = `many`                                                      |
| `request.day`    | 100   | 1 day      | refuse     | Requests saved for everybody                                                                        |
| `lookup.ref`     | 5     | 10 minutes | refuse     | Failed tries of `order.status` and `review.create` together, for one reference                      |
| `lookup.phone`   | 5     | 10 minutes | refuse     | The same, for one phone                                                                             |
| `review.day`     | 50    | 1 day      | refuse     | Reviews saved for everybody                                                                         |
| `token.wrong`    | 30    | 10 minutes | refuse     | Wrong tokens, a count for each of the four token actions. Refuses wrong tokens only                 |
| `photo.day`      | 200   | 1 day      | refuse     | Rows added to Uploads (R-38). Refuses right tokens too, but a photo that has its row can still be finished |
| `campaign.all`   | 300   | 10 minutes | refuse     | Answers of `campaign.remaining` that did not come from the cache                                    |
| `event.day`      | 2000  | 1 day      | refuse     | Log rows added by `event.log` (R-19)                                                                |
| `log.refused`    | 200   | 1 day      | count only | Log rows of messages refused in steps 1 to 3 (§2b)                                                  |
| `log.other`      | 1000  | 1 day      | count only | Log rows of other messages that save nothing (§2b)                                                  |

"Refuse" is `RATE_LIMITED`. A day is a calendar day in India. The count is what is still allowed: with 5, the
sixth try is refused; with 3, the fourth order is marked.

| Number                    | Value | Unit and use                                                                                                 |
| ------------------------- | ----- | ------------------------------------------------------------------------------------------------------------ |
| `expireOrderHours`        | 72    | Hours a `Placed` order without a quote date stays open (K-7, §7)                                             |
| `payScreenHours`          | 72    | Hours the pay screen of the site stays open on the customer's phone (LLD-04 §4a)                             |
| `clockSetBackHours`       | 1     | Hours a phone's clock may go back before that screen closes (LLD-04 §4a)                                     |
| `lastOrderDays`           | 7     | Days the phone remembers its last order (LLD-04 §6)                                                          |
| `remindOrderHours`        | 24    | Hours after which an unpaid order is in the digest, to remind the customer                                   |
| `quoteDays`               | 10    | Days a quote is valid (D-07); the last day still counts                                                      |
| `remindQuoteDays`         | 1     | Days before the last day of a quote that the digest names it                                                 |
| `lateClaimDays`           | 7     | Days a claim on a closed order stays in the digest (§3)                                                      |
| `uploadTokenHours`        | 1     | Hours an upload token works, from `createdAt` of its request or review                                       |
| `priceListMinutes`        | 5     | Minutes the script uses its copy of `/pricing.json`                                                          |
| `priceListRefetchMinutes` | 1     | Minutes between two early fetches because of another build ID                                                |
| `mismatchRefetchSeconds` | 15 | Seconds after the last try before an order that does not fit makes the script fetch the list again |
| `keyCacheHours`           | 6     | Hours the cache maps a key to its row                                                                        |
| `lockWaitSeconds`         | 10    | Seconds to wait for the lock                                                                                 |
| `secretMinLength`         | 32    | Shortest `PAY_TOKEN_SECRET`                                                                                  |
| `emailReserve`            | 20    | Emails kept back each day for the digest and warnings (§7)                                                   |
| `logKeepDays`             | 90    | Days a Log row is kept (R-19)                                                                                |

- **Orders and requests are marked, not refused** (R-14, R-15). `check` holds `phone` or `many`; when both fit,
  `phone`. (A third value, `no-email`, says that no single email could be sent, §7.) It changes nothing for the customer: same reply, same pay screen. The owner gets it in the digest
  instead of a single email. Only the daily total refuses, and the page then offers WhatsApp with the order
  filled in.
- **Each action has its own counters** (R-15). The one exception is the pair `order.status` and
  `review.create`: both answer the question "do this reference and phone belong together", so they share.
- **What counts as a failed try:** every message that passes step 4 and ends in `NOT_FOUND`. That includes a
  review for an order that is not delivered or already has one: if those did not count, the sixth reply would
  show that reference and phone match. A bad shape is refused in step 4 and does not count; it tells nobody
  anything.
- **An unknown reference is counted like a known one,** under the text that was typed and before the Sheet is
  read. The sixth try gets the same reply whether the order exists or not, and also when the details are now
  right.
- **Why 5 and 10 minutes.** Five leaves room for a customer who mistypes; the page checks the shape first, so
  only a well-formed wrong value uses up a try. The window starts at the first failed try and a refused try does
  not make it longer, so the wait is never more than 10 minutes, and WhatsApp is on the screen meanwhile. For
  a stranger who knows a phone and the date of an order, 5 in 10 minutes is 720 tries a day against 1,048,576
  references for that date (32⁴): on paper about 700 days on average, in practice less, because the count can miss
  tries that arrive together. What he would learn is a status and a tracking number. Old v1 references have
  65,536 endings, so about 45 days on paper. The cost: somebody who knows a phone can keep its status lookup
  blocked by failing on purpose. That is accepted; the order itself is not touched.
- **How to count.** `CacheService` holds `{ count, endsAt }`. Write it back with the time that is left, not a
  new window. A cache value lives 6 hours at most and can go earlier, and tries sent at the same moment
  can be missed; for the hour and 10-minute windows that is accepted. The name of a phone counter holds the
  SHA-256 of the phone, never the phone; all names go through one helper that adds a prefix for each use (R-11).
  Daily totals for orders, requests, reviews and photos are counted from the Sheet rows inside the lock, so
  they cannot be lost. Once a total is reached, a cache value says so and later messages are refused in step 8,
  after the key lookup, without taking the lock. `event.day` and the two log counts live in the cache only.

### 2b. Log rows

Saved orders, requests, reviews, claims and photos always get their Log row. Other messages cannot fill the
Sheet (R-19):

- **Refused in steps 1 to 3** (bad JSON, too long, unknown action, v1 message, hidden field): `log.refused`.
  `action` is `legacy` for an object without `v`, the name of the action when it is on the list, else
  `unknown`; never the text that was sent. `code` is `SPAM` for a hidden field, else `SERVER`.
- **Every other message that saves nothing,** repeats and lookups too: `log.other`.
- Past a cap only a counter in `CacheService` goes up, one for each of `legacy`, `SPAM` and other. The
  first `legacy` message of a day always gets a row. The digest shows the three numbers when they are not zero.

F-6 needs a test for each cap: send more than the cap, the row count stops, and an order is still saved.

## 3. Handlers

| Action                | Key steps                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `order.create`        | The whole pipeline of §2. Price list: see below. Check personalisation against the product and every piece inside a combo (LLD-05 §4, §4a). Work out the total with the shared pricing rules and map the result (LLD-05 §4). **Any of the five numbers** in `clientTotals` differs → `PRICE_CHANGED` with `detail`. No pincode lookup (R-02): city and state are saved as sent. In the lock: ref (B-1), rows in the order below, `check` (§2a). Add a Customers row if the phone has none; never change one that is there (R-29). Owner email (B-2) unless `check` is filled. Return `{ ref, total, status, claimToken }`                                                     |
| `order.claimPaid`     | Claim token must be right (else `NOT_FOUND`), then find the row. `Placed` → `Payment claimed` + `claimedAt`. `Expired` or `Cancelled` → the status stays, `claimedAt` gets the time if it is empty or older than `statusAt`, and the order goes in the digest (see below). Any other status: nothing changes. Return the status. Idempotent                                                                                                                                                                                                                                                         |
| `order.status`        | Ref + phone must both match (else `NOT_FOUND`, same message either way). Return status, `statusAt` as `updatedAt`, courier, tracking number and link, nothing personal. The link is the courier's `trackingUrlTemplate` with the number filled in, or its `trackingPageUrl`; no courier row or no number, no link. Courier, number and link only for `Shipped` and `Delivered`. A reference in two rows is `NOT_FOUND` too. `statusAt` that is no real past time: the time column of that status, else `SERVER`, `retryable: false`. A number that is a phone, or also in the row of another phone, is left out, and the Log says `TRACKING`; ten digits inside a longer number are no phone. A status that is not on the list in §4 → `SERVER`, `retryable: false`                                                                                                                                                                                         |
| `order.payInfo`       | Pay-link token (B-3) must be right (else `NOT_FOUND`), then find the row. `Placed` and inside the quote date → `{ amount }`. `Payment claimed`, `Paid`, `In making`, `Shipped`, `Delivered` → `ALREADY_PAID`. `Cancelled`, `Expired` or past the quote date → `CLOSED`. `Placed` with a value in `paymentRef` → `ALREADY_PAID`. Total not the sum of its parts, `itemsSubtotal` not the sum of its rows in OrderItems, or a quote date that is no day → `SERVER` (R-08)                                                                                                                                                                                                                                            |
| `request.create`      | Known key as for `order.create`. Create one Requests row (status `New`, `check` as in §2a); return requestId + one upload token per photo. Cart lines are saved as asked, also when sold out. The Drive sub-folder is made with the first photo, not here (R-38). Owner email as for an order                                                                                                                                                                                                                                                                       |
| `request.uploadPhoto` | Token matches the request or review ID and the index; then, from the row: it exists, `index` is below its `photoCount`, and its `createdAt` is less than `uploadTokenHours` ago (else `NOT_FOUND`). The bytes are a JPEG or PNG with sides up to 4,000 px and nothing beside the picture but JFIF, colour profile or Adobe's colour note, and size is inside the cap (else `INVALID_FIELD`). Then the two steps below                                                                                                                                                                                                                                                         |
| `review.create`       | Any refusal is `NOT_FOUND` (R-30): bad field, no match, not `Delivered`, already reviewed, key reused. Stored with `approved = FALSE` whatever the message says. `productSlug` is filled in when the order has one product (a line `quote` is not a product), otherwise the owner picks it. Return reviewId + upload tokens                                                                                                                                                                                                                                                                           |
| `campaign.remaining`  | **Owned by L2-2, on the server:** where the capacity is kept, which orders belong to a campaign and how unpaid ones count (R-20). F-6 answers every ID with `NOT_FOUND`, and the page leaves the line out. Fixed here: 0 to 10 as a number, more as `'plenty'` (R-21); unknown campaign → `NOT_FOUND`                                                                                                                                                                                                                                                               |
| `event.log`           | Keep only listed events and fields, drop values that look like a phone or email (R-27); append up to 20 rows to Log: time = `at`, or the server's time when `at` is more than one hour ahead or more than 7 days old, action = event name, code, buildId of the event, and page, action, browser and filters in `error`, joined by spaces. The message itself gets no row                                                                                                                                                                                                                                                                                                               |
| `site.export`         | Build token must match (else `NOT_FOUND`). Build the reply from the fixed field list in LLD-05: settings, and reviews where `approved` and `consent` are truly TRUE and `productSlug` is filled in; `date` is the day of `createdAt` in India. Settings and `settingsVersion` come from the last publish that was sent: its row in the Publish log, proven by the version and hash in `LAST_PUBLISHED`, never from the open tab; before the first one `SERVER`, retryable; a row that is gone, copied, changed or fails validation → `SERVER`, not retryable (R-47, R-48, LLD-07 §3)                                                                                                                                                                                                                                                                                                                 |

**Tokens.** One secret (`PAY_TOKEN_SECRET`) is enough for claim, pay and upload tokens, on these conditions:

- The signed text is `purpose|ID|index`. The purpose is one of the fixed words `claim`, `pay` and `upload`;
  the index is empty except for `upload`. So one kind of token never works as another.
- A missing secret, or one shorter than `secretMinLength`, is refused: `SERVER`, `retryable: false`, no order
  and no link. `order.create`, `request.create` and `review.create` check this before they save anything.
- A token is compared as text of exactly 22 characters, before the Sheet is read (§2 step 5).
- A token holds no time. The age of an upload comes from the row's `createdAt`, and the index must be below the
  row's `photoCount`.
- A pay link that leaks shows the amount of an unpaid order, and after that only "paid" or "closed".

**The price list.** `SITE_URL/pricing.json` is fetched outside the lock and kept in the cache for
`priceListMinutes`.

- A list is kept only when its `settings` pass the check; a bad one never replaces a good one. The last good list
  is also saved in the tab `PriceList` (JSON in cells of at most 40,000 characters), written only when its
  build ID changed, under the script lock. A flood can empty the cache, not this tab.
- When a fetch fails or the list is bad, the script uses the last good one, however old it is, and waits
  `priceListRefetchMinutes` before it tries again, or `mismatchRefetchSeconds` when an order does not fit the list. The
  time of a try is kept before the fetch starts, so messages that arrive meanwhile do not fetch too. So a site
  that is down costs at most about four fetches a minute, not one for each order (R-02).
- When an order does not fit the list (a refused personalisation, `UNAVAILABLE`, `QUOTE_REQUIRED` or `PRICE_CHANGED`)
  and the last try is at least `mismatchRefetchSeconds` old, the script fetches once more and checks again.
- **Do not refuse with an old list.** A list is old when the last fetch failed or gave a bad list. A list that was
  fetched without error in the last `mismatchRefetchSeconds` is current, whatever build ID the message has: a tab
  that was open since before a price change gets `PRICE_CHANGED` as usual. With an old list and another build ID in
  the message, the page may be right. Then the answer is `SERVER`, `retryable: true`, where it would otherwise be
  `PRICE_CHANGED`, `UNAVAILABLE`, `QUOTE_REQUIRED` or a refused personalisation. If nothing is wrong and the totals are
  the same, the order is saved.
- No good list at all: `SERVER`; `retryable: true` when the site could not be reached, `false` when it gave a
  bad list.

**Order of the rows (`order.create`).** One `appendRow` for each OrderItems row, then one for the Orders row, then
`SpreadsheetApp.flush()`, then the lock is released. The key is on the Orders row, so a key that is found
means the order is complete. Rows are never written to a place that was worked out before: the owner can add or
insert a row at the same moment. One time counts for the whole order: the moment the message arrived gives the
reference, `createdAt`, the offers and the day of the daily total. If the script stops in between, the customer gets no `ok`, and the same message
again makes a full new order. The items left behind have a reference without an Orders row: every count and
total starts from Orders and ignores them, and the nightly scan lists them. The cached key → ref is set after
the flush. A fault after the flush (customer row, email) is logged and the reply is still `ok`; Mark paid
adds a customer row that is missing.

**Photos: note first, then save (`request.uploadPhoto`).**

1. In the lock: no Uploads row for this ID and index → add one with the photo hash (SHA-256 of the
   decoded bytes) and an empty `fileId`. That
   row uses up the token and counts for `photo.day`. A row with another hash → `NOT_FOUND`. A row with the same
   hash and a `fileId` → ok, nothing more (step 7 of §2 answers this without the lock). Still in the lock the run takes
   the turn for this request ID: a mark in the cache for 2 minutes, freed at the end, also after a fault. While
   another run has it → `SERVER`, `retryable: true`. So a request has one run at a time that makes files, and copies of
   a message cannot fill Drive (R-38).
2. After the lock: save the file under the fixed name `<ID>-photo-<index + 1>.jpg` (or `.png`), then fill in `fileId`. A row with the same
   hash and an empty `fileId` is a try that broke off: look for a file with that name first, save it only
   when there is none, and fill in `fileId`. If Drive fails, the reply is `SERVER`, `retryable: true`. The
   run looks at its mark right before it makes a folder or file, and stops when it is gone. If the cache loses the mark
   while Drive is saving, one more file can be made for each loss. The later run removes its own copy for good, not to the bin.

A row that keeps an empty `fileId` is in the nightly scan. The folder is named after the ID, is made with the
first photo and its link goes on the request or review row.

**A claim on a closed order: what the owner sees.** The order keeps its status in the Sheet, with a time in
`claimedAt` that is later than `statusAt`. The daily digest starts with "Says they paid, but the order was
closed", one line for each: reference, status, total, time of the claim. No name or phone (B-2). An order that
was claimed first and closed by the owner later is not listed. A line stays in the digest for `lateClaimDays`,
or until the owner changes the status. The owner looks for the payment in the UPI app: found → Mark paid, which
works from `Expired` and `Cancelled`. If the money goes back, also **Mark paid** first and then the refund (§6), so that its number is noted; not found → a WhatsApp message to the customer.

**Writing cells.** Every value goes to the Sheet through one helper; no other code writes there (R-32).

- Text that starts with `=`, `+`, `-`, `@`, tab, CR or LF is stored as text (`safeCell`), so Sheets never runs
  it as a formula (T5).
- All text a customer typed is stored as text, whatever it looks like. Otherwise Sheets may turn "1/2" into a
  date, "0012" into 12 and "TRUE" into a tick. F-6 picks the way (plain-text format on the column, or a
  leading apostrophe) and shows on the **test Sheet** that `1/2`, `0012`, `1e5`, `TRUE` and `=1+1` come back
  exactly as typed. A fake Sheet in Node cannot show this.
- A date is checked for a real day before it is written (LLD-05 §4a, rule 8).
- Times that the script makes are real date cells in India time; replies give them in UTC. Days (`neededBy`,
  `quoteValidUntil`) are text, YYYY-MM-DD.

## 4. Sheet schema (production and test identical)

| Tab                 | Key columns                                                                                                                                                                                                                                                                                                                                                                                         | Notes                                                                                                               |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Orders              | ref · key (idempotency) · payloadHash · createdAt · channel · source · campaign · name · phone (+91…) · address · pincode · city · state · note · giftMessage · giftWrap · itemsSubtotal · offerLabel · discount · delivery · wrapFee · total · **status** · statusAt · claimedAt · paidAt · paymentRef · shippedAt · deliveredAt · quoteValidUntil · courier · consignment · receiptUrl · labelUrl · ownerNotes · check | Owner edits only the bold/editable columns (B-5). `channel`: `website`, `whatsapp`, `instagram`, `in-person` or `legacy`. `source`: the filled fields as `utmSource=…; landingPath=…`. `campaign` stays empty until L2-2 says what goes in. `quoteValidUntil` only for orders made from a quote. `check` is empty, `phone`, `many` or `no-email` (§2a). `paymentRef`: the 12 digits of the UPI payment, `cash`, or `bank` with its reference; only Mark paid fills it |
| OrderItems          | ref · slug · name · type · occasion · qty · pieces · units · unitPrice · lineTotal · personalisation                                                                                                                                                                                                                                                                                                | One row per line (METRICS units). `type` and `occasion` from the product's tags, several joined by a comma; `units` = qty × pieces; `personalisation` as `Initials: AB; Thread colour: …` |
| Customers           | phone · name · firstOrderAt · paidOrders · netRevenue · lastOrderAt · channelFirst                                                                                                                                                                                                                                                                                                                  | `order.create` adds a missing row with phone, name, `firstOrderAt` and `channelFirst`, amounts 0; only Mark paid changes one (R-29). Loyalty fields later (D-51)       |
| Requests            | id · key · payloadHash · type (custom/bulk) · createdAt · name · phone · email · company · quantity · budget · occasion · neededBy · description · cart · address · pincode · city · state · photosFolderUrl · photoCount · **status** · quotedValue · quoteValidUntil · orderRef · check                                                                                                                   | Quote valid `quoteDays` (D-07). `cart` is text, one line per piece: `2 × slug (initials: AB)`; address only when a cart became a quote |
| Reviews             | id · key · payloadHash · ref · createdAt · products · **productSlug** · rating · text · displayName · consent · photosFolderUrl · photoCount · **approved**                                                                                                                                                                                                                                         | Rows with approved, consent and a product are pulled at publish (C-6). `products`: the slugs of the order, joined by commas |
| Uploads             | id (request or review) · index · createdAt · photoHash · fileId                                                                                                                                                                                                                                                                                                                                     | One row per photo, added before the file is saved (§3): used tokens and the daily total (R-38)                      |
| Settings            | key · value · notes                                                                                                                                                                                                                                                                                                                                                                                 | Owner-managed values pulled at build (D-24): the keys of LLD-07 §4. F-6 makes the empty tab with this header; PB-2 decides how lists are written in it |
| Publish log         | time · version · snapshot · result                                                                                                                                                                                                                                                                                                                                                                  | One row for each publish: the settings as JSON and what became of it (LLD-07 §5). `site.export` reads it; no reviews in it                             |
| Log                 | time · action · code · ms · buildId · error                                                                                                                                                                                                                                                                                                                                                         | No personal data. `code` is an LLD-05 code, `OK` or `SPAM`; `action` see §2b                                        |
| PriceList           | part · fetchedAt · buildId · text                                                                                                                                                                                                                                                                                                                                                                   | The last good `/pricing.json` (§3). Hidden; nobody edits it                                                         |
| Ops, Dashboard, SEO | Per `METRICS.md` and `SEO.md`                                                                                                                                                                                                                                                                                                                                                                       | Formulas only on Dashboard                                                                                          |

**Order statuses:** `Placed` → `Payment claimed` → `Paid` → `In making` → `Shipped` → `Delivered`;
`Cancelled` from any state before Shipped; `Expired` when nobody paid in time (K-7, owner can revive).
**Request statuses:** `New` → `Quoted` (the order and its pay link exist) → `Accepted` (the order is paid) /
`Declined` / `Expired` (the quote is past its last day). Status columns use dropdown validation.

**When an order expires.** One rule, used by the daily job and by nothing else. Only `Placed` orders expire,
never `Payment claimed`, and never one with a value in `paymentRef`; the job takes the script lock, so a claim at the same moment is not lost.

| The order                    | Expires                                                                                      | Pay link (`order.payInfo`)                         |
| ---------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| has a `quoteValidUntil`      | on the first run after that day has ended in India. **The hours do not count here**         | `CLOSED` from the day after `quoteValidUntil`      |
| has no `quoteValidUntil`     | on the first run more than `expireOrderHours` after `statusAt`                               | open until the status changes                      |
| has `channel` `legacy`       | never                                                                                        | as above                                           |

`statusAt` is the time of the last status change, whoever made it: a handler, the menu, the job or the owner's
hand (§6). For a new order it is `createdAt`. So an order the owner sets
back from `Expired` to `Placed` gets the full time again and is not closed the next morning. A quote past its date
would be: for a quote, use **Quote a request** again.

## 5. References, keys and locking

- **Order ref (B-1):** `TK-YYMMDD-XXXX`, the day in India, where `XXXX` is 4 random characters from an unambiguous
  alphabet (no 0/O/1/I). Generated inside the lock and checked against Orders **and** OrderItems, where items
  of a broken-off order can be left (§3). Random rather than
  sequential, so refs can't be guessed and don't reveal order volume. v1 refs (`TK-ddMM-xxxx`) stay
  valid as `channel = legacy`.
- **Other IDs:** requests are `RQ-YYMMDD-XXXX` and reviews `RV-YYMMDD-XXXX`, made the same way.
- **Idempotency:** the key and a hash of the payload are stored on the row. The hash is SHA-256 of the payload as
  it came in, before cleaning, as JSON with the keys sorted at every level. `CacheService` maps
  key → ref for `keyCacheHours` as a fast path; a column search is the fallback. The same key with the same hash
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
| Log off-site order               | Google's plain windows, no sidebar: channel, pieces, name, phone, address, then everything with the total. Same prices, checks and save as `order.create`, also while `ORDERS_OPEN` is off; no email, and the limits of §2a do not count it. `key` is `offsite:` and a hash for each window. An order of the last 24 hours with the same phone and total is named first. What the price list has no total for (not in the shop, large or many pieces, no address, another price) is a price the owner types with a reason: one OrderItems line `quote`, `quoteValidUntil` = today + `quoteDays`, the reason in `ownerNotes` (OPS-1) |
| Make payment link                | `https://tantukala.embox.in/pay/#ref=…&t=<token>` + a ready WhatsApp message to copy (OPS-2, R-24). Only for a `Placed` order that is not past its quote date; for a quote the message names the last day. The live address only with `ENV` `production`, any other only with `test`. The same link every time; for a new one cancel the order and log it again |
| Mark paid                        | Status `Paid` + `paidAt` + `paymentRef`; works the Customers totals out from all paid orders of that phone. Works from `Placed`, `Payment claimed`, `Expired` and `Cancelled` (§3), for quotes too, whatever the date. On an order that is `Paid` or further without a number it adds only the number. Refuses a payment number that another order has, whatever its status, and the customer's own phone. An order that has a number and is not paid takes only the same number. Sets the request of a quote to `Accepted`. Names another open order of the same request before and after, and what to set by hand |
| Undo Mark paid                   | Only for a payment noted by mistake, never for a refund. Only from `Paid`: back to `Payment claimed` or `Placed` (by `claimedAt`), empties `paidAt` and `paymentRef`, works the customer out again, and sets the request of a quote back to `Quoted`. From another status the owner sets `Paid` first and the old status back afterwards; for an order with `shippedAt` the window says that it was shipped already |
| Mark shipped                     | Courier + consignment → tracking link from the courier template (OPS-8); status `Shipped`. Refused when the order's payment number is on another order too                       |
| Receipt PDF / Shipping label PDF | From Docs templates into Drive; link saved on the row; receipt is not a GST invoice (OPS-4/5)                   |
| Erase a customer | One phone, typed twice. Empties the personal cells in every tab and archive tab, and deletes the photos. Reference, pieces, amounts, dates and payment number stay. Asks again for an order that is paid and not delivered; No changes nothing. Photos that Drive does not find are named and keep their row. Refuses from an account without the daily jobs. Says so when old orders of this phone are not brought in yet, and that the old Sheet keeps its rows. Names the request or order that belongs to an erased row and has another phone; the owner decides. The last window has the Gmail search: the script cannot read the mailbox (R-57) |
| Request a review                 | Opens a WhatsApp message with the review link for delivered orders                                              |
| Quote a request                  | Asks for the price of the goods and of delivery. Makes an Orders row at once: `Placed`, `channel` `website` for a request of the site, else as asked, `quoteValidUntil` = today + `quoteDays`, total = goods + delivery, one OrderItems line with slug `quote`, `qty` 1, the goods price, and `pieces` and `units` = the quantity asked for (1 if none). Name, phone and address come from the request; an empty address the owner fills in later. `key` is `quote:`, the number of the request, `:` and the highest such number that Orders or an archive tab shows plus 1, so an order is found again after a run that stopped half way; the limits of §2a do not count it. All is written in one hold of the lock: the old order, the new one, then the request. Refused before the first question when no payment link can be made. Request: `Quoted`, `quotedValue`, `quoteValidUntil`, `orderRef`. Then the payment link. Used again on the same request, while its order is `Placed` or `Expired`, and no payment is noted: with the same price it renews the date and sets the order to `Placed`; with another price it sets the old order to `Cancelled`, so its link says `CLOSED`, makes a new order with a new link and puts the new reference in `orderRef`. An order cancelled by hand and not paid also gets a new one. Name, phone and address then come from the old order, where the owner corrects them. An order in `orderRef` that was not made here is never touched. A refund counts only when all other orders of the request are `Cancelled`. Two rows with the same `key` or `ref` are refused before the first question. The total of a recorded order never changes |

A status can also be changed by hand in the cell. An `onEdit` function then writes the time in `statusAt`, and in
`paidAt`, `shippedAt` or `deliveredAt` when that fits. The expiry rule and the claim rule depend on `statusAt`.
A change of many rows leaves out the rows that a filter hides.
A refund is the status `Cancelled` by hand: the number stays in `paymentRef`, so it stays used, and the daily job takes the
order out of the Customers totals. Customers amounts change only through **Mark paid**, **Undo Mark paid** and that job; the nightly scan lists an order that somebody set to `Paid` by
hand, so its amount is not forgotten.

## 7. Scheduled jobs (time-driven triggers)

| When            | Job                                                                                                                         |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Daily 9:00 IST  | Expire orders by the rule in §4, and the request of an expired quote with it. Work out the Customers totals again for each customer of a `Cancelled` order, or of an unpaid one with a payment number: a cancelled order is never counted. Then email the owner a digest, only when it has a line: claims on closed orders (§3) first, saying when a payment is noted on the order already, then every new order since the last digest (with the reason when `check` has a value), orders closed since the last digest, unpaid orders to remind, quotes to remind, requests still `New` (unmarked first, then the newest), days on which the limit of orders, requests or photos was reached, refused-message counts (§2b). In both lists of claims the newest claim comes first: a list that comes again each day is cut at 30 lines, and anybody can press "I've paid" |
| Nightly         | Sanity scan (bad statuses, missing totals, rows edited into invalid values, items without an order) → one summary email if anything is wrong        |
| Weekly          | With the nightly job: write all tabs but `Log` and `PriceList` into one `.xlsx` in a private folder of the script (`drive.file`; it may not copy the Sheet). Read back. A good one goes only by age, at 55 days, when there is a newer good one, and only in the nightly job. The digest warns when the last good one is older than 8 days, and names the orders that a backup of the last days has and the Sheet has not (references in the properties `BACKUP_REFS_1`, …). Menu: **Back up now** |
| A fault of the set-up | When a message from outside ends in `SETUP`, `SECRET` or `SITE_URL`, the owner gets one email with fixed words, at most one a day (Script Property `SETUP_TOLD`), and none of the emails kept back by `emailReserve` is used for it |
| Each email send | If `MailApp.getRemainingDailyQuota()` is at or below `emailReserve`, send no single email (R-18). A failed email never fails a saved order. In both cases `check` becomes `no-email` if it was empty, and the digest lists the order |

**Reminders in the digest.** Two lists, and an order is only ever in one of them:

- *Unpaid orders:* `Placed`, **no** `quoteValidUntil`, and `statusAt` + `remindOrderHours` passed since the last
  digest.
- *Quotes:* `Placed` with a `quoteValidUntil` that is today or `remindQuoteDays` away. A customer with 10 days to
  decide is not reminded after one.

The time of the last digest is in the Script Property `LAST_DIGEST`, so a day without a run loses nothing.
`LAST_DIGEST_REFS` holds the orders it named from the last minutes, `SKIPPED` the counts of refused messages of each day, and
`SCAN_SEEN` what the nightly email said last, so that the same list comes again only after a week. A list whose lines
come only once is never cut. The nightly
scan also lists rows in Uploads with an empty `fileId`, checks each total against its parts and its items
(R-08), and removes Log rows older than `logKeepDays`: at most 50 blocks of rows a night, the largest first.

## 8. Security (server side)

1. **Access:** the Sheet, Drive folders and backups are shared only with named owners — never
   "anyone with the link". 2-factor login on the owner's Google account (SECURITY checklist).
2. **Least privilege (B-6):** explicit OAuth scopes in `appsscript.json`; Drive access limited to
   files the script creates (`drive.file`), through the Drive service v3 of Apps Script. The script makes the folder
   "Tantu Kala photos" itself (the test copy adds "(test)"), because it cannot save into one made by hand;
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

The owner does it, step by step as in `docs/v2/guides/GO-LIVE-SHEET.md`; the code is `Migrate.gs`. The new shop gets a new Sheet,
script and address, and the old ones stay as they are until step 13 of the guide (R-59).

- **First set-up** makes the tabs with `ENV` `production`, after a check of the Script Properties. It never touches a tab that holds something.
- The owner copies the old tab into the new Sheet as `Old orders`. **Old orders: try first** shows counts, sums and row numbers and
  changes no cell. **Old orders: bring in** writes OrderItems, then Orders (`channel` = `legacy`), in parts of 50 orders for each hold
  of the lock, then Customers with the functions of Mark paid, and compares old with new. What is there is found by `ref`,
  `createdAt` and `total`, so a run that broke off, or a second copy days later, brings only the rest (R-45).
- A row whose reference, time, phone, amounts or status cannot be read safely stays out and is named by its row number.
- `statusAt` is the time of the order: the old Sheet has no other. `paidAt`, `shippedAt`, `paymentRef`, `slug` and `pieces` stay empty.
- The daily job never closes an order with `channel` `legacy`, and the digest does not list it.
- The off-site log (IN-12) is not part of it: no column layout is known.

## 10. Tests

- **Unit (Node, the `.gs` files with fakes for Google's services):** every handler's success and error paths;
  pricing fixtures shared with the site; formula escaping; idempotent replay; lock-protected ref uniqueness under
  simulated concurrency; status transitions; expiry job, with a quote on day 4, on its last day and the day after,
  and an order the owner revived.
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
