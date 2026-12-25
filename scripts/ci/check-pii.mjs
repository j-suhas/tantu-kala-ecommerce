// check-pii: fail if tracked text files contain personal data or secrets
// (10-digit Indian mobile, email, UPI ID, long hex/base64 token, well-known key shapes).
// Usage: node scripts/ci/check-pii.mjs        (scans `git ls-files -z`)
// Prints rule + file:line only, never the matched value.
// A phone number or email address in a public contact field of src/config/site.mjs or legal.mjs
// (CONTACT_FIELDS below) is the shop's own published detail and is allowed everywhere, so changing one
// is a one-line edit. Payment IDs and tokens are never allowed this way.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const UPI_HANDLES =
  'okaxis|oksbi|okhdfcbank|okicici|ybl|ibl|axl|paytm|apl|upi|sbi|icici|hdfcbank|axisbank|pnb|fbl|barodampay|aubank|idfcbank|kotak|waaxis|waicici|wasbi|wahdfcbank';

// A phone-number separator: any white space (includes the non-breaking space), hyphen, en dash, em dash,
// non-breaking hyphen or zero-width space. One or two of them may sit between two groups.
const SEP = '[\\s\\-\\u2013\\u2014\\u2011\\u200B]';
// Optional country code (+91 or 91, then up to two separators) or a leading trunk 0.
const PREFIX = `(?:\\+?91${SEP}{0,2}|0)?`;

export const RULES = [
  // Form 1: ten digits in a row. Form 2: two groups of five digits, the first optionally in brackets,
  // split by one or two separators. Neither may sit inside a path, version, date, dotted number or a
  // longer run of digits or digit groups. Numbers split over two lines and non-ASCII digits are not handled.
  {
    name: 'phone',
    re: new RegExp(
      `(?<![\\d.])${PREFIX}[6-9]\\d{9}(?!\\d)|` +
        `(?<![\\w.\\/-])(?<!\\d${SEP}{1,2})${PREFIX}\\(?[6-9]\\d{4}\\)?${SEP}{1,2}\\d{5}(?!\\d)(?!${SEP}{1,2}\\d{5}(?!\\d))`,
    ),
  },
  // `chunk`: long lines are cut into pieces for these two rules (see findAll). The start-of-run lookbehind
  // also keeps them linear: without it every character of a long run is a start and the scan is quadratic.
  // It finds the same matches, because a later start inside the run needs the same text after it.
  { name: 'email', re: /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/, chunk: true },
  { name: 'upi-id', re: new RegExp(`(?<![A-Za-z0-9._-])[A-Za-z0-9._-]{2,}@(?:${UPI_HANDLES})\\b`, 'i'), chunk: true },
  { name: 'webhook-url', re: /script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}/ },
  // A Cloudflare deploy hook: whoever has the address can start builds (THREATS R-46).
  { name: 'deploy-hook', re: /api\.cloudflare\.com\/client\/v4\/(?:workers\/builds|pages\/webhooks)\/deploy_hooks\/[A-Za-z0-9_-]{8,}/ },
  { name: 'hex-token', re: /(?<![A-Za-z0-9])[A-Fa-f0-9]{32,}(?![A-Za-z0-9])/ },
  // Base64 and base64url (with "/", "_" and "-"). Path-like and identifier-like runs are told apart
  // from random ones in `looksRandom` below.
  { name: 'base64-token', re: /(?<![A-Za-z0-9+/_-])[A-Za-z0-9+/_-]{40,}={0,2}(?![A-Za-z0-9+/_-])/ },
  // Well-known token shapes, also when shorter than 40 characters: GitHub, GitLab, Slack, AWS key id,
  // sk- (OpenAI and others), Stripe sk_live_/rk_live_, Razorpay rzp_live_/rzp_test_ (a test key is still
  // a key), a JWT (three base64url parts, the first starting eyJ), a PEM private-key header line and a
  // 39-character Google API key.
  {
    name: 'prefixed-token',
    re: /(?<![A-Za-z0-9])(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,}|glpat-[A-Za-z0-9_-]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9_-]{20,}|(?:sk|rk)_live_[A-Za-z0-9]{16,}|rzp_(?:live|test)_[A-Za-z0-9]{10,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}|-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----|AIza[A-Za-z0-9_-]{35})(?![A-Za-z0-9])/,
  },
];

// Known files reported loudly but not failing, until the owner decides (brief assumption).
export const KNOWN_REPORT_ONLY = [/^\.env\.production$/, /^\.env\.example$/];
// Never scanned: lockfile integrity hashes, binaries (images, fonts, video, documents, archives).
const SKIP =
  /(^|\/)package-lock\.json$|\.(png|jpe?g|webp|gif|ico|avif|heic|svgz|pdf|woff2?|ttf|otf|zip|mp4|webm)$/i;

// Business-public contact details and obvious placeholders already in the repo (site config, docs,
// mockups). Stored as sha256 prefixes so this file holds no PII itself. Owner to confirm the list.
// WARNING: a phone number or email has few possible values (ten digits is about four billion), so these
// short hashes can be recovered by brute force. List business-public contacts ONLY, never a private number
// or address. The webhook hashes below are different: a 64-bit slice of a hash of a long random id.
export const ALLOWED_HASHES = new Set([
  '9fbdb74aacb6f47f', 'ed53f08187b75d9a', 'ec687f4f03c8feda', '28247e8fd3006e93', 'cd60dc94ee609262',
  '51690bc929cdd270', '2c025c2ececf011b', '697eaf27b50a2deb', 'f3d702746df9b712', '23065867a4e007e9',
  'ad709c5c5131b2de', '53e6cdc30765aade',
  '5d1ce093d11f0937', // the documented fake test phone used by the kit's tests and charters
]);
export const hashValue = (v) => createHash('sha256').update(v).digest('hex').slice(0, 16);
const normalise = (rule, v) => (rule === 'phone' ? v.replace(/\D/g, '').slice(-10) : v.toLowerCase());

const isMixedToken = (s) => /[a-z]/.test(s) && /[A-Z]/.test(s) && /\d/.test(s);

// A segment between "/", "_" or "-" is word-like when it is short, or when its case/digit pieces
// are long on average (words, camelCase names, years). Random base64 switches case every 1-2 characters.
const isWordLike = (seg) => {
  if (seg.length <= 6) return true;
  const pieces = seg.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+|\d+/g) ?? [];
  return pieces.length > 0 && seg.length / pieces.length >= 3;
};
/** Mixed-case token whose non-word-like segments add up to 24+ characters: a secret, not a path or name. */
const looksRandom = (s) =>
  isMixedToken(s) &&
  s.split(/[/_-]/).reduce((n, seg) => n + (isWordLike(seg) ? 0 : seg.length), 0) >= 24;

// Subresource-integrity hashes (exact base64 lengths: 43, 64 and 86 characters plus padding).
const isSri = (s) => /^sha(?:256-[A-Za-z0-9+/]{43}|384-[A-Za-z0-9+/]{64}|512-[A-Za-z0-9+/]{86})={0,2}$/.test(s);
// A data: URI: "data:", up to 100 media-type characters, a comma, then the payload.
const DATA_URI = /data:[^\s,"'()<>]{0,100},[A-Za-z0-9+/=_%-]*/g;

/** The parts of [a, b) not covered by any of the spans, as [start, end) pairs. */
const outside = ([a, b], spans) => {
  let parts = [[a, b]];
  for (const [s, e] of spans) {
    parts = parts.flatMap(([x, y]) =>
      e <= x || s >= y ? [[x, y]] : [[x, Math.min(s, y)], [Math.max(e, x), y]].filter(([p, q]) => q > p),
    );
  }
  return parts;
};

// Lines longer than this are cut into overlapping chunks for the quadratic rules (email, UPI), so one
// very long line cannot hang CI. A match up to OVERLAP characters long that crosses a cut is still whole
// in the next chunk.
const LONG_LINE = 5000;
const CHUNK = 4000;
const OVERLAP = 200;

/** All matches of a rule on one line, as {index, text}; chunked for long lines (no duplicates). */
function findAll(rule, line) {
  const re = new RegExp(rule.re.source, rule.re.flags.includes('g') ? rule.re.flags : rule.re.flags + 'g');
  if (!rule.chunk || line.length <= LONG_LINE) {
    return [...line.matchAll(re)].map((m) => ({ index: m.index, text: m[0] }));
  }
  const found = [];
  for (let start = 0; start < line.length; start += CHUNK - OVERLAP) {
    const end = Math.min(line.length, start + CHUNK);
    for (const m of line.slice(start, end).matchAll(re)) {
      const index = start + m.index;
      // Cut off by the end of this piece: the next piece has all of it. Else half an allowed address counts as a strange one.
      if (end < line.length && index + m[0].length === end && index >= end - OVERLAP) continue;
      const last = found[found.length - 1];
      if (last && index < last.index + last.text.length) continue; // seen in the previous chunk
      found.push({ index, text: m[0] });
    }
    if (end === line.length) break;
  }
  return found;
}

/** The fields whose value the shop publishes on its own pages. No other field or line counts. */
export const CONTACT_FIELDS = {
  'src/config/site.mjs': ['whatsapp', 'email'],
  'src/config/legal.mjs': ['careEmail', 'carePhone', 'grievanceContact'],
};
const fromDisk = (f) => readFileSync(f, 'utf8');

/**
 * The phone numbers and email addresses standing in CONTACT_FIELDS, as "rule|value". Read as text, one
 * `field: 'value'` per line, so a commented-out line does not count. A file that is missing or a field
 * written another way allows nothing: the check then refuses, which is the safe side.
 */
export function publicContacts(read = fromDisk) {
  const allowed = new Set();
  const rules = RULES.filter((r) => r.name === 'phone' || r.name === 'email');
  for (const [file, fields] of Object.entries(CONTACT_FIELDS)) {
    let text;
    try {
      text = read(file).replace(/\/\*[\s\S]*?\*\//g, '');
    } catch {
      continue;
    }
    for (const field of fields) {
      const line = new RegExp(`^[ \\t]*${field}[ \\t]*:[ \\t]*(['"\`])((?:(?!\\1)[^\\r\\n])*)\\1`, 'gm');
      const value = [...text.matchAll(line)].pop()?.[2] ?? '';
      for (const rule of rules) {
        for (const m of findAll(rule, value)) allowed.add(`${rule.name}|${normalise(rule.name, m.text)}`);
      }
    }
  }
  return allowed;
}

/** Scan text. Returns [{rule, line, key}]; `key` is a hash of the value, never the value itself. */
export function scanText(text, allowed = new Set()) {
  const hits = [];
  text.split(/\r?\n/).forEach((line, i) => {
    const webhookSpans = [];
    let dataSpans;
    const add = (name, value) => {
      value = normalise(name, value);
      if (ALLOWED_HASHES.has(hashValue(value)) || allowed.has(`${name}|${value}`)) return;
      hits.push({ rule: name, line: i + 1, key: hashValue(`${name}|${value}`) });
    };
    for (const rule of RULES) {
      const { name } = rule;
      for (const m of findAll(rule, line)) {
        const span = [m.index, m.index + m.text.length];
        if (name === 'webhook-url') webhookSpans.push(span);
        if (name === 'base64-token') {
          // The webhook rule already reports the id inside a webhook URL. Cut that span out of the run
          // and judge what is left, so a token glued to the URL is not hidden by it.
          // Skips are decided per match, so an allowed value never hides a real one on the same line.
          dataSpans ??= [...line.matchAll(DATA_URI)].map((d) => [d.index, d.index + d[0].length]);
          if (dataSpans.some(([a, b]) => span[0] >= a && span[0] < b)) continue; // inside a data: URI
          for (const [x, y] of outside(span, webhookSpans)) {
            const piece = line.slice(x, y);
            if (piece.length < 40 || isSri(piece) || !looksRandom(piece)) continue; // too short, SRI, path-like or a plain name
            add(name, piece);
          }
          continue;
        }
        add(name, m.text);
      }
    }
  });
  return hits;
}

// Findings already present in the two known files today (report-only). Hash of "rule|value"; the
// script holds no values. Anything else found in those files fails, so a new phone number or token
// cannot hide there. A rotated webhook URL counts as new: the owner updates the hash on purpose.
// To recompute after the owner rotates the URL (owner only, agents may not read the env files): take the
// text the webhook rule matches, which runs from "script.google.com/macros/s/" through the end of the id
// (no "https://", no "/exec"), lower-case it, hash "webhook-url|" plus that text with SHA-256 and keep
// the first 16 hex characters (or call `scanText` on the line and read `key` of the webhook-url hit).
export const KNOWN_FINDING_HASHES = new Set([
  'c558f6d0b72fcceb', // the webhook URL in the example env file today
  '374a4ee0bd038e53', // the webhook URL in the production env file today
]);

const isKnownFile = (f) => KNOWN_REPORT_ONLY.some((re) => re.test(f));

export function scanFiles(files, read = fromDisk, allowed = publicContacts()) {
  const failing = [];
  const reportOnly = [];
  for (const f of files) {
    if (SKIP.test(f)) continue;
    let text;
    try {
      text = read(f);
    } catch {
      failing.push({ file: f, rule: 'unreadable-file', line: 0 });
      continue;
    }
    // A NUL byte means binary or UTF-16 (PowerShell 5 redirects): it cannot be scanned as text.
    if (text.includes('\0')) {
      failing.push({ file: f, rule: 'unscannable-file', line: 0 });
      continue;
    }
    for (const { key, ...h } of scanText(text, allowed)) {
      (isKnownFile(f) && KNOWN_FINDING_HASHES.has(key) ? reportOnly : failing).push({ file: f, ...h });
    }
  }
  return { failing, reportOnly };
}

/** Tracked file names. `-z` keeps names with quotes, accents or newlines whole (no git quoting). */
export function trackedFiles(exec = execFileSync) {
  const out = exec('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  return out.split('\0').filter(Boolean);
}

function main() {
  const { failing, reportOnly } = scanFiles(trackedFiles());
  const at = (h) => (h.line ? `${h.file}:${h.line}` : h.file);
  for (const h of reportOnly) console.warn(`REPORT-ONLY (known file, owner to decide): ${h.rule} at ${at(h)}`);
  if (failing.length) {
    console.error('check-pii FAIL (values not shown):');
    for (const h of failing) console.error(`  ${h.rule} at ${at(h)}`);
    process.exit(1);
  }
  console.log('check-pii OK: no personal data or secrets in tracked files.');
}

// Resolve the path first: through a symlink or junction `argv[1]` is not the real path, and a guard
// script that silently does nothing would look like a pass.
const startedDirectly = (() => {
  try {
    return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
  } catch {
    return false;
  }
})();
if (startedDirectly) main();
