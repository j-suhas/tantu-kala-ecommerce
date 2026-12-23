# Plan: CONTENT-FW — guide and errors
Brief: `work/CONTENT-FW/brief.md`   Agents: tk-data, then tk-docs   Model: default

## Step 1 — tests for each mistake (tk-data)
Files: `tests/unit/content-messages.test.ts` (create)
Change: one case per bullet in part 1, with the full expected sentence.
Verify: `npx vitest run tests/unit/content-messages.test.ts` → fails first.

## Step 2 — the checks (tk-data)
Files: `src/lib/content.ts`, `scripts/validate-content.mjs` (edit)
Change: add the checks; keep the exported function signatures.
Verify: the same tests pass; `npm run check:content`; `npm test`; `npm run build`

## Step 3 — the guide (tk-docs)
Files: `docs/v2/guides/ADD-CONTENT.md` (create)
Verify: `node .claude/scripts/prose-lint.mjs docs/v2/guides/ADD-CONTENT.md --extra docs/truth/VOICE-never.txt`

## Step 4 — examples stay true (tk-data)
Files: `tests/unit/guide-examples.test.ts` (create)
Change: read the ```json blocks marked `example` from the guide and run them through the checks.
Verify: `npm test`

Approved: lead, 23 Dec 2026
