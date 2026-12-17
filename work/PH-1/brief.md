# Brief: PH-1, take the AI sparkle off the product photos

Owner decisions (18 Dec 2026, in chat): the photos are real captures of the pieces, with the background and
light edited by an AI tool (D-101). He wants the sparkle and the "AI-generated content" label gone and
said no re-export is needed: "I'm happy with the cleanup you do". Brand rule at `docs/truth/PRODUCT.md`
line 40 (real product photos only) is untouched; changing its wording is the owner's call and not part of this task.

Goal: no AI-tool mark on any product photo, the product itself unchanged.
Out of scope: the OG images, `PRODUCT.md` wording, any note about AI backgrounds on the site (owner's call).
Files: `public/images/products/*.jpg` and `*.webp` (16 photos, both files each), `tests/photo-marks.test.mjs`,
`work/PH-1/*`.

Acceptance criteria
- [x] No four-point sparkle is left on any of the 26 photos (measured edge contrast, and looked at).
- [x] "AI-generated content" text gone from pastel-flower-rakhi-blue; orange arrow gone from evil-eye-flower-rakhi-blue.
- [x] The product is untouched: outside the cleaned patches only the re-save changes pixels, by a tiny amount.
- [x] Each photo keeps its file name, size in pixels and its `.webp` twin; file sizes stay close.
- [x] A test fails if a sparkle comes back.
