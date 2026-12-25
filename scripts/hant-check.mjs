// ON THE BEAT — is every line of the app's Chinese whole in Traditional?
//
//   node scripts/hant-check.mjs
//
// app/i18n/hant.js turns zh.js into Traditional by a table of the characters zh.js uses. A new line may bring one the
// table has not got, and it would then stand in Simplified in the middle of a Traditional line. This lists those: the
// Chinese characters left after the change that Big5, the Traditional character set, does not hold. Reads files only.

import { ZH } from '../app/i18n/zh.js';
import { toHant } from '../app/i18n/hant.js';

const big5 = new Set();
const decode = new TextDecoder('big5');
for (let hi = 0x81; hi <= 0xfe; hi += 1) {
  for (let lo = 0x40; lo <= 0xfe; lo += 1) {
    if (lo > 0x7e && lo < 0xa1) continue;
    for (const c of decode.decode(Uint8Array.of(hi, lo))) big5.add(c);
  }
}

const missing = new Map();
for (const line of Object.values(ZH)) {
  for (const c of toHant(line)) if (/\p{Script=Han}/u.test(c) && !big5.has(c) && !missing.has(c)) missing.set(c, line);
}
for (const [c, line] of missing) console.log(c + '  ' + line);
console.log(missing.size ? missing.size + ' characters to add to app/i18n/hant.js' : 'every line is whole in Traditional');
process.exitCode = missing.size ? 1 : 0;
