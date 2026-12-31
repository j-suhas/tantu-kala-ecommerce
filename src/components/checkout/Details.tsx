/** Gift message and wrap, then where the order goes. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Draft } from '../../lib/checkout-store';
import { LIMITS, checkField, type FormField } from '../../lib/form-checks';
import { inr } from '../../lib/format';
import { whatsappLink } from '../../lib/whatsapp';
import { Err } from './parts';
import { placeFrom, type Shop } from './view';

interface Props {
  /** The price in the sum: a publish can change it while the page is open. */
  wrapFee: number;
  shop: Shop;
  form: Draft;
  errors: Record<string, string>;
  onChange: (patch: Draft, found?: boolean) => void;
  onLeave: (field: FormField) => void;
}

/** The path of a field as `buildOrder` and the server name it, and its place on the page. */
export const pathOf = (field: FormField): string =>
  field === 'note' || field === 'giftMessage' || field === 'offerCode' ? field : `customer.${field}`;
export const LABELS: Record<string, [label: string, id: string]> = {
  'customer.name': ['Name', 'co-name'],
  'customer.phone': ['Phone (WhatsApp)', 'co-phone'],
  'customer.address': ['Address', 'co-address'],
  'customer.pincode': ['Pincode', 'co-pincode'],
  'customer.city': ['City', 'co-city'],
  'customer.state': ['State', 'co-state'],
  note: ['Order note', 'co-note'],
  giftMessage: ['Gift message', 'co-giftMessage'],
  offerCode: ['Offer code', 'co-code'],
};

const PIN_HINT = 'City and state fill in from this.';
const PIN_FAILED = "We couldn't look this up. Type your city and state below.";

/** The pincode when it is complete, or ''. */
export function pinOf(form: Draft): string {
  const checked = checkField('pincode', form.pincode);
  return (checked.ok && checked.value) || '';
}

/**
 * Looks a pincode up once. Never blocks, and only fills what is empty. What an older pincode filled in is empty by
 * then: `change` in CheckoutApp takes it out with the first changed digit.
 */
function usePlace(form: Draft, onChange: Props['onChange']): string {
  const [hint, setHint] = useState(PIN_HINT);
  const pin = pinOf(form);
  const done = useRef(form.city ? pin : '');
  const now = useRef(form);
  now.current = form;
  useEffect(() => {
    if (pin === done.current) return;
    done.current = ''; // another one was typed, so the first one is looked up again too
    if (!pin) return;
    const stop = new AbortController();
    let late: ReturnType<typeof setTimeout> | undefined;
    const wait = setTimeout(async () => {
      late = setTimeout(() => stop.abort('late'), 5000);
      try {
        const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`, { signal: stop.signal, credentials: 'omit' });
        const place = placeFrom(await res.json());
        if (!place) return setHint(PIN_FAILED);
        done.current = pin;
        const patch: Draft = {};
        for (const f of ['city', 'state'] as const)
          if (!now.current[f]?.trim()) patch[f] = place[f];
        setHint(PIN_HINT);
        if (Object.keys(patch).length) onChange(patch, true);
      } catch {
        if (!stop.signal.aborted || stop.signal.reason === 'late') setHint(PIN_FAILED);
      } finally {
        clearTimeout(late);
      }
    }, 350);
    return () => {
      clearTimeout(wait);
      clearTimeout(late);
      stop.abort();
    };
  }, [pin]);
  return hint;
}

export default function Details({ shop, wrapFee, form, errors, onChange, onLeave }: Props) {
  const pinHint = usePlace(form, onChange);
  const giftMax = Math.min(shop.settings.giftMessage.maxLength, LIMITS.giftMessage[1]);

  function field(name: Exclude<FormField, 'offerCode'>, opts: { hint?: string; optional?: boolean; rows?: number; max?: number; attrs?: Record<string, string> } = {}) {
    const path = pathOf(name);
    const [label, id] = LABELS[path];
    const error = errors[path];
    const value = form[name] ?? '';
    const props = {
      class: 'co-input',
      id,
      name,
      value,
      'data-testid': `field-${name}`,
      'aria-invalid': error ? ('true' as const) : undefined,
      'aria-describedby': [opts.hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined,
      onInput: (e: { currentTarget: { value: string } }) => onChange({ [name]: e.currentTarget.value }),
      onBlur: () => onLeave(name),
      ...opts.attrs,
    };
    return (
      <div class={error ? 'co-field co-bad' : 'co-field'}>
        <label for={id}>{label}{opts.optional && <> <span class="co-opt">(optional)</span></>}</label>
        {opts.hint && <span class="co-small" id={`${id}-hint`}>{opts.hint}</span>}
        {opts.rows ? <textarea rows={opts.rows} maxLength={opts.max} {...props} /> : <input type="text" enterkeyhint="next" {...props} />}
        {opts.max && (
          <span class="co-count">
            <span>{value.length >= opts.max ? 'You have reached the limit.' : ''}</span>
            <span>{value.length} / {opts.max}</span>
          </span>
        )}
        {error && <Err id={`${id}-err`}>{error}</Err>}
        {error && name === 'phone' && (
          <p class="co-small" data-testid="no-indian-number">
            No Indian number?{' '}
            <a class="co-link" href={whatsappLink('Hello, I would like to order, but I have no Indian mobile number.')} target="_blank" rel="noopener noreferrer">Message us on WhatsApp.</a>
          </p>
        )}
      </div>
    );
  }

  return (
    <>
      <div class="co-part">
        <h2>Gift</h2>
        {field('giftMessage', { optional: true, rows: 3, max: giftMax })}
        <label class="co-check">
          <input type="checkbox" checked={form.giftWrap === true} data-testid="gift-wrap" onChange={(e) => onChange({ giftWrap: e.currentTarget.checked })} />
          <span>Gift wrap the order, {wrapFee ? inr(wrapFee) : 'free'}</span>
        </label>
      </div>
      <div class="co-part">
        <h2>Delivery details</h2>
        <p class="co-small">Sending a gift? Give the name and address of the person who gets it, and a mobile number in India.</p>
        {field('name', { attrs: { autocomplete: 'name' } })}
        {field('phone', { hint: '10-digit mobile. We use it for updates about this order.', attrs: { type: 'tel', inputmode: 'tel', autocomplete: 'tel-national' } })}
        {field('address', { rows: 3, attrs: { autocomplete: 'street-address' } })}
        {field('pincode', { hint: pinHint, attrs: { inputmode: 'numeric', autocomplete: 'postal-code' } })}
        <div class="co-pair">
          {field('city', { optional: true, attrs: { autocomplete: 'address-level2' } })}
          {field('state', { optional: true, attrs: { autocomplete: 'address-level1' } })}
        </div>
        {field('note', { optional: true, rows: 2, max: LIMITS.note[1] })}
      </div>
    </>
  );
}
