import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';

const dist = new URL('../dist/', import.meta.url);
const {version} = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const template = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
const index = await readFile(new URL('index.html', dist));
const files = await readdir(new URL('assets/', dist));
// Vite's immutable entry, imports, styles and PDF worker (including the lazy viewer).
const bundles = files.filter(name => /-[\w-]{8,}\.(?:js|mjs|css)$/.test(name));
if (!bundles.some(name => name.startsWith('PdfPlan-')) ||
    !bundles.some(name => name.startsWith('pdf.worker')) ||
    !bundles.some(name => name.endsWith('.css')) ||
    !bundles.some(name => name.startsWith('index-') && name.endsWith('.js'))) {
  throw new Error('Offline asset list is missing an application bundle');
}
const assets = [
  'theme.js', 'manifest.webmanifest',
  ...bundles.map(name => 'assets/' + name),
  ...[
    'backstage-icon-32.png', 'backstage-icon-180.png', 'backstage-icon-192.png',
    'backstage-icon-512.png', 'backstage-logo-mask.png', 'backstage-section.ttf',
    'manrope.ttf', 'waves-light.webp', 'waves-dark.webp',
  ].map(name => 'assets/' + name),
].sort();
const hash = createHash('sha256').update(template).update(index);
for (const path of assets) hash.update(path + '\0').update(await readFile(new URL(path, dist)));
const id = hash.digest('hex').slice(0, 20);
const shell = `offline-shell-${id}.html`;
// Each worker loads its matching HTML, even if a CDN still serves an older index.html.
await writeFile(new URL(shell, dist), index);
await writeFile(new URL('sw.js', dist), template.replace('const BUILD = null;', `const BUILD = ${JSON.stringify({id, shell, assets, version})};`));
console.log(`Offline shell: ${assets.length} public assets`);
