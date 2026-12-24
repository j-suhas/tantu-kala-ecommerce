// The one door to the shop's settings and reviews for pages (PB-1). The generated file is made up here, so
// the test does not depend on what the last build left behind.
import { describe, expect, it } from 'vitest';
import { SETTINGS } from '../../src/config/settings.mjs';
import { choose } from '../../src/data/site-data';
import sample from '../../src/data/fixtures/site-data.sample.json';

describe('site data', () => {
  it('without a generated file: the committed settings and no reviews', () => {
    expect(choose({})).toEqual({ settings: SETTINGS, reviews: [], settingsVersion: 'committed', source: 'defaults' });
  });

  it('with one: what the file holds', () => {
    const data = { ...sample, source: 'sheet' as const };
    expect(choose({ './generated/site-data.json': data })).toEqual(data);
  });

  it('gives pages the four values', async () => {
    const door = await import('../../src/data/site-data');
    expect(Object.keys(door).sort()).toEqual(['choose', 'reviews', 'settings', 'settingsVersion', 'source']);
  });
});
