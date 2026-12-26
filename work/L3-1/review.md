# Review: L3-1 part A

| Who | Commit | Result |
| --- | --- | --- |
| tk-reviewer (Opus) | 8f27902 | Changes needed: 2 Major (an unpaid order hidden behind the bag; details that come back through the Back button), 3 Minor, 1 Nit |
| tk-security (Opus) | 2609898 | Approve: 0 Blocker, 0 Major, 3 Minor, 3 Nit. All six points of the code review are gone |

Three fix rounds. The third (e9b2d7e) closed the Minor points of the security review; the lead read it, no reviewer did. Part B gets its own review and security review, which use this code.

Threats, for the logic only: R-10, R-12, R-15, R-16, R-26, R-27 and R-34 closed; R-24, R-25 and R-05 open for part B and L3-3.

## Part B, the checkout page

| Who | Commit | Result |
| --- | --- | --- |
| tk-security (Opus) | 523f4bb | Changes needed: 1 Major (an order of another tab shown as her own) and 4 smaller |
| tk-reviewer (Opus) | 523f4bb | Changes needed: 2 Major (a cleared code blocks the order; privacy text not true) and 5 smaller |
| tk-security, second look | ce1c358 | Approve while the switch says `'old'`. S1 to S5 closed. Two points are required in L3-3: the screen after a reload with another tab's order, and an open order screen that changes to another order |
| tk-reviewer, second look | ce1c358 | Approve. C1 to C7 closed; 1 Minor and 2 Nit, repaired in dd518be by the lead |

Rulings 63 to 70 confirmed by the lead. Both L3-3 points stand in the brief of L3-3, with a test each.

Verdict: approve
