/**
 * A browser that translates a page puts its own elements in place of the texts. Preact goes on writing into the texts it made,
 * which nobody sees any more: the button said ₹489 and ₹830 was ordered. So here every text gets an element that is known by
 * the text (`key`): another text is a new element, which takes the old one away with all that the browser put into it. The
 * element around it stays, with its focus, its listeners and what a screen reader listens to.
 * Import it before anything is drawn. It works for the whole page.
 */
import { Fragment, h, options, type VNode } from 'preact';

const TAG = 'tk-t';
const before = options.vnode;
options.vnode = (v: VNode<any>) => {
  const { type, props } = v;
  if ((type === Fragment || typeof type === 'string') && type !== TAG && type !== 'option' && props.children != null) {
    let text = '';
    const out: unknown[] = [];
    const end = () => {
      // Without a letter it is an amount or a count: nothing to translate. (`false` writes translate="no".)
      if (text) out.push(h(TAG as 'i', { key: text, translate: /\p{L}/u.test(text) || !/\d/.test(text) ? undefined : false }, text));
      text = '';
    };
    for (const child of [].concat(props.children) as unknown[]) {
      if (typeof child === 'string' || typeof child === 'number') text += child;
      else {
        end();
        out.push(child);
      }
    }
    end();
    props.children = out;
  }
  before?.(v);
};
