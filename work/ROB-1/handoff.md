# Handoff: ROB-1, part A

Branch `task/ROB-1-a-script`, not pushed. Rulings: `rulings.md`; to confirm: 3, 10, 14.

## Patches for the lead

| Patch | What |
| --- | --- |
| `lld.patch` | LLD-06 sections 6 and 7, fix round 2: who removes backups, orders that are gone by name, the old Sheet |
| `work/MIG-1/guide.patch` | the guide: erased customers in the old Sheet, a second copy, bringing in before the set-up |

All earlier patches are in the branch.

## Threats

| Threat | Test |
| --- | --- |
| R-58 | `backup.test.mjs`: seven copies of an emptied Orders and the button nine times leave the good one; none gets older than 56 days; each kind of failed copy removes nothing; the digest warns; the cells of the file, put into a new Sheet, work |
| R-57 | `erase.test.mjs`: every tab, archives, photos, review; sums and other customers unchanged; a fault at each call to Google, then once more |
| R-39 | no sharing call (`uploads.test.mjs`), no new permission (`sheet.test.mjs`), private folder of its own |
| R-12, R-18, R-19 | nothing new built, see `rulings.md` |

## Privacy page and button

| The page says | The button |
| --- | --- |
| we delete your details from our order records **and order emails** | the emails are deleted by hand, with the search from the last window |
| we keep the order reference, pieces and total | also amounts, dates, payment number, status, how they found the shop (`privacy.patch`), and the courier and the stars of a review (not in the patch) |
| a deleted record can stay in our backups for up to 8 weeks | right while the nightly job runs: old copies go only when there is a newer good one |
| nothing about it | the version history of the Sheet, and an order not delivered yet: both in `privacy.patch` |
| nothing about it | chats and the courier keep their own data |

The page belongs to L8-2; no text was changed.

## Steps for the test Sheet

After the merge the lead brings the script to the test copy, once. No new permission is expected; if Google asks for one, stop and look why.

Choose **Set up the daily jobs** first, if this account has not done it on the test copy: without it both items refuse.

**Backup**

1. **Tantu Kala → Back up now.** Expected: "The backup is made and checked", with the rows of each tab. **Log** has `backup`, `OK`; look at `ms` of the next `nightlyJob`.
2. Drive: "Tantu Kala backups (test)" has one file without "(not checked)", and is shared with nobody.
3. Double-click it. It opens in Google Sheets. In **Orders** `total` stands at the right like a number, `createdAt` is a time, `phone` starts with +91.
4. **One row back:** before the backup, type `'=1+1` as the note of an order (with the ' in front), `'0012` as its gift message, a phone with +91, and a `paymentRef` of 12 digits. After it, delete that row in **Orders**. Copy it from the backup and paste it into column A of an empty row with **Ctrl+Shift+V**. Expected: `=1+1` is text and not 2, `0012` keeps its zeros, the phone starts with +91, all 12 digits stand there and not 6.00E+11. If one differs, tell the lead. Look up the order with its phone, or choose Mark paid: it works.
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
7. Set another order to `Paid` and erase its phone: a second question. **No**: nothing changed, also not in Customers and Uploads.
8. From a second Google account that may edit the Sheet: both items refuse and name the daily jobs. Do not set them up there.
9. Erase the first phone again: "no order, request or customer has this phone".

**Fix round 2**

1. Type `code_x0041_end` as a note, back up, open the file. Expected: the same text. If Google shows `_x005F_`, tell the lead.
2. Back up, delete one row in **Orders**, wait for the morning email. Expected: its reference, with the day of the backup.
3. With `Old orders` there and not brought in, erase its phone. Expected: "bring in first". Bring in, erase again: "delete the tab".

## Not checked

- Nothing ran at Google. Not known there: `Utilities.zip` with folders in names, Google Sheets opening the file, `md5Checksum` for a file of the script, deleting a folder with `drive.file`, how long 5,000 orders take, how long the text of a window may be.
- Whether Google really shows a second account no triggers, and what it says there for a photo.
- Whether pasting from an opened `.xlsx` keeps text like `0012` as text.
- The local fake of `npm run uat` has no menu, so neither item can be tried there.

## Later

- `order.status`: a limit for all lookups together (new number in the contract).
- v1 records when the lock is busy, and sends email without looking at the daily allowance: both end with L3-3.
- `DEFAULTS.md` row 16 can name the button.
