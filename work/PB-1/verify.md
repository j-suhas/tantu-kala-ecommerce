# Verify: PB-1, the build reads settings and reviews from the Sheet

Checked by the lead, 24 Dec 2026, on the branch with `release/launch` merged in. **No real Google script and no Cloudflare build was used:** the tests talk to a small local server. The first real test comes when the preview variables are set.

| Check | Result |
| --- | --- |
| `npm run build` | pass |
| `npx vitest run` | 3408 passed, 1 todo, 0 failed |
| `npm run test:uat` | 88 pass, 0 fail, 12 known todo |
| `check:seo deps pii urls csp content ui scope` | all pass |

## Pages before and after

`release/launch` and this branch (a8d661c) built side by side without any variable, every file compared:

- 157 files before, 158 after. New: `build.json`. Missing: none.
- 9 files differ byte for byte. In 8 it is only the `uid` that Astro gives its islands; in `pricing.json` only `buildId` (`dev` before, the commit now).
- With these two values masked, no file differs. Fix round 2, after that, changed build scripts, comments, types and documents, and no page.

## Testers

| Tester | Did | Found |
| --- | --- | --- |
| tk-test-breaker (Opus) | harmful settings, odd and slow replies, the token in every output, address tricks, 500 hostile reviews, builds stopped half way | 0 Blocker, 2 Major, 6 Minor, 1 Nit. Seven repaired, two accepted (rulings and LAUNCH-CHK steps) |

Not used: journey, device and look testers, because no page changes.

## Known and accepted

- A build cannot know which Sheet an address belongs to. `handoff.md` has the steps to check it by hand.
- A mistake in a preview variable at Cloudflare also stops the live build until it is corrected. The message names the variable, and the live site stays up.
- Until L3-3 the old cart on a preview without an address shows its pay step and saves nothing.

Result: PASS
