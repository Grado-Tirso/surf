/* Lee en el teléfono las capturas de la tabla Forecast de Surfline (iPhone), sin mandar nada a internet.
   Todas las medidas están en una pantalla normalizada a 922 px de ancho. */
const Lector = (() => {
 const W = 922, P = 120.27, Z = 4;
 let wk = null, wl = '', psm = '';
 async function motor() {
  return wk ??= Promise.race([new Promise((_, n) => setTimeout(() => n(Error('el lector no abrió')), 45000)), (async () => {
   /* todo se baja desde la página, no desde el worker, para que funcione sin internet */
   const trae = async u => { const r = await fetch(u); if (!r.ok) throw Error(u); return r.arrayBuffer() }, js = b => URL.createObjectURL(new Blob([b], { type: 'text/javascript' }));
   const simd = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
   const [a, b, d] = await Promise.all(['worker.min.js', `tesseract-core${simd ? '-simd' : ''}-lstm.wasm.js`, 'eng.traineddata.gz'].map(n => trae('vendor/' + n)));
   const w = await Tesseract.createWorker('eng', 1, { langPath: URL.createObjectURL(new Blob([d])) + '#', workerPath: js(a), corePath: js(b) + '#.js', gzip: true, workerBlobURL: false, cacheMethod: 'none' });
   wl = ''; psm = ''; return w;
  })()]).catch(e => { wk = null; throw e });
 }
 async function ocr(cv, lista = '', modo = '7') {
  const w = await motor();
  if (lista !== wl || modo !== psm) { await w.setParameters({ tessedit_char_whitelist: lista, tessedit_pageseg_mode: modo }); wl = lista; psm = modo }
  return (await w.recognize(cv)).data;
 }
 const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c };
 /* recorte invertido (texto negro sobre blanco) y con contraste estirado */
 function corte(S, x0, y0, x1, y1, z = Z, giro = false, margen = 30) {
  const w = (x1 - x0) * z, h = (y1 - y0) * z, c = lienzo(w, h), g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(S.im, x0 * S.k, y0 * S.k, (x1 - x0) * S.k, (y1 - y0) * S.k, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data, n = a.length / 4, L = new Uint8Array(n), hi = new Uint32Array(256);
  for (let i = 0; i < n; i++) { const v = (a[i * 4] * 77 + a[i * 4 + 1] * 150 + a[i * 4 + 2] * 29) >> 8; L[i] = v; hi[v]++ }
  let lo = 0, s = 0; while (lo < 255 && (s += hi[lo]) < n * .05) lo++; let mx = 255; while (mx > 0 && !hi[mx]) mx--;
  const f = 255 / Math.max(1, mx - lo); for (let i = 0; i < n; i++) L[i] = Math.max(0, Math.min(255, (L[i] - lo) * f));
  if (!giro) return { L, w: c.width, h: c.height, cv: () => pinta(L, c.width, c.height, margen) };
  const R = new Uint8Array(n), nw = c.height, nh = c.width; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) R[x * nw + (nw - 1 - y)] = L[y * c.width + x];
  return { L: R, w: nw, h: nh, cv: () => pinta(R, nw, nh, margen) };
 }
 function pinta(L, w, h, m) {
  const c = lienzo(w + 2 * m, h + 2 * m), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  const d = g.createImageData(w, h); for (let i = 0; i < L.length; i++) { const v = 255 - L[i]; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255 }
  g.putImageData(d, m, m); return c;
 }
 /* manchas de letra dentro de un recorte */
 function piezas({ L, w, h }) {
  const v = new Uint8Array(L.length), o = [], q = [];
  for (let i = 0; i < L.length; i++) if (L[i] > 110 && !v[i]) {
   let x0 = w, x1 = 0, y0 = h, y1 = 0, a = 0; q.length = 0; q.push(i); v[i] = 1;
   while (q.length) { const p = q.pop(), x = p % w, y = (p / w) | 0; a++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const X = x + dx, Y = y + dy, n = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && !v[n] && L[n] > 110) { v[n] = 1; q.push(n) } } }
   if (a > 60) o.push({ x0, x1: x1 + 1, y0, y1: y1 + 1, h: y1 + 1 - y0, w: x1 + 1 - x0 });
  }
  return o.sort((a, b) => a.x0 - b.x0);
 }
 function solo(r, a, b) { const m = 10, x0 = Math.max(0, a - m), x1 = Math.min(r.w, b + m), w = x1 - x0, L = new Uint8Array(w * r.h); for (let y = 0; y < r.h; y++) for (let x = Math.max(a, x0); x < Math.min(b, x1); x++) L[y * w + x - x0] = r.L[y * r.w + x]; return { L, w, h: r.h } }
 /* cada dígito se compara con la letra de Surfline (LETRA, en letra.js): 12 x 18 grises y su proporción */
 const GW = 12, GH = 18; let LT = null;
 const letra = () => LT ??= (typeof LETRA === 'undefined' ? [] : LETRA).map(([d, a, s]) => ({ d, a, g: Uint8Array.from(atob(s), c => c.charCodeAt(0)) }));
 function molde(r, p) {
  const g = new Uint8Array(GW * GH); for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const xa = p.x0 + p.w * i / GW, xb = p.x0 + p.w * (i + 1) / GW, ya = p.y0 + p.h * j / GH, yb = p.y0 + p.h * (j + 1) / GH; let s = 0, n = 0; for (let y = ya | 0; y < Math.max(yb, (ya | 0) + 1); y++) for (let x = xa | 0; x < Math.max(xb, (xa | 0) + 1); x++) { s += r.L[Math.min(r.h - 1, y) * r.w + Math.min(r.w - 1, x)]; n++ } g[j * GW + i] = s / n }
  return { g, a: p.w / p.h };
 }
 function digito(r, p) {
  const m = molde(r, p), B = {}; for (const l of letra()) { let s = 0; for (let i = 0; i < m.g.length; i++) s += Math.abs(m.g[i] - l.g[i]); s = s / m.g.length + Math.abs(m.a - l.a) * 90; if (!(B[l.d] <= s)) B[l.d] = s }
  const o = Object.entries(B).sort((a, b) => a[1] - b[1]); return o.length > 1 && o[0][1] < 46 && o[1][1] - o[0][1] > 5 ? o[0][0] : null;
 }
 let muestra = null; const alMedir = f => { muestra = f };
 async function digitos(r, ps) { /* ps: piezas seguidas de un mismo número */
  if (!ps.length) return '';
  const alto = Math.max(...ps.map(p => p.h)), ds = ps.map(p => p.h < alto * .35 ? '.' : digito(r, p)); if (muestra) muestra(ps.filter(p => p.h >= alto * .35).map(p => molde(r, p)));
  if (!ds.includes(null)) return ds.join('');
  const c = solo(r, ps[0].x0 - 3, ps.at(-1).x1 + 3), nd = ps.filter(p => p.h > alto * .6).length;
  return nd < 2 ? '' : (await ocr(pinta(c.L, c.w, c.h, 30), '0123456789.')).text.trim().replace(/\.$/, '');
 }
 /* número grande de la celda, sin su unidad; con "chico" también el número pequeño que sigue (ráfaga) */
 async function num(S, x0, x1, y, { a = -26, b = 26, dec = false, chico = false } = {}) {
  const r = corte(S, x0, y + a, x1, y + b), ps = piezas(r); if (!ps.length) return chico ? [] : undefined;
  const H = Math.max(...ps.filter(p => p.w < 34 * Z).map(p => p.h)), base = Math.max(...ps.filter(p => p.h >= H * .925).map(p => p.y1)), G = [];
  let i = ps.findIndex(p => p.h >= H * .925); const ini = i;
  for (; i < ps.length; i++) { const p = ps[i], pt = p.h < H * .35 && p.w < H * .35 && base - p.y1 < H * .15; if (!(p.h >= H * .925 || pt) || (G.length && p.x0 - G.at(-1).x1 > 9 * Z)) break; G.push(p) }
  while (G.length && G.at(-1).h < H * .35) G.pop();
  let t = await digitos(r, G); if (dec && t && !t.includes('.') && t.length > 1) t = t.slice(0, -1) + '.' + t.slice(-1);
  const v = t === '' || isNaN(t) ? undefined : +t; if (!chico) return v;
  const g = ps.slice(ini + G.length).filter(p => p.h > H * .5 && p.h < H * .8); return [v, g.length ? +(await digitos(r, g)) || (undefined) : undefined];
 }
 const COL = [['Poor to fair', 255, 204, 28], ['Fair', 11, 214, 116]];
 function calif(px, y) { /* color de la barrita: solo los dos que están comprobados */
  const n = {}; for (let q = -48; q < 50; q += 3) for (const x of [97, 101, 105]) { const [r, g, b] = px(x, y + q); if (Math.max(r, g, b) - Math.min(r, g, b) < 60) continue; const c = COL.find(c => Math.hypot(r - c[1], g - c[2], b - c[3]) < 62)?.[0] || ''; n[c] = (n[c] || 0) + 1 }
  const m = Object.entries(n).sort((a, b) => b[1] - a[1])[0]; return m && m[1] > 8 ? m[0] || undefined : undefined;
 }
 async function leer(archivo, hoy, futuro) {
  const im = await createImageBitmap(archivo), S = { im, k: im.width / W }, H = im.height / S.k;
  if (H < W * 1.4) throw { code: 'no_tabla' };
  const n = lienzo(W, H), g = n.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, n.width, n.height); const D = g.getImageData(0, 0, n.width, n.height).data, px = (x, y) => { const i = (Math.round(y) * n.width + Math.round(x)) * 4; return [D[i] || 0, D[i + 1] || 0, D[i + 2] || 0] };
  /* filas: la barrita de calificación a la izquierda */
  const on = y => { let s = 0; for (let x = 99; x < 104; x++) s += Math.max(...px(x, y)); return s > 600 }; let ba = [], c = null;
  for (let y = 380; y < H; y++) { if (on(y)) { if (c && y - c[1] < 9) c[1] = y; else ba.push(c = [y, y]) } }
  ba = ba.filter(b => b[1] - b[0] > 45); const ent = ba.filter(b => b[1] - b[0] > 94 && b[1] - b[0] < 112).map(b => (b[0] + b[1]) / 2);
  if (!ent.length) throw { code: 'no_tabla' };
  let gr = [], act = []; for (const y of ent) { if (act.length && Math.abs((y - act.at(-1)) / P - Math.round((y - act.at(-1)) / P)) > .06 || act.length && y - act.at(-1) > 3.2 * P) { gr.push(act); act = [] } act.push(y) } gr.push(act); act = gr.sort((a, b) => b.length - a.length)[0];
  const o = act.reduce((s, y) => s + (y - act[0]) - Math.round((y - act[0]) / P) * P, 0) / act.length + act[0]; let filas = []; for (let k = -8; k < 9; k++) filas.push(o + k * P);
  /* puntos de página debajo de la tabla */
  let pag = 0, py = 0; for (let y = o + 60; y < Math.min(H, o + 9 * P) && !pag; y++) [404, 441, 479, 517].forEach((x, i) => { if (pag) return; let s = 0; for (let e = -4; e < 5; e += 2) { const [r, g, b] = px(x + e, y); if (b > 170 && b - r > 90 && b - g > 50) s++ } if (s > 3) { pag = i + 1; py = y + 6 } });
  filas = filas.filter(y => y > 560 && y < (py ? py - 60 : H - 60) && ba.some(b => Math.min(b[1], y + 52) - Math.max(b[0], y - 52) > 45 || (y > act[0] && y < act.at(-1) + P * 1.2)));
  if (py) { const u = filas.at(-1); if (py - u > 60 + P) while (py - filas.at(-1) > 60 + P) filas.push(filas.at(-1) + P) } if (filas.length > 8) filas = filas.slice(-8);
  /* horas: la etiqueta vertical; si alguna falla, manda la mayoría */
  const vt = {}; for (let i = 0; i < filas.length; i++) { const y = filas[i]; if (y + 50 > H) continue; const m = (await ocr(corte(S, 60, y - 52, 90, y + 52, 3, true).cv(), '0123456789apm.')).text.match(/(\d{1,2})\s*([ap])/); if (m && +m[1] > 0 && +m[1] < 13) { const h = +m[1] % 12 + (m[2] === 'p' ? 12 : 0) - i * 3; vt[h] = (vt[h] || 0) + 1 } }
  const mj = Object.entries(vt).sort((a, b) => b[1] - a[1])[0], h0 = mj && mj[1] > 1 ? +mj[0] : filas.length === 8 ? 0 : py ? 24 - 3 * filas.length : null; if (h0 === null) throw { code: 'no_horas' };
  /* encabezados y fecha */
  let uv = null, ua = 'ft'; const he = filas[0] - 91;
  if (he > 600) { const t = (await ocr(corte(S, 120, he - 20, 905, he + 20, 2.4).cv(), '', '11')).text; uv = /kph|km/i.test(t) ? 'kph' : /mph/i.test(t) ? 'mph' : /kts|knot/i.test(t) ? 'kts' : /m\/s/i.test(t) ? 'm/s' : null; if (/\(m\)/i.test(t)) ua = 'm'; pag ||= /secondary/i.test(t) ? 2 : /energy|consist/i.test(t) ? 3 : /weather|pressure|probab/i.test(t) ? 4 : /surf|wind/i.test(t) ? 1 : 0 }
  if (!pag) throw { code: 'no_tabla' };
  const tf = (await ocr(corte(S, 40, 590, 480, Math.min(860, Math.max(664, filas[0] - 60)), 2.2).cv(), '', '11')).text, mf = tf.match(/(\d{1,2})\s*\/\s*(\d{1,2})/); let fecha = null;
  if (mf) { let d = +mf[1], m = +mf[2]; if (m > 12) [d, m] = [m, d]; if (d > 0 && d < 32 && m > 0 && m < 13) { const p = v => String(v).padStart(2, '0'); let y = +hoy.slice(0, 4), f = `${y}-${p(m)}-${p(d)}`; if (f > hoy) { const dif = (new Date(f) - new Date(hoy)) / 864e5; if (dif > (futuro ? 200 : 20)) f = `${y - 1}-${p(m)}-${p(d)}` } else if (futuro && (new Date(hoy) - new Date(f)) / 864e5 > 200) f = `${y + 1}-${p(m)}-${p(d)}`; fecha = f } }
  const spot = (await ocr(corte(S, 156, 140, 770, 212, 2).cv())).text.replace(/[|_~]/g, ' ').replace(/\s+/g, ' ').trim();
  /* celdas */
  const horas = []; let faltan = 0; const f = v => { if (v === undefined || v === null || v === '') faltan++; return v ?? null };
  for (let i = 0; i < filas.length; i++) {
   const y = filas[i], r = { h: h0 + i * 3, calificacion: calif(px, y) || null }; if (r.h < 0 || r.h > 23) continue;
   if (pag === 1) {
    const s = (await ocr(corte(S, 126, y - 32, 264, y + 32).cv(), '0123456789-+')).text.match(/(\d{1,2})\s*(?:-\s*(\d{1,2}))?/); r.surf_min = f(s && +s[1]); r.surf_max = s ? +(s[2] || s[1]) : null;
    r.swells = [{ alt: f(await num(S, 272, 372, y, { dec: true })), per: f(await num(S, 415, 480, y)), grados: f(await num(S, 540, 610, y + 25, { a: -20, b: 20 })) }];
    const [v, q] = await num(S, 638, 752, y, { a: -28, b: 28, chico: true }); r.viento = f(v); r.rafaga = q ?? null; r.viento_dir = f((await ocr(corte(S, 762, y + 2, 858, y + 42).cv(), 'NSEW')).text.trim());
   } else if (pag === 2) {
    r.swells = []; for (const [a, b, c] of [[118, 212, 306], [374, 470, 562], [628, 726, 818]]) r.swells.push({ alt: f(await num(S, a, a + 88, y, { dec: true })), per: f(await num(S, b, b + 62, y)), grados: f(await num(S, c, c + 64, y + 25, { a: -20, b: 20 })) });
   } else if (pag === 3) { r.energia = f(await num(S, 195, 305, y)); r.energia_mar = f(await num(S, 440, 562, y)); r.constancia = f(await num(S, 720, 800, y)) }
   else { r.temp = f(await num(S, 232, 320, y)); r.presion = f(await num(S, 436, 560, y)); r.probabilidad = f(await num(S, 712, 800, y)) }
   horas.push(r);
  }
  /* marea: horas y alturas arriba de la curva */
  const mareas = []; if (py && H - py > 190) {
   const y0 = py + 96, w = (await ocr(corte(S, 40, y0, 890, Math.min(H, y0 + 185), 2.2).cv(), '', '11')).words.map(w => ({ t: w.text, x: (w.bbox.x0 + w.bbox.x1) / 2, y: (w.bbox.y0 + w.bbox.y1) / 2 }));
   const al = w.map(q => ({ ...q, m: q.t.match(/^([-—–~]?)(\d{1,2})[.,]?(\d)\s*f?/i) })).filter(q => q.m && !/[:apm]/i.test(q.t.replace(/ft?/i, '')));
   for (const q of w) { const m = q.t.match(/(\d{1,2})[:.](\d\d)\s*([ap])/i); if (!m) continue; const b = al.filter(a => Math.abs(a.x - q.x) < 100 && a.y - q.y > 15 && a.y - q.y < 100).sort((a, b) => Math.abs(a.x - q.x) - Math.abs(b.x - q.x))[0]; if (!b) { faltan++; continue }
    mareas.push({ hora: String(+m[1] % 12 + (/p/i.test(m[3]) ? 12 : 0)).padStart(2, '0') + ':' + m[2], alt: (b.m[1] ? -1 : 1) * +(b.m[2] + '.' + b.m[3]) }) }
  }
  im.close?.(); return { fecha, spot, unidad_altura: ua, unidad_viento: uv, horas, mareas, pagina: pag, faltan };
 }
 return { leer, motor, alMedir };
})();
