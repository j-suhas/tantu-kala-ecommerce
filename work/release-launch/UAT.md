# Try release launch: the new checkout, festival pages and your Sheet tools

Tested by agents on 31 December: 5509 unit tests, 51 order tests and the whole browser suite, 3068 tests on four devices, partly at GitHub and partly here (`work/release-launch/verify.md`).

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
On your phone, in the same Wi-Fi: stop the first run with Ctrl+C, then `npm run uat:phone`, and open the address it prints. The copy
buttons do not work on that address, because a phone allows copying only on a secure page. They work on the preview link.

The preview link on this pull request shows the same pages. It takes real test orders only after step 3 of
`LAUNCH-CHECKLIST.md`. Before that its cart leads to WhatsApp, and that is right.

**Do not pay in any test: do not tap the pay button and do not scan the code.** The UPI ID is the real one. Every page of a test
run says "Test shop" at the top.

## What to try

### 0. The new home page picture
- [ ] Phone, upright: the three balls of thread and the hook fill the width. Headline, text and button stand below.
- [ ] Tablet upright, or a narrow window: the wide photo on top, the text below.
- [ ] Computer: the photo runs from edge to edge, with the text on its empty left side. Make the window wider and narrower: the text never touches the yarn.
- [ ] Terms page, "Handmade pieces": the new sentence about the large picture is true and clear.

### 1. Shop
- [ ] Open the home page, the shop and a festival page on your phone. Pictures come fast, and nothing sticks out sideways. No link leads
      to a festival page before its season, so type it: the address of the site, then `/occasions/raksha-bandhan/`.
- [ ] Shop: filter by type and occasion, sort by price. The number of pieces fits what you see.
- [ ] `/occasions/diwali/`: it says that there is nothing for Diwali yet and offers all pieces.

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
- [ ] Put another piece in the cart and open it: the order comes first, with "Back to your cart" above it.
- [ ] Type a wrong phone number and an empty address: the page says what to correct, next to the field.
- [ ] On your phone, let the browser translate the cart into Marathi or Hindi. Change the number of pieces: the total and the button change too. If
      the page says "Please check your total", it shows the right one, and the next press orders.
- [ ] Phone in "Desktop site" mode, and a tablet if you have one: the button for your UPI app stands first. Do not pay.
- [ ] iPhone, if you can borrow one: after **Place order** you see the order number and the amount without scrolling.
- [ ] Turn the phone sideways half way through the form: nothing you typed is gone.

### 4. Pages to read
- [ ] Shipping and returns, privacy, terms, contact. Everything you still have to fill in is marked `[OWNER: …]`.
      The same mark stands on the home page, the product pages and the cart.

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

- With an unpaid order on the phone, each reload of the cart shows that order first, also after "Back to your cart".
- Somebody who sends a gift is not told that updates go to the phone number they type, also when it is the number of the person who gets it.
- Two fast taps on "Add to cart" add two pieces. The cart shows the number.
- The pay page and the cart may answer a little late on slow phones: 0.6 seconds, measured on a busy computer. Look at Lighthouse on the preview link.
- Order status and payment link pages (closed for now): when a script file gets lost on the way, a reload helps, but the page does not say so.

## Moved to after the launch

Reviews, loyalty, combos and sets, receipts and labels, the dashboard, collection pages, and the second half of the season switch.
The smaller things are in `LATER.md`.

## Your steps outside the website

`LAUNCH-CHECKLIST.md`, in its order. What you must answer before the launch is at the top of `DEFAULTS.md`.

## When you're happy

Click **Approve**, then **Merge**. If something is wrong, write it as a comment on this pull request in your own words:
what you did and what you saw. The lead turns it into repairs, and you try only that part again.
