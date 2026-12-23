# Verify: F-5 (23 Dec 2026)

Run by the lead on `task/F-5-pricing-engine` at d5bbe8e: fix round 2, the reworked browser tests and the current `release/launch` together.

| Check | Result |
| --- | --- |
| `npm run build` | exit 0 |
| `npx vitest run` | 597 passed, 29 files |
| `npm run test:uat` | 57 pass, 0 fail, 12 todo |
| All 8 `check:*` | exit 0 |
| Browser: `f5-data`, `f5-journey`, `f5-breaker-wild`, `core-order` on android-small, iphone, desktop | 36 passed, 6 skipped on purpose (android-small only), 0 failed |
| `dist/` against `release/launch` | every HTML page the same apart from generated IDs and file hashes; one script file differs |

Of the 36, three are one expected failure on each device: `Code.gs` still has the old rounding. F-6 fixes it and removes the mark.

## Testers

| Tester | Result | Report |
| --- | --- | --- |
| Breaker | 0 Blocker, 4 Major, 3 Minor, 1 Nit | `tests/breaker.md` |
| Data | 0 Blocker, 0 Major, 2 Minor, 2 Nit | `tests/data.md` |
| Journey, device and look in one | 0 Blocker, 0 Major, 4 Minor | `tests/journey.md` |

Majors: three fixed in round 1. The fourth, rounding in `Code.gs`, goes to F-6; until then no product on sale is affected, and a unit test turns red if one is.
J1 (a mistyped discount reached the pay screen at ₹0) is fixed in round 2.
J4 (at 200% text the delivery line runs off a phone screen) is older than F-5 and shows only when delivery is charged. It goes to L3-1, which rebuilds the bag page and must fix it before delivery is ₹89.

Not covered: the older browser tests on this exact version (they passed on android-small before round 2, and the pages have not changed), real phones and UPI apps.

Result: PASS

## Again with tonight's merges, 23 Dec (lead)

`release/launch` with CTR-1, R2-HARDEN, CI-E2E and SEO-F merged in: build and every `check:*` exit 0, all unit tests pass with none skipped (the two contract tests that waited for this engine now run), 73 order tests pass. One test of R2-HARDEN expected the old wording of the "price of 0" message; it now expects the clearer one.

Result: PASS
