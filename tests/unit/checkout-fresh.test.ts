// F1 of the buying test: a browser that translates a page takes out the texts that Preact would change in place.
import { Fragment, h } from 'preact';
import { renderToString } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import '../../src/components/checkout/fresh';
import { readAmount } from '../../src/components/checkout/view';

const kids = (v: any) => [v.props.children].flat().filter((c) => c && typeof c === 'object');
describe('every text of a page is an element of its own, and another text is another element', () => {
  it('one text: the element around it stays, what holds the text is known by the text', () => {
    const [a, b, again] = ['Place order for ₹489', 'Place order for ₹830', 'Place order for ₹489'].map((t) => kids(h('button', null, t))[0]);
    expect(a.key).not.toBe(b.key);
    expect(a.key).toBe(again.key);
    expect(h('button', { key: 'x' } as any, 'a').key).toBe('x');
  });
  it('texts beside each other become one, so that a sentence is translated as a whole', () => {
    const v = h('p', null, 'Add ', 248, ' more', h('a', null, 'x'), null, ' end');
    expect(kids(v).map((c) => c.key ?? c.type)).toEqual(['Add 248 more', 'a', ' end']);
  });
  it('in a fragment and in a list too; an empty text is nothing', () => {
    expect(kids(h(Fragment, null, 'a', h('b', null)))[0].key).toBe('a');
    expect(kids(h('p', null, ''))).toEqual([]);
    expect(renderToString(h('p', null, ['a', h('i', null, 'b'), 'c'] as any)).replace(/<\/?tk-t[^>]*>/g, '')).toBe('<p>a<i>b</i>c</p>');
  });
  it('an amount alone is not translated, a sentence can be', () => {
    for (const t of ['₹1,200', '−₹100', '17 / 500']) expect(kids(h('dd', null, t))[0].props.translate).toBe(false); // the DOM writes translate="no"
    for (const t of ['Pay ₹1,200', 'Free', '+']) expect(kids(h('dd', null, t))[0].props.translate).toBeUndefined();
  });
});

describe('the amount that really stands on the button', () => {
  it.each([
    ['Place order for ₹489', 489], ['Place order for ₹1,00,489', 100489], ['₹१,२०० का ऑर्डर दें', 1200], ['اطلب بمبلغ ٤٨٩ روبية', 489], ['৪৮৯', 489],
    ['Bestellen für 1.200 ₹', 1200], ['Commander 1 200 ₹', 1200], ['Order ₹489.00', 489], ['489,50', 489.5], ['Order for ₹ 489.', 489],
  ])('%s', (text, amount) => expect(readAmount(text)).toBe(amount));
  it.each([['Place order'], [''], ['4 pieces for ₹489'], ['Rs four hundred']])('%s: nobody can say', (text) => expect(readAmount(text)).toBeNull());
});
