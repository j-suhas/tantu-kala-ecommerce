# Moving the orders to the new Sheet

For Suhas. You do every step yourself, in your own Google account. No agent sees the live Sheet, the live script or a
copy of them. Never send a copy, a screenshot with customers, or a secret to anybody, also not in a chat with an agent.

The old shop goes on while you do this. The old Sheet stays, the old script stays, and its address stays the same. You
make a **new** Sheet with a **new** script beside it. Until the last part, "Retire the old script", you can stop at any
step and nothing is lost.

Use a computer. Do the steps in this order, because each one needs the one before.

## 1. Look over the old Sheet

1. Open the old Sheet, tab **Orders**. Set `Status` right where it is behind: an order that you delivered months ago and that
   still says `NEW` comes over as not paid. The words you can use are under "Status words" below.
2. For now change nothing else. Leave its first row and its script alone, always.

It worked when: the statuses are what really happened.

## 2. Make the new Sheet

1. Make an empty Google Sheet with the same Google account. Name it so that you cannot mix it up with the old one or the test one.
2. **File → Settings**: locale **India**, time zone **(GMT+05:30) India Standard Time**.
3. **Share**: only the people who work on orders, by name. Never "anyone with the link".

It worked when: the Sheet has one empty tab.

## 3. Put the script in

1. In the new Sheet: **Extensions → Apps Script**. This opens the editor, with a script that belongs to this Sheet only.
2. Delete the sample code. Add each `.gs` file of the folder `apps-script` as a script file of the same name, and paste its text.
3. **Project Settings → Show "appsscript.json" manifest file in editor**. Then replace the text of that file with the one in
   the folder.
4. Save.

It worked when: the list on the left has every file, and there is no red mark.

Never paste these files into the script of the **old** Sheet. It would stop taking orders.

## 4. Fill in the Script Properties

**Project Settings → Script Properties**. You make the two secrets yourself. Run this in a terminal, once for each, and
copy what it prints:

```
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

| Property | What it is for | What to enter |
| --- | --- | --- |
| `ENV` | tells the script that it is the live one | `production` |
| `SITE_URL` | prices are checked against this site | the address of the live shop, with `https://` and without a `/` at the end |
| `PAY_TOKEN_SECRET` | protects payment links and "I've paid" | the first secret |
| `BUILD_TOKEN` | lets the build of the site read settings and reviews | the second secret; the same text goes to Cloudflare as `BUILD_TOKEN` |
| `OWNER_EMAIL` | who gets the emails about orders | one address, or more with commas |
| `DEPLOY_HOOK_PRODUCTION` | **Publish** starts a build with it | the deploy hook for the branch `main`, see "Setup, by Suhas only" in `apps-script/README.md` |

Leave out `ORDERS_OPEN` and `REQUESTS_OPEN` for now: without them the script takes no orders. `TEST_SHEET_ID` and
`DEPLOY_HOOK_TEST` belong to the test copy and may not be here. The script makes any other property itself.

It worked when: the next step does not name a property.

## 5. Make the tabs

1. Load the new Sheet again. After a few seconds there is a menu **Tantu Kala**.
2. Choose **First set-up: make the tabs**. The first time Google asks for permission: to work in this Sheet, to reach the
   site, to send email, to run by itself for the daily jobs, and to use the files it makes in Drive. It may say that the app is
   not verified. That is because you wrote it for yourself: **Advanced**, then go on.
3. If no window comes after that, choose the item once more.

It worked when: the window says "The tabs are there". You see nine new tabs; a tenth, `PriceList`, is hidden.

It changes nothing when a tab of that name holds something already, or when a property is wrong. Then it says which one.

### Fill in the Settings tab

The new tab **Settings** has only its titles. Without the rows below, **Check** names every one that is missing, and **Publish** sends nothing.

1. Open `src/config/settings.mjs` on GitHub. It has the values the shop uses today.
2. Make one row for each line of this table: the name in `key`, the value in `value`. The values here are those of 31 December 2026. Has one changed in the file since then? Then type the new one.

| `key` | `value` |
| --- | --- |
| `shipping.standard` | `89` |
| `shipping.freeAbove` | `599` |
| `giftWrap.fee` | `30` |
| `giftMessage.maxLength` | `500` |
| `cart.bulkPitchQty` | `10` |
| `cart.quoteAboveQty` | `25` |
| `offers.auto` | `[{"minGoods":500,"percentOff":20,"label":"20% off full-price pieces, on orders of ₹500 or more"}]` |
| `offers.codes` | `[]` |

Copy the text of `offers.auto` whole, with its brackets and straight quotes. For no offer type `[]`. What each value means and
its limits are in `apps-script/README.md`, "The Settings tab".

3. Choose **Tantu Kala → Check**.

It worked when: Check says "No mistakes found". Do not choose **Publish** yet: the launch checklist says when.

## 6. Copy the old orders over

1. In the **old** Sheet, click the small arrow on the tab **Orders**, then **Copy to → Existing spreadsheet**, and choose the new Sheet.
2. In the **new** Sheet there is now a copy at the end. Rename it to `Old orders`, exactly like this.
3. Does Google show a bar with **Allow access** in that tab? Never click it. A customer can have typed a formula that sends
   something to another site, and it stays off until you allow it.

It worked when: the new Sheet has a tab `Old orders` with your orders. The old Sheet is as it was.

## 7. Try it first

Choose **Old orders: try first**. It changes no cell. The window shows only numbers:

- how many rows there are, and how many orders would come in, with the sum of their totals
- the same order again: the old script sometimes wrote an order twice. It counts once
- left out, with the reason and the row numbers in the tab `Old orders`
- the statuses they would get
- items kept as one text: that order has one row in **OrderItems**, because its lines could not be split safely
- `MISMATCH` in the old shop: compare the total with the payment in your UPI app

For rows that are left out: correct the cell in the **old** Sheet, and only in the rows that the window names. Then delete the tab `Old orders` in the new Sheet, do step 6
again and try again. When you correct only the copy, the next copy has the mistake again.

It worked when: the numbers fit what you know about the shop, and you can live without the rows that are left out.

## 8. Bring them in

1. Choose **Old orders: bring in**. It shows the same numbers and asks. Choose **Yes**.
2. Do not work in this Sheet until the next window comes. That can take five minutes.
3. It says "Not finished yet", or no window comes within ten minutes? Choose the same item once more. It looks at what is
   there and brings only the rest. No order comes twice.

It worked when: the window begins with "Finished" and says "That is the same": every order of the old tab is in Orders, with the same sum.

It says "Not everything fits"? What could come in is in. The window says how many orders of the old tab are **not** in Orders, with
their rows and the reason. Correct them as in step 7, or decide that they stay out.

No customer gets a message, and the script sends you no email about these orders.

4. Compare three orders by hand, an old one, a new one and a paid one: name, phone, address, total, status.
5. Look at the rows that say `Placed` or `Payment claimed`. The script never closes an old order and never reminds you of it, so
   they wait for you. Paid? Look in your UPI app, then choose **Mark paid**. Will it never be paid? Set `Cancelled`.
6. Delete the tab `Old orders`. The old Sheet has everything.

From now on work on old orders in the **new** Sheet only. A status you change in the old one does not come over any more.

## 9. Set up the daily jobs

Choose **Set up the daily jobs**, from one Google account only. Do this after step 8, not before.

It worked when: a small message says that they run at about 9:15 and 23:30. The next day the tab `Log` has a row `dailyJob`
and a row `nightlyJob`, both with `OK`.

## 10. Give the new script its address

1. In the editor of the **new** script: **Deploy → New deployment**, type **Web app**, execute as **Me**, access **Anyone**.
2. Copy the address. It ends in `/exec`. The new site needs it, see the launch checklist.

It worked when: you open the address in a browser and see a short text with `ok`.

It is another address than the old one, and that is right. Leave the deployment of the old script alone. A customer with
the old page still open sends the order to the old address; if that one were gone or changed, the customer would pay and you would
have no order.

## 11. Open the new shop

The launch checklist has the order: settings and **Publish**, the new site, one order of your own. The part in this Sheet is:

1. Choose **Take orders on the site**.
2. In the Script Properties set `REQUESTS_OPEN` to `true`, for custom and bulk requests.

It worked when: your own order is a row in **Orders** of the new Sheet, and you got its email.

## 12. The days after

Some people still have the old page open. **Look at the old Sheet every day.** A new row there is a real order.

On the day after the switch, and again whenever the old Sheet has a new row:

1. Did you erase a customer since the last copy? Delete the rows with their phone in the tab **Orders** of the old Sheet first, by hand.
2. Copy the tab over as in step 6. If a tab `Old orders` is still there, delete it first.
3. **Old orders: try first**. Only the new ones are "To bring in". The others are "Already in Orders".
4. **Old orders: bring in**, then delete the tab.

The window may name rows that are further on in the old tab than in Orders. There the customer pressed "I've paid" in the old shop,
or somebody changed the status in the old Sheet. The script does not change Orders for it, and no email reminds you. Find the
order by its reference. For `Payment claimed` or `Paid` look in your UPI app, then choose **Mark paid** in the new Sheet. Set any other
status by hand.

It worked when: the window begins with "Finished", or "Not everything fits" names only rows that you know and leave out.

## 13. Retire the old script

Only when **all** of this is true:

- the new site has been live for 7 days
- the old Sheet got no order for 2 days
- the last **Old orders: try first** had nothing to bring in, and you know why each row that is left out stays out

Then, in the editor of the **old** script: **Deploy → Manage deployments**, choose the deployment, **Archive**.

It worked when: the old address does not answer with `ok` any more.

Keep the old Sheet. Do not delete it, and do not share it with more people. When a customer asks you to erase their details, the old
Sheet has them too: choose **Erase a customer** in the new Sheet, then delete the rows with their phone in the old one by hand. If you are in doubt, wait: the old script costs nothing.

## The way back

- **Before step 11** there is nothing to undo. The old shop has worked all the time. Before you give up a new
  Sheet after step 9, open its editor, choose **Triggers** (the clock) and delete the two, `dailyJob` and `nightlyJob`. Otherwise they go
  on by themselves. Then leave that Sheet, or delete it and start again at step 2.
- **After step 11**: choose **Stop orders on the site** in the new Sheet, and put the old site back at Cloudflare (launch
  checklist). The old script still takes its orders. Orders that came into the new Sheet stay there: finish them there. Nothing
  goes back to the old Sheet by itself, also not the statuses you changed.
- **After step 13**: the old script has to be deployed again and gets a new address, so the old site has to be built again
  with it. That is why step 13 comes last.

## When a step says no

| It says | Do this |
| --- | --- |
| First put this right … Script Properties | correct what it names, then choose the item again. It never shows the values |
| this copy has an old Code.gs | an older `Code.gs` got into the new script. Do step 3, point 2 again for that file, delete any second copy of the old one, and save. Did you do step 10 already? Then also **Deploy → Manage deployments**, the pencil, **New version** |
| This looks like the old Sheet. Stop here and close it | you are in the old Sheet, or its script got the new files. Rename nothing and close it. Were the files pasted into the old script? Do not deploy there. Put its old text back from the editor's **Project history**. Is it surely the new Sheet? Then the copy of step 6 is called `Orders`: delete that copy and do step 6 again |
| These tabs hold something else | the set-up is only for the new, empty Sheet. Look whether you have the right one open |
| The Sheet is in use already, but these tabs are missing | somebody renamed or deleted a tab. Look in **File → Version history**. Do not make an empty one in its place |
| there is no tab "Old orders" | step 6, look at the name |
| Another tab is a copy of the old one too | Google called a second copy "Copy of Orders". Delete the older copy, name the newer one `Old orders`, and start again |
| in the first row of "Old orders" each of these names must be there once | a column was renamed in the old Sheet, or it is another tab. Put the name right in the copy |
| the time zone of this Sheet is not India | step 2, point 2 |
| the tab "Old orders" changed while the window was open | start again |
| A tab is missing, or its first row was changed | you did not do step 5 yet: do it now. Otherwise undo that change first, and do not make new tabs |
| The Sheet is busy, or "Not finished yet" | choose the same item once more |
| It stopped before the end | the same. What came in stays, and nothing comes twice |
| Not everything fits, … NOT in Orders: row … | those rows of the old tab have no order in Orders, or one with another time, total or customer. The reasons below say what to do. An order whose total you corrected in the new Sheet is named each time: leave it |
| More than once in Orders | somebody copied a row in **Orders**. Look for the reference of that row, and give the copy another `ref` or delete it |

Why a row is left out:

| Reason | Do this in the old Sheet |
| --- | --- |
| Order Ref is empty or not like TK-0101-A1B2 | type one: `TK-`, day and month, `-`, and four signs from 0 to 9 and A to F that no other row has |
| Timestamp is no time that can be right | type the time of the order, like 2026-01-31 09:30 |
| Phone is not one whole Indian phone | leave one phone in the cell. Move the second one to `Note` |
| Subtotal, Coupon and To Pay do not fit together | To Pay is the subtotal less the coupon, plus delivery. A coupon looks like `20% (-100)` or is empty |
| Status is a word that is not in the table | use a word from the table below |
| A cell holds a formula, and what it shows can change | click the cell, read the text above, and type it again with `'` in front. For a number or a time type only the value |
| A cell shows an error like #NAME? | the text began with `=` or `+`, and Google took it for a formula. Click the cell, read the text above, and type it again with `'` in front |
| The same Order Ref is in rows that are not the same | one order: delete the wrong row. Two orders: change the last sign of one. Change only the rows named here |
| Orders already has this reference, with another time, total or customer | the same order, corrected in the new Sheet: leave it. Another order: change the last sign of **only the row named here**. If you change the other row, that order comes in a second time |
| OrderItems has rows of this reference with other contents | in the **new** Sheet delete those rows in **OrderItems** |

### Status words

Capitals do not matter.

| In the old Sheet | In the new Sheet |
| --- | --- |
| empty, `NEW`, `PLACED` | `Placed` |
| `CLAIMED PAID`, `CLAIMED`, `PAYMENT CLAIMED` | `Payment claimed` |
| `VERIFIED`, `PAID`, `PAYMENT VERIFIED` | `Paid` |
| `IN MAKING`, `MAKING` | `In making` |
| `SHIPPED`, `DISPATCHED` | `Shipped` |
| `DELIVERED` | `Delivered` |
| `CANCELLED`, `CANCELED` | `Cancelled` |
| `EXPIRED` | `Expired` |

### Where each column goes

| Old column | New place |
| --- | --- |
| Timestamp | `createdAt` and `statusAt`: the old Sheet does not know when a status changed |
| Order Ref | `ref`. `channel` says `legacy` |
| Items, Item Count | one row in **OrderItems** for each line. When the lines do not add up to the subtotal, the whole text stays in one row |
| Subtotal | `itemsSubtotal` |
| Coupon | `offerLabel` and `discount` |
| To Pay | `total`. What is left after subtotal and coupon is `delivery` |
| Verified Total, Match? | only for a `MISMATCH`, as a line in `ownerNotes` |
| Name, Pincode, Note | the same |
| Phone | `phone`, as +91 and ten digits |
| Address | `address`, with city and state in it |
| Status | `status`, by the table above |
| your own columns | `ownerNotes`, with their title |

Not in the old Sheet, so empty in the new one: when an order was paid, shipped or delivered, its payment number, the courier, and
how many pieces were in a pack.
