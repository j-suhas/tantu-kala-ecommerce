# Handoff: WIRE-1, CI workflow and Dependabot drafts

Agent: tk-architect. Branch: `task/WIRE-1-ci-draft` (not pushed). Date: 18 Dec 2026.

Files: `work/WIRE-1/ci.yml.draft`, `work/WIRE-1/dependabot.yml.draft`, this note. Nothing under `.github/` was touched.

## What I read

`package.json` (scripts), `scripts/ci/check-deps.mjs`, `check-scope.mjs`, `check-pii.mjs`, `seo-lint.mjs` (headers and options), `scripts/check-url-registry.mjs`, `scripts/validate-content.mjs` (options), `playwright.config.mjs`, `vitest.config.mjs`, `scripts/uat/uat.mjs` (the `--ci` and `--offline` flags), `tests/uat/*.test.mjs` (they start the fake with `offline: true`), `.github/dependabot.yml`, `.github/pull_request_template.md`, `.nvmrc` (26), `GIT-STRATEGY.md` §1 and §2a (branch names), D-115.

From GitHub (`gh api`, 18 Dec): the latest action releases are checkout v7.0.1, setup-node v7.2.0 and upload-artifact v7.0.2. I also read the `action.yml` files at those tags to confirm the inputs I use exist: `fetch-depth`, `persist-credentials`, `node-version-file`, `cache`. The repo is public and its default branch is `main`.

## What each script needs

| Script | Needs | Notes |
| --- | --- | --- |
| `check:pii` | git, tracked files | No packages needed. Reports `.env.example` and `.env.production` as known files but does not fail on them |
| `check:deps <base>` | the base branch and shared history | Default base `origin/v2`; reads `git show <base>:package.json` |
| `check:scope <base>` | the base branch and shared history | Diffs `<base>...HEAD`, so it needs the merge base |
| `check:content` | the repo only | |
| `test` | `npm ci` | `vitest run`, then `node --test "tests/uat/*.test.mjs"`; the fake backend runs offline |
| `build` | `npm ci` | Writes `dist/` |
| `check:urls` | `dist/` | Exits with an error if `dist/` is missing |
| `check:seo` | `dist/` | Fails on a localhost canonical unless `--allow-local` is passed (CI does not pass it) |
| `test:e2e` | `npm ci`, Chromium | Playwright starts `uat.mjs --ci --offline` itself; no build needed |

I ran `check:pii`, `check:deps origin/release/r1`, `check:scope origin/release/r1` and `validate-content.mjs` in this worktree on Node 26.3.0: all four printed OK. Build, tests and e2e were not run here (this worktree has no `node_modules`).

## Jobs and the script behind each step

**Job `checks`** (15-minute limit). Checkout with `fetch-depth: 0` and Node from `.nvmrc`, then:

1. `npm run check:pii`
2. `npm run check:deps -- "origin/$BASE_REF"`: pull requests only
3. `npm run check:scope -- "origin/$BASE_REF"`: pull requests only, and not for Dependabot's pull requests (reason below)
4. `npm ci`
5. `npm run check:content`
6. `npm test`
7. `npm run build`
8. `npm run check:urls` (after the build)
9. `npm run check:seo` (after the build)

Steps 1 to 3 use only Node and git, so they run before the install and fail fast. `fetch-depth: 0` is there for steps 2 and 3; no other step needs history.

**Job `e2e (android-small)`** (20-minute limit, runs only after `checks` passes). Checkout (shallow), Node, `npm ci`, `npx playwright install --with-deps chromium` (the Playwright CLI from `@playwright/test`, the only command that is not a `package.json` script), `npm run test:e2e -- --project=android-small`. If a test fails, it uploads `playwright-report/` and `test-results/` for 7 days.

Checked by script: a `node -e` run with the `yaml` package (2.9.0) already in the main checkout's `node_modules` (nothing installed) parsed both drafts with no errors or warnings. It also matched every `run:` line to a `package.json` script: all match except the `npx playwright install` line above.

## Choices that need a word

- **Base branch for check:deps and check:scope:** `origin/<the PR's base branch>`, passed through an environment variable, not pasted into the command (a branch name inside `run:` is an injection risk). On a push there is no base branch, so both are skipped.
- **check:scope skipped for Dependabot:** its GitHub Actions updates edit `.github/workflows/ci.yml`, which is owner-only, so every one of them would fail. The test reads the pull request's author (`dependabot[bot]`), which a branch name cannot fake. You merge those pull requests yourself.
- **Concurrency:** a new push cancels the older run of the same branch. The event name is in the key: otherwise, with a release PR open, a push to `release/r1` would start a push run and a PR run with the same key, and one would cancel the other.
- **Permissions:** `contents: read` for the whole workflow, `persist-credentials: false` on checkout. No secrets, no deploy, no write.
- **Action versions:** pinned to the major tag (`@v7`), as the brief asks. SHA pinning is stronger. If you want it, ask the lead to read the commits the tags point to with `gh api repos/actions/<name>/commits/<tag>` on the day you add the file (full commit hashes are left out here because the personal-data check treats long hex strings as possible secrets). Checked on 18 Dec: checkout v7.0.1, setup-node v7.2.0, upload-artifact v7.0.2.
- **Cost:** the repo is public, so GitHub-hosted runner minutes are free (from GitHub's billing rules as I know them, not checked today). ₹0.

## Dependabot: what changed and why

| Setting | Old | New | Why |
| --- | --- | --- | --- |
| Ecosystems | npm only | npm and github-actions | The new workflow uses three actions; Dependabot keeps their tags current |
| `target-branch` | not set (so `main`) | `v2` | Releases merge into `v2` (GIT-STRATEGY §2a), so updates should land there, not on `main` |
| Schedule | weekly | weekly | Unchanged |
| `open-pull-requests-limit` | 5 | 3 | Fewer bot pull requests waiting between releases (D-113 closed three of them) |
| `groups` | none | minor and patch together, one group per ecosystem | One pull request a week instead of one per package; majors still come one by one |
| `ignore` majors | `astro` | `astro`, `tailwindcss`, `@astrojs/tailwind` | The plan stays on Astro 4 and Tailwind 3; `@astrojs/tailwind` 6 and Tailwind 4 belong to that move |

## What I could NOT verify

1. The workflow has never run. Nothing in it is proven on GitHub.
2. That `fetch-depth: 0` makes `origin/v2` and `origin/release/r1` exist on the runner (assumption from how checkout fetches all branches). If not, check:deps and check:scope fail loudly (`git show` or `git diff` errors); they cannot pass by mistake.
3. That Node 26 installs from `.nvmrc` through setup-node v7 on `ubuntu-latest`.
4. That `npm ci`, `npm test`, `npm run build` and the e2e project pass on Linux. I measured none of them here.
5. How long the `android-small` project takes. The 20-minute limit is a ceiling, not a timing.
6. That the CI build uses `.env.production` (tracked; I was not allowed to read it) and so gets an https canonical. If the build gives a localhost canonical, `check:seo` fails and tells you so.
7. Network: the workflow makes no calls of its own except package and browser installs. But the site's pages load Google Fonts (`src/layouts/Base.astro`), so the e2e browser will request them. No data is sent; the tests should not depend on them (assumption).
8. That the uploaded report holds only fake orders (the tests use the local fake Apps Script; not checked file by file). Anyone who can read the repo can download it for 7 days.
9. Dependabot: that it reads `target-branch` and `groups` as written (from GitHub's documented format; not run). Security updates always go to the default branch, whatever `target-branch` says (from GitHub's docs as I know them; not checked today).

## Owner steps, in order

1. On `v2`, create `.github/workflows/ci.yml` with the contents of `work/WIRE-1/ci.yml.draft`, commit and push. (Commit it straight to `v2`, not inside a release branch: otherwise check:scope fails on the release PR.)
2. Ask the lead to merge `v2` into `release/r1`, so task PRs into `release/r1` run CI too. A PR only runs the workflow if its base branch has the file.
3. On `main` (the default branch, the only place GitHub reads it), replace `.github/dependabot.yml` with `work/WIRE-1/dependabot.yml.draft`, commit and push. Then do the same on `v2` so the two copies match.
4. Open any small PR into `release/r1` and wait for both jobs to finish once. GitHub only offers a check name after it has run.
5. Settings, Branches (or Rules), for `v2` and for `release/*`: turn on "Require status checks to pass before merging" and tick **`checks`** and **`e2e (android-small)`**. Leave "Require branches to be up to date" off for now (assumption: it would make every task PR re-run after each merge into the release branch).

## Lesson for the lead

A guard check that is correct for agents can block the owner's own tools. `check:scope` says ".github is owner-only", and that is right for agents. In CI, though, it would have failed every Dependabot pull request that bumps an action, and any release PR that carried the owner's own `.github` edit. When a local rule moves into CI, ask who else opens pull requests (bots, the owner) and what the rule does to them. Then write the exception down, keyed on something that cannot be faked, here the PR's author.
