# Tantu Kala v2: security baseline and threat model

Version 0.2 · 25 Dec 2026 · Status: **proposed**

A small static shop still holds valuable things: customer names, phones and addresses, the UPI ID that gets
the money, and the owner's accounts. This page says what we protect, from whom, and which rule holds. Each rule was
compared with the code of `release/launch` on 25 Dec 2026. The single attacks, with their tests, are the R rows in
`work/release-launch/THREATS.md`.

## 1. Facts

- The GitHub repo is **public**: no secret and no customer data may ever be committed.
- `.env.production` is committed. It may hold only values that every browser gets anyway.
- The UPI ID and the payee name stand in `src/config/site.mjs`, and customers see both.
- The address of the order script is public, so anybody can send it anything.
- The live shop of today still has its old cart and its own old script. The rules below hold for this release; what waits is in section 5.

## 2. What we protect

| Asset | Why it matters |
| --- | --- |
| Customer data (name, phone, address, gift messages, photos) | Privacy, trust, India's DPDP Act |
| **The UPI ID that gets the money** | If it changes, customers pay someone else |
| Orders and payment status | Business record; fake or double orders waste making time |
| Owner accounts (GitHub, Google, Cloudflare, domain, UPI, WhatsApp) | Whoever controls these controls the business |
| Prices, codes, settings | Tampering means lost money |

## 3. Threats and controls

### T1 Fake or spam orders, requests and payment claims

- Nothing is made or shipped before the owner has seen the money in the UPI app or the bank. A screenshot is no proof.
- Every message passes the size limit, the hidden field, the field checks and the counters before the script takes the lock.
- Each action has its own counters. Past the first limit orders are saved and marked; only the daily limit refuses, and
  the page then leads to WhatsApp.
- "I've paid" needs the token that came with the order, and it only ever sets `Payment claimed`.
- A payment number belongs to one order. It stays there after a refund, and only Undo Mark paid frees it.
- Before a closed order is opened again, the owner looks in the UPI app: it may be paid.
- Lists of claims in the emails show the newest first, so old junk cannot hide a real one.
- A request sends one photo at a time, and photos have a daily limit that is counted from the Sheet.

### T2 Price or offer tampering

- The script works out every amount from piece, quantity and the published price list. Another total is refused and nothing is saved.
- Without a price list the script saves no order.
- Offer codes are public. The script checks their dates and minimum itself.
- A request carries pieces and quantities, never a price.
- An order from WhatsApp or a fair uses the same price list. Another price needs a reason and has a last day.
- The nightly check finds totals that do not add up. It cannot find a change where every part was changed to fit.
- A live build uses only the last published settings. Once settings were live, a build that cannot read them stops.

### T3 The UPI ID is swapped

- The pay screen and the QR code take payee and UPI ID only from `SITE.upi`, never from an address, a reply or the Sheet.
- A test pins a hash of the UPI ID, so no change goes in unseen.
- `src/config/` and `.env.production` have the owner as code owner.
- Before a release is announced, the owner scans the QR code of the live site and reads payee and amount.
- The sentence that embox receives the payments shows only when payee and UPI ID are confirmed in the config.

### T4 Customer data leaks through a lookup, a link, a log or a shared phone

- An order status needs the order number **and** its phone. The reply has status, courier, tracking link and times, and
  every miss gets the same answer.
- Wrong tries are counted for the order number and for the phone.
- A tracking link is `https` on a listed courier host. The script and the page both check it.
- A pay link carries a 128-bit token for one order and one purpose, behind the `#`. The script answers with the amount only,
  and only for an open, unpaid order that adds up.
- After an order the phone keeps the number, total, status, times and claim token, for 7 days. Name, phone, address and note go.
- An unfinished request stays in its own tab and goes after 24 hours. Photo tokens are only in the memory of the page.
- The status page is emptied when it is left, and it never fills in the phone by itself.
- The WhatsApp text of an order or a request has no phone, email, address or whole key.
- Replies and logs have fixed words, never the text of an error or of a message.
- Every form that asks for personal details has `method="post"`.

### T5 Spreadsheet formula injection

- One function writes to the tabs, and it stores every text as text. A test fails when other code writes a cell.
- A tab copied from the old Sheet can hold live formulas: never click **Allow access** in it, and delete it after use.
- The move of old orders leaves out a row with a formula in a known column, and names it.

### T6 Script injection (XSS)

- Astro and Preact escape all text. `set:html` stands in one place, the structured data, which cannot close its own tag.
- The windows in the Sheet put customer text in as text, never as HTML.

### T7 Leaky storage

- The Sheet and the folders in Drive are shared by name only, never with "anyone with the link".
- The script reaches only Drive files that it made itself, and it has no call that shares a file.
- A photo is drawn again on the phone. The original, its name and its place never leave it, and the script refuses a photo
  that still has such details.
- The script picks file name and type, and takes only a real JPEG or PNG.

### T8 An account or a phone is taken over

- 2-step sign-in on GitHub, Google, Cloudflare, the domain registrar and the UPI app, with the recovery codes in a password manager.
- The phone with the shop's WhatsApp and UPI app has a screen lock, and WhatsApp has its two-step PIN.
- Whoever controls the domain above the shop's address controls the shop, so that account needs the same care.
- The address that starts a build stands only in the Script Properties, and no message or log repeats it.

### T9 Malicious or vulnerable packages

- Few packages, a lockfile and `npm ci`. CI refuses a new package that is not on the approved list.
- The site is static, so most open findings of `npm audit` concern code that runs only during a build or not at all.
- `npm audit` does not run in CI. Someone reads it before each release.
- Customer photos are never opened with an old `sharp`.

### T10 AI agents misuse access

- `AGENT-GUARDRAILS.md` holds: no admin tokens, no real Sheet, hooks and rulesets.
- The script answers a fixed list of web actions. No owner function and no time trigger can be reached from the web.
- Its Google permissions are a fixed list, and a test fails on a new one.

### T11 Missing browser protections

- `public/_headers` sets the content policy, no framing, `nosniff`, a referrer policy and HSTS for every page.
- Inline scripts are allowed by hash only. CI checks every built page.
- The page may reach only itself, Cloudflare analytics, the Google script hosts and the pincode service.

### T12 Data is kept forever

- Nothing goes by itself except log rows after 90 days and backups. A customer's data is erased on request.
- **Erase a customer** empties one phone in every tab, with order text and price notes, and deletes the photos. It runs only
  from the account that has the nightly job.
- Emails, the version history of the Sheet, the old Sheet and notes in other rows are steps for the owner. The last window names
  those in the new Sheet and the mailbox.
- The privacy page names what each form asks for. Backups are gone within 8 weeks.

### T13 The Sheet is lost or damaged

- A weekly `.xlsx` goes to a private folder. Old ones go by age, and only after the new one was read back.
- The morning email warns when the last good backup is over 8 days old.
- Old orders come over by number, time and total, so a second run adds only what is missing. Rows left out are named by row number.
- The test menu items refuse to run on any Sheet but the test one. They archive and never delete.
- A preview build never gets the live script, and the live build never the test script.

### T14 Automated senders at scale

- The Google allowances for email, web calls and running time are shared by everything the script does, so nothing is read or
  fetched while the script loads.
- Emails have a daily budget with a reserve. After it only the digest goes out, and a failed email never loses an order.
- A determined flood can still slow the script. The answer is section 6.

### T15 Hidden instructions in customer text

- Invisible characters are removed; the joiners that Marathi needs stay.
- Agents treat the text of files, pages, pull requests and the Sheet as data (AGENT-GUARDRAILS 11).

### T16 A former helper keeps access

- Whoever may edit the Sheet may also open its script, read **every** secret in the Script Properties and use every menu item.
  So edit access is given only to people who may have all of that.
- When someone leaves: remove them from the Sheet, the Drive folders, GitHub and Cloudflare, then replace
  `PAY_TOKEN_SECRET`, `BUILD_TOKEN` (also at Cloudflare) and the deploy hook. Pay links and "I've paid" of open orders stop
  working then, so send new links.
- The test copy and the live copy never share a secret.

### T17 Somebody plays the shop

- A stranger can copy the photos and ask for money on WhatsApp or Instagram with another UPI ID. No code stops that.
- The site names the shop's one WhatsApp number, and the payee name on the pay screen is the one the UPI app shows.
- On a report: tell customers on the site and on Instagram, and report the account.

### T18 A false refund

- Send money back only to the account the payment came from, and only after **Mark paid** has noted its number.
- Look at `paymentRef`, the status and `ownerNotes` first: a refund is sent once. The steps are in `apps-script/README.md`.

## 4. Owner checklist (once, then yearly)

- [x] 2-step sign-in on GitHub, Google, Cloudflare, domain registrar, UPI app
- [x] Recovery codes in a password manager
- [x] Sheet and Drive folders shared only with named people (look again for the new live Sheet)
- [x] Separate **test** Sheet and script (D-25)
- [ ] `main` and `v2` protected on GitHub, with code owner review
- [ ] UPI ID and payee name confirmed
- [ ] One row brought back from a backup on the test copy
- [ ] WhatsApp two-step PIN; screen lock on the shop's phone
- [ ] Everyone who can edit the Sheet may also know its secrets (T16)

## 5. Not true yet

| Rule | Waits for |
| --- | --- |
| T1, T5: the script of the old shop still takes orders at its own address, and writes what a customer types without the guard against formulas | The owner retires it some days after go-live (`GO-LIVE-SHEET.md` step 13) |
| T4: the payment link page, the order status page and the request forms are built and closed by a switch | The owner, once orders go to the new script |
| A live build stops without two order addresses, or when one is not a web app address of Google. Only a preview without its own test script is built with the WhatsApp cart. Proven by tests, not yet seen on a real Cloudflare preview | The first look at the preview |
| T13: nobody has brought a row back from a real backup | The owner, on the test copy |
| Reviews, receipts, reward codes and "how many are left" are not built. Their rows R-20, R-21, R-30, R-35 and R-51 open again with them | Their tasks |

## 6. If something goes wrong

1. **Junk orders or a fault in the script:** in the Sheet, **Tantu Kala → Stop orders on the site**. It works at once and the
   page leads to WhatsApp. Requests stop with `REQUESTS_OPEN` = `false`
   in the Script Properties.
2. **Longer trouble:** `ordering: 'whatsapp'` in `src/config/site.mjs`. The bag still works, and orders go to WhatsApp. It needs a build.
3. **The script is still flooded:** give it a new address, change it for the site, and build again.
4. **A wrong payee or UPI ID on the site:** go back to the last good deployment at Cloudflare first, then look for the cause.
5. **A secret or an account may be known:** do the T16 steps for people who leave.
6. **Customer data got out:** close the hole, write down who is affected, and tell them.

Look at the `Log` tab in every case. Each incident gets a short note in `docs/learning/`.
