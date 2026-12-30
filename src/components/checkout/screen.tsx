/** What every page with a way to pay needs around `UpiPay`: the copy buttons, and the guard against a tap that comes too soon. */
import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { logEvent } from '../../lib/api';
import { Err } from './parts';
import { tooSoon } from './taps';

/** A browser can ask her first and never answer. */
const COPY_WAIT = 2000;
const NAMES: Record<string, string> = { upi: 'UPI ID', amount: 'Amount', note: 'Note', ref: 'Order number' };

export function useTapGuard(): void {
  // On the whole page, because a shorter screen can put the header or nothing at all under her finger. The second half of
  // a double tap must not take the focus away either.
  useLayoutEffect(() => {
    const stop = (e: MouseEvent) => {
      if (!e.detail || !tooSoon(e)) return;
      e.preventDefault();
      if (e.type === 'click') e.stopPropagation();
    };
    document.addEventListener('mousedown', stop, true);
    document.addEventListener('click', stop, true);
    return () => {
      document.removeEventListener('mousedown', stop, true);
      document.removeEventListener('click', stop, true);
    };
  }, []);
}

/** `check`: may this order still be paid here? Nothing is copied without it. `spoken` stands once on the page. */
export function useCopying(root: RefObject<HTMLElement>, check: () => boolean) {
  // One line for every copy button, and for screen readers.
  const [copied, setCopied] = useState<{ what: string; ok: boolean } | null>(null);
  /** The same words twice are read out once, so every second time they end in a space. */
  const times = useRef(0);
  useEffect(() => {
    if (!copied?.ok) return;
    // Only its own words: on a busy phone the next copy can be there before this is cancelled.
    const timer = setTimeout(() => setCopied((now) => (now === copied ? null : now)), 3000);
    return () => clearTimeout(timer);
  }, [copied]);
  async function copy(what: string, text: string) {
    if (!check()) return;
    let ok = true;
    try {
      await Promise.race([navigator.clipboard.writeText(text), new Promise((_, no) => setTimeout(no, COPY_WAIT))]);
    } catch {
      ok = false;
      const shown = root.current?.querySelector(`[data-copy="${what}"]`);
      if (shown) getSelection()?.selectAllChildren(shown);
      logEvent('client_error', { code: 'SCRIPT' });
    }
    times.current++;
    setCopied({ what, ok });
  }
  // Both words have the same cell, so nothing moves when they change (`data-other` is the one that does not show).
  const copyButton = (what: string, text: string, label: string, look = 'co-btn co-btn-second co-btn-small') => {
    const done = copied?.what === what && copied.ok;
    return (
      <button class={`${look} co-two`} type="button" data-testid={`copy-${what}`} data-other={done ? label : '✓ Copied'} onClick={() => void copy(what, text)}>
        <span>{done ? '✓ Copied' : label}</span>
      </button>
    );
  };
  const copyError = (what: string) =>
    copied?.what === what && !copied.ok && <Err>Copying did not work here. We marked the text for you, so you can copy it by hand.</Err>;
  const spoken = (
    <p class="co-unseen" role="status" data-testid="copied">{copied ? `${copied.ok ? `${NAMES[copied.what]} copied` : 'Copying did not work. The text is marked.'}${times.current % 2 ? '' : '\u00a0'}` : ''}</p>
  );
  return { copied, setCopied, copyButton, copyError, spoken };
}
