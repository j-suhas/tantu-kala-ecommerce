/**
 * The bag and the checkout up to a saved order (LLD-04). This file holds what the page knows and what happens on
 * each tap; the rules are in src/lib. The order of the calls is in work/L3-1/handoff-a.md.
 *
 * The bag and the details are on one page, so there is no "Continue": the first change to the form, or "Place
 * order", enters the details.
 */
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef } from 'preact/hooks';
import { BAG_EVENT, clearBag, countPieces, getBag, lineKey, removeLine, slot } from '../../lib/bag';
import { next, type CheckoutEvent, type CheckoutState } from '../../lib/checkout-machine';
import {
  UNCONFIRMED,
  addForFreeDelivery,
  bagEvent,
  buildOrder,
  orderTotals,
  sendOrder,
  unconfirmedOrder,
  whatsappItems,
  type OrderPayload,
  type Step,
} from '../../lib/checkout-order';
import { checkoutKey, firstStep, freshCheckout, lastOrder, lastSent, orderEvent, readDraft, saveDraft, type Draft, type LastOrder } from '../../lib/checkout-store';
import { checkField, type FormField } from '../../lib/form-checks';
import { inr } from '../../lib/format';
import type { Totals, TotalsFailure } from '../../lib/pricing';
import type { CartLine, OrderTotals } from '../../lib/types';
import { orderMessage, whatsappLink, type OrderMessage } from '../../lib/whatsapp';
import Bag, { lineId } from './Bag';
import Details, { LABELS, pathOf, pinOf } from './Details';
import Failure, { SentOrder } from './Failure';
import Offers from './Offers';
import Summary from './Summary';
import { Notice, PROBLEM, WhatsApp } from './parts';
import { dropSource, orderSource } from './source';
import { SAVED_KEY, markSaved, messageOf, outcome, storedMessage, type Sent } from './tabs';
import { bagLabel, lineIssues, sameTotals, type Shop } from './view';

const ORDER_THESE = 'Hello, I would like to order these pieces.';
const QUOTE_THESE = 'Hello, I would like a quote for these pieces.';
const HEADING = 'co-title';
const PLACING = 'co-placing';
/** A press that begins this soon after the total or the screen changed was meant for what stood there before. */
const TOO_SOON = 700;
const ORDER_SCREENS: CheckoutState[] = ['placed', 'paymentClaimed', 'closed', 'expired', 'cancelled'];
/** For an order that waits for its answer where nothing can be sent again. */
const ASK_US = "We don't know yet if your order reached us. Send it to us on WhatsApp and we'll check for you.";
const LAST_ORDER = 'tk_last_order_v2';
/** The screens of an order come when there is one. They start to load with "Place order", so that they are there in time. */
let orderScreens: typeof import('./Placed') | undefined;
let loading: Promise<boolean> | undefined;
const loadOrderScreens = () =>
  (loading ??= import('./Placed').then(
    (m) => !!(orderScreens = m),
    () => (loading = undefined, false),
  ));
/** There is a record of an order, but `lastOrder` refuses it. */
const isUnreadable = (order: LastOrder | null): boolean => {
  try {
    return !order && localStorage.getItem(LAST_ORDER) !== null;
  } catch {
    return false;
  }
};
/** Which of city and state came from the pincode: `{ city: true }`. Beside the draft in this tab, nothing personal. */
const looked = slot('sessionStorage', 'tk_checkout_looked_v2');

interface Now {
  screen: CheckoutState;
  /** The last order of this phone. On its own screens it stays the order they opened with. */
  order: LastOrder | null;
  /** The number of the order this page got an answer for, and what it sent. */
  own: { ref: string; items: { name: string; qty: number }[]; sums?: OrderTotals } | null;
  /** Another order that took the place of `order` in storage. */
  newer: string | null;
  unreadable: boolean;
  /** The screens of the order did not load. */
  stuck: boolean;
  lines: CartLine[];
  form: Draft;
  /** The code field; `form.offerCode` is the code that was applied. */
  typedCode: string;
  errors: Record<string, string>;
  problem: {
    /** Not used with `fields`. */
    title?: string;
    text?: string;
    /** Keys of `errors`. Shows those that are left, and goes with the last one. */
    fields?: string[];
    /** The total it names: with any other total on the page the message goes. */
    total?: number | null;
    /** The pieces it is about, by `lineKey`: when none is left in the bag the message goes. */
    pieces?: string[];
  } | null;
  /** Slugs the server said are gone. */
  refused: string[];
  failed: Extract<Step, { kind: 'failed' }> | null;
  /** "Try again": the order on its way. The bag can be another one by now. */
  resent: OrderMessage | null;
  /** Goes up when the totals have to be worked out again. */
  round: number;
  /** The total can be another one now: read it out. */
  changed: boolean;
  /** WhatsApp was opened with this bag. */
  opened: boolean;
}

export default function CheckoutApp({ shop }: { shop: Shop }) {
  const { mode, products, settings } = shop;
  const onSite = mode === 'site';

  const totalsOf = (lines: CartLine[], form: Draft) =>
    orderTotals({ lines, products, settings, code: form.offerCode, giftWrap: onSite && form.giftWrap, now: Date.now() });
  /** The pieces that count. */
  const orderable = (lines: CartLine[], refused: string[]) => {
    const issues = lineIssues(lines, products, refused);
    return lines.filter((_, i) => !issues[i]?.gone);
  };

  /** The message this tab sent. The store forgets it as soon as any tab has an order with its key. */
  const mine = useRef<Sent>();

  /** An order that this tab did not send. */
  const anotherOrder = (order: LastOrder | null): Now['problem'] => ({
    title: 'Another tab placed an order',
    text: `${order ? ` Its number is ${order.ref}.` : ''} Nothing was ordered in this tab. Look at that order first.${getBag().length > 0 ? ' If you want one more, check your bag and details here and place it.' : ''}`,
  });

  const whatWasSent = (payload: OrderPayload | undefined) => ({
    items: payload ? whatsappItems(payload.items, products).map(({ name, qty }) => ({ name, qty })) : [],
    sums: payload?.clientTotals,
  });

  /** Everything again from storage: after a load, the Back button, or an order in another tab. */
  function start(): Now {
    const lines = getBag();
    mine.current = storedMessage() ?? mine.current;
    const result = outcome(mine.current);
    let form = result === 'same' ? {} : readDraft();
    // The store has dropped the details if it heard of that order first. They belong to an order nobody has.
    if (result === 'other' && !Object.keys(form).length) form = ref.current?.form ?? form;
    const bag = bagEvent(totalsOf(lines, form));
    const first = firstStep(bag);
    if (result !== 'open') mine.current = undefined; // this order is over for this tab
    if (result === 'other') {
      checkoutKey();
      saveDraft(form);
      focus.current = PROBLEM;
    }
    return {
      screen: result === 'other' ? next('empty', bag) : first.state,
      own: result === 'same' && first.order ? { ref: first.order.ref, items: [] } : null, newer: null, stuck: false,
      unreadable: result !== 'other' && first.state !== 'placeFailed' && isUnreadable(first.order),
      order: first.order, lines, form, typedCode: form.offerCode ?? '',
      problem: result === 'other' ? anotherOrder(first.order) : null,
      errors: {}, refused: [], failed: null, resent: null, round: 0, changed: false, opened: false,
    };
  }

  // One object behind a ref: a second tap has to see what the first one did before the page is drawn again.
  const ref = useRef<Now>();
  const focus = useRef<string | null>(null);
  const s = (ref.current ??= start());
  const [, draw] = useReducer((n: number) => n + 1, 0);
  const hp = useRef<HTMLInputElement>(null);
  /** The total on the page, and the one that stood there when the press on "Place order" began. */
  const shown = useRef<number | null>(null);
  const pressed = useRef<{ total: number | null; early: boolean }>();
  /** The kind of screen, and when it or the total last changed. */
  const view = useRef<{ kind: string; at: number }>();
  const press = (finger: boolean) =>
    void (pressed.current = { total: shown.current, early: finger && performance.now() - view.current!.at < TOO_SOON });
  const set = (patch: Partial<Now>) => {
    ref.current = { ...ref.current!, ...patch };
    draw(0);
  };
  const go = (...events: CheckoutEvent[]) => events.reduce(next, ref.current!.screen);
  const again = () => {
    mine.current = undefined; // only what storage says
    focus.current = HEADING;
    set(start());
  };

  const showsOrder = ({ order, screen } = ref.current!) => !!order && ORDER_SCREENS.includes(screen);
  /** The order on the page stays this one. Only its own record moves it on, and never back to paying (LLD-04 §4a). */
  function follow(): LastOrder {
    const now = ref.current!;
    const kept = lastOrder(Date.now());
    const same = kept?.ref === now.order!.ref;
    const order = same && kept!.status !== 'Placed' && kept!.status !== now.order!.status ? { ...now.order!, status: kept!.status } : now.order!;
    const newer = kept && !same ? kept.ref : null;
    const screen = next('empty', orderEvent(order, Date.now()));
    if (order !== now.order || newer !== now.newer || screen !== now.screen) set({ order, newer, screen });
    return order;
  }

  useEffect(() => {
    const busy = () => ref.current!.screen === 'placing';
    const onBag = () => {
      if (busy()) return; // the order on its way stays on the page; its answer brings the bag of then
      const lines = getBag();
      set({ lines, changed: true, screen: go(bagEvent(totalsOf(lines, ref.current!.form))) });
    };
    const onShow = (e: PageTransitionEvent) => e.persisted && (showsOrder() ? follow() : again());
    // Another tab saved an order, or got a new status for one.
    const onStorage = (e: StorageEvent) => {
      if (busy()) return;
      if (showsOrder()) return void follow();
      const { screen, order: old } = ref.current!;
      if (e.key === LAST_ORDER) {
        const kept = lastOrder(Date.now());
        return kept && kept.ref === old?.ref ? set({ order: kept }) : undefined;
      }
      if (e.key !== SAVED_KEY) return;
      if (outcome(mine.current) !== 'open') return set(start());
      // A failure of another order stays until she acts.
      if (['placeFailed', 'placeRefused'].includes(screen)) return;
      const order = lastOrder(Date.now());
      set({ order, problem: anotherOrder(order) });
    };
    window.addEventListener(BAG_EVENT, onBag);
    window.addEventListener('pageshow', onShow);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(BAG_EVENT, onBag);
      window.removeEventListener('pageshow', onShow);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const { lines, form, screen, refused, round } = s;
  const { issues, totals, prices, more } = useMemo(() => {
    const issues = lineIssues(lines, products, refused);
    const good = lines.filter((_, i) => !issues[i]?.gone);
    const totals = totalsOf(good, form);
    let n = 0;
    const prices = lines.map((_, i) => (issues[i]?.gone || !totals.ok ? undefined : totals.lines[n++]));
    const more = addForFreeDelivery({ lines: good, products, settings, code: form.offerCode, giftWrap: onSite && form.giftWrap, now: Date.now() });
    return { issues, totals, prices, more };
  }, [lines, refused, round, form.offerCode, form.giftWrap]);
  const blocked = issues.some(Boolean);
  const total = totals.ok ? totals.total : null;

  const { problem: old } = s;
  const left = old?.fields?.filter((f) => s.errors[f]);
  if (old && (left?.length === 0 || (old.total !== undefined && old.total !== total) || (old.pieces && !lines.some((l) => old.pieces!.includes(lineKey(l)))))) s.problem = null;

  const placing = screen === 'placing';
  const orderScreen = showsOrder(s);
  const needsOrder = orderScreen || s.unreadable;
  const failure = screen === 'placeFailed' || screen === 'placeRefused';
  const quote = screen === 'quoteOnly' || (totals.ok && totals.quoteOnly);
  const kind = needsOrder ? 'order' : failure ? 'failure' : placing ? 'placing' : screen === 'empty' ? 'empty' : quote ? 'quote' : 'form';

  // Not useEffect: that one can run late, before the next drawing, and would then use up the request too early.
  useLayoutEffect(() => {
    const { current: before } = view;
    if (!before) view.current = { kind, at: -TOO_SOON };
    else if (before.kind !== kind || shown.current !== total) view.current = { kind, at: performance.now() };
    // The button or field she used can be gone with the old screen.
    if (before && before.kind !== kind && document.activeElement === document.body) focus.current ??= HEADING;
    shown.current = total;
    if (!focus.current) return;
    document.getElementById(focus.current)?.focus();
    focus.current = null;
  });

  useEffect(() => {
    if (!needsOrder || orderScreens || s.stuck) return;
    void loadOrderScreens().then((ok) => {
      if (document.activeElement?.id === HEADING) focus.current = HEADING;
      set({ stuck: !ok });
    });
  });

  /** Before anything is kept: a key for this checkout. After an order the store ignores drafts until then. */
  function enter() {
    checkoutKey();
    if (ref.current!.screen === 'cart') ref.current!.screen = go('continue');
  }

  /** `found`: the city and state come from the pincode and not from her. They go with that pincode. */
  function change(patch: Draft, found = false) {
    if (onSite && ref.current!.screen !== 'placing') enter();
    const now = ref.current!;
    const own = { ...looked.get() };
    const newPin = 'pincode' in patch && pinOf(patch) !== pinOf(now.form);
    for (const f of ['city', 'state'] as const) {
      if (newPin && own[f] === true) patch = { ...patch, [f]: '' };
      if (f in patch) own[f] = found;
    }
    if ('city' in patch || 'state' in patch) looked.set(own);
    const form = { ...now.form, ...patch };
    if (onSite) saveDraft(form);
    const errors = { ...now.errors };
    for (const field of Object.keys(patch) as (keyof Draft)[])
      if (field !== 'giftWrap' && errors[pathOf(field)]) recheck(errors, field, form);
    set({ form, errors, changed: now.changed || 'giftWrap' in patch || 'offerCode' in patch });
  }

  function recheck(errors: Record<string, string>, field: FormField, form: Draft) {
    const checked = checkField(field, form[field], field === 'giftMessage' ? settings.giftMessage.maxLength : undefined);
    if (checked.ok) delete errors[pathOf(field)];
    else errors[pathOf(field)] = checked.message;
  }

  function leave(field: FormField) {
    const { form, errors } = ref.current!;
    if (!form[field]?.trim()) return; // an empty field is only wrong at "Place order"
    const now = { ...errors };
    recheck(now, field, form);
    set({ errors: now });
  }

  function applyCode() {
    const checked = checkField('offerCode', ref.current!.typedCode);
    change({ offerCode: checked.ok ? checked.value : undefined });
    const { offerCode, ...errors } = ref.current!.errors;
    set({ errors: checked.ok ? errors : { ...errors, offerCode: checked.message } });
  }

  function remove(line: CartLine) {
    removeLine(lineKey(line));
    focus.current = HEADING;
    draw(0);
  }

  const showProblem = (problem: Now['problem'], more: Partial<Now> = {}) => {
    focus.current = PROBLEM;
    set({ problem, ...more });
  };

  async function send(payload: OrderPayload | undefined, before: Totals | null, event: 'place' | 'retry') {
    // The server names a piece by its place in this list.
    const pieces = (payload ? ref.current!.lines : (lastSent()?.payload.items ?? [])).map(lineKey);
    const sent = whatWasSent(payload ?? lastSent()?.payload);
    void loadOrderScreens();
    focus.current = PLACING; // also brings it onto the screen
    set({ screen: go(event), problem: null, errors: {}, failed: null, opened: false, resent: payload ? null : unconfirmedOrder(products) });
    const answer = sendOrder(payload, { hp: hp.current?.value ?? '' });
    const message = lastSent();
    mine.current = message ? messageOf(message) : undefined;
    const step = await answer;
    const now = ref.current!;
    if (step.kind !== 'saved') {
      // Refused: whatever the other tab ordered, it was not this message.
      if (mine.current && (step.kind !== 'failed' || !step.retry)) mine.current = { key: mine.current.key };
      if (outcome(mine.current) !== 'open') {
        focus.current = HEADING;
        const fresh = start();
        return set({
          ...fresh,
          own: fresh.own && { ref: fresh.own.ref, ...sent },
          refused: step.kind === 'gone' ? [...now.refused, ...step.slugs] : now.refused,
        });
      }
    } else {
      if (mine.current) markSaved(mine.current);
      dropSource(mine.current?.key);
      mine.current = undefined;
      // The details and the key are gone from storage; here they go too (R-26).
      const screen = go(step.event);
      const fresh = start();
      history.replaceState(null, '', location.pathname);
      set({ ...fresh, order: step.order, own: { ref: step.order.ref, ...sent }, unreadable: false, screen: screen === now.screen ? fresh.screen : screen });
      focus.current = HEADING;
      return;
    }
    const lines = getBag();
    const to = next(go(step.event), bagEvent(totalsOf(lines, now.form)));
    const patch: Partial<Now> = { lines, screen: to, round: now.round + 1 };
    if (step.kind === 'failed') {
      focus.current = PROBLEM;
      return set({ ...patch, failed: step });
    }
    if (step.kind === 'quote') {
      focus.current = HEADING;
      return set(patch);
    }
    const refused = step.kind === 'gone' ? [...now.refused, ...step.slugs] : now.refused;
    const after = totalsOf(orderable(lines, refused), now.form);
    if (step.kind === 'gone') {
      const pieces = lines.filter((l) => step.slugs.includes(l.slug)).map(lineKey);
      return showProblem(
        pieces.length
          ? { title: 'A piece sold out', text: 'Nothing has been ordered yet. Remove it from your bag, then place the order.', pieces }
          : totalProblem(after.ok ? after.total : null),
        { ...patch, refused },
      );
    }
    if (step.kind === 'field') {
      const piece = pieces[Number(/^items\[(\d+)\]/.exec(step.field)?.[1] ?? NaN)];
      if (piece && !lines.some((l) => lineKey(l) === piece)) return showProblem(totalProblem(after.ok ? after.total : null), patch);
      return showProblem(
        { text: 'Nothing has been ordered yet.', fields: [piece ?? step.field], pieces: piece ? [piece] : undefined },
        { ...patch, errors: piece ? { [piece]: 'Please check this piece, or remove it and add it again.' } : { [step.field]: step.message } },
      );
    }
    showProblem(pricesProblem(before, after), patch);
  }

  const totalProblem = (to: number | null): Now['problem'] =>
    to === null
      ? { title: 'Your bag changed', text: 'Look at it again. Nothing has been ordered yet.' }
      : { title: `Your total is now ${inr(to)}`, text: ' Check it, then place your order. Nothing has been ordered yet.', total: to };

  function pricesProblem(before: Totals | null, after: Totals | TotalsFailure): Now['problem'] {
    const to = after.ok ? after.total : null;
    const from = before?.total ?? null;
    const what =
      to === null || from === null ? 'Look at your total again.'
      : to === from ? `Your total is still ${inr(to)}.`
      : `Your new total is ${inr(to)} (it was ${inr(from)}).`;
    return { title: 'Prices were updated', text: `${what} Nothing has been ordered yet. Check it, then place the order.`, total: to };
  }

  function place(e: Event) {
    e.preventDefault();
    const now = ref.current!;
    const { total: seen, early } = pressed.current ?? { total: shown.current, early: false };
    pressed.current = undefined;
    // On some phones a press leaves the cursor in the quantity. Out of it now: the bag then has what the box says.
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
    if (!onSite || early || now.screen === 'placing' || blocked || !totals.ok) return;
    // Only the total that stood on the button when the press began may be ordered. The press itself can change the
    // bag (it takes the cursor out of a quantity), and so can another tab, or an offer that ends.
    const lines = getBag();
    const fresh = totalsOf(orderable(lines, now.refused), now.form);
    const to = fresh.ok ? fresh.total : null;
    if (seen !== to || !sameTotals(totals, fresh) || JSON.stringify(lines) !== JSON.stringify(now.lines))
      return showProblem(totalProblem(to), { lines, round: now.round + 1, screen: go(bagEvent(fresh)) });

    const typed = now.typedCode.trim();
    if (typed.toUpperCase() !== (now.form.offerCode ?? '').toUpperCase()) {
      return showProblem({ fields: ['offerCode'] }, { errors: { offerCode: 'Tap Apply to use this code, or clear the field.' } });
    }
    enter();
    const built = buildOrder({ lines, products, form: ref.current!.form, totals: fresh, giftMessageMax: settings.giftMessage.maxLength });
    if (!built.ok) {
      return showProblem({ fields: Object.keys(built.errors) }, { errors: built.errors });
    }
    const source = orderSource(checkoutKey());
    void send({ ...built.payload, ...(source && { source }) }, totals, 'place');
  }

  /** After "I have sent it" on WhatsApp: the order is with a person now, so nothing of it stays here. */
  function finish() {
    dropSource(mine.current?.key);
    freshCheckout();
    saveDraft({});
    clearBag();
    again();
  }

  /** Enter goes to the next field. Only the button places an order. */
  function onKeyDown(e: KeyboardEvent) {
    const from = e.target as HTMLInputElement;
    if (e.key !== 'Enter' || from.tagName !== 'INPUT') return;
    e.preventDefault();
    const fields = [...(e.currentTarget as HTMLFormElement).querySelectorAll<HTMLElement>('input:not([tabindex="-1"]), textarea, button[type="submit"]')];
    fields[fields.indexOf(from) + 1]?.focus();
  }

  const bagMessage = (first?: string) =>
    whatsappLink(orderMessage({ items: whatsappItems(lines, products), total: totals.ok ? totals.total : null, name: '', key: null }, first));

  /** From the screens of an order to the bag. The order stays on this phone, and the bag links to it. */
  function leaveOrder() {
    focus.current = HEADING;
    if (outcome(mine.current) !== 'open') return set(start()); // another tab saved what this one sent
    const lines = getBag();
    if (ref.current!.unreadable) localStorage.removeItem(LAST_ORDER); // or it would stand in front of every bag
    set({ lines, order: lastOrder(Date.now()) ?? ref.current!.order, newer: null, unreadable: false, screen: next('empty', bagEvent(totalsOf(lines, ref.current!.form))) });
  }

  if (needsOrder) {
    const inBag = countPieces(lines);
    if (!orderScreens) {
      return (
        <div class="co-narrow" data-testid="order-loading">
          <h1 id={HEADING} tabIndex={-1}>Your order</h1>
          {orderScreen && <p>Order number <strong class="co-whole">{s.order!.ref}</strong></p>}
          {s.stuck ? (
            <>
              <Notice title="This page did not load completely">Your order is saved. Load the page again, or message us on WhatsApp.</Notice>
              <a class="co-btn" href="/cart/">Load the page again</a>
              <WhatsApp href={whatsappLink(`Hello, I have a question about ${s.order ? `order ${s.order.ref}` : 'my order'}.`)} second testid="order-whatsapp">Message us on WhatsApp</WhatsApp>
              <button class="co-link" type="button" data-testid="leave-order" onClick={leaveOrder}>Go to your bag</button>
            </>
          ) : <p role="status">Getting your order ready.</p>}
        </div>
      );
    }
    const { default: Placed, Unreadable } = orderScreens;
    if (s.unreadable) return <Unreadable onLeave={leaveOrder} />;
    const order = s.order!;
    const own = s.own?.ref === order.ref ? s.own : null;
    return (
      <Placed
        key={order.ref}
        order={order}
        own={!!own}
        items={own?.items ?? []}
        sums={own?.sums}
        newer={s.newer}
        inBag={inBag}
        payee={shop.payee}
        payeeKnown={shop.payeeKnown}
        onCheck={follow}
        onStatus={(number, status) => {
          const { order } = ref.current!;
          if (order?.ref === number) set({ order: { ...order, status }, screen: next('empty', orderEvent({ ...order, status }, Date.now())) });
        }}
        onLeave={leaveOrder}
      />
    );
  }

  if (failure) {
    const sent = unconfirmedOrder(products);
    const retry = onSite && screen === 'placeFailed' && sent !== null;
    const fallback = { items: whatsappItems(lines, products), total: totals.ok ? totals.total : null, name: form.name ?? '', city: form.city, key: null };
    const back = () => {
      checkoutKey();
      const lines = getBag();
      focus.current = HEADING;
      set({ lines, failed: null, screen: next(go('back'), bagEvent(totalsOf(lines, ref.current!.form))) });
    };
    return (
      <>
        <h1 id={HEADING} tabIndex={-1}>Your order is not confirmed</h1>
        <Failure
          message={s.failed?.message ?? (retry ? UNCONFIRMED : ASK_US)}
          sent={sent}
          href={whatsappLink(orderMessage(sent ?? fallback))}
          retry={retry}
          busy={retry && !!s.failed && s.failed.message !== UNCONFIRMED}
          known={s.failed?.known === true}
          onRetry={() => void send(undefined, null, 'retry')}
          onBack={back}
          onAnother={() => {
            freshCheckout();
            mine.current = undefined;
            back();
          }}
          onDone={finish}
        />
      </>
    );
  }

  const wait = <p role="status" id={PLACING} tabIndex={-1} data-testid="placing">Please keep this page open. This can take up to half a minute.</p>;
  if (placing && s.resent) {
    return (
      <div class="co-narrow" data-testid="sending-again">
        <h1 id={HEADING} tabIndex={-1}>Placing your order</h1>
        <SentOrder sent={s.resent} />
        {wait}
      </div>
    );
  }

  const oldOrder = s.order && orderEvent(s.order, Date.now()) === 'placed' && (
    <button
      class="co-link"
      type="button"
      data-testid="last-order"
      onClick={() => {
        focus.current = HEADING;
        set({ screen: next('empty', orderEvent(s.order!, Date.now())) });
      }}
    >
      See your order {s.order.ref}, not paid yet
    </button>
  );

  const problem = s.problem && (
    <Notice title={s.problem.title ?? (left!.length === 1 ? 'Check 1 detail' : `Check ${left!.length} details`)} problem>
      {s.problem.text}
      {left?.map((path) => {
        const at = lines.findIndex((l) => lineKey(l) === path);
        const [label, id] = LABELS[path] ?? (at < 0 ? ['Your bag', HEADING] : [bagLabel(lines[at].slug, products), lineId(at)]);
        return (
          <a
            class="co-link co-row"
            key={path}
            href={`#${id}`}
            onClick={(e) => {
              e.preventDefault();
              const field = document.getElementById(id);
              field?.focus({ preventScroll: true }); // on iPhone its own scrolling would win
              (field?.closest('.co-field') ?? field)?.scrollIntoView({ block: 'nearest' }); // with its label and message
            }}
          >
            {label}
          </a>
        );
      })}
    </Notice>
  );

  if (screen === 'empty') {
    return (
      <div class="co-narrow" data-testid="bag-empty">
        <h1 id={HEADING} tabIndex={-1}>Your bag is empty</h1>
        {problem}
        <p>Each piece is made to order. Pick one, or tell us what you have in mind.</p>
        <a class="co-btn" href="/shop/">See all pieces</a>
        <a class="co-btn co-btn-second" href="/contact/#custom">Start a custom order</a>
        {oldOrder}
      </div>
    );
  }

  const bag = <Bag shop={shop} lines={lines} issues={issues} prices={prices} errors={s.errors} onRemove={remove} />;
  const sentIt = s.opened && (
    <button class="co-link" type="button" data-testid="sent-on-whatsapp" onClick={finish}>I have sent it. Empty my bag</button>
  );
  const fix = <p class="co-small" data-testid="fix-bag">Fix the marked pieces in your bag to continue.</p>;

  if (quote) {
    return (
      <div class="co-narrow" data-testid="quote-only">
        <h1 id={HEADING} tabIndex={-1}>This order needs a quote</h1>
        {problem}
        <p>Large orders and large pieces are priced by hand. You pay nothing now.</p>
        {bag}
        <p>We reply with your price, including delivery. The quote holds for 10 days.</p>
        {blocked ? fix : <WhatsApp href={bagMessage(QUOTE_THESE)} testid="quote-link" onOpen={() => set({ opened: true })}>Ask for a quote on WhatsApp</WhatsApp>}
        {sentIt}
        {oldOrder}
      </div>
    );
  }

  return (
    <form method="post" noValidate onSubmit={place} onKeyDown={onKeyDown} data-testid="checkout">
      <h1 id={HEADING} tabIndex={-1}>Your bag</h1>
      {oldOrder}
      {!onSite && <Notice title="Ordering on the site is paused">Your bag is saved on this phone. Send it to us on WhatsApp to order.</Notice>}
      <div class="co-grid">
        <fieldset disabled={placing}>
          <legend class="co-unseen">Your bag and details</legend>
          {bag}
          {totals.ok && (
            <Offers
              shop={shop}
              totals={totals}
              more={more}
              typed={s.typedCode}
              error={s.errors.offerCode}
              onType={(typedCode) => {
                // An empty field takes the code off.
                if (!typedCode.trim() && form.offerCode) change({ offerCode: undefined });
                const { offerCode, ...errors } = ref.current!.errors;
                set({ typedCode, errors });
              }}
              onApply={applyCode}
              bulkHref={bagMessage(QUOTE_THESE)}
            />
          )}
          {onSite && <Details shop={shop} form={form} errors={s.errors} onChange={change} onLeave={leave} />}
          <div class="co-trap" aria-hidden="true">
            {/* No word that a browser fills in by itself: a filled field refuses the order. */}
            <label>Website <input ref={hp} type="text" name="website" tabIndex={-1} autocomplete="off" data-1p-ignore data-lpignore="true" data-bwignore /></label>
          </div>
        </fieldset>
        <div class="co-part co-side">
          {problem}
          <div class="co-sum">
            <h2>Your total</h2>
            {totals.ok ? <Summary totals={totals} /> : <p>{blocked ? 'There is nothing to order in your bag now.' : "We can't work out the total just now. Please order on WhatsApp."}</p>}
            {onSite && (
              <>
                <p>
                  {shop.payeeKnown ? <strong>{shop.payee}</strong> : shop.payee && <span class="co-owner">{shop.payee}</span>}
                </p>
                <p class="co-small">By placing this order you agree to the Terms. You pay in full in advance. No refund once we start making your order.</p>
                <a class="co-link" href="/terms/">Read the Terms</a>
                <button
                  class="co-btn"
                  type="submit"
                  data-testid="place-order"
                  disabled={!placing && (blocked || !totals.ok)}
                  aria-disabled={placing ? 'true' : undefined}
                  aria-busy={placing ? 'true' : undefined}
                  onPointerDown={() => press(true)}
                  onTouchStart={() => press(true)}
                  onPointerCancel={() => void (pressed.current = undefined)} // it became a scroll
                  onKeyDown={(e) => !e.repeat && press(false)}
                  onClick={(e) => e.detail > 1 && e.preventDefault()} // the second half of a double tap is not a new press
                >
                  {placing ? <><span class="co-spin" aria-hidden="true" /> Placing your order</> : totals.ok && !blocked ? `Place order for ${inr(totals.total!)}` : 'Place order'}
                </button>
                {placing && wait}
                {blocked ? fix : !placing && <p class="co-small">Next you get an order number. The total stays the same after you place the order.</p>}
              </>
            )}
            {!onSite && blocked && fix}
            {((!onSite && !blocked) || (!totals.ok && !blocked)) && (
              <WhatsApp href={bagMessage(ORDER_THESE)} testid="whatsapp-bag" onOpen={() => set({ opened: true })}>Send this order on WhatsApp</WhatsApp>
            )}
            {sentIt}
          </div>
        </div>
      </div>
      <p class="co-unseen" role="status">{s.changed && totals.ok && totals.total !== null ? `Total ${inr(totals.total)}` : ''}</p>
    </form>
  );
}
