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

1. Body over the size cap (LLD-05 §4a) → `SERVER`, before parsing.
2. Parse JSON; check that it is an object with `v: 1`, a payload and an action on the fixed list
   (own-property check, R-41). Anything else, a v1 message too, → `SERVER`, `retryable: false`, always the same
   reply. Nothing is saved but the Log row; a v1 message is logged with action `legacy` (LLD-05 §2a).
3. Honeypot `hp` filled → `{ ok: true, data: {} }`, save nothing, count in Log (`SPAM`).
4. `ORDERS_OPEN` off (R-16): `order.create` → `SERVER`, `retryable: false`.
5. Clean and check fields (LLD-05 §4a) → `INVALID_FIELD`, or `NOT_FOUND` for lookups and reviews.
6. Rate limit with `CacheService`: per action + phone hash (writes) or per ref (lookups), plus separate
   ceilings per action (R-14, R-15) → `RATE_LIMITED`.
7. For writes: take the **script lock** (`LockService`, wait up to ~10 s); everything that reads
   counters or checks duplicates happens inside the lock. Lock not free → `SERVER`, `retryable: true`,
   nothing saved (R-12).
8. Run the handler; append one Log row (`time, action, result code, ms, buildId` — no personal data).
9. Reply with the LLD-05 envelope. Unexpected exceptions → `SERVER` with the fixed message; the Log tab's
   error column holds a fixed error name, never the exception text or the body (R-27).

## 3. Handlers

| Action                | Key steps                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `order.create`        | Check fields (LLD-05 §4a). Known key: same payload hash → first result with the current status, other hash → `INVALID_FIELD` on `key`. Load `/pricing.json` (cached ~5 min; last good copy kept, R-02) and its `settings`. Check combo pieces and personalisation. Recompute with the shared pricing rules and map the result (LLD-05 §4). Totals differ → `PRICE_CHANGED` with `detail`. Generate ref (B-1) and claim token. Write Orders row + OrderItems rows; upsert Customers row. Owner email (B-2; quota-aware). Return `{ ref, total, status, claimToken }` |
| `order.claimPaid`     | Ref and claim token must match (else `NOT_FOUND`). `Placed` → `Payment claimed` + time; any other status stays. Return the status. Idempotent                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `order.status`        | Ref + phone must both match (else `NOT_FOUND`, same message either way); return status, last update, courier, tracking number, tracking URL from the courier template — nothing personal                                                                                                                                                                                                                                                                                                                                                                            |
| `order.payInfo`       | Ref + pay-link token (B-3) must match (else `NOT_FOUND`). `Placed` and inside the quote date → `{ amount }`. `Payment claimed`, `Paid`, `In making`, `Shipped`, `Delivered` → `ALREADY_PAID`. `Cancelled`, `Expired` or past the quote date → `CLOSED`. Total not the sum of its parts → `SERVER` (R-08)                                                                                                                                                                                                                                                            |
| `request.create`      | Check fields. Known key as for `order.create`; a repeat first finishes what is missing. Create Requests row (status `New`); return requestId + one upload token per photo. Cart lines are saved as asked, also when sold out. The Drive sub-folder is made with the first photo, not here (R-38)                                                                                                                                                                                                                                                                    |
| `request.uploadPhoto` | Token matches the request or review ID and the index, and is under 1 hour old (else `NOT_FOUND`). Token already used: same photo hash → ok, other photo → `NOT_FOUND`. First bytes are JPEG or PNG and size is inside the cap (else `INVALID_FIELD`). Save to the private folder under a server-made name; add the Uploads row                                                                                                                                                                                                                                      |
| `review.create`       | Any refusal is `NOT_FOUND` (R-30): bad field, no match, not `Delivered`, already reviewed, key reused. Stored with `approved = FALSE` whatever the message says. `productSlug` is filled in when the order has one product, otherwise the owner picks it. Return reviewId + upload tokens                                                                                                                                                                                                                                                                           |
| `campaign.remaining`  | Capacity minus units in orders tagged with the campaign; `Paid` and later count in full, unpaid ones hold a small capped share for 24 hours (R-20); cached 1 min. Return 0 to 10 as a number, more as `'plenty'` (R-21). Unknown campaign → `NOT_FOUND`                                                                                                                                                                                                                                                                                                             |
| `event.log`           | Keep only listed events and fields, drop values that look like a phone or email (R-27); append up to 20 rows to Log; daily cap to protect the Sheet (R-19)                                                                                                                                                                                                                                                                                                                                                                                                          |
| `site.export`         | Build token must match (else `NOT_FOUND`). Build the reply from the fixed field list in LLD-05: settings, and reviews where `approved` and `consent` are truly TRUE and `productSlug` is filled in. Settings that fail validation → `SERVER` (R-47)                                                                                                                                                                                                                                                                                                                 |

Every value written to the Sheet passes through one helper with `safeCell()`: text that starts with `=`, `+`,
`-`, `@`, tab, CR or LF is stored as text so Sheets never runs it as a formula (T5, R-32).

## 4. Sheet schema (production and test identical)

| Tab                 | Key columns                                                                                                                                                                                                                                                                                                                                                                                         | Notes                                                                                                               |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Orders              | ref · key (idempotency) · payloadHash · createdAt · channel · source · campaign · name · phone (+91…) · address · pincode · city · state · note · giftMessage · giftWrap · itemsSubtotal · offerLabel · discount · delivery · wrapFee · total · **status** · statusAt · claimedAt · paidAt · shippedAt · deliveredAt · quoteValidUntil · courier · consignment · receiptUrl · labelUrl · ownerNotes | Owner edits only the bold/editable columns (B-5). `quoteValidUntil` only for orders made from a quote               |
| OrderItems          | ref · slug · name · type · occasion · qty · pieces · units · unitPrice · lineTotal · personalisation                                                                                                                                                                                                                                                                                                | One row per line (METRICS units)                                                                                    |
| Customers           | phone · name · firstOrderAt · paidOrders · netRevenue · lastOrderAt · channelFirst                                                                                                                                                                                                                                                                                                                  | Built from Orders; loyalty fields later (D-51)                                                                      |
| Requests            | id · key · payloadHash · type (custom/bulk) · createdAt · name · phone · email · company · quantity · budget · occasion · neededBy · description · cart · address · pincode · city · state · photosFolderUrl · photoCount · **status** · quotedValue · quoteValidUntil · orderRef                                                                                                                   | Quote valid 10 days (D-07). `cart` is text, one line per piece; address only when a cart became a quote             |
| Reviews             | id · key · payloadHash · ref · createdAt · products · **productSlug** · rating · text · displayName · consent · photosFolderUrl · photoCount · **approved**                                                                                                                                                                                                                                         | Rows with approved, consent and a product are pulled at publish (C-6)                                               |
| Uploads             | id (request or review) · index · createdAt · photoHash · fileId                                                                                                                                                                                                                                                                                                                                     | One row per saved photo: used tokens and the daily total (R-38)                                                     |
| Settings            | key · value · notes                                                                                                                                                                                                                                                                                                                                                                                 | Owner-managed values pulled at build (D-24): threshold, wrap fee, offers, size limits, couriers' tracking templates |
| Log                 | time · action · code · ms · buildId · error                                                                                                                                                                                                                                                                                                                                                         | No personal data. `code` is an LLD-05 code, `OK` or `SPAM`; action `legacy` for v1 messages                         |
| Ops, Dashboard, SEO | Per `METRICS.md` and `SEO.md`                                                                                                                                                                                                                                                                                                                                                                       | Formulas only on Dashboard                                                                                          |

**Order statuses:** `Placed` → `Payment claimed` → `Paid` → `In making` → `Shipped` → `Delivered`;
`Cancelled` from any state before Shipped; `Expired` after 3 unpaid days (K-7, owner can revive).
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
- **Tokens** (claim, pay link, upload) are 22 characters of base64url, 128 bits. Suggested: the first 16
  bytes of an HMAC-SHA-256 with `PAY_TOKEN_SECRET` over the token's purpose and the ref or the ID and index,
  so a repeat gives the same token and none is stored. The purpose keeps one kind from working as another.
  Without the secret no token is made and no order is taken; there is no default (R-23).
- **Lock discipline:** short critical sections only (check key → make ref → append rows). Email and
  Drive work happen after the lock is released.

## 6. Owner tools (Sheet menu, runs as the owner — not reachable from the web)

| Menu item                        | Does                                                                                                            |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Log off-site order               | Sidebar form → same validation and pricing as `order.create`, with channel WhatsApp/Instagram/in-person (OPS-1) |
| Make payment link                | `https://tantukala.embox.in/pay/#ref=…&t=<token>` + a ready WhatsApp message to copy (OPS-2, R-24)              |
| Mark paid                        | Status `Paid` + paidAt; adds to Customers totals                                                                |
| Mark shipped                     | Courier + consignment → tracking link from the courier template (OPS-8); status `Shipped`                       |
| Receipt PDF / Shipping label PDF | From Docs templates into Drive; link saved on the row; receipt is not a GST invoice (OPS-4/5)                   |
| Request a review                 | Opens a WhatsApp message with the review link for delivered orders                                              |
| Quote a request                  | Sets quoted value, valid-until (+10 days), makes the payment link                                               |

## 7. Scheduled jobs (time-driven triggers)

| When            | Job                                                                                                                         |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Daily 9:00 IST  | Expire orders unpaid for 3 days; email the owner a digest: day-1 unpaid orders to remind, quotes expiring, requests waiting |
| Nightly         | Sanity scan (bad statuses, missing totals, rows edited into invalid values) → one summary email if anything is wrong        |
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
- **Contract:** the same `tests/contracts/*.json` examples as the client, read through `load.mjs` (LLD-05 §10).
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
