/**
 * Paying by UPI. Link and QR code are the same text, from `upiLink()` with the total and number of the order. The QR code
 * is made here: nothing about the order goes to another site. `isMobile()` only decides what comes first: both ways stand
 * above "I've paid".
 */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { SITE } from '../../config/site.mjs';
import { inr } from '../../lib/format';
import { isMobile, upiLink } from '../../lib/upi';
import { NOT_REAL, TEST_SHOP } from '../preview';
import { Notice } from './parts';
import { moved } from './taps';

const NO_APP = 'Did no UPI app open?';
/** Four empty squares around the code, as readers expect. */
const EDGE = 4;

const qrMaker = () => import('qrcode');
/** What the first screen needs beside this file: on a computer that is the QR code. */
export const ready = async () => isMobile() || qrMaker();

function Qr({ text, label }: { text: string; label: string }) {
  const [code, setCode] = useState<{ size: number; path: string } | null | false>(null);
  useEffect(() => {
    qrMaker().then(({ default: maker }) => {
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
  /** The number of the order (Preact keeps the name `ref` for itself). */
  orderRef: string;
  total: number;
  payee: ComponentChildren;
  /** May this order still be paid here? */
  check: () => boolean;
  /** Without it the page has no "I've paid". */
  onPaid?: () => void;
  copyButton: (what: string, text: string, label: string) => JSX.Element;
  copyError: (what: string) => ComponentChildren;
  children: ComponentChildren;
}

export default function UpiPay({ orderRef, total, payee, check, onPaid, copyButton, copyError, children }: Props) {
  const { vpa } = SITE.upi;
  const link = upiLink(total, orderRef);
  const [phone] = useState(isMobile);
  const [open, setOpen] = useState(false);
  /** She tapped the button and is still here, so perhaps no app opened. */
  const [help, setHelp] = useState(false);
  const ways = useRef<HTMLDivElement>(null);
  const paid = useRef<HTMLButtonElement>(null);
  const wait = useRef<ReturnType<typeof setTimeout>>();
  const stop = () => clearTimeout(wait.current);
  useEffect(() => {
    // Another app is in front now.
    const away = () => {
      if (document.visibilityState !== 'hidden') return;
      stop();
      setHelp(false); // one did open, only later
    };
    document.addEventListener('visibilitychange', away);
    window.addEventListener('blur', stop);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', away);
      window.removeEventListener('blur', stop);
    };
  }, []);
  useEffect(() => {
    moved();
    if (!help) return;
    ways.current?.scrollIntoView({ block: 'start' });
    ways.current?.focus({ preventScroll: true });
  }, [help]);

  /** Down to the button. It does not press it, also not with a key that is still held (`repeat`). */
  const toPaid = () => {
    moved();
    paid.current?.scrollIntoView({ block: 'center' });
    paid.current?.focus({ preventScroll: true });
  };
  const box = { ref: ways, tabIndex: -1, role: 'group', 'aria-label': help ? NO_APP : 'Ways to pay', 'data-testid': 'pay-ways' } as const;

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
  /** On a phone the QR code and what makes it come only when she asks for it. */
  const qr = (!phone || open) && <Qr text={link} label={`QR code to pay ${inr(total)} by UPI`} />;
  const more = (title: string, testid: string, inside: ComponentChildren) => (
    <details class="co-more" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary data-testid={testid} onClick={(e) => !check() && e.preventDefault()}>{title}</summary>
      <div>{inside}</div>
    </details>
  );
  const row = (what: string, name: string, shown: string, text: string, label: string) => (
    <div>
      <div class="co-copy">
        <span><span class="co-small">{name}</span><b class="co-whole" translate={false} data-copy={what} data-testid={`pay-${what}`}>{shown}</b></span>
        {copyButton(what, text, label)}
      </div>
      {copyError(what)}
    </div>
  );
  const rows = (
    <div data-testid="pay-rows">
      {row('upi', 'UPI ID', vpa, vpa, 'Copy UPI ID')}
      {row('amount', 'Amount', inr(total), String(total), 'Copy amount')}
      {row('note', 'Payment note', orderRef, orderRef, 'Copy note')}
    </div>
  );
  const name = <div data-testid="payee">{payee}</div>;
  const helpNote = help && (
    <Notice title={NO_APP}>Copy the UPI ID and the amount into your UPI app, or scan the QR code from another phone.</Notice>
  );
  const done = (
    <>
      {onPaid && (
        <>
          <button class="co-btn co-btn-second" type="button" ref={paid} data-testid="ive-paid" onClick={onPaid} onKeyDown={(e) => e.repeat && e.preventDefault()}>I've paid</button>
          <p class="co-small">Press this after you have paid. Then we check the payment.</p>
        </>
      )}
      {children}
    </>
  );

  return (
    <section class="co-part" data-testid="pay">
      <div class="co-head">
        <h2>Pay by UPI</h2>
        <p class="co-amount" data-testid="pay-total">{inr(total)}</p>
      </div>
      {onPaid && (
        <p class="co-head">
          <span>Already paid? Don't pay again.</span>
          <button class="co-link" type="button" data-testid="already-paid" onClick={toPaid}>Use I've paid</button>
        </p>
      )}
      {import.meta.env.PUBLIC_PREVIEW === '1' && <Notice title={TEST_SHOP}>{NOT_REAL}</Notice>}
      {phone ? (
        <>
          {app}
          {name}
          <div class="co-ways" {...box}>
            {helpNote}
            {more('Pay from another phone (QR)', 'show-qr', qr)}
            {rows}
          </div>
          {done}
        </>
      ) : (
        <div class="co-ways co-desk" {...box}>
          <div>
            {qr}
            <p class="co-small co-mid">Scan with any UPI app on your phone.</p>
          </div>
          <div>
            {helpNote}
            {rows}
            {name}
            {more('Pay on this device with a UPI app', 'show-app', app)}
            {done}
          </div>
        </div>
      )}
    </section>
  );
}
