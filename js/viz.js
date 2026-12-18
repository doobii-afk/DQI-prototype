/* QCI DQI prototype: shared dashboard engine — KPI maths, filters, widgets, multi-series charts and the India map.
 *
 *   Dash.F(prefix)                     read filter values from App.ui (prefix.board, .scheme, .sector, .state, .district, .period)
 *   Dash.filterBar(prefix, which)      one row of filter selects (only Boards/schemes/States the user may see)
 *   Dash.apply(scope, f)               -> {apps, certs, ncs, invoices, tickets} filtered by f (scope already applies the access rule)
 *   Dash.value(kpiId, scope, f)        -> number | null      Dash.fmt(kpiId, v) -> display string (Restricted when the KPI's field is hidden)
 *   Dash.group(kpiId, scope, f, by)    -> [{k, l, v}] grouped by board | scheme | sector | state | district | common | month
 *   Dash.widget(w, {scope, f, edit})   -> html for a dashboard widget {type, kpi, by, title, span, filters}
 *   Dash.flags(scope, f)               -> flag list (SLA breaches, NC spikes, repeated pairings, expiring) — System #12
 *   Viz.donut({data:[{l,v,color}]}) · Viz.stack({cats, series:[{k,l,color}], data:{cat:{k:v}}, act}) · Viz.funnel(steps) · Viz.heat({rows, cols, cell(r,c)->{v,go}})
 *   Viz.map({mode:'points'|'shade'|'assessors', scope, f, act, sel, h}) — schematic outline; Bharat Maps base layer in production
 */
(() => {
const Dash = window.Dash = {}, Viz = window.Viz = {};
const esc = App.esc;
const PERIODS = [['fy', 'FY 2026-27 (Apr–Nov)'], ['12m', 'Last 12 months'], ['q', 'This quarter (Oct–Nov)'], ['all', 'All years (since 2024)']];
Dash.PERIODS = PERIODS;
const pStart = p => ({ fy: '2026-04-01', '12m': DB.add(DB.TODAY, -365), q: '2026-10-01', all: '2000-01-01' })[p || 'fy'];
Dash.pStart = pStart;
const inP = (d, f) => d && d >= pStart(f.period) && d <= DB.TODAY;

/* ---------- filters ---------- */
Dash.F = (px, def = {}) => ({ board: App.get(px + '.board', def.board || ''), scheme: App.get(px + '.scheme', def.scheme || ''), sector: App.get(px + '.sector', def.sector || ''), state: App.get(px + '.state', def.state || ''), district: App.get(px + '.district', def.district || ''), period: App.get(px + '.period', def.period || 'fy') });
Dash.filterBar = (px, which = ['board', 'scheme', 'sector', 'state', 'district', 'period'], def = {}) => {
  const sc = App.scope(), f = Dash.F(px, def), parts = [];
  if (which.includes('board') && sc.boards.length > 1) parts.push(UI.select(px + '.board', [['', 'All Boards']].concat(sc.boards.map(b => [b, b])), { def: def.board || '' }));
  if (which.includes('scheme')) parts.push(UI.select(px + '.scheme', [['', 'All schemes']].concat(sc.schemes.filter(s => !f.board || DB.scheme(s).board === f.board).map(s => [s, DB.scheme(s).board + ' · ' + DB.scheme(s).name])), { def: def.scheme || '' }));
  if (which.includes('sector')) parts.push(UI.select(px + '.sector', [['', 'All sectors']].concat(DB.sectors.map(s => [s.code, s.name])), { def: def.sector || '' }));
  const sts = sc.rule.states === '*' ? DB.states : DB.states.filter(s => sc.rule.states.includes(s.code));
  if (which.includes('state')) parts.push(UI.select(px + '.state', [['', sts.length === 1 ? sts[0].name : 'All States']].concat(sts.length === 1 ? [] : sts.map(s => [s.code, s.name])), { def: def.state || '' }));
  if (which.includes('district')) { const st = DB.state(f.state || (sts.length === 1 ? sts[0].code : '')); parts.push(UI.select(px + '.district', [['', st ? 'All districts' : 'District (pick a State)']].concat(st ? st.d.map(d => [d.code, d.name]) : []), { def: def.district || '' })); }
  if (which.includes('period')) parts.push(UI.select(px + '.period', PERIODS, { def: def.period || 'fy' }));
  const any = ['board', 'scheme', 'sector', 'state', 'district'].some(k => f[k] && f[k] !== def[k]) || (f.period !== (def.period || 'fy'));
  return `<div class="fbar">${UI.i('filter')}${parts.join('')}${any ? `<button class="link" data-act="dash.clear" data-px="${px}">Clear</button>` : ''}</div>`;
};
App.act('dash.clear', el => { const px = el.dataset.px; ['board', 'scheme', 'sector', 'state', 'district', 'period'].forEach(k => delete App.ui[px + '.' + k]); App.render(); });
const match = (r, f) => (!f.board || r.board === f.board) && (!f.scheme || r.scheme === f.scheme) && (!f.state || r.state === f.state) && (!f.district || r.district === f.district) && (!f.sector || (r.sector || (DB.entity(r.entity) || {}).sector) === f.sector);
Dash.match = match;
Dash.apply = (sc, f) => ({
  apps: sc.apps.filter(a => match(a, f)), certs: sc.certs.filter(c => match(c, f)),
  ncs: sc.ncs.filter(n => match(Object.assign({ district: (DB.app(n.app) || {}).district, sector: (DB.app(n.app) || {}).sector }, n), f)),
  invoices: sc.invoices.filter(i => match(Object.assign({ district: (DB.app(i.app) || {}).district, sector: (DB.app(i.app) || {}).sector }, i), f)),
  tickets: sc.tickets.filter(t => (!f.board || t.board === f.board) && (!f.state || t.state === f.state))
});

/* ---------- KPI maths ---------- */
/* KPIs created in the KPI Library resolve to the seeded KPI with the same measure + status filter */
const BASE_OF = { 'count_apps|received': 'k_recv', 'count_apps|approved': 'k_appr', 'count_apps|rejected': 'k_rej', 'count_apps|pending': 'k_pend', 'count_entities|active': 'k_ent', 'count_certs|suspended': 'k_susp', 'count_certs|withdrawn': 'k_susp', 'avg_tat|decided': 'k_tat', 'avg_tat|approved': 'k_tat', 'sla_pct|pending': 'k_sla', 'sum_fee|paid': 'k_fee', 'count_ncs|open': 'k_nc', 'count_certs|issued': 'k_cert', 'count_certs|active': 'k_cert', 'count_tickets|open': 'k_tix' };
const baseId = k => /^k_(recv|appr|rej|pend|ent|susp|tat|sla|fee|nc|cert|tix)$/.test(k.id) ? k.id : BASE_OF[k.measure + '|' + k.statusF] || BASE_OF[Object.keys(BASE_OF).find(x => x.startsWith((k.measure || '') + '|')) || ''] || 'k_recv';
const rowsFor = (k, d, f) => {
  switch (baseId(k)) {
    case 'k_recv': return [d.apps.filter(a => inP(a.received, f)), r => r.length, a => a.received];
    case 'k_appr': return [d.apps.filter(a => a.status === 'Approved' && inP(a.decided, f)), r => r.length, a => a.decided];
    case 'k_rej': return [d.apps.filter(a => a.status === 'Rejected' && inP(a.decided, f)), r => r.length, a => a.decided];
    case 'k_pend': return [d.apps.filter(a => a.status === 'In progress'), r => r.length, a => a.received];
    case 'k_ent': { const c = d.certs.filter(x => x.status === 'Active'); return [c, r => new Set(r.map(x => x.entity)).size, x => x.from]; }
    case 'k_susp': return [d.certs.filter(c => c.status === 'Suspended' || c.status === 'Withdrawn'), r => r.length, x => x.from];
    case 'k_tat': return [d.apps.filter(a => a.tat != null && a.status !== 'Withdrawn' && inP(a.decided, f)), r => r.length ? Math.round(r.reduce((s, a) => s + a.tat, 0) / r.length) : null, a => a.decided];
    case 'k_sla': return [d.apps.filter(a => a.status === 'In progress'), r => r.length ? r.filter(a => a.breach).length / r.length * 100 : null, a => a.received];
    case 'k_fee': return [d.invoices.filter(i => i.status === 'Paid' && inP(i.paidOn, f)), r => r.reduce((s, i) => s + i.amount, 0), i => i.paidOn];
    case 'k_nc': return [d.ncs.filter(n => n.status === 'Open'), r => r.length, n => n.raised];
    case 'k_cert': return [d.certs.filter(c => inP(c.from, f) && !String(c.issuedIn).includes('migrated')), r => r.length, c => c.from];
    case 'k_tix': return [d.tickets.filter(t => !t.closed), r => r.length, t => t.opened];
    default: return [d.apps.filter(a => inP(a.received, f)), r => r.length, a => a.received];
  }
};
/* formula KPIs (KPI Library #10): KPI A (÷ × + −) KPI B, optionally × 100, computed from the two library KPIs on the same scoped, filtered rows */
Dash.fx = (fx, a, b) => { if (a == null || b == null) return null; const v = fx.op === '/' ? (b ? a / b : null) : fx.op === '*' ? a * b : fx.op === '+' ? a + b : a - b; return v != null && isFinite(v) && fx.pct ? v * 100 : v; };
Dash.rows = (kid, sc, f) => { const k = DB.kpi(kid); if (k && k.formula) return Dash.rows(k.formula.a, sc, f);   /* drill-down of a formula opens the records of KPI A (the numerator) */
  return rowsFor(k || { id: kid }, Dash.apply(sc, f), f)[0]; };
Dash.value = (kid, sc, f) => { const k = DB.kpi(kid); if (k && k.formula) return Dash.fx(k.formula, Dash.value(k.formula.a, sc, f), Dash.value(k.formula.b, sc, f));
  const [rows, agg] = rowsFor(k, Dash.apply(sc, f), f); return agg(rows); };
Dash.hidden = (kid, sc) => { const k = DB.kpi(kid); if (k && k.formula) return Dash.hidden(k.formula.a, sc) || Dash.hidden(k.formula.b, sc);   /* hidden if either input is */
  return !!(k && k.field && sc.mode(k.field) === 'hide'); };
Dash.fmt = (kid, v, sc = App.scope()) => { const k = DB.kpi(kid) || {}; if (Dash.hidden(kid, sc)) return null; if (v == null) return '—';
  return k.fmt === 'inr' ? App.compactINR(v) : k.fmt === 'pct' ? App.pct(v) : k.formula && k.fmt === 'num' && Math.abs(v) < 10 ? (+v).toFixed(2) : k.fmt === 'days' ? Math.round(v) + ' d' : App.num(v); };
Dash.tone = (kid, v) => { const k = DB.kpi(kid); if (!k || !k.th || v == null) return 'info';
  return k.dir === 'up' ? (v >= k.th[0] ? 'ok' : v >= k.th[1] ? 'warn' : 'bad') : (v <= k.th[0] ? 'ok' : v <= k.th[1] ? 'warn' : 'bad'); };   /* dir 'up': higher is better */
Dash.target = k => k && k.target != null ? `Target ${k.dir === 'up' ? '≥' : '≤'} ${k.target}${k.fmt === 'pct' ? '%' : k.fmt === 'days' ? ' days' : ''}` : '';
const keyOf = (r, by, dateOf) => {
  if (by === 'month') return DB.month(dateOf(r) || DB.TODAY);
  if (by === 'common') return r.common || (r.status === 'Active' ? 'Certificate' : r.status) || '—';
  if (by === 'sector') return r.sector || (DB.entity(r.entity) || {}).sector;
  if (by === 'district') return r.district || (DB.app(r.app) || {}).district;
  if (by === 'status') return r.status === 'In progress' ? 'Pending' : r.status;   /* decision status of each application in the KPI */
  return r[by];
};
const labelOf = (k, by) => by === 'state' ? (DB.state(k) || {}).name || k : by === 'district' ? (DB.district(k) || {}).name || k : by === 'scheme' ? (DB.scheme(k) || {}).name || k : by === 'sector' ? (DB.sector(k) || {}).name || k : by === 'month' ? DB.mLabel(k) : k;
Dash.label = labelOf;
const LEVEL_COL = { 'ZED Bronze': '#A9713A', 'ZED Silver': '#8E99A8', 'ZED Gold': '#C9A227' };
const STATUS_ORDER = ['Approved', 'Rejected', 'Pending', 'Withdrawn'], STATUS_COL = { Approved: '#2E7D5B', Rejected: '#B5473A', Pending: '#C8902E', Withdrawn: '#8A94A6' };
Dash.group = (kid, sc, f, by) => {
  const k = DB.kpi(kid) || { id: kid };
  if (k.formula) { const gb = Dash.group(k.formula.b, sc, f, by), out = Dash.group(k.formula.a, sc, f, by).map(x => { const y = gb.find(z => z.k === x.k); return Object.assign({}, x, { v: Dash.fx(k.formula, x.v, y ? y.v : 0) }); }).filter(x => x.v != null && isFinite(x.v));
    if (!['common', 'month', 'board'].includes(by)) out.sort((a, b) => b.v - a.v); return out; } const f2 = by === 'month' ? Object.assign({}, f, { period: f.period === 'q' || f.period === 'fy' ? '12m' : f.period }) : f;
  const [rows, agg, dateOf] = rowsFor(k, Dash.apply(sc, f2), f2);
  const g = {}; rows.forEach(r => { const key = keyOf(r, by, dateOf); (g[key] = g[key] || []).push(r); });
  let keys = Object.keys(g);
  if (by === 'common') keys = DB.COMMON.filter(c => g[c]);
  else if (by === 'month') keys = DB.months(f.period === 'all' ? 35 : 12).filter(m => m >= DB.month(pStart(f2.period)));
  else if (by === 'board') keys = DB.boards.map(b => b.id).filter(b => g[b]);
  else if (by === 'status') keys = STATUS_ORDER.filter(s => g[s]).concat(keys.filter(s => !STATUS_ORDER.includes(s)));
  const out = keys.map(key => ({ k: key, l: labelOf(key, by), v: agg(g[key] || []) || 0, rows: g[key] || [] }));
  if (!['common', 'month', 'board', 'status'].includes(by)) out.sort((a, b) => b.v - a.v);
  return out;
};

/* ---------- flags (System #12 Pattern Detection, A-13) ---------- */
Dash.flags = (sc, f = {}) => {
  const d = Dash.apply(sc, f), out = [];
  const br = d.apps.filter(a => a.breach);
  if (br.length) out.push({ type: 'SLA breach', tone: 'bad', icon: 'clock', title: `${br.length} application${br.length === 1 ? '' : 's'} past ${br.length === 1 ? 'its' : 'their'} stage SLA`, reason: `Days in current stage exceed the SLA set in the Board's tracking structure. Worst: ${br.sort((a, b) => (b.days - b.sla) - (a.days - a.sla))[0].id} (${br[0].days - br[0].sla} days over).`, rows: br, kind: 'apps' });
  /* NC spike: a clause's share of a scheme's NCs in Oct–Nov is > 1.5× its share over the previous 6 months (A-13) */
  const recent = DB.months(2), prev = DB.months(8).slice(0, 6), cnt = {}, tot = {};
  d.ncs.forEach(n => { const m = DB.month(n.raised), per = recent.includes(m) ? 'c' : prev.includes(m) ? 'p' : null; if (!per) return; const k = n.scheme + '|' + n.clause; cnt[k] = cnt[k] || { c: 0, p: 0 }; cnt[k][per]++; tot[n.scheme] = tot[n.scheme] || { c: 0, p: 0 }; tot[n.scheme][per]++; });
  Object.entries(cnt).forEach(([k, v]) => { const [sch, cl] = k.split('|'), T = tot[sch]; const sc_ = v.c / Math.max(1, T.c), sp = v.p / Math.max(1, T.p), exp = sp * T.c / 2 * 2;
    if (v.c >= 20 && sc_ > 1.5 * sp) out.push({ type: 'NC spike', tone: 'warn', icon: 'alert', title: `NC spike · ${DB.scheme(sch).board} ${DB.scheme(sch).name} · clause ${cl.split(' ')[0]}`, reason: `${v.c} NCs on "${cl}" in Oct–Nov — ${(sc_ * 100).toFixed(0)}% of the scheme's NCs vs ${(sp * 100).toFixed(0)}% over the previous 6 months (${(sc_ / Math.max(sp, .001)).toFixed(1)}×, threshold 1.5×).`, rows: d.ncs.filter(n => n.scheme === sch && n.clause === cl && recent.includes(DB.month(n.raised))), kind: 'ncs' }); });
  DB.pairings.filter(p => sc.boards.includes(p.board) && (!f.board || p.board === f.board)).forEach(p => out.push({ type: 'Repeated pairing', tone: 'warn', icon: 'users', title: `Repeated assessor–entity pairing · ${p.board}`, reason: `${App.fvt('assessor', DB.person(p.assessor).name) || 'An assessor'} assessed ${DB.entity(p.entity).name} ${p.visits.length} times in 36 months (threshold 3).`, rows: [p], kind: 'pair' }));
  [30, 60, 90].forEach((n, i) => { const lo = i ? [30, 60][i - 1] : -1; const c = d.certs.filter(x => x.status === 'Active' && DB.days(DB.TODAY, x.to) > lo && DB.days(DB.TODAY, x.to) <= n); if (c.length) out.push({ type: 'Expiring', tone: n === 30 ? 'bad' : 'info', icon: 'calendar', title: `${c.length} accreditations expire in ${lo + 1}–${n} days`, reason: `Active certificates with validity ending between ${App.fd(DB.add(DB.TODAY, lo + 1))} and ${App.fd(DB.add(DB.TODAY, n))}.`, rows: c, kind: 'certs' }); });
  return out;
};

/* ---------- widgets ---------- */
Dash.widget = (w, { sc = App.scope(), f = {}, edit = false } = {}) => {
  const f2 = Object.assign({}, f); Object.entries(w.filters || {}).forEach(([k, v]) => { if (v) f2[k] = v; });
  /* CEO widgets (built on the National Overview cards): no KPI or breakdown to choose */
  if (Dash.ceoW && Dash.ceoW[w.type]) { const t = DB.WIDGET_TYPES.find(x => x[0] === w.type);
    return `<section class="w card"><div class="card-h"><div><h2>${esc(w.title || t[1])}</h2><p>${esc(t[3] || '')}</p></div></div><div class="card-b">${Dash.ceoW[w.type](sc, Object.assign({ period: 'fy' }, f2))}</div></section>`; }
  const k = DB.kpi(w.kpi) || DB.kpis[0], title = w.title || k.name;
  const hidden = Dash.hidden(k.id, sc);
  const restricted = `<div class="w-restricted">${UI.restricted()}<small>${esc(k.name)} uses ${esc((DB.FIELDS.find(x => x.id === k.field) || {}).name || 'a restricted field')}, hidden by your data-access rule</small></div>`;
  if (w.type === 'kpi') { const v = Dash.value(k.id, sc, f2); return `<div class="w w-kpi" ${edit ? '' : ''}>${UI.kpi({ label: title, value: hidden ? UI.restricted() : Dash.fmt(k.id, v, sc), icon: { k_fee: 'rupee', k_tat: 'clock', k_sla: 'alert', k_ent: 'building', k_susp: 'ban', k_nc: 'flag' }[k.id] || (k.formula ? 'percent' : 'chart'), tone: k.th ? Dash.tone(k.id, v) : 'info', sub: Dash.target(k) || (k.formula ? 'Formula · from the KPI library' : '') })}</div>`; }
  /* a ratio is not a share of a whole: donut and map widgets of a formula KPI are drawn as bars */
  if (k.formula && (w.type === 'donut' || w.type === 'map')) return Dash.widget(Object.assign({}, w, { type: 'bar', by: w.type === 'map' ? 'state' : w.by }), { sc, f, edit });
  const by = w.by || 'board';
  const body = hidden ? restricted : (() => {
    const g = Dash.group(k.id, sc, f2, by).filter(x => by !== 'status' || !(w.hideSt || []).includes(x.k));   /* statuses the admin chose to leave out */
    if (!g.length) return UI.empty('chart', 'No data in your access for this widget', '');
    const color = by === 'board' ? null : '#1F4E9C';
    if (w.type === 'bar') return Chart.bars({ data: g.slice(0, 12).map(x => ({ l: by === 'state' ? (DB.state(x.k) || {}).ab || x.l : x.l.length > 12 ? x.l.slice(0, 11) + '…' : x.l, v: x.v, color: by === 'board' ? DB.BOARD_COLORS[x.k] : color, tip: x.l + '\n' + Dash.fmt(k.id, x.v, sc) })), h: 220, label: title, fmt: v => Dash.fmt(k.id, v, sc) });
    if (w.type === 'line') return Chart.line({ data: g.map(x => ({ l: x.l, v: x.v, tip: x.l + '\n' + Dash.fmt(k.id, x.v, sc) })), h: 220, label: title, yfmt: k.fmt === 'inr' ? App.compact : undefined });
    if (w.type === 'donut') return Viz.donut({ data: g.slice(0, 7).map((x, i) => ({ l: x.l, v: x.v, color: by === 'board' ? DB.BOARD_COLORS[x.k] : by === 'status' ? STATUS_COL[x.k] || Viz.PAL[i] : by === 'scope' && LEVEL_COL[x.k] ? LEVEL_COL[x.k] : Viz.PAL[i] })), fmt: v => Dash.fmt(k.id, v, sc), show: w.vals || 'count', legend: w.legend !== false });
    if (w.type === 'table') return UI.table({ cols: [{ l: DB.BREAKDOWNS.find(b => b[0] === by)[1], r: x => by === 'board' ? UI.board(x.k) : esc(x.l) }, { l: k.name, al: 'r', r: x => `<b class="num">${Dash.fmt(k.id, x.v, sc)}</b>` }], rows: g.slice(0, 10) });
    if (w.type === 'map') return Viz.map({ mode: 'shade', sc, f: f2, h: 300, kpi: k.id });
    if (w.type === 'funnel') { const d = Dash.apply(sc, f2); const st = DB.COMMON.slice(0, 5).map(c => ({ l: c, v: d.apps.filter(a => DB.COMMON.indexOf(a.common) >= DB.COMMON.indexOf(c) || a.status === 'Approved').length })); return Viz.funnel(st); }
    if (w.type === 'heat') return Viz.ageHeat(sc, f2);
    if (w.type === 'flags') { const fl = Dash.flags(sc, f2); return fl.length ? `<div class="flag-mini">${fl.slice(0, 5).map(x => `<div class="fm tone-${x.tone}">${UI.i(x.icon)}<span>${esc(x.title)}</span></div>`).join('')}</div>` : UI.empty('flag', 'No flags', ''); }
    return '';
  })();
  return `<section class="w card"><div class="card-h"><div><h2>${esc(title)}</h2><p>${esc(DB.WIDGET_TYPES.find(t => t[0] === w.type)[1])}${w.type !== 'kpi' && w.type !== 'flags' && w.type !== 'heat' && w.type !== 'funnel' ? ' · by ' + DB.BREAKDOWNS.find(b => b[0] === by)[1].toLowerCase() : ''}</p></div></div><div class="card-b">${body}</div></section>`;
};
/* render a whole dashboard page (KPI tiles in a row, other widgets in a 4-column grid; span 1–4) */
/* page / widget level assignment (Super Admin #9): empty roles+users = everyone who has the dashboard */
Dash.visible = (item, u = App.dataUser()) => !((item.roles || []).length || (item.users || []).length) || (u && ((item.users || []).includes(u.id) || (u.roles || []).some(r => (item.roles || []).includes(r))));
Dash.forUser = (u = App.dataUser()) => DB.dashboards.filter(d => d.status === 'Published' && u && ((d.users || []).includes(u.id) || (u.roles || []).some(r => (d.roles || []).includes(r)))
  && (!d.board || (d.users || []).includes(u.id) || (r => !r || r.boards === '*' || (r.boards || []).includes(d.board))(DB.effRule(u))));   /* a Board dashboard reaches role holders of that Board only */
Dash.page = (pg, opts = {}) => {
  const ws = (pg.widgets || []).filter(w => opts.edit || Dash.visible(w)), kp = ws.filter(w => w.type === 'kpi'), rest = ws.filter(w => w.type !== 'kpi');
  return `${kp.length ? `<div class="kpis k${Math.min(kp.length, 4)}">${kp.map(w => Dash.widget(w, opts)).join('')}</div>` : ''}
    <div class="wgrid">${rest.map(w => `<div class="wcell s${Math.min(4, w.span || 2)}">${Dash.widget(w, opts)}</div>`).join('')}</div>`;
};

/* ---------- multi-series & special charts ---------- */
Viz.PAL = ['#1E3A6B', '#3F6BA8', '#7C9CC9', '#B4C7E3', '#4D5B70', '#8A96A8', '#C5CDD8', '#2B4C80'];
Viz.donut = ({ data, fmt = App.num, size = 150, center = '', centerL = 'total', show = 'count', legend = true }) => {   /* show: count · pct · both · none (values hidden) */
  const tot = data.reduce((s, d) => s + d.v, 0) || 1, pc = v => (v / tot * 100).toFixed(1) + '%', val = v => show === 'none' ? '' : show === 'pct' ? pc(v) : show === 'both' ? fmt(v) + ' · ' + pc(v) : fmt(v), r = size / 2 - 10, C = 2 * Math.PI * r; let off = 0;
  const arcs = data.map(d => { const len = d.v / tot * C, gap = data.length > 1 ? Math.min(2, len) : 0; const s = `<circle r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="${d.color}" stroke-width="18" stroke-dasharray="${Math.max(0, len - gap)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 ${size / 2} ${size / 2})" data-tip="${esc(d.l)}${show === 'none' ? '' : '\n' + esc(val(d.v))}"/>`; off += len; return s; }).join('');
  return `<div class="donut"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Donut chart">${arcs}${show === 'count' || show === 'both' || center ? `<text x="50%" y="48%" text-anchor="middle" class="dn-v">${esc(center || fmt(tot))}</text><text x="50%" y="60%" text-anchor="middle" class="dn-l">${esc(centerL)}</text>` : ''}</svg>
    ${legend ? '' : '<!--'}<ul class="lg">${data.map(d => `<li><i style="background:${d.color}"></i><span>${esc(d.l)}</span>${show === 'none' ? '' : `<b>${esc(val(d.v))}</b>`}</li>`).join('')}</ul>${legend ? '' : '-->'}</div>`;
};
/* horizontal stacked bars: one row per category, one segment per series (e.g. common stage × Board) */
Viz.stack = ({ cats, series, data, act = '', fmt = App.num }) => {
  const max = Math.max(1, ...cats.map(c => series.reduce((s, x) => s + ((data[c] || {})[x.k] || 0), 0)));
  return `<div class="stack">${cats.map(c => { const tot = series.reduce((s, x) => s + ((data[c] || {})[x.k] || 0), 0);
    return `<div class="st-row"><span class="st-l">${esc(c)}</span><span class="st-bar" style="--w:${tot / max * 100}%">${series.map(x => { const v = (data[c] || {})[x.k] || 0; return v ? `<i style="flex:${v};background:${x.color}" ${act ? `data-act="${act}" data-cat="${esc(c)}" data-ser="${esc(x.k)}"` : ''} data-tip="${esc(c)} · ${esc(x.l)}\n${esc(fmt(v))}${act ? '\nClick to open the list' : ''}"></i>` : ''; }).join('')}</span><b class="st-v">${esc(fmt(tot))}</b></div>`; }).join('')}
    <div class="lg row">${series.map(x => `<span><i style="background:${x.color}"></i>${esc(x.l)}</span>`).join('')}</div></div>`;
};
Viz.funnel = steps => { const m = Math.max(1, ...steps.map(s => s.v)); return `<div class="funnel">${steps.map((s, i) => `<div class="fn-row ${s.act ? 'click' : ''}" ${s.act ? `data-act="${s.act}" data-step="${esc(s.k || s.l)}"` : ''} data-tip="${esc(s.l)}\n${App.num(s.v)}${i ? ' · ' + (s.v / Math.max(1, steps[i - 1].v) * 100).toFixed(0) + '% of previous step' : ''}"><span class="fn-l">${esc(s.l)}</span><span class="fn-t"><i style="width:${Math.max(2, s.v / m * 100)}%"></i></span><b>${App.num(s.v)}</b>${i ? `<em>${(s.v / Math.max(1, steps[i - 1].v) * 100).toFixed(0)}%</em>` : '<em></em>'}</div>`).join('')}</div>`; };
Viz.heat = ({ rows, cols, cell, rowL = r => r, colL = c => c }) => {
  const vals = []; rows.forEach(r => cols.forEach(c => vals.push(cell(r, c).v))); const mx = Math.max(1, ...vals);
  return `<div class="heat" style="grid-template-columns:minmax(120px,1.3fr) repeat(${cols.length},1fr)"><span></span>${cols.map(c => `<span class="hh">${esc(colL(c))}</span>`).join('')}
    ${rows.map(r => `<span class="hr">${esc(rowL(r))}</span>${cols.map(c => { const x = cell(r, c), a = x.v / mx; return `<span class="hc ${x.v ? 'click' : ''} ${a > .55 ? 'dark' : ''}" style="--a:${x.v ? .08 + a * .85 : 0}" ${x.v && x.act ? `data-act="${x.act}" ${Object.entries(x.data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}` : ''} data-tip="${esc(rowL(r))} · ${esc(colL(c))}\n${App.num(x.v)} applications${x.extra ? '\n' + x.extra : ''}">${x.v ? App.num(x.v) : '·'}</span>`; }).join('')}`).join('')}</div>`;
};
Viz.BUCKETS = [['0-30', 0, 30], ['31-60', 31, 60], ['61-90', 61, 90], ['>90', 91, 1e9]];
Viz.ageHeat = (sc, f, act = 'ld.heatCell') => { const d = Dash.apply(sc, f).apps.filter(a => a.status === 'In progress');
  return Viz.heat({ rows: DB.COMMON.slice(0, 4), cols: Viz.BUCKETS.map(b => b[0]), colL: c => c + ' days', cell: (r, c) => { const b = Viz.BUCKETS.find(x => x[0] === c); const rs = d.filter(a => a.common === r && a.days >= b[1] && a.days <= b[2]); return { v: rs.length, act, data: { stage: r, bucket: c }, extra: rs.filter(a => a.breach).length + ' past SLA' }; } }); };

/* ---------- India map: State boundaries (js/geo-india.js, datameet / Survey of India based), LGD-coded States & districts ---------- */
const X0 = 67.5, X1 = 98, Y0 = 6, Y1 = 37.6, KX = Math.cos(23 * Math.PI / 180);
const proj = (lng, lat, W, H) => [(lng - X0) * KX / ((X1 - X0) * KX) * W, (Y1 - lat) / (Y1 - Y0) * H];
Viz.proj = proj;
const GEO = () => window.INDIA_GEO || { W: 600, H: 675, states: [] };
const seqFill = a => `color-mix(in srgb, var(--seq) ${Math.round(10 + a * 85)}%, var(--seq-0))`;
/* bounding box of a State's paths, for zooming */
const bbox = d => { const n = d.match(/-?\d+\.?\d*/g).map(Number); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); } return [x0, y0, x1, y1]; };
const bbCache = {};
Viz.map = ({ mode = 'points', sc = App.scope(), f = {}, act = '', sel = '', h = 420, kpi = 'k_ent', vals = {}, fill, tip, legendH = '' }) => {
  const G = GEO(), W = G.W, H = G.H, d = Dash.apply(sc, f), active = d.certs.filter(c => c.status === 'Active');
  const inRule = code => sc.rule.states === '*' || sc.rule.states.includes(code);
  const st = f.state ? DB.state(f.state) : null;
  /* view box: whole country, or zoomed to the filtered State */
  let vb = `0 0 ${W} ${H}`, k = 1;
  if (st) { const gs = G.states.find(x => x.c === st.code); if (gs) { const [x0, y0, x1, y1] = bbCache[st.code] = bbCache[st.code] || bbox(gs.d); const pad = 18, w = x1 - x0 + pad * 2, hh = y1 - y0 + pad * 2, sw = Math.max(w, hh * W / H), sh = sw * H / W; vb = `${(x0 + x1) / 2 - sw / 2} ${(y0 + y1) / 2 - sh / 2} ${sw} ${sh}`; k = W / sw; } }
  const sk = 1 / Math.sqrt(k);
  let values = {}, legend = '', overlay = '';
  if (mode === 'custom') values = vals;   /* caller-supplied value per State code, with its own fill / tip / legend */
  if (mode === 'shade' || mode === 'assessors') {
    if (mode === 'shade') (kpi === 'k_ent' ? active : Dash.rows(kpi, sc, f)).forEach(r => { values[r.state] = (values[r.state] || 0) + 1; });
    else { const ppl = DB.people.filter(p => sc.boards.some(b => p.boards.includes(b)) && (!f.board || p.boards.includes(f.board))), np = {}; ppl.forEach(p => { np[p.state] = (np[p.state] || 0) + 1; });
      const ent = {}; active.forEach(c => { ent[c.state] = (ent[c.state] || 0) + 1; });
      DB.states.forEach(s => { if (ent[s.code]) values[s.code] = np[s.code] ? ent[s.code] / np[s.code] : 999; });
      overlay = DB.states.filter(s => np[s.code]).map(s => { const [x, y] = proj(s.lng, s.lat, W, H); return `<g pointer-events="none"><circle cx="${x}" cy="${y}" r="${(5 + Math.sqrt(np[s.code]) * 2.2) * sk}" class="m-asr"/><text x="${x}" y="${y + 3.5 * sk}" text-anchor="middle" class="m-n" style="font-size:${9 * sk}px">${np[s.code]}</text></g>`; }).join(''); }
  }
  const vmax = Math.max(1, ...Object.values(values).filter(v => v < 999));
  const stateFill = code => { if (!code) return '#E4EAF3'; if (!inRule(code)) return '#F1F3F6'; const v = values[code];
    if (mode === 'custom') return v == null ? '#E4EAF3' : fill(v, code);
    if (mode === 'shade') return v ? seqFill(v / vmax) : '#E4EAF3';
    if (mode === 'assessors') return v == null ? '#E4EAF3' : v === 999 ? '#E3A49B' : v > 15 ? '#E9C98B' : seqFill(Math.min(1, v / 15) * .6);
    return st && code === st.code ? '#C9D7EC' : '#E4EAF3'; };
  const tipFor = (gs) => { const s = DB.state(gs.c), v = values[gs.c];
    if (!gs.c || !s) return `${gs.n}\nNo sample data`; if (!inRule(gs.c)) return `${gs.n}\nOutside your data access`;
    if (mode === 'custom') return tip(s, v);
    if (mode === 'shade') return `${s.name} (LGD ${s.code})\n${App.num(v || 0)} ${kpi === 'k_ent' ? 'accredited entities' : (DB.kpi(kpi) || {}).name || ''}`;
    if (mode === 'assessors') return `${s.name}\n${v == null ? 'No accredited entities' : v === 999 ? 'No assessor based in this State' : Math.round(v) + ' accredited entities per assessor'}`;
    return `${s.name}\n${App.num(active.filter(c => c.state === gs.c).length)} accredited entities`; };
  const clickable = gs => act && gs.c && inRule(gs.c) && mode !== 'points';
  const states = G.states.map(gs => `<path d="${gs.d}" class="m-st ${clickable(gs) ? 'click' : ''} ${gs.c && (sel === gs.c || (st && st.code === gs.c)) ? 'sel' : ''}" style="fill:${stateFill(gs.c)};stroke-width:${.7 * sk}" ${clickable(gs) ? `data-act="${act}" data-state="${gs.c}"` : ''} data-tip="${esc(tipFor(gs))}"/>`).join('');
  let g = '';
  if (mode === 'points') {
    const byD = {}; active.forEach(c => { const kk = c.district; byD[kk] = byD[kk] || { n: 0, b: {} }; byD[kk].n++; byD[kk].b[c.board] = (byD[kk].b[c.board] || 0) + 1; });
    const mx = Math.max(1, ...Object.values(byD).map(v => v.n));
    g = Object.entries(byD).sort((a, b) => b[1].n - a[1].n).map(([dc, v]) => { const dd = DB.district(dc); if (!dd || (st && dd.state !== st.code)) return ''; const [x, y] = proj(dd.lng, dd.lat, W, H); const r = (4 + Math.sqrt(v.n / mx) * 13) * sk; const top = Object.entries(v.b).sort((a, b) => b[1] - a[1]);
      return `<g class="m-pt ${act ? 'click' : ''} ${sel === dc ? 'sel' : ''}" ${act ? `data-act="${act}" data-state="${dd.state}" data-district="${dc}"` : ''} data-tip="${esc(dd.name)}, ${esc(DB.state(dd.state).name)}\n${App.num(v.n)} accredited entities\n${top.map(([b, n]) => b + ' ' + n).join(' · ')}"><circle cx="${x}" cy="${y}" r="${r}" style="stroke-width:${1.5 * sk}"/>${v.n >= mx * .25 || st ? `<text x="${x}" y="${y + 3.6 * sk}" text-anchor="middle" class="m-n" style="font-size:${(v.n >= 100 ? 9 : 10) * sk}px">${v.n}</text>` : ''}</g>`; }).join('');
    if (st) g += st.d.map(x => { const [px, py] = proj(x.lng, x.lat, W, H); const n = (byD[x.code] || { n: 0 }).n; return `<text x="${px}" y="${py + (6 + Math.sqrt(n / mx) * 13 + 11) * sk}" text-anchor="middle" class="m-dl" style="font-size:${9.5 * sk}px">${esc(x.name)}</text>`; }).join('');
    legend = `<span><i class="lg-c s"></i><i class="lg-c m"></i><i class="lg-c l"></i>Circle size = accredited entities in the district</span><em>${act ? 'Click a district for details' : ''}</em>`;
  } else if (mode === 'custom') legend = legendH;
  else if (mode === 'shade') legend = `<span>Fewer</span><i class="seq-bar"></i><span>More</span><em>${kpi === 'k_ent' ? 'Accredited entities' : (DB.kpi(kpi) || {}).name} by State${act ? ' · click a State' : ''}</em>`;
  else legend = `<span><i style="background:${seqFill(.35)}"></i>Covered</span><span><i style="background:#E9C98B"></i>&gt; 15 entities per assessor</span><span><i style="background:#E3A49B"></i>No local assessor</span><em>Number = assessors based in the State</em>`;
  return `<div class="map geo" style="height:${h}px"><svg viewBox="${vb}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Map of India">${states}${g}${overlay}</svg>
    <div class="map-lg">${legend}</div><span class="map-src">Survey of India based boundaries · Bharat Maps base layer in production</span></div>`;
};
})();
