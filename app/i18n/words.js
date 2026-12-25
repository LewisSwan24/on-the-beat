// The words of one element, in the language drawn now (index.js). Used by the JSX runtime for every element the pages make.

import { Fragment } from 'react/jsx-runtime';
import { langNow, tr } from './index.js';

const SPOKEN = ['aria-label', 'placeholder', 'title', 'alt'];
// Never looked up: an icon's name (it is drawn as the icon), and the wristband's own words, which its screen shows in English.
const RAW = /(^| )(ms|big|small-w|num|key-name|mini-big|mini-small|codew)( |$)/;
const raw = (type, props) => type === 'text' || props.translate === 'no' || (typeof props.className === 'string' && RAW.test(props.className));
const isText = (x) => typeof x === 'string' || typeof x === 'number';

/**
 * Children with their text looked up. Text split by places ("question {n} of {total}") reaches an element as pieces, and
 * another language orders them its own way, so pieces side by side are read as one line. That line takes the first piece's
 * place and leaves the others empty: every child stays where React had it.
 */
function said(children) {
  if (typeof children === 'string') return tr(children);
  if (!Array.isArray(children)) return children;
  let out = null;
  for (let i = 0; i < children.length; i += 1) {
    if (!isText(children[i])) continue;
    let end = i + 1;
    while (end < children.length && isText(children[end])) end += 1;
    const line = children.slice(i, end).join('');
    const now = tr(line);
    if (now !== line) {
      out ??= [...children];
      out[i] = now;
      for (let k = i + 1; k < end; k += 1) out[k] = null;
    }
    i = end - 1;
  }
  return out ?? children;
}

export function inWords(type, props) {
  if (langNow() === 'en' || !props || (typeof type !== 'string' && type !== Fragment) || raw(type, props)) return props;
  let out = props;
  const children = said(props.children);
  if (children !== props.children) out = { ...out, children };
  for (const k of SPOKEN) {
    if (typeof props[k] !== 'string') continue;
    const now = tr(props[k]);
    if (now !== props[k]) out = out === props ? { ...props, [k]: now } : Object.assign(out, { [k]: now });
  }
  return out;
}
