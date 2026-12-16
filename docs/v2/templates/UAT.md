<!-- Kit v4: the lead copies this to work/release-<name>/UAT.md; it becomes the release PR body. Plain language, no code. -->

# Try release <name> — <one-line summary>

Tested by agents: <n> testers, <n> fix rounds, verify `Result: PASS` (work/release-<name>/verify.md).
What you need: this branch checked out, `npm ci` once.

## Start

Test in your own test folder so the lead's checkout is never disturbed (PowerShell, from the repo):

```
git fetch origin
# first time only: make the folder and give it your env file for the Google test Sheet
git worktree add --detach ..\tk-uat origin/release/<name>
Copy-Item .env.development ..\tk-uat\
# every time
cd ..\tk-uat
git checkout --detach origin/release/<name>
npm ci
npm run uat          # site + local test sheet (nothing leaves your PC)
```

Open the **Site** link it prints. Orders and owner emails appear on the **Local test sheet** link.
On your phone (same Wi-Fi): `npm run uat:phone` and open the printed address.
Real Google path: `npm run uat:sheet` (test Sheet + your test inbox; <only if Apps Script changed: "push the test Apps Script first: steps below">).

## What changed and what to try

### 1. <screen or flow>
- [ ] Do: <action, e.g. "Open a rakhi, add 2, open the cart">
- [ ] You should see: <expected result in plain words>

### 2. Place one order (always)
- [ ] Add any 2 items, check out with your own test name starting `UAT-`.
- [ ] The amount on the pay screen = the total on the cart page.
- [ ] Local test sheet: one new row, same amount, "Match?" says YES, status NEW; one owner email.
- [ ] Tap "I've paid": the row turns CLAIMED PAID.

## Known small issues (not blocking)
- <Minor/Nit from verify.md, or "none">

## Read, not tested (docs or design files)
- <e.g. ADR-006, briefs, packaging sticker files>

## Your steps outside the website
- <e.g. push the test Apps Script: exact clasp commands; or "none">

## When you're happy
Click **Approve**, then **Merge**. If something is wrong, write it as a comment on this PR in your
own words (what you did, what you saw); the lead turns it into fixes and asks you to re-test only that.
