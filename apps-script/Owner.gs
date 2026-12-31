/**
 * What the owner's menu items share: which order is meant, the dialogs, and one safe change of one order.
 * Google's own plain dialogs only, never a page of ours: text of a customer cannot run in them (R-33).
 */

/** Statuses of an order that is paid for. */
var PAID_STATUSES_ = ['Paid', 'In making', 'Shipped', 'Delivered'];

/** The names of stop_, in words for the owner. All of them stop before anything is written. */
var FAULT_WORDS_ = {
  NO_ORDER: 'There is no order with this reference in Orders.',
  REF_TWICE: 'This reference is in two rows of Orders. Give the copy another ref first.',
  ROW_MOVED: 'The tab was sorted at that moment. Try again.',
  SETUP: 'A tab is missing, or its first row was changed. Undo that change first, see SETUP in the README.',
  LOCK: 'The Sheet is busy. Try again in a minute.',
};

/** Ends a menu item with a text for the owner. */
function say_(text) {
  throw { tell: text };
}

/** Runs a menu item. Whatever stops it, the owner gets one text that says what stands in the Sheet. */
function ownerTask_(title, work) {
  const ui = SpreadsheetApp.getUi();
  let text;
  try {
    text = work(ui);
  } catch (err) {
    const known = err && err.reply ? own_(FAULT_WORDS_, err.name) : null;
    text = (err && err.tell) || 'Nothing was changed. ' + (known || 'Something went wrong at Google. Try again in a minute.');
  }
  if (text) ui.alert(title, text, ui.ButtonSet.OK);
}

/** What the owner typed, or null when she closed the window. */
function ask_(ui, title, text) {
  const answer = ui.prompt(title, text, ui.ButtonSet.OK_CANCEL);
  return answer.getSelectedButton() === ui.Button.OK ? answer.getResponseText().trim() : null;
}

/** The order in the one row that is selected in Orders, else the one whose reference she types. Or null. */
function chosenOrder_(ui, title) {
  const tab = openTab_('Orders');
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const range = sheet.getName() === 'Orders' ? sheet.getActiveRange() : null;
  const row = range && range.getNumRows() === 1 ? readRowAt_(tab, range.getRow())[0] : null;
  if (row && row.ref !== '') return findOrder_(tab, row.ref, '');
  const typed = ask_(ui, title, 'No order is selected. Type its reference, for example TK-260101-AAAA.');
  return typed === null ? null : findOrder_(tab, plainDigits_(typed).toUpperCase(), '');
}

/** Text of a customer for a window: many spaces in a row could push the next words out of sight. */
function oneLine_(text) {
  return clean_(text, 'line').replace(/\s+/g, ' ');
}

/** Reference, customer and total, at the top of each dialog. */
function orderWords_(row) {
  const name = oneLine_(String(row.name)).slice(0, 60);
  return ['Order: ' + row.ref, 'Customer: ' + (name || 'no name'), 'Total: \u20b9' + row.total, 'Status: ' + row.status].join('\n');
}

/** The custom form asks for no address, and a quote can be paid without one. '' when there is one, or the parcel is gone. */
function noAddress_(row) {
  if (String(row.address).trim() !== '' || row.status === 'Shipped' || row.status === 'Delivered') return '';
  return '\n\nThere is no address in this row. Ask the customer, and type address and pincode there. Does the customer take it along? Then type that in "address".';
}

/** Is the total the sum of its parts (R-08)? */
function addsUp_(row) {
  const parts = [row.itemsSubtotal, row.discount, row.delivery, row.wrapFee, row.total];
  const isGood = parts.every(function (amount) {
    return isWhole_(amount, 0);
  });
  return isGood && row.itemsSubtotal - row.discount + row.delivery + row.wrapFee === row.total;
}

/**
 * Changes cells of one order, side by side, in one write, and gives the row as it then stands.
 * decide(row, tab) runs inside the lock on the row as it is now: it gives the cells, or stops with say_.
 * The lock does not hold back the owner's hand, so the row is read once more after the write.
 */
function changeOrder_(ref, decide) {
  const tab = openTab_('Orders');
  let cells = null;
  try {
    const done = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
      checkColumns_(tab);
      const row = findOrder_(tab, ref, '');
      const wanted = decide(row, tab);
      cells = wanted; // from here on something may have been written
      setCells_(tab, row.row, wanted);
      SpreadsheetApp.flush();
      return true;
    });
    if (!done) stop_(serverError_(true), 'LOCK');
  } catch (err) {
    if (!cells) throw err;
  }
  let row = null;
  try {
    SpreadsheetApp.flush();
    row = findOrder_(tab, ref, '');
  } catch (err) {
    // The order is gone: then another row may have been written. Any other error: only this look failed.
    if (!err || err.name !== 'NO_ORDER') {
      say_('It could not be seen whether ' + ref + ' was saved. Look at its row, and choose the same menu item once more.');
    }
  }
  if (row && holds_(row, cells)) return row;
  return say_(
    ref + ' was not changed. If the tab was sorted or a row deleted at that moment, another order may have got it. ' +
      'Look in File, Version history, and put back these cells of that order: ' + Object.keys(cells).join(', ') + '. Then try again.',
  );
}

/** Does the row have these values? Times may differ by less than a second: a cell keeps them as a fraction. */
function holds_(row, cells) {
  return Object.keys(cells).every(function (column) {
    const [is, wanted] = [row[column], cells[column]];
    if (isDate_(is) && isDate_(wanted)) return Math.abs(is - wanted) < 1000;
    return is === wanted;
  });
}

/** The cells from the first to the last column, with what is in them now and these changes. For one write. */
function cellsBetween_(row, first, last, changes) {
  const out = {};
  TABS_.Orders.slice(columnIndex_('Orders', first), columnIndex_('Orders', last) + 1).forEach(function (column) {
    const change = own_(changes, column);
    out[column] = change === undefined ? row[column] : change;
  });
  return out;
}
