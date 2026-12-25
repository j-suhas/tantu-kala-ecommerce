# L4-2, bulk and corporate requests: verify

By the lead on a99b49e (fix round 1, release/launch with the order status page merged in), 25 Dec.

| Check | Result |
| --- | --- |
| Build; check: seo, deps, pii, urls, csp, content, ui, scope | all ok |
| vitest | 4783 passed, 1 todo |
| test:uat | 88 passed, 0 failed, 12 todo (known) |

**By the builder, on f2f2891, before that merge:** browser tests of the custom page 71 Android, 71 desktop, 70 iPhone + 1 skipped; bulk page 49 + 1 skipped on each device; device tests 5 Android, 4 + 1 skipped on desktop and iPhone. Not repeated after the merge.

**Device test (tk-test-device):** no Blocker or Major; its findings are repaired (`tests/device.md`).

**Not checked:** a real phone, the real order script, and the page that the browser keeps for Back (the skipped test: Chromium did not keep the bulk page this time, cause unknown). The page is closed, so nothing of it is in the build.

Result: PASS
