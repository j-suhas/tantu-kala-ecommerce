# Plan: NFR-PASS (`task/NFR-PASS-measure`, tk-qa, Sonnet)

NFR-1, NFR-2, NFR-9 on every page, measured. A fault goes to the lead with the smallest repair; no page code here.

1. **Speed.** Lighthouse is not installed and nothing new is: measure what its score is made of, with Playwright and CDP in Chromium at its mobile setting (412 x 823, CPU 4x slower, 150 ms, 1.6 Mbit/s): first and largest paint, layout shift, long tasks added up, weight of page, script, font and pictures. Home, shop, a type page, a festival page, product (few and many photos), cart empty and full, pay screen, privacy. Median of 3. Targets: largest paint 2.5 s, shift 0.1, blocking 200 ms. The real Lighthouse number comes from Suhas's preview (a step in UAT.md).
2. **Script per page**, gzipped, against 15 KB for each island. Known: checkout 19.0, custom request 19.4, bulk 23.3, status 12.8, pay 8.5. Accepted reasons stand in the tasks' records: say only what grew, and what one could take out cheaply.
3. **Contrast and names**, WCAG AA: a scan over every page and its states (open menu, open filters, error, empty): text contrast 4.5 (large 3), name for each control and picture, order of headings, language, focus seen on every control, target size 24 (the standard asks 44), reduced motion, 200% text.
4. **Phone matrix**: every page at 320, 360, 390, 412, 430 and 320 with 200% text: nothing sticks out sideways, nothing covers a control. What tests exist already counts.
5. Tests in `e2e/nfr-pass.spec.mjs` for what no test guards (steps 3 and 4), under one minute in CI. Screenshots are not compared in CI: fonts differ between Windows and Linux (LATER).
6. Report `work/NFR-PASS/report.md`: one table per step, only numbers that were measured.

Approved: lead, 26 Dec 2026
