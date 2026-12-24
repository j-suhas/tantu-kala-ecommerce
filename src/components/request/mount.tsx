/** Starts the form on /custom-order/ (from src/scripts/site.ts, only while REQUESTS_OPEN is true). */
import { render } from 'preact';
import RequestApp from './RequestApp';

const root = document.getElementById('request')!;
root.replaceChildren(); // the "getting ready" part of the page
render(<RequestApp />, root);
