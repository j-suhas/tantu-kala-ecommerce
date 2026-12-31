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
import { DONT, WORDS, isFresh, isOld, question, viewOf, type Read, type View } from './view';

const STILL = 'pl-still';
const CHANGED = 'pl-changed';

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
  /** This page showed another amount before. Never goes back. */
  changed: boolean;
  /** She may have paid since the amount came first, and it is still the same. */
  still: boolean;
  /** She pressed a way to pay, and the page asked first: nothing was copied or opened. */
  tapped: boolean;
  /** Counts how often she has to be told so. */
  told: number;
}

/** `link` never changes: the page starts a new one for another link. */
export default function PayLinkApp({ link, shop }: { link: Read; shop: PayShop }) {
  const mine = typeof link === 'object' ? link : null;
  /** In a ref, so that a second tap sees what the first one did before the page is drawn again. */
  const state = useRef<Now>({ view: mine ? 'opening' : link === 'none' ? 'none' : 'invalid', amount: 0, asked: 0, busy: false, changed: false, still: false, tapped: false, told: 0 });
  const [, draw] = useReducer((n: number) => n + 1, 0);
  const root = useRef<HTMLDivElement>(null);
  const gone = useRef(false);
  const set = (patch: Partial<Now>) => {
    state.current = { ...state.current, ...patch };
    draw(0);
  };

  /** `tapped`: she pressed a way to pay, and got this question instead. */
  async function ask(tapped = false) {
    const { view, amount, changed, told } = state.current;
    if (!mine || state.current.busy) return;
    const asked = Date.now();
    // On the pay screen the way to pay is out of sight until the answer is there; everywhere else there is none.
    set({ busy: true, tapped, view: view === 'pay' ? view : 'opening' });
    const answer = await payInfo(mine);
    if (gone.current) return;
    const now = viewOf(answer, shop.canPay);
    const next = answer.ok ? answer.data.amount : amount;
    const still = !!amount && next === amount;
    set({ busy: false, view: now, amount: next, asked, changed: changed || (!!amount && next !== amount), still, told: told + Number(still) });
    look(); // a phone that slept in between
  }

  /** Before every way to pay: only with an answer that is less than a minute old. Else it is asked for first. */
  function check(): boolean {
    const { view, asked, busy } = state.current;
    if (view === 'pay' && !busy && isFresh(asked, Date.now())) return true;
    void ask(true);
    return false;
  }
  /** The page was out of sight while the way to pay stood here, so she may have paid: with the app, a copied UPI ID or a saved QR code. */
  const away = useRef(false);
  /** When she comes back to the page. */
  function look() {
    const { view, asked, busy, told } = state.current;
    if (document.visibilityState !== 'visible') return void (away.current ||= view === 'pay');
    if (view !== 'pay' && view !== 'rest') return;
    if (!isFresh(asked, Date.now())) void ask();
    else if (away.current && !busy) set({ still: true, tapped: false, told: told + 1 });
    else return;
    away.current = false;
  }
  /** A QR code is a way to pay without a tap, so it may not stand here for hours. The clock counts: timers sleep with the computer. */
  function tick() {
    const { view, asked, busy } = state.current;
    if (view === 'pay' && !busy && isOld(asked, Date.now())) set({ view: 'rest' });
  }

  useTapGuard();
  const { setCopied, copied, copyButton, copyError, spoken } = useCopying(root, check);

  const latest = useRef({ look, tick });
  latest.current = { look, tick };
  useEffect(() => {
    const seen = () => latest.current.look();
    const timer = setInterval(() => latest.current.tick(), 30_000);
    document.addEventListener('visibilitychange', seen);
    window.addEventListener('focus', seen);
    void ask();
    return () => {
      gone.current = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', seen);
      window.removeEventListener('focus', seen);
    };
  }, []);

  const { view, amount, busy, changed, still, tapped, told } = state.current;
  const again = busy && view === 'pay';

  /** A new element for each screen and amount, so that no button turns into another one under her finger. */
  const screen = view + amount;
  const before = useRef('');
  // The line about paying twice comes before the heading: she must not miss it, and the pay button must not have the focus.
  useLayoutEffect(() => {
    const was = before.current;
    before.current = screen;
    moved();
    if (was !== screen) setCopied(null);
    if (!was && view === 'opening') return; // the built page says the same already
    const line = view === 'pay' ? document.getElementById(still ? STILL : CHANGED) : null;
    const at = line ?? document.getElementById(PROBLEM) ?? document.getElementById(HEADING)!;
    at.focus({ preventScroll: true });
    // At once: the site scrolls smoothly, and on iPhone the next drawing of the page stops that halfway.
    if (was !== screen) scrollTo({ top: 0, behavior: 'instant' });
    const { top, bottom } = at.getBoundingClientRect();
    if (top < 0 || bottom > innerHeight) at.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [screen, told]);
  useLayoutEffect(moved, [again]);
  useLayoutEffect(moved, [copied?.ok === false && copied.what]);

  const [title, text] = WORDS[view];
  const known = !!amount || view === 'noUpi' || view === 'paid' || view === 'closed';
  /** The order, once our script has said that it belongs to this link. */
  const ref = known ? mine?.ref : undefined;
  const whatsapp = (label: string, second: boolean) => (
    <WhatsApp href={whatsappLink(question(view, ref))} second={second} testid="whatsapp">{label}</WhatsApp>
  );
  const retry = (label: string) => <button class="co-btn" type="button" data-testid="retry" onClick={() => void ask()}>{label}</button>;
  const problem = view === 'offline' || view === 'fault' || view === 'stuck';

  const nothing = tapped && 'We checked your order first, so nothing was copied or opened. ';
  const dont = <strong>Paid, or does your app say pending? Do not pay again.</strong>;
  const until = (
    <>
      This page shows the amount until we have checked your payment.{' '}
      <a class="co-link" href={whatsappLink(question(view, ref))} target="_blank" rel="noopener noreferrer">Message us</a>
    </>
  );

  if (view === 'opening') return <Opening />;
  return (
    <div ref={root}>
      {spoken}
      <div class="pl-page co-narrow" key={screen} data-testid="paylink" data-view={view}>
        <h1 id={HEADING} tabIndex={-1}>{problem ? WORDS.pay[0] : title}</h1>
        {known && (
          <div class="co-ref">
            <span class="co-small">Order reference</span>
            <span class="co-num" translate={false} data-testid="order-ref">{ref}</span>
          </div>
        )}
        {changed && view === 'pay' && (
          <div id={CHANGED} tabIndex={-1} data-testid="changed">
            <Notice title="The amount of this order has changed">{!still && nothing}Pay only the amount you see here now. {DONT}</Notice>
          </div>
        )}
        {problem ? <Notice title={title} problem>{text}</Notice> : <p>{text}</p>}
        {!!amount && (view === 'invalid' || view === 'limit') && <p>{DONT}</p>}
        {view === 'pay' && (
          <>
            {!still && <p data-testid="paid-already">{dont} {until}</p>}
            <div class={again ? 'pl-again' : undefined} role="status">
              {again && <p class="co-notice pl-line" data-testid="again">Checking your order again. This can take up to half a minute.</p>}
            </div>
            {!again && still && (
              <p class="co-notice pl-line" id={STILL} tabIndex={-1} data-testid="again">
                {dont}{until}<br />{nothing}Not paid yet? The amount is still right{tapped && ', so press the button again'}.
              </p>
            )}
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
