/* QCI DQI prototype — Leadership & Regulators module (features list sheet "4. Leadership & Regulators", rows #1–19)
 * plus the System automations that surface here: #5 Bharat Maps / GIS, #6 Data refresh (as-of), #10 Stage mapping on ingest,
 * #11 SLA & ageing, #12 Pattern detection, #18 Scheduled report runner.
 *
 * Every page also renders for role 'pv' (View As User): numbers come only from App.scope(), fields go through App.fv,
 * permissions through App.can, and every link uses the current role prefix (R()).
 * Module-local shared data: DB.notes (annotations, #18), DB.schemeTargets (scheme targets, #11).
 */
(() => {
const esc = App.esc, T = DB.TODAY;
const R = () => (App.state.role === 'pv' ? 'pv' : App.state.role === 'sa' ? 'sa' : 'ld');   /* Super Admin sees the same pages under #/sa/ */
const H = p => `#/${R()}/${p}`;
const FX = 'ldf';                                    /* shared filter prefix of the regulator dashboard pages */
const inP = (d, f) => !!d && d >= Dash.pStart(f.period) && d <= T;
const sname = id => (DB.scheme(id) || {}).name || id;
const stName = c => (DB.state(c) || {}).name || c;
const stAb = c => (DB.state(c) || {}).ab || c;
const dName = c => (DB.district(c) || {}).name || c;
const eName = id => (DB.entity(id) || {}).name || id;
const bstage = a => (DB.appStage(a, a.stage) || {}).name || a.stage;
const overdue = a => (a.breach ? a.days - a.sla : 0);
const pct = (a, b) => (b ? a / b * 100 : 0);
const avg = arr => (arr.length ? Math.round(arr.reduce((s, x) => s + x, 0) / arr.length) : null);
const canDrill = () => App.can('drill');
const appA = id => `<a class="mono link" href="${H('app/' + encodeURIComponent(id))}">${esc(id)}</a>`;
const entA = (id, label) => `<a class="link" href="${H('entity/' + encodeURIComponent(id))}">${label}</a>`;
const appGo = a => (canDrill() ? H('app/' + encodeURIComponent(a.id)) : '');
const perL = f => (Dash.PERIODS.find(p => p[0] === (f.period || 'fy')) || [])[1] || '';
const ON = page => ['ld', 'pv', 'sa'].includes(App.state.role) && App.state.page === page;

/* ---------- module styles ---------- */
const css = `
.ld-k5{grid-template-columns:repeat(5,minmax(0,1fr))}.ld-k6{grid-template-columns:repeat(6,minmax(0,1fr))}
.ld-k6 .kpi{padding:14px 15px}.ld-k6 .kpi-v{font-size:22px}.ld-kbig .kpi-v{font-size:30px}
.ld-kt,.ld-ks{gap:4px}
.ld-kh{display:flex;align-items:center;gap:8px;min-width:0}.ld-kt .ld-kh{justify-content:space-between}
.ld-kt .kpi-ic{width:28px;height:28px;border-radius:9px}.ld-kt .kpi-ic .i{width:15px;height:15px}
.ld-ks{padding:13px 15px}.ld-ks .kpi-ic{width:26px;height:26px;border-radius:8px}.ld-ks .kpi-ic .i{width:14px;height:14px}
.ld-ks .kpi-l,.ld-ks .kpi-s,.ld-kt .kpi-s{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.ld-ks .kpi-v{font-size:22px;margin-top:2px}
.ld-kr{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;min-height:42px}
.ld-kviz{flex:none;width:112px;display:flex;justify-content:flex-end;padding-bottom:4px}
.ld-km{width:112px;display:flex;flex-direction:column;gap:5px}
.ld-km>div{position:relative;height:6px;border-radius:4px;background:#E6EBF2}
.ld-km i{position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:var(--td,#3F6BA8)}
.ld-km b{position:absolute;top:-3px;width:2px;height:12px;background:var(--ink-2);border-radius:1px}
.ld-km small{font-size:11px;color:var(--tc,var(--ink-3));font-weight:600;text-align:right;white-space:nowrap}
.ld-band{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:-6px 0 16px}
.ld-band .sys{flex:1;min-width:280px}
.ld-scope{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--brand-d);background:var(--brand-t);border-radius:8px;padding:3px 9px}
.ld-scope .i{width:14px;height:14px}
.ld-grid{display:grid;gap:16px;margin-bottom:16px}.ld-grid > *,.ld-band > *{min-width:0}
.ld-bar{display:block;height:8px;border-radius:4px;background:var(--sunk);min-width:56px;overflow:hidden}.ld-bar i{display:block;height:100%;border-radius:4px}
.hbars .hb.click{cursor:pointer;border-radius:8px;padding:2px 4px;margin:-2px -4px}.hbars .hb.click:hover{background:var(--sunk)}
.ld-fl{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:10px 12px;border-radius:12px;background:var(--tb);color:var(--tc);margin-bottom:8px;transition:transform .15s}
.ld-fl:hover{transform:translateX(2px)}.ld-fl > .i:first-child{width:18px;height:18px;flex:none}.ld-fl > .i:last-child{width:15px;height:15px;margin-left:auto;opacity:.6}
.ld-fl span{min-width:0}.ld-fl b{display:block;font-size:12.5px;font-weight:600;line-height:1.35}.ld-fl small{display:block;font-size:11px;opacity:.85}
.ld-flags{display:flex;flex-direction:column}.ld-flags .ld-fl.on{box-shadow:0 0 0 2px var(--td)}
.ld-note{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 9px;border-radius:8px;font-size:11.5px;font-weight:600;color:var(--ink-3);border:1px dashed var(--line);background:var(--card)}
.ld-note .i{width:14px;height:14px}.ld-note:hover{color:var(--brand-d);border-color:var(--brand)}
.ld-note.has{color:#7A4A00;background:#FFF4D6;border:1px solid #F3D88E}
.ld-notes{display:flex;flex-direction:column;gap:10px}.ld-nt{display:flex;gap:10px;padding:10px 12px;border-radius:12px;background:#FFFBEF;border:1px solid #F5E4B3}
.ld-nt b{font-size:13px}.ld-nt small{display:block;font-size:11.5px;color:var(--ink-3)}.ld-nt p{font-size:13px;margin-top:4px}
.ld-users{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 14px;max-height:180px;overflow:auto;padding:4px 2px}
.ld-radio{display:flex;gap:16px;font-size:13px;margin:8px 0}.ld-radio label{display:inline-flex;align-items:center;gap:6px;cursor:pointer}
.ld-gantt{display:block;position:relative;height:12px;background:var(--sunk);border-radius:6px;min-width:140px}
.ld-gantt i{position:absolute;top:0;bottom:0;border-radius:6px;background:var(--brand)}
.ld-gantt i.over{background:var(--red)}.ld-gantt i.cur{background:repeating-linear-gradient(135deg,var(--red) 0 6px,#E8645B 6px 12px)}
.ld-gantt i.cur.ok{background:repeating-linear-gradient(135deg,var(--brand) 0 6px,#4A79C7 6px 12px)}
.ld-strip{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:-8px 0 16px}
.ld-id{font-family:var(--f);font-variant-numeric:tabular-nums;font-size:20px;font-weight:600;letter-spacing:-.01em}
.ld-ev{display:grid;grid-template-columns:92px 30px minmax(0,1fr) auto;gap:12px;align-items:center;padding:10px 12px;border-radius:12px;border:1px solid var(--line-2);margin-bottom:6px;cursor:pointer;transition:background .15s,border-color .15s}
.ld-ev:hover{background:var(--sunk);border-color:var(--line)}
.ld-ev time{font-size:12px;color:var(--ink-3);font-weight:500}.ld-ev .ld-evi{width:30px;height:30px;border-radius:10px;display:grid;place-items:center;background:var(--tb);color:var(--tc)}
.ld-ev .ld-evi .i{width:16px;height:16px}.ld-ev b{display:block;font-size:13px;font-weight:600}.ld-ev small{display:block;font-size:11.5px;color:var(--ink-3)}
.ld-src{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--line-2);font-size:13px}.ld-src:last-child{border-bottom:0}
.ld-src > .ld-srct{flex:1;min-width:0}.ld-src small{display:block;font-size:11.5px;color:var(--ink-3)}
.ld-side h3{font-size:16px;font-weight:700}.ld-side .sub{font-size:12.5px;color:var(--ink-3);margin-top:2px}
.ld-elist{display:flex;flex-direction:column;max-height:330px;overflow:auto;margin:0 -6px}
.ld-elist a{display:flex;align-items:center;gap:8px;padding:7px 6px;border-radius:9px;font-size:12.5px}.ld-elist a:hover{background:var(--sunk)}
.ld-elist a span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ld-ins{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:14px;align-items:center;padding:16px 18px}
.ld-ins .ld-insi{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;background:var(--tb);color:var(--tc)}
.ld-ins .ld-insi .i{width:22px;height:22px}.ld-ins b{display:block;font-size:15px;font-weight:600;line-height:1.4}.ld-ins small{display:block;font-size:12px;color:var(--ink-3);margin-top:3px}
.ld-tgt{display:flex;align-items:center;gap:8px}.ld-tgt .prog{flex:1}
.ld-phone-wrap{display:flex;gap:28px;align-items:flex-start;flex-wrap:wrap}
.ld-phone{width:392px;flex:none;padding:40px 14px 18px;border-radius:46px;background:linear-gradient(160deg,#2B3140,#11151E 60%);box-shadow:var(--shadow-lg),inset 0 0 0 2px #090B10;position:relative}
.ld-phone::before{content:"";position:absolute;top:14px;left:50%;transform:translateX(-50%);width:90px;height:16px;border-radius:12px;background:#090B10;z-index:2}
.ld-phone iframe{display:block;width:364px;height:740px;border:0;border-radius:26px;background:var(--bg)}
.ld-steps{counter-reset:s;list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
.ld-steps li{counter-increment:s;display:flex;gap:10px;font-size:13px;color:var(--ink-2)}.ld-steps li::before{content:counter(s);width:22px;height:22px;border-radius:50%;background:var(--brand-t);color:var(--brand-d);font-weight:700;font-size:12px;display:grid;place-items:center;flex:none}
.ld-cols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 14px}
.ld-res td{white-space:nowrap;font-size:12.5px}
.ld-cols .chk.dis{opacity:.6;cursor:not-allowed}
.ld-map-wrap{position:relative}
.ld-flow{display:flex;flex-wrap:wrap;align-items:center;gap:6px}.ld-flow > span{display:inline-flex;align-items:center;gap:6px;padding:3px 4px 3px 9px;border:1px solid var(--line);border-radius:9px;font-size:12px;background:var(--card)}.ld-flow > .i{width:13px;height:13px;color:var(--ink-3)}
.ld-mx button{font-weight:600;color:var(--brand-d)}.ld-mx button:hover{text-decoration:underline}
.ld-tabdot{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:2px}
@media (max-width:1280px){.ld-k5,.ld-k6{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:760px){.ld-k5,.ld-k6{grid-template-columns:repeat(2,minmax(0,1fr))}.ld-ev{grid-template-columns:30px minmax(0,1fr)}.ld-ev time,.ld-ev > :last-child{display:none}
  .ld-phone{transform:scale(.8);transform-origin:top left}.ld-cols{grid-template-columns:1fr}.ld-kbig .kpi-v{font-size:24px}}
`;
const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

/* ---------- fast filtering (Dash.apply equivalent, memoised per scope + filter) ---------- */
const memo = new WeakMap();
const fd = (sc, f) => {
  let m = memo.get(sc); if (!m) { m = new Map(); memo.set(sc, m); }
  const key = ['board', 'scheme', 'sector', 'state', 'district'].map(k => f[k] || '').join('|');
  if (m.has(key)) return m.get(key);
  const ok = r => Dash.match(r, f);
  const apps = sc.apps.filter(ok), set = new Set(apps.map(a => a.id));
  const d = { apps, certs: sc.certs.filter(ok), ncs: sc.ncs.filter(n => set.has(n.app)), invoices: sc.invoices.filter(i => set.has(i.app)),
    tickets: sc.tickets.filter(t => (!f.board || t.board === f.board) && (!f.state || t.state === f.state)) };
  m.set(key, d); return d;
};
/* KPI maths on the filtered rows (same definitions as the KPI library, Super Admin #10) */
const metrics = (sc, f) => {
  const d = fd(sc, f), pend = d.apps.filter(a => a.status === 'In progress'), dec = d.apps.filter(a => a.tat != null && a.status !== 'Withdrawn' && inP(a.decided, f));
  const act = d.certs.filter(c => c.status === 'Active');
  return { d, recv: d.apps.filter(a => inP(a.received, f)).length, appr: d.apps.filter(a => a.status === 'Approved' && inP(a.decided, f)).length,
    rej: d.apps.filter(a => a.status === 'Rejected' && inP(a.decided, f)).length, pend: pend.length, pendRows: pend, br: pend.filter(a => a.breach).length,
    tat: avg(dec.map(a => a.tat)), ent: new Set(act.map(c => c.entity)).size, act: act.length,
    susp: d.certs.filter(c => c.status === 'Suspended').length, wd: d.certs.filter(c => c.status === 'Withdrawn').length,
    fee: d.invoices.filter(i => i.status === 'Paid' && inP(i.paidOn, f)), nc: d.ncs.filter(n => n.status === 'Open').length };
};
const monthly = (rows, dateOf, n = 12) => { const ms = DB.months(n), c = Object.fromEntries(ms.map(m => [m, 0])); rows.forEach(r => { const d = dateOf(r); if (d && c[d.slice(0, 7)] != null) c[d.slice(0, 7)]++; }); return ms.map(m => ({ m, v: c[m] })); };
const fText = f => [f.board, f.scheme && sname(f.scheme), f.sector && (DB.sector(f.sector) || {}).name, f.state && stName(f.state), f.district && dName(f.district)].filter(Boolean).join(' · ');
const scopeText = sc => { const r = sc.rule, p = [r.boards === '*' ? 'All Boards & divisions' : r.boards.join(', ')];
  if (r.schemes !== '*') p.push(r.schemes.length + ' scheme' + (r.schemes.length > 1 ? 's' : ''));
  p.push(r.states === '*' ? 'all States' : r.states.map(stName).join(', '));
  if (r.sectors !== '*') p.push(r.sectors.map(s => (DB.sector(s) || {}).name).join(', '));
  return p.join(' · '); };
const scopeTag = sc => `<span class="ld-scope" data-tip="Your data access\nAll numbers are calculated only on records you may see (A-05)">${UI.i('shield')}${esc(scopeText(sc))}</span>`;
const asOfSys = sc => { const fs = DB.feeds.filter(x => !x.board || sc.boards.includes(x.board)), late = fs.filter(x => x.status !== 'On time');
  return UI.sys(`Dashboard data refreshed — API / CDC sources within 15 minutes, file sources daily (A-10). ${late.length ? late.map(x => `${esc(x.source)}: <b>${esc(x.status.toLowerCase())}</b>`).join(' · ') + ' — reported to the Feed Monitor.' : `All ${fs.length} feeds on time.`}`, DB.asOf()); };

/* clickable horizontal bars (same look as Chart.hbars) */
const hbars = (data, { fmt = App.num, act = '', color = '#1F4E9C', max } = {}) => { const m = max || Math.max(1, ...data.map(d => d.v));
  return `<div class="hbars">${data.map(d => `<div class="hb ${act && d.v ? 'click' : ''}" ${act && d.v ? `data-act="${act}" ${Object.entries(d.data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}` : ''} data-tip="${esc(d.tip || d.l + '\n' + fmt(d.v))}${act && d.v ? '\nClick to open the list' : ''}"><span class="hb-l">${esc(d.l)}</span><span class="hb-t"><i style="width:${Math.max(1.5, d.v / m * 100)}%;background:${d.color || color}"></i></span><b class="hb-v">${fmt(d.v)}</b></div>`).join('')}</div>`; };
const bar = (v, max, color = 'var(--brand)') => `<span class="ld-bar"><i style="width:${Math.max(2, pct(v, max))}%;background:${color}"></i></span>`;
const noDrill = () => UI.callout('warn', 'Summary level only', 'Your role does not include drill-down permission, so DQI shows the totals but not the scheme, State, district or application detail behind them (Leadership #4). Ask your administrator if you need it.', 'lock');
const outOfAccess = (what, back) => UI.card({ body: UI.empty('lock', 'Outside your data access', `${what} is not part of your data-access rule, so DQI shows nothing for it (access is denied by default, A-04).`) + (back ? `<div class="row" style="justify-content:center">${UI.btn('Back', { go: back, icon: 'al' })}</div>` : '') });

/* ---------- export (Leadership #17): format menu → App.download (restricted columns left out, audited) ---------- */
const EXP = {};
const expBtn = (key, fn, label = 'Export') => { if (fn) EXP[key] = fn;
  return App.can('export') ? UI.btn(label, { kind: 'ghost', sm: true, icon: 'download', act: 'ld.exp', data: { x: key } })
    : `<span data-tip="${App.previewing() ? 'Export is disabled in preview' : 'Your role has no export permission'}">${UI.btn(label, { kind: 'ghost', sm: true, icon: 'download', disabled: true })}</span>`; };
App.act('ld.exp', el => { const k = el.dataset.x;
  App.pop(el, `<div class="pop-h"><b>Export</b></div>${[['Excel', 'filetext'], ['PDF', 'file'], ['CSV', 'list']].map(([f, i]) => `<button class="pop-row" data-act="ld.expGo" data-x="${esc(k)}" data-f="${f}">${UI.i(i)}${f}</button>`).join('')}<div class="pop-f">Restricted fields are left out · recorded in the audit log</div>`); });
App.act('ld.expGo', el => { App.closePop(); const x = EXP[el.dataset.x] && EXP[el.dataset.x](); if (x) App.download(x.name, x.rows, x.cols, { fmt: el.dataset.f, what: x.name }); });
const APP_COLS = [{ k: 'id', l: 'Application ID' }, { l: 'Entity', g: 'entity', v: a => eName(a.entity) }, { k: 'board', l: 'Board' }, { l: 'Scheme', v: a => sname(a.scheme) },
  { l: 'State', v: a => stName(a.state) }, { l: 'District', v: a => dName(a.district) }, { l: 'Common stage', k: 'common' }, { l: 'Board stage', g: 'dates', v: bstage },
  { l: 'Status', g: 'status', k: 'status' }, { l: 'Received', g: 'dates', k: 'received' }, { l: 'Days in stage', g: 'dates', v: a => a.status === 'In progress' ? a.days : '' },
  { l: 'SLA days', g: 'dates', k: 'sla' }, { l: 'Days overdue', g: 'dates', v: a => overdue(a) || '' }, { l: 'Scope', g: 'scope', k: 'scope' }, { l: 'Assessor', g: 'assessor', v: a => (DB.person(a.assessor) || {}).name }, { l: 'Fee (INR)', g: 'fee', k: 'fee' }];

/* ---------- application list (used by drawers, drill and Entity 360) ---------- */
const appCols = () => [
  { l: 'Application', r: a => appA(a.id) + `<small>${a.native ? 'Native DQI record' : esc(a.board) + ' portal · read-only'}</small>` },
  { l: 'Entity', r: a => App.fv('entity', eName(a.entity)) + `<small>${esc(dName(a.district))}, ${esc(stAb(a.state))}</small>` },
  { l: 'Board · scheme', r: a => UI.board(a.board, { sm: true }) + `<small>${esc(sname(a.scheme))}</small>` },
  { l: 'Stage', r: a => UI.stage(a.common) + `<small>${App.fv('dates', bstage(a))}</small>` },
  { l: 'Status', r: a => App.fvh('status', UI.chip(a.status), a.status) },
  { l: 'Days in stage', al: 'r', r: a => a.status === 'In progress' ? App.fvh('dates', `<b class="num">${a.days}</b><small>SLA ${a.sla} d</small>`, String(a.days)) : '<span class="faint">—</span>' },
  { l: 'Overdue', al: 'r', r: a => a.breach ? App.fvh('dates', `<span class="chip tone-bad">+${overdue(a)} d</span>`, String(overdue(a))) : '<span class="faint">—</span>' }];
const appTable = (rows, empty = 'No applications') => UI.table({ cols: appCols(), rows, rowGo: appGo, empty, rowCls: a => a.breach ? 'row-bad' : '' });
const appsDrawer = (title, sub, rows, note = '') => {
  if (!canDrill()) { App.drawer({ title, sub, width: 560, body: noDrill() }); return; }
  rows = rows.slice().sort((a, b) => overdue(b) - overdue(a) || b.days - a.days || (b.received > a.received ? 1 : -1));
  EXP.drw = () => ({ name: title, rows, cols: APP_COLS });
  App.drawer({ title: esc(title), sub, width: 1000, body: note + appTable(rows),
    foot: `<span class="faint sp">${App.num(rows.length)} application${rows.length === 1 ? '' : 's'} · within your data access</span>${expBtn('drw')}` });
};

/* ---------- annotations (Leadership #18, Go-Live): note markers on widgets and applications ---------- */
DB.notes = DB.notes || [
  { id: 'NT-1001', target: 'app:DQI-NABL-2026-000123', label: 'DQI-NABL-2026-000123', text: 'NC closure is 12 days past SLA. Asked NABL to decide on the extension request in Q-Setu QS-241777 this week.', vis: 'users', roles: ['chair'], users: ['u-ba', 'u-sv'], by: 'Dr. Meenakshi Rao', byId: 'u-ld', t: '2026-11-27T17:20' },
  { id: 'NT-1002', target: 'w:overview.pipeline', label: 'Stage pipeline by Board', text: 'Assessment backlog to be reviewed in the December Board CEOs meeting.', vis: 'role', roles: ['chair'], users: [], by: 'Dr. Meenakshi Rao', byId: 'u-ld', t: '2026-11-25T11:05' }
];
const visNotes = target => { const u = App.dataUser(); if (!u) return [];
  return DB.notes.filter(n => (!target || n.target === target) && (n.byId === u.id || (n.vis === 'role' ? (u.roles || []).some(r => n.roles.includes(r)) : (n.users || []).includes(u.id)))); };
const canNote = () => App.can('annotate') && !App.previewing();
const noteMark = (target, label) => { const ns = visNotes(target);
  if (!ns.length && !canNote()) return '';
  const tip = ns.length ? `${ns.length} note${ns.length > 1 ? 's' : ''} · latest by ${ns[0].by}, ${App.fd(ns[0].t)}\n${ns[0].text.slice(0, 90)}${ns[0].text.length > 90 ? '…' : ''}` : 'Add a note (Leadership #18 · Go-Live)';
  return `<button class="ld-note ${ns.length ? 'has' : ''}" data-act="ld.notes" data-t="${esc(target)}" data-l="${esc(label)}" data-tip="${esc(tip)}">${UI.i('msg')}<span>${ns.length ? ns.length : 'Note'}</span></button>`; };
const visTo = n => n.vis === 'role' ? 'my role (' + n.roles.map(r => (DB.role(r) || {}).name || r).join(', ') + ')' : n.users.map(x => (DB.user(x) || {}).name || x).join(', ');
const openNotes = (t, l) => {
  const ns = visNotes(t), me = App.user();
  const users = DB.users.filter(u => u.status === 'Active' && (u.roles || []).length && u.id !== (me && me.id) && !u.apiAccount);
  App.modal({ title: 'Notes · ' + esc(l), sub: 'Leadership #18 · Annotate · Go-Live release', size: 'md', body: `
    ${ns.length ? `<div class="ld-notes">${ns.map(n => `<div class="ld-nt">${UI.avatar(n.by, 30)}<div><b>${esc(n.by)}</b><small>${App.fdt(n.t)} · visible to ${esc(visTo(n))}</small><p>${esc(n.text)}</p></div></div>`).join('')}</div>` : UI.empty('msg', 'No notes yet', 'Notes are shown as a marker to the people you choose.')}
    ${canNote() ? `<div class="sec-t mt">Add a note</div>
      <label class="field"><span class="lbl">Note text<i class="req">*</i></span><textarea id="ld-nt-text" rows="3" placeholder="What should others know about this?"></textarea></label>
      <div class="ld-radio"><span class="faint">Visible to</span><label><input type="radio" name="ldvis" value="role" checked>My role</label><label><input type="radio" name="ldvis" value="users">Named users</label></div>
      <div class="ld-users">${users.map(u => `<label class="chk"><input type="checkbox" data-nu="${u.id}"><span class="chk-b">${UI.i('check')}</span><span>${esc(u.name)} <small class="faint">${esc(u.org)}</small></span></label>`).join('')}</div>`
      : `<p class="faint mt">${App.previewing() ? 'Preview is read-only.' : 'Your role cannot add notes (annotate permission).'}</p>`}`,
    foot: canNote() ? UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Save note', { kind: 'primary', icon: 'check', act: 'ld.noteSave', data: { t, l } }) : UI.btn('Close', { attrs: 'data-close="modal"' }) });
};
App.act('ld.notes', el => openNotes(el.dataset.t, el.dataset.l));
App.act('ld.noteSave', el => {
  const m = document.querySelector('#modal-root .modal'), text = (m.querySelector('#ld-nt-text').value || '').trim();
  if (!text) { App.toast('Write the note first', 'warn'); return; }
  const vis = (m.querySelector('input[name=ldvis]:checked') || {}).value || 'role', users = [...m.querySelectorAll('input[data-nu]:checked')].map(x => x.dataset.nu);
  if (vis === 'users' && !users.length) { App.toast('Pick at least one user', 'warn', 'Or choose "My role"'); return; }
  const u = App.user(), n = { id: 'NT-' + (1003 + DB.notes.length), target: el.dataset.t, label: el.dataset.l, text, vis, roles: (u.roles || []).slice(), users: vis === 'users' ? users : [], by: u.name, byId: u.id, t: App.nowISO() };
  DB.notes.unshift(n);
  App.audit({ module: 'Annotations', action: 'Added note', ref: n.label, new: text.slice(0, 70) });
  if (vis === 'users') App.notify({ users, title: 'New note · ' + n.label, text: u.name + ' added a note for you', tone: 'info', go: location.hash });
  App.closeModal(); App.render();
  App.toast('Note saved', 'ok', `Marker shown to ${esc(visTo(n))} · with author and date`);
});
const cardN = (o, target) => UI.card(Object.assign({}, o, { actions: (o.actions || '') + (target ? noteMark(target, o.title.replace(/<[^>]+>/g, '')) : '') }));

/* ---------- read-only record drawers: Q-Setu ticket, complaint, invoice, CRM account ---------- */
const T_DESC = {
  'Application status query': n => `Please share the current status of our application. It has been some time since we submitted all documents and we have not received an update. — ${n}`,
  'Payment / invoice issue': n => `We paid the fee online but the payment is not reflected against our application. Please check and update. Transaction reference attached. — ${n}`,
  'Portal login problem': n => `We are unable to log in to the Board portal; the OTP is not being received on the registered mobile number. Please help us regain access. — ${n}`,
  'Assessment scheduling': n => `We request a change in the proposed assessment dates because key technical staff are unavailable that week. Please suggest alternative dates. — ${n}`,
  'Certificate correction': n => `There is an error in the details printed on our certificate. Please correct it and issue a revised certificate. — ${n}`,
  'Complaint against accredited body': n => `We wish to raise a concern about the services of an accredited body. Details and supporting documents are attached for QCI's review. — ${n}`,
  'Scope extension query': n => `We plan to add new tests / services to our accredited scope. Please advise the process, documents and fee for a scope extension. — ${n}` };
const tDesc = (t, e) => (T_DESC[t.cat] || (n => t.subject))(e ? e.name : 'Applicant');
const tRes = t => ({ 'Payment / invoice issue': 'Payment reconciled with the accounting system and updated against the application.', 'Portal login problem': 'Mobile number re-verified and access restored.', 'Certificate correction': 'Details verified and a corrected certificate issued.' })[t.cat] || 'Query answered by the Board and the ticket closed after confirmation from the applicant.';
const openTicket = id => { const sc = App.scope(), t = sc.tickets.find(x => x.id === id); if (!t) { App.toast('Ticket not in your data access', 'warn'); return; }
  const e = DB.entity(t.entity), a = t.app && sc.apps.find(x => x.id === t.app), age = t.closed ? t.res : DB.days(t.opened);
  App.drawer({ title: esc(t.id), sub: esc(t.subject), width: 560, body: `<div class="stack-14">
    <div class="row wrap">${UI.lock('From Q-Setu (Zoho Desk) · read-only')}${UI.chip(t.status)}${t.breach ? UI.chip('SLA breached', 'bad') : UI.chip('Within SLA', 'ok')}</div>
    ${UI.kv([['Ticket', UI.mono(t.id)], ['Board', UI.board(t.board)], ['Category', esc(t.cat)], ['Status', esc(t.status)], ['Opened', App.fd(t.opened)], ['Closed', t.closed ? App.fd(t.closed) : '—'],
      [t.closed ? 'Resolution time' : 'Age', age + ' days'], ['SLA', t.sla + ' days'], ['Linked entity', e ? entA(e.id, App.fv('entity', e.name)) : '—'], ['Linked application', a ? (canDrill() ? appA(a.id) : UI.mono(a.id)) : t.app ? UI.restricted() : '—']])}
    <div><div class="faint" style="font-size:12px;margin-bottom:4px">Description</div><div class="ld-desc">${esc(t.desc || tDesc(t, e))}</div></div>
    ${t.closed ? `<div><div class="faint" style="font-size:12px;margin-bottom:4px">Resolution</div><div class="ld-desc">${esc(t.resolution || tRes(t))}</div></div>` : ''}
    ${UI.sys('Q-Setu connector linked this ticket to its entity and application and calculated its age and resolution time (System #3).', '2026-11-30T10:06')}</div>` });
};
App.act('ld.ticket', el => openTicket(el.dataset.id));
const openComplaint = id => { const sc = App.scope(), c = sc.complaints.find(x => x.id === id); if (!c) return;
  const e = DB.entity(c.entity), a = sc.apps.find(x => x.id === c.app), age = DB.days(c.received);
  App.drawer({ title: esc(c.id), sub: esc(c.type) + ' · ' + esc(c.desc), width: 600, body: `<div class="stack-14">
    <div class="row wrap">${UI.chip(c.type, 'info')}${UI.chip(c.status)}${UI.board(c.board)}</div>
    ${UI.kv([['Received', App.fd(c.received)], ['Age', age + ' days'], ['From', esc(c.from)], ['Handling officer', esc(c.officer)], ['Description', esc(c.desc)], ['State', esc(stName(c.state))]])}
    <div class="sec-t mt">Linked entity</div>
    ${e ? UI.card({ body: `<div class="between"><div><b>${App.fv('entity', e.name)}</b><div class="faint" style="font-size:12px">${UI.mono(e.id)} · ${esc(dName(e.district))}, ${esc(stName(e.state))}</div></div>${UI.btn('Entity 360', { sm: true, icon: 'building', go: H('entity/' + e.id) })}</div>` }) : UI.empty('building', 'No linked entity')}
    <div class="sec-t">Linked application</div>
    ${a ? UI.card({ body: `<div class="between"><div>${UI.mono(a.id)}<div class="faint" style="font-size:12px">${esc(a.board)} · ${esc(sname(a.scheme))} · ${esc(a.common)} · ${esc(a.status)}</div></div>${canDrill() ? UI.btn('Open record', { sm: true, icon: 'filetext', go: H('app/' + a.id) }) : ''}</div>` }) : UI.empty('filetext', 'No linked application in your access')}</div>` });
};
App.act('ld.cmp', el => openComplaint(el.dataset.id));
const openInvoice = no => { const sc = App.scope(), i = sc.invoices.find(x => x.no === no); if (!i) return;
  App.drawer({ title: esc(i.no), sub: esc(i.kind), width: 520, body: `<div class="stack-14"><div class="row wrap">${UI.lock('From Board portal & QCI accounting · read-only')}${UI.chip(i.status)}</div>
    ${UI.kv([['Invoice', UI.mono(i.no)], ['Board', UI.board(i.board)], ['Kind', esc(i.kind)], ['Raised', App.fd(i.date)], ['Due', App.fd(i.due)], ['Amount', App.fvh('fee', UI.money(i.amount), App.inr(i.amount))], ['Paid on', i.paidOn ? App.fd(i.paidOn) : '—'], ['Application', canDrill() ? appA(i.app) : UI.mono(i.app)]])}</div>` });
};
App.act('ld.inv', el => openInvoice(el.dataset.id));

/* ---------- SLA trend helpers (System #11) ---------- */
const breachAt = (a, D) => { for (const h of a.hist) { if (h.in <= D && (!h.out || h.out > D)) { const s = DB.stageOf(a.board, h.stage); return !!(s && s.sla > 0 && s.common !== 'Certificate' && DB.days(h.in, D) > s.sla); } } return false; };
const pendingAt = (a, D) => a.received <= D && (!a.decided || a.decided > D);
const monthEnd = ym => { const [y, m] = ym.split('-').map(Number); const d = new Date(Date.UTC(y, m, 0)); const s = d.toISOString().slice(0, 10); return s > T ? T : s; };

/* ======================================================================
   #1 National Overview · #2 Common Stage Pipeline · #3 Ageing & SLA
   ====================================================================== */
const flagMemo = new WeakMap();
const flagsC = (sc, f) => { let m = flagMemo.get(sc); if (!m) { m = new Map(); flagMemo.set(sc, m); }
  const k = ['board', 'scheme', 'sector', 'state', 'district'].map(x => f[x] || '').join('|'); if (!m.has(k)) m.set(k, Dash.flags(sc, f)); return m.get(k); };
['ld', 'pv', 'sa'].forEach(r => App.badge(r, 'flags', () => { const sc = App.scope(); return sc.none ? 0 : flagsC(sc, {}).length; }));
const pipeData = apps => { const data = {}; apps.forEach(a => { if (a.status === 'Rejected') return; const c = data[a.common] = data[a.common] || {}; c[a.board] = (c[a.board] || 0) + 1; }); return data; };
const boardSeries = (sc, f, rows) => sc.boards.filter(b => (!f.board || b === f.board) && (!rows || rows.some(a => a.board === b))).map(b => ({ k: b, l: b, color: DB.BOARD_COLORS[b] }));
App.act('ld.pipeSeg', el => { const sc = App.scope(), f = Dash.F(FX), c = el.dataset.cat, b = el.dataset.ser;
  const rows = fd(sc, f).apps.filter(a => a.status !== 'Rejected' && a.common === c && (!b || b === '*' || a.board === b));
  appsDrawer(`${b && b !== '*' ? b : 'All Boards'} · ${c}`, `Applications at common stage "${esc(c)}"${fText(f) ? ' · ' + esc(fText(f)) : ''}`, rows); });
const flagRow = (x, i, on) => `<button class="ld-fl tone-${x.tone} ${on ? 'on' : ''}" data-act="${on === undefined ? 'ld.flagGo' : 'ld.flagPick'}" data-i="${i}">${UI.i(x.icon)}<span><b>${esc(x.title)}</b><small>${esc(x.type)} · ${App.num(x.rows.length)} record${x.rows.length === 1 ? '' : 's'}</small></span>${UI.i('cr')}</button>`;
App.act('ld.flagGo', el => { App.ui['ld.flagSel'] = +el.dataset.i; App.go(H('flags')); });
App.act('ld.ovMap', el => { App.ui['ld.mapSel'] = { state: el.dataset.state, district: el.dataset.district || '' }; App.go(H('map')); });
App.act('ld.stPend', el => { const sc = App.scope(), f = Dash.F(FX), s = el.dataset.st; appsDrawer(`Pending · ${stName(s)}`, 'Applications in progress' + (fText(f) ? ' · ' + esc(fText(f)) : ''), fd(sc, f).apps.filter(a => a.status === 'In progress' && a.state === s)); });

App.page('ld', 'overview', { title: 'National Overview', ref: '#1', render() {
  const sc = App.scope(), f = Dash.F(FX), M = metrics(sc, f), d = M.d;
  const all = sc.rule.boards === '*' && sc.rule.states === '*' && sc.rule.schemes === '*';
  const feeHidden = sc.mode('fee') === 'hide', feeV = M.fee.reduce((s, i) => s + i.amount, 0);
  const mo = (rows, dt) => monthly(rows, dt).map(x => x.v);
  const slaP = pct(M.br, M.pend);
  const TGT = 120;
  const acc = pct(M.appr, M.appr + M.rej);
  const ren = d.certs.filter(c => c.status === 'Active' && c.to >= T && c.to <= DB.add(T, 90));
  const o90 = d.invoices.filter(i => i.status === 'Outstanding' && DB.days(i.due) > 90), o90V = o90.reduce((s, i) => s + i.amount, 0);
  const tixLate = sc.tickets.filter(t => (!f.board || t.board === f.board) && !t.closed && t.breach).length, cmpOpen = sc.complaints.filter(c => (!f.board || c.board === f.board) && c.status !== 'Closed').length;
  /* headline tiles: value + one visual (trend or target meter) + one short line; secondary tiles: one line each */
  const kt = ({ label, value, icon, tone, viz = '', sub = '', go = '' }) => `<div class="kpi ld-kt ${go ? 'click' : ''}" ${go ? `data-go="${go}"` : ''}>
    <div class="ld-kh"><span class="kpi-l">${label}</span><span class="kpi-ic tone-${tone}">${UI.i(icon)}</span></div>
    <div class="ld-kr"><div class="kpi-v">${value}</div>${viz ? `<div class="ld-kviz">${viz}</div>` : ''}</div>
    <div class="kpi-s">${sub}</div></div>`;
  const ks = ({ label, value, icon, tone, sub = '', go = '' }) => `<div class="kpi ld-ks ${go ? 'click' : ''}" ${go ? `data-go="${go}"` : ''}>
    <div class="ld-kh"><span class="kpi-ic tone-${tone}">${UI.i(icon)}</span><span class="kpi-l" title="${esc(label)}">${label}</span></div>
    <div class="kpi-v">${value}</div><div class="kpi-s" title="${esc(String(sub).replace(/<[^>]+>/g, ''))}">${sub}</div></div>`;
  const meter = (v, tgt, max, tone, lab) => `<div class="ld-km tone-${tone}" title="${esc(lab)}"><div><i style="width:${Math.min(100, v / max * 100).toFixed(1)}%"></i><b style="left:${(tgt / max * 100).toFixed(1)}%"></b></div><small>${esc(lab)}</small></div>`;
  const slaT = Dash.tone('k_sla', slaP), tatT = Dash.tone('k_tat', M.tat);
  const k1 = [
    kt({ label: 'Applications received', value: App.num(M.recv), icon: 'inbox', tone: 'info', viz: Chart.spark(mo(d.apps, a => a.received), { w: 96, h: 30 }), sub: perL(f), go: H('drill') }),
    kt({ label: 'Acceptance rate', value: M.appr + M.rej ? App.pct(acc) : '—', icon: 'checkc', tone: 'ok', viz: Chart.spark(mo(d.apps.filter(a => a.status === 'Approved'), a => a.decided), { w: 96, h: 30 }), sub: `${App.num(M.appr)} approved · ${App.num(M.rej)} rejected` }),
    kt({ label: 'Pending', value: App.num(M.pend), icon: 'clock', tone: slaT, viz: meter(slaP, 10, 25, slaT, `${App.pct(slaP)} past SLA`), sub: `${App.num(M.br)} past stage SLA · target ≤ 10%`, go: H('ageing') }),
    kt({ label: 'Average turnaround', value: M.tat == null ? '—' : M.tat + ' d', icon: 'timer', tone: tatT, viz: M.tat == null ? '' : meter(M.tat, TGT, 180, tatT, M.tat <= TGT ? `${TGT - M.tat} d inside target` : `${M.tat - TGT} d over target`), sub: `Receipt → decision · target ≤ ${TGT} d` })];
  const k2 = [
    ks({ label: 'Certified entities', value: App.num(M.ent), icon: 'building', tone: 'ok', sub: `${App.num(M.act)} active certificates`, go: H('map') }),
    ks({ label: 'Renewals · 90 days', value: App.num(ren.length), icon: 'calendar', tone: 'info', sub: `Expire by ${App.fd(DB.add(T, 90))}` }),
    ks({ label: 'Fee collected', value: feeHidden ? UI.restricted() : App.compactINR(feeV), icon: 'rupee', tone: 'info', sub: feeHidden ? 'Hidden by access rule' : `${App.num(M.fee.length)} invoices paid` }),
    ks({ label: 'Overdue > 90 days', value: feeHidden ? UI.restricted() : App.compactINR(o90V), icon: 'wallet', tone: o90.length ? 'bad' : 'ok', sub: feeHidden ? 'Hidden by access rule' : `${App.num(o90.length)} unpaid invoices` }),
    ks({ label: 'Complaints & tickets', value: App.num(cmpOpen + tixLate), icon: 'headset', tone: cmpOpen + tixLate ? 'warn' : 'ok', sub: `${App.num(cmpOpen)} open · ${App.num(tixLate)} late tickets`, go: H('complaints') })];
  const rows = d.apps.filter(a => a.status !== 'Rejected'), ser = boardSeries(sc, f, rows);
  const fl = flagsC(sc, f);
  const boardsIn = sc.boards.filter(b => !f.board || b === f.board);
  const brows = boardsIn.map(b => Object.assign({ b }, metrics(sc, Object.assign({}, f, { board: b })))).filter(r => r.d.apps.length || r.d.certs.length);
  const mx = Math.max(1, ...brows.map(r => r.recv));
  const byState = {}; M.pendRows.forEach(a => { byState[a.state] = (byState[a.state] || 0) + 1; });
  const stRows = Object.entries(byState).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const revM = DB.months(12).map(m => ({ m, v: d.invoices.filter(i => i.status === 'Paid' && i.paidOn && i.paidOn.slice(0, 7) === m).reduce((t, i) => t + i.amount, 0) }));
  const ffee = (v) => App.fvh('fee', `<span class="num">${App.compactINR(v)}</span>`, App.inr(v));
  const btbl = UI.table({ cols: [
    { l: 'Board', r: r => UI.board(r.b) },
    { l: 'Pending', al: 'r', r: r => App.num(r.pend) },
    { l: 'Past SLA', al: 'r', r: r => r.br ? `<span class="chip tone-bad">${r.br} · ${pct(r.br, r.pend).toFixed(1)}%</span>` : '<span class="faint">0</span>' },
    { l: 'Avg TAT', al: 'r', r: r => r.tat == null ? '—' : `<span style="color:${r.tat > TGT ? 'var(--amber-ink)' : 'inherit'};font-weight:${r.tat > TGT ? 600 : 400}">${r.tat} d</span>` },
    { l: 'Fee collected', al: 'r', r: r => ffee(r.fee.reduce((s, i) => s + i.amount, 0)) },
    { l: 'Outstanding', al: 'r', r: r => ffee(r.d.invoices.filter(i => i.status === 'Outstanding').reduce((s, i) => s + i.amount, 0)) },
    { l: 'Status', r: r => (r.tat != null && r.tat > TGT) || pct(r.br, r.pend) > 15 ? UI.chip('Needs attention', 'bad') : pct(r.br, r.pend) > 10 ? UI.chip('Watch', 'warn') : UI.chip('On track', 'ok') }], rows: brows, rowGo: r => canDrill() ? H('drill/' + r.b) : '', cls: 'dense' });
  const bcols = [{ k: 'b', l: 'Board' }, { k: 'recv', l: 'Received' }, { k: 'appr', l: 'Approved' }, { k: 'rej', l: 'Rejected' }, { k: 'pend', l: 'Pending' }, { k: 'br', l: 'Past SLA' }, { k: 'tat', l: 'Avg turnaround (days)' }, { k: 'ent', l: 'Accredited entities' }, { l: 'Fee collected (INR)', g: 'fee', v: r => r.fee.reduce((s, i) => s + i.amount, 0) }];
  return `${UI.ph({ eyebrow: `${App.lbl('Regulator Dashboard')} ${UI.uc(1)}`, title: all ? 'National Overview' : App.oneBoard() ? App.oneBoard() + ' Overview' : 'Overview', sub: all ? 'QCI-wide performance across every Board and division, on one screen.' : 'Performance within your data access. Totals are calculated only on the records you may see.',
      actions: expBtn('ov.boards', () => ({ name: 'Overview by Board', rows: brows, cols: bcols })) })}
    <div class="ld-band">${scopeTag(sc)}${asOfSys(sc)}</div>
    ${Dash.filterBar(FX)}
    <div class="kpis ld-kbig">${k1.join('')}</div>
    <div class="kpis ld-k5">${k2.join('')}</div>
    ${tvaCard(sc, f)}
    ${ovRisk(sc, f, d, M, brows)}
    <div class="ld-sec"><h3>Pipeline & Boards</h3><p>Stage pipeline, Board scorecard, acceptance and flags.</p></div>
    <div class="ld-grid g-21">
      <div class="stack">
      ${cardN({ title: 'Stage pipeline by Board', sub: 'Applications at each common stage, split by Board · click a segment for the list', icon: 'layers', body: ser.length ? Viz.stack({ cats: DB.COMMON, series: ser, data: pipeData(rows), act: 'ld.pipeSeg' }) : UI.empty('layers', 'No applications for these filters'),
        actions: UI.btn('Open', { kind: 'subtle', sm: true, go: H('pipeline'), icon: 'ar', iconRight: true }) }, 'w:overview.pipeline')}
      ${cardN({ title: 'Board scorecard', sub: `${perL(f)} · Needs attention = turnaround above ${TGT} d or more than 15% past SLA · Watch = 10–15% · click a Board to drill down`, icon: 'building', flush: true, body: btbl, actions: expBtn('ov.boards') }, 'w:overview.boards')}
      </div>
      <div class="stack">
      ${cardN({ title: 'Applications · acceptance', sub: `Decisions in ${perL(f)} · pending as of today · acceptance = approved ÷ decided`, icon: 'checkc', body: M.appr + M.rej + M.pend ? Viz.donut({ data: [{ l: 'Approved', v: M.appr, color: '#2E7D5B' }, { l: 'Pending', v: M.pend, color: '#C8902E' }, { l: 'Rejected', v: M.rej, color: '#B5473A' }], size: 170, show: 'both', center: App.pct(pct(M.appr, M.appr + M.rej)), centerL: 'accepted' }) : UI.empty('inbox', 'No applications for these filters') }, 'w:overview.accept')}
      ${cardN({ title: 'Flags', sub: `${fl.length} raised by pattern detection (A-13)`, icon: 'flag', body: fl.length ? `<div class="ld-flags">${fl.slice(0, 4).map((x, i) => flagRow(x, i)).join('')}</div>${fl.length > 4 ? `<a class="link" href="${H('flags')}">+ ${fl.length - 4} more flags</a>` : ''}` : UI.empty('flag', 'No flags for these filters'),
        actions: UI.btn('All flags', { kind: 'subtle', sm: true, go: H('flags'), icon: 'ar', iconRight: true }) }, 'w:overview.flags')}
      ${cardN({ title: 'Accredited entities on the map', sub: 'District clusters · click to open the GIS view', icon: 'pin', body: Viz.map({ mode: 'points', sc, f, act: 'ld.ovMap', h: 330 }) }, 'w:overview.map')}
      </div>
    </div>
    <div class="ld-grid g2">
      ${cardN({ title: 'Revenue · fee collected by month', sub: 'Last 12 months · paid invoices', icon: 'rupee', body: feeHidden ? UI.empty('lock', 'Fee field hidden by your access rule') : Chart.line({ data: revM.map(x => ({ l: DB.mLabel(x.m), v: x.v, tip: DB.mLabel(x.m) + '\n' + App.inr(x.v) })), h: 220, label: 'Fee collected by month', yfmt: App.compact }) }, 'w:overview.trend')}
      ${cardN({ title: 'Pending applications by State', sub: 'Top States · click a bar for the list', icon: 'pin', body: stRows.length ? hbars(stRows.map(([s, v]) => ({ l: stName(s), v, data: { st: s } })), { act: 'ld.stPend' }) : UI.empty('pin', 'Nothing pending') }, 'w:overview.states')}
    </div>
    ${ovMore(sc, f, d, M, brows)}`;
} });

/* ---------- National Overview: bottlenecks & risk (CEO view) ---------- */
/* date an application left the Assessment common stage (null if it has not, or was withdrawn there) */
const asmtOut = a => { if (a._aoN === a.hist.length) return a._ao; let out = null; a._aoN = a.hist.length;
  a.hist.forEach((h, i) => { const s = DB.stageOf(a.board, h.stage); if (s && s.common === 'Assessment' && h.out && i < a.hist.length - 1) out = h.out; });
  return (a._ao = out); };
/* comparison window for the period filter: same stretch one period earlier */
const prevWin = p => ({ fy: ['2025-04-01', DB.add(T, -365), 'same period last FY'], '12m': [DB.add(T, -730), DB.add(T, -366), 'previous 12 months'],
  q: ['2026-07-01', DB.add('2026-07-01', DB.days('2026-10-01', T)), 'same days of last quarter'] })[p || 'fy'] || null;
const inW = (d, w) => !!d && d >= w[0] && d <= w[1];
const BN_ST = DB.COMMON.slice(0, 4);
App.act('ld.bnCell', el => { const sc = App.scope(), f = Dash.F(FX), b = el.dataset.b, c = el.dataset.c;
  const rows = fd(sc, f).apps.filter(a => a.status === 'In progress' && a.common === c && (b === '*' || a.board === b));
  appsDrawer(`${b === '*' ? 'All Boards' : b} · ${c} · pending`, `${rows.filter(a => a.breach).length} of ${rows.length} past their stage SLA · most overdue first`, rows); });
App.act('ld.asSt', el => { const sc = App.scope(), f = Dash.F(FX), s = el.dataset.state;
  appsDrawer(`Assessments completed · ${stName(s)}`, `Applications that finished the Assessment stage · ${perL(f)}`, fd(sc, f).apps.filter(a => a.state === s && inP(asmtOut(a), f))); });
const AR_BK = [['Not yet due', -1e9, 0], ['1–30 days overdue', 1, 30], ['31–60 days', 31, 60], ['61–90 days', 61, 90], ['Over 90 days', 91, 1e9]];
const invDrawer = (title, sub, rows) => { rows = rows.slice().sort((a, b) => b.amount - a.amount);
  EXP.inv = () => ({ name: title, rows, cols: [{ k: 'no', l: 'Invoice' }, { k: 'board', l: 'Board' }, { l: 'Entity', g: 'entity', v: i => eName(i.entity) }, { k: 'kind', l: 'Kind' }, { k: 'due', l: 'Due' }, { l: 'Days overdue', v: i => Math.max(0, DB.days(i.due)) }, { l: 'Amount (INR)', g: 'fee', k: 'amount' }, { k: 'app', l: 'Application' }] });
  App.drawer({ title: esc(title), sub, width: 900, body: UI.table({ rows, cols: [
    { l: 'Invoice', r: i => `<button class="mono link" data-act="ld.inv" data-id="${esc(i.no)}">${esc(i.no)}</button><small>${esc(i.kind)}</small>` },
    { l: 'Entity', r: i => App.fv('entity', eName(i.entity)) + `<small>${esc(stName(i.state))}</small>` },
    { l: 'Board', r: i => UI.board(i.board, { sm: true }) },
    { l: 'Due', r: i => App.fd(i.due) },
    { l: 'Overdue', al: 'r', r: i => DB.days(i.due) > 0 ? `<span class="chip ${DB.days(i.due) > 90 ? 'tone-bad' : 'tone-warn'}">${DB.days(i.due)} d</span>` : '<span class="faint">not due</span>' },
    { l: 'Amount', al: 'r', r: i => UI.money(i.amount) }] }),
    foot: `<span class="faint sp">${App.num(rows.length)} invoices · ${App.compactINR(rows.reduce((t, i) => t + i.amount, 0))}</span>${expBtn('inv')}` }); };
App.act('ld.arBkt', el => { const sc = App.scope(), f = Dash.F(FX), k = AR_BK.find(x => x[0] === el.dataset.k) || ['All ages', -1e9, 1e9];
  const rows = fd(sc, f).invoices.filter(i => i.status === 'Outstanding' && DB.days(i.due) >= k[1] && DB.days(i.due) <= k[2]);
  invDrawer(el.dataset.k === 'all' ? 'Outstanding fees' : 'Outstanding fees · ' + k[0], 'Unpaid invoices within your data access', rows); });
App.act('ld.arAsm', () => { const sc = App.scope(), f = Dash.F(FX), d = fd(sc, f), done = new Set(d.apps.filter(a => asmtOut(a)).map(a => a.id));
  invDrawer('Assessed · fee not collected', 'Assessment fee still unpaid although the assessment is complete', d.invoices.filter(i => i.status === 'Outstanding' && i.kind === 'Assessment fee' && done.has(i.app))); });
App.act('ld.arHeld', () => { const sc = App.scope(), f = Dash.F(FX);
  appsDrawer('Fees held by delayed assessments', 'Applications past SLA in the Assessment stage · their fee is realised only when the work moves', fd(sc, f).apps.filter(a => a.status === 'In progress' && a.common === 'Assessment' && a.breach)); });

/* assessment delay holds in view: still open, or closed within the period */
const PC = { qci: '#1E3A6B', asr: '#5B84C4', app: '#C8902E', tp: '#8A6FB0' };
const dlyIn = (apps, f) => { const out = []; apps.forEach(a => (a.dly || []).forEach(e => { if (!e.end || inP(e.end, f)) out.push(Object.assign({ a }, e)); })); return out; };
const dlyDrawer = (title, sub, ev) => {
  if (!canDrill()) { App.drawer({ title, sub, width: 560, body: noDrill() }); return; }
  ev = ev.slice().sort((x, y) => (!y.end) - (!x.end) || y.days - x.days);   /* still on hold first, then longest */
  EXP.dly = () => ({ name: title, rows: ev, cols: [{ l: 'Application', v: e => e.a.id }, { l: 'Board', v: e => e.a.board }, { l: 'Entity', g: 'entity', v: e => eName(e.a.entity) }, { l: 'State', v: e => stName(e.a.state) },
    { l: 'Stage', v: e => e.stageName }, { l: 'Responsible', v: e => DB.party(e.party) }, { l: 'Reason', k: 'reason' }, { l: 'Delay days', k: 'days' }, { l: 'Status', v: e => e.end ? 'Resolved ' + e.end : 'Still on hold' }] });
  App.drawer({ title: esc(title), sub, width: 1040, body: UI.table({ cls: 'dense', rows: ev, cols: [
    { l: 'Application', r: e => UI.appLink(e.a.id) + `<small>${App.fv('entity', eName(e.a.entity))}</small>` },
    { l: 'Board', r: e => UI.board(e.a.board, { sm: true }) + `<small>${esc(stName(e.a.state))}</small>` },
    { l: 'Stage', r: e => esc(e.stageName) },
    { l: 'Responsible', r: e => `<span class="ld-pty"><i style="background:${PC[e.party]}"></i>${esc(DB.party(e.party))}</span>` },
    { l: 'Reason (hold code)', r: e => esc(e.reason) },
    { l: 'Delay', al: 'r', r: e => `<b class="num">${e.days} d</b>` },
    { l: 'Status', r: e => e.end ? `<span class="faint">Resolved ${App.fd(e.end)}</span>` : UI.chip('Still on hold', 'bad') }] }),
    foot: `<span class="faint sp">${App.num(ev.length)} holds · ${App.num(ev.reduce((t, e) => t + e.days, 0))} delay days · within your data access</span>${expBtn('dly')}` }); };
App.act('ld.dly', el => { const sc = App.scope(), f = Dash.F(FX), { p, b, r } = el.dataset;
  const ev = dlyIn(fd(sc, f).apps, f).filter(e => (!p || e.party === p) && (!b || e.a.board === b) && (!r || e.reason === r));
  dlyDrawer(`Assessment delays${p ? ' · ' + DB.party(p) : ''}${b ? ' · ' + b : ''}${r ? ' · ' + r : ''}`, `Days over the assessment SLA, by the party responsible for each hold · ${perL(f)}`, ev); });
const dlyCard = (d, f, part) => {
  const ev = dlyIn(d.apps, f), tot = ev.reduce((t, e) => t + e.days, 0);
  if (!ev.length) return part === 'main' ? '' : UI.callout('ok', 'No assessment is running late', 'No Assessment stage in your view went past its SLA in this period.');
  const P = DB.PARTIES.map(([k, l, side]) => { const es = ev.filter(e => e.party === k), days = es.reduce((t, e) => t + e.days, 0);
    return { k, l, side, days, sh: pct(days, tot), apps: new Set(es.map(e => e.a.id)).size, open: es.filter(e => !e.end).length }; });
  const qciSh = P[0].sh + P[1].sh;
  const apps = new Set(ev.map(e => e.a.id)).size;
  const stack = (rows, h = 14) => `<span class="ld-stk" style="height:${h}px">${rows.filter(x => x.days).map(x => `<i style="width:${x.sh}%;background:${PC[x.k]}" data-tip="${esc(x.l)}\n${App.num(x.days)} delay days · ${Math.round(x.sh)}%"></i>`).join('')}</span>`;
  const head = UI.callout(qciSh >= 50 ? 'bad' : 'warn', `${Math.round(qciSh)}% of delay is on QCI's side`, `${App.num(tot)} days over SLA · ${App.num(apps)} applications`, qciSh >= 50 ? 'siren' : 'alert');
  const tiles = `<div class="ld-pulse ld-ar ld-dly">${P.map(x => `<button data-act="ld.dly" data-p="${x.k}" style="--pc:${PC[x.k]}"><small>${esc(x.k === 'qci' ? 'QCI / Board' : x.l)}</small><b>${Math.round(x.sh)}%</b><em>${App.num(x.days)} d${x.open ? ` · ${x.open} on hold` : ''}</em></button>`).join('')}</div>`;
  const boards = [...new Set(ev.map(e => e.a.board))].map(b => { const es = ev.filter(e => e.a.board === b), t = es.reduce((s2, e) => s2 + e.days, 0);
    return { b, t, rows: DB.PARTIES.map(([k, l]) => { const dd = es.filter(e => e.party === k).reduce((s2, e) => s2 + e.days, 0); return { k, l, days: dd, sh: pct(dd, t) }; }) }; }).sort((x, y) => y.t - x.t);
  const byBoard = `<div class="ld-dlyb">${boards.map(x => { const q = x.rows[0].sh + x.rows[1].sh; return `<button class="ld-dlyr" data-act="ld.dly" data-b="${x.b}" data-tip="${esc(x.b)} · ${App.num(x.t)} delay days\n${x.rows.map(r => `${r.l}: ${App.num(r.days)} d (${Math.round(r.sh)}%)`).join('\n')}\nClick for the list"><span class="l">${esc(x.b)}</span>${stack(x.rows, 12)}<span class="v"><b>${Math.round(q)}%</b> QCI side · ${App.num(x.t)} d</span></button>`; }).join('')}</div>`;
  const rs = {}; ev.forEach(e => { const k = e.reason; rs[k] = rs[k] || { l: k, v: 0, n: 0, p: e.party }; rs[k].v += e.days; rs[k].n++; });
  const reasons = Object.values(rs).sort((x, y) => y.v - x.v).slice(0, 7).map(x => ({ l: x.l, v: x.v, avg: Math.round(x.v / x.n), color: PC[x.p], tip: `${x.l}\n${DB.party(x.p)} · ${App.num(x.v)} delay days · ${App.num(x.n)} holds · avg ${Math.round(x.v / x.n)} d per hold`, data: { r: x.l } }));
  if (part === 'side') return head + '<div class="mt-8"></div>' + tiles.replace('ld-pulse ld-ar ld-dly', 'ld-ar ld-dly ld-dlyv');
  const mainH = `<div>${stack(P, 16)}</div>
    <div class="ld-sides"><span style="width:${qciSh}%">QCI side · ${Math.round(qciSh)}%</span><span>Outside QCI · ${Math.round(100 - qciSh)}%</span></div>
    <div class="ld-grid g2 mt" style="margin-bottom:0"><div><div class="sec-t">By Board · share of delay days on QCI's side</div>${byBoard}</div>
    <div><div class="sec-t">Top reasons · delay days · average per hold</div><div class="ld-rsn">${reasons.map(x => { const sh = pct(x.v, tot); return `<button data-act="ld.dly" data-r="${esc(x.l)}" data-tip="${esc(x.tip)} · ${Math.round(sh)}% of all delay days\nClick for the applications"><span>${esc(x.l)}</span><em class="ld-avg">avg ${x.avg} d</em><b>${App.num(x.v)} d</b><i class="ld-ring" style="--p:${sh.toFixed(1)}%;--c:${x.color}"></i></button>`; }).join('')}</div></div>`;
  return part === 'main' ? mainH : head + '<div class="mt-8"></div>' + tiles + '<div class="mt"></div>' + mainH;
};

/* application record: who delayed this application (same parties as the Overview card) */
const dlySum = (a, mode) => {
  const ev = a.dly || []; if (!ev.length || mode('dates') === 'hide') return '';
  const tot = ev.reduce((t, e) => t + e.days, 0), P = DB.PARTIES.map(([k, l]) => { const days = ev.filter(e => e.party === k).reduce((t, e) => t + e.days, 0); return { k, l, days, sh: pct(days, tot) }; });
  const q = P[0].days + P[1].days, open = ev.find(e => !e.end);
  return UI.card({ title: 'Who delayed this application', icon: 'users', sub: `${tot} days over assessment SLA${open ? ` · on hold now: ${esc(DB.party(open.party))}` : ''}`, body: `
    <div class="ld-pulse ld-ar ld-dly">${P.map(x => `<div class="ld-dlyt" style="--pc:${PC[x.k]}"><small>${esc(x.k === 'qci' ? 'QCI / Board' : x.l)}</small><b>${x.days} d</b><em>${x.days ? Math.round(x.sh) + '%' : '—'}</em></div>`).join('')}</div>
    <span class="ld-stk mt" style="height:12px">${P.filter(x => x.days).map(x => `<i style="width:${x.sh}%;background:${PC[x.k]}" data-tip="${esc(x.l)} · ${x.days} d"></i>`).join('')}</span>
    <div class="ld-sides"><span style="width:${pct(q, tot)}%">QCI side · ${q} d</span><span>Outside QCI · ${tot - q} d</span></div>` }); };

/* ---------- target vs achievement (FY): certifications issued against the scheme targets (DB.schemeTargets, Super Admin Masters) ---------- */
const tvaRows = (sc, f) => {
  const wsum = DB.states.reduce((t, x) => t + x.w, 0), share = f.state ? DB.state(f.state).w / wsum : 1;
  return sc.schemes.filter(id => (!f.board || DB.scheme(id).board === f.board) && (!f.scheme || id === f.scheme) && DB.schemeTargets[id]).map(id => {
    const tg = DB.schemeTargets[id] * share, got = sc.certs.filter(c => c.scheme === id && c.from >= '2026-04-01' && c.from <= T && (!f.state || c.state === f.state)).length;
    const exp = tg * FY_SHARE, fc = got / FY_SHARE, fp = pct(fc, tg);
    return { id, s: DB.scheme(id), tg: Math.round(tg), got, exp: Math.round(exp), fc: Math.round(fc), fp, st: fp >= 100 ? ['On track', 'ok'] : fp >= 85 ? ['At risk', 'warn'] : ['Behind', 'bad'] }; })
    .sort((a, b) => a.fp - b.fp);
};
App.act('ld.tvaGo', el => { App.ui['ld.sch'] = el.dataset.id; App.go(H(App.state.role === 'sa' ? 'lschemes' : 'schemes')); });
/* table body (used by the Overview card and the dashboard widget) */
const tvaBody = (sc, f, h = 330) => {
  const rows = tvaRows(sc, f); if (!rows.length) return UI.empty('target', 'No scheme targets in your view');
  return UI.table({ cls: 'dense ld-tvat', rows, scroll: h, rowAct: r => ({ act: 'ld.tvaGo', data: { id: r.id } }), cols: [
    { l: 'Scheme', r: r => `${UI.board(r.s.board, { sm: true })} <b>${esc(sname(r.id))}</b>` },
    { l: 'Target', al: 'r', r: r => App.num(r.tg) },
    { l: 'Issued', al: 'r', r: r => `<b>${App.num(r.got)}</b>` },
    { l: 'Progress', w: '160px', r: r => `<span class="ld-tva" data-tip="${esc(sname(r.id))}\nIssued ${r.got} of ${r.tg} · due by today ${r.exp}"><i style="width:${Math.min(100, pct(r.got, r.tg))}%;background:${{ ok: '#2E7D5B', warn: '#C8902E', bad: '#B5473A' }[r.st[1]]}"></i><em style="left:${FY_SHARE * 100}%"></em></span>` },
    { l: 'Forecast', al: 'r', r: r => `${App.num(r.fc)} <span class="faint">· ${Math.round(r.fp)}%</span>` },
    { l: 'Status', r: r => UI.chip(r.st[0], r.st[1]) }] });
};
const tvaSum = (sc, f) => {
  const rows = tvaRows(sc, f); if (!rows.length) return '';
  const tg = rows.reduce((t, r) => t + r.tg, 0), got = rows.reduce((t, r) => t + r.got, 0), n = k => rows.filter(r => r.st[1] === k).length, due = pct(got, tg * FY_SHARE);
  return `<div class="ld-tvs"><div class="ld-tvbig"><b>${Math.round(due)}%</b><small>of what was due by today</small><span class="ld-tva" style="margin-top:8px"><i style="width:${Math.min(100, pct(got, tg))}%;background:${due >= 100 ? '#2E7D5B' : due >= 85 ? '#C8902E' : '#B5473A'}"></i><em style="left:${FY_SHARE * 100}%"></em></span><small>${App.num(got)} issued of ${App.num(tg)} targeted</small></div>
    ${[['ok', 'On track'], ['warn', 'At risk'], ['bad', 'Behind']].map(([k, l]) => `<div class="ld-tvc tone-${k}"><span>${UI.chip(l, k)}</span><b>${n(k)}</b><small>of ${rows.length} schemes</small></div>`).join('')}</div>`;
};
const tvaCard = (sc, f) => {
  if (!tvaRows(sc, f).length) return '';
  return `<div class="ld-grid g-31">${cardN({ title: 'Target vs achievement', sub: `Certifications, FY 2026-27${f.state ? ` · ${esc(stName(f.state))} share of target` : ''} · marker = due by today · click a scheme`, icon: 'target', flush: true, body: tvaBody(sc, f) }, 'w:overview.tva')}
    ${UI.card({ title: 'Targets at a glance', icon: 'chart', body: tvaSum(sc, f) })}</div>`;
};

const ovRisk = (sc, f, d, M, brows) => {
  const pend = M.pendRows, boards = brows.map(r => r.b).filter(b => pend.some(a => a.board === b));
  /* 1 · where are we stuck: common stage × Board, shaded by applications past SLA */
  const cellOf = (b, c) => { const rs = pend.filter(a => a.common === c && (b === '*' || a.board === b)); return { n: rs.length, late: rs.filter(a => a.breach).length }; };
  const cells = []; BN_ST.forEach(c => boards.forEach(b => cells.push(Object.assign({ b, c }, cellOf(b, c)))));
  const mxL = Math.max(1, ...cells.map(x => x.late)), worst = cells.slice().sort((x, y) => y.late - x.late || y.n - x.n)[0], totLate = cells.reduce((t, x) => t + x.late, 0);
  const hc = (x, tot) => `<span class="hc ${x.n ? 'click' : ''} ${!tot && x.late / mxL > .55 ? 'dark' : ''} ${!tot && worst && x.late && x === worst ? 'worst' : ''}" style="--a:${tot ? 0 : x.late ? .1 + x.late / mxL * .8 : 0}" ${x.n ? `data-act="ld.bnCell" data-b="${tot ? '*' : x.b}" data-c="${esc(x.c)}"` : ''} data-tip="${esc((tot ? 'All Boards' : x.b) + ' · ' + x.c)}\n${x.n} pending · ${x.late} past SLA${x.n ? '\nClick for the list' : ''}">${x.n ? `<b>${App.num(x.n)}</b><small>${x.late ? x.late + ' late' : 'on time'}</small>` : '<span class="faint">·</span>'}</span>`;
  const grid = boards.length ? `<div class="heat ld-bn" style="grid-template-columns:minmax(96px,1.1fr) repeat(${boards.length},minmax(0,1fr)) minmax(0,1fr)"><span></span>${boards.map(b => `<span class="hh">${esc(b)}</span>`).join('')}<span class="hh">All</span>
    ${BN_ST.map(c => `<span class="hr">${esc(c)}</span>${boards.map(b => hc(cells.find(x => x.b === b && x.c === c))).join('')}${hc(Object.assign({ b: '*', c }, cellOf('*', c)), true)}`).join('')}</div>
    <div class="lg row"><span><i style="background:var(--seq-0)"></i>Few late</span><span><i style="background:var(--seq)"></i>Many past SLA</span>${worst && worst.late ? '<span><i style="box-shadow:inset 0 0 0 2px var(--red);background:transparent"></i>Biggest bottleneck</span>' : ''}</div>` : UI.empty('checkc', 'Nothing pending for these filters');
  const wTxt = worst && worst.late ? UI.callout('bad', `Biggest bottleneck: ${worst.b} · ${worst.c}`, `${App.num(worst.n)} pending, ${App.num(worst.late)} past SLA. That is ${Math.round(pct(worst.late, totLate))}% of all late applications in your view.`, 'siren') + '<div class="mt-8"></div>' : boards.length ? UI.callout('ok', 'No stage is past its SLA', 'Every pending application is within the SLA of its current stage.') + '<div class="mt-8"></div>' : '';
  /* 2 · revenue at risk (fee field) */
  const feeHidden = sc.mode('fee') === 'hide', out = d.invoices.filter(i => i.status === 'Outstanding'), sum = rs => rs.reduce((t, i) => t + i.amount, 0);
  const done = new Set(d.apps.filter(a => asmtOut(a)).map(a => a.id)), asm = out.filter(i => i.kind === 'Assessment fee' && done.has(i.app));
  const held = pend.filter(a => a.common === 'Assessment' && a.breach), heldV = held.reduce((t, a) => t + (a.fee || 0), 0), raised = d.invoices.filter(i => inP(i.date, f));
  const bk = AR_BK.map(([l, lo, hi], i) => { const rs = out.filter(x => DB.days(x.due) >= lo && DB.days(x.due) <= hi); return { l, v: sum(rs), color: ['#8FA6C8', '#C8902E', '#C47A2C', '#B9612F', '#B5473A'][i], tip: `${l}\n${App.inr(sum(rs))} · ${rs.length} invoices`, data: { k: l } }; });
  const rev = feeHidden ? UI.empty('lock', 'Fee field hidden by your access rule', 'Revenue figures are not part of your data access.') : `
    <div class="ld-pulse ld-ar">${[['Outstanding fees', App.compactINR(sum(out)), `${App.num(out.length)} unpaid invoices`, 'ld.arBkt', 'all'],
      ['Collection rate', App.pct(pct(sum(raised.filter(i => i.status === 'Paid')), sum(raised))), `${App.compactINR(sum(raised.filter(i => i.status === 'Paid')))} paid of ${App.compactINR(sum(raised))} invoiced · ${perL(f).replace(/ \(.*/, '')}`, 'ld.arBkt', 'all'],
      ['Assessed, fee not collected', App.compactINR(sum(asm)), `${App.num(asm.length)} assessments done, unpaid`, 'ld.arAsm', ''],
      ['Held by delayed assessments', App.compactINR(heldV), `${App.num(held.length)} applications past SLA in Assessment`, 'ld.arHeld', '']]
      .map(([l, v, s2, act, k]) => `<button data-act="${act}" ${k ? `data-k="${esc(k)}"` : ''}><small>${l}</small><b>${v}</b><em>${s2}</em></button>`).join('')}</div>
    <div class="sec-t mt">Outstanding by age</div>${hbars(bk, { act: 'ld.arBkt', fmt: App.compactINR })}`;
  /* 3 · assessments completed by State, this period vs the comparison window */
  const w = prevWin(f.period), stIn = sc.rule.states === '*' ? DB.states : DB.states.filter(x => sc.rule.states.includes(x.code));
  const ast = stIn.map(x => { const rs = d.apps.filter(a => a.state === x.code), cur = rs.filter(a => inP(asmtOut(a), f)).length, prev = w ? rs.filter(a => inW(asmtOut(a), w)).length : null;
    return { s: x, cur, prev, dl: w ? cur - prev : null }; }).filter(r => r.cur || r.prev).sort((a, b) => b.cur - a.cur);
  const tC = ast.reduce((t, r) => t + r.cur, 0), tP = w ? ast.reduce((t, r) => t + r.prev, 0) : 0;
  const fall = w ? ast.filter(r => r.dl < 0).sort((a, b) => a.dl - b.dl)[0] : null, rise = w ? ast.filter(r => r.dl > 0).sort((a, b) => b.dl - a.dl)[0] : null;
  const dChip = (dl, prev) => dl == null ? '' : dl === 0 ? '<span class="faint">no change</span>' : `<span class="chip ${dl > 0 ? 'tone-ok' : 'tone-bad'}">${dl > 0 ? '+' : ''}${dl}${prev ? ` (${dl > 0 ? '+' : ''}${Math.round(dl / prev * 100)}%)` : ''}</span>`;
  const astTbl = UI.table({ cls: 'dense', rows: ast, scroll: 360, rowAct: canDrill() ? r => ({ act: 'ld.asSt', data: { state: r.s.code } }) : null, cols: [
    { l: 'State', r: r => `<b>${esc(r.s.name)}</b>` }, { l: perL(f).replace(/ \(.*/, ''), al: 'r', r: r => App.num(r.cur) }]
    .concat(w ? [{ l: 'Previous', al: 'r', r: r => App.num(r.prev) }, { l: 'Change', al: 'r', r: r => dChip(r.dl, r.prev) }] : []) });
  const mxD = Math.max(1, ...ast.map(r => Math.abs(r.dl || 0)));
  const dmap = w ? Viz.map({ mode: 'custom', sc, f: {}, h: 360, act: canDrill() ? 'ld.asSt' : '', vals: Object.fromEntries(ast.map(r => [r.s.code, r.dl])),
    fill: v => v === 0 ? '#DDE3EC' : `color-mix(in srgb, ${v > 0 ? '#2E7D5B' : '#B5473A'} ${Math.round(18 + Math.abs(v) / mxD * 72)}%, #F4F6F9)`,
    tip: (x, v) => { const r = ast.find(y => y.s.code === x.code); return r ? `${x.name}\n${r.cur} assessments completed · previous ${r.prev}\nChange ${v > 0 ? '+' : ''}${v}` : `${x.name}\nNo assessments in either period`; },
    legendH: `<span><i style="background:#B5473A"></i>Fewer than before</span><span><i style="background:#DDE3EC"></i>No change</span><span><i style="background:#2E7D5B"></i>More than before</span><em>${canDrill() ? 'Click a State for the list' : ''}</em>` }) : UI.empty('calendar', 'Pick a period to compare', 'Choose FY, last 12 months or this quarter in the filter bar to see the change.');
  const asSum = w ? UI.callout(tC >= tP ? 'ok' : 'warn', `${App.num(tC)} assessments completed · ${tC >= tP ? '+' : ''}${App.num(tC - tP)} vs ${w[2]}`, [fall && `Biggest fall: ${fall.s.name} (${fall.dl})`, rise && `biggest rise: ${rise.s.name} (+${rise.dl})`].filter(Boolean).join(' · ') + '.', tC >= tP ? 'chart' : 'alert') + '<div class="mt-8"></div>' : '';
  return `<div class="ld-sec"><h3>Bottlenecks & risk</h3><p>Where applications are stuck, which fees are at risk, and how assessment activity is moving by State.</p></div>
    <div class="ld-grid g-21">
      ${cardN({ title: 'Where are we stuck', sub: 'Pending applications by common stage and Board · colour = how many are past SLA · click a cell for the list', icon: 'siren', body: wTxt + grid }, 'w:overview.bottleneck')}
      ${cardN({ title: 'Revenue at risk', sub: 'Unpaid fees and fees held up by assessment delays · click for the invoices', icon: 'rupee', body: rev }, 'w:overview.revrisk')}
    </div>
    <div class="ld-grid g-13">${UI.card({ title: 'Delay at a glance', icon: 'clock', body: dlyCard(d, f, 'side') })}
      ${cardN({ title: 'Who is delaying assessments', sub: 'Days over assessment SLA, by responsible party · click for applications', icon: 'users', body: dlyCard(d, f, 'main') || UI.empty('checkc', 'Nothing over SLA') }, 'w:overview.delay')}</div>
    <div class="ld-grid">${cardN({ title: 'Assessments completed by State', sub: w ? `${perL(f)} vs ${w[2]} · an assessment counts when the application leaves the Assessment stage` : 'All years · pick a period to see the change', icon: 'pin',
      body: asSum + `<div class="ld-grid g2" style="margin:0"><div>${astTbl}</div><div>${dmap}</div></div>` }, 'w:overview.asmt')}</div>`;
};
(() => { const st = document.createElement('style'); st.textContent = `
.ld-bn .hc{height:50px;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.15}.ld-bn .hc b{font-size:14px}.ld-bn .hc small{font-size:10.5px;font-weight:500;opacity:.8}
.ld-bn .hc.worst{box-shadow:0 0 0 2px var(--red);}
.ld-ar{margin-bottom:4px}.ld-ar button{display:block;width:100%;text-align:left;padding:12px 14px;border-radius:12px;background:var(--sunk);transition:background .15s}.ld-ar button:hover{background:var(--brand-t)}
.ld-pulse.ld-dly{grid-template-columns:repeat(4,minmax(0,1fr))}.ld-rsn{display:flex;flex-direction:column;gap:2px}.ld-rsn button{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:7px 8px;border-radius:8px;font-size:13px;color:var(--ink-2)}.ld-rsn button:hover{background:var(--sunk)}
.ld-rsn button span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ld-rsn button b{color:var(--ink);font-size:13px;min-width:62px;text-align:right}.ld-rsn .ld-avg{font-style:normal;min-width:58px;text-align:right;font-size:11.5px;color:var(--ink-3);white-space:nowrap}
.ld-ring{flex:none;width:1.3em;height:1.3em;border-radius:50%;background:conic-gradient(var(--c) var(--p),#D9E0EA 0);-webkit-mask:radial-gradient(circle,transparent 40%,#000 42%);mask:radial-gradient(circle,transparent 40%,#000 42%)}
.ld-grid.g-13{grid-template-columns:minmax(0,1fr) minmax(0,3fr)}.ld-dlyv{display:flex;flex-direction:column;gap:8px}.ld-dlyv button{display:grid!important;grid-template-columns:1fr auto;align-items:baseline;column-gap:8px;padding:8px 12px!important}.ld-dlyv small{font-size:12.5px!important;color:var(--ink-2)!important}.ld-dlyv b{font-size:18px!important;margin:0!important;grid-row:1/3;grid-column:2;align-self:center}.ld-dlyv em{grid-column:1}
.ld-grid.g-31{grid-template-columns:minmax(0,3fr) minmax(0,1fr)}.ld-tvat td{padding-top:7px!important;padding-bottom:7px!important}
.ld-tvs{display:flex;flex-direction:column;gap:10px}.ld-tvbig b{font-size:30px;display:block;line-height:1.1}.ld-tvbig small{display:block;font-size:12px;color:var(--ink-3);margin-top:4px}
.ld-tvc{display:grid;grid-template-columns:1fr auto;align-items:center;padding:8px 12px;border-radius:10px;background:var(--sunk)}.ld-tvc b{font-size:20px;text-align:right}.ld-tvc small{grid-column:1/-1;font-size:11.5px;color:var(--ink-3)}.ld-dly button{border-left:4px solid var(--pc)}.ld-dly small i{display:none}
.ld-stk{display:flex;width:100%;border-radius:6px;overflow:hidden;background:var(--sunk)}.ld-stk i{display:block;height:100%}
.ld-dlyb{display:flex;flex-direction:column;gap:6px}.ld-dlyr{display:grid;grid-template-columns:64px 1fr 150px;gap:10px;align-items:center;padding:4px 6px;border-radius:8px;text-align:left}.ld-dlyr:hover{background:var(--sunk)}
.ld-dlyr .l{font-weight:600;font-size:12.5px}.ld-dlyr .v{font-size:12px;color:var(--ink-2);text-align:right}
.ld-dlog{border-top:1px solid var(--line);padding:12px 16px 4px}.ld-dlog .sec-t{margin-bottom:6px}
.ld-dlyt{padding:10px 14px;border-radius:12px;background:var(--sunk);border-left:4px solid var(--pc)}.ld-dlyt small{display:block;font-size:11.5px;color:var(--ink-3)}.ld-dlyt b{display:block;font-size:18px;margin:2px 0}.ld-dlyt em{font-style:normal;font-size:11.5px;color:var(--ink-2)}
.ld-tva{position:relative;display:block;height:10px;border-radius:5px;background:var(--sunk)}.ld-tva i{position:absolute;left:0;top:0;bottom:0;border-radius:5px}.ld-tva em{position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--ink-2)}
.ld-pi{display:flex;flex-direction:column;gap:6px}.ld-pi button{display:grid;grid-template-columns:1fr 110px;gap:10px;align-items:center;text-align:left;padding:8px 10px;border-radius:10px;background:var(--sunk)}.ld-pi button:hover{background:var(--brand-t)}.ld-pi b{display:block;font-size:13px}.ld-pi small{font-size:11.5px;color:var(--ink-3)}
.ld-pi-score{padding:12px 14px;border-radius:12px;background:var(--sunk)}.ld-pi-score b{font-size:30px;display:block;line-height:1.1}.ld-pi-score small{color:var(--ink-3);font-size:12px}.ld-pi-score.tone-bad b{color:var(--red)}.ld-pi-score.tone-warn b{color:#A8701F}.ld-pi-score.tone-ok b{color:var(--brand)}
.ld-sides{display:flex;font-size:11.5px;color:var(--ink-3);margin-top:4px}.ld-sides span{white-space:nowrap}.ld-sides span:first-child{border-right:1px solid var(--line);padding-right:8px;box-sizing:border-box}.ld-sides span:last-child{flex:1;text-align:right}
.ld-pty{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}.ld-pty i{width:9px;height:9px;border-radius:3px;display:inline-block}
.ld-ar small{display:block;font-size:11.5px;color:var(--ink-3)}.ld-ar b{display:block;font-size:20px;margin:2px 0}.ld-ar em{font-style:normal;font-size:11.5px;color:var(--ink-2)}`; document.head.appendChild(st); })();

/* ---------- National Overview: deeper analytics (all computed on the scoped rows) ---------- */
const ovMore = (sc, f, d, M, brows) => {
  const tgt = 120, pend = d.apps.filter(a => a.status === 'In progress');
  /* approval rate & turnaround by Board */
  const rate = brows.map(r => ({ l: r.b, v: Math.round(pct(r.appr, r.appr + r.rej)), tip: `${r.b}\n${App.pct(pct(r.appr, r.appr + r.rej))} of decisions approved` }));
  const tat = brows.filter(r => r.tat != null).map(r => ({ l: r.b, v: r.tat, color: r.tat > tgt ? '#C98A2B' : '#3F6BA8', tip: `${r.b}\n${r.tat} days average · target ≤ ${tgt}` })).sort((a, b) => b.v - a.v);
  /* pending by scheme */
  const bySch = {}; pend.forEach(a => { bySch[a.scheme] = (bySch[a.scheme] || 0) + 1; });
  const sch = Object.entries(bySch).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => ({ l: DB.scheme(k).board + ' · ' + DB.scheme(k).name, v, tip: `${DB.scheme(k).name}\n${v} pending` }));
  /* renewals: active certificates expiring per month, next 6 months */
  const mon = []; { let [y, m] = DB.TODAY.slice(0, 7).split('-').map(Number); for (let i = 0; i < 6; i++) { mon.push(`${y}-${String(m).padStart(2, '0')}`); m++; if (m > 12) { m = 1; y++; } } }
  const exp = mon.map(m => { const n = d.certs.filter(c => c.status === 'Active' && c.to.slice(0, 7) === m).length; return { l: DB.mLabel(m), v: n, tip: `${DB.mLabel(m)}\n${n} accreditations expire — renewal workload` }; });
  /* sector mix */
  const ent = {}; d.certs.filter(c => c.status === 'Active').forEach(c => { const e = DB.entity(c.entity); if (e) ent[e.sector] = (ent[e.sector] || new Set()).add(e.id); });
  const sec = Object.entries(ent).map(([k, v], i) => ({ l: (DB.sector(k) || {}).name || k, v: v.size, color: Viz.PAL[i] })).sort((a, b) => b.v - a.v);
  /* State scorecard */
  const states = (sc.rule.states === '*' ? DB.states : DB.states.filter(s => sc.rule.states.includes(s.code))).map(s => { const a = d.apps.filter(x => x.state === s.code), p = a.filter(x => x.status === 'In progress'), dec = a.filter(x => x.tat != null && x.status !== 'Withdrawn');
    return { s, ent: new Set(d.certs.filter(c => c.state === s.code && c.status === 'Active').map(c => c.entity)).size, pend: p.length, br: p.filter(x => x.breach).length, tat: dec.length ? Math.round(dec.reduce((t, x) => t + x.tat, 0) / dec.length) : null }; }).filter(r => r.ent || r.pend).sort((a, b) => b.ent - a.ent).slice(0, 10);
  const stTbl = UI.table({ cls: 'dense', rows: states, rowGo: r => canDrill() ? H('map') : '', cols: [
    { l: 'State', r: r => `<b>${esc(r.s.name)}</b>` }, { l: 'Accredited entities', al: 'r', r: r => App.num(r.ent) }, { l: 'Pending', al: 'r', r: r => App.num(r.pend) },
    { l: 'Past SLA', al: 'r', r: r => r.br ? `<span class="chip tone-bad">${r.br} · ${Math.round(pct(r.br, r.pend))}%</span>` : '<span class="faint">0</span>' },
    { l: 'Avg TAT', al: 'r', r: r => r.tat == null ? '—' : `<span style="color:${r.tat > tgt ? 'var(--amber-ink)' : 'inherit'}">${r.tat} d</span>` }] });
  /* stakeholder pulse */
  const tix = sc.tickets.filter(t => !f.board || t.board === f.board), open = tix.filter(t => !t.closed), res = tix.filter(t => t.res != null);
  const cmp = sc.complaints.filter(c => (!f.board || c.board === f.board) && c.status !== 'Closed');
  const pulse = `<div class="ld-pulse">${[['Open Q-Setu tickets', App.num(open.length), `${open.filter(t => t.breach).length} past 7-day SLA`, H('qsetu')], ['Avg resolution', res.length ? (res.reduce((s, t) => s + t.res, 0) / res.length).toFixed(1) + ' d' : '—', 'closed tickets', H('qsetu')], ['Open complaints & appeals', App.num(cmp.length), `${cmp.filter(c => c.type === 'Appeal').length} appeals`, H('complaints')], ['Open non-conformities', App.num(d.ncs.filter(n => n.status === 'Open').length), `${d.ncs.filter(n => n.status === 'Open' && n.grade === 'Major').length} major`, H('flags')]]
    .map(([l, v, s2, go]) => `<a href="${go}"><small>${l}</small><b>${v}</b><em>${s2}</em></a>`).join('')}</div>`;
  return `<div class="ld-sec"><h3>Performance & quality</h3><p>How fast and how well applications are being decided, and where the backlog sits.</p></div>
    <div class="ld-grid g3">
      ${cardN({ title: 'Approval rate by Board', sub: 'Share of decisions approved · ' + perL(f), icon: 'checkc', body: rate.length ? Chart.hbars({ data: rate, fmt: v => v + '%', color: '#3F6BA8', max: 100 }) : UI.empty('chart', 'No decisions') }, 'w:overview.rate')}
      ${cardN({ title: 'Turnaround vs target', sub: `Average days, receipt → decision · amber = above ${tgt} d`, icon: 'timer', body: tat.length ? Chart.hbars({ data: tat, fmt: v => v + ' d' }) : UI.empty('timer', 'No decisions') }, 'w:overview.tat')}
      ${cardN({ title: 'Backlog by scheme', sub: 'Applications in progress now', icon: 'layers', body: sch.length ? Chart.hbars({ data: sch, color: '#1E3A6B' }) : UI.empty('layers', 'Nothing pending') }, 'w:overview.schemes')}
    </div>
    <div class="ld-grid g2">
      ${cardN({ title: 'Renewals due · next 6 months', sub: 'Active accreditations reaching expiry', icon: 'calendar', body: Chart.bars({ data: exp, h: 210, color: '#3F6BA8', label: 'Expiring accreditations by month' }) }, 'w:overview.exp')}
      ${cardN({ title: 'Accredited entities by sector', sub: 'NIC sector of each entity', icon: 'grid', body: sec.length ? Viz.donut({ data: sec, size: 140 }) : UI.empty('grid', 'No entities') }, 'w:overview.sector')}
    </div>
    <div class="ld-sec"><h3>States & stakeholders</h3><p>Where accreditation is concentrated, where it is slow, and what applicants are raising.</p></div>
    <div class="ld-grid g-21">
      ${cardN({ title: 'State scorecard', sub: 'Top 10 States by accredited entities', icon: 'pin', flush: true, body: stTbl }, 'w:overview.states')}
      ${cardN({ title: 'Stakeholder pulse', sub: 'Q-Setu, complaints and NCs', icon: 'headset', body: pulse }, 'w:overview.pulse')}
    </div>`;
};
(() => { const st = document.createElement('style'); st.textContent = `
.ld-sec{margin:26px 0 12px}.ld-sec h3{font-size:15px;font-weight:700}.ld-sec p{font-size:12.5px;color:var(--ink-3);margin-top:2px}
.ld-grid.g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-bottom:16px}
.ld-pulse{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.ld-pulse a{display:block;padding:14px;border-radius:12px;background:var(--sunk);transition:background .15s}.ld-pulse a:hover{background:var(--brand-t)}
.ld-pulse small{display:block;font-size:11.5px;color:var(--ink-3)}.ld-pulse b{display:block;font-size:22px;margin:2px 0}.ld-pulse em{font-style:normal;font-size:11.5px;color:var(--ink-2)}
@media (max-width:1100px){.ld-grid.g3{grid-template-columns:1fr}}`; document.head.appendChild(st); })();

/* ---------- #2 Common Stage Pipeline (+ System #10 stage mapping on ingest) ---------- */
App.page('ld', 'pipeline', { title: 'Common Stage Pipeline', ref: '#2', render() {
  const sc = App.scope(), f = Dash.F(FX), d = fd(sc, f), rows = d.apps.filter(a => a.status !== 'Rejected'), ser = boardSeries(sc, f, rows), data = pipeData(rows);
  const tot = c => Object.values(data[c] || {}).reduce((s, v) => s + v, 0);
  const cell = (c, b, v) => v ? `<button class="num" data-act="ld.pipeSeg" data-cat="${esc(c)}" data-ser="${b}" data-tip="${esc(c)} · ${b === '*' ? 'All Boards' : b}\n${App.num(v)} applications\nClick to open the list">${App.num(v)}</button>` : '<span class="faint">·</span>';
  const mx = UI.table({ cls: 'dense ld-mx', cols: [{ l: 'Common stage', r: c => UI.stage(c) }].concat(ser.map(s => ({ l: UI.board(s.k, { sm: true }), al: 'r', r: c => cell(c, s.k, (data[c] || {})[s.k] || 0) })), [{ l: 'Total', al: 'r', r: c => `<b>${cell(c, '*', tot(c))}</b>` }]), rows: DB.COMMON });
  const maps = sc.boards.filter(b => !f.board || b === f.board).map(b => { const s = DB.structure(b); return { b, s }; }).filter(x => x.s);
  const exportRows = DB.COMMON.map(c => Object.assign({ stage: c, total: tot(c) }, data[c] || {}));
  return `${UI.ph({ eyebrow: `${App.lbl('Regulator Dashboard')} ${UI.uc(1)}`, title: 'Common Stage Pipeline', sub: 'How many applications sit at each common reporting stage, split by Board. In-progress applications are shown at their current stage; decided ones at Certificate, Surveillance or Renewal / Withdrawal. Rejected applications are left out.',
      actions: expBtn('pipe', () => ({ name: 'Common stage pipeline', rows: exportRows, cols: [{ k: 'stage', l: 'Common stage' }].concat(ser.map(s => ({ k: s.k, l: s.k }))).concat([{ k: 'total', l: 'Total' }]) })) })}
    <div class="ld-band">${scopeTag(sc)}${asOfSys(sc)}</div>
    ${Dash.filterBar(FX, ['board', 'scheme', 'sector', 'state', 'district'])}
    ${cardN({ title: 'Applications by common stage × Board', sub: 'Select a stage and Board (a segment) to open the list of those applications', icon: 'layers', body: ser.length ? Viz.stack({ cats: DB.COMMON, series: ser, data, act: 'ld.pipeSeg' }) : UI.empty('layers', 'No applications for these filters') }, 'w:pipeline.stack')}
    <div class="ld-grid g-32 mt">
      ${UI.card({ title: 'Stage × Board matrix', sub: 'Click any number for the applications behind it', icon: 'grid', flush: true, body: mx })}
      ${UI.card({ title: 'Board stage → common stage', sub: 'Mapping set by the QCI administrator in each tracking structure (A-11)', icon: 'route', body: `<div class="stack-14">${maps.map(({ b, s }) => `<div><div class="row" style="margin-bottom:6px">${UI.board(b, { sm: true })}<span class="faint" style="font-size:12px">${esc(s.id)} · v${s.version}</span></div><div class="ld-flow">${s.stages.map(x => `<span>${esc(x.name)}${UI.stage(x.common)}</span>`).join(UI.i('cr'))}</div></div>`).join('')}</div>` })}
    </div>
    <div class="mt">${UI.sys('Stage mapping on ingest: every Board stage read from a portal or captured in DQI is translated to its common reporting stage. QCI-wide dashboards use the common stage; Board dashboards keep the Board stage (System #10).', DB.asOf())}</div>`;
} });

/* ---------- #3 Ageing & SLA (+ System #11 SLA & ageing calculation) ---------- */
App.act('ld.heatCell', el => {
  const sc = App.scope(), f = ['overview', 'ageing', 'pipeline', 'map', 'flags', 'drill'].some(ON) ? Dash.F(FX) : ON('boards') ? boardF(sc) : {};
  const b = Viz.BUCKETS.find(x => x[0] === el.dataset.bucket) || Viz.BUCKETS[0], stg = el.dataset.stage;
  const cellRows = fd(sc, f).apps.filter(a => a.status === 'In progress' && a.common === stg && a.days >= b[1] && a.days <= b[2]), br = cellRows.filter(a => a.breach);
  appsDrawer(`${stg} · ${b[0]} days in stage`, `${br.length} of ${cellRows.length} applications in this cell are past their stage SLA`, br,
    cellRows.length - br.length ? UI.callout('info', `${cellRows.length - br.length} other application${cellRows.length - br.length === 1 ? ' is' : 's are'} in this cell but still within SLA`, 'Only breached applications are listed, with the days overdue.') + '<div class="mt-8"></div>' : '');
});
App.act('ld.brGrp', el => { const sc = App.scope(), f = Dash.F(FX), by = el.dataset.by, k = el.dataset.k;
  const br = fd(sc, f).apps.filter(a => a.breach && (by === 'board' ? a.board === k : by === 'state' ? a.state === k : a.board + '|' + a.stage === k));
  const lbl = by === 'board' ? k : by === 'state' ? stName(k) : k.split('|')[0] + ' · ' + ((DB.stageOf(k.split('|')[0], k.split('|')[1]) || {}).name || '');
  appsDrawer(`SLA breaches · ${lbl}`, 'Applications past the SLA of their current stage, with days overdue', br); });
App.page('ld', 'ageing', { title: 'Ageing & SLA', ref: '#3', render() {
  const sc = App.scope(), f = Dash.F(FX), d = fd(sc, f), pend = d.apps.filter(a => a.status === 'In progress'), br = pend.filter(a => a.breach);
  const worst = br.slice().sort((a, b) => overdue(b) - overdue(a))[0];
  const grp = key => { const g = {}; br.forEach(a => { const k = key(a); g[k] = (g[k] || 0) + 1; }); return Object.entries(g).sort((a, b) => b[1] - a[1]); };
  const byB = grp(a => a.board), byS = grp(a => a.board + '|' + a.stage).slice(0, 8), bySt = grp(a => a.state).slice(0, 8);
  const ms = DB.months(12), trend = ms.map(m => { const D = monthEnd(m), p = d.apps.filter(a => pendingAt(a, D)), n = p.filter(a => breachAt(a, D)).length; return { m, n, p: p.length }; });
  const dh = sc.mode('dates') === 'hide';
  return `${UI.ph({ eyebrow: `${App.lbl('Regulator Dashboard')} ${UI.uc(1)}`, title: 'Ageing & SLA', sub: 'Where applications are delayed: days in the current stage against the SLA set in each Board’s tracking structure.',
      actions: expBtn('age.br', () => ({ name: 'SLA breaches', rows: br, cols: APP_COLS })) })}
    <div class="ld-band">${scopeTag(sc)}${asOfSys(sc)}</div>
    ${Dash.filterBar(FX, ['board', 'scheme', 'sector', 'state', 'district'])}
    <div class="kpis">
      ${UI.kpi({ label: 'Applications in progress', value: App.num(pend.length), sub: 'Ageing measured in the current stage', icon: 'clock', tone: 'info' })}
      ${UI.kpi({ label: 'Past stage SLA', value: App.num(br.length), sub: `${App.pct(pct(br.length, pend.length))} of in-progress · target ≤ 10%`, icon: 'alert', tone: Dash.tone('k_sla', pct(br.length, pend.length)) })}
      ${UI.kpi({ label: 'Average days overdue', value: dh ? UI.restricted() : br.length ? avg(br.map(overdue)) + ' d' : '—', sub: 'Across breached applications', icon: 'timer', tone: 'warn' })}
      ${UI.kpi({ label: 'Most overdue', value: dh ? UI.restricted() : worst ? '+' + overdue(worst) + ' d' : '—', sub: worst && !dh ? `${worst.id} · ${bstage(worst)}` : '—', icon: 'siren', tone: 'bad', go: worst && canDrill() ? H('app/' + worst.id) : '' })}
    </div>
    <div class="ld-grid g-32">
      ${cardN({ title: 'Ageing buckets per stage', sub: 'In-progress applications by days in current stage · select a cell for the breached applications', icon: 'grid', body: Viz.ageHeat(sc, f) + `<div class="lg row"><span><i style="background:var(--seq-0)"></i>Fewer</span><span><i style="background:var(--seq)"></i>More applications</span><span class="faint">Hover a cell for the count past SLA</span></div>` }, 'w:ageing.heat')}
      ${cardN({ title: 'SLA breaches by Board', sub: 'Click a Board for the list', icon: 'building', body: byB.length ? hbars(byB.map(([b, v]) => ({ l: b, v, color: DB.BOARD_COLORS[b], data: { by: 'board', k: b } })), { act: 'ld.brGrp' }) : UI.empty('checkc', 'No SLA breaches') }, 'w:ageing.board')}
    </div>
    <div class="ld-grid g2">
      ${cardN({ title: 'SLA breaches by stage', sub: 'Board stage (common stage) · top 8', icon: 'route', body: byS.length ? hbars(byS.map(([k, v]) => { const [b, s] = k.split('|'), x = DB.stageOf(b, s) || {}; return { l: `${b} · ${x.name}`, v, color: DB.BOARD_COLORS[b], tip: `${b} · ${x.name} (${x.common})\n${v} past SLA of ${x.sla} days`, data: { by: 'stage', k } }; }), { act: 'ld.brGrp' }) : UI.empty('checkc', 'No SLA breaches') }, 'w:ageing.stage')}
      ${cardN({ title: 'SLA breaches by State', sub: 'Top 8 States', icon: 'pin', body: bySt.length ? hbars(bySt.map(([s, v]) => ({ l: stName(s), v, data: { by: 'state', k: s } })), { act: 'ld.brGrp' }) : UI.empty('checkc', 'No SLA breaches') }, 'w:ageing.state')}
    </div>
    ${cardN({ title: 'SLA breaches — trend over months', sub: 'Applications past their stage SLA at each month end (current month: today)', icon: 'chart', body: Chart.line({ data: trend.map(x => ({ l: DB.mLabel(x.m), v: x.n, tip: `${DB.mLabel(x.m)}\n${x.n} past SLA\n${App.pct(pct(x.n, x.p))} of ${x.p} in progress` })), h: 230, color: '#D93025', label: 'SLA breaches by month' }) }, 'w:ageing.trend')}
    <div class="mt">${UI.sys(`SLA & ageing calculation ran for ${App.num(pend.length)} in-progress applications: days in current stage vs the stage SLA from the tracking structure. ${App.num(br.length)} breach flags are open; for each new breach the responsible case officer and supervisor were notified (System #11).`, DB.asOf())}</div>`;
} });
/* ======================================================================
   #4 Drill-down to Application · #5 Application Record & Audit Trail
   ====================================================================== */
const LV = [['National', 'globe'], ['Board', 'building'], ['Scheme', 'layers'], ['State', 'pin'], ['District', 'map']];
const drillHref = parts => H(['drill'].concat(parts.map(encodeURIComponent)).join('/'));
const drillCrumb = (p, last) => {
  const it = [['National', 'globe', drillHref([])]];
  if (p[0]) it.push([p[0], 'building', drillHref(p.slice(0, 1))]);
  if (p[1]) it.push([sname(p[1]), 'layers', drillHref(p.slice(0, 2))]);
  if (p[2]) it.push([stName(p[2]), 'pin', drillHref(p.slice(0, 3))]);
  if (p[3]) it.push([dName(p[3]), 'map', drillHref(p.slice(0, 4))]);
  if (last) it.push([last, 'filetext', '']);
  return `<nav class="dcrumb" aria-label="Drill-down path">${it.map((x, i) => i === it.length - 1 ? `<b>${UI.i(x[1])}${esc(x[0])}</b>` : `<a href="${x[2]}" data-tip="Step back up to ${esc(x[0])}">${UI.i(x[1])}${esc(x[0])}</a>`).join(UI.i('cr'))}</nav>`;
};
App.act('ld.drGo', el => { const p = App.state.params.slice(0, 2); if (el.dataset.district) App.go(drillHref(p.concat([el.dataset.state, el.dataset.district]))); else if (el.dataset.state) App.go(drillHref(p.concat([el.dataset.state]))); });
App.act('ld.drStage', el => { const sc = App.scope(), p = App.state.params, f = { board: p[0] || '', scheme: p[1] || '', state: p[2] || '', district: p[3] || '' };
  appsDrawer(`Pending · ${el.dataset.c}`, 'In-progress applications at this common stage' + (fText(f) ? ' · ' + esc(fText(f)) : ''), fd(sc, f).apps.filter(a => a.status === 'In progress' && a.common === el.dataset.c)); });
const kpi6 = (M, f) => `<div class="kpis ld-k6">
  ${UI.kpi({ label: 'Received', value: App.num(M.recv), sub: perL(f), icon: 'inbox', tone: 'info' })}
  ${UI.kpi({ label: 'Pending', value: App.num(M.pend), sub: 'In progress now', icon: 'clock', tone: 'warn' })}
  ${UI.kpi({ label: 'Past SLA', value: App.num(M.br), sub: App.pct(pct(M.br, M.pend)) + ' of pending', icon: 'alert', tone: M.br ? 'bad' : 'ok' })}
  ${UI.kpi({ label: 'Approved', value: App.num(M.appr), sub: perL(f), icon: 'checkc', tone: 'ok' })}
  ${UI.kpi({ label: 'Avg turnaround', value: M.tat == null ? '—' : M.tat + ' d', sub: 'Receipt → decision', icon: 'timer', tone: Dash.tone('k_tat', M.tat) })}
  ${UI.kpi({ label: 'Accredited entities', value: App.num(M.ent), sub: App.num(M.act) + ' active certificates', icon: 'building', tone: 'ok' })}</div>`;

App.page('ld', 'drill', { title: 'Drill-down', ref: '#4', render(params) {
  const sc = App.scope(), p = params.slice(0, 4).filter(Boolean), [b, s, st, di] = p, lvl = p.length;
  const f = { board: b || '', scheme: s || '', state: st || '', district: di || '', sector: '', period: App.get('ldd.period', 'fy') };
  const all = sc.rule.boards === '*' && sc.rule.states === '*' && sc.rule.schemes === '*';
  const err = b && !sc.boards.includes(b) ? `Board ${b}` : s && (!sc.schemes.includes(s) || (DB.scheme(s) || {}).board !== b) ? `Scheme ${s}` : st && (!DB.state(st) || (sc.rule.states !== '*' && !sc.rule.states.includes(st))) ? `State ${st}` : di && (!DB.district(di) || DB.district(di).state !== st) ? `District ${di}` : '';
  const title = lvl === 0 ? (all ? 'National' : 'All data in your access') : lvl === 1 ? esc((DB.board(b) || {}).full || b) : lvl === 2 ? esc(sname(s)) : lvl === 3 ? esc(stName(st)) : `${esc(dName(di))}, ${esc(stName(st))}`;
  const sub = lvl === 0 ? 'Start from the national total and select a Board, then a scheme, State and district, down to a single application.' : [b, s && `${sname(s)} (${(DB.scheme(s) || {}).std})`, st && stName(st)].filter(Boolean).slice(0, lvl === 4 ? 3 : lvl - 1).map(esc).join(' · ') || esc((DB.board(b) || {}).portal || '');
  const nextL = (LV[lvl + 1] || ['Application'])[0];
  const head = (actions = '') => UI.ph({ eyebrow: `Drill-down · ${LV[lvl][0]} level ${UI.uc(1)}`, title, sub, actions: UI.select('ldd.period', Dash.PERIODS, { def: 'fy' }) + actions });
  if (err) return head() + drillCrumb([]) + outOfAccess(err, H('drill'));
  if (lvl && !canDrill()) return head() + drillCrumb([]) + noDrill();
  const M = metrics(sc, f), d = M.d;
  /* level 4 · district: application list */
  if (lvl === 4) {
    const seg = App.get('ldd.st', 'all');
    let rows = d.apps.slice().sort((x, y) => (y.breach - x.breach) || ((y.status === 'In progress') - (x.status === 'In progress')) || (y.received > x.received ? 1 : -1));
    const cnt = { all: rows.length, prog: rows.filter(a => a.status === 'In progress').length, br: rows.filter(a => a.breach).length, dec: rows.filter(a => a.status !== 'In progress').length };
    rows = rows.filter(a => seg === 'prog' ? a.status === 'In progress' : seg === 'br' ? a.breach : seg === 'dec' ? a.status !== 'In progress' : true);
    return `${head(expBtn('drill.apps', () => ({ name: `Applications · ${dName(di)} · ${s}`, rows, cols: APP_COLS })))}
      ${drillCrumb(p)}${kpi6(M, f)}
      ${cardN({ title: 'Application list', sub: `${App.num(cnt.all)} applications for ${esc(sname(s))} in ${esc(dName(di))} · select one to open its record`, icon: 'list', flush: true,
        actions: UI.seg('ldd.st', [['all', 'All', cnt.all], ['prog', 'In progress', cnt.prog], ['br', 'Past SLA', cnt.br], ['dec', 'Decided', cnt.dec]], 'all'), body: appTable(rows, 'No applications for this selection') }, `w:drill.${p.join('.')}`)}`;
  }
  const kids = lvl === 0 ? sc.boards.map(x => ({ k: x, l: x, f: { board: x }, href: [x] }))
    : lvl === 1 ? sc.schemes.filter(x => DB.scheme(x).board === b).map(x => ({ k: x, l: sname(x), f: { scheme: x }, href: [b, x] }))
    : lvl === 2 ? (sc.rule.states === '*' ? DB.states : DB.states.filter(x => sc.rule.states.includes(x.code))).map(x => ({ k: x.code, l: x.name, f: { state: x.code }, href: [b, s, x.code] }))
    : DB.state(st).d.map(x => ({ k: x.code, l: x.name, f: { district: x.code }, href: [b, s, st, x.code] }));
  const kr = kids.map(k => Object.assign(k, metrics(sc, Object.assign({}, f, k.f)))).filter(k => k.d.apps.length || k.d.certs.length);
  if (lvl >= 2) kr.sort((x, y) => (y.recv + y.pend) - (x.recv + x.pend));
  const mx = Math.max(1, ...kr.map(k => k.recv)), col = k => DB.BOARD_COLORS[lvl === 0 ? k.k : b];
  const tbl = UI.table({ cls: 'dense', empty: 'Nothing in your access at this level', rows: kr, rowGo: k => drillHref(k.href), cols: [
    { l: nextL, r: k => lvl === 0 ? UI.board(k.k) + `<small>${esc((DB.board(k.k) || {}).kind === 'Division' ? 'Division' : 'Board')}</small>` : `<b>${esc(k.l)}</b>${lvl === 1 ? `<small>${esc(DB.scheme(k.k).std)}</small>` : lvl === 2 ? `<small>LGD ${k.k}</small>` : ''}` },
    { l: 'Received', al: 'r', r: k => `<b class="num">${App.num(k.recv)}</b>` }, { l: '', w: '72px', r: k => bar(k.recv, mx, col(k)) },
    { l: 'Pending', al: 'r', r: k => App.num(k.pend) }, { l: 'Past SLA', al: 'r', r: k => k.br ? `<span class="chip tone-bad">${k.br}</span>` : '<span class="faint">0</span>' },
    { l: 'Approved', al: 'r', r: k => App.num(k.appr) }, { l: 'Avg TAT', al: 'r', r: k => k.tat == null ? '—' : k.tat + ' d' }, { l: 'Entities', al: 'r', r: k => App.num(k.ent) }] });
  const stg = DB.COMMON.slice(0, 4).map(c => ({ l: c, v: M.pendRows.filter(a => a.common === c).length, color: b ? DB.BOARD_COLORS[b] : '#1F4E9C', data: { c } }));
  const right = lvl === 2 ? cardN({ title: 'Pending by State', sub: 'State tiles shaded by pending applications · click a State', icon: 'pin', body: Viz.map({ mode: 'shade', sc, f, act: 'ld.drGo', kpi: 'k_pend', h: 420 }) }, `w:drill.map.${p.join('.')}`)
    : lvl === 3 ? cardN({ title: `${esc(stName(st))} · districts`, sub: 'Accredited entities by district · click a district', icon: 'map', body: Viz.map({ mode: 'points', sc, f, act: 'ld.drGo', h: 420 }) }, `w:drill.map.${p.join('.')}`)
    : cardN({ title: 'Pending by common stage', sub: 'Click a stage for the list', icon: 'layers', body: hbars(stg, { act: 'ld.drStage' }) + `<div class="mt">${lvl === 0 && sc.boards.length > 1 ? Viz.donut({ data: kr.map(k => ({ l: k.k, v: k.pend, color: DB.BOARD_COLORS[k.k] })), center: App.num(M.pend), size: 140 }) : ''}</div>` }, `w:drill.stage.${p.join('.')}`);
  const ecols = [{ k: 'l', l: nextL }, { k: 'recv', l: 'Received' }, { k: 'pend', l: 'Pending' }, { k: 'br', l: 'Past SLA' }, { k: 'appr', l: 'Approved' }, { k: 'tat', l: 'Avg turnaround (days)' }, { k: 'ent', l: 'Accredited entities' }];
  return `${head(expBtn('drill.kids', () => ({ name: `Drill-down · ${[b, s, st].filter(Boolean).join(' · ') || 'National'} by ${nextL}`, rows: kr, cols: ecols })))}
    ${drillCrumb(p)}${kpi6(M, f)}
    ${canDrill() ? '' : `<div class="mb">${noDrill()}</div>`}
    <div class="ld-grid g-21">
      ${cardN({ title: `By ${nextL.toLowerCase()}`, sub: canDrill() ? `Select a ${nextL.toLowerCase()} to drill down · only data you can access` : 'Summary level', icon: LV[lvl + 1][1], flush: true, body: canDrill() ? tbl : tbl.replace(/data-go="[^"]*"/g, '').replace(/class="click /g, 'class="') }, `w:drill.kids.${p.join('.')}`)}
      ${right}
    </div>`;
} });

/* ---------- #5 Application Record & Audit Trail ---------- */
let openedKey = null;
window.addEventListener('hashchange', () => { openedKey = null; });
const auditOpen = (action, ref) => { if (openedKey === location.hash) return; openedKey = location.hash; App.audit({ module: 'Sensitive data', action, ref }); };
const gradeTone = g => g === 'Major' ? 'bad' : g === 'Minor' ? 'warn' : 'neutral';
const supOf = a => a.board === 'NABL' ? 'Rakesh Iyer' : 'the supervisor';
const docsOf = a => { const has = c => a.hist.some(h => (DB.appStage(a, h.stage) || {}).common === c && h.out), ids = a.hist.map(h => h.stage), out = [['Application form', a.received, 'PDF · 1.4 MB'], ['Fee payment receipt', a.received, 'PDF · 180 KB']];
  if (has('Received')) out.push(['Quality manual & scope documents', a.hist[1] ? a.hist[1].in : a.received, 'PDF · 6.8 MB']);
  const asm = a.hist.find(h => (DB.appStage(a, h.stage) || {}).common === 'Assessment' && h.out && /assessment|evaluation|study/i.test((DB.appStage(a, h.stage) || {}).name) && !/pre/i.test(h.stage));
  if (asm) out.push(['Assessment report', asm.out, 'PDF · 3.1 MB']);
  if (ids.includes('ncc') || ids.includes('cap')) out.push(['Corrective action evidence', DB.add(a.hist.find(h => h.stage === 'ncc' || h.stage === 'cap').in, 9), 'ZIP · 12.4 MB']);
  if (a.status === 'Approved') out.push(['Accreditation certificate', a.decided, 'PDF · 240 KB · digitally signed']);
  return out; };
App.act('ld.doc', el => { App.audit({ module: 'Sensitive data', action: 'Viewed document', ref: el.dataset.ref }); App.toast('Document opened in the viewer', 'info', 'Access recorded in the audit log'); });
const sec = (title, sub, body, icon, actions = '') => UI.card({ title, sub, body, icon, actions });
const tblOr = o => o.rows.length ? UI.table(o) : `<p class="faint" style="padding:2px 20px 12px;font-size:13px">${o.empty}</p>`;
App.page('ld', 'app', { title: 'Application Record', ref: '#5', nav: 'drill', render([id]) {
  const sc = App.scope(), a = sc.apps.find(x => x.id === id);
  if (!canDrill()) return UI.ph({ title: 'Application record', back: H('drill') }) + noDrill();
  if (!a) return UI.ph({ title: 'Application record', back: H('drill') }) + outOfAccess(`Application ${id || ''}`, H('drill'));
  auditOpen('Opened application record', a.id);
  const secs = DB.profileFor('application', App.dataUser()), e = DB.entity(a.entity) || {}, stg = DB.appStage(a, a.stage) || {}, ts = DB.structFor(a);
  const asr = DB.person(a.assessor) || {}, mode = g => sc.mode(g);
  const ncs = sc.ncs.filter(n => n.app === a.id).sort((x, y) => x.no - y.no);
  const cert = sc.certs.find(c => c.app === a.id), inv = sc.invoices.filter(i => i.app === a.id), tix = sc.tickets.filter(t => t.app === a.id), cmp = sc.complaints.filter(c => c.app === a.id);
  const restrictedBody = g => `<div class="w-restricted">${UI.restricted()}<small>${esc((DB.FIELDS.find(x => x.id === g) || {}).name)} — hidden by your data-access rule</small></div>`;
  const S = {
    summary: () => sec('Summary', 'Unique Application ID, entity, Board, scheme and scope', UI.kv([
      ['Unique Application ID', `<span class="ld-id">${esc(a.id)}</span>`], ['Entity', entA(e.id, App.fv('entity', e.name)) + `<div class="faint" style="font-size:12px">${UI.mono(e.id)}</div>`],
      ['Board', UI.board(a.board) + `<div class="faint" style="font-size:12px">${esc((DB.board(a.board) || {}).full)}</div>`], ['Scheme', esc(sname(a.scheme)) + `<div class="faint" style="font-size:12px">${esc(DB.scheme(a.scheme).std)}</div>`],
      ['Scope', App.fv('scope', a.scope)], ['Application type', esc(a.kind || 'Initial')], ['Location', `${esc(dName(a.district))}, ${esc(stName(a.state))}`], ['Received', App.fv('dates', App.fd(a.received))],
      ['Current stage', App.fvh('dates', `${esc(stg.name)} ${UI.stage(a.common)}`, stg.name)], ['Status', App.fvh('status', UI.chip(a.status), a.status)], ['Case officer', esc(a.officer)], ['Lead assessor', App.fv('assessor', asr.name)],
      ['Fee', App.fvh('fee', UI.money(a.fee), App.inr(a.fee))], ['Source', a.native ? UI.chip('Native DQI record', 'info') : UI.lock(`${a.board} portal · ${a.srcId}`)], ['Tracking structure', `${esc(ts.id)} v${ts.version}`], ['Entity sector', esc((DB.sector(a.sector) || {}).name || '')]], 4), 'filetext'),
    timeline: () => {
      if (mode('dates') === 'hide') return sec('Stage timeline', '', restrictedBody('dates'), 'route');
      const end = a.status === 'In progress' ? T : (a.decided || T), span = Math.max(1, DB.days(a.received, end));
      const rows = []; ts.stages.forEach(s => { const hs = a.hist.filter(h => h.stage === s.id); if (hs.length) hs.forEach(h => rows.push({ s, h })); else rows.push({ s, h: null }); });
      const curIdx = ts.stages.findIndex(x => x.id === a.stage);
      const body = UI.table({ cls: 'dense', rows, cols: [
        { l: 'Board stage', r: r => `<b>${esc(r.s.name)}</b><small>${esc(r.s.owner)}${DB.approverOf(r.s) ? ' · ' + esc(DB.approverOf(r.s)) + ' approval' : ''}</small>` }, { l: 'Common stage', r: r => UI.stage(r.s.common) },
        { l: 'Entered', r: r => r.h ? App.fv('dates', App.fd(r.h.in)) : '—', cls: 'nw' }, { l: 'Left', r: r => r.h ? (r.h.out ? App.fv('dates', App.fd(r.h.out)) : '<span class="chip tone-info">Current</span>') : '—', cls: 'nw' },
        { l: 'Days spent', al: 'r', r: r => r.h ? `<b class="num">${DB.days(r.h.in, r.h.out || T)}</b>` : '—' }, { l: 'SLA', al: 'r', r: r => r.s.sla ? r.s.sla + ' d' : '—' },
        { l: 'SLA status', r: r => { if (!r.h) return a.status === 'In progress' && ts.stages.indexOf(r.s) > curIdx ? UI.chip('Not started', 'neutral') : UI.chip(a.status === 'In progress' ? 'Not started' : 'Not reached', 'neutral'); const dd = DB.days(r.h.in, r.h.out || T); if (!r.s.sla) return UI.chip('Done', 'ok'); return dd > r.s.sla ? UI.chip(`+${dd - r.s.sla} d over SLA`, 'bad') : UI.chip(r.h.out ? 'Within SLA' : `${r.s.sla - dd} d left`, r.h.out ? 'ok' : 'info'); } },
        { l: 'Timeline', w: '200px', r: r => { if (!r.h) return '<span class="ld-gantt"></span>'; const dd = DB.days(r.h.in, r.h.out || T), over = r.s.sla && dd > r.s.sla; return `<span class="ld-gantt" data-tip="${esc(r.s.name)}\n${App.fd(r.h.in)} → ${r.h.out ? App.fd(r.h.out) : 'today'} · ${dd} days"><i class="${r.h.out ? (over ? 'over' : '') : 'cur' + (over ? '' : ' ok')}" style="left:${pct(DB.days(a.received, r.h.in), span)}%;width:${Math.max(1.5, pct(dd, span))}%"></i></span>`; } }],
        rowCls: r => r.h && !r.h.out && a.breach ? 'row-bad' : '' });
      const dl = (a.dly || []).length && mode('dates') !== 'hide' ? `<div class="ld-dlog"><div class="sec-t">Delay log · who is responsible for the days over SLA</div>${UI.table({ cls: 'dense', rows: a.dly, cols: [
        { l: 'Stage', r: e => esc(e.stageName) }, { l: 'Responsible', r: e => `<span class="ld-pty"><i style="background:${PC[e.party]}"></i>${esc(DB.party(e.party))}</span>` }, { l: 'Reason (hold code)', r: e => esc(e.reason) },
        { l: 'Hold from', r: e => App.fd(e.from), cls: 'nw' }, { l: 'Delay', al: 'r', r: e => `<b class="num">${e.days} d</b>` }, { l: 'Status', r: e => e.end ? `<span class="faint">Resolved ${App.fd(e.end)}</span>` : UI.chip('Still on hold', 'bad') }] })}</div>` : '';
      return UI.card({ title: 'Stage timeline', icon: 'route', flush: true, sub: `Received ${App.fd(a.received)} · ${a.status === 'In progress' ? `day ${DB.days(a.received)} of processing` : `decided ${App.fd(a.decided)} · turnaround ${a.tat} days`} · Board stages with the common stage they map to`, body: body + dl });
    },
    ncs: () => { if (mode('nc') === 'hide') return sec('Non-conformities', '', restrictedBody('nc'), 'alert');
      const open = ncs.filter(n => n.status === 'Open');
      return UI.card({ title: 'Non-conformities', icon: 'alert', flush: true, sub: ncs.length ? `${ncs.length} NCs · ${open.length} open · ${open.filter(n => n.grade === 'Major').length} major open` : 'None raised', body: tblOr({ cls: 'dense', rows: ncs, empty: 'No non-conformities', rowCls: n => n.status === 'Open' && n.grade === 'Major' ? 'row-bad' : '', cols: [
        { l: 'No.', cls: 'nw', r: n => `<b>NC ${n.no}</b>` }, { l: 'Clause', r: n => App.fv('nc', n.clause) }, { l: 'Grade', r: n => App.fvh('nc', UI.chip(n.grade, gradeTone(n.grade)), n.grade) },
        { l: 'Description', r: n => n.desc ? App.fv('nc', n.desc) : '<span class="faint">—</span>' }, { l: 'Status', r: n => UI.chip(n.status, n.status === 'Open' ? 'warn' : 'ok') },
        { l: 'Raised', r: n => App.fd(n.raised), cls: 'nw' }, { l: 'Closure date', r: n => n.closed ? App.fd(n.closed) : '—', cls: 'nw' },
        { l: 'Ageing', al: 'r', r: n => n.closed ? `<span class="faint">closed in ${DB.days(n.raised, n.closed)} d</span>` : `<b>${DB.days(n.raised)} d open</b>` }] }) }); },
    decision: () => { let body;
      if (a.status === 'Approved') body = UI.kv([['Decision', App.fvh('status', UI.chip('Approved'), 'Approved')], ['Decided on', App.fv('dates', App.fd(a.decided))], ['Turnaround', a.tat + ' days'],
        ['Certificate', cert ? UI.mono(cert.no) : UI.mono(a.cert || '—')], ['Valid', cert ? `${App.fd(cert.from)} – ${App.fd(cert.to)}` : '—'], ['Certificate status', cert ? App.fvh('status', UI.chip(cert.status), cert.status) : '—'],
        ['Issued in', cert ? esc(cert.issuedIn === 'DQI' ? 'DQI · QR code & digital signature' : cert.issuedIn) : '—'], ['Scope granted', App.fv('scope', a.scope)]], 4);
      else if (a.status === 'In progress') { const nx = ts.stages.find((x, i) => i > ts.stages.findIndex(y => y.id === a.stage) && x.common === 'Decision');
        body = UI.callout('info', 'No decision yet', `The application is at ${esc(stg.name)}. ${nx ? `Next decision step: ${esc(nx.name)} (${DB.approverOf(nx) ? esc(DB.approverOf(nx)) + ' approval' : 'no approval step'}).` : ''} No certificate has been issued.`); }
      else body = UI.kv([['Decision', App.fvh('status', UI.chip(a.status), a.status)], ['Decided on', App.fv('dates', App.fd(a.decided))], ['Certificate', 'None issued']], 3);
      return sec('Decision & certificate', '', body, 'checkc'); },
    invoices: () => UI.card({ title: 'Invoices', icon: 'receipt', flush: true, sub: `${inv.length} invoice${inv.length === 1 ? '' : 's'}`, actions: UI.lock('Board portal & QCI accounting · read-only'), body: tblOr({ cls: 'dense', rows: inv, empty: 'No invoices', rowAct: i => ({ act: 'ld.inv', data: { id: i.no } }), cols: [
      { l: 'Invoice', r: i => UI.mono(i.no) }, { l: 'Kind', r: i => esc(i.kind) }, { l: 'Raised', r: i => App.fd(i.date), cls: 'nw' }, { l: 'Due', r: i => App.fd(i.due), cls: 'nw' },
      { l: 'Amount', al: 'r', r: i => App.fvh('fee', `<b>${UI.money(i.amount)}</b>`, App.inr(i.amount)) }, { l: 'Status', r: i => UI.chip(i.status) }, { l: 'Paid on', r: i => i.paidOn ? App.fd(i.paidOn) : '—', cls: 'nw' }] }) }),
    tickets: () => UI.card({ title: 'Linked Q-Setu tickets', icon: 'headset', flush: true, sub: `${tix.length} ticket${tix.length === 1 ? '' : 's'} · select one for details`, actions: UI.lock('From Q-Setu · read-only'), body: tblOr({ cls: 'dense', rows: tix, empty: 'No linked tickets', rowAct: t => ({ act: 'ld.ticket', data: { id: t.id } }), cols: [
      { l: 'Ticket', r: t => UI.mono(t.id) }, { l: 'Subject', r: t => `<b>${esc(t.subject)}</b><small>${esc(t.cat)}</small>` }, { l: 'Opened', r: t => App.fd(t.opened), cls: 'nw' },
      { l: 'Age', al: 'r', r: t => (t.closed ? t.res : DB.days(t.opened)) + ' d' }, { l: 'Status', r: t => UI.chip(t.status) }, { l: 'SLA', r: t => t.breach ? UI.chip('Breached', 'bad') : UI.chip('Within SLA', 'ok') }] }) }),
    complaints: () => UI.card({ title: 'Complaints & appeals', icon: 'alert', flush: true, sub: `${cmp.length} record${cmp.length === 1 ? '' : 's'}`, body: tblOr({ cls: 'dense', rows: cmp, empty: 'No complaints or appeals', rowAct: c => ({ act: 'ld.cmp', data: { id: c.id } }), cols: [
      { l: 'Reference', r: c => UI.mono(c.id) }, { l: 'Type', r: c => UI.chip(c.type, 'info') }, { l: 'Description', r: c => esc(c.desc) }, { l: 'Received', r: c => App.fd(c.received), cls: 'nw' }, { l: 'Status', r: c => UI.chip(c.status) }] }) }),
    docs: () => sec('Documents', 'Application dossier, reports and evidence · opening a document is recorded in the audit log', mode('docs') === 'hide' ? restrictedBody('docs') : `<div class="grid g3">${docsOf(a).map(([n, d, m]) => `<button class="doc" style="text-align:left" data-act="ld.doc" data-ref="${esc(a.id + ' · ' + n)}">${UI.i('filetext')}<span><b>${esc(n)}</b><small>${App.fd(d)} · ${esc(m)}</small></span></button>`).join('')}</div>`, 'clip'),
    audit: () => {
      const ev = [], portal = !a.native, src = `${a.board} portal (DQI connector)`;
      ev.push({ t: a.received + 'T09:30', actor: 'System', title: `Application created · Unique Application ID ${a.id} assigned`, sub: portal ? `Read from ${a.board} portal record ${a.srcId}; mapped to the canonical model` : `Captured natively in DQI by ${a.officer}` });
      a.hist.forEach((h, i) => { if (!i) return; const s = DB.appStage(a, h.stage) || {}, pv = DB.appStage(a, a.hist[i - 1].stage) || {};
        const by = h.by === asr.name ? (App.fvt('assessor', h.by) || 'Lead assessor') : h.by;
        ev.push({ t: h.in + 'T11:00', actor: portal ? src : by, title: `Stage changed to ${s.name}`, sub: `Before: ${pv.name} → After: ${s.name} · common stage ${s.common}`, tone: 'neutral' }); });
      if (ncs.length && mode('nc') !== 'hide') { ev.push({ t: ncs[0].raised + 'T17:00', actor: App.fvt('assessor', asr.name) || 'Lead assessor', title: `${ncs.length} non-conformities recorded`, sub: ['Major', 'Minor', 'Observation'].map(g => `${ncs.filter(n => n.grade === g).length} ${g.toLowerCase()}`).join(' · '), tone: 'warn' });
        ncs.filter(n => n.closed).forEach(n => ev.push({ t: n.closed + 'T12:30', actor: a.officer, title: `NC ${n.no} closed`, sub: 'Status: Open → Closed', tone: 'ok' })); }
      if (a.breach) ev.push({ t: DB.add(a.due, 1) + 'T06:00', actor: 'System', title: 'SLA breached — flag raised', sub: `${stg.name} passed its ${a.sla}-day SLA; ${a.officer} (case officer) and ${supOf(a)} (supervisor) notified`, tone: 'bad' });
      tix.forEach(t => ev.push({ t: t.opened + 'T10:05', actor: 'System', title: `Q-Setu ticket ${t.id} linked`, sub: t.subject }));
      if (a.decided && a.status !== 'In progress') ev.push({ t: a.decided + 'T15:00', actor: portal ? src : 'Rakesh Iyer', title: `Decision recorded: ${a.status}`, sub: `Status: In progress → ${a.status}`, tone: a.status === 'Approved' ? 'ok' : 'bad' });
      if (cert) ev.push({ t: cert.from + 'T15:30', actor: cert.issuedIn === 'DQI' ? 'System' : src, title: `Certificate ${cert.no} issued`, sub: `Valid ${App.fd(cert.from)} – ${App.fd(cert.to)}` });
      DB.audit.filter(x => x.ref === a.id || String(x.ref).startsWith(a.id + ' ·')).forEach(x => ev.push({ t: x.t, actor: x.user, title: x.action, sub: `${x.module}${x.old !== '—' || x.new !== '—' ? ` · Before: ${x.old} → After: ${x.new}` : ''}`, tone: /export|sensitive/i.test(x.module) ? 'info' : 'neutral' }));
      ev.sort((x, y) => (x.t < y.t ? 1 : -1));
      return sec('Audit trail', `${ev.length} entries · every change with before / after values, plus sensitive reads · entries cannot be changed or deleted`, UI.timeline(ev.map(x => Object.assign({}, x, { title: esc(x.title), sub: esc(x.sub || '') }))), 'history');
    }
  };
  const lbl = Object.fromEntries(DB.PROFILE_SECTIONS.application);
  return `${UI.ph({ eyebrow: `Application record ${UI.uc(1)}`, title: `<span class="mono">${esc(a.id)}</span>`, sub: `${App.fv('entity', e.name)} · ${esc(a.board)} · ${esc(sname(a.scheme))}`,
      actions: noteMark('app:' + a.id, a.id) + UI.btn('Entity 360', { sm: true, icon: 'building', go: H('entity/' + e.id) }) + expBtn('app.rec', () => ({ name: a.id, rows: [a], cols: APP_COLS })) })}
    ${drillCrumb([a.board, a.scheme, a.state, a.district], a.id)}
    <div class="ld-strip">${App.fvh('status', UI.chip(a.status), a.status)}${App.fvh('dates', `<span class="tag tone-info">${UI.i('route')}${esc(stg.name)} · ${esc(a.common)}</span>`, stg.name)}
      ${a.breach ? App.fvh('dates', `<span class="tag tone-bad">${UI.i('alert')}SLA breached · ${a.days} days in stage vs SLA ${a.sla} (+${overdue(a)} d)</span>`, 'SLA breached') : a.status === 'In progress' ? App.fvh('dates', `<span class="tag tone-ok">${UI.i('clock')}${a.days} of ${a.sla} days used</span>`, '') : ''}
      ${a.native ? UI.tag('Native DQI record', 'info', 'database') : UI.lock(`From ${a.board} portal · read-only — stage changes happen in the source portal (A-02)`)}</div>
    <div class="stack">
      ${UI.sys(`Layout from the Profile Designer: Application profile v${DB.profiles.application.version} · ${secs.length} sections for your role (${secs.map(x => lbl[x].split(' (')[0]).join(', ')}). Opening this record was recorded in the audit log.`, App.nowISO())}
      ${dlySum(a, mode)}
      ${secs.filter(x => S[x]).map(x => S[x]()).join('')}
    </div>`;
} });
/* ======================================================================
   #6 Entity 360 Journey
   ====================================================================== */
const openCert = no => { const sc = App.scope(), c = sc.certs.find(x => x.no === no); if (!c) return; const e = DB.entity(c.entity) || {};
  App.drawer({ title: esc(c.no), sub: 'Certificate', width: 520, body: `<div class="stack-14"><div class="row wrap">${App.fvh('status', UI.chip(c.status), c.status)}${UI.board(c.board)}${/portal/.test(c.issuedIn) ? UI.lock(c.issuedIn + ' · read-only') : UI.tag('Issued in DQI', 'info')}</div>
    ${UI.kv([['Certificate', UI.mono(c.no)], ['Entity', entA(e.id, App.fv('entity', e.name))], ['Scheme', esc(sname(c.scheme))], ['Scope', App.fv('scope', c.scope)], ['Valid from', App.fd(c.from)], ['Valid to', App.fd(c.to)], ['Location', `${esc(dName(c.district))}, ${esc(stName(c.state))}`], ['Application', c.app ? (canDrill() ? appA(c.app) : UI.mono(c.app)) : 'Migrated record (no DQI application)']])}</div>` }); };
App.act('ld.cert', el => openCert(el.dataset.id));
/* Read-only duplicate report for leadership (UC3): the steward decides in Match Review */
App.act('ld.dupReport', el => {
  const q = DB.matchQueue.find(x => x.id === el.dataset.id); if (!q) return;
  const at = q.attrs || {}, res = k => { const v = at[k]; return v == null ? '' : v >= .97 ? ['Match', 'ok'] : v > 0 ? ['Similar · ' + Math.round(v * 100) + '%', 'warn'] : ['Missing on one side · left out', 'neutral']; };
  const F = [['Name', 'name', 'entity'], ['Address', 'addr', 'address'], ['PIN code', 'pin', 'address'], ['PAN', 'pan', 'ids'], ['GSTIN', 'gstin', 'ids'], ['CIN', 'cin', 'ids'], ['ABDM HFR ID', 'hfr', 'ids'], ['Board registration', 'srcId', '']];
  const cell = (v, g) => v ? (g ? App.fv(g, v) : esc(v)) : '<span class="faint">—</span>';
  const rows = F.map(([l, k, g]) => { const r = k === 'srcId' ? ['Different Boards', 'info'] : res(k); return `<tr><td><b>${l}</b></td><td>${cell(q.a[k], g)}</td><td>${cell(q.b[k], g)}</td><td>${r ? UI.chip(r[0], r[1]) : ''}</td></tr>`; }).join('');
  App.audit({ module: 'Dashboard access', action: 'Viewed duplicate report', ref: q.id });
  App.drawer({ title: 'Duplicate report · ' + q.id, sub: `Flagged by the matching run ${App.fdt(q.created)} · ${esc(q.status)}`, width: 720,
    body: `<div class="grid g3 mb">${UI.kv([['Match score', `<b style="font-size:20px">${q.score}</b> / 100`]], 1)}${UI.kv([['Record A', `${UI.board(q.a.board, { sm: true })} <span class="mono">${esc(q.a.entity)}</span>`]], 1)}${UI.kv([['Record B', `${UI.board(q.b.board, { sm: true })} <span class="mono">${esc(q.b.entity)}</span>`]], 1)}</div>
      <div class="tbl-wrap"><table class="tbl dense"><thead><tr><th>Attribute</th><th>${esc(q.a.board)} record</th><th>${esc(q.b.board)} record</th><th>Result</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="mt">${UI.callout('info', 'Why it was not merged automatically', `${esc(q.reason)}. The records come from different Boards and share no Board registration number, so the rules send the pair to the Data Steward.`)}</div>
      <p class="faint mt-8" style="font-size:12.5px">Read-only. The Data Steward decides: merge, same organisation at a different site, or reject. Every decision is recorded in the audit log.</p>` });
});
App.act('ld.crmAcct', el => { const e = DB.entity(el.dataset.id); if (!e) return;
  App.drawer({ title: esc(e.crm), sub: 'Zoho CRM account', width: 520, body: `<div class="stack-14"><div class="row">${UI.lock('From Zoho CRM · read-only')}</div>
    ${UI.kv([['CRM account', UI.mono(e.crm)], ['Linked DQI entity', `${App.fv('entity', e.name)}<div class="faint" style="font-size:12px">${UI.mono(e.id)}</div>`], ['Board', UI.board(e.board)], ['Region', esc(DB.region(e.state))], ['Stage', 'Converted'], ['Contact', App.fv('contact', e.contact.name)]])}
    ${UI.sys('Zoho CRM connector linked this CRM account to its DQI entity for the enquiry-to-accreditation funnel (System #2).', '2026-11-30T10:02')}</div>` }); });
const JK = [['all', 'All'], ['crm', 'CRM'], ['app', 'Applications'], ['asm', 'Assessments'], ['nc', 'NCs'], ['dec', 'Decisions'], ['cert', 'Certificates'], ['inv', 'Invoices'], ['tix', 'Tickets'], ['cmp', 'Complaints']];
const journey = (e, sc) => {
  const apps = sc.apps.filter(a => a.entity === e.id), ev = [], first = apps.map(a => a.received).sort()[0];
  if (e.crm) ev.push({ k: 'crm', d: DB.add(first || e.created, -45), icon: 'filter', tone: 'info', title: `CRM enquiry · Zoho account ${e.crm}`, sub: 'Pre-accreditation enquiry recorded in Zoho CRM', act: 'ld.crmAcct', id: e.id, board: e.board });
  apps.forEach(a => {
    ev.push({ k: 'app', d: a.received, icon: 'inbox', tone: 'info', title: `Application received · ${a.id}`, sub: `${sname(a.scheme)} · ${a.kind || 'Initial'} · ${a.native ? 'native DQI' : a.board + ' portal'}`, go: appGo(a), board: a.board });
    a.hist.forEach(h => { const s = DB.appStage(a, h.stage) || {}; if (s.common === 'Assessment' && h.out && !['ncc', 'cap'].includes(h.stage)) ev.push({ k: 'asm', d: h.out, icon: 'check', tone: 'ok', title: `${s.name} completed`, sub: `${a.id} · ${DB.days(h.in, h.out)} days`, go: appGo(a), board: a.board }); });
    if (sc.mode('nc') !== 'hide') { const n = sc.ncs.filter(x => x.app === a.id); if (n.length) ev.push({ k: 'nc', d: n[0].raised, icon: 'alert', tone: 'warn', title: `${n.length} non-conformit${n.length === 1 ? 'y' : 'ies'} raised`, sub: `${n.filter(x => x.status === 'Open').length} open · ${a.id}`, go: appGo(a), board: a.board }); }
    if (a.decided && a.status !== 'In progress') ev.push({ k: 'dec', d: a.decided, icon: a.status === 'Approved' ? 'checkc' : 'ban', tone: a.status === 'Approved' ? 'ok' : 'bad', title: `Decision: ${a.status}`, sub: a.id, go: appGo(a), board: a.board });
  });
  sc.certs.filter(c => c.entity === e.id).forEach(c => ev.push({ k: 'cert', d: c.from, icon: 'qr', tone: c.status === 'Active' ? 'ok' : 'neutral', title: `Certificate ${c.no} issued`, sub: `${sname(c.scheme)} · valid to ${App.fd(c.to)} · ${c.status}`, act: 'ld.cert', id: c.no, board: c.board }));
  sc.invoices.filter(i => i.entity === e.id).forEach(i => ev.push({ k: 'inv', d: i.date, icon: 'receipt', tone: 'neutral', title: `Invoice ${i.no}`, sub: `${i.kind} · ${App.fvt('fee', App.inr(i.amount)) || 'amount restricted'} · ${i.status}`, act: 'ld.inv', id: i.no, board: i.board }));
  sc.tickets.filter(t => t.entity === e.id).forEach(t => ev.push({ k: 'tix', d: t.opened, icon: 'headset', tone: t.breach && !t.closed ? 'bad' : 'info', title: `Q-Setu ticket ${t.id}`, sub: `${t.cat} · ${t.status}`, act: 'ld.ticket', id: t.id, board: t.board }));
  sc.complaints.filter(c => c.entity === e.id).forEach(c => ev.push({ k: 'cmp', d: c.received, icon: 'alert', tone: c.status === 'Closed' ? 'neutral' : 'warn', title: `${c.type} ${c.id}`, sub: `${c.app ? c.app + ' · ' : ''}${c.status}`, act: 'ld.cmp', id: c.id, board: c.board }));
  return ev.sort((x, y) => (x.d < y.d ? 1 : x.d > y.d ? -1 : 0));
};
const evRow = x => `<div class="ld-ev" ${x.go ? `data-go="${x.go}"` : x.act ? `data-act="${x.act}" data-id="${esc(x.id)}"` : ''} data-tip="${esc(x.title)}\nClick to open the underlying record"><time>${App.fd(x.d)}</time><span class="ld-evi tone-${x.tone}">${UI.i(x.icon)}</span><span><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></span>${UI.board(x.board, { sm: true })}</div>`;
App.act('ld.entClr', () => { ['ld.entB', 'ld.entS', 'ld.entT', 'ld.entM'].forEach(k => delete App.ui[k]); App.render(); });
App.act('ld.entBd', el => { App.ui[el.dataset.k] = el.dataset.b; App.render(); });
App.page('ld', 'entity', { title: 'Entity 360', ref: '#6', render([id]) {
  const sc = App.scope();
  if (!id) {
    const q = String(App.get('ld.entq', '')).trim().toLowerCase(), idsOk = sc.mode('ids') === 'show', nameOk = sc.mode('entity') !== 'hide';
    const nApps = {}; sc.apps.forEach(a => { nApps[a.entity] = (nApps[a.entity] || 0) + 1; });
    const nAct = {}; sc.certs.forEach(c => { if (c.status === 'Active') nAct[c.entity] = (nAct[c.entity] || 0) + 1; });
    let rows = sc.entities;
    if (q) rows = rows.filter(e => e.id.toLowerCase().includes(q) || (nameOk && e.name.toLowerCase().includes(q)) || (idsOk && [e.pan, e.gstin, e.cin, e.hfr, e.udyam, e.crm, e.qsetu].concat(Object.values(e.src)).some(v => v && String(v).toLowerCase().includes(q))));
    const fB = App.get('ld.entB', ''), fS = App.get('ld.entS', ''), fT = App.get('ld.entT', ''), fM = App.get('ld.entM', '');
    if (fB) rows = rows.filter(e => e.boards.includes(fB));
    if (fS) rows = rows.filter(e => e.state === fS);
    if (fT) rows = rows.filter(e => e.type === fT);
    if (fM) rows = rows.filter(e => e.boards.filter(b => sc.boards.includes(b)).length > 1);
    const entF = UI.select('ld.entB', [['', 'All Boards']].concat(sc.boards.map(b => [b, b]))) + UI.select('ld.entS', [['', 'All States']].concat([...new Set(sc.entities.map(e => e.state))].sort((a, b) => stName(a) < stName(b) ? -1 : 1).map(x => [x, stName(x)])))
      + UI.select('ld.entT', [['', 'All entity types']].concat([...new Set(sc.entities.map(e => e.type))].sort().map(x => [x, x]))) + UI.select('ld.entM', [['', 'Any number of Boards'], ['2', 'In 2 or more Boards']])
      + (fB || fS || fT || fM ? UI.btn('Clear', { sm: true, act: 'ld.entClr' }) : '');
    rows = rows.slice().sort((a, b) => (b.boards.length - a.boards.length) || ((nApps[b.id] || 0) - (nApps[a.id] || 0)));
    return `${UI.ph({ eyebrow: `Entity 360 ${UI.uc(1)} ${UI.uc(3)}`, title: 'Entity 360', sub: 'Follow one entity across every Board and system: golden record, reference IDs, source IDs and the full journey from CRM enquiry to certificates, invoices and tickets.' })}
      ${UI.toolbar(`<label class="search" style="flex:1;max-width:560px">${UI.i('search')}<input type="search" style="width:100%" placeholder="Search name, Unique Entity ID${idsOk ? ', PAN, GSTIN, HFR or Board registration no.' : ''}" data-bind="ld.entq" data-live value="${esc(App.get('ld.entq', ''))}"></label>${entF}`, `<span class="faint">${App.num(rows.length)} of ${App.num(sc.entities.length)} golden records in your access</span>`)}
      ${UI.card({ flush: true, body: UI.table({ cls: 'dense', rows, empty: 'No entity matches your search', rowGo: e => H('entity/' + e.id), cols: [
        { l: 'Unique Entity ID', r: e => UI.mono(e.id) }, { l: 'Entity', r: e => `<b>${App.fv('entity', e.name)}</b><small>${esc(e.type)}</small>` },
        { l: 'Boards', r: e => e.boards.filter(b => sc.boards.includes(b)).map(b => UI.board(b, { sm: true })).join(' ') }, { l: 'Location', r: e => `${esc(dName(e.district))}, ${esc(stAb(e.state))}` },
        { l: 'PAN', r: e => App.fv('ids', e.pan) }, { l: 'Applications', al: 'r', r: e => App.num(nApps[e.id] || 0) }, { l: 'Active certificates', al: 'r', r: e => App.num(nAct[e.id] || 0) }] }) })}`;
  }
  const e0 = DB.entity(id);
  if (e0 && e0.status === 'Merged' && e0.mergedInto) return UI.ph({ title: 'Entity 360' }) + UI.callout('info', `${esc(id)} was merged into ${esc(e0.mergedInto)}`, 'Opening the golden record… Unique Entity IDs are never reused or changed after a merge.', 'merge');
  const e = sc.entities.find(x => x.id === id);
  if (!e) return UI.ph({ title: 'Entity 360', back: H('entity') }) + outOfAccess(`Entity ${id}`, H('entity'));
  auditOpen('Opened Entity 360', e.id);
  const bdK = 'ld.entBd.' + e.id, bdAll = e.boards.filter(b => sc.boards.includes(b)), bd = bdAll.includes(App.get(bdK, '')) ? App.get(bdK, '') : '', inB = x => !bd || x.board === bd;
  const secs = DB.profileFor('entity', App.dataUser()), apps = sc.apps.filter(a => a.entity === e.id && inB(a)), certs = sc.certs.filter(c => c.entity === e.id && inB(c)), boards = bd ? [bd] : bdAll, bLbl = boards.join(' + ') || 'no Board in your access';
  const org = DB.org(e.org) || {}, merges = DB.mergeLog.filter(m => m.survivor === e.id && m.status === 'Merged' && m.merged.some(x => DB.entity(x)));
  const mq = DB.matchQueue.find(q => /pending/i.test(q.status) && (q.a.entity === e.id || q.b.entity === e.id) && ![q.a.entity, q.b.entity].some(x => (DB.entity(x) || {}).status === 'Merged'));
  const ev = journey(e, sc).filter(x => !bd || !x.board || x.board === bd), jk = App.get('ld.jr', 'all'), evs = ev.filter(x => jk === 'all' || x.k === jk);
  const S = {
    golden: () => UI.card({ title: 'Golden record', icon: 'building', body: UI.kv([['Unique Entity ID', `<span class="ld-id">${esc(e.id)}</span>`], ['Status', UI.chip(e.status)], ['Name', App.fv('entity', e.name)], ['Type', esc(e.type)],
      ['Address', App.fv('entity', e.addr)], ['PIN code', App.fv('entity', e.pin)], ['District / State', `${esc(dName(e.district))}, ${esc(stName(e.state))}`], ['Sector', esc((DB.sector(e.sector) || {}).name || '')],
      ['Organisation (legal entity)', `${App.fv('entity', org.name)}<div class="faint" style="font-size:12px">${UI.mono(org.id || '')}</div>`], ['In DQI since', App.fd(e.created)], ['Boards', boards.map(b => UI.board(b)).join(' ') || '—']], 2)
        + (secs.includes('contact') && e.contact ? `<div class="ld-contact"><div class="ld-contact-h">${UI.i('user')}Contact person</div>${UI.kv([['Name', App.fv('contact', e.contact.name)], ['Email', App.fv('contact', e.contact.email)], ['Mobile', App.fv('contact', e.contact.mobile)]], 3)}</div>` : '')
      + (merges.length ? `<div class="mt">${UI.sys(`Golden record holds ${merges.map(m => `${m.merged.join(', ')} (merged ${m.t ? App.fd(m.t) : 'today'} by ${esc(m.by)})`).join('; ')}. Applications and certificates of both Boards now sit under ${esc(e.id)}; Unique IDs are never reused.`, merges[0].t || App.nowISO())}</div>` : '') }),
    ids: () => UI.card({ title: 'Reference IDs', icon: 'key', sub: 'Stored and format-checked only (A-09)', body: UI.kv([['PAN', App.fv('ids', e.pan)], ['GSTIN', App.fv('ids', e.gstin)], ['CIN', App.fv('ids', e.cin)], ['Udyam', App.fv('ids', e.udyam)], ['ABDM HFR ID', App.fv('ids', e.hfr)]], 1) }),
    sources: () => UI.card({ title: 'Source system IDs', icon: 'database', sub: 'Read-only records linked to this golden record', body: Object.entries(e.src).filter(([b]) => sc.boards.includes(b)).map(([b, v]) => `<div class="ld-src">${UI.board(b, { sm: true })}<span class="ld-srct"><b>${App.fv('ids', v)}</b><small>${esc((DB.board(b) || {}).portal)}</small></span>${UI.lock('read-only')}</div>`).join('')
      + (e.crm ? `<div class="ld-src">${UI.i('filter')}<span class="ld-srct"><b>${App.fv('ids', e.crm)}</b><small>Zoho CRM account</small></span>${UI.lock('read-only')}</div>` : '') + (e.qsetu ? `<div class="ld-src">${UI.i('headset')}<span class="ld-srct"><b>${App.fv('ids', e.qsetu)}</b><small>Q-Setu contact</small></span>${UI.lock('read-only')}</div>` : '')
      + (e.mergedFrom || []).map(x => `<div class="ld-src">${UI.i('merge')}<span class="ld-srct"><b>${UI.mono(x)}</b><small>Merged source record (ID retired, never reused)</small></span></div>`).join('') }),
    complaints: () => { const cs = sc.complaints.filter(c => c.entity === e.id && inB(c)).sort((x, y) => x.received < y.received ? 1 : -1);
      return UI.card({ title: 'Complaints, appeals & grievances', icon: 'alert', flush: true, sub: `${cs.filter(c => c.status !== 'Closed').length} open · linked to this entity and to the application concerned`, body: UI.table({ cls: 'dense', rows: cs, empty: 'No complaints, appeals or grievances', rowAct: c => ({ act: 'ld.cmp', data: { id: c.id } }), cols: [
        { l: 'Reference', r: c => UI.mono(c.id) }, { l: 'Type', r: c => esc(c.type) }, { l: 'Board', r: c => UI.board(c.board, { sm: true }) },
        { l: 'Application', r: c => { const a = c.app && DB.app(c.app); return a ? (appGo(a) ? `<a class="link" href="${appGo(a)}" data-stop>${UI.mono(a.id)}</a>` : UI.mono(a.id)) : '<span class="faint">—</span>'; } },
        { l: 'Subject', r: c => esc(c.desc) }, { l: 'Received', r: c => App.fd(c.received), cls: 'nw' }, { l: 'Status', r: c => UI.chip(c.status, c.status === 'Closed' ? 'neutral' : c.status === 'Open' ? 'warn' : 'info') }] }) }); },
    contact: () => UI.card({ title: 'Contact person', icon: 'user', body: UI.kv([['Name', App.fv('contact', e.contact.name)], ['Email', App.fv('contact', e.contact.email)], ['Mobile', App.fv('contact', e.contact.mobile)]], 1) }),
    journey: () => UI.card({ title: 'Journey timeline', icon: 'route', sub: `CRM enquiry → applications (${bLbl}) → assessments → NCs → decisions → certificates → invoices → tickets · select an event to open its record`,
      actions: expBtn('ent.jr', () => ({ name: `Entity 360 journey · ${e.id}`, rows: ev, cols: [{ l: 'Date', k: 'd' }, { l: 'Board', k: 'board' }, { l: 'Event', k: 'title' }, { l: 'Detail', k: 'sub' }] })),
      body: UI.seg('ld.jr', JK.map(([k, l]) => [k, l, k === 'all' ? ev.length : ev.filter(x => x.k === k).length]).filter(x => x[0] === 'all' || x[2]), 'all') + `<div class="mt">${evs.length ? evs.map(evRow).join('') : UI.empty('route', 'No events')}</div>` }),
    apps: () => UI.card({ title: `Applications (${bLbl})`, icon: 'filetext', flush: true, sub: `${apps.length} application${apps.length === 1 ? '' : 's'} across ${new Set(apps.map(a => a.board)).size} Board${new Set(apps.map(a => a.board)).size === 1 ? '' : 's'}`, body: appTable(apps.slice().sort((x, y) => (y.received > x.received ? 1 : -1))) }),
    certs: () => UI.card({ title: 'Certificates', icon: 'qr', flush: true, sub: `${certs.filter(c => c.status === 'Active').length} active`, body: UI.table({ cls: 'dense', rows: certs, empty: 'No certificates', rowAct: c => ({ act: 'ld.cert', data: { id: c.no } }), cols: [
      { l: 'Certificate', r: c => UI.mono(c.no) }, { l: 'Board', r: c => UI.board(c.board, { sm: true }) }, { l: 'Scheme', r: c => esc(sname(c.scheme)) }, { l: 'Scope', r: c => App.fv('scope', c.scope) },
      { l: 'Valid', r: c => `${App.fd(c.from)} – ${App.fd(c.to)}`, cls: 'nw' }, { l: 'Status', r: c => App.fvh('status', UI.chip(c.status), c.status) }, { l: 'Issued in', r: c => esc(c.issuedIn) }] }) })
  };
  const small = ['golden', 'ids', 'sources', 'contact'], out = []; let buf = [];
  const flush = () => { if (!buf.length) return; const g = buf.includes('golden') ? (buf.length === 1 ? 'grid' : buf.length === 2 ? 'g-21' : 'g-21') : buf.length === 1 ? 'grid' : 'g2';
    if (buf.includes('golden') && buf.length > 2) { const rest = buf.filter(x => x !== 'golden'); out.push(`<div class="ld-grid g-21">${S.golden()}<div class="stack">${rest.map(x => S[x]()).join('')}</div></div>`); }
    else out.push(`<div class="ld-grid ${g}">${buf.map(x => S[x]()).join('')}</div>`); buf = []; };
  secs.forEach(x => { if (!S[x] || (x === 'contact' && secs.includes('golden'))) return; if (small.includes(x)) buf.push(x); else { flush(); out.push(`<div class="mb">${S[x]()}</div>`); } }); flush();
  return `${UI.ph({ eyebrow: `Entity 360 ${UI.uc(1)} ${UI.uc(3)}`, title: App.fv('entity', e.name), sub: `Unique Entity ID <b class="mono">${esc(e.id)}</b> · ${esc(e.type)} · ${esc(dName(e.district))}, ${esc(stName(e.state))}`, back: H('entity'),
      actions: boards.map(b => UI.board(b)).join(' ') })}
    ${mq ? `<div class="mb ld-dup">${UI.callout('warn', `Possible duplicate flagged by the system · ${esc(mq.id)} (score ${mq.score})`, `${esc(mq.reason)}. Pending Data Steward review — once merged, both Boards’ applications appear on one golden record here.`, 'copy')}${UI.btn('View duplicate report', { icon: 'filetext', act: 'ld.dupReport', data: { id: mq.id } })}</div>` : ''}
    ${bdAll.length > 1 ? `<div class="toolbar ld-entbd"><div class="tb-l"><div class="seg" role="group">${[['', 'All Boards']].concat(bdAll.map(b => [b, b])).map(([b, l]) => `<button class="${bd === b ? 'on' : ''}" data-act="ld.entBd" data-k="${bdK}" data-b="${b}">${l}</button>`).join('')}</div><span class="faint">Filters applications, certificates, complaints and the journey</span></div></div>` : ''}
    ${out.join('')}`;
}, mount(root, [id]) { const e = id && DB.entity(id); if (e && e.status === 'Merged' && e.mergedInto) setTimeout(() => { App.toast('Showing the golden record', 'info', `${id} was merged into ${e.mergedInto}`); App.go(H('entity/' + e.mergedInto)); }, 60); } });

/* ======================================================================
   #7 GIS Map View (+ System #5 Bharat Maps / geo-coding)
   ====================================================================== */
App.act('ld.mapPick', el => { App.ui['ld.mapSel'] = { state: el.dataset.state, district: el.dataset.district || '' }; App.render(); });
App.act('ld.mapClear', () => { delete App.ui['ld.mapSel']; App.render(); });
App.act('ld.mapZoom', el => { App.ui[FX + '.state'] = el.dataset.state; delete App.ui[FX + '.district']; App.render(); });
/* ---------- GIS problem index: one score per State from four signals, each scaled 0–100 against the worst State in view ---------- */
const PI_MIN = 10;   /* States with fewer applications in view are not scored (too few to compare) */
const probIdx = (sc, f) => {
  const d = fd(sc, f), feeOn = sc.mode('fee') !== 'hide', ev = dlyIn(d.apps, f);
  const cmp = sc.complaints.filter(c => c.status !== 'Closed' && (!f.board || c.board === f.board));
  const rows = DB.states.filter(x => sc.rule.states === '*' || sc.rule.states.includes(x.code)).map(x => {
    const apps = d.apps.filter(a => a.state === x.code), pend = apps.filter(a => a.status === 'In progress');
    const late = pend.filter(a => a.breach).length, dd = ev.filter(e => e.a.state === x.code).reduce((t, e) => t + e.days, 0);
    const cm = cmp.filter(c => c.state === x.code).length + d.tickets.filter(t => t.state === x.code && t.status !== 'Closed' && t.breach).length;
    const out = d.invoices.filter(i => i.state === x.code && i.status === 'Outstanding'), o90 = out.filter(i => DB.days(i.due) > 90);
    const sum = rs => rs.reduce((t, i) => t + i.amount, 0);
    return { s: x, n: apps.length, pend: pend.length, late, dd, cm, o90: sum(o90), out: sum(out),
      raw: { sla: pct(late, pend.length), dly: apps.length ? dd / apps.length : 0, cmp: apps.length ? cm / apps.length * 100 : 0, fee: pct(sum(o90), sum(out)) } }; });
  const ok = rows.filter(r => r.n >= PI_MIN), keys = ['sla', 'dly', 'cmp'].concat(feeOn ? ['fee'] : []);
  const mx = Object.fromEntries(keys.map(k => [k, Math.max(1e-9, ...ok.map(r => r.raw[k]))]));
  ok.forEach(r => { r.c = Object.fromEntries(keys.map(k => [k, r.raw[k] / mx[k] * 100])); r.idx = Math.round(keys.reduce((t, k) => t + r.c[k], 0) / keys.length); });
  return { rows, ok: ok.sort((a, b) => b.idx - a.idx), keys, feeOn };
};
const PI_L = { sla: ['Pending past SLA', r => Math.round(r.raw.sla) + '%', r => `${r.late} of ${r.pend} pending`],
  dly: ['Assessment delay', r => r.raw.dly.toFixed(1) + ' d / app', r => `${App.num(r.dd)} delay days`],
  cmp: ['Complaints & late tickets', r => r.raw.cmp.toFixed(1) + ' / 100 apps', r => `${r.cm} open`],
  fee: ['Fees overdue > 90 days', r => Math.round(r.raw.fee) + '%', r => `${App.compactINR(r.o90)} of ${App.compactINR(r.out)} unpaid`] };
const piTone = v => v >= 60 ? 'bad' : v >= 35 ? 'warn' : 'ok';
App.act('ld.piGo', el => { const sc = App.scope(), f = Object.assign({}, Dash.F(FX), { state: el.dataset.state }), d = fd(sc, f), k = el.dataset.k, nm = stName(el.dataset.state);
  if (k === 'sla') appsDrawer(`${nm} · pending past SLA`, 'Applications past the SLA of their current stage', d.apps.filter(a => a.status === 'In progress' && a.breach));
  else if (k === 'dly') dlyDrawer(`${nm} · assessment delays`, 'Days over assessment SLA, by responsible party', dlyIn(d.apps, f));
  else if (k === 'fee') invDrawer(`${nm} · fees overdue > 90 days`, 'Unpaid invoices more than 90 days past due', d.invoices.filter(i => i.status === 'Outstanding' && DB.days(i.due) > 90));
  else { App.ui['ld.mapSel'] = null; App.go(H('complaints')); } });
const piSide = (P, sel) => {
  const r = sel && P.rows.find(x => x.s.code === sel.state);
  if (r) return `<div class="ld-side stack-14"><div class="between"><div><h3>${esc(r.s.name)}</h3><p class="sub">Problem index · ${r.idx != null ? `rank ${P.ok.indexOf(r) + 1} of ${P.ok.length}` : 'not scored'}</p></div>${UI.btn('', { kind: 'subtle', sm: true, icon: 'x', act: 'ld.mapClear' })}</div>
    ${r.idx == null ? UI.callout('info', 'Too few applications to score', `${r.n} applications in view · a State needs at least ${PI_MIN}.`) : `<div class="ld-pi-score tone-${piTone(r.idx)}"><b>${r.idx}</b><small>out of 100 · higher = more problems</small></div>
    <div class="ld-pi">${P.keys.map(k => `<button data-act="ld.piGo" data-k="${k}" data-state="${r.s.code}" data-tip="Click for the list"><span><b>${PI_L[k][0]}</b><small>${PI_L[k][1](r)} · ${PI_L[k][2](r)}</small></span>${bar(r.c[k], 100, r.c[k] >= 60 ? '#B5473A' : r.c[k] >= 35 ? '#C8902E' : '#5B84C4')}</button>`).join('')}</div>`}
    <p class="faint" style="font-size:12px">Each signal is scaled 0–100 against the worst State in view; the index is their average.</p></div>`;
  return `<div class="ld-side stack-14"><div><h3>Problem index</h3><p class="sub">${P.keys.map(k => PI_L[k][0]).join(' · ')} · select a State for its breakdown</p></div>
    <div class="sec-t">Most problems</div>${hbars(P.ok.slice(0, 10).map(r => ({ l: r.s.name, v: r.idx, color: r.idx >= 60 ? '#B5473A' : r.idx >= 35 ? '#C8902E' : '#5B84C4', data: { state: r.s.code } })), { act: 'ld.mapPick', max: 100 })}
    ${P.rows.some(r => r.n && r.n < PI_MIN) ? `<p class="faint" style="font-size:12px">Not scored (under ${PI_MIN} applications): ${P.rows.filter(r => r.n && r.n < PI_MIN).map(r => esc(r.s.name)).join(', ')}</p>` : ''}</div>`;
};

App.page('ld', 'map', { title: 'GIS Map View', ref: '#7', render() {
  const sc = App.scope(), f = Dash.F(FX), mode = App.get('ld.mapMode', 'points'), sel = App.get('ld.mapSel', null);
  const d = fd(sc, f), act = d.certs.filter(c => c.status === 'Active'), ppl = DB.people.filter(p => sc.boards.some(b => p.boards.includes(b)) && (!f.board || p.boards.includes(f.board)));
  let side; const P = mode === 'problem' ? probIdx(sc, f) : null;
  if (P) side = piSide(P, sel);
  else if (sel && sel.state) {
    const fa = Object.assign({}, f, { state: sel.state, district: sel.district || '' }), da = fd(sc, fa), ac = da.certs.filter(c => c.status === 'Active');
    const ents = [...new Set(ac.map(c => c.entity))].map(DB.entity).filter(Boolean), byB = {}; ac.forEach(c => { byB[c.board] = byB[c.board] || new Set(); byB[c.board].add(c.entity); });
    const asr = ppl.filter(p => p.state === sel.state);
    side = `<div class="ld-side stack-14"><div class="between"><div><h3>${esc(sel.district ? dName(sel.district) : stName(sel.state))}</h3><p class="sub">${sel.district ? esc(stName(sel.state)) + ' · LGD ' + sel.district : 'State · LGD ' + sel.state}</p></div>${UI.btn('', { kind: 'subtle', sm: true, icon: 'x', act: 'ld.mapClear', tip: 'Clear selection' })}</div>
      <div class="row wrap">${UI.mini('Entities', App.num(ents.length))}${UI.mini('Pending apps', App.num(da.apps.filter(a => a.status === 'In progress').length))}${UI.mini('Assessors in State', App.num(asr.length))}</div>
      ${Object.keys(byB).length ? hbars(Object.entries(byB).map(([b, s]) => ({ l: b, v: s.size, color: DB.BOARD_COLORS[b] })).sort((a, b) => b.v - a.v)) : ''}
      ${!f.state || f.state !== sel.state ? `<div>${UI.btn('Zoom to ' + esc(stName(sel.state)), { sm: true, icon: 'search', act: 'ld.mapZoom', data: { state: sel.state } })}</div>` : ''}
      <div class="sec-t">Accredited entities · open Entity 360</div>
      ${ents.length ? UI.lazyList(ents, e => `<a href="${H('entity/' + e.id)}">${UI.bdot(e.board)}<span>${App.fv('entity', e.name)}</span><small class="faint">${esc(dName(e.district))}</small></a>`, 'ld-elist', 340) : '<div class="ld-elist"><p class="faint">No accredited entity here for these filters.</p></div>'}</div>`;
  } else {
    const byD = {}; act.forEach(c => { byD[c.district] = byD[c.district] || new Set(); byD[c.district].add(c.entity); });
    const top = Object.entries(byD).map(([k, s]) => [k, s.size]).sort((a, b) => b[1] - a[1]).slice(0, 8);
    side = `<div class="ld-side stack-14"><div><h3>${esc(f.state ? stName(f.state) : 'India')}</h3><p class="sub">Select a district or State on the map for its counts and entity list</p></div>
      <div class="row wrap">${UI.mini('Accredited entities', App.num(new Set(act.map(c => c.entity)).size))}${UI.mini('Active certificates', App.num(act.length))}${UI.mini('Assessors', App.num(ppl.length))}</div>
      <div class="sec-t">Top districts</div>${hbars(top.map(([k, v]) => ({ l: dName(k) + ', ' + stAb((DB.district(k) || {}).state), v, data: { state: (DB.district(k) || {}).state, district: k } })), { act: 'ld.mapPick' })}</div>`;
  }
  return `${UI.ph({ eyebrow: `${App.lbl('Regulator Dashboard')} ${UI.uc(1)}`, title: 'GIS Map View', sub: 'Accredited entities and assessor coverage on the map, by Board and scheme. Select a district or State for counts and the entity profile.' })}
    <div class="ld-band">${scopeTag(sc)}${UI.sys(`Geo-coding: ${App.num(sc.entities.length)} entity addresses mapped to LGD districts and ${App.num(ppl.length)} assessors plotted (System #5). Base layer: Bharat Maps in production.`, DB.asOf())}</div>
    ${Dash.filterBar(FX, ['board', 'scheme', 'state'])}
    <div class="ld-grid g-21">
      ${UI.card({ title: { points: 'Entity points (clustered by district)', shade: 'State shading by count', assessors: 'Assessor coverage layer', problem: 'Problem index by State' }[mode], icon: 'map', sub: f.state ? `Zoomed to ${esc(stName(f.state))}` : 'All India',
        actions: UI.seg('ld.mapMode', [['points', 'Entities'], ['shade', 'State shading'], ['assessors', 'Assessor coverage'], ['problem', 'Problem index']], 'points'),
        body: P ? Viz.map({ mode: 'custom', sc, f: {}, h: 600, act: 'ld.mapPick', sel: sel ? sel.state : '', vals: Object.fromEntries(P.ok.map(r => [r.s.code, r.idx])),
          fill: v => `color-mix(in srgb, ${v >= 60 ? '#B5473A' : v >= 35 ? '#C8902E' : '#5B84C4'} ${Math.round(25 + v * .65)}%, #F4F6F9)`,
          tip: (x, v) => { const r = P.rows.find(y => y.s.code === x.code); return v == null ? `${x.name}
${r && r.n ? r.n + ' applications · too few to score' : 'No applications in view'}` : `${x.name} · problem index ${v}
${P.keys.map(k => PI_L[k][0] + ': ' + PI_L[k][1](r)).join('\n')}
Click for the breakdown`; },
          legendH: '<span><i style="background:#5B84C4"></i>Low (under 35)</span><span><i style="background:#C8902E"></i>Medium</span><span><i style="background:#B5473A"></i>High (60+)</span><span><i style="background:#E4EAF3"></i>Not scored</span>' })
          : Viz.map({ mode, sc, f, act: 'ld.mapPick', sel: sel ? (mode === 'points' ? sel.district : sel.state) : '', h: 600 }) })}
      ${UI.card({ body: side })}
    </div>`;
} });

/* ======================================================================
   #8 Flags & Alerts (+ System #12 Pattern detection, A-13)
   ====================================================================== */
App.act('ld.flagPick', el => App.set('ld.flagSel', +el.dataset.i));
const flagCols = { ncs: [{ l: 'NC', r: n => UI.mono(n.id) }, { l: 'Application', r: n => canDrill() ? appA(n.app) : UI.mono(n.app) }, { l: 'Scheme', r: n => UI.board(n.board, { sm: true }) + `<small>${esc(sname(n.scheme))}</small>` }, { l: 'Clause', r: n => App.fv('nc', n.clause) }, { l: 'Grade', r: n => App.fvh('nc', UI.chip(n.grade, gradeTone(n.grade)), n.grade) }, { l: 'Raised', r: n => App.fd(n.raised), cls: 'nw' }, { l: 'Status', r: n => UI.chip(n.status, n.status === 'Open' ? 'warn' : 'ok') }],
  pair: [{ l: 'Assessor', r: p => App.fv('assessor', (DB.person(p.assessor) || {}).name) }, { l: 'Entity', r: p => entA(p.entity, App.fv('entity', eName(p.entity))) }, { l: 'Board', r: p => UI.board(p.board, { sm: true }) }, { l: 'Visits (36 months)', r: p => p.visits.map(v => `<span class="pill">${App.fd(v)}</span>`).join(' ') }, { l: 'Count', al: 'r', r: p => `<b>${p.visits.length}</b>` }],
  certs: [{ l: 'Certificate', r: c => UI.mono(c.no) }, { l: 'Entity', r: c => entA(c.entity, App.fv('entity', eName(c.entity))) }, { l: 'Board · scheme', r: c => UI.board(c.board, { sm: true }) + `<small>${esc(sname(c.scheme))}</small>` }, { l: 'State', r: c => esc(stName(c.state)) }, { l: 'Valid to', r: c => App.fd(c.to), cls: 'nw' }, { l: 'Days left', al: 'r', r: c => `<b>${DB.days(T, c.to)}</b>` }] };
App.page('ld', 'flags', { title: 'Flags & Alerts', ref: '#8', render() {
  const sc = App.scope(), f = Dash.F(FX), fl = flagsC(sc, f); let i = +App.get('ld.flagSel', 0); if (!fl[i]) i = 0; const x = fl[i];
  let body = '';
  if (x) { const rows = x.kind === 'certs' ? x.rows.slice().sort((a, b) => (a.to > b.to ? 1 : -1)) : x.rows;
    EXP.flag = () => ({ name: x.title, rows, cols: x.kind === 'apps' ? APP_COLS : x.kind === 'ncs' ? [{ k: 'id', l: 'NC' }, { k: 'app', l: 'Application' }, { k: 'board', l: 'Board' }, { k: 'scheme', l: 'Scheme' }, { k: 'clause', l: 'Clause', g: 'nc' }, { k: 'grade', l: 'Grade', g: 'nc' }, { k: 'raised', l: 'Raised' }, { k: 'status', l: 'Status' }]
      : x.kind === 'pair' ? [{ l: 'Assessor', g: 'assessor', v: p => (DB.person(p.assessor) || {}).name }, { l: 'Entity', g: 'entity', v: p => eName(p.entity) }, { k: 'board', l: 'Board' }, { l: 'Visits', v: p => p.visits.join(' ') }] : [{ k: 'no', l: 'Certificate' }, { l: 'Entity', g: 'entity', v: c => eName(c.entity) }, { k: 'board', l: 'Board' }, { l: 'Scheme', v: c => sname(c.scheme) }, { l: 'State', v: c => stName(c.state) }, { k: 'to', l: 'Valid to' }] });
    const tbl = x.kind === 'apps' ? (canDrill() ? appTable(rows) : `<div style="padding:0 20px 16px">${noDrill()}</div>`) : UI.table({ cls: 'dense', rows, cols: flagCols[x.kind], rowAct: x.kind === 'certs' ? c => ({ act: 'ld.cert', data: { id: c.no } }) : null, rowGo: x.kind === 'ncs' && canDrill() ? n => H('app/' + n.app) : null });
    body = UI.card({ title: esc(x.title), icon: x.icon, flush: true, sub: `${esc(x.type)} · ${App.num(rows.length)} record${rows.length === 1 ? '' : 's'} behind this flag`, actions: noteMark('flag:' + x.type + ':' + x.title.split(' · ').slice(1).join(' · '), x.title) + expBtn('flag'),
      body: `<div style="padding:0 20px 14px">${UI.callout(x.tone, 'Why this flag was raised', esc(x.reason), x.icon)}</div>` + tbl });
  }
  return `${UI.ph({ eyebrow: `${App.lbl('Regulator Dashboard')} ${UI.uc(1)}`, title: 'Flags & Alerts', sub: 'On-screen flags that need attention: SLA breaches, spikes in non-conformities, repeated assessor–entity pairings and accreditations expiring in 30 / 60 / 90 days.' })}
    <div class="ld-band">${scopeTag(sc)}${UI.sys(`Pattern detection ran on today’s data and raised ${fl.length} flag${fl.length === 1 ? '' : 's'} with the reason and the records behind each (System #11, #12).`, '2026-11-30T06:00')}</div>
    ${Dash.filterBar(FX, ['board', 'scheme', 'sector', 'state', 'district'])}
    <div class="ld-grid g-12">
      <div class="stack-14">${UI.card({ title: 'Flags', icon: 'flag', sub: `${fl.length} raised · select one`, body: fl.length ? `<div class="ld-flags">${fl.map((y, j) => flagRow(y, j, j === i)).join('')}</div>` : UI.empty('flag', 'No flags for these filters') })}
        ${UI.callout('info', 'Thresholds are configurable (A-13)', 'NC spike: a clause’s NCs in a month above 1.5× its 6-month average for that Board / scheme. Repeated pairing: the same assessor on the same entity 3 or more times in 36 months. Expiry alerts at 90, 60 and 30 days.', 'sliders')}</div>
      <div>${body || UI.card({ body: UI.empty('checkc', 'Nothing needs attention', 'No flags for the selected filters.') })}</div>
    </div>`;
} });

/* ======================================================================
   #9 Insight Highlights (Go-Live; A-14 rule- and statistics-based)
   ====================================================================== */
const insights = sc => {
  const out = [], D0 = DB.add(T, -30);
  /* 1 · pending applications: biggest month-over-month change by scheme × State, else by scheme */
  const grp = {}; sc.apps.forEach(a => { (grp[a.scheme + '|' + a.state] = grp[a.scheme + '|' + a.state] || []).push(a); (grp[a.scheme + '|'] = grp[a.scheme + '|'] || []).push(a); });
  const ch = Object.entries(grp).map(([k, r]) => ({ k, now: r.filter(a => pendingAt(a, T) && a.status === 'In progress').length, prev: r.filter(a => pendingAt(a, D0)).length })).filter(x => x.prev >= 4 && x.now !== x.prev).map(x => Object.assign(x, { c: (x.now - x.prev) / x.prev, st: x.k.split('|')[1] ? 1 : 0 }))
    .sort((a, b) => (b.st - a.st) || Math.abs(b.c) - Math.abs(a.c));
  const best = ch.filter(x => x.st && x.now >= 6)[0] || ch.filter(x => !x.st).sort((a, b) => Math.abs(b.c) - Math.abs(a.c))[0];
  if (best) { const [s, stc] = best.k.split('|'), sch = DB.scheme(s); out.push({ icon: best.c > 0 ? 'chart' : 'chart', tone: best.c > 0 ? 'warn' : 'ok', text: `Pending ${sch.board} ${sch.name} applications${stc ? ' in ' + stName(stc) : ''} ${best.c > 0 ? 'rose' : 'fell'} ${Math.abs(Math.round(best.c * 100))}% in the last 30 days (${best.prev} → ${best.now}).`, basis: 'In-progress applications today vs 30 days ago, largest change among scheme × State groups', f: { board: sch.board, scheme: s, state: stc || '' }, to: 'pipeline' }); }
  /* 2 · turnaround change by Board: last 90 days vs previous 90 */
  const tat = sc.boards.map(b => { const r = sc.apps.filter(a => a.board === b && a.tat != null && a.status !== 'Withdrawn'), c = r.filter(a => a.decided > DB.add(T, -90)), p = r.filter(a => a.decided <= DB.add(T, -90) && a.decided > DB.add(T, -180));
    return { b, c: avg(c.map(a => a.tat)), p: avg(p.map(a => a.tat)), n: c.length }; }).filter(x => x.c && x.p && x.n >= 8).sort((a, b) => Math.abs(b.c - b.p) / b.p - Math.abs(a.c - a.p) / a.p)[0];
  if (tat) out.push({ icon: 'timer', tone: tat.c <= tat.p ? 'ok' : 'warn', text: `Average turnaround at ${tat.b} ${tat.c <= tat.p ? 'improved' : 'slowed'} from ${tat.p} to ${tat.c} days over the last quarter (${tat.c <= tat.p ? '−' : '+'}${Math.abs(Math.round((tat.c - tat.p) / tat.p * 100))}%).`, basis: 'Mean days from receipt to decision, decided in the last 90 days vs the 90 days before', f: { board: tat.b, period: 'q' }, to: 'overview' });
  /* 3 · NC spike */
  const sp = flagsC(sc, {}).find(x => x.type === 'NC spike');
  if (sp) out.push({ icon: 'alert', tone: 'warn', text: sp.title.replace('NC spike · ', 'Non-conformities on ') + ` are running at ${(sp.reason.match(/\(([\d.]+)×/) || [])[1] || '1.5+'}× their usual share in Oct–Nov.`, basis: 'Clause share of a scheme’s NCs in the last 2 months vs the previous 6 (threshold 1.5×, A-13)', f: { board: sp.rows[0] && sp.rows[0].board }, to: 'flags' });
  /* 4 · where SLA breaches concentrate */
  const br = sc.apps.filter(a => a.breach), g = {}; br.forEach(a => { const k = a.board + '|' + a.stage; g[k] = (g[k] || 0) + 1; });
  const top = Object.entries(g).sort((a, b) => b[1] - a[1])[0];
  if (top && br.length) { const [b, s] = top[0].split('|'); out.push({ icon: 'clock', tone: 'bad', text: `${Math.round(top[1] / br.length * 100)}% of all SLA breaches (${top[1]} of ${br.length}) sit in ${b}’s “${(DB.stageOf(b, s) || {}).name}” stage.`, basis: 'Applications past the SLA of their current stage, grouped by Board stage', f: { board: b }, to: 'ageing' }); }
  /* 5 · expiring accreditations */
  const ex = sc.certs.filter(c => c.status === 'Active' && DB.days(T, c.to) >= 0 && DB.days(T, c.to) <= 90);
  if (ex.length) { const bs = {}; ex.forEach(c => { bs[c.state] = (bs[c.state] || 0) + 1; }); const t = Object.entries(bs).sort((a, b) => b[1] - a[1])[0];
    out.push({ icon: 'calendar', tone: 'info', text: `${ex.length} accreditations expire in the next 90 days; ${stName(t[0])} has the most (${t[1]}).`, basis: 'Active certificates with validity ending within 90 days', f: { state: t[0] }, to: 'flags' }); }
  /* 6 · receipts year on year */
  const fy = sc.apps.filter(a => a.received >= '2026-04-01').length, ly = sc.apps.filter(a => a.received >= '2025-04-01' && a.received <= '2025-11-30').length;
  if (ly >= 10) out.push({ icon: 'inbox', tone: fy >= ly ? 'ok' : 'warn', text: `Applications received this financial year are ${fy >= ly ? 'up' : 'down'} ${Math.abs(Math.round((fy - ly) / ly * 100))}% on the same period last year (${App.num(fy)} vs ${App.num(ly)}).`, basis: 'Applications received 1 Apr – 30 Nov, this year vs last year', f: { period: 'fy' }, to: 'overview' });
  return out.slice(0, 6);
};
App.act('ld.insGo', el => { const x = insights(App.scope())[+el.dataset.i]; if (!x) return;
  ['board', 'scheme', 'sector', 'state', 'district', 'period'].forEach(k => delete App.ui[FX + '.' + k]); Object.entries(x.f).forEach(([k, v]) => { if (v) App.ui[FX + '.' + k] = v; });
  App.audit({ module: 'Dashboard access', action: 'Opened insight', ref: x.text.slice(0, 80) }); App.go(H(x.to)); });
App.page('ld', 'insights', { title: 'Insight Highlights', ref: '#9', render() {
  const sc = App.scope(), ins = insights(sc);
  return `${UI.ph({ eyebrow: `${App.lbl('Regulator Dashboard')} ${UI.golive()}`, title: 'Insight Highlights', sub: 'Short, plain-language observations generated from the data you can access. Select one to open the filtered dashboard behind it.' })}
    <div class="ld-band">${scopeTag(sc)}${UI.sys(`Insights regenerated after the latest data refresh · ${ins.length} observations from ${App.num(sc.apps.length)} applications in your access.`, DB.asOf())}</div>
    <div class="stack-14">${ins.length ? ins.map((x, i) => `<section class="card ld-ins"><span class="ld-insi tone-${x.tone}">${UI.i(x.icon)}</span><div><b>${esc(x.text)}</b><small>How it was calculated: ${esc(x.basis)}</small></div>${UI.btn('View the data', { kind: 'ghost', sm: true, icon: 'ar', iconRight: true, act: 'ld.insGo', data: { i } })}</section>`).join('') : UI.card({ body: UI.empty('bot', 'Not enough data for insights', 'Insights need at least a few months of records in your access.') })}</div>
    <div class="mt">${UI.callout('info', 'How insights are produced (A-14)', 'Insights are rule- and statistics-based observations generated inside the QCI platform (period-over-period changes, thresholds and concentrations). QCI data is not used to train any external AI model.', 'shield')}</div>`;
} });
/* ======================================================================
   #10 Board Dashboard
   ====================================================================== */
const boardF = sc => { const bs = sc.boards; let b = App.get('ld.bTab', bs[0]); if (!bs.includes(b)) b = bs[0]; return { board: b, scheme: App.get('ld.bSch.' + b, ''), state: '', district: '', sector: '', period: App.get('ld.bPer', 'fy') }; };
App.act('ld.bSch', el => App.set('ld.bSch.' + el.dataset.b, el.dataset.s));
App.act('ld.bStage', el => { const sc = App.scope(), f = boardF(sc), s = DB.stageOf(f.board, el.dataset.s) || {};
  appsDrawer(`${f.board} · ${s.name}`, `In-progress applications at this Board stage${f.scheme ? ' · ' + esc(sname(f.scheme)) : ''}`, fd(sc, f).apps.filter(a => a.status === 'In progress' && a.stage === el.dataset.s)); });
App.page('ld', 'boards', { title: 'Board Dashboard', ref: '#10', render() {
  const sc = App.scope(), f = boardF(sc), b = f.board;
  if (!b) return UI.ph({ title: 'Board Dashboard' }) + outOfAccess('Every Board');
  const M = metrics(sc, f), d = M.d, ts = DB.structure(b), col = DB.BOARD_COLORS[b];
  const exp = d.certs.filter(c => c.status === 'Active' && DB.days(T, c.to) >= 0 && DB.days(T, c.to) <= 90).sort((x, y) => (x.to > y.to ? 1 : -1));
  const stRows = ts.stages.map(s => { const now = M.pendRows.filter(a => a.stage === s.id), spent = []; d.apps.forEach(a => a.hist.forEach(h => { if (h.stage === s.id && h.out && inP(h.out, f) && s.common !== 'Certificate') spent.push(DB.days(h.in, h.out)); }));
    return { s, now: now.length, br: now.filter(a => a.breach).length, avg: avg(spent), n: spent.length }; });
  const mxAvg = Math.max(1, ...stRows.map(r => Math.max(r.avg || 0, r.s.sla)));
  const bySch = {}; d.apps.filter(a => inP(a.received, f)).forEach(a => { bySch[a.scheme] = (bySch[a.scheme] || 0) + 1; });
  const bySt = {}; d.apps.filter(a => inP(a.received, f)).forEach(a => { bySt[a.state] = (bySt[a.state] || 0) + 1; });
  const cl = {}; d.ncs.filter(n => inP(n.raised, f)).forEach(n => { cl[n.clause] = (cl[n.clause] || 0) + 1; });
  const ncHidden = sc.mode('nc') === 'hide';
  const schemes = sc.schemes.filter(x => DB.scheme(x).board === b);
  return `${UI.ph({ eyebrow: `Board, Division & Scheme ${UI.uc(1)}`, title: 'Board Dashboards', sub: 'One dashboard per Board in your access: the Board’s own stages, applications by scheme and State, turnaround by stage, top NC clauses and expiring accreditations.',
      actions: UI.select('ld.bPer', Dash.PERIODS, { def: 'fy' }) + expBtn('board.st', () => ({ name: `${b} turnaround by stage`, rows: stRows, cols: [{ l: 'Board stage', v: r => r.s.name }, { l: 'Common stage', v: r => r.s.common }, { l: 'SLA days', v: r => r.s.sla }, { l: 'In stage now', k: 'now' }, { l: 'Past SLA', k: 'br' }, { l: 'Avg days spent', k: 'avg' }] })) })}
    ${UI.tabs('ld.bTab', sc.boards.map(x => [x, `<i class="ld-tabdot" style="background:${DB.BOARD_COLORS[x]}"></i>${x}`]), sc.boards[0])}
    <div class="between mb"><div class="row wrap"><b style="font-size:15px">${esc((DB.board(b) || {}).full)}</b>${UI.lock((DB.board(b) || {}).portal + ' · ' + (DB.board(b) || {}).method)}</div></div>
    <div class="mb">${UI.seg('ld.bSch.' + b, [['', 'All schemes']].concat(schemes.map(x => [x, sname(x)])), '')}</div>
    <div class="kpis ld-k6">
      ${UI.kpi({ label: 'Received', value: App.num(M.recv), sub: perL(f), icon: 'inbox', tone: 'info' })}
      ${UI.kpi({ label: 'Pending', value: App.num(M.pend), sub: 'In progress now', icon: 'clock', tone: 'warn' })}
      ${UI.kpi({ label: 'Past SLA', value: App.num(M.br), sub: App.pct(pct(M.br, M.pend)) + ' of pending', icon: 'alert', tone: M.br ? 'bad' : 'ok' })}
      ${UI.kpi({ label: 'Avg turnaround', value: M.tat == null ? '—' : M.tat + ' d', sub: 'Receipt → decision', icon: 'timer', tone: Dash.tone('k_tat', M.tat) })}
      ${UI.kpi({ label: 'Open NCs', value: ncHidden ? UI.restricted() : App.num(M.nc), sub: 'Raised, not yet closed', icon: 'flag', tone: 'warn' })}
      ${UI.kpi({ label: 'Expiring ≤ 90 days', value: App.num(exp.length), sub: 'Active accreditations', icon: 'calendar', tone: exp.length ? 'warn' : 'ok' })}</div>
    ${cardN({ title: `${b} stages & turnaround by stage`, sub: `Board’s own stages from tracking structure ${ts.id} v${ts.version} · average days spent per stage (${perL(f)}) against the SLA`, icon: 'route', flush: true, body: UI.table({ cls: 'dense', rows: stRows, cols: [
      { l: 'Board stage', r: r => `<b>${esc(r.s.name)}</b><small>${esc(r.s.owner)}</small>` }, { l: 'Common stage', r: r => UI.stage(r.s.common) }, { l: 'SLA', al: 'r', r: r => r.s.sla ? r.s.sla + ' d' : '—' },
      { l: 'In stage now', al: 'r', r: r => r.now ? `<button class="link num" data-act="ld.bStage" data-s="${r.s.id}">${r.now}</button>` : '<span class="faint">0</span>' },
      { l: 'Past SLA', al: 'r', r: r => r.br ? `<span class="chip tone-bad">${r.br}</span>` : '<span class="faint">0</span>' },
      { l: 'Avg days spent', al: 'r', r: r => r.avg == null ? '—' : `<b>${r.avg} d</b>` },
      { l: 'Turnaround vs SLA', w: '220px', r: r => r.avg == null ? '' : `<span data-tip="${esc(r.s.name)}\nAverage ${r.avg} d over ${r.n} completed stages · SLA ${r.s.sla} d">${bar(r.avg, mxAvg, r.s.sla && r.avg > r.s.sla ? 'var(--red)' : col)}</span>` }] }) }, `w:boards.${b}.stages`)}
    <div class="ld-grid g2 mt">
      ${cardN({ title: 'Applications by scheme', sub: `Received · ${perL(f)} · select a scheme to filter the whole dashboard`, icon: 'layers', body: Object.keys(bySch).length ? hbars(Object.entries(bySch).sort((x, y) => y[1] - x[1]).map(([s, v]) => ({ l: sname(s), v, color: col, data: { b, s } })), { act: 'ld.bSch' }) : UI.empty('layers', 'No applications') }, `w:boards.${b}.schemes`)}
      ${cardN({ title: 'Applications by State', sub: `Received · ${perL(f)} · top 10`, icon: 'pin', body: Object.keys(bySt).length ? hbars(Object.entries(bySt).sort((x, y) => y[1] - x[1]).slice(0, 10).map(([s, v]) => ({ l: stName(s), v, color: col }))) : UI.empty('pin', 'No applications') }, `w:boards.${b}.states`)}
      ${cardN({ title: 'Top NC clauses', sub: `NCs raised · ${perL(f)}`, icon: 'alert', body: ncHidden ? `<div class="w-restricted">${UI.restricted()}<small>Non-conformity details are hidden by your data-access rule</small></div>` : Object.keys(cl).length ? hbars(Object.entries(cl).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([c, v]) => ({ l: c, v, color: col }))) : UI.empty('alert', 'No NCs in this period') }, `w:boards.${b}.ncs`)}
      ${cardN({ title: 'Expiring accreditations', sub: 'Active certificates ending within 90 days', icon: 'calendar', flush: true, body: `<div class="row wrap" style="padding:0 20px 10px">${[30, 60, 90].map((n, i) => UI.mini(`${i ? [30, 60][i - 1] + 1 : 0}–${n} days`, App.num(exp.filter(c => DB.days(T, c.to) <= n && DB.days(T, c.to) > (i ? [30, 60][i - 1] : -1)).length), n === 30 ? 'bad' : '')).join('')}</div>`
        + UI.table({ cls: 'dense', rows: exp.slice(0, 7), empty: 'Nothing expiring', rowAct: c => ({ act: 'ld.cert', data: { id: c.no } }), cols: [{ l: 'Certificate', r: c => UI.mono(c.no) }, { l: 'Entity', r: c => App.fv('entity', eName(c.entity)) }, { l: 'Valid to', r: c => App.fd(c.to), cls: 'nw' }, { l: 'Days', al: 'r', r: c => `<b>${DB.days(T, c.to)}</b>` }] }) }, `w:boards.${b}.expiring`)}
    </div>
    <div class="mt">${UI.sys('This dashboard keeps the Board’s own stages; QCI-wide dashboards use the mapped common stage (System #10).', DB.asOf())}</div>`;
} });

/* ======================================================================
   #11 Division & Scheme Dashboard (targets seeded here: DB.schemeTargets)
   ====================================================================== */
DB.schemeTargets = DB.schemeTargets || (() => { const t = {}; DB.schemes.forEach(s => { const ly = DB.certs.filter(c => c.scheme === s.id && c.from >= '2025-04-01' && c.from < '2026-04-01').length; t[s.id] = Math.max(10, Math.ceil(ly * 1.25 / 5) * 5); }); return t; })();
DB.targetLog = DB.targetLog || (DB.schemeTargets['NDIE-ZED'] ? [{ scheme: 'NDIE-ZED', old: DB.schemeTargets['NDIE-ZED'] + 40, new: DB.schemeTargets['NDIE-ZED'], t: '2026-10-01T11:00', by: 'Vikram Sethi', why: 'Revised at the mid-year review with the Ministry of MSME' }] : []);
const FY_SHARE = 8 / 12;                                   /* Apr–Nov elapsed of the financial year */
App.act('ld.schSt', el => App.set('ld.schSt', el.dataset.v || ''));
App.page('ld', 'schemes', { title: 'Division & Scheme Dashboard', ref: '#11', render() {
  const sc = App.scope(); if (!sc.schemes.length) return UI.ph({ title: 'Division & Scheme' }) + outOfAccess('Every scheme');
  let sch = App.get('ld.sch', sc.schemes.includes('NDIE-ZED') ? 'NDIE-ZED' : sc.schemes[0]); if (!sc.schemes.includes(sch)) sch = sc.schemes[0];
  const S = DB.scheme(sch), stOk = c => sc.rule.states === '*' || sc.rule.states.includes(c);
  let st = App.get('ld.schSt', ''); if (st && !stOk(st)) st = '';
  const f = { board: S.board, scheme: sch, state: st, district: '', sector: '', period: 'fy' };
  const met = ff => { const d = fd(sc, ff); return { d, apps: d.apps.filter(a => inP(a.received, ff)).length, asm: d.apps.filter(a => a.hist.some(h => (DB.stageOf(a.board, h.stage) || {}).common === 'Assessment' && h.out && inP(h.out, ff))).length,
    cert: d.certs.filter(c => inP(c.from, ff)).length, act: d.certs.filter(c => c.status === 'Active').length }; };
  const M = met(f), wsum = DB.states.reduce((s, x) => s + x.w, 0), tgtFY = DB.schemeTargets[sch];
  const tgtState = c => tgtFY * (DB.state(c).w / wsum), tgt = st ? tgtState(st) : tgtFY;
  const rows = (st ? DB.state(st).d.map(x => ({ k: x.code, l: x.name, ff: Object.assign({}, f, { district: x.code }), t: tgtState(st) / DB.state(st).d.length }))
    : DB.states.filter(x => stOk(x.code)).map(x => ({ k: x.code, l: x.name, ff: Object.assign({}, f, { state: x.code }), t: tgtState(x.code) }))).map(r => Object.assign(r, met(r.ff), { tp: Math.max(1, Math.round(r.t * FY_SHARE)) })).filter(r => r.d.apps.length || r.d.certs.length).sort((x, y) => y.apps - x.apps);
  const ach = pct(M.cert, tgt * FY_SHARE);
  const out = /^NDIE|^PADD/.test(sch) ? (() => { const g = {}; M.d.certs.filter(c => c.status === 'Active').forEach(c => { g[c.scope] = (g[c.scope] || 0) + 1; }); return Object.entries(g); })() : (() => { const g = {}; M.d.apps.filter(a => inP(a.received, f)).forEach(a => { g[a.status] = (g[a.status] || 0) + 1; }); return Object.entries(g); })();
  const crumb = `<nav class="dcrumb"><${st ? 'a href="javascript:void 0" data-act="ld.schSt" data-v=""' : 'b'}>${UI.i('globe')}All States</${st ? 'a' : 'b'}>${st ? UI.i('cr') + `<b>${UI.i('pin')}${esc(stName(st))}</b>` : ''}</nav>`;
  return `${UI.ph({ eyebrow: 'Board, Division & Scheme', title: 'Division & Scheme Dashboard', sub: 'Scheme progress for division heads, scheme owners, sponsoring Ministries and State nodal officers: applications, assessments, ratings and certifications by State and district, against targets.',
      actions: UI.select('ld.sch', sc.schemes.map(x => [x, DB.scheme(x).board + ' · ' + sname(x)]), { def: sch }) + expBtn('sch.rows', () => ({ name: `${sch} progress by ${st ? 'district' : 'State'}`, rows, cols: [{ k: 'l', l: st ? 'District' : 'State' }, { k: 'apps', l: 'Applications' }, { k: 'asm', l: 'Assessments' }, { k: 'cert', l: 'Certifications' }, { k: 'tp', l: 'Target to date' }] })) })}
    <div class="ld-band">${scopeTag(sc)}<span class="faint" style="font-size:12.5px">${UI.board(S.board)} ${esc(S.name)} · ${esc(S.std)} · FY 2026-27 (Apr–Nov)</span></div>
    ${crumb}
    <div class="kpis ld-k5">
      ${UI.kpi({ label: 'Applications', value: App.num(M.apps), sub: 'Received this FY', icon: 'inbox', tone: 'info' })}
      ${UI.kpi({ label: 'Assessments', value: App.num(M.asm), sub: 'Completed this FY', icon: 'check', tone: 'info' })}
      ${UI.kpi({ label: /^NDIE|^PADD/.test(sch) ? 'Ratings / certifications' : 'Certifications', value: App.num(M.cert), sub: 'Issued this FY', icon: 'qr', tone: 'ok' })}
      ${UI.kpi({ label: 'Target to date', value: App.num(Math.round(tgt * FY_SHARE)), sub: `FY target ${App.num(Math.round(tgt))} · pro-rata Apr–Nov`, icon: 'target', tone: 'info' })}
      ${UI.kpi({ label: 'Achieved vs target', value: App.pct(ach, 0), sub: UI.prog(Math.min(100, ach), ach >= 100 ? 'ok' : ach >= 75 ? 'warn' : 'bad'), icon: 'chart', tone: ach >= 100 ? 'ok' : ach >= 75 ? 'warn' : 'bad' })}</div>
    <div class="ld-grid g-21">
      ${cardN({ title: st ? `${esc(stName(st))} · by district` : 'By State', sub: st ? 'District-level view · district targets split evenly from the State target' : 'Select a State for the district-level view', icon: st ? 'map' : 'pin', flush: true,
        body: UI.table({ cls: 'dense', rows, empty: 'No records for this scheme in your access', rowAct: st ? null : r => ({ act: 'ld.schSt', data: { v: r.k } }), cols: [
          { l: st ? 'District' : 'State', r: r => `<b>${esc(r.l)}</b>` }, { l: 'Applications', al: 'r', r: r => App.num(r.apps) }, { l: 'Assessments', al: 'r', r: r => App.num(r.asm) }, { l: 'Certifications', al: 'r', r: r => `<b>${App.num(r.cert)}</b>` },
          { l: 'Target to date', al: 'r', r: r => App.num(r.tp) }, { l: 'Achieved', al: 'r', r: r => { const p = pct(r.cert, r.tp); return `<b>${App.pct(p, 0)}</b>`; } }, { l: '', w: '120px', r: r => { const p = pct(r.cert, r.tp); return `<span data-tip="${App.pct(p, 0)} of target to date">${bar(Math.min(100, p), 100, p >= 100 ? 'var(--green)' : p >= 75 ? 'var(--amber)' : 'var(--red)')}</span>`; } }] }) }, `w:schemes.${sch}.${st || 'all'}`)}
      <div class="stack">
        ${cardN({ title: /^NDIE|^PADD/.test(sch) ? 'Ratings (active)' : 'Application outcomes', sub: /^NDIE|^PADD/.test(sch) ? 'Active certificates by rating level' : 'Applications received this FY by status', icon: 'star', body: out.length ? Viz.donut({ data: out.sort((x, y) => y[1] - x[1]).map(([l, v], i) => ({ l, v, color: Viz.PAL[i % 8] })), size: 140 }) : UI.empty('star', 'No data') }, `w:schemes.${sch}.ratings`)}
        ${UI.card({ title: 'Targets', icon: 'target', body: `<div class="stack-8" style="font-size:13px"><div class="between"><span class="muted">FY 2026-27 certification target (${esc(sch)})</span><b>${App.num(tgtFY)}</b></div><div class="between"><span class="muted">Target to date (8 of 12 months)</span><b>${App.num(Math.round(tgtFY * FY_SHARE))}</b></div><p class="faint" style="font-size:12px">Set by the scheme owner; State targets are split by each State’s share of the scheme base (sample values).</p></div>` })}
      </div>
    </div>`;
} });

/* ======================================================================
   #12 CRM Pre-accreditation Funnel (Zoho CRM, read-only)
   ====================================================================== */
const LST = ['Enquiry', 'Qualified', 'Proposal shared', 'Application started', 'Converted'];
const crmLeads = sc => sc.leads.filter(l => (!App.get('ld.crmB', '') || l.board === App.get('ld.crmB', '')) && (!App.get('ld.crmR', '') || l.region === App.get('ld.crmR', '')));
const leadCols = [{ l: 'Body', r: l => `<b>${App.fv('entity', l.name)}</b><small>${UI.mono(l.id)}</small>` }, { l: 'Board', r: l => UI.board(l.board, { sm: true }) }, { l: 'Stage', r: l => UI.chip(l.stage, l.stage === 'Converted' ? 'ok' : 'info') }, { l: 'Region · State', r: l => `${esc(l.region)}<small>${esc(stName(l.state))}</small>` }, { l: 'Owner', r: l => esc(l.owner) }, { l: 'Created', r: l => App.fd(l.created), cls: 'nw' }];
const leadExp = [{ k: 'id', l: 'CRM ID' }, { k: 'name', l: 'Body', g: 'entity' }, { k: 'board', l: 'Board' }, { k: 'stage', l: 'Stage' }, { k: 'region', l: 'Region' }, { l: 'State', v: l => stName(l.state) }, { k: 'owner', l: 'Owner' }, { k: 'created', l: 'Created' }];
const leadsDrawer = (title, rows) => { EXP.leads = () => ({ name: title, rows, cols: leadExp });
  App.drawer({ title: esc(title), sub: 'Bodies at this step · from Zoho CRM', width: 900, body: `<div class="mb">${UI.lock('From Zoho CRM · read-only')}</div>` + UI.table({ cls: 'dense', rows, cols: leadCols }), foot: `<span class="faint sp">${App.num(rows.length)} bodies</span>${expBtn('leads')}` }); };
App.act('ld.crmStep', el => { const rows = crmLeads(App.scope()).filter(l => l.stage === el.dataset.step); leadsDrawer(`CRM funnel · ${el.dataset.step}`, rows); });
App.act('ld.crmSeg', el => { const rows = crmLeads(App.scope()).filter(l => l.stage === el.dataset.cat && l.board === el.dataset.ser); leadsDrawer(`${el.dataset.ser} · ${el.dataset.cat}`, rows); });
App.page('ld', 'crm', { title: 'CRM Pre-accreditation Funnel', ref: '#12', render() {
  const sc = App.scope(), L = crmLeads(sc), idx = l => LST.indexOf(l.stage);
  const enq = L.length, appl = L.filter(l => idx(l) >= 3).length, conv = L.filter(l => l.stage === 'Converted').length;
  const steps = LST.map((s, i) => ({ l: s, k: s, v: L.filter(l => idx(l) >= i).length, act: 'ld.crmStep' }));
  const data = {}; L.forEach(l => { (data[l.stage] = data[l.stage] || {})[l.board] = ((data[l.stage] || {})[l.board] || 0) + 1; });
  const ser = sc.boards.filter(b => L.some(l => l.board === b)).map(b => ({ k: b, l: b, color: DB.BOARD_COLORS[b] }));
  const regs = [...new Set(sc.leads.map(l => l.region))].sort();
  const rg = regs.map(r => { const x = L.filter(l => l.region === r); return { r, n: x.length, a: x.filter(l => idx(l) >= 3).length, c: x.filter(l => l.stage === 'Converted').length }; }).filter(x => x.n);
  const q = String(App.get('ld.crmQ', '')).toLowerCase(), pre = L.filter(l => l.stage !== 'Converted' && (!q || l.name.toLowerCase().includes(q))).sort((a, b) => idx(b) - idx(a) || (b.created > a.created ? 1 : -1));
  return `${UI.ph({ eyebrow: 'Board, Division & Scheme', title: 'CRM Pre-accreditation Funnel', sub: 'From first enquiry to accreditation: enquiries and leads by Board, stage and region, read from Zoho CRM.', actions: UI.lock('From Zoho CRM · read-only') })}
    <div class="ld-band">${scopeTag(sc)}${UI.sys(`Zoho CRM connector read ${App.num(sc.leads.length)} leads in your access and linked CRM accounts to their DQI entities (System #2).`, (DB.feeds.find(x => x.id === 'F-11') || {}).last)}</div>
    <div class="fbar">${UI.i('filter')}${UI.select('ld.crmB', [['', 'All Boards']].concat(sc.boards.map(b => [b, b])))}${UI.select('ld.crmR', [['', 'All regions']].concat(regs.map(r => [r, r])))}</div>
    <div class="kpis ld-k5">
      ${UI.kpi({ label: 'Enquiries / leads', value: App.num(enq), sub: 'Since Apr 2025', icon: 'filter', tone: 'info' })}
      ${UI.kpi({ label: 'Reached application', value: App.num(appl), sub: 'Application started or converted', icon: 'filetext', tone: 'info' })}
      ${UI.kpi({ label: 'Accredited (converted)', value: App.num(conv), sub: 'Linked to a DQI entity', icon: 'checkc', tone: 'ok' })}
      ${UI.kpi({ label: 'Enquiry → application', value: App.pct(pct(appl, enq)), sub: 'Conversion', icon: 'percent', tone: 'info' })}
      ${UI.kpi({ label: 'Application → accreditation', value: App.pct(pct(conv, appl)), sub: 'Conversion', icon: 'percent', tone: 'ok' })}</div>
    <div class="ld-grid g2">
      ${cardN({ title: 'Funnel', sub: 'Bodies that reached each step · select a step for the bodies at that step', icon: 'filter', body: Viz.funnel(steps) }, 'w:crm.funnel')}
      ${cardN({ title: 'By Board and stage', sub: 'Click a segment for the list', icon: 'building', body: ser.length ? Viz.stack({ cats: LST, series: ser, data, act: 'ld.crmSeg' }) : UI.empty('filter', 'No leads') }, 'w:crm.board')}
    </div>
    <div class="ld-grid g-12">
      ${UI.card({ title: 'By region', icon: 'globe', flush: true, sub: 'Enquiries, applications, accredited, conversion', body: UI.table({ cls: 'dense', rows: rg, cols: [{ l: 'Region', r: x => `<b>${esc(x.r)}</b>` }, { l: 'Enq.', al: 'r', r: x => App.num(x.n) }, { l: 'Appl.', al: 'r', r: x => App.num(x.a) }, { l: 'Accr.', al: 'r', r: x => App.num(x.c) }, { l: 'Conv.', al: 'r', r: x => `<span data-tip="Enquiry → accreditation">${App.pct(pct(x.c, x.n))}</span>` }] }) })}
      ${UI.card({ title: 'Pre-accredited bodies', icon: 'list', flush: true, sub: `${App.num(pre.length)} bodies not yet accredited`, actions: UI.search('ld.crmQ', 'Search body') + expBtn('crm.pre', () => ({ name: 'Pre-accredited bodies', rows: pre, cols: leadExp })), body: UI.table({ cls: 'dense', rows: pre, cols: leadCols, empty: 'No bodies' }) })}
    </div>`;
} });

/* ======================================================================
   #13 Q-Setu Issues View (read-only)
   ====================================================================== */
const tixCols = [{ l: 'Ticket', r: t => UI.mono(t.id) }, { l: 'Subject', r: t => `<b>${esc(t.cat)}</b><small>${App.fv('entity', eName(t.entity))}</small>` }, { l: 'Board', r: t => UI.board(t.board, { sm: true }) }, { l: 'Opened', r: t => App.fd(t.opened), cls: 'nw' },
  { l: 'Age', al: 'r', r: t => (t.closed ? t.res : DB.days(t.opened)) + ' d' }, { l: 'Status', r: t => UI.chip(t.status) }, { l: 'SLA', r: t => t.breach ? UI.chip('Breached', 'bad') : UI.chip('Within SLA', 'ok') }];
const tixExp = [{ k: 'id', l: 'Ticket' }, { k: 'board', l: 'Board' }, { k: 'cat', l: 'Category' }, { l: 'Entity', g: 'entity', v: t => eName(t.entity) }, { k: 'app', l: 'Application' }, { k: 'opened', l: 'Opened' }, { k: 'closed', l: 'Closed' }, { k: 'status', l: 'Status' }, { l: 'Resolution days', k: 'res' }, { l: 'SLA breached', v: t => t.breach ? 'Yes' : 'No' }];
const tixRows = sc => sc.tickets.filter(t => !App.get('ld.qsB', '') || t.board === App.get('ld.qsB', ''));
const tixDrawer = (title, rows) => { EXP.tix = () => ({ name: title, rows, cols: tixExp });
  App.drawer({ title: esc(title), sub: 'Q-Setu tickets · select one for details', width: 900, body: UI.table({ cls: 'dense', rows, cols: tixCols, rowAct: t => ({ act: 'ld.ticket', data: { id: t.id } }) }), foot: `<span class="faint sp">${rows.length} tickets</span>${expBtn('tix')}` }); };
App.act('ld.qsGrp', el => { const rows = tixRows(App.scope()).filter(t => t.board === el.dataset.cat && t.status === el.dataset.ser); tixDrawer(`${el.dataset.cat} · ${el.dataset.ser}`, rows); });
App.act('ld.qsCat', el => { const rows = tixRows(App.scope()).filter(t => !t.closed && t.cat === el.dataset.c); tixDrawer(`Open · ${el.dataset.c}`, rows); });
App.page('ld', 'qsetu', { title: 'Q-Setu Issues', ref: '#13', render() {
  const sc = App.scope(), X = tixRows(sc), open = X.filter(t => !t.closed), closed = X.filter(t => t.closed);
  const data = {}; X.forEach(t => { (data[t.board] = data[t.board] || {})[t.status] = ((data[t.board] || {})[t.status] || 0) + 1; });
  const cats = {}; open.forEach(t => { cats[t.cat] = (cats[t.cat] || 0) + 1; });
  const B = [['0–7 d', 0, 7], ['8–15 d', 8, 15], ['16–30 d', 16, 30], ['> 30 d', 31, 1e9]];
  const ents = {}; X.forEach(t => { const e = ents[t.entity] = ents[t.entity] || { e: t.entity, n: 0, o: 0 }; e.n++; if (!t.closed) e.o++; });
  const seg = App.get('ld.qsSeg', 'open'), list = (seg === 'open' ? open : seg === 'breach' ? X.filter(t => t.breach) : X).slice().sort((a, b) => (b.opened > a.opened ? 1 : -1));
  return `${UI.ph({ eyebrow: 'Board, Division & Scheme', title: 'Q-Setu Issues', sub: 'Stakeholder issues raised in Q-Setu (Zoho ticket system), linked to entities and applications.', actions: UI.lock('From Q-Setu (Zoho Desk) · read-only') + expBtn('qs.all', () => ({ name: 'Q-Setu tickets', rows: X, cols: tixExp })) })}
    <div class="ld-band">${scopeTag(sc)}${UI.sys('Q-Setu connector linked each ticket to its entity and application and calculated age and resolution time (System #3).', (DB.feeds.find(x => x.id === 'F-12') || {}).last)}</div>
    <div class="fbar">${UI.i('filter')}${UI.select('ld.qsB', [['', 'All Boards']].concat(sc.boards.map(b => [b, b])))}</div>
    <div class="kpis ld-k5">
      ${UI.kpi({ label: 'Open issues', value: App.num(open.length), sub: 'Open or in progress', icon: 'inbox', tone: 'warn' })}
      ${UI.kpi({ label: 'Closed issues', value: App.num(closed.length), sub: 'Since Jun 2025', icon: 'checkc', tone: 'ok' })}
      ${UI.kpi({ label: 'Average resolution time', value: closed.length ? avg(closed.map(t => t.res)) + ' d' : '—', sub: 'Closed tickets · SLA 7 days', icon: 'timer', tone: 'info' })}
      ${UI.kpi({ label: 'SLA breaches', value: App.num(X.filter(t => t.breach).length), sub: `${open.filter(t => t.breach).length} still open`, icon: 'alert', tone: 'bad' })}
      ${UI.kpi({ label: 'Oldest open issue', value: open.length ? Math.max(...open.map(t => DB.days(t.opened))) + ' d' : '—', sub: 'Days since opened', icon: 'clock', tone: 'warn' })}</div>
    <div class="ld-grid g2">
      ${cardN({ title: 'Issues by Board and status', sub: 'Click a segment for the tickets', icon: 'building', body: Object.keys(data).length ? Viz.stack({ cats: sc.boards.filter(b => data[b]), series: [{ k: 'Open', l: 'Open', color: '#D98E04' }, { k: 'In progress', l: 'In progress', color: '#2F6FA3' }, { k: 'Closed', l: 'Closed', color: '#9AA6B8' }], data, act: 'ld.qsGrp' }) : UI.empty('headset', 'No tickets') }, 'w:qsetu.board')}
      ${cardN({ title: 'Open issues by category', sub: 'Click a bar for the tickets', icon: 'tag', body: Object.keys(cats).length ? hbars(Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([c, v]) => ({ l: c, v, data: { c } })), { act: 'ld.qsCat' }) : UI.empty('checkc', 'No open issues') }, 'w:qsetu.cat')}
      ${cardN({ title: 'Open issues by age', sub: 'Days since the ticket was opened', icon: 'clock', body: Chart.bars({ data: B.map(([l, a, b], i) => ({ l, v: open.filter(t => DB.days(t.opened) >= a && DB.days(t.opened) <= b).length, color: i >= 2 ? '#D93025' : '#1F4E9C' })), h: 200, label: 'Open issues by age' }) }, 'w:qsetu.age')}
      ${UI.card({ title: 'Entities with most issues', icon: 'building', flush: true, body: UI.table({ cls: 'dense', rows: Object.values(ents).sort((a, b) => b.n - a.n).slice(0, 6), cols: [{ l: 'Entity', r: x => entA(x.e, App.fv('entity', eName(x.e))) }, { l: 'Tickets', al: 'r', r: x => `<b>${x.n}</b>` }, { l: 'Open', al: 'r', r: x => x.o }] }) })}
    </div>
    ${UI.card({ title: 'Tickets', icon: 'list', flush: true, sub: 'Select a ticket for its details (read-only)', actions: UI.seg('ld.qsSeg', [['open', 'Open', open.length], ['breach', 'SLA breached', X.filter(t => t.breach).length], ['all', 'All', X.length]], 'open'),
      body: UI.table({ cls: 'dense', rows: list, cols: tixCols, rowAct: t => ({ act: 'ld.ticket', data: { id: t.id } }), empty: 'No tickets' }) })}`;
} });

/* ======================================================================
   #14 Complaints, Appeals & Grievances View
   ====================================================================== */
App.page('ld', 'complaints', { title: 'Complaints, Appeals & Grievances', ref: '#14', render() {
  const sc = App.scope(), ty = App.get('ld.cpT', 'all'), all = sc.complaints.filter(c => !App.get('ld.cpB', '') || c.board === App.get('ld.cpB', '')), C = all.filter(c => ty === 'all' || c.type === ty);
  const notClosed = C.filter(c => c.status !== 'Closed'), cnt = k => { const g = {}; C.forEach(c => { g[c[k]] = (g[c[k]] || 0) + 1; }); return g; };
  const byT = {}; all.forEach(c => { byT[c.type] = (byT[c.type] || 0) + 1; }), byB = cnt('board'), byS = cnt('status');
  const rows = C.slice().sort((a, b) => ((a.status === 'Closed') - (b.status === 'Closed')) || (b.received > a.received ? 1 : -1));
  const ex = [{ k: 'id', l: 'Reference' }, { k: 'type', l: 'Type' }, { k: 'board', l: 'Board' }, { l: 'Entity', g: 'entity', v: c => eName(c.entity) }, { k: 'app', l: 'Application' }, { k: 'from', l: 'From' }, { k: 'received', l: 'Received' }, { l: 'Age (days)', v: c => DB.days(c.received) }, { k: 'status', l: 'Status' }, { k: 'officer', l: 'Officer' }, { k: 'desc', l: 'Description' }];
  return `${UI.ph({ eyebrow: 'Board, Division & Scheme', title: 'Complaints, Appeals & Grievances', sub: 'Complaints, appeals and grievances by type, Board and status, with their linked entity and application.', actions: expBtn('cmp', () => ({ name: 'Complaints, appeals & grievances', rows, cols: ex })) })}
    <div class="ld-band">${scopeTag(sc)}</div>
    <div class="fbar">${UI.i('filter')}${UI.select('ld.cpB', [['', 'All Boards']].concat(sc.boards.map(b => [b, b])))}${UI.seg('ld.cpT', [['all', 'All types', all.length]].concat(['Complaint', 'Appeal', 'Grievance'].map(t => [t, t + 's', byT[t] || 0])), 'all')}</div>
    <div class="kpis ld-k5">
      ${UI.kpi({ label: 'Total', value: App.num(C.length), sub: 'Since Sep 2025', icon: 'alert', tone: 'info' })}
      ${UI.kpi({ label: 'Open', value: App.num(byS.Open || 0), sub: 'Not yet assigned for investigation', icon: 'inbox', tone: 'warn' })}
      ${UI.kpi({ label: 'Under investigation', value: App.num(byS['Under investigation'] || 0), sub: 'With the handling officer', icon: 'search', tone: 'warn' })}
      ${UI.kpi({ label: 'Closed', value: App.num(byS.Closed || 0), sub: App.pct(pct(byS.Closed || 0, C.length)) + ' of total', icon: 'checkc', tone: 'ok' })}
      ${UI.kpi({ label: 'Average age (not closed)', value: notClosed.length ? avg(notClosed.map(c => DB.days(c.received))) + ' d' : '—', sub: 'Days since received', icon: 'clock', tone: 'warn' })}</div>
    <div class="ld-grid g3">
      ${cardN({ title: 'By type', icon: 'tag', body: Object.keys(byT).length ? Viz.donut({ data: Object.entries(byT).map(([l, v], i) => ({ l, v, color: Viz.PAL[i] })), size: 130 }) : UI.empty('alert', 'None') }, 'w:complaints.type')}
      ${cardN({ title: 'By Board', icon: 'building', body: Object.keys(byB).length ? hbars(sc.boards.filter(b => byB[b]).map(b => ({ l: b, v: byB[b], color: DB.BOARD_COLORS[b] }))) : UI.empty('alert', 'None') }, 'w:complaints.board')}
      ${cardN({ title: 'By status', icon: 'checkc', body: Object.keys(byS).length ? hbars(['Open', 'Under investigation', 'Closed'].filter(s => byS[s]).map(s => ({ l: s, v: byS[s], color: s === 'Closed' ? '#15834A' : '#D98E04' }))) : UI.empty('alert', 'None') }, 'w:complaints.status')}
    </div>
    ${UI.card({ title: 'Records', icon: 'list', flush: true, sub: 'Select a record to open it with its linked entity and application', body: UI.table({ cls: 'dense', rows, empty: 'No records', rowAct: c => ({ act: 'ld.cmp', data: { id: c.id } }), cols: [
      { l: 'Reference', r: c => UI.mono(c.id) }, { l: 'Type', r: c => UI.chip(c.type, c.type === 'Appeal' ? 'frozen' : c.type === 'Grievance' ? 'warn' : 'bad') }, { l: 'Board', r: c => UI.board(c.board, { sm: true }) },
      { l: 'Entity', r: c => `${App.fv('entity', eName(c.entity))}<small>${esc(c.desc)}</small>` }, { l: 'Application', r: c => UI.mono(c.app) }, { l: 'Received', r: c => App.fd(c.received), cls: 'nw' },
      { l: 'Age', al: 'r', r: c => DB.days(c.received) + ' d' }, { l: 'Status', r: c => UI.chip(c.status) }] }) })}`;
} });
/* ======================================================================
   #15 Report Builder · #16 Scheduled Reports (+ System #18 runner) · #17 Export · #18 Annotate
   ====================================================================== */
const C = (k, l, g, v, def) => ({ k, l, g, v, def: !!def });
const DS = {
  applications: { l: 'Applications', rows: sc => sc.apps, st: ['In progress', 'Approved', 'Rejected', 'Withdrawn'], cols: [C('id', 'Application ID', null, r => r.id, 1), C('entity', 'Entity', 'entity', r => eName(r.entity), 1), C('board', 'Board', null, r => r.board, 1), C('scheme', 'Scheme', null, r => sname(r.scheme), 1), C('state', 'State', null, r => stName(r.state), 1), C('district', 'District', null, r => dName(r.district)),
    C('common', 'Common stage', 'dates', r => r.common, 1), C('bstage', 'Board stage', 'dates', bstage), C('status', 'Status', 'status', r => r.status, 1), C('received', 'Received', 'dates', r => r.received), C('days', 'Days in stage', 'dates', r => r.status === 'In progress' ? r.days : '', 1), C('breach', 'SLA breached', 'dates', r => r.breach ? 'Yes' : 'No'),
    C('scope', 'Scope', 'scope', r => r.scope), C('assessor', 'Assessor', 'assessor', r => (DB.person(r.assessor) || {}).name), C('fee', 'Fee (INR)', 'fee', r => r.fee)] },
  entities: { l: 'Entities', rows: sc => sc.entities, st: null, cols: [C('id', 'Unique Entity ID', null, r => r.id, 1), C('name', 'Name', 'entity', r => r.name, 1), C('board', 'Boards', null, r => r.boards.join(', '), 1), C('state', 'State', null, r => stName(r.state), 1), C('district', 'District', null, r => dName(r.district), 1),
    C('pan', 'PAN', 'ids', r => r.pan), C('gstin', 'GSTIN', 'ids', r => r.gstin), C('hfr', 'ABDM HFR ID', 'ids', r => r.hfr), C('cname', 'Contact name', 'contact', r => r.contact.name), C('cmail', 'Contact email', 'contact', r => r.contact.email)] },
  ncs: { l: 'Non-conformities', rows: sc => sc.ncs, st: ['Open', 'Closed'], cols: [C('id', 'NC', null, r => r.id, 1), C('app', 'Application', null, r => r.app, 1), C('board', 'Board', null, r => r.board, 1), C('scheme', 'Scheme', null, r => sname(r.scheme)), C('state', 'State', null, r => stName(r.state)), C('clause', 'Clause', 'nc', r => r.clause, 1), C('grade', 'Grade', 'nc', r => r.grade, 1), C('status', 'Status', null, r => r.status, 1), C('raised', 'Raised', null, r => r.raised), C('closed', 'Closed', null, r => r.closed || '')] },
  certificates: { l: 'Certificates', rows: sc => sc.certs, st: ['Active', 'Expired', 'Suspended', 'Withdrawn'], cols: [C('no', 'Certificate', null, r => r.no, 1), C('entity', 'Entity', 'entity', r => eName(r.entity), 1), C('board', 'Board', null, r => r.board, 1), C('scheme', 'Scheme', null, r => sname(r.scheme)), C('state', 'State', null, r => stName(r.state)), C('scope', 'Scope', 'scope', r => r.scope), C('from', 'Valid from', null, r => r.from), C('to', 'Valid to', null, r => r.to, 1), C('status', 'Status', 'status', r => r.status, 1), C('issued', 'Issued in', null, r => r.issuedIn)] },
  invoices: { l: 'Invoices', rows: sc => sc.invoices, st: ['Paid', 'Outstanding'], cols: [C('no', 'Invoice', null, r => r.no, 1), C('board', 'Board', null, r => r.board, 1), C('entity', 'Entity', 'entity', r => eName(r.entity), 1), C('app', 'Application', null, r => r.app), C('state', 'State', null, r => stName(r.state)), C('kind', 'Kind', null, r => r.kind, 1), C('date', 'Raised', null, r => r.date), C('amount', 'Amount (INR)', 'fee', r => r.amount, 1), C('status', 'Status', null, r => r.status, 1), C('paid', 'Paid on', null, r => r.paidOn || '')] },
  tickets: { l: 'Q-Setu tickets', rows: sc => sc.tickets, st: ['Open', 'In progress', 'Closed'], cols: [C('id', 'Ticket', null, r => r.id, 1), C('board', 'Board', null, r => r.board, 1), C('cat', 'Category', null, r => r.cat, 1), C('entity', 'Entity', 'entity', r => eName(r.entity), 1), C('app', 'Application', null, r => r.app || ''), C('state', 'State', null, r => stName(r.state)), C('opened', 'Opened', null, r => r.opened), C('status', 'Status', null, r => r.status, 1), C('res', 'Resolution days', null, r => r.res == null ? '' : r.res), C('breach', 'SLA breached', null, r => r.breach ? 'Yes' : 'No')] },
  complaints: { l: 'Complaints & appeals', rows: sc => sc.complaints, st: ['Open', 'Under investigation', 'Closed'], cols: [C('id', 'Reference', null, r => r.id, 1), C('type', 'Type', null, r => r.type, 1), C('board', 'Board', null, r => r.board, 1), C('entity', 'Entity', 'entity', r => eName(r.entity), 1), C('app', 'Application', null, r => r.app), C('state', 'State', null, r => stName(r.state)), C('received', 'Received', null, r => r.received), C('status', 'Status', null, r => r.status, 1), C('officer', 'Officer', null, r => r.officer)] }
};
const GROUPS = [['', 'No grouping'], ['board', 'Board'], ['scheme', 'Scheme'], ['state', 'State'], ['status', 'Status']];
/* run a report definition for one user's scope (each recipient sees it through their own access) */
const runReport = (def, sc) => {
  const ds = DS[def.dataset] || DS.applications, fl = def.filters || {};
  const rows = ds.rows(sc).filter(r => (!fl.board || (def.dataset === 'entities' ? r.boards.includes(fl.board) : r.board === fl.board)) && (!fl.state || r.state === fl.state) && (!fl.status || r.status === fl.status)
    && (!fl.expiring || (r.status === 'Active' && DB.days(T, r.to) >= 0 && DB.days(T, r.to) <= fl.expiring)));
  const want = (def.cols && def.cols.length ? def.cols : ds.cols.filter(c => c.def).map(c => c.k)).map(k => ds.cols.find(c => c.k === k)).filter(Boolean);
  const vis = want.filter(c => !c.g || sc.mode(c.g) !== 'hide');
  return { ds, rows, cols: vis, hidden: want.length - vis.length, all: want };
};
const groupRows = (res, by, sc) => { const key = r => by === 'board' ? (r.board || (r.boards || [])[0]) : by === 'scheme' ? sname(r.scheme || '') : by === 'state' ? stName(r.state) : r.status;
  const g = {}; res.rows.forEach(r => { const k = key(r) || '—'; (g[k] = g[k] || []).push(r); });
  return Object.entries(g).map(([k, rs]) => ({ k, n: rs.length, amt: res.ds === DS.invoices && sc.mode('fee') !== 'hide' ? rs.reduce((s, r) => s + r.amount, 0) : null })).sort((a, b) => b.n - a.n); };
const resTable = (res, def, sc, max = 60) => {
  if (def.group) { const g = groupRows(res, def.group, sc); return UI.table({ cls: 'dense', rows: g, cols: [{ l: (GROUPS.find(x => x[0] === def.group) || [])[1], r: x => def.group === 'board' && DB.board(x.k) ? UI.board(x.k) : `<b>${esc(x.k)}</b>` }, { l: 'Records', al: 'r', r: x => `<b>${App.num(x.n)}</b>` }, { l: '', w: '40%', r: x => bar(x.n, g[0].n) }].concat(g.some(x => x.amt != null) ? [{ l: 'Amount', al: 'r', r: x => UI.money(x.amt) }] : []) }); }
  return UI.table({ cls: 'dense ld-res', rows: res.rows.slice(0, max), empty: 'No records match', cols: res.cols.map(c => ({ l: esc(c.l), r: r => c.g ? App.fv(c.g, c.v(r)) : esc(c.v(r)) })) }) + (res.rows.length > max ? `<p class="faint" style="padding:8px 20px">Showing ${max} of ${App.num(res.rows.length)} rows — export for all rows.</p>` : '');
};
const expCols = res => res.all.map(c => ({ l: c.l, g: c.g, v: c.v }));
const curDef = () => { const dsk = App.get('ld.rb.ds', 'applications'), ds = DS[dsk];
  return { dataset: dsk, cols: ds.cols.filter(c => App.get(`ld.rb.c.${dsk}.${c.k}`, c.def)).map(c => c.k), filters: { board: App.get('ld.rb.board', ''), state: App.get('ld.rb.state', ''), status: ds.st ? App.get('ld.rb.status', '') : '' }, group: App.get('ld.rb.group', '') }; };
const myReps = () => { const u = App.dataUser(); return DB.reports.filter(r => r.owner === u.id || (r.shared || []).some(x => (u.roles || []).includes(x))); };
const nextRun = s => { if (!s) return ''; if (s.freq === 'Daily') return DB.add(T, 1) + 'T07:00'; if (s.freq === 'Weekly') { const dow = DB.D(T).getDay(), add = ((8 - dow) % 7) || 7; return DB.add(T, add) + 'T07:00'; } return '2026-12-' + String(Math.min(28, +s.day || 1)).padStart(2, '0') + 'T07:00'; };
const filtText = f => Object.entries(f || {}).filter(([, v]) => v).map(([k, v]) => k === 'expiring' ? `expiring ≤ ${v} days` : k === 'state' ? stName(v) : v).join(' · ') || 'No filters';
App.act('ld.rbRun', () => { App.ui['ld.rb.run'] = JSON.stringify(curDef()); App.audit({ module: 'Reports', action: 'Ran report', ref: DS[curDef().dataset].l }); App.render(); });
App.act('ld.rbSave', () => { if (App.previewing()) { App.toast('Preview is read-only', 'warn'); return; }
  const def = JSON.parse(App.get('ld.rb.run', 'null') || 'null') || curDef();
  App.modal({ title: 'Save report', sub: 'Leadership #15 · save and share with roles', size: 'md', body: `<div class="stack-14"><label class="field"><span class="lbl">Report name<i class="req">*</i></span><div class="inp"><input id="ld-rp-name" value="${esc(DS[def.dataset].l + ' – ' + filtText(def.filters))}"></div></label>
    <div><span class="lbl" style="font-size:12.5px;font-weight:600">Share with roles</span><p class="faint" style="font-size:12px;margin-bottom:8px">Each person who opens it sees the result through their own data access.</p><div class="ld-users">${DB.roles.filter(r => r.id !== 'super_admin').map(r => `<label class="chk"><input type="checkbox" data-role="${r.id}"><span class="chk-b">${UI.i('check')}</span><span>${esc(r.name)}</span></label>`).join('')}</div></div></div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Save report', { kind: 'primary', icon: 'check', act: 'ld.rbSaveOk' }) }); });
App.act('ld.rbSaveOk', () => { const m = document.querySelector('#modal-root .modal'), name = m.querySelector('#ld-rp-name').value.trim(); if (!name) { App.toast('Name the report', 'warn'); return; }
  const def = JSON.parse(App.get('ld.rb.run', 'null') || 'null') || curDef(), shared = [...m.querySelectorAll('input[data-role]:checked')].map(x => x.dataset.role), u = App.user();
  const r = Object.assign({ id: 'RP-' + (101 + DB.reports.length + 1), name, owner: u.id, shared, schedule: null, lastRun: null, runs: [] }, def); DB.reports.unshift(r);
  App.audit({ module: 'Reports', action: 'Saved report', ref: name, new: shared.length ? 'Shared with ' + shared.map(x => DB.role(x).name).join(', ') : 'Private' });
  App.closeModal(); App.ui['ld.rpTab'] = 'saved'; App.render(); App.toast('Report saved', 'ok', shared.length ? 'Shared with ' + shared.length + ' role' + (shared.length > 1 ? 's' : '') : 'Visible to you only'); });
App.act('ld.rpOpen', el => { const r = DB.reports.find(x => x.id === el.dataset.id); if (!r) return; const sc = App.scope(), res = runReport(r, sc);
  EXP.rp = () => ({ name: r.name, rows: res.rows, cols: expCols(res) });
  App.drawer({ title: esc(r.name), sub: `${esc(res.ds.l)} · ${esc(filtText(r.filters))} · ${App.num(res.rows.length)} rows through your data access`, width: 980, body: (res.hidden ? `<div class="mb">${UI.callout('warn', `${res.hidden} column${res.hidden > 1 ? 's are' : ' is'} restricted for you and left out`, 'Restricted fields never appear in reports or exports (A-05).', 'lock')}</div>` : '') + resTable(res, r, sc), foot: expBtn('rp') }); });
App.act('ld.rpSched', el => { const r = DB.reports.find(x => x.id === el.dataset.id); if (!r) return; const s = r.schedule || { freq: 'Weekly', day: 'Monday', fmt: 'Excel', to: [App.user().id] };
  const users = DB.users.filter(u => u.status === 'Active' && (u.roles || []).length && !u.apiAccount);
  App.modal({ title: 'Schedule · ' + esc(r.name), sub: 'Leadership #16 · delivered inside DQI under “My Reports” (A-16)', size: 'md', body: `<div class="stack-14"><div class="form-grid" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px">
    ${UI.field({ l: 'Frequency', id: 'ld-sc-freq', v: s.freq, opts: ['Daily', 'Weekly', 'Monthly'] })}${UI.field({ l: 'Day (weekly / monthly)', id: 'ld-sc-day', v: s.day, opts: ['Monday', 'Wednesday', 'Friday', '1', '15'] })}${UI.field({ l: 'Format', id: 'ld-sc-fmt', v: s.fmt, opts: ['Excel', 'PDF', 'CSV'] })}</div>
    <div><span class="lbl" style="font-size:12.5px;font-weight:600">Recipients (DQI users)</span><p class="faint" style="font-size:12px;margin-bottom:8px">Each recipient gets the output through their own data access; notifications carry a link only.</p><div class="ld-users">${users.map(u => `<label class="chk"><input type="checkbox" data-nu="${u.id}" ${(s.to || []).includes(u.id) ? 'checked' : ''}><span class="chk-b">${UI.i('check')}</span><span>${esc(u.name)} <small class="faint">${esc(u.org)}</small></span></label>`).join('')}</div></div></div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Save schedule', { kind: 'primary', icon: 'calendar', act: 'ld.rpSchedOk', data: { id: r.id } }) }); });
App.act('ld.rpSchedOk', el => { const r = DB.reports.find(x => x.id === el.dataset.id), m = document.querySelector('#modal-root .modal');
  const to = [...m.querySelectorAll('input[data-nu]:checked')].map(x => x.dataset.nu); if (!to.length) { App.toast('Pick at least one recipient', 'warn'); return; }
  const old = r.schedule ? `${r.schedule.freq} · ${r.schedule.fmt}` : 'Not scheduled'; r.schedule = { freq: m.querySelector('#ld-sc-freq').value, day: m.querySelector('#ld-sc-day').value, fmt: m.querySelector('#ld-sc-fmt').value, to };
  App.audit({ module: 'Reports', action: 'Scheduled report', ref: r.name, old, new: `${r.schedule.freq} · ${r.schedule.fmt} · ${to.length} recipient${to.length > 1 ? 's' : ''}` });
  App.closeModal(); App.render(); App.toast('Schedule saved', 'ok', 'Next run ' + App.fdt(nextRun(r.schedule))); });
App.act('ld.rpRunNow', el => { const r = DB.reports.find(x => x.id === el.dataset.id); if (!r || !r.schedule) return; const t = App.nowISO();
  const per = r.schedule.to.map(uid => { const u = DB.user(uid), n = runReport(r, DB.scope(u)).rows.length; DB.myReports.unshift({ id: 'MR-' + (9100 + DB.myReports.length), report: r.id, user: uid, t, fmt: r.schedule.fmt, rows: n });
    App.notify({ users: [uid], title: 'Scheduled report ready', text: `${r.name} · ${r.schedule.fmt}`, tone: 'info', go: '#/ld/reports' }); return { uid, n }; });
  r.runs = r.runs || []; r.runs.unshift({ t, per }); r.lastRun = t;
  App.sysAudit({ module: 'Reports', action: 'Ran scheduled report and stored output in My Reports', ref: r.name, new: per.map(p => `${DB.user(p.uid).name}: ${p.n} rows`).join('; ') });
  App.ui['ld.rpTab'] = 'saved'; App.render(); App.toast('Scheduled run complete', 'ok', `Placed in My Reports of ${per.length} recipient${per.length > 1 ? 's' : ''}, each through their own data access · recipients notified`); });
const mrRes = m => { const r = DB.reports.find(x => x.id === m.report); return r ? runReport(r, App.scope()) : null; };
App.act('ld.mrOpen', el => { const m = DB.myReports.find(x => x.id === el.dataset.id), r = m && DB.reports.find(x => x.id === m.report); if (!r) return; App.audit({ module: 'Reports', action: 'Opened report output', ref: `${r.name} · ${App.fdt(m.t)}` }); App.actions['ld.rpOpen']({ dataset: { id: r.id } }); });
App.act('ld.mrDl', el => { const m = DB.myReports.find(x => x.id === el.dataset.id), r = m && DB.reports.find(x => x.id === m.report); if (!r) return; const res = mrRes(m); App.download(`${r.name} ${m.t.slice(0, 10)}`, res.rows, expCols(res), { fmt: m.fmt, what: r.name }); });
const noteHref = n => n.target.startsWith('app:') ? H('app/' + n.target.slice(4)) : n.target.startsWith('flag:') ? H('flags') : n.target.startsWith('w:') ? H(n.target.slice(2).split('.')[0]) : '';
App.page('ld', 'reports', { title: 'Reports', ref: '#15–18', render() {
  const sc = App.scope(), tab = App.get('ld.rpTab', 'build'), reps = myReps(), mine = DB.myReports.filter(m => m.user === (App.dataUser() || {}).id).sort((a, b) => (a.t < b.t ? 1 : -1)), notes = visNotes();
  const tabs = UI.tabs('ld.rpTab', [['build', 'Report builder'], ['saved', 'Saved & scheduled', reps.length], ['mine', 'My Reports', mine.length], ['notes', 'Notes ' + UI.golive(), notes.length]], 'build');
  let body = '';
  if (tab === 'build') {
    const dsk = App.get('ld.rb.ds', 'applications'), ds = DS[dsk], run = JSON.parse(App.get('ld.rb.run', 'null') || 'null');
    const colsUI = ds.cols.map(c => c.g && sc.mode(c.g) === 'hide' ? `<label class="chk dis" data-tip="Restricted\nHidden by your data-access rule"><span class="chk-b"></span><span>${esc(c.l)} ${UI.restricted()}</span></label>` : UI.check({ k: `ld.rb.c.${dsk}.${c.k}`, on: c.def, l: esc(c.l) + (c.g && sc.mode(c.g) === 'mask' ? ' <span class="faint">(masked)</span>' : '') })).join('');
    let result = '';
    if (run && run.dataset === dsk) { const res = runReport(run, sc); EXP.rb = () => ({ name: `${ds.l} report`, rows: res.rows, cols: expCols(res) });
      result = UI.card({ title: 'Result', icon: 'list', flush: true, sub: `${App.num(res.rows.length)} rows · ${esc(filtText(run.filters))}${run.group ? ' · grouped by ' + run.group : ''}`, actions: UI.btn('Save & share', { sm: true, icon: 'check', act: 'ld.rbSave', disabled: App.previewing() }) + expBtn('rb'), body: (res.hidden ? `<div style="padding:0 20px 12px">${UI.callout('warn', `${res.hidden} restricted column${res.hidden > 1 ? 's' : ''} left out`, '', 'lock')}</div>` : '') + resTable(res, run, sc) }); }
    body = `<div class="ld-grid g-12" style="align-items:start">
      ${UI.card({ title: 'Build a report', icon: 'sliders', body: `<div class="stack-14">
        <label class="field"><span class="lbl">Dataset</span>${UI.select('ld.rb.ds', Object.entries(DS).map(([k, v]) => [k, v.l]), { def: 'applications' }).replace('sel-wrap', 'sel-wrap full')}</label>
        <div><span class="lbl" style="font-size:12.5px;font-weight:600">Columns <span class="faint" style="font-weight:400">· only fields you may see</span></span><div class="ld-cols mt-8">${colsUI}</div></div>
        <div class="grid g2" style="gap:10px">
          <label class="field"><span class="lbl">Board</span>${UI.select('ld.rb.board', [['', 'All Boards']].concat(sc.boards.map(b => [b, b])), { live: false }).replace('sel-wrap', 'sel-wrap full')}</label>
          <label class="field"><span class="lbl">State</span>${UI.select('ld.rb.state', [['', 'All States']].concat((sc.rule.states === '*' ? DB.states : DB.states.filter(s => sc.rule.states.includes(s.code))).map(s => [s.code, s.name])), { live: false }).replace('sel-wrap', 'sel-wrap full')}</label>
          ${ds.st ? `<label class="field"><span class="lbl">Status</span>${UI.select('ld.rb.status', [['', 'Any status']].concat(ds.st.map(s => [s, s])), { live: false }).replace('sel-wrap', 'sel-wrap full')}</label>` : ''}
          <label class="field"><span class="lbl">Group by</span>${UI.select('ld.rb.group', GROUPS.filter(g => g[0] !== 'status' || ds.st).filter(g => g[0] !== 'scheme' || ds.cols.some(c => c.k === 'scheme')), { live: false }).replace('sel-wrap', 'sel-wrap full')}</label>
        </div>
        ${UI.btn('Run report', { kind: 'primary', icon: 'play', act: 'ld.rbRun', cls: 'wide' })}</div>` })}
      <div>${result || UI.card({ body: UI.empty('filetext', 'Run the report to see the result', 'Pick a dataset, columns, filters and grouping. Results are calculated only on records you may see; restricted fields are never offered.') })}</div></div>`;
  } else if (tab === 'saved') {
    body = reps.length ? `<div class="stack-14">${reps.map(r => { const ds = DS[r.dataset] || DS.applications, own = r.owner === (App.dataUser() || {}).id, s = r.schedule;
      return UI.card({ title: esc(r.name), icon: 'filetext', sub: `${esc(ds.l)} · ${esc(filtText(r.filters))}${r.group ? ' · grouped by ' + r.group : ''} · owner ${esc((DB.user(r.owner) || {}).name || r.owner)}`,
        actions: UI.btn('Run', { sm: true, icon: 'play', act: 'ld.rpOpen', data: { id: r.id } }) + (own && App.can('schedule') && !App.previewing() ? UI.btn(s ? 'Edit schedule' : 'Schedule', { sm: true, icon: 'calendar', act: 'ld.rpSched', data: { id: r.id } }) : '') + (s && own && !App.previewing() ? UI.btn('Run schedule now', { sm: true, kind: 'subtle', icon: 'zap', act: 'ld.rpRunNow', data: { id: r.id }, tip: 'Demo: trigger the System runner now' }) : ''),
        body: `<div class="row wrap" style="margin-bottom:${(r.runs || []).length ? 12 : 0}px">${s ? UI.tag(`${s.freq}${s.freq === 'Daily' ? '' : ' · ' + s.day} · ${s.fmt}`, 'info', 'calendar') + `<span class="faint" style="font-size:12.5px">To ${s.to.map(x => esc((DB.user(x) || {}).name || x)).join(', ')} · next run ${App.fdt(nextRun(s))}</span>` : UI.tag('Not scheduled', 'neutral')}
          ${(r.shared || []).length ? `<span class="faint" style="font-size:12.5px">· shared with ${r.shared.map(x => esc((DB.role(x) || {}).name || x)).join(', ')}</span>` : ''}${r.lastRun ? `<span class="faint" style="font-size:12.5px">· last run ${App.fdt(r.lastRun)}</span>` : ''}</div>
          ${(r.runs || []).slice(0, 3).map(x => UI.sys(`Scheduled run stored the output under My Reports of ${x.per.map(p => `${esc(DB.user(p.uid).name)} (${App.num(p.n)} rows)`).join(', ')}, each through their own data access, and notified them (System #18).`, x.t)).join('')}` }); }).join('')}
      ${App.can('schedule') ? '' : UI.callout('info', 'Scheduling needs the schedule permission', 'Your role can run saved reports but not schedule them.', 'lock')}</div>` : UI.card({ body: UI.empty('filetext', 'No saved reports', 'Build a report and save it to see it here.') });
  } else if (tab === 'mine') {
    body = `${UI.callout('info', 'Scheduled outputs are delivered inside DQI (A-16)', 'Notifications carry a link only, never the data. Each output is calculated through the recipient’s own data access.', 'inbox')}<div class="mt">${UI.card({ title: 'My Reports', icon: 'inbox', flush: true, body: UI.table({ cls: 'dense', rows: mine, empty: 'No report outputs yet', cols: [
      { l: 'Report', r: m => `<b>${esc((DB.reports.find(r => r.id === m.report) || {}).name || m.report)}</b><small>${UI.mono(m.id)}</small>` }, { l: 'Run at', r: m => App.fdt(m.t), cls: 'nw' }, { l: 'Format', r: m => UI.tag(m.fmt, 'neutral', 'file') },
      { l: 'Rows', al: 'r', r: m => App.num(m.rows || (mrRes(m) || { rows: [] }).rows.length) }, { l: '', al: 'r', r: m => UI.btn('Open', { sm: true, kind: 'subtle', act: 'ld.mrOpen', data: { id: m.id } }) + (App.can('export') ? UI.btn('Download', { sm: true, icon: 'download', act: 'ld.mrDl', data: { id: m.id } }) : '') }] }) })}</div>`;
  } else {
    body = UI.card({ title: 'Notes visible to me', icon: 'msg', flush: true, sub: 'Notes on widgets and applications · add one with the note marker on any widget or record', body: UI.table({ cls: 'dense', rows: notes, empty: 'No notes', rowGo: noteHref, cols: [
      { l: 'On', r: n => `<b>${esc(n.label)}</b>` }, { l: 'Note', r: n => esc(n.text) }, { l: 'Author', r: n => UI.who(n.by, App.fdt(n.t), 28) }, { l: 'Visible to', r: n => `<small>${esc(visTo(n))}</small>` }] }) });
  }
  return `${UI.ph({ eyebrow: 'Analytics & Reports', title: 'Reports', sub: 'Build your own report, save and share it, schedule it, export it, and keep notes — always within your data access.' })}${tabs}${body}`;
} });

/* ======================================================================
   #19 Mobile Leadership View (PWA, A-15)
   ====================================================================== */
App.page('ld', 'mobile', { title: 'Mobile Leadership View', ref: '#19', render() {
  const src = location.href.split('#')[0] + '#/ld/overview';
  return `${UI.ph({ eyebrow: `Mobile ${UI.uc(1)}`, title: 'Mobile Leadership View', sub: 'Key dashboards on a phone: KPI tiles, flags, map and drill-down. The same DQI app, responsive below 760 px and installable to the home screen.' })}
    <div class="ld-phone-wrap">
      <div class="ld-phone"><iframe src="${esc(src)}" title="DQI on a phone — National Overview" loading="lazy"></iframe></div>
      <div class="stack" style="flex:1;min-width:300px;max-width:560px">
        ${UI.card({ title: 'Install to home screen', icon: 'phone', body: `<ol class="ld-steps"><li><span>Open DQI in the phone browser and sign in once (with MFA where your role needs it).</span></li><li><span><b>Android (Chrome):</b> menu ⋮ → <i>Install app</i>. <b>iPhone (Safari):</b> Share → <i>Add to Home Screen</i>.</span></li><li><span>Open DQI from the home-screen icon: it starts full-screen and goes straight to your landing dashboard after login.</span></li></ol>` })}
        ${UI.card({ title: 'Available on the phone', icon: 'grid', body: `<div class="grid g2" style="gap:10px">${[['KPI tiles', 'home', 'overview'], ['Flags', 'flag', 'flags'], ['Map', 'pin', 'map'], ['Drill-down', 'sort', 'drill']].map(([l, i, p]) => `<a class="doc" href="${H(p)}">${UI.i(i)}<span><b>${l}</b><small>Same data access as on the desktop</small></span></a>`).join('')}</div>` })}
        ${UI.callout('info', 'Installable web app, not an app-store app (A-15)', 'The mobile view is delivered as a responsive Progressive Web App. Data access, masking and audit work exactly as on the desktop; no data is stored on the phone beyond the session.', 'info')}
      </div>
    </div>`;
} });





/* the CEO cards as dashboard widgets (Dashboard builder: Target vs achievement, Who is delaying assessments, Problem index map) */
Dash.ceoW = {
  tva: (sc, f) => tvaBody(sc, f, 300),
  delay: (sc, f) => dlyCard(fd(sc, f), f),
  problem: (sc, f) => { const P = probIdx(sc, f);
    return Viz.map({ mode: 'custom', sc, f: {}, h: 300, vals: Object.fromEntries(P.ok.map(r => [r.s.code, r.idx])), fill: v => `color-mix(in srgb, ${v >= 60 ? '#B5473A' : v >= 35 ? '#C8902E' : '#5B84C4'} ${Math.round(25 + v * .65)}%, #F4F6F9)`,
      tip: (x, v) => v == null ? `${x.name}\nNot scored` : `${x.name} · problem index ${v}`, legendH: '<span><i style="background:#5B84C4"></i>Low</span><span><i style="background:#C8902E"></i>Medium</span><span><i style="background:#B5473A"></i>High</span>' }); }
};
})();
/* Super Admin: the regulator dashboard pages under #/sa/ (Super Admin has its own 'schemes' page, so the Division & Scheme dashboard is 'lschemes') */
['overview', 'pipeline', 'ageing', 'drill', 'app', 'entity', 'map', 'flags', 'insights', 'boards', 'crm', 'qsetu', 'complaints', 'reports', 'mobile'].forEach(id => App.alias('sa', id, 'ld', id));
App.alias('sa', 'lschemes', 'ld', 'schemes');
