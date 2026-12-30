# Plan: PAY-DEVICE

Approved: lead, 31 Dec 2026, inside the night work Suhas asked for (fix every functional issue; D-144).

1. Fresh check of the whole path (brief, last section). Write `work/PAY-DEVICE/findings.md`: number, level, steps, seen, expected, proof. Commit.
2. For each fault (known and new): a failing test first, then the smallest repair. One commit for each group.
3. Issue 127: unit tests for the device decision (iPad Safari, iPhone and Android in desktop site mode, touch laptop, plain desktop,
   no `matchMedia`), browser tests at 820x1180, 1180x820, 980x1743 and 1366x768 that measure the order of the two ways to pay and "I've paid".
4. Checks: `npm test`, `npm run test:uat`, all `check:*`, the `l3-*` browser specs on android-small, iphone and desktop, script size before and after.
5. `work/PAY-DEVICE/handoff.md`: what changed, what was found and not repaired and why, sizes, screenshots looked at. Commit, do not push.
