# Handoff: L4-1 part B, the script half

- Branch: `task/L4-1-b-script`, not pushed. Rulings: `rulings-b.md`.

## Done

- `request.create` (`Requests.gs`) for custom and bulk requests, on the saving steps it now shares with orders (`Saving.gs`).
- `request.uploadPhoto` (`Uploads.gs`): checks, tokens, private Drive folder, repeat after a fault.
- Owner email, README section "Custom and bulk requests", new words in the Log table.
- Router: the two handlers and one sentence for a photo that is not found.

## Before the script goes to the test copy

`appsscript.json` has a new permission. **Until the owner of the script agrees to it, the script does not run, also not for orders.** So do it when somebody can agree right after it.

## Steps for the test Sheet

1. The lead brings the files to the test copy (CLAUDE.md, launch sprint, rule 10).
2. In the editor, **Services** must list **Drive**. If not: **+**, Google Drive API, v3, Add.
3. In the Script Properties set `REQUESTS_OPEN` to `true`. In the test Sheet choose **Tantu Kala → Take orders on the site**, agree, and tick every box.
4. If the site still answers with the old script: **Deploy → Manage deployments → pencil → New version → Deploy**.
5. Send a custom request with two photos from a build with the switch open.

| Look at | Expected |
| --- | --- |
| **Requests** | one row: `RQ-…`, `custom`, status `New`, `photoCount` 2, `photosFolderUrl` filled |
| **Uploads** | two rows, `index` 0 and 1, both with a `fileId` |
| The link | opens a folder with two photos, `…-photo-1.jpg` and `…-photo-2.jpg` |
| Share window of the folder | only the owner |
| **Log** | `request.create` once, `request.uploadPhoto` twice, all `OK` |
| Email | one: number, type, `Photos: 2`, the day; nothing the customer typed |

6. Send the same photo again within the hour: `ok`, and still two files.
7. Set `REQUESTS_OPEN` to `false` and send a new request: the page offers WhatsApp, no new row, **Log** says `CLOSED`. Set it back.
8. Type `=1+1` as the description of a new request: the cell shows `=1+1` and not 2.
9. Look at `ms` in **Log** for a photo of about 400 KB. The page waits 30 seconds.
10. Delete the test request as the README says, to the end.

## Patches for the lead (outside my write scope)

1. `scripts/uat/fake-apps-script.mjs`: `git apply work/L4-1/fake-requests-open.patch`. Without it the local test sheet takes no requests, because `REQUESTS_OPEN` is missing there.
2. LLD-06: `git apply work/L4-1/lld-06.patch`.
3. `THREATS.md`: R-10, R-14, R-18, R-28, R-32, R-37, R-38, R-39 and R-42 have their tests for this task in `tests/gs/requests.test.mjs`, `uploads.test.mjs` and `sheet.test.mjs`.

## Later

- L5-2 (receipts and labels) can use `driveItem_` and the same permission.
- A menu item for `REQUESTS_OPEN`, next to "Take orders on the site".
- `REQUESTS_OPEN` belongs in the launch checklist.

## Not checked

Anything at Google: that `drive.file` with the Drive service works in this script, that the manifest switches the service on, how fast Drive finds a folder that was made a second ago (if it is slow, a second folder or copy can appear), whether it takes `ignoreDefaultVisibility` and `remove`, a photo from Safari on a real iPhone (the test photos come from Chromium and WebKit on Windows), and the time for a large photo.

## Lesson for the lead

- Concept: a photo needs two places, a row and a file, and a fault can come between them. The row goes first, so what is missing can be seen and finished.
- What to check: ask what the script says when the file is there and the answer got lost. The next try must find it.
- Mistakes: breaking the script on purpose showed three lines that no test guarded. The tests passed all the same until then.
