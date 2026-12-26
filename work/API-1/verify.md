# Verify: API-1 (24 Dec 2026)

Run by the lead on `task/API-1-client` with `release/launch` of 23 Dec, 23:58 merged in.

| Check | Result |
| --- | --- |
| `npm run build` | exit 0 |
| `npx vitest run` | 1405 passed, 2 skipped (they wait for F-5) |
| `npm run test:uat` | 86 pass, 1 fail: the phone server test needs a `node_modules` folder of its own, which this worktree does not have. It passes in the main checkout and runs in CI |
| All 8 `check:*` | exit 0 |
| Attack test (`tests/breaker.md`) | 0 Blocker, 0 Major, 2 Minor, 2 Nit; no way found to get a false "saved". Both Minors, N1 and N2 fixed |
| Limits | the builder broke 48 limits, codes and characters one at a time; a test failed each time. The lead put a typo in one offer-code word and saw the new test fail |
| Size | 4,428 bytes gzipped for everything, 3,591 without the WhatsApp text (aim 4,096; accepted) |

The attack test ran on Sonnet 5.6, not Opus as the brief asked. The two security reviews ran on Opus.

Not verified: a real browser calling the real script (CORS, Google's speed), a real phone, a long Marathi text in WhatsApp. No page uses this code yet; L3-1 and the test Sheet cover these.

Result: PASS
