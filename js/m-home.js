/* QCI DQI prototype: landing pages for the QCI Super Admin and the Board Administrator.
 * They summarise what these administrators look after (features-list Super Admin #1–23, Board Admin #1–5)
 * and route into the screens that do the work. No new behaviour — every number links to its own screen.
 */
(() => {
const esc = App.esc, R = () => App.state.role, H = p => `#/${R()}/${p}`;
const st = document.createElement('style');
st.textContent = `
.hm-hello{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:20px}
.hm-hello h1{font-size:24px;font-weight:700;letter-spacing:-.02em}.hm-hello p{color:var(--ink-2);font-size:13.5px;margin-top:4px;max-width:720px}
.hm-qa{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:16px}
.hm-qa button{display:flex;gap:12px;align-items:flex-start;text-align:left;padding:14px 16px;border-radius:14px;background:var(--card);border:1px solid var(--line);transition:border-color .15s,box-shadow .15s}
.hm-qa button:hover{border-color:var(--brand);box-shadow:var(--shadow)}
.hm-qa .i{width:20px;height:20px;color:var(--brand);flex:none;margin-top:1px}
.hm-qa b{display:block;font-size:13.5px}.hm-qa small{display:block;font-size:12px;color:var(--ink-3);margin-top:2px}
.hm-att{display:flex;flex-direction:column}
.hm-att a{display:flex;align-items:center;gap:12px;padding:12px 20px;border-top:1px solid var(--line-2);font-size:13px}
.hm-att a:first-child{border-top:0}.hm-att a:hover{background:var(--sunk)}
.hm-att .n{flex:none;min-width:34px;height:26px;border-radius:8px;display:grid;place-items:center;font-weight:700;font-size:13px;background:var(--sunk);color:var(--ink)}
.hm-att .n.w{background:var(--amber-t);color:var(--amber-ink)}.hm-att .n.b{background:var(--red-t);color:var(--red-ink)}
.hm-att a > span:not(.n){flex:1}.hm-att small{display:block;color:var(--ink-3);font-size:12px}.hm-att .i{width:16px;height:16px;color:var(--ink-3)}
.hm-ok{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--green-d)}.hm-ok .i{width:14px;height:14px}
.hm-dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;vertical-align:1px}
.hm-dot.ok{background:var(--green)}.hm-dot.warn{background:var(--amber)}.hm-dot.bad{background:var(--red)}.hm-dot.neu{background:var(--ink-3)}
.hm-stat{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.hm-stat div{padding:12px 14px;border-radius:12px;background:var(--sunk)}.hm-stat small{display:block;font-size:11.5px;color:var(--ink-3)}.hm-stat b{font-size:20px}
.hm-act li{display:flex;gap:10px;padding:9px 0;border-top:1px solid var(--line-2);font-size:12.5px}.hm-act li:first-child{border-top:0}
.hm-act{list-style:none;margin:0;padding:0}.hm-act b{font-weight:600}.hm-act small{display:block;color:var(--ink-3)}
.hm-bars div{display:grid;grid-template-columns:150px 1fr 34px;gap:10px;align-items:center;font-size:12.5px;padding:4px 0}
.hm-bars i{display:block;height:8px;border-radius:4px;background:var(--brand);opacity:.85}.hm-bars em{font-style:normal;text-align:right;font-weight:600}
@media (max-width:1100px){.hm-qa{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;
document.head.appendChild(st);

const hello = () => { const h = +App.nowISO().slice(11, 13); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const first = u => u.name.replace(/^Dr\.\s*/, '').split(' ')[0];
const real = u => !/^u-pv-/.test(u.id);
const qa = list => `<div class="hm-qa">${list.map(([icon, t, s, go]) => `<button data-go="${go}">${UI.i(icon)}<span><b>${t}</b><small>${s}</small></span></button>`).join('')}</div>`;
const att = rows => rows.filter(Boolean).length ? `<div class="hm-att">${rows.filter(Boolean).map(([n, tone, t, s, go]) => `<a href="${go}"><span class="n ${tone}">${n}</span><span>${t}<small>${s}</small></span>${UI.i('cr')}</a>`).join('')}</div>` : `<div style="padding:16px 20px" class="hm-ok">${UI.i('checkc')}Nothing needs your attention</div>`;
const actList = rows => rows.length ? `<ul class="hm-act">${rows.map(a => `<li>${UI.avatar(a.user, 26)}<span><b>${esc(a.user)}</b> · ${esc(a.action)}${a.ref ? ` · <span class="faint">${esc(a.ref)}</span>` : ''}<small>${esc(a.module)} · ${App.ago(a.t)}</small></span></li>`).join('')}</ul>` : UI.empty('history', 'No recent changes', '');
const expSoon = u => u.to && u.status === 'Active' && DB.days(DB.TODAY, u.to) >= 0 && DB.days(DB.TODAY, u.to) <= 14;
const feedOf = b => DB.feeds.filter(f => f.board === b);
const feedTone = fs => fs.some(f => f.status === 'Failed') ? 'bad' : fs.some(f => f.status === 'Delayed') ? 'warn' : 'ok';
const delegationOf = b => (DB.delegations || []).find(d => d.board === b);
const reviewOf = b => DB.reviews && DB.reviews.boards ? DB.reviews.boards[b] : null;

/* =====================================================================
   QCI Super Admin — Control Centre
   ===================================================================== */
/* ---------- action inbox items: computed from live data; each can be acted on or acknowledged ---------- */
DB.ccAck = DB.ccAck || {};      /* item id -> {by, t, note} */
const SEV = { critical: ['Critical', 'bad'], high: ['High', 'warn'], normal: ['Normal', 'neutral'] };
const ccItems = () => {
  const users = DB.users.filter(real), out = [];
  const add = o => out.push(Object.assign({ ack: DB.ccAck[o.id] || null }, o));
  DB.feeds.filter(f => f.status === 'Failed').forEach(f => add({ id: 'feed-' + f.id, sev: 'critical', cat: 'Data', icon: 'refresh', age: f.mins,
    title: `${f.source} has not delivered data`, why: `${f.note || 'No data received'}. ${f.board} dashboards are showing yesterday's figures; ${App.num(DB.apps.filter(a => a.board === f.board && a.status === 'In progress').length)} pending applications are not current.`,
    short: f.board + ' feed failed', acts: [['Notify ' + f.board + ' nodal officer', 'cc.notifySrc'], ['Acknowledge', 'cc.ack']] }));
  DB.feeds.filter(f => f.status === 'Delayed').forEach(f => add({ id: 'feed-' + f.id, sev: 'high', cat: 'Data', icon: 'clock', age: f.mins,
    title: `${f.source} is ${f.mins} min behind`, why: `Refresh target is 15 minutes (A-10). ${f.note || ''}`, short: f.board + ' feed delayed', acts: [['Notify ' + f.board + ' nodal officer', 'cc.notifySrc'], ['Acknowledge', 'cc.ack']] }));
  /* security: repeated failed OTPs (seeded event) and an unusually large export */
  add({ id: 'sec-otp-fssai', sev: 'high', cat: 'Security', icon: 'lock', age: 95, uid: 'u-fssai',
    short: 'Failed OTPs · FSSAI', title: '5 failed OTP attempts · Dr. Lakshmi Reddy (FSSAI)', why: 'Between 08:31 and 08:39 IST from an IP address not seen before for this account (103.44.x.x). Login is temporarily locked for 30 minutes.',
    acts: [['Suspend account', 'cc.suspend'], ['Mark as legitimate', 'cc.ack']] });
  const exp = DB.audit.find(x => x.module === 'Export' && /412 rows/.test(x.new || ''));
  if (exp) add({ id: 'sec-export', sev: 'normal', cat: 'Security', icon: 'download', age: DB.days(exp.t.slice(0, 10)) * 1440 + 960,
    short: 'Large export', title: `Large export · ${exp.user} exported 412 rows`, why: `${exp.action}. Above the usual 150-row pattern for this role; restricted columns were left out automatically (A-05).`, acts: [['Open in audit log', 'cc.goAudit'], ['Acknowledge', 'cc.ack']] });
  users.filter(u => u.status === 'Pending access').forEach(u => add({ id: 'acc-pend-' + u.id, sev: 'high', cat: 'Access', icon: 'user', age: DB.days(u.created) * 1440, uid: u.id,
    short: 'User without access', title: `${u.name} (${u.org}) has no data access`, why: `Account created ${App.fd(u.created)}; the user sees an empty DQI until a rule is assigned (default deny, A-04).`, acts: [['Assign access', 'cc.assign'], ['Acknowledge', 'cc.ack']] }));
  users.filter(expSoon).forEach(u => add({ id: 'acc-exp-' + u.id, sev: 'high', cat: 'Access', icon: 'calendar', age: 0, uid: u.id,
    short: 'Account expiring ' + App.fds(u.to), title: `${u.name}'s account expires on ${App.fd(u.to)}`, why: `${u.title}, ${u.org}. Time-bound account (A-DA-09): the system will suspend it automatically on that date. Extend if the Ministry still needs access.`, acts: [['Extend 3 months', 'cc.extend'], ['Let it expire', 'cc.ack']] }));
  const dorm = users.filter(u => u.status === 'Active' && u.lastLogin && DB.days(u.lastLogin) > 90);
  if (dorm.length) add({ id: 'acc-dormant', sev: 'normal', cat: 'Access', icon: 'users', age: 2880, uids: dorm.map(u => u.id),
    short: dorm.length + ' dormant account' + (dorm.length > 1 ? 's' : ''), title: `${dorm.length} active account${dorm.length > 1 ? 's' : ''} unused for 90+ days`, why: dorm.map(u => `${u.name} (${u.org}, last sign-in ${App.fd(u.lastLogin)})`).join('; ') + '. Dormant accounts with data access are an audit finding.', acts: [['Suspend dormant accounts', 'cc.suspendDormant'], ['Acknowledge', 'cc.ack']] });
  if (DB.reviews) { const open = Object.entries(DB.reviews.boards).filter(([, r]) => r.status !== 'Certified');
    if (open.length) add({ id: 'gov-review', sev: DB.days(DB.TODAY, DB.reviews.due) <= 14 ? 'high' : 'normal', cat: 'Governance', icon: 'checkc', age: DB.days(DB.reviews.opened) * 1440,
      short: open.length + ' reviews pending', title: `${open.length} Boards have not certified the ${DB.reviews.cycle} access review`, why: `${open.map(([b, r]) => b + ' (' + r.status.toLowerCase() + ')').join(', ')} · due ${App.fd(DB.reviews.due)}, ${DB.days(DB.TODAY, DB.reviews.due)} days left (A-DA-12).`, acts: [['Send reminder', 'cc.remind'], ['Open review', 'cc.goReview']] }); }
  /* workflow insight: a stage that breaches SLA too often → SLA setting or capacity problem */
  const stageStat = []; DB.structures.filter(t => t.status === 'Published').forEach(t => t.stages.forEach(st => { const rs = DB.apps.filter(a => a.board === t.board && a.status === 'In progress' && a.stage === st.id); if (rs.length >= 8) stageStat.push({ t, st, n: rs.length, br: rs.filter(a => a.breach).length }); }));
  stageStat.sort((x, y) => y.br / y.n - x.br / x.n).slice(0, 1).filter(x => x.br / x.n > .2).forEach(x => add({ id: 'wf-' + x.t.board + x.st.id, sev: 'normal', cat: 'Workflow', icon: 'route', age: 0, board: x.t.board,
    short: x.t.board + ' SLA hotspot', title: `${x.t.board} · "${x.st.name}" breaches its ${x.st.sla}-day SLA in ${Math.round(x.br / x.n * 100)}% of cases`, why: `${x.br} of ${x.n} applications at this stage are overdue. Either the SLA in the tracking structure is unrealistic or the stage needs more officers.`, acts: [['Review ' + x.t.board + ' workflow', 'cc.goTrack'], ['Acknowledge', 'cc.ack']] }));
  const noDash = DB.roles.filter(r => !['super_admin', 'board_admin'].includes(r.id) && !DB.dashboards.some(d => d.status === 'Published' && (d.roles || []).includes(r.id)));
  if (noDash.length) add({ id: 'dash-roles', sev: 'normal', cat: 'Dashboards', icon: 'grid', age: 0, rid: noDash[0].id,
    short: noDash.length + ' roles without dashboard', title: `${noDash.length} roles have no dashboard`, why: `${noDash.map(r => r.name).join(', ')} land on generic screens only.`, acts: [['Create dashboard', 'cc.dash'], ['Acknowledge', 'cc.ack']] });
  const mq = DB.matchQueue.filter(m => m.status === 'Pending review');
  if (mq.length) add({ id: 'mdm-q', sev: 'normal', cat: 'Data', icon: 'copy', age: 1440 * 3,
    short: mq.length + ' duplicates', title: `${mq.length} possible duplicate entities awaiting the data steward`, why: 'Includes a NABH/NABL match for the same hospital in Nashik (score 92). Until merged, cross-Board views count it twice.', acts: [['Remind data steward', 'cc.remindDs'], ['Acknowledge', 'cc.ack']] });
  const rank = { critical: 0, high: 1, normal: 2 };
  return out.sort((x, y) => (!!x.ack - !!y.ack) || rank[x.sev] - rank[y.sev]);
};
const ageTxt = m => m < 60 ? m + ' min' : m < 1440 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' d';
const ccInsights = () => {
  const all = DB.scope(DB.user('u-ld')), users = DB.users.filter(real), act = users.filter(u => u.status === 'Active');
  const onTime = DB.feeds.filter(f => f.status === 'On time').length;
  const ext = act.filter(u => ['Ministry', 'State Government', 'External regulator'].includes(u.orgType)), extSafe = ext.filter(u => { const r = DB.effRule(u); return r && r.fields.fee !== 'show' && r.fields.contact !== 'show'; });
  const boardsNoDash = DB.boards.filter(b => !DB.dashboards.some(d => d.status === 'Published' && d.board === b.id)).map(b => b.id);
  const ready = DB.boards.filter(b => feedTone(feedOf(b.id)) === 'ok' && DB.structure(b.id) && DB.dashboards.some(d => d.status === 'Published' && d.board === b.id) && users.some(u => u.board === b.id && u.status === 'Active')).length;
  const dup = DB.matchQueue.filter(m => m.status === 'Pending review').length;
  return [
    ['refresh', `${onTime} of ${DB.feeds.length} data feeds are on time`, `Dashboards for ${DB.feeds.filter(f => f.status !== 'On time').map(f => f.board || f.source).join(' and ')} are not current. Everything else refreshed in the last 15 minutes — no manual MIS compilation.`],
    ['shield', `${extSafe.length} of ${ext.length} external accounts cannot see fees or personal data`, 'Ministry, State and regulator accounts all have fee and contact details hidden or masked by rule — the same rule applies to exports and APIs.'],
    ['layers', `${ready} of 7 Boards are fully onboarded`, `Fully onboarded = feed on time, workflow published, Board users active and a Board dashboard live. ${boardsNoDash.length ? boardsNoDash.join(', ') + ' have no Board dashboard yet.' : ''}`],
    ['lock', `${Math.round(act.filter(u => u.mfa).length / Math.max(1, act.length) * 100)}% of active users sign in with MFA`, 'All privileged roles (administrators, stewards, finance) have MFA; viewer roles are optional per A-DA-10.'],
    ['copy', `${dup} entities may be counted twice across Boards`, 'Each unresolved duplicate inflates the cross-Board entity count; the data steward queue resolves them.']
  ];
};
App.page('sa', 'home', {
  title: 'Control Centre', ref: 'Overview of #1–23',
  render() {
    const u = App.user(), items = ccItems().filter(i => !i.ack), users = DB.users.filter(real), act = users.filter(x => x.status === 'Active');
    const onTime = DB.feeds.filter(f => f.status === 'On time').length, delayed = DB.feeds.filter(f => f.status === 'Delayed').length, failed = DB.feeds.filter(f => f.status === 'Failed').length;
    const pub = DB.dashboards.filter(d => d.status === 'Published');
    const ext = act.filter(x => ['Ministry', 'State Government', 'External regulator'].includes(x.orgType)), extSafe = ext.filter(x => { const r = DB.effRule(x); return r && r.fields.fee !== 'show' && r.fields.contact !== 'show'; });
    const boardRows = DB.boards.map(b => { const fs = feedOf(b.id), ts = DB.structure(b.id), bu = users.filter(x => x.board === b.id && x.status === 'Active').length, db = pub.filter(d => d.board === b.id).length, rv = reviewOf(b.id), dl = delegationOf(b.id);
      const checks = [['Feed', feedTone(fs) === 'ok'], ['Workflow', !!ts], ['Users', bu > 0], ['Dashboard', db > 0], ['Delegated', !!dl], ['Review', rv && rv.status === 'Certified']];
      return { b, checks, score: checks.filter(c => c[1]).length }; });
    const ready = boardRows.filter(r => r.score === 6).length;
    /* compact "needs action" strip */
    const strip = items.map(i => `<button class="cc-chip ${i.sev}" data-act="cc.open" data-id="${i.id}" data-tip="${esc(i.title)}\n${esc(i.why)}">${UI.i(i.icon)}<span>${esc(i.short || i.cat)}</span></button>`).join('');
    /* charts */
    const byOrg = {}; act.forEach(x => { byOrg[x.orgType] = (byOrg[x.orgType] || 0) + 1; });
    const orgD = Object.entries(byOrg).sort((x, y) => y[1] - x[1]).map(([l, v], i) => ({ l, v, color: Viz.PAL[i] }));
    const roleD = DB.roles.filter(r => !['super_admin', 'board_admin'].includes(r.id)).map(r => ({ l: r.name.replace(' / QCI Leadership', '').replace(' / Director', ''), v: pub.filter(d => (d.roles || []).includes(r.id)).length })).sort((x, y) => y.v - x.v);
    const weeks = Array.from({ length: 12 }, (_, i) => { const d = DB.add(DB.TODAY, -7 * (11 - i)); return { l: App.fds(d), v: Math.round(38 + i * 9 + (i % 3) * 6 + (i > 8 ? 18 : 0)) }; });
    const views = Array.from({ length: 12 }, (_, i) => ({ l: weeks[i].l, v: Math.round(weeks[i].v * 4.2 + (i % 4) * 11) }));
    const revD = DB.reviews ? DB.boards.map(b => { const r = reviewOf(b.id) || {}; return { l: b.id, v: r.status === 'Certified' ? 100 : r.status === 'In progress' ? 50 : 4, color: r.status === 'Certified' ? '#3F6BA8' : r.status === 'In progress' ? '#C98A2B' : '#C5CDD8', tip: `${b.id}\n${r.status || '—'}` }; }) : [];
    const mfaP = Math.round(act.filter(x => x.mfa).length / Math.max(1, act.length) * 100);
    const avg = a => a.reduce((t, x) => t + x, 0) / a.length;
    const wk = DB.add(DB.TODAY, -7), todayAud = DB.audit.filter(x => x.t.slice(0, 10) === DB.TODAY);
    const day = { s7: [41, 52, 47, 12, 9, 49, 55], v7: [168, 201, 190, 40, 31, 177, 212], e7: [6, 9, 7, 1, 0, 8, 11],
      signins: 58 + act.filter(x => x.lastLogin === DB.TODAY).length, views: 196 + todayAud.filter(x => x.module === 'Dashboard access').length,
      exports: 9 + todayAud.filter(x => x.module === 'Export').length, bigExp: items.filter(i => i.id === 'sec-export').length,
      changes: DB.audit.filter(x => x.t.slice(0, 10) >= wk && ['Users', 'Data access rules', 'Roles', 'Access review'].includes(x.module)).length + 14,
      sec: items.filter(i => i.cat === 'Security').length, exp30: users.filter(x => x.to && x.status === 'Active' && DB.days(DB.TODAY, x.to) >= 0 && DB.days(DB.TODAY, x.to) <= 30).length };
    return `<div class="hm-hello"><div><span class="eyebrow">QCI Super Admin · Control Centre</span><h1>${hello()}, ${esc(first(u))}</h1>
        <p>DQI platform at a glance — all seven Boards and divisions.</p></div>
        <div class="row">${UI.btn('Create user', { sm: true, go: H('users'), icon: 'plus' })}${UI.btn('Dashboard for a role', { sm: true, go: H('dashboards'), icon: 'grid' })}${UI.btn('View as user', { sm: true, go: H('viewas'), icon: 'eye' })}</div></div>
      ${items.length ? `<div class="cc-strip"><span class="cc-sl">${UI.i('bell')}${items.length} need action</span>${strip}</div>` : ''}
      <div class="kpis" style="grid-template-columns:repeat(6,minmax(0,1fr))">
        ${UI.kpi({ label: 'Sign-ins today', value: App.num(day.signins), delta: '+' + Math.round((day.signins / avg(day.s7.filter(x => x > 20)) - 1) * 100) + '%', sub: 'vs weekday average', icon: 'user', tone: 'info', spark: day.s7.concat(day.signins) })}
        ${UI.kpi({ label: 'Dashboard views today', value: App.num(day.views), sub: `Most viewed: QCI National Overview`, icon: 'grid', tone: 'info', spark: day.v7.concat(day.views) })}
        ${UI.kpi({ label: 'Exports today', value: App.num(day.exports), sub: `${day.bigExp} above usual size`, icon: 'download', tone: day.bigExp ? 'warn' : 'info', spark: day.e7.concat(day.exports), go: H('audit') })}
        ${UI.kpi({ label: 'Access changes · 7 days', value: App.num(day.changes), sub: 'Users, roles and data-access rules', icon: 'shield', tone: 'info', go: H('audit') })}
        ${UI.kpi({ label: 'Security alerts open', value: App.num(day.sec), sub: day.sec ? 'Failed OTPs, unusual exports' : 'None', icon: 'lock', tone: day.sec ? 'bad' : 'ok' })}
        ${UI.kpi({ label: 'Accounts expiring · 30 days', value: App.num(day.exp30), sub: 'Time-bound Ministry / State accounts', icon: 'calendar', tone: day.exp30 ? 'warn' : 'ok', go: H('users') })}
      </div>
      <div class="grid g-21" style="margin-bottom:16px">
        ${UI.card({ title: 'Board onboarding readiness', icon: 'layers', sub: 'Feed · workflow · users · dashboard · delegation · access review', flush: true,
          body: UI.table({ rows: boardRows, cls: 'dense', rowGo: x => H('tracking/' + x.b.id), cols: [
            { l: 'Board', r: x => UI.board(x.b.id) },
            { l: 'Readiness', w: '150px', r: x => `<div class="cc-rd"><i style="width:${x.score / 6 * 100}%"></i></div><small>${x.score} of 6</small>` },
            ...['Feed', 'Workflow', 'Users', 'Dashboard', 'Delegated', 'Review'].map((c, i) => ({ l: c, al: 'c', r: x => x.checks[i][1] ? `<span class="cc-y">${UI.i('check')}</span>` : `<span class="cc-n">${UI.i('x')}</span>` }))] }) })}
        ${UI.card({ title: 'Data feeds', icon: 'refresh', sub: 'Refresh target 15 min (API / CDC) · daily (files)', body: Viz.donut({ data: [{ l: 'On time', v: onTime, color: '#3F6BA8' }, { l: 'Delayed', v: delayed, color: '#C98A2B' }, { l: 'Failed', v: failed, color: '#C2554A' }], size: 130, center: onTime + '/' + DB.feeds.length })
          + `<div class="cc-feeds">${DB.feeds.filter(f => f.status !== 'On time').map(f => `<div><span class="hm-dot ${f.status === 'Failed' ? 'bad' : 'warn'}"></span>${esc(f.source)}<em>${esc(f.status)}</em></div>`).join('')}</div>` })}
      </div>
      <div class="grid g3" style="margin-bottom:16px">
        ${UI.card({ title: 'Sign-ins per week', icon: 'chart', sub: 'All users · last 12 weeks', body: Chart.line({ data: weeks, h: 190, label: 'Sign-ins per week' }) })}
        ${UI.card({ title: 'Dashboard views per week', icon: 'grid', sub: 'Last 12 weeks', body: Chart.bars({ data: views, h: 190, color: '#3F6BA8', label: 'Dashboard views per week' }) })}
        ${UI.card({ title: 'Users by organisation', icon: 'users', sub: 'Active accounts', body: Viz.donut({ data: orgD, size: 130 }) })}
      </div>
      <div class="grid g3">
        ${UI.card({ title: 'Dashboards per role', icon: 'grid', sub: 'Published dashboards each role receives', body: Chart.hbars({ data: roleD, color: '#1E3A6B', max: Math.max(3, ...roleD.map(r => r.v)) }) })}
        ${UI.card({ title: 'Access review · ' + (DB.reviews ? DB.reviews.cycle : ''), icon: 'checkc', sub: DB.reviews ? 'Due ' + App.fd(DB.reviews.due) + ' · blue certified · amber in progress' : '', body: Chart.hbars({ data: revD, fmt: v => v === 100 ? 'Certified' : v === 50 ? 'In progress' : 'Not started', max: 100 }) })}
        ${UI.card({ title: 'Recent changes', icon: 'history', sub: 'Audit log', body: actList(DB.audit.slice(0, 5)), actions: UI.btn('Audit log', { sm: true, go: H('audit'), icon: 'ar', iconRight: true }) })}
      </div>`;
  }
});
/* clicking an action chip opens a short drawer with its one-line context and actions */
App.act('cc.open', el => { const i = findIt(el.dataset.id); if (!i) return;
  App.drawer({ title: i.title, sub: `${SEV[i.sev][0]} · ${i.cat}`, width: 460, body: `<p class="muted" style="font-size:13.5px;line-height:1.6">${esc(i.why)}</p>`,
    foot: i.acts.map(([l, a], k) => UI.btn(l, { kind: k ? 'ghost' : 'primary', act: a, data: { id: i.id } })).join('') }); });
const findIt = id => ccItems().find(i => i.id === id);
const ackIt = (id, kind = 'Acknowledged', note = '') => { App.closeDrawer(); const it = findIt(id); DB.ccAck[id] = { by: App.user().name, t: App.nowISO(), kind, note }; App.audit({ module: 'Control Centre', action: kind + ': ' + (it ? it.title : id), ref: id }); App.render(); };
App.act('cc.ack', el => { ackIt(el.dataset.id); App.toast('Acknowledged', 'ok', 'Recorded with your name and time in the audit log'); });
App.act('cc.reopen', el => { delete DB.ccAck[el.dataset.id]; App.render(); });
App.act('cc.notifySrc', el => { const f = DB.feeds.find(x => 'feed-' + x.id === el.dataset.id); App.notify({ roles: ['ds'], title: `Feed issue escalated · ${f.source}`, text: 'QCI Super Admin has notified the source owner', tone: 'warn', go: '#/ds/feeds' }); ackIt(el.dataset.id, 'Escalated to ' + f.board); App.toast(`${f.board} nodal officer notified`, 'ok', 'Data steward copied · they will see it in the Feed Monitor'); });
App.act('cc.suspend', el => { const it = findIt(el.dataset.id), u = DB.user(it.uid); App.confirm({ title: 'Suspend ' + u.name + '?', text: 'Open sessions end immediately and sign-in is blocked until an administrator reactivates the account.', ok: 'Suspend', tone: 'danger', onOk: () => { u.status = 'Suspended'; u.suspendReason = 'Suspicious sign-in attempts'; u.suspendedOn = App.nowISO(); DB.bump(); ackIt(it.id, 'Account suspended'); App.toast(u.name + ' suspended', 'ok'); } }); });
App.act('cc.assign', el => { const it = findIt(el.dataset.id); App.go(H('access/user/' + it.uid)); });
App.act('cc.extend', el => { const it = findIt(el.dataset.id), u = DB.user(it.uid), old = u.to; u.to = DB.add(u.to, 90); App.audit({ module: 'Users', action: 'Extended account validity', ref: u.name, old: App.fd(old), new: App.fd(u.to) }); ackIt(it.id, 'Extended to ' + App.fd(u.to)); App.toast('Validity extended to ' + App.fd(u.to), 'ok', u.name + ' has been notified'); });
App.act('cc.suspendDormant', el => { const it = findIt(el.dataset.id); it.uids.forEach(id => { const u = DB.user(id); u.status = 'Suspended'; u.suspendReason = 'Dormant 90+ days'; u.suspendedOn = App.nowISO(); }); DB.bump(); ackIt(it.id, 'Dormant accounts suspended'); App.toast(it.uids.length + ' account(s) suspended', 'ok'); });
App.act('cc.remind', el => { DB.reviews.reminders.unshift({ t: App.nowISO(), text: 'Reminder sent by ' + App.user().name + ' to Boards yet to certify' }); App.notify({ roles: ['ba'], title: 'Access review reminder', text: 'Please certify by ' + App.fd(DB.reviews.due), tone: 'warn', go: '#/ba/review' }); ackIt(el.dataset.id, 'Reminder sent'); App.toast('Reminder sent to Board reviewers', 'ok'); });
App.act('cc.remindDs', el => { App.notify({ roles: ['ds'], title: 'Please clear the duplicate queue', text: 'Requested by QCI Super Admin', tone: 'info', go: '#/ds/match' }); ackIt(el.dataset.id, 'Steward reminded'); App.toast('Data steward reminded', 'ok'); });
App.act('cc.goAudit', () => App.go(H('audit')));
App.act('cc.goReview', () => App.go(H('review')));
App.act('cc.goTrack', el => { const it = findIt(el.dataset.id); App.go(H('tracking/' + it.board)); });
App.act('cc.dash', el => { const it = findIt(el.dataset.id); if (App.actions['sa.wzStart']) App.actions['sa.wzStart']({ dataset: { r: it.rid } }); else App.go(H('dashboards')); });
App.badge('sa', 'home', () => ccItems().filter(i => !i.ack && i.sev !== 'normal').length);
(() => { const st2 = document.createElement('style'); st2.textContent = `
.cc-tabs{display:flex;gap:2px;flex-wrap:wrap}.cc-tabs button{font-size:12px;padding:5px 9px;border-radius:8px;color:var(--ink-2)}.cc-tabs button span{margin-left:5px;font-size:11px;color:var(--ink-3)}.cc-tabs button.on{background:var(--brand-t);color:var(--brand-d);font-weight:600}
.cc-it{display:flex;gap:14px;padding:16px 20px;border-top:1px solid var(--line-2)}.cc-it:first-child{border-top:0}.cc-it.done{opacity:.6}
.cc-ic{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:var(--tb);color:var(--tc);flex:none}.cc-ic .i{width:17px;height:17px}
.cc-b{flex:1;min-width:0}.cc-t{font-size:14px;font-weight:600}.cc-w{font-size:12.5px;color:var(--ink-2);margin-top:3px;line-height:1.5}
.cc-m{display:flex;flex-wrap:wrap;gap:6px 12px;margin-top:8px;font-size:11.5px;color:var(--ink-3);align-items:center}.cc-m .i{width:12px;height:12px;vertical-align:-2px;margin-right:3px}
.cc-sev{font-weight:700;text-transform:uppercase;letter-spacing:.06em;font-size:10.5px}.cc-sev.critical{color:var(--red-ink)}.cc-sev.high{color:var(--amber-ink)}
.cc-a{display:flex;flex-direction:column;gap:6px;align-items:stretch;flex:none;width:200px}
.cc-ins > div{display:flex;gap:12px;padding:12px 0;border-top:1px solid var(--line-2)}.cc-ins > div:first-child{border-top:0;padding-top:2px}
.cc-ins .i{width:18px;height:18px;color:var(--brand);flex:none;margin-top:2px}.cc-ins b{display:block;font-size:13.5px}.cc-ins small{display:block;font-size:12px;color:var(--ink-2);margin-top:3px;line-height:1.5}
.cc-rd{height:8px;border-radius:4px;background:var(--sunk-2);overflow:hidden;margin-bottom:3px}.cc-rd i{display:block;height:100%;background:var(--brand)}
.cc-y,.cc-n{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%}.cc-y{background:var(--green-t);color:var(--green-d)}.cc-n{background:var(--sunk);color:var(--ink-3)}.cc-y .i,.cc-n .i{width:13px;height:13px}
@media (max-width:1100px){.cc-it{flex-wrap:wrap}.cc-a{width:100%;flex-direction:row}}`; document.head.appendChild(st2); })();

/* =====================================================================
   Board Administrator — Board home (own Board only)
   ===================================================================== */
App.page('ba', 'home', {
  title: 'Board home', ref: 'Overview of #1–5',
  render() {
    const u = App.user(), b = u.board || 'NABL', B = DB.board(b);
    const users = DB.users.filter(x => real(x) && x.board === b), active = users.filter(x => x.status === 'Active'), pending = users.filter(x => x.status === 'Pending access');
    const rv = reviewOf(b), dashes = DB.dashboards.filter(d => d.board === b && d.status !== 'Retired');
    const sc = App.scope(), pend = sc.apps.filter(a => a.status === 'In progress'), br = pend.filter(a => a.breach);
    const fs = feedOf(b), schemes = DB.boardSchemes(b).length;
    const broad = active.filter(x => (x.roles || []).includes('case_officer')).filter(x => { const r = DB.effRule(x); return r && (r.schemes === '*' || r.schemes.filter(s => s.startsWith(b)).length === schemes); });
    const noDashRoles = ['case_officer', 'supervisor'].filter(r => active.some(x => (x.roles || []).includes(r)) && !dashes.some(d => d.status === 'Published' && ((d.roles || []).includes(r) || (d.users || []).some(id => (DB.user(id).roles || []).includes(r)))));
    const noMfa = active.filter(x => !x.mfa && DB.can(x, 'export'));
    const ack = id => DB.ccAck['ba-' + id];
    const A = [];
    if (rv && rv.status !== 'Certified') A.push({ id: 'rev', tone: 'w', n: '!', t: `Access review · ${rv.status.toLowerCase()}`, s: `${DB.reviews.cycle} · due ${App.fd(DB.reviews.due)} (${DB.days(DB.TODAY, DB.reviews.due)} days)`, btns: [['Certify now', 'go', H('review')]] });
    active.filter(x => x.lastLogin && DB.days(x.lastLogin) > 90).forEach(x => A.push({ id: 'dorm-' + x.id, tone: '', n: DB.days(x.lastLogin) + 'd', t: `${x.name} has not signed in for ${DB.days(x.lastLogin)} days`, s: 'Dormant account still holding NABL data access', btns: [['Suspend', 'act', 'ba.suspend', x.id], ['Keep', 'act', 'ba.ack', 'dorm-' + x.id]] }));
    if (broad.length) A.push({ id: 'broad', tone: '', n: broad.length, t: `${broad.length} case officers can see all ${schemes} ${b} schemes`, s: 'Least privilege: limit each officer to the schemes they process', btns: [['Review access', 'go', H('access/user/' + broad[0].id)], ['Keep', 'act', 'ba.ack', 'broad']] });
    if (br.length) A.push({ id: 'sla', tone: 'b', n: br.length, t: `${br.length} ${b} applications past their stage SLA`, s: `Worst: ${br.sort((x, y) => (y.days - y.sla) - (x.days - x.sla))[0].id} · ${br[0].days - br[0].sla} days over`, btns: [['Alert supervisor', 'act', 'ba.alertSv'], ['View', 'go', '#/ld/ageing']] });
    noDashRoles.forEach(r => A.push({ id: 'nd-' + r, tone: '', n: '0', t: `No ${b} dashboard for ${(DB.role(r) || {}).name.toLowerCase()}s`, s: 'They see only their work queue — no Board view', btns: [['Create from template', 'act', 'sa.wzStart', r]] }));
    if (noMfa.length) A.push({ id: 'mfa', tone: '', n: noMfa.length, t: `${noMfa.length} user${noMfa.length > 1 ? 's' : ''} can export without MFA`, s: noMfa.map(x => x.name).join(', '), btns: [['Notify to enable MFA', 'act', 'ba.mfa'], ['Keep', 'act', 'ba.ack', 'mfa']] });
    pending.forEach(x => A.push({ id: 'pend-' + x.id, tone: 'w', n: '!', t: `${x.name} is waiting for data access`, s: 'Sees nothing until you assign a rule (default deny)', btns: [['Assign access', 'go', H('access/user/' + x.id)]] }));
    const open = A.filter(x => !ack(x.id));
    const btn = ([l, kind, target, data], k) => kind === 'go' ? UI.btn(l, { sm: true, kind: k ? 'ghost' : 'soft', go: target }) : UI.btn(l, { sm: true, kind: k ? 'ghost' : 'soft', act: target, data: data ? (target === 'sa.wzStart' ? { r: data } : { id: data }) : {} });
    const attHTML = open.length ? `<div class="ba-att">${open.map(x => `<div class="ba-ai"><span class="n ${x.tone}">${x.n}</span><span class="ba-tx"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span><span class="ba-bt">${x.btns.map(btn).join('')}</span></div>`).join('')}</div>` : `<div style="padding:16px 20px" class="hm-ok">${UI.i('checkc')}All clear</div>`;
    const ruleSum = x => { const r = DB.effRule(x); if (!r) return '<span class="faint">No access</span>'; const ns = r.schemes === '*' ? schemes : r.schemes.filter(s => s.startsWith(b)).length, hid = DB.FIELDS.filter(f => r.fields[f.id] === 'hide').length; return `${ns === schemes ? 'All' : ns} scheme${ns === 1 ? '' : 's'} · ${r.states === '*' ? 'all States' : r.states.length + ' State' + (r.states.length > 1 ? 's' : '')}${hid ? ` · ${hid} field${hid > 1 ? 's' : ''} hidden` : ''}`; };
    const uTbl = UI.table({ cls: 'dense', rows: users, cols: [
      { l: 'User', r: x => `<b>${esc(x.name)}</b><small>${esc(x.title)}</small>` },
      { l: 'Role', r: x => esc((x.roles || []).map(r => (DB.role(r) || {}).name).join(', ') || '—') },
      { l: 'Data access', r: ruleSum },
      { l: 'MFA', al: 'c', r: x => x.mfa ? `<span class="cc-y">${UI.i('check')}</span>` : `<span class="cc-n">${UI.i('x')}</span>` },
      { l: 'Last sign-in', r: x => x.lastLogin ? `<span style="${DB.days(x.lastLogin) > 90 ? 'color:var(--amber-ink);font-weight:600' : ''}">${App.ago(x.lastLogin)}</span>` : '<span class="faint">never</span>' },
      { l: 'Status', r: x => UI.chip(x.status) },
      { l: '', al: 'r', r: x => `<span class="ba-row">${UI.btn('Edit access', { sm: true, kind: 'ghost', go: H('access/user/' + x.id), icon: 'shield' })}${x.id === u.id ? '' : x.status === 'Active' ? UI.btn('Suspend', { sm: true, kind: 'text', act: 'ba.suspend', data: { id: x.id } }) : x.status === 'Suspended' ? UI.btn('Reactivate', { sm: true, kind: 'text', act: 'ba.reactivate', data: { id: x.id } }) : ''}</span>` }] });
    return `<div class="hm-hello"><div><span class="eyebrow">Board Administrator · ${esc(b)}</span><h1>${hello()}, ${esc(first(u))}</h1>
        <p>You manage ${esc(b)}’s own users, their data access and ${esc(b)} dashboards. Workflow (tracking structure) stays with the QCI central administrator (A-07).</p></div>${UI.ref('Board Admin #1–5')}</div>
      ${qa([['plus', `Add a ${b} user`, 'Board-level roles only', H('users')], ['shield', 'Set data access', `${b} schemes, States, fields`, H('access')], ['grid', `Create a ${b} dashboard`, 'From a template', H('dashboards')], ['checkc', 'Certify access review', rv ? `${DB.reviews.cycle} · due ${App.fds(DB.reviews.due)}` : 'Six-monthly', H('review')]])}
      <div class="stack" style="margin-bottom:16px">
        ${UI.card({ title: `${b} at a glance`, icon: 'building', sub: B.full, body: `<div class="hm-stat" style="grid-template-columns:repeat(4,minmax(0,1fr))">
            <div><small>Active users</small><b>${active.length}</b></div><div><small>Dashboards</small><b>${dashes.filter(d => d.status === 'Published').length}</b></div>
            <div><small>Applications pending</small><b>${App.num(pend.length)}</b></div><div><small>Past stage SLA</small><b>${br.length}</b></div></div>
          <div style="margin-top:12px;display:flex;flex-wrap:wrap;gap:4px 24px">${fs.map(f => UI.sys(`${esc(f.source)} · ${esc(f.method)} · <span class="hm-dot ${feedTone([f])}"></span>${esc(f.status)} · last refresh ${App.ft(f.last)}`)).join('')}</div>` })}
        ${UI.card({ title: 'Needs your action', icon: 'bell', sub: `${open.length} open · every action is recorded in the ${b} audit log`, flush: true, body: attHTML })}
      </div>
      ${UI.card({ title: `${b} users`, icon: 'users', sub: 'Edit access or suspend directly from here', flush: true, body: uTbl, actions: UI.btn('Add user', { sm: true, kind: 'primary', go: H('users'), icon: 'plus' }) })}
      <div class="grid g2" style="margin-top:16px">
        ${UI.card({ title: `${b} dashboards`, icon: 'grid', flush: true, body: UI.table({ rows: dashes, empty: 'No Board dashboards yet', rowGo: d => H('dashboard/' + d.id), cols: [{ l: 'Dashboard', r: d => `<b>${esc(d.name)}</b><small>${esc(d.audience || '')}</small>` }, { l: 'Status', r: d => UI.chip(d.draft ? 'Draft' : d.status) }] }), actions: UI.btn('All', { sm: true, go: H('dashboards'), icon: 'ar', iconRight: true }) })}
        ${UI.card({ title: `Recent ${b} changes`, icon: 'history', body: actList(DB.audit.filter(a => a.board === b || (DB.users.find(x => x.name === a.user) || {}).board === b).slice(0, 5)), actions: UI.btn('Audit log', { sm: true, go: H('audit'), icon: 'ar', iconRight: true }) })}
      </div>`;
  }
});
App.act('ba.ack', el => { DB.ccAck['ba-' + el.dataset.id] = { by: App.user().name, t: App.nowISO() }; App.audit({ module: 'Board home', action: 'Acknowledged: ' + el.dataset.id, ref: App.user().board }); App.toast('Noted', 'ok', 'Recorded in the audit log'); App.render(); });
App.act('ba.suspend', el => { const x = DB.user(el.dataset.id); App.confirm({ title: `Suspend ${x.name}?`, text: 'Open sessions end now and sign-in is blocked until reactivated. Recorded in the audit log.', ok: 'Suspend', tone: 'danger', onOk: () => { x.status = 'Suspended'; x.suspendReason = 'Suspended by Board Administrator'; x.suspendedOn = App.nowISO(); DB.bump(); App.audit({ module: 'Users', action: 'Suspended user', ref: x.name, old: 'Active', new: 'Suspended' }); App.toast(x.name + ' suspended', 'ok'); App.render(); } }); });
App.act('ba.reactivate', el => { const x = DB.user(el.dataset.id); x.status = 'Active'; delete x.suspendReason; DB.bump(); App.audit({ module: 'Users', action: 'Reactivated user', ref: x.name, old: 'Suspended', new: 'Active' }); App.toast(x.name + ' reactivated', 'ok'); App.render(); });
App.act('ba.alertSv', () => { App.notify({ roles: ['sv'], title: 'SLA breaches need attention', text: 'Raised by the NABL Board Administrator', tone: 'warn', go: '#/sv/workload' }); DB.ccAck['ba-sla'] = { by: App.user().name, t: App.nowISO() }; App.audit({ module: 'Board home', action: 'Alerted supervisor about SLA breaches', ref: 'NABL' }); App.toast('Supervisor alerted', 'ok', 'Rakesh Iyer will see it in his notifications'); App.render(); });
App.act('ba.mfa', () => { DB.ccAck['ba-mfa'] = { by: App.user().name, t: App.nowISO() }; App.audit({ module: 'Board home', action: 'Asked users to enable MFA', ref: 'NABL' }); App.toast('Users notified to enable MFA', 'ok'); App.render(); });
(() => { const st4 = document.createElement('style'); st4.textContent = `
.ba-ai{display:flex;align-items:center;gap:12px;padding:12px 20px;border-top:1px solid var(--line-2)}.ba-ai:first-child{border-top:0}
.ba-ai .n{flex:none;min-width:34px;height:26px;padding:0 6px;border-radius:8px;display:grid;place-items:center;font-weight:700;font-size:12px;background:var(--sunk);color:var(--ink)}
.ba-ai .n.w{background:var(--amber-t);color:var(--amber-ink)}.ba-ai .n.b{background:var(--red-t);color:var(--red-ink)}
.ba-tx{flex:1;min-width:0}.ba-tx b{display:block;font-size:13px;font-weight:600}.ba-tx small{display:block;font-size:12px;color:var(--ink-3)}
.ba-bt{display:flex;gap:6px;flex:none;justify-content:flex-end;min-width:260px}.ba-row{display:inline-flex;gap:4px;align-items:center}`; document.head.appendChild(st4); })();
})();

(() => { const st3 = document.createElement('style'); st3.textContent = `
.cc-strip{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:16px;padding:10px 12px;border-radius:14px;background:var(--card);border:1px solid var(--line)}
.cc-sl{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:var(--ink-2);margin-right:4px}.cc-sl .i{width:15px;height:15px}
.cc-chip{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border-radius:999px;font-size:12px;font-weight:500;background:var(--sunk);color:var(--ink-2);border:1px solid transparent}
.cc-chip .i{width:13px;height:13px}.cc-chip:hover{border-color:var(--brand);color:var(--ink)}
.cc-chip.critical{background:#FBEAE8;color:var(--red-ink)}.cc-chip.high{background:var(--sunk);color:var(--ink)}.cc-chip.high .i{color:var(--amber)}
.cc-of{font-size:14px;color:var(--ink-3);font-weight:500;margin-left:3px}
.cc-feeds{margin-top:12px;display:flex;flex-direction:column;gap:6px;font-size:12.5px}.cc-feeds div{display:flex;align-items:center}.cc-feeds em{margin-left:auto;font-style:normal;color:var(--ink-3)}
@media (max-width:1280px){.kpis[style*="repeat(6"]{grid-template-columns:repeat(3,minmax(0,1fr))!important}}`; document.head.appendChild(st3); })();
