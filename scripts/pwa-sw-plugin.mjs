// Generatore build-time (zero dipendenze esterne) del Service Worker offline.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

function walkFiles(dir, root) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, root));
      continue;
    }
    const rel = relative(root, full).replace(/\\/g, '/');
    if (rel === 'sw.js' || rel.endsWith('.map')) continue;
    out.push(rel);
  }
  return out;
}

export function pwaServiceWorkerPlugin(prefix = 'app') {
  const cleanPrefix =
    prefix
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+$/, '') || 'app';
  const cachePrefix = `${cleanPrefix}-`;
  let outDir = 'dist';
  let base = '/';

  return {
    name: 'pwa-sw',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
      base = config.base.endsWith('/') ? config.base : `${config.base}/`;
    },
    closeBundle() {
      const files = walkFiles(outDir, outDir).sort();
      const hash = createHash('sha256');
      hash.update(base);
      for (const rel of files) {
        hash.update(rel);
        hash.update(readFileSync(join(outDir, rel)));
      }
      const cacheName = `${cachePrefix}${hash.digest('hex').slice(0, 10)}`;
      const precache = [base, ...files.map((rel) => `${base}${rel}`)];

      const sw = `/* Service Worker generato al build per uso offline */
const CACHE = ${JSON.stringify(cacheName)};
const CACHE_PREFIX = ${JSON.stringify(cachePrefix)};
const BASE = ${JSON.stringify(base)};
const PRECACHE = ${JSON.stringify(precache, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() =>
        caches.match(BASE + 'index.html').then((hit) => hit || caches.match(BASE)),
      ),
    );
    return;
  }

  if (!url.pathname.startsWith(BASE)) return;
  event.respondWith(
    caches.match(event.request).then(
      (hit) =>
        hit ||
        fetch(event.request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          }
          return res;
        }),
    ),
  );
});
`;
      writeFileSync(join(outDir, 'sw.js'), sw, 'utf8');
    },
  };
}
