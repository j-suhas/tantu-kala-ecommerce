# Plan: DEP-1 — sharp and sitemap bumps
Brief: `work/DEP-1/brief.md`   Agent: tk-data   Model: default

## Step 1 — edit the two versions
Files: `package.json`, `package-lock.json`
Change: write the exact versions in `package.json` with the Edit tool, then run a plain `npm install` (no package name) to refresh the lockfile. The hook blocks `npm install <name>`; that is intended.
Verify: `npm ls sharp @astrojs/sitemap`; `git diff --stat`

## Step 2 — prove nothing changed
Verify: every line in the brief's acceptance list, real output in `work/DEP-1/handoff.md`.

Approved: lead, 23 Dec 2026
