/**
 * order.claimPaid, the customer's "I've paid" (LLD-06 sections 2 to 4). It is a word, not a payment: the
 * only new status it can give is Payment claimed, never Paid (R-06). It sends no email.
 */

function claimPaid_(message, run) {
  const given = readLookup_(message, 'order.claimPaid');
  // The token first. Until it is right the Sheet stays closed, so no reply shows which references exist.
  if (!sameText_(token_('claim', given.ref, ''), given.claimToken)) {
    const isPast = take_('token.wrong', 'order.claimPaid', 1) === 0;
    stop_(isPast ? error_('RATE_LIMITED') : notFound_('order.claimPaid'), 'TOKEN');
  }
  const tab = openTab_('Orders');
  const seen = findOrder_(tab, given.ref, 'order.claimPaid');
  if (!claimCells_(seen, new Date())) return ok_({ status: seen.status });

  let status = null;
  let fault = null;
  try {
    status = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
      return saveClaim_(tab, given.ref, run);
    });
    if (!status) stop_(serverError_(true), 'LOCK');
  } catch (err) {
    if (err && err.reply) throw err;
    fault = err;
  }
  // The reply is what stands in the Sheet now. A fault can come after the write: then the claim is there
  // all the same. And the owner can have sorted, or deleted the row, while it was written: then another
  // row got it.
  let isMoved = true;
  try {
    SpreadsheetApp.flush();
    const row = findOrder_(tab, given.ref, 'order.claimPaid');
    if (!claimCells_(row, new Date())) return ok_({ status: row.status });
  } catch (err) {
    isMoved = Boolean(err && err.reply); // a refusal: the order is not as it was. Else only this look failed
  }
  if (fault) throw fault;
  if (isMoved) stop_(serverError_(true), 'CLAIM_MOVED');
  return ok_({ status: status });
}

/** Inside the lock. The owner can have sorted or changed the tab since the first read, so look again. */
function saveClaim_(tab, ref, run) {
  checkColumns_(tab);
  const row = findOrder_(tab, ref, 'order.claimPaid');
  // The time of the write, not of the message: a job can have closed the order while this one waited.
  const cells = claimCells_(row, new Date());
  if (!cells) return row.status;
  setCells_(tab, row.row, cells);
  run.kind = 'saved';
  SpreadsheetApp.flush();
  return cells.status || row.status;
}

/** What a claim changes on this row, or null for nothing. */
function claimCells_(row, now) {
  if (STATUSES_.Orders.indexOf(row.status) === -1) stop_(serverError_(false), 'BAD_ROW');
  if (row.status === 'Placed') return { status: 'Payment claimed', statusAt: now, claimedAt: now };
  if (row.status !== 'Expired' && row.status !== 'Cancelled') return null;
  // Closed, but this customer may have paid: the time puts the order in the digest.
  if (!isDate_(row.claimedAt)) return { claimedAt: now };
  // A statusAt still to come, typed by hand, would make every repeat write again.
  const isNewer = isDate_(row.statusAt) && row.claimedAt < row.statusAt && row.statusAt <= now;
  return isNewer ? { claimedAt: now } : null;
}
