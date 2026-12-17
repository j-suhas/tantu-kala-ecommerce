# Plan: PH-1, take the AI sparkle off the product photos

Brief: `work/PH-1/brief.md`   Agent: lead (a script job, no agent needed)   Branch: `task/PH-1-photo-marks`   PR base: `release/r1`

Approved: lead, 18 Dec 2026, on the owner's chat approval of the clean-up.

1. Find the marks: `work/PH-1/detect.mjs`, `view.mjs` (corner crops with a grid, contrast boosted). Looked at all four corners of all 26 photos.
2. Fit the overlay: `work/PH-1/calibrate.mjs` on flat-background photos (strength about 0.28, size 24 to 25 px, centre 120.5 px from the corner).
3. Remove: `work/PH-1/clean.mjs` works on copies. Two methods: undo the overlay where a pattern sits under it (bowl rim, stem), fill from the surroundings elsewhere.
4. Check: `work/PH-1/measure-marks.mjs`, before-and-after sheets, and `tests/photo-marks.test.mjs`.
5. Copy the cleaned jpg and webp over the originals; `npm run build`.
