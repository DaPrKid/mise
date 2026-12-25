// Builds the Firefox copy of the extension into ../extension-firefox.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, '..', 'extension-firefox');

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
fs.copyFileSync(path.join(here, 'popup.html'), path.join(outDir, 'popup.html'));
fs.copyFileSync(path.join(here, 'popup.js'), path.join(outDir, 'popup.js'));
fs.copyFileSync(path.join(here, 'manifest.firefox.json'), path.join(outDir, 'manifest.json'));

console.log(`Firefox extension files are in ${outDir}`);
