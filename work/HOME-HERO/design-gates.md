# HOME-HERO: design gates

Mockup: `docs/design/mockups/home-hero.html`. Measured 29 Dec with Playwright Chromium, headless (no scrollbar), real fonts loaded. 200% means `html { font-size: 200% }`.

## Numbers

Band is the hero height in px. Gap is the space between the text or button and the nearest object on the picture. Contrast is the darkest pixel behind the text: headline / paragraph. No width had horizontal scroll.

| Width | Band 100% | Gap, contrast (100%) | Objects cut (100%) | Band 200% | At 200% |
| --- | --- | --- | --- | --- | --- |
| 320 | 530 | text below | none | 905 | clean |
| 360 | 535 | text below | none | 935 | clean |
| 390 | 520 | text below | none | 906 | clean |
| 412 | 537 | text below | none | 849 | clean |
| 768 | 660 | text below | none | 796 | clean |
| 1023 | 803 | text below | none | 939 | clean |
| 1024 | 480 | 137, 5.94 / 7.97 | none | 962 | hook 103 px, two petals 84 and 77 px cut |
| 1100 | 480 | 173, 6.32 / 8.02 | none | 962 | hook 76 px, two petals 57 and 51 px cut |
| 1280 | 480 | 197, 6.00 / 7.84 | none | 785 | none cut, gap 154 |
| 1440 | 540 | 223, 6.35 / 7.60 | none | 728 | none cut, gap 219 |
| 1920 | 720 | 356, 6.13 / 7.84 | none | 720 | none cut, gap 326 |
| 2560 | 800 | 659, 6.19 / 8.00 | petals top and bottom, two thread ends | 800 | same as 100%, gap 394 |

At 100% no headline or paragraph ends in a single word. At 200% the headline can end on "threads" alone (320 to 390, and 1024 to 1440). The longest word fits its column at 1024 and 200%. Button height 48 px (96 px at 200%).

## Gates

- Floor: pass for contrast, scroll, tap target, tokens, alt text, no motion, no `vh` heights (`37.5vw` only). Focus ring is the existing umber one; not checked by keyboard here.
- Reflex: no overlay, gradient, shadow, radius on the photo or centred stack.
- Reflex waiver: `Waive: real product photos only — brief D-143 — the owner chose this picture for the hero; it shows materials, not a product for sale.` It is a scene made with AI, allowed as atmosphere only (D-143).
- Finish: paragraph capped at 34em. At 768 to 1023 the left half of the full picture is empty linen above the text. At 1920 and up the text starts further left than the centred content below (6% padding, per the brief). At 2560 the 1672 px picture is shown about 1.5 times larger than its pixels.

## Critique (1 to 5)

Purpose 4, Hierarchy 5, Specificity 4, Restraint 5, Mobile 4, Truth 4. Weakest: on a phone the button sits below the picture, at about 570 px from the top at 360 wide, which is still inside an 800 px screen.

## Not checked

Real Android phone, Instagram and WhatsApp in-app browsers, Lighthouse, fallback fonts, Safari and Firefox. `text-wrap: balance` needs Chrome 114 or newer; without it the headline at 1024 would leave "threads" alone.

## Lead

Approved: lead, 29 Dec 2026, with two changes. The picture stays centred (`object-position: 50% 50%`), as Suhas wrote; tk-design proposed 65%, which changes nothing at normal text size. The numbers at 200% in the table were measured with 65%: at 1024 px the centred picture loses about 206 px on the right: most of the hook, two petals and 94 px of the cream ball. The paragraph uses `balance` like the headline, because more browsers know it.
