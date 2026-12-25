# Try release launch: the new checkout, festival pages and your Sheet tools

DRAFT by the lead, 26 Dec. The release test fills in the open lines marked `…`.

Tested by agents: `…` (`work/release-launch/verify.md`).

## Start

In your own test folder, so that nothing of the team is disturbed (PowerShell, from the repo):

```
git fetch origin
# first time only
git worktree add --detach ..\tk-uat origin/release/launch
# every time
cd ..\tk-uat
git checkout --detach origin/release/launch
npm ci
npm run uat
```

Open the **Site** link it prints. Orders and emails show on the **Local test sheet** link. Nothing leaves your computer.
On your phone, in the same Wi-Fi: `npm run uat:phone`, then open the address it prints.

The preview link on this pull request shows the same pages. It takes real test orders only after step 3 of
`LAUNCH-CHECKLIST.md`. Before that its cart leads to WhatsApp, and that is right.

**Do not pay in any test.** Every test page says so at the top.

## What to try

### 1. Shop
- [ ] Open the home page, a festival page and the shop on your phone. Pictures come fast, and nothing sticks out sideways.
- [ ] Shop: filter by type and occasion, sort by price. The number of pieces fits what you see.
- [ ] Occasion Diwali: it says that there are no pieces yet and offers all others.

### 2. One order (always)
- [ ] Add 2 pieces and open the cart. Change a number: the total changes with it, also on the button.
- [ ] Fill in a test name that starts with `UAT-`. Type a pincode: city and state come by themselves.
- [ ] Add gift wrap and a message. The wrap costs ₹30 once.
- [ ] Press **Place order**. The pay screen shows an order number and exactly the amount of the button.
- [ ] Local test sheet: one new row with the same amount, and one email to the owner.
- [ ] Press **I've paid**: the row says that the customer claims it is paid. It does not say paid.

### 3. When things go wrong
- [ ] Press Place order twice, fast: one order.
- [ ] Turn off the Wi-Fi of the phone and press Place order: it says what happened, keeps the bag and offers to try again.
- [ ] Leave the pay screen and open the cart again: your order is still there, with its number.
- [ ] Type a wrong phone number and an empty address: the page says what to correct, next to the field.

### 4. Pages to read
- [ ] Shipping and returns, privacy, terms, contact. Everything you still have to fill in is marked `[OWNER: …]`.

### 5. Your Google Sheet, with the lead at the laptop
The lead pushes the test script first. Then choose Tantu Kala → Take orders on the site, and agree with every box ticked.
- [ ] `npm run uat:sheet`, one order from the site: the row stands in the TEST Sheet, the email is in your inbox.
- [ ] Tantu Kala → **Mark paid**, then **Mark shipped**: each window shows the right order before you say Yes, and the text to copy is right.
- [ ] **Log off-site order**: one from WhatsApp with a price of your own. **Make payment link** gives a link and a text.
- [ ] **Quote a request**: write a request in Requests, choose it, type a price. An order and a link come out of it.
- [ ] **Back up now**, open the file in Google Sheets, bring one row back.
- [ ] **Erase a customer** with a test phone number: the name and address go, the amounts stay.

## Built, and closed until orders go to the new script

Custom and bulk request forms, the order status page and the page behind a payment link. Each has one switch in the code.
The lead opens them after the first real orders, in a small change of their own.

## Known small issues (not blocking)

- `…`

## Moved to after the launch

`…` The list is `LATER.md`.

## Your steps outside the website

`LAUNCH-CHECKLIST.md`, in its order. What you must answer before the launch is at the top of `DEFAULTS.md`.

## When you're happy

Click **Approve**, then **Merge**. If something is wrong, write it as a comment on this pull request in your own words:
what you did and what you saw. The lead turns it into repairs, and you try only that part again.
