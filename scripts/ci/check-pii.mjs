// check-pii: fail if tracked text files contain personal data or secrets
// (10-digit Indian mobile, email, UPI ID, long hex/base64 token).
// Usage: node scripts/ci/check-pii.mjs        (scans `git ls-files`)
// Prints rule + file:line only, never the matched value.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const UPI_HANDLES =
  'okaxis|oksbi|okhdfcbank|okicici|ybl|ibl|axl|paytm|apl|upi|sbi|icici|hdfcbank|axisbank|pnb|fbl|barodampay|aubank|idfcbank|kotak|waaxis|waicici|wasbi|wahdfcbank';

export const RULES = [
  // Second form: two groups of five digits split by one space or hyphen. It must not sit inside a
  // path, version, date or a longer run of digit groups.
  {
    name: 'phone',
    re: /(?<![\d.])(?:\+?91[\s-]?)?[6-9]\d{9}(?!\d)|(?<![\w.\/-])(?<!\d[\s-])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]\d{5}(?!\d)(?![\s-]\d{5}(?!\d))/,
  },
  { name: 'email', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/ },
  { name: 'upi-id', re: new RegExp(`[A-Za-z0-9._-]{2,}@(?:${UPI_HANDLES})\\b`, 'i') },
  { name: 'webhook-url', re: /script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}/ },
  { name: 'hex-token', re: /(?<![A-Za-z0-9])[A-Fa-f0-9]{32,}(?![A-Za-z0-9])/ },
  // Base64 and base64url (with "/", "_" and "-"). Path-like and identifier-like runs are told apart
  // from random ones in `looksRandom` below.
  { name: 'base64-token', re: /(?<![A-Za-z0-9+/_-])[A-Za-z0-9+/_-]{40,}={0,2}(?![A-Za-z0-9+/_-])/ },
  // Well-known prefixed tokens (GitHub, GitLab, Slack, AWS key id), also when shorter than 40 characters.
  {
    name: 'prefixed-token',
    re: /(?<![A-Za-z0-9])(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,}|glpat-[A-Za-z0-9_-]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16})(?![A-Za-z0-9])/,
  },
];

// Known files reported loudly but not failing, until the owner decides (brief assumption).
export const KNOWN_REPORT_ONLY = [/^\.env\.production$/, /^\.env\.example$/];
// Never scanned: lockfile integrity hashes, binaries.
const SKIP = /(^|\/)package-lock\.json$|\.(png|jpe?g|webp|gif|ico|pdf|woff2?|ttf|zip)$/i;

// Business-public contact details and obvious placeholders already in the repo (site config, docs,
// mockups). Stored as sha256 prefixes so this file holds no PII itself. Owner to confirm the list.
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

/** Scan text. Returns [{rule, line, key}]; `key` is a hash of the value, never the value itself. */
export function scanText(text) {
  const hits = [];
  text.split(/\r?\n/).forEach((line, i) => {
    const webhookSpans = [];
    for (const { name, re } of RULES) {
      const global = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
      for (const m of line.matchAll(global)) {
        const span = [m.index, m.index + m[0].length];
        if (name === 'webhook-url') webhookSpans.push(span);
        // Skips are decided per match, so an allowed value never hides a real one on the same line.
        if (name === 'base64-token' && !looksRandom(m[0])) continue; // path-like or a plain name
        // The webhook rule already reports the id inside a webhook URL; do not report it twice.
        if (name === 'base64-token' && webhookSpans.some(([a, b]) => span[0] < b && a < span[1])) continue;
        const value = normalise(name, m[0]);
        if (ALLOWED_HASHES.has(hashValue(value))) continue;
        hits.push({ rule: name, line: i + 1, key: hashValue(`${name}|${value}`) });
      }
    }
  });
  return hits;
}

// Findings already present in the two known files today (report-only). Hash of "rule|value"; the
// script holds no values. Anything else found in those files fails, so a new phone number or token
// cannot hide there. A rotated webhook URL counts as new: the owner updates the hash on purpose.
export const KNOWN_FINDING_HASHES = new Set([
  'c558f6d0b72fcceb', // the webhook URL in the example env file today
  '374a4ee0bd038e53', // the webhook URL in the production env file today
]);

const isKnownFile = (f) => KNOWN_REPORT_ONLY.some((re) => re.test(f));

export function scanFiles(files, read = (f) => readFileSync(f, 'utf8')) {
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
    for (const { key, ...h } of scanText(text)) {
      (isKnownFile(f) && KNOWN_FINDING_HASHES.has(key) ? reportOnly : failing).push({ file: f, ...h });
    }
  }
  return { failing, reportOnly };
}

function main() {
  const files = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean);
  const { failing, reportOnly } = scanFiles(files);
  const at = (h) => (h.line ? `${h.file}:${h.line}` : h.file);
  for (const h of reportOnly) console.warn(`REPORT-ONLY (known file, owner to decide): ${h.rule} at ${at(h)}`);
  if (failing.length) {
    console.error('check-pii FAIL (values not shown):');
    for (const h of failing) console.error(`  ${h.rule} at ${at(h)}`);
    process.exit(1);
  }
  console.log('check-pii OK: no personal data or secrets in tracked files.');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
