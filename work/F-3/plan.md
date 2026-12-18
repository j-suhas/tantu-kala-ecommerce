# Plan: F-3, tokens, self-hosted fonts, base layout

Brief: `work/F-3/brief.md` (read it first; it is the spec)   Agent: tk-frontend
Model: default   Branch: `task/F-3-tokens-fonts` (created by the lead; run only `git switch task/F-3-tokens-fonts`)   Do not push, do not open a PR.

Approval line: the lead adds it after the owner confirms the sprint plan (18 Dec). Until it is there, no code edit is allowed by the gate hook.

Stop line: all files in the brief written, checks run, `work/F-3/handoff.md` written, everything committed on the task branch.

## Step 1: read
The brief, `docs/truth/DESIGN.md`, the `:root` block and type rules of `docs/design/mockups/patterns.html`, `tailwind.config.mjs`, `src/styles/global.css`, `src/layouts/Base.astro`, `public/_headers`. Verify: list the V1 colour names in use and where (Grep), and say which token each should map to.

## Step 2: tokens and the type-scale ruling
Write `src/styles/tokens.css` and `work/F-3/rulings.md` (type scale, alias map). Verify: every token in the brief exists; every colour pair used for small text meets the D-89 contrast numbers (quote them).

## Step 3: fonts
Write `src/styles/fonts.css`. Verify: `npm run build`, then list `dist` for the four font files and Grep `dist` for `fonts.g` (no match).

## Step 4: Tailwind aliases and global.css
Point the theme at tokens, keep V1 names as aliases, import tokens and fonts in `global.css`. Verify: `npm run build` passes and a Grep over `src` for each V1 colour name still finds only names defined in the config.

## Step 5: layout and CSP
Write `BaseLayout.astro`, make `Base.astro` a thin wrapper, edit `public/_headers`. Verify: `npm run build`; open `dist/index.html` and confirm the two preloads, the skip link and no Google host.

## Step 6: checks
Run `npm test`, `npm run test:uat`, `node scripts/ci/seo-lint.mjs`, `node scripts/ci/check-pii.mjs`, `node scripts/ci/check-deps.mjs`, `node scripts/ci/check-scope.mjs`. Verify: all pass; paste the counts, not the logs.

## Step 7: look at it
Start the dev server as a background command, open the home page, a product page and the cart at 360 px with the built-in browser, and describe what changed against V1 in three lines. Stop the server you started. Verify: no overflow at 360 px; text readable.

## Step 8: finish
Write `work/F-3/handoff.md` (what changed, counts, anything unexpected, Lesson for the lead), run `node .claude/scripts/prose-lint.mjs` on the files in `work/F-3/`, commit with `git add -A public src tailwind.config.mjs work/F-3` and a `feat(F-3): ...` message. Hand back in 6 lines.
