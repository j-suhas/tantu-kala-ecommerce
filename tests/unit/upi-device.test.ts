// Issue 127: which way to pay comes first is decided by what the device can do, not only by the name its browser gives.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isMobile } from '../../src/lib/upi';

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const LINUX = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const PIXEL = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

/** `only`: touch and no mouse. `null`: a browser without `matchMedia`. */
function device(userAgent: string, maxTouchPoints: number, only: boolean | null) {
  vi.stubGlobal('navigator', { userAgent, maxTouchPoints });
  vi.stubGlobal('matchMedia', only === null ? undefined : (q: string) => ({ matches: q === '(hover: none) and (pointer: coarse)' && only }));
}
afterEach(() => vi.unstubAllGlobals());

describe('the UPI app comes first', () => {
  it.each([
    ['Android phone', PIXEL, 5, true],
    ['iPhone', IPHONE, 5, true],
    ['Android phone without matchMedia', PIXEL, 5, null],
    ['iPad Safari, which says Macintosh', MAC, 5, true],
    ['iPad with a trackpad', MAC, 5, false],
    ['iPad without matchMedia', MAC, 5, null],
    ['iPhone in desktop site mode', MAC, 5, true],
    ['Android phone in desktop site mode', LINUX, 5, true],
  ])('%s', (_, agent, points, only) => {
    device(agent, points, only);
    expect(isMobile()).toBe(true);
  });
});
describe('the QR code comes first', () => {
  it.each([
    ['Mac', MAC, 0, false],
    ['Windows computer', WINDOWS, 0, false],
    ['touch laptop with a mouse or trackpad', WINDOWS, 10, false],
    ['computer without matchMedia', WINDOWS, 0, null],
    ['Linux computer', LINUX, 0, false],
  ])('%s', (_, agent, points, only) => {
    device(agent, points, only);
    expect(isMobile()).toBe(false);
  });
  it('while the site is built', () => {
    vi.stubGlobal('navigator', undefined);
    expect(isMobile()).toBe(false);
  });
});
