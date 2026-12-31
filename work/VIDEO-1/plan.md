# Plan: VIDEO-1, one link per video
Brief: `work/VIDEO-1/brief.md`   Agent: tk-data   Model: default

## Step 1: link builder, tests first
Files: `src/lib/video-links.ts`, `tests/unit/video-links.test.ts`
Verify: `npx vitest run tests/unit/video-links.test.ts` fails before the code and passes after.

## Step 2: command
Files: `scripts/video-link.mjs`, unit test
Verify: `node scripts/video-link.mjs diwali reel-01` prints a link; an unknown page exits 1 and lists the valid ones.

## Step 3: guide text
Files: `work/VIDEO-1/LINKS.md`
Verify: `humanize` pass, `prose-lint` 0 errors, each example opens a page in `dist/`.

## Done when
- Build, `npm test` and every `check:*` pass; `dist/` is unchanged; `work/VIDEO-1/handoff.md` written. Commit, do not push.

Approved: lead, 23 Dec 2026
