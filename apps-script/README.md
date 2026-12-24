# Order script: Google Apps Script (free)

Each website order becomes a row in a Google Sheet. It costs ₹0.

There are two parts. **v1** is `Code.gs`: the live shop uses it today, and the sections after "v2" are
about it. **v2** is the new order script: all other files here. Until task L3-3 both run side by side in
the test copy. A message without `v` goes to v1, a message with `v` goes to v2.

## v2: the new order script

The design is `docs/v2/architecture/lld/LLD-06-BACKEND.md`, the messages are in LLD-05 and
`tests/contracts/`.

| File | What is in it |
| --- | --- |
| `Router.gs` | the entrance: size, form, hidden field, fixed replies |
| `Contract.gs` | limits and numbers, a copy of `tests/contracts/contract.json` |
| `Checks.gs` | cleaning and checking each field |
| `Pricing.gs`, `PriceList.gs` | the order total, and the price list it comes from |
| `Orders.gs` | saving an order |
| `Claims.gs` | "I've paid" |
| `Emails.gs` | the email to you for each new order |
| `Actions.gs` | visit events, campaign places, settings and reviews for the build |
| `Sheet.gs` | the tabs, and the only place that writes cells |
| `Counters.gs`, `Tokens.gs`, `Log.gs` | limits, tokens, the Log tab |
| `Menu.gs` | the "Tantu Kala" menu in the Sheet |

### Setup list

Open the Sheet and choose **Extensions → Apps Script**; that is the editor. There, open **Project Settings
→ Script Properties**. The two copies never share a secret. Never put a value in this repository, a chat or a document.

| Property | What to enter | When it is missing or wrong |
| --- | --- | --- |
| `ENV` | `test` or `production`; capitals and spaces around it do not matter | the two "Test Sheet" menu items refuse |
| `TEST_SHEET_ID` | test copy only: the long part of the test Sheet's address, between `/d/` and `/edit` | the same |
| `SITE_URL` | the site's address, starting with `https://` and without a `/` at the end. It must be a site that already has the new price file: open the address with `/pricing.json` behind it and look for the word `settings` | no orders in the new checkout |
| `ORDERS_OPEN` | exactly `true` to take orders. The menu switches it | closed |
| `PAY_TOKEN_SECRET` | random text of 32 characters or more | no orders |
| `BUILD_TOKEN` | random text of 22 to 64 letters, digits, `_` or `-`; the same one in the Cloudflare build | the build gets no settings or reviews |
| `NOTIFY_EMAIL` | who gets emails about orders from the old checkout; more than one with commas. The launch checklist (LAUNCH-CHK) sets it for the live shop | **no order email is sent** |
| `OWNER_EMAIL` | who gets an email for each order from the new checkout; more than one with commas. The launch checklist (LAUNCH-CHK) sets it for the live shop | **no order email is sent**, and nothing says so |
| `DRIVE_FOLDER_ID` | private folder for photos (from task L4-1) | no photos |

This makes a random secret of 32 bytes. Run it in a terminal on the laptop, once for each secret, and copy what
it prints:

```
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

The example secrets in this repository all start with "fake". **Take orders on the site** refuses them, and
a `PAY_TOKEN_SECRET` that is too short. Setting `ORDERS_OPEN` by hand skips that check, so use the menu.

### Make the tabs on the test Sheet

1. Set `ENV` to `test` and fill in `TEST_SHEET_ID`.
2. Reload the Sheet. The menu **Tantu Kala** appears after a few seconds.
3. Choose **Test Sheet: make missing tabs**. Google asks for permission the first time.
4. There are now nine tabs; `PriceList` is hidden. An old **Orders** tab is now called
   "Orders archive" with the date and time, and new v1 orders go to **Orders v1**.

Running it again changes nothing. **Test Sheet: empty all tabs** empties these nine tabs and keeps the old
rows in archive tabs. "Orders v1" stays as it is. Both refuse on any other Sheet.

### Check it

1. Choose **Take orders on the site**.
2. Place an order from a site that uses v2. **Orders** has one row with status `Placed`, **OrderItems** one
   row for each line, and **Log** a row with `OK`.
3. Choose **Stop orders on the site** and order again in the new checkout. The old checkout still takes
   orders while `V1_ENABLED` is `true` in `Code.gs`; the menu says so. No new row, and Log says `SERVER` and `CLOSED`.

The last column of **Log** says why an order was refused:

| Word | Meaning |
| --- | --- |
| `SETUP` | a tab is missing, or its first row or columns were changed. **First undo that change** (Ctrl+Z, or File → Version history). Do not choose "make missing tabs" for a changed tab: it moves the whole tab with all its orders to an archive |
| `SITE_URL`, `SECRET` | that property is missing or wrong |
| `CLOSED` | orders are switched off |
| `NO_PRICE_LIST` | the site is down, or its price list has bad settings |
| `OLD_PRICE_LIST` | the site is down and the customer's page is newer than the last list |
| `KEY_TWICE` | a row was copied with its `key`, and the script cannot tell which order is meant: empty `key` in the copy |
| `ROW_MOVED` | the tab was sorted at that moment; the customer can try again |
| `LOCK` | too many orders at the same moment; the customer can try again |
| `AFTER_SAVE` | the order **is** saved; its customer row or a count is missing |
| `BAD_ROW` | somebody typed another status or total in the order's row |
| `ORDER_DAY` | the limit of orders for one day is reached |
| `KEY`, `KEY_REUSED` | the same message came again with other details, or without a proper key; the customer sees what to do |
| `PRICE`, `UNAVAILABLE`, `QUOTE` | the page showed another total, a piece that is gone, or an order that needs a quote; the customer sees the new state |
| `CHOICE`, `FIELD` | a choice or a field was not right; the customer is asked to correct it |
| `NO_EMAIL` | the order **is** saved, but no email went out: too few emails left today, or a fault at Google. `check` in its row usually says `no-email`; if it does not, find the order by its time. It can stand behind another word, such as `AFTER_SAVE NO_EMAIL` |
| `NO_ORDER` | somebody pressed "I've paid" for an order that is no longer in **Orders** |
| `REF_TWICE` | "I've paid" for a `ref` that is in two rows: give the copy another `ref`, then look for the payment yourself |
| `CLAIM_MOVED` | the tab was sorted, or a row was deleted, while "I've paid" was written. Another order may now say `Payment claimed` with this time in `claimedAt`, also one that was `Paid` or `Shipped`. Its old values are only in **File → Version history**: look there and put back `status`, `statusAt` and `claimedAt`, all three. If only the status goes back, a later "I've paid" of that customer can be missed. The customer was asked to try again |
| `TOKEN` | "I've paid" or a request of the build without the right secret; somebody is guessing, or a page is old |
| `NOT_BUILT` | this part of the shop is not built yet |
| `ENGINE` | the price list has settings the total cannot be worked out with |
| `SETTINGS`, `REVIEW_LEFT_OUT` | for the build: a value in **Settings** is wrong or missing; an approved review holds a phone or an email address and was left out |
| `CAMPAIGN_ALL`, `EVENT_DAY` | too many questions about campaign places, or too many visit events |
| `TOO_LONG`, `NOT_JSON`, `NOT_A_MESSAGE`, `TOO_DEEP`, `OLD_FORMAT`, `NO_ACTION` | not a message of the shop; `OLD_FORMAT` can be a page that has been open since before the change |
| `UNEXPECTED` | a fault at Google or in the script |

### "I've paid", and the email

When a customer presses "I've paid", the status goes from `Placed` to `Payment claimed` and `claimedAt` gets the
time. **That is not proof of payment.** Look for the amount in your UPI app before you set `Paid`. No email comes
for it. Orders that are `Paid` or further stay as they are. An order that is `Expired` or `Cancelled` keeps its status and
gets only the time in `claimedAt`: this customer may have paid, so look in your UPI app.

Each new order sends one email to `OWNER_EMAIL` with the reference, pieces, amounts and city. Name, phone, address,
note and gift message stay in the Sheet. A customer who types the whole address in the city field sends it into
the email too: the script cannot tell it from a city. No email comes when `check` in the order's row has one of these words:

| `check` | Meaning |
| --- | --- |
| `phone` | more than three orders from this phone within one hour |
| `many` | more than 30 orders in the shop within one hour |
| `no-email` | the email could not go out. The last 20 emails of a day are kept for warnings |

Until the daily digest is built (task OPS-MENU), look at the `check` column yourself.

What to know when you work in these tabs:

- Do not move, rename or insert columns, and keep the column names in row 1: no title above them.
- Own columns go on the right, as plain cells you type in. No tick boxes and no formulas filled down the
  whole tab: Google counts those rows as used, so new orders land below them, out of sight.
- When you copy a row to write down another order, empty `key` in the copy and give it another `ref`.
- **OrderItems** can have rows whose `ref` is not in **Orders**. An order broke off while it was saved, and
  the customer was asked to try again. You need to do nothing: nothing counts these rows.

### Tests

`npx vitest run tests/gs` runs every file here in Node, with stand-ins for Google's services.

## v1: the script the live shop uses today

**Leave the live v1 copy as it is.** v2 gets a new Sheet, a new script and a **new** web-app address
(launch checklist). The old address stays live for people who still have the old page open, until the new
site has been live for 7 days and no order has reached the old one for 2 days (THREATS R-59). The steps
below are for the test copy.

**None of these files go into the live project before L3-3.** `appsscript.json` has a new permission list:
the live script would stop until its owner agrees again.

## Two copies: live and test

| | Live | Test |
| --- | --- | --- |
| Spreadsheet | the real orders sheet | a separate spreadsheet with no real customer data |
| Script | the script bound to the live sheet | the script bound to the test sheet |
| Site uses it when | built for release (`npm run build`) | running on your computer (`npm run dev`) |

The live copy runs an older `Code.gs` until the launch. Never test against the live sheet.

## Settings

In the Apps Script editor open **Project Settings → Script Properties**.

| Property | What it does | Live | Test |
| --- | --- | --- | --- |
| `NOTIFY_EMAIL` | who gets v1 order emails (comma-separated). Without it, none are sent | set by the launch checklist (LAUNCH-CHK) | your own inbox |
| `SITE_URL` | where the script reads `/pricing.json` to check each order | the live site | always set it, as in the setup list above |

One rule for `SITE_URL`: always fill it in. The new checkout takes no orders without it. Google cannot reach
your own computer, so it is never `localhost`. Orders are checked against the price list of that site, so a
product that exists only on your computer is flagged as not in the price list.

## First-time setup (about 5 minutes per copy)

1. Create a blank Google Sheet.
2. In that sheet: **Extensions → Apps Script**.
3. Delete the sample code and add every `.gs` file and `appsscript.json` from this folder. Google shows that last file
   only after **Project Settings → Show "appsscript.json" manifest file in editor** (the lead's push
   to the test copy does this step).
4. Set the Script Properties of the setup list above.
5. **Deploy → New deployment**, type **Web app**, execute as **Me**, access **Anyone**.
   Authorise when asked.
6. Copy the web app URL (it ends in `/exec`) into `PUBLIC_API_URL`, which the new checkout uses, and into
   `PUBLIC_ORDER_WEBHOOK_URL`, which the old one uses: in `.env.production` for the live site, in
   `.env.development` on your computer for testing.
7. Rebuild the site, or restart `npm run dev`.

## Updating the script later

Keep the same URL:

1. Put the new files into the editor and save.
2. **Deploy → Manage deployments**, choose the deployment the site uses, click the pencil.
3. **Version → New version**, then **Deploy**.

**Deploy → New deployment** creates a second URL, and the site keeps calling the old one.

Never do this in the live v1 copy: this folder already holds v2, which that Sheet has no tabs for.

## Test

Place an order on your computer against the test copy. Within a few seconds there should be a new
row in the **Orders** tab, or in **Orders v1** once the new tabs are made, and an email when `NOTIFY_EMAIL` is set. If not, check that the deployment's access is **Anyone**.

## Reading the sheet

- `Match?` is `YES` when the total adds up. `MISMATCH` means the total differs, or an item needs a
  look (not in the price list, sold out, a price or name that does not match the list, or a
  quantity that is not a whole number from 1 to 1000). The email says which. `n/a` means the script
  could not get a price list to check against.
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

## Publish: from the Sheet to the site (PB-2)

A change in **Settings**, or an approved row in **Reviews**, is not on the site at once: **Publish** puts it there. The items
are in the menu **Tantu Kala**. The code is in `SettingsCheck.gs`, `Publish.gs`, `Live.gs` and `Restore.gs`.

| Menu item | What it does |
| --- | --- |
| **Check** | reads both tabs and names each mistake with its row and what to write. It changes nothing |
| **Publish** | checks, shows what changes, and after Yes keeps the settings in the tab **Publish log** and starts a build of the site |
| **Is it live?** | looks at the site and compares it with the last publish. Choose it about five minutes after Publish |
| **Restore settings** | puts the settings of an earlier publish back in **Settings**. It does not publish: choose **Publish** after it |

On the test Sheet all of this is about the TEST site; the window says so.

### The Settings tab

One row for each name, the name in `key` and the value in `value`. `notes` is yours.

| `key` | `value` |
| --- | --- |
| `shipping.standard` | delivery charge, 0 to 500 |
| `shipping.freeAbove` | free delivery from this amount: more than the delivery charge, up to 10000, or 0 for never |
| `giftWrap.fee` | 0 to 500 |
| `giftMessage.maxLength` | 1 to 500 |
| `cart.bulkPitchQty` | pieces from which the cart suggests bulk rates, 1 to 1000 |
| `cart.quoteAboveQty` | above this many pieces an order needs a quote; higher than the row above, up to 1000 |
| `offers.auto` | offers that apply by themselves, as a list, or `[]` for none |
| `offers.codes` | codes, as a list, or `[]` for none |

Amounts are plain numbers, without ₹ or %. The two lists are text of this form, with straight quotes:

```
[{"minGoods":500,"percentOff":10,"label":"10% off from ₹500"},{"minGoods":1000,"percentOff":20,"label":"20% off from ₹1,000"}]
[{"code":"EXAMPLE10","percentOff":10,"validFrom":"2027-01-01","validUntil":"2027-01-31"},{"code":"EXAMPLESHIP","freeDelivery":true,"minGoods":300}]
```

Offers: lowest `minGoods` first, at most 50 percent, and a bigger order never gets less off. A code gives a percentage or
free delivery, not both; `minGoods`, `validFrom` and `validUntil` can be left out. Anyone can read your codes in a public
file of the site. The row `couriers` is for **Mark shipped** and is never published. The UPI ID is never set here.

### Setup, by Suhas only

The deploy address is a secret: whoever has it can start builds. It goes only into **Project Settings → Script Properties** of
its own script. Never into the Sheet, a chat, an email or this repository.

| Property | In which script | What |
| --- | --- | --- |
| `DEPLOY_HOOK_TEST` | the test script only | a deploy hook for the branch of the test site |
| `DEPLOY_HOOK_PRODUCTION` | the live script only | a deploy hook for the branch `main` |

Make one at Cloudflare: **Workers & Pages →** the shop **→ Settings → Builds → Deploy Hooks**: a name, the branch, **Create**,
copy. A script that holds the property of the other one refuses to publish: delete it there. If an address got out, delete
that hook at Cloudflare, make a new one and put it in the property.

`ENV` and `SITE_URL` must be right too (setup list above). `SITE_URL` is the site that this hook builds, or
**Is it live?** looks at another site. Cloudflare needs the build token of this script, or the site is built without the Sheet.

### What a window can say

| It says | Do this |
| --- | --- |
| Please correct: … | correct the rows it names, then **Check** again |
| A publish started at … already | wait until the time it names |
| Publishing has started | wait about five minutes, then **Is it live?**. Leave **Settings** and **Reviews** alone until then: the build reads them as they are at that moment |
| It is not known whether publishing started | **Is it live?** in five minutes; if the old version is still there, **Publish** again |
| Cloudflare did not take the call | **Publish** again in a few minutes; if it comes back, Suhas makes a new hook |
| … builds another site | Suhas: the hook in this script is for the wrong branch |
| Yes | nothing |
| Not yet | **Is it live?** again in a few minutes |
| No … did not arrive | **Check**, then **Publish**. If it comes back, Suhas looks at the builds at Cloudflare |
| … Settings was changed before the build read it | look at **Settings**, then **Publish** |
| … built without this Sheet | **Publish** again: the site has the default prices and no reviews |
| … not connected to this Sheet | Suhas: `BUILD_TOKEN` at Cloudflare is missing |
| … made-up prices and reviews | Suhas, at once: `SITE_DATA_FIXTURE` is set where the site is built |

### What to know

- **Any new build of the site takes Settings and Reviews as they are at that moment**, also one that starts because Suhas
  changed a product. So do not leave half a change in **Settings** overnight.
- **Is it live?** compares version and prices. It cannot see reviews: open a product page for those.
- Do not sort the **Publish log** or type in it: the site takes the version from its last row. `result` says `Sent`,
  `Live`, `Not sent`, `Not known`, or `Started` when nobody knows how the call ended.
- **Restore settings** brings back settings only, no reviews, products or texts.
- Each of these items leaves a row in **Log**: `publish`, `publish.check`, `publish.live` or `publish.restore`, with a word for what
  happened. No address and no text of a customer is in it.
