/* Coach: qué tabla llevar. Parte de un criterio general por tipo y medidas, y lo corrige con tus sesiones parecidas: mientras más haya, más pesan. */
const Coach = (() => {
 const isN = v => typeof v === 'number' && isFinite(v), lim = (v, a, b) => Math.min(b, Math.max(a, v)), media = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
 const nf = n => Number(n).toLocaleString('es-MX', { maximumFractionDigits: 1 }), medio = n => nf(Math.round(n * 2) / 2);
 /* cara de la ola en ft: [empieza a servir, bien desde, bien hasta, deja de servir] */
 const RANGO = { short: [2, 3.5, 7, 10], fish: [1, 2, 4.5, 7], mid: [1, 2, 5.5, 8.5], long: [.5, 1, 3.5, 6], gun: [6, 8, 20, 30], soft: [.5, 1, 3, 5], otra: [1, 2, 5, 8.5] };
 const BASE = { short: 72, fish: 66, mid: 86, long: 110, gun: 96, soft: 96, otra: 72 };
 const TIPO = { short: 'un shortboard', fish: 'un fish', mid: 'un mid-length', long: 'un longboard', gun: 'un gun', soft: 'una softboard', otra: 'una tabla así' };
 const REAL = { rodilla: 1.5, cintura: 2.5, pecho: 3.5, cabeza: 5, pasada: 6.5, doble: 9 };
 const dice = s => media([s.fLo, s.fHi].filter(isN)), ola = s => REAL[s.size] ?? dice(s);
 const fuerza = per => isN(per) ? lim(.7 + .025 * per, .82, 1.15) : 1;
 /* si en ese spot el mar suele salir distinto a lo que dice Surfline, se corrige; con pocas sesiones, solo un poco */
 function sesgo(S, spot) { const r = !spot ? [] : S.filter(s => s.spot === spot && REAL[s.size] && dice(s)).map(s => Math.log(REAL[s.size] / dice(s))), n = r.length; return { k: n ? lim(Math.exp(r.reduce((a, b) => a + b, 0) / (n + 2)), .6, 1.7) : 1, n } }
 function rango(b) { const d = b.L ? lim((b.L - (BASE[b.bt] || 72)) / 12 * .6, -1, 1.5) : 0; return (RANGO[b.bt] || RANGO.otra).map((v, i) => Math.max(.5, v + (i < 2 ? d / 2 : d))) }
 const picado = c => (c.wind === 'onshore' || c.wind === 'lateral') && !(c.windH < 15), limpio = c => c.wind === 'offshore' || c.wind === 'glassy';
 function previo(b, c, li) {
  const t = b.bt || 'otra', R = rango(b), e = c.ft * fuerza(c.per); let f = e <= R[0] || e >= R[3] ? 0 : e < R[1] ? (e - R[0]) / (R[1] - R[0]) : e > R[2] ? (R[3] - e) / (R[3] - R[2]) : 1;
  f *= .88 + (e >= R[1] && e <= R[2] ? .12 * (1 - Math.abs(e - (R[1] + R[2]) / 2) / ((R[2] - R[1]) / 2)) : 0); let p = 1.5 + 3 * f;
  if (li && isN(b.li)) p += .5 * lim((3 - e) / 1.5, -1, 1) * (b.li - li.m) / (li.b - li.a);
  if (picado(c)) p += { short: -.2, gun: -.2, long: c.wind === 'onshore' ? -.3 : -.15, fish: .1, mid: .1, soft: .1 }[t] || 0; if (limpio(c)) p += { short: .1, long: .15 }[t] || 0;
  if (c.tipo === 'arrecife' && e >= 5) p += { fish: -.2, long: -.4, soft: -.5, mid: -.1, short: .1 }[t] || 0; if (c.tipo === 'punta') p += { long: .2, mid: .2, fish: .1 }[t] || 0; if (c.tipo === 'playa' && e > 3.5) p += { long: -.3, mid: -.1 }[t] || 0;
  return { p: lim(p, 1, 5), e, R };
 }
 const VI = { 'glassy,offshore': .85, 'glassy,lateral': .6, 'lateral,offshore': .55, 'lateral,onshore': .7, 'glassy,onshore': .35, 'offshore,onshore': .35 }, MA = { 'baja,media': .85, 'alta,media': .85, 'alta,baja': .7 }, par = (T, a, b) => !a || !b ? .85 : a === b ? 1 : T[[a, b].sort().join()] ?? .6;
 function parecido(s, c) {
  const g = (a, b, d) => isN(a) && isN(b) ? Math.exp(-(((a - b) / d) ** 2) / 2) : .55;
  const di = isN(s.di) && isN(c.di); /* forecast contra forecast; si no hay, tamaño real contra lo esperado */
  return g(di ? s.di : s.ft, di ? c.di : c.ft, Math.max(.8, .28 * c.ft)) * (isN(s.per) && isN(c.per) ? g(s.per, c.per, 3.5) : .85) * par(VI, s.wind, c.wind) * par(MA, s.tide, c.tide) * (s.spot && s.spot === c.spot ? 1 : s.tipo && s.tipo === c.tipo ? .8 : .6);
 }
 const K = 2;
 function recomienda(c, B, S) {
  const l = B.map(b => b.li).filter(isN), li = l.length > 1 && Math.max(...l) > Math.min(...l) ? { a: Math.min(...l), b: Math.max(...l), m: media(l) } : null;
  return B.map(b => { const v = previo(b, c, li), T = S.filter(s => s.b === b.id), P = T.filter(s => isN(s.nota)).map(s => ({ s, w: parecido(s, c) })), w = P.reduce((a, x) => a + x.w, 0), Q = P.filter(x => x.w >= .3);
   return { b, n: (K * v.p + P.reduce((a, x) => a + x.w * x.s.nota, 0)) / (K + w), p: v.p, e: v.e, R: v.R, w, k: Q.length, prom: media(Q.map(x => x.s.nota)), total: T.length, masLi: !!li && b.li === li.b, menosLi: !!li && b.li === li.a } }).sort((x, y) => y.n - x.n);
 }
 const veredicto = n => n >= 4 ? 'Muy buena para esto' : n >= 3.3 ? 'Buena para esto' : n >= 2.5 ? 'Se puede, pero no es lo suyo' : n >= 1.8 ? 'Le va a costar' : 'No es para esto';
 function razones(r, c) {
  const o = [], t = r.b.bt || 'otra', [, a, z] = r.R, un = TIPO[t], de = r.b.L && t !== 'otra' ? `${un} de su largo` : un;
  if (t === 'otra') o.push('Le falta el tipo en tu quiver. Pónselo y la recomendación mejora.');
  else o.push((r.e < a - .25 ? 'La ola viene chica para ella' : r.e > z + .25 ? 'La ola viene grande para ella' : 'El tamaño le queda') + `: ${de} trabaja mejor en olas de ${medio(a)} a ${medio(z)} ft.`);
  if (isN(c.per)) { if (c.per <= 9) o.push(`Con ${nf(c.per)} s de periodo la ola trae poca fuerza` + (r.masLi && r.e < 3.6 ? `, y con ${nf(r.b.li)} litros es la que más flota de tu quiver.` : r.menosLi && r.e < 3.6 ? `, y es la que menos flota de tu quiver, con ${nf(r.b.li)} litros.` : '.')); else if (c.per >= 14) o.push(`Con ${nf(c.per)} s de periodo pega con más fuerza de la que aparenta el tamaño.`) }
  if (picado(c)) o.push({ short: 'El viento va a picar el agua, y un shortboard lo resiente.', gun: 'El viento va a picar el agua, y un gun lo resiente.', long: 'El viento va a picar el agua, y un longboard se vuelve difícil de controlar.', fish: 'El viento va a picar el agua, y su volumen ayuda a pasar lo picado.', mid: 'El viento va a picar el agua, y su volumen ayuda a pasar lo picado.', soft: 'El viento va a picar el agua, y su volumen ayuda a pasar lo picado.' }[t]);
  else if (limpio(c) && (t === 'short' || t === 'long')) o.push('El viento deja la cara limpia, que es donde mejor funciona.');
  o.push(r.k ? `Con ella llevas ${r.k === 1 ? '1 sesión parecida' : nf(r.k) + ' sesiones parecidas'}, y te calificaste ${r.k === 1 ? 'con' : 'en promedio con'} ${nf(r.prom)} de 5.` : r.total ? 'Todavía no la has usado en condiciones así.' : 'Todavía no tienes sesiones con ella.');
  return o.filter(Boolean);
 }
 const confianza = r => r.w < .5 ? 'Por ahora es criterio general, por el tipo y las medidas de cada tabla. Con cada sesión que registres con tabla y calificación pesa más lo tuyo.' : r.w < 2.5 ? 'Mezcla el criterio general de cada tipo de tabla con tus sesiones parecidas, que todavía son pocas.' : 'Se basa sobre todo en tus sesiones parecidas.';
 const mejorTipo = c => ['short', 'fish', 'mid', 'long', 'gun'].map(t => [t, previo({ bt: t }, c).p]).sort((a, b) => b[1] - a[1])[0][0];
 const DIM = {
  ola: { t: 'Tamaño de ola', f: s => !isN(s.ft) ? null : s.ft < 3 ? 0 : s.ft < 5 ? 1 : 2, c: ['Menos de 3 ft', '3 a 5 ft', '5 ft o más'], e: ['olas de menos de 3 ft', 'olas de 3 a 5 ft', 'olas de 5 ft o más'] },
  viento: { t: 'Viento', f: s => { const i = ['glassy', 'offshore', 'lateral', 'onshore'].indexOf(s.wind); return i < 0 ? null : i }, c: ['Sin viento', 'Offshore', 'Lateral', 'Onshore'], e: ['sin viento', 'viento offshore', 'viento lateral', 'viento onshore'] },
  marea: { t: 'Marea', f: s => { const i = ['baja', 'media', 'alta'].indexOf(s.tide); return i < 0 ? null : i }, c: ['Baja', 'Media', 'Alta'], e: ['marea baja', 'marea media', 'marea alta'] },
  periodo: { t: 'Periodo', f: s => !isN(s.per) ? null : s.per < 10 ? 0 : s.per < 14 ? 1 : 2, c: ['Menos de 10 s', '10 a 13 s', '14 s o más'], e: ['periodo de menos de 10 s', 'periodo de 10 a 13 s', 'periodo de 14 s o más'] } };
 const matriz = (B, S, d) => B.map(b => ({ b, c: DIM[d].c.map((_, i) => { const l = S.filter(s => s.b === b.id && DIM[d].f(s) === i), v = l.map(s => s.nota).filter(isN); return { n: l.length, v: media(v), k: v.length } }) }));
 const mejores = (B, S) => Object.keys(DIM).flatMap(d => matriz(B, S, d).flatMap(m => m.c.map((x, i) => ({ b: m.b, x, e: DIM[d].e[i] })))).filter(q => q.x.k >= 3).sort((a, b) => b.x.v - a.x.v || b.x.k - a.x.k);
 return { recomienda, razones, veredicto, confianza, mejorTipo, matriz, mejores, parecido, sesgo, ola, dice, DIM, TIPO };
})();
if (typeof module !== 'undefined') module.exports = Coach;
