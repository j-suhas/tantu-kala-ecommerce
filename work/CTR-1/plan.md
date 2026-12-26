# Plan: CTR-1 — API contracts and shared types
Brief: `work/CTR-1/brief.md`   Agent: tk-architect   Model: Opus (money, customer data)

## Step 1 — types and LLD table
Files: `src/lib/types.ts`, `docs/v2/architecture/lld/LLD-05-API-CLIENT.md`, `docs/v2/architecture/lld/LLD-06-BACKEND.md`
Change: close the gaps in the brief; add the field limits table.
Verify: `npx tsc --noEmit -p .` shows no new error; `npm test`

## Step 2 — examples
Files: the examples and their test are under `tests/`, outside your write scope. Put them in `work/CTR-1/contracts/<action>.json` and `work/CTR-1/contracts.test.ts`; the lead moves them to `tests/contracts/` and `tests/unit/`.
Verify: `npx vitest run --root . --dir work/CTR-1`

Approved: lead, 23 Dec 2026
