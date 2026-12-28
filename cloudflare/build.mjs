// ON THE BEAT — packs the built app and the show list into files.gen.js, for fs.js to read. Run by `npm run cf:build`.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const built = readdirSync(join(root, 'dist'), { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => relative(root, join(f.parentPath, f.name)).replaceAll('\\', '/'));
const files = Object.fromEntries([...built, 'relay/shows.json'].map((name) => ['/otb/' + name, readFileSync(join(root, name)).toString('base64')]));
writeFileSync(join(root, 'cloudflare', 'files.gen.js'), 'export const FILES = ' + JSON.stringify(files) + ';\n');
console.log('cloudflare/files.gen.js: ' + Object.keys(files).length + ' files');
