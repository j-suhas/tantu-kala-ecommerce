/** Small pieces that both request forms use. */
import type { ComponentChildren } from 'preact';
import { whatsappLink } from '../../lib/whatsapp';
import { PROBLEM, type Shot } from './useRequest';

export const Bad = ({ id, children }: { id?: string; children: ComponentChildren }) => (
  <p class="rq-err" id={id}><span class="rq-ic" aria-hidden="true">!</span><span>{children}</span></p>
);
export const Good = ({ children }: { children: ComponentChildren }) => (
  <p class="rq-good"><span aria-hidden="true">✓</span><span>{children}</span></p>
);
/** It is read out, and the page puts the focus on it. */
export const Problem = ({ title, seen, children }: { title: string; seen?: boolean; children?: ComponentChildren }) => (
  <div class="rq-notice rq-notice-problem" role={seen ? undefined : 'alert'} id={PROBLEM} tabIndex={-1}>
    <span class="rq-ic" aria-hidden="true">!</span>
    <div><strong>{title}</strong>{children}</div>
  </div>
);
export const WhatsApp = (p: { text: string; second?: boolean; link?: boolean; testid: string; children: ComponentChildren }) => (
  <a class={p.link ? 'rq-link' : p.second ? 'rq-btn rq-btn-second' : 'rq-btn'} href={whatsappLink(p.text)} target="_blank" rel="noopener noreferrer" data-testid={p.testid}>
    {p.children}
  </a>
);

export const Row = ({ shot, i, side, children }: { shot: Shot; i: number; side?: ComponentChildren; children?: ComponentChildren }) => (
  <li class="rq-photo" data-testid="photo" data-state={shot.state}>
    <img src={shot.preview} alt="" width="56" height="56" />
    <div>
      <div class="rq-photo-top"><b>Photo {i + 1}</b>{side}</div>
      {children}
    </div>
  </li>
);
