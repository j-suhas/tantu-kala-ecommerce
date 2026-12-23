# data — SD-1 (17 Dec 2026) · model claude-sonnet-5-5 · seed SD-1

Branch `task/SD-1-t-data`, slot 2, local fake only (test Google Sheet not in scope).
Rounds: core, data, owner-ops, wildcard 1 (edge; "trying to pay less"; Android 360x800, dark + reduced
motion; backend delayed 5 s), wildcard 2 (devices; returning customer with old cart; Android 360x800;
offline after submit).

**Covered:** product page, cart, checkout, pay and placed screens; POST body, fake-sheet row, owner
email, claim-paid; `Code.gs`; the local fake; `src/lib/types.ts`; `products.ts` status handling.

**Not covered:**
- The real Google Sheet and MailApp. The site writes the phone with a leading `+91` as a string.
  I assume real Sheets may read it as a number and drop the `+`; the fake keeps it as typed. Not verified.
- Concurrency. The fake runs requests one at a time, so a claim-paid that overtakes a slow order
  cannot be reproduced.
- "Add a product" as the owner does it (testers cannot edit `products.json`), so no build, catalogue,
  filter or sitemap check for a new product. Sorting the sheet and adding a column at the end: not run.
- LLD-07 publish steps (none in this change). Formula injection and the scanner (breaker).
- The core run opened the product page directly, not through Home. Probes ran on 360x800 only.

## Core check

| Unit after 10% off | Qty | Subtotal | Coupon 20% | Shipping | Total | UPI `am` | Sheet client / verified | Match? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 252 | 2 | 504 | -100 | free | 404 | 404 | 404 / 404 | YES |

By hand: ceil(504 x 0.8) = 404. Row: `2x Pastel Rainbow Rakhi Set (Set of 2) @252`, item count 2, coupon
`20% (-100)`, name, phone, address + city + state, pincode, multi-line note, status NEW, IST time. All 15
headers match `Code.gs`. One row, one email (subject `New order #TK-1712-5AF7 — UAT Data-Tester  ⚠ (2 flags)`
in the first run). Double tap on "I've paid": CLAIMED PAID, still one row and one email. Passes on all
4 Playwright projects. A row set to VERIFIED stays VERIFIED after claim-paid.

## Findings

| # | Sev | Finding |
| --- | --- | --- |
| F1 | Blocker (existing v1 behaviour) | Customer is asked to pay for an order that was never recorded |
| F2 | Major | A sold-out product in an old cart is accepted, with nothing that says it is sold out |
| F3 | Major | `Match?` says YES although the item lines are wrong |
| F4 | Major | `order.payInfo` type has no pay-link token (claim b) |
| F5 | Major | Status `sold-out`, `hidden` or `made-to-order` is sold as available (claim e, also mine by owner-ops) |
| F6 | Minor | Reload after "I've paid" asks the customer to pay again |
| F7 | Minor | Event `props` accepts name and phone (claim c) |
| F8 | Minor | Local fake and its test differ from production in two places |

None of these comes from the SD-1 diff's page code (it changes no page or Apps Script behaviour). F4, F5
and F7 involve the new `types.ts`.

### F1 — Blocker: pay screen without a recorded order
- Steps: add a product, fill checkout, make the POST to `/exec` fail (offline), tap "Place order".
- Expected: hard rule 5, "final total shown → order recorded → customer pays"; LLD-04, "The cart is
  cleared **only** when the server confirms the order (`placed`), never before."
- Actual: pay screen with `₹404` and QR, cart emptied (`[]`), 0 rows, 0 emails, no message.
  `recordOrder` uses `no-cors` and `completeOrder` does not wait, so a server refusal is invisible too.
- Same cause: offline when tapping "I've paid" shows the thank-you screen and the row stays NEW.
- Proof: `{"payShown":true,"amount":"₹404","cart":"[]","rows":0}`; failed on all 4 projects.
- Test: `e2e/sd1-data-order.spec.mjs` "sd1-data-F1".

### F2 — Major: sold-out product goes through
- Steps: put a `sold_out` product in `tk_cart_v1` (a cart saved before the owner marked it), check out.
- Expected: LLD-04 edge cases, "item sold out or hidden after it was added"; LLD-06 §3 `order.create`,
  "Validate items (exist, visible, available ...)".
- Actual: no notice in the cart, pay screen appears. `expectedTotal_` never reads `status`. When the owner
  changes only the status (price kept), the sheet says `Match? YES` and no flag mentions stock. With the
  one sold-out product in today's data (price `null`) the row says MISMATCH, verified total 0.
- Proof: server probe `items "1x UAT Sold @300", pay 300, verified 300, match YES`; browser probe
  `mentionsSoldOut:false, pay "₹150", Verified Total 0, MISMATCH`.
- Test: `tests/sd1-data-record.test.mjs` "sd1-data-F2".

### F3 — Major: item lines are not checked
- Expected: LLD-06 §3 "Validate items (exist ...)", "Recompute totals ...; any difference → `PRICE_CHANGED`".
  The owner packs from the Items column and trusts `Match?`.
- Actual, all three `Match? YES`:
  - unknown slug is skipped (`Code.gs` line 515 `if (!p) return;`): row `1x UAT A @200` + `3x UAT Big Set @999`,
    to pay 200.
  - negative quantity: `2x UAT Sold @300` + `-2x UAT A @200`, to pay 200.
  - decimal quantity, through the normal product page (type 1.5 in Qty): `1.5x Bhaiya Bhabhi Rakhi Set @288`,
    count 1.5, to pay 432, verified 432. No devtools needed.
- The first two need a hand-made request.
- Test: `tests/sd1-data-record.test.mjs` "sd1-data-F3" (3 cases).

### F4 — Major: pay-link token missing from the contract
- Expected: LLD-06 §3 `order.payInfo`, "Ref + pay-link token (B-3) must match"; LLD-05 §10a, "`/pay/` links
  carry a random token". (LLD-05 §3's summary row says only "ref", so the two LLDs need one wording.)
- Actual: `types.ts` `payload: { ref: string }`. This does not compile:
  `const p: ApiActions['order.payInfo']['payload'] = { ref: 'TK-260101-ABCD', token: 't' };`
  → "'token' does not exist in type '{ ref: string; }'".
- Nothing imports the type yet, so nothing is exposed today.
- Test: `tests/sd1-data-types.test.mjs` "sd1-data-F4".

### F5 — Major: v2 status spelling puts the product back on sale
- Steps: an entry with `"status": "sold-out"` (or `hidden`, `made-to-order`) goes through `products.ts`.
- Expected: ARCHITECTURE §3.1, "`status`: `available | made-to-order | sold-out | hidden`", the spelling
  `types.ts` now exports.
- Actual: all three become `available` (only `made_to_order` and `sold_out` are known).
- Proof / test: `tests/sd1-data-status.test.mjs`, 3 failing cases.

### F6 — Minor: paid customer sees the pay screen again
- Steps: place order, tap "I've paid", reload `/cart`.
- Actual: `payActive:true, placed:false, amount "₹288", paidBtn:true`. The claim is not stored in
  `tk_last_order_v1`, which lasts 24 h.
- LLD-04 restores `placed` on refresh but says nothing about a claimed order, so I rate it Minor.
  The lead may rate it higher: the customer could pay twice.

### F7 — Minor: `ApiEvent.props` takes personal data
- Expected: LLD-05 §10a, events are "None personal (enforced by a type that has no personal fields)".
- Actual, compiles: `const e: ApiEvent = { name: 'place_failed', at: 't', props: { phone: '9000000001', name: 'UAT Tester' } };`
- `source?: Record<string, string>` is as open, guarded by a comment only.

### F8 — Minor: fake fidelity
- September is written `05 Sept 2026` by the fake. Apps Script's `MMM` should give `Sep` (from the Java
  date pattern rules, not run on Google).
- The fake's test "tampered total is caught ... warning in the email subject" asserts `/⚠/` with
  `offline: true`, where a valid order already has `⚠ (1 flag)` (PIN not verified). That subject
  assertion cannot fail. The `Match?` assertion beside it does work.

## Claim verdicts

| Claim | Verdict | Proof |
| --- | --- | --- |
| (a) claimPaid has no ownership check | Rejected as a type defect: LLD-05 §3 (payload "ref") and LLD-06 §3 ("Ref must exist and be `Placed`") specify ref only | Today anyone with a ref can turn NEW into CLAIMED PAID (4 hex characters per day-month, no rate limit). The owner still verifies the money, and VERIFIED is not overwritten |
| (b) payInfo has no token | Confirmed | F4 |
| (c) props / source can carry personal data | Confirmed | F7 |
| (d) retryable write without a key | It does compile (`ApiRequest<'order.create'>` with no `key`), but it copies LLD-05 §2 (`key?: string`). Not a contract break. Suggest requiring `key` for the three writes named in §5 | compiled with `typescript` |

Seen in passing, for the claim owners: (f) an untyped `ApiRequest` accepts `order.claimPaid` with a
`campaignId` payload (compiles). (g) `'Awaiting quote'` is rejected, matching LLD-06 §4; ARCHITECTURE §3
and METRICS still name that status, so the documents disagree.

## Observation, not counted

If the owner inserts a column in the middle of the sheet (tried after `Match?`), every new order shifts:
name lands in "Courier", every later value sits one column left, "NEW" lands under Note and the Status
cell is blank, because `appendRow` writes by position. `apps-script/README.md` does not warn about this.

Result: 1 Blocker, 4 Major, 3 Minor, 0 Nit
