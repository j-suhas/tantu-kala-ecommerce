# Verify: F-4 shared header, menu and footer (18 Dec 2026)

Tier (D-112): page and UI task, two testers: device and look (reports `work/F-4/tests/device.md` and `look.md`).

Round 1 found: device 0 Blocker, 1 Major, 7 Minor, 1 Nit; look 0 Blocker, 1 Major, 3 Minor, 3 Nit. The two Majors are the same fault: the footer link focus ring was ivory on the new sand footer (1.17:1).

Fix round 1 (lead): footer links use the normal umber focus ring (the dark-fill rule now covers only the promo bar, `.on-dark` and the maroon and saffron fills); the footer grid is one column below about 380 px so the e-mail is not split; the type-scale tokens are in rem so the logo, Menu button and footer follow the browser text size.

Run after the fix (all on `task/F-4-lead`):
- The five tester tests that failed now pass on `android-small` (F4-DEV-1, F4-DEV-2, F4-LOOK-1, F4-LOOK-2, F4-LOOK-3); F4-DEV-1 and F4-DEV-2 also pass on `desktop`.
- Earlier F-3 tests (f3-device, f3-look) and `core-order` on `android-small`: 11 passed.
- `npm test`: 355 unit tests pass; UAT 39 pass, 0 fail, 2 todo. Build: 32 pages. seo-lint: 0 errors, 1 old warning. check-pii OK.

Carried, not fixed in F-4 (all Minor or Nit):
- At 200% browser zoom on a 360 px phone the header wraps to two rows (113 px) and the skip link leaves the title 9 px under it: `scroll-margin-top` stays at 64 px.
- A damaged stored cart can show a negative or fractional item count in the badge; the fault is in `src/lib/cart.ts`, so it goes to CART-R.
- `StoreLayout` and `Breadcrumbs` are not on any page yet, so the breadcrumb was tested on a replica; the page tasks use them and re-test.
- Header and footer stretch edge to edge at 1366 px instead of the page column; the logo is 18 px (the pattern says 21); no hover state. Offline cold reload shows the browser error page (no service worker; site design).
- Not covered: a real phone, a screen reader, WebKit with the Tab key (Playwright limitation), the full four-project suite.

Result: PASS
