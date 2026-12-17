# Order recorder: Google Apps Script (free)

Each website order becomes a row in a Google Sheet and an email to you. It costs ₹0.

## Two copies: live and test

| | Live | Test |
| --- | --- | --- |
| Spreadsheet | the real orders sheet | a separate spreadsheet with no real customer data |
| Script | the script bound to the live sheet | the script bound to the test sheet |
| Site uses it when | built for release (`npm run build`) | running on your computer (`npm run dev`) |

Both run the same `Code.gs`. Only their settings differ. Never test against the live sheet.

## Settings

In the Apps Script editor open **Project Settings → Script Properties**.

| Property | What it does | Live | Test |
| --- | --- | --- | --- |
| `NOTIFY_EMAIL` | who gets order emails (comma-separated) | unset, so the addresses written in `Code.gs` are used | your own inbox |
| `SITE_URL` | where the script reads `/pricing.json` to check each order | unset, so the live site is used | empty for no price check, or unset to check against the live list |

With `SITE_URL` empty there is no price check and `Match?` reads `n/a` for a normal order. With it
unset, orders are checked against the **live** price list, so a product that exists only on your
computer is flagged as not in the price list.

## First-time setup (about 5 minutes per copy)

1. Create a blank Google Sheet.
2. In that sheet: **Extensions → Apps Script**.
3. Delete the sample code and paste in **`Code.gs`** from this folder.
4. Set the Script Properties above (test copy: at least `NOTIFY_EMAIL`).
5. **Deploy → New deployment**, type **Web app**, execute as **Me**, access **Anyone**.
   Authorise when asked.
6. Copy the web app URL (it ends in `/exec`) into `PUBLIC_ORDER_WEBHOOK_URL`: in
   `.env.production` for the live site, in `.env.development` on your computer for testing.
7. Rebuild the site, or restart `npm run dev`.

## Updating the script later

Keep the same URL:

1. Paste the new `Code.gs` into the editor and save.
2. **Deploy → Manage deployments**, choose the deployment the site uses, click the pencil.
3. **Version → New version**, then **Deploy**.

**Deploy → New deployment** creates a second URL, and the site keeps calling the old one.

Update the test copy first. Copy to the live one only after the test order looks right.

## Test

Place an order on your computer against the test copy. Within a few seconds there should be a new
row in the **Orders** tab and an email. If not, check that the deployment's access is **Anyone**.

## Reading the sheet

- `Match?` is `YES` when the total adds up. `MISMATCH` means the total differs, or an item needs a
  look (not in the price list, sold out, a price or name that does not match the list, or a
  quantity that is not a whole number from 1 to 1000). The email says which. `n/a` means the script
  had no price list to check against.
- An order sent twice (a double tap, a retry) shows as one row and sends one email. The script
  treats it as the same order only when the ref, amount, name and phone all match.
- `Status` starts as `NEW` and becomes `CLAIMED PAID` when the customer taps "I've paid". That tap
  is not proof of payment, so check your UPI app before you ship.
- Add your own columns only to the right of `Status`. The script writes new rows by position.
- Text that starts with `=`, `+`, `-` or `@` is stored as plain text, so nothing a customer types
  runs as a formula.

## Limits

- Gmail allows about 100 emails a day on a free account. The row is written before the email is
  sent.
- The site does not read the script's reply. If the script rejects an order or is down, the
  customer still sees the payment screen. A payment with no matching row means the order was not
  recorded: ask the customer for the details.
