# Devices — this phone, this browser, these settings (owner: tk-test-device)

Mission: the change works on what Tantu Kala's customers really use.

- Playwright projects: Android Chrome (360 × 800 and 412 × 915), iPhone WebKit (390 × 844),
  desktop Chromium 1366 × 768. Plus 320 px width as the floor.
- Samsung Internet is not in Playwright: emulate with its user-agent and note the gap.
- Settings: system font scale 130 % and 200 % (zoom), dark mode, reduced motion, landscape,
  slow CPU (4× throttle), keyboard open covering the form (visualViewport).
- Input: Indic keyboards (paste Devanagari), autofill of name/phone/address, paste with spaces.
- UPI handoff: intent link format on Android, QR fallback on desktop/iPhone; what happens when
  no UPI app is installed.
