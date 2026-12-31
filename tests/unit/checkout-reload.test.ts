// What the pay screen says after a load, and what stands there when a page cannot be drawn (review of PAY-DEVICE).
import { h, options, type VNode } from 'preact';
import { renderToString } from 'preact-render-to-string';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { drawInto } from '../../src/components/checkout/parts';
import Placed from '../../src/components/checkout/Placed';
import { justPlaced, wentBack } from '../../src/components/checkout/tabs';
import { loadAgainText } from '../../src/components/checkout/view';

// taps.ts listens to the page as soon as it is loaded.
vi.hoisted(() => vi.stubGlobal('document', { addEventListener() {} }));

const REF = 'TK-000000-FAKA';
const PHONE = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36';
const COMPUTER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36';
const CANT_TELL = "We can't tell from this page if you have paid. If you have, don't pay again: press I've paid.";
const NOT_CONFIRMED = 'If you just tried to place another order, that one is not confirmed.';
const text = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/&#39;/g, "'").replace(/\s+/g, ' ');

function screen(userAgent: string, own: object | null, tried = false, inBag = 0): string {
  vi.stubGlobal('navigator', { userAgent, maxTouchPoints: 0 });
  const order = { ref: REF, total: 489, status: 'Placed', claimToken: 'FAKE-claim-token-00001', serverTime: new Date().toISOString(), firstSent: Date.now() };
  return text(renderToString(h(Placed, { order, own, newer: null, tried, inBag, shop: { payee: 'x', payeeMarker: '' }, onChange: () => {}, onLeave: () => {} } as never)));
}
const memory = () => {
  const all = new Map<string, string>();
  return { getItem: (k: string) => all.get(k) ?? null, setItem: (k: string, v: string) => void all.set(k, v), removeItem: (k: string) => void all.delete(k) };
};
beforeEach(() => {
  vi.stubGlobal('localStorage', memory());
  vi.stubGlobal('sessionStorage', memory());
});
afterEach(() => vi.unstubAllGlobals());

describe('the pay screen', () => {
  const sent = { ref: REF, items: [{ name: 'Sample', qty: 1 }] };
  const loaded = { ref: REF, items: [], loaded: true };

  it.each([['phone', PHONE], ['computer', COMPUTER]])('%s, straight after the order: no doubt', (_, agent) => {
    expect(screen(agent, sent)).toContain('Your order is placed');
    expect(screen(agent, sent)).not.toContain(CANT_TELL);
  });
  it('phone, loaded again: no doubt, because every way to pay there takes a press', () => {
    expect(screen(PHONE, loaded)).toContain('Your order is placed');
    expect(screen(PHONE, loaded)).not.toContain(CANT_TELL);
  });
  it('computer, loaded again: a scan of the code leaves no trace, so the doubt is said, with how to pay', () => {
    const html = screen(COMPUTER, loaded);
    expect(html).toContain(CANT_TELL);
    expect(html).toContain('Your last order');
    expect(html).not.toContain('Your order is saved.');
    for (const way of ['Copy UPI ID', '₹489', "I've paid"]) expect(html).toContain(way);
  });
  it.each([['phone', PHONE], ['computer', COMPUTER]])('%s, loaded again after another order was tried: that one is not confirmed', (_, agent) => {
    expect(screen(agent, loaded, true)).toContain(NOT_CONFIRMED);
    expect(screen(agent, null, true)).toContain(NOT_CONFIRMED);
    expect(screen(agent, loaded)).not.toContain(NOT_CONFIRMED);
  });
  it.each([['phone', PHONE], ['computer', COMPUTER]])('%s, loaded again with a new piece in the cart: the way to the cart comes first, and nothing calls it placed', (_, agent) => {
    const html = screen(agent, loaded, false, 1);
    expect(html).toContain('Your last order');
    expect(html).not.toContain('Your order is placed');
    expect(html.indexOf('Your cart still holds 1 piece.')).toBeGreaterThan(0);
    expect(html.indexOf('Your cart still holds 1 piece.')).toBeLessThan(html.indexOf('Pay by UPI'));
    // The order she has this moment is still the first thing.
    expect(screen(agent, sent, false, 1).indexOf('Your cart still holds')).toBeGreaterThan(screen(agent, sent, false, 1).indexOf('Pay by UPI'));
  });
  it('opening WhatsApp to confirm a payment ends what the tab remembers', () => {
    const links: VNode<any>[] = [];
    const before = options.vnode;
    options.vnode = (v) => {
      before?.(v);
      if ((v.props as any)?.['data-testid'] === 'order-whatsapp') links.push(v);
    };
    try {
      screen(PHONE, loaded);
    } finally {
      options.vnode = before;
    }
    justPlaced.set(REF);
    expect(links).toHaveLength(1);
    links[0].props.onClick();
    expect(justPlaced.get()).toBeNull();
  });
});

describe('the "did not load" message goes only when the page is drawn', () => {
  const page = () => {
    const box = { remove: vi.fn() };
    return { box, root: { hidden: false, nextElementSibling: box, classList: { remove: vi.fn() } } };
  };
  it('drawn: the message goes', () => {
    const { box, root } = page();
    const draw = vi.fn(() => expect(box.remove).not.toHaveBeenCalled());
    drawInto(root as never, draw);
    expect(draw).toHaveBeenCalledOnce();
    expect(box.remove).toHaveBeenCalledOnce();
    expect(root.classList.remove).toHaveBeenCalledWith('co-waits');
    expect(root.hidden).toBe(false);
  });
  it('the first drawing throws: the message stands in place of the page, and the error is not swallowed', () => {
    const { box, root } = page();
    expect(() => drawInto(root as never, () => { throw new Error('broken'); })).toThrow('broken');
    expect(box.remove).not.toHaveBeenCalled();
    expect(root.classList.remove).not.toHaveBeenCalled(); // checkout.css needs it to show the message
    expect(root.hidden).toBe(true);
  });
});

describe('the pay screen does not come', () => {
  it('what she reads promises her cart only where the browser keeps it', () => {
    expect(loadAgainText(false, true)).toBe(' Nothing has been ordered yet. Load the page again, then place the order. Your cart and details stay.');
    expect(loadAgainText(false, false)).toMatch(/^ Nothing has been ordered yet\. .*WhatsApp/);
    expect(loadAgainText(true, true)).toContain("We don't know yet if your order reached us. Load the page again");
    expect(loadAgainText(true, false)).toMatch(/We don't know yet if your order reached us\. .*WhatsApp/);
    for (const again of [true, false]) expect(loadAgainText(again, false)).not.toMatch(/stay|[Ll]oad the page again/);
    for (const kept of [true, false]) expect(loadAgainText(true, kept)).not.toContain('Nothing has been ordered');
  });
  it('sends her to "Try again" only in the tab that has it', () => {
    expect(loadAgainText(true, true)).toMatch(/then press Try again\.$/);
    expect(loadAgainText(true, true, false)).toBe(" We don't know yet if your order reached us. Load the page again, then place the order. Your cart and details stay.");
  });
});

describe('"Back to your cart" from an unpaid order', () => {
  it('holds for a day, for that order only, and for nothing that is not whole', () => {
    vi.useFakeTimers({ now: new Date('2026-12-31T10:00:00Z') });
    try {
      expect(wentBack.isTo(REF)).toBe(false);
      wentBack.set(REF);
      expect(wentBack.isTo(REF)).toBe(true);
      expect(wentBack.isTo('TK-000000-FAKB')).toBe(false);
      vi.advanceTimersByTime(23.9 * 3_600_000);
      expect(wentBack.isTo(REF)).toBe(true);
      vi.advanceTimersByTime(0.2 * 3_600_000);
      expect(wentBack.isTo(REF)).toBe(false);
      for (const old of ['"TK-000000-FAKA"', '5', 'null', '{"ref":"TK-000000-FAKA"}', 'x']) {
        sessionStorage.setItem('tk_left_order_v2', old);
        expect(wentBack.isTo(REF)).toBe(false);
      }
      wentBack.set(REF);
      wentBack.clear();
      expect(wentBack.isTo(REF)).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
