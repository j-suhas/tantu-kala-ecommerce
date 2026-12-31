# Plan: SEO-F part 1, robots.txt

Brief: D-57 (allow AI search and user requests, block AI training), SEO-12, SEO.md §7.2 point 6. Crawler names come from each vendor's own page, read on 23 Dec 2026 (table in `handoff.md`). Agent: lead. Part 2, the "Good to know" blocks, waits for CONTENT-FW.

## Step 1: test
`tests/unit/robots.test.ts`: calls the endpoint; the training crawlers are blocked, everything else is allowed, the names we must never block are not named, one sitemap line.
Verify: fails on today's file.

## Step 2: `src/pages/robots.txt.ts`
Verify: the test, build, `dist/robots.txt`, every `check:*`.

Done when: tests green, reviewed. For Suhas: Cloudflare's AI Crawl Control must match (launch checklist).

Approved: lead, 23 Dec 2026
