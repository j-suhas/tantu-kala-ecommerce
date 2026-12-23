# Verify: CTR-1 (23 Dec 2026)

Run by the lead on `task/CTR-1-contracts` after fix round 3.

| Check | Result |
| --- | --- |
| `npm run build` | exit 0 |
| `npx vitest run` | 733 passed, 2 skipped (they need the F-5 engine), with `release/launch` merged in; 308 of them are the contract tests |
| `npm run test:uat` | 56 pass, 0 fail, 10 todo |
| All 8 `check:*` | exit 0 |

Reported by the builder, not rerun: all contract tests, with the 2 that wait, pass with the F-5 engine in a scratch copy; a personal field added to an example and to `contract.json` turns 17 tests red; a changed number in LLD-06 turns the comparison red.

No browser run and no brutal-test team: no page, script or server code changes, only types, documents, examples and tests. The server and the client get all five testers when they are built (F-6, L3-2, API-1).

Not verified: nothing ran on Google (limits, `CacheService`, `onEdit`, how Sheets stores "1/2"). F-6 measures these on the test Sheet.

Result: PASS
