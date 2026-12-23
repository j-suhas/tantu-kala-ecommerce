---
name: decision-log
description: 'Use whenever the owner decides something, approves a proposal, or answers an open question. Records it once in docs/v2/DECISIONS-LOG.md with an ID, the owner''s words, date and what it affects; supersedes old entries instead of editing them; runs decision-check. Lead only (Tantu Kala: next free ID after the last row; on merge conflicts keep both rows and renumber the newer).'
---

# Decision log (lead)

Agents propose; the owner decides; this file remembers. A decision that isn't logged didn't happen.

1. **Is it a decision?** The owner chose, approved, or stated a fact we'll rely on. Your own
   small choices are *rulings* (`work/<task>/rulings.md`), not decisions.
2. **One row**, next free ID (`D-<n>`):
   `| D-<n> | **<short title>** (<owner>, <date>[, how: chat/voice/ticket]): <what was decided, in his terms> | D | <date> | <what it affects: files, tasks> |`
   Quote the owner's words when they are short. Never upgrade "maybe" into "decided".
3. **Changes:** never rewrite an old row's meaning. Add a new row "amends D-x" or "supersedes D-x",
   and strike the old title (`~~title~~ — superseded by D-y`).
4. **Close the loop:** the matching row in `docs/v2/product/OWNER-INPUTS.md` moves to "Recently answered";
   tasks it unblocks get a comment.
5. **Check:** `node .claude/scripts/decision-check.mjs --register docs/v2/DECISIONS-LOG.md:D` → 0
   problems (catches duplicate and unknown IDs). On merge conflicts in the log keep both rows and
   renumber the newer one.
