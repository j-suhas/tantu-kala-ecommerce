# Handoff: SEO-F part 1, robots.txt

Read on 23 Dec 2026 from each vendor's own page, through a tool that summarises pages, so wording is not checked letter by letter.

| Name | Vendor says it is for | Here | Source |
| --- | --- | --- | --- |
| GPTBot | training | blocked | https://developers.openai.com/api/docs/bots |
| OAI-SearchBot, ChatGPT-User | ChatGPT search; a page a person asked for | allowed | same |
| ClaudeBot | training | blocked | https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler |
| Claude-SearchBot, Claude-User | search; a page a person asked for | allowed | same |
| Google-Extended | training, and grounding outside Google Search | blocked, see below | https://developers.google.com/crawling/docs/google-extended |
| Googlebot, Googlebot-Image | Google Search and Images | allowed | https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers |
| Storebot-Google | Google Shopping | allowed | https://developers.google.com/crawling/docs/crawlers-fetchers/google-special-case-crawlers (seen in search results only) |
| PerplexityBot, Perplexity-User | search; a page a person asked for | allowed | https://docs.perplexity.ai/guides/bots |
| Applebot-Extended | opt-out from training, does not crawl | blocked | https://support.apple.com/en-us/119829 |
| Applebot | Siri, Spotlight and Safari search | allowed | same |
| meta-externalagent | training or product indexing | blocked | https://developers.facebook.com/documentation/sharing/webmasters/web-crawlers |
| facebookexternalhit, meta-webindexer, meta-externalfetcher | link previews; AI search; a page a person asked for | allowed | same |
| Amazonbot | improving Amazon products, may train | blocked | https://developer.amazon.com/amazonbot |
| Amzn-SearchBot, Amzn-User | search; a page a person asked for | allowed | same |
| CCBot | a public archive of web pages, widely reused; the vendor does not say "training" | blocked (our judgement) | https://commoncrawl.org/ccbot |
| Bytespider | could not be confirmed on ByteDance's own page | left out | none |

**Trade-offs:** `meta-externalagent`, `Amazonbot` and `CCBot` do more than training (product indexing, product improvement, a public archive), so blocking them may cost a little visibility there. The larger one: Google has one switch for training and for using a site to back up answers in the Gemini app. D-57 says block training, so it is blocked. Google Search and its AI Overviews are not affected, says Google. Removing `Google-Extended` from the list reverses it.

**Limits:** `robots.txt` is a request. Fetchers that open a page for a person may ignore it.

**For Suhas (launch checklist):** Cloudflare's AI Crawl Control on the `embox.in` zone must say the same. It can block at the edge whatever this file says.

**Not checked:** the live site, Cloudflare's settings, Bing's own page.

**Lesson for the lead:** one name can hold two purposes. "Block training" then has a price, and the owner should see it.
