/**
 * "Log off-site order" (LLD-06 section 6, OPS-1): an order from WhatsApp, Instagram or in person. Prices, checks and
 * saving are those of order.create. The price list decides; anything it does not know is a price the owner types, with
 * a reason, and that order is a quote with a last day (D-07). Google's own plain windows only (R-33).
 */

var OFFSITE_ = 'Log off-site order';

/** What stands in `channel`, and what the owner reads. */
var CHANNELS_ = [
  ['whatsapp', 'WhatsApp'],
  ['instagram', 'Instagram'],
  ['in-person', 'In person'],
];

var CANDIDATES_ = 15; // the most pieces a window lists

var UNSURE_ = 'It could not be seen whether this order was saved. Look at the last rows of Orders before you type it again.';

function logOffsiteOrder() {
  ownerTask_(OFFSITE_, logOffsiteOrder_);
}

function logOffsiteOrder_(ui) {
  openTab_('Orders'); // a setup that is not done shows now, not after all the typing
  // One key for this window: whatever goes wrong while it is saved, it is saved once.
  const draft = { key: 'offsite:' + hash_(Utilities.getUuid()), extras: {}, lines: [], isTried: false };
  const run = { startedAt: Date.now(), action: 'offsite', kind: 'other', buildId: '', error: '', after: [] };
  let text;
  try {
    text = isFilledIn_(ui, draft, run) ? finishDraft_(ui, draft, run) : '';
  } catch (err) {
    if (!draft.isTried) throw err;
    // Not "Nothing was changed", which ownerTask_ says for any other fault.
    throw Object.assign(new Error('offsite'), { tell: UNSURE_ });
  }
  run.after.forEach(function (work) {
    soft_(work); // keeps the price list for later
  });
  return text;
}

/* ------------------------------ The questions ------------------------------ */

/** The lines of the last window, by their number. Each gives false when she closed the window, and then changes nothing. */
var QUESTIONS_ = { 1: askChannel_, 2: askPieces_, 3: askCustomer_, 4: askPhone_, 5: askAddress_, 6: askExtras_ };

/** Everything but the extras, one after the other. False: she stops. */
function isFilledIn_(ui, draft, run) {
  for (let n = 1; n <= 5; n++) {
    while (!QUESTIONS_[n](ui, draft, run)) {
      if (isStopping_(ui, draft)) return false;
    }
  }
  return true;
}

/** A window closed by mistake does not cost what she typed. */
function isStopping_(ui, draft) {
  const text = 'Stop here?' + (draft.isTried ? '' : ' Nothing is saved then.') + '\n\nNo goes back to where you were.';
  return ui.alert(OFFSITE_, text, ui.ButtonSet.YES_NO) !== ui.Button.NO;
}

/** Asks until `read` gives { value }. It gives { problem } for what cannot be right. null: she closed the window. */
function askUntil_(ui, text, read, title) {
  let problem = '';
  for (;;) {
    const typed = ask_(ui, title || OFFSITE_, problem + text);
    if (typed === null) return null;
    const got = read(typed);
    if (!got.problem) return got;
    problem = got.problem + '\n\n';
  }
}

/** One value by the limits of order.create. */
function askField_(ui, text, field, problem) {
  return askUntil_(ui, text, function (typed) {
    const value = cleanValue_(typed, ACTIONS_['order.create'].fields[field]);
    return value ? { value: value } : { problem: problem };
  });
}

/** A number from a list. */
function askNumber_(ui, text, names, title) {
  const lines = names.map(function (name, i) {
    return i + 1 + '  ' + name;
  });
  return askUntil_(ui, text + '\n\n' + lines.join('\n'), function (typed) {
    const place = typed === '' ? 1 : Number(plainDigits_(typed));
    return isWhole_(place, 1, names.length) ? { value: place - 1 } : { problem: 'Type a number from 1 to ' + names.length + '.' };
  }, title);
}

/** Whole rupees. `usual`: what an empty answer means, if there is such an amount. */
function askMoney_(ui, title, text, min, most, usual) {
  const hint = usual === undefined ? '' : ' Empty means \u20b9' + usual + '.';
  return askUntil_(ui, text + hint, function (typed) {
    if (typed === '' && usual !== undefined) return { value: usual };
    const plain = plainDigits_(typed).replace(/^(?:\u20b9|rs\.?)\s*/i, '').replace(/[\s,]/g, '');
    const amount = /^[0-9]{1,9}$/.test(plain) ? Number(plain) : null;
    return isWhole_(amount, min, most) ? { value: amount } : { problem: 'Type whole rupees from ' + min + ' to ' + most + '.' };
  }, title);
}

function askChannel_(ui, draft) {
  const names = CHANNELS_.map(function (channel) {
    return channel[1];
  });
  const got = askNumber_(ui, 'Where does this order come from? Type its number. Empty means 1.', names);
  if (got) draft.channel = CHANNELS_[got.value];
  return Boolean(got);
}

function askCustomer_(ui, draft) {
  const got = askField_(ui, 'Name of the customer.', 'customer.name', 'A name has 2 to 50 letters.');
  if (got) draft.name = got.value;
  return Boolean(got);
}

function askPhone_(ui, draft) {
  const got = askUntil_(ui, 'Mobile number of the customer. Copied from the chat is fine.', function (typed) {
    const digits = wholePhone_(typed);
    return digits ? { value: digits } : { problem: 'An Indian mobile number has ten digits, and starts with 6, 7, 8 or 9.' };
  });
  if (got) draft.phone = got.value;
  return Boolean(got);
}

function askAddress_(ui, draft) {
  const got = askUntil_(
    ui,
    'Address with pincode, in one go.\n\nDoes the customer take it along? Leave this empty: then you type the price yourself.',
    function (typed) {
      if (typed === '') return { value: '', pincode: '' };
      const plain = plainDigits_(typed);
      const pins = plain.match(/(?<![0-9])[1-9][0-9]{2} ?[0-9]{3}(?![0-9])/g) || [];
      const pin = pins[pins.length - 1] || '';
      const at = plain.lastIndexOf(pin);
      const rest = pin === '' ? typed : typed.slice(0, at).replace(/(?:[\s,.:-]+pin ?(?:code)?)?[\s,.:-]*$/i, '') + typed.slice(at + pin.length);
      const value = cleanValue_(rest, ACTIONS_['order.create'].fields['customer.address']);
      return value ? { value: value, pincode: pin.replace(' ', '') } : { problem: 'An address has 10 to 300 signs, without the pincode.' };
    },
  );
  if (!got) return false;
  if (got.value !== '' && got.pincode === '') {
    const pin = askUntil_(ui, 'There is no pincode in that address. Pincode, 6 digits:', function (typed) {
      const digits = plainDigits_(typed);
      return matches_('pincode', digits) ? { value: digits } : { problem: 'A pincode has 6 digits.' };
    });
    if (!pin) return false;
    got.pincode = pin.value;
  }
  if ((draft.address || '') === '' !== (got.value === '')) draft.own = null; // that price was with or without delivery
  draft.address = got.value;
  draft.pincode = got.pincode;
  return true;
}

function askExtras_(ui, draft) {
  const got = askUntil_(
    ui,
    'Extras, with a ; between them. Empty means none.\n\nwrap\ncode SAMPLE10\nmessage Happy birthday, Asha\nnote Leave it at the gate',
    readExtras_,
  );
  if (got) draft.extras = got.value;
  return Boolean(got);
}

/** { value } with giftWrap, offerCode, giftMessage and note, or { problem }. */
function readExtras_(typed) {
  const names = { wrap: 'giftWrap', code: 'offerCode', message: 'giftMessage', note: 'note' };
  const extras = {};
  const parts = typed.split(';').filter(function (part) {
    return part.trim() !== '';
  });
  for (let i = 0; i < parts.length; i++) {
    const found = /^\s*(wrap|code|message|note)(?![\p{L}\p{N}])[\s:]*([\s\S]*)$/iu.exec(parts[i]);
    const name = found ? names[found[1].toLowerCase()] : '';
    const value = name === 'giftWrap' ? found[2].trim() === '' : name && cleanValue_(name === 'offerCode' ? plainDigits_(found[2]).trim() : found[2].trim(), ACTIONS_['order.create'].fields[name]);
    if (!value) return { problem: 'This cannot be read: "' + parts[i].trim().slice(0, 60) + '". Each part starts with wrap, code, message or note.' };
    if (own_(extras, name) !== undefined) return { problem: 'There are two of one kind. Type each only once.' };
    extras[name] = value;
  }
  return { value: extras };
}

/* ------------------------------ Pieces ------------------------------ */

/** The price list of the site, or null. Its `isOld` is for a page with a buildId, and this window has none. */
function pricesNow_(run) {
  return soft_(function () {
    return priceList_(run, false);
  }, null);
}

function askPieces_(ui, draft, run) {
  const prices = pricesNow_(run);
  const products = prices ? prices.list.products : [];
  const text =
    (prices ? '' : 'The price list of the site cannot be read now, so only "other" works.\n\n') +
    'Which pieces? How many and part of the name, with a comma between them. For example: 2 red rakhi, 1 keychain\n\n' +
    'Not in the shop? Type other and what it is. For example: other 3 blue crochet dolls';
  let problem = '';
  for (;;) {
    const typed = ask_(ui, OFFSITE_, problem + text);
    if (typed === null) return false;
    const other = /^other(?![\p{L}\p{N}])[\s:]*(.*)$/isu.exec(typed);
    const got = other ? readOther_(other[1]) : readPieces_(ui, typed, products);
    if (got.isStopped) continue; // back to this question
    if (!got.problem) {
      draft.lines = got.lines || [];
      draft.other = got.other || null;
      draft.own = null; // a price she typed was for other pieces
      return true;
    }
    problem = got.problem + '\n\n';
  }
}

/** A piece that is not in the shop. */
function readOther_(typed) {
  const text = cleanValue_(typed, { rule: 'line', min: 3, max: 200 });
  if (!text) return { problem: 'Type what it is behind "other", in 3 to 200 signs.' };
  const count = /^([0-9]+)(?![\p{L}\p{N}.,])/u.exec(plainDigits_(text));
  const pieces = count ? Number(count[1]) : 1;
  if (!isWhole_(pieces, 1, 1000)) return { problem: 'How many are there? 1 to 1000.' };
  return { other: { text: text, pieces: pieces } };
}

/** { lines }, { problem }, or { isStopped } when she closed one of the windows in between. */
function readPieces_(ui, typed, products) {
  const max = ACTIONS_['order.create'].fields.items.max;
  const parts = typed.split(/[,;\n]/).filter(function (part) {
    return part.trim() !== '';
  });
  if (parts.length === 0 || parts.length > max) return { problem: 'Type 1 to ' + max + ' pieces.' };
  const read = parts.map(function (part) {
    return readPart_(part.trim(), products);
  });
  const bad = read.filter(function (part) {
    return part.problem;
  })[0];
  if (bad) return bad;
  const lines = [];
  for (let i = 0; i < read.length; i++) {
    let product = read[i].found[0];
    if (read[i].found.length > 1) {
      const pick = askNumber_(ui, 'Which one is "' + read[i].words + '"? Empty means 1.', read[i].found.map(productName_));
      if (!pick) return { isStopped: true };
      product = read[i].found[pick.value];
    }
    const choices = askChoices_(ui, product);
    if (!choices) return { isStopped: true };
    lines.push({ slug: product.slug, qty: read[i].qty, personalisation: choices });
  }
  return { lines: lines };
}

/** "2 red rakhi", "2 x red rakhi", "red rakhi x 2" or "red rakhi": { qty, words, found } or { problem }. */
function readPart_(part, products) {
  let qty = 1;
  let words = part;
  let found = exactProducts_(part, products); // a name can start with a number
  if (found.length === 0) {
    words = plainDigits_(part);
    const before = /^([0-9]+)\s*[x\u00d7]?\s+(.+)$/isu.exec(words);
    const after = /^(.+?)\s*[x\u00d7]\s*([0-9]+)$/isu.exec(words);
    if (before) [qty, words] = [Number(before[1]), before[2]];
    else if (after) [qty, words] = [Number(after[2]), after[1]];
    found = exactProducts_(words, products);
    if (found.length === 0) found = productsWith_(words, products);
  }
  const name = '"' + words.slice(0, 60) + '"';
  if (!isWhole_(qty, 1, ACTIONS_['order.create'].fields['items[].qty'].max)) return { problem: 'How many of ' + name + '? 1 to 1000.' };
  if (found.length === 0) return { problem: 'There is no piece in the shop with ' + name + ' in its name.' };
  if (found.length > CANDIDATES_) return { problem: found.length + ' pieces have ' + name + ' in their name. Type more of it.' };
  return { qty: qty, words: words.slice(0, 60), found: found };
}

function productName_(product) {
  return clean_(String(product.name || product.slug), 'line') + (lineProblem_(product, 1) === null ? '' : ' (not for sale now)');
}

/** Letters and digits only, small, without accents: "Macram\u00e9" is "macrame". */
function foldName_(text) {
  return plainDigits_(text)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function exactProducts_(words, products) {
  const wanted = foldName_(words);
  return products.filter(function (product) {
    return lineProblem_(product, 1) !== 'hidden' && [foldName_(product.name || ''), foldName_(product.slug)].indexOf(wanted) !== -1 && wanted !== '';
  });
}

function productsWith_(words, products) {
  const wanted = foldName_(words).split(' ').filter(Boolean);
  if (wanted.length === 0) return [];
  return products.filter(function (product) {
    const name = foldName_((product.name || '') + ' ' + product.slug);
    return (
      lineProblem_(product, 1) !== 'hidden' &&
      wanted.every(function (word) {
        return name.indexOf(word) !== -1;
      })
    );
  });
}

/** What the customer chooses for this piece, such as initials or a colour. null: she closed the window. */
function askChoices_(ui, product) {
  const choices = {};
  const fields = choicesOf_(product);
  for (let i = 0; i < fields.length; i++) {
    const field = fields[i];
    const about = productName_(product) + ': ' + (field.label || field.id);
    let got;
    if (field.type === 'choice') {
      const options = (Array.isArray(field.options) ? field.options : []).map(function (option) {
        return clean_(String(option), 'line');
      });
      got = askNumber_(ui, about + '\n\nType its number. Empty means 1.', options);
      if (got) choices[field.id] = options[got.value];
    } else {
      const max = isWhole_(field.maxLength, 1) ? field.maxLength : 20; // as in choiceProblem_
      got = askUntil_(ui, about + ', at most ' + max + ' signs.', function (typed) {
        const value = cleanValue_(typed, { rule: 'line', min: 1, max: Math.min(max, 60) });
        return value ? { value: value } : { problem: 'Type 1 to ' + max + ' signs.' };
      });
      if (got) choices[field.id] = got.value;
    }
    if (!got) return null;
  }
  return choices;
}

/* ------------------------------ The price ------------------------------ */

/**
 * What this order costs: { amounts, offerLabel, codeStatus, lines }. Without amounts there is a `problem`, and
 * `isOwn` when only a price of the owner helps. `listed`: the amounts of the price list, also when hers count.
 */
function priceDraft_(draft, run) {
  const listed = draft.other ? {} : listPrice_(draft, run);
  if (draft.own) {
    const own = draft.own;
    const amounts = { itemsSubtotal: own.goods, discount: 0, delivery: own.delivery, wrapFee: 0, total: own.goods + own.delivery };
    return { amounts: amounts, listed: listed.amounts, offerLabel: null };
  }
  if (draft.other) return { isOwn: true, problem: 'This is not in the price list, so you type the price.' };
  if (listed.amounts && draft.address === '') {
    return { isOwn: true, listed: listed.amounts, problem: 'There is no address, so you type the price.' };
  }
  return listed;
}

/** The amounts by the price list, worked out by the same function as for an order of the site. */
function listPrice_(draft, run) {
  const prices = pricesNow_(run);
  if (!prices) return { isOwn: true, problem: 'The price list of the site cannot be read now. Wait a minute and press OK again, or type price.' };
  const work = { order: orderOf_(draft, {}), now: new Date() };
  const priced = soft_(function () {
    return priceWith_(prices.list, work);
  }, null);
  if (!priced || !priced.reply) return { isOwn: true, problem: 'The price list has settings that do not work. Type price to set it yourself.' };
  const { code, detail } = priced.reply.error;
  // Without amounts to compare with, an order that is fine gets the right ones as "the price changed".
  if (code === 'PRICE_CHANGED') {
    return { amounts: detail.totals, lines: detail.lines, offerLabel: detail.offerLabel, codeStatus: detail.codeStatus, isOld: !prices.isFresh };
  }
  if (code === 'QUOTE_REQUIRED') {
    const why = detail.reason === 'large-item' ? 'A large piece is in it' : 'There are many pieces in it';
    return { isOwn: true, problem: why + ', so the price list has no total and you type the price.' };
  }
  if (code === 'UNAVAILABLE') {
    const names = detail.slugs.map(function (slug) {
      const product = findProduct_(prices.list.products, slug);
      return product ? clean_(String(product.name || slug), 'line') : slug;
    });
    return { problem: 'Not for sale now, or a piece in it is not: ' + names.join(', ') + '. Type 2 for other pieces, or price if you make it all the same.' };
  }
  return { problem: 'The choices for a piece changed in the shop. Type 2 and choose again.' };
}

/** The order as the site would send it, from values that are checked already. */
function orderOf_(draft, amounts) {
  return Object.assign(
    {
      items: draft.lines,
      customer: { name: draft.name, phone: draft.phone, address: draft.address, pincode: draft.pincode },
      clientTotals: amounts,
    },
    draft.extras,
  );
}

/** The owner's own price, with a reason. False: she closed a window, and nothing is changed. */
function askOwnPrice_(ui, draft, listed) {
  const max = ACTIONS_['order.create'].fields['clientTotals.total'].max;
  const isTaken = draft.address === '';
  const usual = listed ? listed.itemsSubtotal - listed.discount + listed.wrapFee : undefined;
  const goods = askMoney_(ui, OFFSITE_, 'Price of all pieces together in \u20b9, without delivery.', 1, max - 1, usual);
  if (!goods) return false;
  const delivery = askMoney_(ui, OFFSITE_, 'Delivery in \u20b9.', 0, max - goods.value, isTaken ? 0 : listed ? listed.delivery : undefined);
  if (!delivery) return false;
  const reason = askUntil_(ui, 'Why is this not the price of the shop? Only you see it.' + (isTaken ? ' Empty means: taken along.' : ''), function (typed) {
    const value = typed === '' && isTaken ? 'taken along' : cleanValue_(typed, { rule: 'line', min: 3, max: 200 });
    return value ? { value: value } : { problem: 'Type a reason in 3 to 200 signs.' };
  });
  if (!reason) return false;
  draft.own = { goods: goods.value, delivery: delivery.value, reason: reason.value };
  return true;
}

/* ------------------------------ The last window ------------------------------ */

/** Shows everything with its total until she saves it, corrects a line, or stops. Gives the last text. */
function finishDraft_(ui, draft, run) {
  let notice = '';
  let priced = priceDraft_(draft, run);
  if (priced.isOwn && askOwnPrice_(ui, draft, priced.listed)) priced = priceDraft_(draft, run);
  for (;;) {
    const typed = ask_(ui, OFFSITE_, (notice ? notice + '\n\n' : '') + draftWords_(draft, priced, run));
    notice = '';
    if (typed === null) {
      if (isStopping_(ui, draft)) return draft.isTried ? UNSURE_ : '';
    } else if (typed === '' && priced.amounts) {
      const end = saveDraft_(ui, draft, priced, run);
      if (end.text !== undefined) return end.text;
      notice = end.notice;
      if (draft.isTried) continue; // the same order with the same total, also while the price list cannot be read
    } else if (/^price$/i.test(typed) || (typed === '' && priced.isOwn)) {
      askOwnPrice_(ui, draft, priced.listed || (draft.own ? undefined : priced.amounts));
    } else if (/^list$/i.test(typed)) {
      draft.own = null;
    } else if (own_(QUESTIONS_, typed)) {
      QUESTIONS_[typed](ui, draft, run);
    } else if (typed !== '') {
      notice = '"' + typed.slice(0, 60) + '" is not one of the numbers or words below.';
    }
    priced = priceDraft_(draft, run);
  }
}

function draftWords_(draft, priced, run) {
  const extras = draft.extras;
  const extraWords = [
    extras.giftWrap ? 'gift wrap' + (draft.own ? ' (in your price)' : '') : '',
    extras.offerCode ? 'code ' + extras.offerCode + codeWords_(draft, priced) : '',
    extras.giftMessage ? 'message: ' + extras.giftMessage : '',
    extras.note ? 'note: ' + extras.note : '',
  ].filter(Boolean);
  const words = [
    (draft.isTried ? '' : 'Nothing is saved yet. ') + 'Is all of this right?',
    '',
    '1  ' + draft.channel[1],
    '2  ' + pieceWords_(draft, priced, run).join('\n    '),
    '3  ' + draft.name,
    '4  ' + draft.phone,
    '5  ' + (draft.address === '' ? 'No address, the customer takes it along' : draft.address + ', ' + draft.pincode),
    '6  Extras: ' + (extraWords.join('; ') || 'none'),
    '',
  ];
  const a = priced.amounts;
  if (!a) return words.concat(priced.problem, '', 'Type a number to change that line, or price to type a price yourself.').join('\n');
  words.push('Pieces: \u20b9' + a.itemsSubtotal);
  if (a.discount > 0) words.push('Discount: \u20b9' + a.discount + (priced.offerLabel ? ' (' + priced.offerLabel + ')' : ''));
  words.push('Delivery: \u20b9' + a.delivery);
  if (a.wrapFee > 0) words.push('Gift wrap: \u20b9' + a.wrapFee);
  words.push('TOTAL: \u20b9' + a.total);
  if (draft.own) {
    words.push('This is your own price: ' + draft.own.reason + '.' + (priced.listed ? ' The shop says \u20b9' + priced.listed.total + '; type list to take that.' : ''));
  }
  if (priced.isOld) words.push('The site did not answer just now, so these are its last known prices.');
  return words.concat('', 'OK saves it. To change something, first type the number of its line, or price for another price.').join('\n');
}

function codeWords_(draft, priced) {
  if (draft.own) return ' (not used with your own price)';
  if (!priced.amounts || priced.codeStatus === 'applied') return '';
  const why = {
    unknown: 'there is no such code', 'not-started': 'it has not started yet', expired: 'it has ended', 'below-minimum': 'the order is too small for it',
    'no-full-price': 'all pieces are reduced already', 'not-better': 'another offer is as good or better',
  };
  return ' (not used: ' + (own_(why, priced.codeStatus) || 'it does not fit') + ')';
}

/** One line for each piece, with the names of the shop. */
function pieceWords_(draft, priced, run) {
  if (draft.other) return [draft.other.text];
  const prices = pricesNow_(run);
  return draft.lines.map(function (line, i) {
    const product = (prices && findProduct_(prices.list.products, line.slug)) || { slug: line.slug, name: line.slug };
    const choices = choicesOf_(product).map(function (field) {
      return (field.label || field.id) + ': ' + line.personalisation[field.id];
    });
    const price = priced.lines && priced.lines[i] ? ', \u20b9' + priced.lines[i].lineTotal : '';
    return line.qty + ' \u00d7 ' + clean_(String(product.name || product.slug), 'line') + (choices.length > 0 ? ' (' + choices.join('; ') + ')' : '') + price;
  });
}

/* ------------------------------ Saving ------------------------------ */

/**
 * { text } when the order is in the Sheet, { notice } to show the last window again. A fault never costs what she typed.
 * approved: the reference of the twin she knows of, when this is not the first look. null is no twin, '' one whose
 * reference is empty.
 */
function saveDraft_(ui, draft, priced, run, approved) {
  let known = approved === undefined ? null : approved;
  let isNews = false;
  try {
    const twin = findTwin_(draft, priced.amounts.total);
    // The Sheet was read just now: what a try before this one did is known.
    draft.isTried = false;
    if (twin && !twin.isMine && twin.ref !== known && !isOneMore_(ui, twin)) {
      return { notice: 'Nothing was saved. If it is the same order, close this window: it is there as ' + twinName_(twin) + '.' };
    }
    const work = draftWork_(draft, priced, run, new Date());
    if (twin && twin.isMine && twin.payloadHash === work.hash) return { text: savedWords_(twin) };
    if (twin && twin.isMine) {
      return { text: twin.ref + ' was saved at the first try, \u20b9' + twin.total + '. What changed after that is not in it. Correct its row, or for another total set it to Cancelled and log a new order.' };
    }
    known = twin ? twin.ref : null;
    // Another window can have saved it since that look, and nobody asked her about that one yet.
    work.lastLook = function () {
      const last = findTwin_(draft, priced.amounts.total);
      isNews = Boolean(last) && last.ref !== known;
      if (isNews) throw new Error('one more look');
    };
    draft.isTried = true;
    const row = createOnce_(work, run);
    draft.isTried = false;
    return { text: savedWords_(row) };
  } catch (err) {
    if (isNews) {
      draft.isTried = false; // nothing is written yet: look and ask again
      return saveDraft_(ui, draft, priced, run, known);
    }
    if (err && err.reply) {
      draft.isTried = false; // every refusal comes before the row is written
      if (err.name === 'PRICE') return { notice: 'Nothing was saved: the price in the shop changed just now. Look at the new total.' };
      return { notice: 'Nothing was saved. ' + (own_(FAULT_WORDS_, err.name) || 'The price list or a piece changed just now. Look at everything again.') };
    }
    if (!draft.isTried) return { notice: 'Nothing was saved: Google did not answer. Press OK to try again.' };
    return { notice: 'Google did not answer, so it is not sure whether this order was saved. Press OK once more: it is never saved twice.' };
  }
}

/** The reference, or where to look when somebody emptied it. */
function twinName_(twin) {
  return String(twin.ref).trim() || 'the order without a reference in row ' + twin.row + ' of ' + timeWords_(twin.createdAt) + ', \u20b9' + twin.total;
}

function isOneMore_(ui, twin) {
  const name = twinName_(twin);
  const text =
    name.charAt(0).toUpperCase() + name.slice(1) + ', from the same phone with the same total, was saved at ' + timeWords_(twin.createdAt) + '. Its status is "' + twin.status +
    '".\n\nIs this one more order?';
  return ui.alert(OFFSITE_, text, ui.ButtonSet.YES_NO) === ui.Button.YES;
}

/**
 * An order of the last day with the same phone and total: typed before a fault, or placed on the site by the customer.
 * isMine: it was saved from this very window.
 */
function findTwin_(draft, total) {
  SpreadsheetApp.flush();
  const rows = readRows_(openTab_('Orders'), ['ref', 'key', 'payloadHash', 'createdAt', 'phone', 'total', 'status']);
  const mine = rows.filter(function (row) {
    return row.key === draft.key;
  })[0];
  if (mine) return Object.assign({ isMine: true }, mine);
  const since = Date.now() - 24 * 60 * 60 * 1000;
  return rows
    .filter(function (row) {
      return phoneDigits_(row.phone) === draft.phone && row.total === total && isDate_(row.createdAt) && row.createdAt > since;
    })
    .pop();
}

/** The work for createOnce_, on top of that of order.create. */
function draftWork_(draft, priced, run, now) {
  const typed = orderOf_(draft, priced.amounts);
  // Once more all the checks of a message from the site. Without an address there is no such message.
  const order = draft.own ? typed : readFields_(typed, 'order.create');
  const work = orderWork_(draft.key, payloadHash_([draft.channel[0], typed, draft.other || null, draft.own || null]), order, now);
  work.isByOwner = true;
  work.counts = function () {
    return false; // the limit of a day is for strangers
  };
  work.prepare = function () {
    work.priced = draft.own ? ownPriced_(draft, priced, run) : priceOrder_(work, run);
  };
  work.reply = function (row) {
    return row;
  };
  const rowOf = work.row;
  work.row = function (ref) {
    const row = Object.assign(rowOf(ref), { channel: draft.channel[0], check: '' });
    if (!draft.own) return row;
    const lastDay = indiaDay_(now.getTime() + NUMBERS_.quoteDays * 24 * 60 * 60 * 1000);
    return Object.assign(row, { quoteValidUntil: lastDay, ownerNotes: 'Own price: ' + draft.own.reason });
  };
  return work;
}

/** An own price is one line "quote", as for "Quote a request": the parts of it have no price of their own. */
function ownPriced_(draft, priced, run) {
  const pieces = draft.other
    ? draft.other.pieces
    : draft.lines.reduce(function (sum, line) {
        return sum + line.qty;
      }, 0);
  const goods = draft.own.goods;
  const product = { name: pieceWords_(draft, {}, run).join('; '), pieces: pieces };
  const line = { item: { slug: 'quote', qty: 1, personalisation: {} }, product: product, price: { unitPrice: goods, lineTotal: goods } };
  return { amounts: priced.amounts, offerLabel: null, lines: [line] };
}

/** The last text: the reference, and the message for the customer. */
function savedWords_(saved) {
  // What stands in the Sheet now. When only this look fails, what was written.
  const row = soft_(function () {
    SpreadsheetApp.flush();
    return findOrder_(openTab_('Orders'), saved.ref, '');
  }, saved);
  let link;
  try {
    link = paymentMessage_(Object.assign({ quoteValidUntil: '' }, row));
  } catch (err) {
    link = '\n\n' + ((err && err.tell) || 'The payment link could not be made just now: choose Make payment link for it.');
  }
  return row.ref + ' is saved, \u20b9' + row.total + '.\n\nPaid already? Choose Mark paid for it.' + link;
}
