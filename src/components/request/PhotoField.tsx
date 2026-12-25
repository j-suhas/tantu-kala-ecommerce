/** The photos of a request before it is sent: the picker, the list, what goes on and what went wrong. */
import { MAX_PHOTOS } from './photos';
import { Bad, Row } from './parts';
import { count } from './rules';
import { PICKER, type App } from './useRequest';

export default function PhotoField({ app, label }: { app: App; label: string }) {
  const { shots, busy, files } = app.s;
  const { limit, unreadable = 0, large = 0 } = files;
  return (
    <div class="rq-field" role="group" aria-labelledby="rq-photos-label">
      <span class="rq-label" id="rq-photos-label">{label} <span class="rq-opt">(optional)</span></span>
      {shots.length > 0 && (
        <ul class="rq-photos">
          {shots.map((p, i) => <Row key={p.id} shot={p} i={i} side={<button class="rq-link" type="button" id={`rq-remove-${i}`} data-testid="remove-photo" aria-label={`Remove photo ${i + 1}`} onClick={() => app.remove(p.id)}>Remove</button>} />)}
        </ul>
      )}
      <label class="rq-file">
        {shots.length ? 'Add more photos' : 'Add photos'}
        <input id={PICKER} type="file" accept="image/*" multiple aria-describedby="rq-photos-err rq-photos-hint" data-testid="photo-input" onChange={(e) => app.onFiles(e.currentTarget)} />
      </label>
      <p class="rq-small rq-state" role="status" data-testid="photo-status">
        {busy ? <><span class="rq-spin" aria-hidden="true" />Getting photo {shots.length + 1} ready. This can take a few seconds.</> : shots.length ? `${shots.length} of ${MAX_PHOTOS} added.` : ''}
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
  );
}
