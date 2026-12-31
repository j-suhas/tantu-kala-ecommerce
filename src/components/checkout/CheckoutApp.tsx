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
import { checkoutKey, firstStep, freshCheckout, lastOrder, lastSent, orderEvent, readDraft, saveDraft, type Draft } from '../../lib/checkout-store';
import { checkField, type FormField } from '../../lib/form-checks';
import { inr } from '../../lib/format';
import type { Totals, TotalsFailure } from '../../lib/pricing';
import type { CartLine, OrderTotals } from '../../lib/types';
import { orderMessage, whatsappLink, type OrderMessage } from '../../lib/whatsapp';
import { bulkOrderHref } from '../request/open';
import Bag, { lineId } from './Bag';
import Details, { LABELS, pathOf, pinOf } from './Details';
import Failure, { SentOrder } from './Failure';
import Offers from './Offers';
import Summary from './Summary';
import { LoadAgain, Notice, PROBLEM, Payee, WhatsApp, show } from './parts';
import type { Order } from './record';
import { dropSource, orderSource } from './source';
import { SAVED_KEY, justPlaced, markSaved, messageOf, outcome, storedMessage, waits, wentBack, type Sent } from './tabs';
import { fingerOf, moved, tooSoon } from './taps';
import { bagLabel, lineIssues, loadAgainText, readAmount, sameTotals, type Shop } from './view';

const ORDER_THESE = 'Hello, I would like to order these pieces.';
const QUOTE_THESE = 'Hello, I would like a quote for these pieces.';
const HEADING = 'co-title';
const PLACING = 'co-placing';
const ORDER_SCREENS: CheckoutState[] = ['placed', 'paymentClaimed', 'closed', 'expired', 'cancelled'];
/** For an order that waits for its answer where nothing can be sent again. */
const ASK_US = "We don't know yet if your order reached us. Send it to us on WhatsApp and we'll check for you.";
const LAST_ORDER = 'tk_last_order_v2';
const lastRecord = slot('localStorage', LAST_ORDER);
/** The screens of an order: a file of their own. Its name changes with a publish, and the one of this page is gone then. */
let orderScreens: typeof import('./Placed') | undefined;
let loading: Promise<void> | undefined;
const loadOrderScreens = () =>
  (loading ??= import('./Placed').then((m) => void (orderScreens = m)).catch(() => void (loading = undefined)));
/** Is everything that shows how to pay on this device? Nothing is ordered before that. */
let toPay = false;
const loadToPay = () => loadOrderScreens().then(() => orderScreens!.ready()).then(() => void (toPay = true), () => {});
const probe = slot('localStorage', 'tk_probe');
/** A browser that stores nothing: what she put into the cart on another page is not here. */
const storesNothing = () => !probe.set(1) || probe.clear();
/** The press of a key, beside the presses of fingers. */
const KEY = -1;
/** Which of city and state came from the pincode: `{ city: true }`. Beside the draft in this tab, nothing personal. */
const looked = slot('sessionStorage', 'tk_checkout_looked_v2');

const amountOf = (totals: Totals | TotalsFailure): number | null => (totals.ok ? totals.total : null);

export interface Own {
  ref: string;
  items: { name: string; qty: number }[];
  sums?: OrderTotals;
  /** Known from this tab after a load. She can have paid since. */
  loaded?: boolean;
}
interface Now {
  screen: CheckoutState;
  /** The last order of this phone. On its own screens it stays the order they opened with. */
  order: Order | null;
  /** The number of the order this page got an answer for, and what it sent. */
  own: Own | null;
  /** Another order that took the place of `order` in storage. */
  newer: string | null;
  /** There is a record of an order, but it does not fit the rules. */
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
    /** Loading the page again helps. */
    load?: boolean;
    /** The button did not show the total: 'unread' is that nobody could say what it showed. */
    button?: 'wrong' | 'unread';
  } | null;
  /** She pressed, and the page waits for the files that show how to pay. Nothing is sent yet. */
  getting: boolean;
  /** Slugs the server said are gone. */
  refused: string[];
  failed: Extract<Step, { kind: 'failed' }> | null;
  /** "Try again": the order on its way. The bag can be another one by now. */
  resent: OrderMessage | null;
  /** Goes up when the totals have to be worked out again. */
  round: number;
  /** Goes up when the whole form has to be drawn as new. */
  look: number;
  /** See `Bag`. */
  over: string | null;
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
  const anotherOrder = (order: Order | null): Now['problem'] => ({
    title: 'Another tab placed an order',
    text: `${order ? ` Its number is ${order.ref}.` : ''} Nothing was ordered in this tab. Look at that order first.${getBag().length > 0 ? ' If you want one more, check your cart and details here and place it.' : ''}`,
  });

  const whatWasSent = (payload: OrderPayload | undefined) => ({
    items: payload ? whatsappItems(payload.items, products) : [],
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
    const { order } = first;
    const hers = order && (result === 'same' || (justPlaced.get() === order.ref && Date.now() - order.firstSent < 30 * 60_000));
    if (result !== 'open') mine.current = undefined; // this order is over for this tab
    if (result === 'other') {
      checkoutKey();
      saveDraft(form);
      focus.current = PROBLEM;
    }
    return {
      screen: result === 'other' || (first.state === 'placed' && wentBack.isTo(order!.ref)) ? next('empty', bag) : first.state,
      own: hers ? { ref: order.ref, items: [], loaded: true } : null, newer: null, stuck: false, getting: false,
      unreadable: result !== 'other' && first.state !== 'placeFailed' && !order && !!lastRecord.get(),
      order, lines, form, typedCode: form.offerCode ?? '',
      problem: result === 'other' ? anotherOrder(order) : null,
      errors: {}, refused: [], failed: null, resent: null, round: 0, look: 0, over: null, changed: false, opened: false,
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
  /** The same for each finger that is down: another one, or a key, says nothing about it. */
  const presses = useRef(new Map<number, typeof pressed.current>()).current;
  const view = useRef<string>();
  const press = (by: number, early: boolean) => void presses.set(by, { total: shown.current, early });
  const set = (patch: Partial<Now>) => {
    ref.current = { ...ref.current!, ...patch };
    draw(0);
  };
  const go = (...events: CheckoutEvent[]) => events.reduce(next, ref.current!.screen);
  const withBag = (lines: Now['lines'], from: CheckoutState) => next(from, bagEvent(totalsOf(lines, ref.current!.form)));
  const again = () => {
    mine.current = undefined; // only what storage says
    focus.current = HEADING;
    set(start());
  };

  /** The screens of an order follow its record themselves, and never become another order. */
  const showsOrder = ({ order, screen } = ref.current!) => !!order && ORDER_SCREENS.includes(screen);

  useEffect(() => {
    const busy = () => ref.current!.screen === 'placing';
    const onBag = () => {
      if (busy()) return; // the order on its way stays on the page; its answer brings the bag of then
      const lines = getBag();
      set({ lines, changed: true, screen: withBag(lines, ref.current!.screen) });
    };
    const onShow = (e: PageTransitionEvent) => e.persisted && !showsOrder() && again();
    // Another tab saved an order, or got a new status for one.
    const onStorage = (e: StorageEvent) => {
      if (busy() || showsOrder()) return;
      const saved = e.key === SAVED_KEY;
      if (!saved && e.key !== LAST_ORDER) return;
      if (saved && outcome(mine.current) !== 'open') return set(start());
      const order = lastOrder(Date.now());
      set({ order }); // for the link in the bag
      // A failure of another order stays until she acts.
      if (saved && !['placeFailed', 'placeRefused'].includes(ref.current!.screen)) set({ problem: anotherOrder(order), getting: false });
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
  const { issues, totals, prices, more, wrapFee } = useMemo(() => {
    const issues = lineIssues(lines, products, refused);
    const good = lines.filter((_, i) => !issues[i]?.gone);
    const totals = totalsOf(good, form);
    let n = 0;
    const prices = lines.map((_, i) => (issues[i]?.gone || !totals.ok ? undefined : totals.lines[n++]));
    const more = addForFreeDelivery({ lines: good, products, settings, code: form.offerCode, giftWrap: onSite && form.giftWrap, now: Date.now() });
    const wrapped = totalsOf(good, { ...form, giftWrap: true });
    return { issues, totals, prices, more, wrapFee: wrapped.ok ? wrapped.wrapFee : settings.giftWrap.fee };
  }, [lines, refused, round, form.offerCode, form.giftWrap]);
  const blocked = issues.some(Boolean);
  const total = amountOf(totals);

  const { problem: old } = s;
  const left = old?.fields?.filter((f) => s.errors[f]);
  if (old && (left?.length === 0 || (old.total !== undefined && old.total !== total) || (old.pieces && !lines.some((l) => old.pieces!.includes(lineKey(l)))))) s.problem = null;

  const placing = screen === 'placing' || s.getting;
  const orderScreen = showsOrder(s);
  const needsOrder = orderScreen || s.unreadable;
  /** Not `orderScreens` itself: that can arrive between this drawing and the effect, and then nobody would draw again. */
  const drawn = !!orderScreens;
  const failure = !s.getting && (screen === 'placeFailed' || screen === 'placeRefused');
  const quote = screen === 'quoteOnly' || (totals.ok && totals.quoteOnly);
  const kind = needsOrder ? 'order' : failure ? 'failure' : placing ? 'placing' : screen === 'empty' ? 'empty' : quote ? 'quote' : 'form';

  // Not useEffect: that one can run late, before the next drawing, and would then use up the request too early.
  useLayoutEffect(() => {
    const { current: before } = view;
    if (before && (before !== kind || shown.current !== total)) {
      moved();
      // The button or field she used can be gone with the old screen.
      if (before !== kind && document.activeElement === document.body) focus.current ??= HEADING;
    }
    view.current = kind;
    // The box about an order of the old cart stands outside of this app (old-order.ts). It goes with the cart only.
    const box = document.getElementById('old-order');
    if (box) box.hidden = !box.dataset.order || needsOrder || failure || placing;
    shown.current = total;
    if (!focus.current) return;
    show(focus.current);
    focus.current = null;
  });

  useEffect(() => {
    if (onSite && (kind === 'form' || kind === 'failure')) void loadToPay();
  }, [kind]);

  /** She is on the screen of an order that is not there yet. A timer of an earlier one says nothing about the next. */
  const isWaiting = useRef(false);
  isWaiting.current = needsOrder && !drawn;
  useEffect(() => {
    if (!needsOrder || drawn || s.stuck) return;
    // A file that never comes is told after 10 s. If it does come later, the order is drawn after all.
    const wait = setTimeout(() => isWaiting.current && set({ stuck: true }), 10_000);
    void loadOrderScreens().then(() => {
      clearTimeout(wait);
      if (document.activeElement?.id === HEADING) focus.current = HEADING;
      set({ stuck: !orderScreens });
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
    const { form, errors: before } = ref.current!;
    if (!form[field]?.trim()) return; // an empty field is only wrong at "Place order"
    const errors = { ...before };
    recheck(errors, field, form);
    set({ errors });
  }

  const withoutCode = () => {
    const { offerCode, ...errors } = ref.current!.errors;
    return errors;
  };
  function applyCode() {
    const checked = checkField('offerCode', ref.current!.typedCode);
    change({ offerCode: checked.ok ? checked.value : undefined });
    set({ errors: { ...withoutCode(), ...(!checked.ok && { offerCode: checked.message }) } });
  }

  function remove(line: CartLine) {
    removeLine(lineKey(line));
    focus.current = HEADING;
    draw(0);
  }

  const showProblem = (problem: Now['problem'], more: Partial<Now> = {}) => {
    focus.current = PROBLEM;
    set({ ...more, problem });
  };

  /** After a publish the page cannot get the screen that shows how to pay. She hears that now, not when the order is saved. */
  async function whenPayable(send: () => void, resent: OrderMessage | null) {
    if (toPay) return send();
    focus.current = PLACING;
    set({ getting: true, problem: null, resent });
    await Promise.race([loadToPay(), new Promise((r) => setTimeout(r, 10_000))]);
    if (!ref.current!.getting) return; // another tab ordered
    set({ getting: false });
    if (toPay) return send();
    showProblem({
      title: 'This page did not load completely',
      text: loadAgainText(!!resent || waits(), !storesNothing(), !!resent || !!lastSent()),
      load: true,
    });
  }

  async function send(payload: OrderPayload | undefined, before: Totals | null, event: 'place' | 'retry') {
    // The server names a piece by its place in this list.
    const pieces = (payload ? ref.current!.lines : (lastSent()?.payload.items ?? [])).map(lineKey);
    const sent = whatWasSent(payload ?? lastSent()?.payload);
    focus.current = PLACING; // also brings it onto the screen
    set({ screen: go(event), problem: null, errors: {}, failed: null, opened: false, resent: payload ? null : unconfirmedOrder(products) });
    const answer = sendOrder(payload, { hp: hp.current?.value ?? '' });
    const message = lastSent();
    mine.current = message ? messageOf(message) : undefined;
    const step = await answer;
    const now = ref.current!;
    const refused = step.kind === 'gone' ? [...now.refused, ...step.slugs] : now.refused;
    if (step.kind !== 'saved') {
      // Refused: whatever the other tab ordered, it was not this message.
      if (mine.current && (step.kind !== 'failed' || !step.retry)) mine.current = { key: mine.current.key };
      if (outcome(mine.current) !== 'open') {
        focus.current = HEADING;
        const fresh = start();
        return set({
          ...fresh,
          own: fresh.own && { ref: fresh.own.ref, ...sent },
          refused,
        });
      }
    } else {
      if (mine.current) markSaved(mine.current);
      dropSource(mine.current?.key);
      justPlaced.set(step.order.ref);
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
    const patch: Partial<Now> = { lines, screen: to, round: now.round + 1, problem: null };
    if (step.kind === 'failed') {
      focus.current = PROBLEM;
      return set({ ...patch, failed: step });
    }
    if (step.kind === 'quote') {
      focus.current = HEADING;
      return set(patch);
    }
    const after = totalsOf(orderable(lines, refused), now.form);
    if (step.kind === 'gone') {
      const pieces = lines.filter((l) => step.slugs.includes(l.slug)).map(lineKey);
      return showProblem(
        pieces.length
          ? { title: 'A piece sold out', text: 'Nothing has been ordered yet. Remove it from your cart, then place the order.', pieces }
          : totalProblem(amountOf(after)),
        { ...patch, refused },
      );
    }
    if (step.kind === 'field') {
      const piece = pieces[Number(/^items\[(\d+)\]/.exec(step.field)?.[1])];
      if (piece && !lines.some((l) => lineKey(l) === piece)) return showProblem(totalProblem(amountOf(after)), patch);
      return showProblem(
        { text: 'Nothing has been ordered yet.', fields: [piece ?? step.field], pieces: piece ? [piece] : undefined },
        { ...patch, errors: piece ? { [piece]: 'Please check this piece, or remove it and add it again.' } : { [step.field]: step.message } },
      );
    }
    showProblem(pricesProblem(before, after), patch);
  }

  /** An earlier message without an answer can be an order by now. */
  const standing = () => (waits() ? "We don't know yet if your order reached us." : 'Nothing has been ordered yet.');

  const totalProblem = (to: number | null): Now['problem'] =>
    to === null
      ? { title: 'Your cart changed', text: `Look at it again. ${standing()}` }
      : { title: `Your total is now ${inr(to)}`, text: ` Check it, then place your order. ${standing()}`, total: to };

  function pricesProblem(before: Totals | null, after: Totals | TotalsFailure): Now['problem'] {
    const to = amountOf(after);
    const from = before?.total ?? null;
    const what =
      to === null || from === null ? 'Look at your total again.'
      : to === from ? `Your total is still ${inr(to)}.`
      : `Your new total is ${inr(to)} (it was ${inr(from)}).`;
    return { title: 'Prices were updated', text: `${what} Nothing has been ordered yet. Check it, then place the order.`, total: to };
  }

  function place(e: Event) {
    e.preventDefault();
    const { total: seen, early } = pressed.current ?? { total: shown.current, early: false };
    pressed.current = undefined;
    // On some phones a press leaves the cursor in the quantity. Out of it now: the bag then has what the box says.
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
    if (early) return;
    order(seen, JSON.stringify(ref.current!.lines), (e.currentTarget as HTMLElement).querySelector('[type=submit]')!);
  }

  /** `seen` and `bag`: the total and the pieces at the press. `button`: what she pressed, not after the wait for a file. */
  function order(seen: number | null, bag: string, button?: Element) {
    const now = ref.current!;
    if (!onSite || now.getting || now.screen === 'placing' || blocked || !totals.ok) return;
    // Only the total that stood on the button when the press began may be ordered. The press itself can change the
    // bag (it takes the cursor out of a quantity), and so can another tab, or an offer that ends.
    const lines = getBag();
    const fresh = totalsOf(orderable(lines, now.refused), now.form);
    const to = amountOf(fresh);
    if (seen !== to || !sameTotals(totals, fresh) || JSON.stringify(lines) !== bag)
      return showProblem(totalProblem(to), { lines, round: now.round + 1, screen: go(bagEvent(fresh)) });

    // What stands on the button counts, not what this page wrote there: a browser that translates can keep an old amount.
    // Nobody can read it: she is asked once, with the total in the message. Only here, where no order is on its way and the total stands still.
    const read = button ? readAmount(button.textContent!) : to;
    if (to !== null && read !== to && !(read === null && now.problem?.button === 'unread')) {
      moved(); // A second tap right after this one must not order before she can read the message.
      return showProblem(
        { title: 'Please check your total', text: ` It is ${inr(to)}. If that is right, place the order. ${standing()}`, total: to, button: read === null ? 'unread' : 'wrong' },
        { look: now.look + 1 },
      );
    }

    const typed = now.typedCode.trim();
    if (typed.toUpperCase() !== (now.form.offerCode ?? '').toUpperCase()) {
      return showProblem({ fields: ['offerCode'] }, { errors: { offerCode: 'Press Apply to use this code, or clear the field.' } });
    }
    enter();
    const built = buildOrder({ lines, products, form: ref.current!.form, totals: fresh, giftMessageMax: settings.giftMessage.maxLength });
    if (!built.ok) {
      return showProblem({ fields: Object.keys(built.errors) }, { errors: built.errors });
    }
    if (!toPay) return void whenPayable(() => order(seen, bag), null); // and then every check again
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

  /** Beside a problem. While an order has no answer its own message goes, with its key: a new one could become a second order. */
  const instead = () => {
    const sent = onSite && waits() ? unconfirmedOrder(products) : null;
    return sent ? whatsappLink(orderMessage(sent)) : bagMessage(ORDER_THESE);
  };
  const bagMessage = (first?: string) =>
    whatsappLink(orderMessage({ items: whatsappItems(lines, products), total, name: '', key: null }, first));

  /** From the screens of an order to the bag. The order stays on this phone, and the bag links to it. */
  function leaveOrder() {
    if (s.order) wentBack.set(s.order.ref);
    focus.current = HEADING;
    if (outcome(mine.current) !== 'open') return set(start()); // another tab saved what this one sent
    const lines = getBag();
    // Opened again from the bag it is like an order after a load: she can have paid since.
    const own = s.own && justPlaced.get() === s.order?.ref ? { ...s.own, loaded: true } : null;
    set({ lines, own, order: lastOrder(Date.now()) ?? ref.current!.order, newer: null, unreadable: false, screen: withBag(lines, 'empty') });
  }

  const payable = s.order && orderEvent(s.order, Date.now()) === 'placed';
  if (needsOrder) {
    if (!orderScreens || !drawn) {
      const number = s.order?.ref ?? '';
      return (
        <div class="co-narrow" data-testid="order-loading">
          <h1 id={HEADING} tabIndex={-1}>Your order <span class="co-whole">{number}</span></h1>
          <p role="status">{s.stuck ? <>{payable && 'Your order is saved. '}This page did not load completely.</> : 'Getting your order ready.'}</p>
          {s.stuck && <LoadAgain look="co-btn" />}
          <WhatsApp href={whatsappLink(`Hello, I have a question about my order ${number}`)} second testid="order-whatsapp">Message us on WhatsApp</WhatsApp>
        </div>
      );
    }
    const { default: Placed, Unreadable } = orderScreens;
    return s.unreadable ? <Unreadable onLeave={leaveOrder} /> : (
      <Placed
        key={s.order!.ref}
        order={s.order!}
        own={s.own?.ref === s.order!.ref ? s.own : null}
        newer={s.newer}
        tried={!!mine.current || waits()}
        inBag={countPieces(lines)}
        shop={shop}
        onChange={set}
        onLeave={leaveOrder}
      />
    );
  }

  const problem = s.problem && (
    <Notice title={s.problem.title ?? (left!.length === 1 ? 'Check 1 detail' : `Check ${left!.length} details`)} problem>
      {s.problem.text}
      {s.problem.load && !storesNothing() && <LoadAgain />}
      {left?.map((path) => {
        const at = lines.findIndex((l) => lineKey(l) === path);
        const [label, id] = LABELS[path] ?? (at < 0 ? ['Your cart', HEADING] : [bagLabel(lines[at].slug, products), lineId(at)]);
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

  if (failure) {
    const sent = unconfirmedOrder(products);
    const retry = onSite && screen === 'placeFailed' && sent !== null;
    const fallback = { items: whatsappItems(lines, products), total, name: form.name ?? '', city: form.city, key: null };
    const back = () => {
      checkoutKey();
      const lines = getBag();
      focus.current = HEADING;
      set({ lines, failed: null, problem: null, screen: withBag(lines, go('back')) });
    };
    return (
      <>
        <h1 id={HEADING} tabIndex={-1}>Your order is not confirmed</h1>
        <Failure
          problem={problem}
          message={s.failed?.message ?? (retry ? UNCONFIRMED : ASK_US)}
          sent={sent}
          href={whatsappLink(orderMessage(sent ?? fallback))}
          retry={retry}
          busy={retry && !!s.failed && s.failed.message !== UNCONFIRMED}
          known={s.failed?.known === true}
          onRetry={() => void whenPayable(() => void send(undefined, null, 'retry'), sent)}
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

  const oldOrder = payable && (
    <button
      class="co-link"
      type="button"
      data-testid="last-order"
      onClick={() => {
        wentBack.clear();
        focus.current = HEADING;
        set({ screen: 'placed' }); // that screen looks at the time itself
      }}
    >
      See your order {s.order!.ref}
    </button>
  );

  if (screen === 'empty') {
    return (
      <div class="co-narrow" data-testid="bag-empty">
        <h1 id={HEADING} tabIndex={-1}>Your cart is empty</h1>
        {problem}
        {storesNothing() && (
          <>
            <Notice title="This browser does not keep a cart">If you added pieces, they are not here. Open the shop in another browser, or tell us on WhatsApp what you would like.</Notice>
            <WhatsApp href={whatsappLink('Hello, I would like to order, but my browser does not keep the cart.')} testid="no-storage">Order on WhatsApp</WhatsApp>
          </>
        )}
        <p>Each piece is made to order. Pick one, or tell us what you have in mind.</p>
        <a class="co-btn" href="/shop/">See all pieces</a>
        <a class="co-btn co-btn-second" href="/contact/#custom">Start a custom order</a>
        {oldOrder}
      </div>
    );
  }

  const bag = <Bag shop={shop} lines={lines} issues={issues} prices={prices} errors={s.errors} over={s.over} onOver={(over) => set({ over })} onRemove={remove} />;
  const sentIt = s.opened && (
    <button class="co-link" type="button" data-testid="sent-on-whatsapp" onClick={finish}>I have sent it. Empty my cart</button>
  );
  const fix = <p class="co-small" data-testid="fix-bag">Fix the marked pieces in your cart to continue.</p>;

  if (quote) {
    return (
      <div class="co-narrow" data-testid="quote-only">
        <h1 id={HEADING} tabIndex={-1}>This order needs a quote</h1>
        {problem}
        <p>Large orders and large pieces are priced by hand. You pay nothing now.</p>
        {bag}
        <p>We reply with your price, including delivery. The quote holds for 10 days.</p>
        {!blocked && bulkOrderHref && <a class="co-btn" href={bulkOrderHref} data-testid="quote-form-link">Ask for a quote</a>}
        {blocked ? fix : <WhatsApp href={bagMessage(QUOTE_THESE)} second={!!bulkOrderHref} testid="quote-link" onOpen={() => set({ opened: true })}>Ask for a quote on WhatsApp</WhatsApp>}
        {sentIt}
        {oldOrder}
      </div>
    );
  }

  return (
    <form key={s.look} method="post" noValidate onSubmit={place} onKeyDown={onKeyDown} data-testid="checkout">
      <h1 id={HEADING} tabIndex={-1}>Your cart</h1>
      {oldOrder}
      {!onSite && <Notice title="Ordering on the site is paused">Your cart is saved on this device. Send it to us on WhatsApp to order.</Notice>}
      <div class="co-grid">
        <fieldset disabled={placing}>
          <legend class="co-unseen">Your cart and details</legend>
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
                set({ typedCode, errors: withoutCode() });
              }}
              onApply={applyCode}
              bulkHref={bagMessage(QUOTE_THESE)}
              placing={placing}
            />
          )}
          {onSite && <Details shop={shop} wrapFee={wrapFee} form={form} errors={s.errors} onChange={change} onLeave={leave} />}
          <div class="co-trap" aria-hidden="true">
            {/* No word that a browser fills in by itself: a filled field refuses the order. */}
            <label>Website <input ref={hp} type="text" name="website" tabIndex={-1} autocomplete="off" data-1p-ignore data-lpignore="true" data-bwignore /></label>
          </div>
        </fieldset>
        <div class="co-part co-side">
          {problem}
          <div class="co-sum">
            <h2>Your total</h2>
            {totals.ok ? <Summary totals={totals} /> : <p>{blocked ? 'There is nothing to order in your cart now.' : "We can't work out the total just now. Please order on WhatsApp."}</p>}
            {onSite && (
              <>
                <Payee {...shop} />
                <p class="co-small">By placing this order you agree to the Terms. You pay in full in advance. No refund once we start making your order.</p>
                <a class="co-link" href="/terms/">Read the Terms</a>
                <button
                  class="co-btn"
                  type="submit"
                  data-testid="place-order"
                  disabled={!placing && (blocked || !totals.ok)}
                  aria-disabled={placing || undefined}
                  aria-busy={placing || undefined}
                  onPointerDown={(e) => press(e.pointerId, tooSoon())}
                  onPointerCancel={(e) => presses.delete(e.pointerId)} // it became a scroll
                  onKeyDown={(e) => !e.repeat && press(KEY, false)}
                  onClick={(e) => {
                    if (e.detail > 1) return e.preventDefault(); // the second half of a double tap is not a new press
                    const by = e.detail ? fingerOf(e) : KEY;
                    pressed.current = presses.get(by);
                    presses.delete(by);
                  }}
                >
                  {placing ? <><span class="co-spin" aria-hidden="true" /> Placing your order</> : totals.ok && !blocked ? `Place order for ${inr(totals.total!)}` : 'Place order'}
                </button>
                {placing && wait}
                {blocked ? fix : !placing && <p class="co-small">Next you get an order number. The total stays the same after you place the order.</p>}
              </>
            )}
            {blocked ? !onSite && fix : (!onSite || !totals.ok || (s.problem?.button && !waits()) || (s.problem?.load && (!waits() || storesNothing()))) && (
              <WhatsApp href={instead()} testid="whatsapp-bag" onOpen={() => set({ opened: true })}>Send this order on WhatsApp</WhatsApp>
            )}
            {sentIt}
          </div>
        </div>
      </div>
      <p class="co-unseen" role="status">{s.changed && total !== null ? `Total ${inr(total)}` : ''}</p>
    </form>
  );
}
