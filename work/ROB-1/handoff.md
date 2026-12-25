# Handoff: ROB-1, part A

Branch `task/ROB-1-a-script`, not pushed. Rulings: `rulings.md`; to confirm: 3, 10, 14.

## Patches for the lead

| Patch | What |
| --- | --- |
| `harness.patch` | **Needed at the merge.** `createScript` gets zip, MD5 and Drive get/update from `drive-kit.mjs`, the two menu items, and `LAST_BACKUP`. Without it the older tests of the nightly job are red |
| `menu.patch` | "Back up now" and "Erase a customer" in the menu |
| `lld.patch` | LLD-06 sections 6 and 7: the row Weekly was a copy of the Sheet, which the permissions do not allow |

## Threats

| Threat | Test |
| --- | --- |
| R-58 | `backup.test.mjs`: ten runs leave the 8 newest; each kind of failed copy removes nothing; the digest warns; all rows brought back into a new Sheet work |
| R-57 | `erase.test.mjs`: every tab, archives, photos, review; sums and other customers unchanged; a fault at each call to Google, then once more |
| R-39 | no sharing call (`uploads.test.mjs`), no new permission (`sheet.test.mjs`), private folder of its own |
| R-12, R-18, R-19 | nothing new built, see `rulings.md` |

## Privacy page and button

| The page says | The button |
| --- | --- |
| we delete your details from our order records **and order emails** | the emails are deleted by hand, with the search from the last window |
| we keep the order reference, pieces and total | also dates, payment number, status, courier, how they found the shop, and the stars of a review |
| a deleted record can stay in our backups for up to 8 weeks | right while the nightly job runs: old copies go only when a new one is made |
| nothing about it | the old text stays in the version history of the Sheet; Google has no button to delete it |
| nothing about it | an order that is not delivered can stay until it is; chats and the courier keep their own data |

The page belongs to L8-2; no text was changed.

## Steps for the test Sheet

After the merge the lead brings the script to the test copy, once. No new permission is expected; if Google asks for one, stop and look why.

**Backup**

1. **Tantu Kala → Back up now.** Expected: "The backup is made and checked", with the rows of each tab. **Log** has `backup`, `OK`; look at `ms` of the next `nightlyJob`.
2. Drive: "Tantu Kala backups (test)" has one file without "(not checked)", and is shared with nobody.
3. Double-click it. It opens in Google Sheets. In **Orders** `total` stands at the right like a number, `createdAt` is a time, `phone` starts with +91.
4. **One row back:** delete the row of an order in **Orders**. Copy it from the backup and paste it into column A of an empty row. Look up the order with its phone, or choose Mark paid: it works.
5. **Everything back:** the steps "Bring back everything" of the README, once, on the test copy.
6. **5,000 orders:** fill **Orders** and **OrderItems** with made-up rows, each with another `ref`. Back up now, and take the time. Expected: far below six minutes. Then **Test Sheet: empty all tabs**.

**Erase**

1. Send a custom request with two photos and place an order, both with your own phone, from a v2 build. Type `0` and your ten digits in `phone` of the order.
2. **Erase a customer**, type the phone. Expected: 1 order, 1 request, 2 photos, 1 row in Customers, and the references.
3. Type it once more. Expected: "Erased", a search for Gmail, 8 weeks.

| Tab | Expected |
| --- | --- |
| Orders | name, phone, address empty; `Cancelled`; total as before |
| Requests | `Declined`, `photoCount` 0, description empty |
| Uploads | `id` and `fileId` empty |
| Customers | phone and name empty, totals as before |
| Log | `erase` twice: `STARTED`, `OK`, with the references |

4. Drive: the folder with the number of the request is gone, also from the Bin.
5. Search the Sheet for your phone (Ctrl+F, then "all sheets"): nothing.
6. Copy the search into Gmail: it finds the emails of this order and no daily list.
7. Set another order to `Paid` and erase its phone: a second question. **No**: the order is as it was.
8. Erase the first phone again: "no order, request or customer has this phone".

## Not checked

- Nothing ran at Google. Not known there: `Utilities.zip` with folders in names, Google Sheets opening the file, `md5Checksum` for a file of the script, deleting a folder with `drive.file`, how long 5,000 orders take, how long the text of a window may be.
- Whether pasting from an opened `.xlsx` keeps text like `0012` as text.
- The local fake of `npm run uat` has no menu, so neither item can be tried there.

## Later

- `order.status`: a limit for all lookups together (new number in the contract).
- v1 records when the lock is busy, and sends email without looking at the daily allowance: both end with L3-3.
- The backup could warn when Orders has fewer rows than the week before.
- `DEFAULTS.md` row 16 can name the button.
