/* QCI DQI prototype: Common – All Users (features list sheet "1. Common - All Users").
 * Login (#1), privacy notice (#2), role switcher (#3) and notifications (#7) live in core.js.
 * This module: My Profile & Access Summary (#4) · My Dashboards (#5) + dashboard viewer · Global Search (#6)
 *              Helpdesk (#8) · Help & training drawer (#9, Go-Live).
 * Pages are registered for role '*' so every staff persona can open them under its own prefix (#/<role>/profile …).
 * Shared helper exported for other modules: App.cmRec(kind, id, label) -> link to a record page of the current role,
 * or a read-only quick view (drawer) when the role has no such page (keeps the user in their own persona).
 */
(() => {
const esc = App.esc;
const R = () => App.state.role === 'pv' ? 'pv' : App.state.role;
const enc = encodeURIComponent;

/* ---------- module CSS ---------- */
const css = document.createElement('style');
css.textContent = `
.cm-acc{width:100%;border-collapse:separate;border-spacing:0;font-size:13px}
.cm-acc th{font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--ink-3);text-align:left;padding:8px 12px;border-bottom:1px solid var(--line)}
.cm-acc td{padding:10px 12px;border-bottom:1px solid var(--line-2);vertical-align:top}
.cm-acc tr:last-child td{border-bottom:0}
.cm-acc tr.cm-eff td{background:var(--brand-tt);font-weight:600}
.cm-chips{display:flex;flex-wrap:wrap;gap:6px}
.cm-dim{display:grid;grid-template-columns:150px minmax(0,1fr);gap:10px 16px;align-items:start}
.cm-dim dt{font-size:12px;color:var(--ink-3);font-weight:500;padding-top:3px}
.cm-dim dd{margin:0;font-size:13.5px;font-weight:500}
.cm-fg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.cm-fg > div{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 12px;border-radius:12px;background:var(--sunk)}
.cm-fg b{display:block;font-size:13px;font-weight:600}.cm-fg small{display:block;font-size:11.5px;color:var(--ink-3)}
.cm-role{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border-radius:14px;border:1px solid var(--line);background:var(--card)}
.cm-role.on{border-color:var(--brand);box-shadow:0 0 0 3px var(--brand-t)}
.cm-role > .i{width:34px;height:34px;padding:8px;border-radius:11px;background:var(--brand-t);color:var(--brand-d);flex:none}
.cm-role b{font-size:13.5px}.cm-role p{font-size:12.5px;color:var(--ink-2);margin:2px 0 6px}
.cm-role .cm-r-a{margin-left:auto;flex:none}
.cm-perm{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:600;color:var(--ink-2);background:var(--sunk);border-radius:7px;padding:2px 8px}
.cm-perm .i{width:12px;height:12px;color:var(--green)}
.cm-dgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:16px}
.cm-dcard{display:flex;flex-direction:column;gap:10px;padding:18px 20px;border-radius:var(--r);background:var(--card);box-shadow:var(--shadow);border:1px solid rgba(16,24,40,.035);cursor:pointer;transition:transform .18s var(--ease),box-shadow .18s}
.cm-dcard:hover{transform:translateY(-2px);box-shadow:var(--shadow-2)}
.cm-dcard.land{box-shadow:0 0 0 2px var(--brand),var(--shadow)}
.cm-dcard h3{font-size:16px;font-weight:700;line-height:1.3}
.cm-dcard p{font-size:12.5px;color:var(--ink-2)}
.cm-dtop{display:flex;align-items:flex-start;gap:12px}
.cm-dtop > .i{width:40px;height:40px;padding:10px;border-radius:13px;background:var(--brand-t);color:var(--brand-d);flex:none}
.cm-dtop > div{flex:1;min-width:0}
.cm-dmeta{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12px;color:var(--ink-3)}
.cm-dmeta span{display:inline-flex;align-items:center;gap:5px}.cm-dmeta .i{width:13px;height:13px}
.cm-dfoot{display:flex;align-items:center;gap:8px;margin-top:auto;padding-top:10px;border-top:1px solid var(--line-2)}
.cm-star{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;color:var(--ink-3);flex:none}
.cm-star:hover{background:var(--sunk);color:var(--saffron)}
.cm-star.on{color:var(--saffron)}.cm-star.on .i{fill:var(--saffron)}
.cm-thumb{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;height:46px}
.cm-thumb i{border-radius:5px;background:var(--sunk-2)}.cm-thumb i.k{background:var(--brand-t)}.cm-thumb i.w{grid-column:span 2}
.cm-sq{display:flex;gap:10px;align-items:center;margin-bottom:16px}
.cm-sq .search{flex:1}.cm-sq .search input{width:100%;height:44px;font-size:14px}
.cm-res{display:flex;gap:12px;align-items:flex-start;padding:13px 20px;border-bottom:1px solid var(--line-2)}
.cm-res:last-child{border-bottom:0}
.cm-res > .i{width:32px;height:32px;padding:7px;border-radius:10px;background:var(--sunk);color:var(--ink-2);flex:none}
.cm-res > div{flex:1;min-width:0}
.cm-res .cm-t{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:13.5px;font-weight:600}
.cm-res .cm-s{font-size:12.5px;color:var(--ink-2);margin-top:3px;display:flex;flex-wrap:wrap;gap:4px 14px}
.cm-res .cm-snip{font-size:12.5px;color:var(--ink-2);margin-top:6px;padding:8px 10px;border-radius:10px;background:var(--sunk);line-height:1.55}
.cm-res mark,.cm-hl{background:#FFE9A8;color:inherit;border-radius:3px;padding:0 2px}
.cm-why{font-size:11.5px;color:var(--ink-3);margin-top:4px}
button.link{text-align:left}button.link.mono{font-family:var(--f);font-variant-numeric:tabular-nums;font-size:.92em}
.cm-file{display:flex;align-items:center;flex-wrap:wrap;gap:8px 10px;padding:10px 12px;border:1.5px dashed var(--line);border-radius:12px;background:var(--sunk);font-size:12.5px;color:var(--ink-2)}
.cm-file input{display:none}
.cm-file label{cursor:pointer}
.cm-file .doc{flex:1;padding:6px 10px}.cm-file .cm-fh{flex:1 1 100%;display:flex;align-items:center;gap:8px}.cm-file .cm-fh .i{width:16px;height:16px}
.cm-video{position:relative;border-radius:14px;overflow:hidden;background:linear-gradient(135deg,#0E2A57,#1F4E9C 70%,#2C64C0);color:#fff;aspect-ratio:16/8;display:flex;flex-direction:column;justify-content:flex-end;padding:16px;cursor:pointer}
.cm-video::before{content:"";position:absolute;inset:0;background:radial-gradient(rgba(255,255,255,.08) 1px,transparent 1px);background-size:18px 18px}
.cm-video .cm-play{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);width:58px;height:58px;border-radius:50%;background:rgba(255,255,255,.95);color:var(--brand-d);display:grid;place-items:center;box-shadow:0 8px 24px rgba(0,0,0,.3)}
.cm-video .cm-play .i{width:24px;height:24px;fill:currentColor;margin-left:3px}
.cm-video b{position:relative;font-size:14px}.cm-video small{position:relative;font-size:12px;opacity:.85}
.cm-video .cm-bar{position:relative;height:4px;border-radius:3px;background:rgba(255,255,255,.25);margin-top:10px;overflow:hidden}
.cm-video .cm-bar i{display:block;height:100%;width:0;background:#F6B878}
.cm-video.playing .cm-bar i{animation:cmPlay 30s linear forwards}
.cm-video.playing .cm-play .i{fill:none}
@keyframes cmPlay{to{width:100%}}
.cm-faq details{border:1px solid var(--line);border-radius:12px;padding:0 14px;background:var(--card)}
.cm-faq details + details{margin-top:8px}
.cm-faq summary{cursor:pointer;padding:11px 0;font-size:13px;font-weight:600;list-style:none;display:flex;justify-content:space-between;gap:10px}
.cm-faq summary::-webkit-details-marker{display:none}
.cm-faq summary::after{content:"+";color:var(--ink-3);font-weight:700}
.cm-faq details[open] summary::after{content:"–"}
.cm-faq details p{font-size:12.5px;color:var(--ink-2);padding:0 0 12px}
.cm-man h4{font-size:15px;margin:2px 0 6px}.cm-man p{font-size:13px;color:var(--ink-2)}
.cm-man ol{margin:10px 0 0;padding-left:20px;font-size:13px;color:var(--ink)}.cm-man li{margin-bottom:5px}
.cm-tk-d{font-size:13px;line-height:1.55;padding:12px 14px;border-radius:12px;background:var(--sunk)}
@media (max-width:900px){.cm-fg{grid-template-columns:1fr}.cm-dim{grid-template-columns:1fr}}
`;
document.head.appendChild(css);

/* ---------- record links (used by search, finance …) ---------- */
const hrefFor = (kind, id) => {
  const r = R();
  if (kind === 'app' && App.pageDef(r, 'app')) return `#/${r}/app/${enc(id)}`;
  if (kind === 'entity') {
    if (r === 'ds' && App.pageDef('ds', 'golden')) return `#/ds/golden/${enc(id)}`;
    if (App.pageDef(r, 'entity')) return `#/${r}/entity/${enc(id)}`;
  }
  return null;
};
App.cmRec = (kind, id, label, mono = kind !== 'entity') => {
  if (!id) return '—';
  const h = hrefFor(kind, id), l = label == null ? esc(id) : label;
  return h ? `<a class="link ${mono ? 'mono' : ''}" href="${h}">${l}</a>` : `<button class="link ${mono ? 'mono' : ''}" data-act="cm.peek" data-k="${kind}" data-id="${esc(id)}" title="Quick view">${l}</button>`;
};
/* read-only quick view, always through the access rule */
App.act('cm.peek', el => {
  const sc = App.scope(), k = el.dataset.k, id = el.dataset.id;
  let title = id, body = '';
  if (k === 'app') {
    const a = sc.apps.find(x => x.id === id);
    if (!a) body = UI.callout('warn', 'Outside your access', 'This application is not in your data-access rule.');
    else { const e = DB.entity(a.entity) || {}, st = DB.appStage(a, a.stage) || {};
      body = `<div class="stack">${a.native ? UI.tag('Native DQI record', 'info') : UI.lock('From ' + DB.board(a.board).portal.split(' · ')[0] + ' · read-only')}
        ${UI.kv([['Application ID', UI.mono(a.id)], ['Board', UI.board(a.board)], ['Scheme', esc(DB.scheme(a.scheme).name)], ['Entity', App.fv('entity', e.name)],
          ['State / district', esc((DB.state(a.state) || {}).name) + ' · ' + esc((DB.district(a.district) || {}).name || '')], ['Received', App.fvh('dates', App.fd(a.received), a.received)],
          ['Current stage', App.fvh('dates', esc(st.name || a.common), st.name)], ['Status', App.fvh('status', UI.chip(a.status), a.status)], ['Scope', App.fv('scope', a.scope)], ['Fee', App.fvh('fee', UI.money(a.fee), App.inr(a.fee))]])}</div>`; }
  } else if (k === 'entity') {
    const e = sc.entities.find(x => x.id === id) || (DB.entity(id) && DB.entity(id).mergedInto ? sc.entities.find(x => x.id === DB.entity(id).mergedInto) : null);
    if (!e) body = UI.callout('warn', 'Outside your access', 'This entity has no records in your data-access rule.');
    else { title = e.id; const apps = sc.apps.filter(a => a.entity === e.id);
      body = `<div class="stack">${UI.kv([['Unique Entity ID', UI.mono(e.id)], ['Name', App.fv('entity', e.name)], ['Address', App.fv('entity', e.addr + ' – ' + e.pin)], ['Boards', e.boards.map(b => UI.board(b)).join(' ')],
        ['PAN', App.fv('ids', e.pan)], ['GSTIN', App.fv('ids', e.gstin)], ['ABDM HFR ID', App.fv('ids', e.hfr)], ['Udyam', App.fv('ids', e.udyam)]])}
        <div><div class="sec-t">Applications in your access (${apps.length})</div>${UI.table({ cls: 'dense', cols: [{ l: 'Application', r: a => UI.mono(a.id) }, { l: 'Board', r: a => UI.board(a.board, { sm: true }) }, { l: 'Status', r: a => App.fvh('status', UI.chip(a.status), a.status) }], rows: apps.slice(0, 12) })}</div></div>`; }
  } else if (k === 'cert') {
    const c = sc.certs.find(x => x.no === id);
    if (!c) body = UI.callout('warn', 'Outside your access', '');
    else body = UI.kv([['Certificate number', UI.mono(c.no)], ['Entity', App.fv('entity', (DB.entity(c.entity) || {}).name)], ['Board', UI.board(c.board)], ['Scheme', esc(DB.scheme(c.scheme).name)], ['Scope', App.fv('scope', c.scope)],
      ['Valid', App.fd(c.from) + ' – ' + App.fd(c.to)], ['Status', App.fvh('status', UI.chip(c.status), c.status)], ['Issued in', esc(c.issuedIn)], ['Application', c.app ? UI.mono(c.app) : '—']]);
  }
  App.drawer({ title: esc(title), sub: 'Quick view · read-only · fields follow your data-access rule', body, width: 560 });
});

/* =====================================================================
   #4 My Profile & Access Summary
   ===================================================================== */
const ruleTxt = {
  boards: r => r.boards === '*' ? 'All Boards & divisions' : r.boards.length ? r.boards.join(', ') : 'None',
  schemes: r => r.schemes === '*' ? 'All schemes' : r.schemes.map(s => (DB.scheme(s) || {}).name || s).join(', '),
  states: r => r.states === '*' ? 'All India' : r.states.map(s => (DB.state(s) || {}).name || s).join(', '),
  sectors: r => r.sectors === '*' ? 'All sectors' : r.sectors.map(s => (DB.sector(s) || {}).name || s).join(', '),
  fields: r => { const x = DB.FIELDS.filter(f => (r.fields || {})[f.id] && r.fields[f.id] !== 'show'); return x.length ? x.map(f => `${f.name.split(' (')[0]} (${r.fields[f.id] === 'hide' ? 'hidden' : 'masked'})`).join(', ') : 'All fields shown'; }
};
const MODE_L = { show: 'Shown', mask: 'Masked', hide: 'Hidden' }, MODE_T = { show: 'ok', mask: 'warn', hide: 'bad' };
App.page('*', 'profile', {
  title: 'My Profile & Access', ref: '#4', common: true,
  render() {
    const u = App.user(); if (!u) return '';
    const eff = DB.effRule(u), sc = DB.scope(u), roles = (u.roles || []).map(DB.role).filter(Boolean);
    const daysLeft = u.to ? DB.days(DB.TODAY, u.to) : null;
    const last = DB.audit.find(a => a.ref && String(a.ref).includes(u.name) && /access|rule|user|role|account/i.test(a.module + ' ' + a.action));
    const valid = u.to ? `${App.fd(u.to)} ${daysLeft <= 30 ? UI.chip(daysLeft < 0 ? 'Expired' : `Expires in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`, daysLeft <= 7 ? 'bad' : 'warn') : `<span class="faint">· ${daysLeft} days left</span>`}` : '<span class="faint">No end date · permanent account</span>';
    /* data-access dimensions */
    const schemesHtml = r => {
      if (r.schemes === '*') return 'All schemes of the Boards above';
      const bs = r.boards === '*' ? DB.boards.map(b => b.id) : r.boards;
      return bs.map(b => { const own = r.schemes.filter(s => s.startsWith(b + '-')); return `<div style="margin-bottom:4px">${UI.board(b, { sm: true })} ${own.length ? own.map(s => esc(DB.scheme(s).name)).join(' · ') : '<span class="faint">all schemes</span>'}</div>`; }).join('');
    };
    const dims = eff ? `<dl class="cm-dim">
        <dt>Boards & divisions</dt><dd>${eff.boards === '*' ? `<span class="cm-chips">${DB.boards.map(b => UI.board(b.id, { sm: true })).join('')}</span><div class="hint mt-8">All 7 Boards and divisions</div>` : `<span class="cm-chips">${eff.boards.map(b => UI.board(b)).join('')}</span>`}</dd>
        <dt>Schemes</dt><dd>${schemesHtml(eff)}</dd>
        <dt>Geography</dt><dd>${eff.states === '*' ? 'All India · every State and district' : eff.states.map(s => UI.tag(DB.state(s).name, 'info', 'pin')).join(' ') + ' <span class="faint">(all districts)</span>'}</dd>
        <dt>Sector</dt><dd>${eff.sectors === '*' ? 'All sectors' : eff.sectors.map(s => UI.tag(DB.sector(s).name, 'neutral')).join(' ')}</dd>
      </dl>` : '';
    const fieldGroups = eff ? `<div class="cm-fg">${DB.FIELDS.map(f => { const m = eff.fields[f.id] || 'show'; return `<div><span><b>${esc(f.name)}</b><small>${esc(f.desc)}</small></span>${UI.chip(MODE_L[m], MODE_T[m])}</div>`; }).join('')}</div>` : '';
    /* how the access is built (A-04): union of role rules, narrowed by the user's own rule */
    const build = eff ? `<table class="cm-acc"><thead><tr><th>Source</th><th>Boards</th><th>Schemes</th><th>Geography</th><th>Restricted fields</th></tr></thead><tbody>
      ${roles.map(ro => `<tr><td><b>Role · ${esc(ro.name)}</b></td><td>${esc(ruleTxt.boards(ro.rule))}</td><td>${esc(ruleTxt.schemes(ro.rule))}</td><td>${esc(ruleTxt.states(ro.rule))}</td><td>${esc(ruleTxt.fields(ro.rule))}</td></tr>`).join('')}
      ${u.rule ? `<tr><td><b>Your own rule</b><small class="faint" style="display:block">narrows only</small></td><td>${esc(ruleTxt.boards(u.rule))}</td><td>${esc(ruleTxt.schemes(u.rule))}</td><td>${esc(ruleTxt.states(u.rule))}</td><td>${esc(ruleTxt.fields(u.rule))}</td></tr>` : ''}
      <tr class="cm-eff"><td>Effective access</td><td>${esc(ruleTxt.boards(eff))}</td><td>${esc(ruleTxt.schemes(eff))}</td><td>${esc(ruleTxt.states(eff))}</td><td>${esc(ruleTxt.fields(eff))}</td></tr></tbody></table>` : '';
    const ps = App.personasOf(u);
    return `${UI.ph({ title: 'My Profile & Access', sub: 'Your account, the roles you hold and exactly which data DQI shows you. Roles and access are set by your administrator.', ref: 'Common #4 · PoC 2.0', actions: UI.btn('Change password', { kind: 'ghost', icon: 'key', act: 'cm.pwd' }) })}
    <div class="stack">
      ${UI.sys(`This summary is calculated live from your roles and data-access rule — when an administrator changes your access it updates here immediately${last ? ` · last change: “${esc(last.action)}” by ${esc(last.user)}` : ''}`, last ? last.t : DB.asOf())}
      <div class="grid g-12">
        ${UI.card({ title: 'Account', icon: 'user', body: `<div class="row" style="gap:14px;margin-bottom:16px">${UI.avatar(u.name, 54)}<div><b style="font-size:17px">${esc(u.name)}</b><div class="muted" style="font-size:13px">${esc(u.title)}</div></div></div>
          ${UI.kv([['Official email', esc(u.email)], ['Mobile', '+91 ' + esc(u.mobile)], ['Organisation', esc(u.org)], ['Organisation type', esc(u.orgType)], ['Account status', UI.chip(u.status)], ['Multi-factor authentication', u.mfa ? UI.tag('On', 'ok', 'shield') : UI.tag('Optional for viewer roles', 'neutral')],
            ['Account valid until', valid], ['Last sign-in', u.lastLogin ? App.fd(u.lastLogin) : '—'], ['Privacy notice', u.consent ? 'v' + DB.privacy.version + ' accepted ' + App.fd(u.consent) : '<span class="faint">Not yet accepted</span>']], 1)}` })}
        <div class="stack">
          ${UI.card({ title: `Roles held (${roles.length})`, icon: 'key', sub: ps.length > 1 ? 'You hold more than one role — switch to change the menus and dashboards shown (Common #3). Your data access is the combined access of all roles.' : 'Your data access is the combined access of all your roles (A-04).', body: roles.length ? `<div class="stack-8">${roles.map(ro => { const p = App.personaOf[ro.id], on = p === App.state.role;
            return `<div class="cm-role ${on ? 'on' : ''}">${UI.i(App.roleIcon[p] || 'key')}<div><div class="row" style="gap:8px"><b>${esc(ro.name)}</b>${on ? UI.tag('Current role', 'info') : ''}${ro.mfa ? UI.tag('MFA', 'neutral', 'shield') : ''}</div><p>${esc(ro.desc)}</p>
              <div class="cm-chips">${DB.PERMS.filter(([k]) => ro.perms[k]).map(([, l]) => `<span class="cm-perm">${UI.i('check')}${l}</span>`).join('')}</div></div>
              ${!on && ps.length > 1 && p && p !== App.state.role ? `<div class="cm-r-a">${UI.btn('Switch', { kind: 'soft', sm: true, icon: 'swap', act: 'core.useRole', data: { p } })}</div>` : ''}</div>`; }).join('')}</div>` : UI.empty('key', 'No roles assigned yet', 'An administrator has not given you a role. Raise a helpdesk ticket if you need access.') })}
          ${eff ? UI.card({ title: 'How your access is built', icon: 'layers', sub: 'Union of your roles’ rules, narrowed by any rule set on you individually (A-04). Records outside it are removed before any total is calculated (A-05).', flush: true, body: `<div class="tbl-wrap">${build}</div>` }) : ''}
        </div>
      </div>
      ${eff ? UI.card({ title: 'Data access summary', icon: 'shield', sub: 'Boards, schemes, geography and sectors you can see. Every dashboard, list, search, export and API follows this.', actions: `${UI.mini('Applications', App.num(sc.apps.length))}${UI.mini('Entities', App.num(sc.entities.length))}${UI.mini('Certificates', App.num(sc.certs.length))}`,
          body: `<div class="grid g2" style="gap:24px"><div>${dims}</div><div><div class="sec-t">Field groups</div>${fieldGroups}</div></div>` })
        : UI.card({ body: UI.callout('warn', 'No data access has been assigned to you yet', 'Your account is active, but an administrator has not given you a data-access rule, so DQI shows no data (access is denied by default, A-04). ' ) + `<div class="mt">${UI.btn('Raise a helpdesk ticket', { kind: 'primary', icon: 'headset', go: `#/${R()}/helpdesk` })}</div>` })}
    </div>`;
  }
});

/* =====================================================================
   #5 My Dashboards + dashboard viewer
   ===================================================================== */
const favs = u => (u.favDash = u.favDash || []);
const roleLand = d => !App.previewing() && !App.user().landingDash && App.landingFor(App.state.role) === 'dash/' + d.id;   /* landing that comes from the role, not chosen by the user */
const via = (d, u) => (d.users || []).includes(u.id) ? 'Assigned to you individually' : 'Via role: ' + (u.roles || []).filter(r => (d.roles || []).includes(r)).map(r => DB.role(r).name).join(', ');
const thumb = d => { const ws = (d.pages[0] || { widgets: [] }).widgets; const k = ws.filter(w => w.type === 'kpi').length, o = ws.filter(w => w.type !== 'kpi').length;
  return `<div class="cm-thumb">${Array.from({ length: Math.min(4, k) }, () => '<i class="k"></i>').join('')}${Array.from({ length: Math.min(2, o) }, () => '<i class="w"></i>').join('')}</div>`; };
App.page('*', 'mydash', {
  title: 'My Dashboards', ref: '#5',
  render() {
    const u = App.dataUser(), me = App.user(), list = Dash.forUser(u), f = favs(me), ro = App.previewing();
    const sorted = list.slice().sort((a, b) => (me.landingDash === b.id) - (me.landingDash === a.id) || f.includes(b.id) - f.includes(a.id));
    return `${UI.ph({ title: 'My Dashboards', sub: 'Every dashboard assigned to you, through a role or to you individually. Opening one shows only the pages and widgets assigned to you.', ref: 'Common #5', eyebrow: UI.uc(1) })}
      ${UI.sys(`Dashboards refresh within 15 minutes of the source systems (A-10) · data as of ${App.fdt(DB.asOf())}`, DB.asOf())}
      <div class="mt">${list.length ? `<div class="cm-dgrid">${sorted.map(d => { const land = me.landingDash === d.id, fav = f.includes(d.id), pages = d.pages.filter(p => Dash.visible(p, u));
        return `<article class="cm-dcard ${land ? 'land' : ''}" data-go="#/${R()}/dash/${d.id}">
          <div class="cm-dtop">${UI.i(d.board ? 'building' : d.id === 'D-FIN' ? 'rupee' : 'grid')}<div><h3>${esc(d.name)}</h3><p>${esc(d.desc)}</p></div>
            <button class="cm-star ${fav ? 'on' : ''}" data-act="cm.fav" data-id="${d.id}" aria-label="${fav ? 'Remove from favourites' : 'Mark as favourite'}" title="${fav ? 'Favourite' : 'Mark as favourite'}" ${ro ? 'disabled' : ''}>${UI.i('star')}</button></div>
          ${thumb(d)}
          <div class="cm-dmeta"><span>${UI.i('refresh')}Last refreshed ${App.ft(DB.asOf())} · ${App.ago(DB.asOf())}</span><span>${UI.i('layers')}${pages.length} page${pages.length === 1 ? '' : 's'}</span><span>${UI.i('users')}${esc(via(d, u))}</span></div>
          <div class="cm-dfoot">${land ? UI.tag('Landing page', 'ok', 'home') : roleLand(d) ? UI.tag('Landing page · set by your role', 'ok', 'home') : UI.btn('Set as landing page', { kind: 'text', sm: true, act: 'cm.landing', data: { id: d.id }, disabled: ro })}<span style="margin-left:auto"></span>${d.board ? UI.board(d.board, { sm: true }) : ''}${UI.btn('Open', { kind: 'soft', sm: true, icon: 'ar', iconRight: true, go: `#/${R()}/dash/${d.id}` })}</div>
        </article>`; }).join('')}</div>`
      : UI.card({ body: UI.empty('grid', 'No dashboards assigned to you yet', 'An administrator assigns dashboards to roles or to individual users. Raise a helpdesk ticket if you expected one here.') })}</div>`;
  }
});
App.act('cm.fav', el => { const me = App.user(), f = favs(me), id = el.dataset.id, d = DB.dashboard(id); const i = f.indexOf(id); if (i >= 0) f.splice(i, 1); else f.push(id); App.toast(i >= 0 ? 'Removed from favourites' : 'Marked as favourite', 'ok', d ? d.name : ''); App.render(); });
App.act('cm.landing', el => { const me = App.user(), d = DB.dashboard(el.dataset.id); me.landingDash = d.id; App.audit({ module: 'Dashboards', action: 'Set landing dashboard', ref: d.name, new: d.name }); App.toast('Landing page set', 'ok', `${d.name} opens first after you sign in`); App.render(); });

let lastView = null;
window.addEventListener('hashchange', () => { lastView = null; });
App.page('*', 'dash', {
  title: 'Dashboard', ref: '#5', nav: 'mydash',
  render([id]) {
    const d = DB.dashboard(id), u = App.dataUser(), me = App.user();
    const back = `#/${R()}/mydash`;
    if (!d || !Dash.forUser(u).some(x => x.id === d.id)) return `${UI.ph({ title: d ? esc(d.name) : 'Dashboard', back, ref: 'Common #5' })}${UI.card({ body: UI.empty('lock', 'This dashboard is not assigned to you', d && d.status !== 'Published' ? `It is in ${d.status.toLowerCase()} status and not yet published.` : 'Dashboards appear here once an administrator assigns them to one of your roles or to you.') })}`;
    const pages = d.pages.filter(p => Dash.visible(p, u));
    const key = 'cm.dp.' + d.id, cur = pages.find(p => p.id === App.get(key)) || pages[0];
    const px = 'cm.d.' + d.id, sc = App.scope(), f = Dash.F(px);
    const hiddenW = cur ? cur.widgets.filter(w => !Dash.visible(w, u)).length : 0, hiddenP = d.pages.length - pages.length;
    const fav = favs(me).includes(d.id), ro = App.previewing();
    return `${UI.ph({ title: esc(d.name), sub: esc(d.desc), back, ref: 'Common #5', eyebrow: `${UI.uc(1)} My Dashboards · v${d.version}`,
        actions: `<button class="cm-star ${fav ? 'on' : ''}" data-act="cm.fav" data-id="${d.id}" title="Mark as favourite" ${ro ? 'disabled' : ''}>${UI.i('star')}</button>${me.landingDash === d.id ? UI.tag('Landing page', 'ok', 'home') : roleLand(d) ? UI.tag('Landing page · set by your role', 'ok', 'home') : UI.btn('Set as landing page', { kind: 'ghost', sm: true, icon: 'home', act: 'cm.landing', data: { id: d.id }, disabled: ro })}` })}
      ${pages.length > 1 ? UI.tabs(key, pages.map(p => [p.id, esc(p.name)]), pages[0].id) : ''}
      ${(d.filters || []).length ? Dash.filterBar(px, d.filters) : ''}
      ${UI.sys(`Showing only data in your access rule${hiddenP || hiddenW ? ` · ${[hiddenP ? hiddenP + ' page' + (hiddenP > 1 ? 's' : '') : '', hiddenW ? hiddenW + ' widget' + (hiddenW > 1 ? 's' : '') : ''].filter(Boolean).join(' and ')} not assigned to you ${hiddenP + hiddenW > 1 ? 'are' : 'is'} hidden` : ''} · last refreshed ${App.fdt(DB.asOf())}`, DB.asOf())}
      <div class="mt">${cur ? Dash.page(cur, { sc, f }) : UI.card({ body: UI.empty('grid', 'No pages of this dashboard are assigned to you', '') })}</div>`;
  },
  mount(root, [id]) {
    const d = DB.dashboard(id); if (!d || lastView === id) return; lastView = id;
    if (Dash.forUser(App.dataUser()).some(x => x.id === id)) App.audit({ module: 'Dashboard access', action: 'Viewed dashboard' + (App.previewing() ? ' (preview)' : ''), ref: d.name });
  }
});

/* =====================================================================
   #6 Global Search
   ===================================================================== */
let DOCS = null;
const docIndex = () => {
  if (DOCS) return DOCS;
  const firstApp = fn => DB.apps.find(fn);
  const heroCert = DB.cert('NABH/H-2025-0871');
  const t17 = firstApp(a => a.scheme === 'NABL-T' && a.ncs > 2 && a.status === 'In progress');
  const cb = firstApp(a => a.board === 'NABCB' && a.status === 'Approved');
  const zed = firstApp(a => a.scheme === 'NDIE-ZED' && a.status === 'Approved');
  const eia = firstApp(a => a.scheme === 'NABET-EIA');
  const shco = firstApp(a => a.scheme === 'NABH-SHCO' && a.status === 'In progress' && a.state === '27');
  const D = (id, name, app, kind, date, text) => app ? { id, name, app: app.id || app, kind, date, text } : null;
  DOCS = [
    D('DOC-88231', 'Assessment report – clinical laboratory (ISO 15189).pdf', 'DQI-NABL-2026-000123', 'Assessment report', '2026-10-19', 'On-site assessment held 15–18 Oct 2026 at Plot 14, MIDC Satpur, Nashik. Major non-conformity under clause 7.3.7: internal quality control rules not applied for HbA1c runs between July and September 2026. Minor: calibration certificate of centrifuge C-02 expired on 12 Aug 2026. Assessor recommends verification of corrective action before the committee decision.'),
    D('DOC-88247', 'Corrective action evidence – centrifuge C-02 calibration.pdf', 'DQI-NABL-2026-000123', 'NC closure evidence', '2026-10-28', 'Calibration certificate CC-2026-4471 for centrifuge C-02 issued by an accredited calibration laboratory, valid until October 2027. Root cause: calibration calendar not linked to the equipment register.'),
    D('DOC-88302', 'Q-Setu correspondence QS-241777 – assessment scheduling.pdf', 'DQI-NABL-2026-000123', 'Correspondence', '2026-11-02', 'Applicant requested an early date for the verification visit of HbA1c internal quality control records. Ticket QS-241777 raised on Q-Setu and linked to the application.'),
    D('DOC-71102', 'Final assessment summary – hospital accreditation.pdf', 'DQI-NABH-2025-000871', 'Assessment report', '2025-06-20', 'Full hospital accreditation, 120 beds. Fire safety drill records (FMS.4) verified. Infection control programme (HIC.2) compliant. Medication storage (MOM.3) observations closed. Recommended for accreditation.'),
    heroCert ? D('DOC-71145', `Accreditation certificate ${heroCert.no}.pdf`, 'DQI-NABH-2025-000871', 'Certificate', heroCert.from, `This is to certify that MediCare Hospital & Diagnostics, Plot 14, MIDC Satpur, Nashik 422007 is accredited for full hospital accreditation – 120 beds. Certificate number ${heroCert.no}, valid until ${App.fd(heroCert.to)}.`) : null,
    D('DOC-80514', 'Assessment report – testing laboratory (ISO/IEC 17025).pdf', t17, 'Assessment report', t17 && t17.hist[Math.min(3, t17.hist.length - 1)].in, 'Clause 7.7 ensuring validity of results: proficiency testing participation not planned for pesticide residue analysis. Intermediate checks of the GC-MS not recorded. Witnessed tests: moisture, aflatoxin B1.'),
    D('DOC-66120', 'Witness audit report – ISO 9001 certification body.pdf', cb, 'Witness audit', cb && cb.received, 'Witness audit of a stage 2 audit at a manufacturing client. Audit team competence and impartiality arrangements found effective. Sampling of multi-site certification reviewed.'),
    D('DOC-90377', 'ZED maturity assessment report.pdf', zed, 'Assessment report', zed && zed.received, 'ZED maturity assessment of an MSME unit: energy management, waste reduction and process control parameters assessed. Recommended level ZED Silver. Udyam registration verified.'),
    D('DOC-61209', 'EIA consultant organisation – functional area experts.pdf', eia, 'Application dossier', eia && eia.received, 'List of functional area experts for air pollution, water pollution and hydrogeology. Sector 1 (mining) and sector 38 (building and construction) applied for.'),
    D('DOC-74480', 'SHCO pre-assessment report.pdf', shco, 'Assessment report', shco && shco.received, 'Pre-assessment of a small healthcare organisation, 30 beds. Infection control committee constituted; biomedical waste records incomplete for October.')
  ].filter(Boolean);
  return DOCS;
};
const ID_PATTERNS = [['PAN', /^[A-Z]{5}[0-9]{4}[A-Z]$/], ['GSTIN', /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]{3}$/], ['CIN', /^[LU][0-9]{5}[A-Z0-9]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/], ['Udyam', /^UDYAM-/], ['ABDM HFR ID', /^IN[0-9]{8,12}$/]];
const idKind = Q => (ID_PATTERNS.find(([, re]) => re.test(Q)) || [])[0] || null;
const hl = (text, toks) => { let s = esc(text); toks.filter(t => t.length > 1).forEach(t => { s = s.replace(new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>'); }); return s; };
const snippet = (text, toks) => { const lo = text.toLowerCase(), i = Math.max(0, lo.indexOf(toks[0] || '')); const s = Math.max(0, i - 70), e = Math.min(text.length, i + 170); return (s ? '… ' : '') + hl(text.slice(s, e), toks) + (e < text.length ? ' …' : ''); };

function runSearch(q) {
  const sc = App.scope(), Q = q.trim().toUpperCase(), toks = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const out = { apps: [], entities: [], certs: [], docs: [], notes: [] };
  if (!Q) return out;
  const mode = g => sc.mode(g), kind = idKind(Q);
  /* applications: Unique Application ID or Board application number */
  if (Q.length >= 4) out.apps = sc.apps.filter(a => a.id.includes(Q) || (a.srcId && a.srcId.toUpperCase().includes(Q))).map(a => ({ a, why: a.id.includes(Q) ? 'Unique Application ID' : 'Board application number' }));
  /* entities: Unique Entity ID, name (entity group) and identifiers (ids group) */
  const ents = []; const seen = new Set();
  const addE = (e, why) => { if (!seen.has(e.id)) { seen.add(e.id); ents.push({ e, why }); } };
  sc.entities.forEach(e => { if (Q.length >= 4 && e.id.includes(Q)) addE(e, 'Unique Entity ID'); });
  /* a retired alias (merged record) still finds its golden record (IDs are never reused) */
  if (Q.length >= 4) DB.entities.filter(e => e.status === 'Merged' && e.mergedInto && e.id.includes(Q)).forEach(e => { const g = sc.entities.find(x => x.id === e.mergedInto); if (g) addE(g, 'Retired alias ' + e.id); });
  if (mode('entity') === 'show') sc.entities.forEach(e => { const n = e.name.toLowerCase(); if (toks.length && toks.every(t => n.includes(t))) addE(e, 'Entity name'); });
  else if (!kind && !/^(DQI|QE|INV)-/.test(Q)) out.notes.push(['Entity names are not searchable', `“${DB.FIELDS.find(f => f.id === 'entity').name}” is ${mode('entity') === 'hide' ? 'hidden' : 'masked'} by your data-access rule, so names are left out of the search (A-05).`]);
  const idHits = [];
  if (mode('ids') === 'show') {
    sc.entities.forEach(e => { const f = [['PAN', e.pan], ['GSTIN', e.gstin], ['CIN', e.cin], ['Udyam', e.udyam], ['ABDM HFR ID', e.hfr]].concat(Object.entries(e.src || {}).map(([b, v]) => [b + ' registration no.', v]));
      const m = f.find(([, v]) => v && (String(v).toUpperCase() === Q || (Q.length >= 6 && String(v).toUpperCase().includes(Q)))); if (m) { addE(e, m[0] + ' ' + m[1]); idHits.push(e.id); } });
  } else if (kind || Q.length >= 8 && /^[A-Z0-9-]+$/.test(Q) && !/^(DQI|QE|INV|NC|QS|HD|MQ)-/.test(Q) && !/\//.test(Q)) {
    out.notes.push([`${kind || 'Identifier'} search is not available to you`, `PAN, GSTIN, CIN, Udyam, ABDM HFR and Board registration numbers belong to the field group “Entity identifiers”, which your data-access rule ${mode('ids') === 'hide' ? 'hides' : 'masks'}. Restricted fields are not searchable (Common #6, A-05).`]);
  }
  out.entities = ents;
  if (Q.length >= 4) out.certs = sc.certs.filter(c => c.no.toUpperCase().includes(Q)).map(c => ({ c, why: 'Certificate number' }));
  /* full text inside documents (docs group) */
  if (mode('docs') === 'hide') { if (toks.length) out.notes.push(['Documents are not searched', '“Documents” are hidden by your data-access rule, so full-text search inside documents is switched off for you.']); }
  else { const appSet = new Set(sc.apps.map(a => a.id)); out.docs = docIndex().filter(d => appSet.has(d.app) && toks.length && toks.every(t => (d.name + ' ' + d.text + ' ' + d.app).toLowerCase().includes(t))); }
  if (kind && mode('ids') === 'show' && !idHits.length) out.notes.push([`No entity in your access has this ${kind}`, 'Only records inside your data-access rule are searched.']);
  return out;
}
App.page('*', 'search', {
  title: 'Search', ref: '#6',
  render([q = '']) {
    const res = runSearch(q), sc = App.scope(), kind = App.get('cm.sk', 'all'), sort = App.get('cm.sort', 'rel');
    if (App.get('cm.sq.for') !== q) { App.ui['cm.sq'] = q; App.ui['cm.sq.for'] = q; }
    const toks = q.trim().toLowerCase().split(/\s+/).filter(Boolean), Q = q.trim().toUpperCase();
    /* one flat list of items: {k, date, name, exact, html} */
    const items = [];
    res.apps.forEach(({ a, why }) => { const e = DB.entity(a.entity) || {};
      items.push({ k: 'apps', date: a.received, name: a.id, exact: a.id === Q, html: `<div class="sr">${UI.i('filetext')}<div><div class="sr-t">${App.cmRec('app', a.id, hl(a.id, [q.trim().toLowerCase()]))}${App.fvh('status', `<span class="sr-st">${esc(a.status)}</span>`, a.status)}</div>
        <div class="sr-m">${App.fv('entity', e.name)} · ${esc(a.board)} ${esc(DB.scheme(a.scheme).name)} · ${esc((DB.district(a.district) || {}).name || '')}, ${esc((DB.state(a.state) || {}).name || '')} · received ${App.fd(a.received)}</div></div></div>` }); });
    res.entities.forEach(({ e, why }) => items.push({ k: 'entities', date: e.created, name: e.name, exact: e.id === Q || e.pan === Q, html: `<div class="sr">${UI.i('building')}<div><div class="sr-t">${App.cmRec('entity', e.id, App.fvt('entity', e.name) != null ? hl(App.fvt('entity', e.name), toks) : esc(e.id), false)}<span class="sr-id">${esc(e.id)}</span></div>
        <div class="sr-m">${App.fv('entity', e.addr)} · ${e.boards.join(' + ')} · matched on ${esc(why)}</div></div></div>` }));
    res.certs.forEach(({ c }) => items.push({ k: 'certs', date: c.from, name: c.no, exact: c.no.toUpperCase() === Q, html: `<div class="sr">${UI.i('qr')}<div><div class="sr-t">${App.cmRec('cert', c.no, hl(c.no, [q.trim().toLowerCase()]))}${App.fvh('status', `<span class="sr-st">${esc(c.status)}</span>`, c.status)}</div>
        <div class="sr-m">${App.fv('entity', (DB.entity(c.entity) || {}).name)} · ${esc(c.board)} ${esc(DB.scheme(c.scheme).name)} · valid to ${App.fd(c.to)}</div></div></div>` }));
    res.docs.forEach(d => items.push({ k: 'docs', date: d.date, name: d.name, exact: false, html: `<div class="sr">${UI.i('file')}<div><div class="sr-t"><span>${hl(d.name, toks)}</span></div>
        <div class="sr-m">${esc(d.kind)} · application ${App.cmRec('app', d.app)} · ${App.fd(d.date)}</div><div class="sr-snip">${snippet(d.text, toks)}</div></div></div>` }));
    const cnt = k => items.filter(x => x.k === k).length;
    let list = items.filter(x => kind === 'all' || x.k === kind);
    const ORD = { apps: 0, certs: 1, entities: 2, docs: 3 };
    list.sort(sort === 'new' ? (x, y) => (y.date || '').localeCompare(x.date || '') : sort === 'old' ? (x, y) => (x.date || '').localeCompare(y.date || '') : sort === 'az' ? (x, y) => x.name.localeCompare(y.name)
      : (x, y) => (y.exact - x.exact) || (ORD[x.k] - ORD[y.k]) || (y.date || '').localeCompare(x.date || ''));
    const LIM = App.get('cm.lim', 25), shown = list.slice(0, LIM);
    const tabs = [['all', 'All', items.length], ['apps', 'Applications', cnt('apps')], ['entities', 'Entities', cnt('entities')], ['certs', 'Certificates', cnt('certs')], ['docs', 'Documents', cnt('docs')]];
    return `<div class="sr-page">
      <div class="sr-box">${UI.i('search')}<input type="search" id="cm-sq" data-bind="cm.sq" value="${esc(App.get('cm.sq', q))}" placeholder="Search applications, entities, certificates, PAN / GSTIN / HFR, or words in documents" autocomplete="off"><span class="sr-ref">${UI.ref('Common #6')}</span></div>
      ${q ? `<div class="sr-bar"><div class="sr-tabs">${tabs.map(([k, l, n]) => `<button class="${kind === k ? 'on' : ''}" data-key="cm.sk" data-tab="${k}">${l}<span>${App.num(n)}</span></button>`).join('')}</div>
        <label class="sr-sort">Sort${UI.select('cm.sort', [['rel', 'Most relevant'], ['new', 'Newest first'], ['old', 'Oldest first'], ['az', 'Name / ID (A–Z)']], { def: 'rel' })}</label></div>` : ''}
      ${res.notes.map(([t, x]) => `<div class="sr-note">${UI.i('lock')}<span><b>${esc(t)}.</b> ${esc(x)}</span></div>`).join('')}
      ${!q ? `<div class="sr-empty">Try <button class="link" data-act="cm.try" data-q="DQI-NABL-2026-000123">DQI-NABL-2026-000123</button>, <button class="link" data-act="cm.try" data-q="AAKCM4521F">AAKCM4521F</button>, <button class="link" data-act="cm.try" data-q="NABH/H-2025-0871">NABH/H-2025-0871</button> or <button class="link" data-act="cm.try" data-q="HbA1c">HbA1c</button></div>`
        : !items.length ? `<div class="sr-empty">${App.correct && App.correct(q) ? `Did you mean <button class="link" data-act="cm.try" data-q="${esc(App.correct(q))}">${esc(App.correct(q))}</button>?<br>` : ''}No records in your access match “${esc(q)}”.<small>Only records inside your data-access rule are searched; restricted fields are never searched.</small></div>`
        : `<div class="sr-count">${App.num(list.length)} result${list.length === 1 ? '' : 's'}</div><div class="sr-list">${shown.map(x => x.html).join('')}</div>${list.length > LIM ? `<div class="sr-more"><button class="btn ghost sm" data-act="cm.more">Show more (${App.num(list.length - LIM)} left)</button></div>` : ''}`}
    </div>`;
  },
  mount(root, [q = '']) { const i = root.querySelector('#cm-sq'); if (i) i.addEventListener('keydown', e => { if (e.key === 'Enter') App.actions['cm.search'](); });
    const g = document.getElementById('gsearch'); if (g && q && g.value !== q) { g.value = q; App.ui['gs.q'] = q; } }
});
App.act('cm.try', el => { App.ui['cm.sq'] = el.dataset.q; App.actions['cm.search'](); });
App.act('cm.more', () => { App.set('cm.lim', App.get('cm.lim', 25) + 25); });
App.act('cm.search', () => { App.ui['cm.lim'] = 25; const q = (App.get('cm.sq', '') || '').trim(); App.ui['gs.q'] = q; const g = document.getElementById('gsearch'); if (g) g.value = q; App.ui['cm.sk'] = 'all'; if (q) App.go(`#/${R() === 'pv' ? 'ld' : R()}/search/${enc(q)}`); });

/* =====================================================================
   #8 Raise Helpdesk Ticket
   ===================================================================== */
const HD_CATS = ['Login', 'Data', 'Dashboard', 'Report', 'Other'];
/* a few more sample tickets so every persona has a history (module-local seed) */
[['HD-2026-0139', 'u-sa', 'Report', 'Scheduled Excel report to NABH CEO arrived without the State column', 'Resolved', '2026-11-05T11:20', [['2026-11-05T15:10', 'DQI Support (L2)', 'The State column was restricted for that recipient; the report now follows the recipient’s rule as designed.']]],
 ['HD-2026-0148', 'u-fn', 'Data', 'Invoice INV/NABCB amounts differ from the accounting file for October', 'In progress', '2026-11-21T09:45', [['2026-11-21T13:00', 'DQI Support (L1)', 'Checked: the difference is in the source file. Shared with the accounts team for correction at source (A-23).']]],
 ['HD-2026-0150', 'u-co', 'Login', 'OTP not received on mobile when signing in from the field office', 'Resolved', '2026-11-24T08:50', [['2026-11-24T09:30', 'DQI Support (L1)', 'SMS gateway delay cleared. You can also use the authenticator app code.']]]]
  .forEach(([id, user, cat, desc, status, t, ups]) => { if (!DB.helpdesk.some(x => x.id === id)) DB.helpdesk.push({ id, user, cat, desc, status, t, updates: ups.map(([t2, by, text]) => ({ t: t2, by, text })) }); });
const nextTicket = () => 'HD-2026-' + String(Math.max(151, ...DB.helpdesk.map(t => +t.id.split('-')[2] || 0)) + 1).padStart(4, '0');
App.page('*', 'helpdesk', {
  title: 'Helpdesk', ref: '#8', common: true,
  render() {
    const u = App.user(), mine = DB.helpdesk.filter(t => t.user === u.id), st = App.get('cm.hd.st', 'all');
    const rows = mine.filter(t => st === 'all' || t.status === st), file = App.get('cm.hd.file', '');
    const cnt = s => mine.filter(t => t.status === s).length;
    return `${UI.ph({ title: 'Helpdesk', sub: 'Raise a request about the DQI platform — sign-in, data, dashboards or reports — and follow it to resolution.', ref: 'Common #8' })}
    <div class="grid g-12">
      ${UI.card({ title: 'Raise a ticket', icon: 'headset', body: `<div class="stack-14">
          ${UI.field({ l: 'Category', k: 'cm.hd.cat', v: 'Data', opts: HD_CATS, req: true })}
          ${UI.field({ l: 'Description', k: 'cm.hd.desc', type: 'textarea', rows: 5, req: true, ph: 'What happened, on which screen, and what you expected to see' })}
          <div class="field"><span class="lbl">Screenshot / attachment</span>
            <div class="cm-file">${file ? UI.doc(file.split('|')[0], file.split('|')[1] || '', 'image') + `<button class="icon-btn" data-act="cm.hdRm" aria-label="Remove attachment">${UI.i('x')}</button>`
              : `<span class="cm-fh">${UI.i('clip')}PNG, JPG or PDF · up to 5 MB</span><label class="btn ghost sm" for="cm-hd-file">${UI.i('upload')}<span>Attach file</span></label>${UI.btn('Capture this screen', { kind: 'subtle', sm: true, icon: 'image', act: 'cm.hdCap' })}`}<input type="file" id="cm-hd-file" accept="image/*,.pdf"></div></div>
          ${UI.btn('Submit ticket', { kind: 'primary', icon: 'send', act: 'cm.hdSubmit', cls: 'wide' })}
          ${UI.callout('info', 'For DQI platform users', 'Applicants and stakeholders keep using Q-Setu for their tickets; those are read into DQI (A-20).')}
        </div>` })}
      ${UI.card({ title: 'My tickets', icon: 'inbox', sub: 'You are notified in-app on every status update (Common #7).', flush: true,
        body: `<div style="padding:4px 20px 10px">${UI.seg('cm.hd.st', [['all', 'All', mine.length], ['Open', 'Open', cnt('Open')], ['In progress', 'In progress', cnt('In progress')], ['Resolved', 'Resolved', cnt('Resolved')]], 'all')}</div>` + UI.table({ empty: mine.length ? 'No tickets with this status' : 'You have not raised any tickets yet', rows, rowAct: t => ({ act: 'cm.hdOpen', data: { id: t.id } }), cols: [
          { l: 'Ticket', r: t => `<b class="mono">${t.id}</b><small>${App.fdt(t.t)}</small>` },
          { l: 'Category', r: t => UI.tag(t.cat, 'neutral') },
          { l: 'Description', r: t => `<span style="display:block;max-width:320px">${esc(t.desc.length > 90 ? t.desc.slice(0, 88) + '…' : t.desc)}</span>${t.file ? `<small>${UI.i('clip')} ${esc(t.file.split('|')[0])}</small>` : ''}` },
          { l: 'Status', r: t => UI.chip(t.status) },
          { l: 'Last update', r: t => { const x = t.updates[t.updates.length - 1]; return x ? `<span style="display:block;max-width:240px">${esc(x.text)}</span><small>${esc(x.by)} · ${App.ago(x.t)}</small>` : '—'; } }] }) })}
    </div>`;
  },
  mount(root) {
    const inp = root.querySelector('#cm-hd-file');
    if (inp) inp.addEventListener('change', () => { const f = inp.files && inp.files[0]; if (!f) return; App.ui['cm.hd.file'] = f.name + '|' + (f.size > 1048576 ? (f.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(f.size / 1024)) + ' KB'); App.render(); });
  }
});
App.act('cm.hdCap', () => { App.ui['cm.hd.file'] = `dqi-screen-${App.nowISO().replace(/[-:T]/g, '').slice(0, 12)}.png|412 KB · captured from DQI`; App.render(); });
App.act('cm.hdRm', () => { delete App.ui['cm.hd.file']; App.render(); });
App.act('cm.hdSubmit', () => {
  const u = App.user(), desc = (App.get('cm.hd.desc', '') || '').trim(), cat = App.get('cm.hd.cat', 'Data');
  if (desc.length < 10) { App.toast('Please describe the problem', 'warn', 'At least a sentence helps the support team.'); return; }
  const id = nextTicket(), t = App.nowISO(), R0 = R() === 'pv' ? 'sa' : R(), go = `#/${R0}/helpdesk`;
  const tk = { id, user: u.id, cat, desc, status: 'Open', t, file: App.get('cm.hd.file', ''), updates: [{ t, by: 'System', text: 'Ticket created and queued for DQI Support (L1).' }] };
  DB.helpdesk.unshift(tk);
  ['cm.hd.desc', 'cm.hd.file'].forEach(k => delete App.ui[k]); App.ui['cm.hd.st'] = 'all';
  App.audit({ module: 'Helpdesk', action: 'Raised helpdesk ticket', ref: id, new: cat });
  App.notify({ users: [u.id], title: `Ticket ${id} received`, text: `${cat} · DQI Support will update you here`, tone: 'info', go });
  App.toast(`Ticket ${id} created`, 'ok', 'You will be notified on each update');
  App.render();
  setTimeout(() => {
    tk.status = 'In progress'; const x = { t: App.nowISO(), by: 'DQI Support (L1) · Ritu Sharma', text: `Assigned to L1 support. We are reproducing the ${cat.toLowerCase()} issue and will update you within 4 working hours.` }; tk.updates.push(x);
    App.notify({ users: [u.id], title: `${id} is now in progress`, text: x.text, tone: 'info', go });
    App.toast(`Update on ${id}`, 'info', 'Status changed to In progress');
    if (App.state.page === 'helpdesk' && !document.querySelector('#modal-root.open')) App.render();
  }, 6000);
});
App.act('cm.hdOpen', el => {
  const t = DB.helpdesk.find(x => x.id === el.dataset.id); if (!t) return;
  App.drawer({ title: `Ticket ${t.id}`, sub: `${t.cat} · raised ${App.fdt(t.t)}`, width: 520, body: `<div class="stack">
    <div class="row">${UI.chip(t.status)}${UI.tag(t.cat, 'neutral')}</div>
    <div class="cm-tk-d">${esc(t.desc)}</div>
    ${t.file ? UI.doc(t.file.split('|')[0], t.file.split('|')[1] || '', 'image') : ''}
    <div><div class="sec-t">Updates</div>${UI.timeline(t.updates.slice().reverse().map(x => ({ title: x.text, actor: x.by, t: x.t, tone: x.by === 'System' ? 'ok' : 'neutral' })))}</div></div>` });
});

/* =====================================================================
   #9 Help & Training (Go-Live) — opened from the ? button in the top bar
   ===================================================================== */
const HELP = {
  'sa/users': ['Create and maintain DQI user accounts.', ['Select “New user” and fill name, official email, mobile and organisation.', 'Pick one or more roles; the access preview shows what the user will see.', 'Set “valid until” for Ministry and State accounts — DQI suspends them automatically on that date.']],
  'sa/roles': ['Define roles and what they may do (view, drill-down, export, schedule, annotate, administer).', ['Open a role to see its permissions and default data rule.', 'Changes apply to every user holding the role at their next page load.']],
  'sa/access': ['Restrict data by Board, scheme, geography, sector and field group.', ['Choose the user or role.', 'Tick the Boards and schemes, then set each field group to show, mask or hide.', 'Use “View as user” to check the result before you tell the user.']],
  'sa/viewas': ['See DQI exactly as another user sees it, read-only.', ['Pick a user and select “Preview”.', 'Export is disabled and the preview is recorded in the audit log.']],
  'sa/dashboards': ['Build dashboards without code and assign them to roles or users.', ['Add a page, drag in widgets from the KPI library, choose the breakdown.', 'Assign pages or single widgets to roles or users.', 'Publish — assigned users see it under My Dashboards.']],
  'sa/tracking': ['Configure each Board’s tracking structure: stages, SLAs, owners and transitions.', ['Edit a draft version, map each stage to a common reporting stage.', 'Publish — running applications keep their history.']],
  'sa/audit': ['Search the immutable audit log of every change, view, export and preview.'],
  'ba/users': ['Manage the users of your own Board only.', ['Board administrators cannot widen access beyond the Board (A-DA-08).']],
  'ld/overview': ['QCI-wide performance across Boards and divisions.', ['Use the filters to narrow by Board, scheme, sector, State or period.', 'Select any number to drill down to the list behind it.']],
  'ld/drill': ['Go from national totals down to a single application.', ['National → Board → scheme → State → district → application.', 'The breadcrumb shows where you are; select a level to go back.']],
  'ld/app': ['Everything about one application: stage timeline, non-conformities, documents and audit trail.'],
  'ld/entity': ['Entity 360: one golden record with applications and certificates from every Board.'],
  'ld/map': ['GIS view of accredited entities, applications and assessor coverage by State and district.'],
  'ld/flags': ['Automatic flags: SLA breaches, NC spikes, repeated assessor pairings and expiring accreditations.'],
  'ld/reports': ['Build, save, schedule and export reports. Exports leave out fields restricted for you.'],
  'co/queue': ['Your work queue: applications assigned to you, sorted by SLA risk.', ['Open an application, record the stage outcome and move it on.', 'Items past their SLA are shown in red at the top.']],
  'co/newapp': ['Capture a new application natively in DQI for Boards or schemes without a portal.'],
  'sv/approvals': ['Approvals: stage sign-offs set in the tracking structure. Review and approve or send back.'],
  'ds/match': ['Review possible duplicate entities and merge, link or reject them.', ['Open a pair to compare attributes side by side.', 'Pick the surviving value per attribute and merge — applications from both Boards move to one golden record.', 'A merge can be reversed from the golden record’s history.']],
  'ds/golden': ['Golden records: the single version of each entity across Boards.'],
  'ds/feeds': ['Monitor every source feed: last received, records read and rejected, and failures.'],
  'fn/fees': ['Fee collection across QCI by Board, scheme and period.', ['Pick a period and Board in the filter bar.', 'Select a Board in the table to see its invoice list.']],
  'fn/ageing': ['Outstanding invoices by age bucket, Board and entity.', ['Select a bucket to list its invoices with the linked entity and application.']],
  'fn/invoices': ['Search and view invoices (read-only, from Board portals and the QCI accounting system).'],
  'fn/recon': ['Differences between Board-portal invoices and the QCI accounting system.', ['Review each difference.', 'Mark it “explained” with a remark. Corrections are made in the source systems (A-23).']],
  '*/mydash': ['All dashboards assigned to you. Star your favourites and choose one as your landing page.'],
  '*/dash': ['A dashboard assigned to you. Only the pages and widgets assigned to you are shown, with your data-access rule applied.'],
  '*/search': ['Search applications, entities, certificates, identifiers and document text. Restricted fields are not searchable.'],
  '*/helpdesk': ['Raise and follow support tickets about the DQI platform.'],
  '*/profile': ['Your account, roles and a live summary of the data you can see.']
};
const FAQ = [
  ['Why do some values show “Restricted” or appear masked?', 'Your data-access rule hides or masks some field groups (for example fees or contact details). Totals and charts are calculated only on records you may see (A-05).'],
  ['Who can change my access?', 'The QCI Super Administrator, or your Board administrator for Board-scoped users. Your profile page updates as soon as they do.'],
  ['How fresh is the data?', 'Dashboards refresh within 15 minutes of the source systems; the time is shown at the top right of every screen.'],
  ['Can I edit a record that came from a Board portal?', 'No. Records read from Board portals are read-only in DQI; changes are made in the source portal (A-02).'],
  ['How do I report a problem?', 'Open Helpdesk from the sidebar, choose a category, describe the problem and attach a screenshot.']
];
const FAQ_ROLE = {
  ld: [['Can I export what I see?', 'Yes, if your role has the export permission. Restricted columns are left out of the file and every export is recorded in the audit log.']],
  fn: [['Why does the reconciliation not let me correct an amount?', 'DQI only flags differences. Corrections are made in the Board portal or the QCI accounting system (A-23); mark the item “explained” with your remark.']],
  ds: [['Can a merge be undone?', 'Yes. Open the golden record’s merge history and choose “Unmerge” with a reason; both records and their applications are restored.']],
  sa: [['How do I check a new user’s access before telling them?', 'Use View As User. You see exactly what they see, read-only, and the preview is audited.']],
  co: [['What happens when an application passes its SLA?', 'It is flagged in red in your queue and your supervisor is notified automatically.']]
};
const helpFor = () => {
  const role = App.state.role === 'pv' ? 'ld' : App.state.role, page = App.state.page, nav = App.roles[role] && App.roles[role].nav;
  let label = (App.pageDef(role, page) || {}).title || page, group = '';
  (nav || []).forEach(g => g.items.forEach(it => { if (it[0] === page) { label = it[1]; group = g.g; } }));
  const h = HELP[role + '/' + page] || HELP['*/' + page] || [`${label}${group ? ' (' + group + ')' : ''} — ${App.roles[role] ? App.roles[role].name : ''} screen. The data shown follows your data-access rule.`];
  return { role, page, label, group, text: h[0], steps: h[1] || [] };
};
let playing = false;
const helpBody = () => { const h = helpFor(), faqs = (FAQ_ROLE[h.role] || []).concat(FAQ);
  return `<div class="stack">
    <div class="row">${UI.golive()}${UI.ref('Common #9 · Help & Training')}</div>
    <div class="cm-man">${UI.card({ title: 'User manual · this screen', icon: 'book', body: `<h4>${esc(h.label)}</h4><p>${esc(h.text)}</p>${h.steps.length ? `<ol>${h.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}`, foot: UI.btn(`Download the ${esc(App.roles[h.role].name)} manual`, { kind: 'ghost', sm: true, icon: 'download', act: 'cm.manual' }) })}</div>
    <div><div class="sec-t">Short video</div><div class="cm-video ${playing ? 'playing' : ''}" data-act="cm.play" role="button" aria-label="Play video"><span class="cm-play">${UI.i(playing ? 'clock' : 'play')}</span><b>${esc(h.label)} in 2 minutes</b><small>${playing ? 'Playing · DQI learning portal' : 'E-learning · 2:10 · English / हिन्दी'}</small><span class="cm-bar"><i></i></span></div></div>
    <div><div class="sec-t">Frequently asked questions</div><div class="cm-faq">${faqs.map(([q, a], i) => `<details ${i === 0 ? 'open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></div>
    ${UI.callout('info', 'Still stuck?', 'Raise a helpdesk ticket and DQI Support will reply in the app.')}
  </div>`; };
const helpFoot = () => App.roles[App.state.role] && App.roles[App.state.role].layout !== 'dev' && App.state.role !== 'pv' ? UI.btn('Raise a helpdesk ticket', { kind: 'primary', icon: 'headset', act: 'cm.helpTicket' }) : '';
const helpSub = () => { const h = helpFor(); return `${esc(App.roles[h.role].name)} · ${esc(h.group ? h.group + ' › ' : '')}${esc(h.label)}`; };
App.helpDrawer = () => { playing = false; const h = helpFor();
  App.drawer({ title: 'Help & training', sub: helpSub(), width: 520, body: helpBody(),
    foot: helpFoot() });
  App.audit({ module: 'Help', action: 'Opened help', ref: h.role + '/' + h.page });
};
App.act('cm.play', () => { playing = !playing; App.drawer({ title: 'Help & training', sub: helpSub(), body: helpBody(), foot: helpFoot(), keep: true }); });
App.act('cm.helpTicket', () => { App.closeDrawer(); App.ui['cm.hd.cat'] = 'Other'; App.ui['cm.hd.desc'] = `Help needed on the “${helpFor().label}” screen: `; App.go(`#/${App.state.role}/helpdesk`); });
App.act('cm.manual', () => {
  const h = helpFor(), r = App.roles[h.role];
  const secs = r.nav.flatMap(g => g.items.map(([id, label]) => { const x = HELP[h.role + '/' + id] || HELP['*/' + id] || [label + ' screen.']; return `<h3>${esc(g.g)} › ${esc(label)}</h3><p>${esc(x[0])}</p>${x[1] ? '<ol>' + x[1].map(s => `<li>${esc(s)}</li>`).join('') + '</ol>' : ''}`; })).join('');
  const html = `<!doctype html><meta charset="utf-8"><title>DQI user manual · ${esc(r.name)}</title><style>body{font:15px/1.6 system-ui;max-width:760px;margin:40px auto;padding:0 20px;color:#101828}h1{color:#1F4E9C}h3{margin-top:28px}</style><h1>DQI user manual · ${esc(r.name)}</h1><p>Quality Council of India · DQI Platform · version for Go-Live · generated ${App.fdt(App.nowISO())}</p>${secs}<h2>FAQs</h2>${FAQ.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}`;
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = `DQI_manual_${r.name.replace(/\W+/g, '_')}.html`; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { }
  App.toast('Manual downloaded', 'ok', r.name + ' · all screens of this role');
});
})();

/* minimal search page styles (v1.1) */
(() => { const st = document.createElement('style'); st.textContent = `
.sr-page{max-width:920px;margin:8px auto 0}
.sr-box{display:flex;align-items:center;gap:12px;height:56px;padding:0 18px;border-radius:16px;background:var(--card);border:1px solid var(--line);box-shadow:var(--shadow)}
.sr-box:focus-within{border-color:var(--brand);box-shadow:0 0 0 4px var(--brand-t)}
.sr-box > .i{width:20px;height:20px;color:var(--ink-3)}
.sr-box input{flex:1;border:0;outline:0;background:none;font-size:16px;color:var(--ink)}
.sr-ref .ref{border:0;background:none;color:var(--ink-3)}
.sr-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:18px 0 6px;border-bottom:1px solid var(--line)}
.sr-tabs{display:flex;gap:2px;flex-wrap:wrap}
.sr-tabs button{padding:10px 12px;font-size:13px;color:var(--ink-2);border-bottom:2px solid transparent;margin-bottom:-1px}
.sr-tabs button span{margin-left:6px;font-size:11.5px;color:var(--ink-3)}
.sr-tabs button.on{color:var(--ink);font-weight:600;border-bottom-color:var(--brand)}
.sr-sort{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--ink-3)}
.sr-sort .sel-wrap select{height:32px;font-size:12.5px;border-color:transparent;background-color:transparent}
.sr-note{display:flex;gap:8px;align-items:flex-start;font-size:12.5px;color:var(--ink-2);padding:8px 2px}.sr-note .i{width:14px;height:14px;margin-top:2px;color:var(--ink-3)}
.sr-count{font-size:12px;color:var(--ink-3);margin:10px 2px}
.sr-list{display:flex;flex-direction:column}
.sr{display:flex;gap:14px;padding:14px 4px;border-bottom:1px solid var(--line-2)}
.sr > .i{width:18px;height:18px;color:var(--ink-3);margin-top:2px;flex:none}
.sr-t{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:14.5px;font-weight:600}
.sr-t a,.sr-t button{font-size:14.5px}
.sr-id{font-family:var(--f);font-variant-numeric:tabular-nums;font-size:11.5px;color:var(--ink-3);font-weight:500}
.sr-st{font-size:11.5px;font-weight:500;color:var(--ink-3)}
.sr-m{font-size:12.5px;color:var(--ink-2);margin-top:3px}
.sr-snip{font-size:12.5px;color:var(--ink-3);margin-top:6px;line-height:1.55}
.sr mark{background:#FFF1B8;color:inherit;border-radius:3px;padding:0 1px}
.sr-empty{text-align:center;color:var(--ink-2);padding:56px 0;font-size:14px}.sr-empty small{display:block;color:var(--ink-3);margin-top:6px}
.sr-more{display:flex;justify-content:center;padding:18px}
body.on-search .gsearch{visibility:hidden}
`; document.head.appendChild(st); })();

/* PoC 2.0 · Change Password */
App.act('cm.pwd', () => { ['cur', 'new', 'conf'].forEach(k => delete App.ui['cm.pw.' + k]); App.modal({ title: 'Change password', size: 'sm', body: `<div class="stack-14">
    ${UI.field({ l: 'Current password', k: 'cm.pw.cur', type: 'password', req: true })}
    ${UI.field({ l: 'New password', k: 'cm.pw.new', type: 'password', req: true, hint: 'At least 10 characters, with upper and lower case, a number and a symbol. Must not repeat your last 3 passwords.' })}
    ${UI.field({ l: 'Confirm new password', k: 'cm.pw.conf', type: 'password', req: true })}</div>`,
  foot: UI.btn('Cancel', { kind: 'ghost', attrs: 'data-close="modal"' }) + UI.btn('Save and sign in again', { kind: 'primary', act: 'cm.pwdSave', icon: 'check' }) }); });
App.act('cm.pwdSave', () => { const g = k => String(App.get('cm.pw.' + k, '')); const n = g('new');
  if (!g('cur')) return App.toast('Enter your current password', 'warn');
  if (n.length < 10 || !/[A-Z]/.test(n) || !/[a-z]/.test(n) || !/\d/.test(n) || !/[^A-Za-z0-9]/.test(n)) return App.toast('Password is not strong enough', 'warn', 'Use 10+ characters with upper and lower case, a number and a symbol');
  if (n !== g('conf')) return App.toast('The new passwords do not match', 'warn');
  if (n === g('cur')) return App.toast('New password must differ from the current one', 'warn');
  const u = App.user(); App.audit({ module: 'Account', action: 'Changed own password', ref: u.name }); App.closeModal();
  App.state.user = null; App.state.role = null; App.go('#/login'); setTimeout(() => App.toast('Password changed', 'ok', 'Please sign in again with your new password'), 300); });

/* ---------- Form kit (System: form builder) ----------
 * One definition of field types, validation and input controls, used by the stage-details form builder (Super Admin #14)
 * and by native capture / the stage update screen (Case Officer #3–5). A form is an ordered list of fields; a field of type
 * "section" starts a new section. Library fields carry `bind` so native capture can create the golden record from the form.
 */
(() => {
const esc = App.esc, FK = App.FK = {};
FK.TYPES = [['text', 'Short text'], ['textarea', 'Long text'], ['number', 'Number'], ['date', 'Date'], ['dropdown', 'Dropdown (list or master data)'], ['yesno', 'Yes / No'],
  ['state', 'State (LGD master)'], ['district', 'District (depends on State)'], ['pin', 'PIN code'], ['pan', 'PAN'], ['gstin', 'GSTIN'], ['email', 'E-mail'], ['phone', 'Mobile number'],
  ['file', 'File upload'], ['checklist', 'Checklist (item by item)'], ['section', 'Section heading']];
FK.typeName = t => (FK.TYPES.find(x => x[0] === t) || [t, t])[1];
/* quick-add field library: common fields with validation built in */
FK.LIB = [['Unit / organisation name', 'text', { bind: 'name' }], ['Address', 'textarea', { bind: 'addr' }], ['State', 'state', { bind: 'state' }], ['District', 'district', { bind: 'district' }],
  ['PIN code', 'pin', { bind: 'pin' }], ['PAN', 'pan', { bind: 'pan' }], ['GSTIN', 'gstin', { bind: 'gstin' }], ['Contact e-mail', 'email'], ['Mobile number', 'phone'], ['Section heading', 'section']];
FK.RX = { pan: /^[A-Z]{5}[0-9]{4}[A-Z]$/, gstin: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, pin: /^[1-9][0-9]{5}$/, email: /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i, phone: /^[6-9][0-9]{9}$/ };
/* document formats a file field accepts (set per field in the form designer; all five when not set) */
FK.FORMATS = [['pdf', 'PDF', ['pdf']], ['xls', 'Excel', ['xls', 'xlsx', 'csv']], ['doc', 'Word', ['doc', 'docx']], ['jpg', 'JPEG', ['jpg', 'jpeg']], ['png', 'PNG', ['png']]];
FK.fmts = f => (f && f.fmt && f.fmt.length ? f.fmt : FK.FORMATS.map(x => x[0]));
FK.fmtText = f => { const l = FK.fmts(f).map(k => FK.FORMATS.find(x => x[0] === k)[1]); return l.length > 1 ? l.slice(0, -1).join(', ') + ' or ' + l[l.length - 1] : l[0]; };
FK.exts = f => FK.fmts(f).flatMap(k => FK.FORMATS.find(x => x[0] === k)[2]);
FK.accept = f => FK.exts(f).map(e => '.' + e).join(',');
FK.fmtOk = (f, name) => FK.exts(f).includes(String(name || '').split('.').pop().toLowerCase());
FK.ext = f => ({ pdf: 'pdf', xls: 'xlsx', doc: 'docx', jpg: 'jpg', png: 'png' })[FK.fmts(f)[0]];
FK.HINT = { pan: '10 characters · AAAAA9999A', gstin: '15 characters · State code + PAN + 3 characters', pin: '6 digits', email: 'name@organisation.in', phone: '10-digit mobile number', district: 'List follows the State chosen above' };
FK.PH = { pan: 'AAAAA9999A', gstin: '24AAAAA9999A1Z5', pin: '390001', email: 'name@organisation.in', phone: '98XXXXXXXX' };
FK.MASTER = src => src === 'Master: States (LGD)' ? DB.states.map(s => s.name) : src === 'Master: Sectors (NIC)' ? (DB.sectors || []).map(s => s[1] || s.name) : src === 'Master: Schemes' ? DB.schemes.map(s => s.name) : src === 'Master: Standards' ? [...new Set(DB.schemes.map(s => s.std))] : null;
FK.opts = f => FK.MASTER(f.src) || f.opts || [];
FK.isInput = f => f.type !== 'section';
/* value of a field: checklist answers are stored per item (key.i) */
FK.val = (f, key) => f.type === 'checklist' ? (f.opts || []).map((o, i) => App.ui[key + '.' + i] || '') : App.ui[key];
FK.filled = (f, key) => { const v = FK.val(f, key); return f.type === 'checklist' ? v.length > 0 && v.every(Boolean) : f.type === 'file' ? !!v : !!String(v ?? '').trim(); };
/* validation · returns '' when valid. fields = the whole form (cross-field rules: District needs State, GSTIN must carry the State code and the PAN) */
FK.check = (f, key, fields, keyOf) => {
  if (!FK.isInput(f) || f.type === 'file') return f.type === 'file' && f.req && !FK.filled(f, key) ? 'Required' : '';
  if (f.type === 'checklist') { const v = FK.val(f, key), n = v.filter(Boolean).length; return f.req && n < v.length ? `${n} of ${v.length} items marked` : ''; }
  const v = String(App.ui[key] ?? '').trim(); if (!v) return f.req ? 'Required' : '';
  const U = v.toUpperCase();
  if (FK.RX[f.type] && !FK.RX[f.type].test(f.type === 'email' ? v : U)) return { pan: 'Not a valid PAN (AAAAA9999A)', gstin: 'Not a valid GSTIN (15 characters)', pin: 'PIN code must be 6 digits', email: 'Not a valid e-mail address', phone: 'Mobile number must be 10 digits starting 6–9' }[f.type];
  const other = t => { const x = (fields || []).find(y => y.type === t); return x ? String(App.ui[keyOf(x)] ?? '').trim().toUpperCase() : ''; };
  if (f.type === 'gstin') { const st = other('state'), pan = other('pan');
    if (st && U.slice(0, 2) !== st) return `GSTIN State code ${U.slice(0, 2)} does not match the State chosen (${st} · ${(DB.state(st) || {}).name || ''})`;
    if (pan && U.slice(2, 12) !== pan) return 'Characters 3–12 of the GSTIN must equal the PAN'; }
  if (f.type === 'number') { if (isNaN(+v)) return 'Enter a number'; if (f.min != null && f.min !== '' && +v < +f.min) return `Must be at least ${f.min}${f.unit ? ' ' + f.unit : ''}`; }
  return '';
};
FK.errors = (fields, keyOf) => fields.filter(FK.isInput).map(f => ({ f, err: FK.check(f, keyOf(f), fields, keyOf) })).filter(x => x.err);
/* read-only display value */
FK.show = (f, key) => { const v = FK.val(f, key);
  if (f.type === 'checklist') { const n = v.filter(Boolean).length; return n ? (f.opts || []).map((o, i) => `<div class="fk-cl-ro"><span>${esc(o)}</span>${v[i] ? UI.chip(v[i], v[i] === 'Compliant' ? 'ok' : v[i] === 'Not compliant' ? 'bad' : 'neutral') : '<span class="faint">—</span>'}</div>`).join('') : '—'; }
  if (f.type === 'state') return esc((DB.state(v) || {}).name || v || '—'); if (f.type === 'district') return esc((DB.district(v) || {}).name || v || '—');
  return v ? esc(v) + (f.unit ? ' ' + esc(f.unit) : '') : '—'; };
/* input control. o: { attrs (binding attributes such as data-live or data-sa-re), fields, keyOf, file(f,key) -> html, showErr } */
FK.ctl = (f, key, o = {}) => {
  const attrs = o.attrs || 'data-live', req = f.req, l = esc(f.label) + (f.help ? `<span class="fk-help">${esc(f.help)}</span>` : '');
  if (f.type === 'section') return `<div class="fk-sec full">${esc(f.label)}</div>`;
  const err = o.showErr === false ? '' : FK.check(f, key, o.fields || [f], o.keyOf || (() => key)), has = f.type === 'checklist' ? FK.val(f, key).some(Boolean) : !!String(App.ui[key] ?? '').trim();
  const hint = has && err ? `<b class="fk-err">${UI.i('alert')}${esc(err)}</b>` : has && FK.RX[f.type] ? `<span class="fk-ok">${UI.i('checkc')}Valid ${esc(FK.typeName(f.type))}</span>` : esc(FK.HINT[f.type] || '');
  const base = { l, k: key, req, attrs, hint };
  switch (f.type) {
    case 'file': return o.file ? o.file(f, key) : `<div class="field full"><span class="lbl">${l}${req ? '<i class="req">*</i>' : ''}</span><div class="fk-file">${UI.i('upload')}<span><b>Upload file</b><small>${esc(FK.fmtText(f))} · up to 25 MB${f.multi ? ' · several files allowed' : ''}</small></span></div></div>`;
    case 'checklist': return `<div class="field full"><span class="lbl">${l}${req ? '<i class="req">*</i>' : ''}</span><div class="fk-cl">${(f.opts || []).map((it, i) => `<div class="fk-cl-r"><span>${esc(it)}</span><div class="sel-wrap"><select data-bind="${key}.${i}" ${attrs}>${['', 'Compliant', 'Not compliant', 'Not applicable'].map(x => `<option value="${x}" ${App.ui[key + '.' + i] === x ? 'selected' : ''}>${x || 'Mark…'}</option>`).join('')}</select>${UI.i('cd')}</div></div>`).join('') || '<span class="faint">No checklist items yet</span>'}</div>${hint ? `<span class="hint">${hint}</span>` : ''}</div>`;
    case 'textarea': return UI.field(Object.assign(base, { type: 'textarea', rows: 2, cls: 'full' }));
    case 'yesno': return UI.field(Object.assign(base, { opts: [['', 'Select…'], 'Yes', 'No'] }));
    case 'dropdown': return UI.field(Object.assign(base, { opts: [['', 'Select…']].concat(FK.opts(f)) }));
    case 'state': return UI.field(Object.assign(base, { opts: [['', 'Select State…']].concat(DB.states.map(s => [s.code, s.name])) }));
    case 'district': { const sf = (o.fields || []).find(x => x.type === 'state'), st = sf ? DB.state(App.ui[(o.keyOf || (() => ''))(sf)]) : null;
      if (App.ui[key] && st && !st.d.some(d => d.code === App.ui[key])) delete App.ui[key];
      return UI.field(Object.assign(base, { opts: [['', st ? 'Select district…' : 'Pick the State first']].concat(st ? st.d.map(d => [d.code, d.name]) : []), lock: false })); }
    case 'date': return UI.field(Object.assign(base, { type: 'date' }));
    case 'number': return UI.field(Object.assign(base, { type: 'number', suf: f.unit ? esc(f.unit) : '' }));
    case 'pan': case 'gstin': case 'pin': case 'phone': return UI.field(Object.assign(base, { ph: FK.PH[f.type], attrs: attrs + ` maxlength="${{ pan: 10, gstin: 15, pin: 6, phone: 10 }[f.type]}" style="text-transform:uppercase"` }));
    case 'email': return UI.field(Object.assign(base, { type: 'email', ph: FK.PH.email }));
    default: return UI.field(Object.assign(base, { type: 'text', cls: f.bind === 'name' ? 'full' : '' }));
  }
};
const st = document.createElement('style'); st.textContent = `
.fk-sec{grid-column:1/-1;font-size:11.5px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--brand);padding:10px 0 2px;border-bottom:1px solid var(--line-2);margin-top:4px}
.fk-sec:first-child{margin-top:0;padding-top:0}
.fk-help{display:block;font-weight:400;font-size:11.5px;color:var(--ink-3);margin-top:1px}
.fk-err{display:inline-flex;align-items:center;gap:5px;color:var(--red-ink);font-weight:600}.fk-err svg{width:13px;height:13px}
.fk-ok{display:inline-flex;align-items:center;gap:5px;color:var(--green-ink,#1c7a4a);font-weight:600}.fk-ok svg{width:13px;height:13px}
.fk-file{display:flex;align-items:center;gap:12px;padding:12px 14px;border:1.5px dashed var(--line);border-radius:12px;color:var(--ink-3)}
.fk-file b{display:block;color:var(--ink-2);font-size:13px}.fk-file small{font-size:11.5px}
.fk-cl{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:12px;overflow:hidden}
.fk-cl-r{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:7px 10px 7px 14px;border-top:1px solid var(--line-2);font-size:13px}
.fk-cl-r:first-child{border-top:0}.fk-cl-r .sel-wrap{width:170px;flex:none}
.fk-cl-ro{display:flex;justify-content:space-between;gap:10px;padding:4px 0;border-top:1px dashed var(--line-2);font-size:12.5px}.fk-cl-ro:first-child{border-top:0}
`; document.head.appendChild(st);
})();
