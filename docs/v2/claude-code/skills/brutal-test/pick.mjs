#!/usr/bin/env node
// Wildcard picker for brutal-test (kit v4). Same seed + tester → same draw, so any failure can be
// rerun exactly; a different PR number gives a different draw, so no two PRs are tested alike.
//   node .claude/skills/brutal-test/pick.mjs --seed 41 --tester tk-test-breaker [--rounds 2]
const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : dflt;
};
const seed = arg('seed');
const tester = arg('tester');
const rounds = Math.max(1, Math.min(6, Number(arg('rounds', 2)) || 2));
if (!seed || !tester) {
  console.error('usage: pick.mjs --seed <PR number or task id> --tester <agent name> [--rounds 2]');
  process.exit(1);
}

export const OWN = {
  'tk-test-journey': ['flows', 'explorer'],
  'tk-test-breaker': ['edge', 'attack'],
  'tk-test-data': ['data', 'owner-ops'],
  'tk-test-device': ['devices', 'perf', 'a11y'],
  'tk-test-look': ['visual'],
  'tk-qa': ['regression'],
};
const CHARTERS = [...new Set(Object.values(OWN).flat())];
const PERSONAS = [
  'first-time buyer from an Instagram reel, cheap Android phone',
  'gift sender: delivery to another city, festival deadline, gift note',
  'bulk/corporate buyer: 25 pieces, custom colour',
  'older relative typing in Marathi/Hindi, address in one long line',
  'returning customer: old cart, different phone',
  'impatient buyer: double-taps everything, leaves mid-payment, returns',
  'careful buyer: reads every word, checks the total twice, asks "is this handmade?"',
  'someone trying to pay less than the shown total',
];
const DEVICES = [
  'Android Chrome 360x800',
  'Android Chrome 412x915',
  'iPhone WebKit 390x844',
  'Samsung Internet (UA emulation) 360x780',
  'desktop Chromium 1366x768',
  '320 px floor, font scale 200 %',
  'Android Chrome 360x800, dark mode + reduced motion',
];
const NETWORKS = ['fast wifi', 'Fast 3G', 'Slow 3G', 'offline after submit', 'fake backend delayed 5 s'];

// mulberry32 seeded by a string hash (FNV-1a)
let h = 2166136261;
for (const c of `${seed}|${tester}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
let s = h >>> 0;
const rand = () => {
  s = (s + 0x6d2b79f5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (list) => list[Math.floor(rand() * list.length)];

const pool = CHARTERS.filter((c) => !(OWN[tester] ?? []).includes(c));
const out = [];
for (let r = 1; r <= rounds; r++) {
  const i = Math.floor(rand() * pool.length);
  const [charter] = pool.splice(i, 1);
  out.push({ round: r, charter: `charters/${charter}.md`, persona: pick(PERSONAS), device: pick(DEVICES), network: pick(NETWORKS) });
}
console.log(JSON.stringify({ seed, tester, wildcards: out }, null, 2));
