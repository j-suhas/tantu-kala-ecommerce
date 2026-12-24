# Review: F-6

| Who | Commit | Result |
| --- | --- | --- |
| tk-security (Opus) | ea6c6d6 | Changes needed: 1 Major (reads before the lock), 5 Minor, 2 Nit. No way found to save a wrong total, to see another customer's data or to reach an owner function from the web |
| tk-reviewer (Opus) | 31bdacc | Approve: no Blocker, no Major, 6 Minor, 3 Nit. This review also covered the fixes of the security findings |

All Minor findings were fixed in two rounds, except the time inside the lock for an order with 25 lines, which step 21 or 22 measures at Google.

After the last review came small changes that only the lead has read: the points of the review itself (ad0640a), the design documents (9d68007) and the lead's own fixes from the data test (`v1TabName_`, `looksPersonal_`, README). The final review of the release looks at them again.

Threats: R-02, R-11, R-12, R-13, R-14, R-15, R-16, R-17, R-19, R-41, R-42, R-44 closed in code; R-31 and R-32 wait for Google; R-10 partly; R-27 open for v1 until L3-3; R-59 open until the switch; R-18 comes with L3-2.

Verdict: approve
