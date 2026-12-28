// ON THE BEAT — node:fs/promises for a Durable Object: fs.js, answered later.
import { renameSync, rmSync, writeFileSync } from './fs.js';

export const writeFile = async (path, data) => writeFileSync(path, data);
export const rename = async (from, to) => renameSync(from, to);
export const rm = async (path) => rmSync(path);
