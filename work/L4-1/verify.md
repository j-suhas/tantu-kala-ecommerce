# L4-1 part B: verify

Commit 2fce6d9 (with `release/launch` of 25 Dec, 00:54 merged in). Run by the lead on 25 Dec, 00:58 to 01:06.

| Check | Result |
| --- | --- |
| `npm run build` | ok |
| `npx vitest run` | 3905 passed, 0 failed, 1 todo |
| `npm run test:uat`, alone | 88 passed, 0 failed, 12 todo (known findings of the old cart) |
| `check:seo`, `deps`, `pii`, `urls`, `csp`, `content`, `ui`, `scope` | ok |

- The two tests for the reviewer's points 3 and 4 fail without the repairs (tried) and pass with them.
- The builder broke 14 safeguards on purpose; four had no test and got one.
- Attack part: 30 copies of one photo at the same moment make one file; a fault or a second copy at every Google call; 500 requests and 200 photos in a day.
- No separate tester ran for part B: the builder's fault tests, the security review with a second look and the code review stand in for them. The release pass tests it again.

Not checked: anything at Google (permission, Drive search, time for a large photo) and a photo from a real iPhone. Steps: `handoff-b.md`.

Result: PASS
