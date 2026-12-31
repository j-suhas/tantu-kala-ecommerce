/** What stands on the page of a request, custom or bulk: the form, and every screen after "Send request". */
import type { ComponentChildren } from 'preact';
import { newKey } from '../../lib/api';
import { Bad, Good, Problem, Row, WhatsApp } from './parts';
import { count, photoMessage, type FieldOf, type Kind, type Why } from './rules';
import { HEADING, SENDING, goTo, idOf, type App, type Shot } from './sending';

const FAILED: Record<Why, [title: string, text: string]> = {
  unknown: ['We do not know if your request arrived', 'Check your connection, then retry. Retrying does not send it twice.'],
  limit: ['We cannot take this on the site just now', 'Send it on WhatsApp, or try again later.'],
  refused: ['We cannot take this on the site just now', 'Send it on WhatsApp instead.'],
  known: ['We may already have your first request', 'You changed it after you sent it, so we did not save this one. Send it on WhatsApp, or send it here as a new request.'],
};

export default function RequestApp({ kind, app }: { kind: Kind; app: App }) {
  const { s, send, done } = app;
  const { screen, form, errors, shots, saved, message } = s;
  const lost = (p: Shot) => (p.unsure ? 'We do not know if this photo arrived.' : 'This photo did not go through.');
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
              <Row key={p.id} shot={p} i={i}>{
                p.state === 'sent' ? <Good>Sent</Good>
                : p.state === 'failed' ? <Bad>{lost(p)}</Bad>
                : p.state === 'sending' ? <><p class="rq-small">Sending</p><div class="rq-bar" role="progressbar" aria-label={`Sending photo ${i + 1}`}><i /></div></>
                : <p class="rq-small">Waiting</p>}</Row>)}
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
        <blockquote class="rq-words" data-testid="sent-words">{kind.words(payload)}</blockquote>
        {!here && <p>The page was loaded again, so your {count(payload.photoCount)} {payload.photoCount === 1 ? 'is' : 'are'} not here any more.</p>}
        {again && button('Retry')}
        <WhatsApp text={kind.failed(message!)} second={again} testid="whatsapp-request">Send it on WhatsApp</WhatsApp>
        {payload.photoCount > 0 && <p class="rq-small">Add your photos in the WhatsApp chat.</p>}
        {why === 'limit' && button('Try again')}
        {why === 'known' && button('Send it as a new request', newKey)}
        <button class="rq-link" type="button" data-testid="change" onClick={app.edit}>Change what you wrote</button>
        <button class="rq-link rq-row" type="button" data-testid="clear" onClick={app.clear}>Clear this page</button>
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
              <Row key={p.id} shot={p} i={i}>{p.state === 'sent' ? <Good>Sent</Good> : (
                <>
                  <Bad>{p.over ? 'This photo cannot be sent here. Send it on WhatsApp.' : lost(p)}</Bad>
                  {!p.over && !late && <button class="rq-btn rq-btn-second" type="button" data-testid="retry-photo" onClick={() => app.retryPhoto(i)}>Retry photo {i + 1}</button>}
                </>
              )}</Row>)}
          </ul>
        )}
        <button class="rq-btn rq-btn-second" type="button" data-testid="finish" onClick={done}>Finish without {them}</button>
        <WhatsApp text={photoMessage(saved!.requestId, missing, kind.type)} second testid="whatsapp-photos">Send {them} on WhatsApp</WhatsApp>
      </div>
    );
  }

  if (screen === 'sent') {
    const note = kind.note?.();
    const missing = saved!.photos - saved!.received;
    return (
      <div class="rq-stack" data-testid="request-sent">
        <h1 id={HEADING} tabIndex={-1}>{kind.sent}</h1>
        <p>This is not an order yet. We reply on WhatsApp with whether we can make it, and the price.</p>
        {note && <p>{note}</p>}
        {saved!.received > 0 && <Good>{count(saved!.received)} received.</Good>}
        {missing > 0 && <p data-testid="missing">We have no confirmation for {count(missing)}. You can send {missing === 1 ? 'it' : 'them'} on WhatsApp.</p>}
        <div class="rq-ref">
          <span class="rq-small">Request number</span>
          <span class="rq-num" data-testid="request-number">{saved!.requestId}</span>
          <button class="rq-link" type="button" data-testid="copy" onClick={() => void app.copy()}>Copy number</button>
          <span class="rq-small" role="status">{s.copied}</span>
        </div>
        <a class="rq-btn" href="/shop/">See all pieces</a>
        <WhatsApp text={missing ? photoMessage(saved!.requestId, missing, kind.type) : `Hello, I sent a ${kind.type} request on your site. Its number is ${saved!.requestId}.`} second testid="whatsapp-sent">Message us on WhatsApp</WhatsApp>
      </div>
    );
  }

  const wrong = kind.fields(form).filter((f) => errors[kind.path(f)]);

  const field: FieldOf = (f, { hint, needed, rows, max = 0, attrs } = {}) => {
    const id = idOf(f);
    const error = errors[kind.path(f)];
    const value = form[f] ?? '';
    const props = {
      class: 'rq-input', id, value,
      'data-testid': `field-${f}`,
      'aria-required': !!needed,
      'aria-invalid': !!error,
      'aria-describedby': [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined,
      onInput: (e: { currentTarget: { value: string } }) => app.change(f, e.currentTarget.value),
      // An empty field is only wrong at "Send request". And no new line while a button is pressed: it would move away
      // from under the finger, and the tap would be lost.
      onBlur: () => !app.pressing && app.valueOf(f)?.trim() && app.recheck(f),
      ...attrs,
    };
    return (
      <div class="rq-field">
        <label for={id}>{kind.labels[f]}{!needed && <> <span class="rq-opt">(optional)</span></>}</label>
        {hint && <span class="rq-small" id={`${id}-hint`}>{hint}</span>}
        {rows ? <textarea rows={rows} maxLength={max} {...props} /> : <input type="text" enterkeyhint="next" {...props} />}
        {rows && value.length >= max - 200 && (
          <span class="rq-count"><span role="status">{value.length >= max ? 'You have reached the limit.' : ''}</span><span>{value.length} / {max}</span></span>
        )}
        {error && <Bad id={`${id}-err`}>{error}</Bad>}
      </div>
    );
  };

  return (
    <form class="rq-stack" method="post" noValidate onSubmit={app.onSubmit} onKeyDown={app.onKeyDown} onPointerDownCapture={(e) => void (app.pressing = !!(e.target as Element).closest('a, button, .rq-file'))} data-testid="request-form">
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
              {kind.listed(f, form) ?? kind.labels[f]}
            </a>
          ))}
        </Problem>
      )}
      {kind.Fields(field, app)}
      {field('name', { needed: true, attrs: { autocomplete: 'name', autocapitalize: 'words' } })}
      {field('phone', { needed: true, hint: '10-digit mobile. We use it for this request and the order that may follow.', attrs: { type: 'tel', inputmode: 'tel', autocomplete: 'tel-national' } })}
      {field('email', { attrs: { type: 'email', inputmode: 'email', autocomplete: 'email', enterkeyhint: 'done' } })}
      {kind.Last?.(field, app)}
      <div class="rq-trap" aria-hidden="true">
        {/* No word that a browser fills in by itself: a filled field refuses the request. */}
        <label>Website <input ref={app.hp} type="text" name="website" tabIndex={-1} autocomplete="off" data-1p-ignore data-lpignore="true" data-bwignore /></label>
      </div>
      <p class="rq-small">By sending this you agree to the Terms and the Privacy notice. Ask us and we delete your details and photos.</p>
      <p class="rq-links">{[['terms', 'Terms'], ['privacy', 'Privacy notice']].map(([path, title]) => (
        <a class="rq-link" key={path} href={`/${path}/`} target="_blank" rel="noopener"><span>Read the {title}<span class="rq-unseen"> (opens in a new tab)</span></span></a>
      ))}</p>
      <button class="rq-btn" type="submit" data-testid="send" aria-disabled={!!s.busy} aria-busy={!!s.busy}>
        {s.busy ? <><span class="rq-spin" aria-hidden="true" />Getting your photos ready</> : kind.send}
      </button>
      <p class="rq-small">This is not an order. Nothing is charged.</p>
      <WhatsApp text={kind.ask(form, shots.length)} link testid="whatsapp-instead">Send it on WhatsApp instead</WhatsApp>
    </form>
  );
}
