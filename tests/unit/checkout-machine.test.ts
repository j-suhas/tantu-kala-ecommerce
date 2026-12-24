// L3-1 step 2: the states and arrows of LLD-04 §2 and §4a.
import { describe, expect, it } from 'vitest';
import { contract } from '../contracts/load.mjs';
import { EVENTS, STATES, next, savedEvent, type CheckoutEvent, type CheckoutState } from '../../src/lib/checkout-machine';

/** Written by hand from LLD-04, not read from the code: from, event, to. */
const ARROWS = `
empty bagReady cart
empty bagQuote quoteOnly
cart bagEmpty empty
cart bagQuote quoteOnly
quoteOnly bagEmpty empty
quoteOnly bagReady cart
details bagEmpty empty
details bagQuote quoteOnly
cart continue details
details back cart
details place placing
placing fixForm details
placing fixBag cart
placing needsQuote quoteOnly
placing failed placeFailed
placeFailed retry placing
placeFailed back details
placing refused placeRefused
placeRefused back details
placed toBag cart
placed newOrder empty
cart placed placed
cart claimed paymentClaimed
cart expired expired
cart cancelled cancelled
cart tooOld closed
quoteOnly placed placed
quoteOnly claimed paymentClaimed
quoteOnly expired expired
quoteOnly cancelled cancelled
quoteOnly tooOld closed
empty unfinished placeFailed
cart unfinished placeFailed
quoteOnly unfinished placeFailed
placing placed placed
placing claimed paymentClaimed
placing expired expired
placing cancelled cancelled
empty placed placed
empty claimed paymentClaimed
empty expired expired
empty cancelled cancelled
placed claimed paymentClaimed
placed expired expired
placed cancelled cancelled
placed tooOld closed
placing tooOld closed
empty tooOld closed
paymentClaimed newOrder empty
closed newOrder empty
expired newOrder empty
cancelled newOrder empty`
  .trim()
  .split('\n')
  .map((l) => l.split(' ') as [CheckoutState, CheckoutEvent, CheckoutState]);

describe('checkout machine', () => {
  it.each(ARROWS)('%s + %s = %s', (from, event, to) => expect(next(from, event)).toBe(to));

  const known = new Set(ARROWS.map(([s, e]) => `${s} ${e}`));
  const rest = STATES.flatMap((s) => EVENTS.filter((e) => !known.has(`${s} ${e}`)).map((e) => [s, e] as const));
  it('has every other pair to test', () => expect(rest).toHaveLength(STATES.length * EVENTS.length - ARROWS.length));
  it.each(rest)('%s + %s changes nothing', (state, event) => expect(next(state, event)).toBe(state));

  it('a second "Place order" does nothing (R-12)', () => {
    expect(next(next('details', 'place'), 'place')).toBe('placing');
    expect(next(next('details', 'place'), 'retry')).toBe('placing');
  });
  it('an event nobody knows, or a name every object has, changes nothing', () => {
    for (const e of ['nope', 'constructor', 'toString', '__proto__', undefined])
      expect(next('cart', e as CheckoutEvent)).toBe('cart');
  });
  it('payment shows only after an order that is saved', () => {
    const into = ARROWS.filter(([, , to]) => to === 'placed').map(([from, e]) => `${from} ${e}`);
    expect(into.sort()).toEqual(['cart placed', 'empty placed', 'placing placed', 'quoteOnly placed']);
  });

  it('every status of the contract has its screen, and only Placed may pay (LLD-04 §4a)', () => {
    const statuses: string[] = contract.rules.orderStatus.slice(4, -2).split('|');
    expect(Object.fromEntries(statuses.map((s) => [s, next('placing', savedEvent(s as any))]))).toEqual({
      Placed: 'placed',
      'Payment claimed': 'paymentClaimed',
      Paid: 'paymentClaimed',
      'In making': 'paymentClaimed',
      Shipped: 'paymentClaimed',
      Delivered: 'paymentClaimed',
      Cancelled: 'cancelled',
      Expired: 'expired',
    });
  });
});
