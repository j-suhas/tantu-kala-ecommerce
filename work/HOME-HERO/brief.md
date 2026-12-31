# Brief: HOME-HERO, new home page hero

Decision: D-143 (Suhas, 29 Dec 2026, in chat). Release: `release/hero`. Out: the featured products and the rest of SEASON-1 B, product content, anything of #125.

## Picture
- Source: `docs/learning/hero-images/Sunlit yarn trio with marigold petals-2.png` of the main checkout (1672 x 941, git-ignored). Not upscaled, recoloured or retouched. No other file of that folder.
- Web copies in `public/images/home/`: WebP and JPG, several widths, never wider than the source. Full picture, and a 4:3 phone crop: left 0.485, right 0.994, top 0.16, bottom 0.84.
- Alt: "Marigold, red and cream balls of thread with a crochet hook on linen, in soft window light".

## Layout
- 1024 px and wider: photo edge to edge, no maximum width. Height clamp(480px, 37.5vw, 800px), `object-fit: cover`, `object-position: 50% 50%`. The band grows when text is enlarged. Text block over the empty left side: 41% wide, left padding max(24px, 6%), vertically centred. Headline 3.25rem, text 1.125rem, never one word alone on the last line.
- 768 to 1023 px: full photo on top, text below. Below 768 px: phone crop on top, text below.
- Headline, text, the one button and its link stay. No gradient, overlay, text shadow, animation or JavaScript. Umber headline, charcoal text, existing fonts; a new token only for a size that has none.
- The [OWNER] note leaves the hero. The other notes stay.

## Config
- `src/config/seasons.mjs`: one default scene (desktop image, phone image, alt) and an optional scene per season. The default serves every season now.
- A missing file or alt text stops the build with a plain message.
- Comments and `ADD-CONTENT.md` say exactly what works after this task, with a copy-paste example.

## Done
- 320, 390, 768, 1024, 1440, 1920, 2560 px: no empty strip beside the photo, no text on an object. Up to 1920 px no ball, hook, thread or petal is cut; at 2560 px only petals and loose thread ends may be.
- Contrast on the real pixels behind the text at least 4.5:1 at the worst spot. If not: tell Suhas, no overlay.
- 200% text works, also at 1024 px, and never runs over the yarn. Lighthouse mobile performance 90 or more. Only the hero loads with high priority; phones fetch only the phone crop.
- Unit tests: default scene, season scene, missing file, missing alt. All suites pass. Testers: tk-test-device and tk-test-look.
