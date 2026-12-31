# PB-2: verify

Code at 36e85d0, full run by the builder on 25 Dec, about 04:33. After it only LLD-06 changed (21f69b1); the lead ran `check:pii`, `check:content` and `tests/gs` once more on that.

| Check | Result |
| --- | --- |
| `npm run build` | ok |
| `npx vitest run` | 4302 passed, 0 failed, 0 skipped, 1 todo |
| `npm run test:uat`, alone | 88 passed, 0 failed, 12 todo (known findings of the old cart) |
| all eight `check:*` | ok |

- Broken on purpose: 37 rules over three rounds; every one that no test noticed got a test (the last five of those tests were not tried against the broken code again).
- Followed to the end with the real build step: publish, a changed row, the stop, repair with Publish.
- Live build without the Sheet or without its token: stops when the live site has settings from the Sheet. The live site answers 404 for `/build.json` today (measured 04:20), so a first build goes on.
- No separate tester ran: fault tests of the builder, the security review with a second look and the code review stand in. The release pass tests it again.

Not checked: anything at Google or Cloudflare, the real build time, the menu on a phone. Steps: `handoff.md`.

Result: PASS
