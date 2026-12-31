/**
 * request.uploadPhoto: one photo of a request (or of a review) goes to the owner's Drive (LLD-06 section 3, ADR-003).
 * First its row in Uploads, with an empty fileId: that uses up the token and counts for the day. Then the file, then
 * its ID in the row. So a row without a fileId is a photo that did not arrive, and the same photo again finishes it.
 *
 * The script may use only files that it made itself (scope drive.file). Every folder and file here is its own,
 * and nothing is ever shared (R-39).
 *
 * One photo at a time for each request (R-38): the run that works on it holds a mark in the cache. Only the holder
 * makes folders and files. When the cache loses the mark, the holder stops before it makes the next thing. Lost in
 * the seconds while Drive is saving, another run can make a second file: one for each loss, and it is removed.
 */

var PHOTO_BYTES_ = 409600; // 400 KB after decoding, LLD-05 section 4a
var PHOTO_SIDE_ = 4000; // pixels; the page sends 1,600 at most
var TURN_SECONDS_ = 120;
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
  try {
    if (reservePhoto_(work) === 'begun') finishPhoto_(work, row.photosFolderUrl, run);
  } finally {
    freeTurn_(work);
  }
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

/** Two bytes as one number. */
function twoBytes_(bytes, at) {
  return (bytes[at] & 255) * 256 + (bytes[at + 1] & 255);
}

function isSide_(pixels) {
  return pixels >= 1 && pixels <= PHOTO_SIDE_;
}

/**
 * Where the JPEG ends, or 0 when it is none, is too wide or high, or holds more than the picture. Allowed beside the
 * picture are JFIF (E0), a colour profile (E2) and Adobe's colour note (EE). EXIF and XMP (E1), IPTC (ED), comments
 * (FE) and the rest can hold a place or a name. The site takes them out before it sends (R-40), so a photo with them
 * did not come from there.
 */
function jpegEnd_(bytes) {
  if (!hasBytes_(bytes, 0, [0xff, 0xd8, 0xff])) return 0;
  const says = function (at, texts) {
    return texts.some(function (text) {
      return hasBytes_(bytes, at, text.split('').map(function (c) {
        return c.charCodeAt(0);
      }));
    });
  };
  const notes = { 0xe0: ['JFIF\0', 'JFXX\0'], 0xe2: ['ICC_PROFILE\0'], 0xee: ['Adobe'] };
  let hasFrame = false; // the part that says how large the picture is
  let hasPicture = false;
  let at = 2;
  while (at + 1 < bytes.length) {
    if ((bytes[at] & 255) !== 0xff) return 0;
    const marker = bytes[at + 1] & 255;
    if (marker === 0xff) {
      at++; // a byte that only fills
      continue;
    }
    if (marker === 0xd9) return hasPicture ? at + 2 : 0;
    const isPicture = marker >= 0xc0 && marker <= 0xdf && !(marker >= 0xd0 && marker <= 0xd8);
    if (!isPicture && !(own_(notes, marker) && says(at + 4, notes[marker]))) return 0;
    if (marker < 0xd0 && [0xc4, 0xc8, 0xcc].indexOf(marker) === -1) {
      if (at + 8 >= bytes.length || !isSide_(twoBytes_(bytes, at + 5)) || !isSide_(twoBytes_(bytes, at + 7))) return 0;
      hasFrame = true;
    }
    if (marker === 0xda && !hasFrame) return 0;
    if (at + 3 >= bytes.length) break;
    const size = twoBytes_(bytes, at + 2);
    if (size < 2) return 0;
    at += 2 + size;
    if (marker !== 0xda) continue;
    // The picture itself, up to the next marker. FF 00 and FF D0 to FF D7 belong to it.
    const from = at;
    while (at + 1 < bytes.length) {
      const next = bytes[at + 1] & 255;
      if ((bytes[at] & 255) === 0xff && next !== 0 && !(next >= 0xd0 && next <= 0xd7)) break;
      at++;
    }
    if (at > from) hasPicture = true;
  }
  return 0; // it breaks off
}

/** The same for a PNG: IHDR first, IEND last, and only the parts that make the picture. Text, EXIF and time are refused. */
function pngEnd_(bytes) {
  // The sign, then IHDR with its 13 bytes. The size of the picture is in there.
  const start = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52];
  if (!hasBytes_(bytes, 0, start) || bytes.length < 33) return 0;
  const isSmall = [16, 20].every(function (at) {
    return twoBytes_(bytes, at) === 0 && isSide_(twoBytes_(bytes, at + 2));
  });
  if (!isSmall) return 0;
  const allowed = ['PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'sBIT', 'bKGD', 'pHYs'];
  let hasPicture = false;
  for (let at = 33; at + 12 <= bytes.length; ) {
    const name = String.fromCharCode.apply(null, bytes.slice(at + 4, at + 8).map(function (b) {
      return b & 255;
    }));
    if (allowed.indexOf(name) === -1) return 0;
    const size = twoBytes_(bytes, at) * 65536 + twoBytes_(bytes, at + 2);
    if (name === 'IDAT' && size > 0) hasPicture = true;
    at += 12 + size;
    if (name === 'IEND') return hasPicture && at <= bytes.length ? at : 0;
  }
  return 0;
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

/**
 * Gives saved, or begun when this run has the turn to finish the photo. One that has its row goes on when the day
 * is full (R-38) or requests are switched off.
 */
function reservePhoto_(work) {
  let state = photoState_(photoRows_(work).same);
  if (state === 'saved') return state;
  if (!state) {
    try {
      if (work.tab.name === 'Requests') checkOpen_('REQUESTS_OPEN');
      checkDay_({ limit: 'photo', fullWord: 'PHOTO_DAY' });
    } catch (err) {
      if (!err || !err.reply) throw err;
      SpreadsheetApp.flush(); // a copy of this message can have been let in since
      state = photoState_(photoRows_(work).same);
      if (state === 'saved') return state;
      if (!state) throw err;
    }
  }
  // Before the lock too: copies of a message must not keep it busy.
  if (soft_(function () {
    return turnOf_(work) !== null;
  }, false)) stop_(serverError_(true), 'PHOTO_BUSY');

  const reserved = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
    checkColumns_(work.uploads);
    const rows = photoRows_(work);
    const known = photoState_(rows.same);
    if (known === 'saved') return known;
    if (!known && countToday_(rows.all, work.now) >= LIMITS_['photo.day'].count) {
      soft_(function () {
        markDayFull_('photo.day', work.now);
      });
      stop_(error_('RATE_LIMITED'), 'PHOTO_DAY');
    }
    takeTurn_(work);
    if (known) return known;
    addRows_(work.uploads, [{ id: work.id, index: work.index, createdAt: work.now, photoHash: work.photo.hash }]);
    SpreadsheetApp.flush();
    return 'begun';
  });
  if (!reserved) stop_(serverError_(true), 'LOCK');
  return reserved;
}

/* ------------------------------ The turn ------------------------------ */

/** Who works on the photos of this request now, or null. */
function turnOf_(work) {
  return cache_().get(cacheName_('photo.busy', work.id));
}

/** Inside the lock, so that two runs never both find it free. After a run that was killed it ends by itself. */
function takeTurn_(work) {
  if (turnOf_(work) !== null) stop_(serverError_(true), 'PHOTO_BUSY');
  work.turn = Utilities.getUuid();
  remember_(cacheName_('photo.busy', work.id), work.turn, Date.now() + TURN_SECONDS_ * 1000);
}

/** Right before anything is made in Drive. Without the mark another run may be at it, so this one stops. */
function checkTurn_(work) {
  if (turnOf_(work) !== work.turn) stop_(serverError_(true), 'PHOTO_BUSY');
}

function freeTurn_(work) {
  if (!work.turn) return;
  soft_(function () {
    if (turnOf_(work) === work.turn) cache_().remove(cacheName_('photo.busy', work.id));
  });
}

/* ------------------------------ The file ------------------------------ */

function finishPhoto_(work, folderUrl, run) {
  let folder;
  let file;
  let item;
  try {
    folder = photoFolder_(work, folderUrl);
    // Photo 1 is index 0. The nightly email counts from 1 too.
    const name = work.id + '-photo-' + (work.index + 1) + work.photo.ending;
    const blob = Utilities.newBlob(work.photo.bytes, work.photo.type, name);
    item = { name: name, mimeType: work.photo.type, parents: [folder.id] };
    file = driveItem_(work, item, blob);
  } catch (err) {
    if (err && err.reply) throw err;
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
    if (err && err.reply) {
      // The owner deleted the request meanwhile: its photo does not stay behind.
      if (err.name === 'NO_REQUEST' && file.isNew) removeFile_(file.id);
      throw err;
    }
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
  // The mark got lost and another run was first. Only when its file is really there, this one goes.
  const isDouble = soft_(function () {
    return findItem_(item) === noted;
  }, false);
  if (isDouble) removeFile_(file.id);
}

/** For good and not in the bin, which would fill the storage for 30 days. Only a file that this run just made. */
function removeFile_(id) {
  soft_(function () {
    Drive.Files.remove(id);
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
function photoFolder_(work, url) {
  const known = /^https:\/\/drive\.google\.com\/drive\/folders\/([\w-]+)$/.exec(url);
  if (known) return { id: known[1] };
  const all = driveItem_(work, { name: 'Tantu Kala photos' + (isTestCopy_() ? ' (test)' : ''), mimeType: FOLDER_TYPE_ });
  return driveItem_(work, { name: work.id, mimeType: FOLDER_TYPE_, parents: [all.id] });
}

/** Finds a file or folder of the script, or makes it. isNew: this run made it. `blob` only for a file. */
function driveItem_(work, item, blob) {
  const found = findItem_(item);
  if (found) return { id: found, isNew: false };
  checkTurn_(work);
  try {
    // The option matters only for an account of a company, whose settings can show each new file to all.
    return { id: Drive.Files.create(item, blob || null, { ignoreDefaultVisibility: true }).id, isNew: true };
  } catch (err) {
    const made = findItem_(item); // the fault can have come after it was made
    if (made) return { id: made, isNew: false };
    throw err;
  }
}

/** With drive.file Google searches only what this script made, and only what the owner has. The oldest counts. */
function findItem_(item) {
  const parts = ["name = '" + item.name + "'", "mimeType = '" + item.mimeType + "'", "'me' in owners", 'trashed = false'];
  if (item.parents) parts.push("'" + item.parents[0] + "' in parents");
  const list = Drive.Files.list({ q: parts.join(' and '), orderBy: 'createdTime', pageSize: 1, fields: 'files(id)' });
  return list.files && list.files.length > 0 ? list.files[0].id : '';
}
