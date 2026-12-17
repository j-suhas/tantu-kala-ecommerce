# Verify: PH-1 sparkle clean-up (18 Dec 2026)

Branch `task/PH-1-photo-marks` (from `release/r1` at 56cef3c). I, the lead, ran every check below; no five-tester pass for this task (ruling in `rulings.md`: a script job on images, owner token budget D-72; the release pass tests it with everything else).

## What was found (all four corners of all 26 photos looked at, with a grid and boosted contrast)

- Four-point sparkle, 120.5 px from the bottom-right corner: 15 photos (13 clear, crescent-evil-eye-navy clear only at boosted contrast, rosebud-duo faint). One more at the top-right (vitthal-rakhumai-rakhi-set). Total 16 photos touched.
- "AI-generated content" text with a small sparkle, bottom-left of pastel-flower-rakhi-blue; its star sits elsewhere (1065, 772).
- Orange arrow burned into evil-eye-flower-rakhi-blue.
- Not touched: ten photos with no mark at the four corners. Two of them (shankh-blossom-rakhi-purple-peach, pastel-rainbow-rakhi-set) have a very faint brightness bump at the standard position (fit strength 0.31 and 0.23, but only 2 to 3 times the noise) that I could not confirm as a sparkle. Left alone on purpose; the owner or a tester should look at them.

## Result per photo (edge contrast of the old outline, before -> after; marked photos scored 28 to 51, faint ones 6 to 14; the rest of the picture compared with the original after the re-save)

| Photo | Method | Edge contrast | Outside mean abs diff | Outside p99.9 | Outside max | JPG KB | WebP KB |
| --- | --- | --- | --- | --- | --- | --- | --- |
| bhaiya-bhabhi-rakhi-set | fill | 38.1 -> -0.2 | 0.58 | 6 | 13 | 103 -> 111 | 69 -> 72 |
| blossom-duo-rakhi-peach-pink | fill | 6.1 -> 0 | 0.29 | 4 | 9 | 50 -> 56 | 28 -> 28 |
| evil-eye-flower-rakhi-blue | fill | 9.1 -> -0.5 | 0.66 | 5 | 13 | 118 -> 127 | 82 -> 82 |
| evil-eye-star-rakhi-yellow | fill | 40.3 -> 0.1 | 1.21 | 8 | 17 | 162 -> 172 | 190 -> 172 |
| flower-rakhi-red-mustard | fill | 37.9 -> -0.8 | 0.46 | 6 | 14 | 77 -> 82 | 62 -> 60 |
| moti-bracelet-rakhi-forest-green | unblend | 28.5 -> -2.8 | 0.76 | 6 | 11 | 127 -> 136 | 100 -> 98 |
| moti-bracelet-rakhi-mint-green | fill | 28.3 -> 0.2 | 0.6 | 4 | 13 | 100 -> 108 | 67 -> 69 |
| moti-bracelet-rakhi-terracotta | unblend | 27.4 -> -2.8 | 0.72 | 6 | 12 | 117 -> 125 | 92 -> 88 |
| pastel-flower-rakhi-blue | fill | 14.5 -> 0 | 0.07 | 3 | 9 | 19 -> 19 | 11 -> 11 |
| pearl-shell-rakhi | fill | 50.9 -> -0.5 | 0.54 | 4 | 11 | 89 -> 95 | 54 -> 56 |
| shankh-leaf-rakhi-deep-green | fill | 46.1 -> -0.8 | 0.57 | 6 | 17 | 100 -> 108 | 73 -> 73 |
| triple-shankh-blossom-rakhi-pink | fill | 35.1 -> -0.2 | 0.48 | 4 | 14 | 74 -> 81 | 45 -> 46 |
| vitthal-rakhumai-rakhi-set | fill | 33.7 -> -0.1 | 0.62 | 6 | 15 | 103 -> 110 | 66 -> 68 |
| warkari-tilak-rakhi-yellow | unblend | 47.9 -> -0.9 | 1.12 | 7 | 14 | 187 -> 198 | 200 -> 173 |
| crescent-evil-eye-rakhi-navy | fill | 10.1 -> -0.3 | 1.01 | 7 | 22 | 200 -> 213 | 192 -> 182 |
| rosebud-duo-rakhi-pink-mauve | fill | 6.1 -> 0.3 | 0.63 | 5 | 11 | 111 -> 120 | 78 -> 79 |

Totals: JPG 1737 KB -> 1861 KB, WebP 1409 KB -> 1357 KB. Worst case outside the patches: mean difference 1.21 of 255, 99.9% of values within 8, largest single difference 22: that is the cost of saving a JPEG again, not a change to the product.

## Checks run

| Check | Result |
| --- | --- |
| `npx vitest run tests/photo-marks.test.mjs` | 52 passed (26 photos, jpg and webp). Would fail on the old files: their edge contrast was 6 to 51 against a limit of 4 (cleaned) or 12 (others). |
| Before-and-after sheets `work/PH-1/before-after-1..3.jpg` (3 times zoom, looked at) | 13 of 16 clean at 3x. Faint traces at 3x only: pastel-flower (very faint), crescent-evil-eye (soft smoothed patch in the weave), shankh-leaf and the moti-bracelet pair (clean). The arrow and the text are gone (1:1 crops). |
| `npm run build` | Completed, no errors |
| Pixel size, file names, twins | unchanged (same width and height, same names, jpg and webp both replaced) |

Known limits: a cloth photo with a very faint sparkle (crescent) keeps a soft patch where the weave was smoothed; it is only visible zoomed in. The removal rebuilds the pixels under each mark. The rakhi itself was never touched, but where the sparkle sat over a prop (the pot rim and pattern on moti-bracelet-rakhi-forest-green and -terracotta, a marigold stem on warkari-tilak-rakhi-yellow, the rice bowl edge on evil-eye-flower-rakhi-blue) those prop pixels were rebuilt too, and looked at. Not run: `npm run check`, Lighthouse, real devices. The photos are on the same file names, so no page code changes.

Result: PASS
