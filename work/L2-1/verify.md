# Verify: L2-1 part A, festivals as data

Checked by the lead, 24 Dec 2026, on the branch with `release/launch` (L8-2, API-1, F-5) merged in and the build check connected.

| Check | Result |
| --- | --- |
| `npm run build` | pass |
| `npx vitest run` | 1735 passed (1735) |
| `npm run test:uat` | 88 pass, 0 fail |
| `check:seo deps pii urls csp content ui scope` | all pass |
| Built site against the release build | same files, same content, apart from the id Astro gives the filter island |
| "revenue target" in the built site | 0 files |

The content step now runs the festival check. Tests in `content-build.test.ts` run the real script on a made-up shop: a good festival passes; a sales goal in a field, a sales goal in a comment and a broken file each stop the publish and say why. These tests fail if somebody takes the check out.

## Not checked here

No page uses the festival logic yet, so there was nothing for the browser testers. They run with part B: the banner, the countdown, the promo bar and the phone sizes. Bundle size is also for part B.

## Open

- Part B must pass `stock` to `anyPieceGetsOffer`, take down "Order by ..." after the cutoff, and not advertise an offer that the cart does not give before L3-1 is live.
- A broken festival file may get no line number in its message. The file is short, and the message says what to look for.

Result: PASS
