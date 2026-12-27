// Bitácora de surf: deja la app lista para usarse sin internet. Sube el número en cada versión (aquí y VERSION en index.html).
const CACHE = 'surf-v1.1.0';
const ASSETS = ['./', './index.html', './datos.js', './respaldo.js', './lector.js', './letra.js', './surfline.json', './manifest.webmanifest', './apple-touch-icon.png', './icons/icon-192.png', './icons/icon-512.png',
 './fonts/nunito-latin-700-normal.woff2', './fonts/nunito-latin-800-normal.woff2',
 './vendor/tesseract.min.js', './vendor/worker.min.js', './vendor/tesseract-core-simd-lstm.wasm.js', './vendor/eng.traineddata.gz'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('surf-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
 const q = e.request; if (q.method !== 'GET' || new URL(q.url).origin !== self.location.origin) return;
 if (q.mode === 'navigate') { e.respondWith(caches.match('./index.html').then(r => r || fetch(q))); return; }
 e.respondWith(caches.match(q, { ignoreSearch: true }).then(r => r || fetch(q)));
});
