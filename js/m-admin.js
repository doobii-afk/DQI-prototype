/* QCI DQI prototype — No-code Admin Console (UC2 hero)
 *   Sheet "2. QCI Super Admin - Console" #1–23  → role sa (Vikram Sethi, all Boards)
 *   Sheet "3. Board Admin - Delegated"   #1–5   → role ba (Dr. Anil Kapoor, NABL only)
 * Every Board-admin screen is the Super-Admin screen rendered with a board scope (BS() = the admin's Board), never a copy.
 * Admin changes: mutate DB.*, call DB.bump() when users / roles / rules change, write App.audit({module, action, ref, old, new, board}).
 * Local additions (module-owned, not in data.js): DB.embeds, DB.delegations, DB.reviews, u.pendingRoles / u.invite / u._ses on users,
 * stage.docs + transition approval t[2] on tracking structures, a.tsv (structure version an in-progress application stays on).
 */
(() => {
const esc = App.esc;
const RL = () => (App.state.role === 'ba' ? 'ba' : 'sa');
const BS = () => (App.state.role === 'ba' ? (App.user() || {}).board || 'NABL' : null);
const H = p => `#/${RL()}/${p}`;
const clone = o => JSON.parse(JSON.stringify(o));
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const BOARD_ROLES = ['board_ceo', 'board_officer', 'case_officer', 'supervisor'];
const ORG_TYPES = ['QCI', 'Board', 'Division', 'Ministry', 'State Government', 'External regulator'];
const TIMEBOUND = ['Ministry', 'State Government'];
const FSHORT = { status: 'Status & decision', dates: 'Stage & dates', scope: 'Scope', entity: 'Entity name & address', ids: 'Identifiers (PAN, GSTIN…)', contact: 'Contact person', fee: 'Fee & invoices', nc: 'NC details', assessor: 'Assessor names', docs: 'Documents' };
const RANK = { show: 2, mask: 1, hide: 0 };
const roleName = id => (DB.role(id) || {}).name || id;
const userName = id => (DB.user(id) || {}).name || id;
const synthetic = u => /^u-pv-/.test(u.id);
const usersIn = bs => DB.users.filter(u => !synthetic(u) && (!bs || u.board === bs));
const rolesOf = u => (u.roles && u.roles.length ? u.roles : u.pendingRoles || []);
const schShort = id => { const s = DB.scheme(id); return s ? s.board + ' ' + s.name.replace(/ Laboratories| Bodies| Providers| Organisations/g, '').replace(/ \(.*\)/, '') : id; };
const stChip = s => UI.chip(s, { Active: 'ok', 'Pending access': 'warn', Suspended: 'bad', Closed: 'neutral', Published: 'ok', Draft: 'warn', Retired: 'neutral', Expired: 'bad', Revoked: 'bad', 'Grace period': 'warn', Certified: 'ok', 'In progress': 'info', 'Not started': 'neutral', Overdue: 'bad' }[s]);
const dlCSV = (name, rows) => { const csv = rows.map(r => r.map(x => { x = String(x ?? ''); return /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }).join(',')).join('\n');
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { } };
const tip = s => `data-tip="${esc(s)}"`;
const ago = d => (d ? App.ago(d) : 'Never');

/* ---------- module styles ---------- */
const css = document.createElement('style');
css.textContent = `
.sa-strip{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px}
.sa-strip .mini{min-width:118px;background:var(--card);box-shadow:var(--shadow);border:1px solid rgba(16,24,40,.035)}
.sa-strip .mini.tone-bad b{color:var(--red-ink)}.sa-strip .mini.tone-warn b{color:var(--amber-ink)}.sa-strip .mini.tone-ok b{color:var(--green-d)}
.sa-in,.sa-sel{height:32px;border-radius:9px;border:1.5px solid var(--line);background:var(--card);padding:0 9px;font-size:13px;outline:none;width:100%;min-width:0}
.sa-in:focus,.sa-sel:focus{border-color:var(--brand);box-shadow:0 0 0 3px var(--brand-t)}
.sa-in.num{width:74px;text-align:right}
.sa-sel{appearance:auto;padding-right:4px;cursor:pointer}
.sa-sel.bad{border-color:var(--red);background:#FFF8F7;color:var(--red-ink);font-weight:600}
.sa-chips{display:flex;flex-wrap:wrap;gap:6px}
.sa-c{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 11px 0 9px;border-radius:9px;border:1.5px solid var(--line);background:var(--card);font-size:12.5px;font-weight:500;color:var(--ink-2);white-space:nowrap;transition:border-color .15s,background .15s}
.sa-c:hover:not(:disabled){border-color:#C2CCDB;color:var(--ink)}
.sa-c .bx{width:15px;height:15px;border-radius:5px;border:1.5px solid #BCC6D4;display:grid;place-items:center;flex:none;background:#fff}
.sa-c .bx .i{width:11px;height:11px;stroke-width:3;color:#fff;opacity:0}
.sa-c.on{border-color:var(--brand);background:var(--brand-tt);color:var(--brand-dd);font-weight:600}
.sa-c.on .bx{background:var(--brand);border-color:var(--brand)}.sa-c.on .bx .i{opacity:1}
.sa-c:disabled{opacity:.45;cursor:not-allowed;background:var(--sunk)}
.sa-c .bchip{height:18px}
.sa-c.all{border-style:dashed}
.sa-sec{border:1px solid var(--line);border-radius:14px;padding:14px 16px;background:var(--card)}
.sa-sec + .sa-sec{margin-top:12px}
.sa-sec-h{display:flex;align-items:center;gap:10px;margin-bottom:10px}
.sa-sec-h .lt{width:24px;height:24px;border-radius:8px;background:var(--brand);color:#fff;display:grid;place-items:center;font-size:12px;font-weight:700;flex:none}
.sa-sec-h b{font-size:13.5px}.sa-sec-h small{color:var(--ink-3);font-size:12px;margin-left:auto;text-align:right}
.sa-bgrp{display:grid;grid-template-columns:150px 1fr;gap:10px;padding:9px 0;border-top:1px dashed var(--line)}
.sa-bgrp:first-of-type{border-top:0}
.sa-fs{display:inline-flex;background:var(--sunk-2);border-radius:9px;padding:2px;gap:2px}
.sa-fs button{height:26px;padding:0 10px;border-radius:7px;font-size:12px;font-weight:600;color:var(--ink-2)}
.sa-fs button:disabled{opacity:.35;cursor:not-allowed}
.sa-fs button.on.show{background:var(--green);color:#fff}.sa-fs button.on.mask{background:var(--amber);color:#fff}.sa-fs button.on.hide{background:var(--red);color:#fff}
.sa-ftbl td{padding:8px 10px!important}
.sa-allow{position:sticky;top:80px}
.sa-big{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.sa-big > div{background:var(--sunk);border-radius:12px;padding:10px 12px}
.sa-big small{display:block;font-size:11.5px;color:var(--ink-3)}
.sa-big b{font-size:22px;font-weight:700;letter-spacing:-.02em}
.sa-big em{font-style:normal;font-size:11.5px;color:var(--ink-3);margin-left:6px}
.sa-big .zero b{color:var(--red-ink)}
.sa-rec{border:1px solid var(--line);border-radius:12px;overflow:hidden}
.sa-rec > div{display:grid;grid-template-columns:130px 1fr;gap:8px;padding:7px 12px;font-size:12.5px;border-top:1px solid var(--line-2);align-items:center}
.sa-rec > div:first-child{border-top:0;background:var(--sunk)}
.sa-rec span:first-child{color:var(--ink-3)}
.sa-deny{display:flex;gap:12px;align-items:center;padding:14px;border-radius:12px;background:repeating-linear-gradient(135deg,#FFF8F7 0 8px,#FDF0EE 8px 16px);border:1px solid #F5C9C4;color:var(--red-ink)}
.sa-deny .i{width:26px;height:26px}.sa-deny b{display:block}.sa-deny small{color:var(--ink-2)}
.sa-diff{display:flex;flex-direction:column;gap:2px;font-size:12px;line-height:1.35;max-width:340px}
.sa-diff .o{color:var(--red-ink);text-decoration:line-through;text-decoration-color:rgba(179,38,30,.45)}
.sa-diff .n{color:var(--green-d);font-weight:600}
.sa-diff .o::before{content:"− ";text-decoration:none}.sa-diff .n::before{content:"+ "}
.sa-lock{display:inline-flex;align-items:center;gap:4px;font-size:11px;color:var(--ink-3)}
.sa-lock .i{width:12px;height:12px}
.sa-flow{display:flex;flex-wrap:wrap;gap:6px 0;align-items:stretch}
.sa-flow .nd{display:flex;flex-direction:column;gap:4px;padding:8px 10px;border-radius:11px;border:1.5px solid var(--line);background:var(--card);min-width:110px;max-width:150px;font-size:12px}
.sa-flow .nd b{font-size:12.5px;line-height:1.25}
.sa-flow .nd.bad{border-color:var(--red);background:#FFF8F7}
.sa-flow .nd.new{border-color:var(--brand);box-shadow:0 0 0 3px var(--brand-t)}
.sa-flow .ar{display:grid;place-items:center;width:22px;color:var(--ink-3)}
.sa-flow .ar .i{width:15px;height:15px}
.sa-wl{display:flex;flex-wrap:wrap;gap:8px}
.sa-wl button{display:inline-flex;align-items:center;gap:7px;height:34px;padding:0 12px;border-radius:10px;border:1.5px dashed #C9D2DF;background:var(--brand-tt);font-size:12.5px;font-weight:600;color:var(--brand-dd)}
.sa-wl button:hover{border-style:solid;border-color:var(--brand)}
.sa-wl button .i{width:15px;height:15px}
.sa-canvas{border:1.5px dashed #C9D2DF;border-radius:16px;padding:16px;background:var(--bg)}
.sa-canvas .fbar{margin-bottom:14px}
.sa-key{font-family:var(--f);font-variant-numeric:tabular-nums;font-size:13px;padding:12px 14px;border-radius:12px;background:#0E1830;color:#8FE3C5;word-break:break-all}
.sa-drop{display:flex;flex-direction:column;align-items:center;gap:8px;padding:26px;border:1.5px dashed #BCC6D4;border-radius:14px;background:var(--sunk);text-align:center;color:var(--ink-2)}
.sa-drop .i{width:28px;height:28px;color:var(--brand)}
.sa-file{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--card)}
.sa-frame{border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--card)}
.sa-frame .bar{display:flex;align-items:center;gap:8px;padding:7px 10px;background:var(--sunk);font-size:11.5px;color:var(--ink-2);border-bottom:1px solid var(--line)}
.sa-frame .bar i{width:9px;height:9px;border-radius:50%;background:#D5DBE5;display:inline-block}
.sa-frame .bd{padding:14px;min-height:120px}
.sa-sess{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--line-2);font-size:12.5px}
.sa-sess:first-child{border-top:0}
.sa-sess .i{color:var(--ink-3)}
.sa-sess.ended{opacity:.6}
.sa-role-row{display:flex;align-items:flex-start;gap:10px;padding:9px 10px;border-radius:11px;border:1.5px solid var(--line);text-align:left;width:100%}
.sa-role-row + .sa-role-row{margin-top:6px}
.sa-role-row.on{border-color:var(--brand);background:var(--brand-tt)}
.sa-role-row:disabled{background:var(--sunk);cursor:not-allowed}
.sa-role-row b{display:block;font-size:13px}.sa-role-row small{display:block;font-size:11.5px;color:var(--ink-3)}
.sa-role-row .bx{width:17px;height:17px;border-radius:5px;border:1.5px solid #BCC6D4;display:grid;place-items:center;flex:none;background:#fff;margin-top:1px}
.sa-role-row .bx .i{width:12px;height:12px;stroke-width:3;color:#fff;opacity:0}
.sa-role-row.on .bx{background:var(--brand);border-color:var(--brand)}.sa-role-row.on .bx .i{opacity:1}
.sa-rl{display:flex;flex-direction:column}
.sa-rl button{display:flex;align-items:center;gap:10px;padding:10px 14px;text-align:left;border-top:1px solid var(--line-2)}
.sa-rl button:first-child{border-top:0}
.sa-rl button:hover{background:var(--sunk)}
.sa-rl button.on{background:var(--brand-tt);box-shadow:inset 3px 0 0 var(--brand)}
.sa-rl b{display:block;font-size:13px}.sa-rl small{display:block;font-size:11.5px;color:var(--ink-3)}
.sa-rl .n{margin-left:auto;font-size:12px;color:var(--ink-3);white-space:nowrap}
.sa-ok{color:var(--green)}.sa-no{color:#C3CAD6}
.sa-ok .i,.sa-no .i{width:17px;height:17px}
.sa-mx td,.sa-mx th{text-align:center}.sa-mx td:first-child,.sa-mx th:first-child{text-align:left}
.sa-hash{font-family:var(--f);font-variant-numeric:tabular-nums;font-size:11px;color:var(--ink-3);display:inline-flex;align-items:center;gap:4px}.sa-hash .i{width:12px;height:12px}
.sa-tl-mini{display:flex;flex-direction:column;gap:6px}
.sa-pg{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.sa-pg .pg{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px;border-radius:9px;border:1.5px solid var(--line);font-size:12.5px;font-weight:600;color:var(--ink-2);background:var(--card)}
.sa-pg .pg.on{border-color:var(--brand);color:var(--brand-dd);background:var(--brand-tt)}
.sa-pg .pg small{font-weight:500;color:var(--ink-3)}
.sa-form-prev{border:1px solid var(--line);border-radius:12px;padding:12px;background:var(--sunk);display:flex;flex-direction:column;gap:8px}
.sa-form-prev .fp{display:grid;grid-template-columns:1fr 150px;gap:8px;align-items:center;font-size:12.5px}
.sa-form-prev .fp span:last-child{height:28px;border-radius:8px;border:1px dashed #C9D2DF;background:var(--card);display:flex;align-items:center;padding:0 8px;color:var(--ink-3);font-size:11.5px}
.sa-mode{display:inline-flex;gap:2px;background:var(--sunk-2);border-radius:8px;padding:2px}
.sa-mode button{height:22px;padding:0 7px;border-radius:6px;font-size:11px;font-weight:600;color:var(--ink-2)}
.sa-mode button.on{background:var(--card);color:var(--brand-dd);box-shadow:0 1px 2px rgba(16,24,40,.12)}
.sa-fdrow{border:1px solid var(--line);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:8px}
.sa-fdrow + .sa-fdrow{margin-top:8px}
.sa-fdrow.sec{background:var(--brand-tt);border-color:transparent}
.sa-fdn{flex:none;width:24px;height:24px;border-radius:8px;background:var(--sunk-2);display:inline-flex;align-items:center;justify-content:center;font-size:11.5px;font-weight:700;color:var(--ink-2)}
.sa-fdn svg{width:13px;height:13px}
.sa-modes{gap:12px;padding-top:6px;border-top:1px dashed var(--line-2)}
.sa-mode button.hd.on{background:#FBE9E9;color:var(--red-ink)}
.sa-lib{display:flex;flex-direction:column;gap:8px;padding:12px 14px;border-radius:12px;background:var(--sunk)}
.sa-lib .sa-c[disabled]{opacity:.45;pointer-events:none}
.sa-prev{border:1px solid var(--line);border-radius:14px;padding:14px 16px;background:linear-gradient(var(--card),var(--card)) padding-box;box-shadow:0 0 0 4px var(--sunk)}
.sa-ro{min-height:34px;padding:7px 10px;border-radius:10px;background:var(--sunk);font-size:13px;color:var(--ink-2)}
.sa-flow .nd .sa-ret,.sa-flow .nd .sa-apr{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:600;margin-top:3px}
.sa-flow .nd .sa-ret{color:#9A5B00}.sa-flow .nd .sa-apr{color:var(--brand)}
.sa-flow .nd .sa-ret svg,.sa-flow .nd .sa-apr svg{width:12px;height:12px}
tr.sa-tsv td:first-child{padding-left:34px}
.sa-prof{display:flex;flex-direction:column;gap:6px}
.sa-prof .ps{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:11px;border:1px solid var(--line);background:var(--card)}
.sa-prof .ps.off{background:var(--sunk);opacity:.65}
.sa-prof .ps .ix{width:22px;height:22px;border-radius:7px;background:var(--sunk-2);display:grid;place-items:center;font-size:11px;font-weight:700;color:var(--ink-2)}
.sa-prev-sec{border:1px solid var(--line);border-radius:10px;padding:9px 12px;font-size:12.5px;display:flex;align-items:center;gap:8px;background:var(--card)}
.sa-prev-sec + .sa-prev-sec{margin-top:6px}
.sa-board-h{display:flex;align-items:center;gap:8px}
.sa-note{font-size:12px;color:var(--ink-3)}
.sa-wrap-tbl .tbl td{vertical-align:top}
.sa-nw{white-space:nowrap}
.sa-ib{width:26px;height:26px;border-radius:7px;display:inline-grid;place-items:center;color:var(--ink-2)}.sa-ib:hover:not(:disabled){background:var(--sunk);color:var(--ink)}.sa-ib:disabled{opacity:.3;cursor:default}.sa-ib .i{width:15px;height:15px}
.sa-stg td{padding:8px 8px!important}.sa-stg td:first-child{padding-left:20px!important}

.sa-how{display:flex;align-items:stretch;gap:8px;margin:-6px 0 18px}
.sa-how > div{flex:1;display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:14px;background:var(--card);box-shadow:var(--shadow);border:1px solid rgba(16,24,40,.035)}
.sa-how .n{width:28px;height:28px;border-radius:50%;background:var(--brand);color:#fff;display:grid;place-items:center;font-weight:700;font-size:13px;flex:none}
.sa-how b{display:block;font-size:13.5px}.sa-how small{display:block;font-size:12px;color:var(--ink-3)}
.sa-how > div > .i{color:var(--brand);opacity:.5}
.sa-how .ar{display:grid;place-items:center;color:var(--ink-3)}
.sa-dchip{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border-radius:9px;background:var(--brand-tt);border:1px solid #D5E1F3;font-size:12.5px;font-weight:600;color:var(--brand-dd);white-space:nowrap}
.sa-dchip:hover{border-color:var(--brand)}
.sa-dchip .i{width:14px;height:14px}
.sa-dchip.draft{background:var(--card);border-style:dashed;color:var(--ink-2)}
.sa-dchip em{font-style:normal;font-size:10.5px;font-weight:700;color:var(--amber-ink);background:var(--amber-t);padding:0 6px;border-radius:5px}
.sa-th{display:grid;grid-template-columns:repeat(4,1fr);gap:3px;width:118px;padding:6px;border-radius:9px;background:var(--sunk);flex:none}
.sa-th i{height:14px;border-radius:3px;background:#C9D7EE;display:grid;place-items:center}
.sa-th i.k{height:10px;background:var(--brand);opacity:.55}
.sa-th i.s1{grid-column:span 1}.sa-th i.s2{grid-column:span 2;height:26px}.sa-th i.s3{grid-column:span 3;height:26px}.sa-th i.s4{grid-column:span 4;height:26px}
.sa-th i .i{width:11px;height:11px;color:var(--brand-dd);opacity:.7}
.sa-tplbar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:18px 0 12px}.sa-tplbar .search{margin-left:auto;min-width:220px}
.sa-tpls{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.sa-tc{display:flex;flex-direction:column;gap:10px;padding:14px;border-radius:14px;border:1.5px solid var(--line);background:var(--card);text-align:left;transition:border-color .15s,box-shadow .15s}
.sa-tc:hover{border-color:#C2CCDB}
.sa-tc.on{border-color:var(--brand);box-shadow:0 0 0 3px var(--brand-t)}
.sa-tc .hd{display:flex;align-items:center;gap:10px}
.sa-tc .ic{width:32px;height:32px;border-radius:10px;background:var(--brand-t);color:var(--brand-d);display:grid;place-items:center}
.sa-tc .ck{margin-left:auto;width:22px;height:22px;border-radius:50%;background:var(--brand);color:#fff;display:grid;place-items:center}.sa-tc .ck .i{width:13px;height:13px;stroke-width:3}
.sa-tc b{font-size:13.5px}.sa-tc small{font-size:12px;color:var(--ink-2);line-height:1.4}
.sa-tc .sa-th{width:100%}
.sa-tc .ft{font-size:11.5px;color:var(--ink-3);border-top:1px dashed var(--line);padding-top:8px}
.sa-wz{overflow:hidden}
.sa-wz-h{padding:18px 22px;border-bottom:1px solid var(--line-2);background:var(--brand-tt)}
.sa-wz-b{padding:20px 22px;min-height:300px}
.sa-wz-f{display:flex;align-items:center;gap:12px;padding:14px 22px;border-top:1px solid var(--line-2);background:#FBFCFE}
.sa-bld{display:grid;grid-template-columns:200px minmax(0,1fr) 300px;gap:16px;align-items:start}
.sa-bl,.sa-br{position:sticky;top:80px}
.sa-br{max-height:calc(100vh - 96px);overflow:auto;border-radius:var(--r)}
.sa-plist{display:flex;flex-direction:column;padding:6px}
.sa-plist button{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:9px;font-size:13px;font-weight:500;color:var(--ink-2);text-align:left}
.sa-plist button:hover{background:var(--sunk)}
.sa-plist button.on{background:var(--brand-t);color:var(--brand-dd);font-weight:600}
.sa-plist button .i{width:15px;height:15px}
.sa-plist em{font-style:normal;font-size:11px;font-weight:700;padding:0 6px;border-radius:999px;background:var(--sunk-2)}
.sa-pact{display:flex;gap:4px;padding:0 10px 12px}
.sa-lib{display:flex;flex-direction:column;padding:6px}
.sa-lib button{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;text-align:left}
.sa-lib button:hover{background:var(--brand-tt)}
.sa-lib button > .i:first-child{width:28px;height:28px;padding:6px;border-radius:8px;background:var(--brand-t);color:var(--brand-d);flex:none}
.sa-lib button > .i:last-child{width:14px;height:14px;color:var(--ink-3);opacity:0}
.sa-lib button:hover > .i:last-child{opacity:1}
.sa-lib b{display:block;font-size:12.5px}.sa-lib small{display:block;font-size:11px;color:var(--ink-3);line-height:1.3}
.sa-lib span{flex:1;min-width:0}
.sa-cvc{overflow:hidden}
.sa-cvh{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--line-2);flex-wrap:wrap}
.sa-cvh b{display:block;font-size:14px}.sa-cvh small{display:block;font-size:11.5px;color:var(--ink-3)}
.sa-cvh .sel-wrap select{max-width:190px;height:32px}
.sa-cvc .sa-canvas{border:0;border-radius:0;padding:14px;background:repeating-linear-gradient(0deg,transparent 0 23px,rgba(31,78,156,.035) 23px 24px),repeating-linear-gradient(90deg,transparent 0 23px,rgba(31,78,156,.035) 23px 24px),var(--bg)}
.sa-canvas.as{background:var(--bg)}
.sa-cvc .fbar{zoom:.9}
.sa-cvk,.sa-cv{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;zoom:.86}
.sa-cvk{margin-bottom:12px}
.sa-wc{position:relative;min-width:0;border-radius:var(--r)}
.sa-wc.s1{grid-column:span 1}.sa-wc.s2{grid-column:span 2}.sa-wc.s3{grid-column:span 3}.sa-wc.s4{grid-column:span 4}
.sa-wc > .w,.sa-wc > .w > .kpi,.sa-wc > .card{height:100%}
.sa-wov{position:absolute;inset:0;z-index:2;border-radius:var(--r);cursor:pointer;transition:box-shadow .15s}
.sa-wc:hover .sa-wov{box-shadow:inset 0 0 0 2px #9DB6DF}
.sa-wc.sel .sa-wov{box-shadow:inset 0 0 0 2.5px var(--brand),0 0 0 4px var(--brand-t)}
.sa-wtb{position:absolute;top:-13px;right:10px;z-index:3;display:none;align-items:center;gap:2px;padding:2px 4px;border-radius:10px;background:var(--card);box-shadow:var(--shadow-2);border:1px solid var(--line)}
.sa-wc:hover .sa-wtb,.sa-wc.sel .sa-wtb{display:flex}
.sa-spn{display:inline-flex;gap:1px;margin:0 3px;padding:2px;border-radius:7px;background:var(--sunk-2)}
.sa-spn button{width:20px;height:20px;border-radius:5px;font-size:11px;font-weight:700;color:var(--ink-2)}
.sa-spn button.on{background:var(--brand);color:#fff}
.sa-add{grid-column:span 2;border:1.5px dashed #BCC6D4;border-radius:var(--r);min-height:150px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:var(--ink-3);background:rgba(255,255,255,.55)}
.sa-add > span{display:flex;align-items:center;gap:6px;font-weight:600;font-size:13px}
.sa-add div{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
.sa-add button{height:28px;padding:0 10px;border-radius:8px;border:1px solid var(--line);background:var(--card);font-size:12px;font-weight:600;color:var(--brand-dd)}
.sa-add button:hover{border-color:var(--brand)}
.sa-asbar{display:flex;align-items:center;gap:8px;padding:8px 12px;margin-bottom:12px;border-radius:10px;background:#101828;color:#fff;font-size:12.5px}
.sa-asbar .i{width:16px;height:16px;color:#9CC1F5}
.sa-asbar span{flex:1;min-width:0}
.sa-asbar em{font-style:normal;font-weight:600;color:#F6B878;white-space:nowrap}
.sa-props .field .lbl{font-size:12px}
.sa-props .sa-sel{height:34px}
.sa-props .inp input{height:36px}
.sa-okbar{display:flex;align-items:center;gap:12px;padding:12px 16px;border-radius:14px;background:linear-gradient(90deg,#0F6B3B,#15834A);color:#fff;flex-wrap:wrap}
.sa-okbar > .i{width:24px;height:24px}
.sa-okbar b{display:block}.sa-okbar small{display:block;color:#D4F0DF;font-size:12px}
@media (max-width:1280px){.sa-bld{grid-template-columns:190px minmax(0,1fr)}.sa-br{grid-column:1/-1;position:static;max-height:none}.sa-tpls{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:1100px){.sa-allow{position:static}.sa-bgrp{grid-template-columns:1fr}}
`;
document.head.appendChild(css);

/* ---------- module-owned sample data (Go-Live screens) ---------- */
DB.embeds = DB.embeds || [
  { id: 'EMB-0007', dash: 'D-NABH', acct: 'u-mohfw', domain: 'quality.mohfw.gov.in', expiry: '2026-12-06', created: '2026-09-12', by: 'Vikram Sethi', token: 'emb_9Qx2LmT4', status: 'Active', views: 1284 },
  { id: 'EMB-0009', dash: 'D-STATE', acct: 'u-mh', domain: 'qualitydashboard.maharashtra.gov.in', expiry: '2027-06-30', created: '2026-10-03', by: 'Vikram Sethi', token: 'emb_Rk7vN0aP', status: 'Active', views: 862 },
  { id: 'EMB-0004', dash: 'D-NAT', acct: 'u-msme', domain: 'msme.gov.in', expiry: '2026-10-31', created: '2026-05-02', by: 'Vikram Sethi', token: 'emb_3Hc8Yp1W', status: 'Expired', views: 3410, stopped: '2026-11-01T00:00' }
];
DB.delegations = DB.delegations || [
  { board: 'NABL', admins: ['u-ba'], areas: { users: true, dashboards: true, rules: true }, since: '2026-03-01', by: 'Vikram Sethi' },
  { board: 'NABCB', admins: ['u-cb'], areas: { users: true, dashboards: true, rules: false }, since: '2026-06-15', by: 'Vikram Sethi' }
];
const delegation = b => DB.delegations.find(d => d.board === b);
const delegated = (b, area) => { const d = delegation(b); return !!(d && d.areas[area]); };
DB.reviews = DB.reviews || {
  cycle: 'H2 2026 (Jul–Dec)', due: '2026-12-15', opened: '2026-11-15',
  boards: {
    NABL: { reviewer: 'u-ba', status: 'In progress', decisions: { 'u-co': { d: 'keep' }, 'u-sv': { d: 'keep' } } },
    NABH: { reviewer: 'u-nh', status: 'Not started', decisions: {} },
    NABCB: { reviewer: 'u-cb', status: 'Certified', decisions: {}, cert: { by: 'Harish Agarwal', t: '2026-11-24T16:10' } },
    NABET: { reviewer: 'u-sa', status: 'Not started', decisions: {} },
    NBQP: { reviewer: 'u-sa', status: 'Certified', decisions: {}, cert: { by: 'Vikram Sethi', t: '2026-11-21T11:30' } },
    NDIE: { reviewer: 'u-ndie', status: 'In progress', decisions: {} },
    PADD: { reviewer: 'u-pd', status: 'Certified', decisions: {}, cert: { by: 'Rahul Verma', t: '2026-11-26T15:45' } }
  },
  reminders: [{ t: '2026-11-29T10:00', text: 'Reminder sent to reviewers of NABL, NABH, NABET and NDIE (due 15 Dec 2026)' }]
};
DB.users.forEach(u => { if (u.status === 'Active' && !u.invite) u.invite = { sent: u.created + 'T10:00', used: u.created + 'T11:20' }; });

/* ---------- shared helpers: rules, scopes, field rendering ---------- */
const listTxt = (a, f, all) => a === '*' ? all : !a || !a.length ? 'none' : a.length <= 3 ? a.map(f).join(', ') : a.slice(0, 2).map(f).join(', ') + ` +${a.length - 2} more`;
const ruleTxt = r => {
  if (!r) return 'No rule (default deny)';
  if (r.boards !== '*' && !r.boards.length) return 'Nothing (no Board selected)';
  const parts = [r.boards === '*' ? 'All Boards' : r.boards.join(', ')];
  if (r.schemes !== '*' && r.schemes.length) parts.push(listTxt(r.schemes, schShort));
  parts.push(r.states === '*' ? 'all States' : listTxt(r.states, c => (DB.state(c) || {}).name || c));
  if (r.sectors !== '*') parts.push('sectors: ' + listTxt(r.sectors, c => (DB.sector(c) || {}).name || c));
  const f = r.fields || {}, hid = DB.FIELDS.filter(x => f[x.id] === 'hide').map(x => x.id), msk = DB.FIELDS.filter(x => f[x.id] === 'mask').map(x => x.id);
  if (hid.length) parts.push(hid.join(', ') + ' hidden'); if (msk.length) parts.push(msk.join(', ') + ' masked');
  if (!hid.length && !msk.length) parts.push('all fields shown');
  return parts.join(' · ');
};
const tmpScope = (roles, rule) => DB.scope({ id: 'sa~' + roles.join('+') + '~' + JSON.stringify(rule), name: 'preview', roles, rule });
const ceiling = (roles, bs) => { const r = roles.length ? DB.effRule({ id: 'c', roles, rule: null }) : null; if (r && bs) r.boards = r.boards === '*' ? [bs] : r.boards.filter(b => b === bs); return r; };
const fvx = (sc, g, v) => { const m = sc.mode(g); return m === 'hide' ? UI.restricted() : m === 'mask' ? `<span class="masked">${esc(App.mask(v))}</span>` : esc(v == null || v === '' ? '—' : v); };
const modeTag = m => m === 'show' ? UI.tag('Show', 'ok', 'eye') : m === 'mask' ? UI.tag('Mask', 'warn', 'eyeoff') : UI.tag('Hide', 'bad', 'lock');
const accessCell = u => {
  if (u.status === 'Closed') return '<span class="faint">Closed · kept for audit</span>';
  const r = DB.effRule(u);
  if (!r) return UI.tag('Default deny · sees nothing', 'bad', 'lock');
  return `<span class="sa-note" style="color:var(--ink-2)">${esc(ruleTxt(r))}</span>${u.rule ? '' : '<small>From role rule</small>'}`;
};
const validity = u => {
  if (!u.to) return `<span class="sa-nw muted">No end date</span><small>from ${App.fd(u.from)}</small>`;
  const left = DB.days(DB.TODAY, u.to);
  return `<span class="sa-nw">to <b>${App.fd(u.to)}</b></span>${left < 0 ? '<small style="color:var(--red-ink)">Validity ended</small>' : left <= 30 ? `<small style="color:var(--amber-ink);font-weight:600">Expires in ${left} day${left === 1 ? '' : 's'}</small>` : `<small>from ${App.fd(u.from)}</small>`}`;
};
const sessions = u => {
  if (!u._ses) { const h = hash(u.id), act = u.status === 'Active' && u.lastLogin && DB.days(u.lastLogin) <= 3;
    u._ses = act ? [{ dev: 'Chrome 131 · Windows 11', ip: `10.24.${h % 200}.${h % 97}`, t: u.lastLogin + 'T09:' + String(10 + h % 40), on: true }].concat(h % 3 ? [{ dev: 'DQI web app (PWA) · Android', ip: `49.36.${h % 180}.${h % 61}`, t: u.lastLogin + 'T18:' + String(10 + h % 45), on: true }] : []) : []; }
  return u._ses;
};
const endSessions = u => { const open = sessions(u).filter(s => s.on); open.forEach(s => { s.on = false; s.ended = App.nowISO(); }); return open.length; };
const notDelegated = area => UI.ph({ title: 'Not delegated' }) + UI.card({ body: UI.empty('lock', `${area} administration is not delegated to your Board`, 'The QCI Super Administrator decides which areas a Board administrator may manage (Super Admin #17). Ask the DQI cell to delegate it.') });
const notFound = (what, back) => UI.ph({ title: what + ' not found', back }) + UI.card({ body: UI.empty('search', 'Nothing here', 'It may be outside your Board, or it no longer exists.') });

/* overlays that re-render themselves after a select changes (core binds inputs to App.ui; we refresh the open drawer/modal) */
let cur = null;
const PICK = {};
document.addEventListener('change', e => {
  const el = e.target; if (!el || !el.dataset) return;
  if (el.dataset.saNav !== undefined) { App.go(el.value); return; }
  if (el.dataset.saPick) { const f = PICK[el.dataset.saPick]; if (f) setTimeout(() => f(el.value, el), 0); return; }
  if (el.dataset.saRe !== undefined) setTimeout(() => cur && cur(), 0);
});

/* ---------- System #15: time-bound account expiry (runs whenever the console renders) ---------- */
const runExpiry = () => {
  DB.users.forEach(u => {
    if (u.status === 'Active' && u.to && u.to < DB.TODAY) {
      u.status = 'Suspended'; u.suspendReason = 'Validity ended (automatic)'; const n = endSessions(u); DB.bump();
      App.sysAudit({ module: 'Accounts', action: `Suspended time-bound account (validity ended ${App.fd(u.to)})${n ? ' · ended ' + n + ' session(s)' : ''}`, ref: u.name, old: 'Active', new: 'Suspended', board: u.board });
    }
  });
};

/* =====================================================================
   #1–3  USERS (Super Admin #1–3 · Board Admin #1)
   ===================================================================== */
const usersPage = () => {
  const bs = BS(); runExpiry();
  if (bs && !delegated(bs, 'users')) return notDelegated('User');
  const q = App.get('sa.u.q', '').toLowerCase(), st = App.get('sa.u.st', 'all'), ot = App.get('sa.u.ot', ''), bf = App.get('sa.u.b', ''), rf = App.get('sa.u.r', '');
  const all = usersIn(bs);
  const n = s => all.filter(u => u.status === s).length;
  const rows = all.filter(u => (st === 'all' || u.status === st) && (!ot || u.orgType === ot) && (!bf || u.board === bf) && (!rf || rolesOf(u).includes(rf)) && (!q || (u.name + ' ' + u.email + ' ' + u.org + ' ' + u.title).toLowerCase().includes(q)))
    .sort(userSort(App.get('sa.u.sort', 'new')));
  const expiring = all.filter(u => u.to && u.status === 'Active' && DB.days(DB.TODAY, u.to) <= 30);
  const tb = all.filter(u => u.to).sort((a, b) => a.to.localeCompare(b.to));
  return UI.ph({ eyebrow: bs ? `Delegated administration · ${bs} only` : UI.uc(2), title: bs ? `Board Users · ${bs}` : 'Users',
      sub: bs ? `Create and manage ${bs} accounts. Only Board-level roles can be given; central and privileged roles stay with the QCI Super Administrator (A-07).` : 'Create, edit and manage every DQI account. A new account sees no data until a data-access rule is assigned (default deny, A-04).',
      actions: UI.btn('Access report', { act: 'sa.accRep', icon: 'download' }) + UI.btn('Bulk upload', { act: 'sa.bulk', icon: 'upload' }) + UI.btn('New user', { act: 'sa.newUser', kind: 'primary', icon: 'plus' }) })
    + `<div class="sa-strip">${UI.mini('Users', App.num(all.length))}${UI.mini('Active', n('Active'), 'ok')}${UI.mini('Pending access', n('Pending access'), n('Pending access') ? 'warn' : '')}${UI.mini('Suspended', n('Suspended'), n('Suspended') ? 'bad' : '')}${UI.mini('Closed', n('Closed'))}${UI.mini('Expiring ≤ 30 days', expiring.length, expiring.length ? 'warn' : '')}</div>`
    + UI.card({ flush: true, body: `<div style="padding:14px 20px 0">${UI.toolbar(UI.search('sa.u.q', 'Search name, email, organisation') + UI.seg('sa.u.st', [['all', 'All', all.length], ['Active', 'Active'], ['Pending access', 'Pending access'], ['Suspended', 'Suspended'], ['Closed', 'Closed']], 'all'),
          UI.select('sa.u.r', [['', 'All roles']].concat(DB.roles.filter(r => !bs || BOARD_ROLES.includes(r.id)).map(r => [r.id, r.name]))) + UI.select('sa.u.ot', [['', 'All organisation types']].concat(ORG_TYPES)) + (bs ? '' : UI.select('sa.u.b', [['', 'All Boards']].concat(DB.boards.map(b => b.id)))) + SORT_SEL('sa.u.sort'))}</div>`
        + UI.table({ cls: 'dense', scroll: 620, rows, empty: 'No users match', rowGo: u => H('user/' + u.id), cols: [
          { l: 'User', r: u => UI.who(u.name, u.email) },
          { l: 'Organisation', w: '15%', r: u => `<b>${esc(u.org)}</b><small>${esc(u.orgType)}${u.board ? ' · ' + esc(u.board) : ''}</small>` },
          { l: 'Role(s)', r: u => u.roles.length ? u.roles.map(r => `<div>${esc(roleName(r))}</div>`).join('') : (u.pendingRoles || []).length ? u.pendingRoles.map(r => `<div class="muted">${esc(roleName(r))}</div>`).join('') + '<small>Awaiting access rule</small>' : '<span class="faint">None</span>' },
          { l: 'Data access', w: '26%', r: accessCell },
          { l: 'Created', cls: 'nw', r: u => App.fd(u.created) },
          { l: 'Validity', r: validity },
          { l: 'Last login', r: u => `<span class="sa-nw ${u.lastLogin && DB.days(u.lastLogin) > 90 ? 'faint' : ''}">${u.lastLogin ? App.fd(u.lastLogin) : 'Never'}</span>${u.lastLogin && DB.days(u.lastLogin) > 90 ? '<small>Inactive > 90 days</small>' : ''}` },
          { l: 'Status', r: u => stChip(u.status) }] }) })
    + `<div class="grid g2 mt">`
    + UI.card({ title: 'Time-bound accounts', icon: 'clock', sub: 'System #15 · reminder 7 days before expiry to the user and the administrator; suspended automatically after the date', body:
        (tb.length ? UI.table({ cls: 'dense', rows: tb, rowGo: u => H('user/' + u.id), cols: [
          { l: 'Account', r: u => `<b>${esc(u.name)}</b><small>${esc(u.org)}</small>` },
          { l: 'Valid to', r: u => `<b>${App.fd(u.to)}</b><small>${DB.days(DB.TODAY, u.to) >= 0 ? DB.days(DB.TODAY, u.to) + ' days left' : 'ended'}</small>` },
          { l: 'Reminder (T−7)', r: u => { const rd = DB.add(u.to, -7); return u.status !== 'Active' ? '<span class="faint">—</span>' : rd <= DB.TODAY ? `${UI.tag('Sent', 'ok', 'send')}<small>${App.fds(rd)} · user + administrator</small>` : `<span class="muted">${App.fds(rd)}</span><small>Scheduled</small>`; } },
          { l: 'Auto-suspend', r: u => u.status === 'Suspended' && /automatic/.test(u.suspendReason || '') ? UI.chip('Suspended') : u.status === 'Active' ? `<span>${App.fds(DB.add(u.to, 1))}, 00:05</span><small>unless validity is extended</small>` : '<span class="faint">—</span>' }] }) : UI.empty('clock', 'No time-bound accounts', ''))
        + `<div class="stack-8 mt-8">${tb.filter(u => u.status === 'Active' && DB.add(u.to, -7) <= DB.TODAY).map(u => UI.sys(`Expiry reminder sent to ${esc(u.name)} and the administrator · account valid until ${App.fd(u.to)}`, DB.add(u.to, -7) + 'T08:00')).join('')}
          ${UI.sys('Daily expiry check at 00:05 IST · next run ' + App.fd(DB.add(DB.TODAY, 1)) + ' · accounts past their date are suspended and logged')}</div>` })
    + UI.card({ title: 'Default deny', icon: 'lock', sub: 'Super Admin #1 · A-04', body: `<div class="stack-8">
        ${UI.callout('info', 'New accounts start with no data access', 'Saving a new user sends an activation link. Until a data-access rule is assigned in Access Rules, the account is "Pending access" and every dashboard, list, search, export and API returns nothing.')}
        ${all.filter(u => u.status === 'Pending access').map(u => `<div class="between"><span>${UI.who(u.name, u.org + ' · created ' + App.fd(u.created), 30)}</span><span class="row">${UI.tag('Sees nothing', 'bad', 'lock')}${UI.btn('Assign access', { go: H('access/user/' + u.id), sm: true, kind: 'soft', icon: 'shield' })}</span></div>`).join('') || UI.empty('checkc', 'Every account has an access rule', '')}</div>` })
    + `</div>`;
};

/* ---------- user detail (#1, #3) ---------- */
const userPage = ([id]) => {
  runExpiry();
  const u = DB.user(id), bs = BS();
  if (!u || synthetic(u) || (bs && u.board !== bs)) return notFound('User', H('users'));
  const r = DB.effRule(u), sc = DB.scope(u), ses = sessions(u);
  const hist = DB.audit.filter(a => a.ref === u.name || (a.ref || '').startsWith(u.name + ' ')).slice(0, 12);
  const acts = [];
  if (u.status !== 'Closed') acts.push(UI.btn('Edit', { act: 'sa.editUser', data: { id: u.id }, icon: 'edit' }));
  if (u.status === 'Pending access') acts.push(UI.btn('Assign access rule', { go: H('access/user/' + u.id), kind: 'primary', icon: 'shield' }));
  if (u.status === 'Suspended') acts.push(UI.btn('Activate', { act: 'sa.activate', data: { id: u.id }, kind: 'primary', icon: 'checkc' }));
  if (u.status === 'Active' || u.status === 'Pending access') acts.push(UI.btn('Suspend', { act: 'sa.suspend', data: { id: u.id }, kind: 'danger-soft', icon: 'ban' }));
  if (u.status !== 'Closed') acts.push(UI.btn('Close account', { act: 'sa.close', data: { id: u.id }, kind: 'danger-soft', icon: 'x' }));
  if (!bs && u.status !== 'Closed') acts.push(UI.btn('View as user', { go: H('viewas/' + u.id), icon: 'eye' }));
  return UI.ph({ back: H('users'), eyebrow: UI.uc(2) + ' &nbsp;' + stChip(u.status), title: esc(u.name), sub: esc((u.title ? u.title + ' · ' : '') + u.org), actions: acts.join('') })
    + (u.status === 'Closed' ? UI.callout('neutral', 'Closed account · kept for audit', `Closed on ${App.fd(u.closedOn)} — ${esc(u.closeReason || '')}. The login is blocked, sessions were ended, and the account and email cannot be reused.`, 'lock') + '<div class="mt"></div>' : '')
    + (u.status === 'Suspended' ? UI.callout('bad', 'Suspended · login blocked', esc(u.suspendReason || '') + (u.suspendedOn ? ' · ' + App.fdt(u.suspendedOn) : ''), 'ban') + '<div class="mt"></div>' : '')
    + (u.status === 'Pending access' ? `<div class="sa-deny mb">${UI.i('lock')}<div><b>Pending access · default deny</b><small>This account has no data-access rule yet, so DQI shows it nothing — no dashboards, lists, search results, exports or API data. Assign a rule to activate it.</small></div><span class="sp"></span>${UI.btn('Assign access rule', { go: H('access/user/' + u.id), kind: 'primary', sm: true, icon: 'shield' })}</div>` : '')
    + `<div class="grid g-21">
      <div class="stack-14">
        ${UI.card({ title: 'Account', icon: 'user', sub: 'Super Admin #1 · every field of the account form', body: UI.kv([
          ['Name', esc(u.name)], ['Designation', esc(u.title || '—')], ['Official email', `<span class="mono">${esc(u.email)}</span>`], ['Mobile', `<span class="mono">+91 ${esc(u.mobile)}</span>`],
          ['Organisation type', esc(u.orgType)], ['Organisation name', esc(u.org)], ['Board / division', u.board ? UI.board(u.board) : '—'], ['Role(s)', (u.roles.length ? u.roles : u.pendingRoles || []).map(x => esc(roleName(x))).join('<br>') + (!u.roles.length && (u.pendingRoles || []).length ? '<br><small class="faint">Granted when access is assigned</small>' : '') || '—'],
          ['Valid from', App.fd(u.from)], ['Valid to', u.to ? App.fd(u.to) + (TIMEBOUND.includes(u.orgType) ? ' <small class="faint">(mandatory for ' + esc(u.orgType) + ')</small>' : '') : 'No end date'],
          ['Status', stChip(u.status)], ['MFA', rolesOf(u).some(x => (DB.role(x) || {}).mfa) ? 'Required by role' : 'Not required'], ['Created', App.fd(u.created)], ['Last login', u.lastLogin ? App.fd(u.lastLogin) : 'Never']], 2) })}
        ${UI.card({ title: 'Effective data access', icon: 'shield', sub: 'Union of the role rules, narrowed by the user rule (A-04) · applied by the central access engine', actions: u.status !== 'Closed' ? UI.btn(u.rule ? 'Edit user rule' : 'Add user rule', { go: H('access/user/' + u.id), sm: true, kind: 'soft', icon: 'shield' }) : '', body: !r
          ? `<div class="sa-deny">${UI.i('lock')}<div><b>Sees nothing</b><small>No role and no rule: every screen returns an empty result.</small></div></div>`
          : `<div class="stack-8"><div class="muted">${esc(ruleTxt(r))}</div>
             <div class="row wrap">${UI.mini('Boards', sc.boards.length)}${UI.mini('Schemes', sc.schemes.length)}${UI.mini('Applications', App.num(sc.apps.length))}${UI.mini('Entities', App.num(sc.entities.length))}${UI.mini('Certificates', App.num(sc.certs.length))}</div>
             <div class="row wrap">${DB.FIELDS.map(f => `<span class="pill" ${tip(f.name + '\n' + f.desc)}>${esc(FSHORT[f.id])}: ${r.fields[f.id] === 'show' ? '<b class="sa-ok">Show</b>' : r.fields[f.id] === 'mask' ? '<b style="color:var(--amber-ink)">Mask</b>' : '<b style="color:var(--red-ink)">Hidden</b>'}</span>`).join('')}</div></div>` })}
        ${UI.card({ title: 'Account history', icon: 'history', sub: 'From the audit log (Super Admin #21)', body: hist.length ? UI.timeline(hist.map(a => ({ title: esc(a.action), sub: a.old !== '—' || a.new !== '—' ? `${esc(a.old)} → <b>${esc(a.new)}</b>` : '', actor: a.user, t: a.t, tone: a.user === 'System' ? 'ok' : 'neutral' }))) : UI.empty('history', 'No changes recorded yet', '') })}
      </div>
      <div class="stack-14">
        ${UI.card({ title: 'Sessions', icon: 'globe', sub: 'Suspending or closing ends every open session (Super Admin #3)', body: ses.length ? ses.map(s => `<div class="sa-sess ${s.on ? '' : 'ended'}">${UI.i(s.dev.includes('Android') ? 'phone' : 'globe')}<span class="sp"><b>${esc(s.dev)}</b><small class="faint" style="display:block">${esc(s.ip)} · signed in ${App.fdt(s.t)}</small></span>${s.on ? UI.chip('Active') : `<span class="faint" style="font-size:12px">Ended ${App.ft(s.ended)}</span>`}</div>`).join('') : UI.empty('globe', 'No open sessions', '') })}
        ${UI.card({ title: 'Activation', icon: 'mail', body: u.invite ? (u.invite.used ? UI.sys(`Activation link used · account activated`, u.invite.used) : UI.sys(`Activation link sent to <b>${esc(u.email)}</b> · valid 72 hours · not yet used`, u.invite.sent)) : UI.sys('Account created before activation links (migrated)') })}
        ${u.to || TIMEBOUND.includes(u.orgType) ? UI.card({ title: 'Time-bound validity', icon: 'clock', sub: 'System #15', body: `<div class="stack-8">${UI.kv([['Valid until', u.to ? `<b>${App.fd(u.to)}</b>` : '—'], ['Days left', u.to ? Math.max(0, DB.days(DB.TODAY, u.to)) : '—']], 2)}
          ${u.to ? (DB.add(u.to, -7) <= DB.TODAY ? UI.sys('Expiry reminder sent to the user and the administrator', DB.add(u.to, -7) + 'T08:00') : UI.sys('Reminder scheduled for ' + App.fd(DB.add(u.to, -7)) + ' (7 days before expiry)')) : ''}
          ${u.to && u.status === 'Active' ? UI.sys(`Will be suspended automatically on ${App.fd(DB.add(u.to, 1))} at 00:05 unless the validity is extended`) : ''}
          ${u.status !== 'Closed' ? UI.btn('Extend validity', { act: 'sa.editUser', data: { id: u.id }, sm: true, icon: 'calendar' }) : ''}</div>` }) : ''}
        ${UI.card({ title: 'Dashboards this user sees', icon: 'grid', body: (() => { const ds = Dash.forUser(u); return ds.length ? ds.map(d => `<div class="between" style="padding:5px 0"><span>${esc(d.name)}</span><small class="faint">${(d.users || []).includes(u.id) ? 'Named user' : 'Via role'}</small></div>`).join('') : '<span class="faint">None assigned</span>'; })() })}
      </div></div>`;
};

/* ---------- create / edit drawer (#1, Board Admin #1) ---------- */
const userSort = k => k === 'old' ? (a, b) => (a.created || '').localeCompare(b.created || '') || a.name.localeCompare(b.name)
  : k === 'name' ? (a, b) => a.name.localeCompare(b.name) : (a, b) => (b.created || '').localeCompare(a.created || '') || a.name.localeCompare(b.name);
const SORT_SEL = k => UI.select(k, [['new', 'Sort: newest created'], ['old', 'Sort: oldest created'], ['name', 'Sort: name A–Z']], { def: 'new' });
const UF = { id: null, roles: [], err: {} };
const ufOpen = (u) => {
  const bs = BS();
  UF.id = u ? u.id : null; UF.roles = u ? rolesOf(u).slice() : []; UF.err = {};
  const set = (k, v) => { App.ui['sa.uf.' + k] = v; };
  set('name', u ? u.name : ''); set('title', u ? u.title || '' : ''); set('email', u ? u.email : ''); set('mobile', u ? u.mobile : '');
  set('ot', u ? u.orgType : bs ? 'Board' : 'External regulator'); set('org', u ? u.org : bs || ''); set('board', u ? u.board || '' : bs || '');
  set('from', u ? u.from : DB.TODAY); set('to', u ? u.to || '' : ''); set('status', u ? u.status : 'Pending access'); set('reason', '');
  cur = ufDrawer; ufDrawer(false);
};
const ufDrawer = (keep = true) => {
  const bs = BS(), u = UF.id ? DB.user(UF.id) : null, g = k => App.get('sa.uf.' + k, ''), E = UF.err;
  const ot = g('ot'), tb = TIMEBOUND.includes(ot), boardOrg = ot === 'Board' || ot === 'Division';
  const orgOpts = bs ? [bs] : DB.orgOptions(ot).concat(u && u.orgType === ot && u.org && !DB.orgOptions(ot).includes(u.org) ? [u.org] : []);
  if (!orgOpts.includes(g('org'))) App.ui['sa.uf.org'] = orgOpts.length === 1 ? orgOpts[0] : '';
  if (boardOrg) App.ui['sa.uf.board'] = App.ui['sa.uf.org'];
  const F = (o) => UI.field(Object.assign({}, o, { cls: E[o.k.slice(6)] ? 'err' : '', hint: E[o.k.slice(6)] ? `<span style="color:var(--red-ink)">${E[o.k.slice(6)]}</span>` : o.hint || '' }));
  const roles = DB.roles.filter(r => !r.inactive || UF.roles.includes(r.id)).map(r => { const allowed = !bs || BOARD_ROLES.includes(r.id); const on = UF.roles.includes(r.id);
    return `<button type="button" class="sa-role-row ${on ? 'on' : ''}" ${allowed ? `data-act="sa.ufRole" data-r="${r.id}"` : 'disabled'} ${allowed ? '' : tip('Central / privileged role\nOnly the QCI Super Administrator can grant it (A-07)')}><span class="bx">${UI.i('check')}</span><span class="sp"><b>${esc(r.id === 'board_ceo' && bs ? 'Board viewer (CEO / Director)' : r.name)}</b><small>${esc(r.desc)} · ${DB.PERMS.filter(([k]) => r.perms[k]).map(p => p[1].toLowerCase()).join(', ')}${r.mfa ? ' · MFA' : ''}</small></span>${allowed ? '' : `<span class="sa-lock">${UI.i('lock')}Central</span>`}</button>`; }).join('');
  const statusCtl = !u ? F({ l: 'Status', k: 'sa.uf.status', v: 'Pending access', lock: 'Set by the system', hint: 'Becomes Active when a data-access rule is assigned (default deny)' })
    : u.status === 'Pending access' ? F({ l: 'Status', k: 'sa.uf.status', lock: 'Pending access', hint: 'Assign a data-access rule to activate the account' })
    : F({ l: 'Status', k: 'sa.uf.status', opts: ['Active', 'Suspended', 'Closed'], attrs: 'data-sa-re' });
  const needReason = u && ['Suspended', 'Closed'].includes(g('status')) && g('status') !== u.status;
  App.drawer({ keep, width: 640, title: u ? 'Edit user · ' + esc(u.name) : bs ? `New ${bs} user` : 'New user', sub: u ? 'Super Admin #1 & #3 · modify roles / validity / status' : (bs ? `Board Admin #1 · the account is limited to ${bs} data` : 'Super Admin #1 · an activation link is sent on save; the account sees no data until a rule is assigned'),
    body: `<div class="form-grid">
      ${F({ l: 'Name', k: 'sa.uf.name', req: true, ph: 'e.g. Ritu Agarwal' })}
      ${F({ l: 'Designation', k: 'sa.uf.title', ph: 'e.g. Director' })}
      ${F({ l: 'Official email', k: 'sa.uf.email', req: true, ph: 'name@gov.in', ic: 'mail', lock: u ? 'Cannot be changed' : false })}
      ${F({ l: 'Mobile', k: 'sa.uf.mobile', pre: '+91', ph: '10-digit mobile' })}
      ${F({ l: 'Organisation type', k: 'sa.uf.ot', req: true, opts: bs ? ['Board'] : ORG_TYPES, attrs: 'data-sa-re', lock: bs ? `${bs} only` : false })}
      ${F({ l: boardOrg ? (ot === 'Division' ? 'Division' : 'Board') : 'Organisation name', k: 'sa.uf.org', req: true, opts: orgOpts.length === 1 ? null : [['', 'Select…']].concat(orgOpts.map(o => boardOrg ? [o, o + ' · ' + DB.board(o).full] : o)), lock: bs ? 'Your Board' : orgOpts.length === 1 ? 'Fixed for ' + ot : false, hint: bs || orgOpts.length === 1 ? '' : 'Picked from the organisation master, so names stay consistent' })}
      ${F({ l: 'Account valid from', k: 'sa.uf.from', type: 'date', req: tb })}
      ${F({ l: 'Account valid to', k: 'sa.uf.to', type: 'date', req: tb, hint: tb ? `Mandatory for ${ot} accounts · suspended automatically after this date` : 'Optional · leave empty for no end date' })}
      ${statusCtl}
      ${needReason ? `<div class="full">${F({ l: `Reason for ${g('status') === 'Closed' ? 'closing' : 'suspending'}`, k: 'sa.uf.reason', type: 'textarea', req: true, rows: 2, ph: 'Recorded in the audit log' })}</div>` : ''}
      <div class="full"><span class="lbl" style="font-size:12.5px;font-weight:600;color:var(--ink-2)">Role(s)<i class="req">*</i></span>
        ${E.roles ? `<div style="color:var(--red-ink);font-size:12px;margin:4px 0">${E.roles}</div>` : ''}
        <div class="mt-8">${roles}</div>
        <p class="sa-note mt-8">${bs ? 'Board administrators can give Board-level roles only (Board officer, case officer, supervisor, Board viewer).' : 'Permissions of the selected roles apply at once. Data visibility comes from the data-access rule (Access Rules).'}</p></div>
    </div>`,
    foot: `<span class="sa-note sp">${u ? 'Changes are recorded in the audit log with before / after values.' : UI.i('lock') + ' Default deny: no data until a rule is assigned.'}</span>` + UI.btn('Cancel', { attrs: 'data-close="drawer"' }) + UI.btn(u ? 'Save changes' : 'Create user & send activation link', { act: 'sa.ufSave', kind: 'primary', icon: u ? 'check' : 'send' }) });
};
App.act('sa.newUser', () => ufOpen(null));
App.act('sa.editUser', el => ufOpen(DB.user(el.dataset.id)));
App.act('sa.ufRole', el => { const r = el.dataset.r; UF.roles = UF.roles.includes(r) ? UF.roles.filter(x => x !== r) : UF.roles.concat(r); delete UF.err.roles; ufDrawer(); });
const lifecycle = (u, to, reason) => {
  const prev = u.status;
  if (to === 'Suspended' || to === 'Closed') {
    const n = endSessions(u);
    u.status = to; if (to === 'Suspended') { u.suspendReason = reason; u.suspendedOn = App.nowISO(); } else { u.closeReason = reason; u.closedOn = App.nowISO().slice(0, 10); }
    DB.bump();
    App.audit({ module: 'Users', action: to === 'Closed' ? 'Closed account' : 'Suspended account', ref: u.name, old: prev, new: to + ' · ' + reason, board: u.board });
    App.sysAudit({ module: 'Sessions', action: `Ended ${n} open session${n === 1 ? '' : 's'} and blocked login`, ref: u.name, old: n + ' active', new: '0 active', board: u.board });
    App.toast(to === 'Closed' ? 'Account closed' : 'Account suspended', 'ok', `${n} open session${n === 1 ? '' : 's'} ended · login blocked${to === 'Closed' ? ' · kept for audit, cannot be reused' : ''}`);
  } else if (to === 'Active') {
    u.status = 'Active'; delete u.suspendReason; DB.bump();
    App.audit({ module: 'Users', action: 'Activated account', ref: u.name, old: prev, new: 'Active', board: u.board });
    App.toast('Account activated', 'ok', 'The user can sign in again');
  }
};
App.act('sa.ufSave', () => {
  const bs = BS(), u = UF.id ? DB.user(UF.id) : null, g = k => String(App.get('sa.uf.' + k, '') || '').trim(), E = UF.err = {};
  const ot = g('ot'), email = g('email').toLowerCase();
  if (!g('name')) E.name = 'Name is required';
  if (!u) {
    if (!email) E.email = 'Official email is required';
    else if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(email)) E.email = 'Enter a valid email address';
    else { const dup = DB.users.find(x => x.email.toLowerCase() === email); if (dup) E.email = dup.status === 'Closed' ? 'This email belongs to a closed account and cannot be reused' : `Duplicate user: ${dup.name} already uses this email`; }
  }
  if (g('mobile') && !/^[6-9]\d{9}$/.test(g('mobile'))) E.mobile = 'Enter a 10-digit Indian mobile number';
  if (!g('org')) E.org = (ot === 'Board' || ot === 'Division') ? 'Select the ' + ot.toLowerCase() : 'Select the organisation';
  if (TIMEBOUND.includes(ot) && !g('from')) E.from = 'Mandatory for ' + ot + ' accounts';
  if (TIMEBOUND.includes(ot) && !g('to')) E.to = 'Mandatory for ' + ot + ' accounts';
  if (g('to') && g('from') && g('to') <= g('from')) E.to = 'Must be after the start date';
  if (!UF.roles.length) E.roles = 'Select at least one role';
  if (bs && UF.roles.some(r => !BOARD_ROLES.includes(r))) E.roles = 'Board administrators cannot grant central or privileged roles';
  const newStatus = u ? g('status') : 'Pending access';
  if (u && ['Suspended', 'Closed'].includes(newStatus) && newStatus !== u.status && !g('reason')) E.reason = 'A reason is required';
  if (Object.keys(E).length) { ufDrawer(); App.toast('Please correct the highlighted fields', 'bad'); return; }
  const board = bs || ((ot === 'Board' || ot === 'Division') ? g('org') : null);
  if (!u) {
    const nu = { id: DB.uid('u'), name: g('name'), title: g('title') ? g('title') + ', ' + g('org') : g('org'), email, mobile: g('mobile') || '9' + String(hash(email)).slice(0, 9).padEnd(9, '0'), orgType: ot, org: g('org'), roles: [], pendingRoles: UF.roles.slice(),
      rule: bs ? DB.ALL({ boards: [bs] }) : null, status: 'Pending access', from: g('from') || DB.TODAY, to: g('to') || null, lastLogin: null, mfa: UF.roles.some(r => (DB.role(r) || {}).mfa), consent: null, board, dashboards: [], created: DB.TODAY, invite: { sent: App.nowISO(), used: null }, createdBy: App.user().name };
    DB.users.push(nu); DB.bump();
    App.audit({ module: 'Users', action: 'Created user account', ref: nu.name, old: '—', new: `${nu.orgType} · ${nu.org} · roles: ${UF.roles.map(roleName).join(', ')} · Pending access${nu.to ? ' · valid to ' + App.fd(nu.to) : ''}`, board });
    App.sysAudit({ module: 'Users', action: 'Sent activation link to ' + nu.email, ref: nu.name, board });
    App.notify({ users: [nu.id], title: 'Activate your DQI account', text: 'Link valid for 72 hours', tone: 'info' });
    App.closeDrawer(); cur = null;
    App.toast('User created · activation link sent', 'ok', `${esc(nu.name)} sees no data until a data-access rule is assigned (default deny)`);
    App.go(H('user/' + nu.id)); return;
  }
  const ch = [], o = [], n = [];
  const cmp = (lbl, a, b, f = x => x || '—') => { if ((a || '') !== (b || '')) { ch.push(lbl); o.push(lbl + ': ' + f(a)); n.push(lbl + ': ' + f(b)); } };
  cmp('Name', u.name, g('name')); cmp('Mobile', u.mobile, g('mobile')); cmp('Organisation type', u.orgType, ot); cmp('Organisation', u.org, g('org')); cmp('Board', u.board, board);
  cmp('Valid from', u.from, g('from'), App.fd); cmp('Valid to', u.to, g('to'), x => x ? App.fd(x) : 'no end date');
  const oldRoles = rolesOf(u).slice().sort().join(','), newRoles = UF.roles.slice().sort().join(',');
  if (oldRoles !== newRoles) { ch.push('Roles'); o.push('Roles: ' + rolesOf(u).map(roleName).join(', ')); n.push('Roles: ' + UF.roles.map(roleName).join(', ')); }
  Object.assign(u, { name: g('name'), mobile: g('mobile'), orgType: ot, org: g('org'), board, from: g('from'), to: g('to') || null });
  if (g('title')) u.title = g('title').includes(',') ? g('title') : g('title') + ', ' + g('org');
  if (oldRoles !== newRoles) { if (u.status === 'Pending access') u.pendingRoles = UF.roles.slice(); else u.roles = UF.roles.slice(); u.mfa = UF.roles.some(r => (DB.role(r) || {}).mfa); }
  if (ch.length) { DB.bump(); App.audit({ module: 'Users', action: 'Modified account (' + ch.join(', ') + ')', ref: u.name, old: o.join(' · '), new: n.join(' · '), board: u.board }); }
  if (newStatus !== u.status && newStatus !== 'Pending access') lifecycle(u, newStatus, g('reason'));
  else if (ch.length) App.toast('Changes saved', 'ok', (oldRoles !== newRoles && u.status === 'Active' ? 'New permissions apply at once · ' : '') + 'Recorded in the audit log');
  else App.toast('No changes to save', 'info');
  App.closeDrawer(); cur = null; App.render();
});
/* lifecycle (#3): suspend / close need a reason; activate needs an access rule */
const reasonModal = (u, to) => {
  App.ui['sa.lc.reason'] = '';
  App.modal({ size: 'sm', title: (to === 'Closed' ? 'Close account · ' : 'Suspend account · ') + esc(u.name),
    body: `<div class="stack-14">${UI.callout(to === 'Closed' ? 'bad' : 'warn', to === 'Closed' ? 'Closing is permanent' : 'Suspending blocks login', to === 'Closed' ? 'Open sessions end now and login is blocked. The account is kept for audit and cannot be reused.' : `${sessions(u).filter(s => s.on).length} open session(s) will end now. You can re-activate the account later.`)}
      ${UI.field({ l: 'Reason', k: 'sa.lc.reason', type: 'textarea', rows: 3, req: true, ph: to === 'Closed' ? 'e.g. Officer transferred out of the Ministry' : 'e.g. Pending verification of transfer order' })}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn(to === 'Closed' ? 'Close account' : 'Suspend account', { act: 'sa.lcOk', kind: 'danger', data: { id: u.id, to } }) });
};
App.act('sa.suspend', el => reasonModal(DB.user(el.dataset.id), 'Suspended'));
App.act('sa.close', el => reasonModal(DB.user(el.dataset.id), 'Closed'));
App.act('sa.lcOk', el => { const u = DB.user(el.dataset.id), r = String(App.get('sa.lc.reason', '')).trim(); if (!r) { App.toast('A reason is required', 'bad'); return; } App.closeModal(); lifecycle(u, el.dataset.to, r); App.render(); });
App.act('sa.activate', el => { const u = DB.user(el.dataset.id); if (!DB.effRule(u)) { App.toast('Assign a data-access rule first', 'warn', 'Default deny: the account has no access yet'); return; } if (u.to && u.to < DB.TODAY) { App.toast('Validity has ended', 'warn', 'Extend the "valid to" date first'); return; } lifecycle(u, 'Active'); App.render(); });

/* ---------- bulk upload (#2, Board Admin #1) ---------- */
const BU = { step: 0, rows: [] };
const TPL = ['Name', 'Official email', 'Mobile', 'Organisation type', 'Organisation name', 'Board', 'Role(s)', 'Valid from', 'Valid to'];
const SAMPLE = {
  sa: [['Arvind Kumar', 'arvind.kumar@nabl.qcin.org', '9810022331', 'Board', 'NABL', 'NABL', 'Board officer', '2026-12-01', ''], ['Megha Rao', 'megha.rao@nabh.qcin.org', '9820011442', 'Board', 'NABH', 'NABH', 'Case officer', '2026-12-01', ''],
    ['Sunil Bhat', '', '9830044553', 'Board', 'NABET', 'NABET', 'Board officer', '2026-12-01', ''], ['Neha Joshi', 'neha.joshi@nabl.qcin.org', '9840055664', 'Board', 'NABL', 'NABL', 'Case officer', '2026-12-01', ''],
    ['Prakash Menon', 'prakash.menon@nbqp.qcin.org', '9850066775', 'Board', 'NBQP', 'NBQP', 'Lab auditor', '2026-12-01', ''], ['Dr. Asha Thomas', 'asha.thomas@mohfw.gov.in', '9860077886', 'Ministry', 'Ministry of Health & Family Welfare', '', 'Ministry viewer', '2026-12-01', ''],
    ['Kiran Patil', 'kiran.patil@maharashtra.gov.in', '9870088997', 'State Government', 'Government of Maharashtra', '', 'State nodal officer', '2026-12-01', '2027-11-30'], ['Rohan Gupta', 'rohan.gupta@qcin.org', '9880099008', 'QCI', 'Quality Council of India', '', 'Data steward', '2026-12-01', '']],
  ba: [['Arvind Kumar', 'arvind.kumar@nabl.qcin.org', '9810022331', 'Board', 'NABL', 'NABL', 'Board officer', '2026-12-01', ''], ['Swati Desai', 'swati.desai@nabl.qcin.org', '9820011442', 'Board', 'NABL', 'NABL', 'Case officer', '2026-12-01', ''],
    ['Sunil Bhat', '', '9830044553', 'Board', 'NABL', 'NABL', 'Board officer', '2026-12-01', ''], ['Neha Joshi', 'neha.joshi@nabl.qcin.org', '9840055664', 'Board', 'NABL', 'NABL', 'Case officer', '2026-12-01', ''],
    ['Prakash Menon', 'prakash.menon@nabl.qcin.org', '9850066775', 'Board', 'NABL', 'NABL', 'Lab auditor', '2026-12-01', ''], ['Gaurav Saxena', 'gaurav.saxena@nabl.qcin.org', '9860077886', 'Board', 'NABL', 'NABL', 'QCI Super Administrator', '2026-12-01', ''],
    ['Divya Iyer', 'divya.iyer@nabl.qcin.org', '9870088997', 'Board', 'NABL', 'NABL', 'Supervisor', '2026-12-01', ''], ['Manoj Kulkarni', 'manoj.kulkarni@nabl.qcin.org', '9880099008', 'Board', 'NABL', 'NABL', 'Board viewer', '2026-12-01', '']]
};
const roleByName = s => { const v = String(s).trim().toLowerCase(); if (v === 'board viewer') return DB.role('board_ceo'); return DB.roles.find(r => r.name.toLowerCase() === v || r.id === v || r.name.toLowerCase().startsWith(v)); };
const validateRows = raw => { const bs = BS(), seen = new Set();
  return raw.map((c, i) => { const [name, email, mobile, ot, org, board, role, from, to] = c, errs = [];
    if (!name) errs.push('Missing name');
    if (!email) errs.push('Missing official email');
    else { const e = email.toLowerCase(), dup = DB.users.find(x => x.email.toLowerCase() === e); if (dup) errs.push(`Duplicate user (${dup.name} already has this email)`); else if (seen.has(e)) errs.push('Duplicate row in file'); seen.add(e); }
    const r = roleByName(role); if (!r) errs.push(`Unknown role "${role}"`); else if (bs && !BOARD_ROLES.includes(r.id)) errs.push(`Role not allowed: "${r.name}" is a central / privileged role`);
    if (!ORG_TYPES.includes(ot)) errs.push(`Unknown organisation type "${ot}"`);
    else if (!DB.orgOptions(ot).includes(org)) errs.push(`Organisation "${org || '(blank)'}" is not in the organisation master for ${ot}`);
    if (TIMEBOUND.includes(ot) && !to) errs.push(`"Valid to" is mandatory for ${ot} accounts`);
    if (bs && board !== bs) errs.push(`Board must be ${bs}`);
    return { i: i + 2, name, email, mobile, ot, org, board, role, from, to, r, errs }; }); };
const buModal = (keep = true) => {
  const ok = BU.rows.filter(r => !r.errs.length), bad = BU.rows.filter(r => r.errs.length), bs = BS();
  const body = BU.step === 0 ? `<div class="stack-14">${UI.steps(['Download template', 'Upload filled file', 'Validation report', 'Create users'], 0)}
      <div class="grid g2"><div class="sa-sec"><div class="sa-sec-h"><span class="lt">1</span><b>Download the template</b></div><p class="muted" style="font-size:12.5px">Excel / CSV with the same fields as the user form: ${TPL.map(esc).join(', ')}.</p><div class="row mt-8">${UI.btn('Excel template', { act: 'sa.buTpl', sm: true, icon: 'download' })}${UI.btn('CSV template', { act: 'sa.buTpl', sm: true, icon: 'download' })}</div></div>
      <div class="sa-sec"><div class="sa-sec-h"><span class="lt">2</span><b>Upload the filled file</b></div><div class="sa-drop">${UI.i('upload')}<b>Drop the .xlsx or .csv file here</b><small>Up to 500 rows per file</small>${UI.btn('Use sample file · users_batch_Nov2026.xlsx', { act: 'sa.buFile', sm: true, kind: 'soft', icon: 'file' })}</div></div></div>
      ${UI.callout('info', 'Row-wise validation', 'Every row is checked for a missing email, a duplicate user and an unknown role' + (bs ? `, and for roles a Board administrator may not grant. All rows must belong to ${bs}.` : ', plus the mandatory validity dates for Ministry and State accounts.'))}</div>`
    : BU.step === 1 ? `<div class="stack-14">${UI.steps(['Download template', 'Upload filled file', 'Validation report', 'Create users'], 2)}
      <div class="sa-file">${UI.i('file')}<span class="sp"><b>users_batch_Nov2026.xlsx</b><small class="faint" style="display:block">${BU.rows.length} data rows · uploaded ${App.ft(App.nowISO())}</small></span>${UI.tag(ok.length + ' valid', 'ok', 'check')}${UI.tag(bad.length + ' rejected', 'bad', 'x')}</div>
      ${UI.table({ cls: 'dense', rows: BU.rows, rowCls: r => r.errs.length ? 'row-bad' : '', cols: [{ l: 'Row', r: r => `<span class="mono">${r.i}</span>` }, { l: 'Name', r: r => `<b>${esc(r.name || '—')}</b><small>${esc(r.email || 'no email')}</small>` }, { l: 'Organisation', r: r => `${esc(r.org)}<small>${esc(r.ot)}</small>` }, { l: 'Role', k: 'role' }, { l: 'Result', r: r => r.errs.length ? `${UI.chip('Rejected', 'bad')}${r.errs.map(e => `<small style="color:var(--red-ink)">${esc(e)}</small>`).join('')}` : UI.chip('Valid', 'ok') }] })}</div>`
    : `<div class="stack-14">${UI.steps(['Download template', 'Upload filled file', 'Validation report', 'Create users'], 4)}
      ${UI.callout('ok', `${BU.created.length} users created in "Pending access"`, `Activation links sent. They see no data until a data-access rule is assigned. ${bad.length} rows were rejected — download the report, correct and re-upload them.`)}
      ${UI.table({ cls: 'dense', rows: BU.created.map(DB.user), rowGo: u => H('user/' + u.id), cols: [{ l: 'User', r: u => UI.who(u.name, u.email, 28) }, { l: 'Role', r: u => esc(u.pendingRoles.map(roleName).join(', ')) }, { l: 'Status', r: u => stChip(u.status) }] })}
      ${UI.sys(`Created ${BU.created.length} accounts · sent ${BU.created.length} activation links · rejection report ready (${bad.length} rows)`, App.nowISO())}</div>`;
  const foot = BU.step === 0 ? UI.btn('Cancel', { attrs: 'data-close="modal"' })
    : BU.step === 1 ? `<span class="sp sa-note">${bad.length} rejected rows are not created.</span>` + UI.btn('Download rejection report', { act: 'sa.buRej', icon: 'download' }) + UI.btn(`Create ${ok.length} valid users`, { act: 'sa.buCreate', kind: 'primary', icon: 'check', disabled: !ok.length })
    : UI.btn('Download rejection report', { act: 'sa.buRej', icon: 'download' }) + UI.btn('Done', { attrs: 'data-close="modal"', kind: 'primary' });
  App.modal({ keep, size: 'xl', title: 'Bulk user upload' + (bs ? ' · ' + bs : ''), sub: (bs ? 'Board Admin #1' : 'Super Admin #2') + ' · create many accounts at once', body, foot });
};
App.act('sa.bulk', () => { BU.step = 0; BU.rows = []; buModal(false); });
App.act('sa.buTpl', () => { dlCSV('DQI_user_upload_template.csv', [TPL, ['Ritu Agarwal', 'ritu.agarwal@gov.in', '98XXXXXXXX', 'External regulator', 'Department of Consumer Affairs (Legal Metrology)', '', 'Regulator', DB.TODAY, '']]); App.toast('Template downloaded', 'ok', 'Fill one row per user and upload the file'); });
App.act('sa.buFile', () => { BU.rows = validateRows(SAMPLE[RL()]); BU.step = 1; buModal(); App.sysAudit({ module: 'Users', action: `Validated bulk upload file (${BU.rows.length} rows)`, ref: 'users_batch_Nov2026.xlsx', new: `${BU.rows.filter(r => !r.errs.length).length} valid · ${BU.rows.filter(r => r.errs.length).length} rejected`, board: BS() }); });
App.act('sa.buRej', () => { dlCSV('users_batch_Nov2026_rejected_rows.csv', [['Row', 'Name', 'Official email', 'Role', 'Reason']].concat(BU.rows.filter(r => r.errs.length).map(r => [r.i, r.name, r.email, r.role, r.errs.join('; ')]))); App.toast('Rejection report downloaded', 'ok'); });
App.act('sa.buCreate', () => {
  BU.rows = validateRows(BU.rows.map(r => [r.name, r.email, r.mobile, r.ot, r.org, r.board, r.role, r.from, r.to]));
  const bs = BS(); BU.created = [];
  BU.rows.filter(r => !r.errs.length).forEach(r => { const id = DB.uid('u');
    DB.users.push({ id, name: r.name, title: r.org, email: r.email.toLowerCase(), mobile: r.mobile, orgType: r.ot, org: r.org, roles: [], pendingRoles: [r.r.id], rule: bs ? DB.ALL({ boards: [bs] }) : null, status: 'Pending access', from: r.from || DB.TODAY, to: r.to || null, lastLogin: null, mfa: r.r.mfa, consent: null, board: r.board || null, dashboards: [], created: DB.TODAY, invite: { sent: App.nowISO(), used: null }, createdBy: App.user().name });
    BU.created.push(id); });
  DB.bump(); BU.step = 2;
  App.audit({ module: 'Users', action: `Bulk upload: created ${BU.created.length} users (Pending access)`, ref: 'users_batch_Nov2026.xlsx', old: '—', new: `${BU.created.length} created · ${BU.rows.length - BU.created.length} rejected`, board: bs });
  App.sysAudit({ module: 'Users', action: `Sent ${BU.created.length} activation links`, ref: 'users_batch_Nov2026.xlsx', board: bs });
  buModal(); App.render(); App.toast(`${BU.created.length} users created`, 'ok', 'Pending access · activation links sent');
});

/* =====================================================================
   #4  ROLE CATALOGUE & PERMISSION LEVELS
   ===================================================================== */
const LANDINGS = () => [...new Set(DB.dashboards.filter(d => d.status === 'Published').map(d => d.name).concat(DB.roles.map(r => r.landing)))];
const holders = rid => DB.users.filter(u => !synthetic(u) && (u.roles || []).includes(rid) && u.status !== 'Closed');
const RF = { id: null, perms: {}, mfa: false };
const rolesPage = () => {
  const sel = DB.role(App.get('sa.r.sel', 'regulator')) || DB.roles[0];
  if (RF.id !== sel.id) { RF.id = sel.id; RF.perms = Object.assign({}, sel.perms); RF.mfa = sel.mfa; RF.stage = !!sel.stage; App.ui['sa.rf.name'] = sel.name; App.ui['sa.rf.desc'] = sel.desc; App.ui['sa.rf.landing'] = sel.landing; }
  const dirty = DB.PERMS.some(([k]) => RF.perms[k] !== sel.perms[k]) || RF.mfa !== sel.mfa || RF.stage !== !!sel.stage || App.get('sa.rf.name') !== sel.name || App.get('sa.rf.desc') !== sel.desc || App.get('sa.rf.landing') !== sel.landing;
  const hs = holders(sel.id);
  return UI.ph({ eyebrow: UI.uc(2), title: 'Roles & Permissions', sub: 'Role catalogue with permission levels, MFA and the default landing dashboard. Saving applies the permissions to every user holding the role. What data a role sees is set in Access Rules.', actions: UI.btn('Export matrix', { act: 'sa.rExport', icon: 'download' }) + UI.btn('New role', { act: 'sa.rNew', kind: 'primary', icon: 'plus' }) })
    + `<div class="grid g-12 sa-permgrid">`
    + UI.card({ title: 'Role catalogue', icon: 'key', sub: `${DB.roles.length} roles · ${DB.roles.filter(r => r.seeded).length} seeded`, flush: true, body: `<div style="padding:12px 14px 6px" class="stack-8">${UI.search('sa.r.q', 'Search by role name')}${UI.seg('sa.r.st', [['all', 'All', DB.roles.length], ['active', 'Active', DB.roles.filter(r => !r.inactive).length], ['inactive', 'Inactive', DB.roles.filter(r => r.inactive).length]], 'all')}</div><div class="sa-rl">${rFilt().map(r => `<button data-key="sa.r.sel" data-tab="${r.id}" class="${r.id === sel.id ? 'on' : ''}"><span class="kpi-ic tone-${r.perms.admin ? 'bad' : r.central ? 'info' : 'ok'}" style="width:30px;height:30px;border-radius:9px;display:grid;place-items:center">${UI.i(r.perms.admin ? 'shield' : r.central ? 'key' : 'building')}</span><span><b>${esc(r.name)}</b><small>${r.inactive ? '<b style="color:var(--red-ink)">Inactive</b> · ' : ''}${r.central ? 'Central' : 'Board-level'}${r.mfa ? ' · MFA' : ''}${r.seeded ? '' : ' · custom'}</small></span><span class="n">${holders(r.id).length} users</span></button>`).join('')}</div>` })
    + UI.card({ title: esc(sel.name), icon: 'edit', sub: (sel.seeded ? 'Seeded role' : 'Custom role') + ' · ' + hs.length + ' active holder' + (hs.length === 1 ? '' : 's'), actions: (dirty ? UI.tag('Unsaved changes', 'warn') : '') + (sel.id === 'super_admin' ? '' : UI.btn(sel.inactive ? 'Reactivate role' : 'Deactivate role', { act: 'sa.rAct', data: { id: sel.id }, sm: true, kind: sel.inactive ? 'soft' : 'danger-soft', icon: sel.inactive ? 'checkc' : 'ban' })), body: `<div class="stack-14">${sel.inactive ? UI.callout('bad', 'Inactive role', `Deactivated ${App.fdt(sel.inactive.t)} by ${esc(sel.inactive.by)} · its permissions and data access are switched off for all ${hs.length} holders and it cannot be assigned to new users.`, 'ban') : ''}
        <div class="form-grid">${UI.field({ l: 'Role name', k: 'sa.rf.name', req: true, attrs: 'data-live' })}${UI.field({ l: 'Default landing dashboard', k: 'sa.rf.landing', opts: LANDINGS(), attrs: 'data-live' })}<div class="full">${UI.field({ l: 'Description', k: 'sa.rf.desc', attrs: 'data-live' })}</div></div>
        <div><div class="sec-t">Permission levels</div><div class="grid g3" style="gap:12px">
          ${DB.PERMS.map(([k, l]) => UI.toggle({ on: RF.perms[k], act: 'sa.rfPerm', data: { p: k }, disabled: k === 'view', l })).join('')}${UI.toggle({ on: RF.mfa, act: 'sa.rfMfa', l: 'MFA required' })}</div>
          <p class="sa-note mt-8">View is always on. Drill-down opens record-level detail; Export, Schedule and Annotate are separate grants; Administer opens this console.</p></div>
        <div class="between"><span class="sa-note">Data access for this role: <b style="color:var(--ink-2)">${esc(ruleTxt(sel.rule))}</b></span>${UI.btn('Edit role data access', { go: H('access/role/' + sel.id), sm: true, kind: 'soft', icon: 'shield' })}</div>
        <div><div class="between"><div class="sec-t" style="margin:0">Users holding this role · ${hs.length}</div>${hs.length > 1 ? SORT_SEL('sa.r.usort') : ''}</div>${hs.length ? `<div class="mt-8">${UI.table({ cls: 'dense', scroll: 300, rows: hs.slice().sort(userSort(App.get('sa.r.usort', 'new'))), rowGo: u => H('user/' + u.id), cols: [
          { l: 'User', r: u => UI.who(u.name, u.email) }, { l: 'Organisation', r: u => `${esc(u.org)}<small>${esc(u.orgType)}</small>` }, { l: 'Status', r: u => UI.chip(u.status) }, { l: 'Created', cls: 'nw', r: u => App.fd(u.created) }] })}</div>` : '<span class="faint">Nobody yet</span>'}</div>
        ${sel.lastSaved ? UI.sys(`Permissions applied to ${sel.lastSaved.n} user${sel.lastSaved.n === 1 ? '' : 's'} holding this role at their next request`, sel.lastSaved.t) : ''}
        <div class="row" style="justify-content:flex-end">${UI.btn('Reset', { act: 'sa.rfReset', disabled: !dirty })}${UI.btn('Save role', { act: 'sa.rfSave', kind: 'primary', icon: 'check', disabled: !dirty })}</div></div>` })
    + `</div>`
    + UI.card({ cls: 'mt', title: 'Permission matrix', icon: 'grid', sub: 'All roles at a glance', flush: true, body: UI.table({ cls: 'dense sa-mx', scroll: 520, rows: DB.roles, rowAct: r => ({ act: 'sa.rPick', data: { id: r.id } }), cols: [{ l: 'Role', r: r => `<b>${esc(r.name)}</b><small>${r.central ? 'Central' : 'Board-level'}</small>` }]
        .concat(DB.PERMS.map(([k, l]) => ({ l, al: 'c', r: r => r.perms[k] ? `<span class="sa-ok">${UI.i('checkc')}</span>` : `<span class="sa-no">${UI.i('minus')}</span>` })))
        .concat([{ l: 'MFA', al: 'c', r: r => r.mfa ? UI.tag('Yes', 'info') : '<span class="faint">No</span>' }, { l: 'Landing', r: r => `<span class="muted">${esc(r.landing)}</span>` }, { l: 'Users', al: 'r', r: r => `<b>${holders(r.id).length}</b>` }]) }) });
};
App.act('sa.rPick', el => { App.set('sa.r.sel', el.dataset.id); window.scrollTo({ top: 0, behavior: 'smooth' }); });
App.act('sa.rfPerm', el => { RF.perms[el.dataset.p] = el.checked; App.render(); });
App.act('sa.rfMfa', el => { RF.mfa = el.checked; App.render(); });
App.act('sa.rfStage', el => { RF.stage = el.checked; App.render(); });
App.act('sa.rfReset', () => { RF.id = null; App.render(); });
App.act('sa.rfSave', () => {
  const r = DB.role(RF.id), name = String(App.get('sa.rf.name', '')).trim(); if (!name) { App.toast('Role name is required', 'bad'); return; }
  const pt = p => DB.PERMS.filter(([k]) => p[k]).map(x => x[1]).join(', ');
  const old = `${r.name} · ${pt(r.perms)} · MFA ${r.mfa ? 'yes' : 'no'} · ${r.landing}`;
  Object.assign(r, { name, desc: App.get('sa.rf.desc', ''), landing: App.get('sa.rf.landing', r.landing), perms: Object.assign({}, RF.perms), mfa: RF.mfa, stage: RF.stage });
  const n = holders(r.id); n.forEach(u => { u.mfa = (u.roles || []).some(x => (DB.role(x) || {}).mfa); });
  r.lastSaved = { n: n.length, t: App.nowISO() }; DB.bump();
  App.audit({ module: 'Roles', action: 'Changed role permissions', ref: r.name, old, new: `${r.name} · ${pt(r.perms)} · MFA ${r.mfa ? 'yes' : 'no'} · ${r.landing}` });
  App.sysAudit({ module: 'Roles', action: `Applied new permissions to ${n.length} users`, ref: r.name });
  RF.id = null; App.toast('Role saved', 'ok', `Applied to ${n.length} user${n.length === 1 ? '' : 's'} holding "${esc(r.name)}"`); App.render();
});
App.act('sa.rExport', () => App.download('DQI_role_permission_matrix', DB.roles, [{ k: 'name', l: 'Role' }, { l: 'Scope', v: r => r.central ? 'Central' : 'Board-level' }].concat(DB.PERMS.map(([k, l]) => ({ l, v: r => r.perms[k] ? 'Yes' : 'No' }))).concat([{ l: 'MFA', v: r => r.mfa ? 'Yes' : 'No' }, { k: 'landing', l: 'Landing dashboard' }, { l: 'Users', v: r => holders(r.id).length }]), { what: 'Role permission matrix' }));
const rnModal = (keep) => { const p = RF.newP;
  App.modal({ keep, size: 'md', title: 'New role', sub: 'Super Admin #4 · the role starts with no data access (default deny) until its rule is set',
    body: `<div class="stack-14"><div class="form-grid">${UI.field({ l: 'Role name', k: 'sa.rn.name', req: true, ph: 'e.g. Legal Metrology viewer' })}${UI.field({ l: 'Default landing dashboard', k: 'sa.rn.landing', opts: LANDINGS() })}<div class="full">${UI.field({ l: 'Description', k: 'sa.rn.desc', ph: 'What this role is for' })}</div></div>
      <div class="sec-t">Permission levels</div><div class="sa-chips">${DB.PERMS.map(([k, l]) => `<button class="sa-c ${p[k] ? 'on' : ''}" ${k === 'view' ? 'disabled' : `data-act="sa.rnP" data-p="${k}"`}><span class="bx">${UI.i('check')}</span>${esc(l)}</button>`).join('')}<button class="sa-c ${p.mfa ? 'on' : ''}" data-act="sa.rnP" data-p="mfa"><span class="bx">${UI.i('check')}</span>MFA required</button></div></div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Create role', { act: 'sa.rnSave', kind: 'primary', icon: 'check' }) }); };
App.act('sa.rNew', () => { RF.newP = { view: true }; App.ui['sa.rn.name'] = ''; App.ui['sa.rn.desc'] = ''; App.ui['sa.rn.landing'] = 'QCI National Overview'; rnModal(false); });
App.act('sa.rnP', el => { RF.newP[el.dataset.p] = !RF.newP[el.dataset.p]; rnModal(true); });
App.act('sa.rnSave', () => { const name = String(App.get('sa.rn.name', '')).trim(); if (!name) { App.toast('Role name is required', 'bad'); return; }
  const id = 'r_' + name.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24) + '_' + DB.uid('').slice(1);
  const p = RF.newP; DB.roles.push({ id, name, stage: true, desc: App.get('sa.rn.desc', '') || 'Custom role', perms: Object.fromEntries(DB.PERMS.map(([k]) => [k, !!p[k] || k === 'view'])), mfa: !!p.mfa, landing: App.get('sa.rn.landing', 'QCI National Overview'), rule: { boards: [], schemes: '*', states: '*', sectors: '*', fields: DB.ALLF('hide') }, central: true, seeded: false });
  DB.bump(); App.audit({ module: 'Roles', action: 'Created role', ref: name, old: '—', new: DB.PERMS.filter(([k]) => p[k] || k === 'view').map(x => x[1]).join(', ') + (p.mfa ? ' · MFA' : '') + ' · no data access yet' });
  App.closeModal(); App.ui['sa.r.sel'] = id; RF.id = null; App.toast('Role created', 'ok', 'Set its data access in Access Rules'); App.render(); });

/* =====================================================================
   #5  DATA ACCESS RULE BUILDER (Super Admin #5 · Board Admin #2 · API accounts #18)
   ===================================================================== */
const AC = { key: null, d: null, saved: null };
const draftFrom = (r, ceil) => {
  r = r || { boards: [], schemes: '*', states: '*', sectors: '*', fields: Object.assign({}, (ceil || {}).fields || DB.ALLF('show')) };
  const sch = {}; DB.boards.forEach(b => { const l = r.schemes === '*' ? [] : r.schemes.filter(s => (DB.scheme(s) || {}).board === b.id); sch[b.id] = l.length ? l : '*'; });
  return { boards: r.boards === '*' ? '*' : r.boards.slice(), sch, states: r.states === '*' ? '*' : r.states.slice(), sectors: r.sectors === '*' ? '*' : r.sectors.slice(), fields: Object.assign(DB.ALLF('show'), r.fields || {}) };
};
const draftRule = d => { const bl = d.boards === '*' ? DB.boards.map(b => b.id) : d.boards; const sl = bl.flatMap(b => d.sch[b] === '*' ? [] : d.sch[b]);
  return { boards: d.boards === '*' ? '*' : d.boards.slice(), schemes: sl.length ? sl : '*', states: d.states === '*' ? '*' : d.states.slice(), sectors: d.sectors === '*' ? '*' : d.sectors.slice(), fields: Object.assign({}, d.fields) }; };
/* resolve the target: {kind, id, label, sub, roles (for the engine), ceil (null = no ceiling), rule (saved), obj} */
const acTarget = (kind, id) => {
  const bs = BS();
  if (kind === 'role') { const r = DB.role(id); if (!r) return null; return { kind, id, obj: r, label: r.name, sub: 'Role · ' + holders(r.id).length + ' users hold it', roles: ['super_admin'], ceil: bs ? ceiling(['super_admin'], bs) : null, rule: r.rule }; }
  if (kind === 'api') { const a = DB.apiAccount(id); if (!a) return null; if (a.user) return Object.assign(acTarget('user', a.user), { api: a }); return { kind, id, obj: a, label: a.org, sub: 'API account · ' + a.id, roles: ['regulator'], ceil: ceiling(['regulator']), rule: a.rule, api: a }; }
  const u = DB.user(id); if (!u || (bs && u.board !== bs)) return null;
  return { kind: 'user', id, obj: u, label: u.name, sub: (u.title || u.org) + ' · ' + u.status, roles: rolesOf(u), ceil: ceiling(rolesOf(u), bs), rule: u.rule, pending: u.status === 'Pending access' };
};
const accessPage = ([kind, id]) => {
  const bs = BS();
  if (bs && !delegated(bs, 'rules')) return notDelegated('Data-access rule');
  if (!kind) { const p = usersIn(bs).find(u => u.status === 'Pending access'); kind = 'user'; id = p ? p.id : bs ? 'u-co' : 'u-fssai'; }
  if (bs) kind = 'user';
  const t = acTarget(kind, id); if (!t) return notFound('Rule target', H('access'));
  const key = t.kind + ':' + t.id;
  if (AC.key !== key) { AC.key = key; AC.d = draftFrom(t.rule, t.ceil); if (bs && AC.d.boards !== '*' && !AC.d.boards.length) AC.d.boards = [bs]; }
  const d = AC.d, ceil = t.ceil, rule = draftRule(d), dirty = JSON.stringify(rule) !== JSON.stringify(t.rule ? draftRule(draftFrom(t.rule)) : null);
  const noRoles = t.kind === 'user' && !t.roles.length;
  /* choices allowed by the ceiling (A-04: a user rule can only narrow its roles' access) */
  const inC = (dim, v) => !ceil || ceil[dim] === '*' || ceil[dim].includes(v);
  const schemeOk = s => !ceil || ceil.schemes === '*' || ceil.schemes.includes(s.id) || !ceil.schemes.some(x => x.startsWith(s.board + '-'));
  const boards = DB.boards.filter(b => !bs || b.id === bs);
  const bsel = b => d.boards === '*' || d.boards.includes(b);
  const chip = (on, act, data, label, dis, tp) => `<button class="sa-c ${on ? 'on' : ''}" ${dis ? 'disabled' : `data-act="${act}"`} ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} ${tp ? tip(tp) : ''}><span class="bx">${UI.i('check')}</span>${label}</button>`;
  const NC = 'Outside the role\'s access\nA user rule can only narrow what the roles allow (A-04)';
  const selB = d.boards === '*' ? boards.map(b => b.id) : d.boards;
  /* target pickers */
  const userOpts = usersIn(bs).filter(u => u.status !== 'Closed').map(u => [H('access/user/' + u.id), u.name + ' · ' + (u.board || u.orgType) + (u.status === 'Pending access' ? ' · pending access' : '')]);
  const picker = bs ? `<label class="sel-wrap"><span>User</span><select data-sa-nav>${userOpts.map(([v, l]) => `<option value="${esc(v)}" ${v.endsWith('/' + t.id) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>${UI.i('cd')}</label>`
    : `<div class="seg">${[['role', 'Role'], ['user', 'Individual user'], ['api', 'API account']].map(([k, l]) => `<button class="${t.kind === k && !(k === 'user' && t.api) || (k === 'api' && t.api) ? 'on' : ''}" data-go="${H('access/' + k + '/' + (k === 'role' ? 'regulator' : k === 'api' ? 'API-MP' : 'u-fssai'))}">${l}</button>`).join('')}</div>
       <label class="sel-wrap"><select data-sa-nav>${(t.api ? DB.apiAccounts.map(a => [H('access/api/' + a.id), a.org]) : t.kind === 'role' ? DB.roles.map(r => [H('access/role/' + r.id), r.name]) : userOpts).map(([v, l]) => `<option value="${esc(v)}" ${v.endsWith('/' + (t.api ? t.api.id : t.id)) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>${UI.i('cd')}</label>`;
  /* (a) Boards */
  const secA = `<div class="sa-sec"><div class="sa-sec-h"><span class="lt">a</span><b>Board(s)</b><small>${bs ? `Only ${bs} — other Boards never appear here` : 'Nothing is visible until a Board is chosen'}</small></div>
    <div class="sa-chips">${bs ? '' : chip(d.boards === '*', 'sa.acAllB', {}, 'All Boards & divisions', ceil && ceil.boards !== '*', NC)}${boards.map(b => chip(bsel(b.id), 'sa.acB', { b: b.id }, UI.board(b.id, { sm: true }) + `<span class="faint" style="font-weight:500">${b.kind}</span>`, !inC('boards', b.id) || (bs && true), !inC('boards', b.id) ? NC : bs ? 'Your Board\nA Board administrator manages only this Board (A-07)' : '')).join('')}</div></div>`;
  /* (b) Schemes per Board */
  const secB = `<div class="sa-sec"><div class="sa-sec-h"><span class="lt">b</span><b>Scheme(s) / programme(s) within each Board</b><small>${selB.length ? selB.length + ' Board' + (selB.length > 1 ? 's' : '') + ' selected' : 'Select a Board first'}</small></div>
    ${selB.length ? selB.map(b => { const ss = DB.boardSchemes(b).filter(s => s.status !== 'Retired'); const all = d.sch[b] === '*';
      return `<div class="sa-bgrp"><div class="sa-board-h">${UI.board(b)}<small class="faint">${all ? 'all schemes' : d.sch[b].length + ' of ' + ss.length}</small></div><div class="sa-chips">${chip(all, 'sa.acSchAll', { b }, 'All schemes', ss.some(s => !schemeOk(s)), NC)}${ss.map(s => chip(!all && d.sch[b].includes(s.id), 'sa.acSch', { b, s: s.id }, esc(s.name), !schemeOk(s), NC)).join('')}</div></div>`; }).join('') : '<span class="faint">—</span>'}</div>`;
  /* (c) Geography */
  const secC = `<div class="sa-sec"><div class="sa-sec-h"><span class="lt">c</span><b>Geography · State(s) (LGD codes)</b><small>${d.states === '*' ? 'All States' : d.states.length + ' selected'}</small></div>
    <div class="sa-chips">${chip(d.states === '*', 'sa.acAllS', {}, 'All States', ceil && ceil.states !== '*', NC)}${DB.states.map(s => chip(d.states !== '*' && d.states.includes(s.code), 'sa.acS', { s: s.code }, `${esc(s.name)} <span class="faint mono" style="font-weight:500">${s.code}</span>`, !inC('states', s.code), NC)).join('')}</div>
    <p class="sa-note mt-8">District-level LGD codes are taken from the State master; records outside the selected States are removed before any total is calculated (A-05).</p></div>`;
  /* (d) Sector */
  const secD = `<div class="sa-sec"><div class="sa-sec-h"><span class="lt">d</span><b>Sector / category (NIC codes, entity type)</b><small>${d.sectors === '*' ? 'All sectors' : d.sectors.length + ' selected'}</small></div>
    <div class="sa-chips">${chip(d.sectors === '*', 'sa.acAllSec', {}, 'All sectors', ceil && ceil.sectors !== '*', NC)}${DB.sectors.map(s => chip(d.sectors !== '*' && d.sectors.includes(s.code), 'sa.acSec', { s: s.code }, `${esc(s.name)} <span class="faint" style="font-weight:500">${esc(s.nic)}</span>`, !inC('sectors', s.code), NC)).join('')}</div></div>`;
  /* (e) Field groups */
  const secE = `<div class="sa-sec"><div class="sa-sec-h"><span class="lt">e</span><b>Details · each field group and document type</b><small>Show · Mask (partly hidden) · Hide (shown as "Restricted")</small></div>
    <table class="tbl dense sa-ftbl"><thead><tr><th>Field group</th>${ceil ? '<th>Role allows</th>' : ''}<th class="al-r">This rule</th></tr></thead><tbody>${DB.FIELDS.map(f => { const cm = ceil ? ceil.fields[f.id] : 'show';
      return `<tr><td><b>${esc(f.name)}</b><small>${esc(f.desc)}</small></td>${ceil ? `<td>${modeTag(cm)}</td>` : ''}<td class="al-r"><span class="sa-fs">${['show', 'mask', 'hide'].map(m => `<button class="${m} ${d.fields[f.id] === m ? 'on' : ''}" data-act="sa.acF" data-f="${f.id}" data-m="${m}" ${RANK[m] > RANK[cm] ? `disabled ${tip(NC)}` : ''}>${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}</span></td></tr>`; }).join('')}</tbody></table></div>`;
  /* live "this rule allows" panel, computed by the access engine on a temporary user */
  const sc = tmpScope(t.roles, rule), now = t.kind === 'role' ? tmpScope(['super_admin'], t.obj.rule) : t.kind === 'api' ? DB.scope(DB.apiUser(t.api)) : DB.scope(t.obj);
  const empty = !sc.apps.length && !sc.certs.length;
  const byB = sc.boards.map(b => ({ l: b, v: sc.apps.filter(a => a.board === b).length, color: DB.BOARD_COLORS[b] })).filter(x => x.v);
  const ex = sc.apps.find(a => a.id === 'DQI-NABL-2026-000123') || sc.apps.find(a => a.status === 'In progress') || sc.apps[0];
  const exE = ex && DB.entity(ex.entity);
  const big = (l, v, was) => `<div class="${v ? '' : 'zero'}"><small>${l}</small><b>${App.num(v)}</b>${was !== v ? `<em>was ${App.num(was)}</em>` : ''}</div>`;
  const allow = `<div class="stack-14">
    ${noRoles ? UI.callout('warn', 'This user has no role', 'Give the user a role first (Users → Edit). A user rule narrows the access of the roles.') : ''}
    ${empty ? `<div class="sa-deny">${UI.i('lock')}<div><b>Nothing is visible</b><small>${rule.boards !== '*' && !rule.boards.length ? 'No Board selected — access stays denied by default (A-04).' : 'The selections leave no records.'}</small></div></div>` : ''}
    <div class="sa-big">${big('Applications', sc.apps.length, now.apps.length)}${big('Entities', sc.entities.length, now.entities.length)}${big('Certificates', sc.certs.length, now.certs.length)}${big('Non-conformities', sc.ncs.length, now.ncs.length)}</div>
    ${byB.length ? `<div><div class="sec-t">Applications by Board</div>${Chart.hbars({ data: byB })}</div>` : ''}
    <div><div class="sec-t">Schemes visible · ${sc.schemes.length}</div><div class="row wrap">${sc.schemes.slice(0, 10).map(s => `<span class="pill">${esc(schShort(s))}</span>`).join('')}${sc.schemes.length > 10 ? `<span class="pill">+${sc.schemes.length - 10}</span>` : ''}${!sc.schemes.length ? '<span class="faint">None</span>' : ''}</div></div>
    <div><div class="sec-t">Fields</div><div class="row wrap">${DB.FIELDS.map(f => { const m = sc.mode(f.id); return `<span class="pill" ${tip(f.name)}>${m === 'show' ? `<span class="sa-ok">${UI.i('eye')}</span>` : m === 'mask' ? `<span style="color:var(--amber)">${UI.i('eyeoff')}</span>` : `<span style="color:var(--red)">${UI.i('lock')}</span>`}${esc(FSHORT[f.id])}</span>`; }).join('')}</div></div>
    ${ex ? `<div><div class="sec-t">Sample record as this ${t.kind === 'role' ? 'role' : 'user'} sees it</div><div class="sa-rec">
      <div><span>Application</span><span class="mono">${esc(ex.id)}</span></div>
      <div><span>Entity</span><span>${fvx(sc, 'entity', exE ? exE.name : '')}</span></div>
      <div><span>Status</span><span>${sc.mode('status') === 'hide' ? UI.restricted() : UI.chip(ex.status)}</span></div>
      <div><span>Stage & dates</span><span>${fvx(sc, 'dates', ex.common + ' · ' + ex.days + ' days in stage')}</span></div>
      <div><span>Fee</span><span>${fvx(sc, 'fee', App.inr(ex.fee))}</span></div>
      <div><span>Contact</span><span>${fvx(sc, 'contact', exE ? exE.contact.name + ' · ' + exE.contact.mobile : '')}</span></div>
      <div><span>PAN / GSTIN</span><span>${fvx(sc, 'ids', exE ? exE.pan : '')}</span></div></div></div>` : ''}
    <p class="sa-note">Applied at once, by the central access engine, to dashboards, drill-downs, lists, searches, exports, scheduled reports and APIs. Totals are calculated only on the records allowed (A-05).</p></div>`;
  const tgtCard = `<div class="between"><span>${UI.who(t.label, t.sub, 38)}</span><span class="row">${t.pending ? UI.tag('Pending access · default deny', 'bad', 'lock') : ''}${t.api ? UI.tag('API · ' + t.api.id, 'info', 'link') : ''}${t.kind === 'user' && !bs ? UI.btn('View as user', { go: H('viewas/' + t.id), sm: true, icon: 'eye' }) : ''}</span></div>`;
  return UI.ph({ eyebrow: bs ? `Delegated administration · ${bs} only` : UI.uc(2), title: bs ? `Board Access Rules · ${bs}` : 'Data Access Rule Builder',
      sub: bs ? `Set which ${bs} data each of your Board's users can see. Other Boards' data never appears as a choice.` : 'Define exactly which data a role or an individual user can see: Boards, schemes, geography, sector and each field group.',
      actions: picker })
    + `<div class="grid g-21"><div class="stack-14">
      ${UI.card({ body: tgtCard + (t.kind !== 'role' ? `<div class="mt">${UI.callout('info', 'User rules can only narrow (A-04)', ceil ? `The user's role${t.roles.length > 1 ? 's' : ''} (${t.roles.map(roleName).join(', ')}) allow: ${esc(ruleTxt(ceil))}. Choices outside that are disabled — a user rule can never widen access.` : 'No role yet.')}</div>` : `<div class="mt">${UI.callout('info', 'Role rule', `Applies to everyone holding the role (${holders(t.id).length} users). Individual user rules can narrow it further but never widen it.`)}</div>`) })}
      ${secA}${secB}${secC}${secD}${secE}
      ${AC.saved && AC.saved.key === key ? UI.sys(AC.saved.text, AC.saved.t) : ''}
    </div>
    <div class="sa-allow">${UI.card({ title: 'This rule allows', icon: 'eye', sub: 'Live · computed by the access engine on a preview of this ' + (t.kind === 'role' ? 'role' : 'user'), actions: dirty ? UI.tag('Unsaved', 'warn') : UI.tag('Saved', 'ok'),
      body: allow, foot: `<div class="row" style="justify-content:flex-end">${UI.btn('Reset', { act: 'sa.acReset', disabled: !dirty })}${UI.btn(t.pending ? 'Save rule & grant access' : 'Save rule', { act: 'sa.acSave', kind: 'primary', icon: 'check', disabled: !dirty || noRoles })}</div>` })}</div></div>`;
};
const acTog = (arr, v) => arr.includes(v) ? arr.filter(x => x !== v) : arr.concat(v);
App.act('sa.acAllB', () => { AC.d.boards = AC.d.boards === '*' ? [] : '*'; App.render(); });
App.act('sa.acB', el => { const all = DB.boards.map(b => b.id); AC.d.boards = acTog(AC.d.boards === '*' ? all : AC.d.boards, el.dataset.b); App.render(); });
App.act('sa.acSchAll', el => { AC.d.sch[el.dataset.b] = '*'; App.render(); });
App.act('sa.acSch', el => { const b = el.dataset.b, cur0 = AC.d.sch[b]; const n = acTog(cur0 === '*' ? [] : cur0, el.dataset.s); AC.d.sch[b] = n.length ? n : '*'; App.render(); });
App.act('sa.acAllS', () => { AC.d.states = AC.d.states === '*' ? [] : '*'; App.render(); });
App.act('sa.acS', el => { const n = acTog(AC.d.states === '*' ? [] : AC.d.states, el.dataset.s); AC.d.states = n.length ? n : '*'; App.render(); });
App.act('sa.acAllSec', () => { AC.d.sectors = '*'; App.render(); });
App.act('sa.acSec', el => { const n = acTog(AC.d.sectors === '*' ? [] : AC.d.sectors, el.dataset.s); AC.d.sectors = n.length ? n : '*'; App.render(); });
App.act('sa.acF', el => { AC.d.fields[el.dataset.f] = el.dataset.m; App.render(); });
App.act('sa.acReset', () => { AC.key = null; App.render(); });
App.act('sa.acSave', () => {
  const [kind, id] = AC.key.split(':'), t = acTarget(kind, id); if (!t) return;
  const before = t.rule ? clone(t.rule) : null, after = draftRule(AC.d), bs = BS();
  let extra = '';
  if (t.kind === 'role') t.obj.rule = after;
  else if (t.kind === 'api') t.obj.rule = after;
  else { const u = t.obj; u.rule = after;
    if (u.status === 'Pending access') { u.roles = (u.pendingRoles || []).slice(); delete u.pendingRoles; u.status = 'Active'; extra = ' · account activated';
      App.sysAudit({ module: 'Users', action: 'Access granted · account moved from Pending access to Active', ref: u.name, old: 'Pending access', new: 'Active', board: u.board }); } }
  DB.bump();
  const ref = t.kind === 'role' ? t.label + ' (role)' : t.api && !t.obj.email ? t.label + ' (API account)' : t.label;
  App.audit({ module: 'Data access rules', action: t.kind === 'role' ? 'Changed role data-access rule' : before && before.boards.length ? 'Changed user data-access rule' : 'Assigned user data-access rule', ref, old: before ? ruleTxt(before) : 'No rule (default deny)', new: ruleTxt(after), board: bs || (after.boards !== '*' && after.boards.length === 1 ? after.boards[0] : null) });
  const sc = tmpScope(t.roles, after);
  App.sysAudit({ module: 'Access enforcement', action: 'Re-applied rule to dashboards, drill-downs, lists, search, exports, scheduled reports and APIs', ref, new: `${App.num(sc.apps.length)} applications · ${App.num(sc.entities.length)} entities visible` });
  AC.saved = { key: AC.key, t: App.nowISO(), text: `Rule applied at once to dashboards, drill-downs, lists, search, exports, scheduled reports and APIs${t.kind === 'role' ? ` for ${holders(t.id).length} users` : ''}${extra} · ${App.num(sc.apps.length)} applications now visible` };
  AC.key = null; App.toast('Data-access rule saved', 'ok', 'Applied everywhere at once' + extra + ' · recorded in the audit log with before / after');
  App.render();
});

/* =====================================================================
   #6  VIEW AS USER (access preview)
   ===================================================================== */
const pvUser = (rid, board) => { const id = 'u-pv-' + rid + (board ? '-' + board : ''); let u = DB.user(id); const r = DB.role(rid);
  if (!u) { u = { id, name: 'Sample user · ' + r.name + (board ? ' (' + board + ')' : ''), title: 'Role preview · ' + r.name + (board ? ' · ' + board : ''), email: 'preview@dqi', mobile: '', orgType: board ? 'Board' : 'QCI', org: board || 'Role preview', roles: [rid], rule: board ? DB.ALL({ boards: [board] }) : null, status: 'Active', from: DB.TODAY, to: null, lastLogin: null, mfa: false, consent: DB.TODAY, board: board || null, dashboards: [], created: DB.TODAY, synthetic: true }; DB.users.push(u); DB.bump(); }
  return u; };
const viewasPage = ([id]) => {
  const mode = App.get('sa.va.mode', 'user'), q = App.get('sa.va.q', '').toLowerCase();
  const list = mode === 'user' ? usersIn(null).filter(u => u.status !== 'Closed' && (!q || (u.name + u.org).toLowerCase().includes(q))) : DB.roles.filter(r => !q || r.name.toLowerCase().includes(q));
  const selId = id || (mode === 'user' ? (usersIn(null).filter(u => u.status === 'Pending access').slice(-1)[0] || DB.user('u-fssai')).id : null);
  const u = selId ? (DB.user(selId) || null) : null;
  const left = UI.card({ flush: true, body: `<div style="padding:14px 16px 10px" class="stack-8">${UI.seg('sa.va.mode', [['user', 'User'], ['role', 'Role']], 'user')}${UI.search('sa.va.q', mode === 'user' ? 'Search users' : 'Search roles')}</div>
    <div class="sa-rl" style="max-height:620px;overflow:auto">${mode === 'user' ? list.map(x => `<button data-go="${H('viewas/' + x.id)}" class="${u && x.id === u.id ? 'on' : ''}">${UI.avatar(x.name, 30)}<span><b>${esc(x.name)}</b><small>${esc(x.org)}</small></span><span class="n">${x.status === 'Pending access' ? UI.tag('No access', 'bad') : ''}</span></button>`).join('')
      : list.map(r => `<button data-act="sa.vaRole" data-r="${r.id}" class="${u && u.id === 'u-pv-' + r.id ? 'on' : ''}"><span class="kpi-ic tone-info" style="width:30px;height:30px;border-radius:9px;display:grid;place-items:center">${UI.i('key')}</span><span><b>${esc(r.name)}</b><small>${holders(r.id).length} users</small></span></button>`).join('')}</div>` });
  let right;
  if (!u) right = UI.card({ body: UI.empty('eye', 'Select a user or a role', 'The preview shows exactly what they would see, read-only.') });
  else {
    const sc = DB.scope(u), r = DB.effRule(u), ds = Dash.forUser(u);
    const ex = sc.apps.filter(a => a.status === 'In progress').slice(0, 5);
    right = `<div class="stack-14">${UI.card({ body: `<div class="between">${UI.who(u.name, (u.title || u.org) + ' · ' + rolesOf(u).map(roleName).join(', '), 44)}<span class="row">${stChip(u.status)}${UI.btn('Open preview', { act: 'sa.vaOpen', data: { id: u.id }, kind: 'primary', icon: 'eye' })}</span></div>
        <div class="mt">${UI.callout('info', 'Read-only preview', 'Opens the Leadership screens with this ' + (u.synthetic ? 'role\'s' : 'user\'s') + ' exact access. Restricted fields show as "Restricted"; export is disabled. The preview is recorded in the audit log.')}</div>` })}
      ${!r ? `<div class="sa-deny">${UI.i('lock')}<div><b>This user sees nothing (default deny)</b><small>No data-access rule has been assigned yet. Every dashboard, list, search, export and API call returns nothing. The preview will show the "No data access" page.</small></div><span class="sp"></span>${UI.btn('Assign access', { go: H('access/user/' + u.id), sm: true, kind: 'primary', icon: 'shield' })}</div>` : ''}
      ${r ? UI.card({ title: 'Effective access', icon: 'shield', sub: esc(ruleTxt(r)), body: `<div class="kpis k4" style="margin:0">${UI.kpi({ label: 'Applications', value: App.num(sc.apps.length), icon: 'filetext', tone: 'info' })}${UI.kpi({ label: 'Entities', value: App.num(sc.entities.length), icon: 'building', tone: 'info' })}${UI.kpi({ label: 'Certificates', value: App.num(sc.certs.length), icon: 'qr', tone: 'info' })}${UI.kpi({ label: 'Boards · schemes', value: sc.boards.length + ' · ' + sc.schemes.length, icon: 'layers', tone: 'info' })}</div>` }) : ''}
      ${r ? `<div class="grid g2">${UI.card({ title: 'Fields', icon: 'eye', body: `<table class="tbl dense"><tbody>${DB.FIELDS.map(f => `<tr><td>${esc(f.name)}</td><td class="al-r">${sc.mode(f.id) === 'hide' ? UI.restricted() : modeTag(sc.mode(f.id))}</td></tr>`).join('')}</tbody></table>` })}
        ${UI.card({ title: 'Dashboards', icon: 'grid', sub: 'Assigned to the user or one of their roles', body: ds.length ? ds.map(d => `<div class="between" style="padding:7px 0;border-top:1px solid var(--line-2)"><span><b>${esc(d.name)}</b><small class="faint" style="display:block">${d.pages.length} page${d.pages.length > 1 ? 's' : ''} · ${(d.users || []).includes(u.id) ? 'named user' : 'via role'}</small></span>${UI.chip(d.status)}</div>`).join('') : UI.empty('grid', 'No dashboard assigned', 'Assign one in Dashboards (#9).') })}</div>` : ''}
      ${r ? UI.card({ title: 'Record list as this user sees it', icon: 'list', sub: 'First 5 in-progress applications in their access', flush: true, body: UI.table({ cls: 'dense', rows: ex, empty: 'No in-progress applications in this access', cols: [{ l: 'Application', r: a => `<span class="mono">${esc(a.id)}</span>` }, { l: 'Entity', r: a => fvx(sc, 'entity', (DB.entity(a.entity) || {}).name) }, { l: 'Board', r: a => UI.board(a.board) }, { l: 'Stage', r: a => sc.mode('dates') === 'hide' ? UI.restricted() : UI.stage(a.common) }, { l: 'Fee', al: 'r', r: a => fvx(sc, 'fee', App.inr(a.fee)) }, { l: 'Contact', r: a => fvx(sc, 'contact', ((DB.entity(a.entity) || {}).contact || {}).name) }, { l: 'PAN', r: a => fvx(sc, 'ids', (DB.entity(a.entity) || {}).pan) }] }) }) : ''}
      </div>`;
  }
  return UI.ph({ eyebrow: UI.uc(2), title: 'View As User', sub: 'Check what a user — or anyone holding a role — will see, before or after granting access, without logging in as them.' })
    + `<div class="grid g-12">${left}${right}</div>`;
};
App.act('sa.vaRole', el => App.go(H('viewas/' + pvUser(el.dataset.r).id)));
App.act('sa.vaOpen', el => App.startPreview(el.dataset.id));

/* =====================================================================
   #7–9  DASHBOARDS: by-role view · guided wizard · visual builder · lifecycle · assignment
   (Super Admin #7–9 · Board Admin #3 through the same code with the board scope)
   ===================================================================== */
const FILTERS = [['board', 'Board'], ['scheme', 'Scheme'], ['sector', 'Sector'], ['state', 'State'], ['district', 'District'], ['period', 'Period']];
const CEOW = ['tva', 'delay', 'problem'], NOBY = ['kpi', 'funnel', 'heat', 'flags'].concat(CEOW), NOKPI = ['funnel', 'heat', 'flags'].concat(CEOW);
/* Status breakdown: every status present in the KPI's records, all included by default; untick to leave one out */
const stPick = w => { const all = Dash.group(w.kpi, App.scope(), { period: 'fy' }, 'status').map(x => x.k), off = w.hideSt || [];
  return `<div><span class="lbl" style="display:block;margin:8px 0 6px">Statuses to show</span><div class="sa-chips">${all.map(s => `<button class="sa-c ${off.includes(s) ? '' : 'on'}" data-act="sa.wSt" data-s="${esc(s)}"><span class="bx">${UI.i('check')}</span>${esc(s)}</button>`).join('') || '<span class="sa-note">No records for this KPI</span>'}</div></div>`; };
App.act('sa.wSt', el => { const { d, w } = sw(); if (!w) return; const s = el.dataset.s, off = w.hideSt = (w.hideSt || []).slice(), i = off.indexOf(s); if (i >= 0) off.splice(i, 1); else off.push(s); d.updated = DB.TODAY; App.render(); });
const WICON = { kpi: 'target', bar: 'chart', line: 'route', donut: 'percent', table: 'list', map: 'pin', funnel: 'filter', heat: 'grid', flags: 'flag', tva: 'target', delay: 'users', problem: 'pin' };
const WDESC = { kpi: 'One number with target colour', bar: 'Compare by Board, scheme, State…', line: 'Trend by month', donut: 'Share of a total', table: 'Ranked list', map: 'State shading on India map', funnel: 'Stage-by-stage drop-off', heat: 'Pending by stage × age', flags: 'SLA, NC spike, expiry alerts', tva: 'Schemes on track, at risk, behind', delay: 'QCI, assessor, applicant, third party', problem: 'Where problems concentrate' };
const work = d => d.draft || d;
const editable = d => { if (d.status === 'Published' && !d.draft) d.draft = clone({ name: d.name, desc: d.desc, audience: d.audience, board: d.board, filters: d.filters, pages: d.pages }); return d.draft || d; };
const allWidgets = d => [d].concat(d.draft ? [d.draft] : []).flatMap(x => x.pages.flatMap(p => p.widgets));
const findPage = (x, pid) => x.pages.find(p => p.id === pid);
const syncAssign = (d, kind, id, fn) => [d].concat(d.draft ? [d.draft] : []).forEach(x => { const o = kind === 'dash' ? x : kind === 'page' ? findPage(x, id) : x.pages.flatMap(p => p.widgets).find(w => w.id === id); if (o) { o.roles = o.roles || []; o.users = o.users || []; fn(o); } });
const roleUsers = (rid, bs) => usersIn(bs).filter(u => u.status !== 'Closed' && (u.roles || []).includes(rid));
const audienceUsers = d => DB.users.filter(u => !synthetic(u) && u.status !== 'Closed' && (!BS() || u.board === BS()) && ((d.users || []).includes(u.id) || rolesOf(u).some(r => (d.roles || []).includes(r))));
const dRoles = d => BS() ? (d.baRoles || []) : (d.roles || []);
const curDash = () => DB.dashboard(App.state.params[0]);
const assignTxt = o => { const r = (o.roles || []).map(roleName), u = (o.users || []).map(userName); return r.length || u.length ? r.concat(u).join(', ') : 'Everyone who has the dashboard'; };
const fld = (l, inner, req) => `<label class="field"><span class="lbl">${l}${req ? '<i class="req">*</i>' : ''}</span>${inner}</label>`;
const inp = (pick, data, v, ph = '') => `<div class="inp"><input data-sa-pick="${pick}" ${Object.entries(data).map(([k, x]) => `data-${k}="${esc(x)}"`).join(' ')} value="${esc(v)}" placeholder="${esc(ph)}"></div>`;
const sel = (pick, data, v, opts, dis) => `<select class="sa-sel" data-sa-pick="${pick}" ${Object.entries(data).map(([k, x]) => `data-${k}="${esc(x)}"`).join(' ')} ${dis ? 'disabled' : ''}>${opts.map(o => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(ov)}" ${String(v ?? '') === String(ov) ? 'selected' : ''}>${esc(ol)}</option>`; }).join('')}</select>`;
const W0 = (type, kpi, by, title = '', span, filters = {}) => ({ id: DB.uid('w'), type, kpi, by: NOBY.includes(type) ? null : by || (type === 'line' ? 'month' : type === 'map' ? 'state' : 'scheme'), title, span: span || (type === 'kpi' ? 1 : 2), filters, roles: [], users: [] });
const roleChoices = () => DB.roles.filter(r => !r.inactive && (!BS() || BOARD_ROLES.includes(r.id)));
const roleLabel = rid => BS() && rid === 'board_ceo' ? 'Board viewer (CEO / Director)' : roleName(rid);
const PERS_ORDER = ['chair', 'board_ceo', 'board_officer', 'division_head', 'regulator', 'ministry_viewer', 'state_nodal', 'finance', 'data_steward', 'supervisor', 'case_officer', 'board_admin', 'super_admin'];
const personaFor = u => App.personaOf[PERS_ORDER.find(x => (u.roles || []).includes(x))] || 'ld';
const thumbOf = pages => { const ws = (pages[0] || { widgets: [] }).widgets, k = ws.filter(w => w.type === 'kpi'), o = ws.filter(w => w.type !== 'kpi');
  return `<div class="sa-th">${k.slice(0, 4).map(() => '<i class="k"></i>').join('')}${o.slice(0, 4).map(w => `<i class="s${Math.min(4, w.span || 2)}">${UI.i(WICON[w.type] || 'chart')}</i>`).join('')}</div>`; };

/* ---------- templates (wizard step 1) ---------- */
const TPLS = [
  { id: 'nat', cat: 'lead', name: 'National overview', icon: 'home', desc: 'QCI-wide KPIs, pending applications by common stage and accredited entities by State', roles: ['chair', 'division_head'], aud: 'QCI leadership', filters: ['board', 'scheme', 'sector', 'state', 'district', 'period'],
    pages: () => [{ name: 'Overview', widgets: [W0('kpi', 'k_recv'), W0('kpi', 'k_appr'), W0('kpi', 'k_pend'), W0('kpi', 'k_ent'), W0('bar', 'k_pend', 'common', 'Pending by common stage', 2), W0('map', 'k_ent', 'state', 'Accredited entities by State', 2)] }] },
  { id: 'board', cat: 'board', name: 'Board dashboard', icon: 'building', desc: 'One Board: received, pending, turnaround and NCs; pending by scheme; ageing heat-map; flags', roles: ['board_ceo', 'board_officer'], aud: 'Board CEO / Director and officers', filters: ['scheme', 'state', 'period'], needsBoard: true,
    pages: b => [{ name: 'Board view', widgets: [W0('kpi', 'k_recv', null, '', 1, { board: b }), W0('kpi', 'k_pend', null, '', 1, { board: b }), W0('kpi', 'k_tat', null, '', 1, { board: b }), W0('kpi', 'k_nc', null, '', 1, { board: b }), W0('bar', 'k_pend', 'scheme', 'Pending by scheme', 2, { board: b }), W0('heat', 'k_pend', null, 'Ageing by stage', 2, { board: b })] }, { name: 'Alerts', widgets: [W0('flags', 'k_pend', null, 'Flags & alerts', 2, { board: b }), W0('table', 'k_pend', 'state', 'Pending by State', 2, { board: b })] }] },
  { id: 'state', cat: 'gov', name: 'State view', icon: 'pin', desc: 'One State: accredited entities and pending applications by district and Board', roles: ['state_nodal'], aud: 'State nodal officers', filters: ['board', 'district', 'period'],
    pages: () => [{ name: 'State', widgets: [W0('kpi', 'k_ent'), W0('kpi', 'k_pend'), W0('kpi', 'k_cert'), W0('bar', 'k_ent', 'district', 'Accredited entities by district', 2), W0('bar', 'k_pend', 'board', 'Pending by Board', 2)] }] },
  { id: 'scheme', cat: 'board', name: 'Scheme progress', icon: 'layers', desc: 'Scheme intake and certification trend for divisions and sponsoring Ministries', roles: ['division_head', 'ministry_viewer'], aud: 'Divisions and sponsoring Ministries', filters: ['scheme', 'state', 'period'],
    pages: () => [{ name: 'Progress', widgets: [W0('kpi', 'k_recv'), W0('kpi', 'k_cert'), W0('kpi', 'k_pend'), W0('kpi', 'k_tat'), W0('line', 'k_recv', 'month', 'Applications received by month', 2), W0('bar', 'k_cert', 'state', 'Certificates by State', 2)] }] },
  { id: 'fin', cat: 'ops', name: 'Finance – fee collection', icon: 'rupee', desc: 'Fee collected by month and by Board', roles: ['finance'], aud: 'Finance team', filters: ['board', 'period'],
    pages: () => [{ name: 'Collections', widgets: [W0('kpi', 'k_fee'), W0('kpi', 'k_appr'), W0('line', 'k_fee', 'month', 'Fee collected by month', 2), W0('donut', 'k_fee', 'board', 'Fee collected by Board', 2)] }] },
  { id: 'reg', cat: 'gov', name: 'Regulator lab status', icon: 'flask', desc: 'For regulators relying on NABL accreditation: accredited labs, pending, suspensions, by scheme and State', roles: ['regulator'], aud: 'External regulators', filters: ['scheme', 'state', 'period'], board: 'NABL',
    pages: b => [{ name: 'Lab status', widgets: [W0('kpi', 'k_ent', null, 'Accredited laboratories', 1, { board: b }), W0('kpi', 'k_pend', null, '', 1, { board: b }), W0('kpi', 'k_susp', null, '', 1, { board: b }), W0('kpi', 'k_fee', null, '', 1, { board: b }), W0('bar', 'k_ent', 'scheme', 'Accredited labs by scheme', 2, { board: b }), W0('table', 'k_pend', 'state', 'Pending applications by State', 2, { board: b })] }] }
];
TPLS.push(
  /* Leadership */
  { id: 'exec', cat: 'lead', name: 'Executive summary', icon: 'star', desc: 'Eight headline KPIs on one screen plus received and pending by Board — for a quick weekly review', roles: ['chair'], aud: 'QCI leadership', filters: ['board', 'period'],
    pages: () => [{ name: 'Summary', widgets: [W0('kpi', 'k_recv'), W0('kpi', 'k_appr'), W0('kpi', 'k_rej'), W0('kpi', 'k_pend'), W0('kpi', 'k_ent'), W0('kpi', 'k_susp'), W0('kpi', 'k_tat'), W0('kpi', 'k_sla'), W0('bar', 'k_recv', 'board', 'Received by Board', 2), W0('bar', 'k_pend', 'board', 'Pending by Board', 2)] }] },
  { id: 'sla', cat: 'lead', name: 'SLA & turnaround monitor', icon: 'clock', desc: 'Where applications are delayed: SLA breach %, turnaround trend, ageing heat-map, pending by State', roles: ['chair', 'board_ceo'], aud: 'QCI leadership and Board heads', filters: ['board', 'scheme', 'state', 'period'],
    pages: () => [{ name: 'Delays', widgets: [W0('kpi', 'k_sla'), W0('kpi', 'k_tat'), W0('kpi', 'k_pend'), W0('heat', 'k_pend', null, 'Ageing by stage', 2), W0('line', 'k_tat', 'month', 'Average turnaround by month', 2), W0('table', 'k_pend', 'state', 'Pending by State', 2), W0('bar', 'k_pend', 'board', 'Pending by Board', 2)] }] },
  { id: 'pipe', cat: 'lead', name: 'Application pipeline', icon: 'filter', desc: 'Stage-by-stage funnel from receipt to certificate, with pending by common stage and by scheme', roles: ['chair', 'division_head'], aud: 'QCI leadership', filters: ['board', 'scheme', 'period'],
    pages: () => [{ name: 'Pipeline', widgets: [W0('kpi', 'k_recv'), W0('kpi', 'k_pend'), W0('kpi', 'k_appr'), W0('kpi', 'k_cert'), W0('funnel', 'k_recv', null, 'Receipt to certificate', 2), W0('bar', 'k_pend', 'common', 'Pending by common stage', 2), W0('table', 'k_pend', 'scheme', 'Pending by scheme', 4)] }] },
  { id: 'geo', cat: 'lead', name: 'Geographic coverage', icon: 'map', desc: 'Accredited entities on the India map with State and district rankings', roles: ['chair', 'state_nodal'], aud: 'QCI leadership and States', filters: ['board', 'scheme', 'state', 'period'],
    pages: () => [{ name: 'Coverage', widgets: [W0('kpi', 'k_ent'), W0('kpi', 'k_cert'), W0('map', 'k_ent', 'state', 'Accredited entities by State', 2), W0('bar', 'k_ent', 'state', 'Top States', 2), W0('table', 'k_ent', 'district', 'Accredited entities by district', 4)] }] },
  { id: 'quality', cat: 'lead', name: 'Quality & non-conformities', icon: 'alert', desc: 'Open NCs, rejections and suspensions; NC trend and the schemes raising most NCs; pattern flags', roles: ['chair', 'board_ceo'], aud: 'Quality heads', filters: ['board', 'scheme', 'period'],
    pages: () => [{ name: 'Quality', widgets: [W0('kpi', 'k_nc'), W0('kpi', 'k_rej'), W0('kpi', 'k_susp'), W0('line', 'k_nc', 'month', 'NCs raised by month', 2), W0('bar', 'k_nc', 'scheme', 'Open NCs by scheme', 2), W0('flags', 'k_pend', null, 'Flags & alerts', 4)] }] },
  { id: 'expiry', cat: 'lead', name: 'Renewals & expiring accreditations', icon: 'calendar', desc: 'Active certificates, suspensions and the expiry flags at 30 / 60 / 90 days', roles: ['board_ceo', 'board_officer'], aud: 'Board heads and officers', filters: ['board', 'scheme', 'state'],
    pages: () => [{ name: 'Renewals', widgets: [W0('kpi', 'k_ent'), W0('kpi', 'k_cert'), W0('kpi', 'k_susp'), W0('flags', 'k_ent', null, 'Expiring & other flags', 2), W0('bar', 'k_cert', 'board', 'Certificates issued by Board', 2), W0('table', 'k_ent', 'scheme', 'Accredited entities by scheme', 4)] }] },
  /* Board & division */
  { id: 'boardops', cat: 'board', name: 'Board operations (3 pages)', icon: 'layers', desc: 'Intake, processing and quality pages for one Board — a fuller alternative to the Board dashboard', roles: ['board_ceo', 'supervisor'], aud: 'Board heads and supervisors', filters: ['scheme', 'state', 'period'], needsBoard: true,
    pages: b => [{ name: 'Intake', widgets: [W0('kpi', 'k_recv', null, '', 1, { board: b }), W0('kpi', 'k_appr', null, '', 1, { board: b }), W0('kpi', 'k_rej', null, '', 1, { board: b }), W0('line', 'k_recv', 'month', 'Received by month', 2, { board: b }), W0('bar', 'k_recv', 'scheme', 'Received by scheme', 2, { board: b })] },
      { name: 'Processing', widgets: [W0('kpi', 'k_pend', null, '', 1, { board: b }), W0('kpi', 'k_sla', null, '', 1, { board: b }), W0('kpi', 'k_tat', null, '', 1, { board: b }), W0('heat', 'k_pend', null, 'Ageing by stage', 2, { board: b }), W0('table', 'k_pend', 'state', 'Pending by State', 2, { board: b })] },
      { name: 'Quality', widgets: [W0('kpi', 'k_nc', null, '', 1, { board: b }), W0('kpi', 'k_susp', null, '', 1, { board: b }), W0('bar', 'k_nc', 'scheme', 'Open NCs by scheme', 2, { board: b }), W0('flags', 'k_pend', null, 'Flags', 2, { board: b })] }] },
  { id: 'div', cat: 'board', name: 'Division performance', icon: 'chart', desc: 'For NDIE / PADD style divisions: intake, ratings issued, turnaround and State-wise spread', roles: ['division_head'], aud: 'Division heads', filters: ['scheme', 'state', 'period'], needsBoard: true,
    pages: b => [{ name: 'Division', widgets: [W0('kpi', 'k_recv', null, '', 1, { board: b }), W0('kpi', 'k_cert', null, 'Ratings / certificates issued', 1, { board: b }), W0('kpi', 'k_tat', null, '', 1, { board: b }), W0('kpi', 'k_pend', null, '', 1, { board: b }), W0('donut', 'k_cert', 'scheme', 'Issued by scheme', 2, { board: b }), W0('bar', 'k_recv', 'state', 'Received by State', 2, { board: b })] }] },
  /* Government & regulators */
  { id: 'ministry', cat: 'gov', name: 'Ministry scheme review', icon: 'book', desc: 'For a sponsoring Ministry: scheme intake and certification trend, State spread and map', roles: ['ministry_viewer'], aud: 'Sponsoring Ministries', filters: ['scheme', 'state', 'period'],
    pages: () => [{ name: 'Scheme review', widgets: [W0('kpi', 'k_recv'), W0('kpi', 'k_cert'), W0('kpi', 'k_ent'), W0('kpi', 'k_pend'), W0('line', 'k_cert', 'month', 'Certificates by month', 2), W0('map', 'k_ent', 'state', 'Coverage by State', 2)] }] },
  { id: 'district', cat: 'gov', name: 'District view', icon: 'pin', desc: 'District-level detail for State officers: entities, pending and certificates by district and Board', roles: ['state_nodal'], aud: 'State nodal officers', filters: ['board', 'district', 'period'],
    pages: () => [{ name: 'Districts', widgets: [W0('kpi', 'k_ent'), W0('kpi', 'k_pend'), W0('table', 'k_ent', 'district', 'Accredited entities by district', 2), W0('table', 'k_pend', 'district', 'Pending by district', 2), W0('donut', 'k_ent', 'board', 'Entities by Board', 2), W0('bar', 'k_cert', 'district', 'Certificates by district', 2)] }] },
  { id: 'cbreg', cat: 'gov', name: 'Certification body status', icon: 'shield', desc: 'For regulators relying on NABCB: accredited certification and inspection bodies, suspensions and pending', roles: ['regulator'], aud: 'External regulators', filters: ['scheme', 'state', 'period'], board: 'NABCB',
    pages: b => [{ name: 'CB status', widgets: [W0('kpi', 'k_ent', null, 'Accredited bodies', 1, { board: b }), W0('kpi', 'k_pend', null, '', 1, { board: b }), W0('kpi', 'k_susp', null, '', 1, { board: b }), W0('bar', 'k_ent', 'scheme', 'Accredited bodies by scheme', 2, { board: b }), W0('table', 'k_ent', 'state', 'By State', 2, { board: b })] }] },
  { id: 'health', cat: 'gov', name: 'Healthcare quality', icon: 'shield', desc: 'For health departments: NABH hospitals and NABL medical labs on two pages — accreditation, pending and spread', roles: ['ministry_viewer', 'state_nodal'], aud: 'Health departments', filters: ['state', 'period'],
    pages: () => [{ name: 'Hospitals (NABH)', widgets: [W0('kpi', 'k_ent', null, 'Accredited healthcare organisations', 1, { board: 'NABH' }), W0('kpi', 'k_pend', null, '', 1, { board: 'NABH' }), W0('bar', 'k_ent', 'scheme', 'By NABH scheme', 2, { board: 'NABH' }), W0('bar', 'k_ent', 'state', 'By State', 2, { board: 'NABH' })] },
      { name: 'Medical labs (NABL)', widgets: [W0('kpi', 'k_ent', null, 'Accredited medical labs', 1, { board: 'NABL', scheme: 'NABL-M' }), W0('kpi', 'k_pend', null, '', 1, { board: 'NABL', scheme: 'NABL-M' }), W0('bar', 'k_ent', 'state', 'Medical labs by State', 4, { board: 'NABL', scheme: 'NABL-M' })] }] },
  /* Operations & finance */
  { id: 'stake', cat: 'ops', name: 'Stakeholder issues (Q-Setu)', icon: 'headset', desc: 'Open Q-Setu tickets by Board and State, alongside pending applications', roles: ['chair', 'board_ceo'], aud: 'Leadership and Board heads', filters: ['board', 'state'],
    pages: () => [{ name: 'Issues', widgets: [W0('kpi', 'k_tix'), W0('kpi', 'k_pend'), W0('bar', 'k_tix', 'board', 'Open tickets by Board', 2), W0('table', 'k_tix', 'state', 'Open tickets by State', 2)] }] },
  { id: 'feeboard', cat: 'ops', name: 'Fee collection by Board', icon: 'rupee', desc: 'One Board\'s fee collected by month and scheme — for Board finance officers', roles: ['finance', 'board_ceo'], aud: 'Finance and Board heads', filters: ['scheme', 'period'], needsBoard: true,
    pages: b => [{ name: 'Fees', widgets: [W0('kpi', 'k_fee', null, '', 1, { board: b }), W0('kpi', 'k_appr', null, '', 1, { board: b }), W0('line', 'k_fee', 'month', 'Fee collected by month', 2, { board: b }), W0('bar', 'k_fee', 'scheme', 'Fee collected by scheme', 2, { board: b })] }] }
);
const TPL_CATS = [['all', 'All'], ['lead', 'Leadership'], ['board', 'Board & division'], ['gov', 'Government & regulators'], ['ops', 'Operations & finance']];
const tplVisible = () => { const c = App.get('sa.tpl.cat', 'all'), q = String(App.get('sa.tpl.q', '')).toLowerCase().trim(); return TPLS.filter(t => (c === 'all' || t.cat === c) && (!q || (t.name + ' ' + t.desc + ' ' + t.aud).toLowerCase().includes(q))); };
const tplPages = (t, b) => t.pages(b).map((p, i) => Object.assign({ id: 'p' + (i + 1), roles: [], users: [] }, p));

/* ---------- list (#7–9) with "By role" ---------- */
const dashForRole = (rid, bs) => DB.dashboards.filter(d => d.status !== 'Retired' && (!bs || d.board === bs) && ((d.roles || []).includes(rid) || (d.baRoles || []).includes(rid)));
const howStrip = () => `<div class="sa-how">${[['1', 'Create', 'Start blank, from a template or by cloning', 'plus'], ['2', 'Add widgets', 'Pick KPIs and charts on a live canvas with real data', 'grid'], ['3', 'Assign to roles & publish', 'Choose roles or named users; preview as them; publish', 'send']].map(([n, t, s, ic]) => `<div><span class="n">${n}</span><span class="sp"><b>${t}</b><small>${s}</small></span>${UI.i(ic)}</div>`).join(`<span class="ar">${UI.i('ar')}</span>`)}</div>`;
const dashboardsPage = () => {
  const bs = BS();
  if (bs && !delegated(bs, 'dashboards')) return notDelegated('Dashboard');
  const all = DB.dashboards.filter(d => !bs || d.board === bs), tab = App.get('sa.dl.tab', 'roles');
  const head = UI.ph({ eyebrow: bs ? `Delegated administration · ${bs} only` : UI.uc(2), title: bs ? `Board Dashboards · ${bs}` : 'Dashboards',
    sub: bs ? `Create, clone, publish and retire dashboards on ${bs} data for ${bs} roles and users. KPIs come read-only from the central KPI library.` : 'Create dashboards for each role without code, preview them as the people who will receive them, and publish.',
    actions: UI.btn('New dashboard', { act: 'sa.wzStart', kind: 'primary', icon: 'plus' }) }) + howStrip();
  const tabs = UI.tabs('sa.dl.tab', [['roles', 'By role', roleChoices().length], ['live', 'Live', all.filter(d => d.status === 'Published').length], ['draft', 'Drafts & unpublished changes', all.filter(d => d.status === 'Draft' || d.draft).length], ['archive', 'Archive (retired)', all.filter(d => d.status === 'Retired').length], ['all', 'All dashboards', all.length]], 'roles');
  if (tab === 'roles') {
    const rows = roleChoices();
    return head + tabs + UI.card({ flush: true, body: UI.table({ rows, cols: [
      { l: 'Role', w: '20%', r: r => `<b>${esc(roleLabel(r.id))}</b><small>${r.central ? 'Central' : 'Board-level'} · ${esc(r.desc)}</small>` },
      { l: 'Users', al: 'r', r: r => `<b>${roleUsers(r.id, bs).length}</b>` },
      { l: 'Dashboards this role receives', w: '38%', r: r => { const ds = dashForRole(r.id, bs); return ds.length ? `<div class="sa-chips">${ds.map(d => `<a class="sa-dchip ${d.status === 'Published' ? '' : 'draft'}" href="${H('dashboard/' + d.id)}" ${tip(d.name + '\n' + d.status + ' · v' + d.version + (d.draft ? ' · unpublished changes' : ''))}>${UI.i('grid')}${esc(work(d).name)}${d.status === 'Published' ? '' : `<em>${esc(d.status)}</em>`}</a>`).join('')}</div>` : '<span class="sa-note">None yet — users with only this role see no dashboard</span>'; } },
      { l: 'Landing dashboard', w: '17%', r: r => { const pub = dashForRole(r.id, bs).filter(d => d.status === 'Published').map(d => d.name); const opts = [...new Set([r.landing].concat(pub))];
        return bs ? `<span class="muted">${esc(r.landing)}</span><small>Set centrally</small>` : sel('roleLanding', { r: r.id }, r.landing, opts); } },
      { l: '', al: 'r', r: r => UI.btn('Create dashboard for this role', { act: 'sa.wzStart', data: { r: r.id }, sm: true, kind: 'soft', icon: 'plus' }) }] }) })
      + `<div class="mt">${UI.callout('info', 'Data always follows each user\'s own rule (A-05)', 'Assigning a dashboard to a role decides who sees it in their menu. The numbers inside are always limited by each viewer\'s data-access rule, so the same dashboard shows a State nodal officer only their State.')}</div>`;
  }
  const fq = App.get('sa.dl.q', '').toLowerCase(), fs = App.get('sa.dl.st', ''), fo = App.get('sa.dl.own', '');
  const rows = all.filter(d => (tab === 'all' ? (!fs || d.status === fs) : tab === 'live' ? d.status === 'Published' : tab === 'draft' ? d.status === 'Draft' || d.draft : d.status === 'Retired') && (!fo || d.owner === fo) && (!fq || (work(d).name + ' ' + (work(d).desc || '')).toLowerCase().includes(fq)));
  return head + tabs + UI.card({ flush: true, body: `<div style="padding:14px 20px 0">${UI.toolbar(UI.search('sa.dl.q', 'Search by name') + (tab === 'all' ? UI.select('sa.dl.st', [['', 'All statuses'], 'Draft', 'Published', 'Retired']) : ''), UI.select('sa.dl.own', [['', 'Created by: anyone']].concat([...new Set(all.map(d => d.owner))].sort().map(o => [o, 'Created by: ' + o]))))}</div>` + UI.table({ rows, empty: tab === 'archive' ? 'No retired dashboards' : 'No dashboards here yet', rowGo: d => H('dashboard/' + d.id), cols: [
      { l: 'Dashboard', w: '28%', r: d => `<div class="row" style="align-items:flex-start">${thumbOf(work(d).pages)}<span><b>${esc(work(d).name)}</b><small>${esc(work(d).desc || '')}</small></span></div>` },
      { l: 'Board', r: d => d.board ? UI.board(d.board) : '<span class="faint">QCI-wide</span>' },
      { l: 'Pages · widgets', al: 'r', r: d => `${work(d).pages.length} · ${work(d).pages.reduce((s, p) => s + p.widgets.length, 0)}` },
      { l: 'Assigned to', w: '24%', r: d => d.status === 'Retired' ? `<small>${esc(d.retiredReason || '')}</small>` : `<span class="sa-note" style="color:var(--ink-2)">${esc(bs ? (dRoles(d).map(roleLabel).concat((d.users || []).map(userName)).join(', ') || 'Nobody yet') : assignTxt(d))}</span><small>${audienceUsers(d).length} users</small>` },
      { l: 'Status', r: d => stChip(d.status) + (d.draft ? '<small style="color:var(--amber-ink)">Unpublished changes</small>' : '') },
      { l: 'Version', al: 'r', r: d => 'v' + d.version },
      { l: 'Updated', r: d => `${App.fd(d.updated)}<small>${esc(d.owner)}</small>` }] }) })
    + (tab === 'archive' ? `<div class="mt">${UI.callout('info', 'Archive', 'Retired dashboards are removed from users\' menus and kept here for audit. They can be cloned as a starting point.')}</div>` : '');
};
PICK.roleLanding = (v, el) => { const r = DB.role(el.dataset.r); if (!r || r.landing === v) return; const old = r.landing; r.landing = v; DB.bump();
  App.audit({ module: 'Roles', action: 'Changed default landing dashboard', ref: r.name, old, new: v }); App.toast('Landing dashboard changed', 'ok', `${esc(r.name)} users open "${esc(v)}" first`); App.render(); };

/* ---------- guided wizard (sa/dashboard/new) ---------- */
const WZ = { init: false };
const wzReset = (rid) => { const bs = BS(); Object.assign(WZ, { init: true, step: 0, start: 'tpl', tpl: rid === 'regulator' ? 'reg' : rid === 'state_nodal' ? 'state' : rid === 'finance' ? 'fin' : ['board_ceo', 'board_officer'].includes(rid) || bs ? 'board' : rid === 'ministry_viewer' || rid === 'division_head' ? 'scheme' : 'nat', tplBoard: bs || 'NABL', clone: '', roles: rid ? [rid] : [], users: [], preRole: rid || null, filters: [], err: '' });
  ['name', 'aud', 'desc', 'board'].forEach(k => App.ui['sa.wz.' + k] = ''); };
App.act('sa.wzStart', el => { wzReset(el.dataset && el.dataset.r); App.go(H('dashboard/new')); });
const wzTpl = () => TPLS.find(t => t.id === WZ.tpl);
const wzBoard = () => BS() || (WZ.start === 'tpl' ? (wzTpl().board || (wzTpl().needsBoard ? WZ.tplBoard : '')) : WZ.start === 'clone' && DB.dashboard(WZ.clone) ? DB.dashboard(WZ.clone).board || '' : '');
const wzPages = () => { const b = App.get('sa.wz.board', '') || wzBoard() || null;
  if (WZ.start === 'tpl') return tplPages(wzTpl(), b);
  if (WZ.start === 'clone' && DB.dashboard(WZ.clone)) return clone(work(DB.dashboard(WZ.clone)).pages);
  return [{ id: 'p1', name: 'Overview', widgets: [], roles: [], users: [] }]; };
const wizardPage = () => {
  const bs = BS(); if (!WZ.init) wzReset(null);
  const steps = ['Start from', 'Details', 'Who sees it', 'Create draft'], s = WZ.step, g = k => App.get('sa.wz.' + k, '');
  let body = '';
  if (s === 0) {
    const srcs = DB.dashboards.filter(d => !bs || d.board === bs);
    body = `<div class="radio-cards" style="grid-template-columns:repeat(3,minmax(0,1fr))">${[['blank', 'Blank dashboard', 'Start with one empty page', 'file'], ['tpl', 'From a template', 'Pages and widgets pre-filled; change anything later', 'layers'], ['clone', 'Clone an existing dashboard', 'Copy its pages and widgets (not its assignment)', 'copy']].map(([k, t, sub, ic]) => `<button class="rc ${WZ.start === k ? 'on' : ''}" data-act="sa.wzSrc" data-k="${k}">${UI.i(ic)}<span><b>${t}</b><small>${sub}</small></span></button>`).join('')}</div>
      ${WZ.start === 'tpl' ? `<div class="sa-tplbar"><span class="sec-t">Templates · ${TPLS.length}</span>${UI.seg('sa.tpl.cat', TPL_CATS.map(([k, l]) => [k, l, k === 'all' ? TPLS.length : TPLS.filter(t => t.cat === k).length]), 'all')}${UI.search('sa.tpl.q', 'Search templates')}</div><div class="sa-tpls">${tplVisible().length ? '' : UI.empty('search', 'No template matches', 'Try another category or word')}${tplVisible().map(t => `<button class="sa-tc ${WZ.tpl === t.id ? 'on' : ''}" data-act="sa.wzTpl" data-t="${t.id}"><div class="hd"><span class="ic">${UI.i(t.icon)}</span><b>${esc(t.name)}</b>${WZ.tpl === t.id ? `<span class="ck">${UI.i('check')}</span>` : ''}</div>${thumbOf(tplPages(t, 'NABL'))}<small>${esc(t.desc)}</small><span class="ft">${t.pages('NABL').reduce((x, p) => x + p.widgets.length, 0)} widgets · for ${esc(t.roles.map(roleName).join(', '))}${t.board ? ' · ' + t.board : ''}</span></button>`).join('')}</div>
        ${wzTpl().needsBoard ? `<div class="row mt"><span class="sa-note">Board for this template</span>${bs ? UI.board(bs) : `<span style="width:200px">${sel('wzBoard', {}, WZ.tplBoard, DB.boards.map(b => [b.id, b.id + ' · ' + b.kind]))}</span>`}</div>` : ''}` : ''}
      ${WZ.start === 'clone' ? `<div class="mt" style="max-width:520px">${fld('Dashboard to clone', `<div class="sel-wrap full"><select data-sa-pick="wzClone"><option value="">Select…</option>${srcs.map(d => `<option value="${d.id}" ${WZ.clone === d.id ? 'selected' : ''}>${esc(d.name)} · ${esc(d.status)} v${d.version}</option>`).join('')}</select>${UI.i('cd')}</div>`, true)}</div>` : ''}`;
  } else if (s === 1) {
    body = `<div class="grid g-21"><div class="form-grid">
      ${UI.field({ l: 'Dashboard name', k: 'sa.wz.name', req: true, ph: 'e.g. Legal Metrology – Lab Status' })}
      ${UI.field({ l: 'Board scope', k: 'sa.wz.board', opts: bs ? [[bs, bs]] : [['', 'QCI-wide (every Board in the viewer\'s access)']].concat(DB.boards.map(b => [b.id, b.id + ' only'])), lock: bs ? 'Your Board' : false, hint: 'Widgets are filtered to this Board; viewers still see only what their rule allows' })}
      <div class="full">${UI.field({ l: 'Description', k: 'sa.wz.desc', type: 'textarea', rows: 2 })}</div>
      <div class="full"><span class="lbl" style="font-size:12.5px;font-weight:600;color:var(--ink-2)">Dashboard filters shown to users</span><div class="sa-chips mt-8">${FILTERS.map(([k, l]) => `<button class="sa-c ${WZ.filters.includes(k) ? 'on' : ''}" data-act="sa.wzFilt" data-k="${k}"><span class="bx">${UI.i('check')}</span>${l}</button>`).join('')}</div></div></div>
      <div>${UI.card({ title: 'Starting content', icon: 'layers', body: `${thumbOf(wzPages())}<div class="stack-8 mt">${wzPages().map(p => `<div class="between"><b style="font-size:13px">${esc(p.name)}</b><small class="faint">${p.widgets.length} widgets</small></div>`).join('')}</div>` })}</div></div>`;
  } else if (s === 2) {
    const aud = new Set(); WZ.roles.forEach(r => roleUsers(r, bs).forEach(u => aud.add(u.id))); WZ.users.forEach(u => aud.add(u));
    body = `<div class="grid g-21"><div class="stack-14">
      <div><div class="sec-t">Roles</div><div class="sa-chips">${roleChoices().map(r => `<button class="sa-c ${WZ.roles.includes(r.id) ? 'on' : ''}" data-act="sa.wzRole" data-r="${r.id}"><span class="bx">${UI.i('check')}</span>${esc(roleLabel(r.id))} <span class="faint" style="font-weight:500">${roleUsers(r.id, bs).length}</span></button>`).join('')}</div></div>
      <div><div class="sec-t">Named users</div><div class="sa-chips">${WZ.users.map(u => `<span class="sa-c on" style="padding-right:6px">${esc(userName(u))}<button class="icon-btn" style="width:20px;height:20px" data-act="sa.wzUn" data-u="${u}" aria-label="Remove">${UI.i('x')}</button></span>`).join('') || '<span class="faint" style="font-size:12.5px">None</span>'}</div>
        <label class="sel-wrap full mt-8"><select data-sa-pick="wzUser"><option value="">+ Add a named user…</option>${usersIn(bs).filter(u => u.status !== 'Closed' && !WZ.users.includes(u.id)).map(u => `<option value="${u.id}">${esc(u.name)} · ${esc(u.org)}${u.status === 'Pending access' ? ' (pending access)' : ''}</option>`).join('')}</select>${UI.i('cd')}</label></div>
      ${UI.callout('info', 'Data follows each user\'s own rule (A-05)', 'Who sees the dashboard is decided here; what each of them sees inside it is always limited by their own data-access rule. Restricted fields show as "Restricted".')}</div>
      ${UI.card({ title: 'Who gets it', icon: 'users', body: `<div class="sa-big" style="grid-template-columns:1fr"><div class="${aud.size ? '' : 'zero'}"><small>Users who will receive it</small><b>${aud.size}</b></div></div>
        <table class="tbl dense mt-8"><tbody>${WZ.roles.map(r => `<tr><td>${esc(roleLabel(r))}</td><td class="al-r"><b>${roleUsers(r, bs).length}</b> users</td></tr>`).join('')}${WZ.users.map(u => `<tr><td>${esc(userName(u))} <small>named user</small></td><td class="al-r">1</td></tr>`).join('')}</tbody></table>
        ${!aud.size ? `<p class="sa-note mt-8">Nobody is selected — the draft can still be built and assigned later.</p>` : ''}` })}</div>`;
  } else {
    const pg = wzPages(), aud = new Set(); WZ.roles.forEach(r => roleUsers(r, bs).forEach(u => aud.add(u.id))); WZ.users.forEach(u => aud.add(u));
    body = `<div class="grid g-21">${UI.card({ title: 'Summary', icon: 'checkc', body: UI.kv([['Name', esc(g('name'))], ['Who sees it', esc(WZ.roles.map(roleLabel).concat(WZ.users.map(userName)).join(', ') || 'Nobody yet · assign later')], ['Description', esc(g('desc') || '—')], ['Board scope', g('board') ? UI.board(g('board')) : 'QCI-wide'], ['Starts from', WZ.start === 'tpl' ? 'Template · ' + esc(wzTpl().name) : WZ.start === 'clone' ? 'Clone of ' + esc((DB.dashboard(WZ.clone) || {}).name) : 'Blank'], ['Pages · widgets', pg.length + ' · ' + pg.reduce((x, p) => x + p.widgets.length, 0)], ['Filters shown', WZ.filters.map(f => FILTERS.find(x => x[0] === f)[1]).join(', ') || 'None'], ['Who sees it', `${aud.size} users · ${esc(WZ.roles.map(roleLabel).concat(WZ.users.map(userName)).join(', ') || 'nobody yet')}`]], 2) })}
      ${UI.card({ title: 'Next', icon: 'ar', body: `<div class="stack-8">${UI.sys('The draft opens in the visual builder with a live preview on real data')}${UI.sys('Add or change widgets, preview as each role, then publish')}${UI.sys('Nothing is visible to users until you publish')}</div>${thumbOf(pg)}` })}</div>`;
  }
  return UI.ph({ back: H('dashboards'), eyebrow: (bs ? `${bs} · ` : UI.uc(2) + ' &nbsp;') + 'New dashboard', title: 'Create a dashboard' + (WZ.preRole ? ' for ' + esc(roleLabel(WZ.preRole)) : ''), sub: 'Four short steps. Everything can be changed later in the builder.' })
    + `<div class="card sa-wz"><div class="sa-wz-h">${UI.steps(steps, s)}</div><div class="sa-wz-b">${WZ.err ? `<div class="mb">${UI.callout('bad', WZ.err)}</div>` : ''}${body}</div>
      <div class="sa-wz-f">${s ? UI.btn('Back', { act: 'sa.wzBack', icon: 'al' }) : UI.btn('Cancel', { go: H('dashboards') })}<span class="sp"></span><span class="sa-note">Step ${s + 1} of 4</span>${s < 3 ? UI.btn(s === 2 ? 'Review' : 'Next', { act: 'sa.wzNext', kind: 'primary', icon: 'ar', iconRight: true }) : UI.btn('Create draft & open builder', { act: 'sa.wzCreate', kind: 'primary', icon: 'check' })}</div></div>`;
};
App.act('sa.wzSrc', el => { WZ.start = el.dataset.k; WZ.err = ''; App.render(); });
App.act('sa.wzTpl', el => { WZ.tpl = el.dataset.t; WZ.err = ''; App.render(); });
PICK.wzBoard = v => { WZ.tplBoard = v; App.render(); };
PICK.wzClone = v => { WZ.clone = v; WZ.err = ''; App.render(); };
App.act('sa.wzFilt', el => { WZ.filters = acTog(WZ.filters, el.dataset.k); App.render(); });
App.act('sa.wzRole', el => { WZ.roles = acTog(WZ.roles, el.dataset.r); App.render(); });
App.act('sa.wzUn', el => { WZ.users = WZ.users.filter(x => x !== el.dataset.u); App.render(); });
PICK.wzUser = v => { if (v && !WZ.users.includes(v)) { WZ.users.push(v); App.render(); } };
App.act('sa.wzBack', () => { WZ.step = Math.max(0, WZ.step - 1); WZ.err = ''; App.render(); });
App.act('sa.wzNext', () => { const bs = BS(), g = k => String(App.get('sa.wz.' + k, '')).trim(); WZ.err = '';
  if (WZ.step === 0) {
    if (WZ.start === 'clone' && !WZ.clone) { WZ.err = 'Choose a dashboard to clone'; App.render(); return; }
    const t = WZ.start === 'tpl' ? wzTpl() : null, src = WZ.start === 'clone' ? DB.dashboard(WZ.clone) : null, b = wzBoard();
    App.ui['sa.wz.name'] = t ? t.name + (b && t.id !== 'reg' ? ' – ' + b : '') : src ? 'Copy of ' + src.name : '';
    App.ui['sa.wz.aud'] = t ? t.aud : src ? src.audience || '' : ''; App.ui['sa.wz.desc'] = t ? t.desc : src ? src.desc || '' : ''; App.ui['sa.wz.board'] = bs || b || '';
    WZ.filters = t ? t.filters.slice() : src ? (work(src).filters || []).slice() : ['scheme', 'state', 'period'];
    if (!WZ.preRole && !WZ.roles.length && t) WZ.roles = t.roles.filter(r => roleChoices().some(x => x.id === r));
  }
  if (WZ.step === 1 && !g('name')) { WZ.err = 'Give the dashboard a name'; App.render(); return; }
  if (WZ.step === 1 && DB.dashboards.some(d => d.status !== 'Retired' && work(d).name.trim().toLowerCase() === g('name').toLowerCase())) { WZ.err = 'A dashboard with this name already exists · choose another name'; App.render(); return; }
  WZ.step++; App.render(); });
App.act('sa.wzCreate', () => { const bs = BS(), g = k => String(App.get('sa.wz.' + k, '')).trim(), me = App.user().name;
  const pages = wzPages(); pages.forEach(p => { p.id = DB.uid('p'); p.roles = []; p.users = []; p.widgets.forEach(w => { w.id = DB.uid('w'); w.roles = []; w.users = []; }); });
  const d = { id: 'D-' + DB.uid('X').slice(2), name: g('name'), desc: g('desc'), audience: WZ.roles.map(roleLabel).concat(WZ.users.map(userName)).join(', '), board: bs || g('board') || null, filters: WZ.filters.slice(), pages, status: 'Draft', version: 1, owner: me, updated: DB.TODAY, roles: [], users: WZ.users.slice(), history: [] };
  if (bs) { d.baRoles = WZ.roles.slice(); d.users = [...new Set(d.users.concat(WZ.roles.flatMap(r => roleUsers(r, bs).map(u => u.id))))]; } else d.roles = WZ.roles.slice();
  const from = WZ.start === 'tpl' ? 'template "' + wzTpl().name + '"' : WZ.start === 'clone' ? 'clone of ' + (DB.dashboard(WZ.clone) || {}).name : 'blank';
  d.history.unshift({ v: 1, t: App.nowISO(), by: me, note: 'Draft created from ' + from });
  DB.dashboards.push(d);
  App.audit({ module: 'Dashboards', action: 'Created dashboard draft (wizard)', ref: d.name, old: '—', new: `Draft v1 · from ${from} · ${d.pages.length} page(s), ${d.pages.reduce((x, p) => x + p.widgets.length, 0)} widget(s) · ${d.board || 'QCI-wide'}`, board: d.board });
  if (WZ.roles.length || WZ.users.length) App.audit({ module: 'Dashboards', action: 'Assigned dashboard', ref: d.name, old: 'Nobody', new: WZ.roles.map(roleLabel).concat(WZ.users.map(userName)).join(', '), board: d.board });
  d.created = { t: App.nowISO(), text: `Draft created from ${from}. Add or change widgets on the canvas, preview as the people who will receive it, then publish.` };
  WZ.init = false; App.toast('Draft created', 'ok', 'Opening the visual builder'); App.go(H('dashboard/' + d.id)); });

/* ---------- visual builder (sa/dashboard/<id>) ---------- */
const previewUser = (d, v) => { if (!v) return null; const [k, id] = [v.slice(0, 1), v.slice(2)];
  if (k === 'u') return DB.user(id);
  const r = DB.role(id); if (!r) return null; const b = BS() || (d.board && !r.central ? d.board : null);
  return pvUser(id, b); };
const fullPreviewUser = (d, v) => { const u = previewUser(d, v); if (!u) return null; if (Dash.forUser(u).some(x => x.id === d.id)) return u;
  if (v[0] === 'r') return audienceUsers(d).find(x => (x.roles || []).includes(v.slice(2))) || null; return null; };
const wTb = (w, i, n, ro) => ro ? '' : `<div class="sa-wtb">
  <button class="sa-ib" data-act="sa.wMove" data-w="${w.id}" data-dir="-1" ${i === 0 ? 'disabled' : ''} ${tip('Move earlier')}>${UI.i('cl')}</button><button class="sa-ib" data-act="sa.wMove" data-w="${w.id}" data-dir="1" ${i === n - 1 ? 'disabled' : ''} ${tip('Move later')}>${UI.i('cr')}</button>
  ${w.type === 'kpi' ? '' : `<span class="sa-spn" ${tip('Width (of 4 columns)')}>${[1, 2, 3, 4].map(k => `<button class="${(w.span || 2) === k ? 'on' : ''}" data-act="sa.wSpan" data-w="${w.id}" data-n="${k}">${k}</button>`).join('')}</span>`}
  <button class="sa-ib" data-act="sa.wSel" data-w="${w.id}" data-focus="vis" ${tip('Assign · who sees this widget')}>${UI.i('users')}</button><button class="sa-ib" data-act="sa.wDel" data-w="${w.id}" ${tip('Delete widget')}>${UI.i('trash')}</button></div>`;
const dashPage = ([id]) => {
  if (id === 'new') return wizardPage();
  const bs = BS(), d = DB.dashboard(id);
  if (!d || (bs && d.board !== bs)) return notFound('Dashboard', H('dashboards'));
  const w = work(d), ro = d.status === 'Retired';
  const pg = findPage(w, App.get('sa.db.pg.' + d.id, w.pages[0].id)) || w.pages[0];
  const asV = App.get('sa.db.as.' + d.id, ''), asU = previewUser(d, asV);
  const sc = asU ? DB.scope(asU) : App.scope(), f = Dash.F('sa.dbp.' + d.id);
  const selId = App.get('sa.db.sel.' + d.id, ''), selW = pg.widgets.find(x => x.id === selId);
  const aud = audienceUsers(d), roles = dRoles(d);
  const acts = [UI.btn('Version history', { act: 'sa.dbHist', icon: 'history' }), UI.btn('Clone', { act: 'sa.dbClone', icon: 'copy' })];
  if (!ro) acts.push(UI.btn('Retire', { act: 'sa.dbRetire', kind: 'danger-soft', icon: 'ban' }), UI.btn('Save draft', { act: 'sa.dbSave', icon: 'check' }), UI.btn(d.status === 'Draft' ? 'Publish' : 'Publish changes', { act: 'sa.dbPublish', kind: 'primary', icon: 'send', disabled: d.status === 'Published' && !d.draft }));
  /* left: pages + widget library */
  const left = `<div class="sa-bl stack-14">${UI.card({ title: 'Pages', icon: 'filetext', flush: true, body: `<div class="sa-plist">${w.pages.map(p => `<button class="${p.id === pg.id ? 'on' : ''}" data-key="sa.db.pg.${d.id}" data-tab="${p.id}">${UI.i('filetext')}<span class="sp">${esc(p.name)}</span>${(p.roles || []).length || (p.users || []).length ? `<span ${tip('Page assigned to\n' + assignTxt(p))}>${UI.i('lock')}</span>` : ''}<em>${p.widgets.length}</em></button>`).join('')}</div>
      ${ro ? '' : `<div class="sa-pact">${UI.btn('Add', { act: 'sa.pgAdd', sm: true, kind: 'subtle', icon: 'plus' })}${UI.btn('', { act: 'sa.pgRen', sm: true, kind: 'subtle', icon: 'edit', tip: 'Rename page' })}${UI.btn('', { act: 'sa.pgAssign', sm: true, kind: 'subtle', icon: 'users', tip: 'Page assignment (#9)' })}${w.pages.length > 1 ? UI.btn('', { act: 'sa.pgDel', sm: true, kind: 'subtle', icon: 'trash', tip: 'Delete page' }) : ''}</div>`}` })}
    ${ro ? '' : UI.card({ title: 'Widget library', icon: 'grid', sub: 'Click to add to "' + esc(pg.name) + '"', flush: true, body: `<div class="sa-lib">${DB.WIDGET_TYPES.map(([t, l, ic]) => `<button data-act="sa.wAdd" data-t="${t}">${UI.i(WICON[t] || ic)}<span><b>${esc(t === 'donut' ? 'Pie / donut chart' : l)}</b><small>${esc(WDESC[t] || '')}</small></span>${UI.i('plus')}</button>`).join('')}</div>` })}</div>`;
  /* centre: live canvas */
  const pageVis = !asU || Dash.visible(pg, asU);
  const vis = x => !asU || Dash.visible(x, asU);
  const kp = pg.widgets.filter(x => x.type === 'kpi'), rest = pg.widgets.filter(x => x.type !== 'kpi'), hiddenN = pg.widgets.filter(x => !vis(x)).length;
  const cols = +w.cols || 4, cell = (x, i, n) => `<div class="sa-wc ${x.type === 'kpi' ? '' : 's' + Math.min(cols, x.span || 2)} ${x.id === selId ? 'sel' : ''}">${wTb(x, i, n, ro)}<div class="sa-wov" data-act="sa.wSel" data-w="${x.id}" ${ro ? 'style="display:none"' : ''}></div>${Dash.widget(x, { sc, f })}</div>`;
  const pvOpts = [['', 'Builder view · my access, all widgets']].concat(roles.map(r => ['r:' + r, 'Role · ' + roleLabel(r)])).concat(aud.slice(0, 40).map(u => ['u:' + u.id, 'User · ' + u.name + (u.board ? ' (' + u.board + ')' : '')]));
  const canFull = asU && d.status === 'Published' && fullPreviewUser(d, asV);
  const canvas = `<div class="card sa-cvc"><div class="sa-cvh"><div><b>${esc(pg.name)}</b><small>${d.draft || d.status === 'Draft' ? 'Draft' : 'Published'} · live data · ${asU ? 'as ' + esc(asU.name) : 'your access'}</small></div><span class="sp"></span>
      <label class="sel-wrap"><span>${UI.i('eye')} Preview as</span><select data-sa-pick="dbAs">${pvOpts.map(([v, l]) => `<option value="${esc(v)}" ${v === asV ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>${UI.i('cd')}</label>
      ${UI.btn('Full preview', { act: 'sa.dbFullPv', data: { v: asV }, sm: true, kind: 'soft', icon: 'ext', disabled: !canFull, tip: !asU ? 'Pick a role or user to preview as' : !canFull ? 'Publish first — the full preview opens the dashboard exactly as the user receives it' : '' })}</div>
    <div class="sa-canvas ${asU ? 'as' : ''}">
      ${asU ? `<div class="sa-asbar">${UI.i('eye')}<span>Previewing as <b>${esc(asU.name)}</b> · ${esc(ruleTxt(DB.effRule(asU)))}</span>${hiddenN ? `<em>${hiddenN} widget${hiddenN > 1 ? 's' : ''} hidden for this ${asV[0] === 'r' ? 'role' : 'user'}</em>` : ''}</div>` : ''}
      ${asU && sc.none ? `<div class="sa-deny mb">${UI.i('lock')}<div><b>${esc(asU.name)} sees nothing</b><small>No data-access rule yet (default deny). Widgets are empty.</small></div></div>` : ''}
      ${!pageVis ? UI.callout('warn', `Page "${esc(pg.name)}" is hidden for ${esc(asU.name)}`, 'Page-level assignment excludes them (#9).') : `${(w.filters || []).length ? Dash.filterBar('sa.dbp.' + d.id, w.filters) : ''}
      ${kp.filter(vis).length ? `<div class="sa-cvk">${kp.filter(vis).map((x, i, a) => cell(x, kp.indexOf(x), kp.length)).join('')}</div>` : ''}
      <div class="sa-cv" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${rest.filter(vis).map(x => cell(x, rest.indexOf(x), rest.length)).join('')}
        ${ro || asU ? '' : `<div class="sa-add s${rest.length % 2 ? 2 : 2}"><span>${UI.i('plus')} Add a widget</span><div>${[['kpi', 'KPI tile'], ['bar', 'Bar'], ['line', 'Line'], ['table', 'Table'], ['map', 'Map']].map(([t, l]) => `<button data-act="sa.wAdd" data-t="${t}">${l}</button>`).join('')}</div></div>`}</div>`}
    </div></div>`;
  /* right: properties of the selected widget, else dashboard details + assignment */
  let right;
  if (selW && !ro) {
    const fb = (selW.filters || {}).board || '';
    const rolesW = roleChoices(), usersW = usersIn(bs).filter(u => u.status !== 'Closed');
    right = UI.card({ title: 'Widget properties', icon: 'sliders', sub: esc((DB.WIDGET_TYPES.find(t => t[0] === selW.type) || [])[1]) + ' · on "' + esc(pg.name) + '"', actions: UI.btn('', { act: 'sa.wDone', sm: true, kind: 'subtle', icon: 'x', tip: 'Close properties' }), body: `<div class="stack-14 sa-props">
      ${fld('Title', inp('wp', { k: 'title' }, selW.title, (DB.kpi(selW.kpi) || {}).name || ''))}
      ${fld('Chart type', sel('wp', { k: 'type' }, selW.type, DB.WIDGET_TYPES.map(([a, b]) => [a, a === 'donut' ? 'Pie / donut chart' : a === 'kpi' ? 'Number card (KPI tile)' : b])))}
      ${fxPanel(selW)}
      ${NOKPI.includes(selW.type) || selW.formula ? '' : fld('KPI' + (bs ? ' <span class="sa-lock">' + UI.i('lock') + 'central library</span>' : ''), sel('wp', { k: 'kpi' }, selW.kpi, DB.kpis.map(k => [k.id, k.name])))}
      ${NOBY.includes(selW.type) ? '' : fld('Breakdown', sel('wp', { k: 'by' }, selW.by, DB.BREAKDOWNS.map(([a, b]) => [a, b])))}${selW.by === 'status' && !selW.formula ? stPick(selW) : ''}
      ${selW.type === 'donut' && !selW.formula ? fld('Legend', sel('wp', { k: 'legend' }, selW.legend === false ? 'hide' : 'show', [['show', 'Show legend'], ['hide', 'Hide legend (names on hover)']])) : ''}
      ${selW.type === 'donut' && !selW.formula ? fld('Values shown', sel('wp', { k: 'vals' }, selW.vals || 'count', [['count', 'Counts'], ['pct', 'Percentages'], ['both', 'Counts and percentages'], ['none', 'Hide values (shape only)']])) : ''}
      <div><div class="sec-t">Default filters</div><div class="stack-8">
        ${fld('Board', sel('wp', { k: 'f.board' }, fb, bs ? [[bs, bs]] : [['', 'Any Board']].concat(DB.boards.map(b => [b.id, b.id])), !!bs))}
        ${fld('Scheme', sel('wp', { k: 'f.scheme' }, (selW.filters || {}).scheme || '', [['', 'Any scheme']].concat(DB.schemes.filter(s => (!fb || s.board === fb) && (!bs || s.board === bs)).map(s => [s.id, schShort(s.id)]))))}
        ${fld('State', sel('wp', { k: 'f.state' }, (selW.filters || {}).state || '', [['', 'Any State']].concat(DB.states.map(s => [s.code, s.name]))))}</div></div>
      ${selW.type === 'kpi' ? '' : `<div><div class="sec-t">Width</div><div class="seg">${[1, 2, 3, 4].map(k => `<button class="${(selW.span || 2) === k ? 'on' : ''}" data-act="sa.wSpan" data-w="${selW.id}" data-n="${k}">${k === 4 ? 'Full' : k + '/4'}</button>`).join('')}</div></div>`}
      <div id="sa-vis"><div class="sec-t">Visible to <small class="faint" style="text-transform:none;letter-spacing:0;font-weight:500">· #9 widget level</small></div>
        <div class="sa-chips">${rolesW.map(r => `<button class="sa-c ${(selW.roles || []).includes(r.id) ? 'on' : ''}" data-act="sa.wpRole" data-r="${r.id}"><span class="bx">${UI.i('check')}</span>${esc(roleLabel(r.id))}</button>`).join('')}</div>
        <div class="sa-chips mt-8">${(selW.users || []).map(u => `<span class="sa-c on" style="padding-right:6px">${esc(userName(u))}<button class="icon-btn" style="width:20px;height:20px" data-act="sa.wpUn" data-u="${u}">${UI.i('x')}</button></span>`).join('')}</div>
        <label class="sel-wrap full mt-8"><select data-sa-pick="wpUser"><option value="">+ Named user…</option>${usersW.filter(u => !(selW.users || []).includes(u.id)).map(u => `<option value="${u.id}">${esc(u.name)}</option>`).join('')}</select>${UI.i('cd')}</label>
        <p class="sa-note mt-8">${(selW.roles || []).length || (selW.users || []).length ? 'Only these roles / users see this widget.' : 'Nobody selected = everyone who has the dashboard.'} Data inside follows each viewer's rule.</p></div>
      <div class="row">${UI.btn('Delete widget', { act: 'sa.wDel', data: { w: selW.id }, sm: true, kind: 'danger-soft', icon: 'trash' })}<span class="sp"></span>${UI.btn('Done', { act: 'sa.wDone', sm: true, kind: 'primary', icon: 'check' })}</div></div>` });
  } else {
    const rb = roles.map(r => ({ r, n: roleUsers(r, bs).length }));
    right = `<div class="stack-14">${UI.card({ title: 'Dashboard', icon: 'grid', sub: 'Select a widget on the canvas to edit it', body: `<div class="stack-8 sa-props">
        ${fld('Name', ro ? esc(w.name) : inp('dbf', { f: 'name' }, w.name), true)}
        ${fld('Description', ro ? esc(w.desc || '—') : inp('dbf', { f: 'desc' }, w.desc || ''))}
        ${fld('Layout (number of columns)', sel('dbf', { f: 'cols' }, String(w.cols || 4), [['2', '2 columns'], ['3', '3 columns'], ['4', '4 columns']], ro))}
        ${fld('Board scope', sel('dbf', { f: 'board' }, w.board || '', [['', 'QCI-wide']].concat(DB.boards.map(b => [b.id, b.id])), !!bs || ro))}
        <div><span class="lbl" style="font-size:12.5px;font-weight:600;color:var(--ink-2)">Filters shown to users</span><div class="sa-chips mt-8">${FILTERS.map(([k, l]) => `<button class="sa-c ${(w.filters || []).includes(k) ? 'on' : ''}" ${ro ? 'disabled' : `data-act="sa.dbFilt" data-k="${k}"`}><span class="bx">${UI.i('check')}</span>${l}</button>`).join('')}</div></div>
        <div class="row wrap">${UI.mini('Version', 'v' + d.version + (d.draft ? '+' : ''))}${UI.mini('Pages', w.pages.length)}${UI.mini('Widgets', w.pages.reduce((s, p) => s + p.widgets.length, 0))}</div></div>` })}
      ${UI.card({ title: 'Who sees it', icon: 'users', sub: (bs ? `${bs} roles and users only` : '#9 dashboard level') + ' · data follows each user\'s rule', body: `<div class="stack-8">
        <div class="sa-chips">${roleChoices().map(r => `<button class="sa-c ${roles.includes(r.id) ? 'on' : ''}" ${ro ? 'disabled' : `data-act="sa.dbRole" data-r="${r.id}"`}><span class="bx">${UI.i('check')}</span>${esc(roleLabel(r.id))}</button>`).join('')}</div>
        ${bs && (d.roles || []).length ? `<p class="sa-note">${UI.i('lock')} Also assigned centrally to: <b style="color:var(--ink-2)">${esc(d.roles.map(roleName).join(', '))}</b></p>` : ''}
        <div class="sa-chips">${(d.users || []).filter(u => !bs || !roles.some(r => ((DB.user(u) || {}).roles || []).includes(r))).map(uid => `<span class="sa-c on" style="padding-right:6px">${esc(userName(uid))}${ro ? '' : `<button class="icon-btn" style="width:20px;height:20px" data-act="sa.dbUnUser" data-u="${uid}" aria-label="Remove">${UI.i('x')}</button>`}</span>`).join('')}</div>
        ${ro ? '' : `<label class="sel-wrap full"><select data-sa-pick="dbAddUser"><option value="">+ Assign to a named user…</option>${usersIn(bs).filter(u => u.status !== 'Closed' && !(d.users || []).includes(u.id)).map(u => `<option value="${u.id}">${esc(u.name)} · ${esc(u.org)}</option>`).join('')}</select>${UI.i('cd')}</label>`}
        <table class="tbl dense"><tbody>${rb.map(x => `<tr><td>${esc(roleLabel(x.r))}</td><td class="al-r"><b>${x.n}</b></td></tr>`).join('')}${(d.users || []).filter(u => !roles.some(r => (DB.user(u) || { roles: [] }).roles.includes(r))).map(u => `<tr><td>${esc(userName(u))} <small>named</small></td><td class="al-r"><b>1</b></td></tr>`).join('')}<tr><td><b>Total users</b></td><td class="al-r"><b>${aud.length}</b></td></tr></tbody></table>
        ${d.lastAssign ? UI.sys(d.lastAssign.text, d.lastAssign.t) : UI.sys('Shown or hidden at the users\' next screen load')}</div>` })}</div>`;
  }
  const lp = d.lastPub;
  const pubBanner = lp && d.status === 'Published' ? `<div class="sa-okbar mb">${UI.i('checkc')}<div class="sp"><b>Published v${d.version}</b><small>${esc(lp.text)}</small></div>${(lp.opts || []).slice(0, 3).map(([v, l]) => UI.btn('Open full preview as ' + esc(l), { act: 'sa.dbFullPv', data: { v }, sm: true, kind: 'light', icon: 'ext' })).join('')}</div>` : '';
  return UI.ph({ back: H('dashboards'), eyebrow: (bs ? `${bs} · ` : UI.uc(2) + ' &nbsp;') + stChip(d.status) + (d.draft ? ' ' + UI.tag('Unpublished changes', 'warn') : '') + ` <span class="faint" style="text-transform:none;letter-spacing:0">v${d.version} · ${esc(d.owner)}</span>`, title: esc(w.name || 'Untitled dashboard'), sub: esc(w.desc || ''), actions: acts.join('') })
    + (ro ? `${UI.callout('neutral', `Retired on ${App.fd(d.retiredOn || d.updated)} · kept in the archive for audit`, esc(d.retiredReason || '') + ' · removed from every user\'s menu. Clone it to start a new version.', 'lock')}<div class="mt"></div>` : '')
    + pubBanner + (d.created && d.status === 'Draft' && !lp ? `<div class="mb">${UI.sys(esc(d.created.text), d.created.t)}</div>` : '')
    + `<div class="sa-bld">${left}<div class="sa-bc">${canvas}</div><div class="sa-br">${right}</div></div>`;
};
const sw = () => { const d = curDash(), x = editable(d), pg = findPage(x, curPage(d).id), w = pg.widgets.find(q => q.id === App.get('sa.db.sel.' + d.id)); return { d, x, pg, w }; };
PICK.dbf = (v, el) => { const d = curDash(); if (!d) return; editable(d)[el.dataset.f] = el.dataset.f === 'board' ? v || null : v; d.updated = DB.TODAY; App.render(); };
PICK.dbAs = v => { const d = curDash(); App.ui['sa.db.as.' + d.id] = v; if (v) App.audit({ module: 'View as user', action: 'Previewed dashboard in the builder (read-only)', ref: work(d).name, new: v[0] === 'r' ? 'as role ' + roleLabel(v.slice(2)) : 'as ' + userName(v.slice(2)), board: d.board }); App.render(); };
PICK.wp = (v, el) => { const { d, w } = sw(); if (!w) return; const k = el.dataset.k;
  if (k.startsWith('f.')) { w.filters = Object.assign({}, w.filters); const fk = k.slice(2); if (v) w.filters[fk] = v; else delete w.filters[fk]; if (fk === 'board' && w.filters.scheme && (DB.scheme(w.filters.scheme) || {}).board !== v) delete w.filters.scheme; }
  else if (k === 'type') { w.type = v; if (NOBY.includes(v)) w.by = null; else if (!w.by) w.by = v === 'line' ? 'month' : v === 'map' ? 'state' : 'scheme'; if (v === 'kpi') w.span = 1; else if (CEOW.includes(v) && v !== 'problem') w.span = Math.max(3, w.span || 3); else if ((w.span || 1) < 2) w.span = 2; }
  else if (k === 'drill') w.drill = v !== 'no';
  else if (k === 'legend') w.legend = v !== 'hide';
  else if (k === 'by' && v === 'status' && ['k_pend', 'k_appr', 'k_rej'].includes(w.kpi) && !w.formula) { w.by = v; w.kpi = 'k_recv'; App.toast('KPI set to Applications received', 'info', 'The status split shows how the applications received ended up: approved, rejected, pending, withdrawn'); }
  else if (k === 'fx') { w.formula = v ? { a: 'k_appr', op: '/', b: 'k_recv', pct: true } : null; if (v && !w.title) w.title = 'Approval rate'; else if (!v && w.title === 'Approval rate') w.title = ''; }   /* don't leave the formula's default title on a plain KPI */
  else if (k.startsWith('fx.')) { w.formula = Object.assign({}, w.formula); w.formula[k.slice(3)] = k === 'fx.pct' ? v === '1' : v; }
  else w[k] = k === 'title' ? v.trim() : v;
  d.updated = DB.TODAY; App.render(); };
App.act('sa.dbFilt', el => { const d = curDash(), x = editable(d); x.filters = acTog(x.filters || [], el.dataset.k); App.render(); });
App.act('sa.wSel', el => { const d = curDash(); App.ui['sa.db.sel.' + d.id] = el.dataset.w; App.render(); if (el.dataset.focus) setTimeout(() => { const v = document.getElementById('sa-vis'); if (v) v.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60); });
App.act('sa.wDone', () => { const d = curDash(); App.ui['sa.db.sel.' + d.id] = ''; App.render(); });
App.act('sa.wAdd', el => { const d = curDash(), x = editable(d), p = findPage(x, curPage(d).id), b = BS() || x.board, t = el.dataset.t;
  const wd = W0(t, t === 'kpi' ? 'k_recv' : t === 'line' ? 'k_recv' : 'k_pend', t === 'bar' ? (b ? 'scheme' : 'board') : null, '', t === 'kpi' ? 1 : CEOW.includes(t) && t !== 'problem' ? 3 : 2, b ? { board: b } : {});
  p.widgets.push(wd); App.ui['sa.db.sel.' + d.id] = wd.id; App.ui['sa.db.as.' + d.id] = ''; App.toast((DB.WIDGET_TYPES.find(q => q[0] === t) || [])[1] + ' added', 'ok', 'Set its KPI, breakdown and filters on the right'); App.render(); });
App.act('sa.wMove', el => { const d = curDash(), x = editable(d), p = findPage(x, curPage(d).id), wd = p.widgets.find(q => q.id === el.dataset.w); if (!wd) return;
  const same = p.widgets.filter(q => (q.type === 'kpi') === (wd.type === 'kpi')), i = same.indexOf(wd), j = i + +el.dataset.dir; if (j < 0 || j >= same.length) return;
  const a = p.widgets.indexOf(wd), b = p.widgets.indexOf(same[j]); [p.widgets[a], p.widgets[b]] = [p.widgets[b], p.widgets[a]]; App.render(); });
App.act('sa.wSpan', el => { const d = curDash(), x = editable(d), wd = x.pages.flatMap(p => p.widgets).find(q => q.id === el.dataset.w); if (wd) { wd.span = +el.dataset.n; App.render(); } });
App.act('sa.wDel', el => { const d = curDash(), x = editable(d); x.pages.forEach(p => { p.widgets = p.widgets.filter(q => q.id !== el.dataset.w); }); if (App.get('sa.db.sel.' + d.id) === el.dataset.w) App.ui['sa.db.sel.' + d.id] = ''; App.toast('Widget removed', 'ok'); App.render(); });
const wAssign = (fn, label) => { const d = curDash(), selId = App.get('sa.db.sel.' + d.id); let before = '';
  editable(d); syncAssign(d, 'widget', selId, o => { before = before || assignTxt(o); fn(o); });
  const wd = work(d).pages.flatMap(p => p.widgets).find(q => q.id === selId); assignLog(d, `Changed widget assignment (${wd.title || (DB.kpi(wd.kpi) || {}).name})${label ? ' · ' + label : ''}`, before, assignTxt(wd)); App.render(); };
App.act('sa.wpRole', el => { const r = el.dataset.r; wAssign(o => { o.roles = acTog(o.roles, r); }, roleLabel(r)); });
App.act('sa.wpUn', el => { const u = el.dataset.u; wAssign(o => { o.users = o.users.filter(x => x !== u); }, 'removed ' + userName(u)); });
PICK.wpUser = v => { if (v) wAssign(o => { if (!o.users.includes(v)) o.users.push(v); }, 'added ' + userName(v)); };
App.act('sa.dbFullPv', el => { const d = curDash(), v = el.dataset.v, u = fullPreviewUser(d, v); if (!u) { App.toast('Nothing to preview yet', 'warn', 'Publish the dashboard and assign it first'); return; } App.startPreview(u.id, 'dash/' + d.id); });
/* dashboard-level assignment (#9) */
const assignLog = (d, action, oldV, newV) => { d.lastAssign = { t: App.nowISO(), text: `${action} · applied at the users' next screen load (${audienceUsers(d).length} users now)` }; App.audit({ module: 'Dashboards', action, ref: d.name, old: oldV, new: newV, board: d.board }); };
App.act('sa.dbRole', el => { const d = curDash(), r = el.dataset.r, bs = BS(), before = assignTxt(d);
  if (bs) { d.baRoles = d.baRoles || []; const on = !d.baRoles.includes(r); const hs = roleUsers(r, bs).map(u => u.id);
    d.baRoles = on ? d.baRoles.concat(r) : d.baRoles.filter(x => x !== r);
    syncAssign(d, 'dash', null, o => { o.users = on ? [...new Set(o.users.concat(hs))] : o.users.filter(x => !hs.includes(x)); });
    assignLog(d, (on ? 'Assigned to ' : 'Removed assignment from ') + roleLabel(r) + ` (${bs} users)`, before, assignTxt(d)); }
  else { const on = !(d.roles || []).includes(r); syncAssign(d, 'dash', null, o => { o.roles = on ? o.roles.concat(r) : o.roles.filter(x => x !== r); }); assignLog(d, (on ? 'Assigned dashboard to role ' : 'Removed assignment from role ') + roleName(r), before, assignTxt(d)); }
  App.render(); });
PICK.dbAddUser = v => { if (!v) return; const d = curDash(), before = assignTxt(d); syncAssign(d, 'dash', null, o => { if (!o.users.includes(v)) o.users.push(v); }); assignLog(d, 'Assigned dashboard to user ' + userName(v), before, assignTxt(d)); App.toast('Assigned to ' + esc(userName(v)), 'ok', d.status === 'Published' ? 'Appears in their menu at the next screen load' : 'They will see it once it is published'); App.render(); };
App.act('sa.dbUnUser', el => { const d = curDash(), v = el.dataset.u, before = assignTxt(d); syncAssign(d, 'dash', null, o => { o.users = o.users.filter(x => x !== v); }); assignLog(d, 'Removed assignment from user ' + userName(v), before, assignTxt(d)); App.render(); });
/* pages */
const curPage = d => { const w = work(d); return findPage(w, App.get('sa.db.pg.' + d.id, w.pages[0].id)) || w.pages[0]; };
App.act('sa.pgAdd', () => { const d = curDash(), x = editable(d), p = { id: DB.uid('p'), name: 'Page ' + (x.pages.length + 1), widgets: [], roles: [], users: [] }; x.pages.push(p); App.ui['sa.db.pg.' + d.id] = p.id; App.render(); });
App.act('sa.pgRen', () => { const d = curDash(), p = curPage(d); App.ui['sa.pg.name'] = p.name; App.modal({ size: 'sm', title: 'Rename page', body: UI.field({ l: 'Page name', k: 'sa.pg.name', req: true }), foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Save', { act: 'sa.pgRenOk', kind: 'primary' }) }); });
App.act('sa.pgRenOk', () => { const d = curDash(), x = editable(d), p = findPage(x, curPage(d).id), n = String(App.get('sa.pg.name', '')).trim(); if (n) p.name = n; App.closeModal(); App.render(); });
App.act('sa.pgDel', () => { const d = curDash(), x = editable(d), pid = curPage(d).id; App.confirm({ title: 'Delete page?', text: 'The page and its widgets are removed from this draft.', ok: 'Delete page', tone: 'danger', onOk: () => { x.pages = x.pages.filter(p => p.id !== pid); delete App.ui['sa.db.pg.' + d.id]; App.render(); } }); });
const AS = { kind: null, id: null, roles: [], users: [] };
const asDrawer = (keep = true) => { const bs = BS(), userChoices = usersIn(bs).filter(u => u.status !== 'Closed');
  App.drawer({ keep, width: 520, title: 'Page assignment', sub: '#9 · leave both empty = everyone who has the dashboard',
    body: `<div class="stack-14"><div><div class="sec-t">Roles</div><div class="sa-chips">${roleChoices().map(r => `<button class="sa-c ${AS.roles.includes(r.id) ? 'on' : ''}" data-act="sa.asRole" data-r="${r.id}"><span class="bx">${UI.i('check')}</span>${esc(roleLabel(r.id))}</button>`).join('')}</div></div>
      <div><div class="sec-t">Named users</div><div class="sa-chips">${AS.users.map(u => `<span class="sa-c on" style="padding-right:6px">${esc(userName(u))}<button class="icon-btn" style="width:20px;height:20px" data-act="sa.asUn" data-u="${u}" aria-label="Remove">${UI.i('x')}</button></span>`).join('') || '<span class="faint" style="font-size:12.5px">None</span>'}</div>
        <label class="sel-wrap full mt-8"><select data-sa-pick="asAdd"><option value="">+ Add a named user…</option>${userChoices.filter(u => !AS.users.includes(u.id)).map(u => `<option value="${u.id}">${esc(u.name)}</option>`).join('')}</select>${UI.i('cd')}</label></div>
      ${UI.callout('info', 'Data still follows each user\'s rule', 'Assignment decides whether the page is shown; the numbers inside are always limited by the viewer\'s data-access rule.')}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="drawer"' }) + UI.btn('Save assignment', { act: 'sa.asSave', kind: 'primary', icon: 'check' }) }); };
App.act('sa.pgAssign', () => { const p = curPage(curDash()); Object.assign(AS, { kind: 'page', id: p.id, roles: (p.roles || []).slice(), users: (p.users || []).slice() }); cur = asDrawer; asDrawer(false); });
App.act('sa.asRole', el => { AS.roles = acTog(AS.roles, el.dataset.r); asDrawer(); });
App.act('sa.asUn', el => { AS.users = AS.users.filter(x => x !== el.dataset.u); asDrawer(); });
PICK.asAdd = v => { if (v) { AS.users.push(v); asDrawer(); } };
App.act('sa.asSave', () => { const d = curDash(); let before = ''; editable(d);
  syncAssign(d, 'page', AS.id, o => { before = before || assignTxt(o); o.roles = AS.roles.slice(); o.users = AS.users.slice(); });
  assignLog(d, `Changed page "${(findPage(work(d), AS.id) || {}).name}" assignment`, before, assignTxt(AS)); App.closeDrawer(); cur = null; App.toast('Page assignment saved', 'ok', 'Shown or hidden at the users\' next screen load'); App.render(); });
/* lifecycle (#8) */
const pvOptsOf = d => dRoles(d).map(r => ['r:' + r, roleLabel(r)]).concat((d.users || []).slice(0, 2).map(u => ['u:' + u, userName(u)]));
App.act('sa.dbSave', () => { const d = curDash(); d.updated = DB.TODAY; App.audit({ module: 'Dashboards', action: d.status === 'Draft' ? 'Saved dashboard draft' : 'Saved unpublished changes', ref: work(d).name, old: '—', new: `${work(d).pages.length} page(s) · ${work(d).pages.reduce((s, p) => s + p.widgets.length, 0)} widget(s)`, board: d.board }); App.toast('Draft saved', 'ok', 'Live preview shows real data · not visible to users until published'); });
App.act('sa.dbPublish', () => { const d = curDash(), x = work(d), nw = x.pages.reduce((s, p) => s + p.widgets.length, 0), aud = audienceUsers(d), first = d.status === 'Draft', bs = BS();
  if (!nw) { App.toast('Add at least one widget before publishing', 'bad'); return; }
  const rb = dRoles(d).map(r => [roleLabel(r), roleUsers(r, bs).length]), named = (d.users || []).filter(u => !dRoles(d).some(r => ((DB.user(u) || {}).roles || []).includes(r)));
  App.modal({ size: 'md', title: `Publish "${esc(x.name)}"`, sub: first ? 'Version 1 goes live' : `Version ${d.version} → ${d.version + 1}`, body: `<div class="stack-14">
    <div class="row wrap">${UI.mini('Version', first ? 'v1' : 'v' + (d.version + 1))}${UI.mini('Pages', x.pages.length)}${UI.mini('Widgets', nw)}${UI.mini('Users who receive it', aud.length, aud.length ? 'ok' : 'warn')}</div>
    <table class="tbl dense"><thead><tr><th>Audience</th><th class="al-r">Users</th></tr></thead><tbody>${rb.map(([l, n]) => `<tr><td>Role · ${esc(l)}</td><td class="al-r"><b>${n}</b></td></tr>`).join('')}${named.map(u => `<tr><td>Named user · ${esc(userName(u))}</td><td class="al-r"><b>1</b></td></tr>`).join('') || (rb.length ? '' : '<tr><td colspan="2" class="faint">Nobody assigned yet</td></tr>')}</tbody></table>
    ${aud.length ? UI.callout('info', 'Appears in their My Dashboards at the next screen load', 'They are notified with a link. Each of them sees only the data their access rule allows (A-05).') : UI.callout('warn', 'Nobody is assigned yet', 'Assign roles or users so it appears in a menu.')}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Publish', { act: 'sa.dbPubOk', kind: 'primary', icon: 'send' }) }); });
App.act('sa.dbPubOk', () => { const d = curDash(), first = d.status === 'Draft', aud = audienceUsers(d), oldV = first ? 'Draft' : 'v' + d.version;
  if (d.draft) { Object.assign(d, d.draft); delete d.draft; }
  if (!first) d.version++; d.status = 'Published'; d.updated = DB.TODAY;
  d.history.unshift({ v: d.version, t: App.nowISO(), by: App.user().name, note: first ? 'Published' : 'Published changes' });
  d.lastPub = { t: App.nowISO(), text: `Added to the My Dashboards menu of ${aud.length} user${aud.length === 1 ? '' : 's'} at their next screen load · they were notified · data inside follows each user's access rule`, opts: pvOptsOf(d) };
  App.audit({ module: 'Dashboards', action: `Published version ${d.version}`, ref: d.name, old: oldV, new: `v${d.version} · Published · ${dRoles(d).map(roleLabel).concat((d.users || []).map(userName)).join(', ') || 'no audience'} · ${aud.length} users`, board: d.board });
  const groups = {}; aud.forEach(u => { const p = personaFor(u); (groups[p] = groups[p] || []).push(u.id); });
  Object.entries(groups).forEach(([p, ids]) => App.notify({ users: ids, title: 'New dashboard: ' + d.name, text: 'Assigned to you · open it from My Dashboards', tone: 'info', go: `#/${p}/dash/${d.id}` }));
  if (aud.length) App.sysAudit({ module: 'Notifications', action: `Notified ${aud.length} users of the new dashboard (link only, A-16)`, ref: d.name, board: d.board });
  App.closeModal(); App.ui['sa.db.sel.' + d.id] = ''; App.toast('Dashboard published', 'ok', `Visible to ${aud.length} user${aud.length === 1 ? '' : 's'} at their next screen load`); App.render(); });
App.act('sa.dbClone', () => { const s = curDash(), me = App.user().name, pages = clone(work(s).pages);
  pages.forEach(p => { p.id = DB.uid('p'); p.roles = []; p.users = []; p.widgets.forEach(w => { w.id = DB.uid('w'); w.roles = []; w.users = []; }); });
  const d = { id: 'D-' + DB.uid('X').slice(2), name: 'Copy of ' + work(s).name, desc: work(s).desc, audience: work(s).audience, board: s.board, filters: (work(s).filters || []).slice(), pages, status: 'Draft', version: 1, owner: me, updated: DB.TODAY, roles: [], users: [], history: [{ v: 1, t: App.nowISO(), by: me, note: `Cloned from ${s.name} v${s.version}` }] };
  DB.dashboards.push(d); App.audit({ module: 'Dashboards', action: 'Cloned dashboard', ref: d.name, old: s.name + ' v' + s.version, new: 'Draft v1', board: d.board }); App.toast('Dashboard cloned as a draft', 'ok', 'Assignments are not copied'); App.go(H('dashboard/' + d.id)); });
App.act('sa.dbRetire', () => { App.ui['sa.ret.reason'] = ''; App.modal({ size: 'sm', title: 'Retire dashboard', body: `<div class="stack-14">${UI.callout('warn', 'Removed from every user\'s menu', 'The dashboard is kept in the archive for audit and can be cloned later.')}${UI.field({ l: 'Reason', k: 'sa.ret.reason', type: 'textarea', rows: 3, req: true, ph: 'e.g. Replaced by the National Overview v5' })}</div>`, foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Retire', { act: 'sa.dbRetireOk', kind: 'danger' }) }); });
App.act('sa.dbRetireOk', () => { const d = curDash(), r = String(App.get('sa.ret.reason', '')).trim(); if (!r) { App.toast('A reason is required', 'bad'); return; } const n = audienceUsers(d).length, old = d.status + ' v' + d.version;
  delete d.draft; delete d.lastPub; d.status = 'Retired'; d.retiredReason = r; d.retiredOn = DB.TODAY; d.updated = DB.TODAY; d.history.unshift({ v: d.version, t: App.nowISO(), by: App.user().name, note: 'Retired · ' + r });
  App.audit({ module: 'Dashboards', action: 'Retired dashboard', ref: d.name, old, new: 'Retired · ' + r, board: d.board }); App.sysAudit({ module: 'Dashboards', action: `Removed from the menus of ${n} users · moved to archive`, ref: d.name, board: d.board });
  App.closeModal(); App.toast('Dashboard retired', 'ok', `Removed from ${n} users' menus · kept in the archive`); App.render(); });
App.act('sa.dbHist', () => { const d = curDash(), au = DB.audit.filter(a => a.module === 'Dashboards' && (a.ref === d.name || a.ref === work(d).name));
  App.drawer({ width: 520, title: 'Version history · ' + esc(d.name), sub: '#8 · who changed what, when', body: `<div class="stack-14">${UI.card({ title: 'Versions', body: UI.timeline(d.history.map(h => ({ title: `v${h.v} · ${esc(h.note)}`, actor: h.by, t: h.t.length > 10 ? h.t : h.t + 'T10:00' }))) })}
    ${UI.card({ title: 'All changes (audit log)', body: au.length ? UI.timeline(au.map(a => ({ title: esc(a.action), sub: `${esc(a.old)} → <b>${esc(a.new)}</b>`, actor: a.user, t: a.t }))) : UI.empty('history', 'No changes recorded in this session', '') })}</div>` }); });
/* =====================================================================
   #10  KPI LIBRARY
   ===================================================================== */
const MEASURES = [['count_apps', 'Count of applications'], ['count_entities', 'Count of entities'], ['count_certs', 'Count of certificates'], ['count_ncs', 'Count of NCs'], ['count_invoices', 'Count of invoices'], ['count_tickets', 'Count of tickets'], ['avg_tat', 'Average turnaround (days)'], ['sla_pct', 'SLA breach %'], ['sum_fee', 'Fee collected (₹)']];
const STATUSF = [['received', 'Received'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['pending', 'Pending'], ['suspended', 'Suspended'], ['withdrawn', 'Withdrawn'], ['active', 'Active'], ['decided', 'Decided'], ['issued', 'Issued'], ['open', 'Open'], ['paid', 'Paid']];
const kpiUse = k => { const ds = DB.dashboards.filter(d => allWidgets(d).some(w => w.kpi === k.id && !['funnel', 'heat', 'flags'].includes(w.type))); return { n: DB.dashboards.reduce((s, d) => s + work(d).pages.flatMap(p => p.widgets).filter(w => w.kpi === k.id && !['funnel', 'heat', 'flags'].includes(w.type)).length, 0), ds }; };
const kpisPage = () => {
  const sc = App.scope();
  return UI.ph({ title: 'KPI Library', sub: 'Define each KPI once and reuse it in any dashboard: a single measure, or a simple formula from two KPIs (e.g. approved ÷ received × 100). Editing a KPI updates every widget that uses it.', actions: UI.btn('New KPI', { act: 'sa.kNew', kind: 'primary', icon: 'plus' }) })
    + UI.card({ flush: true, body: UI.table({ rows: DB.kpis, rowAct: k => ({ act: 'sa.kEdit', data: { id: k.id } }), cols: [
      { l: 'KPI', w: '28%', r: k => `<b>${esc(k.name)}</b><small>${esc(k.def)}</small>` },
      { l: 'Calculation', w: '24%', r: k => k.formula ? `${UI.tag('Formula', 'info', 'percent')}<small>= ${esc(kfName(k.formula))}</small>` : `${esc((MEASURES.find(m => m[0] === k.measure) || [, k.measure])[1])}<small>Status: ${esc(k.statusF)}</small>` },
      { l: 'Target & thresholds', r: k => k.th ? `<span class="row" style="gap:4px">${k.dir === 'up' ? UI.tag('≥ ' + k.th[0], 'ok') + UI.tag('≥ ' + k.th[1], 'warn') + UI.tag('< ' + k.th[1], 'bad') : UI.tag('≤ ' + k.th[0], 'ok') + UI.tag('≤ ' + k.th[1], 'warn') + UI.tag('> ' + k.th[1], 'bad')}</span><small>${Dash.target(k) || 'No target'}</small>` : '<span class="faint">—</span>' },
      { l: 'Value now (FY)', al: 'r', r: k => { const v = Dash.value(k.id, sc, { period: 'fy' }), s = Dash.fmt(k.id, v, sc); return s == null ? UI.restricted() : `<b class="num">${s}</b>${k.th ? `<small>${UI.chip({ ok: 'On target', warn: 'Watch', bad: 'Off target' }[Dash.tone(k.id, v)], Dash.tone(k.id, v))}</small>` : ''}`; } },
      { l: 'Used in', al: 'r', r: k => { const u = kpiUse(k); return `<b>${u.n}</b> widget${u.n === 1 ? '' : 's'}<small>${u.ds.length} dashboard${u.ds.length === 1 ? '' : 's'}</small>`; } },
      { l: 'Updated', r: k => `${App.fd(k.updated)}<small>${esc(k.by)}</small>` }] }) })
    + (DB.kpis.some(k => k.lastEdit) ? `<div class="stack-8 mt">${DB.kpis.filter(k => k.lastEdit).map(k => UI.sys(k.lastEdit.text, k.lastEdit.t)).join('')}</div>` : '');
};
const KF = { id: null };
/* valid measure + status pairs only: each maps to one calculation in the engine (an invalid pair would silently fall back to another KPI) */
const MS = [['count_apps|received', 'Applications · received'], ['count_apps|approved', 'Applications · approved'], ['count_apps|rejected', 'Applications · rejected'], ['count_apps|pending', 'Applications · pending (in progress)'],
  ['avg_tat|decided', 'Average turnaround (days) · decided applications'], ['sla_pct|pending', 'SLA breach % · pending applications'], ['count_entities|active', 'Entities · with an active certificate'],
  ['count_certs|issued', 'Certificates · issued'], ['count_certs|suspended', 'Certificates · suspended or withdrawn'], ['count_ncs|open', 'Non-conformities · open'], ['sum_fee|paid', 'Fee collected (₹) · invoices paid'], ['count_tickets|open', 'Q-Setu tickets · open']];
const FMTS = [['num', 'Number'], ['pct', 'Percentage'], ['days', 'Days'], ['inr', 'Rupees']];
const kfName = fx => `${(DB.kpi(fx.a) || {}).name || '?'} ${(FX_OPS.find(o => o[0] === fx.op) || ['', '÷'])[1]} ${(DB.kpi(fx.b) || {}).name || '?'}${fx.pct ? ' × 100' : ''}`;
const kfG = a => String(App.get('sa.kf.' + a, '') ?? '').trim();
const kfFx = () => ({ a: kfG('fa'), op: kfG('fop') || '/', b: kfG('fb'), pct: kfG('fpct') === '1' });
const kfDraw = (fresh) => {
  const k = KF.id ? DB.kpi(KF.id) : null, kind = kfG('kind') || 'measure', u = k ? kpiUse(k) : { n: 0, ds: [] }, sc = App.scope();
  const base = DB.kpis.filter(x => !x.formula && x.id !== KF.id).map(x => [x.id, x.name]);
  let prev = '';
  if (kind === 'formula') { const fx = kfFx(), v = fx.a && fx.b ? Dash.fx(fx, Dash.value(fx.a, sc, { period: 'fy' }), Dash.value(fx.b, sc, { period: 'fy' })) : null;
    const fmt = kfG('fmt'), vs = v == null ? '—' : fmt === 'pct' ? App.pct(v) : fmt === 'days' ? Math.round(v) + ' d' : fmt === 'inr' ? App.compactINR(v) : Math.abs(v) < 10 ? v.toFixed(2) : App.num(Math.round(v));
    prev = `<div class="full" style="padding:10px 12px;border-radius:10px;background:var(--sunk);display:grid;gap:4px"><span class="sa-note">= ${esc(kfName(fx))}</span><div class="between"><span>Value now · FY 2026-27 · your access</span><b class="num" style="font-size:20px">${vs}</b></div>${fx.op === '/' && fx.a === fx.b ? '<small style="color:var(--amber-ink)">KPI A and KPI B are the same KPI</small>' : ''}</div>`; }
  const dir = kfG('dir') || 'down';
  App.drawer({ keep: !fresh, width: 580, title: k ? 'Edit KPI · ' + esc(k.name) : 'New KPI', sub: '#10 · central KPI library · available in every widget library on save', body: `<div class="form-grid" data-kfdraw>
    <div class="full">${UI.field({ l: 'KPI name', k: 'sa.kf.name', req: true, ph: kind === 'formula' ? 'e.g. Approval rate' : '' })}</div><div class="full">${UI.field({ l: 'Definition', k: 'sa.kf.def', type: 'textarea', rows: 2, req: true, ph: 'Plain-language meaning, shown to dashboard users' })}</div>
    <div class="full"><span class="lbl" style="display:block;margin-bottom:6px">How it is calculated</span><div class="seg">${[['measure', 'Single measure'], ['formula', 'Formula from two KPIs']].map(([v, l]) => `<button type="button" class="${kind === v ? 'on' : ''}" data-act="sa.kKind" data-v="${v}">${l}</button>`).join('')}</div></div>
    ${kind === 'measure' ? `<div class="full">${UI.field({ l: 'Measure', k: 'sa.kf.ms', opts: MS, hint: 'What is counted, summed or averaged, and which records' })}</div>`
      : `${UI.field({ l: 'KPI A', k: 'sa.kf.fa', opts: base })}${UI.field({ l: 'Operator', k: 'sa.kf.fop', opts: FX_OPS.map(([v, l]) => [v, l + ({ '/': '  divided by', '*': '  multiplied by', '+': '  plus', '-': '  minus' })[v]]) })}
        ${UI.field({ l: 'KPI B', k: 'sa.kf.fb', opts: base })}${UI.field({ l: 'Multiply by 100', k: 'sa.kf.fpct', opts: [['1', 'Yes · show as a percentage'], ['', 'No']] })}${prev}`}
    ${UI.field({ l: 'Format', k: 'sa.kf.fmt', opts: FMTS })}${UI.field({ l: 'Good when the value is', k: 'sa.kf.dir', opts: [['down', 'Lower (e.g. turnaround, breaches)'], ['up', 'Higher (e.g. approval rate)']] })}
    ${UI.field({ l: 'Target', k: 'sa.kf.target', type: 'number', ph: 'optional' })}<span></span>
    ${UI.field({ l: dir === 'up' ? 'Green from' : 'Green up to', k: 'sa.kf.g', type: 'number', ph: 'optional' })}${UI.field({ l: dir === 'up' ? 'Amber from (red below)' : 'Amber up to (red above)', k: 'sa.kf.a', type: 'number', ph: 'optional' })}
    ${k ? `<div class="full">${UI.callout(u.n ? 'warn' : 'info', `Used in ${u.n} widget${u.n === 1 ? '' : 's'}`, u.n ? 'Saving updates every widget that uses this KPI: ' + u.ds.map(d => esc(d.name)).join(', ') + '.' : 'Not used in any dashboard yet.')}</div>` : ''}
    <div class="full">${UI.callout('info', 'Data access still applies (A-05)', 'Each viewer sees the KPI calculated only on the records their rule allows. A formula is hidden from a user when either of its KPIs uses a field hidden from them.', 'shield')}</div></div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="drawer"' }) + UI.btn(k ? 'Save KPI' : 'Add to KPI library', { act: 'sa.kSave', kind: 'primary', icon: 'check' }) }); };
const kfOpen = (k, pre, fromW) => { KF.id = k ? k.id : null; KF.fromW = !!fromW; const s = (a, v) => App.ui['sa.kf.' + a] = v ?? ''; const x = pre || k || {}, fx = x.formula || { a: 'k_appr', op: '/', b: 'k_recv', pct: true };
  s('name', x.name); s('def', x.def); s('kind', x.formula ? 'formula' : 'measure'); s('ms', k && !k.formula ? (MS.find(m => m[0] === k.measure + '|' + k.statusF) || MS[0])[0] : MS[0][0]);
  s('fa', fx.a); s('fop', fx.op); s('fb', fx.b); s('fpct', fx.pct ? '1' : ''); s('fmt', x.fmt || (x.formula && fx.pct ? 'pct' : 'num')); s('dir', x.dir || 'down');
  s('target', x.target); s('g', x.th ? x.th[0] : ''); s('a', x.th ? x.th[1] : ''); kfDraw(true); };
document.addEventListener('change', e => { if (e.target.closest && e.target.closest('[data-kfdraw]') && e.target.tagName === 'SELECT') setTimeout(() => kfDraw(false), 0); });   /* live preview */
App.act('sa.kKind', el => { App.ui['sa.kf.kind'] = el.dataset.v; if (el.dataset.v === 'formula') { App.ui['sa.kf.fmt'] = App.ui['sa.kf.fpct'] === '1' ? 'pct' : App.ui['sa.kf.fmt']; } kfDraw(false); });
App.act('sa.kNew', () => kfOpen(null));
App.act('sa.fxToKpi', () => { const { w } = sw(); if (!w || !w.formula) return; kfOpen(null, { name: w.title || '', def: 'Calculated as ' + kfName(w.formula), formula: w.formula, fmt: w.formula.pct ? 'pct' : 'num' }, true); });
App.act('sa.kEdit', el => kfOpen(DB.kpi(el.dataset.id)));
App.act('sa.kSave', () => { const g = kfG; if (!g('name') || !g('def')) { App.toast('Name and definition are required', 'bad'); return; }
  const kind = g('kind') || 'measure', fx = kind === 'formula' ? kfFx() : null;
  if (fx && (!fx.a || !fx.b)) { App.toast('Choose KPI A and KPI B', 'bad'); return; }
  if (DB.kpis.some(x => x.id !== KF.id && x.name.toLowerCase() === g('name').toLowerCase())) { App.toast('A KPI with this name already exists', 'bad', 'KPI names must be unique in the library'); return; }
  const th = g('g') !== '' && g('a') !== '' ? [+g('g'), +g('a')] : null, dir = g('dir') || 'down';
  if (th && (dir === 'up' ? th[0] < th[1] : th[0] > th[1])) { App.toast('Check the thresholds', 'bad', dir === 'up' ? 'When higher is better, "Green from" must be at least "Amber from"' : 'When lower is better, "Green up to" must not exceed "Amber up to"'); return; }
  const [measure, statusF] = fx ? ['formula', 'formula'] : g('ms').split('|');
  const txt = k => `${k.name} · ${k.formula ? '= ' + kfName(k.formula) : k.measure + ' · ' + k.statusF} · ${k.th ? (k.dir === 'up' ? 'G≥' : 'G≤') + k.th[0] + (k.dir === 'up' ? ' A≥' : ' A≤') + k.th[1] : 'no thresholds'}${k.target != null ? ' · target ' + k.target : ''}`;
  const vals = { name: g('name'), def: g('def'), measure, statusF, formula: fx, fmt: g('fmt'), dir, target: g('target') === '' ? null : +g('target'), th, field: measure === 'sum_fee' ? 'fee' : measure === 'count_ncs' ? 'nc' : undefined, by: App.user().name, updated: DB.TODAY };
  if (!KF.id) { const k = Object.assign({ id: 'k_' + DB.uid('c').slice(2) }, vals);
    DB.kpis.push(k); DB.bump && DB.bump(); App.audit({ module: 'KPI library', action: 'Created KPI', ref: k.name, old: '—', new: txt(k) });
    if (KF.fromW) { const { w } = sw(); if (w) { w.kpi = k.id; w.formula = null; if (w.title === k.name) w.title = ''; } KF.fromW = false; }   /* the widget now uses the library KPI */ App.closeDrawer(); App.toast('KPI added', 'ok', `"${k.name}" is now in every widget library${k.formula ? ' · ' + kfName(k.formula) : ''}`); App.render(); return; }
  const k = DB.kpi(KF.id), old = txt(k), u = kpiUse(k);
  Object.assign(k, vals);
  k.lastEdit = { t: App.nowISO(), text: `KPI "${esc(k.name)}" changed · ${u.n} widget${u.n === 1 ? '' : 's'} in ${u.ds.length} dashboard${u.ds.length === 1 ? '' : 's'} updated at once (${u.ds.map(d => esc(d.name)).join(', ') || '—'})` };
  DB.bump && DB.bump(); App.audit({ module: 'KPI library', action: 'Changed KPI', ref: k.name, old, new: txt(k) }); App.sysAudit({ module: 'KPI library', action: `Updated ${u.n} widgets that use the KPI`, ref: k.name });
  App.closeDrawer(); App.toast('KPI saved', 'ok', `${u.n} widget${u.n === 1 ? '' : 's'} updated`); App.render(); });

/* =====================================================================
   #11  SECURE EMBEDDED VIEWS (Go-Live)
   ===================================================================== */
const runEmbedExpiry = () => DB.embeds.forEach(e => { if (e.status === 'Active' && e.expiry < DB.TODAY) { e.status = 'Expired'; e.stopped = DB.add(e.expiry, 1) + 'T00:00'; App.sysAudit({ module: 'Embedded views', action: 'Stopped embedded view on its expiry date', ref: e.id + ' · ' + e.domain, old: 'Active', new: 'Expired' }); } });
const embedSnippet = e => `<iframe src="https://dqi.qcin.org/embed/${e.id}?t=${e.token}"\n        width="100%" height="720" frameborder="0"\n        sandbox="allow-scripts allow-same-origin"\n        referrerpolicy="strict-origin"></iframe>\n<!-- served only to https://${e.domain} · expires ${e.expiry} -->`;
const embedsPage = () => { runEmbedExpiry();
  return UI.ph({ eyebrow: UI.golive(), title: 'Secure Embedded Views', sub: 'Share a dashboard as an embedded view on a Ministry or State portal. The view carries the linked account\'s data-access rule and stops working on its expiry date (A-21).', actions: UI.btn('New embedded view', { act: 'sa.eNew', kind: 'primary', icon: 'plus' }) })
    + UI.card({ flush: true, body: UI.table({ rows: DB.embeds, rowAct: e => ({ act: 'sa.eOpen', data: { id: e.id } }), cols: [
      { l: 'Embed', r: e => `<span class="mono">${e.id}</span><small>Created ${App.fd(e.created)} · ${esc(e.by)}</small>` },
      { l: 'Dashboard', r: e => esc((DB.dashboard(e.dash) || {}).name || e.dash) },
      { l: 'Linked account (rule applied)', r: e => { const u = DB.user(e.acct); return u ? `<b>${esc(u.name)}</b><small>${esc(ruleTxt(DB.effRule(u)))}</small>` : '—'; } },
      { l: 'Allowed domain', r: e => `<span class="mono">${esc(e.domain)}</span>` },
      { l: 'Expiry', r: e => `${App.fd(e.expiry)}${e.status === 'Active' ? `<small>${DB.days(DB.TODAY, e.expiry)} days left</small>` : ''}` },
      { l: 'Views', al: 'r', r: e => App.num(e.views) },
      { l: 'Status', r: e => stChip(e.status) + (e.stopped ? `<small>Stopped ${App.fd(e.stopped)}</small>` : '') }] }) })
    + `<div class="stack-8 mt">${DB.embeds.filter(e => e.status === 'Expired').map(e => UI.sys(`Embedded view ${e.id} on ${esc(e.domain)} stopped automatically on its expiry date`, e.stopped)).join('')}${UI.sys('Embed tokens are checked on every request: wrong domain, expired date or a suspended linked account returns "This view is no longer available"')}</div>`; };
App.act('sa.eNew', () => { ['dash', 'acct', 'domain', 'expiry'].forEach(k => App.ui['sa.ef.' + k] = ''); App.ui['sa.ef.dash'] = 'D-NAT'; App.ui['sa.ef.expiry'] = DB.add(DB.TODAY, 90);
  App.modal({ title: 'New embedded view', sub: 'Super Admin #11 · Go-Live', body: `<div class="form-grid">${UI.field({ l: 'Dashboard', k: 'sa.ef.dash', opts: DB.dashboards.filter(d => d.status === 'Published').map(d => [d.id, d.name]) })}
    ${UI.field({ l: 'Linked account (whose data-access rule applies)', k: 'sa.ef.acct', opts: [['', 'Select account…']].concat(DB.users.filter(u => !synthetic(u) && u.status === 'Active' && ['Ministry', 'State Government', 'External regulator'].includes(u.orgType)).map(u => [u.id, u.name + ' · ' + u.org])) })}
    ${UI.field({ l: 'Allowed website domain', k: 'sa.ef.domain', ph: 'e.g. dashboard.up.gov.in', pre: 'https://' })}${UI.field({ l: 'Expiry date', k: 'sa.ef.expiry', type: 'date' })}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Generate embed link', { act: 'sa.eSave', kind: 'primary', icon: 'link' }) }); });
App.act('sa.eSave', () => { const g = k => String(App.get('sa.ef.' + k, '')).trim(); if (!g('acct') || !g('domain') || !g('expiry')) { App.toast('Linked account, domain and expiry are required', 'bad'); return; }
  if (g('expiry') <= DB.TODAY) { App.toast('Expiry must be in the future', 'bad'); return; }
  const e = { id: 'EMB-' + String(10 + DB.embeds.length).padStart(4, '0'), dash: g('dash'), acct: g('acct'), domain: g('domain').replace(/^https?:\/\//, ''), expiry: g('expiry'), created: DB.TODAY, by: App.user().name, token: 'emb_' + hash(g('domain') + App.nowISO()).toString(36).slice(0, 8), status: 'Active', views: 0 };
  DB.embeds.unshift(e); App.audit({ module: 'Embedded views', action: 'Created embedded view', ref: e.id, old: '—', new: `${(DB.dashboard(e.dash) || {}).name} · ${userName(e.acct)} · ${e.domain} · until ${App.fd(e.expiry)}` });
  App.closeModal(); App.render(); App.actions['sa.eOpen']({ dataset: { id: e.id } }); });
App.act('sa.eOpen', el => { runEmbedExpiry(); const e = DB.embeds.find(x => x.id === el.dataset.id), u = DB.user(e.acct), d = DB.dashboard(e.dash), sc = u ? DB.scope(u) : null;
  App.drawer({ width: 640, title: 'Embedded view ' + e.id, sub: esc((d || {}).name || '') + ' · ' + esc(e.domain), body: `<div class="stack-14">
    ${UI.kv([['Dashboard', esc((d || {}).name)], ['Linked account', esc(u ? u.name : '—')], ['Allowed domain', `<span class="mono">https://${esc(e.domain)}</span>`], ['Expiry', App.fd(e.expiry)], ['Status', stChip(e.status)], ['Views', App.num(e.views)]], 3)}
    <div><div class="sec-t">Embed link</div><div class="sa-key">https://dqi.qcin.org/embed/${e.id}?t=${e.token}</div></div>
    <div><div class="sec-t">iframe snippet</div><pre class="code">${esc(embedSnippet(e))}</pre></div>
    <div><div class="sec-t">As it appears on ${esc(e.domain)}</div><div class="sa-frame"><div class="bar"><i></i><i></i><i></i><span class="mono">https://${esc(e.domain)}/quality-dashboard</span></div><div class="bd">${e.status !== 'Active' ? UI.empty('lock', 'This view is no longer available', 'The embedded view expired on ' + App.fd(e.expiry) + ' and stopped working automatically.') : `<div class="kpis k3" style="margin:0">${['k_recv', 'k_pend', 'k_ent'].map(k => { const v = Dash.value(k, sc, { period: 'fy' }); return UI.kpi({ label: DB.kpi(k).name, value: Dash.fmt(k, v, sc), icon: 'chart', tone: 'info' }); }).join('')}</div><p class="sa-note mt-8">Numbers are limited by ${esc(u.name)}'s data-access rule: ${esc(ruleTxt(DB.effRule(u)))}</p>`}</div></div></div>
    ${e.status === 'Expired' ? UI.sys('Stopped automatically on the expiry date', e.stopped) : ''}</div>`,
    foot: UI.btn('Copy snippet', { act: 'sa.eCopy', data: { id: e.id }, icon: 'copy', disabled: e.status !== 'Active' }) + UI.btn('Close', { attrs: 'data-close="drawer"', kind: 'primary' }) }); });
App.act('sa.eCopy', el => { const e = DB.embeds.find(x => x.id === el.dataset.id); try { navigator.clipboard.writeText(embedSnippet(e)); } catch (x) { } App.toast('Snippet copied', 'ok', 'Paste it into the portal page'); });

/* =====================================================================
   #12  PROFILE DESIGNER
   ===================================================================== */
const PTYPES = [['entity', 'Applicant organisation'], ['application', 'Application'], ['assessor', 'Assessor'], ['user', 'User']];
const SEC_GROUPS = { summary: ['status', 'scope', 'entity'], timeline: ['dates'], ncs: ['nc'], decision: ['status'], invoices: ['fee'], tickets: ['status'], complaints: ['status'], docs: ['docs'], audit: ['dates'], golden: ['entity'], ids: ['ids'], sources: ['ids'], journey: ['dates'], apps: ['status', 'dates'], certs: ['status'], contact: ['contact'], person: ['assessor'], boards: ['ids'], coverage: ['assessor'], pairings: ['assessor'], account: ['contact'], roles: [], access: [], activity: ['dates'] };
const PF = { work: {} };
const pfWork = t => PF.work[t] || DB.profiles[t];
const pfEdit = t => PF.work[t] || (PF.work[t] = clone(DB.profiles[t]));
const profilesPage = () => {
  const t = App.get('sa.pf.type', 'application'), p = pfWork(t), lay = App.get('sa.pf.lay.' + t, 'default'), secs = DB.PROFILE_SECTIONS[t];
  const list = lay === 'default' ? p.default : p.byRole[lay] || p.default;
  const ordered = list.map(id => secs.find(s => s[0] === id)).filter(Boolean).concat(secs.filter(s => !list.includes(s[0])));
  const dirty = !!PF.work[t] && JSON.stringify(PF.work[t]) !== JSON.stringify(DB.profiles[t]);
  const prevRole = lay === 'default' ? App.get('sa.pf.prev', 'board_officer') : lay, pr = DB.role(prevRole), rule = pr ? pr.rule : null;
  const lbl = s => s.replace(/ \(.*\)/, '');
  return UI.ph({ title: 'Profile Designer', sub: 'Decide what appears on each type of profile: sections, their order, and a different layout per role. Data-access rules still apply on top of the layout.', actions: UI.btn('Publish layout', { act: 'sa.pfPub', kind: 'primary', icon: 'send', disabled: !dirty }) })
    + UI.tabs('sa.pf.type', PTYPES.map(([k, l]) => [k, l]), 'application')
    + `<div class="grid g-21"><div class="stack-14">`
    + UI.card({ title: 'Layout', icon: 'filetext', sub: `${PTYPES.find(x => x[0] === t)[1]} profile · v${DB.profiles[t].version} published ${App.fd(DB.profiles[t].published)}${dirty ? ' · unpublished changes' : ''}`, actions: dirty ? UI.tag('Unpublished', 'warn') : '', body: `<div class="between mb"><div class="seg">${[['default', 'Default layout']].concat(Object.keys(p.byRole).map(r => [r, roleName(r)])).map(([k, l]) => `<button class="${lay === k ? 'on' : ''}" data-key="sa.pf.lay.${t}" data-tab="${k}">${esc(l)}</button>`).join('')}</div>
        <label class="sel-wrap"><select data-sa-pick="pfAddRole"><option value="">+ Layout for a role…</option>${DB.roles.filter(r => !p.byRole[r.id]).map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select>${UI.i('cd')}</label></div>
      <div class="sa-prof">${ordered.map(([id, name]) => { const on = list.includes(id), i = list.indexOf(id);
        return `<div class="ps ${on ? '' : 'off'}"><span class="ix">${on ? i + 1 : '–'}</span><span class="sp"><b style="font-size:13px">${esc(lbl(name))}</b><small class="faint" style="display:block">${esc((name.match(/\((.*)\)/) || [])[1] || '')}${(SEC_GROUPS[id] || []).length ? (name.includes('(') ? ' · ' : '') + 'fields: ' + SEC_GROUPS[id].map(g => FSHORT[g]).join(', ') : ''}</small></span>
          ${on ? UI.btn('', { act: 'sa.pfMove', data: { s: id, dir: -1 }, sm: true, kind: 'subtle', icon: 'cu', disabled: i === 0 }) + UI.btn('', { act: 'sa.pfMove', data: { s: id, dir: 1 }, sm: true, kind: 'subtle', icon: 'cd', disabled: i === list.length - 1 }) : ''}
          ${UI.toggle({ on, act: 'sa.pfTog', data: { s: id } })}</div>`; }).join('')}</div>
      ${lay !== 'default' ? `<div class="row mt" style="justify-content:flex-end">${UI.btn('Remove this role layout', { act: 'sa.pfDelRole', sm: true, kind: 'danger-soft', icon: 'trash' })}</div>` : ''}` })
    + `</div><div class="stack-14">`
    + UI.card({ title: 'Preview', icon: 'eye', sub: lay === 'default' ? 'Default layout as seen by:' : 'As seen by ' + roleName(lay), actions: lay === 'default' ? `<label class="sel-wrap"><select data-sa-pick="pfPrev">${DB.roles.filter(r => !p.byRole[r.id]).map(r => `<option value="${r.id}" ${r.id === prevRole ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select>${UI.i('cd')}</label>` : '',
      body: list.map(id => { const s = secs.find(x => x[0] === id); if (!s) return ''; const hid = (SEC_GROUPS[id] || []).filter(g => rule && rule.fields[g] === 'hide');
        return `<div class="sa-prev-sec">${UI.i('filetext')}<b class="sp">${esc(lbl(s[1]))}</b>${hid.length ? `<span class="restricted" ${tip('Restricted by the data-access rule\nA field hidden by the rule stays hidden even if placed on the layout')}>${UI.i('lock')}${esc(hid.map(g => FSHORT[g]).join(', '))}</span>` : ''}</div>`; }).join('') || UI.empty('filetext', 'No sections switched on', '') })
    + UI.callout('info', 'Data-access rules still apply', 'A field hidden by a user\'s data-access rule stays "Restricted" even if its section is on the layout (Super Admin #12).')
    + (DB.profiles[t].lastPub ? UI.sys(DB.profiles[t].lastPub.text, DB.profiles[t].lastPub.t) : '')
    + `</div></div>`;
};
const pfList = t => { const p = pfEdit(t), lay = App.get('sa.pf.lay.' + t, 'default'); if (lay === 'default') return [p, 'default']; return [p.byRole, lay]; };
App.act('sa.pfTog', el => { const t = App.get('sa.pf.type', 'application'), [o, k] = pfList(t), s = el.dataset.s; o[k] = o[k].includes(s) ? o[k].filter(x => x !== s) : o[k].concat(s); App.render(); });
App.act('sa.pfMove', el => { const t = App.get('sa.pf.type', 'application'), [o, k] = pfList(t), l = o[k], i = l.indexOf(el.dataset.s), j = i + +el.dataset.dir; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; App.render(); });
PICK.pfAddRole = v => { if (!v) return; const t = App.get('sa.pf.type', 'application'), p = pfEdit(t); p.byRole[v] = p.default.slice(); App.ui['sa.pf.lay.' + t] = v; App.render(); };
PICK.pfPrev = v => { App.ui['sa.pf.prev'] = v; App.render(); };
App.act('sa.pfDelRole', () => { const t = App.get('sa.pf.type', 'application'), p = pfEdit(t), lay = App.get('sa.pf.lay.' + t); delete p.byRole[lay]; App.ui['sa.pf.lay.' + t] = 'default'; App.render(); });
App.act('sa.pfPub', () => { const t = App.get('sa.pf.type', 'application'), w = PF.work[t], old = DB.profiles[t]; if (!w) return;
  const roles = Object.keys(w.byRole), changed = ['default'].concat(roles).filter(k => JSON.stringify(k === 'default' ? w.default : w.byRole[k]) !== JSON.stringify(k === 'default' ? old.default : old.byRole[k]));
  w.version = old.version + 1; w.published = DB.TODAY; w.by = App.user().name;
  w.lastPub = { t: App.nowISO(), text: `Published v${w.version} · new layout shown to ${changed.map(k => k === 'default' ? 'all other roles' : roleName(k)).join(', ')} at their next screen load · data-access rules still apply` };
  DB.profiles[t] = w; delete PF.work[t];
  App.audit({ module: 'Profiles', action: `Published ${PTYPES.find(x => x[0] === t)[1].toLowerCase()} profile layout v${w.version}`, ref: PTYPES.find(x => x[0] === t)[1] + ' profile', old: 'v' + old.version + ' · ' + old.default.length + ' sections', new: 'v' + w.version + ' · ' + w.default.length + ' sections · role layouts: ' + (roles.map(roleName).join(', ') || 'none') });
  App.toast('Profile layout published', 'ok', 'Shown to the selected roles at their next screen load'); App.render(); });

/* =====================================================================
   #13–15  TRACKING STRUCTURE BUILDER · STAGE DETAILS · COMMON STAGE MAPPING
   ===================================================================== */
const OWNERS = ['Case officer', 'Supervisor', 'Lead assessor', 'Board officer', 'Accreditation committee'];
/* workflow roles defined in Roles (flag "can own workflow stages"): available as stage owners, transition approvers and field-visibility roles */
const wfRoles = () => DB.roles.filter(r => r.stage).map(r => r.name);
const ownersFor = s => [...new Set(s && s.scheme ? wfRoles().concat(OWNERS) : OWNERS.concat(wfRoles()))];
const MODE_ROLES = ['Case officer', 'Supervisor', 'Board officer'];
const trMeta = t => t[2] && typeof t[2] === 'object' ? t[2] : {};
const modeRoles = s => s && s.scheme ? [...new Set(s.stages.map(x => x.owner).concat(s.stages.map(x => DB.approverOf(x) || null)).filter(r => r && r !== 'Board CEO / Director'))] : MODE_ROLES;
const RET = '@applicant', RET_L = 'Applicant · return for missing items';
const TS = { drafts: DB.tsDrafts = {} };   /* on DB so the demo-data store (persist.js) saves drafts */
/* a structure is keyed by its Board (standard structure) or by its scheme code (a scheme with its own structure) */
const tsPub = b => DB.structures.find(s => (s.scheme || s.board) === b && s.status === 'Published');
const tsName = p => p.scheme ? (DB.scheme(p.scheme) || {}).name || p.scheme : p.board;
const tsWork = b => TS.drafts[b] || tsPub(b);
const tsEdit = b => TS.drafts[b] || (TS.drafts[b] = Object.assign(clone(tsPub(b)), { status: 'Draft', started: App.nowISO(), draftBy: App.user().name }));
const curB = () => App.state.params[0];
const unmapped = s => s.stages.filter(x => !x.common);
const inProg = k => { const p = tsPub(k); if (!p) return []; return App.scope().apps.filter(a => a.board === p.board && a.status === 'In progress' && (p.scheme ? a.scheme === p.scheme : !DB.schemeStructure(a.scheme))); };
const tsDiff = (a, b) => { const out = [], ai = a.stages.map(x => x.id), bi = b.stages.map(x => x.id);
  b.stages.filter(x => !ai.includes(x.id)).forEach(x => out.push(`added "${x.name}"`));
  a.stages.filter(x => !bi.includes(x.id)).forEach(x => out.push(`removed "${x.name}"`));
  b.stages.forEach(x => { const o = a.stages.find(y => y.id === x.id); if (!o) return;
    if (o.name !== x.name) out.push(`renamed "${o.name}" → "${x.name}"`); if (o.sla !== x.sla) out.push(`${x.name} SLA ${o.sla} → ${x.sla} d`); if (o.common !== x.common) out.push(`${x.name} mapped ${o.common || 'unmapped'} → ${x.common || 'unmapped'}`);
    if (o.owner !== x.owner) out.push(`${x.name} owner ${o.owner} → ${x.owner}`); if (DB.approverOf(o) !== DB.approverOf(x)) out.push(`${x.name} approved by ${DB.approverOf(o) || 'no one'} → ${DB.approverOf(x) || 'no one'}`);
    if (JSON.stringify(o.fields) !== JSON.stringify(x.fields) || JSON.stringify(o.docs || []) !== JSON.stringify(x.docs || [])) out.push(`${x.name} stage details`);
    if (JSON.stringify(o.statuses) !== JSON.stringify(x.statuses)) out.push(`${x.name} statuses`); });
  if (ai.join() === bi.join() && a.stages.length === b.stages.length && JSON.stringify(a.transitions) !== JSON.stringify(b.transitions)) out.push('transitions');
  else if (JSON.stringify(a.transitions) !== JSON.stringify(b.transitions) && !out.length) out.push('transitions');
  if (JSON.stringify(a.schemes) !== JSON.stringify(b.schemes)) out.push('schemes');
  return out; };
const trackingPage = () => {
  const rows = DB.boards.flatMap(b => [{ k: b.id, b: b.id, s: tsPub(b.id), d: TS.drafts[b.id] }].concat(DB.structures.filter(s => s.board === b.id && s.scheme && s.status === 'Published').map(s => ({ k: s.scheme, b: b.id, s, d: TS.drafts[s.scheme], v: true })))).filter(x => x.s);
  return UI.ph({ eyebrow: UI.uc(2), title: 'Tracking Structures', actions: UI.btn('Clone a structure', { act: 'sa.tsClone', kind: 'primary', icon: 'copy' }), sub: 'Configure each Board\'s application tracking structure on screen — stages, statuses, transitions, approvals, owners and SLAs — without code or scripts. One standard structure per Board (A-UAC-03); a scheme with its own journey gets its own structure under its Board.' })
    + `<div class="grid g2 mb">${UI.callout('info', 'Versioned publishing (A-06)', 'Each published change creates a new version. Applications in progress stay on the version they started with; new applications use the latest version.')}${UI.callout('info', 'Kept central (A-07)', 'Tracking structures and common-stage mapping stay with the QCI Super Administrator; they are not delegated to Board administrators.')}</div>`
    + UI.card({ flush: true, body: UI.table({ rows, rowGo: x => H('tracking/' + x.k), rowCls: x => x.v ? 'sa-tsv' : '', cols: [
      { l: 'Board', r: x => `${UI.board(x.b)}<small>${x.v ? 'Scheme structure' : esc(DB.board(x.b).kind)}</small>` },
      { l: 'Schemes', r: x => x.v ? `<b>${esc(tsName(x.s))}</b><small>Own structure · ${esc((DB.scheme(x.s.scheme) || {}).ministry || 'no sponsoring Ministry')}</small>` : `<span class="sa-note" style="color:var(--ink-2)">${esc(x.s.schemes.filter(c => !DB.schemeStructure(c) && !DB.structures.some(v => v.scheme === c)).map(schShort).join(', '))}</span>` },
      { l: 'Stages', r: x => `<b>${x.s.stages.length}</b><small>${[...new Set(x.s.stages.map(s => s.common))].length} common stages</small>` },
      { l: 'Live version', r: x => x.s.version ? `<b>v${x.s.version}</b><small>${App.fd(x.s.published)} · ${esc(x.s.by)}</small>` : '<span class="faint">Not published yet</span>' },
      { l: 'In progress', al: 'r', r: x => App.num(inProg(x.k).length) },
      { l: 'Draft', r: x => x.d ? `${UI.chip('Draft')}<small>${unmapped(x.d).length ? `<span style="color:var(--red-ink)">${unmapped(x.d).length} unmapped stage${unmapped(x.d).length > 1 ? 's' : ''}</span>` : 'ready to publish'}</small>` : '<span class="faint">—</span>' },
      { l: 'Status', r: x => stChip(x.s.version ? 'Published' : 'Draft') }] }) });
};
const stSel = (b, i, k, v, opts, bad) => `<select class="sa-sel ${bad ? 'bad' : ''}" style="min-width:${{ common: 110, owner: 112, approval: 112 }[k] || 110}px" data-sa-pick="stF" data-b="${b}" data-i="${i}" data-k="${k}">${opts.map(o => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(ov)}" ${String(v) === String(ov) ? 'selected' : ''}>${esc(ol)}</option>`; }).join('')}</select>`;
const trackPage = ([b]) => {
  const pub = tsPub(b); if (!pub) return notFound('Tracking structure', H('tracking'));
  const s = tsWork(b), dr = !!TS.drafts[b], um = unmapped(s), ip = inProg(b), ch = dr ? tsDiff(pub, s) : [], B = pub.board, vr = !!pub.scheme, OWN = ownersFor(s);
  const atStage = id => ip.filter(a => a.stage === id).length;
  const stages = UI.table({ cls: 'dense sa-stg', rows: s.stages, cols: [
    { l: 'Stage', r: (x, i) => `<input class="sa-in" data-sa-pick="stF" data-b="${b}" data-i="${i}" data-k="name" value="${esc(x.name)}" style="min-width:150px">` },
    { l: 'Common stage (#15)', r: (x, i) => stSel(b, i, 'common', x.common || '', [['', '— Unmapped —']].concat(DB.COMMON), !x.common) },
    { l: 'Statuses', r: (x, i) => `<input class="sa-in" data-sa-pick="stF" data-b="${b}" data-i="${i}" data-k="statuses" style="min-width:96px" value="${esc(x.statuses.join(', '))}" ${tip('Comma-separated statuses within this stage')}>` },
    { l: 'Owner', r: (x, i) => stSel(b, i, 'owner', x.owner, OWN.includes(x.owner) ? OWN : OWN.concat([x.owner])) },
    { l: 'Approved by', r: (x, i) => { const v = DB.approverOf(x), ro = [...new Set(OWN.concat(['Supervisor', 'Board CEO / Director']))].filter(r => r !== x.owner || r === v); return stSel(b, i, 'approval', v || 'Single', [['Single', 'No approval']].concat(ro.includes(v) || !v ? ro : ro.concat([v]))); } },
    { l: 'SLA (days)', r: (x, i) => `<input class="sa-in num" style="width:60px" type="number" min="0" data-sa-pick="stF" data-b="${b}" data-i="${i}" data-k="sla" value="${x.sla}">` },
    { l: 'Details (#14)', r: x => UI.btn(`Design · ${x.fields.length + (x.docs || []).length}`, { act: 'sa.sdOpen', data: { s: x.id }, sm: true, kind: 'soft', icon: 'sliders', tip: `${x.fields.length} fields · ${(x.docs || []).length} documents` }) },
    { l: 'In prog.', al: 'r', r: x => atStage(x.id) ? `<b>${atStage(x.id)}</b>` : '<span class="faint">0</span>' },
    { l: '', al: 'r', r: (x, i) => `<span class="sa-nw"><button class="sa-ib" data-act="sa.stMove" data-i="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''} ${tip('Move up')}>${UI.i('cu')}</button><button class="sa-ib" data-act="sa.stMove" data-i="${i}" data-dir="1" ${i === s.stages.length - 1 ? 'disabled' : ''} ${tip('Move down')}>${UI.i('cd')}</button><button class="sa-ib" data-act="sa.stDel" data-i="${i}" ${tip('Remove stage')}>${UI.i('trash')}</button></span>` }] });
  const flow = `<div class="sa-flow">${s.stages.map((x, i) => `${i ? `<span class="ar">${UI.i('ar')}</span>` : ''}<div class="nd ${!x.common ? 'bad' : ''} ${!pub.stages.some(y => y.id === x.id) ? 'new' : ''}"><b>${esc(x.name)}</b>${x.common ? UI.stage(x.common) : UI.tag('Unmapped', 'bad')}<small class="faint">${esc(x.owner)} · ${x.sla} d</small>${s.transitions.some(t => t[0] === x.id && t[1] === RET) ? `<small class="sa-ret">${UI.i('return')} can return to applicant</small>` : ''}${DB.approverOf(x) ? `<small class="sa-apr">${UI.i('checkc')} ${esc(DB.approverOf(x))} approves</small>` : ''}</div>`).join('')}</div>`;
  const tname = id => id === RET ? 'Applicant (return for missing items)' : (s.stages.find(x => x.id === id) || {}).name || id;
  const trans = UI.table({ cls: 'dense', rows: s.transitions.map((t, i) => ({ t, i })), cols: [
    { l: 'From stage', r: x => esc(tname(x.t[0])) }, { l: '', r: () => UI.i('ar') }, { l: 'To stage', r: x => esc(tname(x.t[1])) + (x.t[1] === RET ? ' <span class="pill">pauses SLA clock</span>' : s.stages.findIndex(y => y.id === x.t[1]) < s.stages.findIndex(y => y.id === x.t[0]) ? ' <span class="pill">back-step</span>' : '') },
    { l: 'Action button name', r: x => `<input class="sa-in" style="min-width:170px" data-sa-pick="trF" data-b="${b}" data-i="${x.i}" data-k="action" value="${esc(tm(s, x.t).action)}">` },
    { l: '', al: 'r', r: x => UI.btn('', { act: 'sa.trDel', data: { i: x.i }, sm: true, kind: 'subtle', icon: 'trash', tip: 'Remove transition' }) }] });
  const mapping = DB.COMMON.map(c => { const m = s.stages.filter(x => x.common === c); return `<div class="between" style="padding:7px 0;border-top:1px solid var(--line-2)"><span>${UI.stage(c)}</span><span class="sa-note" style="color:var(--ink-2);text-align:right">${m.length ? m.map(x => esc(x.name)).join(' · ') : '<span class="faint">no Board stage</span>'}</span></div>`; }).join('');
  const hist = pub.history || [];
  return UI.ph({ back: H('tracking'), eyebrow: UI.uc(2) + ' &nbsp;' + UI.board(B) + ' ' + stChip(dr || !pub.version ? 'Draft' : 'Published'), title: `${esc(tsName(pub))} tracking structure`, sub: `${pub.version ? `Live: v${pub.version}, published ${App.fd(pub.published)} by ${esc(pub.by)}` : `Own structure for this ${esc(B)} scheme · not published yet`}${dr ? ` · draft v${pub.version + 1} started by ${esc(s.draftBy)}` : ''}`,
      actions: UI.btn('Clone', { act: 'sa.tsClone', data: { src: b }, icon: 'copy' }) + UI.btn('Version history', { act: 'sa.tsHist', icon: 'history' }) + (dr ? UI.btn('Discard draft', { act: 'sa.tsDiscard', kind: 'danger-soft', icon: 'trash' }) + UI.btn('Save draft', { act: 'sa.tsSave', icon: 'check' }) : '') + UI.btn('Publish v' + (pub.version + 1), { act: 'sa.tsPublish', kind: 'primary', icon: 'send', disabled: !dr || !!um.length || !ch.length, tip: um.length ? 'Map every stage to a common reporting stage first (#15)' : !dr ? 'No changes to publish' : '' }) })
    + (um.length ? `<div class="mb">${UI.callout('bad', `Publishing blocked: ${um.length} stage${um.length > 1 ? 's are' : ' is'} not mapped to a common reporting stage`, `Map ${um.map(x => '"' + esc(x.name) + '"').join(', ')} in the "Common stage" column. A structure with an unmapped stage cannot be published (#15, A-11).`)}</div>` : '')
    + (dr && ch.length ? `<div class="mb">${UI.callout('warn', `Draft v${pub.version + 1} · ${ch.length} change${ch.length > 1 ? 's' : ''} not yet published`, esc(ch.join(' · ')))}</div>` : '')
    + (pub.lastPub ? `<div class="mb">${UI.sys(pub.lastPub.text, pub.lastPub.t)}</div>` : '')
    + `<div class="grid g-21"><div>${UI.card({ title: 'Applies to', icon: 'layers', sub: '#13 · Board and the schemes that use this structure', body: vr ? `<div class="sa-chips"><span class="sa-c on"><span class="bx">${UI.i('check')}</span>${esc(tsName(pub))}</span></div><p class="sa-note mt-8">Own structure for this scheme${(DB.scheme(pub.scheme) || {}).ministry ? ' · sponsored by the ' + esc(DB.scheme(pub.scheme).ministry) : ''}. Other ${esc(B)} schemes keep the ${esc(B)} standard structure (${esc((tsPub(B) || {}).id || '')} v${(tsPub(B) || {}).version || ''}).</p>` : `<div class="sa-chips">${DB.boardSchemes(b).filter(x => !DB.structures.some(v => v.scheme === x.id)).map(x => `<button class="sa-c ${s.schemes.includes(x.id) ? 'on' : ''}" data-act="sa.tsSch" data-s="${x.id}"><span class="bx">${UI.i('check')}</span>${esc(x.name)}${x.status === 'Retired' ? ' <span class="faint">(retired)</span>' : ''}</button>`).join('')}</div>` })}</div>
      ${UI.card({ title: 'Versions', icon: 'history', body: `<div class="kv c2">${UI.kv(pub.version ? [['Applications in progress', `<b>${App.num(ip.length)}</b> on v${pub.version}${ip.some(a => a.tsv && a.tsv < pub.version) ? ' or earlier' : ''}`], ['New applications', 'use v' + pub.version + (dr ? ` until v${pub.version + 1} is published` : '')]] : [['Applications', 'None yet'], ['New applications', 'Open in DQI once v1 is published']], 1)}</div>` })}</div>`
    + UI.card({ cls: 'mt', title: 'Stages', icon: 'route', sub: '#13 · statuses, owner, approval and SLA per stage · #15 common reporting stage', actions: UI.btn('Add stage', { act: 'sa.stAdd', kind: 'primary', sm: true, icon: 'plus' }), flush: true, body: stages })
    + `<div class="stack-14 mt">${UI.card({ title: 'Flow & allowed transitions', icon: 'route', sub: 'From stage → to stage, with the button name the officer sees', body: flow + `<div class="mt">${trans}</div><div class="row mt-8">${UI.select('sa.tr.from', s.stages.map(x => [x.id, x.name]), { live: false, label: 'From', def: s.stages[0].id })}${UI.select('sa.tr.to', s.stages.map(x => [x.id, x.name]).concat([[RET, RET_L]]), { live: false, label: 'To', def: s.stages[1] ? s.stages[1].id : s.stages[0].id })}${UI.btn('Add transition', { act: 'sa.trAdd', sm: true, icon: 'plus' })}</div>` })}
      ${UI.card({ title: 'Common reporting stage mapping', icon: 'layers', sub: '#15 · used by QCI-wide dashboards (A-11)', body: mapping + `<div class="mt-8">${um.length ? UI.tag(um.length + ' unmapped · publish blocked', 'bad', 'alert') : UI.tag('All stages mapped', 'ok', 'check')}</div>` })}</div>`
    + (hist.length > 1 ? '' : '');
};
const touch = b => { const s = tsEdit(b); s.touched = App.nowISO(); return s; };
PICK.stF = (v, el) => { const b = el.dataset.b, s = touch(b), x = s.stages[+el.dataset.i], k = el.dataset.k;
  if (k === 'sla') x.sla = Math.max(0, +v || 0); else if (k === 'statuses') x.statuses = v.split(',').map(t => t.trim()).filter(Boolean); else if (k === 'name') x.name = v.trim() || x.name; else x[k] = v;
  App.render(); };
PICK.trF = (v, el) => { const s = touch(el.dataset.b), t = s.transitions[+el.dataset.i], m = Object.assign({}, tm(s, t)); m[el.dataset.k] = el.dataset.k === 'action' ? v.trim() || m.action : v; if (el.dataset.k === 'action') m.auto = false; if (m.approval === 'Yes' && !m.approverRole) m.approverRole = s.scheme && wfRoles().includes('Director') ? 'Director' : 'Supervisor'; t[2] = m; App.render(); };
App.act('sa.tsSch', el => { const s = touch(curB()); s.schemes = acTog(s.schemes, el.dataset.s); App.render(); });
App.act('sa.stAdd', () => { const b = curB(), s = touch(b), last = s.stages[s.stages.length - 1], prev = s.stages[s.stages.length - 2];
  const st = { id: 'st' + DB.uid('').slice(1), name: 'New stage', common: '', sla: 10, owner: s.scheme ? (wfRoles()[0] || 'Case officer') : 'Case officer', approval: 'Single', statuses: ['Pending', 'In progress', 'Completed'], fields: [], docs: [] };
  s.stages.splice(s.stages.length - 1, 0, st);
  const k = prev ? s.transitions.findIndex(t => t[0] === prev.id && t[1] === last.id) : -1;
  if (k >= 0) s.transitions.splice(k, 1, [prev.id, st.id], [st.id, last.id]); else s.transitions.push([st.id, last.id]);
  App.toast('Stage added before "' + esc(last.name) + '"', 'info', 'Name it and map it to a common reporting stage before publishing'); App.render(); });
App.act('sa.stMove', el => { const s = touch(curB()), i = +el.dataset.i, j = i + +el.dataset.dir; if (j < 0 || j >= s.stages.length) return; [s.stages[i], s.stages[j]] = [s.stages[j], s.stages[i]]; App.render(); });
App.act('sa.stDel', el => { const b = curB(), s = tsWork(b), i = +el.dataset.i, x = s.stages[i], n = inProg(b).filter(a => a.stage === x.id).length;
  if (n) { App.toast(`${n} application${n > 1 ? 's are' : ' is'} in progress at "${esc(x.name)}"`, 'warn', 'They continue on the current version; remove the stage once they have moved on'); return; }
  if (s.stages.length <= 2) { App.toast('A structure needs at least two stages', 'warn'); return; }
  App.confirm({ title: `Remove "${esc(x.name)}"?`, text: 'The stage and its transitions are removed from the draft. Neighbouring stages are linked directly.', ok: 'Remove stage', tone: 'danger', onOk: () => { const d = touch(b), ins = d.transitions.filter(t => t[1] === x.id).map(t => t[0]), outs = d.transitions.filter(t => t[0] === x.id).map(t => t[1]);
    d.stages = d.stages.filter(y => y.id !== x.id); d.transitions = d.transitions.filter(t => t[0] !== x.id && t[1] !== x.id);
    ins.forEach(a => outs.forEach(c => { if (a !== c && !d.transitions.some(t => t[0] === a && t[1] === c)) d.transitions.push([a, c]); })); App.render(); } }); });
App.act('sa.trAdd', () => { const s = touch(curB()), f = App.get('sa.tr.from', s.stages[0].id), t = App.get('sa.tr.to', (s.stages[1] || s.stages[0]).id);
  if (f === t) { App.toast('Pick two different stages', 'warn'); return; } if (s.transitions.some(x => x[0] === f && x[1] === t)) { App.toast('That transition already exists', 'info'); return; }
  s.transitions.push([f, t]); App.render(); });
App.act('sa.trDel', el => { const s = touch(curB()); s.transitions.splice(+el.dataset.i, 1); App.render(); });
App.act('sa.tsSave', () => { const b = curB(), s = tsWork(b), pub = tsPub(b), ch = tsDiff(pub, s);
  App.audit({ module: 'Tracking structures', action: `Saved ${b} structure draft v${pub.version + 1}`, ref: pub.id, old: 'v' + pub.version + ' · ' + pub.stages.length + ' stages', new: 'Draft · ' + s.stages.length + ' stages · ' + (ch.join('; ') || 'no changes'), board: b });
  App.toast('Draft saved', 'ok', unmapped(s).length ? 'Map every stage before publishing' : 'Ready to publish'); });
App.act('sa.tsDiscard', () => App.confirm({ title: 'Discard draft?', text: 'All unpublished changes to this structure are lost. The live version is not affected.', ok: 'Discard', tone: 'danger', onOk: () => { delete TS.drafts[curB()]; App.render(); } }));
App.act('sa.tsPublish', () => { const b = curB(), s = TS.drafts[b], pub = tsPub(b); if (!s) return; App.ui['sa.ts.vname'] = `${b} v${pub.version + 1} – ${new Date(App.now()).toLocaleString('en-IN', { month: 'short', year: 'numeric' })}`;
  if (unmapped(s).length) { App.toast('Publishing blocked', 'bad', 'Every stage must be mapped to a common reporting stage (#15)'); return; }
  const ip = inProg(b), ch = tsDiff(pub, s), nv = pub.version + 1;
  App.modal({ size: 'md', title: `Publish ${b} tracking structure v${nv}?`, body: `<div class="stack-14">
    ${pub.version ? `<div class="grid g2">${UI.kpi({ label: `In progress · stay on v${pub.version}`, value: App.num(ip.length), icon: 'clock', tone: 'info', sub: 'Continue on the version they started with (A-06)' })}${UI.kpi({ label: `New applications · use v${nv}`, value: 'From now', icon: 'plus', tone: 'ok', sub: 'Every new ' + b + ' application' })}</div>`
      : UI.callout('info', `First version of ${esc(tsName(pub))}`, `On publish the scheme takes applications in DQI: the stage owners (${esc([...new Set(s.stages.map(x => x.owner))].join(', '))}) are notified, and the stages report on the QCI-wide dashboards through the common-stage mapping.`)}
    ${UI.field({ l: 'Version name', k: 'sa.ts.vname', req: true, hint: 'Shown in the version history and the audit log' })}
    <div><div class="sec-t">Changes</div><ul style="margin:0;padding-left:18px;font-size:13px;color:var(--ink-2)">${ch.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>
    ${UI.callout('ok', 'All stages are mapped to common reporting stages', 'QCI-wide dashboards keep reporting this Board on the common stages.')}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Publish v' + nv, { act: 'sa.tsPubOk', kind: 'primary', icon: 'send' }) }); });
App.act('sa.tsPubOk', () => { const vn = String(App.get('sa.ts.vname', '')).trim(); if (!vn) { App.toast('Give the version a name', 'bad'); return; } const b = curB(), s = TS.drafts[b], pub = tsPub(b), ip = inProg(b), ov = pub.version, ch = tsDiff(pub, s), me = App.user().name;
  if (ov) { pub.versions = pub.versions || {}; pub.versions[ov] = JSON.parse(JSON.stringify({ stages: pub.stages, transitions: pub.transitions, schemes: pub.schemes, published: pub.published, by: pub.by })); }
  if (pub.baseV == null) pub.baseV = ov;
  ip.forEach(a => { if (a.tsv == null) { a.tsv = ov; a.tsId = pub.id; } });
  (pub.history || []).forEach(h => { if (h.status === 'Published') h.status = 'Superseded'; });
  pub.history = pub.history || [];
  pub.history.unshift({ v: ov + 1, status: 'Published', t: App.nowISO(), by: me, name: vn, note: vn + ' · ' + ch.join('; '), stages: s.stages.length }); s.transitions.forEach(t => tm(s, t));
  const snapOld = pub.history[1]; if (snapOld && !snapOld.stages) snapOld.stages = pub.stages.length;
  Object.assign(pub, { stages: s.stages, transitions: s.transitions, schemes: s.schemes, version: ov + 1, published: DB.TODAY, by: me });
  pub.lastPub = { t: App.nowISO(), text: ov ? `Published v${ov + 1} · ${App.num(ip.length)} applications in progress stay on v${ov}; all new ${b} applications use v${ov + 1} · QCI-wide dashboards use the common-stage mapping` : `Published v1 · ${esc(tsName(pub))} now takes applications in DQI · stage owners notified · QCI-wide dashboards report it on the common stages` };
  if (pub.scheme && !ov) { const sch = DB.scheme(pub.scheme); if (sch) sch.native = true;
    const who = DB.users.filter(u => u.board === pub.board && u.status === 'Active' && (u.roles || []).some(r => (DB.role(r) || {}).stage)).map(u => u.id);
    App.notify({ users: who, title: `${tsName(pub)} is open for applications`, text: `Tracking structure ${pub.id} v1 published by ${me} · your stages and fields are ready`, tone: 'ok', go: '#/co/queue' }); }
  delete TS.drafts[b]; DB.bump();
  App.audit({ module: 'Tracking structures', action: `Published ${b} structure v${ov + 1}`, ref: pub.id, old: `v${ov} · ${(pub.history[1] || {}).stages || '—'} stages`, new: `v${ov + 1} "${vn}" · ${pub.stages.length} stages · ${ch.join('; ')}`, board: b });
  App.sysAudit({ module: 'Tracking structures', action: `Pinned ${ip.length} in-progress applications to v${ov}; new applications use v${ov + 1}`, ref: pub.id, board: b });
  App.closeModal(); App.toast(`${esc(tsName(pub))} structure v${ov + 1} published`, 'ok', ov ? `${ip.length} in-progress applications stay on v${ov}` : 'The scheme now takes applications in DQI'); App.render(); });
App.act('sa.tsHist', () => { const b = curB(), pub = tsPub(b), au = DB.audit.filter(a => a.module === 'Tracking structures' && a.ref === pub.id);
  App.drawer({ width: 520, title: `${b} structure · version history`, sub: 'A-06 · each publish creates a new version', body: `<div class="stack-14">${UI.timeline((pub.history || []).map(h => ({ title: `v${h.v} · ${h.status}`, sub: esc(h.note || ''), actor: h.by, t: h.t.length > 10 ? h.t : h.t + 'T10:00', tone: h.status === 'Published' ? 'ok' : 'neutral' })))}
    ${au.length ? UI.card({ title: 'Audit entries', body: UI.timeline(au.map(a => ({ title: esc(a.action), sub: `${esc(a.old)} → <b>${esc(a.new)}</b>`, actor: a.user, t: a.t }))) }) : ''}</div>` }); });
/* #14 Stage Details Designer · form builder: sections, field library, validation types, reordering, visibility per role, live preview */
const SD = { b: null, s: null };
const FK = App.FK, FTYPES = FK.TYPES.filter(t => !['email', 'phone'].includes(t[0]));
const MASTERS = ['Master: Schemes', 'Master: States (LGD)', 'Master: Sectors (NIC)', 'Master: Standards', 'Custom list'];
const MODES = [['capture', 'capture'], ['review', 'review'], ['view', 'view only'], ['hide', 'hidden']];
const sdStage = () => tsWork(SD.b).stages.find(x => x.id === SD.s);
const defMode = (st, r) => r === st.owner ? 'capture' : 'view';
const fMode = (st, f, r) => (f.mode || {})[r] || defMode(st, r);
const newField = (st, s, label, type, o = {}) => Object.assign({ id: DB.uid('f'), label, type, req: type !== 'section', mode: Object.fromEntries(modeRoles(s).map(r => [r, defMode(st, r)])) }, type === 'checklist' ? { opts: ['First item to check', 'Second item to check'] } : {}, o);
const sdDrawer = (keep = true) => { const s = tsWork(SD.b), st = sdStage(); if (!st) return; st.docs = st.docs || [];
  const roles = modeRoles(s), first = s.stages[0].id === st.id, inputs = st.fields.filter(FK.isInput);
  const req = inputs.filter(f => f.req).length + st.docs.filter(d => d.req).length;
  const pv = roles.includes(App.ui['sd.pv']) ? App.ui['sd.pv'] : roles.includes(st.owner) ? st.owner : roles[0];
  const keyOf = f => 'sdp.' + f.id, shown = st.fields.filter(f => f.type === 'section' || fMode(st, f, pv) !== 'hide'), cap = shown.filter(f => FK.isInput(f) && fMode(st, f, pv) === 'capture');
  const hidden = inputs.filter(f => fMode(st, f, pv) === 'hide'), errs = FK.errors(cap, keyOf).filter(x => x.f.type !== 'file');
  const used = new Set(st.fields.map(f => f.bind).filter(Boolean));
  const row = (f, i) => `<div class="sa-fdrow ${f.type === 'section' ? 'sec' : ''}"><div class="row"><span class="sa-fdn">${f.type === 'section' ? UI.i('list') : st.fields.slice(0, i + 1).filter(FK.isInput).length}</span><input class="sa-in" style="flex:1.4" data-sa-pick="sdF" data-i="${i}" data-k="label" value="${esc(f.label)}"><select class="sa-sel" style="flex:1" data-sa-pick="sdF" data-i="${i}" data-k="type">${FTYPES.map(([k, l]) => `<option value="${k}" ${f.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      ${f.type === 'section' ? '' : `<button class="sa-c ${f.req ? 'on' : ''}" data-act="sa.sdReq" data-i="${i}"><span class="bx">${UI.i('check')}</span>Mandatory</button>`}<span class="sa-nw"><button class="sa-ib" data-act="sa.sdMv" data-i="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''} ${tip('Move up')}>${UI.i('cu')}</button><button class="sa-ib" data-act="sa.sdMv" data-i="${i}" data-dir="1" ${i === st.fields.length - 1 ? 'disabled' : ''} ${tip('Move down')}>${UI.i('cd')}</button><button class="sa-ib" data-act="sa.sdDel" data-i="${i}" ${tip('Remove field')}>${UI.i('trash')}</button></span></div>
    ${f.type === 'dropdown' ? `<div class="row"><span class="sa-note">Values from</span><select class="sa-sel" style="width:auto" data-sa-pick="sdF" data-i="${i}" data-k="src">${MASTERS.map(m => `<option ${f.src === m || (!f.src && m === 'Custom list') ? 'selected' : ''}>${m}</option>`).join('')}</select>${(f.src || 'Custom list') === 'Custom list' ? `<input class="sa-in" data-sa-pick="sdF" data-i="${i}" data-k="opts" value="${esc((f.opts || []).join(', '))}" placeholder="Comma-separated values">` : ''}</div>` : ''}
    ${f.type === 'checklist' ? `<div><span class="sa-note">Checklist items · one per line · each is marked Compliant / Not compliant / Not applicable</span><textarea class="sa-in" rows="${Math.max(3, (f.opts || []).length)}" style="width:100%;margin-top:4px;height:auto;line-height:1.5;padding:8px 10px" data-sa-pick="sdF" data-i="${i}" data-k="items">${esc((f.opts || []).join('\n'))}</textarea></div>` : ''}
    ${f.type === 'file' ? `<div class="row wrap" style="gap:6px"><span class="sa-note">Allowed formats</span>${FK.FORMATS.map(([k, l]) => `<button class="sa-c ${FK.fmts(f).includes(k) ? 'on' : ''}" data-act="sa.sdFmt" data-i="${i}" data-k="${k}"><span class="bx">${UI.i('check')}</span>${l}</button>`).join('')}</div>` : ''}
    ${f.type === 'section' ? '' : `<div class="row wrap" style="gap:6px"><span class="sa-note">Visible to</span>${roles.map(r => `<button class="sa-c ${fMode(st, f, r) !== 'hide' ? 'on' : ''}" data-act="sa.sdVis" data-i="${i}" data-r="${esc(r)}"><span class="bx">${UI.i('check')}</span>${esc(r)}</button>`).join('')}</div>`}</div>`;
  const prevCtl = f => { const m = fMode(st, f, pv); if (f.type === 'section') return FK.ctl(f, keyOf(f));
    if (m === 'capture') return FK.ctl(f, keyOf(f), { attrs: 'data-sa-re', fields: st.fields, keyOf });
    return `<div class="field ${f.type === 'textarea' || f.type === 'checklist' || f.type === 'file' ? 'full' : ''}"><span class="lbl">${esc(f.label)}<span class="co-mode">${esc(m === 'view' ? 'view only' : m)}</span></span><div class="sa-ro">${f.type === 'file' ? '<span class="faint">Uploaded file opens here</span>' : FK.show(f, keyOf(f))}</div></div>`; };
  App.drawer({ keep, width: 820, title: `${first ? 'Application form' : 'Stage details'} · ${esc(st.name)}`, sub: `#14 · ${esc(tsName(tsPub(SD.b)))} · owner ${esc(st.owner)} · fields, sections and who sees each field`,
    body: `<div class="stack-14">
      <div class="sec-t">Form · ${inputs.length} field${inputs.length === 1 ? '' : 's'}${st.fields.length > inputs.length ? ` in ${st.fields.length - inputs.length} section${st.fields.length - inputs.length > 1 ? 's' : ''}` : ''}</div>
      ${st.fields.map(row).join('') || '<span class="faint">No fields at this stage yet.</span>'}
      <div class="row">${UI.btn('Add field', { act: 'sa.sdAdd', sm: true, kind: 'soft', icon: 'plus' })}${UI.btn('Add section', { act: 'sa.sdLib', data: { k: FK.LIB.length - 1 }, sm: true, kind: 'ghost', icon: 'list' })}</div>
      ${st.docs.length ? `<div class="sec-t" style="margin-top:8px">Document checklist</div>${st.docs.map((d, i) => `<div class="row" style="margin-bottom:6px">${UI.i('file')}<input class="sa-in" data-sa-pick="sdDoc" data-i="${i}" value="${esc(d.name)}"><button class="sa-c ${d.req ? 'on' : ''}" data-act="sa.sdDocReq" data-i="${i}"><span class="bx">${UI.i('check')}</span>Mandatory</button>${UI.btn('', { act: 'sa.sdDocDel', data: { i }, sm: true, kind: 'subtle', icon: 'trash' })}</div>`).join('')}` : ''}
      <div class="sa-prev"><div class="between"><div class="sec-t" style="margin:0">Live preview</div><label class="sel-wrap"><span>Show as</span><select data-sa-pick="sdPv">${roles.map(r => `<option ${r === pv ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select>${UI.i('cd')}</label></div>
        <p class="sa-note" style="margin:4px 0 12px">Exactly what ${esc(pv)} sees at this stage.</p>
        <div class="form-grid">${shown.map(prevCtl).join('') || '<span class="faint">Nothing visible to this role</span>'}</div>
        ${hidden.length ? `<div class="mt-8">${UI.lock(`${hidden.length} field${hidden.length > 1 ? 's' : ''} hidden from ${pv}: ${hidden.map(f => f.label).join(', ')}`)}</div>` : ''}
        <div class="between" style="margin-top:12px"><small class="${errs.length ? 'tone-bad' : 'faint'}" style="${errs.length ? 'color:var(--red-ink)' : ''}">${errs.length ? `${errs.length} item${errs.length > 1 ? 's' : ''} to fix: ${esc(errs.map(x => x.f.label + ' – ' + x.err).join(' · '))}` : `${req} mandatory item${req === 1 ? '' : 's'} · all checks pass`}</small>${UI.btn(first ? 'Submit application' : 'Move to next stage', { sm: true, kind: 'primary', disabled: !!errs.length, tip: errs.length ? 'Blocked until every check passes' : '' })}</div></div>
      </div>`,
    foot: `<span class="sa-note sp">Changes go into the ${esc(tsName(tsPub(SD.b)))} draft; publish the structure to apply them to new applications.</span>` + UI.btn('Done', { act: 'sa.sdDone', kind: 'primary', icon: 'check' }) }); };
const sdEdit = () => { const s = touch(SD.b); return s.stages.find(x => x.id === SD.s); };
App.act('sa.sdOpen', el => { SD.b = curB(); SD.s = el.dataset.s; Object.keys(App.ui).filter(k => k.startsWith('sdp.') || k === 'sd.pv').forEach(k => delete App.ui[k]); cur = sdDrawer; sdDrawer(false); });
App.act('sa.sdReq', el => { const f = sdEdit().fields[+el.dataset.i]; f.req = !f.req; sdDrawer(); App.render(); });
App.act('sa.sdFmt', el => { const f = sdEdit().fields[+el.dataset.i], k = el.dataset.k, cur = FK.fmts(f); if (cur.includes(k) && cur.length === 1) { App.toast('Keep at least one format', 'bad'); return; } f.fmt = FK.FORMATS.map(x => x[0]).filter(x => x === k ? !cur.includes(x) : cur.includes(x)); sdDrawer(); });
App.act('sa.sdMulti', el => { const f = sdEdit().fields[+el.dataset.i]; f.multi = !f.multi; sdDrawer(); });
App.act('sa.sdVis', el => { const st = sdEdit(), f = st.fields[+el.dataset.i], r = el.dataset.r; f.mode = Object.assign({}, f.mode, { [r]: fMode(st, f, r) === 'hide' ? defMode(st, r) : 'hide' }); sdDrawer(); });
App.act('sa.sdMode', el => { const st = sdEdit(), f = st.fields[+el.dataset.i]; f.mode = Object.assign({}, f.mode, { [el.dataset.r]: el.dataset.m }); sdDrawer(); });
App.act('sa.sdDel', el => { const st = sdEdit(); st.fields.splice(+el.dataset.i, 1); sdDrawer(); App.render(); });
App.act('sa.sdMv', el => { const st = sdEdit(), i = +el.dataset.i, j = i + +el.dataset.dir; if (j < 0 || j >= st.fields.length) return; [st.fields[i], st.fields[j]] = [st.fields[j], st.fields[i]]; sdDrawer(); });
App.act('sa.sdAdd', () => { const st = sdEdit(), s = tsWork(SD.b); st.fields.push(s.scheme ? newField(st, s, 'New field', 'text') : { id: DB.uid('f'), label: 'New field', type: 'text', req: false, mode: { 'Case officer': 'capture', Supervisor: 'review', 'Board officer': 'view' } }); sdDrawer(); App.render(); });
App.act('sa.sdLib', el => { const st = sdEdit(), s = tsWork(SD.b), [l, t, o] = FK.LIB[+el.dataset.k]; st.fields.push(newField(st, s, t === 'section' ? 'New section' : l, t, o || {})); sdDrawer(); App.render(); });
PICK.sdPv = v => { App.ui['sd.pv'] = v; sdDrawer(); };
PICK.sdF = (v, el) => { const f = sdEdit().fields[+el.dataset.i], k = el.dataset.k;
  if (k === 'opts') f.opts = v.split(',').map(x => x.trim()).filter(Boolean);
  else if (k === 'items') f.opts = v.split('\n').map(x => x.trim()).filter(Boolean);
  else if (k === 'type') { f.type = v; if (v === 'section') f.req = false; if (v === 'checklist' && !(f.opts || []).length) f.opts = ['First item to check', 'Second item to check']; }
  else if (k === 'min') f.min = v === '' ? null : +v;
  else f[k] = k === 'label' ? v.trim() || f.label : v; sdDrawer(); App.render(); };
PICK.sdDoc = (v, el) => { const d = sdEdit().docs[+el.dataset.i]; d.name = v.trim() || d.name; sdDrawer(); };
App.act('sa.sdDocReq', el => { const d = sdEdit().docs[+el.dataset.i]; d.req = !d.req; sdDrawer(); App.render(); });
App.act('sa.sdDocDel', el => { sdEdit().docs.splice(+el.dataset.i, 1); sdDrawer(); App.render(); });
App.act('sa.sdDocAdd', () => { const st = sdEdit(); st.docs = st.docs || []; st.docs.push({ name: 'New document', req: true }); sdDrawer(); App.render(); });
App.act('sa.sdDone', () => { App.closeDrawer(); cur = null; App.toast('Stage details updated in the draft', 'ok', 'Publish the structure to apply them'); App.render(); });

/* =====================================================================
   #16  SCHEME & PROGRAMME MASTER
   ===================================================================== */
const schemesPage = (emb) => {
  const bf = App.get('sa.sc.b', ''), rows = DB.schemes.filter(s => !bf || s.board === bf), sc = App.scope();
  const inRules = id => DB.users.filter(u => u.rule && u.rule.schemes !== '*' && u.rule.schemes.includes(id)).length + DB.roles.filter(r => r.rule && r.rule.schemes !== '*' && r.rule.schemes.includes(id)).length;
  return (emb ? `<div class="row mb" style="justify-content:flex-end">${UI.btn('New scheme', { act: 'sa.scNew', kind: 'primary', icon: 'plus' })}</div>` : UI.ph({ title: 'Schemes & Programmes', sub: 'Maintain the schemes under each Board and division. Saved schemes become available in tracking structures, data-access rules, filters and reports.', actions: UI.btn('New scheme', { act: 'sa.scNew', kind: 'primary', icon: 'plus' }) }))
    + UI.card({ flush: true, body: `<div style="padding:14px 20px 0">${UI.toolbar(UI.select('sa.sc.b', [['', 'All Boards & divisions']].concat(DB.boards.map(b => b.id))), `<span class="sa-note">${rows.length} schemes · ${rows.filter(s => s.status === 'Retired').length} retired</span>`)}</div>`
      + UI.table({ cls: 'dense', rows, rowAct: s => ({ act: 'sa.scEdit', data: { id: s.id } }), cols: [
        { l: 'Board / division', r: s => UI.board(s.board) }, { l: 'Code', r: s => `<span class="mono">${esc(s.id)}</span>` }, { l: 'Scheme name', r: s => `<b>${esc(s.name)}</b>${s.ministry ? `<small>${esc(s.ministry)}</small>` : ''}` },
        { l: 'Standard(s) referenced', r: s => `<span class="muted">${esc(s.std)}</span>` }, { l: 'Target TAT', al: 'r', r: s => s.tat ? s.tat + ' d' : '<span class="faint">—</span>' },
        { l: 'Tracking structure', r: s => { const v = DB.structures.find(x => x.scheme === s.id); return v ? `<a class="link" href="${H('tracking/' + s.id)}">${UI.tag(v.version ? 'Own · v' + v.version : 'Own · draft', v.version ? 'ok' : 'warn', 'route')}</a>` : (tsPub(s.board) || { schemes: [] }).schemes.includes(s.id) ? `<span class="muted">${esc(s.board)} standard</span>` : '<span class="faint">—</span>'; } },
        { l: 'Named in rules', al: 'r', r: s => inRules(s.id) || '<span class="faint">0</span>' },
        { l: 'Applications', al: 'r', r: s => App.num(sc.apps.filter(a => a.scheme === s.id).length) },
        { l: 'Status', r: s => stChip(s.status) }] }) })
    + (DB.schemes.some(s => s.lastSaved) ? `<div class="stack-8 mt">${DB.schemes.filter(s => s.lastSaved).map(s => UI.sys(s.lastSaved.text, s.lastSaved.t)).join('')}</div>` : '');
};
const scDrawer = s => { const k = (a, v) => App.ui['sa.sf.' + a] = v ?? ''; k('board', s ? s.board : 'NABL'); k('code', s && s.id); k('name', s && s.name); k('std', s && s.std); k('status', s ? s.status : 'Active'); k('tat', s && s.tat); k('min', s && s.ministry); k('ts', 'board');
  App.drawer({ width: 520, title: s ? 'Edit scheme · ' + esc(s.id) : 'New scheme', sub: '#16 · scheme & programme master', body: `<div class="form-grid">
    ${UI.field({ l: 'Board / division', k: 'sa.sf.board', opts: DB.boards.map(b => [b.id, b.id + ' · ' + b.kind]), lock: s ? true : false })}${UI.field({ l: 'Scheme code', k: 'sa.sf.code', req: true, ph: 'e.g. NABL-FTL', lock: s ? 'Codes cannot change' : false })}
    <div class="full">${UI.field({ l: 'Scheme name', k: 'sa.sf.name', req: true, ph: 'e.g. Food Testing Laboratories' })}</div>
    <div class="full">${UI.field({ l: 'Standard(s) referenced', k: 'sa.sf.std', ph: 'e.g. ISO/IEC 17025:2017' })}</div>
    <div class="full">${UI.field({ l: 'Sponsoring Ministry', k: 'sa.sf.min', opts: [['', '— None (QCI / Board scheme) —']].concat(DB.MINISTRIES), hint: 'Used for Ministry-viewer access and scheme reporting' })}</div>
    ${UI.field({ l: 'Target turnaround (days)', k: 'sa.sf.tat', type: 'number', ph: 'e.g. 120' })}${UI.field({ l: 'Status', k: 'sa.sf.status', opts: ['Active', 'Retired'] })}
    <div class="full">${s ? (() => { const v = DB.structures.find(x => x.scheme === s.id); return UI.field({ l: 'Tracking structure', v: v ? `Own structure ${v.id} · ${v.version ? 'v' + v.version : 'draft'}` : `${s.board} standard structure`, lock: 'Change it in Tracking Structures' }); })()
      : ''}</div></div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="drawer"' }) + UI.btn('Save scheme', { act: 'sa.scSave', kind: 'primary', icon: 'check', data: { id: s ? s.id : '' } }) }); };
/* a scheme's own tracking structure: blank (Received → Certificate) or a copy of the Board standard with fresh stage ids */
const newSchemeTs = (sch, how, by) => { const std = tsPub(sch.board), sfx = sch.id.toLowerCase().replace(/[^a-z0-9]/g, '');
  const o = wfRoles()[0] || 'Case officer', blank = n => ({ statuses: ['Pending', 'In progress', 'Completed'], fields: [], docs: [], approval: 'Single', owner: o, sla: n });
  let stages, transitions;
  if (how === 'copy' && std) { const map = {}; stages = clone(std.stages).map(x => { map[x.id] = sfx + '-' + x.id; return Object.assign(x, { id: map[x.id] }); }); transitions = clone(std.transitions).map(t => [map[t[0]] || t[0], map[t[1]] || t[1]].concat(t[2] ? [t[2]] : [])); }
  else { stages = [Object.assign(blank(2), { id: sfx + '-rcv', name: 'Application received', common: 'Received' }), Object.assign(blank(0), { id: sfx + '-cer', name: 'Certificate issued', common: 'Certificate' })]; transitions = [[stages[0].id, stages[1].id]]; }
  const ts = { id: 'TS-' + sch.id, board: sch.board, scheme: sch.id, schemes: [sch.id], version: 0, status: 'Published', published: null, by, stages, transitions, history: [] };
  DB.structures.push(ts); TS.drafts[sch.id] = Object.assign(clone(ts), { status: 'Draft', started: App.nowISO(), draftBy: by }); return ts; };
/* clone any tracking structure into any Board: as a scheme's own structure, or as a draft of a Board's standard structure */
const tsLabel = k => { const p = tsPub(k); return p.scheme ? `${p.board} · ${tsName(p)} (scheme structure)` : `${p.board} · standard structure`; };
const tsCopyStages = (src, sfx) => { const map = {}; const stages = clone(src.stages).map(x => { map[x.id] = sfx + '-' + x.id.split('-').pop(); return Object.assign(x, { id: map[x.id] }); });
  return { stages, transitions: clone(src.transitions).map(t => [map[t[0]] || t[0], map[t[1]] || t[1]].concat(t[2] ? [t[2]] : [])) }; };
const clTargets = b => [['std', `${b} standard structure (as a draft)`]].concat(DB.schemes.filter(x => x.board === b && x.status !== 'Retired' && !DB.structures.some(v => v.scheme === x.id)).map(x => [x.id, `Scheme · ${x.name}`]));
const cloneDrawer = () => { cur = cloneDrawer; const g = k => App.get('sa.cl.' + k, ''), keys = DB.structures.filter(x => x.status === 'Published').map(x => x.scheme || x.board);
  if (!keys.includes(g('src'))) App.ui['sa.cl.src'] = keys[0];
  const src = tsWork(g('src')), sp = tsPub(g('src')), tb = g('board') || sp.board, tg = clTargets(tb); App.ui['sa.cl.board'] = tb; if (!tg.some(t => t[0] === g('to'))) App.ui['sa.cl.to'] = tg[0][0];
  const cross = tb !== sp.board;
  App.drawer({ width: 560, title: 'Clone a tracking structure', sub: 'Copy stages, fields, documents, statuses, SLAs, owners, approvals and common-stage mapping · any Board to any Board', body: `<div class="stack-14">
    ${UI.field({ l: 'Copy from', k: 'sa.cl.src', opts: keys.map(k => [k, tsLabel(k)]), attrs: 'data-sa-re' })}
    <div class="form-grid">${UI.field({ l: 'Into Board / division', k: 'sa.cl.board', opts: DB.boards.map(b => [b.id, b.id + ' · ' + b.kind]), attrs: 'data-sa-re' })}${UI.field({ l: 'As', k: 'sa.cl.to', opts: tg })}</div>
    ${cross ? UI.callout('info', `Cross-Board copy · ${esc(sp.board)} → ${esc(tb)}`, 'Stage owners and approvers are roles, so they work in any Board. Review SLAs, fields and documents for this Board before publishing.') : ''}
    <div><div class="sec-t">What will be copied · ${src.stages.length} stages</div>${UI.table({ cls: 'dense', rows: src.stages, cols: [{ l: 'Stage', r: x => `<b>${esc(x.name)}</b>` }, { l: 'Common stage', r: x => esc(x.common || '—') }, { l: 'Owner', r: x => esc(x.owner) }, { l: 'Approved by', r: x => esc(DB.approverOf(x) || '—') }, { l: 'SLA', al: 'r', cls: 'nw', r: x => x.sla + ' d' }] })}</div>
    ${UI.sys('The copy opens as a draft. Nothing changes for users or in-progress applications until it is published.')}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="drawer"' }) + UI.btn('Clone as draft', { act: 'sa.tsCloneOk', kind: 'primary', icon: 'copy' }) }); };
App.act('sa.tsClone', el => { if (el.dataset.src) { App.ui['sa.cl.src'] = el.dataset.src; App.ui['sa.cl.board'] = ''; } cloneDrawer(); });
App.act('sa.tsCloneOk', () => { const g = k => App.get('sa.cl.' + k, ''), sk = g('src'), src = tsWork(sk), b = g('board'), to = g('to'), by = App.user().name;
  const key = to === 'std' ? b : to; if (key === sk) { App.toast('Choose a different target from the source', 'bad'); return; }
  if (to === 'std' && TS.drafts[b]) { App.toast(`${b} already has an unsaved draft · publish or discard it first`, 'bad'); return; }
  const cp = tsCopyStages(src, key.toLowerCase().replace(/[^a-z0-9]/g, '') + Date.now().toString(36).slice(-3));
  if (to === 'std') TS.drafts[b] = Object.assign(clone(tsPub(b)), cp, { status: 'Draft', started: App.nowISO(), draftBy: by });
  else { const ts = Object.assign({ id: 'TS-' + to, board: b, scheme: to, schemes: [to], version: 0, status: 'Published', published: null, by, history: [] }, cp); DB.structures.push(ts); TS.drafts[to] = Object.assign(clone(ts), { status: 'Draft', started: App.nowISO(), draftBy: by }); }
  App.audit({ module: 'Tracking structures', action: 'Cloned tracking structure', ref: key, old: '—', new: `Copy of ${tsLabel(sk)} → ${to === 'std' ? b + ' standard structure' : b + ' · ' + (DB.scheme(to) || {}).name} · draft`, board: b });
  cur = null; App.closeDrawer(); DB.bump(); App.toast(`Cloned from ${tsLabel(sk)} · review and publish`, 'ok'); App.go(H('tracking/' + key)); });
App.act('sa.scNew', () => scDrawer(null));
App.act('sa.scEdit', el => scDrawer(DB.scheme(el.dataset.id)));
App.act('sa.scSave', el => { const g = k => String(App.get('sa.sf.' + k, '')).trim(), id = el.dataset.id;
  if (!g('name') || (!id && !g('code'))) { App.toast('Code and name are required', 'bad'); return; }
  let s = id ? DB.scheme(id) : null; const old = s ? `${s.name} · ${s.std} · ${s.status}` : '—';
  if (!s) { const code = g('code').toUpperCase(); if (DB.scheme(code)) { App.toast('Scheme code already exists', 'bad'); return; } s = { id: code, board: g('board'), name: g('name'), std: g('std'), status: g('status'), ministry: g('min') }; DB.schemes.push(s); }
  else Object.assign(s, { name: g('name'), std: g('std'), status: g('status'), ministry: g('min') });
  const how = id ? '' : 'own', own = !!how;
  if (own) { const ts = newSchemeTs(s, how, App.user().name); App.audit({ module: 'Tracking structures', action: `Started own tracking structure for ${s.name}`, ref: ts.id, new: how === 'copy' ? `Copy of ${s.board} standard · draft v1` : 'Received → Certificate · draft v1', board: s.board }); }
  s.tat = +g('tat') || null;
  s.lastSaved = { t: App.nowISO(), text: `${esc(s.board)} · ${esc(s.name)} (${esc(s.id)})${s.ministry ? ' · sponsored by the ' + esc(s.ministry) : ''} ${s.status === 'Retired' ? 'retired — no longer offered for new rules and structures' : 'available in tracking structures, data-access rules, filters and reports'}` };
  DB.bump(); App.audit({ module: 'Scheme master', action: id ? 'Changed scheme' : 'Created scheme', ref: s.id, old, new: `${s.name} · ${s.std} · ${s.status}`, board: s.board });
  App.closeDrawer();
  if (own) { App.toast('Scheme saved · its own tracking structure is open as a draft', 'ok', 'Add the stages, owners, SLAs and the application form, then publish v1'); App.go(H('tracking/' + s.id)); return; }
  App.toast('Scheme saved', 'ok', 'Available everywhere schemes are chosen'); App.render(); });

/* =====================================================================
   #17  DELEGATE BOARD ADMINISTRATION
   ===================================================================== */
const DG = { b: null, admins: [], areas: {} };
const delegationPage = () => UI.ph({ title: 'Board Delegation', sub: 'Hand over administration of a Board or division to its own administrator. They manage only their Board\'s users, dashboards and data-access rules and can never grant access to other Boards\' data.' })
  + UI.callout('info', 'Kept central (A-07)', 'Tracking structures and common-stage mapping always stay with the QCI Super Administrator.') + '<div class="mt"></div>'
  + UI.card({ flush: true, body: UI.table({ rows: DB.boards, rowAct: b => ({ act: 'sa.dgOpen', data: { b: b.id } }), cols: [
    { l: 'Board / division', r: b => `${UI.board(b.id)}<small>${esc(b.full)}</small>` },
    { l: 'Board administrator(s)', r: b => { const d = delegation(b.id); return d && d.admins.length ? d.admins.map(u => `<div>${esc(userName(u))}</div>`).join('') : '<span class="faint">Not delegated · central</span>'; } },
    ...[['users', 'Users'], ['dashboards', 'Dashboards'], ['rules', 'Data-access rules']].map(([k, l]) => ({ l, al: 'c', r: b => delegated(b.id, k) ? `<span class="sa-ok">${UI.i('checkc')}</span>` : `<span class="sa-no">${UI.i('minus')}</span>` })),
    { l: 'Tracking structures', al: 'c', r: () => `<span class="sa-lock">${UI.i('lock')}Central</span>` },
    { l: 'Since', r: b => { const d = delegation(b.id); return d ? `${App.fd(d.since)}<small>${esc(d.by)}</small>` : '—'; } }] }) });
const dgDrawer = (keep = true) => { const b = DG.b, cand = usersIn(b).filter(u => u.status === 'Active' && !DG.admins.includes(u.id));
  App.drawer({ keep, width: 560, title: `Delegate ${b} administration`, sub: '#17 · Board administrator user(s) and the areas they manage', body: `<div class="stack-14">
    <div><div class="sec-t">Board administrator user(s)</div><div class="sa-chips">${DG.admins.map(u => `<span class="sa-c on" style="padding-right:6px">${esc(userName(u))}<button class="icon-btn" style="width:20px;height:20px" data-act="sa.dgUn" data-u="${u}">${UI.i('x')}</button></span>`).join('') || '<span class="faint" style="font-size:12.5px">None</span>'}</div>
      <label class="sel-wrap full mt-8"><select data-sa-pick="dgAdd"><option value="">+ Add a ${b} user…</option>${cand.map(u => `<option value="${u.id}">${esc(u.name)} · ${esc(u.title || '')}</option>`).join('')}</select>${UI.i('cd')}</label>
      <p class="sa-note mt-8">Only active ${b} users can be chosen. They receive the "Board administrator" role on save.</p></div>
    <div><div class="sec-t">Areas delegated</div><div class="stack-8">${[['users', 'Users', `Create and manage ${b} accounts with Board-level roles only`], ['dashboards', 'Dashboards', `Create, clone, publish and retire dashboards on ${b} data`], ['rules', 'Data-access rules', `Set access for ${b} users within ${b} data`]].map(([k, l, s]) => UI.toggle({ on: !!DG.areas[k], act: 'sa.dgArea', data: { k }, l, sub: s })).join('')}
      ${UI.toggle({ on: false, l: 'Tracking structures & common-stage mapping', sub: 'Always central (A-07)', disabled: true })}</div></div></div>`,
    foot: (delegation(b) ? UI.btn('Withdraw delegation', { act: 'sa.dgDel', kind: 'danger-soft' }) : '') + '<span class="sp"></span>' + UI.btn('Cancel', { attrs: 'data-close="drawer"' }) + UI.btn('Save delegation', { act: 'sa.dgSave', kind: 'primary', icon: 'check' }) }); };
App.act('sa.dgOpen', el => { const d = delegation(el.dataset.b); Object.assign(DG, { b: el.dataset.b, admins: d ? d.admins.slice() : [], areas: d ? Object.assign({}, d.areas) : { users: true, dashboards: true, rules: true } }); cur = dgDrawer; dgDrawer(false); });
App.act('sa.dgUn', el => { DG.admins = DG.admins.filter(x => x !== el.dataset.u); dgDrawer(); });
App.act('sa.dgArea', el => { DG.areas[el.dataset.k] = el.checked; dgDrawer(); });
PICK.dgAdd = v => { if (v) { DG.admins.push(v); dgDrawer(); } };
const areasTxt = a => ['users', 'dashboards', 'rules'].filter(k => a[k]).join(', ') || 'none';
App.act('sa.dgSave', () => { if (!DG.admins.length) { App.toast('Choose at least one Board administrator', 'bad'); return; }
  let d = delegation(DG.b); const old = d ? `${d.admins.map(userName).join(', ')} · ${areasTxt(d.areas)}` : 'Not delegated';
  if (!d) { d = { board: DG.b, since: DB.TODAY, by: App.user().name }; DB.delegations.push(d); }
  d.admins = DG.admins.slice(); d.areas = Object.assign({}, DG.areas);
  d.admins.forEach(id => { const u = DB.user(id); if (u && !u.roles.includes('board_admin')) { u.roles.push('board_admin'); App.audit({ module: 'Users', action: 'Granted Board administrator role', ref: u.name, old: u.roles.filter(r => r !== 'board_admin').map(roleName).join(', '), new: u.roles.map(roleName).join(', '), board: DG.b }); } });
  DB.bump(); App.audit({ module: 'Delegation', action: `Delegated ${DG.b} administration`, ref: DG.b, old, new: `${d.admins.map(userName).join(', ')} · ${areasTxt(d.areas)}`, board: DG.b });
  App.closeDrawer(); cur = null; App.toast(`${DG.b} administration delegated`, 'ok', 'They manage only their Board\'s ' + areasTxt(d.areas)); App.render(); });
App.act('sa.dgDel', () => { const d = delegation(DG.b); DB.delegations.splice(DB.delegations.indexOf(d), 1); App.audit({ module: 'Delegation', action: `Withdrew ${DG.b} delegation`, ref: DG.b, old: `${d.admins.map(userName).join(', ')} · ${areasTxt(d.areas)}`, new: 'Central administration', board: DG.b }); App.closeDrawer(); cur = null; App.toast('Delegation withdrawn', 'ok'); App.render(); });

/* =====================================================================
   #18–20  API ACCOUNTS · KEY LIFECYCLE · USAGE LOGS (Go-Live)
   ===================================================================== */
const apiRule = a => DB.effRule(DB.apiUser(a));
const keyFull = k => k.prefix + '_' + hash(k.id + k.created).toString(36).padEnd(7, 'x') + hash(k.prefix).toString(36).slice(0, 8) + 'Zq';
const apiStatus = a => a.status === 'Active' && a.to < DB.TODAY ? 'Expired' : a.status;
const apiaccPage = ([id]) => id ? apiDetail(id) : UI.ph({ eyebrow: UI.golive(), title: 'API Accounts & Keys', sub: 'API accounts for QCI units and external regulators (DPIIT, line Ministries, State Governments). Each account uses the same data-access rule builder as users, so API data never exceeds what the same rule allows on the dashboards.', actions: UI.btn('New API account', { act: 'sa.apNew', kind: 'primary', icon: 'plus' }) })
  + UI.card({ flush: true, body: UI.table({ rows: DB.apiAccounts, rowGo: a => H('apiacc/' + a.id), cols: [
    { l: 'Consumer organisation', w: '24%', r: a => `<b>${esc(a.org)}</b><small>${a.contact ? esc(userName(a.contact)) : esc(a.contactName || 'System account')} · <span class="mono">${a.id}</span></small>` },
    { l: 'Data-access rule', w: '26%', r: a => { const r = apiRule(a); return r ? `<span class="sa-note" style="color:var(--ink-2)">${esc(ruleTxt(r))}</span>` : UI.tag('No rule · returns nothing', 'bad', 'lock'); } },
    { l: 'Rate limit', r: a => `${a.rate.min}/min<small>${App.num(a.rate.day)}/day</small>` },
    { l: 'Validity', r: a => `${App.fds(a.from)} → ${App.fd(a.to)}` },
    { l: 'Keys', r: a => `${a.keys.filter(k => k.status === 'Active').length} active<small>${a.keys.length} issued</small>` },
    { l: 'Calls · 30 days', al: 'r', r: a => `<b>${App.num(a.calls.length)}</b><small>${a.calls.filter(c => c.code >= 400).length} errors / throttled</small>` },
    { l: 'Status', r: a => stChip(apiStatus(a)) }] }) })
  + `<div class="mt">${UI.callout('info', 'Same rule engine as users (A-DA-13)', 'API responses are filtered by the account\'s data-access rule before any record leaves DQI; restricted fields are left out of the response (A-05).')}</div>`;
const apiDetail = id => {
  const a = DB.apiAccount(id); if (!a) return notFound('API account', H('apiacc'));
  const tab = App.get('sa.ap.tab', 'account'), r = apiRule(a), sc = DB.scope(DB.apiUser(a));
  let body;
  if (tab === 'account') body = `<div class="grid g2">${UI.card({ title: 'Account', icon: 'link', body: UI.kv([['Consumer organisation', esc(a.org)], ['Contact', a.contact ? esc(userName(a.contact)) + `<small class="faint" style="display:block">${esc((DB.user(a.contact) || {}).email || '')}</small>` : esc(a.contactName || '—')], ['Rate limit', `${a.rate.min} calls / minute · ${App.num(a.rate.day)} / day`], ['Validity', `${App.fd(a.from)} → ${App.fd(a.to)}`], ['Created', App.fd(a.created)], ['Status', stChip(apiStatus(a))]], 2) + `<div class="row mt">${UI.btn('Edit rate limit & validity', { act: 'sa.apEdit', data: { id: a.id }, sm: true, icon: 'edit' })}</div>` })}
      ${UI.card({ title: 'Data-access rule', icon: 'shield', sub: 'Same builder as users: Boards, schemes, geography, sector, fields', actions: UI.btn('Edit rule', { go: H('access/api/' + a.id), sm: true, kind: 'soft', icon: 'shield' }), body: r ? `<div class="stack-8"><div class="muted">${esc(ruleTxt(r))}</div><div class="row wrap">${UI.mini('Applications', App.num(sc.apps.length))}${UI.mini('Entities', App.num(sc.entities.length))}${UI.mini('Certificates', App.num(sc.certs.length))}</div><div class="row wrap">${DB.FIELDS.filter(f => sc.mode(f.id) !== 'show').map(f => `<span class="pill">${esc(FSHORT[f.id])}: ${sc.mode(f.id) === 'hide' ? 'left out' : 'masked'}</span>`).join('')}</div></div>` : `<div class="sa-deny">${UI.i('lock')}<div><b>No rule · every call returns nothing</b><small>Set the rule to start returning data.</small></div></div>` })}</div>`;
  else if (tab === 'keys') body = UI.card({ title: 'API keys', icon: 'key', sub: '#19 · issue (shown once) · rotate (old key valid for a 24-hour grace period) · revoke (immediate)', actions: UI.btn('Issue new key', { act: 'sa.apIssue', data: { id: a.id }, kind: 'primary', sm: true, icon: 'plus' }), flush: true, body: UI.table({ rows: a.keys.slice().reverse(), cols: [
      { l: 'Key', r: k => `<span class="mono">${esc(k.prefix)}••••••••</span><small>${k.id}</small>` }, { l: 'Issued', r: k => App.fd(k.created) },
      { l: 'Status', r: k => stChip(k.status) + (k.status === 'Grace period' ? `<small>valid until ${App.fdt(k.graceUntil)}</small>` : k.status === 'Revoked' ? `<small>${App.fd(k.revoked)}</small>` : '') },
      { l: '', al: 'r', r: k => k.status === 'Revoked' ? '' : `<span class="row" style="justify-content:flex-end">${k.status === 'Active' ? UI.btn('Rotate', { act: 'sa.apRotate', data: { id: a.id, k: k.id }, sm: true, icon: 'refresh' }) : ''}${UI.btn('Revoke', { act: 'sa.apRevoke', data: { id: a.id, k: k.id }, sm: true, kind: 'danger-soft', icon: 'ban' })}</span>` }] }) })
    + (a.lastKey ? `<div class="mt">${UI.sys(a.lastKey.text, a.lastKey.t)}</div>` : '');
  else {
    const days = Array.from({ length: 30 }, (_, i) => DB.add(DB.TODAY, i - 29));
    const eps = [...new Set(a.calls.map(c => c.ep))].map(ep => { const cs = a.calls.filter(c => c.ep === ep); return { ep, n: cs.length, rows: cs.reduce((s, c) => s + c.rows, 0), err: cs.filter(c => c.code >= 400 && c.code !== 429).length, thr: cs.filter(c => c.code === 429).length, ms: Math.round(cs.reduce((s, c) => s + c.ms, 0) / cs.length) }; }).sort((x, y) => y.n - x.n);
    const purposes = [...new Set(a.calls.map(c => c.purpose))].map(p => ({ l: p, v: a.calls.filter(c => c.purpose === p).length }));
    body = `<div class="kpis k4">${UI.kpi({ label: 'Calls · 30 days', value: App.num(a.calls.length), icon: 'link', tone: 'info' })}${UI.kpi({ label: 'Records returned', value: App.num(a.calls.reduce((s, c) => s + c.rows, 0)), icon: 'database', tone: 'ok' })}${UI.kpi({ label: 'Errors', value: a.calls.filter(c => c.code >= 400 && c.code !== 429).length, icon: 'alert', tone: 'bad' })}${UI.kpi({ label: 'Throttled (429)', value: a.calls.filter(c => c.code === 429).length, icon: 'timer', tone: 'warn' })}</div>
      <div class="grid g-21">${UI.card({ title: 'Calls by day', icon: 'chart', body: Chart.bars({ data: days.map(d => ({ l: App.fds(d), v: a.calls.filter(c => c.t.slice(0, 10) === d).length })), h: 200, xEvery: 5 }) })}${UI.card({ title: 'Consent / purpose logged', icon: 'filetext', body: Chart.hbars({ data: purposes }) })}</div>
      ${UI.card({ cls: 'mt', title: 'By endpoint', icon: 'code', flush: true, body: UI.table({ cls: 'dense', rows: eps, cols: [{ l: 'Endpoint', r: x => `<span class="mono">${esc(x.ep)}</span>` }, { l: 'Calls', al: 'r', r: x => App.num(x.n) }, { l: 'Records returned', al: 'r', r: x => App.num(x.rows) }, { l: 'Errors', al: 'r', r: x => x.err }, { l: 'Throttled', al: 'r', r: x => x.thr }, { l: 'Avg latency', al: 'r', r: x => x.ms + ' ms' }] }) })}
      ${UI.card({ cls: 'mt', title: 'Recent calls', icon: 'list', sub: 'Select a call to see its request details (the data returned is never stored or shown)', flush: true, body: UI.table({ cls: 'dense', rows: a.calls.slice().sort((x, y) => y.t.localeCompare(x.t)).slice(0, 25), rowAct: c => ({ act: 'sa.apCall', data: { id: a.id, c: c.id } }), rowCls: c => c.code >= 400 ? (c.code === 429 ? 'row-warn' : 'row-bad') : '', cols: [{ l: 'Time', r: c => App.fdt(c.t) }, { l: 'Endpoint', r: c => `<span class="mono">${esc(c.ep)}</span>` }, { l: 'Response', r: c => UI.chip(String(c.code) + (c.note ? ' · ' + c.note : ''), c.code === 200 ? 'ok' : c.code === 429 ? 'warn' : 'bad') }, { l: 'Records', al: 'r', r: c => c.rows }, { l: 'Purpose', r: c => esc(c.purpose) }, { l: 'Latency', al: 'r', r: c => c.ms + ' ms' }] }) })}`;
  }
  return UI.ph({ back: H('apiacc'), eyebrow: UI.golive() + ' &nbsp;' + stChip(apiStatus(a)), title: esc(a.org), sub: `API account ${a.id} · ${a.rate.min}/min · valid to ${App.fd(a.to)}` })
    + UI.tabs('sa.ap.tab', [['account', 'Account & rule (#18)'], ['keys', 'Keys (#19)', a.keys.filter(k => k.status !== 'Revoked').length], ['usage', 'Usage logs (#20)']], 'account') + body;
};
const showKey = (a, k, title) => App.modal({ size: 'md', title, sub: a.org, body: `<div class="stack-14">${UI.callout('warn', 'Copy the key now — it is shown only once', 'DQI stores only a hash of the key. If it is lost, rotate it.')}<div class="sa-key">${esc(keyFull(k))}</div></div>`, foot: UI.btn('Copy key', { act: 'sa.apCopy', icon: 'copy' }) + UI.btn('I have stored the key', { attrs: 'data-close="modal"', kind: 'primary' }) });
const newKey = a => { const k = { id: 'K-' + DB.uid('').slice(1), prefix: 'dqi_live_' + hash(a.id + App.nowISO() + a.keys.length).toString(36).slice(0, 4), created: DB.TODAY, status: 'Active' }; a.keys.push(k); return k; };
App.act('sa.apCopy', () => App.toast('Key copied to the clipboard', 'ok'));
App.act('sa.apIssue', el => { const a = DB.apiAccount(el.dataset.id), k = newKey(a); a.lastKey = { t: App.nowISO(), text: `Issued key ${k.prefix}•••• · shown once to ${esc(App.user().name)}` }; App.audit({ module: 'API accounts', action: 'Issued API key', ref: a.org, old: '—', new: k.prefix + '••••' }); App.render(); showKey(a, k, 'New API key'); });
App.act('sa.apRotate', el => { const a = DB.apiAccount(el.dataset.id), o = a.keys.find(k => k.id === el.dataset.k); o.status = 'Grace period'; o.graceUntil = App.nowISO(24 * 3600000); const k = newKey(a);
  a.lastKey = { t: App.nowISO(), text: `Rotated ${o.prefix}•••• → ${k.prefix}•••• · old key keeps working until ${App.fdt(o.graceUntil)}, then is rejected` };
  App.audit({ module: 'API accounts', action: 'Rotated API key', ref: a.org, old: o.prefix + '•••• Active', new: k.prefix + '•••• Active · ' + o.prefix + '•••• grace 24 h' }); App.render(); showKey(a, k, 'Rotated API key'); });
App.act('sa.apRevoke', el => { const a = DB.apiAccount(el.dataset.id), k = a.keys.find(x => x.id === el.dataset.k);
  App.confirm({ title: `Revoke ${k.prefix}••••?`, text: 'Revocation is immediate. Any further call made with this key is rejected and logged.', ok: 'Revoke key', tone: 'danger', onOk: () => { const prev = k.status; k.status = 'Revoked'; k.revoked = DB.TODAY;
    const t = App.nowISO(2 * 60000); a.calls.unshift({ id: 'C' + DB.uid('').slice(1), t, ep: 'GET /v1/applications', code: 401, note: 'key revoked', rows: 0, ms: 12, purpose: (a.calls[0] || {}).purpose || 'Monthly MIS', key: k.prefix });
    a.lastKey = { t: App.nowISO(), text: `Revoked ${k.prefix}•••• · next call with it at ${App.ft(t)} was rejected (401) and logged` };
    App.audit({ module: 'API accounts', action: 'Revoked API key', ref: a.org, old: k.prefix + '•••• ' + prev, new: 'Revoked' });
    App.sysAudit({ module: 'API gateway', action: 'Rejected call with revoked key (401) and logged the attempt', ref: a.org + ' · ' + k.prefix + '••••' });
    App.toast('Key revoked', 'ok', 'Further calls are rejected and logged'); App.render(); } }); });
App.act('sa.apCall', el => { const a = DB.apiAccount(el.dataset.id), c = a.calls.find(x => x.id === el.dataset.c), key = c.key || (a.keys.find(k => k.status === 'Active') || a.keys[0]).prefix;
  App.modal({ size: 'md', title: 'API call ' + c.id, sub: a.org, body: `<div class="stack-14">${UI.kv([['Time', App.fdt(c.t)], ['Endpoint', `<span class="mono">${esc(c.ep)}</span>`], ['Response', UI.chip(String(c.code) + (c.note ? ' · ' + c.note : ''), c.code === 200 ? 'ok' : c.code === 429 ? 'warn' : 'bad')], ['Records returned', c.rows], ['Latency', c.ms + ' ms'], ['API key', `<span class="mono">${esc(key)}••••</span>`], ['Source IP', `<span class="mono">164.100.${hash(c.id) % 200}.${hash(c.t) % 250}</span>`], ['Consent / purpose', esc(c.purpose)]], 2)}
    <div><div class="sec-t">Request</div><pre class="code">${esc(`${c.ep.split(' ')[0]} https://api.dqi.qcin.org${c.ep.split(' ')[1].replace('{no}', 'NABL-TC-' + (hash(c.id) % 9000 + 1000))}${c.ep.includes('applications') ? '?board=NABL&status=in_progress&page=1' : ''}\nAuthorization: Bearer ${key}••••\nX-Purpose: ${c.purpose}`)}</pre></div>
    ${UI.callout('info', 'Response body is not stored', 'Only request metadata is logged. The data returned is never kept in the log or shown here.', 'lock')}</div>` }); });
App.act('sa.apNew', () => { ['org', 'cname', 'cemail', 'purpose'].forEach(k => App.ui['sa.apf.' + k] = ''); App.ui['sa.apf.min'] = '30'; App.ui['sa.apf.day'] = '10000'; App.ui['sa.apf.from'] = DB.TODAY; App.ui['sa.apf.to'] = DB.add(DB.TODAY, 364);
  App.modal({ title: 'New API account', sub: '#18 · the account returns nothing until its data-access rule is set', body: `<div class="form-grid"><div class="full">${UI.field({ l: 'Consumer organisation', k: 'sa.apf.org', req: true, ph: 'e.g. Government of Uttar Pradesh – CM Dashboard' })}</div>
    ${UI.field({ l: 'Contact name', k: 'sa.apf.cname', req: true })}${UI.field({ l: 'Contact email', k: 'sa.apf.cemail', req: true, ic: 'mail' })}
    ${UI.field({ l: 'Rate limit · calls per minute', k: 'sa.apf.min', type: 'number' })}${UI.field({ l: 'Rate limit · calls per day', k: 'sa.apf.day', type: 'number' })}
    ${UI.field({ l: 'Valid from', k: 'sa.apf.from', type: 'date', req: true })}${UI.field({ l: 'Valid to', k: 'sa.apf.to', type: 'date', req: true })}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Create account & set rule', { act: 'sa.apSave', kind: 'primary', icon: 'check' }) }); });
App.act('sa.apSave', () => { const g = k => String(App.get('sa.apf.' + k, '')).trim(); if (!g('org') || !g('cname') || !g('cemail') || !g('to')) { App.toast('Fill the required fields', 'bad'); return; }
  const a = { id: 'API-' + g('org').replace(/[^A-Za-z]/g, '').slice(0, 5).toUpperCase() + (DB.apiAccounts.length + 1), org: g('org'), contact: null, contactName: g('cname') + ' · ' + g('cemail'), user: null, rule: { boards: [], schemes: '*', states: '*', sectors: '*', fields: DB.ALLF('hide') }, from: g('from'), to: g('to'), status: 'Active', rate: { min: +g('min') || 30, day: +g('day') || 10000 }, created: DB.TODAY, keys: [], subs: [], calls: [] };
  DB.apiAccounts.push(a); DB.bump(); App.audit({ module: 'API accounts', action: 'Created API account', ref: a.org, old: '—', new: `${a.rate.min}/min · ${a.rate.day}/day · ${App.fd(a.from)} → ${App.fd(a.to)} · no data until rule set` });
  App.closeModal(); App.toast('API account created', 'ok', 'Now set its data-access rule'); App.go(H('access/api/' + a.id)); });
App.act('sa.apEdit', el => { const a = DB.apiAccount(el.dataset.id); App.ui['sa.ape.min'] = a.rate.min; App.ui['sa.ape.day'] = a.rate.day; App.ui['sa.ape.to'] = a.to;
  App.modal({ size: 'sm', title: 'Rate limit & validity', body: `<div class="stack-14">${UI.field({ l: 'Calls per minute', k: 'sa.ape.min', type: 'number' })}${UI.field({ l: 'Calls per day', k: 'sa.ape.day', type: 'number' })}${UI.field({ l: 'Valid to', k: 'sa.ape.to', type: 'date' })}</div>`, foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Save', { act: 'sa.apEditOk', kind: 'primary', data: { id: a.id } }) }); });
App.act('sa.apEditOk', el => { const a = DB.apiAccount(el.dataset.id), old = `${a.rate.min}/min · ${a.rate.day}/day · to ${App.fd(a.to)}`; a.rate = { min: +App.get('sa.ape.min') || a.rate.min, day: +App.get('sa.ape.day') || a.rate.day }; a.to = App.get('sa.ape.to') || a.to;
  App.audit({ module: 'API accounts', action: 'Changed rate limit / validity', ref: a.org, old, new: `${a.rate.min}/min · ${a.rate.day}/day · to ${App.fd(a.to)}` }); App.closeModal(); App.toast('Saved', 'ok', 'Gateway limits updated'); App.render(); });

/* =====================================================================
   #21  AUDIT LOG VIEWER (Super Admin #21 · Board Admin #5)
   ===================================================================== */
const ACCESS_MODS = ['Dashboard access', 'Export', 'Sensitive data', 'View as user'];
const auditChain = () => { const out = new Map(); let h = 'genesis'; DB.audit.slice().reverse().forEach(e => { h = hash(h + JSON.stringify(e)).toString(16).padStart(8, '0'); out.set(e, h); }); return out; };
const inBoard = (e, bs) => e.board === bs || DB.users.some(u => u.board === bs && u.name === e.user) || (e.ref || '').includes(bs) || DB.users.some(u => u.board === bs && u.name === e.ref);
const auditPage = () => {
  const bs = BS(), ch = auditChain();
  const base = DB.audit.filter(e => !bs || inBoard(e, bs));
  const fu = App.get('sa.au.u', ''), fm = App.get('sa.au.m', ''), fb = App.get('sa.au.b', ''), from = App.get('sa.au.from', ''), to = App.get('sa.au.to', ''), q = App.get('sa.au.q', '').toLowerCase(), tab = App.get('sa.au.tab', 'all');
  const kind = e => e.user === 'System' ? 'system' : ACCESS_MODS.includes(e.module) ? (e.module === 'Export' ? 'export' : e.module === 'Sensitive data' ? 'sensitive' : 'access') : 'admin';
  const rows = base.filter(e => (tab === 'all' || kind(e) === tab || (tab === 'accexp' && ['access', 'export'].includes(kind(e)))) && (!fu || e.user === fu) && (!fm || e.module === fm) && (!fb || inBoard(e, fb)) && (!from || e.t.slice(0, 10) >= from) && (!to || e.t.slice(0, 10) <= to) && (!q || (e.action + ' ' + e.ref + ' ' + e.old + ' ' + e.new).toLowerCase().includes(q)));
  const cnt = k => base.filter(e => kind(e) === k).length;
  return UI.ph({ eyebrow: bs ? `Delegated administration · ${bs} only` : UI.uc(2), title: bs ? `Board Audit Log · ${bs}` : 'Audit Log',
      sub: bs ? `Admin changes made for ${bs}, and dashboard access and exports by ${bs} users.` : 'Tamper-evident record of every administrative change, dashboard access, export and read of sensitive data.',
      actions: UI.btn('Export filtered log', { act: 'sa.auExport', icon: 'download' }) })
    + `<div class="callout tone-info mb" style="align-items:center">${UI.i('lock')}<div><b>Entries cannot be edited or deleted</b><p>Append-only, hash-chained log (System #17): each entry carries the hash of the one before, so any change breaks the chain. Chain verified ${App.ft(App.nowISO())} · ${App.num(DB.audit.length)} entries · intact.</p></div></div>`
    + UI.tabs('sa.au.tab', [['all', 'All', base.length], ['admin', 'Configuration changes', cnt('admin')], ['accexp', 'Access & export log', cnt('access') + cnt('export')], ['access', 'Dashboard access', cnt('access')], ['export', 'Exports', cnt('export')], ['sensitive', 'Sensitive data reads', cnt('sensitive')], ['system', 'System', cnt('system')]], 'all')
    + UI.card({ flush: true, body: `<div style="padding:14px 20px 0">${UI.toolbar(UI.search('sa.au.q', 'Search action, record, value') + UI.select('sa.au.u', [['', 'All users']].concat([...new Set(base.map(e => e.user))].sort().map(u => [u, u]))) + UI.select('sa.au.m', [['', 'All actions (module)']].concat([...new Set(base.map(e => e.module))].sort().map(m => [m, m]))) + (bs ? '' : UI.select('sa.au.b', [['', 'All Boards']].concat(DB.boards.map(b => b.id)))),
        `<label class="sel-wrap"><span>From</span><input type="date" class="sa-in" style="width:140px" data-bind="sa.au.from" data-live value="${esc(from)}"></label><label class="sel-wrap"><span>To</span><input type="date" class="sa-in" style="width:140px" data-bind="sa.au.to" data-live value="${esc(to)}"></label>`)}</div>`
      + UI.table({ cls: 'dense sa-wrap-tbl', rows, empty: 'No entries match these filters', rowAct: e => ({ act: 'sa.auOpen', data: { i: DB.audit.indexOf(e) } }), cols: [
        { l: 'When', r: e => `<span class="sa-nw">${App.fds(e.t)}</span><small class="sa-nw">${App.ft(e.t)}</small>` },
        { l: 'User', r: e => e.user === 'System' ? `${UI.tag('System', 'info', 'zap')}` : `<b>${esc(e.user)}</b><small>${esc((App.roles[e.role] || {}).name || e.role || '')}</small>` },
        { l: 'Action', w: '24%', r: e => `<b>${esc(e.action)}</b><small>${esc(e.module)}</small>` },
        { l: 'Record', r: e => `<span>${esc(e.ref)}</span>${e.board ? `<small>${esc(e.board)}</small>` : ''}` },
        { l: 'Before → after', w: '30%', r: e => e.old === '—' && e.new === '—' ? '<span class="faint">—</span>' : `<div class="sa-diff">${e.old && e.old !== '—' ? `<span class="o">${esc(e.old)}</span>` : ''}${e.new && e.new !== '—' ? `<span class="n">${esc(e.new)}</span>` : ''}</div>` },
        { l: 'Hash', r: e => `<span class="sa-hash sa-nw">${UI.i('lock')}${ch.get(e)}</span>` }] }), foot: `<span class="sa-note">${rows.length} of ${base.length} entries</span>` });
};
App.act('sa.auExport', () => { const bs = BS(); const tab = App.get('sa.au.tab', 'all');
  const fu = App.get('sa.au.u', ''), fm = App.get('sa.au.m', ''), q = App.get('sa.au.q', '').toLowerCase();
  const rows = DB.audit.filter(e => (!bs || inBoard(e, bs)) && (!fu || e.user === fu) && (!fm || e.module === fm) && (!q || (e.action + ' ' + e.ref).toLowerCase().includes(q)));
  App.download(bs ? `DQI_${bs}_audit_log` : 'DQI_audit_log', rows, [{ k: 't', l: 'Time' }, { k: 'user', l: 'User' }, { k: 'role', l: 'Role' }, { k: 'module', l: 'Module' }, { k: 'action', l: 'Action' }, { k: 'ref', l: 'Record' }, { k: 'board', l: 'Board' }, { k: 'old', l: 'Before' }, { k: 'new', l: 'After' }], { what: (bs ? bs + ' ' : '') + 'audit log' + (tab !== 'all' ? ' (' + tab + ')' : '') }); App.render(); });
App.act('sa.auOpen', el => { const e = DB.audit[+el.dataset.i], ch = auditChain(); if (!e) return;
  App.drawer({ width: 560, title: esc(e.action), sub: esc(e.module) + ' · ' + App.fdt(e.t), body: `<div class="stack-14">${UI.kv([['User', esc(e.user)], ['Role', esc((App.roles[e.role] || {}).name || e.role || '—')], ['Record', esc(e.ref)], ['Board', esc(e.board || '—')], ['Time', App.fdt(e.t)], ['Entry hash', `<span class="mono">${ch.get(e)}</span>`]], 2)}
    <div class="grid g2"><div class="sa-sec"><div class="sec-t">Before</div><div style="font-size:13px;color:var(--red-ink)">${esc(e.old || '—')}</div></div><div class="sa-sec"><div class="sec-t">After</div><div style="font-size:13px;color:var(--green-d);font-weight:600">${esc(e.new || '—')}</div></div></div>
    ${UI.callout('info', 'Immutable entry', 'Audit entries cannot be edited or deleted by anyone, including the Super Administrator.', 'lock')}</div>`,
    foot: UI.btn('Edit', { icon: 'edit', disabled: true, tip: 'Audit entries are immutable' }) + UI.btn('Delete', { icon: 'trash', disabled: true, tip: 'Audit entries cannot be deleted' }) + '<span class="sp"></span>' + UI.btn('Close', { attrs: 'data-close="drawer"', kind: 'primary' }) }); });

/* =====================================================================
   #22  PERIODIC ACCESS REVIEW (Super Admin #22 · Board Admin #4) — Go-Live
   ===================================================================== */
const rvScope = b => usersIn(b).filter(u => u.status !== 'Closed');
const rvStatus = b => { const r = DB.reviews.boards[b]; if (!r) return 'Not started'; if (r.status === 'Certified') return 'Certified'; if (DB.reviews.due < DB.TODAY) return 'Overdue'; return Object.keys(r.decisions).length ? 'In progress' : r.status; };
const rvProgress = b => { const r = DB.reviews.boards[b], us = rvScope(b); if (r.status === 'Certified') return 100; return us.length ? Math.round(us.filter(u => r.decisions[u.id]).length / us.length * 100) : 0; };
const reviewPage = ([b]) => {
  const bs = BS(); if (bs) b = bs;
  if (b) return reviewPack(b);
  const rv = DB.reviews, left = DB.days(DB.TODAY, rv.due), pend = DB.boards.filter(x => rvStatus(x.id) !== 'Certified');
  return UI.ph({ eyebrow: UI.golive(), title: 'Access Review', sub: 'Six-monthly review of users, roles and data-access rules for each Board. Reviewers decide keep / modify / revoke per user; submission applies revocations and records the certification.', actions: UI.btn('Download access report', { act: 'sa.accRep', icon: 'download' }) + UI.btn('Send reminders', { act: 'sa.rvRemind', icon: 'send', disabled: !pend.length }) })
    + `<div class="kpis k4">${UI.kpi({ label: 'Review cycle', value: esc(rv.cycle.split(' ')[0]), sub: esc(rv.cycle) + ' · opened ' + App.fd(rv.opened), icon: 'calendar', tone: 'info' })}${UI.kpi({ label: 'Due date', value: App.fd(rv.due), sub: left >= 0 ? left + ' days left' : 'overdue', icon: 'clock', tone: left < 0 ? 'bad' : left <= 15 ? 'warn' : 'ok' })}${UI.kpi({ label: 'Boards certified', value: `${DB.boards.length - pend.length} of ${DB.boards.length}`, icon: 'checkc', tone: 'ok' })}${UI.kpi({ label: 'Users in review', value: App.num(DB.boards.reduce((s, x) => s + rvScope(x.id).length, 0)), icon: 'users', tone: 'info' })}</div>`
    + UI.card({ title: 'Progress by Board', icon: 'checkc', flush: true, body: UI.table({ rows: DB.boards, rowGo: x => H('review/' + x.id), cols: [
      { l: 'Board', r: x => UI.board(x.id) }, { l: 'Reviewer', r: x => esc(userName(rv.boards[x.id].reviewer)) },
      { l: 'Users', al: 'r', r: x => rvScope(x.id).length }, { l: 'Progress', w: '26%', r: x => `<span class="row">${UI.prog(rvProgress(x.id), rvProgress(x.id) === 100 ? 'ok' : 'warn')}<b>${rvProgress(x.id)}%</b></span>` },
      { l: 'Status', r: x => stChip(rvStatus(x.id)) }, { l: 'Certification', r: x => rv.boards[x.id].cert ? `<b>${esc(rv.boards[x.id].cert.by)}</b><small>${App.fdt(rv.boards[x.id].cert.t)}</small>` : '<span class="faint">—</span>' }] }) })
    + `<div class="stack-8 mt">${rv.reminders.map(r => UI.sys(esc(r.text), r.t)).join('')}${UI.sys(`Automatic reminders: 7 days before the due date (${App.fd(DB.add(rv.due, -7))}) and daily once a Board is overdue`)}</div>`;
};
const reviewPack = b => {
  const rv = DB.reviews, r = rv.boards[b], us = rvScope(b), done = r.status === 'Certified', bs = BS();
  const n = us.filter(u => r.decisions[u.id]).length, revN = us.filter(u => (r.decisions[u.id] || {}).d === 'revoke').length;
  return UI.ph({ back: bs ? '' : H('review'), eyebrow: UI.golive() + ' &nbsp;' + UI.board(b) + ' ' + stChip(rvStatus(b)), title: `${b} access review · ${esc(rv.cycle)}`, sub: `Reviewer ${esc(userName(r.reviewer))} · due ${App.fd(rv.due)} · review pack: users, roles, data-access rules, last login`,
      actions: done ? '' : UI.btn(`Submit & certify (${n}/${us.length})`, { act: 'sa.rvSubmit', data: { b }, kind: 'primary', icon: 'checkc', disabled: n < us.length, tip: n < us.length ? 'Decide on every user first' : '' }) })
    + (done ? `<div class="mb">${UI.callout('ok', `Certified by ${esc(r.cert.by)} on ${App.fdt(r.cert.t)}`, r.cert.text || 'Review complete for this cycle.')}</div>` : `<div class="row mb">${UI.prog(us.length ? n / us.length * 100 : 0, 'ok')}<span class="sa-note" style="white-space:nowrap">${n} of ${us.length} decided · ${revN} to revoke</span></div>`)
    + UI.card({ flush: true, body: UI.table({ cls: 'dense sa-wrap-tbl', rows: us, rowCls: u => (r.decisions[u.id] || {}).d === 'revoke' ? 'row-bad' : '', cols: [
      { l: 'User', r: u => `<b>${esc(u.name)}</b><small>${esc(u.title || u.org)}</small>` },
      { l: 'Roles', r: u => rolesOf(u).map(x => `<div>${esc(roleName(x))}</div>`).join('') || '<span class="faint">None</span>' },
      { l: 'Data-access rule', w: '26%', r: u => `<span class="sa-note" style="color:var(--ink-2)">${esc(ruleTxt(DB.effRule(u)))}</span>` },
      { l: 'Last login', r: u => `${u.lastLogin ? App.fd(u.lastLogin) : 'Never'}${!u.lastLogin || DB.days(u.lastLogin) > 90 ? '<small style="color:var(--amber-ink);font-weight:600">Inactive > 90 days</small>' : ''}` },
      { l: 'Decision', r: u => { const d = (r.decisions[u.id] || {}).d; return done ? (d ? UI.chip({ keep: 'Kept', modify: 'Modify', revoke: 'Revoked' }[d]) : '—') : `<span class="sa-fs">${[['keep', 'Keep', 'show'], ['modify', 'Modify', 'mask'], ['revoke', 'Revoke', 'hide']].map(([k, l, c]) => `<button class="${c} ${d === k ? 'on' : ''}" data-act="sa.rvDec" data-b="${b}" data-u="${u.id}" data-d="${k}">${l}</button>`).join('')}</span>`; } },
      { l: 'Comments', w: '18%', r: u => done ? esc((r.decisions[u.id] || {}).c || '') : `<input class="sa-in" data-sa-pick="rvCom" data-b="${b}" data-u="${u.id}" value="${esc((r.decisions[u.id] || {}).c || '')}" placeholder="Optional">` }] }) })
    + `<div class="mt">${UI.callout('info', 'On submission', 'Revoked users lose their roles and rules at once and their sessions end; "Modify" users are flagged for a rule change; the certification is recorded with the reviewer\'s name and date.')}</div>`;
};
App.act('sa.rvDec', el => { const r = DB.reviews.boards[el.dataset.b]; r.decisions[el.dataset.u] = Object.assign({}, r.decisions[el.dataset.u], { d: el.dataset.d }); if (r.status === 'Not started') r.status = 'In progress'; App.render(); });
PICK.rvCom = (v, el) => { const r = DB.reviews.boards[el.dataset.b]; r.decisions[el.dataset.u] = Object.assign({}, r.decisions[el.dataset.u], { c: v }); };
App.act('sa.rvSubmit', el => { const b = el.dataset.b, r = DB.reviews.boards[b], us = rvScope(b), rev = us.filter(u => (r.decisions[u.id] || {}).d === 'revoke'), mod = us.filter(u => (r.decisions[u.id] || {}).d === 'modify');
  App.confirm({ title: `Submit ${b} access review?`, text: `${us.length - rev.length - mod.length} kept · ${mod.length} to modify · <b>${rev.length} revoked</b>. Revocations apply immediately and the certification is recorded in your name.`, ok: 'Submit & certify', onOk: () => {
    rev.forEach(u => { const before = rolesOf(u).map(roleName).join(', ') + ' · ' + ruleTxt(DB.effRule(u)); const n = endSessions(u); u.roles = []; u.pendingRoles = []; u.rule = null; u.status = 'Suspended'; u.suspendReason = 'Access revoked in the ' + DB.reviews.cycle + ' access review'; u.suspendedOn = App.nowISO();
      App.audit({ module: 'Access review', action: 'Revoked access (review decision)', ref: u.name, old: before, new: 'No roles · no rule · Suspended', board: b }); if (n) App.sysAudit({ module: 'Sessions', action: `Ended ${n} open session(s)`, ref: u.name, board: b }); });
    mod.forEach(u => { u.reviewFlag = 'Modify access (' + DB.reviews.cycle + ' review)'; });
    DB.bump(); r.status = 'Certified'; r.cert = { by: App.user().name, t: App.nowISO(), text: `${us.length} users reviewed · ${rev.length} revoked · ${mod.length} flagged to modify` };
    App.audit({ module: 'Access review', action: `Certified ${b} access review (${DB.reviews.cycle})`, ref: b + ' review pack', old: 'In progress', new: r.cert.text, board: b });
    App.toast(`${b} review certified`, 'ok', `${rev.length} revocation${rev.length === 1 ? '' : 's'} applied`); App.render(); } }); });
App.act('sa.rvRemind', () => { const pend = DB.boards.filter(x => rvStatus(x.id) !== 'Certified').map(x => x.id);
  DB.reviews.reminders.unshift({ t: App.nowISO(), text: `Reminder sent to reviewers of ${pend.join(', ')} (due ${App.fd(DB.reviews.due)})` });
  App.notify({ users: pend.map(b => DB.reviews.boards[b].reviewer), title: 'Access review due ' + App.fd(DB.reviews.due), text: DB.reviews.cycle + ' · your Board\'s review is not yet certified', tone: 'warn', go: '#/ba/review' });
  App.sysAudit({ module: 'Access review', action: 'Sent review reminders', ref: pend.join(', ') }); App.toast('Reminders sent', 'ok', pend.length + ' reviewers'); App.render(); });

/* =====================================================================
   #23  ADOPTION METRICS (Go-Live) — deterministic sample numbers
   ===================================================================== */
const GO_LIVE = '2026-06-01';
const weeksSince = d => { const out = []; for (let x = d; x <= DB.TODAY; x = DB.add(x, 7)) out.push(x); return out; };
const adoptionPage = () => {
  const bsel = App.get('sa.ad.b', 'NABL'), active = usersIn(null).filter(u => u.status === 'Active');
  const weeks = weeksSince(GO_LIVE), last12 = weeks.slice(-12);
  const bUsers = b => active.filter(u => b === 'QCI' ? !u.board : u.board === b).length;
  const ramp = (w) => Math.min(1, 0.35 + DB.days(GO_LIVE, w) / 120);
  const logins = (b, w) => !bUsers(b) ? 0 : Math.round((bUsers(b) * 6 + 8) * ramp(w) * (0.85 + (hash(b + w) % 30) / 100) * (DB.boards.find(x => x.id === b && x.pilot) ? 1.3 : 1));
  const views = (b, w) => Math.round(logins(b, w) * (2.2 + (hash(w + b) % 9) / 10));
  const grps = DB.boards.map(b => b.id).concat('QCI');
  const tot = w => grps.reduce((s, b) => s + logins(b, w), 0), totV = w => grps.reduce((s, b) => s + views(b, w), 0);
  const dash = DB.dashboards.filter(d => d.status === 'Published').map(d => ({ l: d.name, v: Math.round((audienceUsers(d).length * 9 + 12) * (0.7 + (hash(d.id) % 60) / 100)) })).sort((a, b) => b.v - a.v);
  const roleRows = DB.roles.map(r => ({ r, n: active.filter(u => u.roles.includes(r.id)).length })).filter(x => x.n);
  const exportsN = b => DB.audit.filter(e => e.module === 'Export' && (b === 'QCI' ? true : inBoard(e, b))).length + (hash(b + 'x') % 40) + 12;
  const sched = b => DB.reports.filter(r => r.schedule && (r.filters.board === b || (b === 'QCI' && !r.filters.board))).length + (hash(b + 's') % 6);
  const bw = weeksSince(GO_LIVE);
  return UI.ph({ eyebrow: UI.golive(), title: 'Adoption Metrics', sub: `How each Board and division is using DQI since Go-Live (${App.fd(GO_LIVE)}). Sample figures for the prototype.` })
    + `<div class="kpis k4">${UI.kpi({ label: 'Active users', value: App.num(active.length), sub: `${DB.boards.filter(b => bUsers(b.id)).length} Boards / divisions + QCI`, icon: 'users', tone: 'ok' })}${UI.kpi({ label: 'Logins · this week', value: App.num(tot(last12[11])), delta: (tot(last12[11]) >= tot(last12[10]) ? '+' : '−') + Math.abs(Math.round((tot(last12[11]) / tot(last12[10]) - 1) * 100)) + '%', icon: 'user', tone: 'info' })}${UI.kpi({ label: 'Dashboard views · this week', value: App.num(totV(last12[11])), icon: 'eye', tone: 'info' })}${UI.kpi({ label: 'Reports scheduled · exported (30 d)', value: grps.reduce((s, b) => s + sched(b), 0) + ' · ' + grps.reduce((s, b) => s + exportsN(b), 0), icon: 'filetext', tone: 'info' })}</div>`
    + `<div class="grid g2">${UI.card({ title: 'Logins per week', icon: 'user', sub: 'All Boards · last 12 weeks', body: Chart.line({ data: last12.map(w => ({ l: App.fds(w), v: tot(w) })), h: 200 }) })}${UI.card({ title: 'Dashboard views per week', icon: 'eye', sub: 'All Boards · last 12 weeks', body: Chart.bars({ data: last12.map(w => ({ l: App.fds(w), v: totV(w) })), h: 200 }) })}</div>`
    + `<div class="mt">${UI.card({ title: 'By Board / division', icon: 'building', flush: true, body: UI.table({ cls: 'dense', rows: grps, rowAct: b => ({ act: 'sa.adPick', data: { b } }), rowCls: b => b === bsel ? 'row-frozen' : '', cols: [
        { l: 'Board', r: b => b === 'QCI' ? '<b>QCI central</b>' : UI.board(b) }, { l: 'Active users', al: 'r', r: b => bUsers(b) }, { l: 'Logins / week', al: 'r', r: b => App.num(logins(b, last12[11])) }, { l: 'Views / week', al: 'r', r: b => App.num(views(b, last12[11])) },
        { l: 'Reports scheduled', al: 'r', r: b => sched(b) }, { l: 'Exports (30 d)', al: 'r', r: b => exportsN(b) }, { l: 'Trend', r: b => Chart.spark(last12.map(w => logins(b, w)), { w: 90, h: 24, color: b === 'QCI' ? '#1F4E9C' : DB.BOARD_COLORS[b] }) }] }) })}
      </div>`
    + `<div class="grid g3 mt">${UI.card({ title: 'Active users by role', icon: 'key', body: Chart.hbars({ data: roleRows.map(x => ({ l: x.r.name, v: x.n })) }) })}${UI.card({ title: 'Most used dashboards', icon: 'grid', sub: 'Views in the last 30 days', body: Chart.hbars({ data: dash.slice(0, Math.ceil(dash.length / 2)) }) })}${UI.card({ title: 'Least used dashboards', icon: 'grid', sub: 'Candidates for review or retirement', body: Chart.hbars({ data: dash.slice(Math.ceil(dash.length / 2)).reverse(), color: '#D98E04', max: dash[0] ? dash[0].v : 1 }) })}</div>`
    + UI.card({ cls: 'mt', title: `Adoption trend since Go-Live · ${bsel === 'QCI' ? 'QCI central' : bsel}`, icon: 'chart', sub: 'Weekly logins · select a Board in the table above', actions: UI.select('sa.ad.b', grps.map(b => [b, b === 'QCI' ? 'QCI central' : b]), { def: 'NABL' }), body: Chart.line({ data: bw.map(w => ({ l: App.fds(w), v: logins(bsel, w) })), h: 220, color: bsel === 'QCI' ? '#1F4E9C' : DB.BOARD_COLORS[bsel] }) + `<div class="row wrap mt-8">${UI.mini('Active users', bUsers(bsel))}${UI.mini('Logins since Go-Live', App.num(bw.reduce((s, w) => s + logins(bsel, w), 0)))}${UI.mini('Dashboard views since Go-Live', App.num(bw.reduce((s, w) => s + views(bsel, w), 0)))}${UI.mini('Weeks live', bw.length)}</div>` });
};
App.act('sa.adPick', el => App.set('sa.ad.b', el.dataset.b));

/* =====================================================================
   PoC features list additions (Modules 2, 3, 4, 5, 6, 10)
   ===================================================================== */
/* ---------- transitions carry {action, approval, approverRole} (PoC 13.0 "Define transitions and approvals") ---------- */
const defAction = (s, t) => { if (t[1] === '@applicant') return 'Return to applicant'; const fi = s.stages.findIndex(x => x.id === t[0]), ti = s.stages.findIndex(x => x.id === t[1]), to = s.stages[ti] || { name: t[1] };
  if (ti < fi) return 'Send back to ' + to.name; if (to.common === 'Certificate') return 'Issue certificate'; if (to.common === 'Assessment') return 'Send for ' + to.name.replace(/^([A-Z])(?![A-Z])/, c => c.toLowerCase()).replace(/^./, c => c.toUpperCase());
  if (to.common === 'Decision') return 'Send to ' + to.name; return 'Move to ' + to.name; };
const tm = (s, t) => { if (!t[2] || typeof t[2] !== 'object') { const to = s.stages.find(x => x.id === t[1]) || {}, two = t[2] === 'Two-level' || (!t[2] && to.approval === 'Two-level'); t[2] = { action: defAction(s, t), approval: two ? 'Yes' : 'No', approverRole: two ? 'Supervisor' : '', auto: true }; }
  else if (t[2].auto) t[2].action = defAction(s, t); /* default button names follow stage renames until the administrator types their own */ return t[2]; };
DB.structures.forEach(s => (s.transitions || []).forEach(t => tm(s, t)));

/* ---------- widget formula (ratio of two KPIs), drill-down toggle, layout columns — honoured everywhere Dash renders ---------- */
const FX_OPS = [['/', '÷'], ['*', '×'], ['+', '+'], ['-', '−']];
const kn = id => (DB.kpi(id) || {}).name || id;
const fxName = fx => `${kn(fx.a)} ${(FX_OPS.find(o => o[0] === fx.op) || ['', '÷'])[1]} ${kn(fx.b)}${fx.pct ? ' × 100' : ''}`;
const fxCalc = (fx, a, b) => { if (a == null || b == null) return null; let v = fx.op === '/' ? (b ? a / b : null) : fx.op === '*' ? a * b : fx.op === '+' ? a + b : a - b; return v != null && fx.pct ? v * 100 : v; };
const fxFmt = (fx, v) => v == null ? '—' : fx.pct ? App.pct(v) : Math.abs(v) < 10 ? (+v).toFixed(2) : App.num(Math.round(v));
const fxPanel = w => `<div><div class="sec-t">Formula <small class="faint" style="text-transform:none;letter-spacing:0;font-weight:500">· simple calculation from two KPIs</small></div><div class="stack-8">
  ${sel('wp', { k: 'fx' }, w.formula ? '1' : '', [['', 'Off · use one KPI'], ['1', 'On · KPI A (op) KPI B']])}
  ${w.formula ? `${fld('KPI A', sel('wp', { k: 'fx.a' }, w.formula.a, DB.kpis.map(k => [k.id, k.name])))}${fld('Operator', sel('wp', { k: 'fx.op' }, w.formula.op, FX_OPS))}${fld('KPI B', sel('wp', { k: 'fx.b' }, w.formula.b, DB.kpis.map(k => [k.id, k.name])))}
    ${fld('Show as', sel('wp', { k: 'fx.pct' }, w.formula.pct ? '1' : '', [['1', 'Percentage (× 100)'], ['', 'Plain number']]))}<div class="sa-note" style="padding:8px 10px;border-radius:9px;background:var(--sunk)">= ${esc(fxName(w.formula))}</div>${BS() ? `<span class="sa-note">To reuse this formula on other dashboards, ask the QCI Super Administrator to add it to the central KPI library.</span>` : UI.btn('Save as KPI in library', { act: 'sa.fxToKpi', sm: true, kind: 'soft', icon: 'plus' })}` : ''}</div></div>
  ${fld('Drill-down allowed', sel('wp', { k: 'drill' }, w.drill === false ? 'no' : 'yes', [['yes', 'Yes · viewers can click through'], ['no', 'No · view only']]))}`;
const _dw = Dash.widget;
Dash.widget = (w, o = {}) => {
  let h;
  if (w.formula && w.formula.a && w.formula.b) {
    const sc = o.sc || App.scope(), f2 = Object.assign({}, o.f || {}), fx = w.formula; Object.entries(w.filters || {}).forEach(([k, v]) => { if (v) f2[k] = v; });
    const hid = Dash.hidden(fx.a, sc) || Dash.hidden(fx.b, sc), title = w.title || fxName(fx);
    if (w.type === 'kpi' || !w.by || NOBY.includes(w.type)) h = `<div class="w w-kpi">${UI.kpi({ label: esc(title), value: hid ? UI.restricted() : fxFmt(fx, fxCalc(fx, Dash.value(fx.a, sc, f2), Dash.value(fx.b, sc, f2))), icon: 'percent', tone: 'info', sub: `<span ${tip('Formula\n' + fxName(fx))}>Formula · ${fx.op === '/' ? 'ratio' : 'calculated'}${fx.pct ? ' (%)' : ''}</span>` })}</div>`;
    else { const ga = Dash.group(fx.a, sc, f2, w.by), gb = Dash.group(fx.b, sc, f2, w.by);
      const data = ga.map(x => { const y = gb.find(z => z.k === x.k); return { l: x.l, v: fxCalc(fx, x.v, y ? y.v : 0) }; }).filter(x => x.v != null && isFinite(x.v));
      const body = hid ? UI.restricted() : !data.length ? UI.empty('chart', 'No data in your access for this widget', '') : w.type === 'table' ? UI.table({ cols: [{ l: (DB.BREAKDOWNS.find(b => b[0] === w.by) || [])[1], k: 'l' }, { l: 'Value', al: 'r', r: x => `<b class="num">${fxFmt(fx, x.v)}</b>` }], rows: data.slice(0, 10) })
        : w.type === 'line' ? Chart.line({ data: data.map(x => ({ l: x.l, v: x.v, tip: x.l + '\n' + fxFmt(fx, x.v) })), h: 220 }) : Chart.bars({ data: data.slice(0, 12).map(x => ({ l: x.l.length > 12 ? x.l.slice(0, 11) + '…' : x.l, v: x.v, tip: x.l + '\n' + fxFmt(fx, x.v) })), h: 220, fmt: v => fxFmt(fx, v) });
      h = `<section class="w card"><div class="card-h"><div><h2>${esc(title)}</h2><p>Formula · ${esc(fxName(fx))} · by ${esc(((DB.BREAKDOWNS.find(b => b[0] === w.by) || [])[1] || '').toLowerCase())}</p></div></div><div class="card-b">${body}</div></section>`; }
  } else h = _dw(w, o);
  if (w.drill === false) h = h.replace(/\sdata-(act|go)="[^"]*"/g, '').replace(/class="kpi click/g, 'class="kpi').replace('<h2>', `<h2 ${tip('Drill-down not allowed on this widget')}>`);
  return h;
};
const _dp = Dash.page;
Dash.page = (pg, o = {}) => { let h = _dp(pg, o); const d = DB.dashboards.find(x => x.pages.includes(pg) || (x.draft && x.draft.pages.includes(pg))); const c = d ? +((d.draft && d.draft.pages.includes(pg) ? d.draft : d).cols) : 0;
  if (c && c !== 4) h = h.replace('<div class="wgrid">', `<div class="wgrid" style="grid-template-columns:repeat(${c},minmax(0,1fr))">`).replace(/wcell s(\d)/g, (m, n) => 'wcell s' + Math.min(c, +n)); return h; };

/* ---------- roles: search, status, deactivate / reactivate (PoC 7.0 Role List) ---------- */
const rFilt = () => { const q = App.get('sa.r.q', '').toLowerCase(), st = App.get('sa.r.st', 'all'); return DB.roles.filter(r => (st === 'all' || (st === 'inactive') === !!r.inactive) && (!q || (r.name + ' ' + r.desc).toLowerCase().includes(q))); };
App.act('sa.rAct', el => { const r = DB.role(el.dataset.id), n = holders(r.id).length;
  if (r.inactive) { const b = r.inactive; r.perms = b.perms; r.rule = b.rule; delete r.inactive; DB.bump(); App.audit({ module: 'Roles', action: 'Reactivated role', ref: r.name, old: 'Inactive', new: 'Active' }); App.toast('Role reactivated', 'ok', `Permissions and data access restored for ${n} users`); RF.id = null; App.render(); return; }
  App.confirm({ title: `Deactivate "${esc(r.name)}"?`, text: `Its permissions and data access are switched off at once for the <b>${n} user${n === 1 ? '' : 's'}</b> holding it, and it can no longer be assigned. You can reactivate it later.`, ok: 'Deactivate role', tone: 'danger', onOk: () => {
    r.inactive = { perms: r.perms, rule: r.rule, t: App.nowISO(), by: App.user().name }; r.perms = Object.fromEntries(DB.PERMS.map(([k]) => [k, false])); r.rule = { boards: [], schemes: '*', states: '*', sectors: '*', fields: DB.ALLF('hide') }; DB.bump();
    App.audit({ module: 'Roles', action: 'Deactivated role', ref: r.name, old: 'Active', new: `Inactive · applied to ${n} users` }); App.sysAudit({ module: 'Access enforcement', action: `Removed permissions of "${r.name}" from ${n} users`, ref: r.name });
    RF.id = null; App.toast('Role deactivated', 'ok', `Applied immediately to ${n} users`); App.render(); } }); });

/* ---------- access review report (PoC 10.0) ---------- */
App.act('sa.accRep', () => { const bs = BS(); App.ui['sa.ar.b'] = bs || ''; App.ui['sa.ar.r'] = ''; App.ui['sa.ar.f'] = 'Excel';
  App.modal({ size: 'sm', title: 'Download access report', sub: 'Users, roles and data-access rules · for the periodic access review', body: `<div class="stack-14">
    ${UI.field({ l: 'Board', k: 'sa.ar.b', opts: bs ? [[bs, bs]] : [['', 'All Boards']].concat(DB.boards.map(b => [b.id, b.id])), lock: bs ? 'Your Board' : false })}
    ${UI.field({ l: 'Role', k: 'sa.ar.r', opts: [['', 'All roles']].concat(DB.roles.filter(r => !bs || BOARD_ROLES.includes(r.id)).map(r => [r.id, r.name])) })}
    ${UI.field({ l: 'Format', k: 'sa.ar.f', opts: [['Excel', 'Excel (.xlsx compatible CSV)'], ['PDF', 'PDF (print layout)']] })}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Download', { act: 'sa.accRepOk', kind: 'primary', icon: 'download' }) }); });
App.act('sa.accRepOk', () => { const b = App.get('sa.ar.b', ''), r = App.get('sa.ar.r', ''), f = App.get('sa.ar.f', 'Excel');
  const rows = usersIn(BS()).filter(u => (!b || u.board === b || (DB.effRule(u) && DB.effRule(u).boards !== '*' && DB.effRule(u).boards.includes(b))) && (!r || rolesOf(u).includes(r)));
  App.closeModal();
  App.download(`DQI_access_review_${b || 'all'}${r ? '_' + r : ''}`, rows, [{ k: 'name', l: 'Name' }, { k: 'email', l: 'Official email' }, { k: 'org', l: 'Organisation' }, { l: 'Board', v: u => u.board || 'Central' }, { l: 'Roles', v: u => rolesOf(u).map(roleName).join('; ') },
    { k: 'status', l: 'Status' }, { l: 'Data-access rule', v: u => ruleTxt(DB.effRule(u)) }, { l: 'Valid to', v: u => u.to || '' }, { l: 'Last login', v: u => u.lastLogin || 'Never' }], { what: `access review report${b ? ' · ' + b : ''}${r ? ' · ' + roleName(r) : ''}`, fmt: f }); });

/* ---------- Masters (PoC 5.0): Boards, Schemes, Locations, Sectors, Common reporting stages ---------- */
const BF = { id: null };
const boardStatus = b => b.status || 'Active';
/* scheme targets (FY 2026-27): read by Target vs achievement (National Overview) and the Division & Scheme dashboard */
const targetsTab = () => {
  const T0 = DB.schemeTargets || {}, log = DB.targetLog || [];
  return `<div class="row mb"><span class="sa-note">FY 2026-27 certification targets per scheme · a change applies at once to every dashboard and is kept as a revision</span></div>`
    + UI.card({ flush: true, body: UI.table({ rows: DB.schemes.filter(x => T0[x.id]), cols: [
      { l: 'Scheme', r: x => `${UI.board(x.board, { sm: true })} <b>${esc(x.name)}</b><small class="mono">${esc(x.id)}</small>` },
      { l: 'FY target (certifications)', r: x => `<input class="sa-in" type="number" min="1" style="width:110px" data-sa-pick="tgt" data-id="${x.id}" value="${T0[x.id]}">` },
      { l: 'Last revision', r: x => { const r = log.filter(l => l.scheme === x.id)[0]; return r ? `${App.num(r.old)} → ${App.num(r.new)}<small>${esc(r.by)} · ${App.fdt(r.t)}${r.why ? ' · ' + esc(r.why) : ''}</small>` : '<span class="faint">Original target</span>'; } }] }) });
};
PICK.tgt = (v, el) => { const id = el.dataset.id, nv = Math.round(+v), old = DB.schemeTargets[id]; if (!nv || nv < 1) { App.toast('Enter a target of 1 or more', 'bad'); App.render(); return; } if (nv === old) return;
  DB.schemeTargets[id] = nv; (DB.targetLog = DB.targetLog || []).unshift({ scheme: id, old, new: nv, t: App.nowISO(), by: App.user().name, why: '' }); DB.bump();
  App.audit({ module: 'Masters', action: 'Changed scheme target', ref: id, old: String(old), new: String(nv) }); App.toast('Target saved', 'ok', `${id}: ${old} → ${nv} · dashboards updated`); App.render(); };
const mastersPage = () => {
  const tab = App.get('sa.ms.tab', 'boards');
  const head = UI.ph({ title: 'Masters', sub: 'Boards, schemes, locations, sectors and the common reporting stages used across DQI. Saved values are available at once in schemes, access rules, filters, dashboards and tracking structures.' })
    + UI.tabs('sa.ms.tab', [['boards', 'Boards', DB.boards.length], ['schemes', 'Schemes', DB.schemes.length], ['locations', 'Locations (LGD)', DB.states.length], ['sectors', 'Sectors (NIC)', DB.sectors.length], ['std', 'Standards'], ['common', 'Common reporting stages', DB.COMMON.length], ['targets', 'Scheme targets'], ['map', 'Code-list mapping']], 'boards');
  if (tab === 'targets') return head + targetsTab();
  if ((tab === 'std' || tab === 'map') && App.refMasterTab) return head + App.refMasterTab(tab);
  if (tab === 'schemes') return head + schemesPage(true);
  if (tab === 'boards') return head + `<div class="row mb" style="justify-content:flex-end">${UI.btn('New Board / division', { act: 'sa.bNew', kind: 'primary', icon: 'plus' })}</div>` + UI.card({ flush: true, body: UI.table({ rows: DB.boards, rowAct: b => ({ act: 'sa.bEdit', data: { id: b.id } }), cols: [
      { l: 'Code', r: b => UI.board(b.id) }, { l: 'Board name', w: '30%', r: b => `<b>${esc(b.full)}</b><small>${esc(b.kind)}</small>` }, { l: 'Description', r: b => `<span class="muted">${esc(b.desc || b.portal || '')}</span>` },
      { l: 'Schemes', al: 'r', r: b => DB.boardSchemes(b.id).length }, { l: 'Tracking structure', r: b => DB.structure(b.id) ? 'v' + DB.structure(b.id).version : '<span class="faint">—</span>' },
      { l: 'Status', r: b => stChip(boardStatus(b), boardStatus(b) === 'Active' ? 'ok' : 'neutral') }] }) }) + (DB.boards.some(b => b.lastSaved) ? `<div class="stack-8 mt">${DB.boards.filter(b => b.lastSaved).map(b => UI.sys(b.lastSaved.text, b.lastSaved.t)).join('')}</div>` : '');
  if (tab === 'locations') return head + `<div class="row mb" style="justify-content:space-between"><span class="sa-note">${DB.states.length} States · ${DB.states.reduce((s, x) => s + x.d.length, 0)} districts · LGD codes · used by maps, filters and access rules</span>${UI.btn('Upload LGD Excel', { act: 'sa.muOpen', data: { k: 'lgd' }, kind: 'primary', icon: 'upload' })}</div>`
      + UI.card({ flush: true, body: UI.table({ cls: 'dense sa-wrap-tbl', rows: DB.states.slice().sort((a, b) => a.name.localeCompare(b.name)), cols: [{ l: 'State', r: s => `<b>${esc(s.name)}</b>` }, { l: 'LGD code', r: s => `<span class="mono">${s.code}</span>` }, { l: 'Districts', al: 'r', r: s => s.d.length },
        { l: 'District names & LGD codes', w: '60%', r: s => `<span class="sa-note" style="color:var(--ink-2)">${s.d.map(d => `${esc(d.name)} <span class="mono faint">${d.code}</span>`).join(' · ')}</span>` }] }) }) + masterLog('lgd');
  if (tab === 'sectors') return head + `<div class="row mb" style="justify-content:space-between"><span class="sa-note">Used by filters and access rules (d)</span>${UI.btn('Upload sector Excel', { act: 'sa.muOpen', data: { k: 'nic' }, kind: 'primary', icon: 'upload' })}</div>`
      + UI.card({ flush: true, body: UI.table({ rows: DB.sectors, cols: [{ l: 'NIC code', r: s => `<span class="mono">${esc(s.nic)}</span>` }, { l: 'Sector name', r: s => `<b>${esc(s.name)}</b>` }, { l: 'Key', r: s => `<span class="mono faint">${esc(s.code)}</span>` }, { l: 'Entities', al: 'r', r: s => App.num(DB.entities.filter(e => e.sector === s.code && e.status !== 'Merged').length) }] }) }) + masterLog('nic');
  const maps = c => DB.structures.filter(s => s.status === 'Published').map(s => ({ b: s.board, st: s.stages.filter(x => x.common === c) })).filter(x => x.st.length);
  return head + UI.callout('info', 'One common view across all Boards (A-11)', 'Each Board stage maps to exactly one common stage (set in Tracking Structures). Renaming a common stage updates every mapping and QCI-wide dashboard at once.') + '<div class="mt"></div>'
    + UI.card({ flush: true, body: UI.table({ rows: DB.COMMON.map((c, i) => ({ c, i })), cols: [{ l: 'Order', r: x => `<span class="sa-nw"><b>${x.i + 1}</b> <button class="sa-ib" data-act="sa.cmMove" data-i="${x.i}" data-dir="-1" ${x.i === 0 ? 'disabled' : ''}>${UI.i('cu')}</button><button class="sa-ib" data-act="sa.cmMove" data-i="${x.i}" data-dir="1" ${x.i === DB.COMMON.length - 1 ? 'disabled' : ''}>${UI.i('cd')}</button></span>` },
      { l: 'Common stage name', r: x => `<input class="sa-in" style="min-width:200px" data-sa-pick="cmName" data-i="${x.i}" value="${esc(x.c)}">` }, { l: 'Shown as', r: x => UI.stage(x.c) },
      { l: 'Board stages mapped to it', w: '50%', r: x => maps(x.c).map(m => `<div class="row" style="gap:6px;margin:2px 0">${UI.board(m.b, { sm: true })}<span class="sa-note" style="color:var(--ink-2)">${m.st.map(s => esc(s.name)).join(' · ')}</span></div>`).join('') || '<span class="faint">No Board stage yet</span>' }] }) })
    + (DB.commonSaved ? `<div class="mt">${UI.sys(DB.commonSaved.text, DB.commonSaved.t)}</div>` : '');
};
PICK.cmName = (v, el) => { const i = +el.dataset.i, old = DB.COMMON[i], nv = v.trim(); if (!nv || nv === old) return; if (DB.COMMON.includes(nv)) { App.toast('That name is already used', 'bad'); App.render(); return; }
  DB.COMMON[i] = nv; let n = 0; DB.structures.forEach(s => s.stages.forEach(x => { if (x.common === old) { x.common = nv; n++; } })); Object.values(TS.drafts).forEach(s => s.stages.forEach(x => { if (x.common === old) x.common = nv; }));
  DB.apps.forEach(a => { if (a.common === old) a.common = nv; }); DB.bump();
  DB.commonSaved = { t: App.nowISO(), text: `Renamed common stage "${esc(old)}" → "${esc(nv)}" · ${n} Board stage mappings and every QCI-wide dashboard updated at once` };
  App.audit({ module: 'Masters', action: 'Renamed common reporting stage', ref: 'Common reporting stages', old, new: nv }); App.render(); };
App.act('sa.cmMove', el => { const i = +el.dataset.i, j = i + +el.dataset.dir; if (j < 0 || j >= DB.COMMON.length) return; const old = DB.COMMON.join(' › ');
  [DB.COMMON[i], DB.COMMON[j]] = [DB.COMMON[j], DB.COMMON[i]]; DB.bump(); DB.commonSaved = { t: App.nowISO(), text: 'Display order saved · QCI-wide dashboards show the common stages in this order' };
  App.audit({ module: 'Masters', action: 'Changed common stage display order', ref: 'Common reporting stages', old, new: DB.COMMON.join(' › ') }); App.render(); });
const bDrawer = b => { BF.id = b ? b.id : null; const k = (a, v) => App.ui['sa.bf.' + a] = v ?? '';
  k('code', b && b.id); k('name', b && b.full); k('kind', b ? b.kind : 'Board'); k('desc', b && (b.desc || '')); k('status', b ? boardStatus(b) : 'Active');
  App.drawer({ width: 520, title: b ? 'Edit Board · ' + b.id : 'New Board / division', sub: 'PoC 5.0 Board master', body: `<div class="form-grid">
    ${UI.field({ l: 'Board code', k: 'sa.bf.code', req: true, ph: 'e.g. NABL', lock: b ? 'Codes cannot change' : false })}${UI.field({ l: 'Type', k: 'sa.bf.kind', opts: ['Board', 'Division'] })}
    <div class="full">${UI.field({ l: 'Board name', k: 'sa.bf.name', req: true, ph: 'e.g. National Accreditation Board for …' })}</div>
    <div class="full">${UI.field({ l: 'Description', k: 'sa.bf.desc', type: 'textarea', rows: 2 })}</div>${UI.field({ l: 'Status', k: 'sa.bf.status', opts: ['Active', 'Inactive'] })}
    ${b ? '' : `<div class="full">${UI.callout('info', 'Ready to use at once', 'A new Board gets a colour, a starter tracking structure (5 stages mapped to common stages) and appears in schemes, access rules, dashboards and Data Load.')}</div>`}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="drawer"' }) + UI.btn('Save Board', { act: 'sa.bSave', kind: 'primary', icon: 'check' }) }); };
App.act('sa.bNew', () => bDrawer(null));
App.act('sa.bEdit', el => bDrawer(DB.board(el.dataset.id)));
App.act('sa.bSave', () => { const g = k => String(App.get('sa.bf.' + k, '')).trim(); if (!g('name') || (!BF.id && !g('code'))) { App.toast('Code and name are required', 'bad'); return; }
  let b = BF.id ? DB.board(BF.id) : null; const old = b ? `${b.full} · ${boardStatus(b)}` : '—';
  if (!b) { const id = g('code').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (DB.board(id)) { App.toast('Board code already exists', 'bad'); return; }
    b = { id, full: g('name'), kind: g('kind'), pilot: false, method: 'File (daily)', portal: g('name') + ' portal', noun: 'Organisation', ci: 8 }; DB.boards.push(b);
    DB.BOARD_COLORS[id] = Viz.PAL.concat(['#0E7490', '#9D174D', '#4D7C0F', '#B45309']).find(c => !Object.values(DB.BOARD_COLORS).map(x => x.toLowerCase()).includes(c.toLowerCase())) || '#8590A2';
    DB.officers[id] = ['Board officer']; const St = (sid, name, common, sla, owner) => ({ id: sid, name, common, sla, owner, approval: 'Single', statuses: ['Pending', 'In progress', 'Completed'], fields: [], docs: [] });
    const ts = { id: 'TS-' + id, board: id, schemes: [], version: 1, status: 'Published', published: DB.TODAY, by: App.user().name, stages: [St('rcv', 'Application received', 'Received', 7, 'Case officer'), St('scr', 'Scrutiny', 'Scrutiny', 15, 'Case officer'), St('asm', 'Assessment', 'Assessment', 30, 'Lead assessor'), St('dec', 'Decision', 'Decision', 15, 'Supervisor'), St('cer', 'Certificate issued', 'Certificate', 0, 'Case officer')] };
    ts.transitions = ts.stages.slice(0, -1).map((x, i) => [x.id, ts.stages[i + 1].id]); ts.transitions.forEach(t => tm(ts, t)); ts.history = [{ v: 1, status: 'Published', t: App.nowISO(), by: App.user().name, note: 'Starter structure created with the Board' }]; DB.structures.push(ts); }
  Object.assign(b, { full: g('name'), kind: g('kind'), desc: g('desc'), status: g('status') });
  b.lastSaved = { t: App.nowISO(), text: `${esc(b.id)} · ${esc(b.full)} ${b.status === 'Inactive' ? 'marked inactive' : 'saved — available in schemes, access rules, dashboards, tracking structures and Data Load'}` };
  DB.bump(); App.audit({ module: 'Masters', action: BF.id ? 'Changed Board' : 'Created Board', ref: b.id, old, new: `${b.full} · ${b.status}`, board: b.id });
  App.closeDrawer(); App.toast('Board saved', 'ok', 'Available everywhere at once'); App.render(); });
/* LGD / NIC Excel upload with validation */
DB.masterLoads = DB.masterLoads || [{ k: 'lgd', file: 'LGD_states_districts_2026-04.xlsx', t: '2026-04-02T11:00', by: 'Vikram Sethi', loaded: DB.states.reduce((s, x) => s + x.d.length, 0), failed: 0 }, { k: 'nic', file: 'NIC_2008_sectors.xlsx', t: '2026-04-02T11:20', by: 'Vikram Sethi', loaded: DB.sectors.length, failed: 0 }];
const masterLog = k => `<div class="mt">${UI.card({ title: 'Upload history', icon: 'history', flush: true, body: UI.table({ cls: 'dense', rows: DB.masterLoads.filter(x => x.k === k), cols: [{ l: 'File', r: x => `<b>${esc(x.file)}</b>` }, { l: 'Uploaded', r: x => `${App.fdt(x.t)}<small>${esc(x.by)}</small>` }, { l: 'Loaded', al: 'r', k: 'loaded' }, { l: 'Rejected', al: 'r', k: 'failed' }] }) })}</div>`;
const MU = { k: null, rows: null };
const MU_DEF = {
  lgd: { t: 'Upload LGD codes', file: 'LGD_districts_update_Nov2026.xlsx', cols: ['State LGD code', 'State name', 'District LGD code', 'District name'],
    sample: () => [['27', 'Maharashtra', '27007', 'Kolhapur'], ['27', 'Maharashtra', '27008', 'Solapur'], ['29', 'Karnataka', '29006', 'Dharwad'], ['33', 'Tamil Nadu', '33006', 'Tirunelveli'], ['27', 'Maharashtra', '27001', 'Mumbai'], ['3X', 'Unknown', '3X001', 'Test'], ['09', 'Uttar Pradesh', '', 'Prayagraj']],
    check: (c, seen) => { const e = []; if (!/^\d{2}$/.test(c[0])) e.push('State LGD code must be 2 digits'); else if (!DB.state(c[0])) e.push('State not in master'); if (!c[2]) e.push('Missing district LGD code'); else if (!/^\d{5}$/.test(c[2])) e.push('District LGD code must be 5 digits'); else if (DB.district(c[2]) && DB.district(c[2]).name !== c[3]) e.push(`Code ${c[2]} already used by ${DB.district(c[2]).name}`); if (!c[3]) e.push('Missing district name'); if (seen.has(c[2])) e.push('Duplicate in file'); seen.add(c[2]); return e; },
    apply: c => { const s = DB.state(c[0]); if (s.d.some(d => d.code === c[2])) return false; s.d.push({ code: c[2], name: c[3], lat: s.lat + ((+c[2].slice(-1) % 5) - 2) * .4, lng: s.lng + ((+c[2].slice(-2, -1) % 5) - 2) * .4, state: s.code }); return true; } },
  nic: { t: 'Upload sectors (NIC)', file: 'NIC_sectors_update_Nov2026.xlsx', cols: ['NIC code', 'Sector name'],
    sample: () => [['72', 'Scientific research & development'], ['8610', 'Hospital activities'], ['2100', 'Pharmaceuticals'], ['86', 'Healthcare'], ['', 'Agriculture'], ['ABC', 'Bad code']],
    check: (c, seen) => { const e = []; if (!c[0]) e.push('Missing NIC code'); else if (!/^\d{2,5}$/.test(c[0])) e.push('NIC code must be 2–5 digits'); if (!c[1]) e.push('Missing sector name'); if (seen.has(c[0])) e.push('Duplicate in file'); seen.add(c[0]); return e; },
    apply: c => { if (DB.sectors.some(s => s.code === c[0] || s.nic === 'NIC ' + c[0])) return false; DB.sectors.push({ code: c[0], name: c[1], nic: 'NIC ' + c[0] }); return true; } }
};
const muModal = (keep = true) => { const D = MU_DEF[MU.k], ok = MU.rows ? MU.rows.filter(r => !r.e.length).length : 0;
  App.modal({ keep, size: 'lg', title: D.t, sub: 'PoC 5.0 · loaded once through Excel; used for maps, filters and access rules', body: `<div class="stack-14">${UI.steps(['Download template', 'Upload file', 'Validation report', 'Load'], MU.done ? 4 : MU.rows ? 2 : 0)}
    ${MU.done ? UI.callout('ok', `${MU.done.n} rows loaded · ${MU.done.skip} already in the master · ${MU.done.bad} rejected`, 'Available at once in maps, filters and access rules.') : MU.rows ? UI.table({ cls: 'dense', rows: MU.rows, rowCls: r => r.e.length ? 'row-bad' : '', cols: D.cols.map((c, i) => ({ l: c, r: r => esc(r.c[i] || '—') })).concat([{ l: 'Result', r: r => r.e.length ? UI.chip('Rejected', 'bad') + r.e.map(x => `<small style="color:var(--red-ink)">${esc(x)}</small>`).join('') : UI.chip('Valid', 'ok') }]) })
      : `<div class="grid g2"><div class="sa-sec"><div class="sa-sec-h"><span class="lt">1</span><b>Download the template</b></div><p class="sa-note">${D.cols.join(' · ')}</p><div class="mt-8">${UI.btn('Excel template', { act: 'sa.muTpl', sm: true, icon: 'download' })}</div></div>
        <div class="sa-sec"><div class="sa-sec-h"><span class="lt">2</span><b>Upload the filled file</b></div><div class="sa-drop">${UI.i('upload')}<b>Drop the .xlsx file here</b>${UI.btn('Use sample file · ' + D.file, { act: 'sa.muFile', sm: true, kind: 'soft', icon: 'file' })}</div></div></div>`}</div>`,
    foot: MU.done ? UI.btn('Done', { attrs: 'data-close="modal"', kind: 'primary' }) : MU.rows ? UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn(`Load ${ok} valid rows`, { act: 'sa.muLoad', kind: 'primary', icon: 'check', disabled: !ok }) : UI.btn('Cancel', { attrs: 'data-close="modal"' }) }); };
App.act('sa.muOpen', el => { MU.k = el.dataset.k; MU.rows = null; MU.done = null; muModal(false); });
App.act('sa.muTpl', () => { dlCSV(MU.k === 'lgd' ? 'DQI_LGD_template.csv' : 'DQI_NIC_template.csv', [MU_DEF[MU.k].cols]); App.toast('Template downloaded', 'ok'); });
App.act('sa.muFile', () => { const D = MU_DEF[MU.k], seen = new Set(); MU.rows = D.sample().map(c => ({ c, e: D.check(c, seen) })); muModal(); });
App.act('sa.muLoad', () => { const D = MU_DEF[MU.k]; let n = 0, skip = 0; const good = MU.rows.filter(r => !r.e.length); good.forEach(r => { if (D.apply(r.c)) n++; else skip++; });
  const bad = MU.rows.length - good.length; MU.done = { n, skip, bad }; DB.bump();
  DB.masterLoads.unshift({ k: MU.k, file: D.file, t: App.nowISO(), by: App.user().name, loaded: n, failed: bad });
  App.audit({ module: 'Masters', action: MU.k === 'lgd' ? 'Uploaded LGD location codes' : 'Uploaded NIC sectors', ref: D.file, old: '—', new: `${n} added · ${skip} already present · ${bad} rejected` }); muModal(); App.render(); });

/* =====================================================================
   ROUTES — one implementation per screen; ba = same screen with board scope
   ===================================================================== */
const P = (role, id, def) => App.page(role, id, def);
[['sa', '#1–3'], ['ba', '#1']].forEach(([r, ref]) => { P(r, 'users', { title: r === 'ba' ? 'Board Users' : 'Users', ref, render: usersPage }); P(r, 'user', { title: 'User', ref, nav: 'users', render: userPage }); });
P('sa', 'roles', { title: 'Roles & Permissions', ref: '#4', render: rolesPage });
P('sa', 'access', { title: 'Access Rules', ref: '#5', render: accessPage }); P('ba', 'access', { title: 'Board Access Rules', ref: '#2', render: accessPage });
P('sa', 'viewas', { title: 'View As User', ref: '#6', render: viewasPage });
P('sa', 'dashboards', { title: 'Dashboards', ref: '#7–9', render: dashboardsPage }); P('ba', 'dashboards', { title: 'Board Dashboards', ref: '#3', render: dashboardsPage });
P('sa', 'dashboard', { title: 'Dashboard Builder', ref: '#7–9', nav: 'dashboards', render: dashPage }); P('ba', 'dashboard', { title: 'Dashboard Builder', ref: '#3', nav: 'dashboards', render: dashPage });
P('sa', 'kpis', { title: 'KPI Library', ref: '#10', render: kpisPage });
P('sa', 'embeds', { title: 'Embedded Views', ref: '#11', render: embedsPage });
P('sa', 'profiles', { title: 'Profile Designer', ref: '#12', render: profilesPage });
P('sa', 'tracking', { title: 'Tracking Structures', ref: '#13–15', render: p => p[0] ? trackPage(p) : trackingPage() });
P('sa', 'schemes', { title: 'Schemes & Programmes', ref: '#16', render: () => schemesPage() });
P('sa', 'delegation', { title: 'Board Delegation', ref: '#17', render: delegationPage });
P('sa', 'apiacc', { title: 'API Accounts & Keys', ref: '#18–20', render: apiaccPage });
P('sa', 'audit', { title: 'Audit Log', ref: '#21', render: auditPage }); P('ba', 'audit', { title: 'Board Audit Log', ref: '#5', render: auditPage });
P('sa', 'review', { title: 'Access Review', ref: '#22', render: reviewPage }); P('ba', 'review', { title: 'Access Review', ref: '#4', render: reviewPage });
P('sa', 'adoption', { title: 'Adoption Metrics', ref: '#23', render: adoptionPage });
P('sa', 'masters', { title: 'Masters', ref: 'PoC 5.0', render: mastersPage });
App.alias('sa', 'mrules', 'ds', 'rules'); App.alias('sa', 'mrun', 'ds', 'run'); App.alias('sa', 'mgolden', 'ds', 'golden'); App.alias('sa', 'mmatch', 'ds', 'match'); App.alias('sa', 'mpeople', 'ds', 'people');
App.badge('sa', 'users', () => usersIn(null).filter(u => u.status === 'Pending access').length);
App.badge('ba', 'users', () => usersIn(BS()).filter(u => u.status === 'Pending access').length);
App.badge('sa', 'tracking', () => Object.keys(TS.drafts).length);
App.badge('sa', 'review', () => DB.boards.filter(b => rvStatus(b.id) !== 'Certified').length);
App.badge('ba', 'review', () => rvStatus(BS()) !== 'Certified' ? 1 : 0);
/* ---------- Demo rehearsal shortcut: the finished "Certified Dairy Units" set-up (what the Super Administrator builds live) ---------- */
App.demoDairy = (opts = {}) => {
  if (DB.scheme('NBQP-CDU')) return DB.structures.find(x => x.scheme === 'NBQP-CDU');
  const by = 'Vikram Sethi', MO = 'Ministry of Fisheries, Animal Husbandry & Dairying';
  const sch = { id: 'NBQP-CDU', board: 'NBQP', name: 'Certified Dairy Units', std: 'NBQP Dairy Unit Hygiene & Quality Criteria', status: 'Active', tat: 45, ministry: MO };
  DB.schemes.push(sch);
  const M = (o, a, c, d) => ({ 'Scheme officer': o, Assessor: a, Committee: c, Director: d });
  const F = (id, label, type, req, o = {}, mode = M('capture', 'view', 'view', 'view')) => Object.assign({ id: 'cdu-' + id, label, type, req, mode }, o);
  const st = (id, name, common, sla, owner, fields, statuses) => ({ id: 'cdu-' + id, name, common, sla, owner, approval: 'Single', statuses: statuses || ['Pending', 'In progress', 'Completed'], fields, docs: [] });
  const stages = [
    st('rcv', 'Application received', 'Received', 2, 'Scheme officer', [
      F('s1', 'Unit details', 'section', false), F('name', 'Unit name', 'text', true, { bind: 'name' }), F('addr', 'Address', 'textarea', true, { bind: 'addr' }), F('state', 'State', 'state', true, { bind: 'state' }),
      F('dist', 'District', 'district', true, { bind: 'district' }), F('pin', 'PIN code', 'pin', true, { bind: 'pin' }),
      F('s2', 'Registration', 'section', false), F('pan', 'PAN', 'pan', true, { bind: 'pan' }), F('gstin', 'GSTIN', 'gstin', true, { bind: 'gstin' }),
      F('s3', 'Capacity', 'section', false), F('cap', 'Daily milk capacity', 'number', true, { unit: 'litres/day' }),
      F('s4', 'Documents', 'section', false), F('hyg', 'Hygiene certificate', 'file', true), F('photo', 'Site photos', 'file', true, { multi: true })]),
    st('doc', 'Document check', 'Scrutiny', 7, 'Scheme officer', [F('dok', 'All documents complete and legible', 'yesno', true), F('drm', 'Document check remarks', 'textarea', false)], ['Pending', 'In progress', 'Returned to applicant', 'Completed']),
    st('ins', 'Site inspection', 'Assessment', 15, 'Assessor', [F('idt', 'Inspection date', 'date', true, {}, M('view', 'capture', 'view', 'view')),
      F('ick', 'Inspection checklist', 'checklist', true, { opts: ['Milk reception and chilling area clean and covered', 'Raw milk chilled to 4 °C or below within 4 hours', 'Potable water test report available (last 6 months)', 'Staff medical fitness records maintained', 'Pest control records up to date', 'Cleaning-in-place (CIP) log maintained for all equipment'] }, M('hide', 'capture', 'view', 'view')),
      F('irp', 'Inspection report', 'file', true, {}, M('view', 'capture', 'view', 'view')), F('rec', 'Assessor recommendation', 'dropdown', true, { opts: ['Recommend certification', 'Recommend after corrective action', 'Do not recommend'] }, M('view', 'capture', 'view', 'view'))]),
    st('com', 'Committee decision', 'Decision', 10, 'Committee', [F('mdt', 'Committee meeting date', 'date', true, {}, M('view', 'hide', 'capture', 'view')), F('dec', 'Committee decision', 'dropdown', true, { opts: ['Certify', 'Certify with conditions', 'Refuse'] }, M('view', 'hide', 'capture', 'review')),
      F('min', 'Minutes of meeting', 'file', true, {}, M('view', 'hide', 'capture', 'review'))]),
    st('cer', 'Certificate issued', 'Certificate', 0, 'Scheme officer', [])];
  stages[3].approval = 'Director'; /* Committee decision: signed off by the Director before the certificate */
  const transitions = [['cdu-rcv', 'cdu-doc', { action: 'Start document check', approval: 'No', approverRole: '' }], ['cdu-doc', 'cdu-ins', { action: 'Send for site inspection', approval: 'No', approverRole: '' }],
    ['cdu-doc', '@applicant', { action: 'Return to applicant', approval: 'No', approverRole: '' }], ['cdu-ins', 'cdu-com', { action: 'Send to committee', approval: 'No', approverRole: '' }],
    ['cdu-com', 'cdu-cer', { action: 'Approve certificate', approval: 'Yes', approverRole: 'Director' }]];
  const ts = { id: 'TS-NBQP-CDU', board: 'NBQP', scheme: 'NBQP-CDU', schemes: ['NBQP-CDU'], version: 1, status: 'Published', published: DB.TODAY, by, stages, transitions,
    history: [{ v: 1, status: 'Published', t: App.nowISO(), by, name: 'Certified Dairy Units v1', note: 'First version · 5 stages · application form, inspection checklist, return to applicant, Director approval', stages: 5 }] };
  ts.lastPub = { t: App.nowISO(), text: 'Published v1 · Certified Dairy Units now takes applications in DQI · stage owners notified · QCI-wide dashboards report it on the common stages' };
  if (opts.draft) { /* rehearsal: everything built, not yet published (v1 draft over an empty v0) */
    const v0 = { id: ts.id, board: 'NBQP', scheme: 'NBQP-CDU', schemes: ['NBQP-CDU'], version: 0, status: 'Published', published: null, by, history: [],
      stages: [Object.assign({}, stages[0], { fields: [], sla: 2 }), Object.assign({}, stages[4])], transitions: [['cdu-rcv', 'cdu-cer']] };
    DB.structures.push(v0); TS.drafts['NBQP-CDU'] = { id: ts.id, board: 'NBQP', scheme: 'NBQP-CDU', schemes: ['NBQP-CDU'], version: 0, status: 'Draft', started: App.nowISO(), draftBy: by, stages, transitions };
    DB.bump(); return v0; }
  DB.structures.push(ts); sch.native = true; delete TS.drafts['NBQP-CDU']; DB.bump();
  App.audit({ module: 'Scheme master', action: 'Created scheme', ref: 'NBQP-CDU', old: '—', new: `${sch.name} · ${sch.std} · ${MO}`, board: 'NBQP' });
  App.audit({ module: 'Tracking structures', action: 'Published NBQP-CDU structure v1', ref: ts.id, old: '—', new: 'v1 · 5 stages', board: 'NBQP' });
  if (!opts.quiet) { App.toast('Certified Dairy Units set up', 'ok', 'Scheme, form, stages, roles and rules are in place · structure v1 published'); App.render(); }
  return ts;
};
App.demoDairy.done = () => !!DB.scheme('NBQP-CDU');
})();
