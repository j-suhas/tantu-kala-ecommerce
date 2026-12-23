import { describe, expect, test } from 'vitest';
import { GET } from '../../src/pages/robots.txt.ts';

const text = await ((await (GET as any)({})) as Response).text();

/** What a crawler that follows the rules (RFC 9309) reads: its own group, or the "*" group. */
function mayCrawl(bot: string): boolean {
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
  const rules = (own.length ? own : groups.filter((g) => g.bots.includes('*'))).flatMap((g) => g.rules);
  return !rules.includes('disallow /');
}

describe('robots.txt (D-57)', () => {
  test.each(['GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'meta-externalagent', 'Amazonbot', 'CCBot'])(
    'asks the training crawler %s to stay away',
    (bot) => expect(mayCrawl(bot)).toBe(false),
  );
  // Blocking one of these would cost us search results, shopping results, AI answers or link previews.
  test.each([
    'Googlebot', 'Googlebot-Image', 'Storebot-Google', 'Bingbot', 'Applebot', 'facebookexternalhit', 'WhatsApp',
    'OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User',
    'meta-webindexer', 'meta-externalfetcher', 'Amzn-SearchBot', 'Amzn-User', 'some-new-bot',
  ])('lets %s in', (bot) => expect(mayCrawl(bot)).toBe(true));

  test('names the sitemap once, with the full address', () => {
    expect(text.match(/^Sitemap: https?:\/\/\S+\/sitemap-index\.xml$/gm)).toHaveLength(1);
  });
});
