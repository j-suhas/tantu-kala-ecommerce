/**
 * The order status page (PST-1, OPS-8, mockup order-status.html). What is typed stays in this file's memory: never in
 * the address, the storage, the console or an event (R-24, R-25). The rules and words are in view.ts.
 */
import { Component, type ComponentChildren } from 'preact';
import { orderStatus } from '../../lib/api';
import type { ApiActions } from '../../lib/types';
import { whatsappLink } from '../../lib/whatsapp';
import { Err, Notice, PROBLEM, WhatsApp } from '../checkout/parts';
import { STATUS, STEPS, courierLink, isOldRef, problemOf, readPhone, readRef, type Problem } from './view';

type Order = ApiActions['order.status']['data'];
type Field = 'ref' | 'phone';
export type Typed = Record<Field, string>;

const TITLE = 'os-title';
const RESULT = 'os-result';

interface Now {
  typed: Typed;
  errors: Partial<Typed>;
  /** A question is on its way. */
  busy: boolean;
  /** What the answer on the screen is about. */
  asked: Typed;
  /** Counts the answers, so that the same notice is read out again. */
  answers: number;
  problem?: Problem;
  order?: Order;
  copied: 0 | 1 | 2;
  /** For the ear only: an error under a field that has the focus already, so that no move of the focus reads it out. */
  said?: string;
}

const questionAbout = (ref?: string) => (ref ? `Hello, I have a question about order ${ref}.` : 'Hello, I would like to know the status of my order.');
const day = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

const PROBLEMS: Record<Problem, [title: string, text: string]> = {
  missing: ['We could not find that order', 'Check the reference and the phone number, then try again.'],
  limit: ['Too many tries just now', 'They may not have been yours, and your details may be right. Wait 10 minutes and try again, or ask us on WhatsApp.'],
  offline: ['We could not check just now', 'Check your connection and retry. What you typed is still here.'],
  fault: ['We could not check just now', 'Something went wrong on our side. Retry, or ask us on WhatsApp. What you typed is still here.'],
  closed: ['We cannot show the status here', 'Ask us on WhatsApp, with your order reference.'],
};

const check = { ref: readRef, phone: readPhone };
export const EMPTY: Typed = { ref: '', phone: '' };

/**
 * `ready` is false in the built page, until the script runs: then nothing can be sent (R-25).
 * A class, because hooks would be another 1.2 KB for this page.
 */
export default class StatusApp extends Component<{ ready?: boolean; typed?: Typed }> {
  /** Not `state`: a second tap has to see what the first one did before the page is drawn again. */
  now: Now = { typed: this.props.typed ?? EMPTY, errors: {}, busy: false, asked: EMPTY, answers: 0, copied: 0 };
  /** What gets the focus with the next drawing. */
  focus = '';
  /** Counts the questions. The answer to an older one is not used. */
  turn = 0;

  set(patch: Partial<Now>) {
    this.now = { ...this.now, ...patch };
    this.forceUpdate();
  }

  componentDidUpdate() {
    const at = document.getElementById(this.focus);
    this.focus = '';
    if (!at) return;
    at.focus({ preventScroll: true });
    // At once: the site scrolls smoothly, and on iPhone the next drawing of the page stops that halfway.
    if (at.tagName === 'INPUT') {
      // With large text over a phone keyboard, label, hint and error are higher than what is left of the screen.
      const box = at.parentElement!;
      const fits = box.offsetHeight < 0.7 * (visualViewport?.height ?? innerHeight);
      return (fits ? box : at).scrollIntoView({ block: fits ? 'nearest' : 'center', behavior: 'instant' });
    }
    scrollTo({ top: 0, behavior: 'instant' });
    if (at.getBoundingClientRect().bottom > innerHeight) at.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  change(field: Field, value: string) {
    const { typed, errors } = this.now;
    const checked = check[field](value);
    this.turn++; // an answer on its way belongs to what stood here before
    this.set({
      typed: { ...typed, [field]: value },
      // A line that is there is kept right while she types. A new one comes only with "Check status".
      errors: { ...errors, [field]: errors[field] && !checked.ok ? checked.message : undefined },
      busy: false,
      said: undefined,
    });
  }

  submit = (e: Event) => {
    e.preventDefault();
    const { typed, busy } = this.now;
    if (!this.props.ready || busy) return;
    const [r, p] = [readRef(typed.ref), readPhone(typed.phone)];
    if (r.ok && p.ok) return void this.ask({ ref: r.value!, phone: p.value! });
    this.focus = r.ok ? 'os-phone' : 'os-ref';
    const errors = { ref: r.ok ? undefined : r.message, phone: p.ok ? undefined : p.message };
    const isThere = document.activeElement?.id === this.focus;
    this.set({ errors, answers: this.now.answers + 1, said: isThere ? errors.ref || errors.phone : undefined });
  };

  async ask(asked: Typed) {
    if (this.now.busy) return;
    const mine = ++this.turn;
    this.set({ busy: true, errors: {}, said: undefined });
    const answer = await orderStatus(asked); // two tries at most, 21 seconds
    if (mine !== this.turn) return;
    this.focus = answer.ok ? RESULT : PROBLEM;
    this.set({ busy: false, asked, answers: this.now.answers + 1, copied: 0, ...(answer.ok ? { order: answer.data, problem: undefined } : { problem: problemOf(answer.error) }) });
  }

  /** Back to the form, with what was typed or empty. */
  form(typed: Typed) {
    this.turn++;
    this.focus = TITLE;
    this.set({ typed, order: undefined, problem: undefined, errors: {}, busy: false, said: undefined });
  }

  async copy(text: string) {
    let copied: Now['copied'] = 1;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      copied = 2;
    }
    this.set({ copied });
  }

  render() {
    const { now: s, props: { ready } } = this;
    const page = (testid: string, children: ComponentChildren) => (
      <div class="os-page co-narrow" data-testid={testid}>
        <h1 id={TITLE} tabIndex={-1}>Order status</h1>
        {children}
      </div>
    );
    const { asked, busy, problem, order } = s;
    const another = (
      <button class="co-btn co-btn-second" type="button" data-testid="another" onClick={() => this.form(EMPTY)}>Check another order</button>
    );

    if (order) {
      const { title, text, step } = STATUS[order.status];
      const { courier, trackingNumber: number } = order;
      const link = courierLink(order.trackingUrl);
      const isDirect = !!link && !!number && link.includes(encodeURIComponent(number));
      const shipped = order.status === 'Shipped';
      const isClosed = step === undefined;
      return page('status-result', (
        <>
          <p class="co-small">{asked.ref}. Last update: <time dateTime={order.updatedAt}>{day.format(new Date(order.updatedAt))}</time></p>
          <h2 id={RESULT} tabIndex={-1} data-testid="status-title">{title}</h2>
          <p>
            {text}
            {shipped && (!number ? ' We have no tracking number to show here.' : !isDirect && " Copy the tracking number and paste it on the courier's page.")}
          </p>
          {!isClosed && (
            <ol class="os-steps" role="list" aria-label="Progress">
              {STEPS.map((name, i) => (
                <li key={name} class={i < step ? 'os-done' : i === step ? 'os-now' : undefined} aria-current={i === step ? 'step' : undefined}>
                  <span class="os-dot" aria-hidden="true">{i < step ? '✓' : i + 1}</span>
                  <span>
                    {i === 1 && order.status === 'Payment claimed' ? 'Checking payment' : name}
                    <span class="os-what">{i < step ? 'Done' : i === step ? 'You are here' : 'Not yet'}</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
          {(courier || number) && (
            <div>
              {courier && <div class="os-fact"><span><span class="co-small">Courier</span><b data-testid="courier">{courier}</b></span></div>}
              {number && (
                <div class="os-fact">
                  <span><span class="co-small">Tracking number</span><b class="os-number" translate={false} data-testid="tracking-number">{number}</b></span>
                  {/* All three stand in the button, one on top of the other, so it never changes its size. */}
                  <button class="co-btn co-btn-second os-copy" type="button" data-testid="copy" onClick={() => void this.copy(number)}>
                    {['Copy number', 'Copied', 'Copy by hand'].map((word, i) => <span key={word} data-off={i !== s.copied || undefined}>{word}</span>)}
                  </button>
                  <span class="co-unseen" role="status">{['', 'Copied', 'Could not copy. Select the number by hand.'][s.copied]}</span>
                </div>
              )}
            </div>
          )}
          {link && (
            <>
              <a class="co-btn" href={link} target="_blank" rel="noopener noreferrer" data-testid="track">{isDirect ? 'Track with the courier' : "Open the courier's tracking page"}</a>
              <p class="co-small">Opens the courier's site in a new tab.</p>
            </>
          )}
          {(step === 0 || step === 1 || isClosed) && (
            <WhatsApp href={whatsappLink(step === 0 ? `Hello, this is about the payment for order ${asked.ref}.` : questionAbout(asked.ref))} second={!isClosed} testid="whatsapp">
              {step === 0 ? 'Message us about payment' : 'Message us on WhatsApp'}
            </WhatsApp>
          )}
          {another}
          {step! > 1 && <Ask about={asked.ref} />}
          {order.status === 'Expired' && <a class="co-link" href="/shop/">See all pieces</a>}
        </>
      ));
    }

    const [title, text] = problem ? PROBLEMS[problem] : [];
    const notice = problem && <Notice key={s.answers} title={title!} problem>{text}</Notice>;
    // Last on the page: nothing above it moves when it gets its words.
    const waiting = <p role="status" data-testid="waiting">{busy ? 'Checking. This can take about 20 seconds.' : ''}</p>;
    const button = (word: string) => (busy ? <><span class="co-spin" aria-hidden="true" />Checking</> : word);
    const state = { 'aria-busy': busy || undefined, 'aria-disabled': busy || undefined };

    if (problem && problem !== 'missing') {
      const again = problem === 'offline' || problem === 'fault';
      return page('status-problem', (
        <>
          {notice}
          {again && <button class="co-btn" type="button" data-testid="retry" {...state} onClick={() => void this.ask(asked)}>{button('Retry')}</button>}
          <WhatsApp href={whatsappLink(questionAbout(asked.ref))} second={again} testid="whatsapp">Ask us on WhatsApp</WhatsApp>
          {problem === 'closed' ? another : <button class="co-link" type="button" data-testid="change" onClick={() => this.form(s.typed)}>Back to what you typed</button>}
          {waiting}
        </>
      ));
    }

    const field = (name: Field, label: string, hint: string, attrs: object) => {
      const id = `os-${name}`;
      const error = s.errors[name];
      return (
        <div class="co-field">
          <label for={id}>{label}</label>
          <span class="co-small" id={`${id}-hint`}>{hint}</span>
          <input
            class="co-input" id={id} value={s.typed[name]} data-testid={`field-${name}`} aria-required="true"
            aria-invalid={error ? 'true' : undefined} aria-describedby={`${id}-hint${error ? ` ${id}-err` : ''}`}
            onInput={(e) => this.change(name, e.currentTarget.value)} {...attrs}
          />
          {error && <Err id={`${id}-err`}>{error}</Err>}
        </div>
      );
    };
    return page('status-form', (
      <>
        {notice}
        {problem && isOldRef(asked.ref) && (
          <>
            <p>This is an older reference, and we may not have that order here. We can look for it if you message us.</p>
            <WhatsApp href={whatsappLink(questionAbout(asked.ref))} second testid="whatsapp-old">Ask about this order on WhatsApp</WhatsApp>
          </>
        )}
        {!problem && <p>Enter both to see where your order is.</p>}
        <form class="co-narrow" method="post" noValidate onSubmit={this.submit}>
          {field('ref', 'Order reference', 'Starts with TK. It was on the screen when you ordered.', {
            type: 'text', autocapitalize: 'characters', autocomplete: 'off', autocorrect: 'off', spellcheck: false, enterkeyhint: 'next',
            onKeyDown: (e: KeyboardEvent) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              document.getElementById('os-phone')!.focus();
            },
          })}
          {field('phone', 'Phone (WhatsApp)', 'The number you ordered with. We use it only to match it with this order.', {
            type: 'tel', inputmode: 'tel', autocomplete: 'tel-national', enterkeyhint: 'go',
          })}
          <button class="co-btn" type="submit" data-testid="check" disabled={!ready} {...state}>{ready ? button('Check status') : 'Loading the form'}</button>
        </form>
        <Ask about={problem && asked.ref} />
        <p class="co-unseen" role="status" data-testid="said">{s.said && <span key={s.answers}>{s.said}</span>}</p>
        {waiting}
      </>
    ));
  }
}

const Ask = ({ about }: { about?: string }) => (
  <a class="co-link" href={whatsappLink(questionAbout(about))} target="_blank" rel="noopener noreferrer" data-testid="whatsapp">Ask us on WhatsApp</a>
);
