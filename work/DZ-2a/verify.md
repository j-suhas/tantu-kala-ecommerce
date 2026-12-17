# Verify: DZ-2a shared patterns sheet (18 Dec 2026)

Branch `task/DZ-2a-patterns-sheet`. The lead ran the checks below after fix round 1 (commit 93b3b5a). No five-tester pass: ruling in `rulings.md` (a drawing, no code, money or data; D-72 budget).

| Check | Result |
| --- | --- |
| `node work/DZ-2a/measure.mjs` (re-run by the lead, real browser, file:// page at 320, 360 and 412 px) | Zero failures. No horizontal scroll. 86 tap targets, none under 44 x 44. 11 inputs, none under 48 px tall or 16 px text. No text under 12 px. 194 contrast pairs, lowest 4.68:1, none under 4.5:1. 30 control borders, all 3:1 or more. Focus ring 3 px, offset 2 px. No targets closer than 8 px. |
| Screenshots of the Form field and Notice sections at 360 px (looked at) | Legible. The error and problem tones use Umber, a thick border, a "!" icon and bold words, no Rosewood. Error and focus borders look alike; the icon and words tell them apart. |
| `design-gates.md` (tk-design) | Floor clean; two Reflex waivers on the record. Written by the author, then reviewed: `review.md`. |
| Files changed | `docs/design/mockups/patterns.html` (new), `docs/design/DESIGN-SYSTEM.md` (D-89, D-90, Terracotta row), `work/DZ-2a/*`. Nothing under `src/` and no page mockup. |
| Zero JavaScript and no external requests | The reviewer searched the file and found none. |

Not run or not measured: 200% text zoom, keyboard open on a real phone, Instagram and WhatsApp in-app browsers, the real fonts. Listed in `measure.md`. `npm run build` is not affected (no file under `src/` or `public/` changed).

Result: PASS
