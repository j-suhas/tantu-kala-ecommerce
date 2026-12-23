# Task brief: VIDEO-1, one link per video

Rewritten by the lead on 23 Dec from `work/R2/VIDEO-1/brief.md`. This version wins.

- Requirement ID: RCH-4 (UTM convention, METRICS section 4)
- Role: tk-data   Release: launch   Risk: low   Size: S
- Branch: `task/VIDEO-1-links` · PR base: `release/launch`
- Depends on: L7-1 (capture), L2-1 (festival pages). Together with neither.

## Goal

Suhas makes a link for a video with one command. The link opens the right page, and the order later shows which video brought the customer.

## What to build

1. `src/lib/video-links.ts`, pure: takes an occasion or a product, a source, a campaign and a video name. Returns the full address from `SITE.url` and the helpers in `urls.ts`, with `utm_source`, `utm_medium=video`, `utm_campaign` and `utm_content` (the video name).
2. Allowed values are the ones the L7-1 capture keeps: letters, digits, `.`, `_`, `-`, at most 80 characters. Anything else is an error that says what to change. Sources: `instagram`, `whatsapp`, `google`, `youtube`, `facebook`.
3. `scripts/video-link.mjs`: `node scripts/video-link.mjs diwali reel-01` prints the link. `--source` and `--campaign` are optional; the defaults are `instagram` and the occasion name. An unknown page lists the valid ones.
4. `work/VIDEO-1/LINKS.md`: how to make a link, in plain words with three real examples. The lead moves it into `docs/v2/guides/ADD-CONTENT.md`.

METRICS lists `bio|post|story|broadcast|ads` as mediums. `video` is new: DEFAULTS row 31.

## Acceptance criteria

- [ ] Every link the tool prints is a page in `dist/` (tested for all occasions and all visible products).
- [ ] A test runs the L7-1 capture rule on a video link and gets the same four values back.
- [ ] A festival without an active campaign still opens the year-round page.
- [ ] No built page changes.
