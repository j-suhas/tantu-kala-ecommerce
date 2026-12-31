// /build.json, and settings of the Sheet arriving in /pricing.json (PB-1).
import { afterEach, describe, expect, it, vi } from 'vitest';
import sample from '../../src/data/fixtures/site-data.sample.json';

vi.mock('../../src/data/site-data', () => ({ ...sample, source: 'sheet' }));
import { GET as build } from '../../src/pages/build.json';
import { GET as pricing } from '../../src/pages/pricing.json';

const read = async (get: typeof build) => JSON.parse(await (await get({} as never)).text());
afterEach(() => vi.unstubAllEnvs());

describe('/build.json', () => {
  it('has exactly these fields', async () => {
    vi.stubEnv('PUBLIC_BUILD_ID', 'sample-build-1');
    vi.stubEnv('PUBLIC_GIT_SHA', 'sample-sha');
    const { builtAt, ...rest } = await read(build);
    const { products } = await read(pricing);
    expect(rest).toEqual({ buildId: 'sample-build-1', gitSha: 'sample-sha', settingsVersion: 'TKSAMPLEDATA-1', source: 'sheet', productCount: products.length });
    expect(Number.isNaN(Date.parse(builtAt))).toBe(false);
  });

  it('shows the same build ID as /pricing.json', async () => {
    for (const id of ['', 'sample-build-1']) {
      vi.stubEnv('PUBLIC_BUILD_ID', id);
      expect((await read(build)).buildId).toBe((await read(pricing)).buildId);
    }
  });
});

it('/pricing.json carries the settings of the Sheet, not the committed ones', async () => {
  expect((await read(pricing)).settings).toEqual(sample.settings);
});
