# Plan: F-4, shared header, mobile menu and footer

Brief: `work/F-4/brief.md` (read it first; it is the spec)   Agent: tk-frontend
Model: default   Branch: `task/F-4-header-footer` (created by the lead on top of F-3; run only `git switch task/F-4-header-footer`)   Do not push, do not open a PR.

Approved: lead, 18 Dec 2026. Inside the R1 scope; the owner approved the sprint plan and D-110, D-112 and D-114 the same day.

Stop line: components and layout written, checks run, `work/F-4/handoff.md` and `design-gates.md` written, everything committed on the task branch.

## Step 1: read
The brief's read-only files. Verify: list where `Header.astro` and `Footer.astro` are imported and which links the footer must keep.

## Step 2: header and menu
Write `SiteHeader.astro` and the menu. Verify: build; open the page at 360 px with JavaScript off (Playwright with `javaScriptEnabled: false`) and open the menu.

## Step 3: footer and breadcrumbs
Write `SiteFooter.astro` and `Breadcrumbs.astro`. Verify: every footer link target exists in `dist`.

## Step 4: wrappers and layout
Turn `Header.astro` and `Footer.astro` into wrappers; write `StoreLayout.astro`. Verify: Grep `dist/**/*.html` shows one header and one footer per page.

## Step 5: measure
At 320, 360, 412 and 768 px, and at 200% text: no horizontal scroll, tap targets, no overlap. Verify: numbers pasted, not described.

## Step 6: checks
`npm run build`, `npm test`, `npm run test:uat`, seo-lint, check-pii, check-deps. Verify: counts.

## Step 7: finish
`work/F-4/design-gates.md`, `work/F-4/handoff.md`, prose-lint on both, commit `git add -A src work/F-4` with a `feat(F-4): ...` message. Use `TK_UAT_SLOT=1` for ports. Hand back in 6 lines.
