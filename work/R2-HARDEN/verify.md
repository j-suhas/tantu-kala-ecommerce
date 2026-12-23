# Verify: R2-HARDEN (23 Dec 2026)

Run by the lead on `task/R2-HARDEN-guards` after the review fixes. `release/launch` has only document commits after this branch's base.

| Check | Result |
| --- | --- |
| `npm run build` (now ends with the CSP check) | exit 0 |
| `npx vitest run` | 438 passed (two header tests became one after the Sourcery comments; seen failing with a doubled `script-src *` rule) |
| `npm run test:uat` | 56 pass, 0 fail, 10 todo |
| All 8 `check:*` | exit 0 |
| Browser: `r2-harden` on android-small, iphone, desktop, three times each | 9 passed |

Seen failing without the protection: the browser test on all three devices with the click guard in `checkout.ts` removed (on the iPhone profile the order stayed `NEW`); that was before the test was made stricter. By the builder: price 0, hash count, line length, build step order.

The three small test changes from the review (allowed address list, fixture only, no `||`) were run and pass; they were not each seen failing.

Different from the brief: a product with no status stops the build today. Kept as it is and pinned.

Not verified: that Cloudflare runs `npm run build` (owner ticket #55). Without it these guards do not run there; CI runs them on every pull request.

Result: PASS
