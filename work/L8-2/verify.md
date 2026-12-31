# Verify: L8-2 (24 Dec 2026)

Run by the lead on `task/L8-2-policies` with `release/launch` of 23 Dec, 23:55 merged in.

| Check | Result |
| --- | --- |
| `npm run build` | exit 0 |
| `npx vitest run` | 795 passed, 2 skipped (they wait for F-5) |
| `npm run test:uat` | 72 pass, 0 fail |
| All 8 `check:*` | exit 0. `check:seo` now also runs the policy page tests, after the build |
| Browser: `l8-2-*` and `l1-1b-shop` on android-small, iphone, desktop | 176 passed, 13 skipped by design |
| Older specs `l8-1-pages`, `r1-parity`, `r1-verfix-ui` on the same three | passed; PAR-1 on iPhone timed out once under load and passed alone |
| Notes off and all values empty; every value set to `O'Neil & "Sample" <b>x</b>` | 23 of 23 page tests pass both times, no note left, nothing unescaped (trial builds, undone) |
| Look test (`tests/look.md`) | 0 Blocker, 0 Major, 1 Minor (fixed), 3 Nit: heading sizes follow the design system; two gaps are 24 px instead of 12, kept; the exception in Terms is now named |
| Device test (`tests/device.md`) | 0 Blocker, 0 Major, 1 Minor (fixed: the chosen page in forced colours), 1 Nit: pale when printed without backgrounds, kept |

The screenshots were taken before the last three small fixes (box ends, forced colours, "The exception:").

Not verified: real phones, in-app browsers, a real screen reader. The release pass covers them.

Condition for the release: the privacy page promises deletion on request, also in order emails, and backups that clear within 8 weeks. ROB-1 builds both.

Result: PASS
