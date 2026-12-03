// Verifica che il bundle iniziale resti < 300 KB gzip e senza risorse esterne.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const LIMIT = 300 * 1024;
const dist = 'dist';
const html = readFileSync(join(dist, 'index.html'), 'utf8');

const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
const external = refs.filter((r) => /^(https?:)?\/\//.test(r));
const assets = refs.filter((r) => /\.(js|css)$/.test(r) && !external.includes(r));

let total = 0;
for (const ref of assets) {
  const rel = ref.replace(/^\/[^/]+\/(?=assets\/)/, '').replace(/^\.?\//, '');
  const size = gzipSync(readFileSync(join(dist, rel))).length;
  total += size;
  console.log(`  ${rel}: ${(size / 1024).toFixed(1)} KB gzip`);
}
console.log(`Bundle iniziale: ${(total / 1024).toFixed(1)} KB gzip (limite ${LIMIT / 1024} KB).`);

let ok = true;
for (const ref of assets) {
  if (!ref.endsWith('.css')) continue;
  const rel = ref.replace(/^\/[^/]+\/(?=assets\/)/, '').replace(/^\.?\//, '');
  const css = readFileSync(join(dist, rel), 'utf8');
  if (/(?:url\(\s*['"]?|@import\s+['"]?)(?:https?:)?\/\//i.test(css)) {
    console.error(`Risorsa esterna trovata in ${rel}.`);
    ok = false;
  }
}
if (assets.length === 0) {
  console.error('Nessun asset JS/CSS trovato in dist/index.html.');
  ok = false;
}
if (total > LIMIT) {
  console.error('Bundle iniziale oltre il limite.');
  ok = false;
}
if (external.length > 0) {
  console.error(`Risorse esterne non ammesse: ${external.join(', ')}`);
  ok = false;
}
process.exit(ok ? 0 : 1);
