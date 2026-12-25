/**
 * What a request page knows and what happens on each tap, for both types (rules.ts says what differs). The photo work
 * is in photos.ts.
 *
 * The words go first and are saved, then the photos one by one. Sending again uses the same key and the same message,
 * so it never makes a second request.
 */
import { useEffect, useLayoutEffect, useReducer, useRef } from 'preact/hooks';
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
  return { ...now, screen: 'failed', message: was.message, form: kind.formOf(was.message.payload) };
}

/** The focus, and the place on the screen. A field goes to the top with its label: there its message stays above the phone keyboard. */
export function goTo(id: string) {
  const at = document.getElementById(id);
  if (!at) return;
  at.focus({ preventScroll: true }); // on iPhone its own scrolling would win
  const place = at.closest('.rq-input') ? at.parentElement! : at;
  // At once: the site scrolls smoothly, and on iPhone the next drawing of the page stops that halfway.
  place.scrollIntoView({ block: place !== at || at.offsetHeight > innerHeight / 2 ? 'start' : 'nearest', behavior: 'instant' });
}

export function useRequest(kind: Kind) {
  const { path, slot } = kind;
  const keep = (what: Parameters<typeof keepIn>[1]) => keepIn(slot, what);
  // One object behind a ref: a second tap has to see what the first one did before the page is drawn again.
  const ref = useRef<Now>();
  const s = (ref.current ??= start(kind));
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
  const valueOf = (field: string) => (field === 'neededBy' && day.current?.validity.badInput ? 'half' : ref.current!.form[field]);

  function recheck(field: string, only = false) {
    const { [path(field)]: before, ...errors } = ref.current!.errors;
    if (only && !before) return;
    const checked = kind.check(field, valueOf(field), ref.current!.form);
    if (!checked.ok) errors[path(field)] = checked.message;
    set({ errors, summary: ref.current!.summary && 'seen' });
  }
  function change(field: string, value: string) {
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
    const built = kind.build({ ...now.form, neededBy: valueOf('neededBy') }, now.shots.length);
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
    const field = error.code === 'INVALID_FIELD' ? kind.fields(ref.current!.form).find((f) => path(f) === error.field) : undefined;
    if (field) {
      const checked = kind.check(field, ref.current!.form[field], ref.current!.form);
      if (!open) keep(null);
      focus.current = PROBLEM;
      return set({ screen: 'form', message: open ? message : { ...message, why: 'refused' }, summary: 'new', errors: { [path(field)]: checked.ok ? 'Please check this and write it another way.' : checked.message } });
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

  /** The first field of the form gets the focus. */
  const toFirst = () => void (focus.current = idOf(kind.fields(ref.current!.form)[0]));
  function edit() {
    toFirst();
    set({ screen: 'form' });
  }

  /** After "I have sent it" on WhatsApp. */
  function clear() {
    keep(null);
    ref.current = start(kind);
    toFirst();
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

  return { s, hp, day, pressing, valueOf, recheck, change, onFiles, remove, onSubmit, onKeyDown, send, retryPhoto, done, edit, clear, copy };
}
export type App = ReturnType<typeof useRequest>;
