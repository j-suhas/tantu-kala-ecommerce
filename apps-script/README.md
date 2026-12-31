# Order script: Google Apps Script (free)

Each website order becomes a row in a Google Sheet. It costs ₹0.

These files are the script of the new shop, and it takes only orders of the new shop. The old shop has a Sheet, a script and an
address of its own, and none of these files go there: see [The old shop](#the-old-shop) below.

## The order script

The design is `docs/v2/architecture/lld/LLD-06-BACKEND.md`, the messages are in LLD-05 and
`tests/contracts/`.

| File | What is in it |
| --- | --- |
| `Code.gs` | the two functions that Google calls when a message or a visitor comes |
| `Router.gs` | the entrance: size, form, hidden field, fixed replies |
| `Contract.gs` | limits and numbers, a copy of `tests/contracts/contract.json` |
| `Checks.gs` | cleaning and checking each field |
| `Pricing.gs`, `PriceList.gs` | the order total, and the price list it comes from |
| `Orders.gs` | saving an order |
| `Claims.gs` | "I've paid" |
| `PayLink.gs` | **Make payment link**, and the amount for the page of that link |
| `Offsite.gs` | **Log off-site order** |
| `Quote.gs` | **Quote a request** |
| `Status.gs` | "Where is my order?" |
| `Requests.gs`, `Uploads.gs` | custom and bulk requests, and their photos in Drive |
| `Saving.gs` | what orders and requests share: one key, one row, the limits |
| `Emails.gs` | the email to you for each new order, and sending it |
| `Owner.gs` | what the menu items share: which order, the windows, one safe change |
| `Paid.gs`, `Shipped.gs` | **Mark paid** and **Mark shipped** |
| `Edit.gs` | the times, when you change a status by hand |
| `Jobs.gs`, `Scan.gs` | the job of each morning with its email, and the check of each night |
| `Backup.gs` | the weekly backup, and **Back up now** |
| `Erase.gs` | **Erase a customer** |
| `Actions.gs` | visit events, campaign places, settings and reviews for the build |
| `Sheet.gs` | the tabs, and the only place that writes cells |
| `Counters.gs`, `Tokens.gs`, `Log.gs` | limits, tokens, the Log tab |
| `Props.gs` | reads and writes the Script Properties |
| `SettingsCheck.gs` | the check of Settings and approved reviews |
| `Publish.gs`, `Live.gs`, `Restore.gs` | **Check** and **Publish**, **Is it live?**, **Restore settings** |
| `Migrate.gs` | the tabs of the live Sheet, and bringing in the orders of the old shop |
| `Menu.gs` | the "Tantu Kala" menu in the Sheet |

### Setup list

Open the Sheet and choose **Extensions → Apps Script**; that is the editor. There, open **Project Settings
→ Script Properties**. The two copies never share a secret. Never put a value in this repository, a chat or a document.

| Property | What to enter | When it is missing or wrong |
| --- | --- | --- |
| `ENV` | `test` or `production`; capitals and spaces around it do not matter | the two "Test Sheet" menu items refuse, and no payment link is made |
| `TEST_SHEET_ID` | test copy only: the long part of the test Sheet's address, between `/d/` and `/edit` | the same |
| `SITE_URL` | the site's address, starting with `https://` and without a `/` at the end. It must be a site that already has the new price file: open the address with `/pricing.json` behind it and look for the word `settings` | no orders |
| `ORDERS_OPEN` | exactly `true` to take orders. The menu switches it | closed |
| `REQUESTS_OPEN` | exactly `true` to take custom and bulk requests with their photos. Type `false` to stop them; there is no menu item for it | closed: the customer is sent to WhatsApp |
| `PAY_TOKEN_SECRET` | random text of 32 characters or more | no orders |
| `BUILD_TOKEN` | random text of 22 to 64 letters, digits, `_` or `-`; the same one in the Cloudflare build | the build gets no settings or reviews |
| `OWNER_EMAIL` | who gets an email for each order and for each custom or bulk request; more than one with commas. The launch checklist (LAUNCH-CHK) sets it for the live shop | **no order email and no daily list is sent**. **Take orders on the site** warns you |
| `DEPLOY_HOOK_TEST`, `DEPLOY_HOOK_PRODUCTION` | one of the two, see [Setup, by Suhas only](#setup-by-suhas-only) below | **Publish** refuses |
| `LAST_BACKUP_ORDERS`, `BACKUP_REFS_1`, `_2`, … | nothing: the script writes there how many orders the last backup had, and their references | the morning email cannot say that orders are gone, until the next backup |
| `LAST_BACKUP` | nothing: the script writes there when the last good backup was made | the next night makes a backup, and until then the morning email says that there is none |
| `SETUP_TOLD` | nothing: the script writes there on which day it last wrote to you about a fault of the set-up | at the next fault you get that email once more |
| `LAST_PUBLISHED` | nothing: the script makes it at the first **Publish**. Never change or delete it. It proves which settings were published | no new build of the site works, and the site stays as it is. Look at **Settings**, then choose **Publish**: that makes it again |

This makes a random secret of 32 bytes. Run it in a terminal on the laptop, once for each secret, and copy what
it prints:

```
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

The example secrets in this repository all start with "fake". **Take orders on the site** refuses them, and
a `PAY_TOKEN_SECRET` that is too short. It also refuses while the copy has an old `Code.gs`: that one can still take orders of the
old shop, and nobody would look for them there. Put in the text of the one in this folder, delete any second copy of the old one, save, then
follow "Updating the script later" below.
It tells you when `OWNER_EMAIL` is empty, or when the daily jobs are not set up from your Google account.
Setting `ORDERS_OPEN` by hand skips all these checks, so use the menu.

### Make the tabs on the test Sheet

1. Set `ENV` to `test` and fill in `TEST_SHEET_ID`.
2. Reload the Sheet. The menu **Tantu Kala** appears after a few seconds.
3. Choose **Test Sheet: make missing tabs**. Google asks for permission the first time.
4. There are now ten tabs; `PriceList` is hidden. An old **Orders** tab is now called
   "Orders archive" with the date and time.

Running it again changes nothing. **Test Sheet: empty all tabs** empties these ten tabs and keeps the old
rows in archive tabs. A tab "Orders v1", with test orders of the old shop, stays as it is. Both refuse on any other Sheet.

### The live Sheet, and the orders of the old shop

Suhas does this, step by step as in `docs/v2/guides/GO-LIVE-SHEET.md`. The menu items:

| Menu item | What it does |
| --- | --- |
| **First set-up: make the tabs** | only with `ENV` `production`. Names each Script Property that is missing, wrong or an example, then makes the ten tabs. It never moves, empties or renames a tab that holds something |
| **Old orders: try first** | reads the tab `Old orders`, a copy of the old tab "Orders", and shows counts, sums and row numbers. It changes nothing |
| **Old orders: bring in** | the same, then asks, brings them in, works out **Customers**, and compares every order of the old tab with **Orders**. "Finished" means that none is missing. It names orders whose status is further on in the old tab, and never changes them. Once more is harmless: it brings only what is not there |

Old orders have `legacy` in `channel`. The daily job never closes them, and no list or reminder names them, because their status
may be behind. Otherwise they are orders like all others: Mark paid, Mark shipped, the nightly check and the customer's lookup work.
**Log** has a row `migrate` for each run: `OK`, or `STOPPED` after a fault. Then choose the item once more.

### Check it

1. Choose **Take orders on the site**. On a new Sheet it refuses while a tab is missing: it names the tabs and the menu item that makes them.
2. Place an order from the test site. **Orders** has one row with status `Placed`, **OrderItems** one
   row for each line, and **Log** a row with `OK`.
3. Choose **Stop orders on the site** and order again. No new row, and Log says `SERVER` and `CLOSED`.

After `SETUP`, `SECRET` or `SITE_URL` you also get an email, "the shop cannot save orders now". It comes once a day at most, until
that is put right.

The last column of **Log** says why an order was refused:

| Word | Meaning |
| --- | --- |
| `SETUP` | a tab is missing, or its first row or columns were changed. **First undo that change** (Ctrl+Z, or File → Version history). Do not choose "make missing tabs" for a changed tab: it moves the whole tab with all its orders to an archive |
| `SITE_URL`, `SECRET` | that property is missing or wrong |
| `CLOSED` | orders are switched off; for a request or a photo, `REQUESTS_OPEN` is not `true` |
| `NO_PRICE_LIST` | the site is down, or its price list has bad settings |
| `OLD_PRICE_LIST` | the site is down and the customer's page is newer than the last list |
| `KEY_TWICE` | a row was copied with its `key`, and the script cannot tell which order is meant: empty `key` in the copy |
| `ROW_MOVED` | the tab was sorted at that moment; the customer can try again |
| `LOCK` | too many orders at the same moment; the customer can try again |
| `AFTER_SAVE` | the order **is** saved; its customer row or a count is missing |
| `BAD_ROW` | somebody typed another status or total in the order's row. For a payment link also: the amounts do not fit together, or `quoteValidUntil` is no day. For a lookup of the status also: `statusAt` holds no real time |
| `ALREADY_PAID`, `CLOSED` | a customer opened the payment link of an order that is paid or being checked, or that is closed. No amount was shown |
| `ORDER_DAY` | the limit of orders for one day is reached |
| `KEY`, `KEY_REUSED` | the same message came again with other details, or without a proper key; the customer sees what to do |
| `PRICE`, `UNAVAILABLE`, `QUOTE` | the page showed another total, a piece that is gone, or an order that needs a quote; the customer sees the new state |
| `CHOICE`, `FIELD` | a choice or a field was not right; the customer is asked to correct it |
| `NO_EMAIL` | the order **is** saved, but no email went out: too few emails left today, or a fault at Google. `check` in its row usually says `no-email`; if it does not, find the order by its time. It can stand behind another word, such as `AFTER_SAVE NO_EMAIL` |
| `NO_ORDER` | somebody pressed "I've paid" for an order that is no longer in **Orders**, or looked up a reference that is not there |
| `OTHER_PHONE` | somebody looked up an order with a phone that is not the one in its row. Does a customer say it is the right phone? Look at `phone` in the row: it must hold one phone and nothing else |
| `LOOKUPS` | five wrong lookups for one reference or one phone in ten minutes. After ten minutes it works again |
| `TRACKING` | the order was shown, but `courier` or `consignment` was not. See "What the customer sees of the parcel" below |
| `REF_TWICE` | "I've paid" for a `ref` that is in two rows: give the copy another `ref`, then look for the payment yourself. A customer who looks up such an order is told that it is not found, until the copy has another `ref`. Or a photo for an `id` that is in two rows of **Requests**: delete the copied row |
| `CLAIM_MOVED` | the tab was sorted, or a row was deleted, while "I've paid" was written. Another order may now say `Payment claimed` with this time in `claimedAt`, also one that was `Paid` or `Shipped`. Its old values are only in **File → Version history**: look there and put back `status`, `statusAt` and `claimedAt`, all three. If only the status goes back, a later "I've paid" of that customer can be missed. The customer was asked to try again |
| `TOKEN` | "I've paid" or a request of the build without the right secret; somebody is guessing, or a page is old |
| `REQUEST_DAY` | the limit of 100 custom and bulk requests for one day is reached; the customer is sent to WhatsApp |
| `NO_REQUEST` | a photo came for a request that is no longer in **Requests** |
| `TOKEN_OLD` | a photo came more than one hour after its request, or one more than was announced; the customer is asked to send it on WhatsApp |
| `TOKEN_USED` | another photo came in the place of one that is there already; the same answer |
| `PHOTO` | not a JPEG or PNG, too large, or with details in it such as the place. The page of the shop never sends that |
| `PHOTO_DAY` | the limit of 200 photos for one day is reached |
| `PHOTO_BUSY` | another photo of the same request was being saved; the customer can try again. After a run that broke off this can last two minutes |
| `DRIVE` | the photo could not be saved in Google Drive: see "Custom and bulk requests" below |
| `PHOTO_MOVED` | **Requests** or **Uploads** was sorted, or a row deleted, while a photo was noted. See "Custom and bulk requests" below |
| `NOT_BUILT` | this part of the shop is not built yet |
| `ENGINE` | the price list has settings the total cannot be worked out with |
| `SETTINGS`, `REVIEW_LEFT_OUT` | for the build: the last row of **Publish log** holds a setting that is not allowed, so choose **Publish** again; an approved review holds a phone or an email address and was left out |
| `NOT_PUBLISHED`, `PUBLISH_LOG` | for the build: nothing was published yet, so the site gets the default prices and no reviews; the row of the last publish was changed, copied or deleted, so no build works until you choose **Publish** |
| `CAMPAIGN_ALL`, `EVENT_DAY` | too many questions about campaign places, or too many visit events |
| `TOO_LONG`, `NOT_JSON`, `NOT_A_MESSAGE`, `TOO_DEEP`, `OLD_FORMAT`, `NO_ACTION` | not a message of the shop; `OLD_FORMAT` can be a page that has been open since before the change |
| `UNEXPECTED` | a fault at Google or in the script |

### "I've paid", and the email

When a customer presses "I've paid", the status goes from `Placed` to `Payment claimed` and `claimedAt` gets the
time. **That is not proof of payment.** Look for the amount in your UPI app before you choose Mark paid. No email comes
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

The daily list names these orders, with the reason in words.

### Log off-site order

For an order from WhatsApp, Instagram or in person. Choose **Tantu Kala → Log off-site order** and answer the windows:

1. Where it comes from: type the number. Empty means WhatsApp.
2. The pieces: how many and part of the name, with a comma between them, such as `2 red rakhi, 1 keychain`. If more than one piece
   fits, you choose from a list. Then it asks for initials or colour where the shop asks for them.
3. Name, phone, and address with pincode. You can copy them from the chat.
4. The last window shows everything with the **total**. Tell the customer that total. **OK** saves it. To change something, type the
   number of its line first: `6` adds gift wrap, a code, a message or a note.

Until then nothing is saved. A window closed by mistake asks before it stops. After a fault at Google press OK again: it is never
saved twice. If it was saved at the first try and you changed something since, the window says so. If the same phone has an order with the same total from the last 24 hours, it asks whether this is one more.

**Your own price.** The price list of the shop decides the total. For anything else you type the price of the pieces, the delivery
and a reason:

- a piece that is not in the shop: type `other` and what it is, such as `other 3 blue crochet dolls`
- the customer takes it along: leave the address empty. Then Enter three times takes the price of the shop, no delivery, and
  the reason "taken along"
- a large piece, or more pieces than the limit of the shop: it asks by itself
- another price for a friend, or another delivery: type `price` in the last window. `list` goes back to the shop's price

Such an order is good for 10 days, and the message for the customer names the last day. The reason goes to `ownerNotes`, and the
customer never sees it. An order at the price of the shop closes after 72 hours without payment, like one from the site.

You get no email for an order you log yourself, and it works while **Stop orders on the site** is on. Is it paid already? Choose **Mark paid**
right after it.

### Quote a request

For a custom or bulk request in **Requests**. Click its row, then **Tantu Kala → Quote a request**. With nothing selected it asks for
the number of the request.

1. The first window shows what the customer wants. Type the price of **all** pieces together, without delivery.
2. Type the delivery, or `0`.
3. The last window shows everything with the **total** and the last day, 10 days from today. **Yes** saves it. **No** goes back to the
   price. If you close a window, nothing is saved.
4. Copy the message with the link and send it to the customer. The script sends nothing.

Now **Orders** has a row at that price, and the request is `Quoted`. In `ownerNotes` you see which request it came from. When the money comes, choose
**Mark paid** for that order: the request becomes `Accepted`. If nobody pays, both become `Expired` on the morning after the last day.

**No address in the request?** The order is saved without one. Ask the customer, and type address and pincode in the row of the order.
Is a name or address wrong? Before the first quote correct it in **Requests**, after that in the row of the order.

**Is the phone wrong?** Correct `phone` in the row of the request **and** in the row of its order. Did **Customers** get a row with the wrong phone
from this order, with no paid orders? Correct `phone` there too. Otherwise **Erase a customer** finds only a part. When the order is paid already, follow "Wrong phone on a paid order" under Undo Mark paid.

**Once more for the same request.** First look in your UPI app: the customer may have paid already.

| What you type | What happens |
| --- | --- |
| the same price and delivery (Enter twice) | the order stays, with the same link and a new last day. An `Expired` one is open again |
| another price or delivery | the old order becomes `Cancelled` and its link shows no amount. There is a new order with a new link: send that one |

**No order after all?** Set the **order** to `Cancelled`. The next morning its request is `Declined` too. Declining a request does not close its order: the link still
works, and the customer can still pay. The morning email names such an order each day until you set it to `Cancelled`. Does the customer want it later? Set the request
to `New` and choose **Quote a request** again.

An order that is paid keeps its price, so the window refuses it. For something more, choose **Log off-site order**. If the customer says it is
paid, look in your UPI app and choose **Mark paid**. No money there? Set the order to `Placed`, then quote again.

The window can say that Google did not answer. Then choose **Quote a request** once more for the same request, and type the same price. It
goes on from there and never leaves two open orders. Leave `key` in these rows as it is: it is how the script knows the order again.
Only in a **copied** row empty it, and give the copy another `ref`. The window refuses until that is done, and names both rows.

**The customer pays the old order after all.** Choose **Mark paid** for the order they paid. The window names the other open order of the same
request: set that one to `Cancelled`, and the request to `Accepted`.

**The customer pays both.** The second time, the window of **Mark paid** says "Another order of this request is already paid", with its reference and amount. One of the
two payments probably has to go back. Note both numbers with Mark paid first. Then follow **Refund** below for the one you send back.

**A request from WhatsApp or the shop** can go in **Requests** too. Leave `key` empty and fill in:

| Column | What to type |
| --- | --- |
| `id` | `RQ`, the day and four signs, like `RQ-260131-AAAA`. The four are capital letters or digits, but not 0, 1, I or O. Each number only once |
| `type` | `custom` or `bulk` |
| `createdAt` | the time, like 2026-01-31 09:30 |
| `name`, `phone` | the customer |
| `quantity`, `description` | how many pieces, and what |
| `address`, `pincode` | if you know them |
| `status` | `New` |

It needs the same set-up as a payment link, and says so before you type a price. It works while orders and requests of the site are
switched off.

### Make payment link

Select the order, then **Tantu Kala → Make payment link**. The window shows a message with the total and the link: select the
text, copy it, and send it to this customer only. Whoever has the link sees the reference and the amount, nothing else. Log off-site
order shows the same message at its end.

The link stays the same however often you make it. It shows an amount only while the order is `Placed`, and for your own price
only until its last day. Once the order is paid, cancelled or expired, it shows no amount. Before you set such an order back to
`Placed`, look in your UPI app: this customer has no "I've paid" button, so the money can be there. Then choose Mark paid. For another price, set the order to `Cancelled` and log a
new one, or choose **Quote a request** again if it came from a request: the old link then shows no amount any more. Never change the total of a saved order.

No link is made when the amounts in the row do not fit together, or when `SITE_URL` and `ENV` do not belong together: the
live copy has `ENV` `production` and the address of the shop, the test copy has `test` and another address.

### Mark paid

Click any cell in the row of the order in **Orders**, then **Tantu Kala → Mark paid**. With no order selected it asks for
the reference.

1. The window shows reference, customer and the exact total. Look for that amount in **your own** bank or UPI app. A
   screenshot is not proof.
2. Type the UPI transaction number from your app: 12 digits, also called UTR. Some apps show a longer ID too; do not
   take that one. For other payments type `cash`, or `bank` and the reference of the transfer.
3. The row gets `Paid`, the time and the number. **Customers** gets the name, number of paid orders and amount
   (without delivery and gift wrap). The request of a quote becomes `Accepted`.

It works from `Placed`, `Payment claimed`, `Expired` and `Cancelled`. An order you set to `Paid` or further by hand has no
number yet: choose Mark paid for it too. Then only the number is added, and status and times stay.

A number that is already on another order is refused, and the window names that order. One payment is for one order, also after
a refund. If the customer paid for both orders with one transfer of both totals, type `bank` for the second and note why in `ownerNotes`. The
customer's own phone number is refused too: with 91 in front it has 12 digits.

Choosing Mark paid again for an order that has its number changes nothing in the row and works the customer's totals out again.
An order with a number that was set back or cancelled takes only the same number again.

**No address.** The form for custom requests asks for none, so an order made from it can be paid without one. The window says so. Ask the customer, and
type `address` and `pincode` in the row. If the customer takes it along, type that in `address`.

### Undo Mark paid

**Only for a mistake**: the wrong order, a wrong number or a wrong phone. Not for a refund. Select the order, then
**Tantu Kala → Undo Mark paid**. The window shows the order and its payment, and asks. **Yes** sets it back to
`Payment claimed` or `Placed`, empties the number, and works the customer out again. The number is free then: choose Mark paid
for the right order.

It works only from `Paid`, and leaves the order open. So from another status there is a way there and a way back:

| Status now | Do this |
| --- | --- |
| `Placed`, `Payment claimed` | set `Paid`, Undo Mark paid |
| `Expired`, `Cancelled` | set `Paid`, Undo Mark paid, then set the old status back |
| `In making`, `Shipped`, `Delivered` | set `Paid`, Undo Mark paid, Mark paid with the right number, then set the old status back. **Without the last step a shipped order looks unsent and could go out twice.** The windows remind you |

**Wrong phone on a paid order:** undo it as above, correct `phone`, choose Mark paid and type the same number again (the last window of Undo shows it), then set the old
status back. If you correct the phone first, the old phone keeps counting this order: put the old phone back, then start again.

### Refund

1. Is `paymentRef` empty? Choose Mark paid first, so that the number is noted.
2. Send the money back. Set the status to `Cancelled` and leave `paymentRef` as it is: so the payment stays used, and no
   second order can be sent on it. Note the refund in `ownerNotes`.
3. That is all. The next morning the order leaves the totals in **Customers**: a cancelled order is never counted. The
   nightly check names it only when the number is missing.

- The customer pays again later: write that down as a new order with **Log off-site order**.
- Cancelled by mistake, and no money went back: choose Mark paid and type the same number, then set the old status back.
- **Sent back without Mark paid**, because the customer paid twice or paid a wrong amount: note number, amount and date in
  `ownerNotes` of that order, and do not choose Mark paid with that number. The script does not read `ownerNotes`, so look there
  before you use a number for another order. When the right amount comes, choose Mark paid with its new number.
- Do not delete the row of an order with a payment number: then nothing remembers that the payment was used.

### Mark shipped

Select the order, then **Tantu Kala → Mark shipped**. It works only from `Paid` and `In making`. When the row has no address it asks first: **No** changes
nothing. Choose the courier (empty
means India Post Speed Post) and type the tracking number. An order with a payment number that
another order has is refused. Then it shows a message for the customer: select the text, copy
it, and send it on WhatsApp. For the same message again, choose Mark shipped again: a shipped order is not
changed. If the number was wrong, correct it in `consignment` first.

Other couriers go in the **Settings** tab: `couriers` in the column `key`, and in `value` a list like this one:

```
[{"name":"DTDC","trackingPageUrl":"https://www.dtdc.com/"}]
```

A courier whose site takes the number in its address has `trackingUrlTemplate` with `{number}` in it, in place of
`trackingPageUrl`. Try it with a real number first. Only the sites in `COURIER_HOSTS_` in `Shipped.gs` are allowed. With a
mistake in the list, the window says so and only India Post is offered.

### What the customer sees of the parcel

With reference and phone a customer can look up the status of an order. For `Shipped` and `Delivered` they also see what
is in `courier` and `consignment`, with the link of that courier. Everything else in the row stays in the Sheet.

These are left out, and **Log** then says `TRACKING`:

- a phone or an email address in one of the two cells. A tracking number that looks exactly like a mobile number (ten digits,
  the first one 6 to 9, also with 91 or 0 in front) is left out too: send it to the customer yourself
- words without a digit, or more than one number in `consignment`
- a number that is also in the row of a customer with another phone, for example in a copied row: correct the wrong one
- a number of 16 digits or more that was typed straight into the cell: Sheets changes its last digits. Use **Mark shipped**, or type `'` in front.
  Do the same for a number that starts with 0: Sheets drops the 0, and the customer would see a wrong number
- an order, request or review number of the shop

### A status changed by hand

`statusAt` gets the time by itself, and `paidAt`, `shippedAt` or `deliveredAt` too if it is still empty. An unpaid
order closes 72 hours after `statusAt`, so an order you set back to `Placed` gets three new days. When you change many rows at
once, rows that a filter hides keep their old time. An order with a payment number is never closed. When you paste old
values back, paste `status` and `statusAt` together: then your old time stays.

Sheets asks "are you sure" in columns the script fills in. The columns for you are `status`, `courier`, `consignment`
and `ownerNotes`.

### Custom and bulk requests

A request is a question, not an order: nothing is paid. Each one is a row in **Requests** with status `New`, and one email to
`OWNER_EMAIL` with its number, type, number of photos and the day it is needed. What the customer wrote stays in the Sheet. For
a bulk request, `cart` has one line for each piece of the bag. `check` has the same words as for orders: `phone` after
three requests from one phone in an hour, `many` after 20 in the shop, `no-email`. The daily list names each request until you
change its status to `Quoted`, `Accepted` or `Declined`.

**Stop orders on the site** does not stop requests. To stop them, set `REQUESTS_OPEN` to `false` in the Script Properties (see the setup list). Without that they end by themselves at 100 a day, with
200 photos, and the next morning's email says so.

**Photos** arrive after the request, one by one. `photoCount` says how many the customer chose, `photosFolderUrl` opens their
folder. It is in your Google Drive, in "Tantu Kala photos" (the test copy: "Tantu Kala photos (test)"). The script makes these folders with the
first photo. Do not share them: whoever gets the folder sees every photo in it.

The script asks for one permission in Drive: to see and change **only the files it made itself**. It cannot see the rest of your Drive, and it
cannot save into a folder that you made. You can move or rename "Tantu Kala photos"; after a new name the script makes a new
folder for the next requests, and the old photos stay where they are.

| What you see | What to do |
| --- | --- |
| The nightly email names a photo that was not saved | ask the customer to send it on WhatsApp |
| Fewer photos than `photoCount`, and no email about them | they never came: ask the customer |
| `DRIVE` in **Log**, once | nothing: the customer can try again for one hour |
| `DRIVE` for every photo | 1. Look at [one.google.com/storage](https://one.google.com/storage): is it full? 2. In the editor, is **Drive** in the list under **Services**? If not: **+**, **Google Drive API**, version **v3**, **Add**. 3. Give the permission again: see "Give the Drive permission" |
| `PHOTO_MOVED` in **Log** | the customer was asked to try again, and that puts the photo right. But another row may have got its link. Open **File → Version history** at that time: in **Requests** put back the old `photosFolderUrl` of a row whose link opens a folder with another number, in **Uploads** the old `fileId`, also when it was empty |

**Delete the photos by hand** (the customer asks for it: use **Erase a customer** below, it does all of this):

1. Open `photosFolderUrl` in its row. The name of the folder is the number of the request.
2. In "Tantu Kala photos" delete only the folder whose name is the number of this request, never "Tantu Kala photos" itself. Then delete that one folder in Drive's **Bin** too, or it stays there for 30 days.
   Is `photosFolderUrl` empty? Look in "Tantu Kala photos" for a folder with this number all the same.
3. Delete the row in **Requests**, and in **Uploads** the rows with the same `id`.
4. The Sheet still has the old text in **File → Version history**. Google has no button to delete that: tell the customer so if they ask.
5. If the request became an order, its row in **Orders** and **Customers** has the name and phone too.

**Give the Drive permission** (once in each copy, after the files of task L4-1 are in it):

1. In the Sheet choose **Tantu Kala → Take orders on the site** or **Stop orders on the site**, whichever is right now. Google asks for the permission. Tick every
   box: with one box empty the whole script stops, also for orders.
2. Bring the new files to the site: "Updating the script later" below.
3. Set `REQUESTS_OPEN` to `true` in the Script Properties. Send a request with a photo from the site. **Uploads** has a row with a `fileId`, and `photosFolderUrl` opens the photo.

### Set up the daily jobs

Choose **Tantu Kala → Set up the daily jobs** once, **from one Google account only**. Google asks for one new permission: to
let the script run when you are not there. Twice is harmless; from a second account every job would run twice.
From two accounts the morning email can also come twice, when both start in the same moment.

**Each morning, between 9:00 and 9:30,** orders nobody paid for 72 hours become `Expired` (not those of the old shop), and quotes the day after their last
day, with their request. An order that says `Payment claimed` never does. Then comes one email, only when there is something in it. A very
long one comes in parts. Lists that come again each day stop at 30 lines. In the two lists of customers who say they paid, the newest is on top:

| List | What to do |
| --- | --- |
| Says they paid, but the order was closed | look in your UPI app. Found: Mark paid. Do you send it back instead? Also Mark paid first, then the steps under Refund: so its number is used. When the line says that a payment is noted already, look first whether you sent it back before. Not found: a WhatsApp message. The line stays for 7 days, or until you change the status |
| Payment claimed, not checked yet | look in your UPI app, then Mark paid |
| Declined, but the customer can still pay | you set the request to `Declined`, and its order is still open. Set the order in **Orders** to `Cancelled` too: then its link shows no amount. Does the line say that the customer paid? Look in your UPI app first. If you declined it by mistake, set the request back to `Quoted` |
| Paid, but there is no address | ask the customer, and type `address` and `pincode` in the row. If the customer takes it along, type that in `address`. Only orders made from a request are in this list, each day until they are shipped |
| New orders since the last list | compare with your emails: an order without one is only here |
| Not paid yet | send the customer a WhatsApp reminder. Each order is here once, one day after it was placed |
| Closed since the last list, because nobody paid | nothing. To open one again, set it back to `Placed`. For a quote choose **Quote a request** instead. For your own price without a request, first type a new last day in `quoteValidUntil`, like 2026-01-31 |
| Quotes that end soon | send a reminder. A quote is here on its last two days |
| Requests without an answer | answer them |
| The limit of a day was reached | 300 orders, 100 requests or 200 photos came in on that day. Later customers were sent to WhatsApp: look there. Many that make no sense mean an attack: choose **Stop orders on the site**, or for requests set `REQUESTS_OPEN` to `false` for a while |
| Messages that were refused | nothing, when there are few. Many can mean an attack: **Stop orders on the site** |
| Something went wrong this morning | do what the line says |
| No good backup of the Sheet in the last 8 days | choose **Back up now**. If that fails, see "Backup" below. The line comes each day until there is one |
| Orders are gone, or there are fewer orders than a backup of the last days has | it names up to ten of them and the day of the backup that has them. You deleted them yourself: nothing. Otherwise see "Get one row back" or "Bring back everything" under "Backup", before you change anything. The line stays for one to two weeks; that backup goes after 55 days |

**Each night, at about 23:30,** the script looks for rows that cannot be right: a wrong status, a total that does not add
up, an order without items, `Paid` without a number, one number on two orders, a number on an order that is not paid (not `Cancelled`: that is a refund), a copied row with old times or with the `key` of the other one, a photo that is
missing. It repairs nothing and sends one email that says what to do. The same list comes again only when something in it changes, or
after a week. A missing photo is named for a week only: ask the customer to send it on WhatsApp. Log rows older than 90 days are deleted.
Once a week it also makes a backup, see "Backup" below.

If a job fails, Google sends an email about it to the account that set it up, and **Log** has a row `dailyJob` or `nightlyJob`:

| Word | Meaning |
| --- | --- |
| `EXPIRE_FAILED`, `EXPIRE_NOT_ALL` | not every unpaid order was closed; the next morning goes on |
| `SETUP` or `LOCK` behind one of these words | the reason. `SETUP`: a first row or a tab was changed, and **the job fails each day until you undo that change** (see the table of Log words above). `LOCK`: the Sheet was busy |
| `EXPIRE_MOVED` | the tab was sorted, or a row deleted, while an order was closed. Another order may say `Expired`: put back its `status` and `statusAt` from **File → Version history** |
| `REQUESTS_FAILED` | an expired or cancelled quote may still say `Quoted` in **Requests**; the next morning goes on |
| `REQUEST_NOT_SET` | the request of such a quote could not be set: do what the email says |
| `CUSTOMERS_FAILED`, `CUSTOMERS_NOT_ALL` | a refunded order may still count in **Customers**; the next morning goes on |
| `CUSTOMER_NOT_SET` | the same for one customer: do what the email says |
| `OLD_CODE` | this copy has an old `Code.gs` again, which can take orders of the old shop too. Put the new text in its place and save; the job says so every morning until then |
| `OLD_CODE_FAILED` | it could not be seen whether there is one; the next morning looks again |
| `ORDERS_NOT_COUNTED` | it could not be seen whether orders are gone: do what the email says |
| `DIGEST_FAILED` | no email, or it may come twice. The next one has the same lines and the new ones |
| `COUNTS_FAILED`, `SCAN_FAILED`, `LOG_FAILED` | that part of the nightly job did not run; it runs again the next night |
| `BACKUP_FAILED` | no backup was made, or an old one could not be removed; the earlier ones are still there, and the next night tries again. See "Backup" below |

What to know when you work in these tabs:

- Do not move, rename or insert columns, and keep the column names in row 1: no title above them.
- Own columns go on the right, as plain cells you type in. No tick boxes and no formulas filled down the
  whole tab: Google counts those rows as used, so new orders land below them, out of sight.
- **Orders stay in the tab Orders**, also old ones. Do not move them to another tab. The script looks for payment numbers in **Orders** only,
  so it would accept a number of a moved order once more. **Customers** would not count the moved orders, and with some tab names no email
  tells you. For a shorter list use **Data → Create filter view**.
- To write down another order you can copy a row. **Log off-site order** is safer: a copy still has everything of the first customer. So do
  all of this in the copy:
  1. Give it another `ref`.
  2. Empty `key`, `payloadHash`, `source`, `campaign`, `note` and `giftMessage`. Then empty everything from `status` to `check` in one go. This
     takes `paymentRef`, `deliveredAt`, the parcel and your notes along.
  3. Type the time of the new order in `createdAt`, like 2026-01-31 09:30.
  4. Put in what is right for the new customer: `channel`, `name`, `phone`, `address`, `pincode`, `city`, `state`, and `giftWrap` (TRUE or FALSE).
     Has the new customer a note or a gift message? Type it now.
  5. Correct the amounts from `itemsSubtotal` to `total`.
  6. **Last, choose the status.** That fills in `statusAt`, and an unpaid order closes 72 hours after it. Choosing the status it already has
     does nothing, so it has to be empty or another status first.

  Copy its rows in **OrderItems** too, with the new `ref`. Correct pieces and prices there. `personalisation` is what the first customer chose,
  such as a name: type the new choice, or empty it.
- **OrderItems** can have rows whose `ref` is not in **Orders**. An order broke off while it was saved, and
  the customer was asked to try again. Nothing counts these rows. The nightly email names them until you delete them.

### Backup

Once a week the nightly job saves the whole Sheet as an Excel file (`.xlsx`) in your Google Drive, in "Tantu Kala backups" (the
test copy: "Tantu Kala backups (test)"). The name says when: `Tantu Kala backup 2026-01-31 2330`. **Back up now** in the menu makes one at once:
do that before you change a lot by hand. The script opens each new file again and compares it, row by row in number and byte by byte
with what Drive holds. A good backup goes only when it is 55 days old and there is a newer good one, never because there are many.
Only the nightly job removes one; **Back up now** never does.

- **Only from the Google account that deployed the script and set up the daily jobs.** The backups are in its Drive. From another account
  the menu item refuses, unless somebody set up the daily jobs there too.
- **No email says that cells were emptied**, such as all names: the script cannot tell that from "Erase a customer". Did you do that by mistake?
  Go back at once with **File → Version history**, or take a backup from before, within 55 days.
- **Do not share the folder.** Each file has the name, phone and address of every customer.
- Do not rename a file: the script would never remove it, and the details of a customer you erased would stay in it.
- "(not checked)" in a name: that run broke off. Do not use it. The script removes it later.
- `Log` and `PriceList` are not in it, nor the photos, the script and its properties. For what you changed an hour ago,
  **File → Version history** is the better way.

**Look into a backup:** open the folder in Google Drive and double-click the file. It opens in Google Sheets, on its own: nothing in
the shop changes.

**Get one row back:** open the backup, find the row, and select its cells from column A to the last one with something in it. Copy. In the
shop's Sheet click column A of an empty row at the end of the same tab and paste with **Ctrl+Shift+V** (values only: the lists and colours of the tab stay). For an order do the same with its rows in **OrderItems**. The first rows of both tabs
must be the same.

The row is now as it was on the day of the backup. What came later is missing, so do this for an order:

- Look in **File → Version history** and your UPI app: did the customer press "I've paid" or pay after that day? Was it sent, or paid back? Correct the row.
- Is it `Paid`, `In making`, `Shipped` or `Delivered`? Choose **Mark paid** for it once more. Only then **Customers** counts it again.

**Bring back everything** (the Sheet was damaged):

1. **Tantu Kala → Stop orders on the site**. Set `REQUESTS_OPEN` to `false` (setup list).
2. First look at **File → Version history** of the shop's Sheet: one step there is often enough, and newer than any backup.
3. Open the backup you want and look: are the orders in it? Leave it open.
4. Choose **Back up now**, so that the orders since the last backup are kept too. If it refuses, go on.
5. For each tab of the backup from step 3: click cell A1, press Ctrl+A until everything is selected, copy, click cell A1 of the same
   tab in the shop's Sheet, and paste with **Ctrl+Shift+V** (values only). Rows below the pasted ones are from the damaged state: compare them, then delete them.
6. Add the orders and requests that came after that backup: they are in the file of step 4 and in your emails. Take the rows in
   **OrderItems** too.
7. **Compare the orders that were in the backup already.** They have their old status again: a paid order can say `Placed`, and one you sent
   can say `Paid`. Then it could be sent twice, or its payment number used twice, and no email warns you.
   - Open the file of step 4 too. Look for each order in both, and compare the cells from `status` to `consignment`. `paymentRef`, the
     payment number, is one of them.
   - Are they different? In the file of step 4 select these cells of the order, from `status` to `consignment`, and copy. In the shop's Sheet
     click `status` of the same order and paste with **Ctrl+Shift+V**. Always the whole piece in one go, or the times change.
   - Compare `ownerNotes` too, and a name, phone or address you corrected.
   - Are these cells damaged in the file of step 4, or was there no such file? Then use your UPI app, your emails and your parcel receipts.
   - In **Requests** compare `status` to `orderRef` in the same way.
8. Choose **Mark paid** once more for each order that was paid after the backup, and is not `Cancelled`. Then **Customers** counts it.
9. Did you erase a customer since then? In **Log** look for `erase`: it has their references. Erase them again.
10. The tab **Settings** is from the backup too. Are the delivery price and the offers right? Then choose **Publish**. Until you do, the old
    **Publish log** from the backup stops every new build of the site (`PUBLISH_LOG`). The site itself stays as it is.
11. Look at one order: its total stands at the right like a number, `createdAt` is a time. Then open the shop again.

Do steps 5 to 8 on one day, before the next morning. The morning job closes unpaid orders, also one that only looks unpaid.

**No backup was made:** is your Google storage full ([one.google.com/storage](https://one.google.com/storage))? Otherwise the same steps as for `DRIVE` for every photo,
under "Custom and bulk requests". With very many orders the run can take longer than the six minutes that Google allows: tell Suhas.

### Erase a customer

For a customer who asks you to delete their details. **Tantu Kala → Erase a customer**, on a computer, and **only from the Google account
that deployed the script and set up the daily jobs**: the photos are in its Drive, and another account does not see them.
Do it only if the message came from this phone.

1. Type the phone. The window says how many orders, requests, photos, reviews and rows in **Customers** belong to it, with their references.
   It finds the phone with `+91`, with 0 and with spaces, in the archive tabs and in **Orders v1** too.
2. Type the phone once more. Now it erases. There is no way back.
3. Is an order paid and not delivered, or does somebody say they paid? Then it asks once more. **No** changes nothing at all: choose the item
   again after the delivery.
4. The last window has your part: copy the search into Gmail and delete the emails, there and in the Bin. The script cannot see your
   emails. Do this in each mailbox that gets the emails of the shop. Look into WhatsApp and Instagram too.

| Goes | Stays |
| --- | --- |
| name, phone, address, pincode, city, state, email, company | reference, pieces, amounts, dates |
| note, gift message, choices for a piece, description, budget, occasion, tracking number, `ownerNotes` | payment number, status, courier, how they found the shop |
| the photos, for good | the totals in **Customers**, without name and phone |
| the text and name of a review; it is no longer approved | its stars |
| the pieces of an order at your own price, and items of the old shop that are one text as you typed it: they can hold initials or a name | their number and amount |

An unpaid order becomes `Cancelled` and an open request `Declined`, so no list asks you to write to this customer.

- **It says "It is not finished":** choose the item again with the same phone. It goes on where it stopped. If it then finds nothing, all of it is erased in this Sheet.
- **It says "bring in first":** old orders of this customer are in the tab `Old orders` and not in **Orders** yet. Bring them in, erase again, then delete that tab.
- **The old Sheet still has everything** of a customer who ordered in the old shop. Delete the rows with their phone there by hand, in the tab **Orders**, before you copy that tab again.
- **"Photos not found":** they were deleted before, or are in the Drive of another account. Search the Drive of the account that set up the shop for the
  number of the request. Their rows in **Uploads** and the link in the request stay, so that you can look.
- **"The status of a row is not on the list":** nothing was changed. Choose the right status in that cell, then start again.
- **It names places where the phone also stands:** a note in the row of somebody else, or a tab of your own. The script leaves those alone.
- **"Left alone, because the phone there is another one":** an order and its request have two phones, because one was corrected and the other not. The window names the
  rows. The same customer? Type the phone you just used in `phone` in each of them, and erase again. Somebody else? Leave them.
- **A reference in rows of two phones** (a copied row): pieces, review and photos of that reference are left alone. Look yourself.
- **Was their review on the site?** Choose **Publish**.
- **Columns you added yourself** are not emptied. Look there.
- The weekly backups lose the details within 8 weeks, but only as long as the weekly backup works: an old one goes when there is a newer good one. After you bring back an older backup, erase the customer again. The old text is also in
  **File → Version history**: Google has no button to delete that. Tell the customer so if they ask.
- A refund for an erased order: Mark paid and `Cancelled` work, but the totals in **Customers** stay as they are.
- **Log** keeps a row `erase` with the time and the references, for 90 days. `STARTED` without `OK` after it means that the run broke off.

### Tests

`npx vitest run tests/gs` runs every file here in Node, with stand-ins for Google's services.

## The old shop

**Leave the old Sheet and its script as they are.** This script gets a new Sheet and a **new** web-app address (launch checklist, and
`docs/v2/guides/GO-LIVE-SHEET.md` for the steps). The old address stays live for people who still have the old page open, until the new
site has been live for 7 days and no order has reached the old one for 2 days (THREATS R-59).

An order of the old page that reaches **this** script is refused: no row, no email, only a line in **Log** with `legacy` and
`OLD_FORMAT`. The old page cannot read the refusal and shows the payment screen all the same. That is why the two addresses may never be mixed up.

In the old Sheet, until it is retired:

- `Match?`: `MISMATCH` means that the total differs from the price list. `n/a` means that the script could not get the list.
- `Status` goes from `NEW` to `CLAIMED PAID` when the customer taps "I've paid". That is no proof: look in your UPI app before you ship.
- A payment without a row means that the order was not recorded: ask the customer for the details.

## Two copies: live and test

| | Live | Test |
| --- | --- | --- |
| Spreadsheet | the new orders sheet | a separate spreadsheet with no real customer data |
| Script | the script bound to the live sheet | the script bound to the test sheet |
| Site uses it when | built for the branch `main` | running on your computer (`npm run uat:sheet`), and previews |

Never test against the live Sheet.

`SITE_URL`: always fill it in. The script takes no orders without it. Google cannot reach your own computer, so it is never `localhost`. An
order is checked against the price list of that site, so a product that exists only on your computer is refused.

## First-time setup (about 5 minutes per copy)

1. Create a blank Google Sheet.
2. In that sheet: **Extensions → Apps Script**.
3. Delete the sample code and add every `.gs` file and `appsscript.json` from this folder. Google shows that last file
   only after **Project Settings → Show "appsscript.json" manifest file in editor** (the lead's push
   to the test copy does this step).
4. Set the Script Properties of the setup list above.
5. **Deploy → New deployment**, type **Web app**, execute as **Me**, access **Anyone**.
   Authorise when asked.
6. Copy the web app URL (it ends in `/exec`) into `PUBLIC_API_URL`, in `.env.development` on your computer for testing. For
   the live site it goes into `PUBLIC_API_URL` only; `PUBLIC_ORDER_WEBHOOK_URL` is the old address and stays as it is (`GO-LIVE-SHEET.md`).
7. Rebuild the site, or restart `npm run dev`.

## Updating the script later

Keep the same URL:

1. Put the new files into the editor and save.
2. **Deploy → Manage deployments**, choose the deployment the site uses, click the pencil.
3. **Version → New version**, then **Deploy**.

**Deploy → New deployment** creates a second URL, and the site keeps calling the old one.

Never do this in the script of the old shop: these files take none of its orders.

## Test

Place an order on your computer against the test copy. Within a few seconds there should be a new
row in the **Orders** tab, and an email when `OWNER_EMAIL` is set. If not, look at **Log**, and check that the deployment's access is **Anyone**.

## Publish: from the Sheet to the site (PB-2)

A change in **Settings**, or an approved row in **Reviews**, is not on the site at once: **Publish** puts it there. The items
are in the menu **Tantu Kala**. Use a computer: we expect that the Google Sheets app on a phone does not show this menu, but nobody
has tried it yet. The code is in `SettingsCheck.gs`, `Publish.gs`, `Live.gs` and `Restore.gs`.

| Menu item | What it does |
| --- | --- |
| **Check** | reads both tabs and names each mistake with its row and what to write. It changes nothing |
| **Publish** | checks, shows what changes, and after Yes keeps the settings in the tab **Publish log** and starts a build of the site |
| **Is it live?** | looks at the site and compares it with the last publish. Choose it ten minutes after Publish |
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
| Publishing has started | wait ten minutes, then **Is it live?**. You can go on working in **Settings** |
| It is not known whether publishing started | **Is it live?** in ten minutes; if it says No, **Publish** again |
| Cloudflare did not take the call | **Publish** again in a few minutes; if it comes back, Suhas makes a new hook |
| … builds another site | Suhas: the hook in this script is for the wrong branch |
| Yes | nothing |
| Nothing was published from this Sheet yet | **Publish** |
| Not yet | **Is it live?** again after the time it names, ten minutes after the publish |
| No … did not arrive, or nothing of it arrived | **Check**, then **Publish**. If it comes back, Suhas looks at the builds at Cloudflare |
| … other values than its row in the tab Publish log | look at **Settings**, then **Publish** |
| It cannot be said … Publish log was changed, copied or deleted | look at **Settings**, then **Publish**. Until then no new build of the site works, and the site stays as it is |
| … the row … should say "Not sent" | type `Not sent` in `result` of that row. Google asks whether you are sure: OK is right. Until then the next build may take those settings, or stop |
| … the first row of the tab Publish log was changed | undo it, or rename the tab and **Publish**. Until then no new build of the site works |
| … built without this Sheet | **Publish** again: the site has the default prices and no reviews |
| … not connected to this Sheet | Suhas: `BUILD_TOKEN` at Cloudflare is missing. **Publish** after that |
| … made-up prices and reviews | Suhas, at once: `SITE_DATA_FIXTURE` is set where the site is built |

### What to know

- **The site gets the settings of the last publish**, never what stands in **Settings** at that moment. A new build because
  Suhas changed a product takes them too. Before the first publish the site has the default prices and no reviews.
- **Reviews have no copy in the log.** Every new build takes the reviews that are approved at that moment, also one that you did not start.
- Orders are checked against the prices that the site shows. Until the new build is online, and when a publish fails,
  customers order at the old prices.
- **Is it live?** compares version and prices. It cannot see reviews: open a product page for those.
- Leave the rows of the **Publish log** as they are. When the last one is changed, copied or deleted, no build works until the next
  **Publish**: the site never gets settings that nobody published. Sorting the tab is fine. `result` says `Sent`,
  `Live`, `Not sent`, `Not known`, or `Started` when nobody knows how the call ended.
- **When a build of the live site stops**, the live site stays as it is, with its prices and reviews, and customers can order.
  You notice it because ten minutes after a publish **Is it live?** says "did not arrive"; at Cloudflare the build is red and says `BUILD STOPPED` with the reason.
  Most often Google did not answer: wait a few minutes and choose **Publish** again. If it stops again, choose **Check**, correct
  what it names, and **Publish**. If that does not help, Suhas reads the reason at Cloudflare.
- **Restore settings** brings back settings only, no reviews, products or texts.
- Each of these items leaves a row in **Log**: `publish`, `publish.check`, `publish.live` or `publish.restore`, with a word for what
  happened. No address and no text of a customer is in it.
