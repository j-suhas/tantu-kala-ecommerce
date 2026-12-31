/**
 * A status changed by hand in Orders (LLD-06 section 6). Expiry, reminders and late claims look at statusAt,
 * so it has to move with the status. Google starts onEdit for the owner's hand only, not for the script.
 */

/** The time that belongs to a status. It is filled in once: a time that is there stays. */
var STATUS_TIMES_ = { Paid: 'paidAt', Shipped: 'shippedAt', Delivered: 'deliveredAt' };

function onEdit(e) {
  if (!e || !e.range) return;
  const isDone = soft_(function () {
    return noteEdit_(e);
  }, false);
  if (isDone) return;
  soft_(function () {
    tell_('The time of this status could not be noted. Choose another status, then the right one again.');
  });
}

/** Gives false when a time had to be written and was not. */
function noteEdit_(e) {
  const range = e.range;
  const sheet = range.getSheet();
  const covers = function (column) {
    const place = columnIndex_('Orders', column) + 1;
    return range.getColumn() <= place && place < range.getColumn() + range.getNumColumns();
  };
  // With statusAt in the pasted block, the owner puts back old values: they count.
  if (sheet.getName() !== 'Orders' || !covers('status') || covers('statusAt')) return true;
  const isOneCell = range.getNumRows() === 1 && range.getNumColumns() === 1;
  // The same status chosen again changes nothing. A cell that is pasted or emptied comes without a value.
  const typed = isOneCell && e.value !== undefined ? e.value : null;
  if (typed !== null && typed === e.oldValue) return true;
  if (!hasRightColumns_(sheet, 'Orders')) return true;
  const tab = { name: 'Orders', sheet: sheet };
  const done = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
    checkColumns_(tab);
    noteTimes_(tab, Math.max(2, range.getRow()), range.getRow() + range.getNumRows() - 1, typed);
    return true;
  });
  return done === true;
}

/** Inside the lock. `typed`: what one cell got. Another value there now means that the row has moved. */
function noteTimes_(tab, from, to, typed) {
  const rows = readRows_(tab, ['ref', 'status', 'statusAt', 'paidAt', 'shippedAt', 'deliveredAt']).filter(function (row) {
    return row.row >= from && row.row <= to;
  });
  const now = new Date();
  const changed = rows.map(function (row) {
    const isMine = row.ref !== '' && STATUSES_.Orders.indexOf(row.status) !== -1;
    if (!isMine || (typed !== null && row.status !== typed)) return false;
    // A change of many rows leaves out those that a filter hides. With a new time a late claim in one would look settled.
    return rows.length === 1 || !tab.sheet.isRowHiddenByFilter(row.row);
  });
  // Only columns that change are written: she may be typing in the next cell already.
  ['statusAt', 'paidAt', 'shippedAt', 'deliveredAt'].forEach(function (column) {
    const isNew = function (row, i) {
      return changed[i] && (column === 'statusAt' || (own_(STATUS_TIMES_, row.status) === column && row[column] === ''));
    };
    if (!rows.some(isNew)) return;
    const values = rows.map(function (row, i) {
      return isNew(row, i) ? now : row[column];
    });
    setColumn_(tab, rows[0].row, column, values);
  });
}
