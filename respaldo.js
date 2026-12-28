/* Respaldos: copia manual en un ZIP y copia automática en un repositorio privado de GitHub. */
const Respaldo = (() => {
 const { K, M, pon, foto, ponFoto, escribe } = Local, enc = new TextEncoder, DUENO = 'Grado-Tirso';
 const paquete = () => ({ app: 'bitacora-surf', v: 1, at: Date.now(), dev: K.dev, docs: Object.fromEntries(Object.entries(M).map(([c, m]) => [c, Object.fromEntries(m)])) });
 const fotosDe = docs => [...new Set([...[docs.sessions, docs.planes].flatMap(d => Object.values(d || {})).flatMap(s => Array.isArray(s?.pics) ? s.pics : []), ...Object.values(docs.tablas || {}).map(x => x?.foto)])].filter(i => /^[0-9a-f]{32}$/.test(i));
 const pendiente = () => (K.rev || 0) > (K.bk?.rev || 0);
 /* ZIP sin compresión */
 const TB = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n });
 const crc = b => { let c = -1; for (let i = 0; i < b.length; i++) c = TB[(c ^ b[i]) & 255] ^ c >>> 8; return (c ^ -1) >>> 0 };
 async function zip(arch) {
  const P = [], C = []; let o = 0; const f = new Date, hr = f.getHours() << 11 | f.getMinutes() << 5 | f.getSeconds() >> 1, dd = f.getFullYear() - 1980 << 9 | f.getMonth() + 1 << 5 | f.getDate();
  for (const [n, blob] of arch) {
   const b = new Uint8Array(await blob.arrayBuffer()), nm = enc.encode(n), c = crc(b), cab = (central) => { const h = new DataView(new ArrayBuffer(central ? 46 : 30)); let p = 0; const u4 = v => { h.setUint32(p, v, true); p += 4 }, u2 = v => { h.setUint16(p, v, true); p += 2 }; u4(central ? 0x02014b50 : 0x04034b50); if (central) u2(20); u2(20); u2(0x800); u2(0); u2(hr); u2(dd); u4(c); u4(b.length); u4(b.length); u2(nm.length); u2(0); if (central) { u2(0); u2(0); u2(0); u4(0); u4(o) } return h.buffer };
   P.push(cab(false), nm, new Blob([b])); C.push(cab(true), nm); o += 30 + nm.length + b.length;
  }
  const t = C.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, arch.length, true); e.setUint16(10, arch.length, true); e.setUint32(12, t, true); e.setUint32(16, o, true);
  return new Blob([...P, ...C, e.buffer], { type: 'application/zip' });
 }
 async function unzip(blob) {
  const fin = new DataView(await blob.slice(Math.max(0, blob.size - 65557)).arrayBuffer()); let i = fin.byteLength - 22; while (i >= 0 && fin.getUint32(i, true) !== 0x06054b50) i--; if (i < 0) throw { code: 'archivo' };
  const n = fin.getUint16(i + 10, true), tam = fin.getUint32(i + 12, true), ini = fin.getUint32(i + 16, true), c = new DataView(await blob.slice(ini, ini + tam).arrayBuffer()), R = new Map; let p = 0;
  for (let k = 0; k < n; k++) { const met = c.getUint16(p + 10, true), s = c.getUint32(p + 20, true), ln = c.getUint16(p + 28, true), lx = c.getUint16(p + 30, true), lc = c.getUint16(p + 32, true), of = c.getUint32(p + 42, true), nm = new TextDecoder().decode(new Uint8Array(c.buffer, p + 46, ln)); p += 46 + ln + lx + lc;
   R.set(nm, async () => { const h = new DataView(await blob.slice(of, of + 30).arrayBuffer()), a = of + 30 + h.getUint16(26, true) + h.getUint16(28, true), b = blob.slice(a, a + s); return met === 0 ? b : new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() }) }
  return R;
 }
 async function copia(csv, av = () => {}) {
  const d = paquete(), A = [['datos.json', new Blob([JSON.stringify(d)])]]; if (csv) A.push(['sesiones.csv', new Blob([csv])]);
  const ids = fotosDe(d.docs); for (let i = 0; i < ids.length; i++) { av(i + 1, ids.length); const b = await foto(ids[i]); if (b) A.push([`fotos/${ids[i]}.jpg`, b]) }
  const f = new Date, p = n => String(n).padStart(2, '0'); return { file: new File([await zip(A)], `Respaldo surf ${f.getFullYear()}-${p(f.getMonth() + 1)}-${p(f.getDate())}.zip`, { type: 'application/zip' }), rev: K.rev || 0 };
 }
 /* junta un respaldo con lo que hay: nunca borra, y si una sesión está en los dos lados gana la más nueva */
 async function junta(d, traeFoto, av = () => {}) {
  if (d?.app !== 'bitacora-surf' || !d.docs) throw { code: 'archivo' }; await Local.listo;
  const ids = fotosDe(d.docs); let ya = new Set, n = 0; for (let i = 0; i < ids.length; i++) { av(i + 1, ids.length); if (await foto(ids[i])) continue; const b = await traeFoto(ids[i]).catch(() => null); if (b) await ponFoto(ids[i], b.type ? b : new Blob([b], { type: 'image/jpeg' })); else ya.add(ids[i]) }
  const C = []; for (const c of Object.keys(M)) for (const [id, v] of Object.entries(d.docs[c] || {})) { if (!v || typeof v !== 'object' || !/^[\w.:+@~-]{1,120}$/.test(id)) continue; const x = M[c].get(id); if (!x || (v.mod || v.at || 0) > (x.mod || x.at || 0)) { C.push([c, id, v]); if (c === 'sessions') n++ } }
  if (C.length) await escribe(C); return { sesiones: n, cambios: C.length, sinFoto: ya.size };
 }
 async function restaura(file, av) {
  if (/\.json$/i.test(file.name)) return junta(JSON.parse(await file.text()), async () => null, av);
  const z = await unzip(file), k = [...z.keys()].find(n => /(^|\/)datos\.json$/.test(n)); if (!k) throw { code: 'archivo' }; const raiz = k.slice(0, -10);
  return junta(JSON.parse(await (await z.get(k)()).text()), async id => { const f = z.get(`${raiz}fotos/${id}.jpg`); return f ? new Blob([await (await f()).arrayBuffer()], { type: 'image/jpeg' }) : null }, av);
 }
 /* ---- GitHub ---- */
 const llave = () => { try { return JSON.parse(localStorage.getItem('surf-github')) } catch { return null } };
 const ponLlave = v => v ? localStorage.setItem('surf-github', JSON.stringify(v)) : localStorage.removeItem('surf-github');
 async function gh(q, ruta, op = {}) {
  let r; try { r = await fetch(`https://api.github.com/repos/${q.repo}${ruta}`, { cache: 'no-store', ...op, headers: { Authorization: 'Bearer ' + q.llave, Accept: op.crudo ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } }) } catch { throw { code: 'red' } }
  if (r.ok) return op.crudo ? r : r.json(); throw { code: r.status === 401 ? 'llave' : r.status === 403 ? 'permiso' : r.status === 404 ? 'nada' : r.status === 409 || r.status === 422 ? 'choque' : 'github', status: r.status };
 }
 const b64 = async blob => { const u = await new Promise((y, n) => { const f = new FileReader; f.onload = () => y(f.result); f.onerror = n; f.readAsDataURL(blob) }); return u.slice(u.indexOf(',') + 1) };
 async function shaDe(q, ruta) { const [dir, n] = ruta.includes('/') ? ruta.split('/') : ['', ruta]; try { return (await gh(q, '/contents/' + dir)).find(f => f.name === n)?.sha } catch (e) { if (e.code === 'nada') return undefined; throw e } }
 async function sube(q, ruta, blob, msg, sha) {
  const p = async s => gh(q, '/contents/' + ruta, { method: 'PUT', body: JSON.stringify({ message: msg, content: await b64(blob), ...(s ? { sha: s } : {}) }) });
  try { return (await p(sha)).content.sha } catch (e) { if (e.code !== 'choque') throw e; return (await p(await shaDe(q, ruta))).content.sha }
 }
 const remoto = async q => { try { return await (await gh(q, '/contents/datos.json', { crudo: true })).json() } catch (e) { if (e.code === 'nada') return null; throw e } };
 let curso = null, alEstado = () => {};
 /* sube lo nuevo. Si en GitHub hay algo de otra instalación, primero lo trae y lo junta, nunca lo pisa */
 function auto(motivo, forzar) {
  const q = llave(); if (!q) return Promise.resolve('apagado'); if (curso) return curso;
  return curso = (async () => {
   await Local.listo; if (!forzar && !pendiente() && K.gh?.ok) return 'al día'; alEstado('Respaldando…');
   const r = await remoto(q); if (r && (r.dev !== K.dev || !K.gh?.ok)) await junta(r, async id => new Blob([await (await gh(q, `/contents/fotos/${id}.jpg`, { crudo: true })).arrayBuffer()], { type: 'image/jpeg' }));
   const rev = K.rev || 0, d = paquete(), arriba = new Set(K.fotosArriba || []); if (r) fotosDe(r.docs || {}).forEach(i => arriba.add(i));
   for (const id of fotosDe(d.docs)) if (!arriba.has(id)) { const b = await foto(id); if (!b) continue; await sube(q, `fotos/${id}.jpg`, b, 'Foto'); arriba.add(id); await pon('fotosArriba', [...arriba]) }
   const n = Object.keys(d.docs.sessions).length, sha = await sube(q, 'datos.json', new Blob([JSON.stringify(d)]), `${n} ${n === 1 ? 'sesión' : 'sesiones'} (${motivo})`, K.gh?.sha);
   await pon('gh', { ok: true, sha, at: Date.now() }); await pon('bk', { rev, at: Date.now(), tipo: 'auto' }); return 'listo';
  })().then(v => { K.err = null; return v }, e => { K.err = e?.code || 'otro'; throw e }).finally(() => { curso = null; alEstado() });
 }
 async function activa(repo, key) {
  repo = repo.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$|\/$/g, ''); if (!repo.includes('/')) repo = DUENO + '/' + repo; const q = { repo, llave: key.trim() };
  let i; try { i = await gh(q, '') } catch (e) { throw e.code === 'nada' ? { code: 'norepo' } : e } if (!i.private) throw { code: 'publico' }; if (i.permissions && !i.permissions.push) throw { code: 'permiso' };
  await Local.listo; await pon('gh', null); await pon('fotosArriba', []); ponLlave(q); try { return await auto('al activar', true) } catch (e) { ponLlave(null); throw e }
 }
 const MSG = { red: 'Sin internet. Se respalda la próxima vez que abras la app con señal.', llave: 'La llave venció o no es válida. Haz una nueva y pégala.', permiso: 'La llave no tiene permiso para escribir. Revisa que Contents diga "Read and write".', norepo: 'No encuentro ese repositorio. Revisa el nombre y que la llave tenga acceso a él.', publico: 'Ese repositorio es público y cualquiera vería tus sesiones. Tiene que ser privado.', archivo: 'Ese archivo no es un respaldo de esta app.', choque: 'GitHub estaba ocupado. Intenta otra vez.' };
 return { copia, restaura, auto, activa, apaga: () => { ponLlave(null); alEstado() }, activo: llave, pendiente, msg: e => MSG[e?.code || e] || 'No se pudo completar. Intenta otra vez.', alEstado: f => { alEstado = f } };
})();
