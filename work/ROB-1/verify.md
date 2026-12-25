# ROB-1 part A: verify

Run by the lead on 25 Dec on 550b11c, with release/launch (payment links) merged in.

| Check | Result |
| --- | --- |
| Build | ok |
| check: seo, deps, pii, urls, csp, content, ui, scope | all ok |
| vitest | 4673 passed, 1 todo |
| test:uat | 88 passed, 0 failed, 12 todo (known) |

The builder broke 14 rules on purpose: 11 were caught, 2 got a new test, 1 showed a needless parameter, now removed.
No separate tester attacked this task. The security reviewer looked for ways to lose orders or keep details.

**Not checked:** anything at Google itself. The steps for the test Sheet are in handoff.md; one real restore is in the launch checklist.

Result: PASS
