import { describe, expect, test, vi } from 'vitest';
import { SITE } from '../../src/config/site.mjs';
import { GET } from '../../src/pages/robots.txt.ts';

const text = await ((await (GET as any)({})) as Response).text();

/** The rules a crawler finds for itself (RFC 9309): those of its own group, or of the "*" group. */
function rulesFor(bot: string): string[] {
  const groups: { bots: string[]; rules: string[] }[] = [];
  let open = false;
  for (const line of text.split('\n').map((l) => l.replace(/#.*/, '').trim()).filter(Boolean)) {
    const [name, value] = [line.slice(0, line.indexOf(':')).toLowerCase(), line.slice(line.indexOf(':') + 1).trim()];
    if (name === 'user-agent') {
      if (!open) groups.push({ bots: [], rules: [] });
      groups.at(-1)!.bots.push(value.toLowerCase());
      open = true;
    } else if (name === 'allow' || name === 'disallow') {
      groups.at(-1)!.rules.push(`${name} ${value}`);
      open = false;
    }
  }
  const own = groups.filter((g) => g.bots.includes(bot.toLowerCase()));
  return (own.length ? own : groups.filter((g) => g.bots.includes('*'))).flatMap((g) => g.rules);
}

describe('robots.txt (D-57, D-145)', () => {
  test.each(['GPTBot', 'ClaudeBot', 'Applebot-Extended', 'meta-externalagent', 'Amazonbot', 'CCBot'])(
    'asks the training crawler %s to stay away',
    (bot) => expect(rulesFor(bot)).toEqual(['disallow /']),
  );
  // Blocking one of these would cost us search results, shopping results, AI answers or link previews.
  test.each([
    'Googlebot', 'Googlebot-Image', 'Storebot-Google', 'Bingbot', 'Applebot', 'facebookexternalhit', 'WhatsApp',
    'OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User',
    'meta-webindexer', 'meta-externalfetcher', 'Amzn-SearchBot', 'Amzn-User', 'some-new-bot',
    'Google-Extended', // D-145: the Gemini app may use and name our pages
  ])('lets %s in', (bot) => expect(rulesFor(bot)).toEqual(['allow /']));

  test('names the sitemap once, with the full address', () => {
    const lines = text.match(/^[ \t]*sitemap:.*$/gim);
    expect(lines).toEqual([`Sitemap: ${new URL('/sitemap-index.xml', SITE.url).href}`]);
  });
});

test('a preview asks every search engine to stay away (REL-E)', async () => {
  vi.stubEnv('PUBLIC_PREVIEW', '1');
  const preview = await ((await (GET as any)({})) as Response).text();
  vi.unstubAllEnvs();
  expect(preview).toContain('User-agent: *\nDisallow: /');
  expect(text).toContain('User-agent: *\nAllow: /');
});
