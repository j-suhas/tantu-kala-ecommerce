/**
 * The screens of an order the server has: pay, "I've paid", and an order that is closed (LLD-04 §4 and §4a). This file,
 * the payment and the QR maker load only when there is such an order. The page keeps showing this one order.
 */
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'preact/hooks';
import { claimPaid, logEvent } from '../../lib/api';
import { apiUrl, envelope } from '../../lib/api-send';
import { slot } from '../../lib/bag';
import { next } from '../../lib/checkout-machine';
import { lastOrder, orderEvent, saveStatus, type LastOrder } from '../../lib/checkout-store';
import { inr } from '../../lib/format';
import { whatsappLink } from '../../lib/whatsapp';
import Claimed from './Claimed';
import UpiPay from './UpiPay';
import { Err, Notice, PROBLEM, WhatsApp } from './parts';
import type { Own } from './CheckoutApp';
import { amounts, claimResult, closedText, follow, question, titleOf, viewOf, type Claim, type Followed } from './pay';
import type { Shop } from './view';

/** The order for which "I've paid" was tapped without an answer yet. After a load she must not be asked to pay again. */
const tapped = slot('localStorage', 'tk_claim_v2');
const HEADING = 'co-title';
const WORKING = 'co-claiming';
/** A press that begins this soon after the screen changed was meant for what stood there before. */
const TOO_SOON = 700;

interface Props {
  order: LastOrder;
  /** This page got the order itself, and this is what it sent. */
  own: Own | null;
  /** Another order that took the place of this one in storage, by its number. */
  newer: string | null;
  inBag: number;
  shop: Pick<Shop, 'payee' | 'payeeKnown'>;
  /** A new status, or another screen. Never another order. */
  onChange: (now: Followed) => void;
  onLeave: () => void;
}

/** Order numbers stay in one piece, as long as there is room for one on a line. */
const whole = (text: string) => text.split(/(TK-[\dA-Z-]+[.,]?)/).map((t, i) => (i % 2 ? <span class="co-whole" key={i}>{t}</span> : t));

export default function Placed(props: Props) {
  const { order, own, newer, inBag, shop, onChange, onLeave } = props;
  const [, draw] = useReducer((n: number) => n + 1, 0);
  const root = useRef<HTMLDivElement>(null);
  /** "I've paid" on its way, and whether it failed on this page. */
  const sending = useRef(false);
  const failed = useRef<{ retry: boolean } | null>(null);
  const said = useRef(false);
  const claimOf = (): Claim => (sending.current ? 'sending' : tapped.get()?.ref === order.ref ? 'unsaved' : 'none');
  const viewNow = (o: LastOrder) => viewOf(o, Date.now(), claimOf());
  const view = viewNow(order);
  said.current ||= view === 'unsaved' || view === 'claiming';

  /** Before every way to pay: may this order still be paid here? Draws the page again if not. */
  const check = (): boolean => {
    const now = follow(order, lastOrder(Date.now()), Date.now());
    onChange(now);
    draw(0);
    return viewNow(now.order) === view;
  };
  const again = useRef(check);
  again.current = check;
  useEffect(() => {
    const look = () => void (document.visibilityState === 'visible' && again.current());
    const timer = setInterval(look, 30_000);
    document.addEventListener('visibilitychange', look);
    window.addEventListener('focus', look);
    window.addEventListener('storage', look);
    window.addEventListener('pageshow', look);
    look(); // something may have changed while this file was loading
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
      window.removeEventListener('focus', look);
      window.removeEventListener('storage', look);
      window.removeEventListener('pageshow', look);
    };
  }, []);

  // A tap that began before this screen stood still does nothing. On the whole page, because a shorter screen can put the
  // header or nothing at all under her finger; the second half of a double tap must not take the focus away either.
  const at = useRef(0);
  const moved = () => void (at.current = performance.now());
  useLayoutEffect(() => {
    let down: number | undefined;
    const early = () => down !== undefined && down < at.current + TOO_SOON;
    const press = () => void (down = performance.now());
    const cancel = () => void (down = undefined);
    const hold = (e: Event) => void (early() && e.preventDefault());
    const click = (e: Event) => {
      if (early()) {
        e.preventDefault();
        e.stopPropagation();
      }
      cancel();
    };
    const all = Object.entries({ pointerdown: press, touchstart: press, pointercancel: cancel, mousedown: hold, click });
    for (const [name, f] of all) document.addEventListener(name, f, true);
    return () => {
      for (const [name, f] of all) document.removeEventListener(name, f, true);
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
    tapped.set({ ref });
    draw(0);
    // She may close the page or go to another app right now, and that can stop the request. So the same message goes once
    // more in a way that outlives the page. The script takes a repeat (LLD-06 §3).
    let sent = false;
    const leave = () => {
      if (sent) return;
      try {
        sent = navigator.sendBeacon(apiUrl(), envelope('order.claimPaid', payload, {}));
      } catch {
        /* no sendBeacon */
      }
    };
    const hide = () => void (document.visibilityState === 'hidden' && leave());
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', leave);
    const result = claimResult(await claimPaid(payload));
    document.removeEventListener('visibilitychange', hide);
    window.removeEventListener('pagehide', leave);
    sending.current = false;
    if ('status' in result) {
      saveStatus(ref, result.status);
      tapped.clear();
      onChange(follow({ ...order, status: result.status }, lastOrder(Date.now()), Date.now()));
    } else {
      failed.current = result;
      logEvent('client_error', { action: 'order.claimPaid', code: result.code });
    }
    draw(0);
  }

  // One line for every copy button, and for screen readers.
  const [copied, setCopied] = useState<{ what: string; ok: boolean } | null>(null);
  useEffect(() => {
    if (!copied?.ok) return;
    const timer = setTimeout(() => setCopied(null), 3000);
    return () => clearTimeout(timer);
  }, [copied]);
  async function copy(what: string, text: string) {
    if (!check()) return;
    let ok = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      ok = false;
      const shown = root.current?.querySelector(`[data-copy="${what}"]`);
      if (shown) getSelection()?.selectAllChildren(shown);
      logEvent('client_error', { code: 'SCRIPT' });
    }
    setCopied({ what, ok });
  }
  const copyButton = (what: string, text: string, label: string, look = 'co-btn co-btn-second co-btn-small') => (
    <button class={look} type="button" data-testid={`copy-${what}`} onClick={() => void copy(what, text)}>
      {copied?.what === what && copied.ok ? '✓ Copied' : label}
    </button>
  );
  const copyError = (what: string) =>
    copied?.what === what && !copied.ok && <Err>Copying did not work here. We marked the text for you: press and hold it to copy it.</Err>;

  const { ref } = order;
  const paying = view === 'pay' || view === 'noUpi';
  const late = view === 'late' || view === 'clock';
  const closed = late || view === 'expired' || view === 'cancelled';
  const rows = paying ? amounts(own?.sums, order.total) : [];
  const whatsapp = (label: string, second = true) => (
    <WhatsApp href={whatsappLink(question(view, order, said.current))} second={second} testid="order-whatsapp">{label}</WhatsApp>
  );
  const retry = <button class={failed.current?.retry === false ? 'co-btn co-btn-second' : 'co-btn'} type="button" data-testid="claim-retry" onClick={() => void claim()}>Try again</button>;

  return (
    <div ref={root}>
      <p class="co-unseen" role="status" data-testid="copied">{copied ? (copied.ok ? 'Copied' : 'Copying did not work. We marked the text for you.') : ''}</p>
      {/* A new element for each screen, so that no button turns into another one under her finger. */}
      <div class="co-narrow" key={view} data-testid="order-screen" data-screen={next('empty', orderEvent(order, Date.now()))} data-view={view}>
        <h1 id={HEADING} tabIndex={-1}>{titleOf(view, !!own)}</h1>
        {paying && (own ? <p>Your order is saved. It is not paid yet.</p> : <p>If you just tried to place another order, that one is not confirmed.</p>)}
        {view === 'claiming' && <p role="status" id={WORKING} tabIndex={-1} data-testid="claiming">Please keep this page open. This can take up to half a minute.</p>}
        {view === 'unsaved' && (
          <Notice title={failed.current ? 'We could not save this just now' : "We don't know yet if this reached us"} problem>
            {failed.current ? '' : "You tapped “I've paid” for this order, and no answer came. "}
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
          <button class="co-link" type="button" data-testid="copy-ref" onClick={() => void copy('ref', ref)}>{copied?.what === 'ref' && copied.ok ? '✓ Copied' : 'Copy order number'}</button>
          {copyError('ref')}
        </div>
        {closed && <p>{whole(closedText(view, ref))}</p>}
        {!late && view !== 'claimed' && view !== 'done' && (
          <div class="co-sum">
            <dl>
              {paying && !!own?.items.length && (
                <div data-testid="order-items"><dt>{own.items.map((i, n) => <span class="co-row" key={n}>{i.qty} × {i.name}</span>)}</dt></div>
              )}
              {rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
              <div class="co-total"><dt>{paying ? 'Total to pay' : 'Total'}</dt><dd data-testid="order-total">{inr(order.total)}</dd></div>
            </dl>
          </div>
        )}
        {paying && <p class="co-small">You pay in full in advance. No refund once we start making your order.</p>}
        {view === 'pay' && (
          <UpiPay order={order} payee={shop.payee} payeeKnown={shop.payeeKnown} check={check} moved={moved} onPaid={() => void claim()} copyButton={copyButton} copyError={copyError}>
            {whatsapp('Confirm my payment on WhatsApp')}
          </UpiPay>
        )}
        {view === 'noUpi' && <><p>We can't show how to pay on this page just now. Message us and we will tell you.</p>{whatsapp('Ask how to pay on WhatsApp', false)}</>}
        {view === 'unsaved' && (
          <>
            {failed.current?.retry === false ? <>{whatsapp('Message us on WhatsApp', false)}{retry}</> : <>{retry}{whatsapp('Message us on WhatsApp')}</>}
            <button
              class="co-link"
              type="button"
              data-testid="not-paid"
              onClick={() => {
                tapped.clear();
                failed.current = null;
                said.current = false;
                check();
              }}
            >
              I have not paid yet. Show me how to pay
            </button>
          </>
        )}
        {(view === 'claimed' || view === 'done') && <Claimed total={order.total} waiting={view === 'claimed'}>{whatsapp('Ask about this order on WhatsApp')}</Claimed>}
        {closed && whatsapp('Message us on WhatsApp', false)}
        {inBag > 0 && <p data-testid="still-in-bag">Your bag still holds {inBag} {inBag === 1 ? 'piece' : 'pieces'}. {inBag === 1 ? 'It is' : 'They are'} not part of this order.</p>}
        {view !== 'claiming' && <button class="co-link" type="button" data-testid="leave-order" onClick={onLeave}>{inBag > 0 ? 'Back to your bag' : 'Start a new order'}</button>}
      </div>
    </div>
  );
}

/** The record of the last order does not fit the rules, so nothing of it is shown or used. */
export function Unreadable({ onLeave }: { onLeave: () => void }) {
  return (
    <div class="co-narrow" data-testid="order-unreadable">
      <h1 id={HEADING} tabIndex={-1}>We can't read your last order</h1>
      <p>This phone kept an order, but what it kept is not complete. Please don't pay from here. Message us on WhatsApp and we will find your order.</p>
      <WhatsApp href={whatsappLink('Hello, I placed an order on your site, but the page can no longer show it. Can you check it for me?')} testid="order-whatsapp">Message us on WhatsApp</WhatsApp>
      <button class="co-link" type="button" data-testid="leave-order" onClick={onLeave}>Go to your bag</button>
    </div>
  );
}
