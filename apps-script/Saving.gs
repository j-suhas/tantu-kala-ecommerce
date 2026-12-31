/**
 * One row for one key: what order.create and request.create share (LLD-06 sections 2, 3 and 5). `work` says
 * what is different:
 *   key, hash, now     the idempotency key, the hash of the payload, the one time of this message
 *   action, tab        the action and its open tab
 *   id, prefix, limit  the column of the reference, how a reference starts, the name of its counters
 *   fullWord           for the Log, when the total of the day is reached
 *   columns            more columns that counts() needs
 *   prepare()          what has to be right before the lock; stops with a refusal
 *   isSame(row)        does a saved row hold what this message says? Only asked when a key is in two rows
 *   reply(row)         the reply for a saved row
 *   counts(row)        does a row of today count for the daily total?
 *   lastLook()         inside the lock, for a new key: stops when something came in since the last look (optional)
 *   alsoTaken()        references that are used somewhere else (optional)
 *   row(ref)           the new row
 *   addFirst(row)      rows of other tabs that go before it (optional)
 *   mail(row, link)    { subject, body } of the owner's email
 *   afterSave(row)     inside the lock, when the row is safe (optional)
 *   isByOwner          the owner types it herself: no email to her, and nothing of the public limits is used up
 */

function createOnce_(work, run) {
  // First of all the key: a repeat gets its result, whatever has changed since.
  const saved = findSaved_(work);
  if (saved) return saved;

  try {
    work.prepare();
  } catch (err) {
    // The site takes a refusal as proof that this key saved nothing. Another copy of this message can
    // have been saved meanwhile (an order waits for the price list), so look again. flush() makes sure that
    // the Sheet is read, not what this run remembers of it.
    if (!err || !err.reply) throw err;
    SpreadsheetApp.flush();
    const meanwhile = findSaved_(work);
    if (meanwhile) return meanwhile;
    throw err;
  }

  const reply = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
    return saveNew_(work, run);
  });
  if (!reply) stop_(serverError_(true), 'LOCK');
  return reply;
}

/** A switch in the Script Properties. Only exactly "true" is open, so a setup that is half done takes nothing. */
function checkOpen_(property) {
  if (prop_(property) !== 'true') stop_(serverError_(false), 'CLOSED');
}

/** Refuses without the lock when the total of the day is known to be reached. */
function checkDay_(work) {
  const isFull = soft_(function () {
    return isDayFull_(work.limit + '.day');
  }, false);
  if (isFull) stop_(error_('RATE_LIMITED'), work.fullWord);
}

/** How many of these times are today in India, the day of `now`. */
function countToday_(rows, now) {
  const today = indiaDay_(now);
  return rows.filter(function (row) {
    return isDate_(row.createdAt) && indiaDay_(row.createdAt) === today;
  }).length;
}

/** Why the owner should look twice: too many of one phone, or of everybody (R-14, R-15). */
function mark_(limit, phone) {
  return soft_(function () {
    if (isPast_(limit + '.phone', phone)) return 'phone';
    return isPast_(limit + '.all', '') ? 'many' : '';
  }, '');
}

/* ------------------------------ Known key ------------------------------ */

/** The reply for a key that is saved, null for a new key. Another message with the key: INVALID_FIELD. */
function findSaved_(work) {
  const hint = soft_(function () {
    return JSON.parse(cache_().get(cacheName_(work.limit + '.key', work.key)));
  }, null);
  // The cache only says where to look: the owner can have sorted the tab since.
  const row = hint && readRowAt_(work.tab, hint.row)[0];
  if (row && row.key === work.key && row[work.id] === hint.ref) return savedReply_(row, work);
  return savedAmong_(readRows_(work.tab, ['key']), work);
}

/** The same, from rows of the tab that have at least `row` and `key`. */
function savedAmong_(rows, work) {
  const places = rows.filter(function (row) {
    return row.key === work.key;
  });
  if (places.length === 0) return null;
  const found = places.map(function (place) {
    const row = readRowAt_(work.tab, place.row)[0];
    if (!row || row.key !== work.key) stop_(serverError_(true), 'ROW_MOVED'); // sorted between the two reads
    return row;
  });
  if (found.length === 1) return savedReply_(found[0], work);
  // The owner copied a row to write down another order, and the key went with it.
  const mine = found.filter(function (row) {
    return row.payloadHash === work.hash && work.isSame(row);
  });
  const isOne = mine.every(function (row) {
    return row[work.id] === mine[0][work.id];
  });
  if (mine.length === 0 || !isOne) stop_(badKey_(), 'KEY_TWICE');
  return savedReply_(mine[0], work);
}

function savedReply_(row, work) {
  if (row.payloadHash !== work.hash) stop_(badKey_(), 'KEY_REUSED');
  return work.reply(row);
}

/* ------------------------------ Saving ------------------------------ */

/** Inside the lock: short, and no fetch, mail or Drive. */
function saveNew_(work, run) {
  checkColumns_(work.tab);
  const rows = readRows_(work.tab, [work.id, 'key', 'createdAt'].concat(work.columns));
  const known = savedAmong_(rows, work);
  if (known) return known;
  if (work.lastLook) work.lastLook();

  const day = work.limit + '.day';
  const savedToday = countToday_(rows.filter(work.counts), work.now);
  const rememberFull = function () {
    markDayFull_(day, work.now);
  };
  if (savedToday >= LIMITS_[day].count) {
    soft_(rememberFull);
    stop_(error_('RATE_LIMITED'), work.fullWord);
  }

  const taken = rows
    .map(function (row) {
      return row[work.id];
    })
    .concat(work.alsoTaken ? work.alsoTaken() : []);
  const ref = newRef_(work.prefix, taken, work.now);
  const row = work.row(ref);
  const reply = work.reply(row); // before the write: it reads the secret, and that can fail too
  if (work.addFirst) work.addFirst(row);
  if (!work.isByOwner) run.after.push(function () {
    // A fault right after the write can hide that the row is there. The next try then finds it and sends
    // nothing, so this run looks once more. Not there: findRow_ stops, and there is no email.
    if (run.kind !== 'saved') {
      SpreadsheetApp.flush();
      findRow_(work.tab, work.id, ref, work.action);
    }
    emailOwner_(work, row, run);
  });
  // The key is on this row, so a key that is found means that everything is there.
  addRows_(work.tab, [row]);
  SpreadsheetApp.flush();
  run.kind = 'saved';

  // It is safe now. Nothing below may change the reply.
  const steps = [
    function () {
      if (work.afterSave) work.afterSave(row);
    },
    function () {
      if (work.isByOwner) return;
      take_(work.limit + '.phone', row.phone, 1);
      take_(work.limit + '.all', '', 1);
    },
    function () {
      const until = Date.now() + NUMBERS_.keyCacheHours * 60 * 60 * 1000;
      const hint = { row: work.tab.sheet.getLastRow(), ref: ref }; // only a hint, see findSaved_
      remember_(cacheName_(work.limit + '.key', work.key), JSON.stringify(hint), until);
      if (savedToday + 1 >= LIMITS_[day].count) rememberFull();
    },
  ];
  steps.forEach(function (step) {
    try {
      step();
    } catch (err) {
      run.error = 'AFTER_SAVE';
    }
  });
  return reply;
}
