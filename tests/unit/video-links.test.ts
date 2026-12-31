// VIDEO-1 (RCH-4): one link per video. Works with any catalogue: no real product or count is named.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { taxonomy } from '../../src/config/taxonomy.mjs';
import { products } from '../../src/data/products';
import rawProducts from '../../src/data/products.json';
import { linkablePages, videoLink, VIDEO_SOURCES } from '../../src/lib/video-links';

const SITE_URL = 'https://shop.example';
const data = { siteUrl: SITE_URL, products: rawProducts as Record<string, unknown>[], taxonomy };

const piece = (slug: string, more: Record<string, unknown> = {}) => ({ slug, name: 'Test piece', image: 'a.jpg', ...more });
const made = {
  siteUrl: `${SITE_URL}/`,
  products: [piece('test-open'), piece('test-sold', { status: 'sold_out' }), piece('test-hidden', { status: ' Hidden ' }), { slug: 'test-half' }],
  taxonomy,
};
const occasion = taxonomy.occasions[0].slug;

describe('videoLink', () => {
  it('links an occasion, with instagram and the occasion name when nothing else is said', () => {
    expect(videoLink({ page: occasion, video: 'reel-01' }, made)).toBe(
      `${SITE_URL}/occasions/${occasion}/?utm_source=instagram&utm_medium=video&utm_campaign=${occasion}&utm_content=reel-01`,
    );
  });

  it('links a product, sold out too, with its own name as the campaign', () => {
    for (const slug of ['test-open', 'test-sold']) {
      expect(videoLink({ page: slug, video: 'reel_2.b' }, made)).toBe(
        `${SITE_URL}/products/${slug}/?utm_source=instagram&utm_medium=video&utm_campaign=${slug}&utm_content=reel_2.b`,
      );
    }
  });

  it('takes every listed source and a campaign of one’s own', () => {
    for (const source of VIDEO_SOURCES) {
      const url = new URL(videoLink({ page: occasion, video: 'v1', source, campaign: 'Big-Sale' }, made));
      expect(url.searchParams.get('utm_source')).toBe(source);
      expect(url.searchParams.get('utm_campaign')).toBe('Big-Sale');
    }
    expect([...VIDEO_SOURCES].sort()).toEqual(['facebook', 'google', 'instagram', 'whatsapp', 'youtube']);
  });

  it('gives a hidden, unfinished or unknown page no link and lists the valid ones', () => {
    for (const page of ['test-hidden', 'test-half', 'nothing-here', '']) {
      let message = '';
      try {
        videoLink({ page, video: 'v1' }, made);
      } catch (err) {
        message = (err as Error).message;
      }
      expect(message, page).toContain('No page');
      for (const o of taxonomy.occasions) expect(message).toContain(o.slug);
      expect(message).toContain('test-open');
      expect(message).toContain('test-sold');
      if (page !== 'test-hidden') expect(message).not.toContain('test-hidden');
    }
  });

  it('refuses a source that is not listed and says which are', () => {
    expect(() => videoLink({ page: occasion, video: 'v1', source: 'tiktok' }, made)).toThrow(/instagram, whatsapp/);
  });

  it('refuses a name the site or the order script would change or drop, and says what to do', () => {
    const bad = [
      '',
      'two words',
      'a/b',
      'a&utm_source=x',
      'a#b',
      'रील',
      '-reel',
      '.reel',
      'a'.repeat(61),
      // ten digits read like a phone number, also with signs between them
      '9'.repeat(10),
      `reel-${['2026', '12', '24', '01'].join('-')}`,
      'tk-241226',
    ];
    for (const value of bad) {
      expect(() => videoLink({ page: occasion, video: value }, made), `video ${value}`).toThrow(/video name/);
      expect(() => videoLink({ page: occasion, video: 'v1', campaign: value }, made), `campaign ${value}`).toThrow(/campaign/);
    }
    expect(() => videoLink({ page: occasion, video: 'a'.repeat(60) }, made)).not.toThrow();
  });
});

/** The order script's own test for personal data, read from its source so the two cannot drift apart. */
it('every accepted name passes the order script’s rule for tracking words', () => {
  const gs = (file: string) => readFileSync(join(process.cwd(), 'apps-script', file), 'utf8');
  const body = /function looksPersonal_\(text\) \{[\s\S]*?\n\}/.exec(gs('Checks.gs'))![0];
  const looksPersonal = new Function(`${body}; return looksPersonal_;`)() as (t: string) => boolean;
  const longest = [...gs('Contract.gs').matchAll(/'source\.utm(?:Campaign|Content)': \{[^}]*max: (\d+)/g)].map((m) => Number(m[1]));
  expect(longest).toEqual([60, 60]);
  const rule = new RegExp(/\n\s*utm: '([^']+)'/.exec(gs('Contract.gs'))![1]);
  for (const value of ['reel-01', 'a'.repeat(60), 'Diwali_2027.v2', '9'.repeat(9)]) {
    videoLink({ page: occasion, video: value }, made);
    expect(looksPersonal(value), value).toBe(false);
    expect(rule.test(value), value).toBe(true);
  }
});

describe('the pages that can be linked', () => {
  it('are every occasion and every product that has a page', () => {
    const pages = linkablePages(data.products, taxonomy);
    expect(pages.occasions).toEqual(taxonomy.occasions.map((o) => o.slug));
    expect([...pages.products].sort()).toEqual(products.map((p) => p.slug).sort());
  });
});

describe('the capture in src/scripts/site.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('reads the same four values back from a video link', async () => {
    const link = new URL(videoLink({ page: occasion, video: `Reel_01.${'a'.repeat(52)}`, source: 'youtube', campaign: 'My-Sale_2' }, made));
    const stored = new Map<string, string>();
    vi.stubGlobal('location', link);
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => stored.get(k) ?? null,
      setItem: (k: string, v: string) => void stored.set(k, v),
    });
    vi.stubGlobal('document', { referrer: '', getElementById: () => null, querySelectorAll: () => [], addEventListener: () => {} });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    await import('../../src/scripts/site');
    await vi.dynamicImportSettled(); // it loads its second part by itself, and needs `document` for that

    const entry = JSON.parse(stored.get('tk_entry')!);
    for (const key of ['source', 'medium', 'campaign', 'content']) {
      expect(entry[key], key).toBe(link.searchParams.get(`utm_${key}`));
    }
  });
});

describe('node scripts/video-link.mjs', { timeout: 30_000 }, () => {
  const run = (...args: string[]) =>
    spawnSync(process.execPath, ['scripts/video-link.mjs', ...args], {
      encoding: 'utf8',
      env: { ...process.env, PUBLIC_SITE_URL: SITE_URL },
    });

  it('prints the link and nothing else', () => {
    const got = run(occasion, 'reel-01');
    expect(got.status, got.stderr).toBe(0);
    expect(got.stdout).toBe(`${videoLink({ page: occasion, video: 'reel-01' }, data)}\n`);
  });

  it('takes --source and --campaign', () => {
    const got = run(occasion, 'reel-01', '--source', 'whatsapp', '--campaign=offer-1');
    expect(got.status, got.stderr).toBe(0);
    expect(got.stdout).toContain('utm_source=whatsapp&utm_medium=video&utm_campaign=offer-1&utm_content=reel-01');
  });

  it('exits 1 for an unknown page and lists the valid ones, without a stack trace', () => {
    const got = run('nothing-here', 'reel-01');
    expect(got.status).toBe(1);
    expect(got.stdout).toBe('');
    expect(got.stderr).toContain(occasion);
    expect(got.stderr).not.toContain('at ');
  });

  it.each([
    ['nothing', [], 'Use: node'],
    ['no video name', [occasion], 'Use: node'],
    ['a name with spaces', [occasion, 'my', 'reel'], 'Use: node'],
    ['an unknown option', [occasion, 'reel-01', '--sauce', 'x'], 'Use: node'],
    ['an option without a value', [occasion, 'reel-01', '--campaign'], 'Use: node'],
    ['an empty campaign', [occasion, 'reel-01', '--campaign='], 'cannot be used: use English letters'],
  ])('exits 1 and says what to do for %s', (_, args, hint) => {
    const got = run(...args);
    expect(got.status).toBe(1);
    expect(got.stdout).toBe('');
    expect(got.stderr).toContain(hint);
    expect(got.stderr).not.toContain('node:');
  });
});

const DIST = join(process.cwd(), 'dist');
const built = existsSync(join(DIST, 'index.html'));
if (!built) console.warn('video-links: the built-page test is skipped, dist/ is missing. Run `npm run build` first.');

describe.skipIf(!built)('the built site', () => {
  it('has a page behind every link the tool can print', () => {
    const pages = linkablePages(data.products, taxonomy);
    for (const page of [...pages.occasions, ...pages.products]) {
      const { pathname } = new URL(videoLink({ page, video: 'v1' }, data));
      expect(existsSync(join(DIST, pathname, 'index.html')), pathname).toBe(true);
    }
  });
});
