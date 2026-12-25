/**
 * The page behind a payment link (OPS-2, mockup pay-link.html). Reference and token stay in the memory of this file. The
 * amount, and whether it may be paid at all, come only from `order.payInfo` (R-09); payee and UPI ID only from the shop's
 * settings, by `UpiPay` (R-05). The rules and words are in view.ts.
 */
import { useEffect, useLayoutEffect, useReducer, useRef } from 'preact/hooks';
import { payInfo } from '../../lib/api';
import { whatsappLink } from '../../lib/whatsapp';
import UpiPay from '../checkout/UpiPay';
import { Notice, PROBLEM, Payee, WhatsApp } from '../checkout/parts';
import { useCopying, useTapGuard } from '../checkout/screen';
import { moved } from '../checkout/taps';
import Opening, { HEADING } from './Opening';
import { REST, WORDS, isFresh, question, viewOf, type Read, type View } from './view';

/** What the page needs from the shop's settings, worked out when the site is built. */
export interface PayShop {
  payee: string;
  payeeMarker: string;
  canPay: boolean;
}
interface Now {
  view: View;
  amount: number;
  /** When the question left whose answer stands here. */
  asked: number;
  /** A question is on its way. */
  busy: boolean;
  /** This page showed another amount before. */
  changed: boolean;
  /** The amount was asked for again and is still right. */
  checked: boolean;
}

/** `link` never changes: the page starts a new one for another link. */
export default function PayLinkApp({ link, shop }: { link: Read; shop: PayShop }) {
  const mine = typeof link === 'object' ? link : null;
  /** In a ref, so that a second tap sees what the first one did before the page is drawn again. */
  const state = useRef<Now>({ view: mine ? 'opening' : link === 'none' ? 'none' : 'invalid', amount: 0, asked: 0, busy: false, changed: false, checked: false });
  const [, draw] = useReducer((n: number) => n + 1, 0);
  const root = useRef<HTMLDivElement>(null);
  const gone = useRef(false);
  const set = (patch: Partial<Now>) => {
    state.current = { ...state.current, ...patch };
    draw(0);
  };

  async function ask() {
    const { view, amount } = state.current;
    if (!mine || state.current.busy) return;
    const asked = Date.now();
    // On the pay screen the way to pay is out of sight until the answer is there; everywhere else there is none.
    set({ busy: true, view: view === 'pay' ? view : 'opening' });
    const answer = await payInfo(mine);
    if (gone.current) return;
    const now = viewOf(answer, shop.canPay);
    const next = answer.ok ? answer.data.amount : amount;
    set({ busy: false, view: now, amount: next, asked, changed: !!amount && next !== amount, checked: view === 'pay' && next === amount });
    look(); // a phone that slept in between
  }

  /** Before every way to pay: only with an answer that is less than a minute old. Else it is asked for first. */
  function check(): boolean {
    const { view, asked, busy } = state.current;
    if (view === 'pay' && !busy && isFresh(asked, Date.now())) return true;
    void ask();
    return false;
  }
  /** When she comes back to the page. */
  function look() {
    const { view, asked } = state.current;
    if (document.visibilityState === 'visible' && (view === 'pay' || view === 'rest') && !isFresh(asked, Date.now())) void ask();
  }

  useTapGuard();
  const { setCopied, copied, copyButton, copyError, spoken } = useCopying(root, check);

  const latest = useRef(look);
  latest.current = look;
  useEffect(() => {
    const seen = () => latest.current();
    document.addEventListener('visibilitychange', seen);
    window.addEventListener('focus', seen);
    void ask();
    return () => {
      gone.current = true;
      document.removeEventListener('visibilitychange', seen);
      window.removeEventListener('focus', seen);
    };
  }, []);

  const { view, amount, asked, busy, changed, checked } = state.current;
  const again = busy && view === 'pay';

  // A QR code is a way to pay without a tap, so it may not stand here for hours.
  useEffect(() => {
    if (view !== 'pay') return;
    const timer = setTimeout(() => !state.current.busy && set({ view: 'rest' }), REST);
    return () => clearTimeout(timer);
  }, [view, asked]);

  /** A new element for each screen and amount, so that no button turns into another one under her finger. */
  const screen = view + amount;
  const before = useRef('');
  useLayoutEffect(() => {
    const was = before.current;
    if (was === screen) return;
    before.current = screen;
    moved();
    setCopied(null);
    if (!was && view === 'opening') return; // the built page says the same already
    const at = document.getElementById(PROBLEM) ?? document.getElementById(HEADING)!;
    at.focus({ preventScroll: true });
    // At once: the site scrolls smoothly, and on iPhone the next drawing of the page stops that halfway.
    scrollTo({ top: 0, behavior: 'instant' });
    if (at.getBoundingClientRect().bottom > innerHeight) at.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [screen]);

  // While it is asked again the way to pay cannot have the focus. It gets it back in the same place.
  const held = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    moved();
    if (again) held.current = document.activeElement as HTMLElement;
    else if (document.activeElement === document.body) held.current?.focus({ preventScroll: true });
  }, [again]);
  useLayoutEffect(moved, [copied?.ok === false && copied.what]);

  const [title, text] = WORDS[view];
  const ref = mine?.ref;
  const whatsapp = (label: string, second: boolean) => (
    <WhatsApp href={whatsappLink(question(view, ref))} second={second} testid="whatsapp">{label}</WhatsApp>
  );
  const retry = (label: string) => <button class="co-btn" type="button" data-testid="retry" onClick={() => void ask()}>{label}</button>;
  const problem = view === 'offline' || view === 'fault' || view === 'stuck';
  const known = view === 'pay' || view === 'noUpi' || view === 'paid' || view === 'closed' || view === 'rest';

  if (view === 'opening') return <Opening />;
  return (
    <div ref={root}>
      {spoken}
      <div class="pl-page co-narrow" key={screen} data-testid="paylink" data-view={view}>
        <h1 id={HEADING} tabIndex={-1}>{problem ? WORDS.pay[0] : title}</h1>
        {known && (
          <div class="co-ref">
            <span class="co-small">Order reference</span>
            <span class="co-num" data-testid="order-ref">{ref}</span>
          </div>
        )}
        {changed && view === 'pay' && <Notice title="The amount of this order has changed">Pay only the amount you see here now. If you have already paid, do not pay again. Message us.</Notice>}
        {problem ? <Notice title={title} problem>{text}</Notice> : <p>{text}</p>}
        {view === 'pay' && (
          <>
            <p data-testid="paid-already">
              Paid already? Do not pay again. This page shows the amount until we have checked your payment.{' '}
              <a class="co-link" href={whatsappLink(question(view, ref))} target="_blank" rel="noopener noreferrer">Message us</a>
            </p>
            <div class="pl-again">
              <p class={again ? 'co-notice' : 'co-unseen'} role="status" data-testid="again">
                {again ? 'Checking your order again. This can take up to half a minute.' : checked ? 'Checked. You can pay now.' : ''}
              </p>
            </div>
            <div class={again ? 'pl-hidden' : undefined} data-testid="ways">
              <UpiPay orderRef={ref!} total={amount} payee={<Payee {...shop} />} check={check} copyButton={copyButton} copyError={copyError}>
                {whatsapp('Confirm my payment on WhatsApp', true)}
                <p class="co-small">No refund once we start making your order. <a class="co-link" href="/terms/" target="_blank">Read the terms</a></p>
                <p class="co-small">We will never ask for your UPI PIN or a password.</p>
              </UpiPay>
            </div>
          </>
        )}
        {(view === 'offline' || view === 'fault') && <>{retry('Try again')}{whatsapp('Message us on WhatsApp', true)}</>}
        {view === 'rest' && <>{retry('Show the amount again')}{whatsapp('Message us on WhatsApp', true)}</>}
        {view === 'limit' && <>{whatsapp('Ask on WhatsApp', false)}<button class="co-btn co-btn-second" type="button" data-testid="retry" onClick={() => void ask()}>Try again</button></>}
        {view === 'noUpi' && whatsapp('Ask how to pay on WhatsApp', false)}
        {(view === 'paid' || view === 'stuck' || view === 'none') && whatsapp('Message us on WhatsApp', false)}
        {(view === 'closed' || view === 'invalid') && whatsapp('Ask on WhatsApp', false)}
        {view === 'invalid' && <a class="co-btn co-btn-second" href="/shop/">See all pieces</a>}
      </div>
    </div>
  );
}
