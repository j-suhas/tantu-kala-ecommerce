import type { APIRoute } from 'astro';
import { SITE } from '../config/site.mjs';

/**
 * robots.txt as an endpoint so the Sitemap URL always tracks SITE.url
 * (no hard-coded domain to forget updating at deploy).
 *
 * D-57: AI training crawlers are asked to stay away. Search engines, AI search, pages opened for a
 * person and link previews are allowed by "*" and need no line. The names come from each vendor's own
 * page (work/SEO-F/handoff.md, 23 Dec 2026). They change, so check there before adding one.
 * Google-Extended does not touch Google Search, but Google also stops using our pages to
 * back up answers in the Gemini app (DEFAULTS row 35). Cloudflare's AI Crawl Control has to say the same as this file.
 */
const TRAINING = [
  'GPTBot',
  'ClaudeBot',
  'Google-Extended',
  'Applebot-Extended',
  'meta-externalagent',
  'Amazonbot',
  'CCBot',
];

export const GET: APIRoute = () => {
  const body = [
    ...TRAINING.map((bot) => `User-agent: ${bot}`),
    'Disallow: /',
    '',
    'User-agent: *',
    import.meta.env.PUBLIC_PREVIEW === '1' ? 'Disallow: /' : 'Allow: /', // a preview is not for search engines
    '',
    `Sitemap: ${new URL('/sitemap-index.xml', SITE.url).href}`,
    '',
  ].join('\n');
  return new Response(body, { headers: { 'content-type': 'text/plain' } });
};
