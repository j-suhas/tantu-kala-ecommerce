// First-touch entry source, captured once per browsing session and stored in
// sessionStorage. Used only to enrich the owner's order-notification email
// (e.g. "came from Instagram"). External referrer host only — never a full URL.
// Values end up in the owner's email, and later in the order Sheet, so each is stripped to a safe set and cut short (SECURITY T5).
// A value never starts with - because a spreadsheet can read that as a formula.
const clean = (value: string | null) =>
  (value ?? '').replace(/[^A-Za-z0-9 ._\/-]/g, '').replace(/^[-\s]+/, '').slice(0, 80).trim();
try {
  const KEY = 'tk_entry';
  if (!sessionStorage.getItem(KEY)) {
    let ref = '';
    try {
      const r = document.referrer;
      if (r && new URL(r).host !== location.host) ref = clean(new URL(r).hostname);
    } catch {
      /* opaque/invalid referrer — leave blank */
    }
    const p = new URLSearchParams(location.search);
    const [source, medium, campaign, content] = ['source', 'medium', 'campaign', 'content'].map((k) =>
      clean(p.get(`utm_${k}`))
    );
    const utm = clean([source, medium, campaign].filter(Boolean).join('/'));
    const landing = clean(location.pathname);
    sessionStorage.setItem(KEY, JSON.stringify({ ref, utm, landing, source, medium, campaign, content }));
  }
} catch {
  /* storage blocked — signals are best-effort */
}

export {};
