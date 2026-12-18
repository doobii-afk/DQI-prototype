/* QCI DQI prototype · Data Steward module — sheet "6. Data Steward - MDM & DQ" (#1–13)
 * plus the System-sheet automations that surface here: #1–4 connectors, #6 data refresh, #7 canonical model & zones,
 * #8 unique IDs never reused, #9 automatic entity matching, #20 historical migration, #21 Data Principal requests, #22 retention job.
 * UC3 hero: MQ-2026-0412 → compare → merge → golden/QE-00004521 (NABH + NABL applications) → unmerge with history kept.
 * Routes (role ds): match, match/<id>, match/<id>/merge, golden, golden/<id>, rules, people, masters, dq, feeds, rejected,
 *                   catalogue, retention, migration
 */
(() => {
const esc = App.esc;
const ME = () => (App.user() || {}).name || 'Farhan Qureshi';
/* links follow the current persona: Super Admin aliases (sa/mrules, sa/mrun, sa/mgolden) keep the user in their own persona */
const SA_ALIAS = { golden: 'mgolden', rules: 'mrules', run: 'mrun', match: 'mmatch', people: 'mpeople' };
const H = p => { if (App.state.role === 'sa') { const [h, ...r] = p.split('/'); if (SA_ALIAS[h]) return '#/sa/' + [SA_ALIAS[h]].concat(r).join('/'); } return '#/ds/' + p; };
const REF = r => App.roles.ds.sheet + ' ' + r;
const clone = o => JSON.parse(JSON.stringify(o));
const prng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const HERO = ['QE-00004521', 'QE-00009377'];
const L360 = id => `<a class="btn ghost sm" href="#/ld/entity/${encodeURIComponent(id)}" data-tip="Entity 360 · Leadership view\nDemo: opens the Leadership persona (Dr. Meenakshi Rao)">${UI.i('ext')}<span>Entity 360 · Leadership view</span></a>`;
const appL = id => App.cmRec ? App.cmRec('app', id) : esc(id);   /* quick view in the steward's own persona */
const pctS = v => v == null ? '—' : Math.round(v * 100) + '%';

/* ======================================================================
   STYLES (module-prefixed .mdm-)
   ====================================================================== */
const css = document.createElement('style');
css.textContent = `
.mdm-auto{display:flex;align-items:stretch;gap:0;border:1px solid #D5E1F3;border-radius:var(--r);background:linear-gradient(90deg,var(--brand-tt),var(--card) 70%);padding:14px 16px;margin-bottom:16px;flex-wrap:wrap;row-gap:12px}
.mdm-auto-h{display:flex;gap:11px;align-items:center;min-width:230px;padding-right:16px;margin-right:4px;border-right:1px solid #D5E1F3}
.mdm-auto-h > .i{width:30px;height:30px;padding:6px;border-radius:10px;background:var(--brand);color:#fff;stroke-width:2.2}
.mdm-auto-h b{display:block;font-size:13px;color:var(--brand-d)}.mdm-auto-h small{display:block;font-size:11.5px;color:var(--ink-3)}
.mdm-astep{flex:1;display:flex;align-items:center;gap:10px;min-width:150px;padding:0 6px}
.mdm-astep .mdm-an{font-size:22px;font-weight:700;letter-spacing:-.02em;line-height:1}
.mdm-astep small{display:block;font-size:11.5px;color:var(--ink-2);line-height:1.3}
.mdm-astep em{font-style:normal;font-size:11px;color:var(--ink-3)}
.mdm-astep .mdm-arr{color:var(--ink-3);flex:none}
.mdm-astep .mdm-arr .i{width:16px;height:16px}
.mdm-pair{display:flex;flex-direction:column;gap:6px}
.mdm-pair > span{display:flex;align-items:center;gap:8px;min-width:0}
.mdm-pair b{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:300px}
.mdm-pair small{color:var(--ink-3);font-size:11.5px;white-space:nowrap}
.mdm-sc{display:flex;align-items:center;gap:8px}
.mdm-sc b{font-size:15px;font-weight:700;min-width:24px}
.mdm-meter{display:inline-block;width:70px;height:6px;border-radius:99px;background:var(--sunk-2);overflow:hidden;vertical-align:middle}
.mdm-meter i{display:block;height:100%;border-radius:99px;background:var(--td,var(--brand))}
.mdm-hero{display:grid;grid-template-columns:minmax(0,1fr) 190px minmax(0,1fr);gap:0;align-items:stretch}
.mdm-rec{padding:18px 20px;display:flex;flex-direction:column;gap:8px;min-width:0}
.mdm-rec h3{font-size:16.5px;font-weight:650;line-height:1.3}
.mdm-rec .row{flex-wrap:wrap;gap:6px 8px}
.mdm-rec.a{border-right:1px solid var(--line-2)}.mdm-rec.b{border-left:1px solid var(--line-2)}
.mdm-side{font-size:10.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-3)}
.mdm-ring{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:14px 8px;background:var(--brand-tt)}
.mdm-ring svg{display:block}
.mdm-ring .mdm-rn{font-size:30px;font-weight:750;letter-spacing:-.03em;fill:var(--ink)}
.mdm-ring .mdm-rl{font-size:10px;font-weight:600;letter-spacing:.08em;fill:var(--ink-3)}
.mdm-cmp{display:grid;grid-template-columns:170px minmax(0,1fr) 150px minmax(0,1fr);border-top:1px solid var(--line-2)}
.mdm-cmp > div{padding:11px 16px;border-bottom:1px solid var(--line-2);min-width:0;display:flex;align-items:center}
.mdm-cmp .mdm-ch{font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3);background:var(--sunk);padding:8px 16px}
.mdm-cmp .mdm-at{font-size:12.5px;font-weight:600;color:var(--ink-2);flex-direction:column;align-items:flex-start;justify-content:center;gap:1px}
.mdm-cmp .mdm-at small{font-weight:500;color:var(--ink-3);font-size:11px}
.mdm-cmp .mdm-v{font-size:13.5px;font-weight:500;word-break:break-word;line-height:1.4}
.mdm-cmp .mdm-v.mono-v{font-family:var(--f);font-variant-numeric:tabular-nums;font-size:12.5px}
.mdm-v.t-m{background:#F1FAF4}.mdm-v.t-s{background:#FFF9EC}.mdm-v.t-d{background:#FFF5F4}.mdm-v.t-x{background:var(--card)}
.mdm-mk{flex-direction:column;justify-content:center;gap:5px;background:var(--card)}
.mdm-mk .mdm-mi{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:650;color:var(--tc)}
.mdm-mk .mdm-mi .i{width:20px;height:20px;padding:3px;border-radius:50%;background:var(--tb);stroke-width:2.6}
.mdm-mk .mdm-meter{width:96px}
mark.mdm-x{background:#FFE2AE;color:inherit;border-radius:4px;padding:0 2px}
.mdm-legend{display:flex;gap:14px;flex-wrap:wrap;font-size:11.5px;color:var(--ink-2)}
.mdm-legend span{display:inline-flex;align-items:center;gap:6px}
.mdm-legend i{width:12px;height:12px;border-radius:4px;display:inline-block;border:1px solid rgba(0,0,0,.06)}
.mdm-band{position:relative;height:12px;border-radius:99px;display:flex;overflow:hidden;margin:0 0 6px}
.mdm-band span{display:block;height:100%}
.mdm-bandw{position:relative;padding-top:28px;margin-top:8px}
.mdm-pin{position:absolute;top:0;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;font-size:11px;font-weight:700}
.mdm-pin::after{content:"";width:2px;height:24px;background:var(--ink);margin-top:1px}
.mdm-bandl{display:flex;justify-content:space-between;font-size:11px;color:var(--ink-3)}
.mdm-bk{width:100%;border-collapse:collapse;font-size:13px}
.mdm-bk td,.mdm-bk th{padding:8px 6px;border-bottom:1px solid var(--line-2);text-align:left}
.mdm-bk th{font-size:10.5px;letter-spacing:.07em;text-transform:uppercase;color:var(--ink-3);font-weight:600}
.mdm-bk .r{text-align:right;font-variant-numeric:tabular-nums}
.mdm-bk tfoot td{border-bottom:0;font-weight:700;font-size:14px}
.mdm-keys{display:flex;flex-direction:column;gap:8px}
.mdm-key{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:12px;background:var(--sunk);font-size:13px}
.mdm-key > .i{width:18px;height:18px;color:var(--tc)}
.mdm-key > span:not(.chip){flex:1}.mdm-key .chip{flex:none}.mdm-key small{display:block;color:var(--ink-3);font-size:11.5px}
.mdm-dec{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.mdm-opt{display:flex;flex-direction:column;gap:4px;text-align:left;padding:12px 14px;border:1.5px solid var(--line);border-radius:14px;background:var(--card);transition:border-color .15s,background .15s}
.mdm-opt b{display:flex;align-items:center;gap:7px;font-size:13.5px}
.mdm-opt b .i{width:17px;height:17px;color:var(--brand)}
.mdm-opt small{font-size:11.5px;color:var(--ink-3);line-height:1.35}
.mdm-opt:hover:not(:disabled){border-color:#B9C7DD}
.mdm-opt.on{border-color:var(--brand);background:var(--brand-tt);box-shadow:0 0 0 3px rgba(31,78,156,.08)}
.mdm-opt:disabled{opacity:.45;cursor:not-allowed}
.mdm-opt .tag{align-self:flex-start;margin-top:2px}
.mdm-ch-row{display:grid;grid-template-columns:150px minmax(0,1fr) minmax(0,1fr);gap:10px;align-items:stretch;padding:10px 0;border-bottom:1px solid var(--line-2)}
.mdm-ch-row:last-child{border-bottom:0}
.mdm-ch-row > .mdm-at{font-size:12.5px;font-weight:600;color:var(--ink-2);padding-top:10px}
.mdm-pick{display:flex;flex-direction:column;gap:4px;text-align:left;padding:9px 12px;border:1.5px solid var(--line);border-radius:12px;background:var(--card);font-size:13px;min-width:0;word-break:break-word}
.mdm-pick small{font-size:11px;color:var(--ink-3);display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.mdm-pick.on{border-color:var(--green);background:#F3FBF6}
.mdm-pick.on small .i{color:var(--green)}
.mdm-pick.same{grid-column:span 2;background:var(--sunk);border-style:dashed;cursor:default}
.mdm-gold{border:1.5px solid #CFE0F5;border-radius:16px;overflow:hidden}
.mdm-gold-h{background:linear-gradient(135deg,var(--brand-dd),var(--brand));color:#fff;padding:16px 18px}
.mdm-gold-h small{display:block;font-size:11px;opacity:.75;letter-spacing:.06em;text-transform:uppercase;font-weight:600}
.mdm-gold-h .mdm-uid{font-family:var(--f);font-variant-numeric:tabular-nums;font-size:22px;font-weight:600;letter-spacing:.01em;margin:3px 0 2px}
.mdm-gold-h p{font-size:13px;opacity:.9}
.mdm-gold-b{padding:14px 18px;display:flex;flex-direction:column;gap:12px}
.mdm-xref{display:flex;flex-direction:column;gap:6px}
.mdm-xr small.mdm-why{display:block;margin-top:2px;color:var(--ink-2);font-size:11.5px}
.mdm-xr{display:flex;align-items:center;gap:10px;padding:9px 12px;border:1px solid var(--line);border-radius:12px;background:var(--card);text-align:left;width:100%;transition:border-color .15s,box-shadow .15s}
.mdm-xr:hover{border-color:#B9C7DD;box-shadow:var(--shadow)}
.mdm-xr .mdm-xi{width:30px;height:30px;border-radius:9px;display:grid;place-items:center;background:var(--tb,var(--sunk));color:var(--tc,var(--ink-2));flex:none}
.mdm-xr .mdm-xi .i{width:16px;height:16px}
.mdm-xr > span{flex:1;min-width:0}.mdm-xr .bchip,.mdm-pair .bchip,.mdm-key .tag{flex:none}
.mdm-xr b{display:block;font-family:var(--f);font-variant-numeric:tabular-nums;font-size:12.5px;font-weight:600}
.mdm-xr small{display:block;font-size:11.5px;color:var(--ink-3)}
.mdm-xr > .i{width:15px;height:15px;color:var(--ink-3)}
.mdm-xr.retired{background:var(--sunk);border-style:dashed}
.mdm-res{border:1px solid #BFE3CD;background:linear-gradient(180deg,#F2FAF5,var(--card));border-radius:var(--r);padding:18px 20px;margin-bottom:16px;display:flex;flex-direction:column;gap:12px}
.mdm-res-h{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.mdm-res-h > .i{width:34px;height:34px;padding:7px;border-radius:50%;background:var(--green);color:#fff;stroke-width:2.6}
.mdm-res-h h2{font-size:17px;font-weight:650}
.mdm-res-h p{font-size:12.5px;color:var(--ink-2)}
.mdm-flow{display:flex;align-items:stretch;overflow-x:auto;padding-bottom:4px}
.mdm-node{flex:1 1 0;min-width:150px;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 13px;display:flex;flex-direction:column;gap:6px}
.mdm-node h4{font-size:10.5px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:var(--tc,var(--ink-2));display:flex;align-items:center;gap:6px}
.mdm-node h4 .i{width:14px;height:14px}
.mdm-node ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}
.mdm-node li{font-size:12px;line-height:1.35;color:var(--ink);background:var(--sunk);border-radius:8px;padding:5px 8px;word-break:break-word}
.mdm-node li small{display:block;color:var(--ink-3);font-size:10.5px}
.mdm-node.z0{border-top:3px solid #98A2B3}.mdm-node.z1{border-top:3px solid #B98A3E}.mdm-node.z2{border-top:3px solid #2F6FA3}.mdm-node.z3{border-top:3px solid #6A4CE2}.mdm-node.z4{border-top:3px solid #15834A}
.mdm-farr{flex:none;width:30px;display:grid;place-items:center;color:var(--ink-3)}
.mdm-farr .i{width:18px;height:18px}
.mdm-hist{display:flex;align-items:flex-end;gap:2px;height:150px;position:relative;padding-top:8px}
.mdm-hist i{flex:1;border-radius:4px 4px 0 0;min-height:1px}
.mdm-hist-x{display:flex;justify-content:space-between;font-size:10.5px;color:var(--ink-3);margin-top:4px}
.mdm-th{position:absolute;top:0;bottom:0;width:0;border-left:2px dashed var(--ink-2)}
.mdm-th span{position:absolute;top:-2px;left:4px;font-size:10.5px;font-weight:700;white-space:nowrap;background:var(--card);padding:0 3px;border-radius:4px}
.mdm-mv{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.mdm-mv > div{border:1px solid var(--line);border-radius:12px;padding:10px 12px}
.mdm-mv b{font-size:20px;font-weight:700}
.mdm-mv small{display:block;font-size:11.5px;color:var(--ink-2)}
.mdm-pcard{border:1px solid var(--line);border-radius:16px;overflow:hidden;background:var(--card)}
.mdm-pcard-h{display:flex;align-items:center;gap:10px;padding:12px 16px;background:var(--sunk);flex-wrap:wrap}
.mdm-pcard-h b{font-size:13.5px}
.mdm-pcard-h .mdm-sp{flex:1}
.mdm-pcmp{display:grid;grid-template-columns:140px minmax(0,1fr) 110px minmax(0,1fr)}
.mdm-pcmp > div{padding:8px 16px;border-top:1px solid var(--line-2);font-size:13px;display:flex;align-items:center;gap:6px;min-width:0;word-break:break-word}
.mdm-pcmp .mdm-at{font-size:12px;font-weight:600;color:var(--ink-2)}
.mdm-pcmp .mdm-mk{justify-content:center;font-size:11.5px;font-weight:650;color:var(--tc);flex-direction:row}
.mdm-pcard-f{display:flex;gap:8px;justify-content:flex-end;padding:10px 16px;border-top:1px solid var(--line-2);flex-wrap:wrap;align-items:center}
.mdm-json{max-height:420px}
.mdm-dim{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:14px;margin-bottom:16px}
.mdm-cell{display:inline-flex;align-items:center;gap:8px}
.mdm-cell b{min-width:44px;text-align:right;font-variant-numeric:tabular-nums}
.mdm-sel td{background:var(--brand-tt)!important}
.mdm-mapv .sel-wrap{min-width:220px}
.mdm-years{display:flex;gap:3px;flex-wrap:wrap}
.mdm-years span{font-size:10.5px;font-weight:600;padding:3px 6px;border-radius:6px;background:var(--green-t);color:var(--green-d)}
.mdm-years span.off{background:var(--sunk-2);color:var(--ink-3)}
.mdm-note{font-size:12px;color:var(--ink-3)}
.tbl tr.mdm-off td{opacity:.55}
.mdm-xr{color:inherit}
@media (max-width:1100px){ .mdm-dec{grid-template-columns:repeat(2,minmax(0,1fr))} .mdm-dim{grid-template-columns:repeat(3,minmax(0,1fr))} }
@media (max-width:860px){ .mdm-hero{grid-template-columns:1fr} .mdm-rec.a,.mdm-rec.b{border:0} .mdm-cmp{grid-template-columns:110px minmax(0,1fr) 92px minmax(0,1fr)} .mdm-ch-row{grid-template-columns:1fr} .mdm-pick.same{grid-column:auto} .mdm-pcmp{grid-template-columns:100px minmax(0,1fr) 80px minmax(0,1fr)} }
`;
document.head.appendChild(css);

/* ======================================================================
   LOCAL DATA (module-owned; seeded deterministically)
   ====================================================================== */
const qById = id => DB.matchQueue.find(q => q.id === id);
const isSrc = id => String(id || '').startsWith('QE-SRC-');
const BOARD_SYS = { NABL: 'NABL Web Portal', NABH: 'NABH Accreditation Portal', NABCB: 'NABCB Portal', NABET: 'NABET Portal', NBQP: 'NBQP Portal', NDIE: 'NDIE Scheme MIS', PADD: 'PADD Scheme MIS' };
const sysOf = (key, id) => { const b = String(key).split(' ')[0]; if (b === 'NABL' && /^MC-/.test(id || '')) return 'NABL Medical Portal'; if (key === 'G-LAP') return 'G-LAP'; return BOARD_SYS[b] || key; };
const boardOfKey = key => key === 'G-LAP' ? 'NABL' : String(key).split(' ')[0];

/* --- match-queue similarities (System #9 fuzzy rules). Name / address / PIN similarity per pair; PAN / GSTIN agreement is computed. --- */
const SIM = { 'MQ-2026-0412': { name: .88, addr: .9, pin: 1 }, 'MQ-2026-0409': { name: .91, addr: .72, pin: .7 }, 'MQ-2026-0405': { name: .92, addr: .62, pin: .5 },
  'MQ-2026-0401': { name: .84, addr: .85, pin: 1 }, 'MQ-2026-0398': { name: .78, addr: .9, pin: 1 }, 'MQ-2026-0391': { name: .8, addr: .45, pin: 1 } };
(() => {
  const vary = a => a.replace(/^(\d+), /, 'Shop No. $1, ').replace(/Road/, 'Rd').replace(/Industrial/, 'Indl.').replace(/Area/, 'Area,');
  const q91 = qById('MQ-2026-0391'); if (q91) { q91.b.pan = ''; q91.b.gstin = ''; q91.b.addr = 'Unit 3, Laxmi Complex, ' + q91.a.addr.split(', ').pop(); }
  const q98 = qById('MQ-2026-0398'); if (q98) q98.b.addr = vary(q98.b.addr);
  const q01 = qById('MQ-2026-0401'); if (q01) q01.b.addr = vary(q01.b.addr);
  DB.matchQueue.forEach(q => { if (isSrc(q.b.entity)) { q.b.cin = ''; q.b.udyam = ''; } });
  const seenPan = {}; DB.entities.forEach((e, i) => { if (!e.pan || HERO.includes(e.id)) return; if (seenPan[e.pan] && seenPan[e.pan] !== e.org) { const np = e.pan.slice(0, 5) + String((+e.pan.slice(5, 9) + 4111 + i) % 9000 + 1000) + e.pan[9]; if (e.gstin) e.gstin = e.gstin.slice(0, 2) + np + e.gstin.slice(12); e.pan = np; } else seenPan[e.pan] = e.org; });
  const q05 = qById('MQ-2026-0405'); if (q05 && q05.a.pin.slice(0, 3) !== q05.b.pin.slice(0, 3)) q05.b.pin = q05.a.pin.slice(0, 3) + q05.b.pin.slice(3);
  DB.matchQueue.forEach(q => { q.score = scoreOf(q, DB.matchRules).score; q.history = q.history || []; });
})();
function panAgree(a, b) { const v = ['pan', 'gstin'].map(k => !a[k] || !b[k] ? null : a[k] === b[k] ? 1 : 0).filter(x => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; }
function simsOf(q) { const s = Object.assign({}, SIM[q.id] || q.attrs || {}); s.pan = panAgree(q.a, q.b); return s; }
/* score = Σ weight × similarity / Σ weight of the rules that could be evaluated (a value missing on one side is left out) */
function scoreOf(q, rules, sims) {
  sims = sims || simsOf(q); let tot = 0, ws = 0;
  const rows = rules.fuzzy.map(([k, l, w]) => { const s = sims[k]; const inc = s != null && w > 0; if (inc) { tot += w * s; ws += w; } return { k, l, w, s, pts: inc ? w * s : null }; });
  return { rows, score: ws ? Math.round(tot / ws * 100) : 0, tot, ws };
}
/* exact keys: site-level keys merge automatically; organisation-level keys only link Sites to the same Organisation (A-08) */
const LEVEL = { pan_site: 'org', gstin: 'org', cin: 'org', reg: 'site', hfr: 'site' };
function exactHits(q) { const a = q.a, b = q.b, s = simsOf(q);
  return { pan_site: !!(a.pan && a.pan === b.pan && a.pin === b.pin), gstin: !!(a.gstin && a.gstin === b.gstin && s.addr >= .9), reg: a.board === b.board && !!a.srcId && a.srcId === b.srcId, hfr: !!(a.hfr && a.hfr === b.hfr), cin: !!((a.cin && a.cin === b.cin) || (a.udyam && a.udyam === b.udyam)) }; }
const bandOf = (score, r) => score >= r.auto ? 'auto' : score >= r.review ? 'review' : 'ignore';
const BAND = { auto: ['Auto-link', 'ok'], review: ['Steward review', 'warn'], ignore: ['Ignore · new golden record', 'neutral'] };
const BAND_C = { auto: '#15834A', review: '#D98E04', ignore: '#98A2B3' };

/* --- data-quality issues as received from the sources (so the DQ rules have real failing records) --- */
(() => {
  const pickN = (arr, step, n) => arr.filter((_, i) => i % step === 5).slice(0, n);
  const not = e => !HERO.includes(e.id) && !DB.matchQueue.some(q => q.a.entity === e.id);
  pickN(DB.entities.filter(e => e.board === 'NABH' && not(e)), 29, 11).forEach(e => { e.hfr = ''; });
  pickN(DB.entities.filter(e => e.board === 'NABL' && not(e)), 97, 5).forEach(e => { e.pin = e.pin.slice(0, 5); });
  pickN(DB.entities.filter(e => e.board === 'NDIE' && not(e)), 31, 7).forEach(e => { e.pan = ''; });
  pickN(DB.entities.filter(e => e.board === 'NABCB' && not(e)), 13, 4).forEach(e => { e.gstin = e.gstin.slice(0, 2) + 'AAGCT' + e.gstin.slice(7); });
})();

/* --- seeded merge-log entries: make them real (source ID linked, snapshot kept so they can be unmerged) --- */
(() => {
  DB.mergeLog.forEach(m => {
    if (m.before) return;
    const a = DB.entity(m.survivor); if (!a) return;
    m.before = clone(a); m.local = true; m.seeded = true;
    const extra = m.id === 'MG-2026-0388' ? ['NABET', 'NABET/EIA/2019/0311'] : ['G-LAP', (m.reason.match(/TC-\d+/) || ['TC-0000'])[0]];
    m.srcKey = extra[0]; a.src[extra[0]] = extra[1];
    if (m.id === 'MG-2026-0388' && !a.boards.includes('NABET')) a.boards.push('NABET');
    a.mergedFrom = (a.mergedFrom || []).concat(m.merged);
    m.bSnap = Object.assign({ entity: m.merged[0], board: boardOfKey(extra[0]), srcId: extra[1] }, { name: a.name.replace('Pvt Ltd', 'Private Limited'), addr: a.addr, pin: a.pin, pan: a.pan, gstin: a.gstin, cin: a.cin, hfr: a.hfr, udyam: a.udyam, district: a.district, state: a.state, contact: a.contact });
    a.history.push({ t: m.t, what: m.status === 'Auto-linked' ? `Auto-linked source record ${extra[1]} (${extra[0]}) on an exact key` : `Merged ${m.merged[0]} (${m.boards.join(', ')})`, by: m.by });
  });
})();
const SITE_LINKS = [];   /* "same organisation, different site" decisions (A-08) */
let NEXT_QE = DB.entities.reduce((mx, e) => Math.max(mx, +(e.id.match(/^QE-(\d+)$/) || [0, 0])[1]), 0);
const newQE = () => 'QE-' + String(NEXT_QE += 3).padStart(8, '0');


/* ======================================================================
   RULE-BASED MATCHING ENGINE (PoC Module 9 · 20.0 Match Rules, 21.0 Matching Run, System #9)
   exact keys → similarity score → thresholds · shared contract: DB.runMatching(), DB.matchRuns, DB.matchRuleList, DB.rejectedPairs
   ====================================================================== */
const MF = { pan: 'PAN', gstin: 'GSTIN', cin: 'CIN', name: 'name', address: 'address', city: 'city', mobile: 'mobile' };
const MF_OF = { Organisation: ['pan', 'gstin', 'cin', 'name', 'address', 'city'], Assessor: ['name', 'city', 'mobile'] };
const TEXTF = ['name', 'address'];
const STOPW = /\b(pvt|private|ltd|limited|llp|the|and|of|co|dr|mr|ms)\b/g;
const flat = s => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(STOPW, ' ').replace(/[^a-z0-9]/g, '');
const bigr = s => { const f = flat(s), m = new Map(); for (let i = 0; i < f.length - 1; i++) { const k = f.slice(i, i + 2); m.set(k, (m.get(k) || 0) + 1); } return { m, n: Math.max(0, f.length - 1), f }; };
const simB = (A, B) => { if (!A.n || !B.n) return A.f && A.f === B.f ? 1 : 0; let c = 0; A.m.forEach((v, k) => { c += Math.min(v, B.m.get(k) || 0); }); return 2 * c / (A.n + B.n); };
const textSim = (a, b) => simB(bigr(a), bigr(b));
const pairKey = (x, y) => [x, y].sort().join('|');
const sideId = s => s.entity || s.person;
DB.rejectedPairs = DB.rejectedPairs || new Set();
DB.matchRuleList = DB.matchRuleList || [
  { id: 'MR-01', name: 'Same PAN + similar name', type: 'Organisation', fields: ['pan', 'name'], match: 'Similar', thr: 85, outcome: 'Auto-merge', active: true },
  { id: 'MR-02', name: 'Same GSTIN + similar name', type: 'Organisation', fields: ['gstin', 'name'], match: 'Similar', thr: 85, outcome: 'Auto-merge', active: true },
  { id: 'MR-03', name: 'Same CIN', type: 'Organisation', fields: ['cin'], match: 'Exact', thr: 100, outcome: 'Auto-merge', active: true },
  { id: 'MR-04', name: 'Same PAN', type: 'Organisation', fields: ['pan'], match: 'Exact', thr: 100, outcome: 'Send for review', active: true },
  { id: 'MR-05', name: 'Same GSTIN', type: 'Organisation', fields: ['gstin'], match: 'Exact', thr: 100, outcome: 'Send for review', active: true },
  { id: 'MR-06', name: 'Similar name + same city', type: 'Organisation', fields: ['name', 'city'], match: 'Similar', thr: 80, outcome: 'Send for review', active: true },
  { id: 'MR-07', name: 'Similar name + similar address', type: 'Organisation', fields: ['name', 'address'], match: 'Similar', thr: 80, outcome: 'Send for review', active: false },
  { id: 'MR-08', name: 'Same mobile', type: 'Assessor', fields: ['mobile'], match: 'Exact', thr: 100, outcome: 'Auto-merge', active: true },
  { id: 'MR-09', name: 'Similar name + same city', type: 'Assessor', fields: ['name', 'city'], match: 'Similar', thr: 80, outcome: 'Send for review', active: true }
];
const RV = { v: 3, t: '2026-11-24T16:40', by: 'Vikram Sethi' };
const orgRec = x => ({ id: x.entity || x.id, board: x.board, name: x.name, address: x.addr, city: x.district, pan: x.pan, gstin: x.gstin, cin: x.cin || x.udyam, mobile: (x.contact || {}).mobile, pin: x.pin, created: x.created || '' });
const perRec = p => ({ id: p.id, board: p.boards ? p.boards[0] : p.board, name: p.name, city: p.city, mobile: p.mobile, created: p.id });
const cityName = (type, v) => type === 'Assessor' ? v : ((DB.district(v) || {}).name || v);
function evalRule(r, A, B, cache) {
  const ev = [];
  for (const f of r.fields) {
    const va = A[f], vb = B[f]; if (!va || !vb) return null;
    if (TEXTF.includes(f) && r.match === 'Similar') { const k = f + '|' + A.id + '|' + B.id; const s = cache && k in cache ? cache[k] : textSim(va, vb); if (cache) cache[k] = s; if (s < r.thr / 100) return null; ev.push({ f, s }); }
    else { if (flat(va) !== flat(vb)) return null; ev.push({ f, s: 1 }); }
  }
  return ev;
}
const phrase = x => TEXTF.includes(x.f) && x.s < .995 ? `Similar ${MF[x.f]} (${Math.round(x.s * 100)}%)` : `Same ${MF[x.f]}`;
function evalPair(A, B, type, rules, cache) {
  const fired = rules.filter(r => r.active && r.type === type).map(r => ({ r, ev: evalRule(r, A, B, cache) })).filter(x => x.ev);
  const phr = []; fired.forEach(x => x.ev.forEach(e => { const p = phrase(e); if (!phr.some(q => q.split(' (')[0] === p.split(' (')[0])) phr.push(p); }));
  const auto = fired.find(x => x.r.outcome === 'Auto-merge');
  return { fired, auto: !!auto, rule: auto ? auto.r : fired[0] && fired[0].r, phrases: phr, reason: phr.join(' · ') };
}
/* evidence when no rule fired (older queue items created before the current rules) */
function evidence(A, B) { const p = []; const ns = textSim(A.name, B.name); if (ns >= .5) p.push(`Similar name (${Math.round(ns * 100)}%)`); if (A.city && A.city === B.city) p.push('Same city'); if (A.pin && A.pin === B.pin) p.push('Same PIN code'); return p; }
function describe(q) {
  const t = q.type === 'Assessor' ? 'Assessor' : 'Organisation';
  const A = t === 'Assessor' ? perRec(DB.person(q.a.person) || q.a) : orgRec(q.a), B = t === 'Assessor' ? perRec(DB.person(q.b.person) || q.b) : orgRec(q.b);
  const e = evalPair(A, B, t, DB.matchRuleList);
  q.matchedOn = e.phrases.length ? e.phrases : evidence(A, B); q.rules = e.fired.map(x => x.r.name);
  q.reason = q.matchedOn.join(' · ') || q.reason;
  return e;
}
const pside = p => ({ person: p.id, board: p.boards[0], name: p.name, srcId: Object.values(p.srcIds)[0], state: p.state, city: p.city });
const orgSide = e => ({ entity: e.id, board: e.board, name: e.name, addr: e.addr, pin: e.pin, pan: e.pan, gstin: e.gstin, cin: e.cin, hfr: e.hfr, udyam: e.udyam, srcId: e.src[e.board], district: e.district, state: e.state, contact: e.contact });
const nextQ = p => { const n = Math.max(412, ...DB.matchQueue.map(m => +String(m.id).slice(-4) || 0)) + 1; return p + '-2026-' + String(n).padStart(4, '0'); };
const pinSim = (a, b) => !a || !b ? null : a === b ? 1 : a.slice(0, 3) === b.slice(0, 3) ? .5 : 0;

function mergePerson(a, b, { by, reason, choices = {} }) {
  ['name', 'email'].forEach(k => { if (choices[k] === 'b') a[k] = b[k]; });
  b.boards.forEach(x => { if (!a.boards.includes(x)) a.boards.push(x); }); Object.assign(a.srcIds, b.srcIds);
  b.status = 'Merged'; b.mergedInto = a.id; a.mergedFrom = (a.mergedFrom || []).concat(b.id);
  DB.apps.filter(x => x.assessor === b.id).forEach(x => { x.origAssessor = b.id; x.assessor = a.id; });
  (DB.pairings || []).forEach(x => { if (x.assessor === b.id) { x.origAssessor = b.id; x.assessor = a.id; } });
  PEOPLE_LOG.unshift({ survivor: a.id, merged: b.id, t: App.nowISO(), by, reason });
  App.sysAudit({ module: 'Master data', action: 'Assessor coverage and pairing flags now use one person across Boards', ref: a.id, new: a.boards.join(' + ') });
  DB.bump();
}

DB.matchRuns = DB.matchRuns || [];
DB.runMatching = ({ trigger = 'manual', board = null, entityIds = null, by = null, rules = DB.matchRuleList, dry = false } = {}) => {
  const t = App.nowISO(), cache = {};
  const ents = DB.entities.filter(e => e.status !== 'Merged');
  const focus = entityIds ? new Set(entityIds) : board ? new Set(ents.filter(e => e.board === board || e.boards.includes(board)).map(e => e.id)) : null;
  const known = new Set(DB.matchQueue.map(q => pairKey(sideId(q.a), sideId(q.b))));
  const skip = k => known.has(k) || DB.rejectedPairs.has(k);
  const R = rules.filter(r => r.active);
  const out = { auto: [], review: [], outcome: {} };
  const consider = (A, B, type) => {
    const k = pairKey(A.id, B.id); if (skip(k)) return;
    const e = evalPair(A, B, type, R, cache); if (!e.fired.length) return;
    out.outcome[k] = e.auto ? 'auto' : 'review'; (e.auto ? out.auto : out.review).push({ A, B, e, type, k });
  };
  /* organisations: block on identifiers, then on same city across Boards */
  const recs = new Map(ents.map(e => [e.id, orgRec(e)])), cand = new Map();
  const add = (a, b) => { if (a.id === b.id || (focus && !focus.has(a.id) && !focus.has(b.id))) return; const k = pairKey(a.id, b.id); if (!cand.has(k)) cand.set(k, [recs.get(a.id), recs.get(b.id)]); };
  const OR = R.filter(r => r.type === 'Organisation');
  [...new Set(OR.flatMap(r => r.fields).filter(f => ['pan', 'gstin', 'cin'].includes(f)))].forEach(f => {
    const ix = {}; ents.forEach(e => { const v = flat(recs.get(e.id)[f]); if (v) (ix[v] = ix[v] || []).push(e); });
    Object.values(ix).forEach(g => { if (g.length > 1 && g.length < 30) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) add(g[i], g[j]); });
  });
  if (OR.some(r => r.fields.some(f => TEXTF.includes(f)))) {
    const byD = {}; ents.forEach(e => (byD[e.district] = byD[e.district] || []).push(e));
    Object.values(byD).forEach(g => { for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) if (g[i].board !== g[j].board) add(g[i], g[j]); });
  }
  cand.forEach(([A, B]) => consider(A, B, 'Organisation'));
  /* assessors (manual runs and Board-wide runs) */
  const ppl = DB.people.filter(p => p.status !== 'Merged');
  if (!entityIds) for (let i = 0; i < ppl.length; i++) for (let j = i + 1; j < ppl.length; j++) { const a = ppl[i], b = ppl[j]; if (a.boards.some(x => b.boards.includes(x))) continue; if (board && !a.boards.includes(board) && !b.boards.includes(board)) continue; consider(perRec(a), perRec(b), 'Assessor'); }
  if (dry) return { auto: out.auto.length, review: out.review.length, outcome: out.outcome };
  /* carry out: auto-merge first, then queue the rest */
  const gone = new Set(), merges = [], queued = [];
  out.auto.forEach(({ A, B, e, type }) => {
    if (gone.has(A.id) || gone.has(B.id)) return;
    const [s, o] = String(A.created) <= String(B.created) ? [A, B] : [B, A];
    const reason = `Auto-merged by rule “${e.rule.name}” · ${e.reason}`;
    if (type === 'Assessor') { mergePerson(DB.person(s.id), DB.person(o.id), { by: 'System', reason }); merges.push({ survivor: s.id, merged: o.id, type, rule: e.rule.name, reason: e.reason }); gone.add(o.id); return; }
    const se = DB.entity(s.id), oe = DB.entity(o.id), bSnap = clone(Object.assign(orgSide(oe), { src: oe.src, created: oe.created }));
    Object.keys(oe.src).forEach(k => { if (se.src[k]) { let n = 2; while (se.src[k + ' (' + n + ')']) n++; oe.src[k + ' (' + n + ')'] = oe.src[k]; delete oe.src[k]; } });
    const m = DB.mergeEntities(se.id, oe.id, { choices: {}, reason, by: 'System' }); if (!m) return;
    m.t = t; m.auto = true; m.rule = e.rule.name; m.bSnap = bSnap; m.srcKey = oe.board; if (se.history[0] && !se.history[0].t) se.history[0].t = t;
    App.sysAudit({ module: 'Master data', action: `Auto-merged ${oe.id} into ${se.id} (${m.id})`, ref: se.id, new: reason });
    merges.push({ survivor: se.id, merged: oe.id, type, rule: e.rule.name, reason: e.reason, mergeId: m.id }); gone.add(oe.id);
  });
  out.review.forEach(({ A, B, e, type }) => {
    if (gone.has(A.id) || gone.has(B.id)) return;
    const [s, o] = String(A.created) <= String(B.created) ? [A, B] : [B, A];
    if (type === 'Assessor') {
      const pa = DB.person(s.id), pb = DB.person(o.id), ns = textSim(pa.name, pb.name);
      const q = { id: nextQ('PQ'), type: 'Assessor', a: pside(pa), b: pside(pb), score: Math.round(ns * 70 + (pa.mobile === pb.mobile ? 20 : 0) + (pa.city === pb.city ? 10 : 0)), status: 'Pending review', created: t, reason: e.reason, matchedOn: e.phrases, rules: e.fired.map(x => x.r.name), suggested: 'review', history: [] };
      DB.matchQueue.unshift(q); queued.push(q.id); return;
    }
    const ea = DB.entity(s.id), eb = DB.entity(o.id);
    const q = { id: nextQ('MQ'), type: 'Organisation', status: 'Pending review', created: t, reason: e.reason, matchedOn: e.phrases, rules: e.fired.map(x => x.r.name), a: orgSide(ea), b: orgSide(eb), suggested: 'review', history: [] };
    SIM[q.id] = { name: textSim(ea.name, eb.name), addr: textSim(ea.addr, eb.addr), pin: pinSim(ea.pin, eb.pin) };
    q.score = scoreOf(q, DB.matchRules).score; DB.matchQueue.unshift(q); queued.push(q.id);
  });
  const touched = new Set(merges.flatMap(m => [m.survivor, m.merged]).concat(DB.matchQueue.flatMap(q => [sideId(q.a), sideId(q.b)])));
  const run = { id: 'RUN-' + t.replace(/\D/g, '').slice(2), t, trigger, board, by: by || (trigger === 'upload' ? 'System' : ME()), rulesV: RV.v,
    checked: focus ? focus.size : ents.length + ppl.length, autoMerged: merges.length, review: queued.length, newGolden: entityIds ? entityIds.filter(id => !touched.has(id) && DB.entity(id)).length : 0, merges, queued };
  DB.matchRuns.push(run);
  App.sysAudit({ module: 'Master data', action: `Matching run (${trigger}${board ? ' · ' + board : ''}) · rules v${RV.v}`, ref: run.id, new: `${run.checked} checked · ${run.autoMerged} auto-merged · ${run.review} sent for review · ${run.newGolden} new golden records` });
  if (run.review) App.notify({ roles: ['ds'], title: `${run.review} possible duplicate${run.review > 1 ? 's' : ''} sent for review`, text: `${trigger === 'upload' ? 'After the ' + (board || '') + ' data upload' : 'Matching run'} · ${run.autoMerged} auto-merged`, tone: 'warn', go: '#/ds/match' });
  DB.bump();
  return { checked: run.checked, autoMerged: run.autoMerged, review: run.review, newGolden: run.newGolden, t, id: run.id, merges, queued };
};
const lastRun = () => DB.matchRuns.slice().sort((a, b) => b.t.localeCompare(a.t))[0];

/* --- people (assessors / experts / staff) — contact details, city, and duplicate source records across Boards --- */
const PQ = () => DB.matchQueue.filter(q => q.type === 'Assessor');
const PEOPLE_LOG = [];
(() => {
  const mob = id => '9' + String(+(id.replace(/\D/g, '')) * 7919 % 1000000000).padStart(9, '0');
  DB.people.forEach(p => { if (!p.email) p.email = p.name.replace(/^Dr\. /, '').toLowerCase().replace(/[^a-z]+/g, '.') + '@assessor.qcin.in'; if (!p.mobile) p.mobile = mob(p.id); p.status = p.status || 'Active';
    if (!p.city) { const d = (DB.state(p.state) || { d: [{ name: '' }] }).d; p.city = d[+(p.id.replace(/\D/g, '')) % d.length].name; } });
  const by = b => DB.people.filter(p => p.boards[0] === b);
  const mk = (src, board, name, email, type, sid) => { const p = { id: 'QP-' + String(30500 + DB.people.length * 7).padStart(6, '0'), name, boards: [board], state: src.state, city: src.city, type, email, mobile: src.mobile, srcIds: { [board]: sid }, status: 'Active' }; DB.people.push(p); return p; };
  /* pairs already waiting in the review queue (found by an earlier run) */
  const seeds = [
    [by('NABL')[0], 'NABH', n => n.replace('Ramesh', 'Ramesh S.'), 'dr.rpatil@gmail.com', 'Assessor', 'NABH/AS/1187', 94],
    [by('NABH')[1], 'NABL', n => /^Dr\. /.test(n) ? n.replace(/^Dr\. /, '') : 'Dr. ' + n, null, 'Technical expert', 'NABL/TE/0452', 97],
    [by('NABCB')[0], 'NABET', n => { const w = n.split(' '), i = w[0] === 'Dr.' ? 1 : 0; w[i] = w[i][0] + '.'; return w.join(' '); }, null, 'Assessor', 'NABET/AS/0219', 86],
    [by('NABL')[4], 'NABCB', n => n + ' Kumar', 'x', 'Assessor', 'NABCB/AS/0733', 72]
  ];
  seeds.forEach(([src, board, nf, em, type, sid, score], i) => {
    const p = mk(src, board, nf(src.name), em === null ? src.email : em === 'x' ? src.name.toLowerCase().replace(/[^a-z]+/g, '') + '@yahoo.co.in' : em, type, sid);
    if (em === 'x') p.mobile = mob(p.id + '7');
    DB.matchQueue.push({ id: 'PQ-2026-' + String(118 + i * 3).padStart(4, '0'), type: 'Assessor', a: pside(src), b: pside(p), score, reason: '', status: 'Pending review', created: DB.add(DB.TODAY, -i - 1) + 'T' + String(8 + i).padStart(2, '0') + ':1' + i, suggested: 'review', history: [] });
  });
  /* not yet matched — the next run finds them (one auto-merge on the same mobile, one for review) */
  const x1 = by('NABH')[3]; mk(x1, 'NABL', x1.name.replace(/([A-Za-z])([aeiou])([a-z])/, '$1$2$2$3'), x1.email.replace('@', '1@'), 'Assessor', 'NABL/AS/1402');
  const x2 = by('NABCB')[2]; const p2 = mk(x2, 'NABET', x2.name.split(' ').map((w, i, a) => i === a.length - 1 ? w.replace(/a/, 'aa') : w).join(' '), 'x' + x2.email, 'Assessor', 'NABET/AS/0377'); p2.mobile = mob(p2.id + '3');
  /* demo pair: the same assessor known to NABL by full name and to NABH by initial */
  const rs = by('NABL').find((p, i) => i >= 8 && !['27', '09', '24'].includes(p.state) && !/^Dr\. /.test(p.name));
  if (rs) { rs.name = 'Rajesh Kumar Sharma'; rs.email = 'rajesh.sharma@assessor.qcin.in';
    const rd = mk(rs, 'NABH', 'Dr. R. Sharma', 'dr.rsharma@gmail.com', 'Assessor', 'NABH/AS/1296');
    DB.matchQueue.push({ id: 'PQ-2026-0131', type: 'Assessor', a: pside(rs), b: pside(rd), score: 91, reason: 'Same mobile · initial matches first name · same surname · same city', status: 'Pending review', created: DB.TODAY + 'T09:40', suggested: 'review', history: [] }); }
})();

/* --- duplicate organisations across Boards (Dummy Data Setup): same PAN / GSTIN → auto-merge on the next run; similar name + same city → steward review --- */
const DUP_SEEDS = [
  ['auto', 'NABL', 'NABH', 'Pune', 'Sri Sai Diagnostics Pvt Ltd', 'Shri Sai Diagnostics Private Limited', 'pan'],
  ['auto', 'NABL', 'NABH', 'Lucknow', 'Lifecare Pathology Laboratory', 'Life Care Pathology Laboratories', 'pan'],
  ['auto', 'NABH', 'NABL', 'Bengaluru Urban', 'Navjeevan Hospital & Research Centre', 'Nav Jeevan Hospital and Research Center', 'pan'],
  ['auto', 'NABL', 'NABCB', 'Mysuru', 'Kaveri Calibration Centre', 'Kaveri Calibration Center', 'pan'],
  ['auto', 'NABL', 'NABCB', 'Ahmedabad', 'Accurex Testing Services LLP', 'Accurex Testing Services', 'gstin'],
  ['auto', 'NABH', 'NABL', 'Chennai', 'Arogya Nidhi Hospital', 'Aarogya Nidhi Hospitals', 'pan'],
  ['auto', 'NABCB', 'NABL', 'Thane', 'Shubham Inspection Agency', 'Subham Inspection Agency Pvt Ltd', 'pan'],
  ['review', 'NABH', 'NABL', 'Hyderabad', 'Sunrise Multispeciality Hospital', 'Sunrise Multi-Speciality Hospital', 'none'],
  ['review', 'NABH', 'NABL', 'Nagpur', 'Sanjivani Blood Centre', 'Sanjeevani Blood Centre', 'diff'],
  ['review', 'NABL', 'NABCB', 'Surat', 'Vasundhara Food Testing Lab', 'Vasundhara Food Testing Laboratory', 'none'],
  ['review', 'NABCB', 'NABL', 'Kanpur Nagar', 'Om Sai Certification Services', 'Om Sai Certifications', 'diff'],
  ['review', 'NABL', 'NABH', 'Coimbatore', 'Metro Care Diagnostics', 'Metrocare Diagnostic Centre', 'none'],
  ['review', 'NABL', 'NABH', 'Varanasi', 'Jeevandhara Diagnostic Centre', 'Jeevan Dhara Diagnostics Center', 'diff']
];
(() => {
  const SCH = { NABL: ['NABL-M', 'NABL-T', 'NABL-C'], NABH: ['NABH-H', 'NABH-BB', 'NABH-SHCO'], NABCB: ['NABCB-IB', 'NABCB-CB'] };
  const TYPE = { NABL: 'Laboratory', NABH: 'Healthcare organisation', NABCB: 'Conformity assessment body' }, SECT = { NABL: '7120', NABH: '86', NABCB: 'M' };
  const used = new Set(DB.apps.map(a => a.id)), seq = {};
  const appId = (b, y) => { let n = seq[b + y] || 7000; let id; do { n += 3; id = `DQI-${b}-${y}-${String(n).padStart(6, '0')}`; } while (used.has(id)); seq[b + y] = n; used.add(id); return id; };
  const pan = (nm, i) => 'AA' + 'CFGKPT'[i % 6] + 'C' + flat(nm)[0].toUpperCase() + String(6100 + i * 37) + 'ABCDEFGHJK'[i % 10];
  let tix = 249000;
  const mkE = (board, dist, name, o, i, k) => {
    const st = DB.state(dist.state), org = { id: 'QO-' + String(70000 + i * 10 + k).padStart(6, '0'), name, pan: o.pan || '', cin: o.cin || '', gstin: o.gstin || '' }; DB.orgs.push(org);
    const id = newQE(), srcId = board === 'NABL' ? (k ? 'MC-' : 'TC-') + (15000 + i * 41 + k) : board === 'NABH' ? `NABH/${k ? 'BB' : 'H'}/${2019 + i % 6}/${String(300 + i * 7 + k).padStart(4, '0')}` : `NABCB/IB/${2018 + i % 7}/${String(120 + i * 5 + k)}`;
    const e = { id, org: org.id, name, type: TYPE[board], board, boards: [board], addr: o.addr, pin: o.pin, district: dist.code, state: dist.state, sector: SECT[board], pan: org.pan, gstin: org.gstin, cin: org.cin, udyam: '', hfr: board === 'NABH' ? 'IN' + dist.state + String(20000000 + i * 977 + k) : '',
      src: { [board]: srcId }, crm: k ? '' : 'ZC-' + (452000 + i * 13), qsetu: 'QS-C-' + (58000 + i * 11 + k), lat: dist.lat + (k ? .004 : 0), lng: dist.lng + (k ? .004 : 0), contact: o.contact, status: 'Active', created: o.created, history: [], seededDup: true };
    DB.entities.push(e);
    /* one or two applications per record, cloned from a portal application of the same scheme so stages, dates and invoices stay realistic */
    SCH[board].slice(0, k === 0 && i % 3 === 0 ? 2 : 1).forEach((sch, si) => {
      const pool = DB.apps.filter(a => a.scheme === sch && !a.native && !a.seededDup && a.status !== 'Withdrawn' && !/000871|000123/.test(a.id)); const src = pool[(i * 7 + k * 3 + si * 11) % pool.length];
      const a = clone(src), y = a.received.slice(0, 4);
      Object.assign(a, { id: appId(board, y), entity: e.id, state: e.state, district: e.district, sector: e.sector, srcId: `${board}/${sch.split('-')[1]}/${y}/${8000 + i * 10 + k}`, ncs: 0, seededDup: true }); delete a.cert; delete a.origEntity;
      DB.apps.push(a);
      DB.invoices.filter(v => v.app === src.id).forEach((v, vi) => DB.invoices.push(Object.assign(clone(v), { no: `INV/${board}/${v.date.slice(2, 4)}${v.date.slice(5, 7)}/${90000 + i * 20 + k * 5 + vi}`, app: a.id, entity: e.id, state: e.state })));
      const c = DB.certs.find(x => x.app === src.id); if (c) { const nc = Object.assign(clone(c), { no: `${board}/${sch.split('-')[1]}-${8800 + i * 4 + k}`, app: a.id, entity: e.id, state: e.state, district: e.district }); DB.certs.push(nc); a.cert = nc.no; }
      if (si === 0) DB.tickets.push({ id: 'QS-' + (tix += 7), board, cat: ['Application status query', 'Payment / invoice issue', 'Certificate correction'][(i + k) % 3], entity: e.id, app: a.id, opened: DB.add('2026-09-01', i * 5 + k * 3), closed: (i + k) % 2 ? null : DB.add('2026-09-01', i * 5 + k * 3 + 4), status: (i + k) % 2 ? 'Open' : 'Closed', state: e.state, sla: 7, res: (i + k) % 2 ? null : 4, breach: !!((i + k) % 2), subject: '' });
    });
    DB.tickets.forEach(t => { if (t.entity === e.id && !t.subject) t.subject = t.cat + ' – ' + e.name; });
    return e;
  };
  DUP_SEEDS.forEach(([kind, b1, b2, dn, n1, n2, key], i) => {
    const dist = DB.districtByName(dn); if (!dist) return;
    const P = pan(n1, i), G = dist.state + P + '1Z' + (i % 9 + 1), plot = 10 + i * 7, pin = String(400001 + i * 1117);
    const road = ['MG Road', 'Station Road', 'Civil Lines', 'Ring Road', 'Industrial Estate', 'Nehru Nagar'][i % 6];
    const cn = ['Dr. Anita Rao', 'Suresh Iyer', 'Dr. Kiran Shah', 'Meena Pillai', 'Rajiv Menon', 'Dr. Farah Khan', 'Vinod Gupta'][i % 7];
    const contact = (k) => ({ name: cn, email: flat(n1).slice(0, 10) + (k ? '.lab' : '') + '@example.in', mobile: '98' + String(40000000 + i * 1231 + k * 7).slice(0, 8) });
    const A = { pan: P, gstin: G, cin: 'U' + (85110 + i) + dist.state.replace(/^0/, 'X').padStart(2, 'X') + (2004 + i) + 'PTC' + (300100 + i * 17), addr: `${plot}, ${road}, ${dn}`, pin, contact: contact(0), created: DB.add('2017-02-01', i * 97) };
    const sameKey = key === 'pan' ? { pan: P, gstin: '' } : key === 'gstin' ? { pan: '', gstin: G } : key === 'diff' ? { pan: pan(n2 + 'x', i + 40), gstin: '' } : { pan: '', gstin: '' };
    const B = Object.assign({ cin: '', addr: `Plot No. ${plot}, ${road.replace('Road', 'Rd')}, ${dn}`, pin, contact: contact(1), created: DB.add('2025-03-01', i * 23) }, sameKey);
    mkE(b1, dist, n1, A, i, 0); mkE(b2, dist, n2, B, i, 1);
  });
  DB.bump();
})();

/* --- reasons and "matched on" for the queue come from the rules that fire (never fixed text) --- */
DB.matchQueue.forEach(q => { if (!q.type) q.type = 'Organisation'; describe(q); });
/* one seeded morning run, so the run page and the queue strip show a real last run */
if (!DB.matchRuns.length) DB.matchRuns.push({ id: 'RUN-2611300952', t: '2026-11-30T09:52', trigger: 'upload', board: 'NABH', by: 'System', rulesV: RV.v, checked: 214, autoMerged: 0, review: 1, newGolden: 23, merges: [], queued: ['MQ-2026-0412'] },
  { id: 'RUN-2611291820', t: '2026-11-29T18:20', trigger: 'manual', board: null, by: 'Farhan Qureshi', rulesV: RV.v, checked: 2412, autoMerged: 0, review: 1, newGolden: 0, merges: [], queued: ['MQ-2026-0409'] });


/* --- feeds: late / failed feeds are flagged and the steward notified (System #6) --- */
DB.feeds.forEach(f => { f.runs = f.runs || null; });
if (!DB.notifs.some(n => n.title === 'Feed delayed · NABH Certification Portal')) DB.notifs.push({ id: 'n-mdm-f05', roles: ['ds'], users: [], title: 'Feed delayed · NABH Certification Portal', text: 'Last refresh 38 min ago · target 15 min', tone: 'warn', go: '#/ds/feeds', t: '2026-11-30T09:47', read: true });

/* --- code-list mappings: each source portal's codes → the DQI list (Reference Masters #7) --- */
const stageOpts = b => DB.structure(b).stages.map(s => [s.id, `${s.name} → ${s.common}`]);
const MAPS = [
  { id: 'M-NABL-ST', feed: 'F-01', source: 'NABL Web Portal', list: 'Application status code → DQI stage', target: 'stage', board: 'NABL', opts: stageOpts('NABL'), version: 4, rows: [
    ['APP_RCVD', 'Application received', 'rcv', 412], ['FEE_PEND', 'Fee pending', 'rcv', 37], ['DOC_SCR', 'Documents under scrutiny', 'scr', 298], ['PRE_ASMT', 'Pre-assessment scheduled', 'pre', 104], ['ASMT_DONE', 'Assessment completed', 'asm', 233],
    ['NC_OPEN', 'NCs open with lab', 'ncc', 187], ['AC_MEET', 'Placed before accreditation committee', 'acc', 61], ['DECIDED', 'Decision taken', 'dec', 52], ['CERT_ISS', 'Certificate issued', 'cer', 448], ['HOLD-QRY', 'On hold – query to lab', null, 2]] },
  { id: 'M-NABH-ST', feed: 'F-04', source: 'NABH Accreditation Portal', list: 'Stage code → DQI stage', target: 'stage', board: 'NABH', opts: stageOpts('NABH'), version: 3, rows: [
    ['NEW', 'New application', 'rcv', 230], ['DAR', 'Desktop assessment review', 'dar', 141], ['DAR-RESUB', 'DAR – resubmission by HCO', null, 1], ['PA', 'Pre-assessment', 'pre', 96], ['FA', 'Final assessment', 'fin', 88], ['CAR', 'Corrective action report', 'cap', 120], ['ACM', 'Accreditation committee', 'acc', 44], ['ACCR', 'Accredited', 'cer', 238]] },
  { id: 'M-NABET-ST', feed: 'F-07', source: 'NABET Portal', list: 'Status code → DQI stage', target: 'stage', board: 'NABET', opts: stageOpts('NABET'), version: 2, rows: [
    ['R', 'Received', 'rcv', 51], ['S', 'Scrutiny', 'scr', 33], ['A', 'Assessment', 'asm', 40], ['D', 'Decision', 'dec', 12], ['C', 'Accredited', 'cer', 50], ['PROV', 'Provisional accreditation', null, 2]] },
  { id: 'M-NDIE-LGD', feed: 'F-09', source: 'NDIE Scheme MIS', list: 'District name → LGD district code', target: 'district', board: 'NDIE', opts: DB.states.flatMap(s => s.d.map(d => [d.code, `${d.name}, ${s.name} (LGD ${d.code})`])), version: 7, rows: [
    ['Mumbai Suburban', 'Mumbai Suburban', DB.districtByName('Mumbai').code, 66], ['Poona', 'Poona', DB.districtByName('Pune').code, 41], ['Bangalore', 'Bangalore', DB.districtByName('Bengaluru Urban').code, 58], ['Madras', 'Madras', DB.districtByName('Chennai').code, 23], ['Gurgaon', 'Gurgaon', null, 8]] },
  { id: 'M-GLAP-SCH', feed: 'F-03', source: 'G-LAP', list: 'Programme code → DQI scheme', target: 'scheme', board: 'NABL', opts: DB.schemes.filter(s => s.board === 'NABL').map(s => [s.id, `${s.id} · ${s.name}`]), version: 2, rows: [
    ['GLAP-T', 'GLP testing facility', 'NABL-T', 88], ['GLAP-C', 'GLP calibration', 'NABL-C', 19], ['GLAP-PTP', 'GLP proficiency-testing provider', null, 1]] }
];
if (!DB.districtByName('Gurugram')) { /* Gurugram is not in the sample LGD master → mapping keeps it unmapped until the steward maps it */ }
MAPS.forEach(m => m.rows = m.rows.map(([code, desc, to, n]) => ({ code, desc, to, n })));
DB.mdmMaps = MAPS;

/* --- rejected records (failed validation on raw → curated) --- */
const REJ = DB.mdmRej = [];
(() => {
  const r = prng(7731);
  const add = (feed, n, reason, kind, code, field, val, map) => { const f = DB.feeds.find(x => x.id === feed); for (let i = 0; i < n; i++) REJ.push({ id: 'RJ-2611-' + String(4100 + REJ.length * 7), feed, source: f.source, board: f.board, key: keyFor(f, i), field, value: typeof val === 'function' ? val(i) : val, reason, kind, code, map, t: DB.add(DB.TODAY, -Math.floor(r() * 3)) + 'T' + String(6 + Math.floor(r() * 4)).padStart(2, '0') + ':' + String(Math.floor(r() * 60)).padStart(2, '0'), status: 'Open' }); };
  const keyFor = (f, i) => ({ 'F-01': 'TC-' + (14200 + i * 37), 'F-03': 'GLAP/2026/' + (311 + i), 'F-04': 'NABH/SHCO/2026/' + (5520 + i * 11), 'F-07': 'NABET/VT/2026/' + (140 + i * 3), 'F-09': 'ZED-' + (882100 + i * 53), 'F-13': 'INV/NABL/2611/' + (51200 + i * 17) })[f.id] || f.id + '-' + i;
  add('F-01', 2, 'Unmapped status code "HOLD-QRY"', 'mapping', 'HOLD-QRY', 'status_code', 'HOLD-QRY', 'M-NABL-ST');
  add('F-01', 1, 'PIN code has 5 digits', 'source', 'PIN5', 'pincode', '42200');
  add('F-03', 1, 'Unknown programme code "GLAP-PTP"', 'mapping', 'GLAP-PTP', 'programme', 'GLAP-PTP', 'M-GLAP-SCH');
  add('F-04', 1, 'Unmapped stage code "DAR-RESUB"', 'mapping', 'DAR-RESUB', 'stage_code', 'DAR-RESUB', 'M-NABH-ST');
  add('F-04', 1, 'ABDM HFR ID format invalid', 'source', 'HFR', 'hfr_id', 'IN27-1000-452');
  add('F-07', 2, 'Unmapped status code "PROV"', 'mapping', 'PROV', 'status', 'PROV', 'M-NABET-ST');
  add('F-07', 2, 'Mandatory field missing: accreditation sector', 'source', 'SECTOR', 'sector', '');
  add('F-09', 8, 'District not in LGD master: "Gurgaon"', 'mapping', 'Gurgaon', 'district', 'Gurgaon', 'M-NDIE-LGD');
  add('F-09', 6, 'Udyam number format invalid', 'source', 'UDYAM', 'udyam_no', i => 'UDYAM-HR-05-' + (77120 + i * 13));
  add('F-09', 3, 'Duplicate row in daily file', 'source', 'DUP', 'row', i => 'row ' + (1180 + i * 211));
  add('F-13', 5, 'Application ID not found in DQI', 'source', 'APPID', 'application_id', i => 'DQI-NABL-2026-0' + (91 + i * 4));
  add('F-13', 4, 'Negative invoice amount', 'source', 'AMT', 'amount', i => '−' + (1200 + i * 450));
})();
const rejOpen = () => REJ.filter(x => x.status === 'Open');

/* page-level "last action" result lines (shown as System lines after an action) */
const LAST = {};
const lastSys = k => (LAST[k] || []).map(([t, s]) => UI.sys(s, t)).join('');
const setLast = (k, lines) => { const t = App.nowISO(); LAST[k] = lines.map(s => [t, s]); };

/* badges */
App.badge('ds', 'match', () => DB.matchQueue.filter(q => q.status === 'Pending review').length);
App.badge('ds', 'people', () => PQ().filter(q => q.status === 'Pending review').length);
App.badge('sa', 'mmatch', () => DB.matchQueue.filter(q => q.status === 'Pending review').length);
App.badge('sa', 'mpeople', () => PQ().filter(q => q.status === 'Pending review').length);
App.badge('ds', 'feeds', () => DB.feeds.filter(f => f.status === 'Delayed' || f.status === 'Failed').length);
App.badge('ds', 'rejected', () => rejOpen().length);

/* ======================================================================
   #1 MATCH REVIEW QUEUE  ·  #2 MERGE  (System #8, #9)
   ====================================================================== */
const ATTR_L = { name: 'Name', addr: 'Address', pin: 'PIN code', pan: 'PAN', gstin: 'GSTIN', cin: 'CIN', udyam: 'Udyam no.', hfr: 'ABDM HFR ID' };
const CMP_ROWS = [['name', 'Name', 'fuzzy'], ['addr', 'Address', 'fuzzy'], ['pin', 'PIN code', 'pin'], ['pan', 'PAN', 'exact', 'Organisation key'], ['gstin', 'GSTIN', 'exact', 'Organisation key'], ['cinu', 'CIN / Udyam', 'exact', 'Organisation key'], ['hfr', 'ABDM HFR ID', 'exact', 'Site key'], ['reg', 'Board IDs', 'reg', 'Board registration no.']];
const MK = { m: ['Match', 'ok', 'check'], s: ['Similar', 'warn', 'swap'], d: ['Differs', 'bad', 'x'], x: ['Missing on one side', 'neutral', 'minus'], n: ['Not on either', 'neutral', 'minus'], b: ['Different Boards', 'info', 'layers'] };
const valOf = (side, k) => k === 'cinu' ? (side.cin || side.udyam || '') : k === 'reg' ? side.srcId : (side[k] || '');
const norm = s => String(s || '').toLowerCase().replace(/[.,–\-&()/]/g, ' ').replace(/\b(no|pvt|ltd|private|limited|the|and|of)\b/g, ' ').split(/\s+/).filter(Boolean).map(t => t.replace(/s$/, ''));
const hl = (v, other) => { if (!v) return '<span class="faint">— not provided</span>'; if (!other) return esc(v); const ot = new Set(norm(other));
  return String(v).split(/(\s+)/).map(w => { const n = norm(w); return n.length && n.some(t => !ot.has(t)) ? `<mark class="mdm-x">${esc(w)}</mark>` : esc(w); }).join(''); };
function rowState(q, k, kind) {
  const va = valOf(q.a, k), vb = valOf(q.b, k), s = simsOf(q);
  if (kind === 'reg') { if (q.a.board !== q.b.board) return { st: 'b', sim: null }; return va && va === vb ? { st: 'm', sim: 1 } : { st: 'd', sim: 0 }; }
  if (kind === 'fuzzy') { const v = s[k]; if (!va || !vb) return { st: 'x', sim: null }; return { st: v >= .97 ? 'm' : v >= .6 ? 's' : 'd', sim: v }; }
  if (kind === 'pin') { if (!va || !vb) return { st: 'x', sim: null }; if (va === vb) return { st: 'm', sim: 1 }; return s.pin > 0 ? { st: 's', sim: s.pin, note: 'Same first 3 digits' } : { st: 'd', sim: 0 }; }
  if (!va && !vb) return { st: 'n', sim: null }; if (!va || !vb) return { st: 'x', sim: null };
  return va === vb ? { st: 'm', sim: 1 } : { st: 'd', sim: 0 };
}
const meter = (v, tone) => `<span class="mdm-meter tone-${tone}"><i style="width:${Math.round((v || 0) * 100)}%"></i></span>`;
const ring = (score, band) => { const r = 40, c = 2 * Math.PI * r, col = BAND_C[band];
  return `<svg width="104" height="104" viewBox="0 0 104 104"><circle cx="52" cy="52" r="${r}" style="fill:none;stroke:var(--sunk-2);stroke-width:9"/><circle cx="52" cy="52" r="${r}" transform="rotate(-90 52 52)" style="fill:none;stroke:${col};stroke-width:9;stroke-linecap:round;stroke-dasharray:${(c * score / 100).toFixed(1)} ${c.toFixed(1)}"/><text x="52" y="63" text-anchor="middle" class="mdm-rn">${score}</text></svg>`; };
const bandBar = (score, r) => `<div class="mdm-bandw"><div class="mdm-pin" style="left:${score}%">${score}</div><div class="mdm-band"><span style="width:${r.review}%;background:#D5DAE2"></span><span style="width:${r.auto - r.review}%;background:#F4C25B"></span><span style="width:${100 - r.auto}%;background:#5CB884"></span></div>
  <div class="mdm-bandl"><span>0 · Ignore → new golden record</span><span>${r.review} · Steward review</span><span>${r.auto} · Auto-link</span></div></div>`;
const entApps = id => isSrc(id) ? [] : DB.entityApps(id);
const sideApps = side => entApps(side.entity).filter(a => a.board === side.board || !isSrc(side.entity));
const DEC_L = { merge: 'Approved merge', site: 'Same organisation, different site', not: 'Rejected · not a match', defer: 'Deferred' };

const trigLabel = r => r.trigger === 'upload' ? `After ${r.board ? r.board + ' ' : ''}data upload` : r.trigger === 'manual' ? 'Manual run' : r.trigger;
function autoStrip() {
  const r = lastRun(); if (!r) return '';
  const step = (n, l, sub, tone, last) => `<div class="mdm-astep"><span class="mdm-an" style="color:var(--${tone})">${n}</span><span><small>${l}</small><em>${sub}</em></span>${last ? '' : `<span class="mdm-arr">${UI.i('cr')}</span>`}</div>`;
  return `<div class="mdm-auto"><div class="mdm-auto-h">${UI.i('zap')}<span><b>Last matching run</b><small>${App.fdt(r.t)} · ${esc(trigLabel(r))} · rule-based</small></span></div>
    ${step(App.num(r.checked), 'Records checked', 'orgs + assessors', 'ink')}${step(r.autoMerged, 'Auto-merged', 'auto-merge rules', 'green')}${step(r.review, 'Sent for review', 'review rules', 'amber')}${step(r.newGolden, 'New golden records', 'no match → new ID', 'brand', true)}
    <span style="align-self:center">${UI.btn('Matching run', { sm: true, kind: 'soft', icon: 'refresh', go: H('run') })}</span></div>`;
}
const qType = q => q.type || 'Organisation';
const matchedChips = q => `<span class="row" style="gap:4px;flex-wrap:wrap">${(q.matchedOn || []).map(p => UI.tag(p, /^Same/.test(p) ? 'ok' : 'warn')).join('')}</span>`;
function queuePage() {
  const tab = App.get('mdm.qtab', 'pending'), fb = App.get('mdm.qb', ''), ft = App.get('mdm.qt', 'all');
  const all = DB.matchQueue.filter(q => (!fb || q.a.board === fb || q.b.board === fb) && (ft === 'all' || qType(q) === ft));
  const pend = all.filter(q => q.status === 'Pending review'), def = all.filter(q => q.status === 'Deferred'), done = all.filter(q => !['Pending review', 'Deferred'].includes(q.status));
  const rows = (tab === 'pending' ? pend : tab === 'deferred' ? def : done).slice().sort((a, b) => tab === 'pending' ? (b.hero ? 1 : 0) - (a.hero ? 1 : 0) || b.created.localeCompare(a.created) : (b.decidedAt || b.created).localeCompare(a.decidedAt || a.created));
  const side = s => `<span>${UI.board(s.board, { sm: true })}<b>${esc(s.name)}</b><small>${esc(s.person ? 'Assessor ' + s.person : isSrc(s.entity) ? 'New source record' : s.entity)}</small></span>`;
  const boards = [...new Set(DB.matchQueue.flatMap(q => [q.a.board, q.b.board]))].sort();
  const cols = [
    { l: 'Possible duplicate pair', r: q => `<div class="mdm-pair">${side(q.a)}${side(q.b)}</div>` },
    { l: 'Score', w: '110px', r: q => `<span class="mdm-sc"><b>${q.score}</b>${meter(q.score / 100, q.score >= 85 ? 'ok' : q.score >= 70 ? 'warn' : 'neutral')}</span>` },
    { l: 'Matched on', w: '230px', r: matchedChips },
    { l: 'Boards', w: '90px', r: q => [...new Set([q.a.board, q.b.board])].map(b => UI.board(b, { sm: true })).join(' ') },
    tab === 'decided' ? { l: 'Decision', r: q => `${UI.chip(q.status === 'Merged' ? 'Approved merge' : q.status, q.status === 'Merged' ? 'ok' : q.status === 'Linked to organisation' ? 'info' : 'neutral')}<small>${esc(q.decidedBy || '')} · ${App.fdt(q.decidedAt)}</small><small>“${esc(q.note || '')}”</small>` }
      : { l: tab === 'deferred' ? 'Deferred' : 'Created', w: '120px', r: q => tab === 'deferred' ? `${App.ago(q.decidedAt || q.created)}<small>${esc(q.decidedBy || '')}${q.note ? ' · ' + esc(q.note) : ''}</small>` : `${App.ago(q.created)}<small>${App.fdt(q.created)}</small>` },
    { l: '', w: '30px', r: () => UI.i('cr') }
  ];
  return UI.ph({ title: 'Match Review Queue', eyebrow: UI.uc(3), sub: 'Possible duplicates that a match rule sent to the data steward. Pairs caught by an auto-merge rule are merged by the system and never wait here.', actions: UI.btn('Match rules', { icon: 'sliders', go: H('rules') }) + UI.btn('Golden records', { icon: 'building', go: H('golden') }) })
    + autoStrip()
    + UI.toolbar(UI.select('mdm.qb', [['', 'All Boards']].concat(boards.map(b => [b, b]))), UI.seg('mdm.qt', [['all', 'All records'], ['Organisation', 'Organisations'], ['Assessor', 'Assessors']]))
    + UI.tabs('mdm.qtab', [['pending', 'To review', pend.length], ['deferred', 'Deferred', def.length], ['decided', 'Decided', done.length]])
    + UI.card({ flush: true, body: UI.table({ cols, rows, rowGo: q => H('match/' + q.id), rowCls: q => q.hero && q.status === 'Pending review' ? 'mdm-sel' : '', empty: tab === 'pending' ? 'Queue is clear — every possible duplicate has a decision' : 'Nothing here' }) })
    + `<p class="mdm-note mt-8">After a decision the pair leaves the queue; the decision, the steward and the remarks are recorded in the audit log. A rejected pair is never suggested again.</p>`;
}

function headCell(side, label) {
  const e = isSrc(side.entity) ? null : DB.entity(side.entity), apps = sideApps(side), st = DB.state(side.state), d = DB.district(side.district);
  return `<span class="mdm-side">${label}</span><h3>${esc(side.name)}</h3>
    <div class="row">${UI.board(side.board)}${e ? `<span class="mono">${esc(e.id)}</span>${e.status === 'Merged' ? UI.chip('Retired alias', 'neutral') : ''}` : UI.tag('New source record · no golden record yet', 'info')}</div>
    <div class="muted" style="font-size:12.5px">${esc(d ? d.name : '')}${st ? ', ' + esc(st.name) : ''} · ${apps.length ? apps.length + ' application' + (apps.length > 1 ? 's' : '') + ' (' + [...new Set(apps.map(a => a.board))].join(', ') + ')' : 'no applications in DQI yet'}${e && e.created ? ' · since ' + App.fd(e.created).slice(-4) : ''}</div>
    <div>${UI.lock('From ' + sysOf(side.board, side.srcId) + ' · read-only')}</div>`;
}
function comparePage(q) {
  if (qType(q) === 'Assessor') return personCompare(q);
  const rules = DB.matchRules, sb = scoreOf(q, rules), ev = describe(q), band = ev.auto ? 'auto' : 'review', pending = q.status === 'Pending review' || q.status === 'Deferred';
  const states = CMP_ROWS.map(([k, l, kind, sub]) => ({ k, l, kind, sub, ...rowState(q, k, kind) }));
  const cnt = t => states.filter(s => s.st === t).length;
  const grid = `<div class="mdm-cmp">
    <div class="mdm-ch">Attribute</div><div class="mdm-ch">Record A · ${esc(q.a.board)}</div><div class="mdm-ch" style="justify-content:center">Result</div><div class="mdm-ch">Record B · ${esc(q.b.board)}</div>
    ${states.map(s => { const [lab, tone, ic] = MK[s.st], va = valOf(q.a, s.k), vb = valOf(q.b, s.k), cls = { m: 't-m', s: 't-s', d: 't-d' }[s.st] || 't-x';
      const mono = !['name', 'addr'].includes(s.k);
      const cell = (v, o) => s.k === 'reg' ? `<span class="stack-8" style="gap:3px;align-items:flex-start">${UI.board(v === va ? q.a.board : q.b.board, { sm: true })}<span class="mono">${esc(v)}</span><small class="faint">${esc(sysOf(v === va ? q.a.board : q.b.board, v))}</small></span>` : s.st === 's' && !mono ? hl(v, o) : v ? esc(v) : '<span class="faint">— not provided</span>';
      return `<div class="mdm-at">${esc(s.l)}${s.sub ? `<small>${esc(s.sub)}</small>` : ''}</div><div class="mdm-v ${cls} ${mono ? 'mono-v' : ''}"><span>${cell(va, vb)}</span></div>
        <div class="mdm-mk tone-${tone}"><span class="mdm-mi">${UI.i(ic)}${s.st === 's' && s.sim != null ? 'Similar ' + pctS(s.sim) : lab}</span>${s.sim != null ? meter(s.sim, tone) : `<small class="faint" style="font-size:10.5px;text-align:center">${s.st === 'b' ? 'no shared registration' : s.st === 'x' ? 'left out of score' : ''}</small>`}</div>
        <div class="mdm-v ${cls} ${mono ? 'mono-v' : ''}"><span>${cell(vb, va)}</span></div>`; }).join('')}
  </div>`;
  const decided = !pending ? UI.callout(q.status === 'Merged' ? 'ok' : 'info', `${q.status} · decided by ${esc(q.decidedBy)} on ${App.fdt(q.decidedAt)}`, `Reason: “${esc(q.note || '')}”` + (q.mergeId ? ` · <a class="link" href="${H('golden/' + q.a.entity)}">Open golden record ${esc(q.a.entity)}</a>` : '')) : '';
  const brk = `<table class="mdm-bk"><thead><tr><th>Fuzzy rule</th><th class="r">Weight</th><th>Similarity</th><th class="r">Points</th></tr></thead><tbody>
    ${sb.rows.map(r => `<tr><td>${esc(r.l)}</td><td class="r">${r.w}</td><td>${r.s == null ? '<span class="faint">missing · left out</span>' : `<span class="mdm-cell">${meter(r.s, r.s >= .97 ? 'ok' : r.s >= .6 ? 'warn' : 'bad')}<b style="min-width:36px">${pctS(r.s)}</b></span>`}</td><td class="r">${r.pts == null ? '—' : r.pts.toFixed(1)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td colspan="3">Match score <span class="faint" style="font-weight:500;font-size:12px">= ${sb.tot.toFixed(1)} ÷ ${sb.ws} weight × 100</span></td><td class="r">${sb.score}</td></tr></tfoot></table>`;
  const cur = App.get('mdm.dec.' + q.id, q.suggested === 'merge' ? 'merge' : q.suggested === 'link' ? 'site' : q.suggested === 'not' ? 'not' : 'merge');
  const sameOrg = (q.a.pan && q.a.pan === q.b.pan) || (q.a.gstin && q.a.gstin === q.b.gstin);
  const opt = (v, ic, l, sub, sug, dis) => `<button class="mdm-opt ${cur === v ? 'on' : ''}" data-act="mdm.pick" data-id="${q.id}" data-v="${v}" ${dis ? 'disabled data-tip="Needs the same PAN or GSTIN on both records"' : ''}><b>${UI.i(ic)}${l}</b><small>${sub}</small>${sug ? UI.tag('System suggestion', 'ok', 'zap') : ''}</button>`;
  const decision = pending ? UI.card({ title: 'Decision', icon: 'checkc', sub: 'The pair leaves the queue after your decision; who decided and why is recorded (#1).', body: `
      <div class="mdm-dec">${opt('merge', 'merge', 'Approve merge', 'Same entity — keep one golden record with one Unique Entity ID', q.suggested === 'merge')}
        ${opt('site', 'link', 'Same organisation, different site', 'Link both Sites to one Organisation; do not merge (A-08)', q.suggested === 'link', !sameOrg)}
        ${opt('not', 'x', 'Reject', 'Not a match — this pair will never be suggested again', q.suggested === 'not')}
        ${opt('defer', 'clock', 'Defer', 'Keep for later, e.g. while a Board confirms with the entity', false)}</div>
      <div class="mt">${UI.field({ l: cur === 'merge' ? 'Remarks (you can also add them on the next step)' : 'Remarks', k: 'mdm.why.' + q.id, type: 'textarea', rows: 2, req: cur !== 'merge', ph: cur === 'site' ? 'e.g. Same PAN, but a separate unit at a different address with its own HFR ID' : cur === 'not' ? 'e.g. PAN differs; different legal entities' : cur === 'defer' ? 'e.g. Asked NABL to confirm with the lab' : 'e.g. Same PAN, GSTIN and plot; lab is part of the same hospital' })}</div>`,
      foot: `<div class="row" style="justify-content:flex-end">${UI.btn('Back to queue', { go: H('match') })}${cur === 'merge' ? UI.btn('Continue to merge', { kind: 'primary', icon: 'ar', iconRight: true, act: 'mdm.toMerge', data: { id: q.id } }) : UI.btn('Record decision', { kind: 'primary', icon: 'check', act: 'mdm.decide', data: { id: q.id } })}</div>` }) : '';
  return UI.ph({ title: 'Review possible duplicate', back: H('match'), eyebrow: `${UI.uc(3)} <span class="mono">${esc(q.id)}</span>`, ref: REF('#1'),
      sub: `Flagged by the matching run ${App.fdt(q.created)} · matched on: ${esc(q.reason)}`, actions: pending ? '' : UI.btn('Back to queue', { go: H('match') }) })
    + (decided ? `<div class="mb">${decided}</div>` : '')
    + `<section class="card mb" style="overflow:hidden"><div class="mdm-hero"><div class="mdm-rec a">${headCell(q.a, isSrc(q.a.entity) ? 'Record A' : 'Record A · existing golden record')}</div>
        <div class="mdm-ring">${ring(sb.score, band)}<span class="mdm-side">Match score</span>${ev.auto ? UI.chip('Auto-merge rule fires', 'ok') : UI.chip('Sent for review', 'warn')}</div>
        <div class="mdm-rec b">${headCell(q.b, isSrc(q.b.entity) ? 'Record B · incoming source record' : 'Record B')}</div></div></section>`
    + UI.card({ title: 'Side-by-side comparison', icon: 'swap', flush: true, sub: `${cnt('m')} match · ${cnt('s')} similar (formatting differs) · ${cnt('d')} differ · ${cnt('x')} missing on one side · ${cnt('b') ? 'registered with different Boards' : ''}`,
        actions: `<div class="mdm-legend"><span><i style="background:#E3F4EA"></i>Match</span><span><i style="background:#FFF1D2"></i>Similar</span><span><i style="background:#FDE3E0"></i>Differs</span><span><mark class="mdm-x">word</mark> not in the other record</span></div>`, body: grid, cls: 'mb' })
    + `<div class="grid g2 mb">${UI.card({ title: 'Score breakdown by rule weight', icon: 'sliders', sub: `Match rules v${rules.version} · fuzzy rules`, body: brk + `<p class="mdm-note mt-8">The score helps the steward compare the two records. Whether a pair is merged or reviewed is decided by the match rules.</p>`, actions: UI.btn('Rules', { sm: true, kind: 'subtle', go: H('rules') }) })}
      ${rulesCard(q, ev)}</div>`
    + decision;
}
App.act('mdm.pick', el => { App.set('mdm.dec.' + el.dataset.id, el.dataset.v); });
App.act('mdm.toMerge', el => { const id = el.dataset.id; if (App.ui['mdm.why.' + id] && !App.ui['mdm.mr.' + id]) App.ui['mdm.mr.' + id] = App.ui['mdm.why.' + id]; App.go(H('match/' + id + '/merge')); });
App.act('mdm.decide', el => {
  if (!['Pending review', 'Deferred'].includes((qById(el.dataset.id) || {}).status)) { App.toast('This pair already has a decision', 'warn'); return; }
  const q = qById(el.dataset.id), v = App.get('mdm.dec.' + q.id, 'merge'), why = (App.get('mdm.why.' + q.id, '') || '').trim();
  if (!why) { App.toast('Add your remarks', 'warn', 'Remarks are required and recorded with every decision'); return; }
  const t = App.nowISO(), was = q.status;
  q.decision = v; q.decidedBy = ME(); q.decidedAt = t; q.note = why;
  q.status = v === 'not' ? 'Rejected' : v === 'defer' ? 'Deferred' : 'Linked to organisation';
  if (v === 'not') DB.rejectedPairs.add(pairKey(sideId(q.a), sideId(q.b)));
  q.history.push({ t, by: ME(), what: DEC_L[v], why });
  App.audit({ module: 'Master data', action: 'Match decision: ' + DEC_L[v], ref: q.id, old: was, new: `${q.status} · “${why}”` });
  if (v === 'site') {
    const a = DB.entity(q.a.entity), org = DB.org(a.org), real = !isSrc(q.b.entity) && DB.entity(q.b.entity);
    const siteId = real ? real.id : newQE();
    if (real) real.org = a.org;
    SITE_LINKS.unshift({ org: a.org, from: a.id, site: siteId, name: q.b.name, board: q.b.board, srcId: q.b.srcId, addr: q.b.addr, pin: q.b.pin, hfr: q.b.hfr, t, q: q.id, issued: !real });
    if (!real) App.sysAudit({ module: 'Master data', action: 'Issued Unique Entity ID for a new Site (System #8)', ref: siteId, new: `${q.b.srcId} (${q.b.board})` });
    App.sysAudit({ module: 'Master data', action: 'Linked Site to Organisation (A-08, not merged)', ref: siteId, new: `${org ? org.id + ' · ' + org.name : a.org} · alongside ${a.id}` });
    App.toast('Linked to the same Organisation', 'ok', `${siteId} stays a separate Site under ${org ? org.name : a.org} · pair removed from the queue`);
  } else if (v === 'not') { App.sysAudit({ module: 'Master data', action: 'Added pair to rejected pairs — never suggested again', ref: q.id, new: `${sideId(q.a)} ≠ ${sideId(q.b)}` }); App.toast('Rejected · not a match', 'ok', 'Removed from the queue; matching runs will never suggest this pair again'); }
  else App.toast('Pair deferred', 'ok', 'Moved to the Deferred tab with your reason');
  App.ui['mdm.qtab'] = v === 'defer' ? 'deferred' : 'decided';
  App.go(H('match'));
});

function rulesCard(q, ev) {
  const RT = qType(q), ns = textSim(q.a.name, q.b.name);
  const recA = RT === 'Assessor' ? perRec(DB.person(q.a.person) || q.a) : orgRec(q.a), recB = RT === 'Assessor' ? perRec(DB.person(q.b.person) || q.b) : orgRec(q.b);
  const rows = DB.matchRuleList.filter(r => r.type === RT && r.active).map(r => { const f = ev.fired.find(x => x.r === r), au = r.outcome === 'Auto-merge';
    return `<div class="mdm-key tone-${f ? (au ? 'ok' : 'warn') : 'neutral'}">${UI.i(f ? 'checkc' : 'minus')}<span><b>${esc(r.name)}</b><small>${r.fields.map(x => MF[x]).join(' + ')} · ${r.match}${r.match === 'Similar' ? ' ≥ ' + r.thr + '%' : ''} → ${r.outcome}${f ? ' · ' + f.ev.map(phrase).join(', ') : ''}</small></span>${f ? UI.chip(au ? 'Auto-merge' : 'Review', au ? 'ok' : 'warn') : UI.chip('No match', 'neutral')}</div>`; }).join('');
  const nameAuto = DB.matchRuleList.find(r => r.type === RT && r.active && r.outcome === 'Auto-merge' && r.fields.includes('name') && !ev.fired.some(x => x.r === r) && r.fields.filter(f => f !== 'name').every(f => recA[f] && flat(recA[f]) === flat(recB[f])));
  const why = !ev.fired.length ? `No current rule fires on this pair (${esc((q.matchedOn || []).join(' · '))}); it was queued under earlier rules.`
    : ev.auto ? `Auto-merge rule “${esc(ev.rule.name)}” fires under the current rules; this pair was queued before, so it waits for your decision.`
    : `${ev.fired.map(x => '“' + esc(x.r.name) + '”').join(', ')} sent this pair to the data steward. No auto-merge rule fired${nameAuto ? ` — the names are ${Math.round(ns * 100)}% similar, below the ${nameAuto.thr}% that “${esc(nameAuto.name)}” needs` : ''}.`;
  return UI.card({ title: 'Match rules evaluated', icon: 'key', sub: `Rule-based matching · rules v${RV.v} · ${RT}`, body: `<div class="mdm-keys">${rows}</div><div class="mt">${UI.sys(why)}</div>` });
}
function personCompare(q) {
  const a = DB.person(q.a.person), b = DB.person(q.b.person), ev = describe(q), pending = q.status === 'Pending review' || q.status === 'Deferred';
  const pick = (k, l) => a[k] === b[k] ? '' : `<div class="field"><span class="lbl">Keep ${l}</span><div class="seg">${[a, b].map((p, i) => `<button class="${App.get('mdm.pc.' + k, 'a') === (i ? 'b' : 'a') ? 'on' : ''}" data-act="mdm.pKeep" data-k="${k}" data-v="${i ? 'b' : 'a'}">${esc(p[k])}</button>`).join('')}</div></div>`;
  return UI.ph({ title: 'Review possible duplicate person', back: H('match'), eyebrow: `${UI.tag('Assessor', 'frozen', 'user')} <span class="mono">${esc(q.id)}</span>`, ref: REF('#1 · #6'), sub: `Flagged by the matching run ${App.fdt(q.created)} · matched on: ${esc(q.reason)}` })
    + (!pending ? `<div class="mb">${UI.callout(q.status === 'Merged' ? 'ok' : 'info', `${esc(q.status === 'Merged' ? 'Approved merge' : q.status)} · ${esc(q.decidedBy || 'System')} · ${App.fdt(q.decidedAt)}`, `Remarks: “${esc(q.note || '')}”`)}</div>` : '')
    + `<div class="mdm-pcard mb"><div class="mdm-pcard-h"><span class="mdm-sc"><b>${q.score}</b>${meter(q.score / 100, 'warn')}</span>${matchedChips(q)}</div>
      <div class="mdm-pcmp"><div class="mdm-at" style="background:var(--sunk)"></div><div style="background:var(--sunk)"><b class="mono">${esc(a.id)}</b>&nbsp;${a.boards.map(x => UI.board(x, { sm: true })).join('')}</div><div style="background:var(--sunk)"></div><div style="background:var(--sunk)"><b class="mono">${esc(b.id)}</b>&nbsp;${b.boards.map(x => UI.board(x, { sm: true })).join('')}</div></div>${pCmp(a, b)}</div>`
    + `<div class="grid g2" style="align-items:start">${rulesCard(q, ev)}
      ${pending ? UI.card({ title: 'Decision', icon: 'checkc', body: `<div class="stack-14">${pick('name', 'name')}${pick('email', 'email')}${UI.field({ l: 'Remarks', k: 'mdm.pr.' + q.id, type: 'textarea', rows: 2, req: true, ph: 'e.g. Same mobile number; confirmed with NABH that it is the same assessor' })}</div>`,
        foot: `<div class="row" style="justify-content:flex-end">${UI.btn('Reject', { kind: 'danger-soft', icon: 'x', act: 'mdm.pDo', data: { id: q.id, v: 'not' } })}${UI.btn('Approve merge', { kind: 'primary', icon: 'merge', act: 'mdm.pDo', data: { id: q.id, v: 'merge' } })}</div>` }) : ''}</div>`;
}
App.act('mdm.pKeep', el => App.set('mdm.pc.' + el.dataset.k, el.dataset.v));

/* ---------- #2 Merge & golden record ---------- */
const sideRec = side => isSrc(side.entity) ? side : (DB.entity(side.entity) || side);
const sugOf = (va, vb) => (!va && vb) ? 'b' : 'a';
function mergePage(q) {
  if (q.status !== 'Pending review' && q.status !== 'Deferred') return UI.ph({ title: 'Merge', back: H('match/' + q.id), ref: REF('#2') }) + UI.callout('info', 'This pair already has a decision', `${esc(q.status)} by ${esc(q.decidedBy || '')}. ${q.mergeId ? `<a class="link" href="${H('golden/' + q.a.entity)}">Open the golden record</a>` : ''}`);
  const A = sideRec(q.a), B = sideRec(q.b), real = !isSrc(q.b.entity);
  const attrs = DB.MATCH_ATTRS;
  const ch = k => App.get(`mdm.c.${q.id}.${k}`, sugOf(A[k], B[k]));
  const golden = Object.fromEntries(attrs.map(k => [k, ch(k) === 'b' && B[k] ? B[k] : (A[k] || B[k] || '')]));
  const rows = attrs.map(k => { const va = A[k] || '', vb = B[k] || ''; if (!va && !vb) return '';
    const sug = sugOf(va, vb), c = ch(k), mono = !['name', 'addr'].includes(k);
    const pick = (side, v, other) => `<button class="mdm-pick ${c === side ? 'on' : ''}" data-act="mdm.choose" data-id="${q.id}" data-k="${k}" data-v="${side}" ${v ? '' : 'disabled'}>
        <span class="${mono ? 'mono' : ''}">${v ? (mono ? esc(v) : hl(v, other)) : '<span class="faint">— not provided</span>'}</span>
        <small>${c === side ? UI.i('checkc') + '<b style="color:var(--green-d)">Surviving value</b>' : ''}${UI.board(side === 'a' ? q.a.board : q.b.board, { sm: true })}${sug === side ? UI.tag('Suggested', 'ok', 'zap') : ''}</small></button>`;
    return `<div class="mdm-ch-row"><div class="mdm-at">${ATTR_L[k]}</div>${va && va === vb ? `<div class="mdm-pick same"><span class="${mono ? 'mono' : ''}">${esc(va)}</span><small>${UI.i('check')}Same on both records</small></div>` : pick('a', va, vb) + pick('b', vb, va)}</div>`; }).join('');
  const boards = [...new Set(A.boards ? A.boards.concat(real ? B.boards : [q.b.board]) : [q.a.board, q.b.board])];
  const srcs = Object.entries(A.src || { [q.a.board]: q.a.srcId }).map(([k, v]) => [sysOf(k, v), v]).concat(real ? Object.entries(B.src).map(([k, v]) => [sysOf(k, v), v]) : [[sysOf(q.b.board, q.b.srcId), q.b.srcId]]);
  if (A.crm || B.crm) srcs.push(['Zoho CRM account', A.crm || B.crm]); if (A.qsetu) srcs.push(['Q-Setu contact', A.qsetu]); if (B.qsetu && B.qsetu !== A.qsetu) srcs.push(['Q-Setu contact', B.qsetu]);
  const appsB = entApps(q.b.entity), appsA = entApps(q.a.entity), certsB = real ? DB.certs.filter(c => c.entity === B.id) : [];
  const preview = `<div class="mdm-gold"><div class="mdm-gold-h"><small>Golden record preview · Unique Entity ID kept</small><div class="mdm-uid">${esc(A.id)}</div><p>${esc(golden.name)}</p></div>
    <div class="mdm-gold-b">${UI.kv([['Address', esc(golden.addr)], ['PIN code', `<span class="mono">${esc(golden.pin)}</span>`], ['PAN', `<span class="mono">${esc(golden.pan) || '—'}</span>`], ['GSTIN', `<span class="mono">${esc(golden.gstin) || '—'}</span>`], ['CIN / Udyam', `<span class="mono">${esc(golden.cin || golden.udyam) || '—'}</span>`], ['ABDM HFR ID', `<span class="mono">${esc(golden.hfr) || '—'}</span>`]], 2)}
      <div><div class="sec-t">Boards</div><div class="row">${boards.map(b => UI.board(b)).join('')}</div></div>
      <div><div class="sec-t">Source IDs cross-referenced (${srcs.length})</div><div class="stack-8" style="gap:5px">${srcs.map(([l, v]) => `<div class="row" style="justify-content:space-between;font-size:12.5px"><span class="muted">${esc(l)}</span><span class="mono">${esc(v)}</span></div>`).join('')}</div></div>
      <div><div class="sec-t">Applications under this entity after merge (${appsA.length + appsB.length})</div><div class="stack-8" style="gap:5px">${appsA.concat(appsB).map(a => `<div class="row" style="justify-content:space-between;font-size:12.5px">${UI.board(a.board, { sm: true })}<span class="mono">${esc(a.id)}</span>${UI.stage(a.common)}</div>`).join('') || '<span class="faint">None yet</span>'}</div></div>
      ${real ? UI.callout('info', `${esc(B.id)} becomes a retired alias`, 'Unique IDs are never reused or changed, even when records merge (System #8). Searches for the old ID still find this golden record.', 'history') : UI.callout('info', 'No new ID is issued', `The incoming ${esc(q.b.board)} record ${esc(q.b.srcId)} is linked to ${esc(A.id)} as a source ID.`, 'link')}
    </div></div>`;
  return UI.ph({ title: 'Merge into one golden record', back: H('match/' + q.id), eyebrow: `${UI.uc(3)} <span class="mono">${esc(q.id)}</span>`, ref: REF('#2'), sub: `${esc(q.a.name)} (${q.a.board}) + ${esc(q.b.name)} (${q.b.board})` })
    + `<div class="mb">${UI.steps(['Compare', 'Choose surviving values', 'Preview & confirm'], 1)}</div>`
    + `<div class="grid g-32" style="align-items:start">
      ${UI.card({ title: 'Choose the surviving value for each attribute', icon: 'checkc', sub: 'System suggestion: keep the existing golden record’s value and fill gaps from the other record. Click a value to choose it.', actions: UI.btn('Accept all suggestions', { sm: true, kind: 'soft', icon: 'zap', act: 'mdm.acceptAll', data: { id: q.id } }), body: rows })}
      <div class="stack" style="position:sticky;top:76px">${UI.card({ title: 'Preview', icon: 'eye', body: preview })}
        ${UI.card({ title: 'Confirm merge', icon: 'merge', body: UI.field({ l: 'Remarks', k: 'mdm.mr.' + q.id, type: 'textarea', rows: 3, req: true, ph: 'e.g. Same PAN, GSTIN and plot number; the NABL lab is the in-house laboratory of the NABH hospital' }) + `<div class="mt-8">${UI.sys(`On confirm the system keeps <b>${esc(A.id)}</b>, moves ${appsB.length} application${appsB.length === 1 ? '' : 's'}${certsB.length ? ' and ' + certsB.length + ' certificate' + (certsB.length > 1 ? 's' : '') : ''}, cross-references every source ID and writes the audit trail.`)}</div>`,
          foot: `<div class="row" style="justify-content:flex-end">${UI.btn('Back', { go: H('match/' + q.id) })}${UI.btn('Approve merge', { kind: 'primary', icon: 'merge', act: 'mdm.doMerge', data: { id: q.id } })}</div>` })}</div></div>`;
}
App.act('mdm.choose', el => App.set(`mdm.c.${el.dataset.id}.${el.dataset.k}`, el.dataset.v));
App.act('mdm.acceptAll', el => { Object.keys(App.ui).filter(k => k.startsWith(`mdm.c.${el.dataset.id}.`)).forEach(k => delete App.ui[k]); App.render(); App.toast('System suggestions applied', 'ok'); });
function linkSource(q, choices, reason) {   /* "b" is a source record not yet in DB.entities: link its Board ID into the survivor */
  const a = DB.entity(q.a.entity), b = q.b, before = clone(a);
  DB.MATCH_ATTRS.forEach(k => { if (choices[k] === 'b' && b[k]) a[k] = b[k]; else if (!a[k] && b[k]) a[k] = b[k]; });
  let key = b.board; if (a.src[key]) { let n = 2; while (a.src[key + ' (' + n + ')']) n++; key = key + ' (' + n + ')'; }
  a.src[key] = b.srcId; if (!a.boards.includes(b.board)) a.boards.push(b.board);
  a.mergedFrom = (a.mergedFrom || []).concat(b.entity);
  const m = { id: 'MG-2026-' + String(400 + DB.mergeLog.length).padStart(4, '0'), t: App.nowISO(), by: ME(), survivor: a.id, merged: [b.entity], boards: a.boards.slice(), reason, status: 'Merged', before, choices, apps: [], certs: [], queueId: q.id, local: true, srcKey: key };
  a.history.unshift({ t: m.t, what: `Linked source record ${b.srcId} (${b.board}) into this golden record`, by: ME() });
  DB.mergeLog.unshift(m); DB.bump(); return m;
}
App.act('mdm.doMerge', el => {
  if (!['Pending review', 'Deferred'].includes((qById(el.dataset.id) || {}).status)) { App.toast('This pair already has a decision', 'warn'); return; }
  const q = qById(el.dataset.id), reason = (App.get('mdm.mr.' + q.id, '') || '').trim();
  if (!reason) { App.toast('Add your remarks', 'warn', 'Remarks are required and kept in the merge history'); return; }
  const A = sideRec(q.a), B = sideRec(q.b), real = !isSrc(q.b.entity);
  const choices = Object.fromEntries(DB.MATCH_ATTRS.map(k => [k, App.get(`mdm.c.${q.id}.${k}`, sugOf(A[k], B[k]))]));
  const bSnap = clone(Object.assign({}, q.b, real ? { src: B.src, crm: B.crm, qsetu: B.qsetu, created: B.created } : {}));
  const m = real ? DB.mergeEntities(A.id, B.id, { choices, reason, by: ME(), queueId: q.id }) : linkSource(q, choices, reason);
  if (!m) { App.toast('Merge failed', 'bad'); return; }
  const t = App.nowISO(); m.t = m.t || t; m.bSnap = bSnap; if (!m.srcKey) m.srcKey = q.b.board;
  const a = DB.entity(A.id); if (a.history[0] && !a.history[0].t) a.history[0].t = t;
  q.status = 'Merged'; q.decision = 'merge'; q.decidedBy = ME(); q.decidedAt = t; q.note = reason; q.mergeId = m.id; q.history.push({ t, by: ME(), what: 'Merged · ' + m.id, why: reason });
  const srcList = Object.entries(a.src).map(([k, v]) => `${k} ${v}`).join(' · ');
  App.audit({ module: 'Master data', action: `Merged duplicate records (${m.id})`, ref: `${a.id} ← ${q.b.entity}`, old: `${q.b.entity} · ${q.b.board}`, new: `${a.id} · Boards ${a.boards.join(' + ')} · “${reason}”` });
  App.sysAudit({ module: 'Master data', action: 'Cross-referenced every source ID to one Unique Entity ID', ref: a.id, new: srcList });
  if (real) App.sysAudit({ module: 'Master data', action: `Retired ${B.id} as an alias — IDs are never reused (System #8)`, ref: B.id, new: 'Alias of ' + a.id });
  if (m.apps && m.apps.length) App.sysAudit({ module: 'Master data', action: `Moved ${m.apps.length} application(s) and ${m.certs.length} certificate(s) under ${a.id}`, ref: a.id, new: m.apps.join(', ') });
  App.ui['mdm.just'] = m.id;
  App.toast('Merged into one golden record', 'ok', `${a.id} now holds ${a.boards.join(' + ')} · pair removed from the queue`);
  App.go(H('golden/' + a.id));
});
App.page('ds', 'match', { title: 'Match Review Queue', ref: '#1–2', render(p) {
  if (!p[0]) return queuePage();
  const q = qById(p[0]); if (!q) return UI.ph({ title: 'Pair not found', back: H('match') }) + UI.card({ body: UI.empty('copy', 'No such pair in the match queue', esc(p[0])) });
  return p[1] === 'merge' ? mergePage(q) : comparePage(q);
} });

/* ======================================================================
   #5 CROSS-REFERENCE EXPLORER · GOLDEN RECORD  ·  #3 UNMERGE
   ====================================================================== */
const hlJSON = o => { const s = JSON.stringify(o, null, 2); let out = '', last = 0;
  s.replace(/("(?:\\.|[^"\\])*")(\s*:)?|\b(null|true|false)\b/g, (m, str, colon, lit, idx) => { out += esc(s.slice(last, idx)); out += str ? (colon ? `<span class="k">${esc(str)}</span>${colon}` : `<span class="s">${esc(str)}</span>`) : `<span class="c">${lit}</span>`; last = idx + m.length; return m; });
  return out + esc(s.slice(last)); };
function xrefs(e) {
  const out = Object.entries(e.src || {}).map(([key, id]) => ({ kind: 'board', key, id, label: sysOf(key, id), sub: 'Board portal ID', board: boardOfKey(key), ic: 'building', tone: 'info' }));
  if (e.crm) out.push({ kind: 'crm', id: e.crm, label: 'Zoho CRM', sub: 'CRM account ID', ic: 'filter', tone: 'frozen' });
  if (e.qsetu) out.push({ kind: 'qsetu', id: e.qsetu, label: 'Q-Setu', sub: 'Q-Setu contact ID', ic: 'headset', tone: 'warn' });
  [['pan', 'PAN'], ['gstin', 'GSTIN'], ['cin', 'CIN'], ['udyam', 'Udyam registration'], ['hfr', 'ABDM HFR ID']].forEach(([k, l]) => { if (e[k]) out.push({ kind: 'reg', field: k, id: e[k], label: l, sub: 'Registration number · format-checked (A-09)', ic: 'key', tone: 'neutral' }); });
  (e.mergedFrom || []).forEach(id => { const x = DB.entity(id); if (x && x.status === 'Merged') out.push({ kind: 'alias', id, label: 'Retired Unique Entity ID', sub: 'Alias · never reused (System #8)', ic: 'history', tone: 'neutral' }); });
  return out;
}
function snapFor(e, key) {
  const ms = DB.mergeLog.filter(m => m.survivor === e.id && m.status !== 'Unmerged' && m.bSnap);
  const hit = ms.find(m => m.srcKey === key) || ms.find(m => m.bSnap.src && m.bSnap.src[key]);
  if (hit) return { s: hit.bSnap, t: hit.bSnap.created || hit.t };
  const first = DB.mergeLog.filter(m => m.survivor === e.id && m.before && m.status !== 'Unmerged').pop();
  return { s: first ? first.before : e, t: e.created };
}
function rawOf(e, x) {
  const org = DB.org(e.org) || {};
  if (x.kind === 'board') {
    const { s, t } = snapFor(e, x.key), d = DB.district(s.district) || {}, st = DB.state(s.state) || {}, c = s.contact || {}, b = x.board;
    const sys = x.label, recv = (t || '2024-01-01').slice(0, 10) + 'T0' + (4 + (x.id.length % 5)) + ':1' + (x.id.length % 6);
    let obj;
    if (b === 'NABL') obj = { lab_id: x.id, portal: sys, lab_name: s.name, address: { line1: s.addr, district: d.name || null, state: st.name || null, pincode: s.pin }, pan_no: s.pan || null, gstin: s.gstin || null, cin: s.cin || null, discipline: /^MC-/.test(x.id) ? 'Medical (ISO 15189)' : 'Testing (ISO/IEC 17025)', contact_person: { name: c.name, email: c.email, mobile: c.mobile }, last_modified: recv };
    else if (b === 'NABH') obj = { hco_id: x.id, hco_name: s.name, hfr_id: s.hfr || null, address_line: s.addr, city: d.name || null, state_code: st.code || null, pin: s.pin, pan: s.pan || null, gstin: s.gstin || null, cin: s.cin || null, programme: 'Hospitals', quality_manager: { name: c.name, email: c.email, phone: c.mobile }, updated_at: recv };
    else obj = { record_id: x.id, source: sys, organisation_name: s.name, address: s.addr, district: d.name || null, state: st.name || null, pin_code: s.pin, pan: s.pan || null, gstin: s.gstin || null, cin: s.cin || null, udyam_no: s.udyam || null, contact: { name: c.name, email: c.email, mobile: c.mobile }, modified_on: recv };
    return { sys, lock: 'From ' + sys + ' · read-only', recv, method: (DB.board(b) || {}).method || 'API', path: `raw/${sys.toLowerCase().replace(/[^a-z0-9]+/g, '_')}/${recv.slice(0, 4)}/${recv.slice(5, 7)}/${recv.slice(8, 10)}/${x.id.replace(/\//g, '_')}.json`, obj };
  }
  if (x.kind === 'crm') { const d = DB.district(e.district) || {}, st = DB.state(e.state) || {};
    return { sys: 'Zoho CRM', lock: 'From Zoho CRM · read-only', recv: '2026-11-30T10:02', method: 'API', path: `raw/zoho_crm/accounts/2026/11/30/${x.id}.json`, obj: { id: x.id, Account_Name: org.name || e.name, Account_Type: DB.certs.some(c => c.entity === e.id && c.status === 'Active') ? 'Customer' : 'Prospect', Industry: (DB.sector(e.sector) || {}).name, Billing_City: d.name, Billing_State: st.name, Billing_Code: e.pin, Region: ['27', '24', '30'].includes(e.state) ? 'West' : 'North', Owner: 'BD – ' + (['27', '24'].includes(e.state) ? 'West' : 'North') + ' zone', Phone: e.contact.mobile, Created_Time: (e.created || '2024-01-01') + 'T11:20:00+05:30', Modified_Time: '2026-11-28T16:05:00+05:30' } }; }
  if (x.kind === 'qsetu') { const c = e.contact || {}, [fn, ...ln] = String(c.name || '').replace(/^Dr\. /, '').split(' ');
    return { sys: 'Q-Setu (Zoho Desk)', lock: 'From Q-Setu · read-only', recv: '2026-11-30T10:06', method: 'API', path: `raw/q_setu/contacts/2026/11/30/${x.id}.json`, obj: { contactId: x.id, firstName: fn, lastName: ln.join(' '), email: c.email, phone: c.mobile, accountName: e.name, department: e.board, openTickets: DB.tickets.filter(t => t.entity === e.id && t.status !== 'Closed').length, createdTime: (e.created || '2024-01-01') + 'T09:00:00Z' } }; }
  if (x.kind === 'reg') { const fmt = { pan: /^[A-Z]{5}\d{4}[A-Z]$/, gstin: /^\d{2}[A-Z]{5}\d{4}[A-Z]\d[A-Z][0-9A-Z]$/, cin: /^[UL]\d{5}[A-Z0-9]{2}\d{4}[A-Z]{3}\d{6}$/, hfr: /^IN\d{10}$/, udyam: /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/ }[x.field];
    const seen = Object.entries(e.src).map(([k, v]) => sysOf(k, v)); if (x.field === 'gstin' && e.crm) seen.push('Zoho CRM');
    return { sys: x.label, lock: 'Stored and format-checked only · not verified with the registry (A-09)', recv: null, method: '—', path: `curated/entity/${e.id}/${x.field}`, obj: { identifier: x.label, value: x.id, format_check: fmt ? (fmt.test(x.id) ? 'passed' : 'failed') : 'n/a', registry_verification: 'not performed (A-09)', reported_by: seen, ...(x.field === 'gstin' ? { embedded_pan: x.id.slice(2, 12), state_code: x.id.slice(0, 2) } : {}) } }; }
  const m = DB.mergeLog.find(mm => mm.merged.includes(x.id) && mm.survivor === e.id);
  return { sys: 'DQI master data', lock: 'Native DQI record', recv: m && m.t, method: '—', path: `curated/entity_alias/${x.id}`, obj: { retired_id: x.id, status: 'Retired alias', alias_of: e.id, merge_id: m ? m.id : null, merged_on: m ? m.t : null, never_reused: true } };
}
App.act('mdm.raw', el => {
  const e = DB.entity(el.dataset.e), x = xrefs(e)[+el.dataset.i]; if (!x) return; const r = rawOf(e, x);
  App.audit({ module: 'Master data', action: 'Viewed source record as received', ref: `${x.id} (${r.sys})` });
  App.drawer({ title: 'Source record as received', sub: `${esc(x.label)} · <span class="mono">${esc(x.id)}</span>`, width: 620, body: `<div class="stack-14">
    <div class="row" style="flex-wrap:wrap">${UI.lock(r.lock)}${x.board ? UI.board(x.board) : ''}${UI.tag(x.kind === 'reg' ? 'Curated zone' : x.kind === 'alias' ? 'Master data' : 'Raw zone · unchanged', 'info', 'database')}</div>
    ${UI.kv([['Source system', esc(r.sys)], ['Received', r.recv ? App.fdt(r.recv) : '—'], ['Ingestion method', esc(r.method)], ['Stored at', `<span class="mono" style="font-size:11.5px">${esc(r.path)}</span>`]], 2)}
    <div><div class="sec-t">${x.kind === 'board' || x.kind === 'crm' || x.kind === 'qsetu' ? 'Payload as received' : 'Record'}</div><pre class="code mdm-json">${hlJSON(r.obj)}</pre></div>
    ${x.kind === 'board' || x.kind === 'crm' || x.kind === 'qsetu' ? UI.sys(`Stored unchanged in the raw zone, then mapped to the canonical model and checked by the data-quality rules on the way to the curated zone (System #1, #7). DQI never writes back to the source.`) : ''}
    ${x.kind === 'board' ? UI.sys(`Cross-referenced to <b>${esc(e.id)}</b> — every source ID points to one Unique Entity ID.`) : ''}</div>` });
});

function goldenList() {
  const sc = App.scope(), q = (App.get('mdm.gq', '') || '').trim().toLowerCase(), f = App.get('mdm.gf', 'all'), rt = App.get('mdm.gt', 'Organisation'), gb = App.get('mdm.gb', '');
  const appN = {}; sc.apps.forEach(a => { appN[a.entity] = (appN[a.entity] || 0) + 1; });
  const ppl = DB.people.filter(p => p.status !== 'Merged');
  const retired = DB.entities.filter(e => e.status === 'Merged').length + DB.people.filter(p => p.status === 'Merged').length;
  const kpis = `<div class="kpis">${UI.kpi({ label: 'Organisation golden records', value: App.num(sc.entities.length), icon: 'building', sub: 'Active Unique Entity IDs' })}${UI.kpi({ label: 'Assessor golden records', value: App.num(ppl.length), icon: 'users', tone: 'frozen', sub: 'Unique Person IDs' })}
    ${UI.kpi({ label: 'Linked to 2+ Boards', value: App.num(sc.entities.filter(e => e.boards.length > 1).length + ppl.filter(p => p.boards.length > 1).length), icon: 'layers', tone: 'info', sub: 'One record, several Boards' })}${UI.kpi({ label: 'Retired aliases', value: App.num(retired), icon: 'history', tone: 'warn', sub: 'IDs are never reused (System #8)' })}</div>`;
  const bar = UI.toolbar(UI.search('mdm.gq', rt === 'Assessor' ? 'Search person ID, name, mobile, email or Board ID…' : 'Search Unique Entity ID, name, PAN, GSTIN, HFR, Board or CRM ID…'),
    UI.select('mdm.gb', [['', 'All Boards']].concat(sc.boards.map(b => [b, b]))) + UI.seg('mdm.gt', [['Organisation', 'Organisations'], ['Assessor', 'Assessors']]) + UI.seg('mdm.gf', [['all', 'All'], ['multi', '2+ Boards'], ['merged', 'Merged']]));
  const srcN = e => Object.keys(e.src || e.srcIds || {}).length;
  const mergedCell = x => { const n = srcN(x), m = (x.mergedFrom || []).length; return `<b style="color:var(--${n > 1 ? 'green-d' : 'ink-3'})">${n}</b><small>${m ? m + ' merged in' : 'single source'}</small>`; };
  let rows, cols, total, go = null;
  if (rt === 'Assessor') {
    rows = ppl.filter(p => (!q || [p.id, p.name, p.email, p.mobile].concat(Object.values(p.srcIds)).join(' ').toLowerCase().includes(q)) && (!gb || p.boards.includes(gb)) && (f === 'all' || (f === 'multi' ? p.boards.length > 1 : (p.mergedFrom || []).length)))
      .sort((a, b) => (b.mergedFrom || []).length - (a.mergedFrom || []).length || b.boards.length - a.boards.length || a.id.localeCompare(b.id));
    cols = [{ l: 'Unique Person ID', w: '130px', r: p => `<span class="mono">${esc(p.id)}</span>` }, { l: 'Name', r: p => `<b>${esc(p.name)}</b><small>${esc(p.type)} · ${esc(p.city || '')}</small>` }, { l: 'Mobile', r: p => App.fv('contact', p.mobile) }, { l: 'Email', r: p => App.fv('contact', p.email) },
      { l: 'Boards linked', r: p => p.boards.map(b => UI.board(b, { sm: true })).join(' ') }, { l: 'Source records merged', al: 'r', r: mergedCell }];
  } else {
    const hay = e => [e.id, e.name, e.pan, e.gstin, e.hfr, e.cin, e.udyam, e.crm, e.qsetu].concat(Object.values(e.src)).join(' ').toLowerCase();
    rows = sc.entities.filter(e => (!q || hay(e).includes(q)) && (!gb || e.boards.includes(gb)) && (f === 'all' || (f === 'multi' ? e.boards.length > 1 : (e.mergedFrom || []).length)));
    const rank = e => (e.id === 'QE-00004521' ? 4 : 0) + ((e.mergedFrom || []).length ? 2 : 0) + (e.boards.length > 1 ? 1 : 0) + (e.seededDup ? 1 : 0);
    rows.sort((a, b) => rank(b) - rank(a) || a.id.localeCompare(b.id));
    cols = [{ l: 'Unique Entity ID', w: '130px', r: e => `<span class="mono">${esc(e.id)}</span>` }, { l: 'Name', r: e => `<b>${esc(e.name)}</b><small>${esc(e.type)} · ${esc((DB.district(e.district) || {}).name || '')}</small>` },
      { l: 'PAN', r: e => e.pan ? `<span class="mono" style="font-size:12px">${esc(e.pan)}</span>` : '<span class="faint">—</span>' }, { l: 'GSTIN', r: e => e.gstin ? `<span class="mono" style="font-size:12px">${esc(e.gstin)}</span>` : '<span class="faint">—</span>' },
      { l: 'Boards linked', r: e => `<span class="row" style="gap:4px;flex-wrap:wrap">${e.boards.map(b => UI.board(b, { sm: true })).join('')}</span>` }, { l: 'Source records merged', al: 'r', w: '120px', r: mergedCell },
      { l: 'Apps', al: 'r', w: '60px', r: e => App.num(appN[e.id] || 0) }, { l: '', w: '30px', r: () => UI.i('cr') }];
    go = e => H('golden/' + e.id);
  }
  total = rows.length;
  const aliases = q && rt !== 'Assessor' ? DB.entities.filter(e => e.status === 'Merged' && (e.id.toLowerCase().includes(q) || e.name.toLowerCase().includes(q))) : [];
  return UI.ph({ title: 'Golden Records', eyebrow: UI.uc(3), sub: 'Entity master list: one Unique Entity ID per organisation and one Unique Person ID per assessor, with every source record from each Board linked to it. Created automatically on upload and updated when records are merged.', actions: UI.btn('Matching run', { icon: 'refresh', go: H('run') }) + UI.btn('Match queue', { icon: 'copy', go: H('match') }) })
    + kpis + bar
    + (aliases.length ? `<div class="mb">${aliases.map(e => UI.callout('info', `${esc(e.id)} is a retired alias`, `It was merged into <a class="link" href="${H('golden/' + e.mergedInto)}">${esc(e.mergedInto)}</a>. The ID is kept so old references still resolve; it is never reused.`, 'history')).join('')}</div>` : '')
    + UI.card({ flush: true, body: UI.table({ rows, cols, rowGo: go, scroll: 620, empty: 'No golden record matches this search' }) })
    ;
}
function goldenPage(id) {
  const e = DB.entity(id);
  if (!e) return UI.ph({ title: 'Golden record not found', back: H('golden') }) + UI.card({ body: UI.empty('building', 'No entity with this ID', esc(id)) });
  if (e.status === 'Merged') return UI.ph({ title: esc(e.name), back: H('golden'), eyebrow: `<span class="mono">${esc(e.id)}</span> ${UI.chip('Retired alias', 'neutral')}`, ref: REF('#5 · #2') })
    + UI.callout('info', `${esc(e.id)} was merged into ${esc(e.mergedInto)}`, `Unique IDs are never reused or changed, even when records merge (System #8). This ID now resolves to the surviving golden record.`, 'history')
    + `<div class="mt">${UI.btn('Open ' + esc(e.mergedInto), { kind: 'primary', icon: 'ar', iconRight: true, go: H('golden/' + e.mergedInto) })}</div>`;
  const sc = App.scope(), org = DB.org(e.org) || {}, apps = sc.apps.filter(a => a.entity === e.id).sort((a, b) => b.received.localeCompare(a.received)), certs = sc.certs.filter(c => c.entity === e.id);
  const merges = DB.mergeLog.filter(m => m.survivor === e.id || m.merged.includes(e.id));
  const active = merges.filter(m => m.status === 'Merged' && m.before);
  const just = App.get('mdm.just', null), jm = just && merges.find(m => m.id === just && m.status === 'Merged');
  const xs = xrefs(e), d = DB.district(e.district) || {}, st = DB.state(e.state) || {};
  const result = jm ? `<div class="mdm-res"><div class="mdm-res-h">${UI.i('check')}<div><h2>Merged · one Unique Entity ID <span class="mono">${esc(e.id)}</span></h2><p>${esc(jm.id)} by ${esc(jm.by)} · ${App.fdt(jm.t)} · “${esc(jm.reason)}”</p></div><span style="flex:1"></span>${L360(e.id)}</div>
      <div class="stack-8">${UI.sys(`Kept <b>${esc(e.id)}</b> and cross-referenced ${xs.filter(x => x.kind !== 'reg').length} source IDs to it: ${Object.entries(e.src).map(([k, v]) => `${esc(sysOf(k, v))} <span class="mono">${esc(v)}</span>`).join(' · ')}${e.crm ? ` · CRM <span class="mono">${esc(e.crm)}</span>` : ''}${e.qsetu ? ` · Q-Setu <span class="mono">${esc(e.qsetu)}</span>` : ''}`, jm.t)}
        ${jm.merged.filter(x => !isSrc(x)).map(x => UI.sys(`<span class="mono">${esc(x)}</span> retired as an alias of ${esc(e.id)} — IDs are never reused (System #8)`, jm.t)).join('')}
        ${UI.sys(`${apps.length} applications from ${[...new Set(apps.map(a => a.board))].join(' + ')} now sit under the same entity — ${apps.map(a => `<span class="mono">${esc(a.id)}</span>`).join(', ')}. Leadership dashboards, Entity 360 and search use the golden record.`, jm.t)}</div></div>` : '';
  const golden = UI.kv([['Legal / display name', esc(e.name)], ['Organisation (A-08)', `${esc(org.name || '—')}<small class="faint mono" style="display:block">${esc(org.id || '')}</small>`], ['Address', esc(e.addr)], ['PIN code', `<span class="mono">${esc(e.pin)}</span>`],
    ['District (LGD)', `${esc(d.name || '')} <span class="faint mono">${esc(e.district)}</span>`], ['State (LGD)', `${esc(st.name || '')} <span class="faint mono">${esc(e.state)}</span>`], ['PAN', `<span class="mono">${esc(e.pan) || '—'}</span>`], ['GSTIN', `<span class="mono">${esc(e.gstin) || '—'}</span>`],
    ['CIN / Udyam', `<span class="mono">${esc(e.cin || e.udyam) || '—'}</span>`], ['ABDM HFR ID', `<span class="mono">${esc(e.hfr) || '—'}</span>`], ['Type · Sector', `${esc(e.type)} · ${esc((DB.sector(e.sector) || {}).nic || '')}`], ['Boards', e.boards.map(b => UI.board(b, { sm: true })).join(' ')]], 2);
  const srcWhy = x => { if (x.kind !== 'board') return '';
    const m = DB.mergeLog.find(mm => mm.survivor === e.id && mm.status !== 'Unmerged' && mm.bSnap && (mm.srcKey === x.key || (mm.bSnap.src && mm.bSnap.src[x.key])));
    const nm = (snapFor(e, x.key).s || {}).name || e.name;
    return `<small class="mdm-why">“${esc(nm)}” · ${m ? 'matched: ' + esc(m.reason || m.rule || 'steward decision') + ' · ' + esc(m.id) : 'original record of this golden record'}</small>`; };
  const xr = `<div class="mdm-xref">${xs.map((x, i) => `<button class="mdm-xr ${x.kind === 'alias' ? 'retired' : ''}" data-act="mdm.raw" data-e="${esc(e.id)}" data-i="${i}"><span class="mdm-xi tone-${x.tone}">${UI.i(x.ic)}</span><span><b>${esc(x.id)}</b><small>${esc(x.label)} · ${esc(x.sub)}</small>${srcWhy(x)}</span>${x.board ? UI.board(x.board, { sm: true }) : ''}${UI.i('cr')}</button>`).join('')}</div>`;
  const appsT = UI.table({ rows: apps, empty: 'No applications yet', cols: [{ l: 'Application', r: a => appL(a.id) + `<small>${a.native ? 'Native DQI record' : 'Board portal · ' + esc(a.srcId)}</small>` }, { l: 'Board', r: a => UI.board(a.board, { sm: true }) },
    { l: 'Scheme', r: a => esc((DB.scheme(a.scheme) || {}).name || a.scheme) }, { l: 'Stage', r: a => UI.stage(a.common) }, { l: 'Status', r: a => UI.chip(a.breach ? 'SLA breached' : a.status) }, { l: 'Received', r: a => App.fd(a.received) },
    { l: 'Origin', r: a => a.origEntity ? `<small>moved from</small><span class="mono" style="font-size:11.5px">${esc(a.origEntity)}</span>` : '<small>own record</small>' }] });
  const hist = merges.length ? UI.timeline(merges.flatMap(m => [m.status === 'Unmerged' ? { title: `Unmerged ${m.merged.join(', ')}`, sub: `“${esc(m.unmergeReason || '')}” · ${esc(m.id)}`, actor: m.unmergedBy, t: m.unmergedAt, tone: 'warn' } : null,
      { title: `${m.status === 'Auto-linked' ? 'Auto-linked' : 'Merged'} ${m.merged.map(x => isSrc(x) ? 'source record ' + (m.bSnap ? m.bSnap.srcId : x) : x).join(', ')} into ${m.survivor}`, sub: `“${esc(m.reason)}” · ${esc(m.id)} · Boards ${m.boards.join(' + ')}${m.status === 'Unmerged' ? ' · reversed' : ''}`, actor: m.by, t: m.t, tone: m.status === 'Unmerged' ? 'neutral' : 'ok' }].filter(Boolean)))
    : UI.empty('history', 'No merges yet', 'This golden record was created from a single source record.');
  const orgSites = DB.entities.filter(x => x.id !== e.id && x.status !== 'Merged' && (x.org === e.org || (e.pan && x.pan === e.pan)));
  const links = SITE_LINKS.filter(s => s.from === e.id || s.org === e.org);
  const sites = orgSites.length || links.length ? `<div class="stack-8">${orgSites.map(x => `<div class="mdm-xr" style="cursor:default"><span class="mdm-xi tone-info">${UI.i('building')}</span><span><b>${esc(x.id)}</b><small>${esc(x.name)} · ${x.org === e.org ? 'same Organisation' : 'same PAN · possible duplicate under review'}</small></span>${UI.board(x.board, { sm: true })}<a class="link" href="${H('golden/' + x.id)}">${UI.i('cr')}</a></div>`).join('')}
      ${links.filter(l => !orgSites.some(x => x.id === l.site)).map(l => `<div class="mdm-xr" style="cursor:default"><span class="mdm-xi tone-info">${UI.i('link')}</span><span><b>${esc(l.site)}</b><small>${esc(l.name)} · ${esc(l.srcId)} · separate Site, same Organisation${l.issued ? ' · new ID issued' : ''}</small></span>${UI.board(l.board, { sm: true })}</div>`).join('')}</div>`
    : `<p class="mdm-note">No other Sites share this Organisation (PAN / GSTIN).</p>`;
  const aud = DB.audit.filter(a => [e.id].concat(e.mergedFrom || []).some(x => String(a.ref || '').includes(x) || String(a.new || '').includes(x)) || merges.some(m => String(a.action).includes(m.id) || a.ref === m.queueId)).slice(0, 8);
  return UI.ph({ title: esc(e.name), back: H('golden'), eyebrow: `${UI.uc(3)} <span class="mono">${esc(e.id)}</span>`, ref: REF('#5 · #2–3'), sub: `${esc(e.type)} · ${esc(d.name || '')}, ${esc(st.name || '')} · golden record since ${App.fd(e.created)}`,
      actions: L360(e.id) + (active.length ? UI.btn('Unmerge…', { kind: 'danger-soft', icon: 'split', act: 'mdm.unmergeOpen', data: { id: active[0].id } }) : '') })
    + result
    + `<div class="grid g-21" style="align-items:start"><div class="stack">
        ${UI.card({ title: 'Golden record', icon: 'building', sub: 'Surviving values chosen by the data steward or the system', body: golden })}
        ${UI.card({ title: `Applications across Boards (${apps.length})`, icon: 'filetext', sub: apps.length ? [...new Set(apps.map(a => a.board))].map(b => `${b}: ${apps.filter(a => a.board === b).length}`).join(' · ') + (certs.length ? ` · ${certs.length} certificate${certs.length > 1 ? 's' : ''}` : '') : '', flush: true, body: appsT })}
        ${UI.card({ title: 'Merge history', icon: 'history', sub: 'Kept in full, including reversed merges (#3)', body: hist, actions: active.length > 1 ? active.map(m => UI.btn('Unmerge ' + m.id, { sm: true, kind: 'subtle', act: 'mdm.unmergeOpen', data: { id: m.id } })).join('') : '' })}
      </div><div class="stack">
        ${UI.card({ title: `Source IDs (${xs.length})`, icon: 'link', sub: 'Select a source ID to see the record as received', body: xr })}
        ${UI.card({ title: 'Organisation & Sites', icon: 'layers', sub: 'A shared PAN / GSTIN links Sites to one Organisation without merging them (A-08)', body: sites })}
        ${UI.card({ title: 'Audit trail', icon: 'shield', body: aud.length ? UI.timeline(aud.map(a => ({ title: esc(a.action), sub: esc([a.ref, a.new !== '—' ? a.new : ''].filter(Boolean).join(' · ')), actor: a.user, t: a.t }))) : UI.empty('shield', 'No entries yet', '') })}
      </div></div>`;
}
App.page('ds', 'golden', { title: 'Golden Records', ref: '#3, #5', render: p => p[0] ? goldenPage(p[0]) : goldenList() });

App.act('mdm.unmergeOpen', el => {
  const m = DB.mergeLog.find(x => x.id === el.dataset.id); if (!m) return;
  const apps = DB.apps.filter(a => a.origEntity && m.merged.includes(a.origEntity));
  App.modal({ title: 'Unmerge', sub: `${esc(m.id)} · merged ${App.fdt(m.t)} by ${esc(m.by)}`, size: 'md', body: `<div class="stack-14">
      ${UI.kv([['Merged record', m.merged.map(x => `<span class="mono">${esc(isSrc(x) && m.bSnap ? m.bSnap.srcId + ' (' + m.bSnap.board + ')' : x)}</span>`).join(', ')], ['Into golden record', `<span class="mono">${esc(m.survivor)}</span>`], ['Applications to move back', apps.length ? apps.map(a => `<span class="mono">${esc(a.id)}</span>`).join(', ') : 'None'], ['Original reason', `“${esc(m.reason)}”`]], 2)}
      ${UI.field({ l: 'Reason for unmerge', k: 'mdm.um.reason', type: 'textarea', rows: 3, req: true, ph: 'e.g. NABL confirmed the lab is a separate legal entity at the same address' })}
      ${UI.sys('The system restores the original records and their links (applications, certificates, invoices, tickets) and keeps the full merge history (#3).')}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Unmerge', { kind: 'danger', icon: 'split', act: 'mdm.unmerge', data: { id: m.id } }) });
});
App.act('mdm.unmerge', el => {
  const reason = (App.get('mdm.um.reason', '') || '').trim(); if (!reason) { App.toast('Add the reason for unmerge', 'warn'); return; }
  const before = DB.mergeLog.find(x => x.id === el.dataset.id), moved = DB.apps.filter(a => a.origEntity && before.merged.includes(a.origEntity)).map(a => a.id);
  const m = DB.unmerge(el.dataset.id, { reason, by: ME() }); if (!m) { App.toast('This merge cannot be reversed', 'bad'); return; }
  const t = App.nowISO(); m.unmergedAt = t; const a = DB.entity(m.survivor); if (a.history[0] && !a.history[0].t) a.history[0].t = t;
  const q = m.queueId && qById(m.queueId);
  if (q) { q.status = 'Pending review'; q.reopened = true; q.history.push({ t, by: ME(), what: 'Unmerged · back in the queue', why: reason }); delete q.mergeId; }
  delete App.ui['mdm.um.reason']; if (App.ui['mdm.just'] === m.id) delete App.ui['mdm.just'];
  App.audit({ module: 'Master data', action: `Unmerged ${m.id}`, ref: `${m.survivor} → ${m.merged.join(', ')}`, old: 'Merged', new: `Unmerged · “${reason}”` });
  App.sysAudit({ module: 'Master data', action: 'Restored original records and links; merge history kept', ref: m.merged.join(', '), new: moved.length ? 'Applications moved back: ' + moved.join(', ') : 'Source ID link removed' });
  App.closeModal();
  App.toast('Unmerged', 'ok', `${m.merged.filter(x => !isSrc(x)).join(', ') || 'Source record'} restored${moved.length ? ' with ' + moved.length + ' application' + (moved.length > 1 ? 's' : '') : ''} · history kept${q ? ' · pair back in the review queue' : ''}`);
  App.render();
});

/* ======================================================================
   #4 MATCH RULES (PoC 20.0) · MATCHING RUN (PoC 21.0)
   ====================================================================== */
const RULE_HIST = [{ v: 3, t: '2026-11-24T16:40', by: 'Vikram Sethi', note: 'Added “Similar name + same city” for assessors' }, { v: 2, t: '2026-10-02T15:10', by: 'Farhan Qureshi', note: 'Similar-name threshold 75 → 80% for organisations' }, { v: 1, t: '2026-08-21T11:30', by: 'Vikram Sethi', note: 'First rule set: same PAN / GSTIN / CIN, similar name + same city' }];
let DRAFT = null;
const draftRules = () => { if (!DRAFT) DRAFT = clone(DB.matchRuleList);
  return DRAFT.map(r => Object.assign({}, r, { thr: r.match === 'Similar' ? Math.max(50, Math.min(100, Math.round(+App.get('mdm.rl.thr.' + r.id, r.thr) || r.thr))) : r.thr, outcome: App.get('mdm.rl.out.' + r.id, r.outcome), active: App.get('mdm.rl.on.' + r.id, r.active) })); };
const IMPACT = {};
const impact = rules => { const k = JSON.stringify(rules) + '|' + DB.matchQueue.length + '|' + DB.rejectedPairs.size + '|' + DB.entities.filter(e => e.status === 'Merged').length + '|' + DB.people.filter(p => p.status === 'Merged').length;
  if (!IMPACT[k]) IMPACT[k] = DB.runMatching({ dry: true, rules }); return IMPACT[k]; };
const OUTC = { auto: 'Auto-merge', review: 'Send for review', none: 'No match (new golden record)' };
function rulesPage() {
  const d = draftRules(), dirty = JSON.stringify(d) !== JSON.stringify(DB.matchRuleList);
  const now = impact(DB.matchRuleList), nd = dirty ? impact(d) : now;
  const mv = {}; let mvN = 0; new Set(Object.keys(now.outcome).concat(Object.keys(nd.outcome))).forEach(k => { const a = now.outcome[k] || 'none', b = nd.outcome[k] || 'none'; if (a !== b) { mv[a + '>' + b] = (mv[a + '>' + b] || 0) + 1; mvN++; } });
  const cols = [
    { l: 'Rule name', r: r => `<b>${esc(r.name)}</b><small class="mono">${esc(r.id)}</small>` },
    { l: 'Record type', r: r => UI.tag(r.type, r.type === 'Assessor' ? 'frozen' : 'info', r.type === 'Assessor' ? 'user' : 'building') },
    { l: 'Fields to compare', r: r => `<span class="row" style="gap:4px;flex-wrap:wrap">${r.fields.map(f => `<span class="pill">${esc(MF[f])}</span>`).join('')}</span>` },
    { l: 'Match type', r: r => UI.tag(r.match, r.match === 'Exact' ? 'neutral' : 'warn') },
    { l: 'Similarity threshold', w: '150px', r: r => r.match === 'Similar' ? UI.field({ k: 'mdm.rl.thr.' + r.id, v: r.thr, type: 'number', suf: '%', attrs: 'data-live min="50" max="100" step="1" style="width:58px"' }) : '<span class="faint">exact · 100%</span>' },
    { l: 'Outcome', w: '190px', r: r => UI.select('mdm.rl.out.' + r.id, ['Auto-merge', 'Send for review'], { def: r.outcome }) },
    { l: 'Active', al: 'c', w: '70px', r: r => UI.toggle({ on: r.active, act: 'mdm.rlOn', data: { id: r.id } }) },
    { l: '', al: 'r', w: '70px', r: r => UI.btn('', { sm: true, kind: 'subtle', icon: 'edit', act: 'mdm.rlEdit', data: { id: r.id }, tip: 'Edit rule' }) }
  ];
  const tile = (l, a, b, tone) => `<div><small>${l}</small><b style="color:var(--${tone})">${b}</b><small>${dirty && a !== b ? (b > a ? '+' : '−') + Math.abs(b - a) + ' vs saved rules' : 'with the saved rules'}</small></div>`;
  return UI.ph({ title: 'Match Rules', eyebrow: `${UI.uc(3)} ${UI.tag('Rule-based matching · exact keys → similarity score → thresholds', 'info', 'sliders')}`, sub: `Rules that find duplicate organisations and assessors. Version v${RV.v} · saved ${App.fdt(RV.t)} by ${esc(RV.by)} · used in every matching run.`,
      actions: UI.btn('Add rule', { icon: 'plus', act: 'mdm.rlEdit', data: { id: '' } }) + (dirty ? UI.btn('Discard changes', { act: 'mdm.rReset' }) : '') + UI.btn(`Save as v${RV.v + 1}`, { kind: 'primary', icon: 'check', act: 'mdm.rSave', disabled: !dirty }) })
    + (LAST.rules ? `<div class="stack-8 mb">${lastSys('rules')}</div>` : '')
    + UI.card({ title: 'Rule list', icon: 'list', flush: true, cls: 'mb', sub: `${d.filter(r => r.active).length} of ${d.length} rules active${dirty ? ' · unsaved changes' : ''}`, body: UI.table({ rows: d, cols, rowCls: r => r.active ? '' : 'mdm-off' }) })
    + `<div class="grid g2" style="align-items:start"><div class="stack">
        ${UI.card({ title: 'How a matching run applies the rules', icon: 'info', body: `<div class="stack-8">${UI.sys('<b>Exact</b> rules need every listed field to be identical (PAN, GSTIN, CIN, mobile, city).')}${UI.sys('<b>Similar</b> rules compare name and address by similarity — the score must reach the threshold — and the other listed fields must be identical.')}${UI.sys('If any <b>auto-merge</b> rule fires the records are merged into one golden record; otherwise a <b>review</b> rule sends the pair to the data steward; with no rule the record becomes a new golden record.')}${UI.sys('Organisations are compared across Boards. A pair the steward rejected is never suggested again.')}</div>` })}
        ${UI.card({ title: 'Version history', icon: 'history', body: UI.timeline(RULE_HIST.map(h => ({ title: `v${h.v} · ${esc(h.note)}`, actor: h.by, t: h.t }))) })}
      </div><div class="stack">
        ${UI.card({ title: 'If matching ran now', icon: 'zap', sub: `Dry run over all golden records and assessors with the ${dirty ? 'edited' : 'saved'} rules — nothing is changed`, body: `<div class="mdm-mv">${tile('Would auto-merge', now.auto, nd.auto, 'green')}${tile('Would go to review', now.review, nd.review, 'amber')}<div><small>Pairs that change outcome</small><b>${mvN}</b><small>${dirty ? 'saved → edited rules' : 'edit a rule to compare'}</small></div></div>
          ${mvN ? `<div class="mdm-keys mt">${Object.entries(mv).sort((a, b) => b[1] - a[1]).map(([k, n]) => { const [a, b] = k.split('>'); return `<div class="mdm-key">${UI.i('ar')}<span><b>${n} pair${n > 1 ? 's' : ''}</b> move from “${OUTC[a]}” to “${OUTC[b]}”</span></div>`; }).join('')}</div>` : ''}
          <div class="mt">${UI.btn('Go to Matching Run', { sm: true, kind: 'soft', icon: 'refresh', go: H('run') })}</div>` })}
        ${UI.card({ title: 'Match score weights', icon: 'sliders', sub: 'Score shown to the steward on the compare screen', body: `<table class="mdm-bk"><tbody>${DB.matchRules.fuzzy.map(([k, l, w]) => `<tr><td>${esc(l)}</td><td class="r"><b>${w}</b></td></tr>`).join('')}</tbody></table>` })}
      </div></div>`;
}
App.act('mdm.rlOn', el => App.set('mdm.rl.on.' + el.dataset.id, el.checked));
App.act('mdm.rReset', () => { DRAFT = null; Object.keys(App.ui).filter(k => k.startsWith('mdm.rl.')).forEach(k => delete App.ui[k]); App.render(); });
App.act('mdm.rlEdit', el => {
  draftRules(); const r = DRAFT.find(x => x.id === el.dataset.id) || { id: '', name: '', type: 'Organisation', fields: ['name', 'city'], match: 'Similar', thr: 80, outcome: 'Send for review', active: true };
  App.ui['mdm.re.name'] = r.name; App.ui['mdm.re.type'] = r.type; App.ui['mdm.re.match'] = r.match; App.ui['mdm.re.thr'] = r.thr; App.ui['mdm.re.out'] = r.outcome;
  Object.keys(MF).forEach(f => { App.ui['mdm.re.f.' + f] = r.fields.includes(f); });
  App.modal({ title: r.id ? 'Edit match rule' : 'Add match rule', sub: r.id ? esc(r.id) : 'New rule · used in every matching run once saved', body: `<div class="form-grid">
      ${UI.field({ l: 'Rule name', k: 'mdm.re.name', req: true, cls: 'full', ph: 'e.g. Same PAN + similar name' })}
      ${UI.field({ l: 'Record type', k: 'mdm.re.type', opts: ['Organisation', 'Assessor'] })}${UI.field({ l: 'Match type', k: 'mdm.re.match', opts: ['Exact', 'Similar'] })}
      <div class="field full"><span class="lbl">Fields to compare</span><div class="row" style="flex-wrap:wrap;gap:6px 16px">${Object.keys(MF).map(f => UI.check({ k: 'mdm.re.f.' + f, l: MF[f][0].toUpperCase() + MF[f].slice(1) })).join('')}</div><span class="hint">Organisations: PAN, GSTIN, CIN, name, address, city · Assessors: name, city, mobile</span></div>
      ${UI.field({ l: 'Similarity threshold', k: 'mdm.re.thr', type: 'number', suf: '%', hint: 'Used for name / address in Similar rules' })}${UI.field({ l: 'Outcome', k: 'mdm.re.out', opts: ['Auto-merge', 'Send for review'] })}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn(r.id ? 'Update rule' : 'Add rule', { kind: 'primary', icon: 'check', act: 'mdm.rlSave', data: { id: r.id } }) });
});
App.act('mdm.rlSave', el => {
  const name = (App.get('mdm.re.name', '') || '').trim(), type = App.get('mdm.re.type', 'Organisation'), fields = Object.keys(MF).filter(f => App.get('mdm.re.f.' + f, false) && MF_OF[type].includes(f));
  if (!name) { App.toast('Give the rule a name', 'warn'); return; } if (!fields.length) { App.toast('Choose at least one field for ' + type.toLowerCase() + 's', 'warn'); return; }
  const r = { name, type, fields, match: App.get('mdm.re.match', 'Exact'), thr: Math.max(50, Math.min(100, Math.round(+App.get('mdm.re.thr', 80) || 80))), outcome: App.get('mdm.re.out', 'Send for review'), active: true };
  if (r.match === 'Exact') r.thr = 100;
  const ex = DRAFT.find(x => x.id === el.dataset.id);
  if (ex) { Object.assign(ex, r, { active: ex.active }); ['thr', 'out'].forEach(k => delete App.ui['mdm.rl.' + k + '.' + ex.id]); }
  else DRAFT.push(Object.assign({ id: 'MR-' + String(Math.max(...DRAFT.map(x => +x.id.slice(3))) + 1).padStart(2, '0') }, r));
  App.closeModal(); App.toast(ex ? 'Rule updated' : 'Rule added', 'ok', `Save as v${RV.v + 1} to use it in matching runs`); App.render();
});
App.act('mdm.rSave', () => {
  const d = draftRules(), old = DB.matchRuleList, changes = [];
  d.forEach(r => { const o = old.find(x => x.id === r.id); if (!o) { changes.push(`added “${r.name}”`); return; }
    if (o.active !== r.active) changes.push(`“${r.name}” ${r.active ? 'activated' : 'deactivated'}`); if (o.thr !== r.thr) changes.push(`“${r.name}” threshold ${o.thr} → ${r.thr}%`); if (o.outcome !== r.outcome) changes.push(`“${r.name}” outcome → ${r.outcome}`);
    if (o.name !== r.name || o.type !== r.type || o.match !== r.match || o.fields.join() !== r.fields.join()) changes.push(`“${r.name}” definition changed`); });
  const now = impact(old), nd = impact(d);
  DB.matchRuleList.splice(0, DB.matchRuleList.length, ...clone(d)); DRAFT = null; Object.keys(App.ui).filter(k => k.startsWith('mdm.rl.')).forEach(k => delete App.ui[k]);
  RV.v++; RV.t = App.nowISO(); RV.by = ME(); RULE_HIST.unshift({ v: RV.v, t: RV.t, by: ME(), note: changes.join('; ') || 'Saved' });
  App.audit({ module: 'Match rules', action: `Saved match rules v${RV.v}`, ref: 'Rule-based matching', old: 'v' + (RV.v - 1), new: changes.join('; ') });
  App.sysAudit({ module: 'Master data', action: `Match rules v${RV.v} will be used in every matching run`, ref: `${DB.matchRuleList.filter(r => r.active).length} active rules`, new: `If run now: ${nd.auto} auto-merge · ${nd.review} review` });
  setLast('rules', [`Saved <b>v${RV.v}</b> (${esc(changes.join('; ') || 'no changes')}). Every matching run from now on uses these rules — after each upload and on “Run now”. If matching ran now: ${nd.auto} pair${nd.auto === 1 ? '' : 's'} would auto-merge (was ${now.auto}) and ${nd.review} would go to review (was ${now.review}).`]);
  App.toast(`Match rules v${RV.v} saved`, 'ok', 'Used in every matching run · recorded in the audit log'); App.render();
});
App.page('ds', 'rules', { title: 'Match Rules', ref: '#4 · PoC 20.0', render: rulesPage });

function runPage() {
  const r = lastRun(), busy = App.get('mdm.running', false), runs = DB.matchRuns.slice().sort((a, b) => b.t.localeCompare(a.t));
  const tg = x => x.trigger === 'upload' ? UI.tag('Upload' + (x.board ? ' · ' + x.board : ''), 'info', 'upload') : UI.tag('Manual', 'neutral', 'play');
  const mergedList = r && r.merges.length ? `<div class="mdm-xref">${r.merges.map(m => { const e = m.type === 'Assessor' ? DB.person(m.survivor) : DB.entity(m.survivor);
      return `<${m.type === 'Assessor' ? 'div' : 'a'} class="mdm-xr" ${m.type === 'Assessor' ? '' : `href="${H('golden/' + m.survivor)}"`}><span class="mdm-xi tone-ok">${UI.i('merge')}</span><span><b>${esc(m.survivor)} ← ${esc(m.merged)}</b><small>${esc(e ? e.name : '')} · rule “${esc(m.rule)}” · ${esc(m.reason)}</small></span>${(e ? e.boards : []).map(b => UI.board(b, { sm: true })).join('')}${m.type === 'Assessor' ? '' : UI.i('cr')}</${m.type === 'Assessor' ? 'div' : 'a'}>`; }).join('')}</div>` : `<p class="mdm-note">No pair was auto-merged in this run.</p>`;
  const queuedList = r && r.queued.length ? `<div class="mdm-xref">${r.queued.map(id => { const q = qById(id); if (!q) return ''; return `<a class="mdm-xr" href="${'#/ds/match/' + id}"><span class="mdm-xi tone-warn">${UI.i('copy')}</span><span><b>${esc(id)} · ${esc(q.status)}</b><small>${esc(q.a.name)} ↔ ${esc(q.b.name)} · ${esc(q.reason)}</small></span>${[...new Set([q.a.board, q.b.board])].map(b => UI.board(b, { sm: true })).join('')}${UI.i('cr')}</a>`; }).join('')}</div>` : `<p class="mdm-note">No pair was sent for review in this run.</p>`;
  const active = DB.matchRuleList.filter(x => x.active), ex = active.filter(x => x.match === 'Exact'), si = active.filter(x => x.match === 'Similar');
  const steps = flow([
    ['Records', 'inbox', ['After every data upload<small>new organisations & assessors</small>', '“Run now”<small>all golden records</small>']],
    ['Exact keys', 'key', ex.map(x => `${esc(x.name)}<small>${x.type} → ${x.outcome}</small>`)],
    ['Similarity score', 'percent', si.map(x => `${esc(x.name)}<small>≥ ${x.thr}% → ${x.outcome}</small>`)],
    ['Thresholds → outcome', 'filter', ['Auto-merge rule fired<small>merged into one golden record</small>', 'Review rule fired<small>sent to the data steward</small>', 'No rule fired<small>new golden record</small>']]
  ]);
  return UI.ph({ title: 'Matching Run', eyebrow: `${UI.uc(3)} ${UI.tag('Rule-based matching · exact keys → similarity score → thresholds', 'info', 'sliders')}`, sub: 'Duplicate matching runs automatically after every data upload. Run it here at any time — the active match rules are applied to all golden records and assessors.',
      actions: UI.btn('Match rules', { icon: 'sliders', go: H('rules') }) + UI.btn(busy ? 'Running…' : 'Run now', { kind: 'primary', icon: busy ? 'refresh' : 'play', act: 'mdm.runNow', disabled: busy, cls: busy ? 'loading' : '' }) })
    + (busy ? `<div class="mb">${UI.sys(`Matching ${App.num(DB.entities.filter(e => e.status !== 'Merged').length)} golden records and ${DB.people.filter(p => p.status !== 'Merged').length} assessors with ${active.length} active rules (v${RV.v})…`)}</div>` : '')
    + (r ? `<div class="kpis">${UI.kpi({ label: 'Records checked', value: App.num(r.checked), icon: 'database', tone: 'info', sub: `Last run ${App.fdt(r.t)}` })}${UI.kpi({ label: 'Auto-merged', value: r.autoMerged, icon: 'merge', tone: 'ok', sub: 'by auto-merge rules' })}${UI.kpi({ label: 'Sent for review', value: r.review, icon: 'copy', tone: r.review ? 'warn' : 'ok', sub: 'pairs for the data steward' })}${UI.kpi({ label: 'New golden records', value: r.newGolden, icon: 'building', tone: 'frozen', sub: 'no match found' })}</div>` : '')
    + (r ? UI.card({ title: `Last run · ${App.fdt(r.t)}`, icon: 'refresh', cls: 'mb', sub: `${esc(r.id)} · ${r.trigger === 'upload' ? 'after the ' + esc(r.board || '') + ' data upload' : 'manual run'} by ${esc(r.by)} · match rules v${r.rulesV}`,
        body: `<div class="grid g2" style="align-items:start"><div><div class="sec-t">Auto-merged (${r.merges.length || r.autoMerged})</div>${mergedList}</div><div><div class="sec-t">Sent to the data steward (${r.queued.length})</div>${queuedList}</div></div>` }) : '')
    + UI.card({ title: 'How a run works', icon: 'route', cls: 'mb', body: steps })
    + UI.card({ title: 'Run history', icon: 'history', flush: true, sub: 'Manual runs and runs triggered by data uploads', body: UI.table({ rows: runs, cols: [
      { l: 'Run', r: x => `<span class="mono">${esc(x.id)}</span>` }, { l: 'Date & time', r: x => `${App.fdt(x.t)}<small>${App.ago(x.t)}</small>` }, { l: 'Trigger', r: tg }, { l: 'By', r: x => esc(x.by) }, { l: 'Rules', r: x => 'v' + x.rulesV },
      { l: 'Checked', al: 'r', r: x => App.num(x.checked) }, { l: 'Auto-merged', al: 'r', r: x => `<b style="color:var(--green-d)">${x.autoMerged}</b>` }, { l: 'Sent for review', al: 'r', r: x => `<b style="color:var(--amber-ink)">${x.review}</b>` }, { l: 'New golden', al: 'r', r: x => x.newGolden }] }) });
}
App.act('mdm.runNow', () => {
  if (App.get('mdm.running', false)) return; App.set('mdm.running', true);
  setTimeout(() => {
    const res = DB.runMatching({ trigger: 'manual', by: ME() }); App.ui['mdm.running'] = false;
    App.audit({ module: 'Master data', action: 'Ran duplicate matching manually', ref: res.id, new: `${res.checked} checked · ${res.autoMerged} auto-merged · ${res.review} sent for review` });
    App.toast('Matching run complete', 'ok', `${res.autoMerged} auto-merged · ${res.review} sent to the data steward`); App.render();
  }, 900);
});
App.page('ds', 'run', { title: 'Matching Run', ref: 'PoC 21.0', render: runPage });

/* ======================================================================
   #6 PEOPLE GOLDEN RECORDS (Go-Live; A-18)
   ====================================================================== */
const pCmp = (a, b) => {
  const ids = p => Object.entries(p.srcIds).map(([k, v]) => `${k} ${v}`).join(' · ');
  const rows = [['Name', a.name, b.name, a.name === b.name ? 'm' : norm(a.name).filter(t => norm(b.name).includes(t)).length >= 1 ? 's' : 'd'], ['Email', a.email, b.email, a.email === b.email ? 'm' : 'd'], ['Mobile', a.mobile, b.mobile, a.mobile === b.mobile ? 'm' : 'd'],
    ['Board-wise IDs', ids(a), ids(b), 'b'], ['State', (DB.state(a.state) || {}).name, (DB.state(b.state) || {}).name, a.state === b.state ? 'm' : 'd'], ['Role', a.type, b.type, a.type === b.type ? 'm' : 's']];
  return `<div class="mdm-pcmp">${rows.map(([l, va, vb, st]) => { const [lab, tone, ic] = MK[st], cls = { m: 't-m', s: 't-s', d: 't-d' }[st] || '';
    const fv = (g, v) => l === 'Email' || l === 'Mobile' ? App.fv('contact', v) : esc(v);
    return `<div class="mdm-at">${l}</div><div class="mdm-v ${cls}">${fv(l, va)}</div><div class="mdm-mk tone-${tone}">${UI.i(ic)}${st === 'b' ? 'Different Boards' : lab}</div><div class="mdm-v ${cls}">${fv(l, vb)}</div>`; }).join('')}</div>`;
};
function peoplePage() {
  const tab = App.get('mdm.ptab', 'dup'), pend = PQ().filter(q => q.status === 'Pending review'), done = PQ().filter(q => q.status !== 'Pending review');
  const asg = {}; DB.apps.forEach(a => { asg[a.assessor] = (asg[a.assessor] || 0) + 1; });
  let body;
  if (tab === 'dup' || tab === 'done') {
    const list = tab === 'dup' ? pend : done;
    body = list.length ? `<div class="stack">${list.map(q => { const a = DB.person(q.a.person), b = DB.person(q.b.person);
      return `<div class="mdm-pcard"><div class="mdm-pcard-h"><span class="mono">${esc(q.id)}</span><span class="mdm-sc"><b>${q.score}</b>${meter(q.score / 100, BAND[bandOf(q.score, DB.matchRules)][1])}</span><span class="muted" style="font-size:12.5px">${esc(q.reason)}</span><span class="mdm-sp"></span>${q.status === 'Pending review' ? '' : UI.chip(q.status, q.status === 'Merged' ? 'ok' : 'neutral')}</div>
        <div class="mdm-pcmp"><div class="mdm-at" style="background:var(--sunk)"></div><div style="background:var(--sunk)"><b class="mono">${esc(a.id)}</b>&nbsp;${a.boards.map(x => UI.board(x, { sm: true })).join('')}</div><div style="background:var(--sunk)"></div><div style="background:var(--sunk)"><b class="mono">${esc(b.id)}</b>&nbsp;${b.boards.map(x => UI.board(x, { sm: true })).join('')}</div></div>
        ${pCmp(a, b)}
        <div class="mdm-pcard-f">${q.status === 'Pending review' ? UI.btn('Reject', { sm: true, act: 'mdm.pOpen', data: { id: q.id, v: 'not' } }) + UI.btn('Approve merge', { sm: true, kind: 'primary', icon: 'merge', act: 'mdm.pOpen', data: { id: q.id, v: 'merge' } }) : `<span class="mdm-note">${esc(q.decidedBy)} · ${App.fdt(q.decidedAt)} · “${esc(q.note)}”</span>`}</div></div>`; }).join('')}</div>`
      : UI.card({ body: UI.empty('user', tab === 'dup' ? 'No possible duplicate people waiting' : 'No decisions yet', '') });
  } else {
    const q = (App.get('mdm.pq', '') || '').toLowerCase();
    const rows = DB.people.filter(p => p.status !== 'Merged' && (!q || [p.id, p.name, p.email, p.mobile].concat(Object.values(p.srcIds)).join(' ').toLowerCase().includes(q))).sort((a, b) => b.boards.length - a.boards.length || a.id.localeCompare(b.id));
    body = UI.toolbar(UI.search('mdm.pq', 'Search person ID, name, email, mobile or Board ID…')) + UI.card({ flush: true, body: UI.table({ rows, scroll: 620, cols: [
      { l: 'Unique Person ID', r: p => `<span class="mono">${esc(p.id)}</span>` }, { l: 'Name', r: p => `<b>${esc(p.name)}</b><small>${esc(p.type)}</small>` }, { l: 'Boards', r: p => p.boards.map(b => UI.board(b, { sm: true })).join(' ') },
      { l: 'Board-wise IDs', r: p => Object.entries(p.srcIds).map(([k, v]) => `<span class="mono" style="font-size:11.5px;display:block">${esc(v)}</span>`).join('') }, { l: 'Email · mobile', r: p => `${App.fv('contact', p.email)}<small>${App.fv('contact', p.mobile)}</small>` },
      { l: 'State', r: p => esc((DB.state(p.state) || {}).name || '') }, { l: 'Assessments', al: 'r', r: p => App.num(asg[p.id] || 0) }] }) });
  }
  return UI.ph({ title: 'People Golden Records', eyebrow: UI.golive(), sub: 'De-duplicate assessors, technical experts and staff across Boards so each person has one Unique Person ID — used by the GIS assessor coverage layer and the repeated-pairing flags (A-18).' })
    + (LAST.people ? `<div class="stack-8 mb">${lastSys('people')}</div>` : '')
    + `<div class="kpis">${UI.kpi({ label: 'Person golden records', value: App.num(DB.people.filter(p => p.status !== 'Merged').length), icon: 'users' })}${UI.kpi({ label: 'Across 2+ Boards', value: App.num(DB.people.filter(p => p.status !== 'Merged' && p.boards.length > 1).length), icon: 'layers', tone: 'info' })}${UI.kpi({ label: 'Possible duplicates', value: pend.length, icon: 'copy', tone: pend.length ? 'warn' : 'ok' })}${UI.kpi({ label: 'Merged', value: PEOPLE_LOG.length, icon: 'merge', tone: 'ok' })}</div>`
    + UI.tabs('mdm.ptab', [['dup', 'Possible duplicates', pend.length], ['list', 'Person golden records'], ['done', 'Decided', done.length]]) + body;
}
App.act('mdm.pOpen', el => {
  const q = PQ().find(x => x.id === el.dataset.id), a = DB.person(q.a.person), b = DB.person(q.b.person), v = el.dataset.v;
  const pick = (k, l) => a[k] === b[k] ? '' : `<div class="field"><span class="lbl">Surviving ${l}</span><div class="seg">${[a, b].map((p, i) => `<button class="${App.get('mdm.pc.' + k, 'a') === (i ? 'b' : 'a') ? 'on' : ''}" data-act="mdm.pPick" data-k="${k}" data-v="${i ? 'b' : 'a'}" data-id="${q.id}" data-m="${v}">${esc(p[k])}</button>`).join('')}</div></div>`;
  App.modal({ title: v === 'merge' ? 'Approve merge of person records' : 'Reject · not a match', sub: `${esc(a.name)} (${a.boards.join(', ')}) · ${esc(b.name)} (${b.boards.join(', ')})`, keep: true, body: `<div class="stack-14">
      ${v === 'merge' ? `${UI.kv([['Unique Person ID kept', `<span class="mono">${esc(a.id)}</span>`], ['Retired alias', `<span class="mono">${esc(b.id)}</span> · never reused`], ['Boards after merge', [...new Set(a.boards.concat(b.boards))].map(x => UI.board(x, { sm: true })).join(' ')], ['Board-wise IDs', Object.values(Object.assign({}, a.srcIds, b.srcIds)).map(x => `<span class="mono">${esc(x)}</span>`).join(', ')]], 2)}${pick('name', 'name')}${pick('email', 'email')}` : ''}
      ${UI.field({ l: 'Remarks', k: 'mdm.pr.' + q.id, type: 'textarea', rows: 2, req: true, ph: v === 'merge' ? 'e.g. Same mobile number; confirmed with NABH that it is the same assessor' : 'e.g. Different people with similar names' })}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn(v === 'merge' ? 'Approve merge' : 'Reject', { kind: 'primary', icon: v === 'merge' ? 'merge' : 'check', act: 'mdm.pDo', data: { id: q.id, v } }) });
});
App.act('mdm.pPick', el => { App.ui['mdm.pc.' + el.dataset.k] = el.dataset.v; App.actions['mdm.pOpen']({ dataset: { id: el.dataset.id, v: el.dataset.m } }); });
App.act('mdm.pDo', el => {
  const q = PQ().find(x => x.id === el.dataset.id), v = el.dataset.v, why = (App.get('mdm.pr.' + q.id, '') || '').trim();
  if (!why) { App.toast('Add your remarks', 'warn', 'Remarks are required'); return; }
  const a = DB.person(q.a.person), b = DB.person(q.b.person), t = App.nowISO();
  q.decidedBy = ME(); q.decidedAt = t; q.note = why;
  if (v === 'merge') {
    mergePerson(a, b, { by: ME(), reason: why, choices: { name: App.get('mdm.pc.name', 'a'), email: App.get('mdm.pc.email', 'a') } });
    const n36 = DB.apps.filter(x => x.assessor === a.id && x.received >= DB.add(DB.TODAY, -1095)).length;
    q.status = 'Merged'; q.decision = 'merge'; q.history.push({ t, by: ME(), what: 'Approved merge', why });
    App.audit({ module: 'Master data', action: 'Approved merge of person records', ref: `${a.id} ← ${b.id}`, old: `${b.id} (${b.boards.join(', ')})`, new: `${a.id} · ${a.boards.join(' + ')} · “${why}”` });
    setLast('people', [`<b>${esc(a.name)}</b> is now one person <span class="mono">${esc(a.id)}</span> across ${a.boards.join(' + ')} (Board IDs ${Object.values(a.srcIds).map(esc).join(', ')}). <span class="mono">${esc(b.id)}</span> is kept as a retired alias.`,
      `The GIS assessor-coverage layer and the repeated-pairing flag rule now count this person once across Boards — ${n36} assessment${n36 === 1 ? '' : 's'} in the last 36 months.`]);
    App.toast('Person records merged', 'ok', `${a.id} now covers ${a.boards.join(' + ')}`);
  } else { q.status = 'Rejected'; q.decision = 'not'; DB.rejectedPairs.add(pairKey(q.a.person, q.b.person)); q.history.push({ t, by: ME(), what: 'Rejected · not a match', why }); App.audit({ module: 'Master data', action: 'Rejected duplicate (not a match)', ref: q.id, new: `${q.a.person} ≠ ${q.b.person} · “${why}”` }); App.toast('Rejected · not a match', 'ok', 'This pair will not be suggested again'); }
  ['name', 'email'].forEach(k => delete App.ui['mdm.pc.' + k]);
  App.closeModal(); App.render();
});
App.page('ds', 'people', { title: 'People Records', ref: '#6', render: peoplePage });

/* ======================================================================
   #7 REFERENCE MASTERS & CODE-LIST MAPPING
   ====================================================================== */
const MASTER_V = { std: 3, lgd: 12, nic: 2 };
function mastersPage(only) {
  const tab = only || App.get('mdm.mtab', 'bs');
  let body = '';
  const edit = (type, code, name) => UI.btn('Edit', { sm: true, kind: 'subtle', icon: 'edit', act: 'mdm.mEdit', data: { t: type, code, name } });
  if (tab === 'bs') {
    const tsOf = sc => { const t = DB.structure(sc.board, sc.id); return t ? `<span class="mono">${esc(t.id)}</span> <small class="faint">v${t.version}${t.scheme ? '' : ' · Board default'}</small>` : '<span class="faint">—</span>'; };
    body = `<div class="grid g-12" style="align-items:start">${UI.card({ title: 'Boards & divisions', sub: `${DB.boards.length} · used in every filter, form and access rule`, flush: true, body: UI.table({ rows: DB.boards, cols: [
        { l: 'Code', r: b => UI.board(b.id, { sm: true }) }, { l: 'Name', r: b => `<b>${esc(b.full)}</b><small>${esc(b.kind)} · ${esc(b.portal)}</small>` }, { l: 'Ingestion', r: b => esc(b.method) }, { l: 'Schemes', al: 'r', r: b => App.num(DB.schemes.filter(s => s.board === b.id).length) }] }) })}
      ${UI.card({ title: 'Schemes & programmes', sub: `${DB.schemes.length} schemes · each linked to a standard and a tracking structure`, flush: true, body: UI.table({ rows: DB.schemes, scroll: 560, cols: [
        { l: 'Code', r: x => `<span class="mono">${esc(x.id)}</span>` }, { l: 'Scheme', r: x => `<b>${esc(x.name)}</b>` }, { l: 'Board', r: x => UI.board(x.board, { sm: true }) }, { l: 'Standard', r: x => esc(x.std || '—') }, { l: 'Tracking structure', r: tsOf }] }) })}</div>`;
  } else if (tab === 'std') {
    const stds = [...new Set(DB.schemes.map(s => s.std))].map(std => ({ std, schemes: DB.schemes.filter(s => s.std === std) }));
    body = UI.card({ flush: true, sub: `${stds.length} standards · version ${MASTER_V.std}`, body: UI.table({ rows: stds, cols: [{ l: 'Standard', r: r => `<b>${esc(r.std)}</b>` }, { l: 'Used by schemes', r: r => r.schemes.map(s => `<span class="row" style="gap:6px;margin:2px 0">${UI.board(s.board, { sm: true })}<span style="font-size:12.5px">${esc(s.name)}</span></span>`).join('') }, { l: 'Status', r: r => UI.chip(r.schemes[0].status) }, { l: '', al: 'r', r: r => edit('std', r.std, r.std) }] }) });
  } else if (tab === 'lgd') {
    const st = App.get('mdm.lgds', '27'), s = DB.state(st);
    body = `<div class="grid g-12" style="align-items:start">${UI.card({ title: 'States (LGD)', flush: true, body: UI.table({ rows: DB.states, rowAct: x => ({ act: 'mdm.lgdState', data: { s: x.code } }), rowCls: x => x.code === st ? 'mdm-sel' : '', cols: [{ l: 'LGD code', r: x => `<span class="mono">${x.code}</span>` }, { l: 'State / UT', r: x => `<b>${esc(x.name)}</b>` }, { l: 'Districts', al: 'r', r: x => x.d.length }] }) })}
      ${UI.card({ title: `Districts of ${esc(s.name)}`, sub: `LGD directory · master version ${MASTER_V.lgd}`, flush: true, body: UI.table({ rows: s.d, cols: [{ l: 'LGD code', r: x => `<span class="mono">${x.code}</span>` }, { l: 'District', r: x => `<b>${esc(x.name)}</b>` }, { l: 'Entities', al: 'r', r: x => App.num(DB.entities.filter(e => e.district === x.code && e.status !== 'Merged').length) }, { l: '', al: 'r', r: x => edit('lgd', x.code, x.name) }] }) })}</div>`;
  } else if (tab === 'nic') {
    body = UI.card({ flush: true, sub: `National Industrial Classification · version ${MASTER_V.nic}`, body: UI.table({ rows: DB.sectors, cols: [{ l: 'Code', r: x => `<span class="mono">${esc(x.code)}</span>` }, { l: 'Sector', r: x => `<b>${esc(x.name)}</b>` }, { l: 'NIC 2008', r: x => esc(x.nic) }, { l: 'Entities', al: 'r', r: x => App.num(DB.entities.filter(e => e.sector === x.code && e.status !== 'Merged').length) }, { l: '', al: 'r', r: x => edit('nic', x.code, x.name) }] }) });
  } else {
    const mid = App.get('mdm.mapid', MAPS[0].id), m = MAPS.find(x => x.id === mid);
    const dirty = m.rows.some(r => App.get(`mdm.map.${m.id}.${r.code}`, r.to || '') !== (r.to || ''));
    body = `<div class="toolbar"><div class="tb-l">${UI.select('mdm.mapid', MAPS.map(x => [x.id, `${x.source} · ${x.list}`]), { def: MAPS[0].id })}</div><div class="tb-r">${UI.lock('Source codes from ' + m.source + ' · read-only')}</div></div>`
      + (LAST['map.' + m.id] ? `<div class="stack-8 mb">${lastSys('map.' + m.id)}</div>` : '')
      + UI.card({ title: esc(m.list), sub: `${esc(m.source)} → DQI · mapping version ${m.version} · applied on ingest from raw to curated (System #7)`, flush: true, body: UI.table({ rows: m.rows, rowCls: r => r.to ? '' : 'row-warn', cols: [
        { l: 'Source code', r: r => `<span class="mono">${esc(r.code)}</span>` }, { l: 'Source description', r: r => esc(r.desc) }, { l: 'Records (30 days)', al: 'r', r: r => App.num(r.n) },
        { l: 'DQI value', cls: 'mdm-mapv', r: r => UI.select(`mdm.map.${m.id}.${r.code}`, [['', '— Not mapped (records held) —']].concat(m.opts), { def: r.to || '' }) },
        { l: 'Status', r: r => r.to ? UI.chip('Mapped') : UI.chip(`Unmapped · ${REJ.filter(x => x.map === m.id && x.code === r.code && x.status === 'Open').length} held`, 'warn') }] }),
        foot: `<div class="row" style="justify-content:space-between"><span class="mdm-note">Saving applies the mapping to incoming data from ${esc(m.source)} and reprocesses records held for an unmapped code.</span>${UI.btn('Save mapping', { kind: 'primary', icon: 'check', act: 'mdm.mapSave', data: { id: m.id }, disabled: !dirty })}</div>` });
  }
  if (only) return body;
  return UI.ph({ title: 'Reference Masters', sub: 'Shared reference lists maintained centrally and used by every Board: Boards and schemes, standards, LGD locations, NIC sectors, and the mapping of each source portal’s codes to the DQI lists.' })
    + UI.tabs('mdm.mtab', [['bs', 'Boards & schemes'], ['std', 'Standards'], ['lgd', 'Locations (LGD)'], ['nic', 'Sectors (NIC)'], ['map', 'Code-list mapping', MAPS.reduce((s, m) => s + m.rows.filter(r => !r.to).length, 0) || null]]) + body;
}
App.act('mdm.lgdState', el => App.set('mdm.lgds', el.dataset.s));
App.act('mdm.mEdit', el => { const { t, code, name } = el.dataset; App.ui['mdm.me.name'] = name;
  App.modal({ title: 'Edit reference entry', sub: { std: 'Standards', lgd: 'Locations (LGD)', nic: 'Sectors (NIC)' }[t], size: 'sm', body: `<div class="stack-14">${UI.field({ l: 'Code', v: code, lock: true })}${UI.field({ l: 'Name', k: 'mdm.me.name' })}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Save', { kind: 'primary', act: 'mdm.mSave', data: { t, code, name } }) }); });
App.act('mdm.mSave', el => { const { t, code, name } = el.dataset, nv = (App.get('mdm.me.name', '') || '').trim(); if (!nv) return;
  if (t === 'std') DB.schemes.forEach(s => { if (s.std === code) s.std = nv; }); else if (t === 'lgd') { const d = DB.district(code); if (d) d.name = nv; } else { const s = DB.sector(code); if (s) s.name = nv; }
  MASTER_V[t]++; App.audit({ module: 'Reference masters', action: `Updated ${{ std: 'standard', lgd: 'LGD district', nic: 'NIC sector' }[t]}`, ref: code, old: name, new: nv });
  App.closeModal(); App.toast('Reference list updated', 'ok', `Version ${MASTER_V[t]} · used by every Board from now on`); App.render(); });
App.act('mdm.mapSave', el => {
  const m = MAPS.find(x => x.id === el.dataset.id), changed = [];
  m.rows.forEach(r => { const v = App.get(`mdm.map.${m.id}.${r.code}`, r.to || ''); if (v !== (r.to || '')) { changed.push([r, r.to, v]); r.to = v || null; } delete App.ui[`mdm.map.${m.id}.${r.code}`]; });
  if (!changed.length) return;
  m.version++;
  const reproc = REJ.filter(x => x.map === m.id && x.status === 'Open' && m.rows.some(r => r.code === x.code && r.to));
  const t = App.nowISO(); reproc.forEach(x => { x.status = 'Reprocessed'; x.fixedAt = t; x.fixedBy = ME(); x.how = 'Mapping v' + m.version; });
  const f = DB.feeds.find(x => x.id === m.feed); if (f) f.rej = Math.max(0, f.rej - reproc.length);
  const lab = v => (m.opts.find(o => o[0] === v) || [v, '—'])[1];
  App.audit({ module: 'Reference masters', action: `Saved code-list mapping v${m.version}`, ref: `${m.source} · ${m.list}`, old: changed.map(([r, o]) => `${r.code} → ${o ? lab(o) : 'unmapped'}`).join('; '), new: changed.map(([r, , v]) => `${r.code} → ${v ? lab(v) : 'unmapped'}`).join('; ') });
  App.sysAudit({ module: 'Data platform', action: `Applied mapping v${m.version} to incoming data from ${m.source}`, ref: m.id, new: `${reproc.length} held record(s) reprocessed` });
  setLast('map.' + m.id, [`Mapping v${m.version} saved and applied to incoming data from <b>${esc(m.source)}</b> on raw → curated (${changed.map(([r, , v]) => `<span class="mono">${esc(r.code)}</span> → ${esc(v ? lab(v) : 'unmapped')}`).join(', ')}).`,
    reproc.length ? `${reproc.length} record${reproc.length > 1 ? 's' : ''} held for this code reprocessed and loaded to the curated zone: ${reproc.map(x => `<span class="mono">${esc(x.key)}</span>`).join(', ')}.` : 'No held records were waiting for this code.']);
  App.toast('Mapping saved and applied', 'ok', reproc.length ? `${reproc.length} held record(s) reprocessed` : 'Applies to the next refresh from ' + m.source); App.render();
});
App.page('ds', 'masters', { title: 'Reference Masters', ref: '#7', render: () => mastersPage() });
/* Super Admin Masters (PoC 5.0) shows the same Standards and Code-list mapping tabs */
App.refMasterTab = t => mastersPage(t);

/* ======================================================================
   #8 DATA QUALITY DASHBOARD
   ====================================================================== */
function dqRules(sc) {
  const ents = sc.entities, groups = {};
  ents.forEach(e => { const k = e.name.toLowerCase() + '|' + e.district; (groups[k] = groups[k] || []).push(e); });
  const dupE = Object.values(groups).filter(g => g.length > 1).flat();
  return [
    { id: 'C-01', dim: 'Completeness', name: 'NABH site without ABDM HFR ID', kind: 'entity', field: 'hfr', rows: ents.filter(e => e.board === 'NABH' && !e.hfr) },
    { id: 'C-02', dim: 'Completeness', name: 'PAN missing (non-government entity)', kind: 'entity', field: 'pan', rows: ents.filter(e => !e.pan && e.board !== 'PADD') },
    { id: 'C-03', dim: 'Completeness', name: 'Contact email missing', kind: 'entity', field: 'email', rows: ents.filter(e => !(e.contact && e.contact.email)) },
    { id: 'V-01', dim: 'Validity', name: 'PIN code is not 6 digits', kind: 'entity', field: 'pin', rows: ents.filter(e => !/^\d{6}$/.test(e.pin)) },
    { id: 'V-02', dim: 'Validity', name: 'GSTIN does not contain the PAN', kind: 'entity', field: 'gstin', rows: ents.filter(e => e.gstin && e.pan && e.gstin.slice(2, 12) !== e.pan) },
    { id: 'V-03', dim: 'Validity', name: 'PAN format invalid (AAAAA9999A)', kind: 'entity', field: 'pan', rows: ents.filter(e => e.pan && !/^[A-Z]{5}\d{4}[A-Z]$/.test(e.pan)) },
    { id: 'U-01', dim: 'Uniqueness', name: 'Same name in the same district (possible duplicate)', kind: 'entity', field: 'name', rows: dupE },
    { id: 'U-02', dim: 'Uniqueness', name: 'Possible duplicate waiting for steward review', kind: 'queue', rows: DB.matchQueue.filter(q => q.status === 'Pending review' || q.status === 'Deferred') },
    { id: 'T-01', dim: 'Timeliness', name: 'Feed late or failed', kind: 'feed', rows: DB.feeds.filter(f => f.status !== 'On time') },
    { id: 'T-02', dim: 'Timeliness', name: 'In-progress application with no stage change for 90+ days', kind: 'app', rows: sc.apps.filter(a => a.status === 'In progress' && a.days > 90) }
  ];
}
function dqScores(sc, R, board) {
  const E = sc.entities.filter(e => !board || e.board === board), n = E.length || 1, inE = new Set(E.map(e => e.id));
  const failed = dim => new Set(R.filter(r => r.dim === dim && r.kind === 'entity').flatMap(r => r.rows.filter(e => inE.has(e.id)).map(e => e.id))).size;
  const qN = R.find(r => r.id === 'U-02').rows.filter(q => !board || q.a.board === board || q.b.board === board).length;
  const F = DB.feeds.filter(f => !board || f.board === board), A = sc.apps.filter(a => a.status === 'In progress' && (!board || a.board === board));
  const fresh = A.length ? 1 - A.filter(a => a.days > 90).length / A.length : 1, onT = F.length ? F.filter(f => f.status === 'On time').length / F.length : 1;
  const s = { Completeness: 100 * (1 - failed('Completeness') / n), Validity: 100 * (1 - failed('Validity') / n), Uniqueness: 100 * (1 - (failed('Uniqueness') + qN * 2) / n), Timeliness: 100 * (onT * .5 + fresh * .5) };
  s.Overall = (s.Completeness + s.Validity + s.Uniqueness + s.Timeliness) / 4; return s;
}
const scTone = v => v >= 95 ? 'ok' : v >= 85 ? 'warn' : 'bad';
const scCell = v => `<span class="mdm-cell">${meter(v / 100, scTone(v))}<b>${v.toFixed(1)}</b></span>`;
function trendSVG(d) {
  const W = 600, Hh = 210, pl = 40, pr = 14, pt = 14, pb = 28, lo = Math.floor(Math.min(...d.map(x => x.v)) - 1), hi = Math.ceil(Math.max(...d.map(x => x.v)) + 1);
  const x = i => pl + i * (W - pl - pr) / (d.length - 1), y = v => pt + (Hh - pt - pb) * (1 - (v - lo) / (hi - lo));
  const ticks = [lo, (lo + hi) / 2, hi];
  const line = d.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(p.v).toFixed(1)).join('');
  return `<svg viewBox="0 0 ${W} ${Hh}" style="width:100%;height:auto;display:block">${ticks.map(t => `<line x1="${pl}" x2="${W - pr}" y1="${y(t)}" y2="${y(t)}" class="ch-grid"/><text x="${pl - 8}" y="${y(t) + 4}" class="ch-yl" text-anchor="end">${t.toFixed(0)}</text>`).join('')}
    <path d="${line}L${x(d.length - 1)},${Hh - pb}L${pl},${Hh - pb}Z" style="fill:var(--brand);opacity:.08"/><path d="${line}" style="fill:none;stroke:var(--brand);stroke-width:2.2;stroke-linejoin:round"/>
    ${d.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.v)}" r="${i === d.length - 1 ? 4.5 : 3}" style="fill:var(--brand)" data-tip="${esc(p.l)}\nDQ score ${p.v.toFixed(1)}"/>${i % 2 === 0 || i === d.length - 1 ? `<text x="${x(i)}" y="${Hh - 8}" class="ch-xl" text-anchor="middle">${esc(p.l)}</text>` : ''}`).join('')}</svg>`;
}
function dqPage() {
  const sc = App.scope(), board = App.get('mdm.dqb', ''), R = dqRules(sc);
  const Rb = board ? R.map(r => Object.assign({}, r, { rows: r.rows.filter(x => r.kind === 'queue' ? (x.a.board === board || x.b.board === board) : x.board === board) })) : R;
  const S = dqScores(sc, R, board), DIMS = ['Completeness', 'Validity', 'Uniqueness', 'Timeliness'];
  const icon = { Completeness: 'checkc', Validity: 'shield', Uniqueness: 'copy', Timeliness: 'clock' };
  const r = prng(board ? board.charCodeAt(1) * 31 : 77), months = DB.months(12);
  const trend = months.map((m, i) => ({ l: DB.mLabel(m), v: i === 11 ? +S.Overall.toFixed(1) : +(S.Overall - (11 - i) * .45 - r() * .8).toFixed(1) }));
  const sel = App.get('mdm.dqr', Rb.slice().sort((a, b) => b.rows.length - a.rows.length)[0].id), rule = Rb.find(x => x.id === sel) || Rb[0];
  const ranked = Rb.slice().sort((a, b) => b.rows.length - a.rows.length);
  const recCols = {
    entity: [{ l: 'Entity', r: e => `${UI.entLink(e.id, esc(e.name))}<small class="mono">${esc(e.id)}</small>` }, { l: 'Board', r: e => UI.board(e.board, { sm: true }) }, { l: 'Source ID', r: e => `<span class="mono" style="font-size:12px">${esc(Object.values(e.src)[0])}</span>` },
      { l: 'Value received', r: e => { const v = rule.field === 'email' ? (e.contact || {}).email : e[rule.field]; return v ? `<span class="mono">${esc(v)}</span>` : '<span class="faint">— empty</span>'; } }, { l: 'Location', r: e => esc((DB.district(e.district) || {}).name || '') + `<small>${esc((DB.state(e.state) || {}).name || '')}</small>` }],
    app: [{ l: 'Application', r: a => appL(a.id) }, { l: 'Board', r: a => UI.board(a.board, { sm: true }) }, { l: 'Stage', r: a => UI.stage(a.common) }, { l: 'Days in stage', al: 'r', r: a => `<b>${a.days}</b>` }, { l: 'Source', r: a => a.native ? 'Native DQI' : `<span class="mono" style="font-size:12px">${esc(a.srcId)}</span>` }],
    feed: [{ l: 'Feed', r: f => `<b>${esc(f.source)}</b>` }, { l: 'Method', r: f => esc(f.method) }, { l: 'Last refresh', r: f => App.ago(f.last) }, { l: 'Status', r: f => UI.chip(f.status) }],
    queue: [{ l: 'Pair', r: q => `<a class="mono link" href="${H('match/' + q.id)}">${esc(q.id)}</a>` }, { l: 'Records', r: q => `${esc(q.a.name)}<small>${esc(q.b.name)}</small>` }, { l: 'Score', al: 'r', r: q => `<b>${q.score}</b>` }, { l: 'Status', r: q => UI.chip(q.status) }]
  }[rule.kind];
  const byBoard = DB.boards.map(b => ({ b: b.id, s: dqScores(sc, R, b.id) }));
  const bySrc = DB.feeds.map(f => ({ f, v: f.recv ? 100 * (1 - f.rej / f.recv) : null }));
  return UI.ph({ title: 'Data Quality Dashboard', sub: 'Completeness, validity, uniqueness and timeliness by Board and source. Rules run on every load from the raw to the curated zone (System #7).', actions: UI.select('mdm.dqb', [['', 'All Boards']].concat(sc.boards.map(b => [b, b]))) })
    + `<div class="mdm-dim">${UI.kpi({ label: 'Overall DQ score', value: S.Overall.toFixed(1), icon: 'target', tone: scTone(S.Overall), spark: trend.map(t => t.v), sub: board ? board : 'All Boards' })}${DIMS.map(d => UI.kpi({ label: d, value: S[d].toFixed(1), icon: icon[d], tone: scTone(S[d]), sub: `${Rb.filter(x => x.dim === d).reduce((s, x) => s + x.rows.length, 0)} failing records` })).join('')}</div>`
    + `<div class="grid g2 mb">${UI.card({ title: 'Score trend', icon: 'chart', sub: 'Overall data-quality score, last 12 months', body: trendSVG(trend) })}
      ${UI.card({ title: 'Rules failing most', icon: 'alert', sub: 'Select a rule to list the records that fail it', flush: true, body: UI.table({ rows: ranked.slice(0, 7), rowAct: x => ({ act: 'mdm.dqSel', data: { r: x.id } }), rowCls: x => x.id === rule.id ? 'mdm-sel' : '', cols: [{ l: 'Rule', r: x => `<b>${esc(x.name)}</b><small>${x.id} · ${x.dim}</small>` }, { l: 'Failing', al: 'r', w: '150px', r: x => `<span class="mdm-cell">${meter(x.rows.length / Math.max(1, ranked[0].rows.length), x.rows.length ? 'bad' : 'ok')}<b>${App.num(x.rows.length)}</b></span>` }] }) })}</div>`
    + UI.card({ title: `Records failing · ${esc(rule.name)}`, icon: 'filter', sub: `${rule.id} · ${rule.dim} · ${App.num(rule.rows.length)} record${rule.rows.length === 1 ? '' : 's'}${rule.rows.length > 25 ? ' · first 25 shown' : ''}`, cls: 'mb', flush: true, actions: UI.btn('Export', { sm: true, kind: 'subtle', icon: 'download', act: 'mdm.dqExp' }),
        body: UI.table({ rows: rule.rows.slice(0, 25), cols: recCols, empty: 'No record fails this rule' }) })
    + `<div class="grid g2">${UI.card({ title: 'Scores by Board', icon: 'building', flush: true, body: UI.table({ rows: byBoard, rowCls: x => x.b === board ? 'mdm-sel' : '', cols: [{ l: 'Board', r: x => UI.board(x.b, { sm: true }) }].concat(DIMS.map(d => ({ l: d.slice(0, 5) + '.', r: x => `<span class="num" style="color:var(--${scTone(x.s[d]) === 'ok' ? 'green-d' : scTone(x.s[d]) === 'warn' ? 'amber-ink' : 'red-ink'})">${x.s[d].toFixed(1)}</span>` }))).concat([{ l: 'Overall', r: x => scCell(x.s.Overall) }]) }) })}
      ${UI.card({ title: 'Scores by source', icon: 'database', sub: 'Validity = share of received records passing validation', flush: true, body: UI.table({ rows: bySrc, cols: [{ l: 'Source', r: x => `<b>${esc(x.f.source)}</b><small>${esc(x.f.method)}</small>` }, { l: 'Received', al: 'r', r: x => App.num(x.f.recv) }, { l: 'Rejected', al: 'r', r: x => App.num(x.f.rej) }, { l: 'Validity', r: x => x.v == null ? '<span class="faint">no data</span>' : scCell(x.v) }, { l: 'Timeliness', r: x => UI.chip(x.f.status) }] }) })}</div>`;
}
App.act('mdm.dqSel', el => App.set('mdm.dqr', el.dataset.r));
App.act('mdm.dqExp', () => { const sc = App.scope(), b = App.get('mdm.dqb', ''), R = dqRules(sc); const sel = App.get('mdm.dqr', null) || R.slice().sort((x, y) => y.rows.length - x.rows.length)[0].id, r = R.find(x => x.id === sel);
  const rows = r.rows.filter(x => !b || (r.kind === 'queue' ? (x.a.board === b || x.b.board === b) : x.board === b));
  App.download('DQ_' + r.id, rows, [{ k: 'id', l: 'Record' }, { l: 'Name', v: x => x.name || x.source || (x.a && x.a.name) || '' }, { k: 'board', l: 'Board' }, { l: 'Rule', v: () => r.id + ' ' + r.name }], { what: 'DQ rule failures ' + r.id }); });
App.page('ds', 'dq', { title: 'Data Quality', ref: '#8', render: dqPage });

/* ======================================================================
   #9 FEED MONITOR (System #1–4 connectors, #6 data refresh, #7 zones)
   ====================================================================== */
const CONN = f => !f.board ? (f.id === 'F-11' ? ['Zoho CRM connector', 'System #2'] : f.id === 'F-12' ? ['Q-Setu connector', 'System #3'] : ['Invoice data connector', 'System #4']) : ['Board portal connector', 'System #1'];
const slaTxt = f => f.method === 'File (daily)' ? 'daily file · by 06:00' : 'within 15 min';
function feedsPage() {
  const F = DB.feeds, bad = F.filter(f => f.status === 'Failed'), late = F.filter(f => f.status === 'Delayed');
  const cols = [
    { l: 'Source', r: f => `<b>${esc(f.source)}</b><small>${esc(CONN(f)[0])} · ${CONN(f)[1]}</small>` }, { l: 'Board', r: f => f.board ? UI.board(f.board, { sm: true }) : '<span class="faint">QCI</span>' },
    { l: 'Method', r: f => `${UI.tag(f.method.replace(' (daily)', ''), f.method === 'CDC' ? 'frozen' : f.method === 'API' ? 'info' : 'neutral')}<small>${slaTxt(f)}</small>` },
    { l: 'Last refresh', r: f => `${App.ago(f.last)}<small>${App.fdt(f.last)}</small>` }, { l: 'Status', r: f => f.status === 'Retrying' ? `<span class="chip tone-info">${UI.i('refresh', 'spin')}Retrying…</span>` : UI.chip(f.status) + (f.note ? `<small>${esc(f.note)}</small>` : '') },
    { l: 'Received', al: 'r', r: f => App.num(f.recv) }, { l: 'Rejected', al: 'r', r: f => f.rej ? `<a class="link" href="${H('rejected')}">${App.num(f.rej)}</a>` : '0' },
    { l: '', al: 'r', w: '120px', r: f => f.status === 'Failed' || f.status === 'Delayed' ? UI.btn('Retry now', { sm: true, kind: 'primary', icon: 'refresh', act: 'mdm.retry', data: { id: f.id } }) : f.status === 'Retrying' ? '' : UI.btn('Details', { sm: true, kind: 'subtle', act: 'mdm.feed', data: { id: f.id } }) }
  ];
  const groups = [['Board & division portals', F.filter(f => f.board)], ['Zoho CRM · Q-Setu · accounting', F.filter(f => !f.board)]];
  return UI.ph({ title: 'Feed Monitor', sub: 'Health of every data feed. API / CDC sources refresh dashboard metrics within 15 minutes; file sources at least daily (A-10). Connectors only read — they never write back to a source.' })
    + `<div class="kpis">${UI.kpi({ label: 'Feeds on time', value: `${F.filter(f => f.status === 'On time').length}<small class="faint" style="font-size:15px"> / ${F.length}</small>`, icon: 'checkc', tone: 'ok' })}${UI.kpi({ label: 'Delayed', value: late.length, icon: 'clock', tone: late.length ? 'warn' : 'ok', sub: late.map(f => f.source).join(', ') || 'None' })}
      ${UI.kpi({ label: 'Failed', value: bad.length, icon: 'alert', tone: bad.length ? 'bad' : 'ok', sub: bad.map(f => f.source).join(', ') || 'None' })}${UI.kpi({ label: 'Records today · rejected', value: `${App.num(F.reduce((s, f) => s + f.recv, 0))}`, icon: 'database', tone: 'info', sub: `${App.num(F.reduce((s, f) => s + f.rej, 0))} rejected on validation` })}</div>`
    + `<div class="stack-8 mb">${bad.map(f => UI.sys(`<b>${esc(f.source)}</b> failed — ${esc(f.note || 'no data received')}. Flagged here and the data steward notified.`, DB.add(DB.TODAY, 0) + 'T06:05')).join('')}${late.map(f => UI.sys(`<b>${esc(f.source)}</b> is late — last refresh ${App.ago(f.last)} against a ${slaTxt(f)} target. Flagged and the data steward notified.`, '2026-11-30T09:47')).join('')}${lastSys('feeds')}</div>`
    + groups.map(([g, rows]) => UI.card({ title: g, icon: 'refresh', flush: true, cls: 'mb', body: UI.table({ rows, cols, rowCls: f => f.status === 'Failed' ? 'row-bad' : f.status === 'Delayed' ? 'row-warn' : '' }) })).join('')
    + `<p class="mdm-note">Every refresh lands in the raw zone unchanged, is mapped to the canonical model and checked by the data-quality rules into the curated zone, then aggregated into the analytics zone that dashboards read (System #7). Dashboards show the as-of time of their data.</p>`;
}
App.act('mdm.feed', el => {
  const f = DB.feeds.find(x => x.id === el.dataset.id), step = f.method === 'File (daily)' ? 1440 : 15, r = prng(f.id.charCodeAt(3) * 13);
  const runs = Array.from({ length: 6 }, (_, i) => { const t = new Date(DB.D(f.last).getTime() - i * step * 60000); const iso = App.nowISO(t - App.now()); const n = Math.round(f.recv / (f.method === 'File (daily)' ? 1 : 30) * (.7 + r() * .6)); return { t: iso, n, rej: i === 0 ? f.rej : Math.round(r() * 2), ok: i === 0 ? f.status : 'On time' }; });
  App.drawer({ title: esc(f.source), sub: `${CONN(f)[0]} · ${CONN(f)[1]} · ${esc(f.method)}`, width: 600, body: `<div class="stack-14">
    ${UI.kv([['Status', UI.chip(f.status)], ['Refresh target', slaTxt(f)], ['Last refresh', App.fdt(f.last)], ['Next expected', f.method === 'File (daily)' ? 'Tomorrow, 06:00 AM' : App.fdt(App.nowISO(Math.max(1, 15 - (f.mins % 15)) * 60000))], ['Writes back to source', 'Never (read-only)'], ['Board', f.board || 'QCI-wide']], 2)}
    <div><div class="sec-t">Last run through the zones</div><div class="mdm-flow">
      <div class="mdm-node z0"><h4>Received</h4><ul><li><b>${App.num(f.recv)}</b> records<small>${esc(f.method)}</small></li></ul></div><div class="mdm-farr">${UI.i('ar')}</div>
      <div class="mdm-node z1"><h4>Raw</h4><ul><li><b>${App.num(f.recv)}</b> stored unchanged</li></ul></div><div class="mdm-farr">${UI.i('ar')}</div>
      <div class="mdm-node z2"><h4>Curated</h4><ul><li><b>${App.num(f.recv - f.rej)}</b> mapped & passed DQ</li><li><b>${f.rej}</b> rejected<small>see Rejected records</small></li></ul></div><div class="mdm-farr">${UI.i('ar')}</div>
      <div class="mdm-node z3"><h4>Analytics</h4><ul><li>KPI marts refreshed</li></ul></div></div></div>
    <div><div class="sec-t">Recent runs</div>${UI.table({ rows: runs, cols: [{ l: 'Run', r: x => App.fdt(x.t) }, { l: 'Records', al: 'r', r: x => App.num(x.n) }, { l: 'Rejected', al: 'r', r: x => x.rej }, { l: 'Status', r: x => UI.chip(x.ok) }] })}</div></div>` });
});
App.act('mdm.retry', el => {
  const f = DB.feeds.find(x => x.id === el.dataset.id); if (!f || f.status === 'Retrying') return;
  const was = f.status; f.status = 'Retrying'; App.audit({ module: 'Feed monitor', action: 'Retried feed', ref: f.source, old: was, new: 'Retrying' }); App.render();
  setTimeout(() => {
    const got = f.recv || (f.id === 'F-10' ? 186 : 40); f.status = 'On time'; f.last = App.nowISO(); f.mins = 0; f.recv = f.recv ? f.recv + 12 : got; f.note = '';
    App.sysAudit({ module: 'Data platform', action: `Feed refreshed after retry (${was.toLowerCase()} → on time)`, ref: f.source, new: `${App.num(f.recv)} records · raw → curated → analytics` });
    setLast('feeds', [`<b>${esc(f.source)}</b> retried by ${esc(ME())}: ${App.num(got)} records received, stored in the raw zone, mapped and checked into curated, analytics refreshed. Status back to on time; dashboard as-of time updated.`]);
    DB.notifs.filter(n => n.go === '#/ds/feeds' && n.title.includes(f.source)).forEach(n => n.read = true);
    App.toast(`${f.source} refreshed`, 'ok', 'Feed back on time · as-of time updated');
    if (App.state.page === 'feeds') App.render(); else App.refreshChrome();
  }, 1800);
});
App.page('ds', 'feeds', { title: 'Feed Monitor', ref: '#9', render: feedsPage });

/* ======================================================================
   #10 REJECTED RECORDS
   ====================================================================== */
function applyMapping(m, code, value) {
  let row = m.rows.find(r => r.code === code); const old = row ? row.to : null;
  if (!row) { row = { code, desc: code, to: null, n: 0 }; m.rows.push(row); }
  row.to = value; m.version++;
  const t = App.nowISO(), rep = REJ.filter(x => x.map === m.id && x.code === code && x.status === 'Open');
  rep.forEach(x => { x.status = 'Reprocessed'; x.fixedAt = t; x.fixedBy = ME(); x.how = 'Mapping v' + m.version; });
  const f = DB.feeds.find(x => x.id === m.feed); if (f) f.rej = Math.max(0, f.rej - rep.length);
  const lab = (m.opts.find(o => o[0] === value) || [value, value])[1];
  App.audit({ module: 'Reference masters', action: `Saved code-list mapping v${m.version}`, ref: `${m.source} · ${code}`, old: old || 'unmapped', new: lab });
  App.sysAudit({ module: 'Data platform', action: `Reprocessed ${rep.length} rejected record(s) with mapping v${m.version}`, ref: m.source, new: rep.map(x => x.key).join(', ') });
  return { rep, lab };
}
function rejectedPage() {
  const tab = App.get('mdm.rjt', 'open'), st = { open: 'Open', sent: 'Sent to source', done: 'Reprocessed' }[tab];
  const rows = REJ.filter(x => x.status === st).sort((a, b) => b.t.localeCompare(a.t));
  const reasons = {}; REJ.filter(x => x.status === 'Open').forEach(x => { reasons[x.reason] = (reasons[x.reason] || 0) + 1; });
  return UI.ph({ title: 'Rejected Records', sub: 'Records that failed validation between the raw and curated zones. Fix the code-list mapping (the system reprocesses the record) or mark it for correction at the source.' })
    + (LAST.rej ? `<div class="stack-8 mb">${lastSys('rej')}</div>` : '')
    + `<div class="grid g-21 mb" style="align-items:start">${UI.card({ title: 'Open by reason', icon: 'ban', body: Object.keys(reasons).length ? Chart.hbars({ data: Object.entries(reasons).sort((a, b) => b[1] - a[1]).map(([l, v]) => ({ l, v })), color: '#D98E04' }) : UI.empty('checkc', 'No open rejected records', '') })}
      ${UI.card({ title: 'How records are fixed', icon: 'info', body: `<div class="stack-8">${UI.sys('<b>Mapping issue</b> (unknown status, stage, programme or district code): fix the mapping here — it is saved to Reference Masters and applied to every incoming record from that source; held records are reprocessed at once.')}${UI.sys('<b>Data issue at source</b> (invalid PIN, missing field, wrong ID): mark for correction — the source owner is notified; the corrected record arrives with the next refresh.')}</div>` })}</div>`
    + UI.tabs('mdm.rjt', [['open', 'Open', REJ.filter(x => x.status === 'Open').length], ['sent', 'Sent to source', REJ.filter(x => x.status === 'Sent to source').length], ['done', 'Reprocessed', REJ.filter(x => x.status === 'Reprocessed').length]])
    + UI.card({ flush: true, body: UI.table({ rows, empty: tab === 'open' ? 'No open rejected records' : 'Nothing here yet', cols: [
      { l: 'Record', r: x => `<span class="mono">${esc(x.key)}</span><small>${esc(x.id)}</small>` }, { l: 'Source', r: x => `<b>${esc(x.source)}</b><small>${x.board ? x.board : 'QCI'} · ${App.fdt(x.t)}</small>` },
      { l: 'Field · value received', r: x => `<span class="mono" style="font-size:12px">${esc(x.field)}</span><small>${x.value ? esc(x.value) : '— empty'}</small>` },
      { l: 'Reason', r: x => `${esc(x.reason)}<small>${x.kind === 'mapping' ? 'Mapping issue' : 'Data issue at source'}</small>` },
      tab === 'open' ? { l: '', al: 'r', w: '270px', r: x => `<span class="row" style="justify-content:flex-end;gap:6px">${UI.btn('Fix mapping', { sm: true, kind: x.kind === 'mapping' ? 'primary' : 'subtle', icon: 'edit', act: 'mdm.fixOpen', data: { id: x.id }, disabled: x.kind !== 'mapping', tip: x.kind !== 'mapping' ? 'Not a mapping issue' : '' })}${UI.btn('Correct at source', { sm: true, act: 'mdm.srcOpen', data: { id: x.id } })}</span>` }
        : { l: tab === 'sent' ? 'Sent' : 'Reprocessed', r: x => `${App.fdt(x.fixedAt)}<small>${esc(x.fixedBy || '')}${x.how ? ' · ' + esc(x.how) : ''}</small>` }] }) });
}
App.act('mdm.fixOpen', el => {
  const x = REJ.find(r => r.id === el.dataset.id), m = MAPS.find(mm => mm.id === x.map), same = REJ.filter(r => r.map === x.map && r.code === x.code && r.status === 'Open').length;
  App.modal({ title: 'Fix mapping', sub: `${esc(m.source)} · ${esc(m.list)}`, size: 'md', body: `<div class="stack-14">
    ${UI.kv([['Source code', `<span class="mono">${esc(x.code)}</span>`], ['Records held for this code', same], ['Mapping version', m.version], ['Example record', `<span class="mono">${esc(x.key)}</span>`]], 2)}
    ${UI.field({ l: 'Map to DQI value', k: 'mdm.fx.' + x.id, opts: [['', 'Choose…']].concat(m.opts), req: true })}
    ${UI.sys(`Saving updates the code-list mapping in Reference Masters, applies it to all incoming data from ${esc(m.source)} and reprocesses the ${same} held record${same > 1 ? 's' : ''}.`)}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Save mapping & reprocess', { kind: 'primary', icon: 'refresh', act: 'mdm.fixDo', data: { id: x.id } }) });
});
App.act('mdm.fixDo', el => {
  const x = REJ.find(r => r.id === el.dataset.id), v = App.get('mdm.fx.' + x.id, ''), m = MAPS.find(mm => mm.id === x.map);
  if (!v) { App.toast('Choose the DQI value', 'warn'); return; }
  const { rep, lab } = applyMapping(m, x.code, v);
  setLast('rej', [`Mapping <span class="mono">${esc(x.code)}</span> → ${esc(lab)} saved for ${esc(m.source)} (v${m.version}) and applied to incoming data.`, `Reprocessed ${rep.length} record${rep.length > 1 ? 's' : ''} into the curated zone: ${rep.map(r => `<span class="mono">${esc(r.key)}</span>`).join(', ')}.`]);
  App.closeModal(); App.toast(`${rep.length} record${rep.length > 1 ? 's' : ''} reprocessed`, 'ok', 'Mapping saved in Reference Masters'); App.render();
});
App.act('mdm.srcOpen', el => {
  const x = REJ.find(r => r.id === el.dataset.id), same = REJ.filter(r => r.feed === x.feed && r.code === x.code && r.status === 'Open');
  App.modal({ title: 'Mark for correction at source', sub: `${esc(x.source)} · ${esc(x.reason)}`, size: 'md', body: `<div class="stack-14">
    ${UI.check({ k: 'mdm.srcAll', on: true, l: `Include all ${same.length} open record${same.length > 1 ? 's' : ''} with this reason from ${esc(x.source)}` })}
    ${UI.field({ l: 'Note to the source owner', k: 'mdm.srcNote', type: 'textarea', rows: 3, v: `Please correct ${x.field} for the listed records. DQI will pick up the fix on the next refresh.` })}
    ${UI.sys('The source system owner is notified with the record list. DQI does not change the source — the corrected record arrives with the next refresh (A-02).')}</div>`,
    foot: UI.btn('Cancel', { attrs: 'data-close="modal"' }) + UI.btn('Send for correction', { kind: 'primary', icon: 'send', act: 'mdm.srcDo', data: { id: x.id } }) });
});
App.act('mdm.srcDo', el => {
  const x = REJ.find(r => r.id === el.dataset.id), list = App.get('mdm.srcAll', true) ? REJ.filter(r => r.feed === x.feed && r.code === x.code && r.status === 'Open') : [x], t = App.nowISO();
  list.forEach(r => { r.status = 'Sent to source'; r.fixedAt = t; r.fixedBy = ME(); r.how = 'Correction requested'; });
  App.audit({ module: 'Rejected records', action: 'Marked for correction at source', ref: x.source, new: `${list.length} record(s) · ${x.reason}` });
  App.sysAudit({ module: 'Data platform', action: 'Notified source owner of records to correct', ref: x.source, new: list.map(r => r.key).join(', ') });
  setLast('rej', [`${list.length} record${list.length > 1 ? 's' : ''} from <b>${esc(x.source)}</b> marked for correction at source (${esc(x.reason)}); the source owner was notified. They will be reprocessed when the corrected data arrives.`]);
  App.closeModal(); App.toast('Sent for correction at source', 'ok', `${list.length} record(s) · source owner notified`); App.render();
});
App.page('ds', 'rejected', { title: 'Rejected Records', ref: '#10', render: rejectedPage });

/* ======================================================================
   #11 DATA CATALOGUE & DICTIONARY (Go-Live)
   ====================================================================== */
const BP = ['F-01', 'F-02', 'F-03', 'F-04', 'F-05', 'F-06', 'F-07', 'F-08', 'F-09', 'F-10'];
const FLD = (n, t, d, s = 'public') => ({ n, t, d, s });
const DATASETS = [
  { id: 'application', name: 'Applications', owner: 'Each Board (data owner) · DQI cell', zone: 'Curated', count: () => DB.apps.length, feeds: BP, fields: [FLD('application_id', 'text', 'Unique Application ID, e.g. DQI-NABL-2026-000123 (System #8)'), FLD('board', 'code', 'Board or division'), FLD('scheme', 'code', 'Scheme (Reference Masters)'), FLD('entity_id', 'text', 'Unique Entity ID of the golden record'), FLD('board_stage', 'code', 'Stage in the Board tracking structure'), FLD('common_stage', 'code', 'Common reporting stage (A-11)'), FLD('received_on', 'date', 'Date the application was received'), FLD('days_in_stage', 'number', 'Ageing in the current stage'), FLD('fee', 'amount', 'Application and assessment fee', 'financial'), FLD('assessor_id', 'text', 'Unique Person ID of the lead assessor', 'personal')] },
  { id: 'entity', name: 'Entities (golden records)', owner: 'QCI · Data Steward', zone: 'Curated', count: () => DB.entities.filter(e => e.status !== 'Merged').length, feeds: BP.concat(['F-11', 'F-12']), fields: [FLD('entity_id', 'text', 'Unique Entity ID — never reused (System #8)'), FLD('organisation_id', 'text', 'Legal entity the Site belongs to (A-08)'), FLD('name', 'text', 'Surviving name'), FLD('address', 'text', 'Site address'), FLD('pin', 'code', 'PIN code'), FLD('district_lgd', 'code', 'LGD district code'), FLD('pan', 'code', 'PAN (format-checked, A-09)', 'financial'), FLD('gstin', 'code', 'GSTIN', 'financial'), FLD('hfr_id', 'code', 'ABDM Health Facility Registry ID'), FLD('contact_name', 'text', 'Contact person', 'personal'), FLD('contact_email', 'text', 'Contact email', 'personal'), FLD('contact_mobile', 'text', 'Contact mobile', 'personal'), FLD('source_ids', 'list', 'Every cross-referenced source ID')] },
  { id: 'certificate', name: 'Certificates', owner: 'Each Board', zone: 'Curated', count: () => DB.certs.length, feeds: BP, fields: [FLD('certificate_no', 'text', 'Certificate number'), FLD('entity_id', 'text', 'Unique Entity ID'), FLD('scheme', 'code', 'Scheme'), FLD('valid_from', 'date', 'Start of validity'), FLD('valid_to', 'date', 'End of validity'), FLD('status', 'code', 'Active / suspended / withdrawn / expired')] },
  { id: 'nc', name: 'Non-conformities', owner: 'Each Board', zone: 'Curated', count: () => DB.ncs.length, feeds: BP, fields: [FLD('nc_id', 'text', 'NC identifier'), FLD('application_id', 'text', 'Application'), FLD('clause', 'text', 'Standard clause'), FLD('grade', 'code', 'Major / minor / observation'), FLD('raised_on', 'date', 'Date raised'), FLD('closed_on', 'date', 'Date closed'), FLD('assessor_id', 'text', 'Assessor who raised it', 'personal')] },
  { id: 'invoice', name: 'Invoices & payments', owner: 'Each Board · QCI Finance', zone: 'Curated', count: () => DB.invoices.length, feeds: BP.concat(['F-13']), fields: [FLD('invoice_no', 'text', 'Invoice number', 'financial'), FLD('application_id', 'text', 'Application'), FLD('amount', 'amount', 'Invoice amount', 'financial'), FLD('status', 'code', 'Paid / outstanding', 'financial'), FLD('paid_on', 'date', 'Payment date', 'financial')] },
  { id: 'ticket', name: 'Q-Setu tickets', owner: 'QCI · Stakeholder services', zone: 'Curated', count: () => DB.tickets.length, feeds: ['F-12'], fields: [FLD('ticket_id', 'text', 'Q-Setu ticket ID'), FLD('category', 'code', 'Ticket category'), FLD('entity_id', 'text', 'Linked entity'), FLD('contact', 'text', 'Requester name and email', 'personal'), FLD('opened_on', 'date', 'Opened'), FLD('resolution_days', 'number', 'Days to resolve')] },
  { id: 'lead', name: 'CRM enquiries & leads', owner: 'QCI · Business development', zone: 'Curated', count: () => DB.leads.length, feeds: ['F-11'], fields: [FLD('lead_id', 'text', 'Zoho CRM lead ID'), FLD('stage', 'code', 'Funnel stage'), FLD('region', 'code', 'Region'), FLD('contact', 'text', 'Enquirer contact', 'personal')] },
  { id: 'person', name: 'Assessors, experts & staff', owner: 'Each Board', zone: 'Curated', count: () => DB.people.filter(p => p.status !== 'Merged').length, feeds: BP, fields: [FLD('person_id', 'text', 'Unique Person ID (System #8)'), FLD('name', 'text', 'Name', 'personal'), FLD('email', 'text', 'Email', 'personal'), FLD('mobile', 'text', 'Mobile', 'personal'), FLD('board_ids', 'list', 'Board-wise IDs')] },
  { id: 'complaint', name: 'Complaints & appeals', owner: 'Each Board', zone: 'Curated', count: () => DB.complaints.length, feeds: BP, fields: [FLD('complaint_id', 'text', 'Complaint / appeal ID'), FLD('entity_id', 'text', 'Entity complained about'), FLD('complainant', 'text', 'Complainant', 'personal'), FLD('status', 'code', 'Status')] },
  { id: 'kpi_mart', name: 'KPI marts', owner: 'QCI · DQI cell', zone: 'Analytics', count: () => DB.kpis.length * 365, feeds: [], fields: [FLD('kpi_id', 'code', 'KPI from the KPI library'), FLD('date', 'date', 'Day'), FLD('board · scheme · state · district', 'code', 'Breakdown keys'), FLD('value', 'number', 'Pre-aggregated value; access rule applied at query time (System #13)')] }
];
const SENS_RANK = { public: 0, financial: 1, personal: 2 };
const dsSens = d => [...new Set(d.fields.map(f => f.s))].sort((a, b) => SENS_RANK[b] - SENS_RANK[a]);
const sensChip = s => UI.tag(s[0].toUpperCase() + s.slice(1), s === 'personal' ? 'bad' : s === 'financial' ? 'warn' : 'ok');
const KPI_DS = { count_apps: 'application', avg_tat: 'application', sla_pct: 'application', count_entities: 'entity', count_certs: 'certificate', sum_fee: 'invoice', count_ncs: 'nc', count_tickets: 'ticket' };
const flow = cols => `<div class="mdm-flow">${cols.map((c, i) => `<div class="mdm-node z${i}"><h4>${UI.i(c[1])}${c[0]}</h4><ul>${c[2].map(x => `<li>${x}</li>`).join('')}</ul></div>${i < cols.length - 1 ? `<div class="mdm-farr">${UI.i('ar')}</div>` : ''}`).join('')}</div>`;
function lineage(ds, kpi) {
  const feeds = ds.feeds.map(id => DB.feeds.find(f => f.id === id)).filter(Boolean);
  const src = feeds.length ? feeds.slice(0, 5).map(f => `${esc(f.source)}<small>${esc(f.method)}</small>`).concat(feeds.length > 5 ? [`+ ${feeds.length - 5} more sources`] : []) : ['Curated zone'];
  if (ds.id === 'application' || ds.id === 'certificate') src.push('Native DQI records<small>Case officer capture</small>');
  const dash = kpi ? DB.dashboards.filter(d => d.status !== 'Retired' && d.pages.some(p => p.widgets.some(w => w.kpi === kpi.id))) : [];
  return flow([
    ['Source', 'globe', src],
    ['Raw', 'inbox', feeds.slice(0, 3).map(f => `raw.${f.source.toLowerCase().replace(/[^a-z0-9]+/g, '_')}<small>unchanged, as received</small>`).concat(feeds.length ? [] : ['—'])],
    ['Curated', 'database', [`curated.${ds.id}<small>canonical model · code-list mapping · DQ rules</small>`].concat(ds.id === 'entity' || ds.id === 'application' ? ['curated.entity (golden)<small>match & merge, System #9</small>'] : [])],
    ['Analytics', 'layers', kpi ? [`mart.${kpi.id}_daily<small>${esc(kpi.def)}</small>`] : [`mart.${ds.id}_daily<small>pre-aggregated by Board · scheme · State</small>`]],
    ['Dashboard', 'chart', kpi ? (dash.length ? dash.map(d => `${esc(d.name)}<small>${d.status} · v${d.version}</small>`) : ['Not on a dashboard yet']) : ['Dashboards, reports, APIs<small>access rule applied</small>']]
  ]);
}
function cataloguePage() {
  const q = (App.get('mdm.cq', '') || '').toLowerCase(), kid = App.get('mdm.kpi', 'k_pend'), k = DB.kpi(kid) || DB.kpis[0], kds = DATASETS.find(d => d.id === KPI_DS[k.measure]) || DATASETS[0];
  const rows = DATASETS.filter(d => !q || (d.name + ' ' + d.owner + ' ' + d.fields.map(f => f.n + ' ' + f.d).join(' ')).toLowerCase().includes(q));
  return UI.ph({ title: 'Data Catalogue & Dictionary', eyebrow: UI.golive(), sub: 'Every dataset in the canonical model with its field definitions, owner, sensitivity and lineage from source to dashboard.' })
    + UI.card({ title: 'KPI lineage', icon: 'route', sub: 'Select a KPI to see the data behind it', cls: 'mb', actions: UI.select('mdm.kpi', DB.kpis.map(x => [x.id, x.name]), { def: 'k_pend' }),
        body: `<div class="mb">${UI.kv([['KPI', `<b>${esc(k.name)}</b>`], ['Definition', esc(k.def)], ['Dataset', esc(kds.name)], ['Owner', esc(k.by)]], 4)}</div>${lineage(kds, k)}` })
    + UI.toolbar(UI.search('mdm.cq', 'Search datasets and field definitions…'), `<span class="mdm-note">${DATASETS.length} datasets · raw → curated → analytics zones (System #7)</span>`)
    + UI.card({ flush: true, body: UI.table({ rows, rowAct: d => ({ act: 'mdm.ds', data: { id: d.id } }), cols: [{ l: 'Dataset', r: d => `<b>${esc(d.name)}</b><small class="mono">${d.zone.toLowerCase()}.${d.id}</small>` }, { l: 'Owning Board', r: d => esc(d.owner) }, { l: 'Sensitivity', r: d => dsSens(d).map(sensChip).join(' ') },
      { l: 'Records', al: 'r', r: d => App.num(d.count()) }, { l: 'Fields', al: 'r', r: d => d.fields.length }, { l: 'Sources', r: d => d.feeds.length ? `${d.feeds.length} feed${d.feeds.length > 1 ? 's' : ''}` : 'Derived' }, { l: '', w: '30px', r: () => UI.i('cr') }] }) });
}
App.act('mdm.ds', el => { const d = DATASETS.find(x => x.id === el.dataset.id);
  App.drawer({ title: esc(d.name), sub: `${d.zone} zone · owner ${esc(d.owner)}`, width: 760, body: `<div class="stack-14"><div class="row">${dsSens(d).map(sensChip).join('')}<span class="mdm-note">${App.num(d.count())} records</span></div>
    <div><div class="sec-t">Field definitions</div>${UI.table({ rows: d.fields, cols: [{ l: 'Field', r: f => `<span class="mono">${esc(f.n)}</span>` }, { l: 'Type', r: f => esc(f.t) }, { l: 'Definition', r: f => esc(f.d) }, { l: 'Sensitivity', r: f => sensChip(f.s) }] })}</div>
    <div><div class="sec-t">Lineage</div>${lineage(d)}</div></div>` }); });
App.page('ds', 'catalogue', { title: 'Data Catalogue', ref: '#11', render: cataloguePage });

/* ======================================================================
   #12 RETENTION SCHEDULE (Go-Live) · System #21 Data Principal requests · System #22 retention job
   ====================================================================== */
const RET = [
  { ds: 'Q-Setu tickets (closed)', basis: 'Service records', yrs: 3, act: 'anonymise', due: 412 }, { ds: 'CRM leads not converted', basis: 'Consent for enquiry only', yrs: 2, act: 'erase', due: 96 },
  { ds: 'Applications & decisions', basis: 'Accreditation records', yrs: 10, act: 'archive', due: 0 }, { ds: 'Invoices & payments', basis: 'GST Act s.36 / Companies Act', yrs: 8, act: 'archive', due: 0 },
  { ds: 'Audit logs', basis: 'CERT-In directions', yrs: 5, act: 'archive', due: 0 }, { ds: 'Assessor personal data (inactive)', basis: 'DPDP Act 2023 · purpose ended', yrs: 5, act: 'anonymise', due: 3 },
  { ds: 'Complaints & appeals (closed)', basis: 'Grievance records', yrs: 7, act: 'anonymise', due: 0 }, { ds: 'Raw-zone payloads', basis: 'Curated copy kept', yrs: 2, act: 'erase', due: 1840 }
];
const JOBS = [
  { t: '2026-11-30T02:00', ds: 'Raw-zone payloads', act: 'erase', n: 2116, res: 'Completed' }, { t: '2026-11-30T02:00', ds: 'Q-Setu tickets (closed)', act: 'anonymise', n: 38, res: 'Completed' },
  { t: '2026-11-29T02:00', ds: 'CRM leads not converted', act: 'erase', n: 12, res: 'Completed' }, { t: '2026-11-29T02:00', ds: 'Invoices & payments', act: 'archive', n: 0, res: 'Nothing due' },
  { t: '2026-11-28T02:00', ds: 'Assessor personal data (inactive)', act: 'anonymise', n: 1, res: 'Completed' }, { t: '2026-11-28T02:00', ds: 'Raw-zone payloads', act: 'erase', n: 1987, res: 'Completed' }
];
const DPR = [
  { id: 'DPR-2026-0031', type: 'Correction', who: 'Dr. Sunita Kale', role: 'Contact person · Medicare lab, Nashik (NABL)', what: 'Correct my mobile number to 98220 45290', ds: ['Entities', 'Q-Setu contacts'], recv: '2026-11-21', status: 'Pending' },
  { id: 'DPR-2026-0029', type: 'Erasure', who: 'Rahul Verma', role: 'Former enquiry contact (Zoho CRM)', what: 'Erase all my personal data', ds: ['CRM leads', 'Q-Setu tickets', 'Invoices & payments'], keep: 'Invoices & payments — kept 8 years under the GST Act s.36', recv: '2026-11-12', status: 'Pending' },
  { id: 'DPR-2026-0027', type: 'Access', who: 'Priya Nair', role: 'Assessor (NABH)', what: 'Copy of the personal data DQI holds about me', ds: ['Assessors, experts & staff'], recv: '2026-11-25', status: 'Pending' },
  { id: 'GRV-2026-0012', type: 'Grievance', who: 'Anil Deshmukh', role: 'Applicant contact (NABH)', what: 'My contact details were shown to a State user without masking', ds: ['Entities'], recv: '2026-11-18', status: 'Pending' },
  { id: 'DPR-2026-0022', type: 'Erasure', who: 'Kiran Joshi', role: 'Former assessor (NBQP)', what: 'Erase my personal data', ds: ['Assessors, experts & staff', 'Audit logs'], keep: 'Audit logs — kept under CERT-In directions', recv: '2026-10-28', status: 'Completed', outcome: 'Personal fields erased in 1 dataset; audit log entries kept by law', doneAt: '2026-11-06T15:20', doneBy: 'Farhan Qureshi' }
];
const dueOf = r => DB.add(r.recv, r.type === 'Grievance' ? 30 : 30);
function retentionPage() {
  const tab = App.get('mdm.rtab', 'sched');
  let body;
  if (tab === 'sched') {
    const dirty = RET.some((r, i) => +App.get('mdm.ret.p.' + i, r.yrs) !== r.yrs || App.get('mdm.ret.a.' + i, r.act) !== r.act);
    body = UI.card({ flush: true, body: UI.table({ rows: RET, cols: [{ l: 'Dataset', r: r => `<b>${esc(r.ds)}</b><small>${esc(r.basis)}</small>` },
      { l: 'Retention period', w: '170px', r: (r, i) => UI.field({ k: 'mdm.ret.p.' + i, v: r.yrs, type: 'number', suf: 'years', attrs: 'data-live min="1" max="30" style="width:64px"' }) },
      { l: 'Action at end', w: '190px', r: (r, i) => UI.select('mdm.ret.a.' + i, [['archive', 'Archive'], ['anonymise', 'Anonymise'], ['erase', 'Erase']], { def: r.act }) },
      { l: 'Due at next run', al: 'r', r: r => r.due ? App.num(r.due) + ' records' : '<span class="faint">none</span>' }] }),
      foot: `<div class="row" style="justify-content:space-between"><span class="mdm-note">The retention job runs nightly at 02:00 and logs every action (System #22).</span><span class="row">${UI.btn('Run due items now', { icon: 'play', act: 'mdm.retRun' })}${UI.btn('Save schedule', { kind: 'primary', icon: 'check', act: 'mdm.retSave', disabled: !dirty })}</span></div>` });
  } else if (tab === 'jobs') {
    body = UI.card({ flush: true, sub: 'System #22 · Retention & erasure job', body: UI.table({ rows: JOBS, cols: [{ l: 'Run', r: j => App.fdt(j.t) }, { l: 'Dataset', r: j => `<b>${esc(j.ds)}</b>` }, { l: 'Action', r: j => UI.tag(j.act, j.act === 'erase' ? 'bad' : j.act === 'anonymise' ? 'warn' : 'info') }, { l: 'Records', al: 'r', r: j => App.num(j.n) }, { l: 'Result', r: j => UI.chip(j.res, j.res === 'Completed' ? 'ok' : 'neutral') }, { l: 'By', r: j => `<span class="row" style="gap:6px">${UI.i('zap')}System</span>` }] }) });
  } else {
    body = UI.card({ flush: true, sub: 'System #21 · DPDP Act 2023 and DPDP Rules 2025', body: UI.table({ rows: DPR, cols: [{ l: 'Request', r: r => `<span class="mono">${esc(r.id)}</span><small>${App.fd(r.recv)}</small>` }, { l: 'Type', r: r => UI.tag(r.type, { Erasure: 'bad', Correction: 'warn', Access: 'info', Grievance: 'frozen' }[r.type]) },
      { l: 'Data Principal', r: r => `<b>${esc(r.who)}</b><small>${esc(r.role)}</small>` }, { l: 'Request', r: r => `${esc(r.what)}<small>${esc(r.ds.join(', '))}</small>` },
      { l: 'Response due', r: r => r.status === 'Pending' ? `${App.fd(dueOf(r))}<small style="color:var(--${DB.days(DB.TODAY, dueOf(r)) < 7 ? 'red-ink' : 'ink-3'})">${DB.days(DB.TODAY, dueOf(r))} days left</small>` : '—' },
      { l: 'Status', r: r => UI.chip(r.status, r.status === 'Completed' ? 'ok' : r.status === 'Rejected' ? 'neutral' : 'warn') + (r.outcome ? `<small>${esc(r.outcome)}</small>` : '') },
      { l: '', al: 'r', r: r => r.status === 'Pending' ? UI.btn('Review', { sm: true, kind: 'primary', act: 'mdm.dprOpen', data: { id: r.id } }) : `<small>${esc(r.doneBy || '')} · ${App.fds(r.doneAt)}</small>` }] }) });
  }
  return UI.ph({ title: 'Retention Schedule', eyebrow: UI.golive(), sub: 'How long each type of data is kept and what happens at the end. The retention job and Data Principal requests apply it automatically and log every action.' })
    + (LAST.ret ? `<div class="stack-8 mb">${lastSys('ret')}</div>` : '')
    + UI.tabs('mdm.rtab', [['sched', 'Schedule'], ['jobs', 'Job log', JOBS.length], ['dpr', 'Data Principal requests', DPR.filter(r => r.status === 'Pending').length]]) + body;
}
App.act('mdm.retSave', () => { const ch = [];
  RET.forEach((r, i) => { const p = Math.max(1, Math.round(+App.get('mdm.ret.p.' + i, r.yrs) || r.yrs)), a = App.get('mdm.ret.a.' + i, r.act); if (p !== r.yrs || a !== r.act) { ch.push(`${r.ds}: ${r.yrs} y ${r.act} → ${p} y ${a}`); r.yrs = p; r.act = a; } delete App.ui['mdm.ret.p.' + i]; delete App.ui['mdm.ret.a.' + i]; });
  if (!ch.length) return; App.audit({ module: 'Retention schedule', action: 'Updated retention schedule', ref: ch.length + ' dataset(s)', new: ch.join('; ') });
  setLast('ret', [`Schedule saved: ${esc(ch.join('; '))}. The next nightly run (02:00) applies the new periods.`]); App.toast('Retention schedule saved', 'ok', 'Recorded in the audit log'); App.render(); });
App.act('mdm.retRun', () => { const t = App.nowISO(), done = RET.filter(r => r.due > 0);
  done.forEach(r => { JOBS.unshift({ t, ds: r.ds, act: r.act, n: r.due, res: 'Completed' }); App.sysAudit({ module: 'Retention job', action: `${r.act[0].toUpperCase() + r.act.slice(1)}d ${r.due} record(s) past the retention period`, ref: r.ds, new: r.yrs + ' years' }); });
  setLast('ret', [done.length ? `Retention job ran: ${done.map(r => `${App.num(r.due)} ${esc(r.ds)} ${r.act === 'erase' ? 'erased' : r.act + 'd'}`).join(' · ')}. Each action is in the job log and the audit log.` : 'Retention job ran: nothing was due.']);
  done.forEach(r => r.due = 0); App.toast('Retention job completed', 'ok', done.length + ' dataset(s) processed'); App.ui['mdm.rtab'] = 'jobs'; App.render(); });
App.act('mdm.dprOpen', el => { const r = DPR.find(x => x.id === el.dataset.id);
  const plan = { Correction: `Update the contact mobile in ${r.ds.join(' and ')}; the source owner is told so the source matches.`, Erasure: `Erase personal fields in ${r.ds.filter(d => !(r.keep || '').startsWith(d)).join(', ')}.${r.keep ? ' Kept by law: ' + r.keep + '.' : ''}`, Access: 'Prepare a summary of the personal data held and share it through a secure, expiring link.', Grievance: 'Record the finding and the corrective action, and reply to the Data Principal.' }[r.type];
  App.modal({ title: `${r.type} request · ${esc(r.id)}`, sub: `${esc(r.who)} · received ${App.fd(r.recv)} · due ${App.fd(dueOf(r))}`, body: `<div class="stack-14">${UI.kv([['Data Principal', `${esc(r.who)}<small class="faint" style="display:block">${esc(r.role)}</small>`], ['Request', esc(r.what)], ['Datasets', esc(r.ds.join(', '))], ['Kept by law', esc(r.keep || 'None')]], 2)}
    ${UI.sys('On approval: ' + esc(plan))}${UI.field({ l: 'Note (sent to the Data Principal)', k: 'mdm.dprN', type: 'textarea', rows: 2, v: r.type === 'Grievance' ? 'Masking of contact fields for State users has been verified and the view corrected.' : 'Your request has been completed.' })}</div>`,
    foot: UI.btn('Reject', { kind: 'danger-soft', act: 'mdm.dprDo', data: { id: r.id, v: 'no' } }) + UI.btn('Approve & carry out', { kind: 'primary', icon: 'check', act: 'mdm.dprDo', data: { id: r.id, v: 'ok' } }) }); });
App.act('mdm.dprDo', el => { const r = DPR.find(x => x.id === el.dataset.id), ok = el.dataset.v === 'ok', t = App.nowISO();
  r.status = ok ? 'Completed' : 'Rejected'; r.doneAt = t; r.doneBy = ME();
  if (ok && r.type === 'Correction') { const e = DB.entity('QE-00009377'); if (e && e.contact) e.contact.mobile = '9822045290'; }
  r.outcome = !ok ? 'Rejected with reasons' : { Correction: 'Mobile number corrected in 2 datasets', Erasure: `Personal fields erased in ${r.ds.length - (r.keep ? 1 : 0)} dataset(s); ${r.keep ? r.keep.split(' — ')[0] + ' kept by law' : 'nothing kept'}`, Access: 'Data summary shared via secure link (expires in 7 days)', Grievance: 'Resolved and replied' }[r.type];
  App.audit({ module: 'Data Principal requests', action: `${ok ? 'Approved' : 'Rejected'} ${r.type.toLowerCase()} request`, ref: r.id, old: 'Pending', new: r.outcome });
  if (ok) App.sysAudit({ module: 'Data Principal requests', action: `Carried out ${r.type.toLowerCase()} (System #21)`, ref: r.id, new: r.outcome });
  setLast('ret', [`${esc(r.id)} ${ok ? 'approved' : 'rejected'} — ${esc(r.outcome)}. ${ok && r.keep ? 'Records that must be kept by law were left in place. ' : ''}Logged in the audit trail and the Data Principal informed.`]);
  App.closeModal(); App.toast(ok ? 'Request carried out' : 'Request rejected', 'ok', r.outcome); App.render(); });
App.page('ds', 'retention', { title: 'Retention Schedule', ref: '#12', render: retentionPage });

/* ======================================================================
   #13 MIGRATION VALIDATION REPORT (Go-Live) · System #20
   ====================================================================== */
const MIG = [
  { b: 'NABL', sys: 'NABL Web Portal · NABL Medical Portal · G-LAP', from: 2013, src: 52418, mig: 52071, gold: 18240, status: 'Pending sign-off', signer: 'Dr. Anil Kapoor', reasons: [['Mandatory field missing (scope / discipline)', 142], ['Unmapped legacy status code', 57], ['Invalid PIN / address', 61], ['Duplicate application number', 48], ['Date outside the migration window', 39]] },
  { b: 'NABH', sys: 'NABH accreditation & certification portals', from: 2012, src: 31766, mig: 31590, gold: 9874, status: 'Validated', signedBy: 'NABH Board Administrator', signedAt: '2026-11-14T16:30', reasons: [['HFR ID format invalid', 64], ['Mandatory field missing (bed count)', 51], ['Duplicate application number', 34], ['Unmapped legacy stage code', 27]] },
  { b: 'NABCB', sys: 'NABCB portal', from: 2015, src: 6120, mig: 6074, gold: 2310, status: 'Pending sign-off', signer: 'NABCB Board Administrator', reasons: [['Mandatory field missing', 28], ['Invalid CIN', 18]] },
  { b: 'NABET', sys: 'NABET portal', from: 2016, src: 5480, mig: 5402, gold: 2950, status: 'Pending sign-off', signer: 'NABET Board Administrator', reasons: [['Unmapped status code', 44], ['Mandatory field missing (sector)', 34]] },
  { b: 'NBQP', sys: 'NBQP portal', from: 2016, src: 8935, mig: 8890, gold: 4120, status: 'Pending sign-off', signer: 'NBQP Board Administrator', reasons: [['Duplicate person record', 29], ['Invalid email / mobile', 16]] },
  { b: 'NDIE', sys: 'NDIE scheme portal & MIS (files)', from: 2022, src: 41205, mig: 40688, gold: 37905, status: 'Pending sign-off', signer: 'NDIE Division Head', note: 'Scheme data available from 2022 (as available)', reasons: [['Udyam number format invalid', 233], ['District not in LGD master', 162], ['Duplicate row in file', 122]] },
  { b: 'PADD', sys: 'PADD scheme MIS (files)', from: 2019, src: 1840, mig: 1822, gold: 1160, status: 'Pending sign-off', signer: 'PADD Division Head', note: 'Scheme data available from 2019 (as available)', reasons: [['Mandatory field missing', 11], ['Date outside the migration window', 7]] }
];
function migrationPage() {
  const sel = App.get('mdm.mig', 'NABL'), m = MIG.find(x => x.b === sel), yrs = 2026 - m.from + 1, rej = m.src - m.mig;
  const r = prng(m.b.charCodeAt(2) * 97), w = Array.from({ length: yrs }, (_, i) => (1 + i * .12) * (.85 + r() * .3)), ws = w.reduce((s, x) => s + x, 0);
  const per = w.map((x, i) => ({ l: String(m.from + i).slice(2), v: Math.round(m.mig * x / ws), tip: `${m.from + i}\n${App.num(Math.round(m.mig * x / ws))} records migrated` }));
  const years = Array.from({ length: 14 }, (_, i) => 2013 + i);
  return UI.ph({ title: 'Migration Validation Report', eyebrow: UI.golive(), sub: 'Historical application and accreditation data migrated per Board — minimum the last 10 years, or as available — cleansed, validated and matched into golden records (System #20).' })
    + (LAST.mig ? `<div class="stack-8 mb">${lastSys('mig')}</div>` : '')
    + UI.card({ flush: true, cls: 'mb', body: UI.table({ rows: MIG, rowAct: x => ({ act: 'mdm.migSel', data: { b: x.b } }), rowCls: x => x.b === sel ? 'mdm-sel' : '', cols: [
      { l: 'Board', r: x => UI.board(x.b, { sm: true }) + `<small>${esc(x.sys)}</small>` }, { l: 'Years covered', r: x => `${x.from}–2026 · <b>${2026 - x.from + 1}</b> yrs${2026 - x.from + 1 < 10 ? `<small>${esc(x.note || '')}</small>` : ''}` },
      { l: 'In source', al: 'r', r: x => App.num(x.src) }, { l: 'Migrated', al: 'r', r: x => App.num(x.mig) }, { l: 'Rejected', al: 'r', r: x => `<b style="color:var(--red-ink)">${App.num(x.src - x.mig)}</b>` },
      { l: 'Reconciled', r: x => `<span class="mdm-cell">${meter(x.mig / x.src, 'ok')}<b>${(x.mig / x.src * 100).toFixed(1)}%</b></span>` }, { l: 'Status', r: x => UI.chip(x.status) + (x.signedAt ? `<small>${esc(x.signedBy)} · ${App.fds(x.signedAt)}</small>` : '') }] }) })
    + `<div class="kpis">${UI.kpi({ label: `${m.b} · records in source`, value: App.num(m.src), icon: 'database', tone: 'info' })}${UI.kpi({ label: 'Migrated', value: App.num(m.mig), icon: 'checkc', sub: (m.mig / m.src * 100).toFixed(2) + '% of source' })}${UI.kpi({ label: 'Rejected', value: App.num(rej), icon: 'ban', tone: 'bad', sub: 'Listed with reasons below' })}${UI.kpi({ label: 'Matched into golden records', value: App.num(m.gold), icon: 'building', tone: 'frozen', sub: 'Unique Entity IDs' })}</div>`
    + `<div class="grid g2 mb">${UI.card({ title: 'Records migrated per year', icon: 'calendar', sub: `${yrs} years covered (${m.from}–2026)${yrs >= 10 ? ' · meets the 10-year minimum' : ' · ' + esc(m.note || '')}`, body: Chart.bars({ data: per, h: 200 }) + `<div class="mdm-years mt-8">${years.map(y => `<span class="${y < m.from ? 'off' : ''}">${y}</span>`).join('')}</div>` })}
      ${UI.card({ title: 'Rejected with reasons', icon: 'ban', body: Chart.hbars({ data: m.reasons.map(([l, v]) => ({ l, v })), color: '#D93025' }) + `<p class="mdm-note mt-8">${App.num(m.reasons.reduce((s, x) => s + x[1], 0))} of ${App.num(rej)} rejected records are explained by these reasons; the rest are listed in the detailed report file.</p>` })}</div>`
    + UI.card({ title: 'Sign-off', icon: 'checkc', body: m.status === 'Validated' ? UI.callout('ok', `${m.b} migration validated`, `Signed off by ${esc(m.signedBy)} on ${App.fdt(m.signedAt)}${m.remark ? ' · “' + esc(m.remark) + '”' : ''}.`)
      : `<div class="form-grid">${UI.field({ l: 'Signed off by (Board representative)', k: 'mdm.mig.by.' + m.b, v: m.signer })}${UI.field({ l: 'Remark', k: 'mdm.mig.rm.' + m.b, v: 'Counts reconciled; rejected records reviewed with the Board.' })}</div><div class="mt-8">${UI.check({ k: 'mdm.mig.ok.' + m.b, l: 'I confirm the counts, the years covered and the rejected records have been reviewed' })}</div>`,
      foot: m.status === 'Validated' ? '' : `<div class="row" style="justify-content:flex-end">${UI.btn('Sign off & mark validated', { kind: 'primary', icon: 'check', act: 'mdm.migSign', data: { b: m.b } })}</div>` });
}
App.act('mdm.migSel', el => App.set('mdm.mig', el.dataset.b));
App.act('mdm.migSign', el => { const m = MIG.find(x => x.b === el.dataset.b);
  if (!App.get('mdm.mig.ok.' + m.b, false)) { App.toast('Confirm the review first', 'warn', 'Tick the confirmation box'); return; }
  m.status = 'Validated'; m.signedBy = App.get('mdm.mig.by.' + m.b, m.signer); m.signedAt = App.nowISO(); m.remark = App.get('mdm.mig.rm.' + m.b, '');
  App.audit({ module: 'Data migration', action: `Signed off ${m.b} migration`, ref: m.b, old: 'Pending sign-off', new: `Validated · ${m.signedBy}` });
  App.sysAudit({ module: 'Data migration', action: `Marked ${m.b} migration as validated (System #20)`, ref: m.b, new: `${App.num(m.mig)} of ${App.num(m.src)} records · ${2026 - m.from + 1} years` });
  setLast('mig', [`<b>${m.b}</b> migration marked as validated — signed off by ${esc(m.signedBy)} (${App.num(m.mig)} records, ${2026 - m.from + 1} years).`]);
  App.toast(`${m.b} migration validated`, 'ok', 'Recorded in the audit log'); App.render(); });
App.page('ds', 'migration', { title: 'Migration Validation', ref: '#13', render: migrationPage });
})();
