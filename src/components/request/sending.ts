/**
 * What a request page knows and what happens on each tap, for both types (rules.ts says what differs). The photo work
 * is in photos.ts.
 *
 * The words go first and are saved, then the photos one by one. Sending again uses the same key and the same message,
 * so it never makes a second request.
 */
import { createRequest, newKey, uploadPhoto } from '../../lib/api';
import { apiUrl } from '../../lib/api-send';
import { MAX_PHOTOS, prepare, type Photo } from './photos';
import { keepIn, keptIn, whyNot, type AnyForm, type Kind, type Message, type Payload, type Saved } from './rules';

export const HEADING = 'rq-title';
export const PROBLEM = 'rq-problem';
export const SENDING = 'rq-sending';
export const PICKER = 'rq-photos';
/** Upload tokens end an hour after the request was saved (LLD-06). */
const HOUR = 3_600_000;
/** A photo that failed after this many ms waited for an answer that did not come. */
const SLOW = 20_000;
/** The server refused a field that looks right here. */
const REFUSED = 'Please check this and write it another way.';
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export interface Shot extends Photo {
  id: number;
  state: 'ready' | 'waiting' | 'sending' | 'sent' | 'failed';
  /** Sending it again cannot help: only WhatsApp. */
  over?: boolean;
  /** No clear answer: it may be saved. */
  unsure?: boolean;
}

export interface Now {
  /** `failed`: no saved request yet. `photos`: saved, but not every photo arrived. */
  screen: 'form' | 'sending' | 'failed' | 'photos' | 'sent';
  form: AnyForm;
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

export const idOf = (field: string) => `rq-${field}`;

/** From storage: after a load the photos are gone, and what this tab was doing is not. */
function start(kind: Kind): Now {
  const was = keptIn(kind);
  const now: Now = {
    screen: 'form', form: kind.blank(), errors: {}, summary: '', shots: [], busy: 0, files: {}, message: null, saved: null,
    until: 0, again: false, forgets: false, copied: '',
  };
  if (!was) return now;
  if ('saved' in was) return { ...now, screen: 'photos', saved: was.saved };
  return { ...now, screen: 'failed', message: was.message, form: kind.formOf(was.message.payload, was.message.bag) };
}

/** The focus, and the place on the screen. A field goes to the top with its label: there its message
 * stays above the phone keyboard. One that is too tall for that, with large text, has its input in the middle. */
export function goTo(id: string) {
  const at = document.getElementById(id);
  if (!at) return;
  at.focus({ preventScroll: true }); // on iPhone its own scrolling would win
  const field = at.closest('.rq-input') && at.closest<HTMLElement>('.rq-field');
  const tall = field && field.offsetHeight > 0.7 * (window.visualViewport?.height ?? innerHeight);
  const place = tall ? at : field || at;
  // At once: the site scrolls smoothly, and on iPhone the next drawing of the page stops that halfway.
  place.scrollIntoView({ block: tall ? 'center' : place !== at || at.offsetHeight > innerHeight / 2 ? 'start' : 'nearest', behavior: 'instant' });
}

/** `draw` draws the page soon, once for all changes of this moment. */
export function newRequest(kind: Kind, draw: () => void) {
  const { path, slot } = kind;
  const keep = (what: Parameters<typeof keepIn>[1]) => keepIn(slot, what);
  let s = start(kind);
  let focus: string | null = s.screen === 'form' ? null : PROBLEM;
  /** The hidden field and the day, as they stand on the page. */
  const hp: { current: HTMLInputElement | null } = { current: null };
  const day: typeof hp = { current: null };
  let nextId = 0;
  let work = Promise.resolve();
  let tokens: string[] = [];
  let timer: ReturnType<typeof setTimeout>;
  const set = (patch: Partial<Now>) => {
    s = { ...s, ...patch }; // a second tap sees it before the page is drawn again
    draw();
  };

  /** After each drawing of the page. */
  function drawn() {
    // The heading and "How it works" beside the form belong to the form only.
    const page = document.getElementById('request-page')!;
    page.dataset.screen = s.screen;
    // With large text the header has two or three lines. Every place to scroll to on this page keeps clear of it.
    page.style.setProperty('--header-h', `${document.querySelector('header')!.offsetHeight}px`);
    // The hour can end while the page stands open.
    clearTimeout(timer);
    const left = s.until - Date.now();
    if (s.screen === 'photos' && left > 0) timer = setTimeout(draw, left + 50);
    if (!focus) return;
    const to = focus;
    focus = null;
    goTo(to);
  }

  // ---- The form ----

  /** A day that was typed halfway has an empty value: say so, and do not leave it out. */
  const valueOf = (field: string) => (field === 'neededBy' && day.current?.validity.badInput ? 'half' : s.form[field]);

  function recheck(field: string) {
    const { [path(field)]: before, ...errors } = s.errors;
    const checked = kind.check(field, valueOf(field), s.form);
    if (!checked.ok) errors[path(field)] = checked.message;
    set({ errors, summary: s.summary && 'seen' });
  }
  /** A change can put other fields right too, so each one with a mistake is checked again. REFUSED stays until that field changes. */
  function alter(patch: AnyForm) {
    set({ form: { ...s.form, ...patch } });
    const errors: Now['errors'] = {};
    for (const field of kind.fields(s.form)) {
      const before = s.errors[path(field)];
      if (!before) continue;
      const checked = kind.check(field, valueOf(field), s.form);
      if (!checked.ok) errors[path(field)] = checked.message;
      else if (before === REFUSED && !(field in patch)) errors[path(field)] = before;
    }
    set({ errors, summary: s.summary && 'seen' });
  }
  function change(field: string, value?: string) {
    // Who empties a field after a try wants it gone. The page itself still knows the key.
    if (!value) keep(null);
    alter({ [field]: value });
  }

  /** Any other change of the form, and what gets the focus after it. */
  function put(patch: AnyForm, to: string) {
    focus = to;
    alter(patch);
  }

  function onFiles(input: HTMLInputElement) {
    const files = [...(input.files ?? [])];
    input.value = ''; // the same photo can be chosen again
    if (!files.length) return;
    set({ busy: s.busy + 1 });
    work = work.then(async () => {
      set({ files: {} });
      for (const file of files) {
        if (s.shots.length >= MAX_PHOTOS) {
          set({ files: { ...s.files, limit: true } });
          break;
        }
        await wait(50); // the words "Getting photo 1 ready" first: drawing a large one stops the page
        const photo = await prepare(file);
        const now = s;
        if (typeof photo === 'string') set({ files: { ...now.files, [photo]: (now.files[photo] ?? 0) + 1 } });
        else set({ shots: [...now.shots, { ...photo, id: nextId++, state: 'ready' }] });
      }
      set({ busy: s.busy - 1 });
    });
  }

  function remove(id: number) {
    const { shots, files } = s;
    const at = shots.findIndex((p) => p.id === id);
    const left = shots.filter((p) => p.id !== id);
    focus = left.length ? `rq-remove-${Math.min(at, left.length - 1)}` : PICKER;
    set({ shots: left, files: { ...files, limit: false } });
  }

  function onSubmit(e: Event) {
    e.preventDefault();
    const now = s;
    if (now.screen !== 'form' || now.busy) return;
    const built = kind.build({ ...now.form, neededBy: valueOf('neededBy') }, now.shots.length);
    if (!built.ok) {
      focus = PROBLEM;
      return set({ errors: built.errors, summary: 'new' });
    }
    void send(built.payload);
  }

  /** Enter goes to the next field, and nowhere after the last one. Only the button sends. */
  function onKeyDown(e: KeyboardEvent) {
    app.pressing = false;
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
    const now = s;
    if (now.screen === 'sending') return;
    key ??= now.message?.key ?? newKey();
    // No answer to an earlier try with this key: that one may be saved, whatever the server says about this one.
    const open = now.message?.key === key && now.message.why === 'unknown';
    const message: Message = { key: key!, payload, why: 'unknown', at: open ? now.message!.at : Date.now(), bag: now.form.bag };
    const trap = hp.current?.value ?? ''; // the field goes with the form
    const forgets = !!key && !keep({ message });
    focus = SENDING;
    set({ screen: 'sending', message, errors: {}, summary: '', files: {}, forgets, again: false });
    const answer = await createRequest(payload, key, { hp: trap });
    if (answer.ok) {
      const { requestId, uploadTokens } = answer.data;
      tokens = uploadTokens;
      const saved: Saved = { requestId, photos: payload.photoCount, received: 0 };
      keep({ saved });
      // A photo without a token of its own cannot be sent here (R-38).
      const shots = s.shots.map((p, i): Shot => ({ ...p, ...(uploadTokens[i] ? { state: 'waiting' } : { state: 'failed', over: true }) }));
      set({ saved, message: null, form: {}, shots, until: message.at + HOUR });
      return sendPhotos();
    }
    const { error } = answer;
    const field = error.code === 'INVALID_FIELD' ? kind.fields(s.form).find((f) => path(f) === error.field) : undefined;
    if (field) {
      const checked = kind.check(field, s.form[field], s.form);
      if (!open) keep(null);
      focus = PROBLEM;
      return set({ screen: 'form', message: open ? message : { ...message, why: 'refused' }, summary: 'new', errors: { [path(field)]: checked.ok ? REFUSED : checked.message } });
    }
    const why = whyNot(error, !!key && !!apiUrl());
    const failed = { ...message, why };
    if (key) keep({ message: failed });
    focus = PROBLEM;
    set({ screen: 'failed', message: failed });
  }

  const mark = (at: number, patch: Partial<Shot>) => set({ shots: s.shots.map((p, i) => (i === at ? { ...p, ...patch } : p)) });

  /** All that wait, one after the other. */
  async function sendPhotos() {
    for (let at = 0; at < s.shots.length; at++) {
      const { shots, saved } = s;
      if (shots[at].state !== 'waiting') continue;
      mark(at, { state: 'sending' });
      const from = Date.now();
      const upload = () => uploadPhoto({ requestId: saved!.requestId, uploadToken: tokens[at], index: at, mime: 'image/jpeg', base64: shots[at].base64 });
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
      if (full || Date.now() - from > SLOW) set({ shots: s.shots.map((p) => (p.state === 'waiting' ? { ...p, state: 'failed' } : p)) });
    }
    const { saved } = s;
    if (saved!.received === saved!.photos) return done();
    focus = PROBLEM;
    set({ screen: 'photos' });
  }

  function retryPhoto(at: number) {
    const now = s;
    if (now.screen !== 'photos') return;
    if (Date.now() >= now.until) return draw();
    focus = SENDING;
    set({ screen: 'sending', again: true });
    mark(at, { state: 'waiting' });
    void sendPhotos();
  }

  /** The request is with us: nothing of it stays here but its number. */
  function done() {
    keep(null);
    tokens = [];
    focus = HEADING;
    set({ screen: 'sent', shots: [], form: {}, message: null });
  }

  /** The first field of the form gets the focus. */
  const toFirst = () => void (focus = idOf(kind.fields(s.form)[0]));
  function edit() {
    toFirst();
    set({ screen: 'form' });
  }

  /** After "I have sent it" on WhatsApp. */
  function clear() {
    keep(null);
    s = start(kind);
    toFirst();
    draw();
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

  const app = {
    get s() {
      return s;
    },
    /** A finger or mouse is on a button or link. */
    pressing: false,
    hp, day, drawn, valueOf, recheck, change, put, onFiles, remove, onSubmit, onKeyDown, send, retryPhoto, done, edit, clear, copy,
  };
  return app;
}
export type App = ReturnType<typeof newRequest>;
