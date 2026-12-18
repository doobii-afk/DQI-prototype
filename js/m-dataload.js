/* QCI DQI prototype — Data Load (PoC features list 6.0: simulates the Board portal connectors)
 *   sa/dataload · tabs: Upload Applications · Upload Related Records · Upload History
 * Valid rows are written into DB as real entities / applications / NCs / invoices / tickets / assessors (same shapes as data.js),
 * DB.bump() refreshes every scope, and DB.runMatching (m-mdm.js) runs duplicate matching on the new organisations.
 */
(() => {
const esc = App.esc;
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = a => a[Math.floor(rnd() * a.length)];
const AL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const SECTOR_OF = { NABL: '7120', NABH: '86', NABCB: 'M', NABET: '85', NBQP: '85', NDIE: 'C', PADD: 'O' };
const TYPE_OF = { NABL: 'Laboratory', NABH: 'Healthcare organisation', NABCB: 'Conformity assessment body', NABET: 'Organisation', NBQP: 'Training provider', NDIE: 'MSME enterprise', PADD: 'Public office' };
const NAMES = { NABL: [['Kaveri', 'Orion', 'Nirmal', 'Sahyadri', 'Vasundhara', 'Spectrum', 'Zenith', 'Pristine', 'Anand', 'Deccan'], ['Testing Laboratory', 'Analytical Labs', 'Calibration Centre', 'Diagnostics', 'Food Testing Lab']],
  NABH: [['Aastha', 'Sevadham', 'Matrix', 'Pranav', 'Sanjivani', 'Lotus', 'Arogyam', 'Nova', 'Surya', 'Krupa'], ['Hospital', 'Multispeciality Hospital', 'Eye Care Centre', 'Nursing Home', 'Blood Centre']],
  NABCB: [['Certifix', 'Assurance', 'Integra', 'Veritas India', 'Prism', 'Qualitas', 'Trusted', 'Benchmark'], ['Certification Pvt Ltd', 'Inspection Services', 'Assessment Services']] };
const nameFor = b => { const [a, c] = NAMES[b] || [['Prime', 'Apex', 'Unity'], ['Services', 'Institute']]; return pick(a) + ' ' + pick(c); };
const panOf = () => AL[ri(0, 25)] + AL[ri(0, 25)] + AL[ri(0, 25)] + 'C' + AL[ri(0, 25)] + String(ri(1000, 9999)) + AL[ri(0, 25)];
const sty = document.createElement('style');
sty.textContent = `
.dl-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:16px}
.dl-step{display:flex;gap:12px;align-items:flex-start;padding:14px 16px;border-radius:14px;background:var(--card);box-shadow:var(--shadow);border:1px solid rgba(16,24,40,.035)}
.dl-step .n{width:28px;height:28px;border-radius:50%;background:var(--brand);color:#fff;display:grid;place-items:center;font-weight:700;font-size:13px;flex:none}
.dl-step.done .n{background:var(--green)}
.dl-step b{display:block;font-size:13.5px}.dl-step small{display:block;font-size:12px;color:var(--ink-3);margin:2px 0 8px}
.dl-drop{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.dl-drop input[type=file]{font-size:12px;max-width:220px}
.dl-sum{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:14px}
.dl-match{display:flex;gap:14px;align-items:center;padding:14px 16px;border-radius:14px;background:linear-gradient(90deg,var(--brand-tt),#fff);border:1px solid #D5E1F3;margin-bottom:14px;flex-wrap:wrap}
.dl-match > .i{width:30px;height:30px;padding:6px;border-radius:9px;background:var(--brand);color:#fff}
.dl-match b{display:block}.dl-match small{color:var(--ink-2);font-size:12.5px}
.dl-match .mini{background:var(--card)}
.dl-err{color:var(--red-ink);font-size:12px;display:block}
@media (max-width:1100px){.dl-steps,.dl-sum{grid-template-columns:1fr 1fr}}`;
document.head.appendChild(sty);

const dlCSV = (name, rows) => { const csv = rows.map(r => r.map(x => { x = String(x ?? ''); return /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }).join(',')).join('\n');
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { } };
const parseCSV = txt => { const out = []; let row = [], f = '', q = false; txt = txt.replace(/^﻿/, '');
  for (let i = 0; i < txt.length; i++) { const c = txt[i];
    if (q) { if (c === '"' && txt[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(f); f = ''; if (row.some(x => x.trim())) out.push(row); row = []; } else f += c; }
  row.push(f); if (row.some(x => x.trim())) out.push(row); return out; };

/* ---------- upload history (seeded) ---------- */
DB.uploads = DB.uploads || [
  { id: 'UP-2026-0041', file: 'NABL_applications_Oct2026.csv', type: 'Applications', board: 'NABL', by: 'Vikram Sethi', t: '2026-11-02T11:20', loaded: 418, failed: 6, errors: [[14, 'DQI-NABL-2026-000611', 'Unknown scheme "NABL-FT"'], [88, '', 'Missing Application ID'], [131, 'DQI-NABL-2026-000702', 'Invalid PAN "AAACN12K"'], [207, 'DQI-NABL-2026-000790', 'State LGD code "38" not found'], [311, 'DQI-NABL-2026-000898', 'Invalid received date "31-09-2026"'], [402, 'DQI-NABL-2026-000982', 'Duplicate Application ID in file']], match: { checked: 412, autoMerged: 3, review: 5 } },
  { id: 'UP-2026-0042', file: 'NABH_applications_Oct2026.csv', type: 'Applications', board: 'NABH', by: 'Vikram Sethi', t: '2026-11-02T15:05', loaded: 296, failed: 3, errors: [[41, 'DQI-NABH-2026-000404', 'Unknown stage "Final audit"'], [98, '', 'Missing Application ID'], [233, 'DQI-NABH-2026-000611', 'Invalid PAN "XYZ"']], match: { checked: 290, autoMerged: 2, review: 4 } },
  { id: 'UP-2026-0043', file: 'NABCB_applications_Oct2026.csv', type: 'Applications', board: 'NABCB', by: 'Farhan Qureshi', t: '2026-11-03T10:40', loaded: 74, failed: 0, errors: [], match: { checked: 74, autoMerged: 0, review: 1 } },
  { id: 'UP-2026-0044', file: 'NABL_nonconformities_Oct2026.csv', type: 'Non-conformities', board: 'NABL', by: 'Farhan Qureshi', t: '2026-11-04T09:15', loaded: 1240, failed: 9, errors: [[17, 'DQI-NABL-2026-009999', 'Application ID not found'], [55, 'DQI-NABL-2026-000233', 'Grade must be Major, Minor or Observation']] },
  { id: 'UP-2026-0045', file: 'QCI_invoices_Oct2026.csv', type: 'Invoices', board: 'NABH', by: 'Pooja Bansal', t: '2026-11-05T17:30', loaded: 611, failed: 2, errors: [[301, 'DQI-NABH-2026-000777', 'Amount must be a positive number'], [440, 'DQI-NABH-2025-009120', 'Application ID not found']] }
];
const upId = () => 'UP-2026-' + String(41 + DB.uploads.length).padStart(4, '0');

/* ---------- applications template, sample, validation ---------- */
const ACOLS = ['Application ID', 'Board registration no.', 'Organisation name', 'PAN', 'GSTIN', 'Address', 'PIN code', 'State LGD code', 'District LGD code', 'Scheme code', 'Received date (YYYY-MM-DD)', 'Current stage', 'Status', 'Fee (INR)', 'Contact name', 'Contact email'];
const STATUSES = ['In progress', 'Approved', 'Rejected'];
const schemesOf = b => DB.schemes.filter(s => s.board === b && s.status !== 'Retired');
let appSeq = 0;
const newAppId = b => { let id; do { id = `DQI-${b}-2026-${String(860000 + (++appSeq)).padStart(6, '0')}`; } while (DB.app(id)); return id; };
const sampleApps = b => {
  seed = 11 + b.length * 31 + DB.uploads.length * 7;
  const st = DB.structure(b), stages = st.stages.filter(s => s.common !== 'Certificate'), schs = schemesOf(b), rows = [];
  const states = ['27', '29', '33', '07', '09', '24', '36', '19', '08', '06'];
  const row = (o = {}) => { const s = DB.state(o.state || pick(states)), d = o.district ? DB.district(o.district) : pick(s.d), pan = o.pan || panOf(), name = o.name || nameFor(b);
    const status = o.status || (rnd() < .2 ? 'Approved' : 'In progress');
    return [o.id !== undefined ? o.id : newAppId(b), `${b.slice(0, 3)}-${ri(20000, 29999)}`, name, pan, o.gstin || s.code + pan + '1Z' + ri(1, 9), o.addr || `${ri(1, 220)}, ${pick(['Industrial Area', 'Ring Road', 'Station Road', 'Civil Lines', 'MG Road'])}, ${d.name}`, o.pin || String(ri(110001, 855117)),
      o.stateCode || s.code, d.code, o.scheme || pick(schs).id, o.received || `2026-${String(ri(4, 10)).padStart(2, '0')}-${String(ri(1, 28)).padStart(2, '0')}`,
      status === 'Approved' ? st.stages[st.stages.length - 1].name : pick(stages).name, status, String(Math.round(ri(40000, 300000) / 500) * 500), o.contact || pick(['Ravi Kumar', 'Sunita Rao', 'Anil Shah', 'Meena Iyer', 'Kiran Joshi']), 'quality@' + name.split(' ')[0].toLowerCase() + '.in']; };
  for (let i = 0; i < 34; i++) rows.push(row());
  /* deliberate cross-Board duplicates for the PoC de-duplication demo */
  const others = DB.entities.filter(e => e.board !== b && !e.boards.includes(b) && e.status === 'Active' && e.pan && /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(e.pan));
  const same = others[7], sim = others.find((e, i) => i > 20 && e.state !== (same || {}).state && e.name.split(' ').length >= 2);
  if (same) rows.splice(5, 0, row({ name: /Pvt Ltd/.test(same.name) ? same.name.replace('Pvt Ltd', 'Private Limited') : same.name.toUpperCase(), pan: same.pan, gstin: same.gstin, state: same.state, district: same.district, pin: same.pin, addr: same.addr }));
  if (sim) { const w = sim.name.split(' '); rows.splice(12, 0, row({ name: w[0] + ' & ' + w.slice(1).join(' ').replace(/Pvt Ltd|LLP/, '').trim() + ' Pvt. Ltd.', state: sim.state, district: sim.district })); }
  /* rows that must fail validation */
  rows.splice(3, 0, row({ id: '' }));
  rows.splice(17, 0, row({ scheme: b + '-XYZ' }));
  rows.splice(24, 0, row({ stateCode: '99' }));
  rows.splice(30, 0, row({ pan: 'ABCDE12' }));
  return rows;
};
const stageByName = (b, v) => { const st = DB.structure(b); const x = String(v || '').trim().toLowerCase(); return st.stages.find(s => s.id === x || s.name.toLowerCase() === x); };
const validateApps = (b, raw) => { const seen = new Set();
  return raw.map((c, i) => { const [id, reg, name, pan, gstin, addr, pin, stc, dc, sch, rec, stage, status, fee] = c.map(x => String(x ?? '').trim()), errs = [];
    if (!id) errs.push('Missing Application ID'); else if (DB.app(id)) errs.push('Application ID already exists'); else if (seen.has(id)) errs.push('Duplicate Application ID in file'); seen.add(id);
    if (!name) errs.push('Missing organisation name');
    const s = DB.scheme(sch); if (!s || s.board !== b) errs.push(`Unknown scheme "${sch}" for ${b}`); else if (s.status === 'Retired') errs.push(`Scheme "${sch}" is retired`);
    const S = DB.state(stc); if (!S) errs.push(`State LGD code "${stc}" not found`); else if (dc && !S.d.some(d => d.code === dc)) errs.push(`District LGD code "${dc}" is not in ${S.name}`);
    if (pan && !PAN_RE.test(pan)) errs.push(`Invalid PAN "${pan}"`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rec) || rec > DB.TODAY) errs.push(`Invalid received date "${rec}"`);
    if (!stageByName(b, stage)) errs.push(`Unknown stage "${stage}" in the ${b} tracking structure`);
    if (!STATUSES.includes(status)) errs.push(`Unknown status "${status}"`);
    if (fee && !(+fee > 0)) errs.push('Fee must be a positive number');
    return { i: i + 2, c, id, name, pan, sch, stc, errs }; }); };
/* build an application in the same shape data.js generates */
const buildApp = (b, o) => {
  const st = DB.structure(b), stages = st.stages, target = stageByName(b, o.stage), ti = stages.indexOf(target), hist = [];
  let t = o.received;
  const last = o.status === 'Approved' ? stages.length - 1 : ti;
  for (let i = 0; i <= last; i++) { const s = stages[i]; const dur = Math.max(2, Math.round(s.sla * .8));
    if (i === last) { const inD = t > DB.TODAY ? DB.TODAY : t; hist.push({ stage: s.id, in: inD, out: o.status === 'In progress' ? null : inD, by: o.officer }); break; }
    let out = DB.add(t, dur); if (out >= DB.TODAY) out = DB.add(DB.TODAY, -(last - i)); hist.push({ stage: s.id, in: t, out, by: o.officer }); t = out; }
  const cur = hist[hist.length - 1], cs = stages.find(s => s.id === cur.stage), decided = o.status === 'In progress' ? null : cur.in;
  const a = { id: o.id, board: b, scheme: o.scheme, entity: o.entity.id, state: o.entity.state, district: o.entity.district, sector: o.entity.sector, native: false, srcId: o.reg, received: o.received, officer: o.officer, assessor: null, fee: o.fee, scope: '', renewal: false, kind: 'Initial',
    hist, tsId: st.id, tsv: st.version, stage: cur.stage, status: o.status, decided, common: o.status === 'Approved' ? 'Certificate' : cs.common, days: o.status === 'In progress' ? DB.days(cur.in) : 0, sla: cs.sla, due: o.status === 'In progress' ? DB.add(cur.in, cs.sla) : null, tat: decided ? DB.days(o.received, decided) : null, ncs: 0, loadedBy: o.upload };
  a.breach = o.status === 'In progress' && cs.sla > 0 && a.days > cs.sla;
  return a;
};
let entSeq = 0;
const newEntId = () => { let id; do { id = 'QE-' + String(30000000 + (++entSeq) * 3).padStart(8, '0'); } while (DB.entity(id)); return id; };
const loadApps = (b, rows, file) => {
  const ok = rows.filter(r => !r.errs.length), up = upId(), entityIds = [], appIds = [];
  ok.forEach(r => { const [id, reg, name, pan, gstin, addr, pin, stc, dc, sch, rec, stage, status, fee, cname, cmail] = r.c.map(x => String(x ?? '').trim());
    const S = DB.state(stc), d = (dc && S.d.find(x => x.code === dc)) || S.d[0];
    let org = pan && DB.orgs.find(o => o.pan === pan);
    if (!org) { org = { id: 'QO-' + String(70000 + DB.orgs.length * 3).padStart(6, '0'), name: name.replace(/ – .*/, ''), pan, cin: '', gstin }; DB.orgs.push(org); }
    const e = { id: newEntId(), org: org.id, name, type: TYPE_OF[b] || 'Organisation', board: b, boards: [b], addr, pin, district: d.code, state: S.code, sector: SECTOR_OF[b] || 'M', pan, gstin, cin: '', udyam: '', hfr: '', src: { [b]: reg }, crm: '', qsetu: '',
      lat: d.lat + (rnd() - .5) * .3, lng: d.lng + (rnd() - .5) * .3, contact: { name: cname || 'Quality Manager', email: cmail || '', mobile: '9' + ri(100000000, 999999999) }, status: 'Active', created: DB.TODAY, history: [{ t: App.nowISO(), what: `Loaded from ${file} (${up})`, by: App.user().name }], loadedBy: up };
    DB.entities.push(e); entityIds.push(e.id);
    const a = buildApp(b, { id, reg, scheme: sch, entity: e, received: rec, stage, status, fee: +fee || 100000, officer: (DB.officers[b] || ['Board officer'])[0], upload: up });
    DB.apps.push(a); appIds.push(a.id);
    DB.invoices.push({ no: `INV/${b}/${rec.slice(2, 4)}${rec.slice(5, 7)}/${ri(10000, 99999)}`, date: rec, due: DB.add(rec, 30), amount: Math.round(a.fee * .25 / 100) * 100, kind: 'Application fee', status: 'Paid', paidOn: DB.add(rec, 5), board: b, scheme: sch, entity: e.id, app: a.id, state: a.state });
    if (status === 'Approved') { const c = { no: `${b}/${sch.split('-')[1]}-${ri(10000, 99999)}`, app: a.id, entity: e.id, board: b, scheme: sch, scope: '', from: a.decided, to: DB.add(a.decided, 2 * 365 - 1), status: 'Active', issuedIn: b + ' portal', state: a.state, district: a.district }; DB.certs.push(c); a.cert = c.no; }
  });
  DB.bump();
  let match = null;
  if (DB.runMatching) { try { match = DB.runMatching({ trigger: 'upload', board: b, entityIds, by: App.user().name }); } catch (e) { console.error(e); } }
  const rec = { id: up, file, type: 'Applications', board: b, by: App.user().name, t: App.nowISO(), loaded: ok.length, failed: rows.length - ok.length, errors: rows.filter(r => r.errs.length).map(r => [r.i, r.id, r.errs.join('; ')]), match, appIds, entityIds };
  DB.uploads.unshift(rec);
  App.audit({ module: 'Data load', action: `Uploaded ${b} applications`, ref: file, old: '—', new: `${rec.loaded} loaded · ${rec.failed} rejected${match ? ` · matching: ${match.autoMerged || 0} auto-merged, ${match.review || 0} to steward review` : ''}`, board: b });
  App.sysAudit({ module: 'Data load', action: `Created ${entityIds.length} organisations and ${appIds.length} applications; refreshed dashboards`, ref: up, board: b });
  if (match) App.sysAudit({ module: 'Master data', action: `Duplicate matching on upload: ${match.checked || 0} checked · ${match.autoMerged || 0} auto-merged · ${match.review || 0} sent to steward review`, ref: up, board: b });
  return rec;
};

/* ---------- related records ---------- */
const RTYPES = {
  nc: { l: 'Non-conformities', cols: ['Application ID', 'NC no.', 'Clause', 'Grade (Major / Minor / Observation)', 'Status (Open / Closed)', 'Raised date', 'Closure date'] },
  inv: { l: 'Invoices', cols: ['Application ID', 'Invoice no.', 'Invoice date', 'Amount (INR)', 'Status (Paid / Outstanding)', 'Paid on'] },
  tkt: { l: 'Helpdesk tickets', cols: ['Application ID', 'Ticket ID', 'Category', 'Opened', 'Status (Open / In progress / Closed)', 'Closed on'] },
  asr: { l: 'Assessors', cols: ['Application ID', 'Assessor name', 'Board assessor ID', 'State LGD code'] }
};
const isD = v => /^\d{4}-\d{2}-\d{2}$/.test(v) && v <= DB.TODAY;
const sampleRel = (type, b) => {
  seed = 99 + type.length * 13 + DB.uploads.length;
  const last = DB.uploads.find(u => u.type === 'Applications' && u.appIds && u.board === b);
  const ids = (last ? last.appIds : DB.apps.filter(a => a.board === b && a.status === 'In progress').slice(0, 12).map(a => a.id)).slice(0, 10);
  const rows = ids.map((id, i) => { const a = DB.app(id), d0 = a.hist[Math.min(1, a.hist.length - 1)].in;
    if (type === 'nc') return [id, String(i % 3 + 1), pick(['6.4 Equipment', '7.7 Ensuring validity of results', '7.2 Selection of methods', '8.7 Corrective actions']), pick(['Major', 'Minor', 'Observation']), i % 2 ? 'Closed' : 'Open', d0, i % 2 ? DB.add(d0, 20) > DB.TODAY ? DB.TODAY : DB.add(d0, 20) : ''];
    if (type === 'inv') return [id, `INV/${b}/2611/${ri(10000, 99999)}`, d0, String(Math.round(a.fee * .75 / 100) * 100), i % 3 ? 'Paid' : 'Outstanding', i % 3 ? DB.add(d0, 10) > DB.TODAY ? DB.TODAY : DB.add(d0, 10) : ''];
    if (type === 'tkt') return [id, 'QS-' + (250000 + i * 7), pick(['Application status query', 'Assessment scheduling', 'Payment / invoice issue']), d0, i % 2 ? 'Closed' : 'Open', i % 2 ? DB.add(d0, 4) > DB.TODAY ? DB.TODAY : DB.add(d0, 4) : ''];
    return [id, pick(['Dr. ', '']) + pick(['Rajesh', 'Kavita', 'Sameer', 'Lata', 'Vinod']) + ' ' + pick(['Kulkarni', 'Menon', 'Bose', 'Gupta', 'Rao']), `${b.slice(0, 3)}/AS/${ri(100, 999)}`, a.state]; });
  rows.splice(2, 0, ['DQI-' + b + '-2026-999999'].concat(rows[0].slice(1)));
  if (type === 'nc') rows.splice(6, 0, rows[1].slice(0, 3).concat(['Critical'], rows[1].slice(4)));
  if (type === 'inv') rows.splice(6, 0, rows[1].slice(0, 3).concat(['-500'], rows[1].slice(4)));
  if (type === 'tkt') rows.splice(6, 0, rows[1].slice(0, 3).concat(['31-11-2026'], rows[1].slice(4)));
  if (type === 'asr') rows.splice(6, 0, rows[1].slice(0, 1).concat([''], rows[1].slice(2)));
  return rows;
};
const validateRel = (type, raw) => raw.map((c, i) => { c = c.map(x => String(x ?? '').trim()); const errs = [], a = DB.app(c[0]);
  if (!c[0]) errs.push('Missing Application ID'); else if (!a) errs.push(`Application ID "${c[0]}" not found`);
  if (type === 'nc') { if (!['Major', 'Minor', 'Observation'].includes(c[3])) errs.push('Grade must be Major, Minor or Observation'); if (!['Open', 'Closed'].includes(c[4])) errs.push('Status must be Open or Closed'); if (!isD(c[5])) errs.push('Invalid raised date'); if (c[4] === 'Closed' && !isD(c[6])) errs.push('Closure date needed for a closed NC'); }
  if (type === 'inv') { if (!(+c[3] > 0)) errs.push('Amount must be a positive number'); if (!isD(c[2])) errs.push('Invalid invoice date'); if (!['Paid', 'Outstanding'].includes(c[4])) errs.push('Status must be Paid or Outstanding'); }
  if (type === 'tkt') { if (!isD(c[3])) errs.push(`Invalid opened date "${c[3]}"`); if (!['Open', 'In progress', 'Closed'].includes(c[4])) errs.push('Unknown status'); }
  if (type === 'asr') { if (!c[1]) errs.push('Missing assessor name'); if (!DB.state(c[3])) errs.push('State LGD code not found'); }
  return { i: i + 2, c, id: c[0], a, errs }; });
const loadRel = (type, rows, file) => {
  const ok = rows.filter(r => !r.errs.length), up = upId(), boards = new Set();
  ok.forEach(({ c, a }) => { boards.add(a.board);
    if (type === 'nc') { const n = DB.ncs.filter(x => x.app === a.id).length + 1; DB.ncs.push({ id: `NC-${a.id.slice(4)}-U${n}`, no: n, app: a.id, board: a.board, scheme: a.scheme, clause: c[2], grade: c[3], raised: c[5], closed: c[4] === 'Closed' ? c[6] : null, status: c[4], state: a.state, desc: 'Loaded from ' + file }); a.ncs = (a.ncs || 0) + 1; }
    if (type === 'inv') DB.invoices.push({ no: c[1], date: c[2], due: DB.add(c[2], 30), amount: +c[3], kind: 'Assessment fee', status: c[4], paidOn: c[4] === 'Paid' ? c[5] || c[2] : null, board: a.board, scheme: a.scheme, entity: a.entity, app: a.id, state: a.state });
    if (type === 'tkt') { const closed = c[4] === 'Closed' ? c[5] || DB.TODAY : null; DB.tickets.unshift({ id: c[1], board: a.board, cat: c[2], entity: a.entity, app: a.id, opened: c[3], closed, status: c[4], state: a.state, sla: 7, res: closed ? DB.days(c[3], closed) : null, breach: closed ? DB.days(c[3], closed) > 7 : DB.days(c[3]) > 7, subject: c[2] + ' – ' + ((DB.entity(a.entity) || {}).name || '') }); }
    if (type === 'asr') { let p = DB.people.find(x => (x.srcIds || {})[a.board] === c[2]); if (!p) { p = { id: 'QP-' + String(60000 + DB.people.length * 7).padStart(6, '0'), name: c[1], boards: [a.board], state: c[3], type: 'Assessor', email: '', srcIds: { [a.board]: c[2] } }; DB.people.push(p); } a.assessor = p.id; }
  });
  DB.bump();
  const b = [...boards].join(', ') || '—';
  const rec = { id: up, file, type: RTYPES[type].l, board: b, by: App.user().name, t: App.nowISO(), loaded: ok.length, failed: rows.length - ok.length, errors: rows.filter(r => r.errs.length).map(r => [r.i, r.id, r.errs.join('; ')]), appIds: [...new Set(ok.map(r => r.id))] };
  DB.uploads.unshift(rec);
  App.audit({ module: 'Data load', action: `Uploaded ${RTYPES[type].l.toLowerCase()}`, ref: file, old: '—', new: `${rec.loaded} loaded · ${rec.failed} rejected · linked to ${rec.appIds.length} applications`, board: boards.size === 1 ? b : null });
  return rec;
};

/* ---------- page ---------- */
const DL = { board: 'NABL', file: null, rows: null, res: null };
const RL = { type: 'nc', board: 'NABL', file: null, rows: null, res: null };
const step = (n, done, t, s, body) => `<div class="dl-step ${done ? 'done' : ''}"><span class="n">${done ? UI.i('check') : n}</span><div style="min-width:0;flex:1"><b>${t}</b><small>${s}</small>${body}</div></div>`;
const errTable = rows => UI.table({ cls: 'dense', rows, rowCls: r => r.errs.length ? 'row-bad' : '', cols: [{ l: 'Row', r: r => `<span class="mono">${r.i}</span>` }, { l: 'Application ID', r: r => r.id ? `<span class="mono">${esc(r.id)}</span>` : '<span class="faint">—</span>' }, { l: 'Details', r: r => esc((r.name || (r.c && r.c[1]) || '') + (r.sch ? ' · ' + r.sch : '')) }, { l: 'Result', r: r => r.errs.length ? UI.chip('Rejected', 'bad') + r.errs.map(e => `<span class="dl-err">${esc(e)}</span>`).join('') : UI.chip('Valid', 'ok') }] });
const appsTab = () => {
  const ok = DL.rows ? DL.rows.filter(r => !r.errs.length).length : 0, bad = DL.rows ? DL.rows.length - ok : 0, R = DL.res;
  const boards = DB.boards.filter(b => b.status !== 'Inactive' && DB.structure(b.id));
  let html = `<div class="dl-steps">
    ${step(1, !!DL.board, 'Board', 'Whose portal data is this?', `<div class="sel-wrap full"><select data-dl="board">${boards.map(b => `<option value="${b.id}" ${DL.board === b.id ? 'selected' : ''}>${b.id} · ${esc(b.full)}</option>`).join('')}</select>${UI.i('cd')}</div>`)}
    ${step(2, false, 'Download template', ACOLS.length + ' columns · stages from the ' + DL.board + ' tracking structure', UI.btn('CSV template', { act: 'dl.tpl', sm: true, icon: 'download' }))}
    ${step(3, !!DL.rows, 'Upload file', 'Excel saved as CSV, or use the sample file', `<div class="dl-drop"><input type="file" accept=".csv,text/csv" data-dl="file">${UI.btn('Use sample file', { act: 'dl.sample', sm: true, kind: 'soft', icon: 'file' })}</div>`)}</div>`;
  if (R) {
    const m = R.match || {};
    html += `<div class="dl-sum">${UI.kpi({ label: 'Rows loaded', value: App.num(R.loaded), icon: 'checkc', tone: 'ok', sub: R.board + ' applications now on dashboards' })}${UI.kpi({ label: 'Rows rejected', value: R.failed, icon: 'alert', tone: R.failed ? 'bad' : 'ok', sub: 'See the error report' })}${UI.kpi({ label: 'New organisations', value: R.entityIds.length, icon: 'building', tone: 'info' })}${UI.kpi({ label: 'Upload', value: esc(R.id), icon: 'upload', tone: 'info', sub: App.fdt(R.t) })}</div>
      <div class="dl-match">${UI.i('merge')}<div style="flex:1;min-width:240px"><b>Duplicate matching ran automatically on the new organisations</b><small>${DB.runMatching ? 'Module 9 · matched against every Board\'s golden records' : 'Matching service not available in this build'}</small></div>
        ${UI.mini('Checked', m.checked ?? '—')}${UI.mini('Auto-merged', m.autoMerged ?? '—', m.autoMerged ? 'ok' : '')}${UI.mini('Steward review', m.review ?? '—', m.review ? 'warn' : '')}${UI.mini('New golden records', m.newGolden ?? '—')}
        ${UI.btn('Open match review queue', { go: '#/sa/mrun', sm: true, kind: 'primary', icon: 'ar', iconRight: true })}</div>
      ${UI.sys(`Loaded ${R.loaded} applications and ${R.entityIds.length} organisations from ${esc(R.file)} · dashboards refreshed`, R.t)}
      <div class="grid g2 mt">${UI.card({ title: 'Loaded applications', icon: 'filetext', sub: 'Open any record — it now appears in drill-downs and dashboards', flush: true, body: UI.table({ cls: 'dense', rows: R.appIds.slice(0, 8).map(DB.app).filter(Boolean), cols: [{ l: 'Application', r: a => UI.appLink(a.id, 'ld') }, { l: 'Organisation', r: a => esc((DB.entity(a.entity) || {}).name || '') }, { l: 'Stage', r: a => UI.stage(a.common) }, { l: 'Status', r: a => UI.chip(a.status) }] }) + (R.appIds.length > 8 ? `<p class="sa-note" style="padding:8px 20px">+ ${R.appIds.length - 8} more</p>` : '') })}
        ${UI.card({ title: 'Validation error report', icon: 'alert', actions: R.failed ? UI.btn('Download error report', { act: 'dl.errs', data: { id: R.id }, sm: true, icon: 'download' }) : '', flush: true, body: R.errors.length ? UI.table({ cls: 'dense', rows: R.errors, cols: [{ l: 'Row', r: e => `<span class="mono">${e[0]}</span>` }, { l: 'Application ID', r: e => e[1] ? `<span class="mono">${esc(e[1])}</span>` : '—' }, { l: 'Error', r: e => `<span class="dl-err">${esc(e[2])}</span>` }] }) : UI.empty('checkc', 'No errors', '') })}</div>
      <div class="row mt">${UI.btn('Upload another file', { act: 'dl.reset', icon: 'upload' })}</div>`;
  } else if (DL.rows) {
    html += UI.card({ title: 'Validation report · ' + esc(DL.file), icon: 'checkc', sub: `${DL.rows.length} rows · ${ok} valid · ${bad} with errors (missing App ID, unknown scheme, bad State / LGD code, invalid PAN…)`,
      actions: UI.btn('Download error report', { act: 'dl.preErr', sm: true, icon: 'download', disabled: !bad }) + UI.btn(`Load ${ok} valid rows`, { act: 'dl.load', sm: true, kind: 'primary', icon: 'check', disabled: !ok }), flush: true, body: errTable(DL.rows) });
  } else html += UI.card({ body: UI.empty('upload', 'Choose a Board and upload a file', 'Rows are checked one by one; only correct rows are loaded. Loaded applications appear on dashboards immediately and duplicate matching runs on the new organisations.') });
  return html;
};
const relTab = () => {
  const t = RTYPES[RL.type], ok = RL.rows ? RL.rows.filter(r => !r.errs.length).length : 0, R = RL.res;
  let html = `<div class="dl-steps">
    ${step(1, true, 'Record type', 'Each row links to its application by Application ID', `<div class="sel-wrap full"><select data-dl="rtype">${Object.entries(RTYPES).map(([k, v]) => `<option value="${k}" ${RL.type === k ? 'selected' : ''}>${v.l}</option>`).join('')}</select>${UI.i('cd')}</div>`)}
    ${step(2, false, 'Download template', t.cols.join(' · '), UI.btn('CSV template', { act: 'dl.rtpl', sm: true, icon: 'download' }))}
    ${step(3, !!RL.rows, 'Upload file', 'Sample uses the applications you just loaded', `<div class="dl-drop"><input type="file" accept=".csv,text/csv" data-dl="rfile">${UI.btn('Use sample file', { act: 'dl.rsample', sm: true, kind: 'soft', icon: 'file' })}</div>`)}</div>`;
  if (R) html += `${UI.callout('ok', `${R.loaded} ${t.l.toLowerCase()} loaded · ${R.failed} rejected`, `Linked to ${R.appIds.length} applications. They now appear on the application detail page and related dashboards.`)}
      <div class="grid g2 mt">${UI.card({ title: 'Linked applications', icon: 'filetext', flush: true, body: UI.table({ cls: 'dense', rows: R.appIds.slice(0, 8).map(DB.app).filter(Boolean), cols: [{ l: 'Application', r: a => UI.appLink(a.id, 'ld') }, { l: 'Board', r: a => UI.board(a.board) }, { l: 'NCs · invoices · tickets', r: a => `${DB.ncs.filter(x => x.app === a.id).length} · ${DB.invoices.filter(x => x.app === a.id).length} · ${DB.tickets.filter(x => x.app === a.id).length}` }] }) })}
      ${UI.card({ title: 'Validation error report', icon: 'alert', actions: R.failed ? UI.btn('Download error report', { act: 'dl.errs', data: { id: R.id }, sm: true, icon: 'download' }) : '', flush: true, body: R.errors.length ? UI.table({ cls: 'dense', rows: R.errors, cols: [{ l: 'Row', r: e => e[0] }, { l: 'Application ID', r: e => `<span class="mono">${esc(e[1] || '—')}</span>` }, { l: 'Error', r: e => `<span class="dl-err">${esc(e[2])}</span>` }] }) : UI.empty('checkc', 'No errors', '') })}</div>
      <div class="row mt">${UI.btn('Upload another file', { act: 'dl.rreset', icon: 'upload' })}</div>`;
  else if (RL.rows) html += UI.card({ title: 'Validation report · ' + esc(RL.file), icon: 'checkc', sub: `${RL.rows.length} rows · ${ok} valid · ${RL.rows.length - ok} with errors`, actions: UI.btn(`Load ${ok} valid rows`, { act: 'dl.rload', sm: true, kind: 'primary', icon: 'check', disabled: !ok }), flush: true,
    body: UI.table({ cls: 'dense', rows: RL.rows, rowCls: r => r.errs.length ? 'row-bad' : '', cols: [{ l: 'Row', r: r => `<span class="mono">${r.i}</span>` }].concat(t.cols.map((c, k) => ({ l: c.replace(/ \(.*\)/, ''), r: r => k === 0 ? `<span class="mono">${esc(r.c[0] || '—')}</span>` : esc(r.c[k] || '') }))).concat([{ l: 'Result', r: r => r.errs.length ? UI.chip('Rejected', 'bad') + r.errs.map(e => `<span class="dl-err">${esc(e)}</span>`).join('') : UI.chip('Valid', 'ok') }]) }) });
  else html += UI.card({ body: UI.empty('upload', 'Choose a record type and upload a file', 'Rows whose Application ID is not found are rejected with a reason.') });
  return html;
};
const histTab = () => UI.card({ flush: true, body: UI.table({ rows: DB.uploads, cols: [
  { l: 'File name', r: u => `<b>${esc(u.file)}</b><small class="mono">${esc(u.id)}</small>` }, { l: 'Type', r: u => esc(u.type) }, { l: 'Board', r: u => u.board && u.board.length <= 6 ? UI.board(u.board) : esc(u.board || '—') },
  { l: 'Uploaded by · date', r: u => `${esc(u.by)}<small>${App.fdt(u.t)}</small>` }, { l: 'Loaded', al: 'r', r: u => `<b>${App.num(u.loaded)}</b>` }, { l: 'Failed', al: 'r', r: u => u.failed ? `<b style="color:var(--red-ink)">${u.failed}</b>` : '0' },
  { l: 'Matching', r: u => u.match ? `<small>${u.match.autoMerged || 0} auto-merged · ${u.match.review || 0} to review</small>` : '<span class="faint">—</span>' },
  { l: '', al: 'r', r: u => UI.btn('Error report', { act: 'dl.errs', data: { id: u.id }, sm: true, icon: 'download', disabled: !u.errors.length }) }] }), foot: `<span class="sa-note">The list updates automatically after every upload.</span>` });
const page = () => {
  const tab = App.get('dl.tab', 'apps');
  return UI.ph({ eyebrow: 'Simulates the Board portal connectors for the PoC', title: 'Data Load', sub: 'Upload Board application data and linked records from Excel / CSV templates. Each row is checked; correct rows are loaded at once and appear on dashboards; duplicate matching runs on new organisations.' })
    + UI.tabs('dl.tab', [['apps', 'Upload Applications'], ['related', 'Upload Related Records'], ['history', 'Upload History', DB.uploads.length]], 'apps')
    + (tab === 'apps' ? appsTab() : tab === 'related' ? relTab() : histTab());
};
App.page('sa', 'dataload', { title: 'Data Load', ref: 'PoC 6.0', render: page });

document.addEventListener('change', e => {
  const el = e.target; if (!el || !el.dataset || !el.dataset.dl) return;
  const k = el.dataset.dl;
  if (k === 'board') { DL.board = el.value; DL.rows = null; DL.res = null; App.render(); }
  if (k === 'rtype') { RL.type = el.value; RL.rows = null; RL.res = null; App.render(); }
  if ((k === 'file' || k === 'rfile') && el.files && el.files[0]) { const f = el.files[0], rd = new FileReader();
    rd.onload = () => { const rows = parseCSV(String(rd.result)); const data = rows.slice(1);
      if (!data.length) { App.toast('The file has no data rows', 'bad'); return; }
      if (k === 'file') { DL.file = f.name; DL.rows = validateApps(DL.board, data); DL.res = null; } else { RL.file = f.name; RL.rows = validateRel(RL.type, data); RL.res = null; }
      App.toast('File checked', 'ok', `${data.length} rows validated`); App.render(); };
    rd.readAsText(f); }
});
App.act('dl.tpl', () => { const st = DB.structure(DL.board); dlCSV(`DQI_${DL.board}_applications_template.csv`, [ACOLS, [`DQI-${DL.board}-2026-000001`, `${DL.board.slice(0, 3)}-12345`, 'Example Laboratory Pvt Ltd', 'AABCE1234F', '27AABCE1234F1Z5', '12, MIDC, Pune', '411001', '27', '27002', schemesOf(DL.board)[0].id, '2026-10-15', st.stages[1].name, 'In progress', '120000', 'Quality Manager', 'qm@example.in']]); App.toast('Template downloaded', 'ok', 'Stage names must match the ' + DL.board + ' tracking structure'); });
App.act('dl.sample', () => { DL.file = `${DL.board}_applications_Nov2026.csv`; DL.rows = validateApps(DL.board, sampleApps(DL.board)); DL.res = null; App.sysAudit({ module: 'Data load', action: `Validated ${DL.rows.length} rows`, ref: DL.file, new: `${DL.rows.filter(r => !r.errs.length).length} valid · ${DL.rows.filter(r => r.errs.length).length} with errors`, board: DL.board }); App.render(); });
App.act('dl.preErr', () => dlCSV(DL.file.replace('.csv', '_errors.csv'), [['Row', 'Application ID', 'Errors']].concat(DL.rows.filter(r => r.errs.length).map(r => [r.i, r.id, r.errs.join('; ')]))));
App.act('dl.load', () => { DL.rows = validateApps(DL.board, DL.rows.map(r => r.c)); DL.res = loadApps(DL.board, DL.rows, DL.file); DL.rows = null; const m = DL.res.match;
  App.toast(`${DL.res.loaded} applications loaded`, 'ok', m ? `Matching: ${m.autoMerged || 0} auto-merged · ${m.review || 0} sent to the steward` : 'Dashboards refreshed'); App.render(); });
App.act('dl.reset', () => { DL.rows = null; DL.res = null; App.render(); });
App.act('dl.errs', el => { const u = DB.uploads.find(x => x.id === el.dataset.id); if (!u) return; dlCSV(u.file.replace(/\.csv$/, '') + '_error_report.csv', [['Row', 'Application ID', 'Error']].concat(u.errors)); App.toast('Error report downloaded', 'ok', u.errors.length + ' rows'); });
App.act('dl.rtpl', () => dlCSV(`DQI_${RTYPES[RL.type].l.replace(/ /g, '_')}_template.csv`, [RTYPES[RL.type].cols]));
App.act('dl.rsample', () => { const b = (DB.uploads.find(u => u.type === 'Applications' && u.appIds) || { board: 'NABL' }).board; RL.file = `${b}_${RTYPES[RL.type].l.toLowerCase().replace(/ /g, '_')}_Nov2026.csv`; RL.rows = validateRel(RL.type, sampleRel(RL.type, b)); RL.res = null; App.render(); });
App.act('dl.rload', () => { RL.rows = validateRel(RL.type, RL.rows.map(r => r.c)); RL.res = loadRel(RL.type, RL.rows, RL.file); RL.rows = null; App.toast(`${RL.res.loaded} records loaded`, 'ok', 'Visible on the application detail pages'); App.render(); });
App.act('dl.rreset', () => { RL.rows = null; RL.res = null; App.render(); });
})();
