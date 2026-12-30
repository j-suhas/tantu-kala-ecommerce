// A press counts from the moment its own finger went down, whatever another finger or a key does meanwhile.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let taps: typeof import('../../src/components/checkout/taps');
const later = (ms: number) => vi.advanceTimersByTime(ms);
/** What a browser says. `pointerId: undefined`: a click of an older Safari, which does not name the finger. */
const send = (type: string, pointerId?: number, detail = type === 'click' ? 1 : 0) => {
  const e = Object.assign(new Event(type), { pointerId, detail }) as unknown as MouseEvent;
  document.dispatchEvent(e as unknown as Event);
  return e;
};
/** The finger goes up and the browser makes a click of it. Did the press begin too early? */
const lift = (id: number, named = true) => {
  send('pointerup', id);
  return taps.tooSoon(send('click', named ? id : undefined));
};

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  vi.stubGlobal('document', new EventTarget());
  vi.resetModules();
  taps = await import('../../src/components/checkout/taps');
  later(5000);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe.each([['names the finger', true], ['does not name it', false]])('a click that %s', (_, named) => {
  it('counts on a page that stood still, and not right after a change', () => {
    send('pointerdown', 1);
    expect(lift(1, named)).toBe(false);
    later(1000);
    taps.moved();
    later(699);
    send('pointerdown', 2);
    later(3000); // held, however long
    expect(lift(2, named)).toBe(true);
    later(10);
    send('pointerdown', 3);
    expect(lift(3, named)).toBe(false);
  });
  it('is still too early when a second finger goes down later', () => {
    taps.moved();
    send('pointerdown', 1);
    later(900);
    send('pointerdown', 2);
    expect(lift(1, named)).toBe(true);
    later(10);
    expect(lift(2, named)).toBe(false);
  });
  it('is still too early when a key is pressed meanwhile', () => {
    taps.moved();
    send('pointerdown', 1);
    later(900);
    send('click', -1, 0); // Enter on a button
    later(10);
    expect(lift(1, named)).toBe(true);
  });
  it('counts though an early finger is still held', () => {
    taps.moved();
    send('pointerdown', 1);
    later(900);
    send('pointerdown', 2);
    expect(lift(2, named)).toBe(false);
    later(10);
    expect(lift(1, named)).toBe(true);
  });
});

it('a finger that moved away is forgotten, also without a click', () => {
  taps.moved();
  send('pointerdown', 1);
  send('pointerup', 1); // it left the button first: no click
  later(2000);
  expect(taps.tooSoon(send('click', undefined))).toBe(false); // a screen reader that names no finger
  taps.moved();
  send('pointerdown', 5);
  send('pointercancel', 5);
  later(2000);
  expect(taps.tooSoon(send('click', undefined))).toBe(false);
});
it('asked in the press itself, it speaks of that press', () => {
  taps.moved();
  send('pointerdown', 1);
  expect(taps.tooSoon()).toBe(true);
  later(800);
  send('pointerdown', 2);
  expect(taps.tooSoon()).toBe(false);
});
