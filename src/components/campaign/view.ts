/** What a page holds at build time. The browser checks the moment again (src/scripts/countdown.ts). */
import { parseIndiaTime } from '../../lib/campaign';
import type { Campaign } from '../../lib/types';
import { phaseOf, type Phase } from '../../scripts/countdown';

const phaseAt = (c: Campaign, now: number): Phase => phaseOf(c.startISO, c.cutoffISO, c.endISO, now);

/** True while any festival is running or still to come. Nothing of the frameworks is published otherwise. */
export function hasLive(campaigns: readonly Campaign[], now: number): boolean {
  return campaigns.some((c) => phaseAt(c, now) !== 'over');
}

/** The header lines to put on a page: the nearest cutoff first, at most one of them showing. */
export function headerLines(campaigns: readonly Campaign[], now: number): { campaign: Campaign; hidden: boolean }[] {
  let shown = false;
  return campaigns
    .filter((c) => ['before', 'open'].includes(phaseAt(c, now)))
    .sort((a, b) => parseIndiaTime(a.cutoffISO)! - parseIndiaTime(b.cutoffISO)!)
    .map((campaign) => {
      const hide = shown || phaseAt(campaign, now) !== 'open';
      if (!hide) shown = true;
      return { campaign, hidden: hide };
    });
}

/** The festival for an occasion page: the running one, else the next one, else none. */
export function pageCampaign(
  campaigns: readonly Campaign[],
  occasion: string,
  now: number,
): { campaign: Campaign; phase: Phase } | null {
  const [campaign] = campaigns
    .filter((c) => c.occasionTag === `occasion:${occasion}` && phaseAt(c, now) !== 'over')
    .sort((a, b) => parseIndiaTime(a.startISO)! - parseIndiaTime(b.startISO)!);
  return campaign ? { campaign, phase: phaseAt(campaign, now) } : null;
}

const INDIA = 'Asia/Kolkata';

/** "20 October" and "11:59 pm", as read in India, whatever the clock of the computer that builds. */
export function cutoffWords(cutoffISO: string): { day: string; time: string } {
  const date = new Date(cutoffISO);
  return {
    day: date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: INDIA }),
    time: date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: INDIA }).toLowerCase(),
  };
}
