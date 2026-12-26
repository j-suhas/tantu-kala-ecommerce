/**
 * The one entrance for v2 messages (LLD-06 section 2). Every message goes through the same steps, and
 * every reply has the form of LLD-05 section 2 with fixed words: nothing that was sent comes back (R-27).
 */

var MESSAGES_ = {
  again: 'Something went wrong on our side. Please try again, or message us on WhatsApp.',
  never: 'We cannot do this on the site just now. Please message us on WhatsApp.',
  key: 'We may already have this with other details. Please message us on WhatsApp.',
  INVALID_FIELD: 'Please check this detail and try again.',
  PRICE_CHANGED: 'Prices were updated. Please check your new total.',
  UNAVAILABLE: 'A piece in your cart is not available now. Remove it to continue.',
  QUOTE_REQUIRED: 'This order needs a quote. You pay nothing now.',
  RATE_LIMITED: 'Too many tries just now. Please wait a few minutes, or message us on WhatsApp.',
  NOT_FOUND: 'Not available.',
  ALREADY_PAID: 'We have this order as paid, or we are checking it. Please do not pay again. If you have not paid yet, message us on WhatsApp.',
  CLOSED: 'This payment link has closed.',
};

/** NOT_FOUND says one sentence for each action, whatever was wrong (LLD-05 section 4). */
var NOT_FOUND_ = {
  'order.claimPaid': 'We could not find an order with those details.',
  'order.payInfo': 'This payment link is not valid.',
  'order.status': 'We could not find an order with those details.',
  'request.uploadPhoto': 'This photo could not be added. Please send it on WhatsApp.',
};

/* ------------------------------ Replies ------------------------------ */

function ok_(data) {
  return { ok: true, data: data, serverTime: new Date().toISOString() };
}

/** `extra` holds `field` or `detail`. */
function error_(code, extra) {
  const error = { code: code, message: MESSAGES_[code], retryable: code === 'RATE_LIMITED' };
  Object.keys(extra || {}).forEach(function (k) {
    error[k] = extra[k];
  });
  return { ok: false, error: error };
}

function notFound_(action) {
  const reply = error_('NOT_FOUND');
  reply.error.message = own_(NOT_FOUND_, action) || reply.error.message;
  return reply;
}

function serverError_(retryable) {
  const message = retryable ? MESSAGES_.again : MESSAGES_.never;
  return { ok: false, error: { code: 'SERVER', message: message, retryable: retryable } };
}

function badKey_() {
  const reply = error_('INVALID_FIELD', { field: 'key' });
  reply.error.message = MESSAGES_.key;
  return reply;
}

/** Ends the work on this message with a reply. `name` is a fixed word for the Log tab. */
function stop_(reply, name) {
  throw { reply: reply, name: name };
}

/* ------------------------------ Steps ------------------------------ */

/** The handler of an action. The others answer SERVER until their task builds them. */
function handlerOf_(action) {
  switch (action) {
    case 'order.create':
      return createOrder_;
    case 'order.claimPaid':
      return claimPaid_;
    case 'order.payInfo':
      return payInfo_;
    case 'order.status':
      return orderStatus_;
    case 'request.create':
      return createRequest_;
    case 'request.uploadPhoto':
      return uploadPhoto_;
    case 'event.log':
      return logEvents_;
    case 'campaign.remaining':
      return campaignRemaining_;
    case 'site.export':
      return exportSite_;
    default:
      return null;
  }
}

/** Takes the body as text, gives the reply as text. Never throws. */
function routePost_(body) {
  // What is known about this message, for the Log tab. kind: refused, spam, other, saved or silent.
  // after: work for when the reply is known.
  const run = { startedAt: Date.now(), action: 'unknown', kind: 'refused', buildId: '', error: '', after: [] };
  let reply;
  try {
    reply = answer_(body, run);
  } catch (err) {
    if (err && err.reply) {
      reply = err.reply;
      run.error = err.name;
    } else {
      reply = serverError_(true);
      run.error = 'UNEXPECTED'; // never the text of the exception: it can quote the message
    }
  }
  run.after.forEach(function (work) {
    soft_(work);
  });
  logMessage_(run, reply);
  if (SETUP_FAULTS_.indexOf(run.error) !== -1) soft_(tellSetupFault_);
  return ContentService.createTextOutput(JSON.stringify(reply)).setMimeType(ContentService.MimeType.JSON);
}

function answer_(body, run) {
  const message = readEnvelope_(body, run);
  if (message.hp !== undefined && message.hp !== '') {
    run.kind = 'spam';
    return ok_({});
  }
  run.kind = 'other';
  if (typeof message.buildId === 'string' && message.buildId.length <= ENVELOPE_.buildId.max) {
    if (matches_('buildId', message.buildId)) run.buildId = message.buildId;
  }
  const handler = handlerOf_(run.action);
  if (!handler) stop_(serverError_(false), 'NOT_BUILT');
  return handler(message, run);
}

/** Steps 1 and 2: size, JSON, version, action. Everything that is wrong gets one and the same reply. */
function readEnvelope_(body, run) {
  const refuse = function (name) {
    stop_(serverError_(false), name);
  };
  if (typeof body !== 'string' || body.length > MAX_BODY_.beforeParsing) refuse('TOO_LONG');
  let message = null;
  try {
    message = JSON.parse(body);
  } catch (err) {
    refuse('NOT_JSON');
  }
  if (!isObject_(message)) refuse('NOT_A_MESSAGE');
  if (isTooDeep_(message)) refuse('TOO_DEEP');
  if (own_(message, 'v') === undefined) {
    run.action = 'legacy';
    refuse('OLD_FORMAT');
  }
  const action = own_(message, 'action');
  if (typeof action !== 'string' || !own_(ACTIONS_, action)) refuse('NO_ACTION');
  run.action = action;
  if (body.length > (own_(MAX_BODY_, action) || MAX_BODY_.other)) refuse('TOO_LONG');
  if (message.v !== 1 || !isObject_(own_(message, 'payload'))) refuse('NOT_A_MESSAGE');
  return { key: own_(message, 'key'), hp: own_(message, 'hp'), buildId: own_(message, 'buildId'), payload: message.payload };
}

/** More than 20 levels: no action has more than 6, and a function that calls itself would break off. */
function isTooDeep_(message) {
  let level = [message];
  for (let depth = 0; level.length > 0; depth++) {
    if (depth === 20) return true;
    const next = [];
    level.forEach(function (value) {
      Object.keys(value).forEach(function (k) {
        if (value[k] !== null && typeof value[k] === 'object') next.push(value[k]);
      });
    });
    level = next;
  }
  return false;
}

/** The idempotency key, or a stop with the reply for a bad one. */
function readKey_(message) {
  const key = message.key;
  if (typeof key !== 'string' || key.length !== ENVELOPE_.key.max || !matches_('token', key)) {
    stop_(badKey_(), 'KEY');
  }
  return key;
}

/** The fields of a lookup: a bad one gets the same NOT_FOUND as a wrong one, and says nothing. */
function readLookup_(message, action) {
  try {
    return readFields_(message.payload, action);
  } catch (err) {
    if (err && err.reply) stop_(notFound_(action), 'FIELD');
    throw err;
  }
}
