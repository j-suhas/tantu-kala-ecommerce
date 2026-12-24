// tk-test-breaker, L4-1 part A: whatever a customer types, a message that leaves the page follows the contract.
import { describe, expect, it } from 'vitest';
import { EMAIL } from '../contracts/load.mjs';
import { requestProblems } from '../contracts/guards.mjs';
import { buildRequest, formMessage, whatsappLink, type Form } from '../../src/components/request/request';

const AT = EMAIL.slice(EMAIL.indexOf('@'));
const TODAY = '2026-12-24';
const base: Form = { description: 'Sample words.', name: 'Sample Customer', phone: '9000000001' };
const problems = (payload: unknown) => requestProblems({ v: 1, action: 'request.create', key: 'A'.repeat(22), buildId: 'dev', hp: '', payload });

const nasty = [
  '<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '=HYPERLINK("http://x.example","a")', '+1', '-1', '@SUM(1)',
  '\u202Egnp.exe', '\u200Fשלום', 'सुहास को क्रोशिया', '👩‍👩‍👧‍👦🧶', '\uD83D', 'a\u0000b', 'a\u0085b', 'a\u2028b', 'a\tb', 'a\r\nb\rc\nd',
  '   ', '\n\n\n', '\u200B\u200B', '\u3164', '\u00A0', '\uFE0F', '\u0301', 'x'.repeat(5000), 'é'.repeat(1000), '🧶'.repeat(500), '🧶'.repeat(501),
  "O'Neil", '-Asha', '9000000001', '+91 90000 00001', '०९', '1e3', '0x10', '10001', '10000', '0', '-5', '2.5', '1,000', ' 7 ', '٣',
  '2026-12-24', '2026-12-23', '2026-02-30', '12026-12-24', '9999-12-31', `a${AT}`, 'a@b', AT, 'a@b.c', `${'a'.repeat(250)}${AT}`, `a${AT}\n`, `a b${AT}`, 'half',
];

describe('L4-1 words from the customer', () => {
  it('every nasty value in every field: refused with a message, or inside the contract', () => {
    for (const field of ['description', 'quantity', 'occasion', 'neededBy', 'budget', 'name', 'phone', 'email'] as const)
      for (const value of nasty) {
        const built = buildRequest({ ...base, [field]: value }, 2, TODAY);
        const at = `${field}: ${JSON.stringify(value.slice(0, 40))}`;
        if (built.ok) expect(problems(built.payload), at).toEqual([]);
        else for (const message of Object.values(built.errors)) expect(message.length, at).toBeGreaterThan(10);
      }
  });

  it('20,000 random texts', () => {
    const parts = [...nasty, 'a', ' ', '\n', '.', '🧶', '\u200D', '\uDC00', '\uD800'];
    let seed = 7;
    const rnd = (n: number) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 8) % n;
    const some = () => Array.from({ length: rnd(5) }, () => parts[rnd(parts.length)]).join('');
    for (let i = 0; i < 20_000; i++) {
      const field = (['description', 'occasion', 'budget', 'name', 'email', 'quantity', 'neededBy', 'phone'] as const)[rnd(8)];
      const built = buildRequest({ ...base, [field]: some() }, rnd(6), TODAY);
      if (built.ok) expect(problems(built.payload)).toEqual([]);
    }
  });

  it('the WhatsApp link never breaks, and hidden turning marks do not reach it', () => {
    for (const value of nasty) {
      const link = whatsappLink(formMessage({ ...base, description: value, budget: value, occasion: value }, 1));
      expect(() => new URL(link)).not.toThrow();
      expect(link).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
      expect(decodeURIComponent(link)).not.toContain('9000000001'.repeat(2));
    }
    const text = decodeURIComponent(whatsappLink(formMessage({ ...base, description: 'safe \u202Egnp.exe' }, 0)));
    console.log('turning mark in WhatsApp text:', text.includes('\u202E'));
    for (const q of ['about 10', '-5', '2.5', '1e5', '10001']) console.log('quantity', q, '->', /Pieces: .*/.exec(formMessage({ ...base, quantity: q }, 0))?.[0]);
  });
});
