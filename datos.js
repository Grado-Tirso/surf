/* Guardado en el teléfono (IndexedDB). Nada sale del iPhone salvo los respaldos que tú actives. */
const Local = (() => {
 const M = { sessions: new Map, spots: new Map, tablas: new Map, planes: new Map, lecturas: new Map }, K = {}, oy = [], urls = new Map; let D = null;
 const pide = r => new Promise((y, n) => { r.onsuccess = () => y(r.result); r.onerror = () => n(r.error) });
 const abre = () => new Promise((y, n) => { const r = indexedDB.open('bitacora-surf', 1); r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('docs'); d.createObjectStore('fotos'); d.createObjectStore('kv') }; r.onsuccess = () => { r.result.onclose = () => { D = null }; y(r.result) }; r.onerror = () => n(r.error) });
 const base = async () => D ??= await abre();
 async function tx(tiendas, modo, f) { let d = await base(), t; try { t = d.transaction(tiendas, modo) } catch { D = null; d = await base(); t = d.transaction(tiendas, modo) } const fin = new Promise((y, n) => { t.oncomplete = y; t.onerror = t.onabort = () => n(t.error?.name === 'QuotaExceededError' ? { code: 'quota_exceeded' } : t.error) }); const v = f(n => t.objectStore(n)); await fin; return v }
 const listo = (async () => {
  const d = await base(), t = d.transaction(['docs', 'kv']), a = t.objectStore('docs'), b = t.objectStore('kv');
  const [dk, dv, kk, kv] = await Promise.all([pide(a.getAllKeys()), pide(a.getAll()), pide(b.getAllKeys()), pide(b.getAll())]);
  dk.forEach((k, i) => { const [c, id] = k.split('/'); M[c]?.set(id, dv[i]) }); kk.forEach((k, i) => K[k] = kv[i]);
  if (!K.dev) await pon('dev', Math.random().toString(36).slice(2, 10)); navigator.storage?.persist?.().catch(() => {});
 })();
 const pon = async (k, v) => { K[k] = v; await tx(['kv'], 'readwrite', s => s('kv').put(v, k)) };
 const avisa = c => oy.filter(o => o.c === c).forEach(o => o.f({ docs: [...M[c]].map(([id, v]) => ({ id, data: () => ({ ...v }) })).sort((a, b) => o.o ? (b.data()[o.o] || 0) - (a.data()[o.o] || 0) : 0), metadata: { fromCache: false } }));
 let alCambiar = () => {};
 async function escribe(cambios) { /* [[colección, id, datos | null]] */
  await listo; const rev = (K.rev || 0) + 1, L = cambios.map(([c, id, v]) => [c, id, v && JSON.parse(JSON.stringify(v))]);
  await tx(['docs', 'kv'], 'readwrite', s => { L.forEach(([c, id, v]) => v ? s('docs').put(v, c + '/' + id) : s('docs').delete(c + '/' + id)); s('kv').put(rev, 'rev') });
  K.rev = rev; L.forEach(([c, id, v]) => v ? M[c].set(id, v) : M[c].delete(id)); [...new Set(L.map(x => x[0]))].forEach(avisa); alCambiar();
 }
 const coleccion = (c, o) => ({ orderBy: k => coleccion(c, k), limit: () => coleccion(c, o), onSnapshot(f, e) { listo.then(() => { oy.push({ c, f, o }); avisa(c) }, () => e?.({ code: 'unavailable' })) } });
 const db = { collection: c => coleccion(c), doc: p => { const [c, id] = p.split('/'); return { set: v => escribe([[c, id, { ...v, mod: Date.now() }]]), delete: () => escribe([[c, id, null]]) } } };
 /* fotos: se guardan como bytes, que Safari conserva mejor que los Blob */
 async function foto(id) { await listo; const d = await base(), v = await pide(d.transaction('fotos').objectStore('fotos').get(id)); return v ? new Blob([v.b], { type: v.t }) : null }
 async function ponFoto(id, blob) { const b = await blob.arrayBuffer(); await tx(['fotos'], 'readwrite', s => s('fotos').put({ b, t: new Uint8Array(b, 0, 1)[0] === 0x89 ? 'image/png' : blob.type || 'image/jpeg' }, id)) }
 const idFoto = () => [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
 async function url(id) { if (urls.has(id)) return urls.get(id); const b = await foto(id); if (!b) return ''; const u = URL.createObjectURL(b); urls.set(id, u); return u }
 const assets = { async upload(b) { const id = idFoto(); await ponFoto(id, b); return { id } }, async delete(id) { await tx(['fotos'], 'readwrite', s => s('fotos').delete(id)); if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id) } } };
 /* <img data-b="id">: se carga al aparecer en pantalla */
 const io = new IntersectionObserver(es => es.forEach(async e => { if (!e.isIntersecting) return; io.unobserve(e.target); const u = await url(e.target.dataset.b).catch(() => ''); if (u) e.target.src = u }), { rootMargin: '300px' });
 const busca = n => { if (n.nodeType !== 1) return; if (n.matches('img[data-b]')) io.observe(n); n.querySelectorAll?.('img[data-b]').forEach(i => io.observe(i)) };
 new MutationObserver(m => m.forEach(x => x.addedNodes.forEach(busca))).observe(document.documentElement, { childList: true, subtree: true });
 async function entrega(file) { /* 'ok' | 'no' | 'toca' */
  if (navigator.canShare?.({ files: [file] })) try { await navigator.share({ files: [file] }); return 'ok' } catch (e) { if (e.name === 'AbortError') return 'no'; if (e.name === 'NotAllowedError') return 'toca' }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return 'ok';
 }
 const downloads = { async save({ filename, data }) { const r = await entrega(new File([data], filename, { type: 'text/csv' })); if (r === 'no') throw { code: 'declined' }; if (r === 'toca') throw { code: 'unavailable' } } };
 return { db, assets, downloads, listo, url, foto, ponFoto, escribe, entrega, pon, K, M, alCambiar: f => { alCambiar = f } };
})();
