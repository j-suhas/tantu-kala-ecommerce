# MIG-1 and ROB-1 part A, joined: verify

Run by the lead on 25 Dec on f03407b (fix round 2 of both, release/launch merged in).

| Check | Result |
| --- | --- |
| Build; check: seo, deps, pii, urls, csp, content, ui, scope | all ok |
| vitest | 4930 passed, 1 failed, 1 todo. The failure is a time limit in `l3-1-a-break` (1.19 s, limit 1 s) while another full run used the computer; not part of this change. Alone: 164 of 164 pass |
| test:uat | 88 passed, 0 failed, 12 todo (known) |

**Attack test (tk-test-data), before fix round 2:** a story of 70 days with 160 orders. Sheet and the tester's own record agree: 160 orders, ₹73,909, 310 lines, 52 customers. Every cell of a backup was compared with a separate reader. A stop around each Drive call left a good copy. Two Majors in Erase, repaired; the tests stay in the suite. The builder then broke 13 rules on purpose, all were caught.

**Not checked:** nothing has run at Google: permissions, time limits, opening the backup in Sheets, "Copy to", large Sheets. Steps for the test Sheet: both `handoff.md` files. One restore and one trial move come before the live Sheet (launch checklist).

Result: PASS
