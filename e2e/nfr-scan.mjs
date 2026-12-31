// NFR-2 and NFR-9 measured in the page: text contrast, names, headings, language, focus, target size, motion, and
// whether a page fits a narrow phone. Each function returns a list of faults as short strings; an empty list passes.
// Used by e2e/nfr-pass.spec.mjs and by the report scripts in work/NFR-PASS/measure. Chromium only.

/** Text against what stands behind it (WCAG 1.4.3). Text over a picture or a gradient is listed as "over picture". */
export function contrast(page) {
  return page.evaluate(async () => {
    // A button that has just been switched on is still changing colour: wait for that to end (spinners never do).
    await Promise.all(document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime)).map((a) => a.finished.catch(() => {})));
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgba = (c) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
    const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3]));
    const lum = (c) => c.map((v) => ((v /= 255), v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const found = new Set();
    for (const el of document.querySelectorAll('body *')) {
      const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.data.trim()).map((n) => n.data.trim()).join(' ');
      const field = /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !/^(hidden|checkbox|radio|file|range)$/.test(el.type);
      if (!own && !field) continue;
      if (/^(SCRIPT|STYLE|NOSCRIPT|OPTION)$/.test(el.tagName)) continue;
      if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      if (el.closest(':disabled, [aria-disabled="true"], .sr-only, .co-unseen, .co-trap')) continue; // inactive or not seen: no rule
      const box = el.getBoundingClientRect();
      if (box.width < 2 || box.height < 2 || box.right <= 0 || box.bottom + scrollY <= 0) continue;
      const cs = getComputedStyle(el);
      const layers = [];
      let picture = false;
      let fade = 1;
      for (let e = el; e; e = e.parentElement) {
        const s = getComputedStyle(e);
        fade *= Number(s.opacity);
        if (s.backgroundImage !== 'none') picture = true;
        const c = rgba(s.backgroundColor);
        layers.push(c);
        if (c[3] === 1) break;
      }
      const bg = layers.reverse().reduce((under, top) => over(top, under), [255, 255, 255]);
      const px = parseFloat(cs.fontSize);
      const need = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700) ? 3 : 4.5;
      const inks = [[cs.color, own || el.value || el.getAttribute('aria-label') || el.tagName]];
      if (field && el.placeholder) inks.push([getComputedStyle(el, '::placeholder').color, `placeholder ${el.placeholder}`]);
      for (const [ink, words] of inks) {
        const c = rgba(ink);
        const r = ratio(over([c[0], c[1], c[2], c[3] * fade], bg), bg);
        const name = `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} "${String(words).slice(0, 30)}"`;
        if (picture) found.add(`over picture: ${name}`);
        else if (r < need - 0.005) found.add(`${name} ${r.toFixed(2)} (needs ${need}, ${Math.round(px)}px)`);
      }
    }
    return [...found];
  });
}

/** Controls and pictures without a name, as Chromium's accessibility tree computes it. */
export async function unnamed(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const roles = new Set(['link', 'button', 'textbox', 'searchbox', 'combobox', 'checkbox', 'radio', 'spinbutton', 'slider', 'listbox', 'image', 'img', 'DisclosureTriangle', 'dialog']);
  const found = [];
  for (const n of nodes) {
    if (n.ignored || !roles.has(n.role?.value) || String(n.name?.value ?? '').trim()) continue;
    if (!n.backendDOMNodeId) continue;
    const { outerHTML } = await cdp.send('DOM.getOuterHTML', { backendNodeId: n.backendDOMNodeId }).catch(() => ({ outerHTML: '?' }));
    found.push(`${n.role.value} without a name: ${outerHTML.slice(0, 90)}`);
  }
  await cdp.detach();
  return found;
}

/** Language, title, one h1, no level left out (WCAG 1.3.1, 2.4.2, 3.1.1), and labels that point nowhere. */
export function structure(page) {
  return page.evaluate(() => {
    const found = [];
    if (!document.documentElement.lang) found.push('no language');
    if (!document.title.trim()) found.push('no title');
    const seen = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')].filter((h) => h.checkVisibility({ visibilityProperty: true }));
    const level = (h) => Number(h.getAttribute('aria-level') ?? h.tagName.slice(1));
    const ones = seen.filter((h) => level(h) === 1).length;
    if (ones !== 1) found.push(`${ones} h1`);
    let last = 0;
    for (const h of seen) {
      if (level(h) > last + 1) found.push(`h${level(h)} "${h.textContent.trim().slice(0, 30)}" after h${last}`);
      last = level(h);
    }
    if (!document.querySelector('main')) found.push('no main');
    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
    for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) found.push(`two elements with id ${id}`);
    for (const e of document.querySelectorAll('[aria-labelledby], [aria-describedby]'))
      for (const attr of ['aria-labelledby', 'aria-describedby'])
        for (const id of (e.getAttribute(attr) ?? '').split(/\s+/).filter(Boolean)) if (!document.getElementById(id)) found.push(`${attr} points at nothing: ${id}`);
    return found;
  });
}

const CONTROLS = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [tabindex="0"]';

/**
 * Controls smaller than `min` px both ways. A checkbox or radio counts with its label. A link inside a sentence is
 * left out (WCAG 2.5.8). With `spacing`, a small control with enough room around it passes, as AA allows.
 */
export function smallTargets(page, min, { spacing = false } = {}) {
  return page.evaluate(([min, spacing, sel]) => {
    const seen = [...document.querySelectorAll(sel)].filter((el) => el.checkVisibility({ visibilityProperty: true }) && !el.closest('.co-trap, .rq-trap, .os-trap, .skip-link, noscript, .sr-only'));
    const boxOf = (el) => {
      let b = el.getBoundingClientRect();
      const label = /^(checkbox|radio|file)$/.test(el.type) ? el.closest('label') ?? el.labels?.[0] : null;
      if (label) {
        const l = label.getBoundingClientRect();
        b = new DOMRect(Math.min(b.left, l.left), Math.min(b.top, l.top), Math.max(b.right, l.right) - Math.min(b.left, l.left), Math.max(b.bottom, l.bottom) - Math.min(b.top, l.top));
      }
      return b;
    };
    const inSentence = (el) => el.tagName === 'A' && getComputedStyle(el).display === 'inline' && [...el.parentElement.childNodes].some((n) => n.nodeType === 3 && n.data.trim().length > 2);
    const all = seen.map((el) => [el, boxOf(el)]).filter(([, b]) => b.width > 1 && b.height > 1);
    return all
      .filter(([el, b]) => (b.width < min - 0.5 || b.height < min - 0.5) && !inSentence(el))
      .filter(([el, b]) => {
        if (!spacing) return true;
        const x = b.left + b.width / 2;
        const y = b.top + b.height / 2;
        return all.some(([o, c]) => o !== el && !o.contains(el) && !el.contains(o) && Math.hypot(Math.max(c.left - x, 0, x - c.right), Math.max(c.top - y, 0, y - c.bottom)) < min / 2);
      })
      .map(([el, b]) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} "${(el.textContent || el.getAttribute('aria-label') || el.name || el.type || '').trim().slice(0, 30)}" ${Math.round(b.width)}x${Math.round(b.height)}`);
  }, [min, spacing, CONTROLS]);
}

/** Tab through the page: each stop must show itself with an outline or a shadow that can be told from the ground. */
export async function unseenFocus(page, most = 120) {
  const found = new Set();
  await page.evaluate(() => {
    document.activeElement?.blur();
    scrollTo(0, 0);
    window.__focusSeen = new Set();
  });
  for (let i = 0; i < most; i++) {
    await page.keyboard.press('Tab');
    const at = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return { end: false };
      if (window.__focusSeen.has(el)) return { end: true };
      window.__focusSeen.add(el);
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const rgba = (c) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return ctx.getImageData(0, 0, 1, 1).data; };
      const lum = (c) => [...c].slice(0, 3).map((v) => ((v /= 255), v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, k) => n + v * [0.2126, 0.7152, 0.0722][k], 0);
      const name = `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} "${(el.textContent || el.getAttribute('aria-label') || el.name || '').trim().slice(0, 30)}"`;
      // The ring may be drawn on the element or on a box around it (:focus-within), as for hidden file fields.
      let ringed = null;
      for (let e = el, k = 0; e && k < 3; e = e.nextElementSibling && k === 0 ? e.nextElementSibling : e.parentElement, k++) {
        const s = getComputedStyle(e);
        if ((s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 1) || s.boxShadow !== 'none') { ringed = e; break; }
      }
      const b = el.getBoundingClientRect();
      if (!ringed) return { fault: `no ring: ${name}` };
      const s = getComputedStyle(ringed);
      if (s.outlineStyle !== 'none') {
        let under = ringed.parentElement;
        while (under && rgba(getComputedStyle(under).backgroundColor)[3] === 0) under = under.parentElement;
        const [x, y] = [lum(rgba(s.outlineColor)), lum(under ? rgba(getComputedStyle(under).backgroundColor) : [255, 255, 255])].sort((p, q) => q - p);
        const r = (x + 0.05) / (y + 0.05);
        if (r < 3) return { fault: `ring ${r.toFixed(2)}:1: ${name}` };
      }
      if (b.width > 1 && b.height > 1) {
        const hit = document.elementFromPoint(Math.min(Math.max(b.left + b.width / 2, 0), innerWidth - 1), Math.min(Math.max(b.top + b.height / 2, 0), innerHeight - 1));
        if (b.bottom <= 0 || b.top >= innerHeight) return { fault: `focus is off screen: ${name}` };
        if (hit && !el.contains(hit) && !hit.contains(el) && !el.labels?.[0]?.contains(hit)) return { fault: `focus is under ${hit.tagName.toLowerCase()}.${String(hit.className).split(' ')[0]}: ${name}` };
      }
      return {};
    });
    if (at.end) break;
    if (at.fault) found.add(at.fault);
  }
  return [...found];
}

/** For a visitor who asked for less motion (the context must say so): what still moves. */
export function motion(page) {
  return page.evaluate(() => {
    const found = new Set();
    const longest = (v) => Math.max(...v.split(',').map((t) => parseFloat(t) * (t.trim().endsWith('ms') ? 1 : 1000)));
    for (const el of document.querySelectorAll('body *, html'))
      for (const pseudo of [null, '::before', '::after']) {
        const s = getComputedStyle(el, pseudo);
        const name = `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}${pseudo ?? ''}`;
        if (s.animationName !== 'none' && longest(s.animationDuration) > 20) found.add(`animation ${s.animationName} on ${name}`);
        if (longest(s.transitionDuration) > 20 && /all|transform|translate|scale|rotate|top|left|right|bottom|height|width|margin/.test(s.transitionProperty)) found.add(`transition of ${s.transitionProperty} on ${name}`);
      }
    if (getComputedStyle(document.documentElement).scrollBehavior === 'smooth') found.add('smooth scrolling');
    return [...found];
  });
}

/**
 * Does the page fit the screen: nothing sticks out sideways, no word cut off by its box or outside its button,
 * no control covered (asked at the middle of each control). A box that scrolls sideways on purpose (the photo strip) may hold wider things.
 */
export function misfits(page) {
  return page.evaluate((sel) => {
    const wide = document.documentElement.clientWidth;
    const found = new Set();
    if (document.documentElement.scrollWidth > wide) found.add(`page is ${document.documentElement.scrollWidth} px wide on ${wide}`);
    const name = (el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} "${(el.textContent || el.getAttribute('aria-label') || el.name || '').trim().replace(/\s+/g, ' ').slice(0, 30)}"`;
    const scrolls = (el) => { for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowX)) return true; return false; };
    const skip = '.sr-only, .co-unseen, .co-trap, .rq-trap, .os-trap, .skip-link, noscript, style, script, svg *';
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest(skip) || !el.checkVisibility({ visibilityProperty: true })) continue;
      const b = el.getBoundingClientRect();
      if (b.width < 2 || b.height < 2 || scrolls(el)) continue;
      if (b.right > wide + 0.5 || b.left < -0.5) found.add(`sticks out: ${name(el)} ${Math.round(b.left)}..${Math.round(b.right)}`);
      const s = getComputedStyle(el);
      const text = [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
      // Cut off: its own box hides what does not fit. Words that only reach into the margin are still read.
      if (el.clientWidth && el.scrollWidth > el.clientWidth + 1 && /hidden|clip/.test(s.overflowX)) found.add(`cut: ${name(el)} ${el.scrollWidth} in ${el.clientWidth}`);
      // Words of a button or link that stand well outside it.
      if (text && /^(BUTTON|A|SUMMARY)$/.test(el.tagName) && s.display !== 'inline') {
        for (const node of el.childNodes) {
          if (node.nodeType !== 3 || !node.data.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          if ([...range.getClientRects()].some((r) => r.right > b.right + 8 || r.left < b.left - 8)) found.add(`words outside their box: ${name(el)}`);
        }
      }
      if (text && s.overflowY === 'hidden' && el.scrollHeight > el.clientHeight + 2) found.add(`cut in height: ${name(el)}`);
    }
    const y = scrollY;
    for (const el of document.querySelectorAll(sel)) {
      if (el.closest(skip) || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      const r = [...el.getClientRects()][0];
      if (!r || r.width < 2 || r.height < 2) continue;
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (!hit || el.contains(hit) || hit.contains(el) || [...(el.labels ?? [])].some((l) => l.contains(hit))) continue;
      found.add(`covered: ${name(el)} by ${name(hit)}`);
    }
    scrollTo(0, y);
    return [...found];
  }, CONTROLS);
}

/** Every island of the page has its script and can be used. */
export const hydrated = (page) => page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
