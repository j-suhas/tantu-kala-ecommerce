# Plan: WIRE-1, CI workflow and Dependabot drafts

Brief: `work/WIRE-1/brief.md` (the spec)   Agent: tk-architect   Branch: `task/WIRE-1-ci-draft`   Do not push.

Approved: lead, 18 Dec 2026. Drafts only; nothing is added under `.github/` by the agent.

Stop line: two draft files and `handoff.md` written and committed on the task branch.

## Step 1: read
The brief's read list. Verify: write the list of scripts and what each needs (build first, git history, browsers).

## Step 2: write `ci.yml.draft`
Verify: every `run:` line is a script in `package.json`.

## Step 3: write `dependabot.yml.draft`
Verify: compare with the current file; list what changed.

## Step 4: handoff and commit
`work/WIRE-1/handoff.md`, prose-lint on it, `git add work/WIRE-1` and a `chore(WIRE-1): ...` commit (plain message).
