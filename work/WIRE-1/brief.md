# Task brief: WIRE-1, draft the CI workflow and the Dependabot change

- Requirement IDs: NFR (quality gates run on every pull request); decisions D-109, D-113, D-115 (Node 26 LTS), D-111
- Role: architect (tk-architect)   Release: R1   Risk: low (drafts only; the owner adds the files)   Size: S
- Branch: `task/WIRE-1-ci-draft` (created by the lead; run only `git switch task/WIRE-1-ci-draft`)
- Files to create: `work/WIRE-1/ci.yml.draft`, `work/WIRE-1/dependabot.yml.draft`, `work/WIRE-1/handoff.md`
- Files NOT to touch: everything else. `.github/` is owner-only (the hook blocks it): the owner copies the drafts there.
- Read: `package.json` (scripts), `scripts/ci/*.mjs` (what each check does), `playwright.config.mjs`, `.github/dependabot.yml` (current), `.github/pull_request_template.md`, `.nvmrc`, `docs/v2/process/GIT-STRATEGY.md` (branch names), `work/release-r1/` is not needed.

## What to deliver

1. `ci.yml.draft`: one GitHub Actions workflow for pull requests into `release/**` and `v2` (and pushes to those branches): checkout, Node from `.nvmrc`, `npm ci`, then `npm run build`, `npm test` (Vitest + the Node UAT tests), `npm run check:content`, `check:urls`, `check:seo` (needs a build first), `check:pii`, `check:deps` (compare to the base branch, see how the script takes its base argument), `check:scope`. Playwright end-to-end tests as a second job on one project only (`android-small`) with browsers installed through `npx playwright install --with-deps chromium`, with a time limit (the full four-project suite takes over 15 minutes and is run locally by testers). Actions pinned by commit SHA is NOT possible to verify from here: use version tags and say so. Least permissions (`contents: read`), a concurrency group that cancels older runs of the same branch, `timeout-minutes` on every job. No secrets, no deploy step, no network call except package installs. Note which checks need `fetch-depth: 0`.
2. `dependabot.yml.draft`: keep npm and GitHub Actions updates, weekly, grouped minor and patch updates, ignore semver-major updates for `tailwindcss`, `@astrojs/tailwind` and `astro` (the plan stays on Astro 4 and Tailwind 3), `open-pull-requests-limit` 3, target branch `v2`. Explain in `handoff.md` why each setting.
3. `handoff.md`: what you read, what each job does, which local script it maps to, what you could NOT verify (the workflow has never run), the exact owner steps (create the file at `.github/workflows/ci.yml`, replace `.github/dependabot.yml`, then set "Require status checks" in the repo settings and which check names to tick), and "Lesson for the lead".

## Rules

- No new dependency. Report only what you read. Mark every assumption.
- Human-readable comments in the YAML in plain words.
- If a hook blocks you, stop and quote it.

## Acceptance criteria

- [ ] Both drafts parse as YAML (`node -e` with a YAML check is not available: say how you checked, or say you could only read it by eye).
- [ ] Every job's command exists in `package.json` (list the mapping).
- [ ] No secret, no token, no write permission, no deploy.
- [ ] `handoff.md` has the owner steps in order and the unverified list.
