/**
 * "Restore settings" (LLD-07 section 5, P-5): puts the settings of an earlier publish back in the Settings tab,
 * through the same check as everything else (R-48). It writes only the eight published settings, never a UPI ID
 * (P-3), and it does not publish: that is her next step.
 */

var RESTORE_MOST_ = 9;

function restoreSettings() {
  publishTask_('Restore settings', 'publish.restore', NOTHING_CHANGED_, restore_);
}

function restore_(ui) {
  const log = openPublishLog_(false);
  const rows = log ? restorable_(publishRows_(log)) : [];
  if (rows.length === 0) endWith_('NEVER', NOTHING_CHANGED_ + 'Nothing was published from this Sheet yet, so there are no earlier settings.');
  const tab = openTab_('Settings');
  const row = askWhich_(ui, rows, settingsInTab_().settings);
  if (!row) return null;
  const wanted = allowedSnapshot_(row);

  const before = settingCells_(tab);
  checkNotTwice_(before);
  const old = settingsInTab_().settings;
  const day = dayAndTime_(row.time);
  if (toRestore_(before, wanted).length === 0) {
    endWith_('SAME', NOTHING_CHANGED_ + 'Settings is already as it was published on ' + day + '. If the site shows something else, choose Publish.');
  }
  const question = 'Put back the settings of ' + day + '?\n\n' + changeLines_(wanted, old).join('\n') + '\n\nThis does not publish. Choose Publish after it.';
  if (!saysYes_(ui, 'Restore settings', question)) return null;

  writeBack_(tab, before, wanted);
  const left = soft_(function () {
    return settingsInTab_().problems;
  }, []);
  return {
    word: 'RESTORED',
    text:
      'Settings is again as it was published on ' + day + '. The site has not changed yet: choose Publish now.' +
      (left.length > 0 ? '\n\nFirst correct what Restore does not touch:\n\n- ' + left.slice(0, 5).join('\n\n- ') : ''),
  };
}

/** What may have been on the site, newest first. */
function restorable_(rows) {
  return rows
    .filter(function (row) {
      return row.result !== RESULTS_.notSent && isDate_(row.time);
    })
    .sort(function (a, b) {
      return b.time - a.time;
    })
    .slice(0, RESTORE_MOST_);
}

function askWhich_(ui, rows, now) {
  const lines = rows.map(function (row, i) {
    const snapshot = snapshotOf_(row);
    const names = changedKeys_(snapshot, now).map(function (key) {
      return SETTING_WORDS_[key];
    });
    const words = !snapshot ? 'cannot be read' : names.length === 0 ? 'the same as Settings now' : 'other than now: ' + names.join(', ');
    return i + 1 + '  ' + dayAndTime_(row.time) + ', ' + words;
  });
  let problem = '';
  for (;;) {
    const answer = ui.prompt('Restore settings', problem + 'Which publish? Type its number.\n\n' + lines.join('\n'), ui.ButtonSet.OK_CANCEL);
    if (answer.getSelectedButton() !== ui.Button.OK) return null;
    const typed = answer.getResponseText().trim();
    if (/^[1-9]$/.test(typed) && Number(typed) <= rows.length) return rows[Number(typed) - 1];
    problem = 'Type a number from 1 to ' + rows.length + '.\n\n';
  }
}

/** The settings of this publish, or a stop: a snapshot is a cell, and anybody with the Sheet can change it. */
function allowedSnapshot_(row) {
  const start = NOTHING_CHANGED_ + 'The snapshot of ' + dayAndTime_(row.time) + ' ';
  const step = ' Choose another one, or correct Settings by hand.';
  const snapshot = snapshotOf_(row);
  if (!snapshot) endWith_('BAD_SNAPSHOT', start + 'cannot be read.' + step);
  const problems = settingsProblems_(snapshot);
  const all = problems.length > 0 ? problems : personalLabels_(snapshot);
  if (all.length > 0) {
    const lines = all.slice(0, 5).map(function (problem) {
      return '- ' + problem.at + ': ' + problem.text;
    });
    endWith_('BAD_SNAPSHOT', start + 'is not allowed on the site:\n\n' + lines.join('\n') + '\n\n' + step.trim());
  }
  return snapshot;
}

/* ------------------------------ The cells ------------------------------ */

/** Every row of the tab that has a name or a value: { row, key, value }. */
function settingCells_(tab) {
  return readRows_(tab, ['key', 'value']).filter(function (cell) {
    return cell.key !== '' || cell.value !== '';
  });
}

function checkNotTwice_(cells) {
  settingKeys_().forEach(function (key) {
    const found = settingRows_(cells, key);
    if (found.length < 2) return;
    const numbers = found.map(function (cell) {
      return cell.row;
    });
    endWith_('TWICE', NOTHING_CHANGED_ + key + ' is in rows ' + numbers.join(' and ') + ' of Settings. Delete one of them, then choose Restore again.');
  });
}

/** Does this cell hold this value? A list is text in its cell, and spaces in it do not matter. */
function holdsSetting_(value, wanted) {
  if (!Array.isArray(wanted)) return value === wanted;
  const list = listInCell_(value);
  return Array.isArray(list) && sortedJson_(list) === sortedJson_(wanted);
}

/** The names whose row is missing or holds something else. */
function toRestore_(cells, wanted) {
  return settingKeys_().filter(function (key) {
    const found = settingRows_(cells, key);
    return found.length !== 1 || !holdsSetting_(found[0].value, settingAt_(wanted, key));
  });
}

/** The cells without their places, to see whether anything changed: the owner may sort. */
function contentOf_(cells) {
  return cells
    .map(function (cell) {
      return JSON.stringify([cell.key, cell.value]);
    })
    .sort()
    .join('\n');
}

/**
 * Writes what differs, one row after the other. Each row is looked up by its name right before its write,
 * because the lock does not hold back the owner's hand. Then the whole tab is read once more: only what
 * stands there counts.
 */
function writeBack_(tab, before, wanted) {
  let hasWritten = false;
  try {
    const done = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
      checkColumns_(tab);
      if (contentOf_(settingCells_(tab)) !== contentOf_(before)) {
        endWith_('CHANGED', NOTHING_CHANGED_ + 'Settings changed while the window was open. Choose Restore again.');
      }
      toRestore_(before, wanted).forEach(function (key) {
        const value = settingAt_(wanted, key);
        const cell = Array.isArray(value) ? JSON.stringify(value) : value;
        const found = settingRows_(settingCells_(tab), key);
        hasWritten = true; // from here on something may have been written
        if (found.length === 0) addRows_(tab, [{ key: key, value: cell }]);
        else if (found.length === 1) setCells_(tab, found[0].row, { value: cell });
        SpreadsheetApp.flush();
      });
      return true;
    });
    if (!done) stop_(serverError_(true), 'LOCK');
  } catch (err) {
    if (!hasWritten) throw err;
  }
  checkWritten_(tab, before, wanted);
}

/** Stops with the truth when the tab does not hold what was wanted, or when another row changed. */
function checkWritten_(tab, before, wanted) {
  const now = soft_(function () {
    SpreadsheetApp.flush();
    return settingCells_(tab);
  }, null);
  if (!now) endWith_('NOT_SEEN', 'It could not be seen whether Settings was changed. The site has not changed. Choose Restore again.');
  const missing = toRestore_(now, wanted).map(function (key) {
    return SETTING_WORDS_[key];
  });
  const others = function (cells) {
    return cells.filter(function (cell) {
      return settingKeys_().indexOf(cell.key) === -1;
    });
  };
  const rest = contentOf_(others(now)).split('\n');
  const hurt = others(before)
    .filter(function (cell) {
      return rest.indexOf(contentOf_([cell])) === -1;
    })
    .map(function (cell) {
      return isCouriersRow_(cell.key) ? 'couriers' : shownName_(String(cell.key));
    });
  if (missing.length === 0 && hurt.length === 0) return;
  const lines = ['Not all of it is right yet. The site has not changed.'];
  if (hurt.length > 0) {
    lines.push('The tab was sorted at that moment, and the value of this row may be overwritten: ' + hurt.join(', ') + '. Its old value is in File, Version history. Put it back by hand.');
  }
  if (missing.length > 0) {
    lines.push('Not put back yet: ' + missing.join(', ') + '. If a number there already looks right, choose Format, Number, Automatic for its cell.');
  }
  lines.push('Then choose Restore again.');
  endWith_('NOT_ALL', lines.join('\n\n'));
}
