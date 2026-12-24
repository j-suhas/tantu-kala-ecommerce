import type { APIRoute } from 'astro';
import { products } from '../data/products';
import { settingsVersion, source } from '../data/site-data';

/** Which build is online (LLD-07 section 3). `source` says whether the Google Sheet was read (R-49). */
export const GET: APIRoute = () => {
  const body = {
    buildId: import.meta.env.PUBLIC_BUILD_ID || 'dev', // the same as in /pricing.json
    builtAt: new Date().toISOString(),
    gitSha: import.meta.env.PUBLIC_GIT_SHA || '',
    settingsVersion,
    source,
    productCount: products.length,
  };
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
};
