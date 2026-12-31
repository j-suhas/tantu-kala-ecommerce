import { describe, expect, it } from 'vitest';
import { countdownText, phaseOf } from '../../src/scripts/countdown';
import { hiddenFestivalNotices, withPieces } from '../../src/components/campaign/pieces';
import { hasLive, headerLines, pageCampaigns, cutoffWords } from '../../src/components/campaign/view';
import { timeLeft } from '../../src/lib/campaign';
import type { Campaign } from '../../src/lib/types';

const diwali: Campaign = {
  id: 'diwali-2027',
  name: 'Diwali 2027',
  occasionTag: 'occasion:diwali',
  startISO: '2027-10-01T00:00+05:30',
  cutoffISO: '2027-10-20T23:59+05:30',
  endISO: '2027-10-29T23:59+05:30',
  bannerText: 'Fixture banner',
};
const at = (text: string) => Date.parse(text);
const START = at(diwali.startISO);
const CUTOFF = at(diwali.cutoffISO);
const END = at(diwali.endISO);
const MIN = 60_000;
const HOUR = 60 * MIN;
const phase = (now: number) => phaseOf(diwali.startISO, diwali.cutoffISO, diwali.endISO, now);

describe('the moment the browser is in', () => {
  it.each([
    ['a minute before start', START - MIN, 'before'],
    ['at the start', START, 'open'],
    ['a minute before the cutoff', CUTOFF - MIN, 'open'],
    ['at the cutoff', CUTOFF, 'closed'],
    ['a minute after the cutoff', CUTOFF + MIN, 'closed'],
    ['at the end', END, 'over'],
    ['after the end', END + MIN, 'over'],
  ])('%s', (_name, now, expected) => {
    expect(phase(now)).toBe(expected);
  });

  it('shows nothing when a time cannot be read', () => {
    expect(phaseOf(undefined, diwali.cutoffISO, diwali.endISO, START)).toBe('over');
    expect(phaseOf(diwali.startISO, 'soon', diwali.endISO, START)).toBe('over');
  });
});

describe('countdown words', () => {
  it.each([
    [3 * 24 * HOUR + 6 * HOUR + 5 * MIN, '3 days 6 hours left to order'],
    [24 * HOUR + HOUR, '1 day 1 hour left to order'],
    [2 * 24 * HOUR + 5 * MIN, '2 days left to order'],
    [23 * HOUR + 59 * MIN, 'Last day: 23 hours left to order'],
    [HOUR, 'Last day: 1 hour left to order'],
    [HOUR - MIN, 'Last hour to order'],
    [MIN, 'Last hour to order'],
  ])('%d ms before the cutoff', (before, words) => {
    expect(countdownText(diwali.cutoffISO, CUTOFF - before)).toBe(words);
  });

  it('says nothing from the cutoff on', () => {
    expect(countdownText(diwali.cutoffISO, CUTOFF)).toBe('');
  });

  it('agrees with the build side about days and hours', () => {
    const now = CUTOFF - (5 * 24 * HOUR + 7 * HOUR + 30 * MIN);
    const left = timeLeft(diwali, now)!;
    expect(countdownText(diwali.cutoffISO, now)).toBe(`${left.days} days ${left.hours} hours left to order`);
  });
});

describe('what a built page holds', () => {
  const navratri: Campaign = {
    ...diwali,
    id: 'navratri-2027',
    occasionTag: 'occasion:navratri',
    startISO: '2027-09-01T00:00+05:30',
    cutoffISO: '2027-10-05T23:59+05:30',
    endISO: '2027-10-12T23:59+05:30',
  };

  it('has nothing for an empty list, so no script or style is published', () => {
    expect(hasLive([], START)).toBe(false);
    expect(headerLines([], START)).toEqual([]);
    expect(pageCampaigns([], 'diwali', START)).toEqual([]);
  });

  it('has nothing once a festival is over', () => {
    expect(hasLive([diwali], END)).toBe(false);
    expect(headerLines([diwali], END)).toEqual([]);
    expect(pageCampaigns([diwali], 'diwali', END)).toEqual([]);
  });

  it('keeps a festival that has not started, hidden, for the browser to open', () => {
    expect(hasLive([diwali], START - MIN)).toBe(true);
    expect(headerLines([diwali], START - MIN)).toEqual([{ campaign: diwali, hidden: true }]);
    expect(pageCampaigns([diwali], 'diwali', START - MIN)).toEqual([{ campaign: diwali, phase: 'before' }]);
  });

  it('shows one header line, the nearest cutoff first', () => {
    expect(headerLines([diwali, navratri], at('2027-10-02T00:00+05:30'))).toEqual([
      { campaign: navratri, hidden: false },
      { campaign: diwali, hidden: true },
    ]);
  });

  it('drops the header line at the cutoff, but keeps the festival page', () => {
    expect(headerLines([diwali], CUTOFF)).toEqual([]);
    expect(pageCampaigns([diwali], 'diwali', CUTOFF)).toEqual([{ campaign: diwali, phase: 'closed' }]);
  });

  it('gives each occasion page every run still to show, the earliest first', () => {
    const next: Campaign = { ...diwali, id: 'diwali-2028', startISO: '2028-10-01T00:00+05:30', cutoffISO: '2028-10-20T23:59+05:30', endISO: '2028-10-29T23:59+05:30' };
    expect(pageCampaigns([next, diwali, navratri], 'diwali', START)).toEqual([
      { campaign: diwali, phase: 'open' },
      { campaign: next, phase: 'before' },
    ]);
    expect(pageCampaigns([diwali], 'navratri', START)).toEqual([]);
  });

  it('writes the cutoff in India time, wherever the site is built', () => {
    expect(cutoffWords('2027-10-20T23:59+05:30')).toEqual({ day: '20 October', time: '11:59 pm' });
    expect(cutoffWords('2027-10-21T00:00+05:30')).toEqual({ day: '21 October', time: '12:00 am' });
  });
});

describe('a festival with nothing to sell is hidden', () => {
  const piece = (status: string | undefined, tags: string[] = ['occasion:diwali']) => ({ status, tags });

  it.each([
    ['a piece made to order', [piece('made_to_order')], true],
    ['a piece with no status', [piece(undefined)], true],
    ['only a sold-out piece', [piece('sold_out'), piece('sold-out')], false],
    ['only a hidden piece', [piece('hidden')], false],
    ['only pieces for another festival', [piece('available', ['occasion:navratri', 'occasion:any'])], false],
    ['a piece with no tags', [{ status: 'available' }], false],
  ])('%s', (_name, products, shown) => {
    expect(withPieces([diwali], products)).toEqual(shown ? [diwali] : []);
  });

  it('tells the owner what to do, while the festival is still to show', () => {
    const list = [{ ...diwali, name: 'Diwali' }];
    expect(hiddenFestivalNotices(list, [], START)).toEqual([
      'The festival "Diwali" is hidden: no piece on sale has the tag occasion:diwali. Add the tag to a product.',
    ]);
    expect(hiddenFestivalNotices(list, [piece('available')], START)).toEqual([]);
    expect(hiddenFestivalNotices(list, [{ ...piece('available'), price: null }], START)).toHaveLength(1);
    expect(hiddenFestivalNotices(list, [], END)).toEqual([]);
  });

  it('leaves a badly written list to the other check', () => {
    for (const list of [null, 'x', [null, 5, {}, { occasionTag: 'occasion:diwali', endISO: 'soon' }]]) {
      expect(hiddenFestivalNotices(list, [], START)).toEqual([]);
    }
  });
});
