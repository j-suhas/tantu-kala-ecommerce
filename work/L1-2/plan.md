# Plan: L1-2, product page in the new design

Brief: `work/L1-2/brief.md` (the spec; read it first)   Agent: tk-frontend   Branch: `task/L1-2-product-page`   Do not push.

Approved: lead, 18 Dec 2026. Inside the R1 scope (D-110); the owner approved the sprint plan the same day.

Stop line: page and components built, spec passing, checks run, `design-gates.md` and `handoff.md` written, committed on the task branch.

## Step 1: read
The brief's read list. Verify: list which fields of `product` the page uses today and which the mockup needs.

## Step 2: gallery and chips
`Gallery.astro`, `ProductChips.astro`. Verify: build; open one-image and many-image products with JavaScript off.

## Step 3: main block
Price, status, delivery, descriptions, stepper and Add to cart, final-total line. Verify: the existing cart end-to-end order test passes on `android-small`.

## Step 4: switch, notify, combo, related
`TweakOrCustom.astro`, `NotifyMe.astro`, combo contents, related products. Verify: a sold-out product has notify and no Add to cart.

## Step 5: spec and measure
`e2e/l1-2-product.spec.mjs`; measure 320, 360, 412, 768; screenshots read. Verify: numbers pasted.

## Step 6: checks and handoff
All checks in the brief; gates file; handoff; commit `git add src e2e work/L1-2` with a `feat(L1-2): ...` message. Hand back in 6 lines.
