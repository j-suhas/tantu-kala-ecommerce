/** The screen while the order is looked up. The built page holds it too, so nothing jumps when the script starts. */
import { whatsappLink } from '../../lib/whatsapp';
import { WORDS, question } from './view';

export const HEADING = 'pl-title';

const Opening = () => (
  <div class="pl-page co-narrow" data-testid="paylink" data-view="opening">
    <h1 id={HEADING} tabIndex={-1}>{WORDS.opening[0]}</h1>
    <p role="status">{WORDS.opening[1]}</p>
    <button class="co-btn" type="button" aria-busy="true" aria-disabled="true"><span class="co-spin" aria-hidden="true" />Loading</button>
    <a class="co-link" href={whatsappLink(question('opening'))} target="_blank" rel="noopener noreferrer">Not loading? Message us on WhatsApp</a>
  </div>
);
export default Opening;
