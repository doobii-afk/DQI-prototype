/* QCI DQI prototype — demo data kept in this browser (localStorage)
 *
 * The sample data is generated from a fixed seed on every load (≈ 8.7 MB), which is too large for localStorage.
 * So only what the presenter changes is stored: after the seed and every module have loaded, each DB collection is
 * fingerprinted; on save, changed / added records (by id) and a changed record order are written, nothing else.
 *
 *   - saved shortly after each click / change, and when the page is hidden or closed
 *   - restored before the first screen renders; the signed-in persona of this tab is kept in sessionStorage
 *   - a new prototype build (different seed data) changes the fingerprint, so an old save is discarded
 *   - two tabs: the other tab is warned that its data is out of date
 *   - storage full / blocked: a single warning, the demo carries on in memory
 *   - "Reset demo data" (persona menu) clears the save and reloads the original sample data
 */
(() => {
const KEY = 'qci-dqi-demo:' + location.pathname, SKEY = 'qci-dqi-session';
const rep = (k, v) => (k && k[0] === '_' ? undefined : v);            /* skip private caches such as a._ao */
const J = x => JSON.stringify(x, rep);
const keyOf = r => (r && typeof r === 'object' ? (r.id ?? r.no ?? r.code ?? null) : null);
/* record keys: id / no / code, else position; a repeated key gets an occurrence suffix (some generated invoice numbers repeat) */
const keysOf = arr => { const seen = {}; return arr.map((r, i) => { const k = keyOf(r), b = k == null ? '@' + i : String(k), c = seen[b] || 0; seen[b] = c + 1; return c ? b + '#' + c : b; }); };
const keyed = arr => arr.length > 0 && arr.every(r => r && typeof r === 'object' && !Array.isArray(r));
const dataKeys = () => Object.keys(DB).filter(k => typeof DB[k] !== 'function' && k[0] !== '_');

/* ---------- baseline fingerprint of the generated sample data ---------- */
const BASE = {}; let size = 0;
dataKeys().forEach(k => { const v = DB[k];
  if (Array.isArray(v) && keyed(v)) { const m = new Map(), ids = keysOf(v); v.forEach((r, i) => { const s = J(r); size += s.length; m.set(ids[i], s); }); BASE[k] = { m, ids, order: ids.join('\u0001') }; }
  else { const s = J(v); size += (s || '').length; BASE[k] = { w: s }; } });
const VER = 'v' + size + '.' + DB.apps.length + '.' + DB.entities.length;

/* ---------- diff against the baseline ---------- */
const diff = () => { const out = {}; let n = 0;
  dataKeys().forEach(k => { const v = DB[k], b = BASE[k];
    if (b && b.m && Array.isArray(v) && keyed(v)) { const u = {}; let c = 0;
      const ids = keysOf(v); v.forEach((r, i) => { const s = J(r); if (b.m.get(ids[i]) !== s) { u[ids[i]] = r; c++; } });
      let o = null, rm = null, ins = null;
      if (ids.join('\u0001') !== b.order) {            /* order changed: store inserts / removals when the base order is otherwise kept */
        const cur = new Set(ids), kept = ids.filter(id => b.m.has(id));
        rm = b.ids.filter(id => !cur.has(id)); const baseKept = b.ids.filter(id => cur.has(id));
        if (kept.join('\u0001') === baseKept.join('\u0001')) ins = ids.map((id, i) => [i, id]).filter(([, id]) => !b.m.has(id)).map(([i, id]) => [i, id]);
        else { o = ids; rm = null; } }
      if (c || o || rm || ins) { out[k] = { u }; if (o) out[k].o = o; if (rm && rm.length) out[k].rm = rm; if (ins && ins.length) out[k].ins = ins; n += c || 1; } }
    else { const s = J(v); if (!b || s !== b.w) { out[k] = { w: v }; n++; } } });
  return { out, n }; };

/* ---------- restore (in place, so modules holding a reference keep it) ---------- */
const restore = p => {
  Object.entries(p.keys || {}).forEach(([k, x]) => {
    if ('w' in x) { const cur = DB[k];
      if (Array.isArray(cur) && Array.isArray(x.w)) cur.splice(0, cur.length, ...x.w);
      else if (cur && x.w && typeof cur === 'object' && typeof x.w === 'object' && !Array.isArray(cur) && !Array.isArray(x.w)) { Object.keys(cur).forEach(y => delete cur[y]); Object.assign(cur, x.w); }
      else DB[k] = x.w;
      return; }
    const arr = DB[k]; if (!Array.isArray(arr)) return;
    const ks = keysOf(arr), m = new Map(arr.map((r, i) => [ks[i], r]));
    Object.entries(x.u || {}).forEach(([id, rec]) => { const ex = m.get(id);
      if (ex) { Object.keys(ex).forEach(y => delete ex[y]); Object.assign(ex, rec); } else m.set(id, rec); });
    if (x.o) { arr.length = 0; x.o.forEach(id => m.has(id) && arr.push(m.get(id))); }
    else if (x.rm || x.ins) { const gone = new Set(x.rm || []);
      for (let i = arr.length - 1; i >= 0; i--) if (gone.has(ks[i])) arr.splice(i, 1);
      (x.ins || []).forEach(([i, id]) => m.has(id) && arr.splice(i, 0, m.get(id))); }
  });
  if (p.uid) DB.uidAt(p.uid);
  DB.bump();
};

let saved = null, blocked = false, warned = false, resetting = false;
try { const raw = localStorage.getItem(KEY); if (raw) { const p = JSON.parse(raw);
  if (p.v === VER) { restore(p); saved = p; } else localStorage.removeItem(KEY); } }
catch (e) { try { localStorage.removeItem(KEY); } catch (e2) { /* storage blocked */ } saved = null; }
App.demoSaved = () => saved;

let last = saved ? J(saved.keys) : J({});
const save = () => { if (resetting || blocked) return;
  const { out, n } = diff(), body = J(out); if (body === last) return;
  const p = { v: VER, t: App.nowISO ? App.nowISO() : new Date().toISOString(), n, uid: DB.uidAt(), keys: out };
  try { if (n) localStorage.setItem(KEY, JSON.stringify(p, rep)); else localStorage.removeItem(KEY); last = body; saved = n ? p : null; }
  catch (e) { blocked = true; if (!warned) { warned = true; App.toast('Demo changes could not be saved in this browser', 'warn', 'Storage is full or blocked. Your changes last until you refresh.'); } } };
let st; const later = () => { clearTimeout(st); st = setTimeout(save, 700); };
['click', 'change', 'submit'].forEach(ev => document.addEventListener(ev, later, true));
document.addEventListener('keydown', e => { if (e.key === 'Enter') later(); }, true);
window.addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });

/* another tab saved: this tab's data is now out of date */
window.addEventListener('storage', e => { if (e.key !== KEY) return;
  App.toast('Demo data changed in another tab', 'warn', 'Refresh this tab before you continue, or its next change will overwrite the other tab.'); });

/* ---------- keep this tab's persona across a refresh ---------- */
const sign = App.signIn;
App.signIn = (role, uid) => { const r = sign(role, uid); try { sessionStorage.setItem(SKEY, JSON.stringify({ role: App.state.role, uid: App.state.user ? App.state.user.id : null })); } catch (e) { /* ignore */ } return r; };
try { const s = JSON.parse(sessionStorage.getItem(SKEY) || 'null'), r0 = (location.hash.replace(/^#\/?/, '').split('/')[0] || '');
  if (s && s.role && s.role === r0 && s.uid && DB.user(s.uid)) sign(s.role, s.uid); } catch (e) { /* ignore */ }

/* ---------- reset ---------- */
App.act('core.resetDemo', () => { App.closePop && App.closePop();
  const p = saved;
  App.modal({ title: 'Reset demo data?', size: 'sm', body: `<p>This removes every change made in this browser${p ? ` (last saved ${App.fdt ? App.fdt(p.t) : p.t})` : ''}: published dashboards, users, merges, applications, notes and settings. The original sample data is loaded again and you return to the sign-in screen.</p>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Reset demo data', { kind: 'danger', icon: 'refresh', act: 'core.resetDemoOk' }) }); });
App.act('core.resetDemoOk', () => { resetting = true; clearTimeout(st);
  try { localStorage.removeItem(KEY); sessionStorage.removeItem(SKEY); } catch (e) { /* ignore */ }
  location.hash = '#/login'; location.reload(); });
})();
