/**
 * request.uploadPhoto: one photo of a request (or of a review) goes to the owner's Drive (LLD-06 section 3, ADR-003).
 * First its row in Uploads, with an empty fileId: that uses up the token and counts for the day. Then the file, then
 * its ID in the row. So a row without a fileId is a photo that did not arrive, and the same photo again finishes it.
 *
 * The script may use only files that it made itself (scope drive.file). Every folder and file here is its own,
 * and nothing is ever shared (R-39).
 */

var PHOTO_BYTES_ = 409600; // 400 KB after decoding, LLD-05 section 4a
var FOLDER_TYPE_ = 'application/vnd.google-apps.folder';

function uploadPhoto_(message, run) {
  const action = 'request.uploadPhoto';
  const given = readFields_(message.payload, action);
  const id = given.requestId;
  checkToken_(action, token_('upload', id, given.index), given.uploadToken);

  const tab = openTab_(id.indexOf('RV-') === 0 ? 'Reviews' : 'Requests');
  const uploads = openTab_('Uploads');
  const row = findRow_(tab, 'id', id, action);
  const isOpen = isDate_(row.createdAt) && run.startedAt - row.createdAt < NUMBERS_.uploadTokenHours * 60 * 60 * 1000;
  if (!isOpen || !isWhole_(row.photoCount, 1) || given.index >= row.photoCount) stop_(notFound_(action), 'TOKEN_OLD');

  const photo = readPhoto_(given.base64);
  const work = { action: action, id: id, index: given.index, photo: photo, tab: tab, uploads: uploads, now: new Date(run.startedAt) };
  if (reservePhoto_(work) === 'begun') finishPhoto_(work, row.photosFolderUrl, run);
  return ok_({ ok: true });
}

/* ------------------------------ The picture ------------------------------ */

/** { bytes, type, ending, hash }. What the message calls it does not count: only its bytes do (R-37). */
function readPhoto_(text) {
  const bytes = soft_(function () {
    return Utilities.base64Decode(text);
  }, []);
  const kinds = [
    { type: 'image/jpeg', ending: '.jpg', end: jpegEnd_(bytes) },
    { type: 'image/png', ending: '.png', end: pngEnd_(bytes) },
  ];
  const kind = kinds.filter(function (k) {
    return k.end > 0;
  })[0];
  if (!kind || bytes.length > PHOTO_BYTES_) stop_(error_('INVALID_FIELD', { field: 'base64' }), 'PHOTO');
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes);
  return {
    bytes: bytes.slice(0, kind.end), // whatever hangs behind the picture is not kept
    type: kind.type,
    ending: kind.ending,
    hash: Utilities.base64EncodeWebSafe(digest).replace(/=+$/, ''),
  };
}

/** Do the bytes from `at` on say this? Google gives bytes as -128 to 127. */
function hasBytes_(bytes, at, wanted) {
  return wanted.every(function (b, i) {
    return at + i < bytes.length && (bytes[at + i] & 255) === b;
  });
}

/**
 * Where the JPEG ends, or 0 when it is none or holds more than the picture. Allowed beside the picture are JFIF (E0),
 * a colour profile (E2) and Adobe's colour note (EE). EXIF and XMP (E1), IPTC (ED), comments (FE) and the rest can
 * hold a place or a name. The site takes them out before it sends (R-40), so a photo with them did not come from there.
 */
function jpegEnd_(bytes) {
  if (!hasBytes_(bytes, 0, [0xff, 0xd8, 0xff])) return 0;
  let at = 2;
  while (at + 1 < bytes.length) {
    if ((bytes[at] & 255) !== 0xff) return 0;
    const marker = bytes[at + 1] & 255;
    if (marker === 0xff) {
      at++; // a byte that only fills
      continue;
    }
    if (marker === 0xd9) return at + 2;
    const isPicture = marker >= 0xc0 && marker <= 0xdf && !(marker >= 0xd0 && marker <= 0xd8);
    const isProfile = marker === 0xe2 && hasBytes_(bytes, at + 4, [0x49, 0x43, 0x43, 0x5f]); // "ICC_"
    if (!isPicture && !isProfile && marker !== 0xe0 && marker !== 0xee) return 0;
    if (at + 3 >= bytes.length) break;
    const size = ((bytes[at + 2] & 255) << 8) | (bytes[at + 3] & 255);
    if (size < 2) return 0;
    at += 2 + size;
    if (marker !== 0xda) continue;
    // The picture itself, up to the next marker. FF 00 and FF D0 to FF D7 belong to it.
    while (at + 1 < bytes.length) {
      const next = bytes[at + 1] & 255;
      if ((bytes[at] & 255) === 0xff && next !== 0 && !(next >= 0xd0 && next <= 0xd7)) break;
      at++;
    }
  }
  return bytes.length; // it breaks off: a bad picture, but nothing else
}

/** The same for a PNG: only the parts that make the picture. Text, EXIF and time are refused. */
function pngEnd_(bytes) {
  if (!hasBytes_(bytes, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 0;
  const allowed = ['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'sBIT', 'bKGD', 'pHYs'];
  let at = 8;
  while (at + 8 <= bytes.length) {
    const size = [0, 1, 2, 3].reduce(function (sum, i) {
      return sum * 256 + (bytes[at + i] & 255);
    }, 0);
    const name = String.fromCharCode.apply(null, bytes.slice(at + 4, at + 8).map(function (b) {
      return b & 255;
    }));
    if (allowed.indexOf(name) === -1) return 0;
    at += 12 + size;
    if (name === 'IEND') break;
  }
  return Math.min(at, bytes.length);
}

/* ------------------------------ The row ------------------------------ */

/** The rows of this photo. More than one only when the owner copied rows. */
function photoRows_(work) {
  const rows = readRows_(work.uploads, ['id', 'index', 'createdAt', 'photoHash', 'fileId']);
  const mine = rows.filter(function (row) {
    return row.id === work.id && row.index === work.index;
  });
  const same = mine.filter(function (row) {
    return row.photoHash === work.photo.hash;
  });
  if (mine.length > 0 && same.length === 0) stop_(notFound_(work.action), 'TOKEN_USED');
  return { all: rows, same: same };
}

/** The file that the rows name, or ''. */
function fileIn_(rows) {
  return rows.reduce(function (found, row) {
    return found || row.fileId;
  }, '');
}

/** saved: nothing to do. begun: it has its row and needs its file. null: not seen yet. */
function photoState_(rows) {
  if (rows.length === 0) return null;
  return fileIn_(rows) ? 'saved' : 'begun';
}

/** Gives saved or begun. A photo that has its row goes on when the day is full (R-38). */
function reservePhoto_(work) {
  const seen = photoState_(photoRows_(work).same);
  if (seen) return seen;
  const isFull = soft_(function () {
    return isDayFull_('photo.day');
  }, false);
  if (isFull) {
    SpreadsheetApp.flush(); // a copy of this message can have been let in since
    const meanwhile = photoState_(photoRows_(work).same);
    if (meanwhile) return meanwhile;
    stop_(error_('RATE_LIMITED'), 'PHOTO_DAY');
  }

  const state = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
    checkColumns_(work.uploads);
    const rows = photoRows_(work);
    const known = photoState_(rows.same);
    if (known) return known;
    if (countToday_(rows.all, work.now) >= LIMITS_['photo.day'].count) {
      soft_(function () {
        markDayFull_('photo.day', work.now);
      });
      stop_(error_('RATE_LIMITED'), 'PHOTO_DAY');
    }
    addRows_(work.uploads, [{ id: work.id, index: work.index, createdAt: work.now, photoHash: work.photo.hash }]);
    SpreadsheetApp.flush();
    return 'begun';
  });
  if (!state) stop_(serverError_(true), 'LOCK');
  return state;
}

/* ------------------------------ The file ------------------------------ */

function finishPhoto_(work, folderUrl, run) {
  let folder;
  let file;
  try {
    folder = photoFolder_(work.id, folderUrl);
    // Photo 1 is index 0. The nightly email counts from 1 too.
    const name = work.id + '-photo-' + (work.index + 1) + work.photo.ending;
    const blob = Utilities.newBlob(work.photo.bytes, work.photo.type, name);
    file = driveItem_({ name: name, mimeType: work.photo.type, parents: [folder.id] }, blob);
  } catch (err) {
    stop_(serverError_(true), 'DRIVE');
  }

  let fault = null;
  let noted = '';
  try {
    noted = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
      return notePhoto_(work, folder.id, file.id);
    });
    if (!noted) stop_(serverError_(true), 'LOCK');
  } catch (err) {
    if (err && err.reply) throw err;
    fault = err;
  }
  // The reply is what stands in the Sheet now: a fault can come after the write, and the owner can have
  // sorted the tab while it was written.
  try {
    SpreadsheetApp.flush();
    if (!fileIn_(photoRows_(work).same)) stop_(serverError_(true), 'PHOTO_MOVED');
  } catch (err) {
    // Only this look failed, and the write did not: then it is saved.
    if (fault) throw fault;
    if (err && err.reply) throw err;
  }
  run.kind = 'saved';
  if (!file.isNew || !noted || noted === file.id) return;
  // Two tries at the same moment: the other one was first, so this copy goes in the bin.
  soft_(function () {
    Drive.Files.update({ trashed: true }, file.id);
  });
}

/** Inside the lock: the link in the row of the request, then the file in Uploads. Gives the file that counts. */
function notePhoto_(work, folderId, fileId) {
  checkColumns_(work.tab);
  checkColumns_(work.uploads);
  const row = findRow_(work.tab, 'id', work.id, work.action);
  if (row.photosFolderUrl === '') {
    setCells_(work.tab, row.row, { photosFolderUrl: 'https://drive.google.com/drive/folders/' + folderId });
    SpreadsheetApp.flush();
    const after = findRow_(work.tab, 'id', work.id, work.action);
    if (after.photosFolderUrl === '') stop_(serverError_(true), 'PHOTO_MOVED');
  }
  const rows = photoRows_(work).same;
  if (rows.length === 0) stop_(serverError_(true), 'PHOTO_MOVED'); // the owner took the row away
  const known = fileIn_(rows);
  if (known) return known;
  setCells_(work.uploads, rows[0].row, { fileId: fileId });
  SpreadsheetApp.flush();
  return fileId;
}

/** The folder of this request: the one in its row, else the one with its name in the folder for all photos. */
function photoFolder_(id, url) {
  const known = /^https:\/\/drive\.google\.com\/drive\/folders\/([\w-]+)$/.exec(url);
  if (known) return { id: known[1] };
  const all = driveItem_({ name: 'Tantu Kala photos' + (isTestCopy_() ? ' (test)' : ''), mimeType: FOLDER_TYPE_ });
  return driveItem_({ name: id, mimeType: FOLDER_TYPE_, parents: [all.id] });
}

/** Finds a file or folder of the script, or makes it. isNew: this run made it. `blob` only for a file. */
function driveItem_(item, blob) {
  const found = findItem_(item);
  if (found) return { id: found, isNew: false };
  try {
    return { id: (blob ? Drive.Files.create(item, blob) : Drive.Files.create(item)).id, isNew: true };
  } catch (err) {
    const made = findItem_(item); // the fault can have come after it was made
    if (made) return { id: made, isNew: false };
    throw err;
  }
}

/** With drive.file Google searches only what this script made. The oldest counts. Names here hold no quotes. */
function findItem_(item) {
  const parts = ["name = '" + item.name + "'", "mimeType = '" + item.mimeType + "'", 'trashed = false'];
  if (item.parents) parts.push("'" + item.parents[0] + "' in parents");
  const list = Drive.Files.list({ q: parts.join(' and '), orderBy: 'createdTime', pageSize: 1, fields: 'files(id)' });
  return list.files && list.files.length > 0 ? list.files[0].id : '';
}
