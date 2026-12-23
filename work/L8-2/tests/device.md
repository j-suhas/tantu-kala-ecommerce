# L8-2 device test (tk-test-device)

Branch under test `task/L8-2-policies` (a89d164), slot 14. Narrow pass for the static policy pages
and the seller details on /contact/. No Blocker, no Major.

## Findings

### D-1 Minor: forced colours hide which policy page is chosen
- Steps: Windows high contrast (Chromium `forcedColors: 'active'`), open /privacy/.
- Expected: mockup parity row in `work/L8-2/handoff.md`, "links to three pages on top, current one filled".
- Actual: the fill is replaced by the page background, so all three links look the same (same text
  colour, border, weight, no underline). The h1 still names the page and `aria-current` stays.
- Proof: `device-forced-colours.png`; `e2e/l8-2-device.spec.mjs`, three "forced colours" tests
  marked `test.fail` (open finding; remove the mark with the fix).
- Possible fix (frontend's call): underline or thicker border on `[aria-current]`.

### D-2 Nit: the chosen page link prints as pale grey
- Steps: print /privacy/ with background graphics off (the default).
- Actual: the ivory text of the filled link prints light grey on white, much fainter than the other two.
- Proof: PDF made with `page.pdf()` in this run; not kept.

## Later (not part of this task)
- `SellerDetails` renders care email and phone as plain text, not `mailto:`/`tel:` links (read in code).
- No print stylesheet site-wide: offer banner, Menu and cart buttons print (seen in the PDF).

## Ran
- `e2e/l8-2-device.spec.mjs` on android-small, iphone, desktop: 54 passed, 12 skipped (keyboard and
  forced colours are desktop only). The 3 expected failures for D-1 count among the passes.
- Long values (120-character address, 80-character email): no sideways scroll at 320x640, 360x800,
  800x360, 768x1024, also at 200% text, on all four pages. Put into the built page's `dd` cells by
  the test; `legal.mjs` was not edited (outside tester write scope).
- Landscape 800x360 and 915x412, 768x1024: no sideways scroll, only the 64 px header is sticky.
- Keyboard (desktop Chromium): skip link, then page links, WhatsApp button, footer; 3 px ring; in view.
- Accessibility tree (`ariaSnapshot`, all four pages read for contact and privacy): markers are read
  as text, each seller label is a `term` followed by its `definition`, nav is named "Policies".
- Contrast: "Last updated" 5.48:1 at 14 px, markers 13.49:1, chosen page link 10.68:1. All pass AA.
- Dark mode: no dark theme, computed colours of the page links unchanged.
- Weight from `dist` (HTML, CSS and JS gzipped): policy pages about 132 kB, of which fonts 99 kB and
  logo 21 kB; /about/ is the same plus a 218 kB photo. HTML 3.4 to 3.7 kB, script 2.6 kB.

## Not covered
- A real screen reader (TalkBack, VoiceOver, NVDA); `aria-current` in the live accessibility tree
  (only the attribute, by the existing spec).
- Keyboard on WebKit; real phones; Samsung Internet; WhatsApp/Instagram in-app browsers.
- A filled `legal.mjs` through a real build (long values were set in the DOM); long values inside the
  in-sentence markers (delivery times, date).
- Slow network and CPU throttling, wildcard rounds (narrow brief).
