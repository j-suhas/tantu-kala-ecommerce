// site.export: settings and approved reviews from the tabs, for the build only (LLD-06 section 3).
import { describe, expect, test } from 'vitest';
import { contract, EMAIL, load, PHONE } from '../contracts/load.mjs';
import { settingsCases } from '../fixtures/settings-cases.mjs';
import { comparable, example, NOON, problemsOf, readyScript } from './harness.mjs';
import { putPublish } from './publish-kit.mjs';

const ASK = example('site.export', 'settings and reviews').request;
const GOOD = example('site.export', 'settings and reviews').reply.data;
const review = (over = {}) => ({ id: 'RV-260101-AAAA', key: 'k', payloadHash: 'h', ref: 'TK-260101-AAAA', createdAt: new Date(NOON), products: 'sample-rakhi-red', productSlug: 'sample-rakhi-red', rating: 5, text: 'Sample review text.', displayName: '', consent: true, photosFolderUrl: '', photoCount: 0, approved: true, ...over });
const script = ({ settings = GOOD.settings, reviews = [] } = {}) => {
  const s = readyScript();
  // The open tab says something else: it must never go out.
  s.seed('Settings', { key: 'shipping.standard', value: 5, notes: '' });
  for (const r of reviews) s.seed('Reviews', r);
  s.seed('Publish log', { time: new Date(NOON - 1000), version: 'older', snapshot: '{}', result: 'Live' });
  putPublish(s, { version: 'sample-settings-1', settings });
  return s;
};
const post = (s, r = ASK) => {
  const reply = s.post(r);
  if (r.hp === '') expect(problemsOf('site.export', reply)).toEqual([]);
  return reply;
};

const TWO = [
  review({ displayName: 'Sample reviewer' }),
  review({ approved: false, text: 'not approved' }),
  review({ consent: false, text: 'no consent' }),
  review({ productSlug: '', text: 'no product' }),
  review({ productSlug: 'sample-keychain', rating: 3 }),
];

describe('every example of the contract', () => {
  const setups = {
    'settings and reviews': () => script({ reviews: TWO }),
    'too many tries': () => { const s = script(); s.ctx.take_('token.wrong', 'site.export', 30); return s; },
    'try again': () => { const s = script(); s.g.fail.read = () => { throw new Error('Google is away'); }; return s; },
    'settings in the Sheet are not valid': () => script({ settings: { ...GOOD.settings, shipping: { standard: '89', freeAbove: 599 } } }),
  };
  for (const c of load('site.export').cases) {
    test(c.id, () => {
      const s = setups[c.id]?.() ?? script();
      expect(comparable(post(s, c.request))).toEqual(comparable(c.reply));
    });
  }
});

describe('the build token', () => {
  const wrong = { ...ASK, payload: { buildToken: 'FAKE-build-token-99999' } };
  test('30 wrong ones, then a refusal; a right one still gets its reply; no Sheet is read for a wrong one', () => {
    const s = script();
    for (let i = 0; i < 30; i++) expect(post(s, wrong).error.code).toBe('NOT_FOUND');
    expect(post(s, wrong).error.code).toBe('RATE_LIMITED');
    expect(s.g.ops.filter((o) => /read (?!Log)/.test(o))).toEqual([]);
    expect(post(s).ok).toBe(true);
  });
  test('BUILD_TOKEN missing or wrong in the setup: always NOT_FOUND', () => {
    for (const value of [undefined, '', 'short', 'x'.repeat(65), 'has space has space has sp']) {
      const s = script();
      if (value === undefined) delete s.g.props.BUILD_TOKEN;
      else s.g.props.BUILD_TOKEN = value;
      for (const buildToken of [value, undefined, '', ASK.payload.buildToken, 'undefined', 'null'])
        expect(post(s, { ...ASK, payload: { buildToken } }).error.code).toBe('NOT_FOUND');
    }
  });
});

test.each(settingsCases)('a published snapshot goes out as it is, or the build stops: $id', ({ settings, ok }) => {
  const reply = post(script({ settings }));
  if (ok) expect(reply.data.settings).toEqual(settings);
  else expect(reply.error).toMatchObject({ code: 'SERVER', retryable: false });
});

test('R-27: only listed fields go out, and a review that could show a person is left out', () => {
  const s = script({ reviews: [
    review({ text: `Call me on ${PHONE}` }), review({ displayName: EMAIL }), review({ rating: 6 }), review({ approved: 'TRUE' }), review({ consent: 1 }),
    review({ createdAt: '2026-01-01' }), review({ text: 'x'.repeat(501) }), review({ productSlug: 'Not A Slug' }), review({ text: 'fine', createdAt: new Date('2026-01-01T19:00:00Z') }),
  ] });
  s.seed('Settings', { key: 'revenueTarget', value: 99999, notes: 'secret' });
  const reply = post(s);
  expect(reply.data.reviews).toEqual([{ productSlug: 'sample-rakhi-red', rating: 5, text: 'fine', date: '2026-01-02' }]);
  expect(JSON.stringify(reply)).not.toMatch(/revenue|99999|TK-|RV-|secret/);
});

test('at most 500 reviews, the newest', () => {
  const s = script({ reviews: Array.from({ length: 502 }, (_, i) => review({ text: `r${i}` })) });
  const { data } = post(s);
  expect(data.reviews).toHaveLength(contract.actions['site.export'].reply.reviews.max);
  expect(data.reviews.at(-1).text).toBe('r501');
});

test('no publish yet: "try again", which the build takes as "use the values of the repository"', () => {
  for (const s of [readyScript(), script()]) {
    const tab = s.sheet('Publish log');
    if (tab.rows.length > 1) s.g.sheets.splice(s.g.sheets.indexOf(tab), 1);
    delete s.g.props.LAST_PUBLISHED;
    expect(comparable(post(s))).toEqual(comparable(example('site.export', 'try again').reply));
  }
});
