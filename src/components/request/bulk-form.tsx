/** The bulk and corporate form, /bulk-order/ (REQ-3, mockup bulk-order.html). The rules are in bulk.ts. */
import { BAG_EVENT, countPieces } from '../../lib/bag';
import PhotoField from './PhotoField';
import { asked, askFor, bagNow, build, check, chosen, failedMessage, fields, fill, formOf, holds, pathOf, piecesOf, sum, words, type Line } from './bulk';
import { start } from './mount';
import { Bad } from './parts';
import { todayInIndia, type AnyForm } from './rules';
import { idOf, type App } from './sending';

const TITLE = 'rq-bag';
const pieces = piecesOf(JSON.parse(document.getElementById('request')!.dataset.pieces!));

/** The form with the bag of this moment. */
const fresh = (): AnyForm => fill(bagNow(), pieces);

/** The number of one piece, with "one less" and "one more". The bag does not change. */
function Quantity({ app, line, name }: { app: App; line: Line; name: string }) {
  const field = `line-${line.id}`;
  const error = app.s.errors[field];
  const typed = app.s.form[field];
  const n = Math.min(1001, Math.floor(Number(typed)) || 0); // too many goes back to 1,000
  const step = (label: string, sign: string, to: number, end: boolean) => (
    <button class="rq-step" type="button" aria-label={label} aria-disabled={end} onClick={() => !end && app.change(field, String(to))}>{sign}</button>
  );
  return (
    <>
      <div class="rq-stepper" role="group" aria-label={`Quantity of ${name}`}>
        {step('One less', '−', n - 1, n < 2)}
        <input
          class="rq-input" id={idOf(field)} type="text" inputMode="numeric" autocomplete="off" enterkeyhint="next" value={typed}
          aria-label="Quantity" aria-invalid={!!error} aria-describedby={error && `${idOf(field)}-err`} data-testid="line-qty"
          onInput={(e) => app.change(field, e.currentTarget.value)}
          onBlur={() => !app.pressing && typed.trim() && app.recheck(field)}
        />
        {step('One more', '+', n + 1, n > 999)}
      </div>
      {error && <Bad id={`${idOf(field)}-err`}>{error}</Bad>}
    </>
  );
}

function FromBag({ app }: { app: App }) {
  const { form } = app.s;
  const lines: Line[] = form.lines;
  const bag = bagNow();
  const changed = JSON.stringify(bag) !== form.bag;
  // An empty bag cannot fill anything in, and the list here stays as it is.
  const again = bag.length > 0 && (changed || !lines.length);
  const remove = (at: number) => {
    const left = lines.filter((_, i) => i !== at);
    app.put({ lines: left }, left.length ? `rq-out-${left[Math.min(at, left.length - 1)].id}` : idOf('pieces'));
  };
  return (
    <>
      {lines.length > 0 && <h2 id={TITLE} tabIndex={-1}>From your bag</h2>}
      <p class="rq-state" role="status" data-testid="bag-changed">
        {again && (changed ? 'Your bag has changed since this list was made.' : `Your bag still has ${countPieces(bag)} ${countPieces(bag) === 1 ? 'piece' : 'pieces'}.`)}
      </p>
      {again && <button class="rq-btn rq-btn-second" type="button" data-testid="fill-again" onClick={() => app.put(fresh(), TITLE)}>Fill in my bag again</button>}
      {lines.length > 0 && (
        <>
          <ul class="rq-photos" data-testid="bulk-lines">
            {lines.map((line, at) => {
              const piece = pieces[line.slug];
              const name = piece?.name ?? 'A piece from an older visit';
              return (
                <li class="rq-photo rq-line rq-field" key={line.id} data-testid="bulk-line" data-slug={line.slug}>
                  {piece ? <img src={piece.image} alt="" width="72" height="72" loading={at > 2 ? 'lazy' : undefined} decoding="async" /> : <span class="rq-none" />}
                  <div>
                    <b>{name}</b>
                    {chosen(pieces, line.slug, line.choices).map((text) => <p class="rq-small" key={text}>{text}</p>)}
                    {!piece && <Bad>This piece is no longer in the shop, so it is not in your request.</Bad>}
                    {piece?.out && <p class="rq-small">Sold out in the shop now. You can still ask for it.</p>}
                    <div class="rq-controls">
                      {piece && <Quantity app={app} line={line} name={name} />}
                      <button class="rq-link" type="button" id={`rq-out-${line.id}`} aria-label={`Remove ${name}`} data-testid="line-remove" onClick={() => remove(at)}>Remove</button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          {form.more > 0 && <Bad>One request holds 50 kinds of pieces. {form.more} more from your bag {form.more === 1 ? 'is' : 'are'} not in it. Tell us about {form.more === 1 ? 'it' : 'them'} under "What should we know?".</Bad>}
          <p class="rq-small">Changes here do not change your bag. We price the whole order, so prices are not shown.</p>
        </>
      )}
    </>
  );
}

const show = start({
  type: 'bulk',
  slot: 'tk_bulk_v1',
  blank: fresh,
  fields: (form) => fields(pieces, form),
  path: pathOf,
  labels: {
    pieces: 'Which pieces?', quantity: 'Pieces in all', company: 'Company or group', budget: 'Budget', neededBy: 'Needed by',
    description: 'What should we know?', name: 'Name', phone: 'Phone (WhatsApp)', email: 'Email', address: 'Delivery address', pincode: 'Pincode',
  },
  listed: (field, form) => pieces[form.lines.find((l: Line) => `line-${l.id}` === field)?.slug]?.name,
  check: (field, typed, form) => check(pieces, field, typed, form),
  build: (form, photoCount) => build(pieces, form, photoCount),
  formOf: (payload) => formOf(payload, pieces),
  holds,
  words: (payload) => words(payload, pieces),
  ask: (form, photoCount) => askFor(form, photoCount, pieces),
  failed: (message) => failedMessage(message, pieces),
  send: 'Ask for a quote',
  sent: 'Quote request sent',
  note: () => (bagNow().length ? 'Your bag is still saved on this phone.' : ''),
  Fields: (field, app) => {
    const { form } = app.s;
    const full = asked(form, pieces).length > 0;
    const all = sum(form, pieces);
    return (
      <>
        <FromBag app={app} />
        {!full && field('pieces', { hint: 'Names from the shop, or describe them.', needed: true, rows: 2, max: 1000 })}
        {field('quantity', {
          needed: true,
          hint: full ? 'Filled from your bag. Change it if you like.' : undefined,
          attrs: {
            inputmode: 'numeric',
            value: form.quantity ?? (full ? all : ''),
            // Left empty, it follows the pieces again.
            onBlur: () => (form.quantity?.trim() ? !app.pressing && app.recheck('quantity') : app.change('quantity')),
          },
        })}
        <span class="rq-unseen" role="status">{full && `${all} pieces in the list`}</span>
        {field('company', { attrs: { autocomplete: 'organization' } })}
        {field('budget', { hint: 'Say if it is per piece or in total.' })}
        {field('neededBy', { attrs: { type: 'date', min: todayInIndia(Date.now()), ref: app.day } })}
        {field('description', { hint: 'Occasion, colours, logo or name tags.', rows: 3, max: 1000 })}
        <PhotoField app={app} label="Logo or reference photos" />
      </>
    );
  },
  Last: (field, app) => {
    // One of the two alone is a mistake. So a change of one can put the other right.
    const pair = (one: string, two: string) => (e: { currentTarget: { value: string } }) => {
      app.change(one, e.currentTarget.value);
      app.recheck(two, true);
    };
    return (
      <>
        {field('address', { hint: 'If you know it now, the price can include delivery. We then need the pincode too.', rows: 3, max: 300, attrs: { autocomplete: 'street-address', onInput: pair('address', 'pincode') } })}
        {field('pincode', { attrs: { inputmode: 'numeric', autocomplete: 'postal-code', enterkeyhint: 'done', onInput: pair('pincode', 'address') } })}
      </>
    );
  },
});
// The bag can change in another tab, or while this page waits behind "Back".
addEventListener(BAG_EVENT, show);
addEventListener('pageshow', show);
