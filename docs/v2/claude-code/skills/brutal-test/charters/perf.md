# Performance — slow networks and heavy pages (owner: tk-test-device)

Mission: a customer on a weak 4G/3G connection can still buy.

- Throttle to "Slow 3G" and "Fast 3G" (Playwright CDP). Time to first view of product image and
  price; time from submit to pay screen. Report numbers, not adjectives.
- Page weight of touched pages: total bytes, JS bytes (hard rule 4: zero-JS by default; any new
  JS must be a small island), image sizes vs rendered size, fonts.
- Layout shift while images/fonts load; nothing important jumps under the thumb.
- Lighthouse (mobile) on touched pages when available: report Performance, Accessibility, Best
  Practices, SEO scores and the top 3 issues.
- Fake backend slow: delay the fake by 5 s and 30 s (`/__delay?ms=`) — the UI must not freeze or
  double-submit.
