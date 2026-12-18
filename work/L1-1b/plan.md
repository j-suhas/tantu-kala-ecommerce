# Plan: L1-1b, shop pages and the filter island

Brief: `work/L1-1b/brief.md` (the spec)   Agent: tk-frontend   Branch: `task/L1-1b-shop-pages`   Do not push.

Approved: lead, 18 Dec 2026. Inside the R1 scope (D-110).

Stop line: pages, island, spec, checks, gates and handoff done and committed on the task branch.

## Step 1: read
The brief's read list. Verify: list the URLs you will build and the exports of `catalog.ts` and `filters.ts` you will call.

## Step 2: static pages without JavaScript
`/shop/`, `/shop/<type>/`, `/occasions/<occasion>/`, card data attributes, chip links. Verify: build; `check:urls`; open `/shop/` with JavaScript off.

## Step 3: the island
`FilterBar.tsx` with `client:idle`. Verify: filter, count, URL, Back, live region by hand in a browser.

## Step 4: empty and dimmed states
Verify: an impossible URL shows the empty state with working buttons.

## Step 5: spec and measure
`e2e/l1-1b-shop.spec.mjs` with the six CX-4 cases; measure 320 to 768; island gzip size; screenshots read. Verify: numbers pasted.

## Step 6: checks and handoff
All checks; gates; handoff; commit `git add src e2e work/L1-1b` with a `feat(L1-1b): ...` message. Hand back in 6 lines.
