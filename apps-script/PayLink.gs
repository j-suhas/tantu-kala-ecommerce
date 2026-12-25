/**
 * Payment links (LLD-06 sections 3 and 6, D-66 B-3): "Make payment link" in the menu, and order.payInfo, which tells
 * the page of that link the amount. Both ask payState_, so a link is made only for what can be paid.
 */

/** The address of the live shop (LLD-06 section 6). Only the live copy makes links to it, and it makes no others. */
var LIVE_SITE_ = 'https://tantukala.embox.in';

/** The token of a payment link: for one order, and the same every time. */
function payToken_(ref) {
  const secret = tokenSecret_();
  // The example secrets of the repository start with "fake", and anybody can read those.
  if (!isTestCopy_() && /^fake/i.test(secret)) stop_(serverError_(false), 'SECRET');
  return token_('pay', ref, '');
}

/**
 * What a customer may do with this order now: { amount } to pay, or { code }: ALREADY_PAID, CLOSED, BAD_ROW, or
 * BAD_AMOUNT when the amounts do not fit (R-08).
 */
function payState_(row) {
  if (STATUSES_.Orders.indexOf(row.status) === -1) return { code: 'BAD_ROW' };
  if (row.status === 'Cancelled' || row.status === 'Expired') return { code: 'CLOSED' };
  // Set back to Placed by hand while its payment is still noted: it was paid.
  if (row.status !== 'Placed' || row.paymentRef !== '') return { code: 'ALREADY_PAID' };
  if (row.quoteValidUntil !== '') {
    const lastDay = dayOf_(row.quoteValidUntil);
    if (lastDay === null) return { code: 'BAD_ROW' };
    if (indiaDay_(Date.now()) > lastDay) return { code: 'CLOSED' };
  }
  const max = ACTIONS_['order.create'].fields['clientTotals.total'].max;
  const items = own_(groupItems_(), row.ref);
  const isRight = addsUp_(row) && isWhole_(row.total, 1, max) && (!items || items.sum === row.itemsSubtotal);
  return isRight ? { amount: row.total } : { code: 'BAD_AMOUNT' };
}

/* ------------------------------ order.payInfo ------------------------------ */

/** The amount and nothing else: the payee is never part of a reply (R-05). */
function payInfo_(message) {
  const action = 'order.payInfo';
  const given = readLookup_(message, action);
  // The token first. Until it is right the Sheet stays closed, so no reply shows which references exist.
  checkToken_(action, payToken_(given.ref), given.payToken);
  const state = payState_(findOrder_(openTab_('Orders'), given.ref, action));
  if (state.amount) return ok_({ amount: state.amount });
  if (state.code === 'BAD_ROW' || state.code === 'BAD_AMOUNT') stop_(serverError_(false), 'BAD_ROW');
  return stop_(error_(state.code), state.code);
}

/* ------------------------------ Make payment link ------------------------------ */

function makePaymentLink() {
  ownerTask_('Make payment link', makePaymentLink_);
}

function makePaymentLink_(ui) {
  const order = chosenOrder_(ui, 'Make payment link');
  if (!order) return '';
  const state = payState_(order);
  if (!state.amount) return 'No link was made: ' + noLinkWords_(order, state.code);
  return orderWords_(order) + paymentMessage_(order);
}

/** For an order that can be paid: the text to copy. It holds no name, phone or address. */
function paymentMessage_(order) {
  const lines = ['Your Tantu Kala order ' + order.ref + ': \u20b9' + order.total, 'Pay by UPI here: ' + payUrl_(order.ref)];
  if (order.quoteValidUntil !== '') lines.push('This price is for you until ' + dayOf_(order.quoteValidUntil) + '.');
  return '\n\nCopy this for the customer:\n\n' + lines.join('\n');
}

/** Reference and token stand behind the #, which a browser does not send to any server (R-24). */
function payUrl_(ref) {
  try {
    return paySite_() + '/pay/#ref=' + ref + '&t=' + payToken_(ref);
  } catch (err) {
    if (err && err.name === 'SITE_URL') {
      say_(
        'No link was made: SITE_URL and ENV in the Script Properties do not fit. The live copy has ENV production and the address of ' +
          'the shop, the test copy has ENV test and another address. See the setup list in the README.',
      );
    }
    if (err && err.name === 'SECRET') {
      say_('No link was made: PAY_TOKEN_SECRET in the Script Properties is missing, too short or an example. See the setup list in the README.');
    }
    throw err;
  }
}

/** SITE_URL, when it belongs to this copy: a test order never leads to the live shop, and a real one nowhere else. */
function paySite_() {
  const site = siteUrl_();
  const env = prop_('ENV').trim().toLowerCase();
  const isLiveHost = site.toLowerCase().indexOf(LIVE_SITE_.split('//')[1]) !== -1;
  const isRight = env === 'production' ? site === LIVE_SITE_ : env === 'test' && !isLiveHost;
  if (!isRight) stop_(serverError_(false), 'SITE_URL');
  return site;
}

/** Why there is no link, and what to do. */
function noLinkWords_(row, code) {
  const is = row.ref + ' is "' + row.status + '"';
  if (code === 'BAD_AMOUNT') {
    return 'the amounts of ' + row.ref + ' do not fit together, or not with its rows in OrderItems. Look in File, Version history, for the right amounts.';
  }
  if (code === 'BAD_ROW') return is + ', and its status or its quoteValidUntil cannot be right. Put in the right one first.';
  if (code === 'ALREADY_PAID') {
    if (row.status === 'Payment claimed') {
      return is + ': the customer says it is paid. Look in your UPI app, then choose Mark paid. No money there? Set the status to Placed and try again.';
    }
    if (row.status === 'Placed') return is + ', but a payment is noted in paymentRef. Look at that payment first, see Mark paid in the README.';
    return is + ', so there is nothing to pay.';
  }
  // This customer has no "I've paid" button, so a closed order may well be a paid one (R-09).
  if (row.status !== 'Placed' && row.paymentRef !== '') return is + ', and a payment is noted in paymentRef. If you sent it back and the customer orders again, log a new order.';
  const look = row.status === 'Placed' ? '' : ' First look in your UPI app: did the money come' + (row.claimedAt === '' ? '' : ', as the customer said') + '? Then choose Mark paid.';
  const lastDay = row.quoteValidUntil === '' ? null : dayOf_(row.quoteValidUntil);
  const isOver = row.quoteValidUntil !== '' && (lastDay === null || indiaDay_(Date.now()) > lastDay);
  const steps = (isOver ? ['type a new last day in quoteValidUntil, like 2026-01-31'] : []).concat(row.status === 'Placed' ? [] : ['set the status to Placed']);
  const request = quotedIn_(row);
  const isThere = request !== '' && readRows_(openTab_('Requests'), ['id']).some(function (line) {
    return line.id === request;
  });
  if (isThere) {
    const over = row.status === 'Placed' ? 'the price of ' + row.ref + ' was good until ' + lastDay : is;
    return over + '.' + (look || ' First look in your UPI app: did the money come? Then choose Mark paid.') + ' Not paid, and the customer still wants it? Then choose Quote a request for ' + request + '.';
  }
  const why = row.status === 'Placed' ? 'the price of ' + row.ref + ' was good until ' + lastDay : is;
  return why + '.' + look + (look ? ' Not paid, and the customer' : ' If the customer') + ' still gets it at this price' + (look ? '? Then ' : ', ') + steps.join(', then ') + ', and try again.';
}
