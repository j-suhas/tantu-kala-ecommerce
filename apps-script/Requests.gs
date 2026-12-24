/**
 * request.create: a wish for a custom piece, or a bag for many people (REQ-1 to REQ-4, LLD-06 section 3). It is a
 * question and not an order: no price, no payment. The photos come after it, one by one (Uploads.gs).
 */

function createRequest_(message, run) {
  const key = readKey_(message);
  const request = readFields_(message.payload, 'request.create');
  if (!request.description && !(request.type === 'bulk' && request.cart)) badField_('description');
  tokenSecret_(); // without it there are no upload tokens, so nothing may be saved
  const work = {
    key: key,
    hash: payloadHash_(message.payload),
    now: new Date(run.startedAt),
    action: 'request.create',
    tab: openTab_('Requests'),
    id: 'id',
    prefix: 'RQ',
    limit: 'request',
    fullWord: 'REQUEST_DAY',
    columns: [],
    prepare: function () {
      checkOpen_('REQUESTS_OPEN');
      checkDay_(work);
    },
    isSame: function (row) {
      const mine = requestRow_(work, request, row.id);
      return ['name', 'phone', 'description', 'cart', 'address'].every(function (column) {
        return String(row[column]) === String(mine[column] || '');
      });
    },
    reply: function (row) {
      return requestReply_(row, request.photoCount);
    },
    counts: function (row) {
      return row.key !== ''; // one that the owner wrote down herself has none
    },
    row: function (id) {
      return requestRow_(work, request, id);
    },
    mail: requestEmail_,
  };
  return createOnce_(work, run);
}

/** One token for each photo, in the order of `index`. The same every time, so a repeat gets the same ones. */
function requestReply_(row, photoCount) {
  if (!matches_('requestId', String(row.id))) stop_(serverError_(false), 'BAD_ROW');
  const tokens = [];
  for (let i = 0; i < photoCount; i++) tokens.push(token_('upload', row.id, i));
  return ok_({ requestId: row.id, uploadTokens: tokens });
}

function requestRow_(work, request, id) {
  const contact = request.contact;
  const delivery = request.delivery || {};
  const phone = '+91' + contact.phone;
  return {
    id: id,
    key: work.key,
    payloadHash: work.hash,
    type: request.type,
    createdAt: work.now,
    name: contact.name,
    phone: phone,
    email: contact.email,
    company: contact.company,
    quantity: request.quantity === undefined && request.cart ? pieces_(request.cart) : request.quantity,
    budget: request.budget,
    occasion: request.occasion,
    neededBy: request.neededBy,
    description: request.description,
    cart: cartText_(request.cart || []),
    address: delivery.address,
    pincode: delivery.pincode,
    city: delivery.city,
    state: delivery.state,
    photoCount: request.photoCount,
    status: 'New',
    check: mark_('request', phone),
  };
}

/** For a bag sent without a quantity: "Quote a request" would take an empty cell for one piece. */
function pieces_(cart) {
  return cart.reduce(function (sum, line) {
    return sum + line.qty;
  }, 0);
}

/** The bag as it was sent, one line for each piece, also when it is sold out: the owner prices it by hand. */
function cartText_(cart) {
  return cart
    .map(function (line) {
      const choices = line.personalisation || {};
      const words = Object.keys(choices).map(function (name) {
        return name + ': ' + choices[name];
      });
      return line.qty + ' \u00d7 ' + line.slug + (words.length > 0 ? ' (' + words.join('; ') + ')' : '');
    })
    .join('\n');
}

/** Subject and body for one request (REQ-4, D-66). No words of the customer, no name, phone or address (R-28). */
function requestEmail_(row, link) {
  const title = 'New request ' + row.id;
  const photos = row.photoCount > 0 ? row.photoCount + ', they come in after this email, one by one' : 'none';
  const lines = [
    title,
    '',
    'Type: ' + row.type,
    'Photos: ' + photos,
    'Needed by: ' + (row.neededBy || 'not given'),
    '',
    'What the customer wrote, name and phone are in the Sheet' + (link ? ':\n' + link : '.'),
    '',
    'This is a question and not an order: nothing is paid.',
  ];
  return { subject: title + ', ' + row.type, body: lines.join('\n') };
}
