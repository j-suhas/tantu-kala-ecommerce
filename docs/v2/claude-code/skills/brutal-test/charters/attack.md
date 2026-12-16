# Attack — make it lie, double, or leak (owner: tk-test-breaker)

Mission: think like someone who wants a cheaper order, a broken record, or someone else's data.

- **Tampered money:** change price, qty, coupon, shipping or `payable` in localStorage, the DOM
  and the POST body. The sheet must show `Match? = MISMATCH` and the email must warn; the pay
  screen must never show a lower amount than the recomputed total. Any silent acceptance =
  Blocker.
- **Double and replay:** double-tap submit, submit in two tabs, resend the same POST, replay
  `claim-paid` for another order's ref, claim-paid before the order exists, ref guessing.
- **Honeypot and bots:** fill the hidden `company` field (must record nothing), 50 POSTs in a
  minute, junk JSON, missing fields, wrong types, 1 MB body.
- **Injection:** `=HYPERLINK(...)`, `=IMPORTXML(...)`, `+`, `-`, `@` at the start of any field
  (spreadsheet formula injection), HTML/JS in the note, very long strings in the email subject.
- **Leaks:** customer data in URLs, page source, console, analytics/UTM params, localStorage
  after the order, error messages; secrets or the webhook in places they shouldn't be.
- **Offline/abort:** kill the network after submit, before the pay screen, during claim-paid;
  close the tab mid-payment and come back.
