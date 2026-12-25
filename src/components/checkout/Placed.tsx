/**
 * The screens of an order the server has: pay, "I've paid", and an order that is closed (LLD-04 §4 and §4a). This file,
 * the payment and the QR maker load only when there is such an order. The page keeps showing this one order.
 */
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'preact/hooks';
import { claimPaid, logEvent } from '../../lib/api';
import { apiUrl, envelope } from '../../lib/api-send';
import { next } from '../../lib/checkout-machine';
import { orderEvent } from '../../lib/checkout-store';
import { inr } from '../../lib/format';
import { whatsappLink } from '../../lib/whatsapp';
import Claimed from './Claimed';
import UpiPay from './UpiPay';
import { Err, Notice, PROBLEM, Payee, WhatsApp } from './parts';
import type { Own } from './CheckoutApp';
import { amounts, claimResult, closedText, follow, question, titleOf, viewOf, type Followed } from './pay';
import { keptOrder, onItsWay, record, keep, said, type Order } from './record';
import { moved, tooSoon } from './taps';
import type { Shop } from './view';

const HEADING = 'co-title';
const WORKING = 'co-claiming';
/** A browser can ask her first and never answer. */
const COPY_WAIT = 2000;
const NAMES: Record<string, string> = { upi: 'UPI ID', amount: 'Amount', note: 'Note', ref: 'Order number' };

interface Props {
  order: Order;
  /** This page got the order itself, and this is what it sent. */
  own: Own | null;
  /** Another order that took the place of this one in storage, by its number. */
  newer: string | null;
  inBag: number;
  shop: Pick<Shop, 'payee' | 'payeeMarker'>;
  /** A new status, or another screen. Never another order. */
  onChange: (now: Followed) => void;
  onLeave: () => void;
}

/** Order numbers stay in one piece, as long as there is room for one on a line. */
const whole = (text: string) => text.split(/(TK-[\dA-Z-]+[.,]?)/).map((t, i) => (i % 2 ? <span class="co-whole" key={i}>{t}</span> : t));

export default function Placed(props: Props) {
  const { own, newer, inBag, shop, onChange, onLeave } = props;
  /** The order as it is now, also for an answer that comes after other changes. All changes go through `put`. */
  const latest = useRef<Order>();
  const order = (latest.current ??= follow({ ...props.order, claimed: said[props.order.ref] }, keptOrder(), Date.now()).order);
  const [, draw] = useReducer((n: number) => n + 1, 0);
  const root = useRef<HTMLDivElement>(null);
  /** "I've paid" on its way, and whether it failed on this page. */
  const sending = useRef(false);
  const failed = useRef<Extract<ReturnType<typeof claimResult>, { code: unknown }> | null>(null);
  const viewNow = (o: Order) => viewOf(o, Date.now(), sending.current ? 'sending' : 'none');
  const view = viewNow(order);
  const put = (more: Partial<Order> = {}): Order => {
    const now = follow({ ...latest.current!, claimed: said[latest.current!.ref], ...more }, keptOrder(), Date.now());
    latest.current = now.order;
    said[now.order.ref] = now.order.claimed;
    onChange(now);
    draw(0);
    return now.order;
  };

  /** Before every way to pay: may this order still be paid here? Draws the page again if not. */
  const check = (): boolean => viewNow(put()) === view;
  const again = useRef(check);
  again.current = check;
  useEffect(() => {
    const look = () => void (document.visibilityState === 'visible' && again.current());
    const timer = setInterval(look, 30_000);
    document.addEventListener('visibilitychange', look);
    window.addEventListener('focus', look);
    // Also behind another tab: when she is back, the record can be of the next order.
    const heard = () => void again.current();
    window.addEventListener('storage', heard);
    window.addEventListener('pageshow', look);
    look(); // something may have changed while this file was loading
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
      window.removeEventListener('focus', look);
      window.removeEventListener('storage', heard);
      window.removeEventListener('pageshow', look);
    };
  }, []);

  // On the whole page, because a shorter screen can put the header or nothing at all under her finger. The second half of
  // a double tap must not take the focus away either.
  useLayoutEffect(() => {
    const stop = (e: MouseEvent) => {
      if (!e.detail || !tooSoon()) return;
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

  const before = useRef<string>();
  useLayoutEffect(() => {
    if (before.current === view) return;
    moved();
    if (before.current) setCopied(null);
    if (before.current) document.getElementById(view === 'claiming' ? WORKING : view === 'unsaved' ? PROBLEM : HEADING)?.focus();
    before.current = view;
    if (closed) logEvent('client_error', { action: 'order.claimPaid', code: 'CLOSED' });
  });

  /** One message on its way at a time. Only the answer of the server moves the page on. */
  async function claim() {
    if (sending.current || !check()) return;
    const { ref, claimToken } = order;
    const payload = { ref, claimToken };
    sending.current = true;
    failed.current = null;
    const claimed = Date.now();
    keep(ref, { claimed });
    put({ claimed });
    // She may close the page or go to another app right now, and that can stop the request. So the same message goes once
    // more in a way that outlives the page. The script takes a repeat (LLD-06 §3).
    let sent = false;
    const leave = () => {
      if (sent) return;
      sent = true;
      const [url, body] = [apiUrl(), envelope('order.claimPaid', payload, {})];
      // Without cookies, like the first one (LLD-05 §2). A beacon always takes them, so only where nothing else can do it.
      if ('keepalive' in Request.prototype) fetch(url, { method: 'POST', body, keepalive: true, credentials: 'omit', mode: 'no-cors' }).catch(() => {});
      else navigator.sendBeacon?.(url, body);
    };
    const hide = () => void (document.visibilityState === 'hidden' && leave());
    const close = () => {
      leave();
      keep(ref, { claimed: 0 }); // nobody waits for the answer any more
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', close);
    const result = claimResult(await claimPaid(payload));
    document.removeEventListener('visibilitychange', hide);
    window.removeEventListener('pagehide', close);
    sending.current = false;
    const news = { claimed: 0, ...('status' in result && result) };
    keep(ref, news);
    if ('code' in result) failed.current = result;
    put(news);
    if (!failed.current) return;
    logEvent('client_error', { action: 'order.claimPaid', code: failed.current.code });
  }

  /** Only here is it taken back what she said, for this tab. Not while a message of another tab waits for its answer. */
  function notPaid() {
    const kept = keptOrder();
    if (kept?.ref === order.ref && onItsWay(kept, Date.now())) return void put();
    failed.current = null;
    keep(order.ref, { claimed: undefined });
    put({ claimed: undefined });
  }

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

  const waits = onItsWay(order, Date.now());
  /** Lines and buttons that come and go and push the rest. */
  const pushes = [newer, copied?.ok === false && copied.what, inBag > 0, waits].join();
  useLayoutEffect(moved, [pushes]);

  const { ref } = order;
  const paying = view === 'pay' || view === 'noUpi';
  const late = view === 'late' || view === 'clock';
  const closed = late || view === 'expired' || view === 'cancelled';
  const rows = paying ? amounts(own?.sums, order.total) : [];
  const whatsapp = (label: string, second = true) => (
    <WhatsApp href={whatsappLink(question(view, order))} second={second} testid="order-whatsapp">{label}</WhatsApp>
  );
  const retry = <button class={failed.current?.retry === false ? 'co-btn co-btn-second' : 'co-btn'} type="button" data-testid="claim-retry" onClick={() => void claim()}>Try again</button>;

  const sum = !late && view !== 'claimed' && view !== 'done' && (
    <div class="co-sum">
      <dl>
        {paying && !!own?.items.length && (
          <div data-testid="order-items"><dt>{own.items.map((i, n) => <span class="co-row" key={n}>{i.qty} × {i.name}</span>)}</dt></div>
        )}
        {rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
        <div class="co-total"><dt>{paying ? 'Total to pay' : 'Total'}</dt><dd data-testid="order-total">{inr(order.total)}</dd></div>
      </dl>
    </div>
  );

  return (
    <div ref={root}>
      <p class="co-unseen" role="status" data-testid="copied">{copied ? `${copied.ok ? `${NAMES[copied.what]} copied` : 'Copying did not work. The text is marked.'}${times.current % 2 ? '' : '\u00a0'}` : ''}</p>
      {/* A new element for each screen, so that no button turns into another one under her finger. */}
      <div class="co-narrow" key={view} data-testid="order-screen" data-screen={next('empty', orderEvent(order, Date.now()))} data-view={view}>
        <h1 id={HEADING} tabIndex={-1}>{titleOf(view, !!own)}</h1>
        {paying && <p>{own ? 'Your order is saved.' : 'This page does not know if you have paid. If you just tried to place another order, that one is not confirmed.'}</p>}
        {view === 'claiming' && <p role="status" id={WORKING} tabIndex={-1} data-testid="claiming">We are saving that you have paid. Please keep this page open. It can take up to half a minute.</p>}
        {view === 'unsaved' && (
          <Notice title={failed.current?.unsure === false ? 'We could not save this just now' : "We don't know yet if this reached us"} problem>
            {!failed.current && `You tapped “I've paid” for this order${waits ? ', and we have no answer yet' : ''}. `}
            {whole(`If you have paid, please don't pay again. Try again, or message us on WhatsApp with order ${ref}.`)}
          </Notice>
        )}
        {newer && (
          <Notice title="There is another order from this phone">
            {whole(`Its number is ${newer}. This page is about order ${ref}. If you have already paid for ${ref}, please don't pay again.`)}
          </Notice>
        )}
        <div class="co-ref">
          <span class="co-small">Order number</span>
          <span class="co-num" data-testid="order-ref" data-copy="ref">{ref}</span>
          {copyButton('ref', ref, 'Copy order number', 'co-link')}
          {copyError('ref')}
        </div>
        {closed && <p>{whole(closedText(view, ref))}</p>}
        {!paying && sum}
        {view === 'pay' && (
          <UpiPay orderRef={ref} total={order.total} payee={<Payee {...shop} />} check={check} onPaid={() => void claim()} copyButton={copyButton} copyError={copyError}>
            {whatsapp('Confirm my payment on WhatsApp')}
          </UpiPay>
        )}
        {view === 'noUpi' && <><p>We can't show how to pay on this page just now. Message us and we will tell you.</p>{whatsapp('Ask how to pay on WhatsApp', false)}</>}
        {paying && <>{sum}<p class="co-small">You pay in full in advance. No refund once we start making your order.</p></>}
        {view === 'unsaved' && (
          <>
            {failed.current?.retry === false ? <>{whatsapp('Message us on WhatsApp', false)}{retry}</> : <>{retry}{whatsapp('Message us on WhatsApp')}</>}
            {!waits && <button class="co-link" type="button" data-testid="not-paid" onClick={notPaid}>I have not paid yet</button>}
          </>
        )}
        {(view === 'claimed' || view === 'done') && <Claimed total={order.total} waiting={view === 'claimed'}>{whatsapp('Ask about this order on WhatsApp')}</Claimed>}
        {closed && whatsapp('Message us on WhatsApp', false)}
        {inBag > 0 && <p data-testid="still-in-bag">Your cart still holds {inBag} {inBag === 1 ? 'piece' : 'pieces'}. {inBag === 1 ? 'It is' : 'They are'} not part of this order.</p>}
        {view !== 'claiming' && <button class="co-link" type="button" data-testid="leave-order" onClick={onLeave}>{inBag > 0 ? 'Back to your cart' : 'Start a new order'}</button>}
      </div>
    </div>
  );
}

/** The record of the last order does not fit the rules, so nothing of it is shown or used. */
export function Unreadable({ onLeave }: { onLeave: () => void }) {
  const leave = () => {
    record.clear(); // or it would stand in front of every bag
    onLeave();
  };
  return (
    <div class="co-narrow" data-testid="order-unreadable">
      <h1 id={HEADING} tabIndex={-1}>We can't read your last order</h1>
      <p>This phone kept an order, but what it kept is not complete. Please don't pay from here. Message us on WhatsApp and we will find your order.</p>
      <WhatsApp href={whatsappLink('Hello, I placed an order on your site, but the page can no longer show it. Can you check it for me?')} testid="order-whatsapp">Message us on WhatsApp</WhatsApp>
      <button class="co-link" type="button" data-testid="leave-order" onClick={leave}>Go to your cart</button>
    </div>
  );
}
