/**
 * The WhatsApp message for an order or request the site could not save (LLD-05 §6, D-26). Everything comes
 * from the page; the link opens only when the shopper taps it.
 */
import { SITE } from '../config/site.mjs';
import { inr } from './format';

interface Line {
  name: string;
  qty: number;
  /** What the customer chose, such as thread colour or initials. Never a phone, address or email. */
  choices?: string;
}
interface Sender {
  name: string;
  city?: string;
  /** The whole key; only its first 6 characters go into the message (R-10). */
  key: string | null;
}
export interface OrderMessage extends Sender {
  items: Line[];
  /** `null` (or no number at all) while the order still needs a quote. */
  total: number | null;
}
export interface RequestMessage extends Sender {
  type: 'custom' | 'bulk';
  description?: string;
  quantity?: number;
  budget?: string;
  occasion?: string;
  neededBy?: string;
  photoCount: number;
  items?: Line[];
}

const MAX = 1499;
const MISSING = 'Some details are missing here.';
/** Room for "…and 50 more items" and the line above. */
const MORE = 25 + MISSING.length;

/** One line, without half characters, at most `max` long. */
function short(v: string | undefined, max: number): string {
  const line = (v ?? '').replace(/[\uD800-\uDFFF]/gu, '').replace(/\s+/g, ' ').trim();
  if (line.length <= max) return line;
  let out = '';
  for (const char of line) {
    if (out.length + char.length >= max) break; // the "…" needs one place
    out += char;
  }
  return `${out.trimEnd()}…`;
}

const labelled = (parts: [string, string | undefined][]) =>
  parts.filter(([, v]) => v).map(([label, v]) => `${label}: ${v}`);

const sender = (m: Sender) =>
  labelled([
    ['Name', short(m.name, 60)],
    ['City', short(m.city, 60)],
    ['Reference', m.key?.slice(0, 6)],
  ]);

/** Puts the parts together with an empty line between them, and as many items as fit. */
function build(top: string[], items: Line[], bottom: string[]): string {
  const rest = [...top, bottom.join('\n')].join('\n\n').length + 2;
  const lines: string[] = [];
  let room = MAX - rest;
  for (const [i, item] of items.entries()) {
    // Never cut: half an engraving looks like a whole one. A line that does not fit is left out.
    const choices = short(item.choices, Infinity);
    const line = `${item.qty} x ${short(item.name, 80)}${choices && ` (${choices})`}`;
    const last = i === items.length - 1;
    if (line.length + 1 + (last ? 0 : MORE) > room) {
      const left = items.length - i;
      lines.push(`…and ${left} more item${left === 1 ? '' : 's'}`, MISSING);
      break;
    }
    lines.push(line);
    room -= line.length + 1;
  }
  return [...top, lines.join('\n'), bottom.join('\n')].filter(Boolean).join('\n\n');
}

const NO_ANSWER = 'Hello, I tried to place an order on your site, but I did not get a confirmation.';

/** `first`: the opening sentence when nothing went wrong, such as an order that starts on WhatsApp. */
export function orderMessage(m: OrderMessage, first = NO_ANSWER): string {
  return build(
    [first],
    m.items,
    [...labelled([['Total shown', Number.isFinite(m.total) ? inr(m.total as number) : '']]), ...sender(m)],
  );
}

export function requestMessage(m: RequestMessage): string {
  const what = m.type === 'bulk' ? 'bulk order' : 'custom';
  return build(
    [`Hello, I tried to send a ${what} request on your site, but I did not get a confirmation.`, short(m.description, m.items?.length ? 700 : 1000)].filter(Boolean),
    m.items ?? [],
    [
      ...labelled([
        ['Pieces', m.quantity?.toString()],
        ['Budget', short(m.budget, 60)],
        ['Occasion', short(m.occasion, 60)],
        ['Needed by', short(m.neededBy, 20)],
      ]),
      ...sender(m),
      ...(m.photoCount > 0 ? ["I'll send the reference photos here."] : []),
    ],
  );
}

/** For any message; a page may pass its own text. Not one of our own page addresses (NFR-3). */
export const whatsappLink = (message: string): string =>
  `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(message.replace(/[\uD800-\uDFFF]/gu, ''))}`;
