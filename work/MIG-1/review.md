# MIG-1 and ROB-1 part A, joined: review

**tk-security (Opus), 25 Dec, each task by itself, by reading only.** ROB-1 A: 3 Major, 5 Minor, 1 Nit (`work/ROB-1/review.md`). MIG-1: 3 Major, 5 Minor, 2 Nit. MIG-1's Majors: "Finished, the same" could not say no; an old order paid in the old Sheet stayed unseen; pasted into the old Sheet by mistake, the set-up gave dangerous advice. All repaired in fix round 1.

**Attack test of both together (tk-test-data):** 2 Major, both where Erase meets old orders. A customer erased before the old orders came in was back afterwards, and nothing said that the old Sheet keeps the details. Repaired in fix round 2, with six smaller points. Its tests are part of the suite now.

**Second look at round 2:** the lead read the whole change in `Erase.gs`, `Backup.gs` and `Migrate.gs`. No reviewer looked at it again; the final review of the release covers these files.

Rulings confirmed: MIG-1 1 to 25, ROB-1 1 to 25.

**Accepted**
- After 55 days without any backup, the first night that works copies the Sheet as it is and removes the older copy, even if the Sheet is damaged. The morning email warns every day from the 9th day on.
- The privacy page promises 8 weeks without "as long as the backup works".
- Old rows go in by position, 50 at a time: a row typed by hand at that moment can be overwritten. The window asks not to work in the Sheet meanwhile.
- Emptied names in Orders are not reported, because Erase empties names too.

**Threats:** R-39, R-57 closed in code. R-32, R-45 closed in code. R-58 open until one backup was restored on the test copy. R-59: this half closed, the rest is the order of steps in the launch checklist.

**Later:** about ten older tests compare dates in a way that is weaker than it looks (one empty comparison was found and repaired).

**SECURITY.md at SEC-REL.** T5: "A tab copied from the old Sheet can hold live formulas: the script reads values only and writes them as text; the copy is deleted after use." T13: "Old orders are recognised by reference, time and total, so a repeated run adds only what is missing; rows left out are named by number." The two of ROB-1 stand in its own review.

Verdict: approve
