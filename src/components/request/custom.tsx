/** The custom order form, /custom-order/ (LLD-05 section 8). */
import PhotoField from './PhotoField';
import { start } from './mount';
import { FIELDS, LIMITS, buildRequest, check, failedMessage, formMessage, formOf, holds, pathOf, TAB, todayInIndia, type Field } from './request';

start({
  type: 'custom',
  slot: TAB,
  blank: () => ({}),
  fields: () => FIELDS,
  path: (field) => pathOf(field as Field),
  labels: {
    description: 'What would you like made?', quantity: 'How many', occasion: 'Occasion', neededBy: 'Needed by', budget: 'Budget',
    name: 'Name', phone: 'Phone (WhatsApp)', email: 'Email',
  },
  listed: (field) => (field === 'description' ? 'What you would like made' : undefined),
  check: (field, typed) => check(field as Field, typed),
  build: buildRequest,
  formOf,
  holds,
  words: (payload) => payload.description,
  ask: formMessage,
  failed: failedMessage,
  send: 'Send request',
  sent: 'Request sent',
  Fields: (field, app) => (
    <>
      {field('description', { hint: 'Colours, size, who it is for.', needed: true, rows: 4, max: LIMITS.description[1] })}
      <PhotoField app={app} label="Photos of the idea" />
      {field('quantity', { attrs: { inputmode: 'numeric' } })}
      {field('occasion')}
      {field('neededBy', { attrs: { type: 'date', min: todayInIndia(Date.now()), ref: app.day } })}
      {field('budget')}
    </>
  ),
});
