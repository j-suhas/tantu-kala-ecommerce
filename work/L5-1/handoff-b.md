# Handoff: L5-1, the page

- Branch: `task/L5-1-b-page`, not pushed. Rulings 14 to 26 in `rulings.md`, design in `gates.md`, pictures in `screens/`.

## Done

- `/order-status/` in `src/components/status/`, `src/pages/order-status/`, `src/styles/status.css`. It is built only while `STATUS_OPEN` in `src/components/status/open.ts` is true; now it is false.
- `src/scripts/site.ts` starts it, two lines behind the switch.
- Unit tests in `tests/unit/status-view.test.ts`, a test of the closed build in `tests/unit/built-seo.test.ts`, browser tests in `work/L5-1/e2e-proposed/`.

## Patches for the lead (both pass `git apply --check`)

I tried both in a throwaway copy: the closed build has nothing of the page, and the open build passes the build checks, `seo-lint` and the unit tests for pages, addresses and policies.

- `address.patch`, before the page opens: `/order-status/` out of the sitemap, no reference in the address in `src/lib/urls.ts`, and LLD-01 and LLD-02 say the same.
- `links.patch`: "Order status" in the footer and one line in the privacy notice, both only while the switch is open. It touches `SiteFooter.astro` and `privacy.astro`, as L4-1 does.
- Not in a patch, because L3-3 changes the file: a link to `/order-status/` on the screen after an order (`Placed.tsx`), without the reference. The page fills that in by itself.

## To open it

1. The script with `order.status` runs in the place the build is for.
2. Both patches are in, then `STATUS_OPEN = true`.
3. Move the browser tests to `e2e/` and add them to `CI_SPECS`.

A new courier is added in `COURIER_HOSTS_` (`Shipped.gs`) and in `COURIER_HOSTS` (`view.ts`). A test fails when the two differ.

## Threats

| Threat | Test |
| --- | --- |
| R-22 | Wrong phone, wrong reference and nonsense give the same page to the letter |
| R-24 | No reference or phone in the address, storage, console, referrer or any request but the lookup; `noindex`, `no-referrer`, no analytics |
| R-25 | Before the script runs the button is off and the fields have no names; without JavaScript there is no form |
| R-48 | 22 wrong links in the unit test, 5 in the browser; the courier's name is text |

## Later

- `src/lib/api.ts`: a way to cancel, so that the third try does not go out after the page stopped waiting (ruling 21).
- "Write a review" under Delivered, with L5-2.

## Not checked

Real phones, TalkBack and VoiceOver, the browsers inside WhatsApp and Instagram, the real script at Google. One browser test uses the real `.gs` files in the local stand-in. Whether the five courier sites still work at these addresses was not looked up.

## Lesson for the lead

- Concept: a closed page can still change the open ones. The first closed build had no word of the new page in it, and yet every page of the shop loaded two stylesheets in place of one.
- What to check: compare the whole build folder with the one from before, not only the new page's words.
- Mistakes: a test of the courier link failed on the iPhone engine, passed alone, and failed again. I had already written down a cause without proof (a refused address). Measured, it was the page's own guard against double taps: the test tapped the link 0.2 seconds after "Check status", at the same place. The tests now wait like a person.

## Checked

- Browser, one worker each: 75 of 75 on Android 360, iPhone (WebKit) and desktop.
- Vitest 4,016 passed, 1 todo. `test:uat` 88 passed, 12 todo. All eight `check:*` pass.
- Closed build against the build from before: only the build number and time differ.
- Script of the page: 7,381 bytes gzipped of its own, 12,831 with Preact and shared parts.
