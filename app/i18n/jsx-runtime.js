// React's own JSX runtime, with each element's words looked up first (words.js).
import * as React from 'react/jsx-runtime';
import { inWords } from './words.js';

export const Fragment = React.Fragment;
export const jsx = (type, props, key) => React.jsx(type, inWords(type, props), key);
export const jsxs = (type, props, key) => React.jsxs(type, inWords(type, props), key);
