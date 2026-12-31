# SCRIPT-FIX: findings

All against the local stand-ins (`tests/gs/harness.mjs`, `scripts/uat/fake-apps-script.mjs`), made-up people only,
script as of 82982f1. Levels: Blocker, Major, Minor, Note. "Known" = already in the brief.

| No. | Level | Steps | Seen before the repair | Expected | Proof |
| --- | --- | --- | --- | --- | --- |
| F1 (known) | Major | Log off-site order in two windows, same customer and pieces; the second is saved between the first one's look for a twin and its lock | Two orders of ₹269, no question asked. 74 of 376 places tried | The window asks "Is this one more order?" | Second window started at each call of the first |
| F2 (known) | Minor | Quote a request, set the order to Cancelled by hand, let 40 mornings pass | Order Cancelled, request still Quoted | The request is closed too | Daily job run 40 times |
| F3 (known) | Minor | Send a JPEG that was cut: in half, before the picture data, one byte short, without its end mark | All taken in | Refused, the page can send it again | `jpegEnd_` gives the length for each |
| F4 (new) | Minor | Send a JPEG with a frame but no picture data, or a PNG without IDAT, both with a right end | Taken in: a file that shows nothing | Refused | `jpegEnd_` 314, `pngEnd_` 66 |
| F5 (known, worse than thought) | Major | Put a chart on a sheet of its own (Move to own sheet) | Back up now, nightly backup, Erase a customer and Try old orders stop with "Something went wrong at Google" | The chart is passed over | Every menu item and both jobs with and without a chart |
| F6 (new) | Major | The same chart, then the daily job | **No morning email at all, every day** (`DIGEST_FAILED`): the line about the backup reads each tab's rows before it looks at its name | The email goes out | 1 email without the chart, 0 with it |
| F7 (known) | Minor | Leave the old `Code.gs` in the project | Only the menu check sees it | The morning email says so | By reading: `dailyJob` does not call `hasOldCode_` |
| F8 (known) | Minor (tests) | `toMatchObject` with two dates of the script's own realm | Passes when the dates differ | Fails | Small test in vitest 2.1.9 |
| F9 (new) | Major (local test shop only) | Order in the local test shop, restart it, look the order up | `SERVER` / `BAD_ROW`: the state file turns dates into text, and the start does not turn them back | The order is found | Two fakes on one folder. Google itself is not touched by this |
| F10 (new) | Major (privacy) | Erase a customer; while it runs, somebody presses Mark paid for an order of the same phone | "Erased: 1 order and 1 request", yet name and phone stand in Customers again, and the last window does not say so. 12 of 710 places | The window says what is left, and a second run takes it away | Mark paid started at each call of the erase |

**All ten are repaired on this branch.** The tests are in `tests/gs/script-fix.test.mjs` (F1 to F7, F10), `tests/gs/dates.test.mjs`
(F8, and both sides of midnight) and `tests/uat/fake-backend.test.mjs` (F9). The first attacks were run again after it: two windows
0 of 392 places with two orders, erase and Mark paid 0 places without a warning, every menu item and both jobs the same with a chart.
F3 has one limit: a photo that was cut and then got a right end mark still passes. To see that, the script would have to draw it.

## Attacked and found right

- 1,000 orders: new order 45 ms, daily job 2.4 s, nightly job 40 ms on this laptop; 25, 2,315 and 18 calls to the stand-in. Google's own time can only be measured there.
- Email: 50 lines of 120 Marathi letters with full choices is 53 KB text and 134 KB HTML, under Google's 200 KB. Names with `<b>`, `&`, quotes, control and direction marks change nothing in it; phone numbers and email addresses are left out; web addresses are broken up.
- The email of an order with a combo, choices, gift wrap, gift message, note and discount: every amount and line right, pincode and message not in it.
- Email limit: with 20 left or fewer (per address) the order email waits and the order is marked `no-email`; the morning list goes out while there is one left.
- Properties empty or wrong (12 kinds, every route, both jobs): the route answers with its code or works; no crash.
- Midnight in India: the day in the reference and `createdAt` are of the same moment at 23:59:59.999 and 00:00:00.
- Formula text in choice, gift message, note, courier: kept as text.

- Pairs of actions running into each other (12,978 runs of 15 actions): only F1 and F10 leave something wrong. In every other pair the end is that of one after the other, or the second one refuses with "Nothing was changed", or Erase says that something came in meanwhile. A cancel by hand in the middle of Mark paid leaves the customer uncounted until the next morning, when the daily job counts again.
- A site order in the very first second of a new shop, while the price list is saved for the first time, gets `SERVER` with "try again" (`NO_PRICE_LIST`). Nothing is saved, the second press works. With a list in the tab PriceList it cannot happen.
