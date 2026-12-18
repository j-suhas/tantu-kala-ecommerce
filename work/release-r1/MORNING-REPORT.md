# Morning report, R1 night of 18 Dec 2026

Read this first. Everything is on the `release/r1` branch (pushed). Nothing was pushed to `main` or `v2`, nothing was deployed, and no secret or customer record was touched.

## What is done and where

| Item | State | Where |
| --- | --- | --- |
| FIX-1 checkout and order fixes | Merged (929e94c) | Names in Marathi, Hindi and Tamil work; a typed `=` or `+` at the start of a field stays text in the Sheet; a repeated order gives one row; quantity, stale-cart and reload bugs fixed |
| New `Code.gs` on the TEST script | You pasted it; 5 of 5 checks passed | `work/release-r1/test-sheet-checks.md` |
| PH-1 photos | 16 photos cleaned of the sparkle (merged, 3be31f8) | `work/PH-1/before-after-1.jpg` to `-3.jpg` |
| DZ-2a design patterns sheet | Merged | `docs/design/mockups/patterns.html` |
| F-2 content checks | Merged; default run passes, `--strict` fails until tags exist | `scripts/validate-content.mjs` |
| RT-1 URL builders, URL registry, redirects | Merged | `src/lib/urls.ts`, `src/data/url-registry.json` |
| C-1 part 1 tagging proposal | Merged as a proposal only; no product data changed | `work/C-1/tag-proposal.md` |
| S-14 stricter personal-data scanner | Merged after a security review: first pass asked for changes (2 Major, 7 Minor), all fixed, re-check approved | `scripts/ci/check-pii.mjs`, `work/S-14/review.md` |
| SEO-C SEO lint over the built site | Merged after a review (approve; 8 Minor, 3 Nit, the ones that matter fixed). Today's site: 31 pages, 0 errors, 1 warning (one product title is 61 characters) | `scripts/ci/seo-lint.mjs`, `npm run check:seo` |

Vitest on `release/r1`: 318 passed (16 files); node:test for the order script: 39 passed and 2 old todo; the build passes; `check-pii` passes.

## What each check found (short)

- **Test Sheet (new Code.gs):** the Devanagari name was recorded intact; an address starting with `=` was stored as text; quantity 1.5 and an unknown item were flagged MISMATCH and the email said "Check items"; one order sent twice gave one row. A sold-out item was not tested live (local tests only).
- **Scanner (S-14):** the stricter scanner found three real tracked files (a Script ID and two spaced fake phone examples); they were reworded. The merged RT-1 files later tripped it too and were fixed the same way. That is the scanner working as meant.
- **Photos:** two photos (shankh-blossom-rakhi-purple-peach, pastel-rainbow-rakhi-set) may still show a very faint sparkle; crescent-evil-eye-rakhi-navy has a soft patch at 3x zoom. The product itself is untouched.

## Night cost (read with the usage tool)

| Window | 5-hour reading | Weekly |
| --- | --- | --- |
| Start of night | 14% | 39% |
| Window 1 end (00:40) | 62% | 45% |
| Window 2 mid-way (01:40) | 41% | 51% |
| Window 2 end (05:37, last reading before the reset) | 48% | 52% |
| Window 3 start (06:37) | 2% (resets 11:20) | 52% |

Window 2 used about 48 points of the 5-hour limit and the weekly limit rose 7 points over the whole night (39% to 52%). From 01:40 on nothing ran but the hourly ticks.

Subagent tokens tonight, roughly: DZ-2a build 120k, F-2 about 135k, RT-1 about 150k, S-14 about 76k plus review 86k, fix round 91k and re-check 110k, SEO-C build 91k plus review 68k, C-1 proposal 50k, other reviewers 66k to 85k each. No five-tester pass was run for PH-1, DZ-2a, F-2, RT-1, S-14 or SEO-C (ruling D-72, budget); the release pass must cover them.

## What the hooks blocked (quoted)

1. "Blocked by Tantu Kala guardrails: worker agents stay on their own task branch; the lead combines release branches." (a worker's `git switch -c ... origin/release/r1`)
2. "Blocked by Tantu Kala guardrails: shell commands may not change protected files; use Edit/Write inside your scope or hand back to the lead." (plain reads with `2>&1` next to a `.claude/` path; a `node -e` with `=>`; a shell command with `>`; an `rm`; long chained commands)
3. "Blocked by Tantu Kala guardrails: plain force-push is forbidden; use --force-with-lease on your own task branch." (my `git branch -f`; nothing ran)
4. "Blocked by Tantu Kala guardrails: reading or writing .env files is forbidden." (a command whose text only named an env file; redone with Edit and Write)
5. "Blocked by Tantu Kala guardrails: git clean is lead-only." (the F-2 builder)
6. The reviewer's shell is read-only (git blocked); the content agent has no shell at all.
7. A builder's write to a scratch file was refused with "...\scratchpad\peek.mjs is outside the repository. Propose the change in your handoff note instead." (the testers are told elsewhere to use that folder, so the two instructions disagree). The same builder's `node -e` with an inline script got the "shell commands may not change protected files" message again.
8. The same "plain force-push is forbidden" message fired a second time on a chained command that held `git worktree remove --force` next to a `git push` (the word `--force` anywhere in a push command trips it). Nothing ran; I split the command.

I worked around none of them: each time I used the Edit or Write tool or split the command.

## Questions for you (at most three, most blocking first)

1. **Paste the same `Code.gs` into the LIVE Apps Script now.** Until you do, anyone can put a formula into your live order sheet. The file is the one already tested on the test script (`apps-script/Code.gs` on `release/r1`).
2. **Fonts (IN-42), the one answer that unblocks every page task.** May I download Fraunces (headlines) and Karla (body text), both open-licence fonts, so the site serves them itself? Is Karla fine for body text, or do you prefer Work Sans? Until you say yes, F-3 (tokens, fonts, base layout) cannot start, and F-4, L1-1, L1-2, L7-1 and L8-1 wait behind it. I will state the exact files, source and sizes before I save anything.
3. **Five one-word tagging questions** (IN-41, `work/C-1/tag-proposal.md` section 2): moti bracelet rakhis as Rakhi or also Jewellery, and everyday or festival only; Bhaiya Bhabhi set piece count; should the three sets also sit under Gifts & combos; do all 26 ship as standard. Nothing is applied until you answer.

Also waiting, not blocking: the AI-background wording (IN-38): may `PRODUCT.md` line 40 be reworded to "the piece in the photo is never AI-made or changed; backgrounds and lighting may be", and do you want a one-line note on the site? I have not checked whether a rule on labelling AI images applies to you.

Other open items are in `docs/v2/product/OWNER-INPUTS.md` (IN-37 error colour, IN-39 three photos to eyeball, IN-40 pattern sheet gaps) and `work/release-r1/CHECKPOINT-0055.md`.

## What waits, and why

F-3 (fonts: downloads need your yes), F-4, L1-1, L1-2, L7-1, L8-1 (pages: blocked on IN-34 to IN-36 and IN-40), DZ-2b (IN-34), SEO-A (Q-21, Q-23), PB-1 (touches the Apps Script, you push), C-1 part 2 (needs IN-41). The release test pass (five or more testers, about one full 5-hour window) and `UAT.md` wait for those. Also: the Node version for `--strict` (`engines` and `.nvmrc`), which order-reference format is real (LLD-04 against LLD-06), and a check of the `_redirects` rules on a preview deploy.

## Lesson for the lead

A stricter checker has to be run on the merged release tree, not only on its own branch: it failed on files other tasks added, and on the old tests that encoded the old behaviour. Check a worker's tool set before giving it a shell step. Also: a guard script that exits 0 without printing anything looks like a pass. Four of our CI scripts did exactly that when started through a link (the SEO-C reviewer found it; all four are fixed and tested). Package scripts `check:seo`, `check:urls`, `check:content` and `gen:redirects` are wired; none is part of `npm run build` yet.
