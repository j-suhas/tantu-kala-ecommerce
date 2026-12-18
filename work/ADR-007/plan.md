# Plan: ADR-007, Preact for the interactive islands

Brief: `work/ADR-007/brief.md` (read it first; it is the spec)   Agent: tk-architect
Model: default   Branch: `task/ADR-007-preact` (created by the lead; run only `git switch task/ADR-007-preact`)   Do not push, do not open a PR.

Approved: lead, 18 Dec 2026. The owner approved Preact in D-111 the same day.

Stop line: the ADR and the handoff written, linted and committed on the task branch.

## Step 1: read and measure
Read the brief's files. Run the `npm view` commands. Verify: write down the Astro version in `package.json` and the `@astrojs/preact` version whose peer range includes it.

## Step 2: write the ADR
`docs/v2/architecture/adr/ADR-007-preact-islands.md` in the ADR-006 format. Verify: every number in it has its source named.

## Step 3: handoff and checks
`work/ADR-007/handoff.md`, then `node .claude/scripts/prose-lint.mjs` on both files. Verify: 0 errors.

## Step 4: finish
`git add docs/v2/architecture/adr work/ADR-007`, commit with a `docs(ADR-007): ...` message. Hand back in 5 lines.
