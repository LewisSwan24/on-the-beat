// The same for `npm run dev`.
import * as React from 'react/jsx-dev-runtime';
import { inWords } from './words.js';

export const Fragment = React.Fragment;
export const jsxDEV = (type, props, ...rest) => React.jsxDEV(type, inWords(type, props), ...rest);
