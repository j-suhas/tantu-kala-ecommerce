/**
 * The weekly backup (LLD-06 section 7, R-58). The script may not copy the Sheet itself (scope
 * spreadsheets.currentonly), so it writes what is in the tabs into an .xlsx file of its own, in a folder of its
 * own in the owner's Drive. Nothing is shared (R-39). The nightly job makes one a week, and "Back up now" at any time.
 *
 * A file starts as "(not checked)". It gets its name after it was read back. Only its age takes a good one away, never the
 * number of newer ones: those can be copies of a damaged Sheet.
 */

var BACKUP_DAYS_ = 7;
var BACKUP_LATE_DAYS_ = 8; // the morning email warns after this
var BACKUP_MOST_DAYS_ = 55; // it goes on this day, inside the 8 weeks of the privacy page
var BACKUP_TYPE_ = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
var NOT_CHECKED_ = ' (not checked)';
/** The price list comes from the site, and a flood of messages in Log could make the file too large. */
var NOT_IN_BACKUP_ = /^(?:Log|PriceList)(?: archive .*)?$/;

function backUpNow() {
  ownerTask_('Back up now', function () {
    keeperOnly_();
    let text;
    let code = 'OK';
    try {
      text = 'The backup is made and checked. It is in your Google Drive, in the folder "' + backupWord_('backups') + '".\n\nRows: ' + makeBackup_() + '.';
    } catch (err) {
      code = 'STOPPED';
      text = 'No backup was made: something went wrong at Google. The earlier ones are still there. Try again in a few minutes. If it comes back, see Backup in the README.';
    }
    soft_(function () {
      appendLogRow_({ time: new Date(), action: 'backup', code: code });
    });
    return text;
  });
}

/** For the nightly job. After a night that failed, the next one tries again. */
function backUpWeekly_() {
  const last = lastBackup_();
  const isDue = last === null || daysSince_(last) >= BACKUP_DAYS_;
  if (isDue) makeBackup_();
  // Only here and never in "Back up now": she chooses that before a repair, when the Sheet can be damaged. Each night,
  // because one made by hand gets too old between two weekly ones.
  if (isDue) soft_(removeOldBackups_);
  else removeOldBackups_();
}

/** Whole days of the calendar in India. */
function daysSince_(time) {
  return (Date.parse(indiaDay_(Date.now())) - Date.parse(indiaDay_(time))) / (24 * 60 * 60 * 1000);
}

/**
 * With drive.file an account sees only the files that the script made for it, and here only its own triggers. So an
 * account without the daily jobs would not see the photos, and would put backups where the nightly job never looks.
 */
function keeperOnly_() {
  const isKeeper = ScriptApp.getProjectTriggers().some(function (trigger) {
    return trigger.getHandlerFunction() === 'nightlyJob';
  });
  if (isKeeper) return;
  say_(
    'Nothing was changed: the daily jobs do not run from this Google account. Use the account that set up the shop: the photos and the backups are in its Drive. ' +
      'Is this that account? Then choose Set up the daily jobs first.',
  );
}

/** Lines for the morning email, or none. */
function backupLines_(now) {
  const last = lastBackup_();
  if (last !== null && now - last <= BACKUP_LATE_DAYS_ * 24 * 60 * 60 * 1000) return [];
  return [last === null ? 'There is none yet' : 'The last one is of ' + indiaDay_(last)];
}

/**
 * What the last backup had, in LAST_BACKUP_ORDERS: { count, before, at, day, parts }. For a week `before` is the higher
 * number from before it fell: the night can copy an emptied tab before she reads the morning email. day: of that backup.
 * parts: how many properties BACKUP_REFS_1, _2, … hold its references. {} when there is none yet.
 */
function backedUpOrders_() {
  const text = PropertiesService.getScriptProperties().getProperty('LAST_BACKUP_ORDERS');
  const kept = soft_(function () {
    return JSON.parse(text || '{}');
  });
  if (!kept || !isWhole_(kept.count, 0)) return {};
  if (!isWhole_(kept.before, 0) || daysSince_(Date.parse(kept.at)) >= 7) delete kept.before;
  return kept;
}

/** { ref: day } of the last backup. One that was gone when it was made is there for two weeks, with the day of the one that has it. */
function backedUpRefs_(last) {
  const props = PropertiesService.getScriptProperties();
  const days = {};
  for (let n = 1; n <= (last.parts || 0); n++) {
    (props.getProperty('BACKUP_REFS_' + n) || '').split(' ').filter(Boolean).forEach(function (entry) {
      const [short, day] = entry.split(':');
      days['TK-' + short] = day || last.day;
    });
  }
  return days;
}

/** References only, never a name or a phone. Those that do not look like one are counted and not kept. */
function noteOrders_(refs, now) {
  const last = backedUpOrders_();
  const highest = Math.max(last.count || 0, last.before || 0);
  const next = { count: refs.length, day: indiaDay_(now) };
  if (refs.length < highest) Object.assign(next, { before: highest, at: last.before === highest ? last.at : now.toISOString() });

  const gone = goneOrders_(last, refs).filter(function (order) {
    return daysSince_(Date.parse(order.day)) < REFS_DAYS_;
  });
  const entries = gone
    .map(function (order) {
      return order.ref.slice(3) + ':' + order.day;
    })
    .concat(
      refs
        .filter(function (ref) {
          return matches_('orderRef', String(ref));
        })
        .reverse() // with too many of them, the newest are kept
        .map(function (ref) {
          return ref.slice(3);
        }),
    );
  const parts = [''];
  entries.forEach(function (entry) {
    if (parts[parts.length - 1].length + entry.length >= REFS_PART_) parts.push('');
    parts[parts.length - 1] += entry + ' ';
  });
  const all = {};
  parts.slice(0, REFS_PARTS_).forEach(function (part, i) {
    all['BACKUP_REFS_' + (i + 1)] = part.trim();
  });
  next.parts = Object.keys(all).length;
  all.LAST_BACKUP_ORDERS = JSON.stringify(next);
  PropertiesService.getScriptProperties().setProperties(all);
}

/** [{ ref, day }] of the orders that a backup has and the Sheet has not. */
function goneOrders_(last, refs) {
  const here = {};
  refs.forEach(function (ref) {
    here[ref] = true;
  });
  const days = backedUpRefs_(last);
  return Object.keys(days)
    .filter(function (ref) {
      return !own_(here, ref);
    })
    .map(function (ref) {
      return { ref: ref, day: days[ref] };
    });
}

/** Lines for the morning email when orders are gone. The archive tabs count too: moving there loses nothing. */
function fewerOrdersLines_() {
  const last = backedUpOrders_();
  const before = Math.max(last.count || 0, last.before || 0);
  const refs = SpreadsheetApp.getActiveSpreadsheet()
    .getSheets()
    .reduce(function (all, sheet) {
      const rows = sheet.getLastRow();
      if (!ORDER_TABS_.test(sheet.getName()) || rows < 2) return all;
      return all.concat(orderRefs_(sheet.getRange(1, 1, rows, 1).getValues()));
    }, []);
  const byDay = {};
  goneOrders_(last, refs).forEach(function (order) {
    byDay[order.day] = (own_(byDay, order.day) || []).concat(order.ref);
  });
  const lines = Object.keys(byDay).sort().map(function (day) {
    const gone = byDay[day].sort();
    return 'In the backup of ' + day + ' and gone now: ' + gone.slice(0, 10).join(', ') + (gone.length > 10 ? ' and ' + (gone.length - 10) + ' more' : '');
  });
  return (refs.length < before ? [refs.length + ' now, ' + before + ' before'] : []).concat(lines);
}

var ORDER_TABS_ = /^Orders(?: archive .*)?$/;
var REFS_DAYS_ = 14;
var REFS_PART_ = 8000; // Google allows 9 KB for one property, and 500 KB for all
var REFS_PARTS_ = 40; // about 28,000 orders

/** Column A below the first row, without the empty cells. */
function orderRefs_(rows) {
  return rows
    .slice(1)
    .map(function (row) {
      return row[0];
    })
    .filter(function (ref) {
      return ref !== '';
    });
}

/** When the last good one was made, or null. A time that cannot be right counts as none. */
function lastBackup_() {
  const at = Date.parse(PropertiesService.getScriptProperties().getProperty('LAST_BACKUP') || '');
  return at <= Date.now() ? at : null;
}

/* ------------------------------ Making one ------------------------------ */

/** Gives the number of rows of each tab as text. Whatever goes wrong, the earlier ones stay. */
function makeBackup_() {
  const now = new Date();
  const tabs = tabsToKeep_();
  const zip = Utilities.zip(xlsxFiles_(tabs), 'backup');
  checkRows_(zip, tabs);
  const name = backupWord_('backup') + ' ' + Utilities.formatDate(now, 'Asia/Kolkata', 'yyyy-MM-dd HHmm');
  const item = { name: name + NOT_CHECKED_ + '.xlsx', mimeType: BACKUP_TYPE_, parents: [backupFolder_()] };
  const id = Drive.Files.create(item, zip.setContentType(BACKUP_TYPE_), { ignoreDefaultVisibility: true }).id;
  try {
    // checkRows_ read these very bytes. When Drive holds the same ones, the file there is good.
    if (Drive.Files.get(id, { fields: 'md5Checksum' }).md5Checksum !== md5_(zip.getBytes())) throw new Error('other bytes');
    Drive.Files.update({ name: name + '.xlsx' }, id);
  } catch (err) {
    removeFile_(id);
    throw err;
  }
  // It is safe now. After a fault below, the next night makes another one.
  soft_(function () {
    PropertiesService.getScriptProperties().setProperty('LAST_BACKUP', now.toISOString());
  });
  soft_(function () {
    const orders = tabs.filter(function (tab) {
      return ORDER_TABS_.test(tab.name);
    });
    noteOrders_(
      orders.reduce(function (all, tab) {
        return all.concat(orderRefs_(tab.rows));
      }, []),
      now,
    );
  });
  return tabs
    .map(function (tab) {
      return tab.name + ' ' + Math.max(0, tab.rows.length - 1);
    })
    .join(', ');
}

/** "Tantu Kala backup", and on the test copy "Tantu Kala backup (test)". */
function backupWord_(word) {
  return 'Tantu Kala ' + word + (isTestCopy_() ? ' (test)' : '');
}

function backupFolder_() {
  const item = { name: backupWord_('backups'), mimeType: FOLDER_TYPE_ };
  return findItem_(item) || Drive.Files.create(item, null, { ignoreDefaultVisibility: true }).id;
}

/**
 * Every tab but two, as { name, rows }. Without the lock, so no customer waits. Orders comes first: the pieces of an
 * order are saved before its row, so each order in the copy has its pieces.
 */
function tabsToKeep_() {
  SpreadsheetApp.flush();
  const sheets = SpreadsheetApp.getActiveSpreadsheet().getSheets();
  return sheets
    .filter(function (sheet) {
      return !NOT_IN_BACKUP_.test(sheet.getName());
    })
    .sort(function (a, b) {
      return (b.getName() === 'Orders') - (a.getName() === 'Orders');
    })
    .map(function (sheet) {
      return { name: sheet.getName(), rows: allCells_(sheet) };
    });
}

/** All cells that hold something, with the first row. */
function allCells_(sheet) {
  const [rows, columns] = [sheet.getLastRow(), sheet.getLastColumn()];
  return rows < 1 || columns < 1 ? [] : sheet.getRange(1, 1, rows, columns).getValues();
}

function md5_(bytes) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, bytes)
    .map(function (b) {
      return ((b & 255) + 256).toString(16).slice(1);
    })
    .join('');
}

/** Opens the zip again and counts the rows of each tab. */
function checkRows_(zip, tabs) {
  const texts = {};
  Utilities.unzip(zip).forEach(function (file) {
    texts[file.getName()] = file;
  });
  tabs.forEach(function (tab, i) {
    const file = own_(texts, sheetPath_(i));
    const count = file ? file.getDataAsString().split('<row ').length - 1 : -1;
    if (count !== tab.rows.length) throw new Error('rows are missing');
  });
}

/* ------------------------------ Removing old ones ------------------------------ */

/**
 * Removes what is too old, when there is a good one that is not. Only files with exactly the name that this copy of the
 * script gives, in any folder. For good and not in the bin: a customer who was erased may not live on there.
 */
function removeOldBackups_() {
  const q = "mimeType = '" + BACKUP_TYPE_ + "' and 'me' in owners and trashed = false";
  const files = Drive.Files.list({ q: q, orderBy: 'createdTime', pageSize: 100, fields: 'files(id,name)' }).files || [];
  const backups = files
    .map(function (file) {
      return Object.assign({ id: file.id }, readBackupName_(file.name));
    })
    .filter(function (file) {
      return file.at;
    });
  const isOld = function (file) {
    return daysSince_(file.at) >= BACKUP_MOST_DAYS_;
  };
  const hasGood = backups.some(function (file) {
    return !file.isUnchecked && !isOld(file);
  });
  backups
    .filter(function (file) {
      // Before a day is over, another run can be at work on it.
      return file.isUnchecked ? Date.now() - file.at > 24 * 60 * 60 * 1000 : hasGood && isOld(file);
    })
    .forEach(function (file) {
      removeFile_(file.id);
    });
}

/** { at, isUnchecked }, or null for any other name. */
function readBackupName_(name) {
  const start = backupWord_('backup') + ' ';
  const rest = /^(\d{4}-\d\d-\d\d) (\d\d)(\d\d)( \(not checked\))?\.xlsx$/.exec(String(name).slice(start.length));
  if (String(name).indexOf(start) !== 0 || !rest) return null;
  return { at: Date.parse(rest[1] + 'T' + rest[2] + ':' + rest[3] + ':00+05:30'), isUnchecked: rest[4] !== undefined };
}

/* ------------------------------ The file ------------------------------ */

function sheetPath_(i) {
  return 'xl/worksheets/sheet' + (i + 1) + '.xml';
}

/** The parts of an .xlsx file. Numbers, times and yes or no keep their kind, so that rows can go back as they were. */
function xlsxFiles_(tabs) {
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const packed = 'http://schemas.openxmlformats.org/package/2006/';
  const kind = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const part = function (name, text) {
    return Utilities.newBlob(xml + text, 'text/xml', name);
  };
  const each = function (line) {
    return tabs.map(line).join('');
  };
  const names = tabNames_(tabs);
  const link = function (id, type, target) {
    return '<Relationship Id="' + id + '" Type="' + office + '/' + type + '" Target="' + target + '"/>';
  };
  const parts = [
    part(
      '[Content_Types].xml',
      '<Types xmlns="' + packed + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + kind + 'sheet.main+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="' + kind + 'styles+xml"/>' +
        each(function (tab, i) {
          return '<Override PartName="/' + sheetPath_(i) + '" ContentType="' + kind + 'worksheet+xml"/>';
        }) + '</Types>',
    ),
    part('_rels/.rels', '<Relationships xmlns="' + packed + 'relationships">' + link('rId1', 'officeDocument', 'xl/workbook.xml') + '</Relationships>'),
    part(
      'xl/workbook.xml',
      '<workbook xmlns="' + main + '" xmlns:r="' + office + '"><sheets>' +
        each(function (tab, i) {
          return '<sheet name="' + xmlText_(names[i]) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>';
        }) + '</sheets></workbook>',
    ),
    part(
      'xl/_rels/workbook.xml.rels',
      '<Relationships xmlns="' + packed + 'relationships">' +
        each(function (tab, i) {
          return link('rId' + (i + 1), 'worksheet', 'worksheets/sheet' + (i + 1) + '.xml');
        }) + link('rId' + (tabs.length + 1), 'styles', 'styles.xml') + '</Relationships>',
    ),
    // Style 1 is a time.
    part(
      'xl/styles.xml',
      '<styleSheet xmlns="' + main + '"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd\\ hh:mm:ss"/></numFmts>' +
        '<fonts count="1"><font><sz val="10"/><name val="Arial"/></font></fonts>' +
        '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
        '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>',
    ),
  ];
  return parts.concat(
    tabs.map(function (tab, i) {
      return part(sheetPath_(i), '<worksheet xmlns="' + main + '"><sheetData>' + tab.rows.map(rowXml_).join('') + '</sheetData></worksheet>');
    }),
  );
}

function rowXml_(row, i) {
  const cells = row.map(function (value, k) {
    return value === '' ? '' : cellXml_(value, columnLetters_(k + 1) + (i + 1));
  });
  return '<row r="' + (i + 1) + '">' + cells.join('') + '</row>';
}

function cellXml_(value, place) {
  const start = '<c r="' + place + '"';
  if (typeof value === 'number') return start + '><v>' + value + '</v></c>';
  if (typeof value === 'boolean') return start + ' t="b"><v>' + (value ? 1 : 0) + '</v></c>';
  // A time is the number of days since 30 December 1899, in the time of the Sheet: India.
  const days = isDate_(value) ? (value.getTime() + 5.5 * 60 * 60 * 1000) / (24 * 60 * 60 * 1000) + 25569 : -1;
  if (days >= 0) return start + ' s="1"><v>' + days + '</v></c>';
  return start + ' t="inlineStr"><is><t xml:space="preserve">' + xmlText_(isDate_(value) ? value.toISOString() : String(value)) + '</t></is></c>';
}

/** A, B, … Z, AA, … for 1, 2, … */
function columnLetters_(n) {
  let letters = '';
  for (let rest = n; rest > 0; rest = Math.floor((rest - 1) / 26)) letters = String.fromCharCode(65 + ((rest - 1) % 26)) + letters;
  return letters;
}

/** Signs that XML does not allow go: one of them would make the whole file unreadable. _x0041_ would be read as A. */
function xmlText_(text) {
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '')
    .replace(/_(?=x[0-9A-Fa-f]{4}_)/g, '_x005F_')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\r/g, '&#13;');
}

/** The file allows 31 signs for the name of a tab, not all of them, and none twice. */
function tabNames_(tabs) {
  const taken = {};
  return tabs.map(function (tab) {
    const whole = tab.name.replace(/[[\]:*?/\\]/g, '-').replace(/^'|'$/g, '-');
    let name = whole.slice(0, 31).replace(/'$/, '-');
    for (let n = 2; own_(taken, name.toLowerCase()); n++) name = whole.slice(0, 26) + ' (' + n + ')';
    taken[name.toLowerCase()] = true;
    return name;
  });
}
