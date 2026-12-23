# Task brief: VIDEO-1, a landing link per video

- Requirement IDs: RCH-3, RCH-4 (UTM convention; METRICS section 4 "Channels and attribution")
- Decisions: D-132 (R2 prepares landing pages whose links go on marketing videos later), D-120, D-110
- Role: frontend   Release: R2   Risk: low   Size: S
- Branch: `task/VIDEO-1-landing-links`
- Depends on: L2-1 (campaign page), L7-1 (UTM capture). Note the backlog lists L7-1 after VIDEO-1; build L7-1 first.

## Why

Each marketing video needs one link that opens the right festival or product page and tells the owner which video brought the visitor. The links are attached to videos later; R2 only makes the pages and the convention ready.

## What to produce

1. One stable URL per campaign page: `/occasions/<occasion>/` (LLD-01 R-2). A video link is that URL plus the UTM parameters. The page must be reachable and correct with and without them, and the canonical never contains them (LLD-01 section on tracking parameters).
2. A link builder in `src/lib/urls.ts`' neighbour (new file `src/lib/video-links.ts`, pure): `videoLink({ occasion | product, source, campaign, content })` returns the full URL with `utm_source`, `utm_medium=video`, `utm_campaign`, `utm_content` as METRICS section 4 defines. Check METRICS section 4 before choosing values; if it does not define a video medium, use `video` and flag it (assumption).
3. A small owner-facing doc `work/R2/VIDEO-1/LINKS.md` (generated example links, how to make one by hand, what each parameter means), written in plain language and passed through `humanize`.
4. Test that the first-touch script (from L7-1) stores the four UTM values for a video link and that a link with no UTM stores only the referrer and landing path.
5. If the campaign for the occasion is not active, the link still lands on the year-round occasion page (never a 404); test it.

## Files

- Create: `src/lib/video-links.ts` (+ test), `e2e/video-1-landing.spec.mjs`, `work/R2/VIDEO-1/{LINKS.md,plan.md,handoff.md}`
- Change: nothing else expected; if `urls.ts` needs a helper, stop and report (it belongs to the lead)
- Not to touch: `src/lib/types.ts`, `package.json`, `apps-script/*`, `public/_headers`, `.claude/`, `.github/`

## Done means

- [ ] Standard checks pass; the spec passes on `android-small` and `iphone`.
- [ ] A link with UTM opens the page and `sessionStorage` holds the UTM values (first touch wins; later pages do not overwrite).
- [ ] The built page's canonical URL and `og:url` have no query string.
- [ ] Inactive-campaign and unknown-occasion cases behave as stated (year-round page; real 404 for an unknown slug).
- [ ] `LINKS.md` has at least three real example links built from the actual config and a worked UTM table.

## Needs from the owner

- Nothing to build. To use it he later supplies, per video: its name and the festival or product it points to (no videos exist yet, D-120). Also: confirm the UTM naming in METRICS section 4 is the one he wants (assumption: yes).

## Estimate

Tokens (estimate, not measured): about 100k. Effort: low. Reason: a pure function, one doc and tests on top of L7-1.
