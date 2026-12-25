/**
 * Is what stands in the Settings and Reviews tabs allowed on the site (LLD-07 section 4, R-48)? As strict as
 * the build: settingsProblems_ is src/lib/settings-schema.ts written again, showsPerson_ is isPersonal of
 * scripts/site-export.mjs. tests/gs/settings-check.test.mjs runs one set of cases through both.
 * It only says yes or no. A wrong value is never repaired: these numbers decide what customers pay.
 * A text value is never repeated in a message: it could be a phone number or a UPI ID.
 */

/** Name, lowest, highest, example. */
var SETTING_NUMBERS_ = {
  shipping: [
    ['standard', 0, 500, 89],
    ['freeAbove', 0, 10000, 599],
  ],
  giftWrap: [['fee', 0, 500, 30]],
  giftMessage: [['maxLength', 1, 500, 500]],
  cart: [
    ['bulkPitchQty', 1, 1000, 10],
    ['quoteAboveQty', 1, 1000, 25],
  ],
};
var MAX_PERCENT_ = 50;
var MAX_MONEY_ = 9999999;
/** As they are typed in a cell. */
var AUTO_EXAMPLE_ = '{"minGoods":500,"percentOff":10,"label":"10% off from \u20b9500"}';
var CODE_EXAMPLE_ = '{"code":"EXAMPLE10","percentOff":10}';

/** A joiner belongs after a Marathi letter or an emoji. Anywhere else nobody can see it. */
var STRAY_JOINER_ = '(?<!(?!\\p{Script=Latin})[\\p{L}\\p{M}\\p{Extended_Pictographic}\\p{Emoji_Modifier}])[\\u200C\\u200D]';

function unhide_(text) {
  return text.replace(new RegExp(CLEAN_REMOVE_, 'gu'), '');
}

/** What is wrong with these settings: [{ at, text }], empty when nothing is. */
function settingsProblems_(given) {
  const problems = [];
  const bad = function (at, text) {
    problems.push({ at: at, text: text });
  };
  if (!isObject_(given)) {
    bad('settings', 'must be a group of settings.');
    return problems;
  }
  refuseUnknown_(bad, given, '', Object.keys(SETTING_NUMBERS_).concat('offers'));

  const numbers = {};
  Object.keys(SETTING_NUMBERS_).forEach(function (name) {
    const fields = SETTING_NUMBERS_[name];
    const group = readGroupOf_(bad, given, name);
    if (!group) return;
    refuseUnknown_(bad, group, name, fields.map(function (field) {
      return field[0];
    }));
    fields.forEach(function (field) {
      numbers[field[0]] = checkWhole_(bad, group, name + '.', field);
    });
  });
  checkTogether_(bad, numbers);

  const offers = readGroupOf_(bad, given, 'offers');
  if (offers) {
    refuseUnknown_(bad, offers, 'offers', ['auto', 'codes']);
    checkAutoOffers_(bad, offers);
    checkCodes_(bad, offers);
  }
  return problems;
}

/** What one number alone cannot show. */
function checkTogether_(bad, numbers) {
  const isNumber = function (value) {
    return typeof value === 'number';
  };
  const delivery = numbers.standard;
  const free = numbers.freeAbove;
  if (isNumber(delivery) && isNumber(free) && free > 0 && free <= delivery) {
    bad(
      'shipping.freeAbove',
      '\u20b9' + free + ' would make delivery free for nearly every order. Write an amount more than the delivery charge, which is \u20b9' +
        delivery + ', such as 599, or 0 for never free.',
    );
  }
  const hint = numbers.bulkPitchQty;
  const quote = numbers.quoteAboveQty;
  if (isNumber(hint) && isNumber(quote) && hint >= quote) {
    bad(
      'cart.bulkPitchQty',
      hint + ' must be lower than cart.quoteAboveQty, which is ' + quote + ', or the bulk hint comes too late, such as 10 and 25.',
    );
  }
}

function refuseUnknown_(bad, group, at, known) {
  Object.keys(group).forEach(function (name) {
    if (known.indexOf(name) !== -1) return;
    const shown = shownName_(name);
    const isInList = at.indexOf(', ') !== -1;
    const isPayment = isPaymentName_(name);
    const place = isPayment || !at ? shown : at + (isInList ? ', ' : '.') + shown;
    bad(place, isPayment ? PAYMENT_WORDS_ : 'is not a setting. Remove it, or check the spelling. Allowed here: ' + known.join(', ') + '.');
  });
}

var PAYMENT_WORDS_ =
  'the UPI ID and the payee name are never set here. Remove this. Where the money goes changes only in src/config/site.mjs, with a review.';

function isPaymentName_(name) {
  return /^upi|vpa|payee/i.test(name);
}

/** A name with other signs in it is not shown: it could be a value in the wrong place. */
function shownName_(name) {
  return /^[A-Za-z_][A-Za-z_.]{0,39}$/.test(name) ? name : 'a name with unusual signs';
}

function readGroupOf_(bad, given, name) {
  const group = own_(given, name);
  if (isObject_(group)) return group;
  bad(name, (group === undefined || group === null ? 'is missing' : 'must be a group of values') + '.');
  return null;
}

/** The number, or null after saying what is wrong with it. field: name, lowest, highest, example. */
function checkWhole_(bad, group, at, field) {
  const value = own_(group, field[0]);
  const range = 'a whole number from ' + field[1] + ' to ' + field[2];
  if (value === undefined || value === null) {
    bad(at + field[0], 'is missing. Write ' + range + ', such as ' + field[3] + '.');
  } else if (!Number.isSafeInteger(value) || value < field[1] || value > field[2]) {
    const now = typeof value === 'number' ? ' It is ' + value + ' now.' : '';
    bad(at + field[0], 'must be ' + range + ', without quotes, a \u20b9 or a % sign, such as ' + field[3] + '.' + now);
  } else {
    return value;
  }
  return null;
}

/** Runs `check` on each entry of a list that is a group, with its place in words. */
function eachEntry_(bad, offers, name, max, example, check) {
  const at = 'offers.' + name;
  const list = own_(offers, name);
  if (!Array.isArray(list)) return bad(at, 'must be a list. Write [] for none, or [' + example + '].');
  if (list.length > max) return bad(at, 'has ' + list.length + ' entries. Keep at most ' + max + '.');
  const found = [];
  Array.from(list).forEach(function (entry, i) {
    const place = at + ', number ' + (i + 1);
    if (isObject_(entry)) found.push([entry, place]);
    else bad(place, 'must be a group of values, such as ' + example + '.');
  });
  return found.forEach(function (one) {
    check(one[0], one[1]);
  });
}

function checkAutoOffers_(bad, offers) {
  let before = null;
  eachEntry_(bad, offers, 'auto', SETTINGS_FIELDS_['offers.auto'].max, AUTO_EXAMPLE_, function (entry, at) {
    refuseUnknown_(bad, entry, at, ['minGoods', 'percentOff', 'label']);
    const min = checkWhole_(bad, entry, at + ', ', ['minGoods', 0, MAX_MONEY_, 500]);
    const percent = checkWhole_(bad, entry, at + ', ', ['percentOff', 1, MAX_PERCENT_, 10]);
    checkLabel_(bad, own_(entry, 'label'), at + ', label');
    if (min === null) return;
    if (before && min === before.min) {
      bad(at + ', minGoods', '\u20b9' + min + ' is already used by the offer above. Give each offer its own minimum, such as 500 and 1000.');
    } else if (before && min < before.min) {
      bad(at + ', minGoods', 'put the offers in order, lowest minimum first, such as 500 and then 1000.');
    } else if (before && percent !== null && before.percent !== null && percent < before.percent) {
      bad(
        at + ', percentOff',
        percent + ' is less than the ' + before.percent + ' of the offer above, so a bigger order would get less off. ' +
          'Use the same number or a higher one, such as ' + before.percent + '.',
      );
    }
    before = { min: min, percent: percent };
  });
}

function checkLabel_(bad, label, at) {
  const problem = labelProblem_(label);
  if (problem) bad(at, problem + ' Write the line the customer reads, such as "10% off from \u20b9500".');
}

function labelProblem_(label) {
  if (label === undefined || label === null) return 'is missing.';
  if (typeof label !== 'string') return 'must be text in quotes.';
  if (!label.trim()) return 'is missing.';
  if (/[\r\n]/.test(label)) return 'must be one line, without a line break.';
  if (/[<>]/.test(label)) return 'must be plain words, without < or >.';
  if (/[\uFFFD\p{Cs}]/u.test(label)) return 'holds a damaged sign that cannot be shown. Type it again by hand.';
  if (!new RegExp(CLEAN_VISIBLE_, 'u').test(label)) return 'has nothing to read in it.';
  if (unhide_(label) !== label || new RegExp(STRAY_JOINER_, 'u').test(label) || /\t/.test(label)) {
    return 'holds a hidden character, often from copying. Type it again by hand.';
  }
  if (label !== label.trim()) return 'has a space at the start or the end. Take it out.';
  const max = SETTINGS_FIELDS_['offers.auto[].label'].max;
  return label.length > max ? 'is ' + label.length + ' long. Shorten it to ' + max + ' characters or fewer.' : '';
}

function checkCodes_(bad, offers) {
  const used = [];
  eachEntry_(bad, offers, 'codes', SETTINGS_FIELDS_['offers.codes'].max, CODE_EXAMPLE_, function (entry, at) {
    refuseUnknown_(bad, entry, at, ['code', 'percentOff', 'freeDelivery', 'minGoods', 'validFrom', 'validUntil']);
    checkCodeName_(bad, own_(entry, 'code'), at + ', code', used);
    checkBenefit_(bad, entry, at);
    checkDays_(bad, entry, at);
  });
}

function checkCodeName_(bad, code, at, used) {
  if (code === undefined || code === null) {
    bad(at, 'is missing. Write 4 to 16 capital letters and digits, such as "EXAMPLE10".');
  } else if (typeof code !== 'string' || !/^[A-Z0-9]{4,16}$/.test(code)) {
    bad(at, 'must be 4 to 16 capital letters and digits, without spaces or signs, such as "EXAMPLE10".');
  } else if (used.indexOf(code) !== -1) {
    bad(at, 'is already used above. Give each code its own name, such as "EXAMPLE15".');
  } else {
    used.push(code);
  }
}

function checkBenefit_(bad, entry, at) {
  const has = function (name) {
    return own_(entry, name) !== undefined;
  };
  if (has('percentOff')) checkWhole_(bad, entry, at + ', ', ['percentOff', 1, MAX_PERCENT_, 10]);
  if (has('minGoods')) checkWhole_(bad, entry, at + ', ', ['minGoods', 0, MAX_MONEY_, 300]);
  const free = own_(entry, 'freeDelivery');
  if (has('freeDelivery') && typeof free !== 'boolean') {
    bad(at + ', freeDelivery', 'must be true or false, without quotes, such as true.');
  } else if (has('percentOff') && free === true) {
    bad(at, 'gives a percentage and free delivery. Keep one, not both, such as "percentOff":10.');
  } else if (!has('percentOff') && free !== true) {
    bad(at, 'gives nothing. Add "percentOff":10 or "freeDelivery":true.');
  }
}

function checkDays_(bad, entry, at) {
  const days = ['validFrom', 'validUntil'].map(function (name) {
    const day = own_(entry, name);
    if (day === undefined) return null;
    if (isRealDay_(day)) return day;
    bad(at + ', ' + name, 'must be a real day written year-month-day, such as "2027-01-31". Leave it out for no limit.');
    return null;
  });
  if (days[0] && days[1] && days[1] < days[0]) {
    bad(
      at + ', validUntil',
      days[1] + ' is before validFrom, ' + days[0] + ', so the code could never be used. Give a later day, such as "' + days[0] + '".',
    );
  }
}

/* ------------------------------ Phones and email addresses ------------------------------ */

/** The patterns of scripts/ci/check-pii.mjs: a test compares them. */
var PERSON_RULES_ = {
  phone:
    '(?<![\\d.])(?:\\+?91[\\s\\-\\u2013\\u2014\\u2011\\u200B]{0,2}|0)?[6-9]\\d{9}(?!\\d)|' +
    '(?<![\\w.\\/-])(?<!\\d[\\s\\-\\u2013\\u2014\\u2011\\u200B]{1,2})(?:\\+?91[\\s\\-\\u2013\\u2014\\u2011\\u200B]{0,2}|0)?' +
    '\\(?[6-9]\\d{4}\\)?[\\s\\-\\u2013\\u2014\\u2011\\u200B]{1,2}\\d{5}(?!\\d)(?![\\s\\-\\u2013\\u2014\\u2011\\u200B]{1,2}\\d{5}(?!\\d))',
  email: '(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)*\\.[A-Za-z]{2,}',
  'upi-id':
    '(?<![A-Za-z0-9._-])[A-Za-z0-9._-]{2,}@(?:okaxis|oksbi|okhdfcbank|okicici|ybl|ibl|axl|paytm|apl|upi|sbi|icici|hdfcbank|axisbank|' +
    'pnb|fbl|barodampay|aubank|idfcbank|kotak|waaxis|waicici|wasbi|wahdfcbank)\\b',
};

/** Does this text look like it holds a phone number, an email address or a UPI ID? */
function showsPerson_(text) {
  const plain = plainSigns_(text);
  if (holdsPhone_(plain)) return true;
  return Object.keys(PERSON_RULES_).some(function (name) {
    const rule = new RegExp(PERSON_RULES_[name], name === 'upi-id' ? 'i' : '');
    return rule.test(text) || rule.test(plain);
  });
}

/** Digits of every script as 0 to 9, wide and round signs as normal ones, invisible signs out. */
function plainSigns_(text) {
  return unhide_(text.normalize('NFKC'))
    .replace(/[\p{Cf}\p{M}]/gu, '')
    .replace(/\p{Nd}/gu, function (digit) {
      let value = 0; // digits stand in rows of ten, from 0 to 9
      while (/\p{Nd}/u.test(String.fromCodePoint(digit.codePointAt(0) - value - 1))) value++;
      return String(value % 10);
    });
}

/** Groups of digits side by side that make an Indian mobile number together. */
function holdsPhone_(text) {
  const runs = text.match(/\d+(?:(?:[\s.()/_+~*|\u00b7\u2022\p{Pd}]{1,3}|,\s?(?=\d{3}))\d+)*/gu) || [];
  return runs.some(function (run) {
    const groups = run.match(/\d+/g);
    return groups.some(function (_, from) {
      let digits = '';
      for (let to = from; to < groups.length && digits.length < 12; to++) {
        digits += groups[to];
        if (/^(?:91|0)?[6-9]\d{9}$/.test(digits)) return true;
      }
      return false;
    });
  });
}

/* ------------------------------ The two tabs ------------------------------ */

/**
 * Both tabs as they are now: { settings, reviews, problems }. problems are sentences that name the row and what
 * to write; settings counts only when there are none; reviews is how many go on the site.
 */
function contentCheck_() {
  const settings = settingsInTab_();
  const reviews = reviewsInTab_();
  return { settings: settings.settings, reviews: reviews.count, reviewsHash: reviews.hash, problems: settings.problems.concat(reviews.problems) };
}

/** The names of the rows that are published. */
function settingKeys_() {
  return Object.keys(SETTINGS_FIELDS_).filter(function (path) {
    return path.indexOf('[]') === -1;
  });
}

/** Read by "Mark shipped", never published (LLD-07 section 4). */
function isCouriersRow_(key) {
  return String(key).trim().toLowerCase() === 'couriers';
}

/** The rows with this name exactly: the export looks for them in the same way. */
function settingRows_(rows, key) {
  return rows.filter(function (row) {
    return row.key === key;
  });
}

function settingsInTab_() {
  const rows = readRows_(openTab_('Settings'), ['key', 'value']);
  const problems = strangeRows_(rows);
  const settings = {};
  const places = {}; // key: its row
  const skip = []; // already said what is wrong with it
  settingKeys_().forEach(function (key) {
    const names = key.split('.');
    settings[names[0]] = settings[names[0]] || {};
    const found = settingRows_(rows, key);
    if (found.length === 1) places[key] = found[0];
    if (found.length > 1) {
      const numbers = found.map(function (row) {
        return row.row;
      });
      problems.push('Settings: ' + key + ' is in rows ' + numbers.join(' and ') + '. Keep the right one and delete the other.');
      skip.push(key);
    }
    if (found.length !== 1 || found[0].value === '') return;
    const read = SETTINGS_FIELDS_[key].rule === 'list' ? listInCell_(found[0].value) : found[0].value;
    settings[names[0]][names[1]] = read;
  });
  settingsProblems_(settings)
    .concat(personalLabels_(settings))
    .forEach(function (problem) {
      const key = settingKeys_().filter(function (name) {
        return (problem.at + ', ').indexOf(name + ', ') === 0;
      })[0];
      if (skip.indexOf(key) === -1) problems.push(settingWords_(problem, key, places[key]));
    });
  return { settings: settings, problems: problems };
}

/** The list in a cell, or undefined for text that is none. */
function listInCell_(value) {
  if (typeof value !== 'string') return undefined;
  return soft_(function () {
    return JSON.parse(value);
  });
}

function settingWords_(problem, key, row) {
  if (!row) {
    return (
      'Settings has no row "' + key + '". Add one: this name in the column key, and the value next to it. ' +
      (/^is missing\. /.test(problem.text) ? problem.text.slice('is missing. '.length) : 'It ' + problem.text)
    );
  }
  const isText = SETTINGS_FIELDS_[key].rule === 'whole' && typeof row.value === 'string' && row.value !== '';
  const help = isText ? ' If the cell already looks right, choose Format, Number, Automatic for it and type the number again.' : '';
  const isBroken = SETTINGS_FIELDS_[key].rule === 'list' && problem.at === key && /^must be a list/.test(problem.text);
  const quotes = isBroken ? ' Every name stands in straight quotes, as here.' : '';
  return 'Settings, row ' + row.row + ', ' + problem.at + ': ' + problem.text + help + quotes;
}

/** Rows that no setting reads. They would never reach the site, and the owner would wonder why. */
function strangeRows_(rows) {
  const problems = [];
  rows.forEach(function (row) {
    if (settingKeys_().indexOf(row.key) !== -1 || isCouriersRow_(row.key)) return;
    const start = 'Settings, row ' + row.row + ', ';
    if (String(row.key).trim() === '') {
      if (row.value !== '') problems.push(start + 'has a value but no name. Write the name in the column key, or empty the value.');
      return;
    }
    const name = String(row.key);
    problems.push(
      start + shownName_(name) + ': ' +
        (isPaymentName_(name) ? PAYMENT_WORDS_ : 'is not a setting. Delete the row, or check the spelling and look for spaces around the name. Allowed: ' + settingKeys_().join(', ') + '.'),
    );
  });
  return problems;
}

/** Labels go on public pages. */
function personalLabels_(settings) {
  const list = Array.isArray(settings.offers.auto) ? settings.offers.auto : [];
  const problems = [];
  list.forEach(function (offer, i) {
    if (!isObject_(offer) || typeof offer.label !== 'string' || !showsPerson_(offer.label)) return;
    const text = 'looks like it holds a phone number, an email address or a UPI ID. Take that out.';
    problems.push({ at: 'offers.auto, number ' + (i + 1) + ', label', text: text });
  });
  return problems;
}

/** Every row of Reviews with something in `approved`. One that would stop the build or stay away is named. */
function reviewsInTab_() {
  const columns = ['createdAt', 'productSlug', 'rating', 'text', 'displayName', 'consent', 'approved'];
  const problems = [];
  const approved = [];
  readRows_(openTab_('Reviews'), columns).forEach(function (row) {
    if (row.approved === '' || row.approved === false) return;
    const problem = reviewProblem_(row);
    if (problem) problems.push('Reviews, row ' + row.row + ', ' + problem);
    else approved.push(sortedJson_([row.createdAt.getTime(), row.productSlug, row.rating, row.text, row.displayName]));
  });
  // The hash tells whether they are the same ones, in any order: she may sort the tab.
  return { count: approved.length, hash: hash_(approved.sort().join('\n')), problems: problems };
}

function reviewProblem_(row) {
  const specs = ACTIONS_['review.create'].fields;
  const orNot = ', or empty the cell approved.';
  if (row.approved !== true) return 'approved: must be TRUE or empty. Type TRUE to show the review, or empty the cell.';
  if (row.consent !== true) return 'consent: the customer did not agree to show this review. Empty the cell approved.';
  if (typeof row.productSlug !== 'string' || !cleanValue_(row.productSlug, ACTIONS_['order.create'].fields['items[].slug'])) {
    return 'productSlug: write the last part of the address of the product page, such as red-rakhi' + orNot;
  }
  if (cleanValue_(row.rating, specs.rating) === null) return 'rating: must be a whole number from 1 to 5' + orNot;
  if (!cleanValue_(row.text, specs.text)) return 'text: must be 1 to ' + specs.text.max + ' characters of text' + orNot;
  if (row.displayName !== '' && cleanValue_(row.displayName, specs.displayName) === null) {
    return 'displayName: must be at most ' + specs.displayName.max + ' characters of text, or empty. Correct it' + orNot;
  }
  if (!isDate_(row.createdAt)) return 'createdAt: must be a date and time' + orNot;
  const isPersonal = [row.text, String(row.displayName)].some(function (text) {
    return showsPerson_(clean_(text, 'text')) || looksPersonal_(clean_(text, 'text'));
  });
  if (isPersonal) return 'the text or the name looks like it holds a phone number, an email address, a UPI ID or an order reference. Take it out' + orNot;
  return '';
}
