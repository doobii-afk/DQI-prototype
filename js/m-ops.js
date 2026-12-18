/* QCI DQI prototype: Case Officer & Supervisor module (features list sheet "5. Case Officer & Supervisor" #1–10)
 * plus the System automations that surface here: #8 Unique ID generation, #9 automatic entity matching at capture,
 * #11 SLA & ageing with breach notification, #18 certificate QR & signing.
 *
 * Routes: co/queue · co/newapp · co/apps · co/app/<id> · co/certs · co/complaints · co/entity/<id>
 *         sv/workload · sv/approvals · sv/apps · sv/app/<id> · sv/entity/<id> (aliases of the co pages)
 * Module-local data (added to DB, not in data.js):
 *   DB.opsApprovals[] {id, kind:'stage'|'cert', app, from, to, cert?, by, byUid, t, remarks|reason, vals?, status:'Pending'|'Approved'|'Sent back', decidedBy, decidedAt, note}
 *   DB.opsDocs{appId: [{id, type, stage, versions:[{v, file, size, by, t}]}]}   application dossier (seeded lazily for native records)
 * Rule A-02: records read from Board portals are read-only here; only native DQI records (a.native) are worked.
 */
(() => {
const esc = App.esc, TODAY = DB.TODAY, HERO = 'DQI-NABL-2026-000123';
const OPS = { re: null, seq: {}, entSeq: 0, created: {} };
const ME = () => App.user() || {};
const R = () => (App.state.role === 'sv' ? 'sv' : 'co');

/* ---------- styles ---------- */
const css = `
.co-step{display:flex;list-style:none;margin:0;padding:4px 0 2px;overflow-x:auto}
.co-step li{flex:1 1 0;min-width:104px;position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;gap:3px;padding:0 4px}
.co-step li::before{content:"";position:absolute;top:14px;left:calc(-50% + 18px);right:calc(50% + 18px);height:2px;background:var(--line)}
.co-step li:first-child::before{display:none}
.co-step li.done::before,.co-step li.on::before{background:var(--brand)}
.co-dot{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:var(--sunk-2);color:var(--ink-3);font-size:12px;font-weight:700;position:relative;z-index:1;margin-bottom:3px}
.co-dot .i{width:14px;height:14px;stroke-width:3}
.co-step li.done .co-dot{background:var(--brand-t);color:var(--brand-d)}
.co-step li.on .co-dot{background:var(--brand);color:#fff;box-shadow:0 0 0 4px var(--brand-t)}
.co-step li.on.bad .co-dot{background:var(--red);box-shadow:0 0 0 4px var(--red-t)}
.co-step b{font-size:12.5px;font-weight:600;line-height:1.25;color:var(--ink-2)}
.co-step li.on b{color:var(--ink)}
.co-step small{font-size:11px;color:var(--ink-3)}
.co-step li.on.bad small{color:var(--red-ink);font-weight:600}
.co-step .co-2l{display:inline-block;font-size:9.5px;font-weight:700;letter-spacing:.04em;color:#4B33A8;background:#EFE9FB;border-radius:5px;padding:0 5px;margin-top:1px}
.co-eb{display:flex;align-items:center;gap:8px;flex-wrap:wrap;text-transform:none;letter-spacing:0}
.co-stc{display:flex;flex-direction:column;gap:3px;align-items:flex-start}
.co-stc b{font-weight:600}
.co-days b{font-size:14px}.co-days.bad b{color:var(--red-ink)}
.co-days .prog{display:block;margin-top:4px;width:74px}
.co-due small.bad{color:var(--red-ink);font-weight:600}.co-due small.warn{color:var(--amber-ink);font-weight:600}
.co-sla{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}
.co-sla > div{background:var(--sunk);border-radius:12px;padding:10px 12px}
.co-sla b{display:block;font-size:26px;font-weight:700;line-height:1.1;letter-spacing:-.02em}
.co-sla span{font-size:11.5px;color:var(--ink-3)}
.co-sla.bad > div:first-child{background:var(--red-t)}.co-sla.bad > div:first-child b{color:var(--red-ink)}
.co-sla.warn > div:first-child{background:var(--amber-t)}.co-sla.warn > div:first-child b{color:var(--amber-ink)}
.co-slap .prog{display:block;width:100%;height:8px}
.co-ro{min-height:42px;display:flex;align-items:center;padding:0 13px;border-radius:12px;background:var(--sunk);border:1.5px dashed var(--line);font-size:13.5px;color:var(--ink-2)}
.co-mode{font-size:10px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--ink-3);background:var(--sunk-2);padding:1px 6px;border-radius:5px}
.co-fslot,.co-file{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:12px;border:1.5px dashed #C9D2DF;background:var(--sunk)}
.co-fslot.on,.co-file.on{border-style:solid;border-color:var(--line);background:var(--card)}
.co-fslot > .i,.co-file > .i{width:32px;height:32px;padding:7px;border-radius:9px;background:var(--sunk-2);color:var(--ink-3);flex:none}
.co-fslot.on > .i,.co-file.on > .i{background:var(--red-t);color:var(--red)}
.co-fslot > span,.co-file-t{flex:1;min-width:0}
.co-fslot b,.co-file-t b{display:block;font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.co-fslot small,.co-file-t small{display:block;font-size:11.5px;color:var(--ink-3)}
.co-file label.btn{cursor:pointer}
.co-chk{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:7px}
.co-chk li{display:flex;gap:9px;align-items:flex-start;font-size:13px}
.co-chk li .i{width:18px;height:18px;flex:none;margin-top:1px}
.co-chk li.ok .i{color:var(--green)}.co-chk li.no .i{color:var(--red)}
.co-chk li small{display:block;color:var(--red-ink);font-size:12px}
.co-chk li.ok small{color:var(--ink-3)}
.co-move{border-top:1px solid var(--line-2);margin-top:18px;padding-top:16px}
.co-to{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}
.co-to .rc{width:100%}
.co-to .rc .i{color:var(--brand)}
.co-2tag{display:inline-flex;margin-top:6px;font-size:11px;font-weight:700;color:#4B33A8;background:#EFE9FB;border-radius:6px;padding:1px 7px}
.co-2tag.ret{color:#8A5300;background:#FFF2DC}
.co-bound{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:12px;background:var(--brand-tt);font-size:13px;color:var(--ink-2)}.co-bound svg{flex:none;width:16px;height:16px;margin-top:2px;color:var(--brand)}
.co-ff{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:12px;padding:8px 10px;border:1px dashed var(--line);border-radius:10px;font-size:12px;color:var(--ink-3)}
.co-ff>span:nth-child(2){margin-right:auto}
.co-mvbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:14px;flex-wrap:wrap}
.co-mvbar p{font-size:12.5px;color:var(--ink-3)}
.co-ft{display:inline-flex;align-items:center;gap:8px;font-size:13px;flex-wrap:wrap}
.co-ft span{color:var(--ink-2)}.co-ft .i{width:15px;height:15px;color:var(--ink-3)}
.co-apr{border:1px solid var(--line);border-radius:16px;background:var(--card);box-shadow:var(--shadow);overflow:hidden}
.co-apr + .co-apr{margin-top:14px}
.co-apr-h{display:flex;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid var(--line-2)}
.co-apr-h > div{flex:1;min-width:0}
.co-apr-h b{display:block;font-size:14px}
.co-apr-h small{display:block;font-size:12px;color:var(--ink-3)}
.co-apr-ic{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;background:#EFE9FB;color:#4B33A8;flex:none}
.co-apr-ic.cert{background:var(--saffron-t);color:#9A4F0B}
.co-apr-b{padding:14px 18px;display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:18px}
.co-apr-f{display:flex;justify-content:flex-end;align-items:center;gap:8px;padding:12px 18px;background:var(--sunk);border-top:1px solid var(--line-2)}
.co-quote{font-size:13px;color:var(--ink-2);border-left:3px solid var(--line);padding:2px 0 2px 10px;margin-top:8px}
.co-vals{list-style:none;margin:6px 0 0;padding:0;display:flex;flex-direction:column;gap:5px;font-size:12.5px}
.co-vals li{display:flex;gap:8px}.co-vals li span{color:var(--ink-3);min-width:150px}
.co-dup{border:1.5px solid #F2D49B;background:#FFFBF2;border-radius:14px;padding:14px;margin-top:14px}
.co-dup-h{display:flex;align-items:flex-start;gap:10px;margin-bottom:10px}
.co-dup-h > .i{width:20px;height:20px;color:var(--amber);flex:none;margin-top:1px}
.co-dup-h b{font-size:13.5px;color:var(--amber-ink)}
.co-dup-h p{font-size:12.5px;color:var(--ink-2)}
.co-m{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:12px;background:#fff;border:1px solid var(--line);margin-top:8px}
.co-m > div{flex:1;min-width:0}
.co-m b{font-size:13px}
.co-m small{display:block;font-size:11.5px;color:var(--ink-3)}
.co-score{flex:none;width:46px;height:46px;border-radius:12px;display:grid;place-items:center;font-weight:800;font-size:15px;background:var(--amber-t);color:var(--amber-ink)}
.co-score.hi{background:var(--red-t);color:var(--red-ink)}
.co-why{display:flex;flex-wrap:wrap;gap:5px;margin-top:5px}
.co-sel{display:flex;align-items:flex-start;gap:12px;padding:12px 14px;border-radius:14px;border:1.5px solid var(--brand);background:var(--brand-tt)}
.co-sel > .i{width:22px;height:22px;color:var(--brand);flex:none}
.co-sel > div{flex:1;min-width:0}
.co-res{max-height:340px;overflow:auto;margin-top:10px}
.co-pick{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:9px 10px;border-radius:10px;border:1px solid var(--line);background:var(--card);margin-top:6px}
.co-pick:hover{border-color:var(--brand)}
.co-pick > span{flex:1;min-width:0}
.co-pick b{display:block;font-size:13px}.co-pick small{display:block;font-size:11.5px;color:var(--ink-3)}
.co-sticky{position:sticky;top:84px}
.co-age{display:flex;height:10px;border-radius:999px;overflow:hidden;background:var(--sunk-2);width:150px}
.co-age i{display:block;height:100%}
.co-age i:nth-child(1){background:#9DB7E2}.co-age i:nth-child(2){background:#4F7CC4}.co-age i:nth-child(3){background:var(--amber)}.co-age i:nth-child(4){background:var(--red)}
.co-agelg{display:flex;gap:12px;flex-wrap:wrap;font-size:11.5px;color:var(--ink-3)}
.co-agelg span{display:inline-flex;align-items:center;gap:5px}.co-agelg i{width:9px;height:9px;border-radius:3px;display:inline-block}
.co-qs{display:grid;grid-template-columns:150px minmax(0,1fr) 72px;gap:10px;align-items:center;padding:6px 6px;border-radius:10px;cursor:pointer;width:100%;text-align:left}
.co-qs:hover,.co-qs.on{background:var(--sunk)}
.co-qs > span{font-size:12.5px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.co-qbar{display:flex;height:12px;border-radius:6px;overflow:hidden;background:var(--sunk-2)}
.co-qbar i{display:block;height:100%;background:var(--brand)}.co-qbar i.b{background:var(--red)}
.co-qs em{font-style:normal;font-size:12px;color:var(--ink-3);text-align:right}.co-qs em b{color:var(--ink);font-size:13px}
.co-rbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 14px;border-radius:14px;background:var(--brand-tt);border:1px solid #D5E1F3;margin-bottom:12px}
.co-rbar b{font-size:13px}
.co-cb{display:inline-flex}
.co-tblchk{width:36px}
.co-tb .search input{width:200px}
.co-cert{position:relative;background:#fff;border:1px solid #C7D2E3;border-radius:6px;padding:30px 36px 26px;color:#13213D;box-shadow:inset 0 0 0 7px #fff,inset 0 0 0 8px #D9C28F}
.co-cert-h{display:flex;align-items:center;justify-content:space-between;gap:14px;border-bottom:1px solid #E3E8F0;padding-bottom:14px}
.co-cert-h b{display:block;font-size:13px;letter-spacing:.04em}
.co-cert-h small{display:block;font-size:11px;color:#5B6880}
.co-cert h2{font-family:Georgia,"Times New Roman",serif;font-size:26px;font-weight:600;text-align:center;margin:18px 0 4px;letter-spacing:.01em}
.co-cert .co-c-sub{text-align:center;font-size:12.5px;color:#5B6880}
.co-cert .co-c-ent{text-align:center;font-family:Georgia,"Times New Roman",serif;font-size:21px;font-weight:700;margin:12px 0 2px}
.co-cert .co-c-addr{text-align:center;font-size:12.5px;color:#3F4B62}
.co-cert .co-c-body{font-size:12.5px;line-height:1.6;text-align:center;margin:14px auto 0;max-width:560px;color:#3F4B62}
.co-c-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:18px;border-top:1px solid #E3E8F0;padding-top:14px}
.co-c-grid span{display:block;font-size:10.5px;text-transform:uppercase;letter-spacing:.07em;color:#7A869C;font-weight:600}
.co-c-grid b{font-size:13px}
.co-c-foot{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin-top:18px}
.co-c-sig{font-size:11.5px;color:#3F4B62;line-height:1.5}
.co-c-sig .co-sigmark{display:inline-flex;align-items:center;gap:6px;font-weight:700;color:var(--green-d);font-size:12px}
.co-c-sig .co-sigmark .i{width:16px;height:16px}
.co-c-qr{text-align:center;font-size:10.5px;color:#5B6880}
.co-qr{display:block;shape-rendering:crispEdges;margin:0 auto 4px}
.co-wm{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none}
.co-wm span{font-size:64px;font-weight:800;letter-spacing:.08em;color:rgba(217,48,37,.16);transform:rotate(-18deg);border:6px solid rgba(217,48,37,.16);padding:4px 24px;border-radius:14px}
.co-mini-cert{transform:scale(.62);transform-origin:top left;width:161%;margin-bottom:-38%}
.co-empty-s{font-size:12.5px;color:var(--ink-3);padding:6px 0}
.co-more{display:flex;justify-content:center;padding:12px}
.co-link-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--line-2);font-size:13px}
.co-link-row:last-child{border-bottom:0}
.co-link-row small{display:block;font-size:11.5px;color:var(--ink-3)}
@media (max-width:1100px){.co-apr-b{grid-template-columns:1fr}.co-sticky{position:static}}
@media print{
  body.co-print *{visibility:hidden!important}
  body.co-print .co-cert,body.co-print .co-cert *{visibility:visible!important}
  body.co-print .co-cert{position:fixed;left:0;top:0;width:100%;box-shadow:none;border:0}
}`;
const st = document.createElement('style'); st.id = 'co-style'; st.textContent = css; document.head.appendChild(st);

/* ---------- helpers ---------- */
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const hex = (s, n = 64) => { let out = '', h = hash(s) || 7; while (out.length < n) { h = (Math.imul(h ^ (h >>> 13), 0x5bd1e995) + 0x9e3779b9) >>> 0; out += h.toString(16).padStart(8, '0'); } return out.slice(0, n); };
const kb = s => 120 + hash(s) % 2800;
const PORTAL = a => a.board === 'NABL' ? (a.scheme === 'NABL-M' ? 'NABL Medical Portal' : 'NABL Web Portal') : ({ NABH: 'NABH Accreditation Portal', NABCB: 'NABCB Portal', NABET: 'NABET Portal', NBQP: 'NBQP Portal', NDIE: 'NDIE Scheme MIS', PADD: 'PADD Scheme MIS' }[a.board] || a.board + ' portal');
const nativeScheme = s => { const x = DB.scheme(s); return !!x && (x.board === 'NDIE' || x.board === 'PADD' || s === 'NABL-M' || (x.native === true && !!DB.schemeStructure(s))); };
const ST = a => DB.structFor(a) || DB.structure(a.board, a.scheme) || DB.structures.find(s => s.board === a.board);
const FK = App.FK, RET = '@applicant';
/* workflow roles of the signed-in user (Roles flagged "Workflow role"): they work the stages they own, with the field visibility set for their role */
const myWf = () => (ME().roles || []).map(r => DB.role(r)).filter(r => r && r.stage).map(r => r.name);
const ownsStage = a => { const w = myWf(); return !w.length || w.includes(stg(a, a.stage).owner); };
const trOf = (a, to) => { const t = ST(a).transitions.find(x => x[0] === a.stage && x[1] === to); return t && t[2] && typeof t[2] === 'object' ? t[2] : {}; };
const holderOf = (role, board) => { const r = DB.roles.find(x => x.name === role); return r ? DB.users.find(u => u.status === 'Active' && (u.roles || []).includes(r.id) && (!u.board || u.board === board)) : null; };
const stg = (a, sid) => (ST(a).stages.find(s => s.id === sid)) || { id: sid, name: sid, common: a.common, sla: a.sla || 0, owner: 'Case officer', approval: 'Single', fields: [] };
const cur = a => a.hist[a.hist.length - 1];
/* SLA clock · time with the applicant (return for missing items) is not counted against the stage SLA */
const pausedDays = h => (h.holds || []).reduce((n, x) => n + DB.days(x.from, x.to || TODAY), 0);
const sla = a => {
  const h = cur(a), s = stg(a, a.stage), open = a.status === 'In progress', p = pausedDays(h);
  const days = open ? Math.max(0, DB.days(h.in) - p) : 0, due = open && s.sla ? DB.add(h.in, s.sla + p) : null;
  return { days, sla: s.sla, due, in: h.in, paused: p, hold: !!a.hold, breach: open && s.sla > 0 && days > s.sla, left: due ? DB.days(TODAY, due) : null, pct: s.sla ? days / s.sla * 100 : 0 };
};
const syncSla = a => { const x = sla(a); Object.assign(a, { days: x.days, breach: x.breach, due: a.status === 'In progress' ? x.due : null }); return x; };
const slaTone = x => x.breach ? 'bad' : x.left != null && x.left <= 3 ? 'warn' : 'ok';
const supName = board => (DB.users.find(u => (u.roles || []).includes('supervisor') && u.board === board) || {}).name || 'Supervisor';
const uidOf = name => (DB.users.find(u => u.name === name) || {}).id;
const entOf = a => DB.entity(a.entity) || { id: a.entity, name: a.entity, boards: [] };
const city = e => (DB.district(e.district) || {}).name || '';
const schName = s => (DB.scheme(s) || {}).name || s;
const openNCs = a => DB.ncs.filter(n => n.app === a.id && n.status === 'Open').length;
const pendingFor = a => DB.opsApprovals.find(x => x.kind === 'stage' && x.app === a.id && x.status === 'Pending');
const lastBack = a => DB.opsApprovals.find(x => x.kind === 'stage' && x.app === a.id && x.status !== 'Pending');
const VK = (a, f) => 'ops.v.' + a.id + '.' + f.id;
const modeOf = (f, st) => { const m = f.mode || {}, w = myWf();
  if (w.length) { for (const r of w) if (m[r]) return m[r]; return st && w.includes(st.owner) ? 'capture' : 'view'; }
  return R() === 'sv' ? (m.Supervisor || 'review') : (m['Case officer'] || 'capture'); };
const canWork = a => R() === 'co' && a.native === true && a.status === 'In progress' && !pendingFor(a) && !App.previewing() && ownsStage(a) && !a.hold;
const reModal = () => { if (OPS.re && document.querySelector('#modal-root.open')) OPS.re(true); else App.render(); };
const teamOf = sc => { const m = {}; sc.apps.filter(a => a.status === 'In progress').forEach(a => { m[a.officer] = (m[a.officer] || 0) + 1; }); return Object.keys(m).sort((x, y) => m[y] - m[x]); };
const srcTag = a => a.native ? UI.tag('Native DQI', 'info', 'zap') : UI.lock(PORTAL(a) + ' · read-only');
const gradeTone = g => g === 'Major' ? 'bad' : g === 'Minor' ? 'warn' : 'neutral';
const ncAge = n => n.closed ? DB.days(n.raised, n.closed) : DB.days(n.raised);
const stageLine = a => `<div class="co-stc"><b>${esc(stg(a, a.stage).name)}</b>${UI.stage(a.common)}</div>`;
const statusChip = a => pendingFor(a) ? UI.chip('Pending approval') : a.hold ? UI.chip('With applicant', 'warn') : UI.chip(a.status);
const daysCell = a => { const x = sla(a); return a.status !== 'In progress' ? '<span class="faint">—</span>' : `<div class="co-days ${x.breach ? 'bad' : ''}"><b>${x.days}</b> <span class="faint">/ ${x.sla} d${x.hold ? ' · paused' : ''}</span>${UI.prog(x.pct, slaTone(x))}</div>`; };
const dueCell = a => { const x = sla(a); if (!x.due) return '<span class="faint">—</span>'; if (x.hold) return `<div class="co-due">Clock paused<small>With the applicant since ${App.fd(a.hold.since)}</small></div>`;
  return `<div class="co-due">${App.fd(x.due)}<small class="${x.breach ? 'bad' : x.left <= 3 ? 'warn' : ''}">${x.breach ? 'Breached · ' + (-x.left) + ' d overdue' : x.left === 0 ? 'Due today' : 'in ' + x.left + ' d'}</small></div>`; };
const entCell = a => { const e = entOf(a); return `${UI.entLink(e.id, App.fv('entity', e.name))}<small>${esc(city(e))} · ${esc(e.id)}</small>`; };

/* ---------- QR (deterministic, QR-like) & signature ---------- */
const qrSVG = (text, size = 104) => {
  const N = 25, g = Array.from({ length: N }, () => Array(N).fill(0)); let s = hash(text) || 1;
  const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const finder = (r, c) => { for (let i = -1; i <= 7; i++) for (let j = -1; j <= 7; j++) { const y = r + i, x = c + j; if (y < 0 || x < 0 || y >= N || x >= N) continue;
    g[y][x] = i >= 0 && i <= 6 && j >= 0 && j <= 6 && (i === 0 || i === 6 || j === 0 || j === 6 || (i >= 2 && i <= 4 && j >= 2 && j <= 4)) ? 1 : 2; } };
  finder(0, 0); finder(0, N - 7); finder(N - 7, 0);
  for (let i = 8; i < N - 8; i++) { g[6][i] = i % 2 ? 2 : 1; g[i][6] = i % 2 ? 2 : 1; }
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) g[18 + i][18 + j] = Math.max(Math.abs(i), Math.abs(j)) === 1 ? 2 : 1;
  let d = ''; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = g[y][x] || (rnd() < .5 ? 1 : 2); if (v === 1) d += `M${x} ${y}h1v1h-1z`; }
  return `<svg class="co-qr" viewBox="-2 -2 ${N + 4} ${N + 4}" width="${size}" height="${size}" role="img" aria-label="QR code linking to the verification page for ${esc(text)}"><rect x="-2" y="-2" width="${N + 4}" height="${N + 4}" fill="#fff"/><path d="${d}" fill="#0E1830"/></svg>`;
};
const verifyHash = no => '#/pub/verify/' + encodeURIComponent(no);
const verifyText = no => 'dqi.qcin.org/pub/verify/' + no;

/* ---------- module-local data ---------- */
DB.opsApprovals = DB.opsApprovals || [];
DB.opsDocs = DB.opsDocs || {};
const mkDoc = (type, stage, file, by, t) => ({ id: DB.uid('doc'), type, stage, versions: [{ v: 1, file, size: kb(file), by, t }] });
const fname = (type, a, v = 1) => `${type.replace(/[^A-Za-z0-9]+/g, '_')}_${(entOf(a).name || 'Entity').split(/\s+/)[0].replace(/[^A-Za-z]/g, '')}_v${v}.pdf`;
function seedDocs(a) {
  const list = DB.opsDocs[a.id] = [];
  if (!a.native) return list;
  a.hist.forEach(h => { if (!h.out) return; const s = stg(a, h.stage);
    (s.fields || []).filter(f => f.type === 'file').forEach(f => list.push(mkDoc(f.label, s.id, fname(f.label, a), h.by || a.officer, h.out + 'T11:20'))); });
  if (a.id === HERO) {
    const qm = list.find(d => d.type === 'Quality manual');
    if (qm) qm.versions.push({ v: 2, file: fname('Quality manual', a, 2), size: kb('qm2'), by: 'Neha Joshi', t: '2026-06-24T15:05', note: 'Revised after scrutiny remarks' });
  }
  return list;
}
const docsOf = a => DB.opsDocs[a.id] || seedDocs(a);
const docTypes = a => [...new Set(ST(a).stages.flatMap(s => (s.fields || []).filter(f => f.type === 'file').map(f => f.label)).concat(['NC closure evidence']))];
const addDoc = (a, type, file, size) => {
  const list = docsOf(a), by = ME().name, t = App.nowISO();
  let d = list.find(x => x.type === type);
  if (d) d.versions.push({ v: d.versions.length + 1, file, size, by, t });
  else { d = { id: DB.uid('doc'), type, stage: a.stage, versions: [{ v: 1, file, size, by, t }] }; list.push(d); }
  const v = d.versions[d.versions.length - 1];
  App.audit({ module: 'Documents', action: `Uploaded ${type} (v${v.v})`, ref: a.id, new: file, board: a.board });
  App.sysAudit({ module: 'Documents', action: `Indexed “${file}” for full-text search (subject to Documents access)`, ref: a.id, board: a.board });
  return v;
};

/* seed: two pending NC-closure sign-offs (Supervisor approval, as notification n8 says), one decision ready for certificate, one certificate status change */
(() => {
  const ts = DB.structure('NABL'); if (!ts) return;
  const neha = DB.apps.filter(a => a.board === 'NABL' && a.officer === 'Neha Joshi' && a.status === 'In progress' && a.native).sort((x, y) => x.id < y.id ? -1 : 1);
  const nccF = (ts.stages.find(s => s.id === 'ncc') || { fields: [] }).fields, closedF = nccF.find(f => f.type === 'yesno');
  neha.filter(a => a.stage === 'ncc' && a.id !== HERO).slice(0, 2).forEach((a, i) => {
    DB.ncs.filter(n => n.app === a.id && n.status === 'Open').forEach(n => { n.status = 'Closed'; n.closed = cur(a).in; });
    if (closedF) App.ui['ops.v.' + a.id + '.' + closedF.id] = 'Yes';
    DB.opsApprovals.push({ id: 'APR-2026-' + String(311 + i).padStart(4, '0'), kind: 'stage', app: a.id, from: 'ncc', to: 'acc', by: 'Neha Joshi', byUid: 'u-co', t: i ? '2026-11-29T16:40' : '2026-11-30T09:10',
      remarks: i ? 'Corrective action on PT participation verified; all NCs closed.' : 'Corrective action evidence attached and checked; ready for the committee.', vals: closedF ? [{ l: closedF.label, v: 'Yes' }] : [], status: 'Pending' });
  });
  const dec = neha.find(a => a.stage === 'dec');
  if (dec) {
    const h = cur(dec), d = h.in > '2026-11-27' ? h.in : '2026-11-27';
    DB.ncs.filter(n => n.app === dec.id && n.status === 'Open').forEach(n => { n.status = 'Closed'; n.closed = h.in; });
    h.out = d; dec.hist.push({ stage: 'cer', in: d, out: d, by: 'Rakesh Iyer' });
    Object.assign(dec, { stage: 'cer', status: 'Approved', decided: d, common: 'Certificate', days: 0, due: null, breach: false, sla: 0, tat: DB.days(dec.received, d) });
  }
  const c = DB.certs.find(x => x.issuedIn === 'DQI' && x.board === 'NABL' && x.status === 'Active' && x.app);
  if (c) DB.opsApprovals.push({ id: 'APR-2026-0309', kind: 'cert', cert: c.no, app: c.app, from: 'Active', to: 'Suspended', by: 'Neha Joshi', byUid: 'u-co', t: '2026-11-30T08:42',
    reason: 'Complaint upheld: test reports issued outside the accredited scope (water microbiology). Suspend until corrective action is verified.', status: 'Pending' });
  DB.bump();
})();
const nextApr = () => 'APR-2026-' + String(Math.max(311, ...DB.opsApprovals.map(x => +x.id.slice(-4))) + 1).padStart(4, '0');

/* ---------- System #8 Unique ID generation (never reused) ---------- */
const peekAppId = board => { const px = `DQI-${board}-${TODAY.slice(0, 4)}-`;
  const max = Math.max(0, OPS.seq[board] || 0, ...DB.apps.filter(a => a.id.startsWith(px)).map(a => +a.id.slice(px.length) || 0)); return px + String(max + 1).padStart(6, '0'); };
const takeAppId = board => { const id = peekAppId(board); OPS.seq[board] = +id.slice(-6); return id; };
const takeEntId = () => { const max = Math.max(OPS.entSeq, ...DB.entities.map(e => +((e.id.match(/^QE-(\d{8})$/) || [0, 0])[1]))); OPS.entSeq = max + 3; return 'QE-' + String(max + 3).padStart(8, '0'); };

/* ---------- System #9 automatic entity matching (exact keys + fuzzy name / address / PIN) ---------- */
const STOP = new Set(['pvt', 'private', 'ltd', 'limited', 'llp', 'the', 'and', 'of', 'co', 'inc', 'm/s', 'ms']);
const toks = s => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w && !STOP.has(w));
const tokSim = (a, b) => { const A = toks(a), B = toks(b); if (!A.length || !B.length) return 0;
  const hit = A.filter(x => B.some(y => y === x || (x.length >= 4 && y.startsWith(x)) || (y.length >= 4 && x.startsWith(y)))).length;
  return Math.max(hit / (A.length + B.length - hit), .9 * hit / A.length); };
const normId = s => String(s || '').toUpperCase().replace(/\s+/g, '');
function matches(x) {
  const W = Object.fromEntries((DB.matchRules.fuzzy || []).map(([k, , w]) => [k, w])), out = [];
  const has = { name: toks(x.name).length > 0, addr: toks(x.addr).length > 0, pin: /^\d{6}$/.test(x.pin || ''), pan: !!normId(x.pan) || !!normId(x.gstin) };
  if (!has.name && !has.pan && !normId(x.cin) && !normId(x.hfr)) return out;
  DB.entities.filter(e => e.status !== 'Merged').forEach(e => {
    const exact = [];
    if (normId(x.pan).length >= 10 && normId(x.pan) === normId(e.pan)) exact.push('PAN');
    if (normId(x.gstin).length >= 15 && normId(x.gstin) === normId(e.gstin)) exact.push('GSTIN');
    if (normId(x.cin).length >= 8 && (normId(x.cin) === normId(e.cin) || normId(x.cin) === normId(e.udyam))) exact.push('CIN / Udyam');
    if (normId(x.hfr).length >= 8 && normId(x.hfr) === normId(e.hfr)) exact.push('HFR ID');
    const sim = { name: has.name ? tokSim(x.name, e.name) : 0, addr: has.addr ? tokSim(x.addr, e.addr) : 0, pin: has.pin && x.pin === e.pin ? 1 : 0, pan: exact.includes('PAN') || exact.includes('GSTIN') ? 1 : 0 };
    let num = 0, den = 0; Object.keys(has).forEach(k => { if (has[k]) { num += (W[k] || 10) * sim[k]; den += (W[k] || 10); } });
    const score = den ? Math.round(num / den * 100) : 0;
    if (!exact.length && (sim.name < .5 || score < 60)) return;
    const why = exact.map(k => k + ' exact').concat(sim.name >= .5 ? ['name ' + Math.round(sim.name * 100) + '%'] : [], sim.addr >= .4 ? ['address ' + Math.round(sim.addr * 100) + '%'] : [], sim.pin ? ['same PIN'] : []);
    out.push({ e, score: exact.length ? Math.max(score, 90) : score, exact, sim, why });
  });
  return out.sort((p, q) => q.score - p.score).slice(0, 6);
}
const side = (e, b, srcId) => ({ entity: e.id, board: b, name: e.name, addr: e.addr, pin: e.pin, pan: e.pan, gstin: e.gstin, cin: e.cin, hfr: e.hfr, udyam: e.udyam, srcId: srcId || (e.src || {})[b] || '', district: e.district, state: e.state, contact: e.contact });

/* ---------- stage moves (Case Officer #5) ---------- */
function notifyOwner(a, ts) {
  const go = r => `#/${r}/app/${a.id}`;
  if (ST(a).scheme && ts.common !== 'Certificate') { const u = holderOf(ts.owner, a.board);
    App.notify({ users: u ? [u.id] : [], roles: u ? [] : ['co'], title: `${a.id} is at ${ts.name}`, text: `Your stage · SLA ${ts.sla} days, due ${App.fd(DB.add(TODAY, ts.sla))}`, tone: 'info', go: go(App.personaOf[u ? u.roles[0] : 'case_officer'] || 'co') });
    return `${ts.owner}${u ? ' ' + u.name : ''}`; }
  if (ts.common === 'Certificate') { const u = uidOf(a.officer); App.notify({ users: u ? [u] : [], roles: u ? [] : ['co'], title: 'Decision approved · ' + a.id, text: 'Issue the digitally verifiable certificate', tone: 'ok', go: '#/co/certs' }); return 'Case officer ' + a.officer; }
  if (ts.owner === 'Supervisor') { App.notify({ roles: ['sv'], title: `${a.id} is at ${ts.name}`, text: `Your stage · SLA ${ts.sla} days, due ${App.fd(DB.add(TODAY, ts.sla))}`, tone: 'info', go: go('sv') }); return 'Supervisor ' + supName(a.board); }
  const u = uidOf(a.officer);
  App.notify({ users: u ? [u] : [], roles: u ? [] : ['co'], title: `${a.id} is at ${ts.name}`, text: `${ts.owner === 'Lead assessor' ? 'Lead assessor informed by e-mail · ' : ''}SLA ${ts.sla} days, due ${App.fd(DB.add(TODAY, ts.sla))}`, tone: 'info', go: go('co') });
  return ts.owner === 'Lead assessor' ? 'Lead assessor (e-mail) and case officer' : 'Case officer ' + a.officer;
}
function doMove(a, to, { remarks = '', approvedBy = null, maker = null } = {}) {
  const fs = stg(a, a.stage), ts = stg(a, to), now = App.nowISO(), who = maker || ME().name, was = sla(a);
  const h = cur(a); h.out = TODAY; h.outAt = now;
  const certStage = ts.common === 'Certificate';
  a.hist.push({ stage: to, in: TODAY, inAt: now, out: certStage ? TODAY : null, by: who, approvedBy, remarks });
  Object.assign(a, { stage: to, common: ts.common, sla: ts.sla, days: 0, breach: false, due: ts.sla ? DB.add(TODAY, ts.sla) : null }); delete a.hold;
  if (certStage) Object.assign(a, { status: 'Approved', decided: TODAY, tat: DB.days(a.received, TODAY), due: null });
  DB.bump();
  App.audit({ module: 'Applications', action: `Moved stage ${fs.name} → ${ts.name}` + (approvedBy ? ` (maker ${who}, approved by ${approvedBy})` : ''), ref: a.id, old: fs.name, new: ts.name, board: a.board });
  App.sysAudit({ module: 'SLA', action: certStage ? 'Stopped SLA clock · decision approved' : `Restarted SLA clock for ${ts.name} · ${ts.sla} days, due ${App.fd(a.due)}`, ref: a.id, old: `${fs.name}: ${was.days} d of ${was.sla}`, new: certStage ? 'Approved' : `0 of ${ts.sla} d`, board: a.board });
  const who2 = notifyOwner(a, ts);
  App.sysAudit({ module: 'Notifications', action: `Notified next responsible role: ${who2}`, ref: a.id, board: a.board });
  return ts;
}
const snapshot = a => (stg(a, a.stage).fields || []).map(f => { if (f.type === 'file') { const d = docsOf(a).find(x => x.type === f.label); const v = d && d.versions[d.versions.length - 1]; return { l: f.label, v: v ? v.file + ' (v' + v.v + ')' : '—' }; } return { l: f.label, v: App.ui[VK(a, f)] || '—' }; });
const checks = a => ST(a).scheme ? (stg(a, a.stage).fields || []).filter(f => FK.isInput(f) && (f.req || f.type !== 'file')).map(f => {
    if (f.type === 'file') { const ok = docsOf(a).some(d => d.type === f.label); return { l: f.label, ok, why: ok ? 'In the dossier' : 'Upload to the dossier' }; }
    const err = FK.check(f, VK(a, f), stg(a, a.stage).fields, x => VK(a, x)); return { l: f.label, ok: !err, why: err, opt: !f.req && !err }; }).filter(x => !x.opt)
  : (stg(a, a.stage).fields || []).filter(f => f.req).map(f => {
  let ok, why = '';
  if (f.type === 'file') { ok = docsOf(a).some(d => d.type === f.label); why = ok ? 'In the dossier' : 'Upload to the dossier'; }
  else { ok = !!String(App.ui[VK(a, f)] ?? '').trim(); why = ok ? '' : 'Required'; }
  if (/ncs? closed/i.test(f.label)) { const o = openNCs(a); if (ok && App.ui[VK(a, f)] !== 'Yes') { ok = false; why = 'Must be “Yes” to leave this stage'; } else if (o) { ok = false; why = `${o} NC${o > 1 ? 's' : ''} still open in the NC register`; } }
  return { l: f.label, ok, why };
});

/* ---------- application screen pieces ---------- */
const stepper = a => { const ts = ST(a), idx = ts.stages.findIndex(s => s.id === a.stage), x = sla(a);
  return `<ol class="co-step">${ts.stages.map((s, i) => { const h = [...a.hist].reverse().find(y => y.stage === s.id);
    const done = i < idx || (a.status === 'Approved' && i <= idx), on = i === idx && a.status === 'In progress';
    const d = h ? (on ? x.days : DB.days(h.in, h.out || TODAY) - pausedDays(h)) : null;
    return `<li class="${done ? 'done' : on ? 'on' : ''} ${on && x.breach ? 'bad' : ''}"><span class="co-dot">${done ? UI.i('check') : i + 1}</span><b>${esc(s.name)}</b><small>${h ? (on ? `${d} of ${s.sla} d` : `${d} d`) : s.sla ? `SLA ${s.sla} d` : '—'}</small>${DB.approverOf(s) ? `<span class="co-2l">${esc(DB.approverOf(s)).toUpperCase()} APPROVAL</span>` : ''}</li>`; }).join('')}</ol>`; };

const fieldHTML = (a, f, canEdit, st0) => {
  const st = st0 || stg(a, a.stage), m = modeOf(f, st), k = VK(a, f), v = App.ui[k], edit = canEdit && m === 'capture', req = f.req ? '<i class="req">*</i>' : '';
  if (ST(a).scheme) { if (m === 'hide') return ''; if (f.type === 'section') return FK.ctl(f, k);
    if (f.type !== 'file') return edit ? FK.ctl(f, k, { attrs: 'data-live', fields: st.fields, keyOf: x => VK(a, x) })
      : `<div class="field ${['textarea', 'checklist', 'text'].includes(f.type) ? 'full' : ''}"><span class="lbl">${esc(f.label)}${m !== 'capture' ? `<span class="co-mode">${esc(m === 'view' ? 'view only' : m)}</span>` : ''}</span><div class="co-ro">${FK.show(f, k)}</div></div>`; }
  if (f.type === 'file') { const d = docsOf(a).find(x => x.type === f.label), lv = d && d.versions[d.versions.length - 1];
    return `<div class="field full"><span class="lbl">${esc(f.label)}${req}${m !== 'capture' ? `<span class="co-mode">${esc(m === 'view' ? 'view only' : m)}</span>` : ''}</span><div class="co-fslot ${lv ? 'on' : ''}">${UI.i(lv ? 'filetext' : 'upload')}<span>${lv ? `<b>${esc(lv.file)}</b><small>v${lv.v} · ${esc(lv.by)} · ${App.fdt(lv.t)}</small>` : '<b>Not uploaded</b><small>Goes into the application dossier</small>'}</span>${edit ? UI.btn(lv ? 'New version' : 'Upload', { sm: true, kind: lv ? 'ghost' : 'soft', icon: 'upload', act: 'ops.upload', data: { app: a.id, type: f.label } }) : ''}</div></div>`; }
  if (!edit) return `<div class="field ${f.type === 'text' ? 'full' : ''}"><span class="lbl">${esc(f.label)}${m !== 'capture' ? `<span class="co-mode">${esc(m)}</span>` : ''}</span><div class="co-ro">${v ? esc(v) : '—'}</div></div>`;
  const base = { l: esc(f.label), k, req: f.req, attrs: 'data-live' };
  if (f.type === 'yesno') return UI.field(Object.assign(base, { opts: [['', 'Select…'], 'Yes', 'No'] }));
  if (f.type === 'dropdown') return UI.field(Object.assign(base, { opts: [['', 'Select…']].concat(f.opts || []) }));
  if (f.type === 'date') return UI.field(Object.assign(base, { type: 'date' }));
  if (f.type === 'number') return UI.field(Object.assign(base, { type: 'number' }));
  return UI.field(Object.assign(base, { type: 'textarea', rows: 2, cls: 'full' }));
};

function workTab(a) {
  const s = stg(a, a.stage), ts = ST(a), idx = ts.stages.findIndex(x => x.id === a.stage), sup = supName(a.board), pend = pendingFor(a), back = lastBack(a);
  if (!a.native) return UI.card({ body: `<div class="stack-14">${UI.callout('info', `Stage changes for this record happen in ${PORTAL(a)}`, `Records read from Board portals are read-only in DQI (A-02). DQI shows the stage, dates and SLA as received through the ${esc((DB.board(a.board) || {}).method || '')} feed; the native DQI workflow applies once QCI moves this scheme.`, 'lock')}
    <div class="row wrap">${UI.lock('From ' + PORTAL(a) + ' · read-only')}<span class="faint" style="font-size:12.5px">Source ID ${esc(a.srcId || '—')}</span></div></div>` });
  if (a.status !== 'In progress') {
    const c = a.cert ? DB.cert(a.cert) : null;
    return UI.card({ body: a.status === 'Approved' ? UI.callout('ok', `Decision approved on ${App.fd(a.decided)}`, c ? `Certificate ${esc(c.no)} issued in DQI · status ${esc(c.status)}.` : 'The certificate can now be issued from Certificates.') + (R() === 'co' && !c ? `<div class="mt">${UI.btn('Issue certificate', { kind: 'primary', icon: 'qr', act: 'ops.issue', data: { app: a.id } })}</div>` : c ? `<div class="mt">${UI.btn('View certificate', { kind: 'ghost', icon: 'qr', act: 'ops.certView', data: { no: c.no } })}</div>` : '')
      : UI.callout(a.status === 'Rejected' ? 'bad' : 'warn', `Application ${a.status.toLowerCase()} on ${App.fd(a.decided)}`, 'No further stage moves.') });
  }
  const edit = canWork(a);
  const fields = (s.fields || []), hiddenN = ST(a).scheme ? fields.filter(f => FK.isInput(f) && modeOf(f, s) === 'hide').length : 0;
  const ck = checks(a), missing = ck.filter(x => !x.ok).length;
  const nexts = ts.transitions.filter(t => t[0] === a.stage).map(t => { const tr = t[2] && typeof t[2] === 'object' ? t[2] : {}; /* action button names from the tracking structure (PoC 13.0) */
    return t[1] === RET ? { id: RET, name: 'Applicant', common: s.common, sla: 0, owner: 'Applicant', approval: 'Single', action: tr.action || 'Return to applicant', ret: true, tr } : Object.assign(Object.create(stg(a, t[1])), { action: tr.action || '', tr }); });
  const toK = 'ops.to.' + a.id, to = App.get(toK, nexts.filter(n => !n.ret).length === 1 ? nexts.find(n => !n.ret).id : ''), tS = nexts.find(x => x.id === to);
  const aprRole = tS && !tS.ret ? DB.approverOf(s) : '', needApr = !!aprRole;
  const aprName = aprRole === 'Supervisor' ? sup : (holderOf(aprRole, a.board) || {}).name || aprRole;
  let html = '';
  if (pend) html += UI.callout('info', `Submitted for ${esc(pend.role || 'supervisor')} approval · ${esc(stg(a, pend.from).name)} → ${esc(stg(a, pend.to).name)}`, `By ${esc(pend.by)} on ${App.fdt(pend.t)}. The stage changes when ${esc(pend.approver || sup)} approves (maker ≠ checker).`, 'clock')
    + (R() === 'sv' ? `<div class="row mt-8">${aprButtons(pend)}</div>` : '');
  if (a.hold) html += UI.callout('warn', `Returned to the applicant on ${App.fd(a.hold.since)} · SLA clock paused at ${a.hold.days} of ${s.sla} days`, `Missing: “${esc(a.hold.reason)}”. The applicant received this list by e-mail and SMS. The clock restarts when the applicant resubmits.`, 'return')
    + (R() === 'co' && ownsStage(a) && !App.previewing() ? `<div class="row mt-8">${UI.btn('Applicant resubmitted · resume the clock', { kind: 'primary', icon: 'refresh', act: 'ops.resume', data: { app: a.id } })}</div>` : '');
  else if (back && back.status === 'Sent back' && back.from === a.stage) html += UI.callout('warn', `Sent back by ${esc(back.decidedBy)} on ${App.fdt(back.decidedAt)}`, '“' + esc(back.note) + '”');
  const body = `
    <div class="between" style="margin-bottom:14px"><div><b style="font-size:15px">Stage ${idx + 1} · ${esc(s.name)}</b><div class="faint" style="font-size:12.5px">${esc(s.common)} · owner ${esc(s.owner)} · SLA ${s.sla} days${DB.approverOf(s) ? ' · needs ' + esc(DB.approverOf(s)) + ' approval' : ''}</div></div>${UI.chip(pend ? 'Pending approval' : a.status)}</div>
    ${fields.length ? `<div class="form-grid">${fields.map(f => fieldHTML(a, f, edit)).join('')}</div>` : `<p class="co-empty-s">No fields or documents are set for this stage in the ${esc(ts.board)} tracking structure.</p>`}
    ${hiddenN ? `<div class="mt-8">${UI.lock(`${hiddenN} field${hiddenN > 1 ? 's' : ''} at this stage ${hiddenN > 1 ? 'are' : 'is'} hidden for your role`)}</div>` : ''}
    ${edit ? `<div class="co-move">
      <div class="grid g2" style="gap:18px">
        <div><div class="sec-t">Mandatory before moving</div>${ck.length ? `<ul class="co-chk">${ck.map(x => `<li class="${x.ok ? 'ok' : 'no'}">${UI.i(x.ok ? 'checkc' : 'alert')}<span>${esc(x.l)}${x.why ? `<small>${esc(x.why)}</small>` : ''}</span></li>`).join('')}</ul>` : '<p class="co-empty-s">Nothing mandatory at this stage.</p>'}</div>
        <div><div class="sec-t">Move to (allowed next stages only)</div>
          ${nexts.length ? `<div class="co-to">${nexts.map(n => `<button type="button" class="rc ${n.id === to ? 'on' : ''}" data-act="ops.pickTo" data-app="${a.id}" data-to="${n.id}">${UI.i('route')}<span><b>${esc(n.action || n.name)}</b><small>${n.action ? 'to ' + esc(n.name) + ' · ' : ''}${esc(n.common)} · SLA ${n.sla} d · owner ${esc(n.owner)}</small>${n.ret ? '<span class="co-2tag ret">Pauses the SLA clock</span>' : DB.approverOf(s) ? `<span class="co-2tag">${esc(DB.approverOf(s))} approval</span>` : ''}</span></button>`).join('')}</div>` : '<p class="co-empty-s">Final stage — no further transitions.</p>'}
        </div>
      </div>
      <div class="mt">${UI.field({ l: tS && tS.ret ? 'Missing items (sent to the applicant)' : 'Remarks', k: 'ops.rm.' + a.id, type: 'textarea', rows: 2, req: !!(tS && tS.ret), attrs: 'data-live', ph: tS && tS.ret ? 'e.g. Hygiene certificate has expired; upload the renewed certificate' : 'Note for the record and for the next responsible role' })}</div>
      <div class="co-mvbar"><p>${!tS ? 'Pick the next stage.' : tS.ret ? 'The applicant receives the missing items by e-mail and SMS. The SLA clock pauses until they resubmit.' : missing ? `Complete ${missing} mandatory item${missing > 1 ? 's' : ''} to move.` : needApr ? `Goes to ${esc(aprName)} (${esc(aprRole)}) for approval; the stage changes after approval.` : 'The system records date, time and user, restarts the SLA clock and notifies the next owner.'}</p>
        ${UI.btn(tS && tS.ret ? esc(tS.action) : needApr ? `Submit for ${aprRole === 'Supervisor' ? 'supervisor' : esc(aprRole)} approval` : tS ? esc(tS.action || 'Move to ' + tS.name) : 'Move stage', { kind: 'primary', icon: tS && tS.ret ? 'return' : needApr ? 'send' : 'ar', act: 'ops.move', data: { app: a.id }, disabled: !tS || (!tS.ret && !!missing) || (tS.ret && !String(App.get('ops.rm.' + a.id, '')).trim()) })}</div>
    </div>` : ''}`;
  const f0 = ST(a).scheme && idx > 0 ? (ts.stages[0].fields || []).filter(f => modeOf(f, ts.stages[0]) !== 'hide') : [];
  const form = f0.some(FK.isInput) ? UI.card({ cls: 'mt', title: 'Application form', icon: 'filetext', sub: `As submitted at ${esc(ts.stages[0].name)} · shown as set for your role`, body: `<div class="form-grid">${f0.map(f => fieldHTML(a, f, false, ts.stages[0])).join('')}</div>` }) : '';
  return (html ? `<div class="stack-14" style="margin-bottom:14px">${html}</div>` : '') + UI.card({ title: 'Stage update & approval', icon: 'route', sub: edit ? 'Fill the stage’s fields and documents, then move' : R() === 'sv' ? `${esc(myWf()[0] || 'Supervisor')} view · fields as set for your role` : !ownsStage(a) && a.status === 'In progress' ? `This stage is owned by the ${esc(s.owner)}` : '', body }) + form;
}

function ncTab(a) {
  const ncs = DB.ncs.filter(n => n.app === a.id).sort((x, y) => x.no - y.no), edit = canWork(a) || (R() === 'co' && a.native && a.status === 'In progress' && !App.previewing());
  const open = ncs.filter(n => n.status === 'Open'), avg = ncs.length ? Math.round(ncs.reduce((s, n) => s + ncAge(n), 0) / ncs.length) : 0;
  const oldest = open.length ? Math.max(...open.map(ncAge)) : 0;
  const cols = [
    { l: 'NC no.', r: n => `<span class="mono">${esc(n.id)}</span>` },
    { l: 'Clause & finding', r: n => `<b>${App.fv('nc', n.clause)}</b><small>${App.fv('nc', n.desc || '—')}</small>` },
    { l: 'Grade', r: n => UI.chip(n.grade, gradeTone(n.grade)) },
    { l: 'Raised', cls: 'nw', r: n => App.fd(n.raised) },
    { l: 'Status', r: n => UI.chip(n.status, n.status === 'Open' ? 'warn' : 'ok') },
    { l: 'Closure & evidence', r: n => n.closed ? `${App.fd(n.closed)}${n.evidence ? `<small>${UI.i('clip')} ${esc(n.evidence.file)}</small>` : '<small>Evidence in source record</small>'}` : '<span class="faint">—</span>' },
    { l: 'Ageing', al: 'r', r: n => { const d = ncAge(n); return `<b class="${!n.closed && d > 30 ? 'tone-bad' : ''}" style="${!n.closed && d > 30 ? 'color:var(--red-ink)' : ''}">${d} d</b><small>${n.closed ? 'to closure' : 'open'}</small>`; } },
    { l: '', al: 'r', r: n => edit && n.status === 'Open' ? UI.btn('Close', { sm: true, kind: 'soft', icon: 'checkc', act: 'ops.ncClose', data: { id: n.id } }) : '' }
  ];
  return UI.card({ title: 'Non-conformity register', icon: 'alert', sub: a.native ? 'NC ageing is calculated by the system' : 'Read from ' + PORTAL(a),
    actions: edit ? UI.btn('Add NC', { sm: true, kind: 'ghost', icon: 'plus', act: 'ops.ncAdd', data: { app: a.id } }) : a.native ? '' : UI.lock('From ' + PORTAL(a) + ' · read-only'), flush: true,
    body: `<div class="row wrap" style="padding:4px 20px 12px">${UI.mini('Open', open.length, open.length ? 'warn' : 'ok')}${UI.mini('Closed', ncs.length - open.length)}${UI.mini('Average ageing', avg + ' d')}${UI.mini('Oldest open', open.length ? oldest + ' d' : '—', oldest > 30 ? 'bad' : '')}</div>
      ${App.scope().mode('nc') === 'hide' ? `<div style="padding:0 20px 16px">${UI.restricted()}</div>` : UI.table({ cols, rows: ncs, empty: 'No non-conformities recorded' })}
      <div style="padding:12px 20px 4px">${UI.sys(`NC ageing recalculated: ${open.length} open · average ${avg} days · shown on this application and on the Board dashboards’ “Open non-conformities” KPI`, DB.asOf())}</div>` });
}

function docsTab(a) {
  if (App.scope().mode('docs') === 'hide') return UI.card({ title: 'Application dossier', body: UI.restricted() });
  if (!a.native) return UI.card({ title: 'Application dossier', icon: 'filetext', body: UI.callout('info', `Documents are held in ${PORTAL(a)}`, 'DQI reads the record read-only (A-02); documents open in the source portal.', 'lock') });
  const docs = docsOf(a), edit = R() === 'co' && a.status !== 'Withdrawn' && !App.previewing();
  const cols = [
    { l: 'Document type', r: d => `<b>${esc(d.type)}</b><small>Stage: ${esc(stg(a, d.stage).name)}</small>` },
    { l: 'File', r: d => { const v = d.versions[d.versions.length - 1]; return `<span class="row" style="gap:8px">${UI.i('filetext')}<span><b>${esc(v.file)}</b><small>${v.size} KB · PDF</small></span></span>`; } },
    { l: 'Version', r: d => `<b>v${d.versions.length}</b>${d.versions.length > 1 ? `<small><button class="link" data-act="ops.docHist" data-app="${a.id}" data-id="${d.id}">${d.versions.length} versions</button></small>` : '<small>Original</small>'}` },
    { l: 'Uploaded by', r: d => esc(d.versions[d.versions.length - 1].by) },
    { l: 'Date', cls: 'nw', r: d => App.fdt(d.versions[d.versions.length - 1].t) },
    { l: '', al: 'r', r: d => `<span class="row" style="justify-content:flex-end;gap:6px">${UI.btn('', { sm: true, kind: 'subtle', icon: 'history', act: 'ops.docHist', data: { app: a.id, id: d.id }, tip: 'Version history' })}${edit ? UI.btn('New version', { sm: true, kind: 'ghost', icon: 'upload', act: 'ops.upload', data: { app: a.id, type: d.type } }) : ''}</span>` }
  ];
  return UI.card({ title: 'Application dossier', icon: 'filetext', sub: 'Document types come from the stage checklists of the tracking structure', flush: true,
    actions: edit ? UI.btn('Upload document', { sm: true, kind: 'primary', icon: 'upload', act: 'ops.upload', data: { app: a.id } }) : '',
    body: UI.table({ cols, rows: docs.slice().reverse(), empty: 'No documents yet' }) + `<div style="padding:12px 20px 4px">${UI.sys('Every upload is indexed for full-text search; search results respect each user’s Documents access (A-05)')}</div>` });
}

function trailTab(a) {
  const items = a.hist.slice().reverse().map(h => { const s = stg(a, h.stage);
    return { title: s.name + (h.out ? '' : ' · current'), sub: `${App.fd(h.in)} → ${h.out ? App.fd(h.out) : 'now'} · ${DB.days(h.in, h.out || TODAY) - pausedDays(h)} d of ${s.sla} SLA${pausedDays(h) ? ` (${pausedDays(h)} d with the applicant not counted)` : ''}${h.approvedBy ? ' · approved by ' + esc(h.approvedBy) : ''}${h.remarks ? ' · “' + esc(h.remarks) + '”' : ''}`, actor: h.by || '—', t: h.inAt || null, tone: h.out ? 'ok' : sla(a).breach ? 'bad' : 'warn' }; });
  const au = DB.audit.filter(x => x.ref === a.id);
  return `<div class="grid g2">${UI.card({ title: 'Stage history', icon: 'history', body: UI.timeline(items) })}
    ${UI.card({ title: 'Audit trail', icon: 'shield', sub: 'Immutable log (System #17)', flush: true, body: UI.table({ cols: [{ l: 'When', cls: 'nw', r: x => App.fdt(x.t) }, { l: 'Who', r: x => x.user === 'System' ? UI.tag('System', 'info', 'zap') : esc(x.user) }, { l: 'Action', r: x => `${esc(x.action)}${x.new && x.new !== '—' ? `<small>${esc(x.old)} → ${esc(x.new)}</small>` : ''}` }], rows: au, empty: 'No audit entries for this application yet' }) })}</div>`;
}

function rightPanel(a, sc) {
  const x = sla(a), s = stg(a, a.stage), e = entOf(a), tone = slaTone(x), sup = supName(a.board);
  const slaCard = UI.card({ title: 'SLA status', icon: 'clock', body: a.status === 'In progress' ? `
    <div class="co-sla ${tone === 'ok' ? '' : tone}"><div><b>${x.days}</b><span>days in stage</span></div><div><b>${x.sla}</b><span>SLA days · ${esc(s.name)}</span></div></div>
    <div class="co-slap">${UI.prog(x.pct, tone)}</div>
    <div class="mt">${UI.kv([['Stage entered', App.fd(x.in)], ['SLA due', App.fd(x.due)], ['Status', UI.chip(x.breach ? 'SLA breached' : tone === 'warn' ? 'Due soon' : 'Within SLA', tone)], ['Owner', esc(s.owner)]], 2)}</div>
    <div class="mt">${x.hold ? UI.sys(`SLA clock paused · with the applicant since ${App.fd(a.hold.since)}`) : x.breach ? UI.sys(`Breach flagged · ${ST(a).scheme ? 'stage owner and Director' : 'officer and supervisor'} notified (System #11)`, DB.add(x.due, 1) + 'T09:00') : UI.sys(`SLA clock running · ${x.left} day${x.left === 1 ? '' : 's'} left`)}</div>
    ${ST(a).scheme && a.native && !App.previewing() ? `<div class="co-ff"><span class="demo-tag">Demo</span><span>Let time pass</span>${[3, 5, 10].map(d => `<button class="btn ghost sm" data-act="ops.ff" data-app="${a.id}" data-d="${d}">+${d} days</button>`).join('')}</div>` : ''}`
    : UI.kv([['Status', UI.chip(a.status)], ['Decided', App.fd(a.decided)], ['Turnaround', a.tat != null ? a.tat + ' days' : '—']], 1) });
  const sum = UI.card({ title: 'Application', icon: 'filetext', body: UI.kv([
    ['Entity', UI.entLink(e.id, App.fv('entity', e.name))], ['Unique Entity ID', `<span class="mono">${esc(e.id)}</span>`], ['Board / scheme', `${UI.board(a.board, { sm: true })} ${esc(schName(a.scheme))}`],
    ['Scope applied for', App.fv('scope', a.scope)], ['Received', App.fd(a.received)], ['Case officer', esc(a.officer)],
    ['Source', a.native ? 'Captured natively in DQI' : esc(PORTAL(a)) + ` · <span class="mono">${esc(a.srcId)}</span>`], ['Tracking structure', `${esc(ST(a).id)} v${ST(a).version}`]], 1) });
  const tix = sc.tickets.filter(t => t.app === a.id), cmp = sc.complaints.filter(c => c.app === a.id), cert = a.cert ? DB.cert(a.cert) : null;
  const linked = UI.card({ title: 'Linked records', icon: 'link', actions: R() === 'co' ? UI.btn('Record complaint', { sm: true, kind: 'subtle', icon: 'plus', act: 'ops.cmNew', data: { app: a.id } }) : '', body:
    (cert ? `<div class="co-link-row"><span><b class="mono">${esc(cert.no)}</b><small>Certificate · valid to ${App.fd(cert.to)}</small></span>${UI.chip(cert.status)}</div>` : '')
    + tix.map(t => `<div class="co-link-row"><span><b class="mono">${esc(t.id)}</b><small>Q-Setu · ${esc(t.subject)}</small></span>${UI.chip(t.status)}</div>`).join('')
    + cmp.map(c => `<div class="co-link-row"><span><b class="mono">${esc(c.id)}</b><small>${esc(c.type)} · ${esc(c.desc)}</small></span>${UI.chip(c.status)}</div>`).join('')
    + (!cert && !tix.length && !cmp.length ? '<p class="co-empty-s">No certificate, Q-Setu ticket or complaint linked.</p>' : '') });
  const sys = DB.audit.filter(y => y.ref === a.id && y.role === 'system').slice(0, 4);
  return `<div class="stack-14">${slaCard}${sum}${linked}${sys.length ? UI.card({ title: 'Recent system actions', icon: 'zap', body: `<div class="stack-8">${sys.map(y => UI.sys(esc(y.action), y.t)).join('')}</div>` }) : ''}</div>`;
}

/* ================= Case Officer #1 · My Work Queue ================= */
App.page('co', 'queue', { title: 'My Work Queue', ref: '#1', render() {
  const sc = App.scope(), me = ME().name, w = myWf(), all = sc.apps.filter(a => a.status === 'In progress' && (a.officer === me || (w.length && a.native && w.includes(stg(a, a.stage).owner))));
  const q = String(App.get('cq.q', '')).toLowerCase().trim(), stF = App.get('cq.stage', ''), only = App.get('cq.only', 'all'), sort = App.get('cq.sort', 'due');
  let rows = all.filter(a => (!stF || a.stage === stF) && (only !== 'breach' || sla(a).breach) && (only !== 'soon' || (!sla(a).breach && sla(a).left <= 7)) && (only !== 'apr' || pendingFor(a))
    && (!q || a.id.toLowerCase().includes(q) || entOf(a).name.toLowerCase().includes(q)));
  rows.sort(sort === 'days' ? (x, y) => sla(y).days - sla(x).days : (x, y) => (sla(x).due || '9999') < (sla(y).due || '9999') ? -1 : (sla(x).due || '9999') > (sla(y).due || '9999') ? 1 : 0);
  const br = all.filter(a => sla(a).breach).length, soon = all.filter(a => !sla(a).breach && sla(a).left <= 7).length, apr = all.filter(pendingFor).length;
  const board = ME().board || sc.boards[0], ts = (w.length && DB.structures.find(s => s.board === board && s.scheme && s.version && s.stages.some(x => w.includes(x.owner)))) || DB.structure(board);
  const canNew = (ME().roles || []).some(r => r === 'case_officer' || r === 'scheme_officer');
  const cols = [
    { l: 'Unique Application ID', r: a => `${UI.appLink(a.id)}<small>${a.native ? 'Native DQI' : esc(PORTAL(a))}</small>` },
    { l: 'Entity', r: entCell },
    { l: 'Scheme', r: a => `${esc(schName(a.scheme))}<small>${esc(a.kind || 'Initial')}</small>` },
    { l: 'Current stage', r: stageLine },
    { l: 'Status', r: statusChip },
    { l: 'Days in stage', r: daysCell },
    { l: 'SLA due ↑', r: dueCell }
  ];
  return UI.ph({ title: 'My Work Queue', sub: w.length ? `Applications at stages owned by the ${esc(w.join(' / '))} role, and those you opened · sorted by SLA due date` : `Applications waiting at stages assigned to ${esc(me)} · sorted by SLA due date`, actions: canNew ? UI.btn('New application', { kind: 'primary', icon: 'plus', go: '#/co/newapp' }) : '' })
    + `<div class="kpis">${UI.kpi({ label: 'In my queue', value: all.length, icon: 'inbox', tone: 'info', sub: `${all.filter(a => a.native).length} native DQI records` })}
      ${UI.kpi({ label: 'SLA breached', value: br, icon: 'alert', tone: br ? 'bad' : 'ok', sub: 'Past the SLA of the current stage' })}
      ${UI.kpi({ label: 'Due in 7 days', value: soon, icon: 'clock', tone: soon ? 'warn' : 'ok', sub: 'Not yet breached' })}
      ${UI.kpi({ label: w.length ? 'Awaiting approval' : 'Awaiting supervisor', value: apr, icon: 'checkc', tone: 'info', sub: w.length ? 'Approvals set in the tracking structure' : 'Set per stage in the tracking structure' })}</div>`
    + UI.card({ flush: true, body: `<div class="co-tb" style="padding:6px 20px 10px">${UI.toolbar(`${UI.search('cq.q', 'Search ID or entity')}${UI.select('cq.stage', [['', 'All stages']].concat((ts ? ts.stages : []).filter(s => all.some(a => a.stage === s.id)).map(s => [s.id, s.name])))}${UI.seg('cq.only', [['all', 'All', all.length], ['breach', 'Breached', br], ['soon', 'Due ≤ 7 d', soon], ['apr', 'Awaiting approval', apr]], 'all')}`,
        UI.select('cq.sort', [['due', 'Sort: SLA due date'], ['days', 'Sort: days in stage']], { def: 'due' }))}
      ${UI.sys(`SLA and ageing recalculated for ${all.length} applications · ${br} breach${br === 1 ? '' : 'es'} flagged; you and your supervisor were notified (System #11)`, DB.asOf())}</div>
      ${UI.table({ cols, rows, rowGo: a => `#/co/app/${encodeURIComponent(a.id)}`, rowCls: a => sla(a).breach ? 'row-bad' : '', empty: 'Nothing waiting in your queue' })}` });
} });
App.badge('co', 'queue', () => { const u = App.user(); if (!u) return 0; const w = myWf(); return App.scope().apps.filter(a => a.status === 'In progress' && (a.officer === u.name || (w.length && a.native && w.includes(stg(a, a.stage).owner))) && sla(a).breach).length; });

/* ================= Case Officer #5–7 · Applications list & application screen ================= */
App.page('co', 'apps', { title: 'Applications', ref: '#5–7', render() {
  const sc = App.scope(), me = ME().name, team = teamOf(sc), isSv = R() === 'sv';
  const off = App.get('ap.off.' + R(), isSv ? '' : me), src = App.get('ap.src', ''), sch = App.get('ap.sch', ''), status = App.get('ap.status', 'In progress'), q = String(App.get('ap.q', '')).toLowerCase().trim(), n = +App.get('ap.n', 50);
  let rows = sc.apps.filter(a => (!off || a.officer === off) && (!src || (src === 'native' ? a.native : !a.native)) && (!sch || a.scheme === sch) && (!status || a.status === status)
    && (!q || a.id.toLowerCase().includes(q) || entOf(a).name.toLowerCase().includes(q)));
  rows.sort((x, y) => x.received < y.received ? 1 : -1);
  const nat = rows.filter(a => a.native).length;
  const cols = [
    { l: 'Unique Application ID', r: a => `${UI.appLink(a.id)}<small>${a.native ? UI.tag('Native DQI', 'info', 'zap') : UI.lock(PORTAL(a))}</small>` },
    { l: 'Entity', r: entCell },
    { l: 'Scheme', r: a => esc(schName(a.scheme)) },
    { l: 'Stage', r: stageLine },
    { l: 'Status', r: statusChip },
    { l: 'Days in stage', r: daysCell },
    { l: 'Officer', r: a => esc(a.officer) },
    { l: 'Received', cls: 'nw', r: a => App.fd(a.received) }
  ];
  return UI.ph({ title: 'Applications', sub: isSv ? 'Applications of your team · native DQI records are worked here; Board-portal records are read-only (A-02)' : 'Applications of your Board · native DQI records are worked here; Board-portal records are read-only (A-02)', actions: isSv ? '' : UI.btn('New application', { kind: 'primary', icon: 'plus', go: '#/co/newapp' }) })
    + UI.card({ flush: true, body: `<div class="co-tb" style="padding:6px 20px 4px">${UI.toolbar(`${UI.search('ap.q', 'Search ID or entity')}${UI.select('ap.off.' + R(), [['', 'All officers']].concat(team.map(o => [o, o === me ? o + ' (me)' : o])), { def: isSv ? '' : me })}${UI.select('ap.sch', [['', 'All schemes']].concat(sc.schemes.map(s => [s, schName(s)])))}${UI.select('ap.status', [['', 'Any status'], 'In progress', 'Approved', 'Rejected', 'Withdrawn'], { def: 'In progress' })}`,
      UI.seg('ap.src', [['', 'All'], ['native', 'Native DQI'], ['portal', 'Board portal']], ''))}
      <p class="faint" style="font-size:12.5px;margin:-4px 0 8px">${App.num(rows.length)} applications · ${App.num(nat)} native, ${App.num(rows.length - nat)} read from Board portals</p></div>
      ${UI.table({ cols, rows, rowGo: a => `#/${R()}/app/${encodeURIComponent(a.id)}`, rowCls: a => sla(a).breach ? 'row-bad' : '', empty: 'No applications match these filters' })}` });
} });
App.act('ops.more', el => App.set(el.dataset.k, +el.dataset.n));

App.page('co', 'app', { title: 'Application', ref: '#5–7', nav: 'apps', render(p) {
  const id = p[0], sc = App.scope(), a = sc.apps.find(x => x.id === id), back = R() === 'sv' ? '#/sv/apps' : '#/co/queue';
  if (!a) return UI.ph({ title: 'Application', back }) + UI.card({ body: UI.empty('lock', 'Application not found or outside your data access', esc(id || '')) });
  const e = entOf(a), tab = App.get('ops.tab.' + a.id, 'work'), openN = openNCs(a), nN = DB.ncs.filter(n => n.app === a.id).length;
  const made = a.hist.length === 1 ? OPS.created[a.id] : null;
  return UI.ph({ title: `<span class="mono" style="font-size:.86em">${esc(a.id)}</span>`, back,
      eyebrow: `<span class="co-eb">${UI.board(a.board)}${srcTag(a)}${a.native ? UI.uc(2) : ''}</span>`,
      sub: `${App.fv('entity', e.name)} · ${esc(city(e))} · ${esc(schName(a.scheme))} (${esc((DB.scheme(a.scheme) || {}).std || '')})`,
      actions: UI.btn('Entity profile', { icon: 'building', go: `#/${R()}/entity/${encodeURIComponent(e.id)}` }) })
    + (made ? `<div class="card hl" style="padding:14px 18px;margin-bottom:16px"><div class="between" style="margin-bottom:10px"><b>Application saved</b>${UI.btn('', { sm: true, kind: 'subtle', icon: 'x', act: 'ops.dismiss', data: { app: a.id }, tip: 'Dismiss' })}</div><div class="stack-8">${made.map(m => UI.sys(m, a.hist[0].inAt)).join('')}</div></div>` : '')
    + UI.card({ body: stepper(a) })
    + `<div class="grid g-21 mt"><div>${UI.tabs('ops.tab.' + a.id, [['work', 'Stage update'], ['ncs', 'Non-conformities', openN ? openN + ' open' : nN], ['docs', 'Dossier', a.native ? docsOf(a).length : null], ['trail', 'Timeline & audit']], 'work')}
      ${tab === 'ncs' ? ncTab(a) : tab === 'docs' ? docsTab(a) : tab === 'trail' ? trailTab(a) : workTab(a)}</div>
      <div>${rightPanel(a, sc)}</div></div>`;
} });
App.act('ops.dismiss', el => { delete OPS.created[el.dataset.app]; App.render(); });
App.act('ops.pickTo', el => App.set('ops.to.' + el.dataset.app, el.dataset.to));
const getApp = id => App.scope().apps.find(x => x.id === id);

App.act('ops.move', el => {
  const a = getApp(el.dataset.app); if (!a || !canWork(a)) return;
  const nx = ST(a).transitions.filter(t => t[0] === a.stage && t[1] !== RET), to = App.get('ops.to.' + a.id, nx.length === 1 ? nx[0][1] : undefined), ts = to && (to === RET ? { name: 'Applicant' } : stg(a, to)), fs = stg(a, a.stage), tr = to ? trOf(a, to) : {};
  if (!ts || !ST(a).transitions.some(t => t[0] === a.stage && t[1] === to)) { App.toast('Pick an allowed next stage', 'bad'); return; }
  const remarks = String(App.get('ops.rm.' + a.id, '') || '').trim();
  if (to === RET) {
    if (!remarks) { App.toast('List the missing items', 'bad', 'They are sent to the applicant'); return; }
    const x = sla(a), h = cur(a), now = App.nowISO(); (h.holds = h.holds || []).push({ from: TODAY, to: null, reason: remarks, by: ME().name });
    a.hold = { since: TODAY, sinceAt: now, reason: remarks, by: ME().name, stage: a.stage, days: x.days }; syncSla(a); DB.bump();
    App.audit({ module: 'Applications', action: `Returned to applicant for missing items at ${fs.name}`, ref: a.id, old: fs.name, new: 'With applicant · ' + remarks, board: a.board });
    App.sysAudit({ module: 'SLA', action: `Paused SLA clock for ${fs.name} at ${x.days} of ${x.sla} days · time with the applicant is not counted`, ref: a.id, board: a.board });
    App.sysAudit({ module: 'Notifications', action: 'Sent the applicant an e-mail and SMS listing the missing items, with a link to resubmit', ref: a.id, board: a.board });
    App.toast('Returned to the applicant', 'ok', `SLA clock paused at ${x.days} of ${x.sla} days · applicant notified by e-mail and SMS`);
    delete App.ui['ops.to.' + a.id]; delete App.ui['ops.rm.' + a.id]; App.render(); return;
  }
  const miss = checks(a).filter(x => !x.ok); if (miss.length) { App.toast('Complete the mandatory fields first', 'bad', miss.map(x => x.l + (x.why && x.why !== 'Required' ? ' – ' + x.why : '')).join(' · ')); return; }
  const role = DB.approverOf(fs);
  if (role) {
    const hu = role === 'Supervisor' ? null : holderOf(role, a.board), apName = hu ? hu.name : role === 'Supervisor' ? supName(a.board) : role;
    const apr = { id: nextApr(), kind: 'stage', app: a.id, from: a.stage, to, by: ME().name, byUid: ME().id, t: App.nowISO(), remarks, vals: snapshot(a), status: 'Pending', role: role === 'Supervisor' ? '' : role, approver: role === 'Supervisor' ? '' : apName };
    DB.opsApprovals.unshift(apr);
    App.audit({ module: 'Applications', action: `Submitted stage move for approval: ${fs.name} → ${ts.name}`, ref: a.id, old: fs.name, new: 'Pending approval', board: a.board });
    App.sysAudit({ module: 'Workflow', action: role === 'Supervisor' ? `Routed to supervisor ${supName(a.board)} (${fs.name} needs Supervisor approval)` : `Routed to ${role} ${apName} (the structure needs ${role} approval for ${fs.name} → ${ts.name})`, ref: a.id, new: apr.id, board: a.board });
    App.notify(hu ? { users: [hu.id], title: 'Approval needed · ' + a.id, text: `${fs.name} → ${ts.name} · submitted by ${ME().name}`, tone: 'info', go: '#/sv/approvals' } : { roles: ['sv'], title: 'Approval needed · ' + a.id, text: `${fs.name} → ${ts.name} · submitted by ${ME().name}`, tone: 'info', go: '#/sv/approvals' });
    App.toast(`Sent for ${role === 'Supervisor' ? 'supervisor' : role} approval`, 'ok', `${apName} has been notified · the stage changes after approval`);
  } else {
    doMove(a, to, { remarks });
    App.toast(`Moved to ${ts.name}`, 'ok', ts.common === 'Certificate' ? 'Decision approved · certificate can now be issued' : `SLA clock restarted · ${ts.sla} days · next owner notified`);
  }
  delete App.ui['ops.to.' + a.id]; delete App.ui['ops.rm.' + a.id];
  App.render();
});

App.act('ops.resume', el => { const a = getApp(el.dataset.app); if (!a || !a.hold) return; const h = cur(a), o = (h.holds || []).find(x => !x.to), away = o ? DB.days(o.from, TODAY) : 0;
  if (o) o.to = TODAY; const st = stg(a, a.stage); delete a.hold; const x = syncSla(a); DB.bump();
  App.audit({ module: 'Applications', action: 'Applicant resubmitted the missing items', ref: a.id, old: 'With applicant', new: st.name, board: a.board });
  App.sysAudit({ module: 'SLA', action: `Resumed SLA clock for ${st.name} at ${x.days} of ${x.sla} days · ${away} day${away === 1 ? '' : 's'} with the applicant not counted`, ref: a.id, board: a.board });
  App.toast('Clock resumed', 'ok', `${st.name}: ${x.days} of ${x.sla} days used · due ${App.fd(x.due)}`); App.render(); });
/* demo only: let time pass so the SLA clock and the dashboards' red flags can be shown in a live demo */
App.act('ops.ff', el => { const a = getApp(el.dataset.app), d = +el.dataset.d; if (!a || a.status !== 'In progress') return; const was = sla(a).breach;
  const sh = v => v ? DB.add(v, -d) : v;
  a.received = sh(a.received); a.hist.forEach(h => { h.in = sh(h.in); if (h.out) h.out = sh(h.out); if (h.inAt) h.inAt = sh(h.inAt.slice(0, 10)) + h.inAt.slice(10); (h.holds || []).forEach(x => { x.from = sh(x.from); if (x.to) x.to = sh(x.to); }); });
  if (a.hold) a.hold.since = sh(a.hold.since);
  const x = syncSla(a), st = stg(a, a.stage); DB.bump();
  if (x.breach && !was) { App.sysAudit({ module: 'SLA', action: `SLA breached at ${st.name} · ${x.days} of ${x.sla} days · flagged on the dashboards`, ref: a.id, board: a.board });
    const dir = holderOf('Director', a.board), own = holderOf(st.owner, a.board);
    App.notify({ users: [dir, own].filter(Boolean).map(u => u.id), roles: dir || own ? [] : ['sv'], title: 'SLA breached · ' + a.id, text: `${st.name} has run ${x.days} days against an SLA of ${x.sla} days`, tone: 'bad', go: '#/co/app/' + a.id }); }
  App.toast(`${d} days later`, x.breach ? 'bad' : 'info', x.hold ? `Clock paused: still ${x.days} of ${x.sla} days at ${st.name}` : x.breach ? `SLA breached at ${st.name}: ${x.days} of ${x.sla} days · red flag on the dashboards` : `${st.name}: ${x.days} of ${x.sla} days used`); App.render(); });

/* --- dossier upload (Case Officer #7) --- */
function uploadModal(keep, appId, type) {
  if (appId) { OPS.up = { app: appId }; App.ui['up.type'] = type || App.ui['up.type']; delete App.ui['up.file']; }
  const a = getApp(OPS.up.app); if (!a) return;
  const types = docTypes(a); if (!types.includes(App.ui['up.type'])) App.ui['up.type'] = (stg(a, a.stage).fields || []).filter(f => f.type === 'file').map(f => f.label)[0] || types[0];
  const t = App.ui['up.type'], d = docsOf(a).find(x => x.type === t);
  OPS.re = k => uploadModal(k);
  App.modal({ keep, title: 'Upload document', sub: `${esc(a.id)} · application dossier`, size: 'md', body: `<div class="stack-14">
      <label class="field"><span class="lbl">Document type (from the stage checklist)<i class="req">*</i></span><div class="sel-wrap full"><select data-bind="up.type" data-ops-rr>${types.map(x => `<option ${x === t ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>${UI.i('cd')}</div>
        <span class="hint">${d ? `Existing: ${esc(d.versions[d.versions.length - 1].file)} — this upload becomes version ${d.versions.length + 1}` : 'First upload for this document type'}</span></label>
      <div class="field"><span class="lbl">File<i class="req">*</i></span>${fileSlot('up.file', fname(t, a, d ? d.versions.length + 1 : 1), { f: ST(a).stages.flatMap(s => s.fields || []).find(x => x.type === 'file' && x.label === t) })}</div>
      ${UI.kv([['Uploaded by', esc(ME().name)], ['Date', App.fdt(App.nowISO())]], 2)}
      ${UI.sys('After upload the document is indexed for full-text search, subject to each user’s Documents access')}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Upload', { kind: 'primary', icon: 'upload', act: 'ops.uploadSave' }) });
}
App.act('ops.upload', el => uploadModal(false, el.dataset.app, el.dataset.type));
App.act('ops.uploadSave', () => {
  const a = getApp(OPS.up.app), f = App.ui['up.file'], t = App.ui['up.type']; if (!a) return;
  if (!f) { App.toast('Choose a file to upload', 'bad'); return; }
  const v = addDoc(a, t, f.name, f.size); DB.bump();
  App.closeModal(); App.toast(`Uploaded ${t} · v${v.v}`, 'ok', 'Indexed for full-text search · visible only to users whose rule shows Documents'); App.render();
});
App.act('ops.docHist', el => { const a = getApp(el.dataset.app), d = a && docsOf(a).find(x => x.id === el.dataset.id); if (!d) return; OPS.re = null;
  App.modal({ title: esc(d.type), sub: 'Version history · ' + esc(a.id), size: 'md', body: UI.table({ cols: [{ l: 'Version', r: v => `<b>v${v.v}</b>${v.v === d.versions.length ? ' ' + UI.chip('Current', 'ok') : ''}` }, { l: 'File', r: v => `${esc(v.file)}<small>${v.size} KB${v.note ? ' · ' + esc(v.note) : ''}</small>` }, { l: 'Uploaded by', r: v => esc(v.by) }, { l: 'Date', cls: 'nw', r: v => App.fdt(v.t) }], rows: d.versions.slice().reverse() }) }); });

/* file slot (simulated file picker) */
const FSLOT = {};
const fileSlot = (k, sample, { multiple = false, f = null } = {}) => { const v = App.ui[k], files = multiple ? (v || []) : v ? [v] : []; FSLOT[k] = f; sample = sample.replace(/\.[a-z]+$/i, '.' + FK.ext(f));
  return `<div class="co-file ${files.length ? 'on' : ''}">${UI.i(files.length ? 'filetext' : 'upload')}<div class="co-file-t">${files.length ? files.map(f => `<b>${esc(f.name)}</b><small>${f.size} KB</small>`).join('') : `<b>No file chosen</b><small>${esc(FK.fmtText(f))} · up to 25 MB</small>`}</div>
    <label class="btn ghost sm">${UI.i('clip')}<span>${files.length && !multiple ? 'Replace' : 'Choose file'}</span><input type="file" hidden accept="${FK.accept(f)}" data-ops-file="${k}" ${multiple ? 'multiple' : ''}></label>
    <button type="button" class="btn text sm" data-act="ops.sample" data-k="${k}" data-name="${esc(sample)}" ${multiple ? 'data-multi="1"' : ''}>Use sample</button></div>`; };
App.act('ops.sample', el => { const f = { name: el.dataset.name, size: kb(el.dataset.name) }; App.ui[el.dataset.k] = el.dataset.multi ? (App.ui[el.dataset.k] || []).concat(f) : f; reModal(); });
document.addEventListener('change', e => {
  const el = e.target; if (!el || !el.dataset) return;
  if (el.dataset.opsFile !== undefined && el.files && el.files.length) { const fd = FSLOT[el.dataset.opsFile], bad = [...el.files].filter(f => !FK.fmtOk(fd, f.name) || f.size > 25 * 1048576);
    if (bad.length) App.toast(`${bad.map(f => f.name).join(', ')} not accepted`, 'bad', `Allowed here: ${FK.fmtText(fd)} · up to 25 MB`);
    const list = [...el.files].filter(f => !bad.includes(f)).map(f => ({ name: f.name, size: Math.max(1, Math.round(f.size / 1024)) })); el.value = ''; if (!list.length) return; App.ui[el.dataset.opsFile] = el.multiple ? (App.ui[el.dataset.opsFile] || []).concat(list) : list[0]; reModal(); }
  else if (el.dataset.opsRr !== undefined) { if (el.dataset.bind) App.ui[el.dataset.bind] = el.value; reModal(); }
});

/* --- NC register (Case Officer #6) --- */
function ncAddModal(keep, appId) {
  if (appId) { OPS.nc = { app: appId }; ['nc.clause', 'nc.desc'].forEach(k => delete App.ui[k]); App.ui['nc.grade'] = 'Minor'; App.ui['nc.raised'] = TODAY; }
  const a = getApp(OPS.nc.app); if (!a) return; OPS.re = k => ncAddModal(k);
  const std = (DB.scheme(a.scheme) || {}).std || '', clauses = [...new Set(DB.ncs.filter(n => n.scheme === a.scheme).map(n => n.clause))].sort();
  App.modal({ keep, title: 'Add non-conformity', sub: `${esc(a.id)} · ${esc(std)}`, size: 'md', body: `<div class="form-grid">
      ${UI.field({ l: 'NC number', v: `NC-${a.id.slice(4)}-${DB.ncs.filter(n => n.app === a.id).length + 1}`, lock: 'Generated' })}
      ${UI.field({ l: 'Raised on', k: 'nc.raised', type: 'date', req: true })}
      ${UI.field({ l: 'Clause of the standard', k: 'nc.clause', req: true, opts: [['', 'Select clause…']].concat(clauses), cls: 'full' })}
      ${UI.field({ l: 'Grade / category', k: 'nc.grade', req: true, opts: ['Major', 'Minor', 'Observation'] })}
      ${UI.field({ l: 'Status', v: 'Open', lock: true })}
      ${UI.field({ l: 'Finding', k: 'nc.desc', type: 'textarea', rows: 3, req: true, cls: 'full', ph: 'What the assessor found' })}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Save NC', { kind: 'primary', icon: 'check', act: 'ops.ncSave' }) });
}
App.act('ops.ncAdd', el => ncAddModal(false, el.dataset.app));
App.act('ops.ncSave', () => {
  const a = getApp(OPS.nc.app), c = App.ui['nc.clause'], d = String(App.ui['nc.desc'] || '').trim(), r = App.ui['nc.raised'] || TODAY;
  if (!a || !c || !d) { App.toast('Clause and finding are required', 'bad'); return; }
  const no = DB.ncs.filter(n => n.app === a.id).length + 1, n = { id: `NC-${a.id.slice(4)}-${no}`, no, app: a.id, board: a.board, scheme: a.scheme, clause: c, grade: App.ui['nc.grade'] || 'Minor', desc: d, raised: r, closed: null, status: 'Open', state: a.state };
  DB.ncs.push(n); a.ncs = (a.ncs || 0) + 1; DB.bump();
  App.audit({ module: 'Non-conformities', action: `Recorded ${n.grade} NC (${c})`, ref: a.id, new: n.id, board: a.board });
  App.sysAudit({ module: 'Non-conformities', action: `NC ageing started for ${n.id} · NC dashboards updated`, ref: a.id, board: a.board });
  App.closeModal(); App.toast('NC recorded · ' + n.id, 'ok', 'Ageing is calculated and shown on the application and NC dashboards'); App.render();
});
function ncCloseModal(keep, id) {
  if (id) { OPS.ncc = id; delete App.ui['ncc.file']; delete App.ui['ncc.note']; App.ui['ncc.date'] = TODAY; }
  const n = DB.ncs.find(x => x.id === OPS.ncc); if (!n) return; const a = getApp(n.app); OPS.re = k => ncCloseModal(k);
  App.modal({ keep, title: 'Close non-conformity', sub: `${esc(n.id)} · ${esc(n.clause)}`, size: 'md', body: `<div class="stack-14">
      ${UI.callout(gradeTone(n.grade) === 'bad' ? 'bad' : 'warn', `${esc(n.grade)} · raised ${App.fd(n.raised)} · open ${ncAge(n)} days`, esc(n.desc || ''))}
      <div class="form-grid">${UI.field({ l: 'Closure date', k: 'ncc.date', type: 'date', req: true })}${UI.field({ l: 'Status', v: 'Closed', lock: true })}</div>
      <div class="field"><span class="lbl">Closure evidence<i class="req">*</i></span>${fileSlot('ncc.file', `CA_evidence_${n.id.split('-').slice(-1)[0]}_${(entOf(a).name || '').split(' ')[0]}.pdf`)}</div>
      ${UI.field({ l: 'Verification remarks', k: 'ncc.note', type: 'textarea', rows: 2, ph: 'e.g. Corrective action verified against records' })}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Close NC', { kind: 'primary', icon: 'checkc', act: 'ops.ncCloseSave' }) });
}
App.act('ops.ncClose', el => ncCloseModal(false, el.dataset.id));
App.act('ops.ncCloseSave', () => {
  const n = DB.ncs.find(x => x.id === OPS.ncc), f = App.ui['ncc.file'], dt = App.ui['ncc.date'] || TODAY; if (!n) return; const a = getApp(n.app);
  if (!f) { App.toast('Attach the closure evidence', 'bad'); return; }
  if (dt < n.raised) { App.toast('Closure date is before the date raised', 'bad'); return; }
  Object.assign(n, { status: 'Closed', closed: dt, evidence: { file: f.name, by: ME().name, t: App.nowISO() }, closeNote: App.ui['ncc.note'] || '' });
  if (a) addDoc(a, 'NC closure evidence', f.name, f.size);
  DB.bump();
  App.audit({ module: 'Non-conformities', action: 'Closed NC with evidence', ref: n.app, old: n.id + ' Open', new: 'Closed', board: n.board });
  App.sysAudit({ module: 'Non-conformities', action: `NC ageing calculated: ${n.id} closed after ${ncAge(n)} days · ${a ? openNCs(a) : 0} open NCs remain`, ref: n.app, board: n.board });
  App.closeModal(); App.toast(`${n.id} closed after ${ncAge(n)} days`, 'ok', `${a ? openNCs(a) : 0} open NCs left on this application`); App.render();
});

/* ================= Case Officer #3–4 · Create application (native) & duplicate warning ================= */
/* a scheme form built with library fields (Unit name, Address, State, District, PIN, PAN, GSTIN) is the source of the entity details */
const BIND = { name: 'na.nm', addr: 'na.ad', pin: 'na.pin', state: 'na.state', district: 'na.dist', pan: 'na.pan', gstin: 'na.gst' };
const boundOf = first => Object.fromEntries((first.fields || []).filter(f => f.bind && BIND[f.bind]).map(f => [f.bind, f]));
const syncBound = (first, sel) => { const b = boundOf(first); if (!b.name) return false;
  Object.entries(b).forEach(([k, f]) => { const key = 'na.v.' + f.id;
    if (sel) { if (App.ui['na.pf'] !== sel.id) App.ui[key] = sel[k] || ''; }
    else App.ui[BIND[k]] = String(App.ui[key] ?? ''); });
  if (sel) App.ui['na.pf'] = sel.id; else delete App.ui['na.pf']; return true; };
const newEnt = () => ({ name: App.get('na.nm', ''), addr: App.get('na.ad', ''), pin: App.get('na.pin', ''), pan: App.get('na.pan', ''), gstin: App.get('na.gst', ''), cin: App.get('na.cin', ''), hfr: App.get('na.hfr', '') });
const searchEnts = q => { q = q.trim().toLowerCase(); if (q.length < 2) return []; const nq = normId(q);
  return DB.entities.filter(e => e.status !== 'Merged' && (e.name.toLowerCase().includes(q) || e.id.toLowerCase().includes(q) || [e.pan, e.gstin, e.cin, e.udyam, e.hfr].some(v => v && normId(v).includes(nq)))).slice(0, 8); };
App.page('co', 'newapp', { title: 'New Application', ref: '#3–4', render() {
  const sc = App.scope(), mode = App.get('na.mode', 'existing');
  const boards = sc.boards.filter(b => sc.schemes.some(s => DB.scheme(s).board === b && nativeScheme(s)));
  const board = boards.includes(App.get('na.board')) ? App.get('na.board') : boards.includes(ME().board) ? ME().board : boards[0];
  if (!board) return UI.ph({ title: 'New Application' }) + UI.card({ body: UI.empty('lock', 'No Board in your access captures applications natively in DQI', 'Applications of Board-portal schemes are captured in the portal and read into DQI (A-02).') });
  const schemes = sc.schemes.filter(s => DB.scheme(s).board === board);
  let scheme = App.get('na.scheme', ''); if (!nativeScheme(scheme) || !schemes.includes(scheme)) { scheme = schemes.find(nativeScheme); App.ui['na.scheme'] = scheme; }
  const ts = DB.structure(board, scheme), first = ts.stages[0], sel = App.get('na.ent') && mode === 'existing' ? DB.entity(App.get('na.ent')) : null;
  const bound = !!ts.scheme && syncBound(first, sel), fKey = f => 'na.v.' + f.id, fVis = (first.fields || []).filter(f => !ts.scheme || modeOf(f, first) !== 'hide');
  const ne = newEnt(), ms = mode === 'new' ? matches(ne) : [];
  const stateC = App.get('na.state', ''), stO = DB.state(stateC);
  /* entity step */
  let entBody;
  if (mode === 'existing') {
    const res = sel ? [] : searchEnts(App.get('na.q', ''));
    entBody = sel ? `<div class="co-sel">${UI.i('building')}<div><b>${esc(sel.name)}</b><div class="faint" style="font-size:12.5px">${esc(sel.addr)} · PIN ${esc(sel.pin)}</div>
        <div class="row wrap mt-8">${UI.mono(sel.id)} ${sel.boards.map(b => UI.board(b, { sm: true })).join(' ')} <span class="faint" style="font-size:12px">PAN ${App.fv('ids', sel.pan)} · GSTIN ${App.fv('ids', sel.gstin)}${sel.hfr ? ' · HFR ' + App.fv('ids', sel.hfr) : ''}</span></div></div>${UI.btn('Change', { sm: true, kind: 'ghost', act: 'ops.naClear' })}</div>`
      : `${UI.search('na.q', 'Name, Unique Entity ID, PAN, GSTIN, CIN / Udyam or ABDM HFR ID')}
        ${App.get('na.q', '').trim().length >= 2 ? (res.length ? `<div class="co-res">${res.map(e => `<button type="button" class="co-pick" data-act="ops.naPick" data-id="${e.id}"><span><b>${esc(e.name)}</b><small>${esc(e.id)} · ${esc(city(e))} ${esc(e.pin)} · PAN ${App.fv('ids', e.pan)}</small></span>${e.boards.map(b => UI.board(b, { sm: true })).join(' ')}${UI.i('cr')}</button>`).join('')}</div>`
          : `<p class="co-empty-s">No entity found. ${UI.btn('Create a new entity', { kind: 'text', sm: true, act: 'ops.naMode', data: { m: 'new' } })}</p>`) : '<p class="co-empty-s">Type at least 2 characters. The search covers every golden record across Boards.</p>'}`;
  } else {
    entBody = `${bound ? `<div class="co-bound">${UI.i('info')}<span>The new entity is created from the application form below (${esc(Object.values(boundOf(first)).map(f => f.label).join(', '))}). DQI checks it against every golden record as you type.</span></div>` : `<div class="form-grid">
      ${UI.field({ l: 'Entity name', k: 'na.nm', req: true, cls: 'full', attrs: 'data-live', ph: 'Legal / site name' })}
      ${UI.field({ l: 'Address', k: 'na.ad', req: true, cls: 'full', attrs: 'data-live', ph: 'Plot / building, street, area, city' })}
      ${UI.field({ l: 'PIN code', k: 'na.pin', req: true, attrs: 'data-live maxlength="6" inputmode="numeric"' })}
      ${UI.field({ l: 'State', k: 'na.state', req: true, opts: [['', 'Select State…']].concat(DB.states.map(s => [s.code, s.name])), attrs: 'data-live' })}
      ${UI.field({ l: 'District', k: 'na.dist', req: true, opts: [['', stO ? 'Select district…' : 'Pick a State first']].concat(stO ? stO.d.map(d => [d.code, d.name]) : []), attrs: 'data-live' })}
      ${UI.field({ l: 'PAN', k: 'na.pan', attrs: 'data-live maxlength="10"', ph: 'AAAAA9999A' })}
      ${UI.field({ l: 'GSTIN', k: 'na.gst', attrs: 'data-live maxlength="15"' })}
      ${UI.field({ l: 'CIN / Udyam', k: 'na.cin', attrs: 'data-live' })}
      ${UI.field({ l: 'ABDM HFR ID', k: 'na.hfr', attrs: 'data-live' })}</div>`}
      ${ms.length ? `<div class="co-dup"><div class="co-dup-h">${UI.i('alert')}<div><b>Possible duplicate · ${ms.length} existing entit${ms.length > 1 ? 'ies look' : 'y looks'} like this one ${UI.uc(3)}</b><p>System #9 automatic matching: exact PAN / GSTIN / CIN / HFR ID and fuzzy name + address + PIN (Data Steward rules v${DB.matchRules.version}). Select the existing entity, or continue if it is a different site.</p></div></div>
        ${ms.map(m => `<div class="co-m"><span class="co-score ${m.score >= 85 ? 'hi' : ''}">${m.score}</span><div><b>${esc(m.e.name)}</b><small>${esc(m.e.id)} · ${esc(m.e.addr)} · PIN ${esc(m.e.pin)}</small><div class="co-why">${m.e.boards.map(b => UI.board(b, { sm: true })).join('')}${m.why.map(w => UI.tag(w, /exact/.test(w) ? 'bad' : 'warn')).join('')}</div></div>${UI.btn('Use this entity', { sm: true, kind: 'soft', act: 'ops.naPick', data: { id: m.e.id } })}</div>`).join('')}
        <div class="mt" style="margin-top:12px"><label class="chk"><input type="checkbox" data-bind="na.ack" data-live ${App.get('na.ack') ? 'checked' : ''}><span class="chk-b">${UI.i('check')}</span><span>It is a different entity — continue with a new entity. <b>It will be sent to the Data Steward review queue.</b></span></label></div></div>`
      : toks(ne.name).length ? `<div class="mt">${UI.sys('No possible duplicate found · a new golden record (Unique Entity ID) will be created on save')}</div>` : ''}`;
  }
  /* first stage fields */
  const ff = ts.scheme ? fVis.map(f => f.type === 'file' ? `<div class="field full"><span class="lbl">${esc(f.label)}${f.req ? '<i class="req">*</i>' : ''}</span>${fileSlot('na.f.' + f.id, f.label.replace(/[^A-Za-z0-9]+/g, '_') + '.pdf', { f })}</div>` : FK.ctl(f, fKey(f), { attrs: 'data-live', fields: first.fields, keyOf: fKey })).join('') : (first.fields || []).map(f => {
    if (f.type === 'file') return `<div class="field full"><span class="lbl">${esc(f.label)}${f.req ? '<i class="req">*</i>' : ''}</span>${fileSlot('na.f.' + f.id, f.label.replace(/[^A-Za-z0-9]+/g, '_') + '_signed.pdf', { f })}</div>`;
    const base = { l: esc(f.label), k: 'na.v.' + f.id, req: f.req, attrs: 'data-live' };
    if (f.type === 'yesno') return UI.field(Object.assign(base, { opts: [['', 'Select…'], 'Yes', 'No'] }));
    if (f.type === 'dropdown') return UI.field(Object.assign(base, { opts: [['', 'Select…']].concat(f.opts || []) }));
    if (f.type === 'date' || f.type === 'number') return UI.field(Object.assign(base, { type: f.type }));
    return UI.field(Object.assign(base, { type: 'textarea', rows: 2, cls: 'full' }));
  }).join('');
  /* readiness */
  const entOk = mode === 'existing' ? !!sel : !!(ne.name.trim() && ne.addr.trim() && /^\d{6}$/.test(ne.pin) && stateC && App.get('na.dist')) && (!ms.length || !!App.get('na.ack'));
  const fErr = ts.scheme ? FK.errors(fVis.filter(f => f.type !== 'file'), fKey) : [];
  const fieldsOk = !fErr.length && (first.fields || []).filter(f => f.req).every(f => f.type === 'file' ? !!App.ui['na.f.' + f.id] : f.type === 'section' || !!String(App.ui['na.v.' + f.id] || '').trim());
  const ck = [['Entity', entOk, mode === 'new' && ms.length && !App.get('na.ack') ? 'Resolve the duplicate warning' : bound && mode === 'new' && !entOk ? 'Comes from the unit details in the form' : ''], ['Board and scheme', !!scheme], ['Scope applied for', !!String(App.get('na.scope', '')).trim()], [ts.scheme ? 'Application form' : `First-stage fields & documents`, fieldsOk, fErr.length ? `${fErr.length} item${fErr.length > 1 ? 's' : ''} to fix · ${fErr.map(x => x.f.label).join(', ')}` : '']];
  const ready = ck.every(c => c[1]);
  const portal = (DB.board(board) || {}).portal || 'the Board portal';
  return UI.ph({ title: 'New Application', eyebrow: `<span class="co-eb">Native capture in DQI ${UI.uc(2)}</span>`, sub: 'Record an application for a Board or scheme that is captured natively in DQI (A-02, A-03). Applications of portal schemes are read from the portal.' })
    + `<div class="grid g-21"><div class="stack-14">
      ${UI.card({ title: '1 · Entity', icon: 'building', sub: 'Search golden records, or create a new entity', actions: UI.seg('na.mode', [['existing', 'Existing entity'], ['new', 'New entity']], 'existing'), body: entBody })}
      ${UI.card({ title: '2 · Board and scheme', icon: 'layers', body: `<div class="form-grid">
        ${UI.field({ l: 'Board / division', k: 'na.board', v: board, req: true, opts: boards.map(b => [b, b + ' · ' + (DB.board(b) || {}).full]), attrs: 'data-live' })}
        <label class="field"><span class="lbl">Scheme<i class="req">*</i></span><div class="sel-wrap full"><select data-bind="na.scheme" data-live>${schemes.map(s => `<option value="${s}" ${s === scheme ? 'selected' : ''} ${nativeScheme(s) ? '' : 'disabled'}>${esc(schName(s))}${nativeScheme(s) ? '' : ' — captured in Board portal'}</option>`).join('')}</select>${UI.i('cd')}</div><span class="hint">${esc((DB.scheme(scheme) || {}).std || '')}</span></label></div>
        <p class="faint mt-8" style="font-size:12px">${UI.i('info')} Other ${esc(board)} schemes are captured in ${esc(portal)} and read into DQI read-only (A-02).</p>` })}
      ${UI.card({ title: '3 · Scope applied for', icon: 'list', body: UI.field({ l: 'Scope', k: 'na.scope', type: 'textarea', rows: 3, req: true, attrs: 'data-live', ph: 'e.g. Clinical biochemistry, haematology and immunoassay' }) })}
      ${UI.card({ title: ts.scheme ? `4 · Application form · ${esc(schName(scheme))}` : `4 · First stage · ${esc(first.name)}`, icon: 'route', sub: ts.scheme ? `Built by the QCI administrator in ${esc(ts.id)} v${ts.version} · formats are checked as you type` : `Fields and documents set for the first stage of ${esc(ts.id)} v${ts.version}`, body: ff ? `<div class="form-grid">${ff}</div>` : '<p class="co-empty-s">No fields are set for the first stage.</p>' })}
    </div><div><div class="co-sticky stack-14">
      ${UI.card({ title: 'On save', icon: 'zap', body: `<div class="stack-8">
        ${UI.kv([['Unique Application ID', `<span class="mono">${esc(peekAppId(board))}</span>`], ['Tracking structure', `${esc(ts.id)} v${ts.version} · published ${App.fd(ts.published)}`], ['First stage', `${esc(first.name)} · SLA ${first.sla} d`], ['SLA due', App.fd(DB.add(TODAY, first.sla))]], 1)}
        <div class="sec-t mt">Checklist</div><ul class="co-chk">${ck.map(([l, ok, why]) => `<li class="${ok ? 'ok' : 'no'}">${UI.i(ok ? 'checkc' : 'alert')}<span>${esc(l)}${why ? `<small>${esc(why)}</small>` : ''}</span></li>`).join('')}</ul>
        <div class="mt">${UI.sys('Generates the Unique Application ID (never reused) and places the application in the first stage (System #8)')}</div></div>`,
        foot: UI.btn('Reset', { kind: 'ghost', act: 'ops.naReset' }) + UI.btn('Save application', { kind: 'primary', icon: 'check', act: 'ops.naSave', disabled: !ready }) })}
    </div></div></div>`;
} });
App.act('ops.naPick', el => { App.ui['na.ent'] = el.dataset.id; App.ui['na.mode'] = 'existing'; const e = DB.entity(el.dataset.id);
  App.audit({ module: 'Applications', action: 'Selected existing entity at capture', ref: el.dataset.id, new: e ? e.name : '' }); App.render(); });
App.act('ops.naClear', () => { delete App.ui['na.ent']; App.render(); });
App.act('ops.naMode', el => App.set('na.mode', el.dataset.m));
App.act('ops.naReset', () => { Object.keys(App.ui).filter(k => k.startsWith('na.')).forEach(k => delete App.ui[k]); App.render(); });
App.act('ops.naSave', () => {
  const sc = App.scope(), me = ME(), mode = App.get('na.mode', 'existing'), board = App.get('na.board') || (sc.boards.includes(me.board) ? me.board : sc.boards[0]), scheme = App.get('na.scheme');
  const ts = DB.structure(board, scheme), first = ts.stages[0], scope = String(App.get('na.scope', '')).trim();
  if (!scheme || !nativeScheme(scheme) || !scope) { App.toast('Complete the checklist first', 'bad'); return; }
  if (ts.scheme) { syncBound(first, mode === 'existing' ? DB.entity(App.get('na.ent')) : null); const er = FK.errors((first.fields || []).filter(f => f.type !== 'file'), f => 'na.v.' + f.id); if (er.length) { App.toast('Fix the application form first', 'bad', er.map(x => x.f.label + ' – ' + x.err).join(' · ')); return; } }
  const now = App.nowISO(), lines = [];
  let e, mq = null;
  if (mode === 'existing') { e = DB.entity(App.get('na.ent')); if (!e) { App.toast('Select an entity', 'bad'); return; } }
  else {
    const x = newEnt(), ms = matches(x), dist = DB.district(App.get('na.dist')), stC = App.get('na.state');
    if (!x.name.trim() || !x.addr.trim() || !/^\d{6}$/.test(x.pin) || !dist) { App.toast('Entity name, address, PIN, State and district are required', 'bad'); return; }
    if (ms.length && !App.get('na.ack')) { App.toast('Select the existing entity or confirm it is a different entity', 'bad'); return; }
    const orgId = 'QO-' + String(Math.max(...DB.orgs.map(o => +(o.id.match(/\d+$/) || [0])[0])) + 3).padStart(6, '0');
    DB.orgs.push({ id: orgId, name: x.name.trim(), pan: normId(x.pan), cin: normId(x.cin).startsWith('UDYAM') ? '' : normId(x.cin), gstin: normId(x.gstin) });
    const SEC = { NABL: '7120', NABH: '86', NABCB: 'M', NABET: '85', NBQP: '85', NDIE: 'C', PADD: 'O' }, TYP = { NABL: 'Laboratory', NABH: 'Healthcare organisation', NABCB: 'Conformity assessment body', NABET: 'Organisation', NBQP: 'Training provider', NDIE: 'MSME enterprise', PADD: 'Public office' };
    e = { id: takeEntId(), org: orgId, name: x.name.trim(), type: ts.scheme ? schName(scheme).replace(/^Certified\s+/i, '').replace(/s$/, '') : TYP[board] || 'Organisation', board, boards: [board], addr: x.addr.trim(), pin: x.pin, district: dist.code, state: stC, sector: SEC[board] || '', pan: normId(x.pan), gstin: normId(x.gstin),
      cin: normId(x.cin).startsWith('UDYAM') ? '' : normId(x.cin), udyam: normId(x.cin).startsWith('UDYAM') ? normId(x.cin) : '', hfr: normId(x.hfr), src: {}, crm: '', qsetu: '', lat: dist.lat + (hash(x.name) % 100 - 50) / 400, lng: dist.lng + (hash(x.addr) % 100 - 50) / 400,
      contact: { name: '', email: '', mobile: '' }, status: 'Active', created: TODAY, history: [{ t: now, what: 'Created at native application capture', by: me.name }] };
    DB.entities.push(e);
    lines.push(`Unique Entity ID <b>${esc(e.id)}</b> generated for the new entity (System #8)`);
    if (ms.length) {
      const best = ms[0], id = 'MQ-2026-' + String(Math.max(...DB.matchQueue.map(m => +m.id.slice(-4) || 0)) + 1).padStart(4, '0');
      mq = { id, score: best.score, status: 'Pending review', created: now, reason: `Created at capture despite a warning · ${best.why.join(' · ')}`, a: side(best.e, best.e.board), b: side(e, board, 'DQI native capture'), suggested: best.score >= DB.matchRules.auto ? 'merge' : 'review',
        attrs: { name: +best.sim.name.toFixed(2), addr: +best.sim.addr.toFixed(2), pin: best.sim.pin, pan: best.exact.includes('PAN') ? 1 : 0, gstin: best.exact.includes('GSTIN') ? 1 : 0, cin: best.exact.includes('CIN / Udyam') ? 1 : 0, hfr: best.exact.includes('HFR ID') ? 1 : 0 }, origin: 'Native capture', by: me.name };
      DB.matchQueue.unshift(mq);
      App.sysAudit({ module: 'Master data', action: `Sent possible duplicate to steward review (score ${best.score})`, ref: id, old: best.e.id, new: e.id });
      App.notify({ roles: ['ds'], title: 'Possible duplicate created at capture', text: `${e.name} · looks like ${best.e.id} (${best.e.boards.join(', ')}) · score ${best.score}`, tone: 'warn', go: '#/ds/match/' + id });
      lines.push(`Possible duplicate of <b>${esc(best.e.id)}</b> (${best.e.boards.join(', ')}) sent to the Data Steward review queue as <b>${id}</b> · Farhan Qureshi notified (System #9)`);
    } else { App.sysAudit({ module: 'Master data', action: 'No match found · new golden record created', ref: e.id }); lines.push('No match against existing golden records · new golden record created (System #9)'); }
  }
  const id = takeAppId(board), due = DB.add(TODAY, first.sla);
  const a = { id, board, scheme, entity: e.id, state: e.state, district: e.district, sector: e.sector, native: true, srcId: '', received: TODAY, officer: me.name, assessor: '', fee: 0, scope, renewal: false, kind: 'Initial',
    hist: [{ stage: first.id, in: TODAY, inAt: now, out: null, by: me.name }], stage: first.id, status: 'In progress', decided: null, common: first.common, days: 0, sla: first.sla, breach: false, due, tat: null, ncs: 0, tsId: ts.id, tsv: ts.version };
  DB.apps.push(a);
  if (!e.boards.includes(board)) e.boards.push(board);
  DB.opsDocs[id] = [];
  (first.fields || []).forEach(f => { if (f.type === 'file') { const fl = App.ui['na.f.' + f.id]; if (fl) DB.opsDocs[id].push({ id: DB.uid('doc'), type: f.label, stage: first.id, versions: [{ v: 1, file: fl.name, size: fl.size, by: me.name, t: now }] }); }
    else if (App.ui['na.v.' + f.id] != null) App.ui[VK(a, f)] = App.ui['na.v.' + f.id]; });
  DB.bump();
  App.audit({ module: 'Applications', action: 'Created native application', ref: id, new: `${e.name} · ${schName(scheme)}`, board });
  App.sysAudit({ module: 'Applications', action: `Generated Unique Application ID · placed in ${first.name} (${ts.id} v${ts.version}) · SLA ${first.sla} d`, ref: id, new: first.name, board });
  if (DB.opsDocs[id].length) App.sysAudit({ module: 'Documents', action: `Indexed ${DB.opsDocs[id].length} document${DB.opsDocs[id].length > 1 ? 's' : ''} for full-text search`, ref: id, board });
  OPS.created[id] = [`Unique Application ID <b>${esc(id)}</b> generated — it is never reused or changed (System #8)`, `Placed in the first stage <b>${esc(first.name)}</b> of the published ${esc(ts.scheme ? ts.id : board + ' tracking structure')} v${ts.version} · SLA ${first.sla} days, due ${App.fd(due)}`].concat(lines);
  Object.keys(App.ui).filter(k => k.startsWith('na.')).forEach(k => delete App.ui[k]);
  App.toast('Application created · ' + id, 'ok', mq ? 'Possible duplicate sent to the Data Steward' : 'Placed in ' + first.name);
  App.go('#/co/app/' + encodeURIComponent(id));
});

/* ================= Case Officer #8–9 · Certificates ================= */
const certDoc = (c, { mini = false } = {}) => {
  const e = DB.entity(c.entity) || {}, b = DB.board(c.board) || {}, s = DB.scheme(c.scheme) || {}; const own = !!DB.schemeStructure(c.scheme);
  const wm = ['Suspended', 'Withdrawn', 'Expired'].includes(c.status) ? `<div class="co-wm"><span>${esc(c.status.toUpperCase())}</span></div>` : '';
  return `<div class="co-cert ${mini ? 'co-mini-cert' : ''}">${wm}
    <div class="co-cert-h"><div class="row">${UI.logo(36)}<div><b>QUALITY COUNCIL OF INDIA</b><small>${esc(b.full || c.board)}</small></div></div><div style="text-align:right"><b class="mono">${esc(c.no)}</b><small>Issued in DQI · digitally signed</small></div></div>
    <h2>${own ? 'Certificate of Conformity' : 'Certificate of Accreditation'}</h2><p class="co-c-sub">${esc(s.name || '')} · ${esc(s.std || '')}</p>
    <p class="co-c-body">This is to certify that</p><p class="co-c-ent">${esc(e.name || c.entity)}</p><p class="co-c-addr">${esc(e.addr || '')}${e.pin ? ' – ' + esc(e.pin) : ''}</p>
    <p class="co-c-body">has been assessed and ${own ? 'certified' : 'accredited'} in accordance with ${esc(s.std || 'the applicable standard')} for the scope: <b>${esc(c.scope || '')}</b></p>
    <div class="co-c-grid"><div><span>Certificate number</span><b class="mono">${esc(c.no)}</b></div><div><span>Valid from</span><b>${App.fd(c.from)}</b></div><div><span>Valid to</span><b>${App.fd(c.to)}</b></div>
      <div><span>Unique Entity ID</span><b class="mono">${esc(c.entity)}</b></div><div><span>Application</span><b class="mono">${esc(c.app || '—')}</b></div><div><span>Status</span><b>${esc(c.status)}</b></div></div>
    <div class="co-c-foot"><div class="co-c-sig"><span class="co-sigmark">${UI.i('shield')}Digitally signed</span><br>${esc((c.signed || {}).by || 'Director, ' + c.board)}<br>${c.signed ? `${App.fdt(c.signed.t)} IST · SHA-256 ${esc(c.signed.sha.slice(0, 16))}…` : ''}</div>
      <div class="co-c-qr">${qrSVG(c.no, mini ? 84 : 104)}Scan to verify<br><span class="mono">${esc(verifyText(c.no))}</span></div></div></div>`;
};
const certViewModal = (no, sys = []) => { const c = DB.cert(no); if (!c) return; OPS.re = null;
  App.modal({ title: 'Certificate ' + esc(c.no), sub: `${esc((DB.entity(c.entity) || {}).name || '')} · ${UI.chip(c.status)}`, size: 'lg', body: (sys.length ? `<div class="stack-8" style="margin-bottom:14px">${sys.map(s => UI.sys(s, App.nowISO())).join('')}</div>` : '') + certDoc(c),
    foot: UI.btn('Open verification page', { icon: 'ext', go: verifyHash(c.no) }) + UI.btn('Download PDF', { kind: 'primary', icon: 'download', act: 'ops.print', data: { no: c.no } }) }); };
App.act('ops.certView', el => certViewModal(el.dataset.no));
App.act('ops.print', el => { App.audit({ module: 'Certificates', action: 'Downloaded certificate (PDF)', ref: el.dataset.no }); document.body.classList.add('co-print'); setTimeout(() => { try { window.print(); } catch (e) { } setTimeout(() => document.body.classList.remove('co-print'), 400); }, 60); });

const readyToIssue = sc => sc.apps.filter(a => a.native && a.status === 'Approved' && !a.cert && !DB.certs.some(c => c.app === a.id));
const nextCertNo = a => { const px = `${a.board}/${a.scheme.split('-')[1]}-`; let n = 5000 + (hash(a.id) % 400); while (DB.certs.some(c => c.no === px + n)) n++; return px + n; };
function issueModal(keep, appId) {
  if (appId) { const a0 = getApp(appId); OPS.iss = { app: appId, no: nextCertNo(a0) }; const yrs = a0.board === 'NABH' || a0.board === 'NDIE' ? 3 : 2; App.ui['ci.scope'] = a0.scope; App.ui['ci.from'] = TODAY; App.ui['ci.to'] = DB.add(TODAY, yrs * 365 - 1); }
  const a = getApp(OPS.iss.app); if (!a) return; OPS.re = k => issueModal(k); const e = entOf(a);
  const pre = { no: OPS.iss.no, app: a.id, entity: e.id, board: a.board, scheme: a.scheme, scope: App.ui['ci.scope'], from: App.ui['ci.from'], to: App.ui['ci.to'], status: 'Active' };
  App.modal({ keep, title: 'Issue digitally verifiable certificate', sub: `${esc(a.id)} · decision Approved on ${App.fd(a.decided)}`, size: 'xl', body: `<div class="grid g2" style="gap:22px;align-items:start"><div class="stack-14"><div class="form-grid">
      ${UI.field({ l: 'Certificate number', v: pre.no, lock: 'Generated', cls: 'full' })}
      ${UI.field({ l: 'Entity', v: e.name + ' · ' + e.id, lock: true, cls: 'full' })}
      ${UI.field({ l: 'Board', v: a.board, lock: true })}${UI.field({ l: 'Scheme', v: schName(a.scheme), lock: true })}
      ${UI.field({ l: 'Scope (as granted)', k: 'ci.scope', type: 'textarea', rows: 2, req: true, cls: 'full' })}
      ${UI.field({ l: 'Valid from', k: 'ci.from', type: 'date', req: true })}${UI.field({ l: 'Valid to', k: 'ci.to', type: 'date', req: true })}</div>
      ${UI.callout('info', 'On issue', 'The system signs the certificate with QCI’s digital signature, generates the QR code linking to the public verification page, makes it downloadable as PDF and publishes its status (System #18).')}</div>
      <div><div class="sec-t">Preview</div>${certDoc(pre, { mini: true })}</div></div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Issue & sign', { kind: 'primary', icon: 'shield', act: 'ops.issueSave' }) });
}
App.act('ops.issue', el => issueModal(false, el.dataset.app));
App.act('ops.issueSave', () => {
  const a = getApp(OPS.iss.app); if (!a) return;
  const scope = String(App.ui['ci.scope'] || '').trim(), from = App.ui['ci.from'], to = App.ui['ci.to'];
  if (!scope || !from || !to || to <= from) { App.toast('Scope and a valid period are required', 'bad'); return; }
  const now = App.nowISO(), no = OPS.iss.no;
  const c = { no, app: a.id, entity: a.entity, board: a.board, scheme: a.scheme, scope, from, to, status: 'Active', issuedIn: 'DQI', state: a.state, district: a.district,
    signed: { by: `Director, ${a.board} · QCI Class 3 DSC`, t: now, sha: hex(no + scope + from + to) }, qr: verifyHash(no), issuedBy: ME().name, history: [{ t: now, what: 'Issued and digitally signed', by: ME().name }] };
  DB.certs.unshift(c); a.cert = no; DB.bump();
  App.audit({ module: 'Certificates', action: 'Issued certificate', ref: no, new: 'Active', board: a.board });
  App.sysAudit({ module: 'Certificates', action: `Signed certificate digitally (SHA-256 ${c.signed.sha.slice(0, 12)}…) and generated QR`, ref: no, board: a.board });
  App.sysAudit({ module: 'Certificates', action: 'Published status “Active” on the public verification page', ref: no, board: a.board });
  App.sysAudit({ module: 'Certificates', action: `Certificate ${no} issued`, ref: a.id, board: a.board });
  App.toast('Certificate issued & signed · ' + no, 'ok', 'Published on the public verification page');
  App.render();
  certViewModal(no, [`Signed with QCI’s digital signature · SHA-256 ${c.signed.sha.slice(0, 16)}… (System #18)`, `QR code generated · links to ${verifyText(no)}`, 'Status “Active” published on the public verification page · PDF ready to download']);
});
function statusModal(keep, no) {
  if (no) { OPS.cs = no; delete App.ui['cs.to']; delete App.ui['cs.reason']; }
  const c = DB.cert(OPS.cs); if (!c) return; OPS.re = k => statusModal(k);
  const opts = c.status === 'Active' ? [['Suspended', 'Suspend', 'Temporarily suspended; can be restored', 'ban'], ['Withdrawn', 'Withdraw', 'Accreditation withdrawn permanently', 'x']] : c.status === 'Suspended' ? [['Restored', 'Restore', 'Back to Active after verification', 'refresh'], ['Withdrawn', 'Withdraw', 'Accreditation withdrawn permanently', 'x']] : [];
  const to = App.get('cs.to', '');
  App.modal({ keep, title: 'Change certificate status', sub: `${esc(c.no)} · ${esc((DB.entity(c.entity) || {}).name || '')} · now ${esc(c.status)}`, size: 'md', body: opts.length ? `<div class="stack-14">
      <div class="radio-cards g2 grid">${opts.map(([v, l, s, ic]) => `<button type="button" class="rc ${to === v ? 'on' : ''} ${to === v && v !== 'Restored' ? 'bad' : ''}" data-act="ops.csPick" data-v="${v}">${UI.i(ic)}<span><b>${l}</b><small>${s}</small></span></button>`).join('')}</div>
      ${UI.field({ l: 'Reason', k: 'cs.reason', type: 'textarea', rows: 3, req: true, ph: 'e.g. Complaint CAG-2026-0312 upheld; surveillance found…' })}
      ${UI.callout('info', `Requires approval by ${esc(supName(c.board))}`, 'After approval the public verification page and the suspension / withdrawal counts on dashboards update at once.')}</div>` : UI.empty('lock', `A ${esc(c.status.toLowerCase())} certificate cannot change status`, ''),
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + (opts.length ? UI.btn('Submit for approval', { kind: 'primary', icon: 'send', act: 'ops.csSave' }) : '') });
}
App.act('ops.certStatus', el => statusModal(false, el.dataset.no));
App.act('ops.csPick', el => { App.ui['cs.to'] = el.dataset.v; reModal(); });
App.act('ops.csSave', () => {
  const c = DB.cert(OPS.cs), to = App.ui['cs.to'], reason = String(App.ui['cs.reason'] || '').trim(); if (!c) return;
  if (!to || !reason) { App.toast('Choose the new status and give a reason', 'bad'); return; }
  const apr = { id: nextApr(), kind: 'cert', cert: c.no, app: c.app, from: c.status, to, by: ME().name, byUid: ME().id, t: App.nowISO(), reason, status: 'Pending' };
  DB.opsApprovals.unshift(apr);
  App.audit({ module: 'Certificates', action: `Requested status change: ${c.status} → ${to}`, ref: c.no, old: c.status, new: 'Pending approval', board: c.board });
  App.notify({ roles: ['sv'], title: 'Approval needed · certificate ' + c.no, text: `${c.status} → ${to} · requested by ${ME().name}`, tone: 'warn', go: '#/sv/approvals' });
  App.closeModal(); App.toast('Sent for supervisor approval', 'ok', `${supName(c.board)} notified · the status changes after approval`); App.render();
});
const certPending = c => DB.opsApprovals.find(x => x.kind === 'cert' && x.cert === c.no && x.status === 'Pending');

App.page('co', 'certs', { title: 'Certificates', ref: '#8–9', render() {
  const sc = App.scope(), ready = readyToIssue(sc), srcF = App.get('ce.src', 'dqi'), q = String(App.get('ce.q', '')).toLowerCase().trim(), stF = App.get('ce.st', ''), n = +App.get('ce.n', 40);
  const dqi = sc.certs.filter(c => c.issuedIn === 'DQI');
  let rows = (srcF === 'dqi' ? dqi : sc.certs).filter(c => (!stF || c.status === stF) && (!q || c.no.toLowerCase().includes(q) || ((DB.entity(c.entity) || {}).name || '').toLowerCase().includes(q)));
  rows = rows.slice().sort((x, y) => (certPending(y) ? 1 : 0) - (certPending(x) ? 1 : 0) || (x.from < y.from ? 1 : -1));
  const susp = sc.certs.filter(c => c.status === 'Suspended' || c.status === 'Withdrawn').length, pend = DB.opsApprovals.filter(x => x.kind === 'cert' && x.status === 'Pending' && sc.certs.some(c => c.no === x.cert)).length;
  const cols = [
    { l: 'Certificate no.', r: c => `<span class="mono">${esc(c.no)}</span><small>${c.app ? esc(c.app) : 'Migrated record'}</small>` },
    { l: 'Entity', r: c => { const e = DB.entity(c.entity) || {}; return `${UI.entLink(c.entity, App.fv('entity', e.name || c.entity))}<small>${esc(city(e))}</small>`; } },
    { l: 'Scheme & scope', r: c => `${esc(schName(c.scheme))}<small>${App.fv('scope', c.scope)}</small>` },
    { l: 'Valid', cls: 'nw', r: c => `${App.fd(c.from)}<small>to ${App.fd(c.to)}</small>` },
    { l: 'Status', r: c => { const p = certPending(c); return UI.chip(c.status) + (p ? `<small>${UI.tag('Pending: ' + p.to, 'warn', 'clock')}</small>` : ''); } },
    { l: 'Issued in', r: c => c.issuedIn === 'DQI' ? UI.tag('DQI · signed', 'ok', 'shield') : UI.lock(c.issuedIn) },
    { l: '', al: 'r', r: c => `<span class="row" style="justify-content:flex-end;gap:6px">${c.issuedIn === 'DQI' ? UI.btn('View', { sm: true, kind: 'subtle', icon: 'qr', act: 'ops.certView', data: { no: c.no } }) : ''}${c.issuedIn === 'DQI' && !certPending(c) && ['Active', 'Suspended'].includes(c.status) ? UI.btn('Change status', { sm: true, kind: 'ghost', act: 'ops.certStatus', data: { no: c.no } }) : ''}</span>` }
  ];
  return UI.ph({ title: 'Certificates', sub: 'Issue digitally verifiable certificates for native decisions and manage their status. Certificates issued by Board portals are shown read-only (A-19).' })
    + `<div class="kpis">${UI.kpi({ label: 'Ready to issue', value: ready.length, icon: 'qr', tone: ready.length ? 'warn' : 'ok', sub: 'Decision Approved, no certificate yet' })}
      ${UI.kpi({ label: 'Issued in DQI', value: dqi.length, icon: 'shield', tone: 'info', sub: `${dqi.filter(c => c.status === 'Active').length} active · QR-verifiable` })}
      ${UI.kpi({ label: 'Suspended / withdrawn', value: susp, icon: 'ban', tone: susp ? 'bad' : 'ok', sub: 'All ' + sc.boards.join(', ') + ' certificates' })}
      ${UI.kpi({ label: 'Status changes pending', value: pend, icon: 'clock', tone: pend ? 'warn' : 'ok', sub: 'Awaiting supervisor approval' })}</div>`
    + (ready.length ? UI.card({ title: 'Decisions approved · ready to issue', icon: 'checkc', cls: 'mb', flush: true, body: UI.table({ cols: [
        { l: 'Application', r: a => UI.appLink(a.id) }, { l: 'Entity', r: entCell }, { l: 'Scheme & scope', r: a => `${esc(schName(a.scheme))}<small>${App.fv('scope', a.scope)}</small>` }, { l: 'Decided', cls: 'nw', r: a => App.fd(a.decided) },
        { l: '', al: 'r', r: a => UI.btn('Issue certificate', { sm: true, kind: 'primary', icon: 'qr', act: 'ops.issue', data: { app: a.id } }) }], rows: ready }) }) : '')
    + UI.card({ flush: true, body: `<div style="padding:6px 20px 4px">${UI.toolbar(`${UI.search('ce.q', 'Certificate no. or entity')}${UI.select('ce.st', [['', 'Any status'], 'Active', 'Suspended', 'Withdrawn', 'Expired'])}`, UI.seg('ce.src', [['dqi', 'Issued in DQI', dqi.length], ['all', 'All certificates', sc.certs.length]], 'dqi'))}</div>
      ${UI.table({ cols, rows, empty: 'No certificates match' })}` });
} });
App.badge('co', 'certs', () => App.user() ? readyToIssue(App.scope()).length : 0);

/* ================= Case Officer #10 · Complaints, appeals & grievances ================= */
const Q_RENDER = {};
const cmResults = () => { const sc = App.scope(), q = String(App.ui['cm.q'] || '').toLowerCase().trim(); if (q.length < 2) return '<p class="co-empty-s">Type at least 2 characters of the entity name or ID.</p>';
  const ids = new Set(sc.apps.map(a => a.entity)), res = sc.entities.filter(e => ids.has(e.id) && (e.name.toLowerCase().includes(q) || e.id.toLowerCase().includes(q))).slice(0, 6);
  return res.length ? res.map(e => `<button type="button" class="co-pick" data-act="ops.cmPick" data-id="${e.id}"><span><b>${esc(e.name)}</b><small>${esc(e.id)} · ${esc(city(e))}</small></span>${UI.i('cr')}</button>`).join('') : '<p class="co-empty-s">No entity in your access matches.</p>'; };
Q_RENDER.cm = cmResults;
document.addEventListener('input', e => { const el = e.target; if (!el || !el.dataset || el.dataset.opsQ === undefined) return; App.ui[el.dataset.bind] = el.value; const box = document.getElementById('co-q-' + el.dataset.opsQ); if (box && Q_RENDER[el.dataset.opsQ]) box.innerHTML = Q_RENDER[el.dataset.opsQ](); });
function cmModal(keep, pre) {
  if (pre) { ['cm.q', 'cm.ent', 'cm.app', 'cm.desc', 'cm.att'].forEach(k => delete App.ui[k]); Object.assign(App.ui, { 'cm.type': 'Complaint', 'cm.from': 'Customer of accredited body', 'cm.date': TODAY, 'cm.off': ME().name, 'cm.status': 'Open' }, pre.app ? { 'cm.app': pre.app, 'cm.ent': (getApp(pre.app) || {}).entity } : {}); }
  OPS.re = k => cmModal(k);
  const sc = App.scope(), e = App.ui['cm.ent'] ? DB.entity(App.ui['cm.ent']) : null, apps = e ? sc.apps.filter(a => a.entity === e.id) : [];
  if (e && !apps.some(a => a.id === App.ui['cm.app'])) App.ui['cm.app'] = apps[0] ? apps[0].id : '';
  App.modal({ keep, title: 'Record complaint, appeal or grievance', sub: 'Linked to the entity and application profiles', size: 'lg', body: `<div class="form-grid">
      <div class="field full"><span class="lbl">Type<i class="req">*</i></span>${['Complaint', 'Appeal', 'Grievance'].map(t => UI.btn(t, { sm: true, kind: App.ui['cm.type'] === t ? 'soft' : 'ghost', act: 'ops.cmType', data: { t } })).join(' ')}</div>
      <div class="field full"><span class="lbl">Linked entity<i class="req">*</i></span>${e ? `<div class="co-sel">${UI.i('building')}<div><b>${esc(e.name)}</b><div class="faint" style="font-size:12px">${esc(e.id)} · ${esc(city(e))}</div></div>${UI.btn('Change', { sm: true, kind: 'ghost', act: 'ops.cmClear' })}</div>`
        : `<label class="search">${UI.i('search')}<input type="search" style="width:100%" placeholder="Search entity name or Unique Entity ID" data-bind="cm.q" data-ops-q="cm" value="${esc(App.ui['cm.q'] || '')}"></label><div id="co-q-cm" class="co-res" style="margin-top:4px">${cmResults()}</div>`}</div>
      ${e ? `<label class="field full"><span class="lbl">Linked application<i class="req">*</i></span><div class="sel-wrap full"><select data-bind="cm.app">${apps.map(a => `<option value="${a.id}" ${a.id === App.ui['cm.app'] ? 'selected' : ''}>${esc(a.id)} · ${esc(schName(a.scheme))} · ${esc(a.status)}</option>`).join('')}</select>${UI.i('cd')}</div></label>` : ''}
      ${UI.field({ l: 'Received from', k: 'cm.from', req: true, opts: ['Customer of accredited body', 'Applicant', 'Patient / attendant', 'Industry association', 'Regulator', 'Anonymous'] })}
      ${UI.field({ l: 'Received on', k: 'cm.date', type: 'date', req: true })}
      ${UI.field({ l: 'Description', k: 'cm.desc', type: 'textarea', rows: 3, req: true, cls: 'full', ph: 'What is the complaint, appeal or grievance about?' })}
      <div class="field full"><span class="lbl">Attachments</span>${fileSlot('cm.att', 'Complaint_letter_scan.pdf', { multiple: true })}</div>
      ${UI.field({ l: 'Assigned officer', k: 'cm.off', req: true, opts: teamOf(sc) })}
      ${UI.field({ l: 'Status', k: 'cm.status', req: true, opts: ['Open', 'Under investigation', 'Closed'] })}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Save', { kind: 'primary', icon: 'check', act: 'ops.cmSave' }) });
}
App.act('ops.cmNew', el => cmModal(false, { app: el.dataset.app || null }));
App.act('ops.cmType', el => { App.ui['cm.type'] = el.dataset.t; reModal(); });
App.act('ops.cmPick', el => { App.ui['cm.ent'] = el.dataset.id; reModal(); });
App.act('ops.cmClear', () => { delete App.ui['cm.ent']; delete App.ui['cm.app']; reModal(); });
App.act('ops.cmSave', () => {
  const g = k => App.ui[k], e = g('cm.ent') ? DB.entity(g('cm.ent')) : null, a = g('cm.app') ? getApp(g('cm.app')) : null, desc = String(g('cm.desc') || '').trim();
  if (!e || !a || !desc || !g('cm.date')) { App.toast('Entity, application, date and description are required', 'bad'); return; }
  const id = 'CAG-2026-' + String(Math.max(0, ...DB.complaints.map(c => +c.id.slice(-4) || 0)) + 1).padStart(4, '0');
  const c = { id, type: g('cm.type') || 'Complaint', board: a.board, entity: e.id, app: a.id, from: g('cm.from'), received: g('cm.date'), status: g('cm.status') || 'Open', officer: g('cm.off') || ME().name, state: e.state, desc, attachments: (g('cm.att') || []).map(f => f.name), by: ME().name, t: App.nowISO() };
  DB.complaints.unshift(c); DB.bump();
  App.audit({ module: 'Complaints', action: `Recorded ${c.type.toLowerCase()}`, ref: id, new: `${e.id} · ${a.id}`, board: a.board });
  App.sysAudit({ module: 'Complaints', action: `Linked ${id} to entity ${e.id} and application ${a.id} · shown on their profiles and dashboards`, ref: a.id, board: a.board });
  const u = uidOf(c.officer); if (u && u !== ME().id) App.notify({ users: [u], title: `${c.type} assigned · ${id}`, text: `${e.name} · ${a.id}`, tone: 'info', go: '#/co/complaints' });
  App.closeModal(); App.toast(`${c.type} recorded · ${id}`, 'ok', `Linked to ${e.id} and ${a.id} · shown on their profiles and the Complaints & Appeals dashboard`); App.render();
});
App.page('co', 'complaints', { title: 'Complaints & Appeals', ref: '#10', render() {
  const sc = App.scope(), tab = App.get('cmp.tab', 'open'), q = String(App.get('cmp.q', '')).toLowerCase().trim(), ty = App.get('cmp.type', '');
  const all = sc.complaints.slice().sort((x, y) => x.received < y.received ? 1 : -1), isOpen = c => c.status !== 'Closed';
  const rows = all.filter(c => (tab === 'all' || (tab === 'open' ? isOpen(c) : !isOpen(c))) && (!ty || c.type === ty) && (!q || c.id.toLowerCase().includes(q) || ((DB.entity(c.entity) || {}).name || '').toLowerCase().includes(q) || (c.app || '').toLowerCase().includes(q)));
  const cols = [
    { l: 'ID', r: c => `<span class="mono">${esc(c.id)}</span>` },
    { l: 'Type', r: c => UI.chip(c.type, c.type === 'Appeal' ? 'frozen' : c.type === 'Grievance' ? 'info' : 'warn') },
    { l: 'Entity', r: c => { const e = DB.entity(c.entity) || {}; return `${UI.entLink(c.entity, App.fv('entity', e.name || c.entity))}<small>${esc(city(e))}</small>`; } },
    { l: 'Application', r: c => c.app ? UI.appLink(c.app) : '—' },
    { l: 'Received from', r: c => `${esc(c.from)}<small>${App.fd(c.received)}</small>` },
    { l: 'Description', r: c => `${esc(c.desc)}${c.attachments && c.attachments.length ? `<small>${UI.i('clip')} ${c.attachments.length} attachment${c.attachments.length > 1 ? 's' : ''}</small>` : ''}` },
    { l: 'Assigned officer', r: c => esc(c.officer) },
    { l: 'Status', r: c => UI.chip(c.status) }
  ];
  return UI.ph({ title: 'Complaints & Appeals', sub: 'Complaints, appeals and grievances about your Board’s applicants and accredited entities. Each record is linked to the entity and application profiles.', actions: UI.btn('Record complaint', { kind: 'primary', icon: 'plus', act: 'ops.cmNew' }) })
    + UI.card({ flush: true, body: `<div style="padding:6px 20px 4px">${UI.toolbar(`${UI.tabs('cmp.tab', [['open', 'Open', all.filter(isOpen).length], ['closed', 'Closed', all.filter(c => !isOpen(c)).length], ['all', 'All', all.length]], 'open')}`, `${UI.search('cmp.q', 'ID, entity or application')}${UI.select('cmp.type', [['', 'All types'], 'Complaint', 'Appeal', 'Grievance'])}`)}</div>
      ${UI.table({ cols, rows, empty: 'No records' })}` });
} });

/* ================= Entity profile (read-only, linked from co / sv screens) ================= */
App.page('co', 'entity', { title: 'Entity profile', ref: '#3, #10', nav: 'apps', render(p) {
  const sc = App.scope(), id = p[0]; let e = DB.entity(id);
  if (e && e.status === 'Merged' && e.mergedInto) e = DB.entity(e.mergedInto);
  const apps = e ? sc.apps.filter(a => a.entity === e.id) : [];
  const back = R() === 'sv' ? '#/sv/apps' : '#/co/apps';
  if (!e || (!apps.length && !sc.entities.some(x => x.id === e.id))) return UI.ph({ title: 'Entity profile', back }) + UI.card({ body: UI.empty('lock', 'Entity not found or outside your data access', esc(id || '')) });
  const certs = sc.certs.filter(c => c.entity === e.id), cmp = sc.complaints.filter(c => c.entity === e.id), tix = sc.tickets.filter(t => t.entity === e.id);
  return UI.ph({ title: App.fv('entity', e.name), back, eyebrow: `<span class="co-eb">${e.boards.map(b => UI.board(b)).join('')}${UI.lock('Golden record · maintained by the Data Steward')}</span>`, sub: `<span class="mono">${esc(e.id)}</span> · ${esc(e.type)} · ${esc(city(e))}, ${esc((DB.state(e.state) || {}).name || '')}` })
    + (e.id !== id ? UI.callout('info', `${esc(id)} was merged into this golden record`, 'Applications of both Boards now show under one Unique Entity ID.') + '<div class="mt"></div>' : '')
    + `<div class="grid g-21"><div class="stack-14">
      ${UI.card({ title: 'Applications', icon: 'filetext', sub: 'Within your data access', flush: true, body: UI.table({ cols: [{ l: 'Application', r: a => `${UI.appLink(a.id)}<small>${a.native ? 'Native DQI' : esc(PORTAL(a))}</small>` }, { l: 'Scheme', r: a => `${UI.board(a.board, { sm: true })} ${esc(schName(a.scheme))}` }, { l: 'Stage', r: stageLine }, { l: 'Status', r: statusChip }, { l: 'Received', cls: 'nw', r: a => App.fd(a.received) }], rows: apps, rowGo: a => `#/${R()}/app/${encodeURIComponent(a.id)}`, empty: 'No applications in your access' }) })}
      ${UI.card({ title: 'Complaints, appeals & grievances', icon: 'alert', flush: true, actions: R() === 'co' && apps.length ? UI.btn('Record', { sm: true, kind: 'subtle', icon: 'plus', act: 'ops.cmNew', data: { app: apps[0].id } }) : '', body: UI.table({ cols: [{ l: 'ID', r: c => `<span class="mono">${esc(c.id)}</span>` }, { l: 'Type', r: c => esc(c.type) }, { l: 'Application', r: c => c.app ? UI.appLink(c.app) : '—' }, { l: 'Description', r: c => esc(c.desc) }, { l: 'Received', cls: 'nw', r: c => App.fd(c.received) }, { l: 'Status', r: c => UI.chip(c.status) }], rows: cmp, empty: 'No complaints recorded' }) })}
      ${UI.card({ title: 'Certificates', icon: 'qr', flush: true, body: UI.table({ cols: [{ l: 'Certificate', r: c => `<span class="mono">${esc(c.no)}</span>` }, { l: 'Scheme', r: c => esc(schName(c.scheme)) }, { l: 'Valid to', cls: 'nw', r: c => App.fd(c.to) }, { l: 'Status', r: c => UI.chip(c.status) }, { l: 'Issued in', r: c => c.issuedIn === 'DQI' ? UI.tag('DQI', 'ok', 'shield') : UI.lock(c.issuedIn) }], rows: certs, empty: 'No certificates' }) })}
    </div><div class="stack-14">
      ${UI.card({ title: 'Golden record', icon: 'building', body: UI.kv([['Name', App.fv('entity', e.name)], ['Address', App.fv('entity', e.addr) + ' · PIN ' + App.fv('entity', e.pin)], ['PAN', App.fv('ids', e.pan)], ['GSTIN', App.fv('ids', e.gstin)], ['CIN / Udyam', App.fv('ids', e.cin || e.udyam)], ['ABDM HFR ID', App.fv('ids', e.hfr)],
        ['Board IDs', Object.entries(e.src || {}).map(([b, v]) => `${UI.board(b, { sm: true })} ${App.fv('ids', v)}`).join('<br>') || '—'], ['Contact', e.contact && e.contact.name ? App.fv('contact', e.contact.name) + '<br>' + App.fv('contact', e.contact.email) : '—']], 1) })}
      ${tix.length ? UI.card({ title: 'Q-Setu tickets', icon: 'headset', body: tix.slice(0, 5).map(t => `<div class="co-link-row"><span><b class="mono">${esc(t.id)}</b><small>${esc(t.cat)} · ${App.fd(t.opened)}</small></span>${UI.chip(t.status)}</div>`).join('') + UI.lock('From Q-Setu · read-only') }) : ''}
    </div></div>`;
} });

/* ================= Supervisor #2 · Team workload ================= */
const BUCKETS = [[0, 15, '0–15 d'], [16, 30, '16–30 d'], [31, 60, '31–60 d'], [61, 1e9, '> 60 d']];
App.page('sv', 'workload', { title: 'Team Workload', ref: '#2', render() {
  const sc = App.scope(), open = sc.apps.filter(a => a.status === 'In progress'), team = teamOf(sc), ts = DB.structure(ME().board || sc.boards[0]);
  const off = App.get('wl.off', ''), stF = App.get('wl.stage', ''), only = App.get('wl.only', 'all'), n = +App.get('wl.n', 40);
  const per = team.map(o => { const xs = open.filter(a => a.officer === o), d = xs.map(a => sla(a).days);
    return { o, xs, n: xs.length, br: xs.filter(a => sla(a).breach).length, nat: xs.filter(a => a.native).length, avg: d.length ? Math.round(d.reduce((s, v) => s + v, 0) / d.length) : 0, max: d.length ? Math.max(...d) : 0, b: BUCKETS.map(([lo, hi]) => d.filter(v => v >= lo && v <= hi).length) }; });
  const brAll = open.filter(a => sla(a).breach).length, pend = DB.opsApprovals.filter(x => x.status === 'Pending').length;
  const stages = (ts ? ts.stages : []).filter(s => s.common !== 'Certificate').map(s => { const xs = open.filter(a => a.stage === s.id && (!off || a.officer === off)); return { s, n: xs.length, br: xs.filter(a => sla(a).breach).length }; });
  const smax = Math.max(1, ...stages.map(x => x.n));
  let rows = open.filter(a => (!off || a.officer === off) && (!stF || a.stage === stF) && (only !== 'breach' || sla(a).breach) && (only !== 'native' || a.native));
  rows.sort((x, y) => (sla(x).due || '9999') < (sla(y).due || '9999') ? -1 : 1);
  const selIds = Object.keys(App.ui).filter(k => k.startsWith('wl.sel.') && App.ui[k]).map(k => k.slice(7)).filter(id => open.some(a => a.id === id && a.native));
  const to = App.get('wl.to', '');
  const ageBar = b => { const t = b.reduce((s, v) => s + v, 0) || 1; return `<div class="co-age" data-tip="Days in current stage\n${BUCKETS.map((x, i) => x[2] + ': ' + b[i]).join('\n')}">${b.map(v => `<i style="width:${v / t * 100}%"></i>`).join('')}</div>`; };
  const pageRows = rows, selectable = pageRows.filter(a => a.native);
  return UI.ph({ title: 'Team Workload', sub: `Open items, ageing and SLA breaches per officer · ${esc(sc.boards.join(', '))} team` })
    + `<div class="kpis">${UI.kpi({ label: 'Open items', value: App.num(open.length), icon: 'inbox', tone: 'info', sub: `${team.length} officers · ${open.filter(a => a.native).length} native` })}
      ${UI.kpi({ label: 'SLA breaches', value: brAll, icon: 'alert', tone: brAll ? 'bad' : 'ok', sub: App.pct(open.length ? brAll / open.length * 100 : 0) + ' of open items' })}
      ${UI.kpi({ label: 'Average days in stage', value: open.length ? Math.round(open.reduce((s, a) => s + sla(a).days, 0) / open.length) : 0, icon: 'clock', tone: 'warn', sub: 'Across the team' })}
      ${UI.kpi({ label: 'Pending approvals', value: pend, icon: 'checkc', tone: pend ? 'warn' : 'ok', sub: 'Stage sign-offs & certificate status', go: '#/sv/approvals' })}</div>
    <div class="grid g-21">
      ${UI.card({ title: 'Workload per officer', icon: 'users', sub: 'Select an officer to filter the list below', flush: true, body: UI.table({ cols: [
          { l: 'Officer', r: x => `${UI.who(x.o, uidOf(x.o) ? (DB.user(uidOf(x.o)) || {}).title : 'NABL officer', 30)}` },
          { l: 'Open items', al: 'r', r: x => `<b>${x.n}</b><small>${x.nat} native</small>` },
          { l: 'Ageing in stage', r: x => ageBar(x.b) },
          { l: 'Avg / oldest', al: 'r', r: x => `<b>${x.avg} d</b><small>oldest ${x.max} d</small>` },
          { l: 'SLA breaches', al: 'r', r: x => `<b style="${x.br ? 'color:var(--red-ink)' : ''}">${x.br}</b><small>${App.pct(x.n ? x.br / x.n * 100 : 0, 0)}</small>` }], rows: per, rowAct: x => ({ act: 'ops.wlOff', data: { o: x.o } }), rowCls: x => x.o === off ? 'row-frozen' : '' })
        + `<div style="padding:10px 20px 6px" class="co-agelg">${BUCKETS.map((x, i) => `<span><i style="background:${['#9DB7E2', '#4F7CC4', 'var(--amber)', 'var(--red)'][i]}"></i>${x[2]}</span>`).join('')}</div>` })}
      ${UI.card({ title: 'Queues by stage', icon: 'layers', sub: off ? esc(off) : 'Whole team', body: stages.map(x => `<button type="button" class="co-qs ${stF === x.s.id ? 'on' : ''}" data-act="ops.wlStage" data-s="${x.s.id}"><span>${esc(x.s.name)}</span><span class="co-qbar"><i style="width:${(x.n - x.br) / smax * 100}%"></i><i class="b" style="width:${x.br / smax * 100}%"></i></span><em><b>${x.n}</b>${x.br ? ` · ${x.br} late` : ''}</em></button>`).join('')
        + `<div class="co-agelg mt-8"><span><i style="background:var(--brand)"></i>Within SLA</span><span><i style="background:var(--red)"></i>Breached</span></div>` })}
    </div>`
    + UI.card({ title: 'Reassign applications', icon: 'swap', cls: 'mt', sub: 'Select native DQI applications and reassign them; Board-portal records are reassigned in the portal (A-02)', flush: true, body: `<div style="padding:4px 20px 0">
        ${UI.toolbar(`${UI.select('wl.off', [['', 'All officers']].concat(team.map(o => [o, o])))}${UI.select('wl.stage', [['', 'All stages']].concat((ts ? ts.stages : []).map(s => [s.id, s.name])))}${UI.seg('wl.only', [['all', 'All'], ['breach', 'Breached'], ['native', 'Native only']], 'all')}`, `<span class="faint" style="font-size:12.5px">${App.num(rows.length)} open items</span>`)}
        ${selIds.length ? `<div class="co-rbar">${UI.i('swap')}<b>${selIds.length} selected</b><span class="faint">Reassign to</span>${UI.select('wl.to', [['', 'Choose officer…']].concat(team.map(o => [o, o])), { live: true })}${UI.btn('Reassign', { kind: 'primary', sm: true, icon: 'check', act: 'ops.reassign', disabled: !to })}${UI.btn('Clear', { kind: 'text', sm: true, act: 'ops.wlClear' })}</div>` : ''}</div>
      ${UI.table({ cols: [
          { l: selectable.length ? `<label class="chk co-cb" title="Select all native applications in this list"><input type="checkbox" data-act="ops.wlAll" ${selectable.length && selectable.every(a => App.ui['wl.sel.' + a.id]) ? 'checked' : ''}><span class="chk-b">${UI.i('check')}</span></label>` : '', w: '36px', r: a => a.native ? `<label class="chk co-cb"><input type="checkbox" data-bind="wl.sel.${a.id}" data-live ${App.ui['wl.sel.' + a.id] ? 'checked' : ''}><span class="chk-b">${UI.i('check')}</span></label>` : `<span data-tip="Board-portal record\nReassigned in ${esc(PORTAL(a))}">${UI.i('lock', 'faint')}</span>` },
          { l: 'Application', r: a => `${UI.appLink(a.id)}<small>${a.native ? 'Native DQI' : esc(PORTAL(a))}</small>` },
          { l: 'Entity', r: entCell }, { l: 'Officer', r: a => esc(a.officer) }, { l: 'Stage', r: stageLine }, { l: 'Days in stage', r: daysCell }, { l: 'SLA due', r: dueCell }],
        rows: pageRows, rowCls: a => sla(a).breach ? 'row-bad' : '', empty: 'No open items match' })}` });
} });
App.act('ops.wlOff', el => { App.ui['wl.off'] = App.get('wl.off', '') === el.dataset.o ? '' : el.dataset.o; App.render(); });
App.act('ops.wlStage', el => { App.ui['wl.stage'] = App.get('wl.stage', '') === el.dataset.s ? '' : el.dataset.s; App.render(); });
App.act('ops.wlClear', () => { Object.keys(App.ui).filter(k => k.startsWith('wl.sel.')).forEach(k => delete App.ui[k]); App.render(); });
App.act('ops.wlAll', el => {
  const sc = App.scope(), off = App.get('wl.off', ''), stF = App.get('wl.stage', ''), only = App.get('wl.only', 'all'), n = +App.get('wl.n', 40);
  const rows = sc.apps.filter(a => a.status === 'In progress' && (!off || a.officer === off) && (!stF || a.stage === stF) && (only !== 'breach' || sla(a).breach) && (only !== 'native' || a.native)).sort((x, y) => (sla(x).due || '9999') < (sla(y).due || '9999') ? -1 : 1).filter(a => a.native);
  const on = el.checked; rows.forEach(a => { if (on) App.ui['wl.sel.' + a.id] = true; else delete App.ui['wl.sel.' + a.id]; }); App.render();
});
App.act('ops.reassign', () => {
  const to = App.get('wl.to', ''), sc = App.scope(); if (!to) return;
  const ids = Object.keys(App.ui).filter(k => k.startsWith('wl.sel.') && App.ui[k]).map(k => k.slice(7));
  const apps = ids.map(id => sc.apps.find(a => a.id === id)).filter(a => a && a.native && a.status === 'In progress' && a.officer !== to);
  if (!apps.length) { App.toast('Nothing to reassign', 'warn', 'The selected applications are already with ' + to); return; }
  const from = {}; apps.forEach(a => { from[a.officer] = (from[a.officer] || 0) + 1; App.audit({ module: 'Workload', action: 'Reassigned application', ref: a.id, old: a.officer, new: to, board: a.board }); a.officer = to; });
  DB.bump();
  const u = uidOf(to); App.notify({ users: u ? [u] : [], roles: u ? [] : ['co'], title: `${apps.length} application${apps.length > 1 ? 's' : ''} reassigned to you`, text: `By ${ME().name} · ${apps.map(a => a.id).slice(0, 3).join(', ')}${apps.length > 3 ? '…' : ''}`, tone: 'info', go: '#/co/queue' });
  Object.entries(from).forEach(([o, k]) => { const uo = uidOf(o); if (uo) App.notify({ users: [uo], title: `${k} application${k > 1 ? 's' : ''} moved to ${to}`, text: 'Reassigned by ' + ME().name, tone: 'info', go: '#/co/queue' }); });
  Object.keys(App.ui).filter(k => k.startsWith('wl.sel.')).forEach(k => delete App.ui[k]); delete App.ui['wl.to'];
  App.toast(`${apps.length} application${apps.length > 1 ? 's' : ''} reassigned to ${to}`, 'ok', 'Each reassignment is recorded in the audit log · officers notified'); App.render();
});

/* ================= Supervisor #5, #9 · Approvals (maker ≠ checker) ================= */
const aprButtons = x => x.byUid === ME().id ? UI.lock('You submitted this · another supervisor must approve (maker ≠ checker)')
  : UI.btn('Send back', { kind: 'danger-soft', icon: 'return', act: 'ops.aprAsk', data: { id: x.id, m: 'back' } }) + UI.btn('Approve', { kind: 'primary', icon: 'check', act: 'ops.aprAsk', data: { id: x.id, m: 'ok' } });
const aprCard = x => {
  const a = x.app ? DB.app(x.app) : null, c = x.cert ? DB.cert(x.cert) : null, e = a ? entOf(a) : c ? DB.entity(c.entity) || {} : {};
  const head = `<div class="co-apr-h"><span class="co-apr-ic ${x.kind === 'cert' ? 'cert' : ''}">${UI.i(x.kind === 'cert' ? 'qr' : 'route')}</span><div><b>${x.kind === 'cert' ? 'Certificate status change' : x.role ? `Stage move · ${esc(x.role)} approval` : 'Stage move · Supervisor approval'}</b><small>${esc(x.id)} · submitted by ${esc(x.by)} · ${App.fdt(x.t)}${x.status !== 'Pending' ? ` · ${esc(x.status.toLowerCase())} by ${esc(x.decidedBy)} ${App.fdt(x.decidedAt)}` : ''}</small></div>${UI.chip(x.status === 'Pending' ? 'Pending approval' : x.status, x.status === 'Approved' ? 'ok' : x.status === 'Sent back' ? 'bad' : 'warn')}</div>`;
  let body;
  if (x.kind === 'stage' && a) {
    const fs = stg(a, x.from), ts = stg(a, x.to), ncs = DB.ncs.filter(n => n.app === a.id), o = ncs.filter(n => n.status === 'Open').length, s = sla(a);
    body = `<div><div class="row wrap" style="gap:8px">${UI.appLink(a.id)}<span class="faint">·</span>${UI.entLink(e.id, App.fv('entity', e.name))}</div>
        <div class="co-ft mt-8"><span>${esc(fs.name)}</span>${UI.i('ar')}<b>${esc(ts.name)}</b>${UI.stage(ts.common)}</div>
        ${x.remarks ? `<div class="co-quote">“${esc(x.remarks)}”</div>` : ''}</div>
      <div><div class="sec-t" style="margin:0 0 4px">Captured at ${esc(fs.name)}</div><ul class="co-vals">${(x.vals || []).map(v => `<li><span>${esc(v.l)}</span><b>${esc(v.v)}</b></li>`).join('') || '<li><span>No stage fields</span></li>'}
        <li><span>NC register</span><b>${ncs.length - o} of ${ncs.length} closed</b></li>${x.status === 'Pending' ? `<li><span>Time in ${esc(fs.name)}</span><b style="${s.breach ? 'color:var(--red-ink)' : ''}">${s.days} of ${s.sla} days</b></li>` : ''}<li><span>Next stage SLA</span><b>${ts.sla} days · owner ${esc(ts.owner)}</b></li></ul></div>`;
  } else if (x.kind === 'cert' && c) {
    body = `<div><div class="row wrap" style="gap:8px"><span class="mono"><b>${esc(c.no)}</b></span><span class="faint">·</span>${UI.entLink(c.entity, App.fv('entity', e.name || c.entity))}</div>
        <div class="co-ft mt-8">${UI.chip(x.from)}${UI.i('ar')}${UI.chip(x.to === 'Restored' ? 'Active' : x.to)}<span>${esc(x.to === 'Restored' ? 'Restore' : x.to === 'Suspended' ? 'Suspend' : 'Withdraw')}</span></div>
        <div class="co-quote">“${esc(x.reason)}”</div></div>
      <div><ul class="co-vals"><li><span>Scheme</span><b>${esc(schName(c.scheme))}</b></li><li><span>Valid</span><b>${App.fd(c.from)} – ${App.fd(c.to)}</b></li><li><span>Issued in</span><b>${esc(c.issuedIn)}</b></li></ul>
        <p class="faint mt-8" style="font-size:12px">On approval the public verification page and the dashboards’ suspension / withdrawal counts update at once.</p></div>`;
  } else body = '<div class="faint">Record no longer available</div><div></div>';
  return `<div class="co-apr">${head}<div class="co-apr-b">${body}</div>${x.status === 'Pending' ? `<div class="co-apr-f">${aprButtons(x)}</div>` : x.note ? `<div class="co-apr-f" style="justify-content:flex-start"><span class="faint" style="font-size:12.5px">${esc(x.decidedBy)}: “${esc(x.note)}”</span></div>` : ''}</div>`;
};
App.page('sv', 'approvals', { title: 'Approvals', ref: '#5, #9', render() {
  const sc = App.scope(), inScope = x => (x.app && sc.apps.some(a => a.id === x.app)) || (x.cert && sc.certs.some(c => c.no === x.cert));
  const list = DB.opsApprovals.filter(inScope), tab = App.get('apr.tab', 'pending'), kind = App.get('apr.kind', '');
  const pend = list.filter(x => x.status === 'Pending'), done = list.filter(x => x.status !== 'Pending');
  const rows = (tab === 'pending' ? pend : done).filter(x => !kind || x.kind === kind).sort((p, q) => p.t < q.t ? 1 : -1);
  return UI.ph({ title: 'Approvals', sub: 'Stage sign-offs set in the tracking structure, and certificate status changes. The maker cannot approve their own request.' })
    + UI.toolbar(UI.tabs('apr.tab', [['pending', 'Pending', pend.length], ['done', 'Decided', done.length]], 'pending'), UI.seg('apr.kind', [['', 'All'], ['stage', 'Stage moves', (tab === 'pending' ? pend : done).filter(x => x.kind === 'stage').length], ['cert', 'Certificate status', (tab === 'pending' ? pend : done).filter(x => x.kind === 'cert').length]], ''))
    + (rows.length ? rows.map(x => aprCard(x)).join('') : UI.card({ body: UI.empty('checkc', tab === 'pending' ? 'Nothing waiting for your approval' : 'No decisions yet', '') }));
} });
App.badge('sv', 'approvals', () => { const sc = App.scope(); return DB.opsApprovals.filter(x => x.status === 'Pending' && ((x.app && sc.apps.some(a => a.id === x.app)) || (x.cert && sc.certs.some(c => c.no === x.cert)))).length; });
function aprModal(keep, id, m) {
  if (id) { OPS.apr = { id, m }; delete App.ui['apr.note']; }
  const x = DB.opsApprovals.find(y => y.id === OPS.apr.id); if (!x) return; const ok = OPS.apr.m === 'ok'; OPS.re = k => aprModal(k);
  const a = x.app ? DB.app(x.app) : null, what = x.kind === 'stage' && a ? `${stg(a, x.from).name} → ${stg(a, x.to).name}` : `${x.cert}: ${x.from} → ${x.to}`;
  App.modal({ keep, size: 'sm', title: ok ? 'Approve' : 'Send back', sub: esc(x.id) + ' · ' + esc(what), body: `<div class="stack-14">${UI.field({ l: ok ? 'Remarks (optional)' : 'Reason for sending back', k: 'apr.note', type: 'textarea', rows: 3, req: !ok, ph: ok ? 'e.g. Committee minutes verified' : 'What must the case officer correct?' })}
      ${ok ? UI.sys(x.kind === 'stage' ? 'On approval the stage changes, date / time / user are recorded, the SLA clock restarts and the next owner is notified' : 'On approval the public verification page and dashboard counts update at once') : ''}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn(ok ? 'Approve' : 'Send back', { kind: ok ? 'primary' : 'danger', icon: ok ? 'check' : 'return', act: 'ops.aprDo' }) });
}
App.act('ops.aprAsk', el => aprModal(false, el.dataset.id, el.dataset.m));
App.act('ops.aprDo', () => {
  const x = DB.opsApprovals.find(y => y.id === OPS.apr.id), ok = OPS.apr.m === 'ok', note = String(App.ui['apr.note'] || '').trim(), me = ME();
  if (!x || x.status !== 'Pending') { App.closeModal(); return; }
  if (x.byUid === me.id) { App.toast('Maker and checker must be different people', 'bad'); return; }
  if (!ok && !note) { App.toast('Give a reason for sending back', 'bad'); return; }
  Object.assign(x, { status: ok ? 'Approved' : 'Sent back', decidedBy: me.name, decidedAt: App.nowISO(), note });
  const back = uidOf(x.by);
  if (x.kind === 'stage') {
    const a = DB.app(x.app), fs = stg(a, x.from);
    if (ok) {
      const ts = doMove(a, x.to, { remarks: x.remarks, approvedBy: me.name, maker: x.by });
      App.audit({ module: 'Approvals', action: `Approved stage move ${fs.name} → ${ts.name} (approved)`, ref: a.id, old: 'Pending approval', new: ts.name, board: a.board });
      App.notify({ users: back ? [back] : [], roles: back ? [] : ['co'], title: 'Approved · ' + a.id, text: `${fs.name} → ${ts.name} · by ${me.name}`, tone: 'ok', go: '#/co/app/' + a.id });
      App.toast(`Approved · ${a.id} moved to ${ts.name}`, 'ok', ts.common === 'Certificate' ? 'Decision approved · certificate can be issued' : `SLA clock restarted · ${ts.sla} days, due ${App.fd(a.due)} · next owner notified`);
    } else {
      App.audit({ module: 'Approvals', action: `Sent back stage move ${fs.name} → ${stg(a, x.to).name}`, ref: a.id, old: 'Pending approval', new: 'Sent back', board: a.board });
      App.notify({ users: back ? [back] : [], roles: back ? [] : ['co'], title: 'Sent back · ' + a.id, text: note, tone: 'warn', go: '#/co/app/' + a.id });
      App.toast('Sent back to ' + x.by, 'warn', 'The application stays at ' + fs.name);
    }
  } else {
    const c = DB.cert(x.cert);
    if (ok && c) {
      const nv = x.to === 'Restored' ? 'Active' : x.to, old = c.status;
      c.status = nv; (c.history = c.history || []).unshift({ t: App.nowISO(), what: `${old} → ${nv}: ${x.reason}`, by: x.by + ' / ' + me.name }); c.statusChanged = App.nowISO(); DB.bump();
      App.audit({ module: 'Certificates', action: `Approved status change ${old} → ${nv}`, ref: c.no, old, new: nv, board: c.board });
      App.sysAudit({ module: 'Certificates', action: `Public verification page now shows “${nv}”`, ref: c.no, board: c.board });
      App.sysAudit({ module: 'Dashboards', action: 'Updated suspension / withdrawal counts', ref: c.no, old, new: nv, board: c.board });
      if (c.app) App.sysAudit({ module: 'Certificates', action: `Certificate ${c.no} ${nv === 'Active' ? 'restored' : nv.toLowerCase()}`, ref: c.app, board: c.board });
      App.notify({ users: back ? [back] : [], roles: back ? [] : ['co'], title: `Certificate ${nv === 'Active' ? 'restored' : nv.toLowerCase()} · ${c.no}`, text: 'Approved by ' + me.name + ' · verification page updated', tone: nv === 'Active' ? 'ok' : 'warn', go: '#/co/certs' });
      App.notify({ roles: ['ld'], title: `Certificate ${nv === 'Active' ? 'restored' : nv.toLowerCase()} · ${c.no}`, text: (DB.entity(c.entity) || {}).name || '', tone: nv === 'Active' ? 'ok' : 'warn', go: '#/ld/overview' });
      App.toast(`Approved · ${c.no} is now ${nv}`, 'ok', 'Public verification page and dashboard counts updated');
    } else {
      App.audit({ module: 'Certificates', action: `Sent back status change ${x.from} → ${x.to}`, ref: x.cert, new: 'Sent back' });
      App.notify({ users: back ? [back] : [], roles: back ? [] : ['co'], title: 'Sent back · ' + x.cert, text: note, tone: 'warn', go: '#/co/certs' });
      App.toast('Sent back to ' + x.by, 'warn', 'The certificate status is unchanged');
    }
  }
  App.closeModal(); App.render();
});

/* supervisor reuses the application pages */
App.alias('sv', 'apps', 'co', 'apps');
App.alias('sv', 'app', 'co', 'app');
App.alias('sv', 'entity', 'co', 'entity');
})();
