# DZ-2a measure report

Script: `work/DZ-2a/measure.mjs` · target: `docs/design/mockups/patterns.html` over file:// · Chromium via Playwright · widths 320, 360, 412 px · generated 2026-12-17.

## Source checks
| Check | Result | Note |
| --- | --- | --- |
| Only token hex values in the file | pass | 11 distinct hex, all tokens |
| No 100vh | pass |  |
| prefers-reduced-motion rule present | pass |  |
| Focus ring token defined (--focus-width, --focus-offset, --focus-color) | pass |  |
| Footer says "Handmade in Delhi & Pune" | pass |  |
| No <script> and no external request | pass |  |
| Retired #A08D7C / #9C8A76 absent | pass |  |
| No uppercase or letter-spacing on labels (D-90) | pass |  |
| Every section marked static or island | pass | 11 sections |

## Token contrast on Warm Ivory and Clay Sand (D-89 values)
| Token | on ivory | on sand |
| --- | --- | --- |
| Muted #6F6053 | 5.48:1 | 4.68:1 |
| Text terracotta #9A4D2C | 5.48:1 | 4.68:1 |
| Text sage #56634A | 5.81:1 | 4.95:1 |
| Umber | 10.68:1 | 9.11:1 |
| Charcoal | 13.49:1 | 11.50:1 |
| Rosewood | 9.06:1 | 7.73:1 |
| Terracotta (accent) | 4.05:1 | 3.46:1 |
| Sage (accent) | 4.17:1 | 3.55:1 |
| Mustard (decor) | 2.32:1 | 1.98:1 |
| Ivory on Umber (primary button) | 10.68:1 | |
| Ivory on Terracotta (not used for 16 px text) | 4.05:1 | |

## 320 px
- Horizontal overflow: pass (0 px)
- Tap targets: 86 visible, 0 under 44x44 (pass)
- Inputs: 11, 0 under 44 px tall or under 16 px text (pass)
- Text under 12 px: 0 (pass)
- Text contrast: 194 text and pseudo-content pairs checked, lowest 4.68:1 (span.avail.out "Sold out"); 0 fail (pass). 6 disabled-control pairs exempt (WCAG 1.4.3), listed below.
- Control borders vs surround (non-text 3:1): 30 checked, 0 under 3:1 (pass)
- Keyboard focus ring on first Tab (A): outline 3px solid, offset 2px (pass)
- Targets closer than 8 px: 0 found (the check ran; it prints a list only when something is found)

## 360 px
- Horizontal overflow: pass (0 px)
- Tap targets: 86 visible, 0 under 44x44 (pass)
- Inputs: 11, 0 under 44 px tall or under 16 px text (pass)
- Text under 12 px: 0 (pass)
- Text contrast: 194 text and pseudo-content pairs checked, lowest 4.68:1 (span.avail.out "Sold out"); 0 fail (pass). 6 disabled-control pairs exempt (WCAG 1.4.3), listed below.
  - disabled pairs (informational): button.chip "Festive 0" 4.68:1; span.n "0" 4.68:1; button.btn.full "Place order" 4.68:1; button.btn.btn--secondary.full "Keep browsing" 4.68:1; button.link-btn "View all" 5.48:1; button.step-btn "−" 4.68:1
- Control borders vs surround (non-text 3:1): 30 checked, 0 under 3:1 (pass)
- Keyboard focus ring on first Tab (A): outline 3px solid, offset 2px (pass)
- Targets closer than 8 px: 0 found (the check ran; it prints a list only when something is found)

## 412 px
- Horizontal overflow: pass (0 px)
- Tap targets: 86 visible, 0 under 44x44 (pass)
- Inputs: 11, 0 under 44 px tall or under 16 px text (pass)
- Text under 12 px: 0 (pass)
- Text contrast: 194 text and pseudo-content pairs checked, lowest 4.68:1 (span.avail.out "Sold out"); 0 fail (pass). 6 disabled-control pairs exempt (WCAG 1.4.3), listed below.
- Control borders vs surround (non-text 3:1): 30 checked, 0 under 3:1 (pass)
- Keyboard focus ring on first Tab (A): outline 3px solid, offset 2px (pass)
- Targets closer than 8 px: 0 found (the check ran; it prints a list only when something is found)

## Not measured
- 200% text size: the sheet sets sizes in px, so browser text zoom was not emulated. 320 px with wrapping text is the nearest proxy (checked above). Unmeasured.
- Keyboard-open behaviour on a real phone and the Instagram/WhatsApp in-app browsers: unmeasured (needs a device).
- Real Fraunces and Karla: the sheet uses fallback fonts (Georgia, system sans); text widths will differ slightly in the build. Unmeasured.
- Pressed and focus states are drawn with helper classes; the matching real `:active` rules are the same declarations but were not triggered by the script.

## Result: zero failures
