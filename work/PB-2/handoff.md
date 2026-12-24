# Handoff: PB-2, publish from the Sheet

Branch `task/PB-2-publish`, **without** the files of OPS-MENU: a hook refuses to bring another branch into a task branch, so I
left it. PB-2 needs none of them. Decisions are in `rulings.md`, the owner's text is the last section of `apps-script/README.md`.

| File | What |
| --- | --- |
| `apps-script/SettingsCheck.gs` | Settings and approved reviews, as strict as the build |
| `apps-script/Publish.gs` | Check, Publish, the deploy address, the tab Publish log |
| `apps-script/Live.gs` | Is it live? |
| `apps-script/Restore.gs` | Restore settings |
| `tests/gs/`: `settings-check`, `publish`, `live`, `restore` and `publish-kit.mjs` | tests; the kit makes windows and web itself, so `harness.mjs` is unchanged |

## Lines for shared files

I tried 1 and 2 once in memory, together with the OPS-MENU files as they were at `a2d4856`: everything loads, no name is
there twice, every menu item has its function. 3 to 5 are not tried.

**1. `Menu.gs`. Without it nothing of PB-2 can be reached.** Before `.addItem('Set up the daily jobs', ...)`:

```js
    .addItem('Check', 'checkBeforePublish')
    .addItem('Publish', 'publishSite')
    .addItem('Is it live?', 'isItLive')
    .addItem('Restore settings', 'restoreSettings')
    .addSeparator()
```

**2. `Actions.gs`, `publicReviews_`: a review with a phone that only the build sees stops every build.** Publish names it now,
but a build started by a code change does not go through Publish. Replace the line `if (isGood && !looksPersonal_(review.text) && ...` by:

```js
    const isPersonal = [review.text || '', name || ''].some(function (text) {
      return looksPersonal_(text) || showsPerson_(text);
    });
    if (isGood && !isPersonal) reviews.push(review);
```

**3. `scripts/ci/check-pii.mjs`, in `RULES` (R-46, tk-data):**

```js
  { name: 'deploy-hook', re: /api\.cloudflare\.com\/client\/v4\/(?:workers\/builds|pages\/webhooks)\/deploy_hooks\/[A-Za-z0-9_-]{8,}/ },
```

With a test in `tests/ci/checks.test.mjs` that puts a made-up address together from parts. The tests here do that already.

**4. `Sheet.gs`, optional:** `'Publish log': ['time', 'version', 'snapshot', 'result']` in `TABS_`, and the same row in LLD-06
section 4 (a test compares them). Then "make missing tabs" makes it and "empty all tabs" archives it, and `openPublishLog_` can
lose its line with `TABS_`.

**5. LLD-07 section 5:** plain windows, no sidebar; the log has a column `result`; Restore does not publish; no automatic look and
no email.

`tests/gs/envelope.test.mjs`: both branches change the two lists of function names. Keep all names of both.

## New permission

None. The call to Cloudflare uses `script.external_request`, which is there.

## Before the steps (Suhas)

1. The lead pushes the test script, as a new version of the same deployment.
2. At Cloudflare: Workers & Pages, the shop, Settings, Builds, Deploy Hooks: one for the branch of the test site.
3. In the **test** script: Project Settings, Script Properties: `DEPLOY_HOOK_TEST` with that address. No `DEPLOY_HOOK_PRODUCTION` there.
4. `SITE_URL` is the site which that hook builds; `PREVIEW_API_URL` and `PREVIEW_BUILD_TOKEN` are set at Cloudflare (PB-1).

## Steps on the test Sheet (about 15 minutes, most of it waiting)

| # | Do | Expect |
| --- | --- | --- |
| 1 | Empty **Settings** below row 1, choose **Check** | A window with 8 missing rows, each with what to write |
| 2 | Fill the 8 rows from the README, then **Check** | "No mistakes found" |
| 3 | `giftWrap.fee` to `501`, **Check**. Then format that cell as plain text, type `30`, **Check** | Its row, "from 0 to 500". Then the help with Format, Number, Automatic. Repair it as it says |
| 4 | Add a row `upi.vpa`, **Publish** | Refused, "Nothing was sent to the site". Delete the row |
| 5 | Rename the property `DEPLOY_HOOK_TEST` to `DEPLOY_HOOK_PRODUCTION`, **Publish** | Refused, names that property. Rename it back |
| 6 | **Publish**, then No | No tab **Publish log**, or no new row in it |
| 7 | **Publish**, then Yes. Look at Cloudflare | "Publishing has started for the TEST site". One row `Sent`. **One** new build |
| 8 | **Publish** again at once | Refused, with the time from which it works |
| 9 | **Is it live?** at once | "Not yet" or "No", never "Yes" |
| 10 | Every minute from the third: **Is it live?** | "Yes" with the time of step 7, the row says `Live`. **Write down the minutes** (LLD-07 says 2 to 4, not measured) |
| 11 | `shipping.standard` to another allowed amount, **Publish**, Yes. **As soon as the window closes**, change it again | Later: "Settings was changed before the build read it", with both amounts. If it says Yes, the build was faster than you |
| 12 | **Restore settings**, `2`, Yes | Old values in **Settings**, the site unchanged. Then **Publish** |
| 13 | **Log** | `publish`, `publish.check`, `publish.live`, `publish.restore` with one word each. No address |

Look at step 7 in the editor too (Executions): the address must not be in the run's record.

## What the stand-in assumes

Read on Cloudflare's page about deploy hooks (24 Dec): the form of the address, the reply, no second build while one waits. From
memory, not looked up: Google does not write the address of a fetch in the record of a run when the script catches the fault; a
number written in a cell with the format plain text becomes text.

## Not closed

- **The build reads the tab, not the snapshot.** Any build takes Settings as it is then, also unpublished changes when Suhas merges
  code. It goes through the build's check, so nothing forbidden goes out, but a price can. Is it live? sees it only when asked. The
  real repair: `site.export` gives the settings of the last snapshot. That changes LLD-07 and `Actions.gs`, so the lead decides. I
  advise it before launch.
- Is it live? cannot see reviews: no page of the site says which ones it has.
- `settingsVersion_` takes the last row of the Publish log. When she sorts that tab, builds get an old version; Is it live? says so.
- A production hook pasted under the name for the test is only noticed from the reply, after one build of the live site.
- When she sorts Settings in the moment between look and write, another row can get a value. Restore sees it and names the row.
- `tests/gs/harness.mjs` answers from memory only for the runs in its list, and the four new ones are not in it. All writes go through
  `inLock_`, which flushes first. Once both branches are together, add the four names to `byOwner` there. I did not run the tests with
  the harness of OPS-MENU.
- One rule has no test that fails without it: Restore also stops when only a row of her own changed and all settings are right
  (`checkWritten_`). I found no way to get there.

## Later

- A phone number written with the minus sign U+2212 passes the build and the Sheet alike (`holdsPhone` in `scripts/site-export.mjs`).
- `Owner.gs` and `Publish.gs` each have a frame for windows and faults. One could go.
- A tab for offers and codes with one row each, in place of the JSON text.

## Lesson for the lead

- Concept: a version number says which publish, not what is in it. "Live" is true only when the prices themselves are compared.
- What to check: ask of every "it worked" which other explanation was ruled out.
- Mistakes made: with a time typed by hand, Is it live? could have said "did not arrive in -2880 minutes". No test failed. I found it by
  breaking rules on purpose: 8 of 37 stayed green. Seven got a test, the eighth changes nothing the owner sees.
