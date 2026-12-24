// Proof that the checks hold for another catalogue and other settings (task CONTENT-FW).
// Copies this repo's files into a new folder under the system temp folder, without the shop's product file,
// product photos and dot files, writes a made-up catalogue and made-up settings there, and runs the checks
// in that folder. Nothing in this repo is written.
//   node scripts/uat/other-shop.mjs                  make the folder, run the checks, remove it
//   node scripts/uat/other-shop.mjs --keep           the same, and leave the folder (its path is printed)
//   node scripts/uat/other-shop.mjs --make           only make the folder and print its path
//   node scripts/uat/other-shop.mjs --remove <dir>   remove a folder made with --keep or --make
//   node scripts/uat/other-shop.mjs --fee <rupees>   change the standard delivery fee and run the unit tests
import { execFileSync, execSync } from 'node:child_process';
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const PREFIX = 'tk-other-shop-';
const CATALOGUE = 'src/data/products.json';

function remove(folder) {
  const full = resolve(folder);
  if (dirname(full) !== resolve(tmpdir()) || !basename(full).startsWith(PREFIX)) {
    throw new Error(`refusing to remove ${full}: not a folder this script made`);
  }
  // node_modules is a link to this repo's: take the link away first, so nothing behind it is touched.
  const link = join(full, 'node_modules');
  if (existsSync(link)) {
    if (!lstatSync(link).isSymbolicLink()) throw new Error(`refusing to remove ${full}: node_modules is not a link`);
    unlinkSync(link);
  }
  rmSync(full, { recursive: true, force: true });
}

function copyRepo(to) {
  const files = execFileSync('git', ['ls-files', '-z', '-co', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 })
    .split('\0')
    .filter(Boolean);
  const leftOut = (f) =>
    f === CATALOGUE ||
    f.startsWith('public/images/products/') ||
    (basename(f).startsWith('.') && basename(f) !== '.gitignore');
  for (const f of files) {
    if (leftOut(f) || !existsSync(join(ROOT, f))) continue;
    mkdirSync(dirname(join(to, f)), { recursive: true });
    copyFileSync(join(ROOT, f), join(to, f));
  }
  symlinkSync(join(ROOT, 'node_modules'), join(to, 'node_modules'), 'junction');
}

/** Change one thing in a copied file, or stop: a change that silently does nothing would prove nothing. */
function change(dir, file, find, put) {
  const path = join(dir, file);
  const text = readFileSync(path, 'utf8');
  if (!find.test(text)) throw new Error(`${file}: nothing matches ${find}; this script needs an update`);
  writeFileSync(path, text.replace(find, put));
}

/** One made-up piece per published product address (so no address disappears), plus three new ones. */
function catalogue(dir) {
  const published = JSON.parse(readFileSync(join(dir, 'src/data/url-registry.json'), 'utf8'))
    .urls.map((u) => u.path.match(/^\/products\/([a-z0-9-]+)\/$/)?.[1])
    .filter(Boolean);
  // Hide a published piece that no page names, so the others keep their place.
  const pages = execFileSync('git', ['ls-files', '-z', 'src/pages', 'src/components'], { cwd: ROOT, encoding: 'utf8' })
    .split('\0')
    .filter(Boolean)
    .map((f) => readFileSync(join(ROOT, f), 'utf8'))
    .join('\n');
  const hidden = [...published].reverse().find((slug) => !pages.includes(slug));

  const names = { 1: 'Trial piece with a very long made-up name that has to wrap on a narrow phone', 2: 'Trial मणी piece', 3: "Trial maker's piece" };
  const pieces = published.map((slug, i) => ({
    slug,
    name: `${names[i] ?? 'Trial piece'} ${i + 1}`,
    price: 80 + 13 * i,
    ...(i % 4 === 1 ? { discountPercent: 10 } : {}),
    ...(i % 7 === 3 ? { discountPercent: 25 } : {}),
    image: `${slug}.jpg`,
    ...(i === 0 ? { images: [`${slug}-side.jpg`], size: '4 cm wide' } : {}),
    ...(i < 3 ? { addedOn: `2026-12-0${i + 1}` } : {}),
    ...(i === 6 ? { stock: 3 } : {}),
    shortDescription: `Made-up line for trial piece ${i + 1}.`,
    description: `Made-up text for trial piece ${i + 1}. It is here only to try the checks.`,
    status: slug === hidden ? 'hidden' : i % 9 === 4 ? 'made-to-order' : 'available',
    tags: [
      i % 5 === 2 ? 'type:jewellery' : i % 11 === 7 ? 'type:home-decor' : 'type:rakhis',
      ...(i % 6 === 5 ? ['occasion:diwali'] : i % 13 === 8 ? ['occasion:any'] : i % 8 === 6 ? [] : ['occasion:raksha-bandhan']),
    ],
  }));
  const added = (slug, name, more) => ({
    slug,
    name,
    image: `${slug}.jpg`,
    shortDescription: `Made-up line for the ${name.toLowerCase()}.`,
    description: `Made-up text for the ${name.toLowerCase()}. It is here only to try the checks.`,
    ...more,
  });
  pieces.push(
    added('trial-two-piece-set', 'Trial two piece set', {
      price: 640, discountPercent: 15, status: 'available', includes: [published[0], published[2]], pieces: 2,
      tags: ['type:gifts-combos', 'occasion:raksha-bandhan'],
    }),
    added('trial-sold-out-piece', 'Trial sold out piece', { price: 260, status: 'sold-out', tags: ['type:jewellery'] }),
    added('trial-initials-keyring', 'Trial initials keyring', {
      price: 199, status: 'made-to-order', tags: ['type:gifts-combos', 'occasion:diwali'],
      personalisation: [
        { id: 'initials', label: 'Initials', type: 'text', maxLength: 3 },
        { id: 'colour', label: 'Colour', type: 'choice', options: ['Red', 'Blue'] },
      ],
    }),
  );
  writeFileSync(join(dir, CATALOGUE), `${JSON.stringify(pieces, null, 2)}\n`);
  change(dir, 'src/config/redirects.mjs', /export const redirects = \[\];/,
    `export const redirects = [{ from: '/products/${hidden}/', to: '/shop/rakhis/', status: 301 }];`);
  return pieces;
}

async function photos(dir, pieces) {
  mkdirSync(join(dir, 'public/images/products'), { recursive: true });
  for (const [i, p] of pieces.entries()) {
    const background = { r: 90 + ((i * 37) % 120), g: 80 + ((i * 53) % 120), b: 70 + ((i * 29) % 120) };
    const picture = (width, height) => sharp({ create: { width, height, channels: 3, background } });
    for (const file of [p.image, ...(p.images ?? [])]) {
      await picture(1200, 900).jpeg().toFile(join(dir, 'public/images/products', file));
      await picture(1200, 900).webp().toFile(join(dir, 'public/images/products', file.replace(/\.jpg$/, '.webp')));
    }
    await picture(1200, 630).jpeg().toFile(join(dir, 'public/og', `${p.slug}.jpg`));
  }
}

/** Other contact details, fees, offer, delivery time, seller details and a running festival, all made up. */
function settings(dir) {
  // Put together here, so no address or number stands written in this file.
  const mail = (who) => `${who}${String.fromCharCode(64)}example-shop.test`;
  const phone = (last) => `9${'23456780'}${last}`;
  const site = 'src/config/site.mjs';
  change(dir, site, /^(\s*whatsapp:\s*).*$/m, `$1'91${phone(1)}',`);
  change(dir, site, /^(\s*email:\s*).*$/m, `$1'${mail('hello')}',`);
  change(dir, site, /^(\s*shipping:\s*).*$/m, '$1{ flat: 70, freeAbove: 900, strikethroughFrom: 0 },');
  change(dir, site, /^(\s*delivery:\s*).*$/m, '$1{ dispatchDays: 4, transitDaysMin: 2, transitDaysMax: 9 },');
  change(dir, site, /minSubtotal: \d+/, 'minSubtotal: 700');
  change(dir, site, /percentOff: \d+/, 'percentOff: 25');
  change(dir, site, /^(\s*label: ")Festive[^"]*/m, '$1Trial 25% off (orders of ₹700 or more)');

  const legal = 'src/config/legal.mjs';
  const facts = {
    sellerName: 'Trial Seller', sellerAddress: '12 Trial Lane, Pune 411038', careEmail: mail('care'), carePhone: phone(2),
    grievanceContact: `Trial Person, ${mail('grievance')}`, grievanceTimes: 'We answer within 2 days.',
    deliveryTimes: 'We usually send within 4 days.', updatedOn: '2026-12-24', notShippedTo: 'We do not ship outside India yet.',
    cancelBeforeMaking: 'Ask us before we start making it.', analytics: 'We do not measure visits.',
  };
  for (const [field, value] of Object.entries(facts)) change(dir, legal, new RegExp(`^(\\s*${field}: )''`, 'm'), `$1'${value}'`);

  const shop = 'src/config/settings.mjs';
  change(dir, shop, /freeAbove: \d+/, 'freeAbove: 900');
  change(dir, shop, /fee: \d+/, 'fee: 45');
  change(dir, shop, /auto: \[\{ minGoods: \d+, percentOff: \d+, label: '[^']*'/, "auto: [{ minGoods: 700, percentOff: 25, label: 'Trial 25% off, on orders of ₹700 or more'");

  // A festival running on the day this is run.
  const day = (offset) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
  change(dir, 'src/config/campaigns.mjs', /export const CAMPAIGNS = \[\];/, `export const CAMPAIGNS = [{
  id: 'trial-festival', name: 'Trial festival', occasionTag: 'occasion:diwali',
  startISO: '${day(-7)}T00:00+05:30', cutoffISO: '${day(20)}T23:59+05:30', endISO: '${day(25)}T23:59+05:30',
  bannerText: 'Order early for the trial festival',
}];`);
}

async function make() {
  const dir = mkdtempSync(join(tmpdir(), PREFIX));
  copyRepo(dir);
  const pieces = catalogue(dir);
  await photos(dir, pieces);
  settings(dir);
  execSync('node scripts/gen-redirects.mjs && git init -q && git add -A', { cwd: dir, stdio: ['ignore', 'ignore', 'pipe'] });
  console.log(`made ${dir}: ${pieces.length} made-up pieces`);
  return dir;
}

// check:deps and check:scope compare branches, which a fresh folder does not have; they do not read shop data.
const CHECKS = [
  'npm run check:content', 'npm run build', 'npm run check:csp', 'npm run check:urls', 'npm run check:pii',
  'npm run check:seo', 'npm run check:ui', 'npx vitest run', 'npm run test:uat',
];
// The site address normally comes from a dot file, which is not copied; this is the default in astro.config.mjs.
const ENV = { ...process.env, NO_COLOR: '1', PUBLIC_SITE_URL: 'https://tantukala.embox.in' };

function runChecks(dir, commands = CHECKS) {
  let failed = 0;
  for (const command of commands) {
    let out;
    let ok = true;
    try {
      out = execSync(`${command} 2>&1`, { cwd: dir, encoding: 'utf8', maxBuffer: 1 << 28, env: ENV });
    } catch (e) {
      ok = false;
      failed += 1;
      out = e.stdout ?? String(e);
    }
    console.log(`\n=== ${ok ? 'PASS' : 'FAIL'} ${command}`);
    console.log(out.trimEnd().split('\n').slice(ok ? -4 : -60).join('\n'));
  }
  return failed;
}

const [flag, value] = process.argv.slice(2);
if (flag === '--remove') {
  remove(value);
} else if (flag === '--make') {
  await make();
} else if (flag === '--fee') {
  // Another standard delivery fee: only the test that pins it (money-decisions) should turn red.
  const dir = await make();
  try {
    change(dir, 'src/config/settings.mjs', /standard: \d+/, `standard: ${Number(value)}`);
    process.exitCode = runChecks(dir, ['npx vitest run']) ? 1 : 0;
  } finally {
    remove(dir);
  }
} else {
  const dir = await make();
  try {
    process.exitCode = runChecks(dir) ? 1 : 0;
  } finally {
    if (flag !== '--keep') remove(dir);
  }
}
