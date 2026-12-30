# Brief: SCRIPT-FIX, the order script and the owner's Sheet menu

Risk: high (orders, money, customer data). Model: Opus 5.6. Branch: `task/SCRIPT-FIX-orders`, cut from `release/launch`, PR base `release/launch`.
Source: Suhas, 31 Dec 2026: "work on each of the functional issue, fix them". `work/release-launch/LATER.md`, `THREATS.md`.

## Files
Yours: `apps-script/**`, its tests (`tests/uat/**`, `tests/unit/**` for the script), the fake Sheet in `scripts/uat/**`.
Not yours: `src/**`. Never push the script anywhere: the lead does that after the merge. Never open a real Sheet.

## Known faults to repair
1. Off-site orders: the look for a twin happens outside the lock, so two presses can make two orders.
2. A quote cancelled by hand leaves its request at "Quoted".
3. Photos: a JPEG that ends before its picture data does is taken in (R-37).
4. Backup and "Erase a customer" read every tab: a chart on a sheet of its own (a sheet that is no grid) must not stop them.
5. The check for an old `Code.gs` could also run in the daily job, so a leftover is noticed.
6. About ten tests compare dates loosely. Make them exact, also at 23:59 and 00:00 India time.

## Then look for more yourself
Before you repair, attack the script as a fresh, suspicious tester with the local fake: every route (order, claim, status, quote, photo,
payment link), every menu item, the daily job, publish, backup, restore, erase, moving the old orders. Two orders in the same second,
the lock not free, an answer lost after saving, the same order sent again, a changed price list between page and order, the Sheet sorted,
filtered, with columns moved or a row deleted while a menu item runs, 1,000 orders, wrong clock, time over midnight, formula text in every field,
Google's daily limits for email and run time, the email with very long names and with odd characters (also the plain-text part), a missing
or wrong Script Property. The new order email (`Emails.gs`) for every kind of order: site, own price, combo, choices, gift, note.
Compare each promise of `apps-script/README.md` with what the code does.
List what you find with steps and proof, repair what is a fault in your files, hand the rest back.
