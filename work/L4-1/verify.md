# L4-1 part A: verify

Commit 7f586dc, with `release/launch` of 25 Dec, 05:56 (publishing, order status lookup) merged in. Run by the lead on 25 Dec, 06:06 to 06:12.

| Check | Result |
| --- | --- |
| `npm run build` | ok |
| `npx vitest run` | 4420 passed, 0 failed, 1 todo |
| `npm run test:uat`, alone | 88 passed, 0 failed, 12 todo (known findings of the old cart) |
| all eight `check:*` | ok |
| Pages with the switch off, against L5-1's build of the same release | no difference shown |
| Browser tests with the page open (builder, 26a9db1: android-small, iphone, desktop) | both suites pass, counting repeats |

- tk-test-breaker: 1 Major, 9 Minor, 2 Nit (`tests/breaker.md`). tk-test-device, also for the look: 1 Major, 6 Minor, 7 Nit (`tests/device.md`). All repaired, except: a 108 MP photo freezes a slow phone for up to 11 seconds, now with a sign of work first.
- The speed test with a 12 MP photo takes 2.2 s alone (9 of 9) and up to 3.2 s beside other tests; the limit is 3 s.
- The script is 19,418 bytes, over the 15 KB target. Accepted; for NFR-PASS.

Not checked: real phones and keyboards, screen readers, real HEIC photos, in-app browsers, the real script.

Result: PASS

---

# L4-1 part B: verify

Commit 374cccd: only the script half; the page half comes with part A. `release/launch` of 25 Dec, 00:54 is merged in. Run by the lead on 25 Dec, 01:09 to 01:16. The same tests with the page half (2fce6d9): 3905 passed, 88 passed, all checks ok.

| Check | Result |
| --- | --- |
| `npm run build` | ok |
| `npx vitest run` | 3874 passed, 0 failed, 1 todo |
| `npm run test:uat`, alone | 88 passed, 0 failed, 12 todo (known findings of the old cart) |
| `check:seo`, `deps`, `pii`, `urls`, `csp`, `content`, `ui`, `scope` | ok |

- The two tests for the reviewer's points 3 and 4 fail without the repairs (tried) and pass with them.
- The builder broke 14 safeguards on purpose; four had no test and got one.
- Attack part: 30 copies of one photo at the same moment make one file; a fault or a second copy at every Google call; 500 requests and 200 photos in a day.
- No separate tester ran for part B: the builder's fault tests, the security review with a second look and the code review stand in for them. The release pass tests it again.

Not checked: anything at Google (permission, Drive search, time for a large photo) and a photo from a real iPhone. Steps: `handoff-b.md`.

Result: PASS
