// L3-1 step 3: the field rules of LLD-05 §4a on the form side, compared with contract.json both ways.
import { describe, expect, it } from 'vitest';
import { PHONE, clean, contract } from '../contracts/load.mjs';
import { valueProblem } from '../contracts/guards.mjs';
import { LIMITS, checkField, checkPersonalisation, type FormField } from '../../src/lib/form-checks';

type Json = any;
const order = contract.actions['order.create'].fields;
const request = contract.actions['request.create'].fields;
const IN_CONTRACT: Record<FormField, string[]> = {
  name: ['customer.name', 'contact.name'],
  phone: ['customer.phone', 'contact.phone'],
  address: ['customer.address', 'delivery.address'],
  pincode: ['customer.pincode', 'delivery.pincode'],
  city: ['customer.city', 'delivery.city'],
  state: ['customer.state', 'delivery.state'],
  note: ['note'],
  giftMessage: ['giftMessage'],
  offerCode: ['offerCode'],
};
const FIELDS = Object.keys(IN_CONTRACT) as FormField[];
const specs = (f: FormField): Json[] => IN_CONTRACT[f].map((p) => order[p] ?? request[p]);
const ok = (value: string | undefined) => ({ ok: true, value });
const message = (f: FormField, v: string, max?: number): string => {
  const r = checkField(f, v, max);
  expect(r.ok).toBe(false);
  return (r as Json).message;
};
/** A value of this length that fits the rule. */
const sized = (f: FormField, n: number): string =>
  f === 'phone' ? '9'.repeat(n) : f === 'pincode' ? '1'.repeat(n) : 'a'.repeat(n);

describe('the limits are those of contract.json', () => {
  it('every typed field of an order has a check here, and none is made up', () => {
    const typed = Object.keys(order).filter((p) => /^(customer\.|note$|giftMessage$|offerCode$)/.test(p));
    expect(FIELDS.map((f) => IN_CONTRACT[f][0]).sort()).toEqual(typed.sort());
  });
  it.each(FIELDS)('%s', (f) => {
    for (const spec of specs(f)) {
      expect(LIMITS[f]).toEqual([spec.min, spec.max]);
      const { min, max } = spec;
      for (const n of [min - 1, min, max, max + 1]) {
        if (n === 0) continue; // empty: its own test
        const v = sized(f, n);
        expect([n, checkField(f, v).ok]).toEqual([n, valueProblem(v, spec) === null]);
      }
      expect(checkField(f, sized(f, min))).toEqual(ok(sized(f, min)));
      expect(checkField(f, sized(f, max))).toEqual(ok(sized(f, max)));
      expect(checkField(f, sized(f, max + 1)).ok).toBe(false);
      // Empty: refused when needed, left out when not.
      for (const empty of ['', '  \n', '\u3164\u200B', '\u200D']) {
        const r = checkField(f, empty);
        if (spec.needed === 'yes') expect(r.ok).toBe(false);
        else expect(r).toEqual(ok(undefined));
      }
    }
  });
  it('personalisation: 60 characters, 20 without a length of its own', () => {
    const spec = order['items[].personalisation.*'];
    const field = (maxLength?: number) => [{ id: 'x', label: 'X', type: 'text' as const, maxLength }];
    const passes = (n: number, max?: number) => checkPersonalisation(field(max), { x: 'a'.repeat(n) }).ok;
    expect([passes(spec.max, 999), passes(spec.max + 1, 999)]).toEqual([true, false]);
    expect([passes(20), passes(21)]).toEqual([true, false]);
    expect([passes(3, 3), passes(4, 3), passes(1, 3)]).toEqual([true, false, true]);
  });
});

describe('every character: what passes here passes there, unchanged but for the cleaning', () => {
  const chars: string[] = [];
  for (let c = 0; c < 0x3200; c++) chars.push(String.fromCodePoint(c));
  for (const c of [0x3164, 0xfeff, 0xffa0, 0xfffd, 0x1f381, 0x1f600, 0xe0001, 0xe0100, 0xe01ef, 0xac00])
    chars.push(String.fromCodePoint(c));
  it.each(FIELDS)('%s', (f) => {
    const [spec] = specs(f);
    const wrong: Json[] = [];
    for (const c of chars)
      for (const typed of [`${c}aaaaaaaaaa`, `aaaaa${c}aaaaaa`, `11111${c}`, `9${c}00000000`]) {
        const mine = checkField(f, typed);
        // A name with a wide space goes out with a normal one (F7).
        const v = f === 'name' ? typed.replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ') : typed;
        const theirs = valueProblem(v, spec) === null;
        const cleaned = ['line', 'text', 'name'].includes(spec.rule);
        if (cleaned) {
          if (mine.ok !== theirs || (mine.ok && mine.value !== clean(v, spec.rule))) wrong.push([v, mine, theirs]);
        } else if (theirs && !(mine.ok && mine.value === v)) wrong.push([v, mine, theirs]);
        if (mine.ok && mine.value !== undefined && valueProblem(mine.value, spec) !== null) wrong.push([v, mine]);
      }
    expect(wrong.slice(0, 5)).toEqual([]);
  });
});

describe('real people', () => {
  it.each(["Siobhan O'Neill", 'Siobhan O\u2019Neill', '\u0938\u0941\u0937\u092E\u093E \u091C\u093E\u0927\u0935', '\u0B95\u0BCD\u0BB7\u0BC7\u0BAE\u0BBE', '\u0915\u094D\u200D\u0937\u092E\u093E', 'Dr. A. K. Rao-Iyer', 'Jose\u0301'])(
    'the name %s arrives unchanged',
    (v) => expect(checkField('name', v)).toEqual(ok(v)),
  );
  it.each(['+1 floor, Sample House', '=1+1 Sample Street', '@home, Sample Lane', 'Flat 2, "A" Wing\nSample Road'])(
    'the address %s arrives unchanged',
    (v) => expect(checkField('address', v)).toEqual(ok(v)),
  );
  it('a comma or a digit in a name: the contract refuses it, so the form says so', () => {
    for (const v of ['Rao, Asha', 'Asha 2']) expect(message('name', v)).toMatch(/commas/);
  });
  it('cleans tabs, line ends and hidden characters', () => {
    expect(checkField('name', ' Asha\tRao\u200B ')).toEqual(ok('Asha Rao'));
    expect(checkField('note', 'one\r\ntwo\rthree\t4')).toEqual(ok('one\ntwo\nthree 4'));
    expect(checkField('giftMessage', '\u0936\u0941\u092D \u{1F381}')).toEqual(ok('\u0936\u0941\u092D \u{1F381}'));
  });
});

describe('phone', () => {
  const [a, b] = [PHONE.slice(0, 5), PHONE.slice(5)];
  it.each([
    PHONE, `+91${PHONE}`, `+91 ${a} ${b}`, `91${PHONE}`, `0${PHONE}`, `${a}-${b}`, ` ${a}\u00A0${b} `,
    `\u202A+91 ${a} ${b}\u202C`, `+91-${a}-${b}`,
  ])('%s becomes ten digits', (v) => expect(checkField('phone', v)).toEqual(ok(PHONE)));
  it('a number that starts with 91 keeps it', () => {
    const v = '91'.padEnd(10, '0');
    expect(checkField('phone', v)).toEqual(ok(v));
  });
  const devanagari = [...PHONE].map((d) => String.fromCodePoint(0x966 + Number(d))).join('');
  it.each([`0091${PHONE}`, `(${a}) ${b}`, `(+91) ${PHONE}`, devanagari, `${a}.${b}`, `${PHONE} / ${PHONE}`, 'call me'])(
    '%s is not changed silently: the message says what to write',
    (v) => expect(message('phone', v)).toMatch(/only the 10 digits.*0 to 9/),
  );
  it.each([PHONE.slice(1), `${PHONE}1`, `5${PHONE.slice(1)}`, `+44${PHONE}`, `00${PHONE.slice(1)}`])('%s is refused', (v) =>
    expect(checkField('phone', v).ok).toBe(false),
  );
});

describe('pincode and code', () => {
  it('spaces and hidden characters go, digits never change', () => {
    expect(checkField('pincode', ' 110 001\u200E')).toEqual(ok('110001'));
    for (const v of ['012345', '\u0967\u0967\u0966\u0966\u0966\u0967', '110-001', '11000'])
      expect(message('pincode', v)).toMatch(/6-digit pincode/);
  });
  it('a code is taken as typed', () => {
    expect(checkField('offerCode', ' Sample10 ')).toEqual(ok('Sample10'));
    expect(message('offerCode', 'SAMPLE-10')).toMatch(/letters and numbers/);
  });
});

describe('a limit from the settings', () => {
  it('can be lower than the contract, never higher', () => {
    expect(checkField('giftMessage', 'aaaa', 3).ok).toBe(false);
    expect(checkField('giftMessage', 'aaa', 3).ok).toBe(true);
    expect(checkField('giftMessage', 'a'.repeat(501), 900).ok).toBe(false);
  });
  it('the message says the limit and how much there is now', () => {
    expect(message('note', 'a'.repeat(512))).toMatch(/500.*512/);
  });
});

describe('personalisation', () => {
  const fields: Json[] = [
    { id: 'initials', label: 'Initials', type: 'text', maxLength: 3 },
    { id: 'colour', label: 'Thread colour', type: 'choice', options: ['Red', 'Blue'] },
  ];
  it('gives the clean values', () => {
    expect(checkPersonalisation(fields, { initials: ' AB\u200B', colour: 'Red' })).toEqual({
      ok: true,
      value: { initials: 'AB', colour: 'Red' },
    });
  });
  it('a piece without choices has none', () => {
    for (const f of [undefined, []]) for (const v of [undefined, {}])
      expect(checkPersonalisation(f, v)).toEqual({ ok: true, value: undefined });
  });
  it('names each field that is missing or wrong', () => {
    const r: Json = checkPersonalisation(fields, { initials: 'ABCD', colour: 'Green' });
    expect(Object.keys(r.errors)).toEqual(['initials', 'colour']);
    expect(r.errors.initials).toMatch(/3.*4/);
    expect((checkPersonalisation(fields, {}) as Json).errors).toEqual({
      initials: 'Please fill in "Initials".',
      colour: 'Please choose an option for "Thread colour".',
    });
    expect((checkPersonalisation(fields, undefined) as Json).ok).toBe(false);
  });
  it('a choice the piece no longer has is said, not dropped', () => {
    const r: Json = checkPersonalisation([], { initials: 'AB' });
    expect(r.errors['']).toMatch(/changed/);
  });
  it('compares with the options as the order script does, and sends the clean one (F8)', () => {
    const f: Json[] = [{ id: 'c', label: 'C', type: 'choice', options: ['Red ', ' \u200b', 'Sky\tblue'] }];
    expect(checkPersonalisation(f, { c: 'Red ' })).toEqual({ ok: true, value: { c: 'Red' } });
    expect(checkPersonalisation(f, { c: 'Sky\tblue' })).toEqual({ ok: true, value: { c: 'Sky blue' } });
    expect(checkPersonalisation(f, { c: ' ' }).ok).toBe(false);
  });
  it('a length of 0 or no number counts as none', () => {
    for (const maxLength of [0, -1, 2.5, '3'] as Json[])
      expect(checkPersonalisation([{ id: 'x', label: 'X', type: 'text', maxLength }], { x: 'a'.repeat(20) }).ok).toBe(true);
  });
  it('a field called constructor finds nothing', () => {
    const f: Json[] = [{ id: 'constructor', label: 'C', type: 'text' }];
    expect(checkPersonalisation(f, {}).ok).toBe(false);
  });
  it('one engraved text with every kind of character passes the contract', () => {
    const v = '\u0936\u094D\u200D\u0930\u0940 \u2764 =A+B';
    const r: Json = checkPersonalisation([{ id: 'x', label: 'X', type: 'text' }], { x: v });
    expect(r.value.x).toBe(v);
    expect(valueProblem(v, order['items[].personalisation.*'])).toBe(null);
  });
});

describe('the messages', () => {
  it('are short, polite and say what to do', () => {
    const all = FIELDS.flatMap((f) =>
      ['', '!', 'a', '9', 'a'.repeat(600)].map((v) => checkField(f, v)).flatMap((r) => (r.ok ? [] : [r.message])),
    );
    expect(all.length).toBeGreaterThan(15);
    for (const m of all) {
      expect(m).toMatch(/^Please [^<>{}!]+\.$/);
      expect(m.length).toBeLessThanOrEqual(110);
      expect(m).not.toMatch(/invalid|wrong|error|must|format|undefined|NaN/i);
    }
  });
  it('never throw on what is no text', () => {
    for (const v of [undefined, null, 5, {}, []]) expect(() => checkField('name', v as Json)).not.toThrow();
  });
});

describe('the codes in the shop settings (F9)', () => {
  it('fit the contract: 4 to 16 capitals and digits', async () => {
    const { SETTINGS } = await import('../../src/config/settings.mjs');
    const [min, max] = [order.offerCode.min, order.offerCode.max];
    const fits = (code: string) => new RegExp(contract.rules.savedCode).test(code) && code.length >= min && code.length <= max;
    expect(['SAMPLE10', 'NEW', 'RAKHI-10', 'sample10', 'A'.repeat(17)].map(fits)).toEqual([true, false, false, false, false]);
    for (const { code } of SETTINGS.offers.codes as Json[]) expect([code, fits(code)]).toEqual([code, true]);
  });
});
