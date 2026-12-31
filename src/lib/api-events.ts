/**
 * Events and client errors (LLD-05 §7). They wait in a small queue and go out as one message after the
 * next reply of the order script, or when the page is hidden. Only the fields below are ever kept, and a
 * value that looks like a phone number or an email address is dropped (R-27). Losing some is fine.
 */
import { apiUrl, buildId, envelope, post } from './api-send.ts';
import type { ApiEvent, ApiEventName } from './types.ts';

const KEY = 'tk_events_v2';
const MAX = 20;

const RULES: Record<string, RegExp> = {
  page: /^\/[A-Za-z\d/_-]{0,199}$/,
  action:
    /^(?:order\.(?:create|claimPaid|status|payInfo)|request\.(?:create|uploadPhoto)|review\.create|campaign\.remaining|event\.log)$/,
  code: /^(?:INVALID_FIELD|PRICE_CHANGED|UNAVAILABLE|QUOTE_REQUIRED|NOT_FOUND|ALREADY_PAID|CLOSED|RATE_LIMITED|SERVER|TIMEOUT|OFFLINE|BAD_REPLY|SCRIPT|HONEYPOT)$/,
  buildId: /^[A-Za-z\d][\w.-]{0,39}$/,
  browser: /^(?:chrome|safari|firefox|edge|samsung|other)$/,
};
const NAME = /^(?:checkout_start|order_placed|place_failed|bulk_pitch_shown|filter_dead_end|client_error)$/;
const TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/;
const FACET = /^(?=.{1,60}$)[a-z\d]+(?:[:-][a-z\d]+)*$/;

const fits = (v: unknown, rule: RegExp): v is string => typeof v === 'string' && rule.test(v);
/** Ten digits in a row, with or without spaces and hyphens between them. No rule above allows an "@". */
const personal = (v: string) => /\d{10}/.test(v.replace(/[\s-]/g, ''));

/** A new event with the allowed fields only, or nothing when it is no event at all. */
function tidy(e: any): ApiEvent[] {
  if (!fits(e?.name, NAME) || !fits(e.at, TIME)) return [];
  const out: Record<string, unknown> = { name: e.name, at: e.at };
  for (const [field, rule] of Object.entries(RULES)) {
    const v = e[field];
    if (fits(v, rule) && (field === 'buildId' || !personal(v))) out[field] = v;
  }
  if (Array.isArray(e.filters)) {
    const filters = e.filters.filter((f: unknown) => fits(f, FACET) && !personal(f)).slice(0, 5);
    if (filters.length) out.filters = filters;
  }
  return [out as unknown as ApiEvent];
}

/** Used when the browser refuses storage: the queue then lives as long as the page. */
let memory: ApiEvent[] | null = null;

function read(): ApiEvent[] {
  if (memory) return memory;
  try {
    // Storage can hold anything, so what comes out is checked like what goes in.
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.flatMap(tidy).slice(-MAX) : [];
  } catch {
    return [];
  }
}

function write(events: ApiEvent[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(events));
    memory = null;
  } catch {
    memory = events;
  }
}

/** Notes an event. Never throws, and sends nothing by itself. `page` is the current path when left out. */
export function logEvent(name: ApiEventName, more: Omit<ApiEvent, 'name' | 'at' | 'buildId'> = {}): void {
  const path: unknown = more?.page ?? globalThis.location?.pathname;
  const page = typeof path === 'string' ? path.split(/[?#]/)[0] : undefined;
  const event = tidy({ ...more, name, page, at: new Date().toISOString(), buildId: buildId() });
  if (event.length) write([...read(), ...event].slice(-MAX));
}

const message = (events: ApiEvent[]) =>
  envelope(
    'event.log',
    // The message says which build sends it; an event says so only when it was another one.
    { events: events.map(({ buildId: b, ...e }) => (b && b !== buildId() ? { ...e, buildId: b } : e)) },
    {},
  );

/** Called by api.ts after a reply. Nobody waits for it, and nothing is sent twice. */
export function flushEvents(url: string): void {
  const events = read();
  if (!events.length) return;
  write([]);
  void post(url, message(events), 10_000);
}

if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    const events = document.visibilityState === 'hidden' ? read() : [];
    try {
      // Text, so there is no preflight. Kept for later when the browser does not take it.
      if (events.length && apiUrl() && navigator.sendBeacon(apiUrl(), message(events))) write([]);
    } catch {
      /* no sendBeacon */
    }
  });
