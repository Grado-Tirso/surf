// Bitácora de surf: deja la app lista para usarse sin internet.
// En cada versión sube VERSION aquí y en index.html. BASE son archivos pesados que casi no cambian: solo sube su número si cambia alguno.
const VERSION = '1.3.0', CACHE = 'surf-v' + VERSION, BASE = 'surf-base-1';
const LIGEROS = ['./', './index.html', './datos.js', './respaldo.js', './lector.js', './letra.js', './recorte.js', './coach.js', './manifest.webmanifest'];
const PESADOS = ['./surfline.json', './apple-touch-icon.png', './icons/icon-192.png', './icons/icon-512.png',
 './fonts/nunito-latin-700-normal.woff2', './fonts/nunito-latin-800-normal.woff2',
 './vendor/tesseract.min.js', './vendor/worker.min.js', './vendor/tesseract-core-simd-lstm.wasm.js', './vendor/eng.traineddata.gz'];
const trae = async u => { const r = await fetch(u + '?v=' + VERSION, { cache: 'reload' }); if (!r.ok) throw new Error(u + ' ' + r.status); return r };
async function instala() {
 const c = await caches.open(CACHE), b = await caches.open(BASE);
 await Promise.all(LIGEROS.map(async u => {
  const r = await trae(u);
  // Si GitHub todavía entrega la página anterior, no se instala; se intenta de nuevo al volver a abrir.
  if (/\/$|index\.html$/.test(u) && !(await r.clone().text()).includes(`VERSION='${VERSION}'`)) throw new Error('página anterior');
  await c.put(u, r);
 }));
 // Lo pesado se copia de la versión que ya está en el teléfono; solo se descarga lo que falte.
 for (const u of PESADOS) if (!await b.match(u)) await b.put(u, await caches.match(u) || await trae(u));
 await self.skipWaiting();
}
const num = k => k.replace('surf-v', '').split('.').reduce((a, n) => a * 1000 + +n, 0);
const sobra = k => k.startsWith('surf-base-') ? k !== BASE : k.startsWith('surf-v') && num(k) < num(CACHE);
self.addEventListener('install', e => e.waitUntil(instala()));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(sobra).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Las versiones hasta la 1.1.1 mandan este aviso al tocar Actualizar.
self.addEventListener('message', e => { if (e.data === 'skip') e.waitUntil(self.skipWaiting().then(() => e.source?.navigate?.(e.source.url)).catch(() => {})) });
const busca = async q => {
 const u = q.mode === 'navigate' ? './index.html' : q, o = { ignoreSearch: true };
 return await (await caches.open(CACHE)).match(u, o) || await (await caches.open(BASE)).match(u, o) || fetch(q);
};
self.addEventListener('fetch', e => {
 const q = e.request; if (q.method !== 'GET' || new URL(q.url).origin !== self.location.origin) return;
 e.respondWith(busca(q));
});
