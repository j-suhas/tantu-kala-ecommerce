/**
 * The Log tab (LLD-06 section 2b): what happened, never who or what was sent (R-27). Messages that save
 * nothing have a cap for each day, so a flood cannot fill the Sheet (R-19).
 */

/** Adds the row for one message. A fault here never changes the reply. */
function logMessage_(run, reply) {
  soft_(function () {
    if (run.kind === 'silent' || !mayLog_(run)) return;
    appendLogRow_({
      time: new Date(run.startedAt),
      action: run.action,
      code: run.kind === 'spam' ? 'SPAM' : reply.ok ? 'OK' : reply.error.code,
      ms: Date.now() - run.startedAt,
      buildId: run.buildId,
      error: run.error,
    });
  });
}

function mayLog_(run) {
  if (run.kind === 'saved') return true;
  const isLegacy = run.action === 'legacy';
  const allowed = take_(run.kind === 'other' ? 'log.other' : 'log.refused', '', 1) === 1;
  // The first message of an old page each day always shows: those pages point at the wrong address.
  const isFirst = isLegacy && !isDayFull_('legacy');
  if (isFirst) markDayFull_('legacy', Date.now());
  if (allowed || isFirst) return true;
  addCount_(cacheName_('skipped', isLegacy ? 'legacy' : run.kind === 'spam' ? 'spam' : 'other'), '1 day', 1);
  return false;
}

/** Messages of today that got no row. kind: legacy, spam or other. For the digest. */
function skippedToday_(kind) {
  const counter = readCount_(cacheName_('skipped', kind));
  return counter ? counter.count : 0;
}
