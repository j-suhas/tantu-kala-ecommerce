# LLD-05 — API client (frontend ↔ backend)

Version 0.2 · 23 Dec 2026 · Status: **approved** (owner, 12 Oct — A-1…A-5 accepted, D-65). Version 0.2
(CTR-1) adds the contract for the launch: §2 to §4a and §9a. What changed and why: `work/CTR-1/rulings.md`.

One module, `src/lib/api.ts`, is the only code that talks to the backend. Everything else calls
typed functions (`api.createOrder(…)`). When the backend later moves to Cloudflare Workers (tier 1),
only this module and its base URL change (LEAD-QA A4). Supersedes the GET lookups in
`ARCHITECTURE.md` §6. Implemented by `tk-data` (`lib/api.ts`, `lib/whatsapp.ts`, contracts);
`tk-apps-script` implements the server side (LLD-06).

## 1. Transport facts (checked 12 Oct 2026)

| Fact                                                                                                                                | Source / status                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST with `Content-Type: application/json` triggers a browser preflight that Apps Script can't answer (no `doOptions`), so it fails | Community sources ([GreenFlux](https://blog.greenflux.us/so-you-want-to-send-json-to-a-google-apps-script-web-app/), [Apps Script community](https://groups.google.com/g/google-apps-script-community/c/zJpevovcFLA))             |
| Sending the JSON body as `text/plain;charset=utf-8` avoids the preflight; the script reads `e.postData.contents`                    | Same sources; v1 already sends `text/plain`                                                                                                                                                                                       |
| Responses from ContentService are redirected (302) to a one-time URL on `script.googleusercontent.com`; `fetch` follows it          | [Apps Script Content Service guide](https://developers.google.com/apps-script/guides/content)                                                                                                                                     |
| Whether the browser may **read** that redirected response (CORS)                                                                    | Widely used pattern, sources disagree — **must be proven in the F-6 spike** before checkout depends on it (D-30)                                                                                                                  |
| ContentService can't set HTTP status codes — every answer is 200, so success/failure must be in the JSON body                       | Not stated in the sources found; based on the ContentService API surface — confirm in the spike                                                                                                                                   |
| v1 CSP already allows `script.google.com` and `script.googleusercontent.com` in `connect-src`                                       | `public/_headers` (checked)                                                                                                                                                                                                       |
| Request size: community reports a ~50 MB ceiling, one report of failures above ~3,500 characters                                    | [tanaikech](https://tanaikech.github.io/2017/02/05/file-upload-using-dopost-on-google-web-apps/), [Google Groups](https://groups.google.com/g/google-apps-script-community/c/g4lRYw-bUHs) — conflicting; **measure in the spike** |
| Cold-start latency of Apps Script                                                                                                   | Unknown — **measure in the spike** (sets the timeouts below)                                                                                                                                                                      |

If the spike shows responses can't be read, the fallback design is: write calls still go to Apps
Script, and the browser confirms by polling a read action — decided then, not now.

## 2. Envelope (every call)

All calls are **POST**, JSON body sent as `text/plain` (A-1). The types are in `src/lib/types.ts`, the
limits in §4a, and an example of every reply in `tests/contracts/`.

```ts
// request
{ v: 1, action: 'order.create', key?: string /* idempotency key */, buildId: string,
  hp: string /* honeypot, must be empty */, payload: { … } }

// response
{ ok: true,  data: { … }, serverTime: string }
{ ok: false, error: { code: ErrorCode, message: string, retryable: boolean, field?: string, detail?: { … } } }
```

- **Sending:** `fetch` with `Content-Type: text/plain;charset=utf-8`, `redirect: 'follow'`,
  `credentials: 'omit'` and `cache: 'no-store'`.
- **Replies are checked** with hand-written type guards (no new dependency). A reply with a missing or
  wrong field is no reply; §5 says what the client makes of it. The client reads only the fields in §3 and
  ignores others.
- **Messages** are fixed text per code, never the caller's own words and never a JavaScript error (R-27).
  The page shows its own wording for a code, and the message only when it has none, as text, never as HTML.
- **Key:** `order.create`, `request.create` and `review.create` need one; no other action sends one. The
  client makes 16 random bytes with `crypto.getRandomValues` and writes them as base64url (22
  characters). It keeps the same key until a **valid** ok reply: `ok: true` and data that pass the check. An
  ok reply that fails the check may stand for a saved order, so a new key then could make a second one. It
  also keeps the key when the customer edits the form.
- **Same key, same message:** the first result comes back with the same reference and tokens and the
  current status. This check comes before prices and before the switch that closes ordering, so a retry never
  fails because of something that changed since. The pay screen shows only for status `Placed`. `Payment
  claimed`, `Paid` and every later status show the "Payment claimed" screen, `Expired` and `Cancelled` their
  own text (LLD-04 §4a). None of these has a pay button.
- **Same key, other message:** `INVALID_FIELD` with `field: "key"` and nothing of the first one (R-10);
  `NOT_FOUND` for a review. A key that is missing or breaks its rule gets the same reply. The server
  compares a hash of the payload with its keys sorted, so a retry sends exactly the same payload, `source`
  too. A message that was refused does not use up its key.
- **Hidden field filled:** the reply is `{ ok: true, data: {}, serverTime }` for every action and nothing is
  saved. A bot sees a success. The guard refuses the empty `data`, so a person whose browser filled the
  field gets the WhatsApp route and never a pay screen for an order that does not exist. The page offers no
  Retry here: the field would still be filled.
- **Build ID** never refuses a message by itself. If it differs from the price list the server holds, the
  server fetches the list again, at most once a minute (R-02), and then compares totals. An order that does not fit
  the list makes one more fetch, when the last try is `mismatchRefetchSeconds` old (LLD-06 §3). The page takes it from
  `import.meta.env.PUBLIC_BUILD_ID`, which the build also writes in `/pricing.json`; without one it is `dev`. A
  build ID that is missing or breaks its rule counts as a different one, and the Log cell stays empty.
- **`hp`** missing or `""` is fine. Anything else, of any type, is a filled hidden field.
- **Unknown fields** are ignored and never stored, whatever they are called (`approved: true`, R-30).

### 2a. Messages in the old format (R-59)

Pages that were open or cached before v2 keep sending the v1 message for some days: an order without
`v` or `action`, and `{ action: 'claim-paid', ref }`. Those pages cannot read a reply and show the pay
screen anyway.

- **v2 gets a new web-app address.** The v1 deployment stays live and unchanged at the old address until
  the new site has been live for 7 days and no order has reached it for 2 days. This is what protects the
  customer. The new site knows only the new address.
- **If a v1 message still reaches the v2 script,** it answers like any message without a known action:
  `SERVER`, `retryable: false`. It never answers `ok: true`, saves no order, item or customer row and
  sends no email. It adds one Log row with action `legacy` and no personal data, so the owner can see that
  old pages point at the wrong address.

Examples: `tests/contracts/legacy.json`.

## 3. Actions

| Action                | Payload                                                                                                                                 | Returns (`data`)                                                                  | Timeout         | Safe to retry?                          |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | --------------- | --------------------------------------- |
| `order.create`        | items (slug, qty, personalisation), offer code, gift wrap and message, customer, note, client totals, source                            | `{ ref, total, status, claimToken }`                                              | 15 s            | Yes, with the same key                  |
| `order.claimPaid`     | ref, claimToken                                                                                                                         | `{ status }`                                                                      | 10 s            | Yes                                     |
| `order.status`        | ref, phone                                                                                                                              | `{ status, updatedAt, courier?, trackingNumber?, trackingUrl? }` and nothing else | 10 s            | Yes                                     |
| `order.payInfo`       | ref, payToken (for `/pay/`)                                                                                                             | `{ amount }`, only for an unpaid live order                                       | 10 s            | Yes                                     |
| `request.create`      | type (custom/bulk), description, quantity, budget, occasion, needed-by, contact, cart, delivery address (quote for a cart), photo count | `{ requestId, uploadTokens[] }`                                                   | 15 s            | Yes, with the same key                  |
| `request.uploadPhoto` | requestId (or a reviewId), uploadToken, index, mime, base64                                                                             | `{ ok }`                                                                          | 30 s            | Yes, the same photo with the same token |
| `review.create`       | ref, phone, rating, text, display name, consent, photo count                                                                            | `{ reviewId, uploadTokens[] }`                                                    | 10 s            | Yes, with the same key                  |
| `campaign.remaining`  | campaign ID                                                                                                                             | `{ unitsRemaining }`: 0 to 10, or `'plenty'`                                      | 8 s             | Yes                                     |
| `event.log`           | up to 20 events or client errors (no personal data)                                                                                     | `{ ok }`                                                                          | fire-and-forget | n/a                                     |
| `site.export`         | buildToken (called by the build only, LLD-07 §3)                                                                                        | `{ settingsVersion, settings, reviews[] }`                                        | 30 s            | Yes                                     |

- **`claimToken`** is kept with the last-order record on the phone. A claim moves `Placed` to
  `Payment claimed` and nothing else; on any other status it returns that status, unchanged (R-06). On
  `Expired` and `Cancelled` the server also notes the time of the claim and tells the owner (LLD-06 §3),
  because this customer may have paid. LLD-04 §4a has the screen and the text for each status, and says when
  the pay screen closes by itself.
- **`order.status`** gives in `updatedAt` the time of the last status change, and the parcel only for `Shipped` and `Delivered`. It leaves out a tracking number that breaks the `consignment` rule or is a phone number
  typed in the wrong cell, and a link that is not https (R-22).
- **`order.payInfo`** does not return a payee or UPI ID. The page takes both from `SITE.upi` (R-05).
- **`request.uploadPhoto`** serves requests and reviews: a token works only with the ID it came with, for
  one hour after the request or review was saved. The same photo again returns ok; another photo on a used
  token is `NOT_FOUND`. The page cannot get a new token: after `NOT_FOUND` it offers WhatsApp for the photo.
- **`review.create`** does not say which products were in the order (R-30).
- **`campaign.remaining`** gives a number only from 0 to 10 (R-21). On any error the page leaves the line out.
- **`site.export`** returns the listed fields only: public settings, and reviews that are approved, have
  consent and have a product. It never returns references, phones, order contents, notes or revenue targets
  (R-21, R-47). Review photos are not part of it yet. Couriers and campaigns are not part of it either: the
  script reads couriers from the Sheet itself, and campaigns are in the repo (LLD-07 §4).

Approved reviews are **not** fetched at runtime — they're pulled at publish time (D-61, C-6).

## 4. Errors

| Code             | Meaning                                                                                         | What the shopper sees                                                                             |
| ---------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `INVALID_FIELD`  | A field breaks a limit in §4a or a rule of the product (`field` says which)                     | Message next to that field. For `field: "key"`: "We may already have this" and the WhatsApp route |
| `PRICE_CHANGED`  | Any of the five numbers in `clientTotals` differs from the prices now, also when `total` is the same | "Prices were updated" and the summary with the totals from `detail`; nothing is ordered yet       |
| `UNAVAILABLE`    | A line is sold out, hidden, gone or has no price, or a piece inside a combo is (`detail.slugs`) | Those lines flagged with "Remove"                                                                 |
| `QUOTE_REQUIRED` | Cart is over the limit or has a large item (`detail.reason`)                                    | Switch to the quote flow                                                                          |
| `NOT_FOUND`      | The details do not lead to anything we may show                                                 | One sentence per action; never says which detail was wrong                                        |
| `ALREADY_PAID`   | Right pay link, and the order is paid or its payment is being checked                           | "We have this order as paid, or we are checking it. Please do not pay again. If you have not paid yet, message us on WhatsApp." and the WhatsApp button |
| `CLOSED`         | Right pay link, but the order was cancelled or expired, or the quote is past its last day       | "This payment link has closed" and the WhatsApp route                                             |
| `RATE_LIMITED`   | Too many wrong tries, or a daily total is reached (LLD-06 §2a). Never says which                | "Too many tries just now", the WhatsApp route, and what was typed stays                           |
| `SERVER`         | Anything else, always our fault                                                                 | `retryable: true`: Retry and WhatsApp (§6). `false`: WhatsApp only                                |

`SPAM` is a Log code only; it is never sent. Timeout and offline have no reply: Retry and WhatsApp (§6).
`retryable` is true for `RATE_LIMITED` (later) and for a `SERVER` fault that can pass, such as a busy lock
or an unreadable price list. It is false when ordering is switched off, a setting is wrong or the message
itself is not understood. It is always sent, as a real true or false.

| Action                | Error codes                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------- |
| `order.create`        | `INVALID_FIELD`, `PRICE_CHANGED`, `UNAVAILABLE`, `QUOTE_REQUIRED`, `RATE_LIMITED`, `SERVER` |
| `order.claimPaid`     | `NOT_FOUND`, `RATE_LIMITED`, `SERVER`                                                       |
| `order.status`        | `NOT_FOUND`, `RATE_LIMITED`, `SERVER`                                                       |
| `order.payInfo`       | `NOT_FOUND`, `ALREADY_PAID`, `CLOSED`, `RATE_LIMITED`, `SERVER`                             |
| `request.create`      | `INVALID_FIELD`, `RATE_LIMITED`, `SERVER`                                                   |
| `request.uploadPhoto` | `INVALID_FIELD`, `NOT_FOUND`, `RATE_LIMITED`, `SERVER`                                      |
| `review.create`       | `NOT_FOUND`, `RATE_LIMITED`, `SERVER`                                                       |
| `campaign.remaining`  | `NOT_FOUND`, `RATE_LIMITED`, `SERVER`                                                       |
| `event.log`           | `RATE_LIMITED`, `SERVER`                                                                    |
| `site.export`         | `NOT_FOUND`, `RATE_LIMITED`, `SERVER`                                                       |

Lookups and reviews (`order.claimPaid`, `order.status`, `order.payInfo`, `review.create`, `site.export`)
answer every refusal with one identical `NOT_FOUND`, also when a field has a bad shape. `campaign.remaining`
does the same for a bad ID. `event.log` drops what it does not accept and answers ok.

**From the pricing engine to a reply.** `computeTotals` returns every problem line; the reply uses the first
of these that applies: `SERVER`, `INVALID_FIELD`, `UNAVAILABLE`, `QUOTE_REQUIRED` (`total: null`),
`PRICE_CHANGED`.

| Engine reason  | Reply code      | Reply detail       |
| -------------- | --------------- | ------------------ |
| `unknown`      | `UNAVAILABLE`   | slug of the line   |
| `hidden`       | `UNAVAILABLE`   | slug of the line   |
| `sold-out`     | `UNAVAILABLE`   | slug of the line   |
| `unpriced`     | `UNAVAILABLE`   | slug of the line   |
| `bad-quantity` | `INVALID_FIELD` | `items[n].qty`     |
| `empty-cart`   | `INVALID_FIELD` | `items`            |
| `bad-settings` | `SERVER`        | `retryable: false` |
| `bad-time`     | `SERVER`        | `retryable: false` |

- The engine does not look inside a combo. The handler checks that every slug in `includes` is in the price
  list and can be sold; if not, `UNAVAILABLE` names the combo, not the piece.
- An offer code never refuses an order by itself. If it no longer gives what the page showed, the totals
  differ and `PRICE_CHANGED` says why in `detail.codeStatus`. The customer may type it in small letters; the
  server compares it in capitals.
- `detail.lines` has every line in cart order, each with its `index` in `items`, because two lines can have
  the same slug. `detail.slugs` has each slug once; every line with that slug gets the "Remove" flag.
- After `PRICE_CHANGED` the page shows the new total and waits for the customer to press "Place order" again.
  It never sends the new total by itself.
- `stock` is not checked. It is information for the owner and is not in the price list.

## 4a. Field limits (both sides)

The client checks these before it sends and the server checks them again. The same table is in
`tests/contracts/contract.json`; a test compares the two. What the server does with a bad `key`, `buildId` or
`hp` is in §2; a bad one never gives another reply than those.

1. **Clean first.** For `line`, `text` and `name`: a tab becomes a space, CR LF and CR become LF, and in `line`
   and `name` a line break becomes a space. Control characters and invisible characters go, except the two
   joiners Marathi needs (U+200C, U+200D). Then outer spaces go. If no letter, digit, punctuation mark or
   symbol is left, the value is empty. An optional value that is empty counts as left out; a needed one is
   `INVALID_FIELD`. Hidden characters are removed, not refused (R-36). The exact list is `clean` in
   `contract.json`, the code is `clean()` in `load.mjs`.
2. **Then measure** with JavaScript `.length`, the same count as `maxlength` on a form field. Nothing is cut
   short silently: too long is `INVALID_FIELD`.
3. **Start character (T5, R-32).** `line`, `text`, keys and tokens may start with `=`, `+`, `-` or `@`; people
   write notes that way. They are accepted, and the one write helper stores every value that starts with
   `=`, `+`, `-`, `@`, tab, CR or LF as text (`safeCell`). Photo text (`base64`) can start with `+` but never goes to
   the Sheet; no other rule allows those characters first. No code writes to the Sheet without the helper.
4. **Phone** is sent as ten digits. The client removes +91, a leading 0, spaces, hyphens and the
   hidden characters of rule 1 (a pasted number often carries them). The Sheet
   stores +91 and the digits, through the helper. A reference typed by hand gets the same care in the
   client: outer spaces go and letters become capitals. The server does neither.
5. **Personalisation:** the server also checks each value against the product in the price list: every field
   the product defines is filled in, no other field is sent, a choice is one of the options, and text is at
   most the product's `maxLength` (20 when it has none). The name of a field follows the `slug` rule, at most
   40 characters, and is looked up as an own property of the product's list, so `constructor` finds nothing.
   For a bad name `field` is `items[n].personalisation`; the name that was sent is never repeated.
6. **`source` and events** are never a reason to refuse. A value that breaks its rule, holds `@` or has ten
   or more digits in a row (spaces and hyphens ignored) is dropped (R-27). `at` and `buildId` only follow
   their own rule.
7. **Whole message (R-17):** more than 600,000 characters is refused before parsing. After parsing, when the
   action is known, more than 100,000 is refused for every action except `request.uploadPhoto`. A photo is
   at most 400 KB (409,600 bytes) after decoding.
8. **A `date` or `time` must exist.** 2026-02-30 has the right shape and is still `INVALID_FIELD`
   (`realDay()` in `load.mjs`).

A field inside `cart`, `delivery` or `source` marked "yes" is needed only when that part is sent.

| Action                | Field                        | Needed                  | Rule        | Min | Max     |
| --------------------- | ---------------------------- | ----------------------- | ----------- | --- | ------- |
| keyed actions         | `key`                        | yes                     | token       | 22  | 22      |
| every action          | `buildId`                    | yes                     | buildId     | 1   | 40      |
| every action          | `hp`                         | yes                     | empty       | 0   | 0       |
| `order.create`        | `items`                      | yes                     | list        | 1   | 50      |
| `order.create`        | `items[].slug`               | yes                     | slug        | 1   | 60      |
| `order.create`        | `items[].qty`                | yes                     | whole       | 1   | 1000    |
| `order.create`        | `items[].personalisation`    | no                      | map         | 0   | 5       |
| `order.create`        | `items[].personalisation.{name}` | no                      | slug        | 1   | 40      |
| `order.create`        | `items[].personalisation.*`  | no                      | line        | 1   | 60      |
| `order.create`        | `offerCode`                  | no                      | offerCode   | 4   | 16      |
| `order.create`        | `giftWrap`                   | no                      | bool        | -   | -       |
| `order.create`        | `giftMessage`                | no                      | text        | 1   | 500     |
| `order.create`        | `customer.name`              | yes                     | name        | 2   | 50      |
| `order.create`        | `customer.phone`             | yes                     | phone       | 10  | 10      |
| `order.create`        | `customer.address`           | yes                     | text        | 10  | 300     |
| `order.create`        | `customer.pincode`           | yes                     | pincode     | 6   | 6       |
| `order.create`        | `customer.city`              | no                      | line        | 1   | 60      |
| `order.create`        | `customer.state`             | no                      | line        | 1   | 60      |
| `order.create`        | `note`                       | no                      | text        | 1   | 500     |
| `order.create`        | `clientTotals.itemsSubtotal` | yes                     | whole       | 0   | 9999999 |
| `order.create`        | `clientTotals.discount`      | yes                     | whole       | 0   | 9999999 |
| `order.create`        | `clientTotals.delivery`      | yes                     | whole       | 0   | 9999999 |
| `order.create`        | `clientTotals.wrapFee`       | yes                     | whole       | 0   | 9999999 |
| `order.create`        | `clientTotals.total`         | yes                     | whole       | 0   | 9999999 |
| `order.create`        | `source.utmSource`           | no                      | utm         | 1   | 60      |
| `order.create`        | `source.utmMedium`           | no                      | utm         | 1   | 60      |
| `order.create`        | `source.utmCampaign`         | no                      | utm         | 1   | 60      |
| `order.create`        | `source.utmContent`          | no                      | utm         | 1   | 60      |
| `order.create`        | `source.referrerHost`        | no                      | host        | 1   | 100     |
| `order.create`        | `source.landingPath`         | no                      | path        | 1   | 200     |
| `order.claimPaid`     | `ref`                        | yes                     | orderRef    | 12  | 14      |
| `order.claimPaid`     | `claimToken`                 | yes                     | token       | 22  | 22      |
| `order.status`        | `ref`                        | yes                     | orderRef    | 12  | 14      |
| `order.status`        | `phone`                      | yes                     | phone       | 10  | 10      |
| `order.payInfo`       | `ref`                        | yes                     | orderRef    | 12  | 14      |
| `order.payInfo`       | `payToken`                   | yes                     | token       | 22  | 22      |
| `request.create`      | `type`                       | yes                     | requestType | 4   | 6       |
| `request.create`      | `description`                | unless bulk with a cart | text        | 1   | 1000    |
| `request.create`      | `quantity`                   | no                      | whole       | 1   | 10000   |
| `request.create`      | `budget`                     | no                      | line        | 1   | 60      |
| `request.create`      | `occasion`                   | no                      | line        | 1   | 60      |
| `request.create`      | `neededBy`                   | no                      | date        | 10  | 10      |
| `request.create`      | `contact.name`               | yes                     | name        | 2   | 50      |
| `request.create`      | `contact.phone`              | yes                     | phone       | 10  | 10      |
| `request.create`      | `contact.email`              | no                      | email       | 6   | 254     |
| `request.create`      | `contact.company`            | no                      | line        | 1   | 100     |
| `request.create`      | `cart`                       | no                      | list        | 1   | 50      |
| `request.create`      | `cart[].slug`                | yes                     | slug        | 1   | 60      |
| `request.create`      | `cart[].qty`                 | yes                     | whole       | 1   | 1000    |
| `request.create`      | `cart[].personalisation`     | no                      | map         | 0   | 5       |
| `request.create`      | `cart[].personalisation.{name}` | no                      | slug        | 1   | 40      |
| `request.create`      | `cart[].personalisation.*`   | no                      | line        | 1   | 60      |
| `request.create`      | `delivery.address`           | yes                     | text        | 10  | 300     |
| `request.create`      | `delivery.pincode`           | yes                     | pincode     | 6   | 6       |
| `request.create`      | `delivery.city`              | no                      | line        | 1   | 60      |
| `request.create`      | `delivery.state`             | no                      | line        | 1   | 60      |
| `request.create`      | `photoCount`                 | yes                     | whole       | 0   | 5       |
| `request.uploadPhoto` | `requestId`                  | yes                     | uploadId    | 14  | 14      |
| `request.uploadPhoto` | `uploadToken`                | yes                     | token       | 22  | 22      |
| `request.uploadPhoto` | `index`                      | yes                     | whole       | 0   | 4       |
| `request.uploadPhoto` | `mime`                       | yes                     | photoType   | 9   | 10      |
| `request.uploadPhoto` | `base64`                     | yes                     | base64      | 16  | 546136  |
| `review.create`       | `ref`                        | yes                     | orderRef    | 12  | 14      |
| `review.create`       | `phone`                      | yes                     | phone       | 10  | 10      |
| `review.create`       | `rating`                     | yes                     | whole       | 1   | 5       |
| `review.create`       | `text`                       | yes                     | text        | 1   | 500     |
| `review.create`       | `displayName`                | no                      | line        | 1   | 40      |
| `review.create`       | `consent`                    | yes                     | bool        | -   | -       |
| `review.create`       | `photoCount`                 | yes                     | whole       | 0   | 3       |
| `campaign.remaining`  | `campaignId`                 | yes                     | slug        | 1   | 60      |
| `event.log`           | `events`                     | yes                     | list        | 1   | 20      |
| `event.log`           | `events[].name`              | yes                     | eventName   | 11  | 16      |
| `event.log`           | `events[].at`                | yes                     | time        | 20  | 24      |
| `event.log`           | `events[].page`              | no                      | path        | 1   | 200     |
| `event.log`           | `events[].action`            | no                      | actionName  | 9   | 19      |
| `event.log`           | `events[].code`              | no                      | eventCode   | 6   | 14      |
| `event.log`           | `events[].buildId`           | no                      | buildId     | 1   | 40      |
| `event.log`           | `events[].browser`           | no                      | browser     | 4   | 7       |
| `event.log`           | `events[].filters`           | no                      | list        | 0   | 5       |
| `event.log`           | `events[].filters[]`         | no                      | facet       | 1   | 60      |
| `site.export`         | `buildToken`                 | yes                     | buildToken  | 22  | 64      |

| Rule        | Pattern                                                                                                                                                                 |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| name        | `^\p{L}[\p{L}\p{M}\u200C\u200D .'\u2019-]*$`                                                                                                                            |
| line        | `^[^\u0000-\u001F\u007F-\u009F]+$`                                                                                                                                      |
| text        | `^[^\u0000-\u0009\u000B-\u001F\u007F-\u009F]+$`                                                                                                                         |
| phone       | `^[6-9][0-9]{9}$`                                                                                                                                                       |
| pincode     | `^[1-9][0-9]{5}$`                                                                                                                                                       |
| email       | `^[A-Za-z0-9][A-Za-z0-9._%+-]*@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$`                                                                                                      |
| slug        | `^[a-z0-9]+(?:-[a-z0-9]+)*$`                                                                                                                                            |
| facet       | `^[a-z0-9]+(?:[:-][a-z0-9]+)*$`                                                                                                                                         |
| offerCode   | `^[A-Za-z0-9]+$`                                                                                                                                                        |
| savedCode   | `^[A-Z0-9]+$`                                                                                                                                                           |
| token       | `^[A-Za-z0-9_-]{22}$`                                                                                                                                                   |
| empty       | `^$`                                                                                                                                                                    |
| buildToken  | `^[A-Za-z0-9_-]+$`                                                                                                                                                      |
| buildId     | `^[A-Za-z0-9][A-Za-z0-9._-]*$`                                                                                                                                          |
| orderRef    | `^TK-(?:[0-9]{6}-[A-HJ-NP-Z2-9]{4}\|[0-9]{4}-[0-9A-F]{4})$`                                                                                                             |
| requestId   | `^RQ-[0-9]{6}-[A-HJ-NP-Z2-9]{4}$`                                                                                                                                       |
| reviewId    | `^RV-[0-9]{6}-[A-HJ-NP-Z2-9]{4}$`                                                                                                                                       |
| uploadId    | `^R[QV]-[0-9]{6}-[A-HJ-NP-Z2-9]{4}$`                                                                                                                                    |
| date        | `^[0-9]{4}-[0-9]{2}-[0-9]{2}$`                                                                                                                                          |
| time        | `^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{3})?Z$`                                                                                               |
| utm         | `^[A-Za-z0-9][A-Za-z0-9._~-]*$`                                                                                                                                         |
| host        | `^[a-z0-9][a-z0-9.-]*$`                                                                                                                                                 |
| path        | `^/[A-Za-z0-9/_-]*$`                                                                                                                                                    |
| base64      | `^[A-Za-z0-9+/]+={0,2}$`                                                                                                                                                |
| consignment | `^[A-Za-z0-9][A-Za-z0-9-]*$`                                                                                                                                            |
| httpsUrl    | `^https://[A-Za-z0-9.-]+(?:/[^\s"'<>]*)?$`                                                                                                                              |
| orderStatus | `^(?:Placed\|Payment claimed\|Paid\|In making\|Shipped\|Delivered\|Cancelled\|Expired)$`                                                                                |
| requestType | `^(?:custom\|bulk)$`                                                                                                                                                    |
| photoType   | `^image/(?:jpeg\|png)$`                                                                                                                                                 |
| eventName   | `^(?:checkout_start\|order_placed\|place_failed\|bulk_pitch_shown\|filter_dead_end\|client_error)$`                                                                     |
| actionName  | `^(?:order\.(?:create\|claimPaid\|status\|payInfo)\|request\.(?:create\|uploadPhoto)\|review\.create\|campaign\.remaining\|event\.log)$`                                |
| eventCode   | `^(?:INVALID_FIELD\|PRICE_CHANGED\|UNAVAILABLE\|QUOTE_REQUIRED\|NOT_FOUND\|ALREADY_PAID\|CLOSED\|RATE_LIMITED\|SERVER\|TIMEOUT\|OFFLINE\|BAD_REPLY\|SCRIPT\|HONEYPOT)$` |
| browser     | `^(?:chrome\|safari\|firefox\|edge\|samsung\|other)$`                                                                                                                   |
| fieldPath   | `^[A-Za-z0-9]+(?:\[[0-9]{1,2}\])?(?:\.[A-Za-z0-9-]+)*$`                                                                                                                 |
| codeStatus  | `^(?:applied\|unknown\|not-started\|expired\|below-minimum\|no-full-price\|not-better)$`                                                                                |
| quoteReason | `^(?:large-item\|quantity)$`                                                                                                                                            |

Dates and times: `date` is a day in India, `time` is UTC. The keyed actions are `order.create`, `request.create`
and `review.create`.

## 5. Timeouts and retries

- Every call uses `AbortController` with the timeout above (tuned after the spike). Each automatic retry gets
  the full time again, so "Place order" can take 15 + 2 + 15 seconds: the page shows that it is still working.
- **What a function gives back:** always an `ApiResult` (`src/lib/types.ts`), and it never throws. The caller makes
  the key with `newKey()` from the same module, keeps it (LLD-04 §5) and passes it in: `api.createOrder(payload,
  key)`.
- **No usable reply** is one of four things. The client returns them like an error reply, with these codes; the
  server never sends them:

| Code        | When                                                                      | Retry by itself | The page offers         |
| ----------- | ------------------------------------------------------------------------- | --------------- | ----------------------- |
| `OFFLINE`   | `fetch` fails                                                             | yes             | Retry and WhatsApp      |
| `TIMEOUT`   | No reply in time                                                          | yes             | Retry and WhatsApp      |
| `BAD_REPLY` | The reply is not JSON (a Google error page), its fields fail the check, or an order comes back with another total than the one sent | yes             | Retry and WhatsApp      |
| `HONEYPOT`  | `ok: true` with an empty `data`                                           | no              | WhatsApp only (§2)      |

- **How often by itself:**

| Actions                                                                   | Automatic retries                                                  |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `campaign.remaining`                                                      | 2, after 1 s and 3 s                                               |
| `order.status`                                                            | 1, after 1 s: a wrong pair counts also when its answer gets lost (L5-1) |
| `order.payInfo`                                                           | 1, after 1 s (L6-1)                                                |
| `order.create`, `request.create`, `review.create`                         | 1, after 2 s, with the **same key** and the same payload (A-3)     |
| `order.claimPaid`                                                         | 1, after 2 s; a repeat changes nothing                             |
| `request.uploadPhoto`                                                     | 1, after 2 s, with the same photo and token; then Retry for that photo |
| `event.log`                                                               | none                                                               |

- No automatic retry after an order that came back with another total: the same key brings back the same order.
- No automatic retry after any error reply the server sent. `retryable` only decides whether the page offers
  Retry. A press on Retry sends the same message again and may retry by itself once more.

## 6. WhatsApp fallback (`lib/whatsapp.ts`)

On a failed order or request (A-4), the shopper can send everything on WhatsApp in one tap:

- `https://wa.me/<number>?text=<message>` — the number from config; the message built from the
  same data (items with the choices made, such as colour or initials, quantities, total, name, delivery city, and the first 6 characters of the idempotency key as a
  reference, never the whole key, R-10).
- Message kept under ~1,500 characters; long carts become "…and 4 more items".
- Requests with photos say "I'll send the reference photos here".
- This link carries the shopper's own details to WhatsApp because they chose to send them; it is
  never one of our page URLs (NFR-3 still holds for the site).

## 7. Events and client errors (CHK-8, F-5)

- Events (`checkout_start`, `order_placed`, `place_failed`, `bulk_pitch_shown`,
  `filter_dead_end`) and client errors (`client_error`) have only the fields of `ApiEvent` (§4a): no
  free text, no error message. They go into a small `localStorage` queue (max 20, oldest dropped).
  **No personal data, ever.**
- The queue goes out as its own `event.log` message, right after the next API call has its reply, or with
  `navigator.sendBeacon` (body as text) when the page is hidden (A-5). It is emptied when it is sent, whatever
  comes back. Losing a few events is acceptable.

## 8. Photos (A-2)

1. `request.create` (or `review.create`) saves the row first and returns one upload token per photo.
2. Each photo is resized in the browser (longest side 1,600 px, JPEG quality ~0.8; limits tuned in
   the spike) and uploaded with `request.uploadPhoto`, one at a time, with its own progress bar.
3. A failed photo can be retried alone; the request already exists, so text is never lost.
4. Limits: up to 5 photos for a request and 3 for a review, 400 KB each after resizing (the client lowers
   the quality until it fits); JPEG/PNG/HEIC input (HEIC converted where the browser supports it,
   otherwise the shopper is asked to send it on WhatsApp).

## 9. Environments

The API URL comes from a build variable (`PUBLIC_API_URL`, replacing v1's
`PUBLIC_ORDER_WEBHOOK_URL`): local and preview builds point to the **test** Apps Script, production
to the live one (D-25). The build fails if a production build points at the test URL or vice versa.

## 9a. `/pricing.json`

The site serves this file and the script reads it to work out every total again. The type is `PricingFeed`
in `src/lib/types.ts`, the example `tests/contracts/pricing-feed.json`. The old fields stay as they are
until the v1 script is retired (§2a), because the live v1 script reads this file from the live site.

| Field                        | State | Read by    | Holds                                                                                               |
| ---------------------------- | ----- | ---------- | --------------------------------------------------------------------------------------------------- |
| `products[].slug`            | old   | v1, v2     | Slug. Hidden products are left out                                                                  |
| `products[].name`            | old   | v1, v2     | Name                                                                                                |
| `products[].price`           | old   | v1, v2     | Listed price in rupees                                                                              |
| `products[].discountPercent` | old   | v1, v2     | 0 when there is none                                                                                |
| `products[].status`          | old   | v1, v2     | `available`, `made_to_order` or `sold_out`; keep the underscores, the v1 script knows only those     |
| `products[].shippingClass`   | new   | v2         | `standard` or `large`. Always written; without it a large piece is priced as a normal order          |
| `products[].includes`        | new   | v2         | Slugs inside a combo, or `[]`                                                                        |
| `products[].personalisation` | new   | v2         | The product's fields (`id`, `label`, `type`, `options`, `maxLength`), or `[]`                       |
| `products[].pieces`          | new   | v2         | Pieces in one unit, 1 by default; for the OrderItems tab                                            |
| `products[].tags`            | new   | v2         | The `type:` and `occasion:` tags only; for the OrderItems tab                                        |
| `coupons`, `shipping`        | old   | v1 only    | `SITE.coupons` and `SITE.shipping`, unchanged. The v2 script never reads them                        |
| `settings`                   | new   | v2         | `SiteSettings`: shipping, giftWrap, giftMessage, cart, offers (`src/config/settings.mjs`)            |
| `buildId`                    | new   | v2         | The same value as on every page and in `/build.json` (LLD-07 §3)                                    |

- A file with no `settings`, or bad ones, counts as a file that could not be read: the script goes on with its
  last good copy (LLD-06 §3). With no good copy it refuses orders with `SERVER`, `retryable: false`. It never
  falls back to the old fields: they hold other prices for delivery.
- A piece inside a combo needs a price of its own and may not be hidden. Otherwise it is `sold_out` in, or
  missing from, this file and the combo cannot be ordered.
- Everything in the file is public, offer codes too (R-03). No capacity, revenue target or stock.

## 10. Tests

- **Contracts:** request and reply examples for every action are in `tests/contracts/<action>.json`, used by
  the client tests and the Apps Script tests. `envelope.json` has messages the router refuses,
  `legacy.json` the v1 messages, `contract.json` the limits, codes and server numbers. To change the contract,
  change the example first, then `contract.json`, the type and this document.
- **What the test compares** (`tests/unit/contracts.test.ts`): the tables of limits, rules, codes per action, code
  names and engine reasons in this document, and the two tables of numbers in LLD-06 §2a, with
  `contract.json`; actions, keyed actions and codes in `src/lib/types.ts` with `contract.json`; every example
  with the types and with `contract.json`. **Nothing compares the sentences** in LLD-04 to LLD-07, the
  timeouts, or §9a with the code: whoever changes those reads them again.
- **Checking a reply:** `replyProblems(action, reply)` in `tests/contracts/guards.mjs` returns everything
  that is wrong with it. The client tests run it on the examples; F-6 runs it on every reply its handlers
  give in tests. It holds a fixed list of reply fields per action, written by hand. A new reply field needs
  a change there too, next to the example, the type, `contract.json` and this document, and that change goes
  past `tk-security`.
- **Reading an example:** always through `tests/contracts/load.mjs`. It fills in `{{PHONE}}`,
  `{{OTHER_PHONE}}`, `{{EMAIL}}`, `{{LONG_BODY}}` and `{{LONG_TEXT}}`, which may not be written in a file. `given` says what the
  Sheet holds before the message. `breaksLimit` marks a request that breaks §4a; `typed: false` one the
  types would refuse; `extraFields` names fields that are not in the table.
- **Comparing a reply:** code, `retryable`, `message`, `field`, `detail`, totals and status must be equal.
  `ref`, `requestId`, `reviewId`, tokens, `serverTime` and `updatedAt` are made at run time: check their rule,
  and that a repeated message returns the same ones.
- **Unit (`lib/api.ts`):** envelope, type guards, timeout, retry rules, idempotency key reuse,
  error mapping, event queue limits, WhatsApp message length.
- **Playwright:** mocked server errors, timeout and offline for each write flow; one real smoke
  order + request against the test Apps Script per release.

## 10a. Data security for everything this client sends (added 12 Oct, owner asked)

**What data exists and where it goes**

| Data                                              | Sensitivity                                                    | Travels to                                                  | Stored where                                              |
| ------------------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------- |
| Name, phone, address, pincode, gift message, note | Personal                                                       | Apps Script (HTTPS)                                         | Orders Sheet (private), owner email (minimal, LLD-06 B-2) |
| Order items, totals, offer code                   | Business                                                       | Apps Script                                                 | Orders / OrderItems tabs                                  |
| Request text + photos                             | Personal (photos may show people/homes)                        | Apps Script → Drive                                         | Private Drive folder per request                          |
| Pincode only                                      | Low                                                            | `api.postalpincode.in` for city/state lookup (v1 behaviour) | Not stored there by us                                    |
| Events, client errors                             | None personal (enforced by a type that has no personal fields) | Apps Script                                                 | Log tab                                                   |
| WhatsApp fallback text                            | Personal, sent by the shopper's own choice                     | WhatsApp                                                    | The owner's WhatsApp                                      |

**Controls on the way**

1. **Encrypted in transit:** HTTPS only — the site already sends HSTS (`public/_headers`); Apps
   Script and Google endpoints are HTTPS-only. No plain-HTTP fallback anywhere.
2. **Nothing personal in URLs** (A-1): not in our page URLs, not in API calls, not in analytics.
   Transactional pages load no third-party scripts and use a strict referrer policy.
3. **Only allowed destinations:** the Content-Security-Policy `connect-src` lists exactly the Apps
   Script hosts and the pincode API; any other network call from our pages is blocked by the browser.
4. **Minimal requests and replies:** the client sends only what the action needs; lookups return only
   status/tracking (never name, phone or address); `/pay/` links carry a random token so order
   amounts can't be guessed by trying references (LLD-06 B-3). Reference and token stand after `#`, which
   browsers do not send to a server, and the page clears them from the address bar (R-24).
5. **Photos lose hidden metadata:** resizing in the browser re-encodes the image, which drops EXIF
   data such as the GPS location where the photo was taken. A test checks this.
6. **Minimal browser storage:** cart, and the last order's reference, total, time and claim token only; form details live only in the
   open tab (K-6); nothing personal in `localStorage`.
7. **Abuse resistance:** honeypot, server-side rate limits, random idempotency keys (not guessable),
   server re-checks every total and field; escalation option if spam appears: Cloudflare
   Turnstile (free) verified by Apps Script — not built unless needed (T14).
8. **No secrets in the browser:** the client holds no keys; anything secret lives in Apps Script
   Script Properties (LLD-06).
9. **Errors don't leak:** messages are generic ("We couldn't find that order"), never "phone doesn't
   match", and never include stack traces or internal IDs.

Server-side protections (storage, access, scopes, retention) are in `LLD-06-BACKEND.md` §8.

## 11. Decisions needed from the owner

| ID  | Decision                                                                                                                                      | Recommendation                                                                              |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| A-1 | Every call is a POST with a JSON body — including lookups — so a phone number or order details never appear in a URL (where they'd be logged) | **Yes** — corrects an earlier draft that used a URL with the phone in it                    |
| A-2 | Custom/bulk request: save the text first, then upload photos one at a time                                                                    | **Yes** — small uploads work better on mobile data, and text is never lost if a photo fails |
| A-3 | One automatic retry for orders/requests (same reference key, so no duplicates) before showing Retry/WhatsApp                                  | **Yes**                                                                                     |
| A-4 | Offer "Send on WhatsApp" whenever an order or request can't be saved                                                                          | **Yes** — a shopper is never stuck                                                          |
| A-5 | Anonymous events and error reports are batched and sent in the background, without waiting for a reply                                        | **Yes** — no personal data; occasional loss is acceptable                                   |
