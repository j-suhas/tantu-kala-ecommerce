# Plan: CART-R, cart restyle

Brief: `work/CART-R/brief.md` (the spec)   Agent: tk-frontend   Branch: `task/CART-R-cart-restyle`   Do not push.

Approved: lead, 18 Dec 2026. Display only; the order flow stays as it is (D-110).

Stop line: cart restyled, totals proven identical, order specs passing on all four projects, handoff written, committed.

## Step 1: before numbers
Build the current cart and record the totals for the three carts in the brief. Verify: paste them.

## Step 2: restyle
Tokens only. Verify: build; screenshot at 360 read.

## Step 3: remove aliases
Grep for each alias; remove when unused. Verify: build and the order spec.

## Step 4: after numbers and specs
Same three carts, same totals; the four-project order spec; FIX-1 cart specs. Verify: paste results.

## Step 5: checks and handoff
All checks; handoff; commit `git add src tailwind.config.mjs work/CART-R` with a `feat(CART-R): ...` message. Hand back in 6 lines.
