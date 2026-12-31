# SEC-REL: verify

What: every threat R-01 to R-66 compared with the code and its tests, SECURITY.md and the launch checklist brought in line, scans over every source file, the analytics host in the policy, an unused block removed.

| Check | Result |
| --- | --- |
| Build, 8 `check:*`, vitest, `test:uat` | see the last lines of this file |
| New scans | red when tried on a form without `method`, a second `set:html` (by hand) |
| `npm audit --omit=dev`, 26 Dec | the same 26 packages as reviewed in `work/DEP-1/handoff.md`, all tools of the build |

Not checked: a real Cloudflare preview, Google, a phone. They are owner steps in the checklist.

By the lead on 26 Dec, on the branch with L3-3 part B and the old order path taken out: build ok, all 8 `check:*` ok, vitest 5203 passed and 1 todo, `test:uat` 48 passed. A page with a bad form and raw HTML turned both scans red, then it was deleted. The design repairs (DES-REL) are in the same pull request: 43 browser tests of the shop and festival pages pass on android-small, 15 tests of the built pages. The complete browser suite runs at GitHub before the merge.

Result: PASS
