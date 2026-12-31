/**
 * Festival timing in the browser. The pages are built ahead of time, so they can be older than the
 * festival: start, cutoff and end are checked again here with the visitor's own clock. The times
 * carry +05:30, so a phone set to another time zone still changes at the same moment.
 *
 * Published as /festival/countdown.js only while a festival is listed (src/pages/festival/[file].ts).
 * That file is compiled on its own, so this one must not import anything.
 */
export type Phase = 'before' | 'open' | 'closed' | 'over';

const HOUR_MS = 60 * 60 * 1000;

/** `closed` is after the cutoff and before the end. A time that can't be read counts as over. */
export function phaseOf(start: string | undefined, cutoff: string | undefined, end: string | undefined, now: number): Phase {
  const [s, c, e] = [start, cutoff, end].map((text) => Date.parse(text ?? ''));
  if (Number.isNaN(s) || Number.isNaN(c) || Number.isNaN(e) || now >= e) return 'over';
  if (now < s) return 'before';
  return now < c ? 'open' : 'closed';
}

const many = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "3 days 6 hours left to order", or '' from the cutoff on. */
export function countdownText(cutoff: string, now: number): string {
  const left = Date.parse(cutoff) - now;
  if (!(left > 0)) return '';
  const hours = Math.floor(left / HOUR_MS);
  const days = Math.floor(hours / 24);
  if (days === 0) return hours === 0 ? 'Last hour to order' : `Last day: ${many(hours, 'hour')} left to order`;
  return `${many(days, 'day')}${hours % 24 ? ` ${many(hours % 24, 'hour')}` : ''} left to order`;
}

function apply(now: number) {
  let lineShown = false;
  for (const el of document.querySelectorAll<HTMLElement>('[data-fest]')) {
    const { start, cutoff, end } = el.dataset;
    const phase = phaseOf(start, cutoff, end, now);
    if (el.hasAttribute('data-fest-line')) {
      // One line at the top, and only while ordering in time is still possible.
      el.hidden = lineShown || phase !== 'open';
      lineShown ||= !el.hidden;
      continue;
    }
    el.hidden = phase === 'before' || phase === 'over';
    for (const part of el.querySelectorAll<HTMLElement>('[data-fest-if]')) part.hidden = part.dataset.festIf !== phase;
    if (phase !== 'open') continue;
    for (const part of el.querySelectorAll<HTMLElement>('[data-fest-static]')) part.hidden = true;
    for (const part of el.querySelectorAll<HTMLElement>('[data-fest-live]')) part.hidden = false;
    for (const count of el.querySelectorAll<HTMLElement>('[data-fest-count]')) {
      // "... left to order" is its own line on a phone, as the date is before the script runs.
      const [, head, tail] = /^(.*?) ((?:left )?to order)$/.exec(countdownText(cutoff!, now))!;
      const end = document.createElement('span');
      end.className = 'fest-br';
      end.textContent = tail;
      count.replaceChildren(`${head} `, end);
    }
  }
}

if (typeof document !== 'undefined') {
  const run = () => apply(Date.now());
  run();
  // A tab left open, or restored with Back, must not keep promising after the cutoff.
  setInterval(run, 60_000);
  window.addEventListener('pageshow', run);
}
