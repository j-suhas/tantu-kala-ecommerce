// HOME-HERO (D-143): the big picture on the home page at every width, with the text on or under it.
// Run: TK_UAT_SLOT=3 npx playwright test e2e/home-hero.spec.mjs --project=android-small
import { test, expect } from '@playwright/test';
import { HOME_SCENE, SEASON_HOMES, activeSeason } from '../src/config/seasons.mjs';

test.use({ isMobile: false, hasTouch: false, deviceScaleFactor: 1 });

const WIDTHS = [320, 390, 768, 1024, 1440, 1920, 2560];
const scene = SEASON_HOMES[activeSeason]?.scene ?? HOME_SCENE;
/** Edges of the things in the yarn picture, as parts of the whole picture: left, right, top, bottom. */
const YARN = { left: 890 / 1672, right: 1540 / 1672, top: 165 / 941, bottom: 772 / 941 };
/** The balls and the hook alone, without petals and loose thread ends. */
const SOLID = { top: 212 / 941, bottom: 720 / 941 };

async function open(page, width, zoom = 100) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/');
  if (zoom !== 100) await page.addStyleTag({ content: `html { font-size: ${zoom}% !important; }` });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await document.querySelector('.hero img').decode();
  });
}

/** Boxes in page pixels, and where the whole picture lies behind its window (object-fit: cover, centred). */
const measure = (page) =>
  page.evaluate(() => {
    const box = (r) => ({ left: r.left, right: r.right, top: r.top + scrollY, bottom: r.bottom + scrollY, width: r.width, height: r.height });
    const lines = (el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return [...range.getClientRects()].filter((r) => r.width > 1).map(box);
    };
    const img = document.querySelector('.hero img');
    const window_ = box(img.getBoundingClientRect());
    const ratio = img.naturalWidth / img.naturalHeight;
    const width = Math.max(window_.width, window_.height * ratio);
    const height = width / ratio;
    return {
      hero: box(document.querySelector('.hero').getBoundingClientRect()),
      photo: window_,
      whole: { left: window_.left + (window_.width - width) / 2, top: window_.top + (window_.height - height) / 2, width, height },
      text: [...lines(document.querySelector('.hero h1')), ...lines(document.querySelector('.hero p')), box(document.querySelector('.hero .btn').getBoundingClientRect())],
      view: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth,
      file: img.currentSrc.split('/').pop(),
    };
  });

for (const width of WIDTHS) {
  for (const zoom of width === 2560 || width === 1920 ? [100] : [100, 200]) {
    test(`${width} px, text at ${zoom}%: photo edge to edge, text clear of the yarn`, async ({ page }) => {
      await open(page, width, zoom);
      const m = await measure(page);
      expect(m.photo.left).toBeCloseTo(0, 0);
      expect(m.photo.width).toBeCloseTo(m.view, 0);
      expect(m.scroll, 'no sideways scrolling').toBeLessThanOrEqual(m.view);
      for (const t of m.text) {
        expect(t.left).toBeGreaterThanOrEqual(0);
        expect(t.right).toBeLessThanOrEqual(m.view);
        expect(t.bottom, 'text inside the hero').toBeLessThanOrEqual(m.hero.bottom);
      }
      if (width < 1024) {
        expect(Math.min(...m.text.map((t) => t.top)), 'text under the photo').toBeGreaterThanOrEqual(m.photo.bottom);
        return;
      }
      expect(m.photo.height).toBeCloseTo(m.hero.height, 0);
      const band = Math.min(800, Math.max(480, width * 0.375));
      if (zoom === 100) expect(m.photo.height).toBeCloseTo(band, 0);
      else expect(m.photo.height).toBeGreaterThanOrEqual(band - 1);
      if (scene.image !== 'yarn-trio') return; // another picture has its things elsewhere
      const x = (part) => m.whole.left + part * m.whole.width;
      const y = (part) => m.whole.top + part * m.whole.height;
      expect(Math.max(...m.text.map((t) => t.right)), 'text ends before the yarn').toBeLessThan(x(YARN.left));
      // Text at 200% makes the band taller than the picture at 1024 px, so its right edge is cut there.
      if (zoom !== 100) return;
      const whole = width <= 1920 ? YARN : SOLID;
      expect(y(whole.top)).toBeGreaterThanOrEqual(m.photo.top);
      expect(y(whole.bottom)).toBeLessThanOrEqual(m.photo.bottom);
      expect(x(YARN.right)).toBeLessThanOrEqual(m.photo.right);
    });
  }
}

for (const width of WIDTHS) {
  test(`${width} px: no word alone on the last line`, async ({ page }) => {
    await open(page, width);
    const last = await page.evaluate(() =>
      ['.hero h1', '.hero p'].map((sel) => {
        const node = document.querySelector(sel).firstChild;
        const tops = [...node.data.matchAll(/\S+/g)].map((word) => {
          const range = document.createRange();
          range.setStart(node, word.index);
          range.setEnd(node, word.index + word[0].length);
          return Math.round(range.getBoundingClientRect().top);
        });
        return tops.filter((t) => t === tops.at(-1)).length;
      }),
    );
    for (const words of last) expect(words).toBeGreaterThan(1);
  });
}

for (const width of [1024, 1440, 1920, 2560]) {
  test(`${width} px: text on the photo has a contrast of 4.5 or more at the worst spot`, async ({ page }) => {
    await open(page, width);
    const { whole, text } = await measure(page);
    const worst = await page.evaluate(
      ([w, boxes]) => {
        const light = ([r, g, b]) => {
          const [R, G, B] = [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
          return 0.2126 * R + 0.7152 * G + 0.0722 * B;
        };
        const colour = (sel) => light(getComputedStyle(document.querySelector(sel)).color.match(/\d+/g).map(Number));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(w.width);
        canvas.height = Math.round(w.height);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(document.querySelector('.hero img'), 0, 0, canvas.width, canvas.height);
        let darkest = 1;
        for (const b of boxes) {
          const { data } = ctx.getImageData(Math.round(b.left - w.left), Math.round(b.top - w.top), Math.ceil(b.width), Math.ceil(b.height));
          for (let i = 0; i < data.length; i += 4) darkest = Math.min(darkest, light([data[i], data[i + 1], data[i + 2]]));
        }
        const ink = Math.max(colour('.hero h1'), colour('.hero p'));
        return (darkest + 0.05) / (ink + 0.05);
      },
      [whole, text.slice(0, -1)], // the button has its own background
    );
    console.log(`contrast at ${width} px: ${worst.toFixed(2)}`);
    expect(worst).toBeGreaterThanOrEqual(4.5);
  });
}

for (const [width, scale] of [[360, 3], [767, 2], [768, 2], [1440, 1]]) {
  test.describe(`${width} px at density ${scale}`, () => {
    test.use({ viewport: { width, height: 800 }, deviceScaleFactor: scale });
    test('loads one hero file, the right cut, and nothing else with high priority', async ({ page }) => {
      const asked = [];
      page.on('request', (r) => r.url().includes('/images/home/') && asked.push(r.url().split('/').pop()));
      await page.goto('/', { waitUntil: 'networkidle' });
      expect(asked).toHaveLength(1);
      expect(asked[0]).toMatch(new RegExp(`^${width < 768 ? scene.phoneImage : scene.image}-\\d+\\.webp$`));
      const high = await page.locator('[fetchpriority="high"]').evaluateAll((all) => all.map((el) => el.closest('.hero') !== null));
      expect(high).toEqual([true]);
    });
  });
}
