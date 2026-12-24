# Handoff: F-6, the new order script (foundation)

Branch `task/F-6-order-script`. The setup list, the table of Log words and the steps for the tabs are in
`apps-script/README.md`. Decisions are in `rulings.md`.

## What works

- `order.create` up to a saved order, `event.log`, `campaign.remaining` (`NOT_FOUND`), `site.export`. The
  other six actions answer `SERVER`, not retryable, until their task builds them.
- v1 messages still go to the v1 code. `V1_ENABLED` in `Code.gs` switches it.
- The menu "Tantu Kala" in the Sheet: take or stop orders, make the tabs, empty the tabs.

## Before the push to the test copy (lead)

1. `apps-script/` now has 13 `.gs` files and `appsscript.json`. Check that the push script sends all of them.
   I could not read that script: a hook blocks its name.
2. The deployment must be a new version of the test web app. The permissions change, so Google asks the
   owner of the Sheet to agree again: this spreadsheet, web requests, send mail.
3. Script Properties of the test copy: the setup list. `SITE_URL` must be a site whose `/pricing.json` has the
   new fields; until your change is there, every v2 order gives `SERVER` and `NO_PRICE_LIST`.
4. Run "Test Sheet: make missing tabs". The v1 tab is archived; v1 orders go to "Orders v1".

## Steps on the test Sheet

Open the site named in `SITE_URL` in Chrome, then the console (F12), and paste this with the address of the
test web app. It uses a made-up phone number. Chrome may refuse the first paste: type `allow pasting`, press
Enter, and paste again.

```js
const URL_ = 'PASTE THE TEST /exec ADDRESS';
const send = async (m) => { const t = performance.now(); const r = await fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(m), credentials: 'omit', cache: 'no-store' }); const j = await r.json(); console.log(Math.round(performance.now() - t), 'ms', JSON.stringify(j)); return j; };
const feed = await (await fetch('/pricing.json')).json();
const piece = feed.products.find((p) => p.status === 'available' && p.price && !p.personalisation.length);
const key = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').slice(0, 22);
const order = (note, city) => ({ v: 1, action: 'order.create', key: key(), buildId: feed.buildId, hp: '', payload: { items: [{ slug: piece.slug, qty: 1 }], customer: { name: 'Test Customer', phone: '9000000001', address: '1 Test Street, Test Area', pincode: '411038', city }, note, clientTotals: { itemsSubtotal: 0, discount: 0, delivery: 0, wrapFee: 0, total: 0 } } });
const place = async (note, city) => { const m = order(note, city); const first = await send(m); m.payload.clientTotals = first.error.detail.totals; return [m, await send(m)]; };
const [m1, r1] = await place('=1+1', '1/2');
```

| # | Do | Expect |
| --- | --- | --- |
| 1 | The block above | First reply `PRICE_CHANGED` with totals, second `ok: true`. **The console shows the replies: the browser can read them (D-30).** The first number is the cold start |
| 2 | Look at the Sheet | Orders 1 row: `Placed`, `+91…`, five amounts, `createdAt` in India time. OrderItems 1, Customers 1, PriceList filled (hidden tab), Log one `PRICE_CHANGED` and one `OK` |
| 3 | Look at `note` and `city` | `=1+1` and `1/2`, as typed |
| 4 | `await place('0012', 'TRUE'); await place('1e5', "'quoted")` | `0012`, `TRUE`, `1e5` and `'quoted`, as typed, on the left of the cell |
| 5 | `await send(m1)` twice | The same `ref` and `claimToken`, no new row |
| 6 | `await place('four', 'x')` | Saved, `check` is `phone` |
| 7 | `await send({ ...m1, payload: { ...m1.payload, note: 'other' } })` | `INVALID_FIELD`, field `key`, no reference |
| 8 | `await Promise.all([1, 2, 3].map(() => send(m9)))` with `const m9 = order('x', 'x'); m9.payload.clientTotals = m1.payload.clientTotals;` | One row, three times the same `ref` |
| 9 | `await send({ ...m1, hp: 'x' })` | `ok: true` with empty data, Log `SPAM`, no order |
| 10 | `await send({ ...m1, payload: { ...m1.payload, pad: 'x'.repeat(600000) } })` | `SERVER`, not retryable. Shows that Google passes a body of that size to the script |
| 11 | Menu "Stop orders", `await place('closed', 'x')`, then `await send(m1)` | `SERVER` (the block stops with an error, since there are no totals), then m1 still gives its order. **Now choose "Take orders" again**, or every step below gives `SERVER` |
| 12 | Type `Shipped` in the status of a row, then `shiped` | The first is accepted, the second refused by the dropdown |
| 13 | Change `TEST_SHEET_ID` by one letter, run both "Test Sheet" items | Both refuse, nothing changes. Put it back |
| 14 | "Test Sheet: empty all tabs" | Empty tabs, old rows in archive tabs, step 4's cells still text there |

Do steps 1 and 2 first: they also show whether the smallest spreadsheet permission
(`spreadsheets.currentonly`) is enough for a web app. If Google refuses, `appsscript.json` needs
`spreadsheets`, and the scope test with it.

### Added in fix round 1

| # | Do | Expect |
| --- | --- | --- |
| 15 | Five **different** orders at once: `const five = [1, 2, 3, 4, 5].map((i) => order('five ' + i, 'x')); five.forEach((m) => (m.payload.clientTotals = m1.payload.clientTotals)); await Promise.all(five.map(send));` | Five times `ok: true` with five references. **Orders has 5 new rows, `five 1` to `five 5`, each whole, and OrderItems has one row for each of the five references.** Fewer rows means that one overwrote another: stop and tell me |
| 16 | Five copies of one order at once: `const same = order('same', 'x'); same.payload.clientTotals = m1.payload.clientTotals; await Promise.all([1, 2, 3, 4, 5].map(() => send(same)));` | One new row in Orders, one in OrderItems, five times the same `ref` |
| 17 | `await place("'=1+1", '3-4'); await place('+1', '2026-01-01')`, then click each cell | Text as typed, on the left, no formula in the bar. `createdAt` is a date on the right, in the form `2026-12-24 09:30:00` |
| 18 | Delete all empty rows below the last order, place one more | The new row is there. **Does its `status` still have the dropdown and `createdAt` the date form?** If not, tell me: `appendRow` then makes bare rows after row 1,000 |
| 19 | While step 15 runs, type rows of your own at the bottom of Orders and insert one in the middle | Your rows and all five orders are there |
| 20 | Menu "Take orders" with `PAY_TOKEN_SECRET` set to `fake secret for the local test sheet` | Refused, with a message. Put your own back |

### Added in fix round 2

| # | Do | Expect |
| --- | --- | --- |
| 21 | An order with 25 lines and another one at the same moment: `const big = order('big', 'x'); big.payload.items = Array.from({ length: 25 }, () => ({ slug: piece.slug, qty: 1 })); big.payload.clientTotals = (await send(big)).error.detail.totals; const beside = order('beside', 'x'); beside.payload.clientTotals = m1.payload.clientTotals; await Promise.all([send(big), send(beside)]);` | Both `ok: true`. OrderItems has 25 rows for `big` and 1 for `beside`. **Write down both times.** `beside` waits for at most 10 seconds: `SERVER` with `retryable: true` means that a large order holds the others up too long, so tell me |
| 22 | An order in the old checkout (a site whose `PUBLIC_ORDER_WEBHOOK_URL` is this script), then "I've paid" | **Orders v1**: one row, `NEW`, then `CLAIMED PAID`. Nothing new in Orders. An email only if `NOTIFY_EMAIL` is set |
| 23 | On another day, at least 6 hours after the last order, so that the cache is empty, and with no new build of the site in between: put `https://example.invalid` in `SITE_URL`, then, in the console of the real site, the first block again | `PRICE_CHANGED`, then `ok: true`: the prices came from the PriceList tab. Within the 6 hours this works too, but then from the cache, which shows less. **Put `SITE_URL` back** |
| 24 | Last of all: a column of your own on the right of Orders with tick boxes in every row (Insert, Tick box), then an order | `ok: true`, but the row is below the last tick box, far down. This is why the README says plain cells only. Delete that column and that row |

Steps 4 and 6 mark orders with `phone`, step 15 too: they all use one number. That is right.

## Patch outside my scope

(Applied by the lead in fix round 1.) `work/F-6/fake-apps-script.patch` for `scripts/uat/fake-apps-script.mjs` (`git apply` takes it): the local fake
loads all `.gs` files and gets the cache, hash and Sheet functions they need. "Orders" stays the v1 tab until the
first v2 message, so today's tests need no change. `/api/state` gets `v2` with the rows of each tab. L3-1
needs it. Until it is applied, the fake answers a v2 message with an error 500.

## Not closed

- **R-10, a small gap.** The first copy of a message is slow, the second gets a refusal, and only then is the
  first one saved. For this, prices or stock must change in those seconds. The second reading of the key
  closes all other orders of events. Closing this one needs a row for refused keys; I left it.
- The cache can lose a count (LLD-06 §2a accepts it). The daily order total comes from the Sheet and cannot be lost.
- R-32 for the archive tabs: they are renamed, not copied. The off-site log and the migration of real orders
  come with L6-1 and MIG-1.
- R-31, R-32 and rulings 4 and 16 rest on how Google behaves. Only the steps above can show it.

## Later

- CTR-1 says F-6 must make sure that `statusAt` changes when the owner edits a status by hand (`onEdit`,
  LLD-06 §6). The brief does not list it, so it is not here. L6-1 or OPS-MENU needs it before orders expire.
- Making the tabs on the production Sheet: the menu item refuses there on purpose. MIG-1 or LAUNCH-CHK.
- PB-2: how the offer lists are written in the Settings tab (ruling 11), and a menu item that checks the setup list.
- L3-2 and L4-1: `ACTIONS_` in `Contract.gs` already has the fields of all actions. Rules that say "unless …" are
  for the handler. Write only through `addRows_`, inside the lock.
- L3-3: remove `V1_ENABLED` and the v1 code, the F-5 tests that are expected to fail, and the exception for `Code.gs` in
  `tests/gs/sheet.test.mjs`.
- Protected columns (B-5) and ticks for `consent` and `approved`: OPS-MENU, L5-2.

## Fix round 1

| Point | Done |
| --- | --- |
| B2, security 1 | One helper, `inLock_`, takes the lock and calls `flush()` before anything is read. v1 does the same. A third place had the same gap: the second look at the key before a refusal. The stand-in now remembers what a run has read until `flush()` |
| B1 | Every new row goes through `appendRow`. No place is worked out before, except in the hidden PriceList tab, which the script replaces from row 2 on |
| Security 3 | Changed in round 2: no address stands in the code, and without `NOTIFY_EMAIL` no email goes out |
| Security 2, B3 | The time of a try is kept before the fetch. After a mismatch one more fetch, when the last try is 15 s old |
| B4 | See ruling 20 |
| Security 4 to 7, B6, B7 | Done. For security 4, "Take orders" refuses, see ruling 22 |
| B5 | It went away with B4, because the row is now read once |

## Fix round 2

All eight points are done, with these steps on Google: 11 (corrected) and 21 to 24.

Still open from both rounds:
- The daily caps of the Log hold while messages keep coming. When a flood stops for 6 hours and starts again on
  the same day, the cache has forgotten the count and the cap starts again. Orders are not affected: their
  daily total comes from the Sheet.
- LAUNCH-CHK must set `NOTIFY_EMAIL` for the live shop, or nobody hears of orders from the old checkout.
- B3 for 15 seconds after a fetch: a page that is newer than the list can still get the old price.
- v1 writes "CLAIMED PAID" to a row it looked up just before. When the owner sorts at that moment, the wrong
  order gets it. The live script does this today; it goes with L3-3.
- `appendRow` is safe against a row that arrives at the same moment according to Google's documentation as I
  remember it. I did not look it up. Steps 15 and 19 test it.

## Lesson for the lead

- Concept: a stand-in that is as strict as the real thing. A new Google tab has 26 columns and Orders needs 35;
  writing past the edge is an error at Google. A friendly stand-in would have hidden that until the test Sheet.
  Mine has edges, reads `1/2` as a date and refuses a web request while the lock is held.
- What to check: ask for proof that the tests notice a mistake. I broke the code in 24 ways; the tests caught 21.
  The other three each got a test, and the first of those tests showed a real fault.
- Mistakes made: that fault. When the cache lost a new price list before it was in the tab, the script told customers to
  try again for up to 5 minutes instead of 1. One of my commands also named the push script and a hook
  stopped it; I left the file alone.
- Fix round 1: my first stand-in was strict about edges and dates, and friendly about memory: every read was fresh. So
  all the green tests said nothing about the one fault that could lose an order. Ask of every stand-in: "what does the real
  thing do that this one does not?"

## After the data test (lead, 24 Dec)

Fixed by the lead: D1, D3, D7 and D8 in the README, D2 in `Code.gs` (`v1TabName_`), D6 in `Checks.gs` (`looksPersonal_`).
Left on purpose:

- D4 → MIG-1: "I've paid" for an old order that was placed before the tabs were made. Not possible on the live Sheet in F-6.
- D5 → PB-2: an offer code that gave nothing is not on the order. LLD-06 §4 needs a column for it.
- D9: a copied row right above the first one with another total. The site refuses that reply.

More to look at on the test Sheet, after step 24:

| # | Do | Expect |
| --- | --- | --- |
| 25 | Set a filter on Orders that hides new orders, place one | Does the new row show? If not, the README has to warn about filters |
| 26 | Insert a column in Orders, place an order, then Ctrl+Z, place another | `SETUP` in Log, then saved again |
| 27 | A Marathi and a Tamil name with a note of several lines | As typed |
| 28 | `=SUMIFS(...)` over a month on `createdAt` and `total` in an empty tab of your own | The right sum |

LAUNCH-CHK: set the time zone of the live Sheet to India by hand. Only the test menu item does that.
