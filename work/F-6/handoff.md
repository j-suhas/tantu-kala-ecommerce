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
test web app. It uses a made-up phone number.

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
| 11 | Menu "Stop orders", `await place('closed', 'x')`, then `await send(m1)` | `SERVER` (the block stops with an error, since there are no totals), then m1 still gives its order |
| 12 | Type `Shipped` in the status of a row, then `shiped` | The first is accepted, the second refused by the dropdown |
| 13 | Change `TEST_SHEET_ID` by one letter, run both "Test Sheet" items | Both refuse, nothing changes. Put it back |
| 14 | "Test Sheet: empty all tabs" | Empty tabs, old rows in archive tabs, step 4's cells still text there |

Do steps 1 and 2 first: they also show whether the smallest spreadsheet permission
(`spreadsheets.currentonly`) is enough for a web app. If Google refuses, `appsscript.json` needs
`spreadsheets`, and the scope test with it.

## Patch outside my scope

`work/F-6/fake-apps-script.patch` for `scripts/uat/fake-apps-script.mjs` (`git apply` takes it): the local fake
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

## Lesson for the lead

- Concept: a stand-in that is as strict as the real thing. A new Google tab has 26 columns and Orders needs 35;
  writing past the edge is an error at Google. A friendly stand-in would have hidden that until the test Sheet.
  Mine has edges, reads `1/2` as a date and refuses a web request while the lock is held.
- What to check: ask for proof that the tests notice a mistake. I broke the code in 24 ways; the tests caught 21.
  The other three each got a test, and the first of those tests showed a real fault.
- Mistakes made: that fault. When the cache lost a new price list before it was in the tab, the script told customers to
  try again for up to 5 minutes instead of 1. One of my commands also named the push script and a hook
  stopped it; I left the file alone.
