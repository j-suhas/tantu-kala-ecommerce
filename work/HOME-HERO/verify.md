# Verify: HOME-HERO

By the lead, 29 Dec 2026, on `task/HOME-HERO-scene` at fa609a9.

| Check | Result |
| --- | --- |
| `npm run build` | pass |
| `npx vitest run` | 5362 passed, 1 todo |
| `npm run test:uat` | 49 passed |
| `check:seo deps pii urls csp content ui scope` | all pass |
| `e2e/home-hero.spec.mjs` on small Android, iPhone (WebKit) and desktop | 81 passed |
| `e2e/l8-1-pages.spec.mjs`, small Android (at e286441) | passed |
| Page beside the mockup at 320, 390, 768, 1024, 1440, 1920, 2560 px | same boxes; the button is 1 px off at 320 and 390 |
| Contrast on the real pixels, worst spot | 5.94 at 1024, 6.16 at 1440, 6.13 at 1920, 6.19 at 2560 |
| Lighthouse 13.9.1, mobile, local built site, three runs (at 4f3eea0) | performance 99, 100, 98; accessibility 100; largest paint 1.8 to 1.9 s; layout shift 0 |
| Phone files | one request, the phone crop: 30, 76 or 92 KB by screen density |

## Testers

- tk-test-look: no Blocker or High. Two Medium (the tool had no upper width, the guide gave no safe area) and three guide points, all fixed.
- tk-test-device: no Blocker, High or Medium. Four Minor, all from the approved layout, left as they are:
  1. Wider than about 2590 px the balls are cut at the top and bottom (132 and 113 px at 3440).
  2. A phone held sideways (844 x 390) shows only the photo first; the button is below the fold.
  3. Photo missing and text at 200% at 1024 px: the headline prints over the alt text.
  4. Text at 200%, 1024 to 1280 px: the right side of the photo is cropped. The text stays clear of the yarn.

Not run: real phones, real Safari, in-app browsers, the whole browser suite (GitHub runs it).

Result: PASS
