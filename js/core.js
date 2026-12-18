/* QCI DQI prototype: core (router, shell, sign-in with MFA, access helpers, UI kit, charts).
 *
 * MODULE API (used by js/m-*.js)
 *   App.page(role, id, { title, ref, nav, render(params) -> html, mount?(root, params) })
 *        role: sa ba ld co sv ds fn api pub · or '*' for a page every staff role can open (Common sheet)
 *        URL: #/<role>/<id>/<param1>/...   `ref` = features-list row(s), e.g. '#1–3'  `nav` = nav id to highlight for detail pages
 *   App.alias(role, id, fromRole, fromId)  reuse another role's page
 *   App.act(name, fn(el, event))           click handler for [data-act="name"] (prefix with module: 'sa.save')
 *   App.go('#/ld/overview') · [data-go="#/..."] · App.render() · App.get(k, def) · App.set(k, v)
 *   App.toast(msg, tone, sub) · App.modal({title, sub, body, foot, size:'sm'|'md'|'lg'|'xl', keep}) · App.closeModal()
 *   App.drawer({title, sub, body, foot, width, keep}) · App.closeDrawer() · App.confirm({title, text, ok, tone, onOk})
 *   App.notify({roles, users, title, text, tone, go}) · App.audit({module, action, ref, old, new})
 *   App.user() · App.role() · App.now() · App.nowISO()
 *   ACCESS (always use these, never DB.apps directly, on any data screen):
 *     App.dataUser()   the user whose access applies (the previewed user during "View as user")
 *     App.scope()      DB.scope(App.dataUser())  -> {apps, entities, certs, ncs, invoices, tickets, complaints, leads, boards, schemes, rule, mode(g), none}
 *     App.can(perm)    view drill export schedule annotate admin (export is always false in preview)
 *     App.fv(group, value)  render a field by the rule: show → value · mask → masked · hide → "Restricted" badge
 *     App.fvt(group, value) same for exports/text: hide → null (leave the column out)
 *     App.previewing() true while an administrator previews another user (read-only)
 *   Formatting: App.inr(n) · App.num(n) · App.compact(n) · App.pct(n) · App.fd(d) · App.fds(d) · App.fdt(d) · App.ft(d) · App.ago(d)
 *   App.badge(role, navId, fn)
 *   UI.* returns HTML strings · UI.board(id) board chip · UI.golive() Go-Live tag · UI.restricted()
 *   Chart.line / Chart.bars / Chart.hbars / Chart.spark (single series) — multi-series & maps live in js/viz.js
 *   Delegated bindings: [data-bind=key] input → App.ui[key] (add data-live to re-render) · [data-tab][data-key] tabs/segments
 *                       [data-tip="Line 1\nLine 2"] tooltip · [data-cd="ISO"] live countdown
 */
(() => {
const App = window.App = { roles: {}, pages: {}, actions: {}, ui: {}, badges: {}, state: { role: null, user: null, page: null, params: [], viewAs: null, viewAsBack: null, a11y: { size: 0, contrast: false } } };
const UI = window.UI = {};
const Chart = window.Chart = { _d: {}, _n: 0 };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
App.$ = $; App.$$ = $$; App.esc = esc; UI.esc = esc;
App.fixImg = h => h;

/* ---------- demo clock: Mon 30 Nov 2026, 10:14 IST, ticking ---------- */
const BASE = new Date('2026-11-30T10:14:00+05:30').getTime(), T0 = Date.now();
App.now = () => new Date(BASE + (Date.now() - T0));
const IST = { timeZone: 'Asia/Kolkata' };
const toD = d => d instanceof Date ? d : (typeof d === 'string' ? DB.D(d.slice(0, 16)) : new Date(d));
const fmt = (d, o) => new Intl.DateTimeFormat('en-IN', Object.assign({}, IST, o)).format(toD(d));
App.nowISO = (addMs = 0) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', Object.assign({ year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, IST)).formatToParts(new Date(App.now().getTime() + addMs)).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; };
App.fd = d => d ? fmt(d, { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
App.fds = d => d ? fmt(d, { day: '2-digit', month: 'short' }) : '—';
App.ft = d => d ? fmt(d, { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase() : '—';
App.fdt = d => d ? App.fds(d) + ', ' + App.ft(d) : '—';
App.ago = d => { if (!d) return '—'; const m = Math.round((App.now() - toD(d)) / 60000);
  if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; const h = Math.round(m / 60); if (h < 24) return h + ' h ago';
  const dd = Math.floor(h / 24); return dd === 1 ? 'yesterday' : dd + ' days ago'; };
App.inr = (n, dec = 0) => (n < 0 ? '−' : '') + '₹' + Math.abs(+n || 0).toLocaleString('en-IN', { minimumFractionDigits: dec, maximumFractionDigits: dec });
App.num = n => (+n || 0).toLocaleString('en-IN');
App.pct = (n, dec = 1) => (+n || 0).toFixed(dec).replace(/\.0$/, '') + '%';
App.compact = n => { const a = Math.abs(n); return a >= 1e7 ? +(n / 1e7).toFixed(2) + ' Cr' : a >= 1e5 ? +(n / 1e5).toFixed(2) + ' L' : a >= 1e3 ? +(n / 1e3).toFixed(1) + 'K' : String(Math.round(n)); };
App.compactINR = n => '₹' + App.compact(n);
App.t = en => en;

/* ---------- icons ---------- */
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 16v-5M12 16V8M17 16V6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  shield: '<path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3z"/><path d="m9 12 2 2 4-4"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3 20 3M16 7l3 3M18 5l2 2"/>',
  building: '<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1M10 21v-3h4v3"/>',
  truck: '<path d="M3 6h11v10H3z"/><path d="M14 9h4l3 3v4h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5V8z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/>',
  filetext: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M8 13h8M8 17h6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  cr: '<path d="m9 6 6 6-6 6"/>', cd: '<path d="m6 9 6 6 6-6"/>', cl: '<path d="m15 6-6 6 6 6"/>', cu: '<path d="m6 15 6-6 6 6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  checkc: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 3 3 5-6"/>',
  alert: '<path d="M12 3.5 2.5 20h19L12 3.5z"/><path d="M12 10v4.5M12 17.5v.01"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>',
  upload: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  printer: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
  scan: '<path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2"/><path d="M8 8v8M11 8v8M14 8v8M17 8v8"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5z"/><path d="m3 13 9 5 9-5"/>',
  pin: '<path d="M12 21s7-6.3 7-12a7 7 0 0 0-14 0c0 5.7 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
  rupee: '<path d="M7 4h11M7 8h11M10 4c3 0 5 1.6 5 4s-2 4-5 4H7l7.5 8"/>',
  wallet: '<path d="M19 7V5a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V6"/><path d="M16 13.5h.01"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.6 4.5L20 16"/><path d="M20 20v-4h-4"/>',
  flask: '<path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7 15h10"/>',
  snow: '<path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17"/><path d="m9 4 3 2 3-2M9 20l3-2 3 2M4 10.5l1.2-3.4L2 6M20 13.5l-1.2 3.4L22 18M20 10.5l-1.2-3.4L22 6M4 13.5l1.2 3.4L2 18"/>',
  sprout: '<path d="M12 21v-9"/><path d="M12 12C12 7 8 4 3 4c0 5 4 8 9 8z"/><path d="M12 14c0-4 3-7 8-7 0 4-3 7-8 7z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  msg: '<path d="M21 12a8.5 8.5 0 0 1-12.5 7.5L3 21l1.5-5.5A8.5 8.5 0 1 1 21 12z"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V5M9 13v1M15 13v1M9.5 17h5"/><circle cx="12" cy="4" r="1"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="m14 6 4 4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  ar: '<path d="M5 12h14M13 6l6 6-6 6"/>', al: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  ext: '<path d="M7 17 17 7M8 7h9v9"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  scale: '<rect x="3" y="14" width="18" height="6" rx="1.5"/><path d="M7 14V9h10v5M12 9V6M9 4h6"/>',
  bank: '<path d="M3 10 12 4l9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18"/>',
  receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  book: '<path d="M4 4h6a3 3 0 0 1 3 3v14a2 2 0 0 0-2-2H4z"/><path d="M20 4h-6a3 3 0 0 0-3 3v14a2 2 0 0 1 2-2h7z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5M5 12h11"/>',
  swap: '<path d="M7 4 3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7"/>',
  play: '<path d="M7 4v16l13-8z"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
  clip: '<path d="m21 11-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  warehouse: '<path d="M3 21V9l9-5 9 5v12"/><path d="M7 21v-8h10v8M7 17h10"/>',
  coins: '<ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v4c0 1.7 2.7 3 6 3s6-1.3 6-3V7"/><path d="M9 14v3c0 1.7 2.7 3 6 3s6-1.3 6-3v-4c0-1.7-2.7-3-6-3"/>',
  inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5.5 5h13L21 13v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z"/>',
  route: '<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H17a3.5 3.5 0 0 0 0-7H7a3.5 3.5 0 0 1 0-7h8.5"/>',
  percent: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  headset: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/><path d="M19 20a3 3 0 0 1-3 2h-3"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  siren: '<path d="M7 18v-6a5 5 0 0 1 10 0v6"/><path d="M5 21h14M5 18h14M12 3v2M4.2 6.2l1.4 1.4M19.8 6.2l-1.4 1.4"/>',
  sort: '<path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/>',
  grip: '<circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/>',
  cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/>',
  return: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  thumb: '<path d="M7 10v11H4V10zM7 10l4-7a2 2 0 0 1 3 2l-1 5h6a2 2 0 0 1 2 2.3l-1.4 7A2 2 0 0 1 17.6 21H7"/>',
  whatsapp: '<path d="M20.5 11.7A8.5 8.5 0 0 1 7.9 19.2L3.5 20.5l1.3-4.2a8.5 8.5 0 1 1 15.7-4.6z"/><path d="M9 8.5c0 3 3.5 6.5 6.5 6.5l1-1.6-2-1-.9.8a4.6 4.6 0 0 1-2.3-2.3l.8-.9-1-2L9 8.5z"/>',
  merge: '<path d="M6 3v6a6 6 0 0 0 6 6h0a6 6 0 0 1 6 6"/><path d="M18 3v6a6 6 0 0 1-6 6"/><circle cx="6" cy="3" r="0.5"/>',
  database: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6M4 11.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  map: '<path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
  code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
  split: '<path d="M12 21v-7l-6-6M12 14l6-6M6 3v5h5M18 3v5h-5"/>'
};
UI.i = (name, cls = '') => `<svg class="i ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
UI.logo = (sz = 34) => `<span class="logo" style="width:${sz}px;height:${sz}px"><svg viewBox="0 0 24 24" class="i"><circle cx="12" cy="12" r="8.2"/><path d="m8.2 12.3 2.6 2.6 5-5.3"/><path d="M12 3.8v-1.6M12 21.8v-1.6M3.8 12H2.2M21.8 12h-1.6"/></svg></span>`;

/* ---------- personas & navigation (sidebar groups = features-list "Feature" column; item = [id, label, icon, ref, goLive]) ---------- */
const R = (name, sheet, user, home, nav, extra = {}) => Object.assign({ name, sheet, user, home, nav }, extra);
const WS = { g: 'My Workspace', items: [['mydash', 'My Dashboards', 'grid', 'Common #5'], ['helpdesk', 'Helpdesk', 'headset', 'Common #8']], common: true };
App.roles = {
  sa: R('QCI Super Admin', 'Super Admin', 'u-sa', 'home', [
    { g: 'Overview', items: [['home', 'Control Centre', 'home', '#1–23']] },
    { g: 'Regulator Dashboard', items: [['overview', 'National Overview', 'chart', 'Leadership #1'], ['drill', 'Drill-down', 'sort', 'Leadership #4–5'], ['map', 'GIS Map', 'pin', 'Leadership #7'], ['complaints', 'Complaints & Appeals', 'alert', 'Leadership #14']] },
    { g: 'User & Role Management', items: [['users', 'Users', 'users', '#1–3'], ['roles', 'Roles & Permissions', 'key', '#4']] },
    { g: 'Data Access Rules', items: [['access', 'Access Rules', 'shield', '#5'], ['viewas', 'View As User', 'eye', '#6']] },
    { g: 'Dashboard Administration', items: [['dashboards', 'Dashboards', 'grid', '#7–9'], ['kpis', 'KPI Library', 'chart', '#10'], ['embeds', 'Embedded Views', 'ext', '#11', 1]] },
    { g: 'Profile Configuration', items: [['profiles', 'Profile Designer', 'filetext', '#12']] },
    { g: 'Tracking Structure', items: [['tracking', 'Tracking Structures', 'route', '#13–15'], ['schemes', 'Schemes & Programmes', 'layers', '#16']] },
    { g: 'Masters & Data Setup', items: [['masters', 'Masters', 'book', 'PoC 5.0'], ['dataload', 'Data Load', 'upload', 'PoC 6.0']] },
    { g: 'Master Data (MDM)', items: [['mmatch', 'Match Review Queue', 'copy', 'Data Steward #1–2'], ['mgolden', 'Golden Records', 'building', 'PoC 23.0'], ['mpeople', 'People Records', 'user', 'Data Steward #6'], ['mrun', 'Matching Run', 'refresh', 'PoC 22.0'], ['mrules', 'Match Rules', 'sliders', 'PoC 22.0']] },
    { g: 'Delegated Administration', items: [['delegation', 'Board Delegation', 'building', '#17']] },
    { g: 'API Accounts', items: [['apiacc', 'API Accounts & Keys', 'link', '#18–20', 1]] },
    { g: 'Governance', items: [['audit', 'Audit Log', 'history', '#21'], ['review', 'Access Review', 'checkc', '#22', 1], ['adoption', 'Adoption Metrics', 'chart', '#23', 1]] }, WS]),
  ba: R('Board Administrator', 'Board Admin', 'u-ba', 'home', [
    { g: 'Overview', items: [['home', 'Board Home', 'home', '#1–5']] },
    { g: 'Board-scoped Administration', items: [['users', 'Board Users', 'users', '#1'], ['access', 'Board Access Rules', 'shield', '#2'], ['dashboards', 'Board Dashboards', 'grid', '#3'], ['review', 'Access Review', 'checkc', '#4', 1], ['audit', 'Board Audit Log', 'history', '#5']] }, WS]),
  ld: R('Leadership & Regulators', 'Leadership', 'u-ld', 'overview', [
    { g: 'Regulator Dashboard', items: [['overview', 'National Overview', 'home', '#1'], ['pipeline', 'Stage Pipeline', 'layers', '#2'], ['ageing', 'Ageing & SLA', 'clock', '#3'], ['drill', 'Drill-down', 'sort', '#4–5'], ['entity', 'Entity 360', 'building', '#6'], ['map', 'GIS Map', 'pin', '#7'], ['flags', 'Flags & Alerts', 'flag', '#8'], ['insights', 'Insight Highlights', 'bot', '#9', 1]] },
    { g: 'Board, Division & Scheme', items: [['boards', 'Board Dashboards', 'building', '#10'], ['schemes', 'Division & Scheme', 'layers', '#11'], ['crm', 'CRM Funnel', 'filter', '#12'], ['qsetu', 'Q-Setu Issues', 'headset', '#13'], ['complaints', 'Complaints & Appeals', 'alert', '#14']] },
    { g: 'Analytics & Reports', items: [['reports', 'Reports', 'filetext', '#15–18']] },
    { g: 'Mobile', items: [['mobile', 'Mobile View', 'phone', '#19']] }, WS]),
  co: R('Case Officer', 'Case Officer', 'u-co', 'queue', [
    { g: 'Operational Dashboard', items: [['queue', 'My Work Queue', 'inbox', '#1']] },
    { g: 'Application Capture', items: [['newapp', 'New Application', 'plus', '#3–4'], ['apps', 'Applications', 'filetext', '#5–7']] },
    { g: 'Certificates', items: [['certs', 'Certificates', 'qr', '#8–9']] },
    { g: 'Complaints', items: [['complaints', 'Complaints & Appeals', 'alert', '#10']] }, WS]),
  sv: R('Supervisor', 'Case Officer', 'u-sv', 'workload', [
    { g: 'Operational Dashboard', items: [['workload', 'Team Workload', 'users', '#2'], ['approvals', 'Approvals', 'checkc', '#5, #9'], ['apps', 'Applications', 'filetext', '#5–7']] }, WS]),
  ds: R('Data Steward', 'Data Steward', 'u-ds', 'match', [
    { g: 'Master Data Management', items: [['match', 'Match Review Queue', 'copy', '#1–2'], ['run', 'Matching Run', 'refresh', 'PoC 21.0'], ['golden', 'Golden Records', 'building', '#3, #5'], ['rules', 'Match Rules', 'sliders', '#4'], ['people', 'People Records', 'user', '#6', 1], ['masters', 'Reference Masters', 'book', '#7']] },
    { g: 'Data Quality', items: [['dq', 'Data Quality', 'checkc', '#8'], ['feeds', 'Feed Monitor', 'refresh', '#9'], ['rejected', 'Rejected Records', 'ban', '#10']] },
    { g: 'Governance', items: [['catalogue', 'Data Catalogue', 'book', '#11', 1], ['retention', 'Retention Schedule', 'clock', '#12', 1], ['migration', 'Migration Validation', 'upload', '#13', 1]] }, WS]),
  fn: R('Finance', 'Finance', 'u-fn', 'fees', [
    { g: 'Finance Dashboard', items: [['fees', 'Fee Collection', 'rupee', '#1'], ['ageing', 'Receivables Ageing', 'clock', '#2'], ['invoices', 'Invoices', 'receipt', '#3'], ['recon', 'Reconciliation', 'coins', '#4']] }, WS]),
  api: R('API Consumer', 'API Consumer', 'u-api', 'docs', [
    { g: 'Developer Portal', items: [['docs', 'API Documentation', 'book', '#1, #4–5', 1], ['sandbox', 'Sandbox & Samples', 'cpu', '#2', 1], ['usage', 'My Usage', 'chart', '#3', 1]] },
    { g: 'APIs', items: [['events', 'Event Subscriptions', 'send', '#6', 1]] }], { layout: 'dev' }),
  pub: R('Public', 'Public', null, 'home', [
    { g: 'Public Portal', items: [['home', 'Public Dashboard', 'home', '#1', 1], ['verify', 'Verify a Certificate', 'qr', '#2', 1], ['opendata', 'Open Data', 'download', '#3', 1]] }], { layout: 'public' })
};
/* "View as user" preview: the Leadership pages rendered with another user's access (Super Admin #6) */
App.roles.pv = Object.assign({}, App.roles.ld, { name: 'Preview', nav: App.roles.ld.nav.filter(g => !g.common) });
App.roleOrder = ['sa', 'ba', 'ld', 'co', 'sv', 'ds', 'fn', 'api', 'pub'];
App.roleIcon = { sa: 'shield', ba: 'building', ld: 'chart', co: 'filetext', sv: 'users', ds: 'copy', fn: 'rupee', api: 'cpu', pub: 'globe', pv: 'eye' };
/* DQI role → persona screen set (role switcher, Common #3) */
App.personaOf = { super_admin: 'sa', board_admin: 'ba', chair: 'ld', board_ceo: 'ld', board_officer: 'ld', division_head: 'ld', regulator: 'ld', ministry_viewer: 'ld', state_nodal: 'ld', case_officer: 'co', supervisor: 'sv', data_steward: 'ds', finance: 'fn', scheme_officer: 'co', assessor: 'co', committee: 'co', director: 'sv' };

App.page = (role, id, def) => { App.pages[role + '/' + id] = def; };
App.alias = (role, id, fromRole, fromId) => { App.pages[role + '/' + id] = { alias: [fromRole, fromId] }; };
App.act = (name, fn) => { App.actions[name] = fn; };
App.badge = (role, id, fn) => { App.badges[role + '/' + id] = fn; };
App.get = (k, d) => (k in App.ui ? App.ui[k] : d);
App.set = (k, v, rerender = true) => { App.ui[k] = v; if (rerender) App.render(); };
App.role = () => App.state.role;
App.user = () => App.state.user;
App.go = h => { if (location.hash === h) route(); else location.hash = h; };
const pageDef = (role, id) => { const r = role === 'pv' ? 'ld' : role; let d = App.pages[r + '/' + id] || (App.roles[role] && App.roles[role].layout !== 'public' ? App.pages['*/' + id] : null); if (d && d.alias) d = App.pages[d.alias[0] + '/' + d.alias[1]]; return d; };
App.pageDef = pageDef;
const navItem = (role, id) => { for (const g of App.roles[role].nav) for (const it of g.items) if (it[0] === id) return { g: g.g, it }; return null; };

/* ---------- access helpers (System #13 Central Access Enforcement; A-04, A-05) ---------- */
App.previewing = () => !!App.state.viewAs;
App.dataUser = () => App.state.viewAs ? DB.user(App.state.viewAs) : App.user();
App.scope = () => DB.scope(App.dataUser());
/* Board-aware labels: a user whose data access covers exactly one Board sees "NABL Overview", not "Regulator Dashboard · National Overview" */
App.oneBoard = () => { if (!['ld', 'pv'].includes(App.state.role) || !App.dataUser()) return null; const b = App.scope().rule.boards; return Array.isArray(b) && b.length === 1 ? b[0] : null; };
App.lbl = t => { const b = App.oneBoard(); return (b && { 'Regulator Dashboard': b + ' Dashboard', 'National Overview': b + ' Overview' }[t]) || t; };
/* landing page after sign-in or a role switch: the user's own choice (Common #5) → for a single-Board leadership user, the Board dashboard
   published to one of their roles (A-DA-03, role "Landing dashboard") → the persona's home screen */
App.landingFor = role => {
  const u = App.user(), home = App.roles[role].home; if (!u || role === 'pub' || !window.Dash) return home;
  const mine = Dash.forUser(u);
  if (role === 'sv' && (u.roles || []).includes('director')) return 'approvals';
  if (u.landingDash && mine.some(d => d.id === u.landingDash)) return 'dash/' + u.landingDash;
  /* a dashboard published to this user by name (e.g. a Ministry's scheme dashboard) is their landing page */
  const named = role === 'ld' ? mine.find(d => (d.users || []).includes(u.id)) : null; if (named) return 'dash/' + named.id;
  const b = role === 'ld' ? App.oneBoard() : null; if (!b) return home;
  const lands = (u.roles || []).filter(r => App.personaOf[r] === 'ld').map(r => (DB.role(r) || {}).landing);
  const d = mine.find(x => x.board === b && lands.includes(x.name)) || (lands.includes('Board Dashboard') && mine.find(x => x.board === b));
  return d ? 'dash/' + d.id : home;
};
/* a persona / role switch starts clean: filters, tabs and selections of the previous screens are not carried over */
App.resetUi = () => { Object.keys(App.ui).forEach(k => delete App.ui[k]); };
App.can = p => !(App.previewing() && p === 'export') && DB.can(App.dataUser(), p);
UI.restricted = () => `<span class="restricted" data-tip="Restricted\nHidden by your data-access rule">${UI.i('lock')}Restricted</span>`;
const maskStr = v => { const s = String(v ?? ''); if (!s) return '—'; if (s.includes('@')) { const [a, b] = s.split('@'); return a[0] + '•••@' + b; } if (s.length <= 4) return '••••';
  return s.split(' ').length > 1 && !/\d/.test(s) ? s.split(' ').map(w => w[0] + '•'.repeat(Math.max(2, w.length - 1))).join(' ') : s.slice(0, 2) + '•'.repeat(Math.min(8, s.length - 4)) + s.slice(-2); };
App.mask = maskStr;
App.fv = (g, v) => { const m = App.scope().mode(g); return m === 'hide' ? UI.restricted() : m === 'mask' ? `<span class="masked" data-tip="Masked\nPartly hidden by your data-access rule">${esc(maskStr(v))}</span>` : (v === '' || v == null ? '—' : esc(v)); };
App.fvh = (g, html, raw) => { const m = App.scope().mode(g); return m === 'hide' ? UI.restricted() : m === 'mask' ? `<span class="masked">${esc(maskStr(raw))}</span>` : html; };
App.fvt = (g, v) => { const m = App.scope().mode(g); return m === 'hide' ? null : m === 'mask' ? maskStr(v) : v; };

App.signIn = (role, uid) => {
  const r = App.roles[role];
  App.state.role = role;
  if (role === 'pub') { App.state.user = null; return; }
  const want = uid ? DB.user(uid) : null, cur = App.state.user;
  /* keep the signed-in user when they hold a DQI role for this persona (role switcher) */
  if (want) App.state.user = want;
  else if (!(cur && (cur.roles || []).some(x => App.personaOf[x] === role))) App.state.user = DB.user(r.user);
};
App.personasOf = u => [...new Set((u && u.roles || []).map(r => App.personaOf[r]).filter(Boolean))];
App.startPreview = (uid, page = 'overview') => {
  const u = DB.user(uid); if (!u) return;
  App.state.viewAsBack = location.hash; App.state.viewAs = uid;
  App.audit({ module: 'View as user', action: 'Previewed access of user (read-only)', ref: u.name });
  App.go('#/pv/' + page);
};
App.endPreview = () => { const back = App.state.viewAsBack || '#/sa/viewas'; App.state.viewAs = null; App.state.viewAsBack = null; shellFor = null; App.go(back); };

/* ---------- router ---------- */
let shellFor = null;
function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  closeAll();
  if (!parts.length || parts[0] === 'login') { App.state.viewAs = null; return renderBare('core', 'login'); }
  let role = parts[0];
  if (!App.roles[role]) return App.go('#/login');
  if (role === 'pv' && !App.state.viewAs) return App.go('#/sa/viewas');
  if (role !== 'pv' && App.state.viewAs) { App.state.viewAs = null; App.state.viewAsBack = null; }
  if (role === 'pv') { if (!App.state.user || App.state.role !== 'sa' && App.state.role !== 'ba' && App.state.role !== 'pv') App.signIn('sa'); App.state.role = 'pv'; }
  else if (App.state.role !== role || (!App.state.user && role !== 'pub')) App.signIn(role);   /* deep links open as that persona's demo user */
  App.state.page = parts[1] || App.roles[role].home;
  App.state.params = parts.slice(2);
  const key = role + ':' + (App.state.user ? App.state.user.id : '') + ':' + (App.state.viewAs || '');
  if (shellFor !== key || !$('#page')) renderShell(key);
  renderPage(true);
  maybeConsent();
}
function renderBare(role, id) {
  shellFor = null;
  const d = pageDef(role, id);
  $('#app').innerHTML = d ? d.render([]) : '';
  document.title = (d && d.title ? d.title + ' · ' : '') + 'QCI DQI';
  if (d && d.mount) d.mount($('#app'), []);
  window.scrollTo(0, 0);
}

/* ---------- shell ---------- */
const navHTML = (role, r) => r.nav.map(g => `
  <div class="nav-g"><div class="nav-gl">${esc(App.lbl(g.g))}</div>
  ${g.items.map(([id, label, icon, ref, gl]) => `<a class="nav-i" href="#/${role}/${id}" data-nav="${id}" title="Features list: ${esc(g.common ? 'Common' : r.sheet)} ${esc(ref)}${gl ? ' · Go-Live release' : ''}">${UI.i(icon)}<span>${esc(App.lbl(label))}</span>${gl ? '<i class="gl-dot" aria-label="Go-Live release"></i>' : ''}<em class="nav-c" data-badge="${role}/${id}"></em></a>`).join('')}
  </div>`).join('');
function renderShell(key) {
  const role = App.state.role, r = App.roles[role], u = App.user();
  shellFor = key;
  document.body.classList.toggle('previewing', role === 'pv');
  if (r.layout === 'public') { $('#app').innerHTML = publicShell(r); return; }
  const pv = role === 'pv' ? DB.user(App.state.viewAs) : null;
  $('#app').innerHTML = `
  <div class="shell ${r.layout === 'dev' ? 'dev' : ''}">
    <aside class="side" id="side">
      <a class="brand" href="#/${role}/${r.home}">${UI.logo()}<span><b>DQI</b><small>${r.layout === 'dev' ? 'Developer Portal · QCI' : 'Quality Council of India'}</small></span></a>
      ${pv ? `<div class="me pv-me">${UI.avatar(pv.name, 40)}<div><b>${esc(pv.name)}</b><small>${esc(pv.title)}</small></div></div>`
           : `<div class="me">${UI.avatar(u.name, 40)}<div><b>${esc(u.name)}</b><small>${esc(u.title)}</small></div></div>`}
      <div class="role-pill">${UI.i(App.roleIcon[role])}${esc(pv ? 'Preview · read-only' : r.name)}</div>
      <nav class="nav" aria-label="Modules">${navHTML(role, r)}</nav>
      <div class="side-foot"><span class="pulse"></span>Prototype · sample data<br><small><i class="gl-dot"></i> = Go-Live release · others Pilot</small></div>
    </aside>
    <div class="main">
      ${pv ? `<div class="pv-bar">${UI.i('eye')}<span><b>Previewing as ${esc(pv.name)}</b> · ${esc(pv.title)} — exactly what this user sees. Read-only; export is disabled. This preview is recorded in the audit log.</span>${UI.btn('Exit preview', { kind: 'light', sm: true, act: 'core.endPreview', icon: 'x' })}</div>` : ''}
      <header class="top">
        <button class="icon-btn menu-btn" data-act="core.menu" aria-label="Menu">${UI.i('list')}</button>
        <div class="crumbs" id="crumbs"></div>
        ${r.layout === 'dev' || pv ? '' : `<label class="gsearch" title="Common #6 · Global Search">${UI.i('search')}<input type="search" id="gsearch" placeholder="Search application ID, entity, certificate, PAN / GSTIN / HFR…" value="${esc(App.get('gs.q', ''))}"></label>`}
        <div class="top-r">
          <span class="asof" id="asof" data-tip="Data refresh\nDashboard metrics refresh within 15 minutes (A-10)">${UI.i('refresh')}<span></span></span>
          ${pv ? '' : `<button class="demo-sw" data-act="core.roleMenu" title="Demo only: switch between personas"><span class="demo-tag">Demo</span><span class="ds-l">Persona</span>${UI.i('cd')}</button>`}
          ${r.layout === 'dev' || pv ? '' : `<button class="icon-btn" data-act="core.help" aria-label="Help for this screen" title="Help & training (Common #9 · Go-Live)">${UI.i('help')}</button>`}
          <button class="icon-btn bell" data-act="core.bell" aria-label="Notifications">${UI.i('bell')}<span class="bell-n" id="bellN"></span></button>
          <button class="user-btn" data-act="core.userMenu" aria-label="Account">${UI.avatar(u.name, 34)}</button>
        </div>
      </header>
      <main class="page" id="page"></main>
    </div>
    <div class="side-ov" data-act="core.menu"></div>
  </div>`;
}
function publicShell(r) {
  const a = App.state.a11y;
  return `<div class="pub ${a.contrast ? 'hc' : ''}" style="--fs:${[1, 1.12, 1.25][a.size]}">
    <div class="gov-strip"><span>Government of India · Quality Council of India</span><span class="a11y" role="group" aria-label="Accessibility controls (Public #4)">
      <button data-act="core.a11y" data-k="size" data-v="0" class="${a.size === 0 ? 'on' : ''}" aria-label="Normal text">A</button><button data-act="core.a11y" data-k="size" data-v="1" class="${a.size === 1 ? 'on' : ''}" aria-label="Larger text">A+</button><button data-act="core.a11y" data-k="size" data-v="2" class="${a.size === 2 ? 'on' : ''}" aria-label="Largest text">A++</button>
      <button data-act="core.a11y" data-k="contrast" class="${a.contrast ? 'on' : ''}" aria-label="High contrast">${UI.i('eye')}High contrast</button><a href="#pub-main" class="skip">Skip to content</a></span></div>
    <header class="pub-top">
      <a class="brand dark" href="#/pub/home">${UI.logo(40)}<span><b>DQI Public Portal</b><small>Accreditation & certification statistics · Quality Council of India</small></span></a>
      <nav class="pub-nav" aria-label="Public portal">${r.nav[0].items.map(([id, label, icon]) => `<a href="#/pub/${id}" data-nav="${id}">${UI.i(icon)}<span>${esc(label)}</span></a>`).join('')}</nav>
      <button class="demo-sw" data-act="core.roleMenu" title="Demo only"><span class="demo-tag">Demo</span>${UI.i('cd')}</button>
    </header>
    <main class="page pub-page" id="page" tabindex="-1"><span id="pub-main"></span></main>
    <footer class="pub-foot"><span>Aggregated, anonymised statistics only · counts below 5 are suppressed (A-17) · Go-Live release</span><span>Prototype · sample data</span></footer>
  </div>`;
}
function renderPage(fresh) {
  const role = App.state.role, id = App.state.page, d = pageDef(role, id);
  const page = $('#page'); if (!page) return;
  Chart._d = {};
  const navId = (d && d.nav) || id;
  $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === navId));
  const ni = navItem(role, navId) || navItem(role === 'pv' ? 'ld' : role, navId);
  let html;
  const noAccess = (role === 'ld' || role === 'pv') && App.scope().none && !(d && d.common);
  try { html = noAccess ? UI.noAccess() : d ? d.render(App.state.params) : notBuilt(ni); }
  catch (e) { console.error(e); html = UI.callout('bad', 'This screen failed to render', esc(e.message)); }
  page.innerHTML = html;
  if (fresh) { page.classList.remove('enter'); void page.offsetWidth; page.classList.add('enter'); window.scrollTo(0, 0); }
  const crumbs = $('#crumbs');
  if (crumbs) crumbs.innerHTML = ni ? `<span>${esc(App.roles[role].name)}</span>${UI.i('cr')}<span>${esc(App.lbl(ni.g))}</span>${UI.i('cr')}<b>${esc(id === 'dash' && DB.dashboard(App.state.params[0]) ? DB.dashboard(App.state.params[0]).name : App.lbl((d && d.title) || ni.it[1]))}</b>` : (d && d.title ? `<b>${esc(App.lbl(d.title))}</b>` : '');
  document.title = App.lbl((d && d.title) || (ni && ni.it[1]) || 'DQI') + ' · QCI DQI';
  if (d && d.mount && !noAccess) { try { d.mount(page, App.state.params); } catch (e) { console.error(e); } }
  Chart.drawAll(page);
  refreshChrome();
  tick();
  document.body.classList.remove('menu-open');
  document.body.classList.toggle('on-search', id === 'search');
}
UI.noAccess = () => `<div class="noaccess">${UI.empty('lock', 'No data access has been assigned to you yet', 'Your account is active, but an administrator has not yet given you a data-access rule. Until then DQI shows no data (access is denied by default). Contact your Board administrator or the DQI helpdesk.')}
  <div class="na-act">${UI.btn('Raise a helpdesk ticket', { kind: 'primary', icon: 'headset', go: '#/' + (App.state.role === 'pv' ? 'sa/viewas' : App.state.role + '/helpdesk') })}</div></div>`;
function notBuilt(ni) {
  return UI.ph({ title: ni ? ni.it[1] : 'Screen' }) + UI.card({ body: UI.empty('box', 'Screen in progress', 'This module is being built.') });
}
App.render = () => {
  const ae = document.activeElement, key = ae && ae.dataset ? ae.dataset.bind : null;
  let sel = null; try { sel = [ae.selectionStart, ae.selectionEnd]; } catch (e) { }
  const sy = window.scrollY;
  renderPage(false);
  window.scrollTo(0, sy);
  if (key) { const el = $(`#page [data-bind="${key}"]`) || $(`[data-bind="${key}"]`); if (el) { el.focus(); try { if (sel && sel[0] != null) el.setSelectionRange(sel[0], sel[1]); } catch (e) { } } }
};
App.reshell = () => { shellFor = null; route(); };
function refreshChrome() {
  $$('[data-badge]').forEach(el => { const f = App.badges[el.dataset.badge]; const n = f ? f() : 0; el.textContent = n ? n : ''; el.classList.toggle('show', !!n); });
  const bn = $('#bellN'); if (bn) { const n = myNotifs().filter(x => !x.read).length; bn.textContent = n || ''; bn.classList.toggle('show', !!n); }
}
App.refreshChrome = refreshChrome;
const myNotifs = () => { const u = App.user(); return DB.notifs.filter(n => n.roles.includes(App.state.role) || (u && (n.users || []).includes(u.id))); };
function tick() {
  const a = $('#asof span'); if (a) { const t = DB.D(DB.asOf()); const m = Math.max(1, Math.round((App.now() - t) / 60000)); a.textContent = 'Data as of ' + App.ft(t) + ' · ' + m + ' min ago'; }
  $$('[data-cd]').forEach(el => {
    const ms = toD(el.dataset.cd) - App.now(), neg = ms < 0, a = Math.abs(ms);
    const h = Math.floor(a / 3600000), m = Math.floor(a % 3600000 / 60000), s = Math.floor(a % 60000 / 1000);
    el.textContent = (neg ? (el.dataset.over || 'Overdue ') : '') + (h ? h + 'h ' : '') + String(m).padStart(h ? 2 : 1, '0') + 'm ' + (el.dataset.nosec !== undefined ? '' : String(s).padStart(2, '0') + 's');
    const warn = +(el.dataset.warn || 0) * 60000;
    el.classList.toggle('cd-bad', neg); el.classList.toggle('cd-warn', !neg && warn && ms < warn);
  });
}

/* ---------- overlays: toast, modal, drawer, confirm, popover, tooltip ---------- */
App.toast = (msg, tone = 'ok', sub = '') => {
  const ic = { ok: 'checkc', bad: 'alert', warn: 'alert', info: 'info', frozen: 'snow' }[tone] || 'info';
  const el = document.createElement('div'); el.className = 'toast t-' + tone;
  el.innerHTML = `<span class="t-ic">${UI.i(ic)}</span><div><b>${msg}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  $('#toasts').appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 350); }, 4200);
};
App.modal = ({ title, sub = '', body = '', foot = '', size = 'md', cls = '', keep = false }) => {
  const root = $('#modal-root');
  if (keep && root.classList.contains('open') && $('.modal', root)) {   // refresh in place (no re-open animation)
    const m = $('.modal', root), b = $('.modal-b', m), st = b.scrollTop;
    $('.modal-h > div', m).innerHTML = `<h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}`; b.innerHTML = (body);
    const f = $('.modal-f', m); if (f) f.innerHTML = foot; b.scrollTop = st; return m;
  }
  root.innerHTML = `<div class="ov-bg" data-close="modal"><div class="modal ${size} ${cls}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="modal-h"><div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}</div><button class="icon-btn" data-close="modal" aria-label="Close">${UI.i('x')}</button></div>
    <div class="modal-b">${(body)}</div>${foot ? `<div class="modal-f">${foot}</div>` : ''}</div></div>`;
  root.classList.add('open'); document.body.classList.add('noscroll');
  const m = $('.modal', root); const f = $('input,select,textarea', m); if (f && !f.readOnly) setTimeout(() => f.focus(), 60);
  return m;
};
App.closeModal = () => { const r = $('#modal-root'); r.classList.remove('open'); r.innerHTML = ''; if (!$('#drawer-root').classList.contains('open')) document.body.classList.remove('noscroll'); };
App.drawer = ({ title, sub = '', body = '', foot = '', width = 560, keep = false }) => {
  const root = $('#drawer-root');
  if (keep && root.classList.contains('open') && $('.drawer', root)) {   // refresh in place (no slide-in)
    const d = $('.drawer', root), b = $('.drawer-b', d), st = b.scrollTop;
    $('.drawer-h > div', d).innerHTML = `<h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}`; b.innerHTML = (body);
    const f = $('.drawer-f', d); if (f) f.innerHTML = foot; b.scrollTop = st; return d;
  }
  root.innerHTML = `<div class="ov-bg" data-close="drawer"><aside class="drawer" style="width:min(${width}px,100vw)" role="dialog" aria-label="${esc(title)}">
    <div class="drawer-h"><div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}</div><button class="icon-btn" data-close="drawer" aria-label="Close">${UI.i('x')}</button></div>
    <div class="drawer-b">${(body)}</div>${foot ? `<div class="drawer-f">${foot}</div>` : ''}</aside></div>`;
  root.classList.add('open'); document.body.classList.add('noscroll');
  return $('.drawer', root);
};
App.closeDrawer = () => { const r = $('#drawer-root'); r.classList.remove('open'); r.innerHTML = ''; if (!$('#modal-root').classList.contains('open')) document.body.classList.remove('noscroll'); };
let confirmFn = null;
App.confirm = ({ title, text, ok = 'Confirm', tone = 'primary', onOk }) => {
  confirmFn = onOk;
  App.modal({ title, size: 'sm', body: `<p class="confirm-t">${text}</p>`,
    foot: UI.btn('Cancel', { kind: 'ghost', attrs: 'data-close="modal"' }) + UI.btn(ok, { kind: tone, act: 'core.confirmOk' }) });
};
App.act('core.confirmOk', () => { const f = confirmFn; confirmFn = null; App.closeModal(); if (f) f(); });
function closeAll() { App.closeModal && $('#modal-root') && App.closeModal(); $('#drawer-root') && App.closeDrawer(); closePop(); }
let popEl = null;
App.pop = (anchor, html, cls = '') => {
  closePop();
  popEl = document.createElement('div'); popEl.className = 'pop ' + cls; popEl.innerHTML = (html); document.body.appendChild(popEl);
  const r = anchor.getBoundingClientRect(), pw = popEl.offsetWidth;
  popEl.style.top = (r.bottom + window.scrollY + 8) + 'px';
  popEl.style.left = Math.max(12, Math.min(window.innerWidth - pw - 12, r.right - pw)) + 'px';
  return popEl;
};
function closePop() { if (popEl) { popEl.remove(); popEl = null; } }
App.closePop = closePop;



/* ---------- top-bar search: suggestions as you type + "did you mean" (Common #6) ---------- */
const lev = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
let vocab = null, vocabKey = '';
const getVocab = sc => { const k = (sc.user ? sc.user.id : '') + sc.apps.length; if (vocab && vocabKey === k) return vocab; const w = new Set();
  DB.boards.forEach(b => w.add(b.id.toLowerCase())); DB.schemes.forEach(x => x.name.toLowerCase().split(/[^a-z0-9]+/).forEach(t => t.length > 3 && w.add(t))); DB.states.forEach(x => { w.add(x.name.toLowerCase()); x.d.forEach(d => w.add(d.name.toLowerCase())); });
  if (sc.mode('entity') === 'show') sc.entities.forEach(e => e.name.toLowerCase().split(/[^a-z0-9]+/).forEach(t => t.length > 3 && w.add(t)));
  ['hospital', 'laboratory', 'certificate', 'calibration', 'testing', 'medical', 'assessment', 'accreditation', 'hba1c', 'suspended', 'withdrawn'].forEach(t => w.add(t));
  vocabKey = k; return (vocab = [...w]); };
const correct = q => { const sc = App.scope(), V = getVocab(sc); let changed = false;
  const out = q.toLowerCase().split(/\s+/).map(t => { if (t.length < 4 || V.includes(t) || /\d/.test(t)) return t; let best = null, bd = 3; V.forEach(v => { const d = lev(t, v); if (d < bd) { bd = d; best = v; } }); if (best && bd <= (t.length > 6 ? 2 : 1)) { changed = true; return best; } return t; }).join(' ');
  return changed ? out : null; };
const suggest = q => {
  const sc = App.scope(), Q = q.trim(), U = Q.toUpperCase(), L = Q.toLowerCase(), out = [], role = App.state.role, R0 = role === 'pv' ? 'ld' : role;
  if (Q.length < 2) return out;
  App.roles[role].nav.forEach(g => g.items.forEach(([id, label, icon]) => { if (label.toLowerCase().includes(L)) out.push({ g: 'Go to', icon, label, sub: g.g, go: `#/${role}/${id}` }); }));
  DB.boards.filter(b => sc.boards.includes(b.id) && (b.id.toLowerCase().startsWith(L) || b.full.toLowerCase().includes(L))).slice(0, 2).forEach(b => out.push({ g: 'Board', icon: 'building', label: b.id, sub: b.full, go: App.pages['ld/drill'] && ['ld', 'pv', 'sa'].includes(role) ? `#/${role}/drill/${b.id}` : `#/${R0}/search/${encodeURIComponent(b.id)}` }));
  DB.schemes.filter(x => sc.schemes.includes(x.id) && x.name.toLowerCase().includes(L)).slice(0, 3).forEach(x => out.push({ g: 'Scheme', icon: 'layers', label: x.name, sub: x.board + ' · ' + x.std, go: ['ld', 'pv', 'sa'].includes(role) ? `#/${role}/drill/${x.board}/${x.id}` : `#/${R0}/search/${encodeURIComponent(x.name)}` }));
  if (U.length >= 3) sc.apps.filter(a => a.id.includes(U)).slice(0, 4).forEach(a => out.push({ g: 'Applications', icon: 'filetext', label: a.id, sub: (sc.mode('entity') === 'show' ? ((DB.entity(a.entity) || {}).name || '') + ' · ' : '') + a.status, go: App.pages[(role === 'pv' ? 'ld' : role) + '/app'] ? `#/${role}/app/${a.id}` : `#/${R0}/search/${a.id}` }));
  if (L.length >= 3 && sc.mode('entity') === 'show') sc.entities.filter(e => e.name.toLowerCase().includes(L) || e.id.includes(U) || (sc.mode('ids') === 'show' && (e.pan === U || e.gstin === U))).slice(0, 4).forEach(e => out.push({ g: 'Entities', icon: 'building', label: e.name, sub: e.id + ' · ' + e.boards.join(' + '), go: `#/${R0}/search/${encodeURIComponent(e.id)}` }));
  if (U.length >= 3) sc.certs.filter(c => c.no.toUpperCase().includes(U)).slice(0, 3).forEach(c => out.push({ g: 'Certificates', icon: 'qr', label: c.no, sub: c.status + ' · valid to ' + App.fd(c.to), go: `#/${R0}/search/${encodeURIComponent(c.no)}` }));
  return out.slice(0, 12);
};
let gsSel = -1, gsItems = [];
const gsRender = inp => {
  const box = inp.closest('.gsearch, .sr-box'); let pop = box.querySelector('.gs-pop'); const q = inp.value;
  if (!q.trim()) { if (pop) pop.remove(); return; }
  gsItems = suggest(q); const fix = gsItems.length < 3 ? correct(q) : null;
  if (!pop) { pop = document.createElement('div'); pop.className = 'gs-pop'; box.appendChild(pop); }
  let g0 = '', i = 0;
  pop.innerHTML = (fix ? `<button class="gs-fix" data-gsq="${esc(fix)}">${UI.i('search')}<span>Did you mean <b>${esc(fix)}</b>?</span></button>` : '')
    + gsItems.map(x => { const h = x.g !== g0 ? `<div class="gs-g">${esc(x.g)}</div>` : ''; g0 = x.g; return h + `<button class="gs-i ${i === gsSel ? 'on' : ''}" data-gsi="${i++}">${UI.i(x.icon)}<span><b>${esc(x.label)}</b><small>${esc(x.sub)}</small></span></button>`; }).join('')
    + `<button class="gs-all" data-gsq="${esc(q)}">${UI.i('search')}<span>Search everything for “${esc(q)}”</span><kbd>Enter</kbd></button>`;
};
const gsClose = () => { const p = $('.gs-pop'); if (p) p.remove(); gsSel = -1; };
const gsGoQuery = q => { gsClose(); const i = $('#gsearch'); if (i) i.value = q; App.ui['cm.sq'] = q; App.ui['cm.lim'] = 25; App.ui['gs.q'] = q; if (q.trim()) App.go('#/' + (App.state.role === 'pv' ? 'ld' : App.state.role) + '/search/' + encodeURIComponent(q.trim())); };
document.addEventListener('input', e => { if (e.target.id === 'gsearch' || e.target.id === 'cm-sq') { gsSel = -1; gsRender(e.target); } });
document.addEventListener('keydown', e => { if (e.target.id !== 'gsearch' && e.target.id !== 'cm-sq') return; if (e.key === 'Enter' && gsSel < 0) gsClose();
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); gsSel = Math.max(-1, Math.min(gsItems.length - 1, gsSel + (e.key === 'ArrowDown' ? 1 : -1))); gsRender(e.target); }
  else if (e.key === 'Enter' && gsSel >= 0 && gsItems[gsSel]) { e.preventDefault(); e.stopImmediatePropagation(); const it = gsItems[gsSel]; gsClose(); App.go(it.go); }
  else if (e.key === 'Escape') gsClose(); }, true);
document.addEventListener('mousedown', e => { const b = e.target.closest('[data-gsi],[data-gsq]'); if (b) { e.preventDefault(); if (b.dataset.gsq != null) gsGoQuery(b.dataset.gsq); else { const it = gsItems[+b.dataset.gsi]; gsClose(); App.go(it.go); } return; } if (!e.target.closest('.gsearch, .sr-box')) gsClose(); });
App.correct = correct;

/* ---------- notifications & audit (System #17 Immutable Audit Logging) ---------- */
App.notify = ({ roles = [], users = [], title, text = '', tone = 'info', go = '' }) => { DB.notifs.unshift({ id: DB.uid('n'), roles, users, title, text, tone, go, t: App.nowISO(), read: false }); refreshChrome(); };
App.audit = ({ module, action, ref = '', old = '—', new: nv = '—', board = null }) => {
  const u = App.user();
  DB.audit.unshift({ t: App.nowISO(), user: u ? u.name : 'System', uid: u ? u.id : null, role: App.state.role, module, action, ref, old, new: nv, board: board || (u && u.board) || null });
};
App.sysAudit = ({ module, action, ref = '', old = '—', new: nv = '—', board = null }) => DB.audit.unshift({ t: App.nowISO(), user: 'System', role: 'system', module, action, ref, old, new: nv, board });


/* ---------- export (Leadership #17; A-05): hidden columns are left out, masked ones masked, every export audited ---------- */
/* cols: [{k, l, g?(field group), v?(row)=>value}] · fmt: 'csv' (Excel/CSV open it) */
App.download = (name, rows, cols, { what = name, fmt = 'CSV' } = {}) => {
  if (!App.can('export')) { App.toast('Export not allowed', 'bad', App.previewing() ? 'Export is disabled in preview' : 'Your role has no export permission'); return false; }
  const keep = cols.filter(c => !c.g || App.scope().mode(c.g) !== 'hide');
  const val = (c, r) => { let v = c.v ? c.v(r) : r[c.k]; if (c.g && App.scope().mode(c.g) === 'mask') v = App.mask(v); return v == null ? '' : String(v); };
  const csv = [keep.map(c => c.l)].concat(rows.map(r => keep.map(c => val(c, r)))).map(r => r.map(x => /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x).join(',')).join('\n');
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = name.replace(/[^\w.-]+/g, '_') + '.csv'; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { }
  const left = cols.length - keep.length;
  App.audit({ module: 'Export', action: `Exported ${what} (${fmt})`, ref: what, new: rows.length + ' rows' + (left ? ` · ${left} restricted column${left > 1 ? 's' : ''} left out` : '') });
  App.toast(`Exported ${App.num(rows.length)} rows`, 'ok', (left ? `${left} restricted column${left > 1 ? 's were' : ' was'} left out · ` : '') + 'Recorded in the audit log');
  return true;
};


/* ---------- session timeout (PoC 1.0): automatic sign-out after inactivity, with a 60-second warning ---------- */
App.SESSION_MIN = 15;
let idleAt = Date.now(), idleWarn = false;
['mousemove', 'keydown', 'click', 'scroll'].forEach(ev => document.addEventListener(ev, () => { idleAt = Date.now(); if (idleWarn) { idleWarn = false; App.closeModal(); } }, { passive: true }));
setInterval(() => { if (!App.state.user || App.state.role === 'pub') return; const idle = (Date.now() - idleAt) / 1000, lim = App.SESSION_MIN * 60;
  if (idle >= lim) { idleWarn = false; App.closeModal(); App.audit({ module: 'Session', action: 'Signed out automatically after ' + App.SESSION_MIN + ' min of inactivity', ref: App.user().name }); App.state.user = null; App.state.role = null; App.state.viewAs = null; shellFor = null; App.go('#/login'); setTimeout(() => App.toast('You were signed out', 'info', 'Session ended after ' + App.SESSION_MIN + ' minutes of inactivity'), 300); }
  else if (idle >= lim - 60 && !idleWarn) { idleWarn = true; App.modal({ title: 'Your session is about to end', size: 'sm', body: `<p class="confirm-t">For security, DQI signs you out after ${App.SESSION_MIN} minutes of inactivity. Move the mouse or press a key to stay signed in.</p>`, foot: UI.btn('Stay signed in', { kind: 'primary', attrs: 'data-close="modal"' }) }); } }, 5000);
App.act('core.demoTimeout', () => { idleAt = Date.now() - (App.SESSION_MIN * 60 - 8) * 1000; closePop(); App.toast('Demo: inactivity simulated', 'info', 'The timeout warning appears in a few seconds'); });

/* ---------- core actions ---------- */
App.act('core.bell', el => {
  const list = myNotifs();
  App.pop(el, `<div class="pop-h"><b>Notifications</b><button class="link" data-act="core.readAll">Mark all read</button></div>
    <div class="notif-list">${list.length ? list.map(n => `<button class="notif ${n.read ? '' : 'unread'}" data-act="core.openNotif" data-id="${n.id}">
      <span class="n-dot tone-${n.tone}"></span><span><b>${esc(n.title)}</b><small>${esc(n.text)}</small><em>${App.ago(n.t)}</em></span></button>`).join('') : UI.empty('bell', 'No notifications', '')}</div>
    <div class="pop-f">Common #7 · notifications carry a link only, never the data (A-16)</div>`, 'pop-notif');
});
App.act('core.readAll', () => { myNotifs().forEach(n => n.read = true); closePop(); refreshChrome(); });
App.act('core.openNotif', el => { const n = DB.notifs.find(x => x.id === el.dataset.id); if (!n) return; n.read = true; closePop(); refreshChrome(); if (!n.go) return;
  /* open the link in the current persona when it has that screen (e.g. an application record), otherwise in the linked persona */
  const m = n.go.match(/^#\/(\w+)\/([\w-]+)(.*)$/), cur = App.state.role;
  App.go(m && m[1] !== cur && pageDef(cur, m[2]) ? `#/${cur}/${m[2]}${m[3]}` : n.go); });
App.act('core.roleMenu', el => {
  const opts = App.roleOrder.map(k => { const r = App.roles[k], u = r.user ? DB.user(r.user) : null; return { k, r, u, label: r.name, sub: u ? `${u.name} · ${r.sheet} sheet` : 'No login · Public sheet' }; });
  if (DB.user('u-msme')) opts.splice(3, 0, { k: 'ld', uid: 'u-msme', ic: 'building', label: 'Ministry viewer', sub: 'Gurpreet Singh · Ministry of MSME · ZED only' });
  opts.splice(4, 0, { k: 'ld', uid: 'u-new', r: App.roles.ld, label: 'New user (no access yet)', sub: 'Tanvi Desai · Common #1 empty landing' });
  /* NBQP dairy scheme: workflow roles defined by the administrator (scheme officer, assessor, committee, Director) */
  const at = opts.findIndex(o => o.k === 'sv') + 1;
  if (DB.scheme('NBQP-CDU')) opts.splice(at, 0, ...[['co', 'u-so'], ['co', 'u-as'], ['co', 'u-cm'], ['sv', 'u-dr']].map(([k, uid]) => { const u = DB.user(uid); return { k, uid, nbqp: true, r: App.roles[k], label: DB.role(u.roles[0]).name + ' · NBQP', sub: u.name + ' · Certified Dairy Units' }; }));
  App.pop(el, `<div class="pop-h"><b>Demo · open DQI as</b></div><div class="role-list">${opts.map(o => `<button class="role-opt ${o.k === App.state.role && (!o.uid || (App.user() || {}).id === o.uid) ? 'on' : ''}" data-act="core.switchRole" data-role="${o.k}" ${o.uid ? `data-uid="${o.uid}"` : ''}><span class="ro-ic">${UI.i(o.ic || (o.uid && !o.nbqp ? 'lock' : App.roleIcon[o.k]))}</span><span><b>${esc(o.label)}</b><small>${esc(o.sub)}</small></span></button>`).join('')}</div>
    <button class="pop-row" data-act="core.resetDemo">${UI.i('refresh')}<span>Reset demo data<small class="faint" style="display:block;font-size:11px">${(s => s ? `Your changes are saved in this browser · last ${App.fdt(s.t)}` : 'No changes yet · original sample data')(App.demoSaved && App.demoSaved())}</small></span></button>
    <div class="pop-f">Demo shortcut only. Real users sign in once and see only the modules and data their roles allow.</div>`, 'pop-roles');
});
App.act('core.demoDairy', () => { closePop(); App.demoDairy(); });
App.act('core.switchRole', el => { const k = el.dataset.role; closePop(); App.state.viewAs = null; App.state.user = null; App.signIn(k, el.dataset.uid); App.resetUi(); shellFor = null; const to = '#/' + k + '/' + App.landingFor(k); App.go(to); if (location.hash === to) route(); });
App.act('core.userMenu', el => {
  const u = App.user(), ps = App.personasOf(u), cur = App.state.role;
  App.pop(el, `<div class="pop-user">${UI.avatar(u.name, 44)}<div><b>${esc(u.name)}</b><small>${esc(u.email)}</small><small>${esc(u.org)}${u.mfa ? ' · MFA on' : ''}</small></div></div>
    ${ps.length > 1 ? `<div class="pop-sec"><span class="pop-l">Switch role · Common #3</span>${(u.roles || []).map(rid => { const p = App.personaOf[rid]; return `<button class="pop-row ${p === cur ? 'on' : ''}" data-act="core.useRole" data-p="${p}">${UI.i(p === cur ? 'checkc' : App.roleIcon[p])}<span>${esc(DB.role(rid).name)}</span></button>`; }).join('')}</div>` : ''}
    <button class="pop-row" data-go="#/${cur === 'pv' ? 'sa' : cur}/profile">${UI.i('user')}My profile & access</button>
    <button class="pop-row" data-act="core.demoTimeout">${UI.i('clock')}Session timeout: ${App.SESSION_MIN} min <small class="faint">&nbsp;· demo</small></button>
    <button class="pop-row" data-act="core.signOut">${UI.i('logout')}Sign out</button>`);
});
App.act('core.useRole', el => { const p = el.dataset.p; closePop(); if (p === App.state.role) return; const u = App.user(); App.signIn(p, u.id); App.resetUi(); shellFor = null;
  const land = App.landingFor(p), ld = land.startsWith('dash/') ? DB.dashboard(land.slice(5)) : null; App.go('#/' + p + '/' + land);
  App.toast('Switched to ' + App.roles[p].name, 'ok', ld ? `Opened ${ld.name}, published to your role · data follows your access rule` : 'Menus and dashboards reloaded for this role. Data still follows your access rule.'); });
App.act('core.signOut', () => { closePop(); App.resetUi(); App.state.user = null; App.state.role = null; App.state.viewAs = null; shellFor = null; App.go('#/login'); });
App.act('core.endPreview', () => App.endPreview());
App.act('core.menu', () => document.body.classList.toggle('menu-open'));
App.act('core.help', () => { if (App.helpDrawer) App.helpDrawer(); else App.toast('Help content is part of the Go-Live release', 'info'); });
App.act('core.a11y', el => { const a = App.state.a11y; if (el.dataset.k === 'size') a.size = +el.dataset.v; else a.contrast = !a.contrast; shellFor = null; route(); });

/* ---------- sign-in with MFA (Common #1) and privacy notice (Common #2) ---------- */
const LG = { step: 1, role: 'sa', uid: 'u-sa', otp: '' };
const LOGIN_PERSONAS = [['sa', 'u-sa'], ['ba', 'u-ba'], ['ld', 'u-ld'], ['co', 'u-co'], ['sv', 'u-sv'], ['ds', 'u-ds'], ['fn', 'u-fn'], ['ld', 'u-mh'], ['ld', 'u-msme'], ['ld', 'u-new']];
App.page('core', 'login', {
  title: 'Sign in',
  render() {
    const u = DB.user(LG.uid), needMfa = u && u.mfa;
    return `<div class="login">
      <section class="login-art">
        <div class="la-top">${UI.logo(44)}<span><b>DQI</b><small>Digital Quality Infrastructure · Quality Council of India</small></span></div>
        <div class="la-copy">
          <span class="eyebrow">Regulator Dashboard & Database Intelligence</span>
          <h1>One view of accreditation and certification across every Board.</h1>
          <ul>
            <li>${UI.i('layers')}NABCB · NABH · NABL · NABET · NBQP · NDIE · PADD in one place</li>
            <li>${UI.i('shield')}Every user sees only the Boards, schemes and fields they are allowed</li>
            <li>${UI.i('copy')}One golden record per entity across Boards</li>
          </ul>
        </div>
        <div class="la-foot">Prototype for QCI Tender QCI/DQI-RD/1126/585 · all data shown is sample data</div>
      </section>
      <section class="login-side">
        <div class="login-card">
          ${LG.step === 1 ? `
            <span class="ref-line">${UI.ref('Common #1 · Single Sign-On Login')}</span>
            <h2>Sign in to DQI</h2>
            <p class="muted">One sign-in for every DQI module. Administrators, data stewards and finance users also confirm with an OTP or authenticator code.</p>
            <div class="stack-14">
              ${UI.field({ l: 'Official email or username', k: 'lg.email', v: u ? u.email : '', ic: 'mail' })}
              ${UI.field({ l: 'Password', k: 'lg.pwd', v: 'dqi-demo-2026', type: 'password', ic: 'lock' })}
            </div>
            ${UI.btn(needMfa ? 'Continue' : 'Sign in', { kind: 'primary', act: 'core.lgNext', cls: 'wide', icon: 'ar', iconRight: true })}
            <div class="demo-acc">
              <div class="da-h"><span class="demo-tag">Demo</span>Pick a persona to sign in as</div>
              <div class="da-grid">${LOGIN_PERSONAS.map(([k, uid]) => { const x = DB.user(uid); return `<button class="da ${uid === LG.uid ? 'on' : ''}" data-act="core.lgPick" data-role="${k}" data-uid="${uid}"><span class="ro-ic">${UI.i(uid === 'u-new' ? 'lock' : uid === 'u-mh' ? 'pin' : uid === 'u-msme' ? 'building' : App.roleIcon[k])}</span><span><b>${esc(uid === 'u-new' ? 'New user, no access' : uid === 'u-mh' ? 'State nodal officer' : uid === 'u-msme' ? 'Ministry viewer' : App.roles[k].name)}</b><small>${esc(x.name)}${x.mfa ? ' · MFA' : ''}</small></span></button>`; }).join('')}</div>
            </div>
            <div class="login-links"><a href="#/pub/home">${UI.i('globe')}Public portal</a><a href="#/api/docs">${UI.i('cpu')}Developer portal</a></div>
          ` : `
            <button class="back-link" data-act="core.lgBack">${UI.i('al')}Back</button>
            <div class="otp-ic">${UI.i('shield')}</div>
            <h2>Confirm it’s you</h2>
            <p class="muted">Your role needs multi-factor authentication. Enter the 6-digit code from your authenticator app, or the OTP sent to <b>+91 ${esc(u.mobile.replace(/\d(?=\d{2})/g, '•'))}</b>.</p>
            <div class="otp" id="otp">${[0, 1, 2, 3, 4, 5].map(i => `<input inputmode="numeric" maxlength="1" aria-label="Digit ${i + 1}" value="${LG.otp[i] || ''}">`).join('')}</div>
            <div class="otp-meta"><span>${UI.i('clock')}Code expires in <b data-cd="${App.nowISO(300000)}" data-nosec>5m</b></span><button class="link" data-act="core.lgDemoCode">Use demo code</button></div>
            ${UI.btn('Verify and sign in', { kind: 'primary', act: 'core.lgVerify', cls: 'wide', icon: 'shield' })}
            <p class="fine">Signing in as <b>${esc(u.name)}</b> · ${esc(u.title)}. MFA is mandatory for privileged roles (A-DA-10).</p>
          `}
        </div>
      </section>
    </div>`;
  },
  mount(root) {
    const otp = $('#otp', root);
    if (otp) {
      const ins = $$('input', otp); ins[Math.min(LG.otp.length, 5)].focus();
      ins.forEach((inp, i) => {
        inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, '').slice(-1); LG.otp = ins.map(x => x.value).join(''); if (inp.value && ins[i + 1]) ins[i + 1].focus(); if (LG.otp.length === 6) App.actions['core.lgVerify'](); });
        inp.addEventListener('keydown', e => { if (e.key === 'Backspace' && !inp.value && ins[i - 1]) ins[i - 1].focus(); });
      });
    }
  }
});
const rerenderLogin = () => renderBare('core', 'login');
App.act('core.lgPick', el => { delete App.ui['lg.email']; LG.role = el.dataset.role; LG.uid = el.dataset.uid; rerenderLogin(); });
const finishLogin = () => {
  const u = DB.user(LG.uid);
  App.state.user = null; App.signIn(LG.role, LG.uid); App.resetUi(); LG.step = 1; LG.otp = ''; shellFor = null; consentShown = false;
  u.lastLogin = DB.TODAY;
  const land = App.landingFor(LG.role);   /* Common #5: landing page set by the user, else the Board dashboard published to the role */
  App.go('#/' + LG.role + '/' + land);
  App.toast('Signed in' + (u.mfa ? ' with multi-factor authentication' : ''), 'ok', u.name + ' · ' + App.roles[LG.role].name);
};
App.act('core.lgNext', () => {
  const em = (App.get('lg.email', '') || '').trim().toLowerCase(); const s = em && DB.users.find(x => x.email.toLowerCase() === em);
  if (s) { LG.uid = s.id; LG.role = App.personasOf(s)[0] || 'ld'; }
  const u = DB.user(LG.uid);
  if (u.status !== 'Active' && u.status !== 'Pending access') { App.toast('This account is ' + u.status.toLowerCase(), 'bad', 'Login is blocked. Contact your administrator.'); return; }
  if (!u.mfa) return finishLogin();
  LG.step = 2; LG.otp = ''; rerenderLogin();
});
App.act('core.lgBack', () => { LG.step = 1; rerenderLogin(); });
App.act('core.lgDemoCode', () => { LG.otp = '246810'; rerenderLogin(); setTimeout(() => App.actions['core.lgVerify'](), 350); });
App.act('core.lgVerify', () => {
  if (LG.otp.length < 6) { App.toast('Enter all 6 digits', 'warn'); return; }
  const btn = $('.login-card .btn.primary'); if (btn) { btn.innerHTML = UI.i('refresh', 'spin') + 'Verifying…'; }
  setTimeout(finishLogin, 600);
});
let consentShown = true;   /* deep links skip the notice; it shows after a real sign-in */
function maybeConsent() {
  const u = App.user(); if (consentShown || !u || App.state.role === 'pv' || App.state.role === 'pub') return;
  consentShown = true;
  if (u.consent && u.consent >= DB.privacy.date) return;
  App.modal({ title: 'DQI privacy notice', sub: `Version ${DB.privacy.version} · updated ${App.fd(DB.privacy.date)}${u.consent ? ' · we have revised this notice since you last accepted it' : ''}`, size: 'md', body: `
    <div class="privacy">${UI.ref('Common #2 · Privacy Notice & Consent · DPDP Act 2023')}
      <h4>Why we process your data</h4><p>To give you secure access to DQI dashboards and records for your official duties, and to keep an audit trail of what was viewed, changed and exported.</p>
      <h4>Data we hold about you</h4><p>Name, official email, mobile number, organisation, roles, data-access rule, sign-in times and an activity log.</p>
      <h4>Your rights as a Data Principal</h4><p>You can ask to access or correct your data, ask for erasure where no law requires us to keep it, and raise a grievance with the QCI Grievance Officer.</p>
    </div>`, foot: UI.btn('Accept and continue', { kind: 'primary', act: 'core.consent', icon: 'check' }) });
}
App.act('core.consent', () => { const u = App.user(); u.consent = App.nowISO().slice(0, 10); App.audit({ module: 'Consent', action: 'Accepted privacy notice v' + DB.privacy.version, ref: u.name }); App.closeModal(); App.toast('Consent recorded', 'ok', App.fdt(App.nowISO()) + ' · you will not see this again until the notice is revised'); });

/* ======================================================================
   UI KIT (all return HTML strings)
   ====================================================================== */
const TONES = {
  ok: ['available', 'live', 'published', 'passed', 'pass', 'active', 'approved', 'delivered', 'paid', 'done', 'matched', 'sent', 'confirmed', 'resolved', 'completed', 'synced', 'collected', 'qc passed', 'refunded', 'success', 'released', 'verified', 'in stock', 'ok', 'restock', 'on time', 'healthy', 'credited', 'mapped', 'answered'],
  warn: ['on hold', 'pending', 'values to be entered', 'awaiting lab report', 'awaiting', 'due soon', 'in progress', 'open', 'initiated', 'requested', 'pending customer', 'scheduled', 'picking', 'partial', 'alert', 'approaching', 'to collect', 'short', 'pickup scheduled', 'medium', 'draft review', 'late', 'excess', 'retrying'],
  bad: ['blocked', 'failed', 'fail', 'recalled', 'rejected', 'breached', 'expired', 'damaged', 'auto-blocked', 'overdue', 'qc failed', 'unmatched', 'not reached', 'critical', 'high', 'dispose', 'mismatch', 'urgent'],
  info: ['reserved', 'in transit', 'ready for approval', 'shipped', 'allocated', 'with courier', 'picked up', 'received', 'accrued', 'in payout', 'new', 'packed', 'return requested', 'processing', 'test', 'in review'],
  frozen: ['frozen', 'quarantined', 'held'],
  neutral: ['draft', 'unpublished', 'closed', 'inactive', 'cancelled', 'superseded', 'hidden', 'low', 'skipped', 'paused', 'not started', 'none', '—']
};
UI.tone = s => {
  const v = String(s || '').toLowerCase().trim();
  for (const t in TONES) if (TONES[t].includes(v)) return t;
  for (const t in TONES) if (TONES[t].some(k => v.startsWith(k))) return t;
  return 'neutral';
};
UI.chip = (s, tone) => `<span class="chip tone-${tone || UI.tone(s)}">${esc(s)}</span>`;
UI.tag = (s, tone = 'neutral', icon = '') => `<span class="tag tone-${tone}">${icon ? UI.i(icon) : ''}${esc(s)}</span>`;
UI.mono = s => `<span class="mono">${esc(s)}</span>`;
UI.avatar = (name, sz = 32) => {
  const n = String(name || '?').replace(/^(Dr\.|Mr\.|Ms\.)\s*/, ''), ini = n.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const hues = [146, 160, 30, 200, 260, 340, 12, 100, 185]; const h = hues[[...n].reduce((s, c) => s + c.charCodeAt(0), 0) % hues.length];
  return `<span class="avatar" style="width:${sz}px;height:${sz}px;font-size:${Math.round(sz * .38)}px;background:hsl(${h} 45% 92%);color:hsl(${h} 55% 28%)">${esc(ini)}</span>`;
};
UI.who = (name, sub = '', sz = 32) => `<span class="who">${UI.avatar(name, sz)}<span><b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></span>`;
UI.thumb = (src, alt = '', sz = 40) => src ? `<img class="thumb" src="${src}" alt="${esc(alt)}" style="width:${sz}px;height:${sz}px">` : `<span class="thumb ph" style="width:${sz}px;height:${sz}px">${UI.i('image')}</span>`;

/* page header: title, subtitle, features-list reference, actions, back link */
UI.ph = ({ title, sub = '', ref, actions = '', back = '', eyebrow = '' }) => {
  const role = App.state.role, d = pageDef(role, App.state.page);
  const al = (App.pages[role + '/' + App.state.page] || {}).alias, sheet = App.roles[al ? al[0] : role].sheet;   /* a page borrowed from another persona keeps that persona's features-list sheet */
  const r = ref !== undefined ? ref : (d && d.ref ? sheet + ' ' + d.ref : '');
  return `<div class="ph">
    <div class="ph-l">${back ? `<a class="back-link" href="${back}">${UI.i('al')}Back</a>` : ''}
      ${eyebrow ? `<span class="eyebrow">${eyebrow}</span>` : ''}
      <h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>
    <div class="ph-r">${r ? UI.ref(r) : ''}${actions ? `<div class="ph-act">${actions}</div>` : ''}</div>
  </div>`;
};
UI.card = ({ title = '', sub = '', actions = '', body = '', cls = '', flush = false, foot = '', icon = '' }) => `<section class="card ${cls}">
  ${title || actions ? `<div class="card-h"><div>${title ? `<h2>${icon ? UI.i(icon) : ''}${title}</h2>` : ''}${sub ? `<p>${sub}</p>` : ''}</div>${actions ? `<div class="card-a">${actions}</div>` : ''}</div>` : ''}
  <div class="card-b ${flush ? 'flush' : ''}">${body}</div>${foot ? `<div class="card-f">${foot}</div>` : ''}</section>`;
UI.kpi = ({ label, value, sub = '', icon = 'chart', tone = 'ok', spark = null, go = '', delta = '' }) => `<div class="kpi ${go ? 'click' : ''}" ${go ? `data-go="${go}"` : ''}>
  <div class="kpi-t"><span class="kpi-ic tone-${tone}">${UI.i(icon)}</span><span class="kpi-l">${label}</span></div>
  <div class="kpi-v">${value}${delta ? `<span class="delta ${String(delta).startsWith('-') || String(delta).startsWith('−') ? 'down' : 'up'}">${delta}</span>` : ''}</div>
  ${sub ? `<div class="kpi-s">${sub}</div>` : ''}${spark ? `<div class="kpi-sp">${Chart.spark(spark)}</div>` : ''}</div>`;
UI.btn = (label, { act = '', go = '', kind = 'ghost', icon = '', iconRight = false, sm = false, cls = '', attrs = '', disabled = false, data = {}, tip = '' } = {}) => {
  const da = Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ');
  const ic = icon ? UI.i(icon) : '';
  return `<button type="button" class="btn ${kind} ${sm ? 'sm' : ''} ${cls}" ${act ? `data-act="${act}"` : ''} ${go ? `data-go="${go}"` : ''} ${da} ${attrs} ${disabled ? 'disabled' : ''} ${tip ? `data-tip="${esc(tip)}"` : ''}>${iconRight ? '' : ic}${label ? `<span>${label}</span>` : ''}${iconRight ? ic : ''}</button>`;
};
UI.tabs = (key, items, def) => { const cur = App.get(key, def || items[0][0]);
  return `<div class="tabs" role="tablist">${items.map(([id, label, n]) => `<button role="tab" class="tab ${cur === id ? 'on' : ''}" data-key="${key}" data-tab="${id}">${label}${n !== undefined && n !== null ? `<span class="tab-n">${n}</span>` : ''}</button>`).join('')}</div>`; };
UI.seg = (key, items, def) => { const cur = App.get(key, def || items[0][0]);
  return `<div class="seg" role="group">${items.map(([id, label, n]) => `<button class="${cur === id ? 'on' : ''}" data-key="${key}" data-tab="${id}">${label}${n !== undefined && n !== null ? `<span class="seg-n">${n}</span>` : ''}</button>`).join('')}</div>`; };
UI.search = (key, ph = 'Search') => `<label class="search">${UI.i('search')}<input type="search" placeholder="${esc(ph)}" data-bind="${key}" data-live value="${esc(App.get(key, ''))}"></label>`;
UI.select = (key, opts, { live = true, label = '', def = '' } = {}) => { const cur = App.get(key, def);
  return `<label class="sel-wrap">${label ? `<span>${label}</span>` : ''}<select data-bind="${key}" ${live ? 'data-live' : ''}>${opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>${UI.i('cd')}</label>`; };
UI.toolbar = (left, right = '') => `<div class="toolbar"><div class="tb-l">${left}</div><div class="tb-r">${right}</div></div>`;
/* table: cols [{k, l, w, al:'r'|'c', r:(row,i)=>html, cls}], rowGo(row)->hash, rowAct(row)->{act, data:{}} */
/* tables load 50 rows first and the next 50 as the user scrolls near the end (infinite scroll) */
UI.LAZY = new Map(); let lazyN = 0;
/* rows per load is the user's choice (10 / 20 / 50, default 10), kept for the session */
UI.STEPS = [10, 20, 50];
Object.defineProperty(UI, 'LAZY_STEP', { get: () => { const v = +App.get('tbl.step', 10); return UI.STEPS.includes(v) ? v : 10; } });
UI.stepSel = () => `<div class="tbl-foot"><span>Rows per load</span>${UI.STEPS.map(n => `<button type="button" class="${UI.LAZY_STEP === n ? 'on' : ''}" data-act="core.step" data-n="${n}">${n}</button>`).join('')}</div>`;
/* sortable columns: click a header to sort by it (again to reverse); the sort key is the column's own value, read from what it shows */
UI.TBL = new Map(); let tblN = 0;
const sortKey = (html) => { const t = String(html == null ? '' : html).replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&amp;/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t || t === '—' || t === '-') return [2, ''];
  const m = t.match(/^[₹+]?\s*(-|−)?([\d,]+(?:\.\d+)?)\s*(Cr|L|K|%|d|days?)?\b/);
  if (m && !/^\d{1,2} [A-Z][a-z]{2} \d{4}/.test(t) && !/^[A-Z]{2,}-/.test(t)) { let v = parseFloat(m[2].replace(/,/g, '')); if (m[1]) v = -v; if (m[3] === 'Cr') v *= 1e7; else if (m[3] === 'L') v *= 1e5; else if (m[3] === 'K') v *= 1e3; return [0, v]; }
  const dm = t.match(/^(\d{1,2} [A-Z][a-z]{2} \d{4})/); if (dm) { const d = Date.parse(dm[1]); if (!isNaN(d)) return [0, d]; }
  return [1, t.toLowerCase()]; };
App.act('core.tsort', el => { const w = el.closest('[data-tb]'), o = w && UI.TBL.get(w.dataset.tb); if (!o) return; const i = +el.dataset.c, c = o.cols[i];
  const dir = o.sortC === i ? -o.sortD : 1, val = r => c.s ? [0, c.s(r)] : sortKey(c.r ? c.r(r, 0) : r[c.k]);
  const keyed = o.base.map((r, n) => [val(r), n, r]); keyed.sort((a, b) => a[0][0] - b[0][0] || (a[0][1] < b[0][1] ? -dir : a[0][1] > b[0][1] ? dir : a[1] - b[1]));
  const top = (w.querySelector('.tbl-scroll') || w).scrollTop;
  w.outerHTML = UI.table(Object.assign({}, o.opts, { rows: keyed.map(x => x[2]), _tb: w.dataset.tb, _sort: [i, dir] }));
  const nw = document.querySelector(`[data-tb="${w.dataset.tb}"]`); if (nw) nw.scrollTop = 0; });
UI.table = (opts) => { const { cols, rows, empty = 'Nothing to show', rowGo, rowAct, cls = '', rowCls, scroll = 560, _tb, _sort } = opts; let { all = false } = opts;
  const tb = _tb || 't' + (++tblN), prev = UI.TBL.get(tb);
  UI.TBL.set(tb, { opts, cols, base: prev ? prev.base : rows, sortC: _sort ? _sort[0] : null, sortD: _sort ? _sort[1] : 1 }); if (UI.TBL.size > 400) UI.TBL.delete(UI.TBL.keys().next().value);
  const sortable = c => c.sort !== false && c.l && !/<input/.test(c.l) && rows.length > 1;
  const thH = (c, i) => { const on = _sort && _sort[0] === i; return sortable(c) ? `<button type="button" class="th-sort ${on ? 'on' : ''}" data-act="core.tsort" data-c="${i}" title="Sort by ${esc(String(c.l).replace(/<[^>]+>/g, ''))}">${c.l}<span>${on ? (_sort[1] > 0 ? '▲' : '▼') : '↕'}</span></button>` : (c.l || ''); };
  /* scroll: fixed-height box that scrolls inside its card; very long lists still render in batches of 50 as the box scrolls */
  const big = scroll && rows.length > 200; if (scroll && !big) all = true;
  if (!rows.length) return `<div class="tbl-empty">${UI.empty('inbox', empty, '')}</div>`;
  const rowH = (r, i) => { const go = rowGo ? rowGo(r) : ''; const a = rowAct ? rowAct(r) : null;
      const attrs = go ? `data-go="${go}"` : a ? `data-act="${a.act}" ${Object.entries(a.data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}` : '';
      return `<tr class="${go || a ? 'click' : ''} ${rowCls ? rowCls(r) : ''}" ${attrs}>${cols.map(c => `<td class="${c.al ? 'al-' + c.al : ''} ${c.cls || ''}">${c.r ? c.r(r, i) : esc(r[c.k])}</td>`).join('')}</tr>`; };
  const first = big ? 50 : all || rows.length <= UI.LAZY_STEP ? rows.length : UI.LAZY_STEP;
  let more = '';
  if (first < rows.length) { const id = 'lz' + (++lazyN); UI.LAZY.set(id, { rows, rowH, n: first, cols: cols.length, step: big ? 50 : 0 }); if (UI.LAZY.size > 300) UI.LAZY.delete(UI.LAZY.keys().next().value);
    more = UI.lazyRow(id, first, rows.length, cols.length); }
  return `<div class="tbl-wrap${scroll ? ' tbl-scroll' : ''}" data-tb="${tb}" ${scroll ? `style="max-height:${scroll}px"` : ''}><table class="tbl ${cls}"><thead><tr>${cols.map((c, i) => `<th class="${c.al ? 'al-' + c.al : ''}" ${c.w ? `style="width:${c.w}"` : ''}>${thH(c, i)}</th>`).join('')}</tr></thead><tbody>
    ${rows.slice(0, first).map(rowH).join('')}${more}
  </tbody></table>${!all && !scroll && rows.length > UI.STEPS[0] ? UI.stepSel() : ''}</div>`;
};
UI.lazyRow = (id, n, tot, span) => `<tr class="tbl-lazy" data-lazy="${id}"><td colspan="${span}"><span class="tbl-spin"></span>Showing ${App.num(n)} of ${App.num(tot)} · scroll or click to load more</td></tr>`;
/* generic lazy list for non-table lists: UI.lazyList(items, htmlOf, wrapTag) */
UI.lazyList = (items, htmlOf, cls = '', h = 560) => { const big = items.length > 200, first = big ? 50 : items.length; let more = '';
  if (first < items.length) { const id = 'lz' + (++lazyN); UI.LAZY.set(id, { rows: items, rowH: htmlOf, n: first, list: true, step: 50 }); more = `<div class="tbl-lazy" data-lazy="${id}"><span class="tbl-spin"></span>Showing ${App.num(first)} of ${App.num(items.length)} · scroll or click to load more</div>`; }
  return `<div class="${cls} tbl-scroll" style="max-height:${h}px">${items.slice(0, first).map(htmlOf).join('')}${more}</div>`; };
(() => {
  const load = el => { const L = UI.LAZY.get(el.dataset.lazy); if (!L) { el.remove(); return; }
    const end = Math.min(L.rows.length, L.n + (L.step || UI.LAZY_STEP)); el.insertAdjacentHTML('beforebegin', L.rows.slice(L.n, end).map((r, k) => L.rowH(r, L.n + k)).join('')); L.n = end;
    if (end >= L.rows.length) { el.remove(); UI.LAZY.delete(el.dataset.lazy); return; }
    (el.querySelector('td') || el).innerHTML = `<span class="tbl-spin"></span>Showing ${App.num(end)} of ${App.num(L.rows.length)} · scroll or click to load more`; };
  /* load the next batch when the "loading more" row comes within 400 px of the visible area (page or drawer scroll) */
  /* only a user scroll (or wheel / click on the line) loads more, so the chosen 10 / 20 / 50 is what the user first sees */
  let t = null; const check = () => { t = null; document.querySelectorAll('[data-lazy]').forEach(el => { if (!el.offsetParent) return; const r = el.getBoundingClientRect(); const box = el.closest('.tbl-scroll'); const lim = box ? Math.min(innerHeight, box.getBoundingClientRect().bottom) + 200 : innerHeight + 40; if (r.top < lim && r.bottom > 0) load(el); }); };
  const soon = () => { if (!t) t = setTimeout(check, 80); };
  addEventListener('scroll', soon, true); addEventListener('wheel', soon, { passive: true }); addEventListener('touchmove', soon, { passive: true });
  document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('[data-lazy]'); if (el) load(el); });
  UI.lazyCheck = check;
})();
/* form field: {l, k (bind key), v, type, opts, ph, hint, lock, req, suf, pre, rows, ic, id, attrs} */
UI.field = ({ l = '', k = '', v = '', type = 'text', opts = null, ph = '', hint = '', lock = false, req = false, suf = '', pre = '', rows = 3, ic = '', id = '', attrs = '', cls = '' }) => {
  const val = k && (k in App.ui) ? App.ui[k] : v;
  const bind = k ? `data-bind="${k}"` : '';
  let ctrl;
  if (opts) ctrl = `<div class="sel-wrap full"><select ${bind} ${id ? `id="${id}"` : ''} ${lock ? 'disabled' : ''} ${attrs}>${opts.map(o => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(ov)}" ${String(val) === String(ov) ? 'selected' : ''}>${esc(ol)}</option>`; }).join('')}</select>${UI.i('cd')}</div>`;
  else if (type === 'textarea') ctrl = `<textarea ${bind} ${id ? `id="${id}"` : ''} rows="${rows}" placeholder="${esc(ph)}" ${lock ? 'readonly' : ''} ${attrs}>${esc(val)}</textarea>`;
  else ctrl = `<div class="inp ${ic ? 'has-ic' : ''} ${pre ? 'has-pre' : ''}">${ic ? UI.i(ic) : ''}${pre ? `<span class="pre">${pre}</span>` : ''}<input type="${type}" ${bind} ${id ? `id="${id}"` : ''} value="${esc(val)}" placeholder="${esc(ph)}" ${lock ? 'readonly' : ''} ${attrs}>${suf ? `<span class="suf">${suf}</span>` : ''}</div>`;
  return `<label class="field ${lock ? 'locked' : ''} ${cls}"><span class="lbl">${l}${req ? '<i class="req">*</i>' : ''}${lock ? `<span class="lock-mini">${UI.i('lock')}${lock === true ? 'Read-only' : esc(lock)}</span>` : ''}</span>${ctrl}${hint ? `<span class="hint">${hint}</span>` : ''}</label>`;
};
UI.toggle = ({ k = '', on = false, l = '', sub = '', act = '', data = {}, disabled = false }) => {
  const val = k && (k in App.ui) ? App.ui[k] : on;
  const da = Object.entries(data).map(([a, v]) => `data-${a}="${esc(v)}"`).join(' ');
  return `<label class="tgl ${disabled ? 'dis' : ''}"><input type="checkbox" ${k ? `data-bind="${k}"` : ''} ${act ? `data-act="${act}"` : ''} ${da} ${val ? 'checked' : ''} ${disabled ? 'disabled' : ''}><span class="tgl-s"></span>${l || sub ? `<span class="tgl-t">${l ? `<b>${l}</b>` : ''}${sub ? `<small>${sub}</small>` : ''}</span>` : ''}</label>`;
};
UI.check = ({ k = '', on = false, l = '', act = '', data = {} }) => {
  const val = k && (k in App.ui) ? App.ui[k] : on;
  const da = Object.entries(data).map(([a, v]) => `data-${a}="${esc(v)}"`).join(' ');
  return `<label class="chk"><input type="checkbox" ${k ? `data-bind="${k}"` : ''} ${act ? `data-act="${act}"` : ''} ${da} ${val ? 'checked' : ''}><span class="chk-b">${UI.i('check')}</span><span>${l}</span></label>`;
};
UI.kv = (pairs, cols = 2) => `<dl class="kv c${cols}">${pairs.filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${v === '' || v == null ? '—' : v}</dd></div>`).join('')}</dl>`;
/* quiet one-line note for what the platform does on its own (automation the RFP asks for) — not AI, not a banner */
UI.sys = () => '';  /* automation notes removed at the user's request */
UI.sysOld = (text, t = '') => `<div class="sys" title="Automated by the DQI platform">${UI.i('zap')}<span>${text}</span>${t ? `<em>${App.fdt(t)}</em>` : ''}</div>`;
UI.callout = (tone, title, text = '', icon = '') => `<div class="callout tone-${tone}">${UI.i(icon || { ok: 'checkc', bad: 'alert', warn: 'alert', info: 'info', frozen: 'snow' }[tone] || 'info')}<div><b>${title}</b>${text ? `<p>${text}</p>` : ''}</div></div>`;
UI.empty = (icon, title, text = '') => `<div class="empty"><span class="empty-ic">${UI.i(icon)}</span><b>${title}</b>${text ? `<p>${text}</p>` : ''}</div>`;
UI.timeline = items => `<ol class="tl">${items.map(x => { const sys = x.actor === 'System';
  return `<li class="${sys ? 'sys-i' : ''} tone-${x.tone || (sys ? 'ok' : 'neutral')}"><span class="tl-d">${sys ? UI.i('zap') : ''}</span><div><b>${x.title || x.text}</b>${x.sub ? `<p>${x.sub}</p>` : ''}<small>${x.actor ? esc(x.actor) + ' · ' : ''}${x.t ? App.fdt(x.t) : ''}</small></div></li>`; }).join('')}</ol>`;
UI.prog = (pct, tone = 'ok', label = '') => `<span class="prog tone-${tone}" ${label ? `data-tip="${esc(label)}"` : ''}><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></span>`;
UI.stars = n => `<span class="stars" aria-label="${n} of 5">${[1, 2, 3, 4, 5].map(i => UI.i('star', i <= Math.round(n) ? 'on' : '')).join('')}</span>`;
UI.steps = (list, cur) => `<ol class="steps">${list.map((s, i) => `<li class="${i < cur ? 'done' : i === cur ? 'on' : ''}"><span>${i < cur ? UI.i('check') : i + 1}</span>${esc(s)}</li>`).join('')}</ol>`;
UI.doc = (name, meta = '', icon = 'filetext') => `<div class="doc">${UI.i(icon)}<span><b>${esc(name)}</b>${meta ? `<small>${esc(meta)}</small>` : ''}</span></div>`;
UI.countdown = (iso, { warn = 60, nosec = false, over = 'Overdue ' } = {}) => `<span class="cd" data-cd="${iso}" data-warn="${warn}" data-over="${esc(over)}" ${nosec ? 'data-nosec' : ''}></span>`;
UI.money = n => `<span class="num">${App.inr(n)}</span>`;
UI.stat = (label, value, sub = '') => `<div class="stat"><span>${label}</span><b>${value}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;

/* ---------- DQI additions to the UI kit ---------- */
const TONE_X = {
  ok: ['on time', 'active', 'published', 'merged', 'auto-linked', 'certified', 'kept', 'validated', 'granted', 'closed', 'healthy', 'within sla', 'show'],
  warn: ['pending access', 'pending review', 'delayed', 'expiring', 'draft', 'under investigation', 'due', 'pending approval', 'mask', 'modify', 'throttled', 'pending sign-off'],
  bad: ['suspended', 'withdrawn', 'revoked', 'failed', 'breached', 'sla breached', 'closed account', 'hide', 'revoke', 'expired', 'mismatch', 'amount mismatch', 'missing in accounting', 'missing in board portal'],
  info: ['in progress', 'linked', 'native', 'new', 'sandbox', 'scheduled'],
  neutral: ['retired', 'deferred', 'not a match', 'archived', 'explained', 'superseded']
};
const baseTone = UI.tone;
UI.tone = s => { const v = String(s || '').toLowerCase().trim(); for (const t in TONE_X) if (TONE_X[t].includes(v)) return t; return baseTone(s); };
UI.chip = (s, tone) => `<span class="chip tone-${tone || UI.tone(s)}">${esc(s)}</span>`;
UI.board = (id, { sm = false } = {}) => id ? `<span class="bchip ${sm ? 'sm' : ''}" style="--bc:${DB.BOARD_COLORS[id] || '#888'}" data-tip="${esc(id)}\n${esc((DB.board(id) || {}).full || '')}"><i></i>${esc(id)}</span>` : '—';
UI.bdot = id => `<i class="bdot" style="--bc:${DB.BOARD_COLORS[id] || '#888'}"></i>`;
UI.golive = () => `<span class="gl-tag" data-tip="Go-Live release\nThe features list places this in the full Go-Live (D4–D6), after the 2-Board pilot">${UI.i('calendar')}Go-Live</span>`;
UI.ref = text => `<span class="ref" data-tip="Unthinkable_QCI_DQI_Features_List_v1.0">${UI.i('list')}${esc(text)}</span>`;
UI.uc = n => `<span class="uc-tag" data-tip="PoC use case ${n}\n${{ 1: 'Cross-Board drill-down & visualisation', 2: 'Dashboard administration without coding', 3: 'De-duplication of an entity across two Boards' }[n]}">UC${n}</span>`;
UI.lock = (text = 'Read-only · from source system') => `<span class="lockb">${UI.i('lock')}${esc(text)}</span>`;
UI.appLink = (id, role) => `<a class="mono link" href="#/${role || (['pv', 'sa', 'co', 'sv'].includes(App.state.role) ? App.state.role : 'ld')}/app/${encodeURIComponent(id)}">${esc(id)}</a>`;
UI.entLink = (id, label) => { const r = App.state.role; const base = r === 'pv' || r === 'ld' || r === 'sa' ? r + '/entity' : r === 'ds' ? 'ds/golden' : ['co', 'sv'].includes(r) ? r + '/entity' : null;
  return base ? `<a class="link" href="#/${base}/${encodeURIComponent(id)}">${label}</a>` : (App.cmRec ? App.cmRec('entity', id, label) : label); };
UI.stage = (common) => `<span class="stg stg-${DB.COMMON.indexOf(common)}">${esc(common)}</span>`;
UI.mini = (label, value, tone = '') => `<span class="mini ${tone ? 'tone-' + tone : ''}"><small>${label}</small><b>${value}</b></span>`;

/* ======================================================================
   CHARTS (single-series brand green; one axis; hover tooltips)
   ====================================================================== */
const niceScale = (m, ticks = 4) => { if (m <= 0) return ticks; const raw = m / ticks, e = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / e;
  const step = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(x => x >= f - 1e-9) * e; return step * ticks; };
Chart.reg = (type, o) => { const id = ++Chart._n; Chart._d[id] = { type, o }; return `<div class="chart" data-cid="${id}" style="height:${o.h || 220}px" role="img" aria-label="${esc(o.label || 'Chart')}"></div>`; };
Chart.line = o => Chart.reg('line', o);
Chart.bars = o => Chart.reg('bars', o);
Chart.drawAll = (root = document) => $$('.chart[data-cid]', root).forEach(Chart.draw);
Chart.draw = el => { const d = Chart._d[el.dataset.cid]; if (!d) return; const W = el.clientWidth, H = el.clientHeight; if (!W) return; el.innerHTML = (d.type === 'line' ? lineSVG : barsSVG)(d.o, W, H); };
function axes(o, W, H, pl, pr, pt, pb, max) {
  const ticks = o.ticks || 4, yf = o.yfmt || App.compact; let g = '';
  for (let t = 0; t <= ticks; t++) { const v = max * t / ticks, y = pt + (H - pt - pb) - v / max * (H - pt - pb);
    g += `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" class="${t === 0 ? 'ch-base' : 'ch-grid'}"/><text x="${pl - 8}" y="${y + 4}" class="ch-yl" text-anchor="end">${yf(v)}</text>`; }
  return g;
}
function lineSVG(o, W, H) {
  const data = o.data, f = o.fmt || App.num, col = o.color || '#1F4E9C';
  const pl = o.pl ?? 46, pr = 14, pt = 14, pb = 28, iw = W - pl - pr, ih = H - pt - pb;
  const max = niceScale(Math.max(...data.map(d => d.v)) * 1.04, o.ticks || 4);
  const x = i => pl + (data.length === 1 ? iw / 2 : i * iw / (data.length - 1)), y = v => pt + ih - v / max * ih;
  let g = axes(o, W, H, pl, pr, pt, pb, max);
  const every = o.xEvery || Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(iw / 64))));
  data.forEach((d, i) => { if (i % every === 0) g += `<text x="${x(i)}" y="${H - 8}" class="ch-xl" text-anchor="middle">${esc(d.l)}</text>`; });
  const pts = data.map((d, i) => [x(i), y(d.v)]);
  const line = 'M' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L');
  const area = line + `L${pts[pts.length - 1][0].toFixed(1)},${pt + ih}L${pts[0][0].toFixed(1)},${pt + ih}Z`;
  const gid = 'lg' + Math.random().toString(36).slice(2, 8), cw = iw / Math.max(1, data.length - 1);
  const hits = data.map((d, i) => `<g class="ch-pt"><line x1="${x(i)}" x2="${x(i)}" y1="${pt}" y2="${pt + ih}" class="ch-guide"/><circle cx="${x(i)}" cy="${y(d.v)}" r="4.5" class="ch-dot" style="fill:${col}"/><rect x="${x(i) - cw / 2}" y="${pt}" width="${cw}" height="${ih}" class="ch-hit" data-tip="${esc(d.tip || d.l + '\n' + f(d.v))}"/></g>`).join('');
  const last = pts[pts.length - 1];
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${col};stop-opacity:.20"/><stop offset="1" style="stop-color:${col};stop-opacity:0"/></linearGradient></defs>
    ${g}${o.area === false ? '' : `<path d="${area}" style="fill:url(#${gid})"/>`}<path d="${line}" style="fill:none;stroke:${col};stroke-width:2;stroke-linejoin:round;stroke-linecap:round"/>
    <circle cx="${last[0]}" cy="${last[1]}" r="4.5" style="fill:${col};stroke:var(--card);stroke-width:2"/>${hits}</svg>`;
}
function barsSVG(o, W, H) {
  const data = o.data, f = o.fmt || App.num, col = o.color || '#1F4E9C';
  const pl = o.pl ?? 46, pr = 8, pt = 14, pb = 28, iw = W - pl - pr, ih = H - pt - pb;
  const max = niceScale(Math.max(...data.map(d => d.v)) * 1.04, o.ticks || 4);
  let g = axes(o, W, H, pl, pr, pt, pb, max);
  const slot = iw / data.length, bw = Math.max(4, Math.min(o.bw || 34, slot - 2 - slot * 0.28));
  const every = o.xEvery || Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(iw / 56))));
  data.forEach((d, i) => {
    const x0 = pl + i * slot + (slot - bw) / 2, h = Math.max(0, d.v / max * ih), y0 = pt + ih - h, base = pt + ih, r = Math.min(4, bw / 2, h);
    const c = d.color || (o.hl === i ? (o.hlColor || '#163B78') : col);
    if (h > 0) g += `<path d="M${x0},${base}V${y0 + r}Q${x0},${y0} ${x0 + r},${y0}H${x0 + bw - r}Q${x0 + bw},${y0} ${x0 + bw},${y0 + r}V${base}Z" style="fill:${c}" class="ch-bar"/>`;
    if (i % every === 0) g += `<text x="${x0 + bw / 2}" y="${H - 8}" class="ch-xl" text-anchor="middle">${esc(d.l)}</text>`;
    g += `<rect x="${pl + i * slot}" y="${pt}" width="${slot}" height="${ih}" class="ch-hit bar-hit" data-tip="${esc(d.tip || d.l + '\n' + f(d.v))}"/>`;
  });
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${g}</svg>`;
}
Chart.hbars = ({ data, fmt: f = App.num, color = '#1F4E9C', max }) => { const m = max || Math.max(...data.map(d => d.v)) || 1;
  return `<div class="hbars">${data.map(d => `<div class="hb" data-tip="${esc(d.tip || d.l + '\n' + f(d.v))}"><span class="hb-l">${esc(d.l)}</span><span class="hb-t"><i style="width:${Math.max(1.5, d.v / m * 100)}%;background:${d.color || color}"></i></span><b class="hb-v">${f(d.v)}</b></div>`).join('')}</div>`; };
Chart.spark = (vals, { w = 110, h = 30, color = '#1F4E9C' } = {}) => { const mx = Math.max(...vals), mn = Math.min(...vals), r = mx - mn || 1;
  const pts = vals.map((v, i) => [(i / (vals.length - 1)) * (w - 4) + 2, h - 3 - (v - mn) / r * (h - 6)]);
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="M${pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L')}" style="fill:none;stroke:${color};stroke-width:2;stroke-linecap:round;stroke-linejoin:round"/><circle cx="${pts[pts.length - 1][0]}" cy="${pts[pts.length - 1][1]}" r="2.5" style="fill:${color}"/></svg>`; };

/* ======================================================================
   EVENTS & START
   ====================================================================== */
let liveT = null;
function bindEvents() {
  document.addEventListener('click', e => {
    const close = e.target.closest('[data-close]');
    if (close && (!close.classList.contains('ov-bg') || e.target === close)) { close.dataset.close === 'drawer' ? App.closeDrawer() : App.closeModal(); return; }
    if (popEl && !e.target.closest('.pop') && !e.target.closest('[data-act^="core."]')) closePop();
    const tab = e.target.closest('[data-tab][data-key]');
    if (tab) { App.set(tab.dataset.key, tab.dataset.tab); return; }
    const act = e.target.closest('[data-act]');
    if (act && !act.disabled) {
      const fn = App.actions[act.dataset.act];
      if (fn) { if (act.tagName !== 'INPUT') e.preventDefault(); fn(act, e); return; }
    }
    const go = e.target.closest('[data-go]');
    if (go) {
      const inner = e.target.closest('a[href],button,input,select,textarea,label');
      if (!inner || inner === go || !go.contains(inner)) { e.preventDefault(); App.go(go.dataset.go); }
    }
  });
  document.addEventListener('input', e => {
    const el = e.target; if (!el.dataset || !el.dataset.bind) return;
    App.ui[el.dataset.bind] = el.type === 'checkbox' ? el.checked : el.value;
    if (el.dataset.live !== undefined && el.tagName !== 'SELECT') { clearTimeout(liveT); liveT = setTimeout(App.render, 160); }
  });
  document.addEventListener('change', e => {
    const el = e.target; if (!el.dataset || !el.dataset.bind) return;
    App.ui[el.dataset.bind] = el.type === 'checkbox' ? el.checked : el.value;
    if (el.dataset.live !== undefined && (el.tagName === 'SELECT' || el.type === 'checkbox')) App.render();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'gsearch') { gsClose(); const q = e.target.value.trim(); App.ui['gs.q'] = q; if (q) App.go('#/' + (App.state.role === 'pv' ? 'ld' : App.state.role) + '/search/' + encodeURIComponent(q)); return; } if (e.key === 'Escape') { if (popEl) closePop(); else if ($('#modal-root').classList.contains('open')) App.closeModal(); else App.closeDrawer(); } });
  /* tooltip */
  const tip = $('#tip');
  document.addEventListener('mouseover', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (!t) { tip.classList.remove('show'); return; }
    const [a, ...rest] = t.dataset.tip.split('\n'); tip.innerHTML = `<b>${esc(a)}</b>${rest.map(r => `<span>${esc(r)}</span>`).join('')}`; tip.classList.add('show'); });
  document.addEventListener('mousemove', e => { if (!tip.classList.contains('show')) return; const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.min(window.innerWidth - w - 8, e.clientX + 14) + 'px'; tip.style.top = (e.clientY - h - 12 < 4 ? e.clientY + 18 : e.clientY - h - 12) + 'px'; });
  document.addEventListener('scroll', () => tip.classList.remove('show'), true);
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { Chart.drawAll(); closePop(); }, 120); });
  window.addEventListener('hashchange', route);
}
App.start = () => {
  const sprite = document.createElement('div');
  sprite.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${Object.entries(ICONS).map(([k, v]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`).join('')}</svg>`;
  document.body.prepend(sprite.firstChild);
  ['toasts', 'modal-root', 'drawer-root', 'tip'].forEach(id => { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); });
  bindEvents();
  if (window.__IMG) new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
    if (n.nodeType !== 1) return;
    [n, ...n.querySelectorAll('img[src^="img/"],[style*="url(img/"]')].forEach(el => {
      if (el.tagName === 'IMG' && /^img\//.test(el.getAttribute('src') || '')) el.src = (el.getAttribute('src'));
      const st = el.getAttribute && el.getAttribute('style'); if (st && st.includes('url(img/')) el.setAttribute('style', (st));
    });
  }))).observe(document.body, { childList: true, subtree: true });
  setInterval(tick, 1000);
  route();
};
})();
App.act('core.step', el => { App.ui['tbl.step'] = +el.dataset.n; App.render(); document.querySelectorAll('.tbl-foot button').forEach(b => b.classList.toggle('on', +b.dataset.n === UI.LAZY_STEP)); });
