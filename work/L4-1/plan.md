# Plan: L4-1 part A

Brief: `work/L4-1/brief.md`   Agent: tk-frontend   Model: Opus
Tests first where there is logic; a commit after each step.

1. `src/config/requests.mjs` and the page that is only built when it is true. Verify: both builds, `dist/` compared with the switch false
2. Photo work in `src/components/request/photos.ts`: read, turn, shrink, save as JPEG, size loop. Verify: unit tests for the size loop, browser tests with made-up pictures (GPS, turned, huge, broken)
3. Form and checks, state 1 to 5. Verify: unit tests for the message that is built, against the contract
4. Sending, repeat, photos one by one, state 6 to 10. The pretend server for the tests stands in `work/L4-1/e2e-proposed/`, as L3-1 did it. Verify: browser tests for each acceptance line
5. Styles, screens, `gates.md`, parity table
6. `rulings.md`, `handoff.md` (what part B must answer, patches, what the owner guide needs)

At the end, side by side: `npm run build`, `npx vitest run`, `npm run test:uat`, every `check:*`; then the browser tests with one worker.

Approved: lead, 24 Dec 2026

Part B: `plan-b.md`. Approved: lead, 24 Dec 2026
