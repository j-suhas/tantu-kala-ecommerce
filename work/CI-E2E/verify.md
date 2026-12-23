# Verify: CI-E2E (23 Dec 2026)

| Check | Result | Run by |
| --- | --- | --- |
| `npm run build`, all 8 `check:*` | exit 0 | lead, with `release/launch` merged in |
| `npx vitest run` | 733 passed, 2 skipped (wait for F-5) | lead |
| `npm run test:uat` | 72 pass, 0 fail, 10 todo | lead |
| CI list, `CI=1`, 4 workers, laptop shared with two other agents | 15.1 minutes: 646 tests, 517 as expected, 2 unexpected, 127 skipped | builder, on d6a5156 before the merge |
| Each new guard fails without its fix | seen for each one | builder |

The 2 unexpected are `F3-DEV-2` and `F3-DEV-3` on the iPhone profile: WebKit on Windows does not move to links with Tab. They passed on GitHub's Linux machine on 23 Dec (run 51337980211) before this change.

**Merge condition:** the first CI run of this pull request finishes inside 20 minutes and shows both passing. If not, this result is void.

The full list (1204 tests, four profiles) stays for the release pass. No tester team: only test tools change, no page, script or server code of the shop.

Not verified: a real phone with `uat:phone`; F-5's browser specs with this set-up (not merged yet).

Result: PASS
