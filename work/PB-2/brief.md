# Task brief: PB-2, publish from the Sheet

- Design: LLD-07 (all of it; §4 the settings), D-68 (P-1 to P-5)   Release: launch   Risk: high (money, deploy address)
- Role: tk-apps-script, Opus · Branch: `task/PB-2-publish` · PR base: `release/launch`
- Read also: `work/PB-1/handoff.md` (the list for PB-2: as strict as the build, name the row), `work/F-6/handoff.md`

## What to build

1. Own files `apps-script/Publish.gs` (and one for the settings check if that reads better). Menu items: Check, Publish, Is it live?, Restore the last publish.
2. **Check**: the Settings tab and approved reviews by the same rules as the build (`src/lib/settings-schema.ts`). One set of made-up cases runs through both, so they cannot drift apart. Each mistake names its row and what to write.
3. **Publish**: check first, then a snapshot, then one call to the deploy address, then a line in the Publish log. Not twice in a few minutes.
4. **Is it live?**: compares `/build.json` of the site with what was published.
5. **Restore**: puts an earlier snapshot back through the same check. Never a code change, never the UPI ID (P-3).
6. Plain Google dialogs only, as in OPS-MENU part A (`Owner.gs` on `task/OPS-MENU-a-daily`; merge that branch into yours for the work if it is not on `release/launch` yet).
7. README for the owner: where the address is put (Script Properties, by Suhas only), what each window means.

## Threats, each with a test

R-32, R-33, R-41, R-46, R-48, R-49. The deploy address never appears in a log, window, email, error or test. Agents never set or call a real one.

## Acceptance

- [ ] One failing case for each settings key, the same verdict in Sheet and build.
- [ ] Every fault (no address, Google down, the site down, a bad reply, a Sheet sorted meanwhile) ends in one true sentence and a log line; nothing half published is called published.
- [ ] The test project refuses an address named for production.
- [ ] 15-minute steps for the test Sheet in the handoff.

## Not to touch

`Menu.gs`, `Contract.gs`, other `.gs` files, `tests/gs/harness.mjs`, `src/`. Lines needed there go as a patch in the handoff. No new npm package.
