/**
 * Paying by UPI. Link and QR code are the same text, from `upiLink()` with the total and number of the order. The QR code
 * is made here: nothing about the order goes to another site. `isMobile()` only decides what comes first.
 */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { SITE } from '../../config/site.mjs';
import type { LastOrder } from '../../lib/checkout-store';
import { inr } from '../../lib/format';
import { isMobile, upiLink } from '../../lib/upi';
import { Notice } from './parts';

/** Four empty squares around the code, as readers expect. */
const EDGE = 4;

function Qr({ text, label }: { text: string; label: string }) {
  const [code, setCode] = useState<{ size: number; path: string } | null | false>(null);
  useEffect(() => {
    import('qrcode').then(({ default: maker }) => {
      const { size, data } = maker.create(text, { errorCorrectionLevel: 'M' }).modules;
      let path = '';
      for (let i = 0; i < data.length; i++) if (data[i]) path += `M${(i % size) + EDGE} ${Math.floor(i / size) + EDGE}h1v1h-1z`;
      setCode({ size: size + 2 * EDGE, path });
    }).catch(() => setCode(false));
  }, [text]);
  if (!code) return <p class="co-qr" data-testid="qr-text">{code === null ? 'Making the QR code' : 'The QR code did not load. Copy the UPI ID instead.'}</p>;
  return (
    <svg class="co-qr" viewBox={`0 0 ${code.size} ${code.size}`} role="img" aria-label={label} shape-rendering="crispEdges" data-testid="qr">
      <path d={code.path} fill="currentColor" />
    </svg>
  );
}

interface Props {
  order: LastOrder;
  payee: string;
  payeeKnown: boolean;
  /** May this order still be paid here? */
  check: () => boolean;
  /** The page moved under her finger. */
  moved: () => void;
  onPaid: () => void;
  copyButton: (what: string, text: string, label: string) => JSX.Element;
  copyError: (what: string) => ComponentChildren;
  children: ComponentChildren;
}

export default function UpiPay({ order, payee, payeeKnown, check, moved, onPaid, copyButton, copyError, children }: Props) {
  const { ref, total } = order;
  const { vpa, payeeName } = SITE.upi;
  const link = upiLink(total, ref);
  const [phone] = useState(isMobile);
  const [open, setOpen] = useState(false);
  /** She tapped the button and is still here, so perhaps no app opened. */
  const [help, setHelp] = useState(false);
  const ways = useRef<HTMLDivElement>(null);
  const wait = useRef<ReturnType<typeof setTimeout>>();
  const stop = () => clearTimeout(wait.current);
  useEffect(() => {
    // Another app is in front now.
    const away = () => void (document.visibilityState === 'hidden' && stop());
    document.addEventListener('visibilitychange', away);
    window.addEventListener('blur', stop);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', away);
      window.removeEventListener('blur', stop);
    };
  }, []);
  useEffect(() => {
    if (!help) return;
    moved();
    ways.current?.scrollIntoView({ block: 'start' });
    ways.current?.focus({ preventScroll: true });
  }, [help]);

  const openApp = (e: Event) => {
    if (!check()) return e.preventDefault();
    stop();
    setHelp(false);
    wait.current = setTimeout(() => {
      setOpen(true);
      setHelp(true);
    }, 1500);
  };
  const app = <a class="co-btn" href={link} data-testid="pay-app" onClick={openApp}>Pay {inr(total)} with a UPI app</a>;
  const qr = <Qr text={link} label={`QR code to pay ${inr(total)} by UPI`} />;
  const more = (title: string, testid: string, inside: ComponentChildren) => (
    <details class="co-more" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary data-testid={testid} onClick={(e) => !check() && e.preventDefault()}>{title}</summary>
      <div>{inside}</div>
    </details>
  );
  const row = (what: string, name: string, shown: string, text: string, label: string) => (
    <div>
      <div class="co-copy">
        <span><span class="co-small">{name}</span><b class="co-whole" data-copy={what} data-testid={`pay-${what}`}>{shown}</b></span>
        {copyButton(what, text, label)}
      </div>
      {copyError(what)}
    </div>
  );
  const rows = (
    <div data-testid="pay-rows">
      {row('upi', 'UPI ID', vpa, vpa, 'Copy UPI ID')}
      {row('amount', 'Amount', inr(total), String(total), 'Copy amount')}
      {row('note', 'Payment note', ref, ref, 'Copy note')}
    </div>
  );
  const helpNote = help && (
    <Notice title="Did no UPI app open?">Copy the UPI ID and the amount into your UPI app, or scan the QR code from another phone.</Notice>
  );
  const done = (
    <>
      <button class="co-btn co-btn-second" type="button" data-testid="ive-paid" onClick={onPaid}>I've paid</button>
      <p class="co-small">Tap this after you have paid. Then we check the payment.</p>
      {children}
    </>
  );

  return (
    <section class="co-part" data-testid="pay">
      <h2>Pay by UPI</h2>
      <p class="co-amount" data-testid="pay-total">{inr(total)}</p>
      <p data-testid="payee">
        <strong>{payeeKnown ? payee : `Your UPI app shows the name ${payeeName}, not Tantu Kala.`}</strong>
        {!payeeKnown && payee && <> <span class="co-owner">{payee}</span></>}
      </p>
      {phone ? (
        <>
          {app}
          <div class="co-ways" ref={ways} tabIndex={-1} data-testid="pay-ways">
            {helpNote}
            {more('Pay from another phone (QR)', 'show-qr', qr)}
            {rows}
          </div>
          {done}
        </>
      ) : (
        <div class="co-ways co-desk" ref={ways} tabIndex={-1} data-testid="pay-ways">
          <div>
            {qr}
            <p class="co-small co-mid">Scan with any UPI app on your phone.</p>
          </div>
          <div>
            {helpNote}
            {rows}
            {done}
            {more('Pay on this device with a UPI app', 'show-app', app)}
          </div>
        </div>
      )}
    </section>
  );
}
