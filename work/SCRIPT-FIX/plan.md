# Plan: SCRIPT-FIX

Approved: lead, 31 Dec 2026, inside the night work Suhas asked for (fix every functional issue; D-144).

1. Fresh attack on the script (brief, last section). Write `work/SCRIPT-FIX/findings.md`: number, level, steps, seen, expected, proof. Commit.
2. For each fault (known and new): a failing test first, then the smallest repair. One commit for each group.
3. No change to the names or order of Sheet columns, to the documents between site and script, or to the text of the README beyond what changed.
4. Checks: `npm test`, `npm run test:uat`, all `check:*`.
5. `work/SCRIPT-FIX/handoff.md`: what changed, what was found and not repaired and why, what must be tried once at Google. Commit, do not push.
