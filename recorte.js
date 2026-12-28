/* Recorta la tabla de una foto con fondo liso (o ya sin fondo) y la pone de pie. Todo pasa en el teléfono. */
const Recorte = (() => {
 const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c };
 const lapiz = c => c.getContext('2d', { willReadFrequently: true });
 const sale = (c, t = 'image/png', q) => new Promise((y, n) => c.toBlob(b => b ? y(b) : n(new Error('lienzo')), t, q));
 async function abre(blob, mx) { const b = await createImageBitmap(blob), k = Math.min(1, mx / Math.max(b.width, b.height)), c = lienzo(b.width * k, b.height * k), x = lapiz(c); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height); b.close?.(); return c }
 async function entera(c) { const o = lienzo(c.width, c.height), x = lapiz(o); x.fillStyle = '#fff'; x.fillRect(0, 0, o.width, o.height); x.drawImage(c, 0, 0); return { blob: await sale(o, 'image/jpeg', .88), corte: false, w: o.width, h: o.height } }
 /* 1 = fondo. Avanza desde las orillas mientras el color siga siendo el del fondo o cambie muy poco a poco (sombras). */
 function fondo(D, w, h) {
  const N = w * h, F = new Uint8Array(N), O = []; for (let x = 0; x < w; x++) O.push(x, (h - 1) * w + x); for (let y = 1; y < h - 1; y++) O.push(y * w, y * w + w - 1);
  if (O.filter(i => D[i * 4 + 3] < 24).length > O.length * .5) { for (let i = 0; i < N; i++) F[i] = D[i * 4 + 3] < 24 ? 1 : 0; return { F, alfa: true } }
  const med = k => { const v = O.map(i => D[i * 4 + k]).sort((a, b) => a - b); return v[v.length >> 1] }, R = med(0), G = med(1), B = med(2);
  const d = i => Math.max(Math.abs(D[i * 4] - R), Math.abs(D[i * 4 + 1] - G), Math.abs(D[i * 4 + 2] - B)), paso = (i, j) => Math.max(Math.abs(D[i * 4] - D[j * 4]), Math.abs(D[i * 4 + 1] - D[j * 4 + 1]), Math.abs(D[i * 4 + 2] - D[j * 4 + 2]));
  if (O.filter(i => d(i) < 26).length < O.length * .74) return null;
  const cola = new Int32Array(N); let a = 0, z = 0; for (const i of O) if (!F[i] && d(i) < 26) { F[i] = 1; cola[z++] = i }
  while (a < z) { const i = cola[a++], x = i % w; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < N && !F[j]) { const q = d(j); if (q < 12 || q < 46 && paso(i, j) < 6) { F[j] = 1; cola[z++] = j } } }
  return { F, alfa: false };
 }
 function piezas(F, w, h) {
  const N = w * h, E = new Int32Array(N), cola = new Int32Array(N), P = []; let n = 0;
  for (let s = 0; s < N; s++) { if (F[s] || E[s]) continue; n++; let a = 0, z = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0; cola[z++] = s; E[s] = n;
   while (a < z) { const i = cola[a++], x = i % w, y = i / w | 0; sx += x; sy += y; xx += x * x; yy += y * y; xy += x * y; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < N && !F[j] && !E[j]) { E[j] = n; cola[z++] = j } }
   if (z < N * .008) continue; const mx = sx / z, my = sy / z, a1 = xx / z - mx * mx, b1 = yy / z - my * my, c1 = xy / z - mx * my, r = Math.sqrt((a1 - b1) ** 2 / 4 + c1 * c1), l1 = (a1 + b1) / 2 + r, l2 = Math.max(.01, (a1 + b1) / 2 - r);
   P.push({ n, area: z, mx, my, giro: .5 * Math.atan2(2 * c1, a1 - b1), largo: Math.sqrt(l1 / l2) }) }
  return { E, P };
 }
 async function corta(c, D, E, p, alfa) {
  const w = c.width, h = c.height, o = lienzo(w, h), x = lapiz(o), I = x.createImageData(w, h), A = I.data, es = i => E[i] === p.n ? 1 : 0;
  for (let y = 0; y < h; y++) for (let q = 0; q < w; q++) { const i = y * w + q; if (E[i] !== p.n) continue; let v = D[i * 4 + 3];
   if (!alfa) { let s = 0, t = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (q + a >= 0 && q + a < w && y + b >= 0 && y + b < h) { t++; s += es(i + b * w + a) } s /= t; v = s > .97 ? 255 : s > .7 ? 165 : s > .45 ? 70 : 0 }
   A[i * 4] = D[i * 4]; A[i * 4 + 1] = D[i * 4 + 1]; A[i * 4 + 2] = D[i * 4 + 2]; A[i * 4 + 3] = v }
  x.putImageData(I, 0, 0);
  let g = p.giro; while (g > Math.PI / 2) g -= Math.PI; while (g <= -Math.PI / 2) g += Math.PI; g = (g >= 0 ? 1 : -1) * Math.PI / 2 - g; if (Math.abs(g) < .026) g = 0;
  const L = Math.ceil(Math.hypot(w, h)) + 4, r = lienzo(L, L), y = lapiz(r); y.imageSmoothingQuality = 'high'; y.translate(L / 2, L / 2); y.rotate(g); y.drawImage(o, -p.mx, -p.my);
  return recta(r);
 }
 async function recta(c) { /* quita lo transparente de alrededor */
  const w = c.width, h = c.height, D = lapiz(c).getImageData(0, 0, w, h).data; let a = w, b = h, e = -1, f = -1; for (let i = 3, k = 0; i < D.length; i += 4, k++) if (D[i] > 30) { const x = k % w, y = k / w | 0; if (x < a) a = x; if (x > e) e = x; if (y < b) b = y; if (y > f) f = y }
  if (e < 0) return null; const W = e - a + 1, H = f - b + 1, k = Math.min(1, 900 / H), o = lienzo(W * k, H * k), x = lapiz(o); x.imageSmoothingQuality = 'high'; x.drawImage(c, a, b, W, H, 0, 0, o.width, o.height); return { blob: await sale(o), corte: true, w: o.width, h: o.height };
 }
 /* devuelve las vistas posibles: cada tabla recortada (arriba, abajo…) y al final la foto completa */
 async function vistas(blob) {
  const c = await abre(blob, 1100), w = c.width, h = c.height, D = lapiz(c).getImageData(0, 0, w, h).data, V = [], f = fondo(D, w, h);
  if (f) { const { E, P } = piezas(f.F, w, h), m = Math.max(0, ...P.map(p => p.area)), T = P.filter(p => p.area > m * .3 && p.largo > 2.1 && p.largo < 9 && p.area < w * h * .9).sort((a, b) => b.area - a.area).slice(0, 4).sort((a, b) => a.mx - b.mx); for (const p of T) { const v = await corta(c, D, E, p, f.alfa); if (v) V.push(v) } }
  V.push(await entera(c)); return V;
 }
 /* una tabla recortada se voltea de cabeza; una foto completa gira un cuarto de vuelta */
 async function gira(blob, corte) { const c = await abre(blob, 1200), o = corte ? lienzo(c.width, c.height) : lienzo(c.height, c.width), x = lapiz(o); if (corte) { x.translate(o.width, o.height); x.rotate(Math.PI) } else { x.translate(o.width, 0); x.rotate(Math.PI / 2) } x.drawImage(c, 0, 0); return corte ? recta(o) : entera(o) }
 return { vistas, gira };
})();
