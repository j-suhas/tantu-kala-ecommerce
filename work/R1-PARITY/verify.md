# Verify R1-PARITY (23 Dec 2026)

The nine points of the 22 Dec review of PR #79, plus the AI-tells pass. Run by the lead; no five-tester pass (ruling: layout and wording fixes, and the whole browser suite ran on four devices).

| Check | Result |
| --- | --- |
| Build | 40 pages |
| Unit tests | 388 passed |
| `test:uat` | 48 passed, 0 failed, 10 todo (Apps Script, R3); run before the last small commit |
| check: seo, urls, pii, deps, content, csp, scope | all exit 0; seo has 1 old title-length warning |
| Browser, android-small, full | 262 passed, 24 skipped, 1 failed (old footer test, see below) |
| Browser, desktop, full | 175 passed, 111 skipped, 1 failed (same test) |
| Browser, android, full | 187 passed, 112 skipped, 0 failed |
| Browser, iphone, full | 178 passed, 117 skipped, 4 failed (known, see below) |
| Security headers on a production build | 4 passed |
| Several-photo gallery proof | 7 of 7, screenshot `gallery-three-photos-390.jpg` |

- **Order of runs.** android-small and desktop ran on commit c82b7c0. The later commit 3d9a9db changed the marker switch, the `size` check and tests. The changed specs were rerun on both: 38 passed, 0 failed each. android and iphone ran in full on 3d9a9db.
- **Footer test.** It looked for a footer link called "Shop"; the link is now "All pieces" and opens the same page. Test updated, passes.
- **iPhone, 4 failures.** The same four listed in `work/VER-1/verify.md` on 21 Dec: both font files download twice (199 KB, planned for R2), and three tests that press Tab to reach a link, which this test browser does not do by default. Not checked on a real iPhone.
- **Expected failures.** Some tests are marked as known open Minors. They count as passed while the Minor is open.
- **Not measured.** The new page look on a real phone; that is the owner's test.

Result: PASS
