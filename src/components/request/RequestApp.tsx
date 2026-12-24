/**
 * The custom request form up to a saved request with its photos (LLD-05 section 8). This file holds what the page
 * knows and what happens on each tap; the rules are in request.ts, the photo work in photos.ts.
 *
 * The words go first and are saved, then the photos one by one. Sending again uses the same key and the same message,
 * so it never makes a second request.
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useReducer, useRef } from 'preact/hooks';
import { createRequest, newKey, uploadPhoto } from '../../lib/api';
import { apiUrl } from '../../lib/api-send';
import { MAX_PHOTOS, prepare, type Photo } from './photos';
import {
  FIELDS, LIMITS, buildRequest, check, count, failedMessage, formMessage, formOf, keep, kept, pathOf, photoMessage, todayInIndia, whatsappLink, whyNot,
  type Field, type Form, type Message, type Payload, type Saved, type Why,
} from './request';

const HEADING = 'rq-title';
const PROBLEM = 'rq-problem';
const SENDING = 'rq-sending';
const PICKER = 'rq-photos';
/** Upload tokens end an hour after the request was saved (LLD-06). */
const HOUR = 3_600_000;
/** A photo that failed after this many ms waited for an answer that did not come. */
const SLOW = 20_000;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

interface Shot extends Photo {
  id: number;
  state: 'ready' | 'waiting' | 'sending' | 'sent' | 'failed';
  /** Sending it again cannot help: only WhatsApp. */
  over?: boolean;
  /** No clear answer: it may be saved. */
  unsure?: boolean;
}

interface Now {
  /** `failed`: no saved request yet. `photos`: saved, but not every photo arrived. */
  screen: 'form' | 'sending' | 'failed' | 'photos' | 'sent';
  form: Form;
  /** By the path of the field. */
  errors: Record<string, string>;
  /** After "Send request" the wrong fields stand in a list, until the last one is right. Only a `new` list is read out. */
  summary: '' | 'new' | 'seen';
  shots: Shot[];
  /** Files that are still being made ready. */
  busy: number;
  /** What was wrong with the files of the last choice. */
  files: { limit?: boolean; unreadable?: number; large?: number };
  message: Message | null;
  saved: Saved | null;
  /** Until when a photo can be sent here. */
  until: number;
  /** One of the photos on its way was tried before. */
  again: boolean;
  /** This browser stores nothing, so a reload forgets the request. */
  forgets: boolean;
  /** What came of "Copy number". */
  copied: string;
}

const LABELS: Record<Field, string> = {
  description: 'What would you like made?', quantity: 'How many', occasion: 'Occasion', neededBy: 'Needed by', budget: 'Budget',
  name: 'Name', phone: 'Phone (WhatsApp)', email: 'Email',
};
const idOf = (field: Field) => `rq-${field}`;

const FAILED: Record<Why, [title: string, text: string]> = {
  unknown: ['We do not know if your request arrived', 'Check your connection, then retry. Retrying does not send it twice.'],
  limit: ['We cannot take this on the site just now', 'Send it on WhatsApp, or try again later.'],
  refused: ['We cannot take this on the site just now', 'Send it on WhatsApp instead.'],
  known: ['We may already have your first request', 'You changed it after you sent it, so we did not save this one. Send it on WhatsApp, or send it here as a new request.'],
};

const Bad = ({ id, children }: { id?: string; children: ComponentChildren }) => (
  <p class="rq-err" id={id}><span class="rq-ic" aria-hidden="true">!</span><span>{children}</span></p>
);
const Good = ({ children }: { children: ComponentChildren }) => (
  <p class="rq-good"><span aria-hidden="true">✓</span><span>{children}</span></p>
);
/** It is read out, and the page puts the focus on it. */
const Problem = ({ title, seen, children }: { title: string; seen?: boolean; children?: ComponentChildren }) => (
  <div class="rq-notice rq-notice-problem" role={seen ? undefined : 'alert'} id={PROBLEM} tabIndex={-1}>
    <span class="rq-ic" aria-hidden="true">!</span>
    <div><strong>{title}</strong>{children}</div>
  </div>
);
const WhatsApp = (p: { text: string; second?: boolean; link?: boolean; testid: string; children: ComponentChildren }) => (
  <a class={p.link ? 'rq-link' : p.second ? 'rq-btn rq-btn-second' : 'rq-btn'} href={whatsappLink(p.text)} target="_blank" rel="noopener noreferrer" data-testid={p.testid}>
    {p.children}
  </a>
);

/** From storage: after a load the photos are gone, and what this tab was doing is not. */
function start(): Now {
  const was = kept();
  const now: Now = {
    screen: 'form', form: {}, errors: {}, summary: '', shots: [], busy: 0, files: {}, message: null, saved: null,
    until: 0, again: false, forgets: false, copied: '',
  };
  if (!was) return now;
  if ('saved' in was) return { ...now, screen: 'photos', saved: was.saved };
  return { ...now, screen: 'failed', message: was.message, form: formOf(was.message.payload) };
}

/** The focus, and the place on the screen. A field goes to the top with its label: there its message stays above the phone keyboard. */
function goTo(id: string) {
  const at = document.getElementById(id);
  if (!at) return;
  at.focus({ preventScroll: true }); // on iPhone its own scrolling would win
  const place = at.closest('.rq-input') ? at.parentElement! : at;
  // At once: the site scrolls smoothly, and on iPhone the next drawing of the page stops that halfway.
  place.scrollIntoView({ block: place !== at || at.offsetHeight > innerHeight / 2 ? 'start' : 'nearest', behavior: 'instant' });
}

export default function RequestApp() {
  // One object behind a ref: a second tap has to see what the first one did before the page is drawn again.
  const ref = useRef<Now>();
  const s = (ref.current ??= start());
  const [, draw] = useReducer((n: number) => n + 1, 0);
  const focus = useRef<string | null>(s.screen === 'form' ? null : PROBLEM);
  const hp = useRef<HTMLInputElement>(null);
  const day = useRef<HTMLInputElement>(null);
  /** A finger or mouse is on a button or link. */
  const pressing = useRef(false);
  const nextId = useRef(0);
  const work = useRef<Promise<void>>(Promise.resolve());
  const tokens = useRef<string[]>([]);
  const set = (patch: Partial<Now>) => {
    ref.current = { ...ref.current!, ...patch };
    draw(0);
  };

  useLayoutEffect(() => {
    // The heading and "How it works" beside the form belong to the form only.
    const page = document.getElementById('request-page')!;
    page.dataset.screen = s.screen;
    // With large text the header has two or three lines. Every place to scroll to on this page keeps clear of it.
    page.style.setProperty('--header-h', `${document.querySelector('header')!.offsetHeight}px`);
    if (!focus.current) return;
    goTo(focus.current);
    focus.current = null;
  });
  // The hour can end while the page stands open.
  useEffect(() => {
    if (s.screen !== 'photos' || !s.until) return;
    const timer = setTimeout(() => draw(0), s.until - Date.now() + 50);
    return () => clearTimeout(timer);
  }, [s.screen, s.until]);

  // ---- The form ----

  /** A day that was typed halfway has an empty value: say so, and do not leave it out. */
  const valueOf = (field: Field) => (field === 'neededBy' && day.current?.validity.badInput ? 'half' : ref.current!.form[field]);

  function recheck(field: Field, only = false) {
    const { [pathOf(field)]: before, ...errors } = ref.current!.errors;
    if (only && !before) return;
    const checked = check(field, valueOf(field));
    if (!checked.ok) errors[pathOf(field)] = checked.message;
    set({ errors, summary: ref.current!.summary && 'seen' });
  }
  function change(field: Field, value: string) {
    // Who empties a field after a try wants it gone. The page itself still knows the key.
    if (!value) keep(null);
    set({ form: { ...ref.current!.form, [field]: value } });
    recheck(field, true);
  }

  function onFiles(input: HTMLInputElement) {
    const files = [...(input.files ?? [])];
    input.value = ''; // the same photo can be chosen again
    if (!files.length) return;
    set({ busy: ref.current!.busy + 1 });
    work.current = work.current.then(async () => {
      set({ files: {} });
      for (const file of files) {
        if (ref.current!.shots.length >= MAX_PHOTOS) {
          set({ files: { ...ref.current!.files, limit: true } });
          break;
        }
        await wait(50); // the words "Getting photo 1 ready" first: drawing a large one stops the page
        const photo = await prepare(file);
        const now = ref.current!;
        if (typeof photo === 'string') set({ files: { ...now.files, [photo]: (now.files[photo] ?? 0) + 1 } });
        else set({ shots: [...now.shots, { ...photo, id: nextId.current++, state: 'ready' }] });
      }
      set({ busy: ref.current!.busy - 1 });
    });
  }

  function remove(id: number) {
    const { shots, files } = ref.current!;
    const at = shots.findIndex((p) => p.id === id);
    const left = shots.filter((p) => p.id !== id);
    focus.current = left.length ? `rq-remove-${Math.min(at, left.length - 1)}` : PICKER;
    set({ shots: left, files: { ...files, limit: false } });
  }

  function onSubmit(e: Event) {
    e.preventDefault();
    const now = ref.current!;
    if (now.screen !== 'form' || now.busy) return;
    const built = buildRequest({ ...now.form, neededBy: valueOf('neededBy') }, now.shots.length);
    if (!built.ok) {
      focus.current = PROBLEM;
      return set({ errors: built.errors, summary: 'new' });
    }
    void send(built.payload);
  }

  /** Enter goes to the next field, and nowhere after the last one. Only the button sends. */
  function onKeyDown(e: KeyboardEvent) {
    pressing.current = false;
    const from = e.target as HTMLInputElement;
    if (e.key !== 'Enter' || from.tagName !== 'INPUT' || from.type === 'file') return;
    e.preventDefault();
    const fields = [...(e.currentTarget as HTMLFormElement).querySelectorAll<HTMLElement>('.rq-input')];
    const next = fields[fields.indexOf(from) + 1];
    if (next) next.focus();
    else from.blur(); // the phone keyboard closes
  }

  // ---- Sending ----

  async function send(payload: Payload, key?: string | null) {
    const now = ref.current!;
    if (now.screen === 'sending') return;
    key ??= now.message?.key ?? newKey();
    // No answer to an earlier try with this key: that one may be saved, whatever the server says about this one.
    const open = now.message?.key === key && now.message.why === 'unknown';
    const message: Message = { key: key!, payload, why: 'unknown', at: open ? now.message!.at : Date.now() };
    const trap = hp.current?.value ?? ''; // the field goes with the form
    const forgets = !!key && !keep({ message });
    focus.current = SENDING;
    set({ screen: 'sending', message, errors: {}, summary: '', files: {}, forgets, again: false });
    const answer = await createRequest(payload, key, { hp: trap });
    if (answer.ok) {
      const { requestId, uploadTokens } = answer.data;
      tokens.current = uploadTokens;
      const saved: Saved = { requestId, photos: payload.photoCount, received: 0 };
      keep({ saved });
      // A photo without a token of its own cannot be sent here (R-38).
      const shots = ref.current!.shots.map((p, i): Shot => ({ ...p, ...(uploadTokens[i] ? { state: 'waiting' } : { state: 'failed', over: true }) }));
      set({ saved, message: null, form: {}, shots, until: message.at + HOUR });
      return sendPhotos();
    }
    const { error } = answer;
    const field = error.code === 'INVALID_FIELD' ? FIELDS.find((f) => pathOf(f) === error.field) : undefined;
    if (field) {
      const checked = check(field, ref.current!.form[field]);
      if (!open) keep(null);
      focus.current = PROBLEM;
      return set({ screen: 'form', message: open ? message : { ...message, why: 'refused' }, summary: 'new', errors: { [pathOf(field)]: checked.ok ? 'Please check this and write it another way.' : checked.message } });
    }
    const why = whyNot(error, !!key && !!apiUrl());
    const failed = { ...message, why };
    if (key) keep({ message: failed });
    focus.current = PROBLEM;
    set({ screen: 'failed', message: failed });
  }

  const mark = (at: number, patch: Partial<Shot>) => set({ shots: ref.current!.shots.map((p, i) => (i === at ? { ...p, ...patch } : p)) });

  /** All that wait, one after the other. */
  async function sendPhotos() {
    for (let at = 0; at < ref.current!.shots.length; at++) {
      const { shots, saved } = ref.current!;
      if (shots[at].state !== 'waiting') continue;
      mark(at, { state: 'sending' });
      const from = Date.now();
      const upload = () => uploadPhoto({ requestId: saved!.requestId, uploadToken: tokens.current[at], index: at, mime: 'image/jpeg', base64: shots[at].base64 });
      let answer = await upload();
      if (!answer.ok && answer.error.code === 'SERVER' && answer.error.retryable && Date.now() - from < SLOW) {
        // The script is busy. Once more, but the way out still comes within about a minute.
        const first = answer;
        await wait(5000);
        answer = await Promise.race([upload(), wait(from + 60_000 - Date.now()).then(() => first)]);
      }
      if (answer.ok) {
        const now = { ...saved!, received: saved!.received + 1 };
        keep({ saved: now });
        set({ saved: now });
        mark(at, { state: 'sent' });
        continue;
      }
      const full = answer.error.code === 'RATE_LIMITED';
      mark(at, { state: 'failed', over: !answer.error.retryable, unsure: answer.error.retryable && !full });
      // The day is full for every photo, or the network hangs and each one would take a minute: the others stay here.
      if (full || Date.now() - from > SLOW) set({ shots: ref.current!.shots.map((p) => (p.state === 'waiting' ? { ...p, state: 'failed' } : p)) });
    }
    const { saved } = ref.current!;
    if (saved!.received === saved!.photos) return done();
    focus.current = PROBLEM;
    set({ screen: 'photos' });
  }

  function retryPhoto(at: number) {
    const now = ref.current!;
    if (now.screen !== 'photos') return;
    if (Date.now() >= now.until) return draw(0);
    focus.current = SENDING;
    set({ screen: 'sending', again: true });
    mark(at, { state: 'waiting' });
    void sendPhotos();
  }

  /** The request is with us: nothing of it stays here but its number. */
  function done() {
    keep(null);
    tokens.current = [];
    focus.current = HEADING;
    set({ screen: 'sent', shots: [], form: {}, message: null });
  }

  /** After "I have sent it" on WhatsApp. */
  function clear() {
    keep(null);
    focus.current = idOf('description');
    ref.current = start();
    draw(0);
  }

  async function copy() {
    let copied = 'Copied';
    try {
      await navigator.clipboard.writeText(s.saved!.requestId);
    } catch {
      copied = 'Could not copy. Select the number by hand.';
    }
    set({ copied });
  }

  // ---- What stands on the page ----

  const { screen, form, errors, shots, saved, message } = s;
  const lost = (p: Shot) => (p.unsure ? 'We do not know if this photo arrived.' : 'This photo did not go through.');
  const row = (p: Shot, i: number, below: ComponentChildren, side?: ComponentChildren) => (
    <li class="rq-photo" key={p.id} data-testid="photo" data-state={p.state}>
      <img src={p.preview} alt="" width="56" height="56" />
      <div>
        <div class="rq-photo-top"><b>Photo {i + 1}</b>{side}</div>
        {below}
      </div>
    </li>
  );

  if (screen === 'sending') {
    const at = shots.findIndex((p) => p.state === 'sending');
    return (
      <div class="rq-stack" data-testid="request-sending">
        <h1>Sending your request</h1>
        <p role="status" id={SENDING} tabIndex={-1} data-testid="sending-text">
          {saved
            ? `Your words are saved. ${at < 0 ? '' : `Sending photo ${at + 1} of ${shots.length}${s.again ? ' again' : ''}. `}Keep this page open.`
            : 'Sending your words. Keep this page open. This can take up to half a minute.'}
        </p>
        {shots.length > 0 && (
          <ul class="rq-photos">
            {shots.map((p, i) =>
              row(p, i,
                p.state === 'sent' ? <Good>Sent</Good>
                : p.state === 'failed' ? <Bad>{lost(p)}</Bad>
                : p.state === 'sending' ? <><p class="rq-small">Sending</p><div class="rq-bar" role="progressbar" aria-label={`Sending photo ${i + 1}`}><i /></div></>
                : <p class="rq-small">Waiting</p>))}
          </ul>
        )}
        <button class="rq-btn" type="button" aria-busy="true" aria-disabled="true"><span class="rq-spin" aria-hidden="true" />Sending</button>
      </div>
    );
  }

  const stay = s.forgets && <p data-testid="keep-open">Keep this page open. This browser forgets your request when you reload or leave.</p>;

  if (screen === 'failed') {
    const { why, payload } = message!;
    const [title, words] = FAILED[why];
    const here = shots.length === payload.photoCount;
    const again = why === 'unknown';
    const button = (words: string, key?: typeof newKey) => (
      <button class={again ? 'rq-btn' : 'rq-btn rq-btn-second'} type="button" data-testid={key ? 'new-request' : 'retry'} onClick={() => void send(payload, key?.())}>{words}</button>
    );
    return (
      <div class="rq-stack" data-testid="request-failed" data-why={why}>
        <h1>Your request</h1>
        <Problem title={title}>{words} What you typed {here && shots.length ? `and your ${count(shots.length)} are` : 'is'} still here.</Problem>
        {stay}
        <blockquote class="rq-words" data-testid="sent-words">{payload.description}</blockquote>
        {!here && <p>The page was loaded again, so your {count(payload.photoCount)} {payload.photoCount === 1 ? 'is' : 'are'} not here any more.</p>}
        {again && button('Retry')}
        <WhatsApp text={failedMessage(message!)} second={again} testid="whatsapp-request">Send it on WhatsApp</WhatsApp>
        {payload.photoCount > 0 && <p class="rq-small">Add your photos in the WhatsApp chat.</p>}
        {why === 'limit' && button('Try again')}
        {why === 'known' && button('Send it as a new request', newKey)}
        <button class="rq-link" type="button" data-testid="change" onClick={() => { focus.current = idOf('description'); set({ screen: 'form' }); }}>Change what you wrote</button>
        <button class="rq-link rq-row" type="button" data-testid="clear" onClick={clear}>Clear this page</button>
      </div>
    );
  }

  if (screen === 'photos') {
    const missing = saved!.photos - saved!.received;
    const late = shots.length > 0 && Date.now() >= s.until;
    const them = missing === 1 ? 'this photo' : 'these photos';
    // An answer can be lost, so after a load it says what is known, and not what arrived.
    const [reached, rest] = saved!.received
      ? [`We know that ${saved!.received} of ${count(saved!.photos)} arrived.`, missing === 1 ? 'the other one is' : 'the others are']
      : [`We do not know if your ${count(missing)} arrived.`, missing === 1 ? 'it is' : 'they are'];
    return (
      <div class="rq-stack" data-testid="request-photos">
        <h1>Your request</h1>
        <Problem title="Your request is saved">
          {shots.length > 0
            ? `${shots.some((p) => p.unsure) ? `We have no confirmation for ${count(missing)}.` : `${count(missing)} did not go through.`} You do not need to fill the form again.`
            : `${reached} The page was loaded again, so ${rest} not here any more. Send ${missing === 1 ? 'it' : 'them'} on WhatsApp.`}
        </Problem>
        {stay}
        <p>Request number <b data-testid="request-number">{saved!.requestId}</b></p>
        {late && <p>Photos can be sent here for one hour. That hour is over, so send {them} on WhatsApp.</p>}
        {shots.length > 0 && (
          <ul class="rq-photos">
            {shots.map((p, i) =>
              row(p, i, p.state === 'sent' ? <Good>Sent</Good> : (
                <>
                  <Bad>{p.over ? 'This photo cannot be sent here. Send it on WhatsApp.' : lost(p)}</Bad>
                  {!p.over && !late && <button class="rq-btn rq-btn-second" type="button" data-testid="retry-photo" onClick={() => retryPhoto(i)}>Retry photo {i + 1}</button>}
                </>
              )))}
          </ul>
        )}
        <button class="rq-btn rq-btn-second" type="button" data-testid="finish" onClick={done}>Finish without {them}</button>
        <WhatsApp text={photoMessage(saved!.requestId, missing)} second testid="whatsapp-photos">Send {them} on WhatsApp</WhatsApp>
      </div>
    );
  }

  if (screen === 'sent') {
    const missing = saved!.photos - saved!.received;
    return (
      <div class="rq-stack" data-testid="request-sent">
        <h1 id={HEADING} tabIndex={-1}>Request sent</h1>
        <p>This is not an order yet. We reply on WhatsApp with whether we can make it, and the price.</p>
        {saved!.received > 0 && <Good>{count(saved!.received)} received.</Good>}
        {missing > 0 && <p data-testid="missing">We have no confirmation for {count(missing)}. You can send {missing === 1 ? 'it' : 'them'} on WhatsApp.</p>}
        <div class="rq-ref">
          <span class="rq-small">Request number</span>
          <span class="rq-num" data-testid="request-number">{saved!.requestId}</span>
          <button class="rq-link" type="button" data-testid="copy" onClick={() => void copy()}>Copy number</button>
          <span class="rq-small" role="status">{s.copied}</span>
        </div>
        <a class="rq-btn" href="/shop/">See all pieces</a>
        <WhatsApp text={missing ? photoMessage(saved!.requestId, missing) : `Hello, I sent a custom request on your site. Its number is ${saved!.requestId}.`} second testid="whatsapp-sent">Message us on WhatsApp</WhatsApp>
      </div>
    );
  }

  const wrong = FIELDS.filter((f) => errors[pathOf(f)]);

  function field(f: Field, opts: { hint?: string; needed?: boolean; attrs?: Record<string, unknown> } = {}) {
    const id = idOf(f);
    const error = errors[pathOf(f)];
    const value = form[f] ?? '';
    const max = LIMITS.description[1];
    const props = {
      class: 'rq-input', id, value,
      'data-testid': `field-${f}`,
      'aria-required': !!opts.needed,
      'aria-invalid': !!error,
      'aria-describedby': [opts.hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined,
      onInput: (e: { currentTarget: { value: string } }) => change(f, e.currentTarget.value),
      // An empty field is only wrong at "Send request". And no new line while a button is pressed: it would move away
      // from under the finger, and the tap would be lost.
      onBlur: () => !pressing.current && valueOf(f)?.trim() && recheck(f),
      ...opts.attrs,
    };
    return (
      <div class="rq-field">
        <label for={id}>{LABELS[f]}{!opts.needed && <> <span class="rq-opt">(optional)</span></>}</label>
        {opts.hint && <span class="rq-small" id={`${id}-hint`}>{opts.hint}</span>}
        {f === 'description' ? <textarea rows={4} maxLength={max} {...props} /> : <input type="text" enterkeyhint="next" {...props} />}
        {f === 'description' && value.length >= max - 200 && (
          <span class="rq-count"><span role="status">{value.length >= max ? 'You have reached the limit.' : ''}</span><span>{value.length} / {max}</span></span>
        )}
        {error && <Bad id={`${id}-err`}>{error}</Bad>}
      </div>
    );
  }

  const { limit, unreadable = 0, large = 0 } = s.files;
  return (
    <form class="rq-stack" method="post" noValidate onSubmit={onSubmit} onKeyDown={onKeyDown} onPointerDownCapture={(e) => void (pressing.current = !!(e.target as Element).closest('a, button, .rq-file'))} data-testid="request-form">
      <h2 class="rq-unseen">Your request</h2>
      {s.summary && wrong.length > 0 && (
        <Problem title={`Check ${wrong.length} detail${wrong.length === 1 ? '' : 's'}`} seen={s.summary === 'seen'}>
          {wrong.map((f) => (
            <a
              class="rq-link rq-row"
              key={f}
              href={`#${idOf(f)}`}
              onClick={(e) => {
                e.preventDefault();
                goTo(idOf(f));
              }}
            >
              {f === 'description' ? 'What you would like made' : LABELS[f]}
            </a>
          ))}
        </Problem>
      )}
      {field('description', { hint: 'Colours, size, who it is for.', needed: true })}
      <div class="rq-field" role="group" aria-labelledby="rq-photos-label">
        <span class="rq-label" id="rq-photos-label">Photos of the idea <span class="rq-opt">(optional)</span></span>
        {shots.length > 0 && (
          <ul class="rq-photos">
            {shots.map((p, i) => row(p, i, null, <button class="rq-link" type="button" id={`rq-remove-${i}`} data-testid="remove-photo" aria-label={`Remove photo ${i + 1}`} onClick={() => remove(p.id)}>Remove</button>))}
          </ul>
        )}
        <label class="rq-file">
          {shots.length ? 'Add more photos' : 'Add photos'}
          <input id={PICKER} type="file" accept="image/*" multiple aria-describedby="rq-photos-err rq-photos-hint" data-testid="photo-input" onChange={(e) => onFiles(e.currentTarget)} />
        </label>
        <p class="rq-small rq-state" role="status" data-testid="photo-status">
          {s.busy ? <><span class="rq-spin" aria-hidden="true" />Getting photo {shots.length + 1} ready. This can take a few seconds.</> : shots.length ? `${shots.length} of ${MAX_PHOTOS} added.` : ''}
        </p>
        <div id="rq-photos-err" role="alert" data-testid="photo-errors">
          {limit && <Bad>You can add up to {MAX_PHOTOS} photos. We kept the first {MAX_PHOTOS}.</Bad>}
          {unreadable > 0 && <Bad>We cannot read {unreadable === 1 ? 'one' : unreadable} of those files. Use a JPG or PNG photo, or send it to us on WhatsApp.</Bad>}
          {large > 0 && <Bad>{large === 1 ? 'One photo is' : `${count(large)} are`} too large even after shrinking. Choose another, or send it on WhatsApp.</Bad>}
        </div>
        <p class="rq-small" id="rq-photos-hint">
          Up to {MAX_PHOTOS} photos. We use them only to quote and make your order, keep them in a private folder and never publish them. Each photo is made smaller on your phone first, which also removes the location saved in it.
        </p>
      </div>
      {field('quantity', { attrs: { inputmode: 'numeric' } })}
      {field('occasion')}
      {field('neededBy', { attrs: { type: 'date', min: todayInIndia(Date.now()), ref: day } })}
      {field('budget')}
      {field('name', { needed: true, attrs: { autocomplete: 'name', autocapitalize: 'words' } })}
      {field('phone', { needed: true, hint: '10-digit mobile. We use it for this request and the order that may follow.', attrs: { type: 'tel', inputmode: 'tel', autocomplete: 'tel-national' } })}
      {field('email', { attrs: { type: 'email', inputmode: 'email', autocomplete: 'email', enterkeyhint: 'done' } })}
      <div class="rq-trap" aria-hidden="true">
        {/* No word that a browser fills in by itself: a filled field refuses the request. */}
        <label>Website <input ref={hp} type="text" name="website" tabIndex={-1} autocomplete="off" data-1p-ignore data-lpignore="true" data-bwignore /></label>
      </div>
      <p class="rq-small">By sending this you agree to the Terms and the Privacy notice. Ask us and we delete your details and photos.</p>
      <p class="rq-links">{[['terms', 'Terms'], ['privacy', 'Privacy notice']].map(([path, title]) => (
        <a class="rq-link" key={path} href={`/${path}/`} target="_blank" rel="noopener"><span>Read the {title}<span class="rq-unseen"> (opens in a new tab)</span></span></a>
      ))}</p>
      <button class="rq-btn" type="submit" data-testid="send" aria-disabled={!!s.busy} aria-busy={!!s.busy}>
        {s.busy ? <><span class="rq-spin" aria-hidden="true" />Getting your photos ready</> : 'Send request'}
      </button>
      <p class="rq-small">This is not an order. Nothing is charged.</p>
      <WhatsApp text={formMessage(form, shots.length)} link testid="whatsapp-instead">Send it on WhatsApp instead</WhatsApp>
    </form>
  );
}
