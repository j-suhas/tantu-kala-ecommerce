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

# Part B: festival pages, header line, offer bar, home tiles

Checked by the lead, 24 Dec 2026, with `release/launch` (F-6, L3-1 part A, CONTENT-FW) merged in.

| Check | Result |
| --- | --- |
| `npm run build` | pass |
| `npx vitest run` | 3055 passed, 1 todo |
| `npm run test:uat` | 88 pass, 0 fail |
| `check:seo deps pii urls csp content ui scope` | all pass |
| Festival browser spec on desktop, iPhone and small Android, final version | 57 passed (19 on each) |
| Whole browser suite on small Android, before the fix round (device tester) | 343 passed, 30 skipped, 0 failed |
| Festival, home and pages specs after the fix round (builder) | festival 19 of 19 on small Android and iPhone; the other three 46 passed, 2 skipped on both |

GitHub's first browser run failed two festival tests on desktop: a missing space in "11:59 pm(India time)", a real flaw on wide screens. The lead had run only small Android on the final version. Fixed in 331b215.

## Testers

| Tester | Found | Now |
| --- | --- | --- |
| tk-test-device | 1 Major, 2 Minor, 3 Nit | Major and Minors fixed, one Nit fixed, two accepted |
| tk-test-look | 1 Major (the same one), 5 Minor, 4 Nit | Major and four Minors fixed; the height of the header lines accepted; Nits fixed except the offer words, which come with L3-1 |

The Major: a festival whose occasion has no piece on sale counted down over "Showing 0 pieces". Now nothing of it shows, and the content check says why.

## Known and accepted

- A page that is not published again keeps the heading of the day it was built. PB-1 publishes daily.
- Without script the header line can stay after the cutoff until the next publish.
- Real phones, Samsung Internet and in-app browsers were not used. NFR-PASS covers them.
- Three browser specs (`l8-1-pages`, `r1-pages-look`, `r1-verfix-ui`) may still lean on today's products in places.

Result: PASS
