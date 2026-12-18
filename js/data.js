/* QCI DQI prototype: shared sample data + the central access engine (window.DB).
 *
 * Every screen reads data ONLY through DB.scope(user) (or App.scope() in core), so a data-access rule
 * changes dashboards, drill-downs, lists, search, exports and APIs the same way (System #13 Central Access Enforcement).
 *
 * MAIN COLLECTIONS (all plain arrays/objects, mutable at runtime):
 *   DB.boards[]  {id, full, kind, pilot, method, portal, noun, ci(1-7 colour slot)}
 *   DB.schemes[] {id, board, name, std, status}           DB.scheme(id)
 *   DB.states[]  {code, name, ab, lat, lng, tile:[c,r], d:[{code,name,lat,lng}]}   DB.state(code) · DB.district(code)
 *   DB.COMMON    common reporting stages (A-11)
 *   DB.structures[] tracking structures {id, board, schemes, version, status, published, by, stages:[{id,name,common,sla,owner,approval,statuses,fields}], transitions:[[from,to]]}
 *   DB.orgs[]    legal entities {id QO-…, name, pan, cin, gstin}
 *   DB.entities[] golden records / sites {id QE-…, org, name, type, board (home), boards[], addr, pin, district, state, sector, pan, gstin, cin, hfr, src:{NABL:'…'}, crm, qsetu, lat, lng, contact:{name,email,mobile}, mergedFrom?, status}
 *   DB.apps[]    applications {id, board, scheme, entity, state, district, sector, native, srcId, received, stage (board stage id), common, status, decided, hist:[{stage,in,out,by}], days, sla, breach, officer, assessor, fee, scope, ncs}
 *   DB.ncs[] · DB.certs[] · DB.invoices[] · DB.tickets[] (Q-Setu) · DB.complaints[] · DB.leads[] (Zoho CRM)
 *   DB.people[]  assessors / experts / staff {id QP-…, name, boards, state}
 *   DB.users[] · DB.roles[] · DB.kpis[] · DB.dashboards[] · DB.feeds[] · DB.matchQueue[] · DB.reports[] · DB.notifs[] · DB.audit[]
 *
 * ACCESS ENGINE
 *   rule = {boards:'*'|[ids], schemes:'*'|[ids], states:'*'|[codes], sectors:'*'|[codes], fields:{group:'show'|'mask'|'hide'}}
 *   DB.FIELDS  field groups that a rule can show / mask / hide (A-DA-04 (e))
 *   DB.effRule(user)   union of the user's role rules, narrowed by the user's own rule (A-04)
 *   DB.scope(user)     -> {rule, apps, entities, ncs, certs, invoices, tickets, complaints, leads, mode(group), can(perm), boards, schemes}
 *                         rows outside the rule are removed BEFORE any total is calculated (A-05)
 *   DB.can(user, perm) perms: view drill export schedule annotate admin
 *   DB.bump()          call after changing users/roles/rules so cached scopes are rebuilt
 */
window.DB = (() => {
const DB = {};
let seed = 20261130;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = a => a[Math.floor(rnd() * a.length)];
const wpick = (items, w) => { const s = w.reduce((a, b) => a + b, 0); let r = rnd() * s; for (let i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return items[i]; } return items[items.length - 1]; };
DB.rnd = rnd; DB.pick = pick; DB.ri = ri;
let _n = 1000; DB.uid = p => p + '-' + (++_n); DB.uidAt = n => (n != null && n > _n && (_n = n), _n);

/* ---------- dates (ISO 'YYYY-MM-DD' or 'YYYY-MM-DDTHH:MM', IST) ---------- */
DB.TODAY = '2026-11-30';
DB.D = s => new Date(String(s).length <= 10 ? s + 'T00:00:00+05:30' : String(s).slice(0, 16) + ':00+05:30');
const iso = d => { const x = new Date(d.getTime() + 5.5 * 3600000); return x.toISOString().slice(0, 10); };
DB.add = (s, n) => iso(new Date(DB.D(s.slice(0, 10)).getTime() + n * 86400000));
DB.days = (a, b = DB.TODAY) => Math.round((DB.D(b.slice(0, 10)) - DB.D(a.slice(0, 10))) / 86400000);
DB.month = s => s.slice(0, 7);
DB.months = (n = 12, end = DB.TODAY) => { const out = []; let [y, m] = end.slice(0, 7).split('-').map(Number); for (let i = 0; i < n; i++) { out.unshift(`${y}-${String(m).padStart(2, '0')}`); m--; if (!m) { m = 12; y--; } } return out; };
DB.mLabel = ym => new Date(ym + '-01T00:00:00+05:30').toLocaleString('en-IN', { month: 'short', year: '2-digit', timeZone: 'Asia/Kolkata' });

/* ---------- Boards & divisions ---------- */
DB.boards = [
  { id: 'NABL', full: 'National Accreditation Board for Testing and Calibration Laboratories', kind: 'Board', pilot: true, method: 'CDC', portal: 'NABL Web Portal · NABL Medical Portal · G-LAP', noun: 'Laboratory', ci: 1 },
  { id: 'NABH', full: 'National Accreditation Board for Hospitals & Healthcare Providers', kind: 'Board', pilot: true, method: 'API', portal: 'NABH accreditation & certification portals', noun: 'Healthcare organisation', ci: 2 },
  { id: 'NABCB', full: 'National Accreditation Board for Certification Bodies', kind: 'Board', pilot: false, method: 'API', portal: 'NABCB portal', noun: 'Conformity assessment body', ci: 3 },
  { id: 'NABET', full: 'National Accreditation Board for Education and Training', kind: 'Board', pilot: false, method: 'CDC', portal: 'NABET portal', noun: 'Organisation', ci: 4 },
  { id: 'NBQP', full: 'National Board for Quality Promotion', kind: 'Board', pilot: false, method: 'API', portal: 'NBQP portal', noun: 'Organisation', ci: 5 },
  { id: 'NDIE', full: 'NDIE division · scheme portal & MIS', kind: 'Division', pilot: false, method: 'File (daily)', portal: 'NDIE scheme portal & MIS', noun: 'Enterprise', ci: 6 },
  { id: 'PADD', full: 'PADD division · scheme MIS', kind: 'Division', pilot: false, method: 'File (daily)', portal: 'PADD scheme MIS', noun: 'Organisation', ci: 7 }
];
DB.board = id => DB.boards.find(b => b.id === id);
DB.BOARD_COLORS = { NABL: '#1E3A6B', NABH: '#3F6BA8', NABCB: '#7C9CC9', NABET: '#B4C7E3', NBQP: '#4D5B70', NDIE: '#8A96A8', PADD: '#C5CDD8' };   /* calm navy/slate ramp (government look); colour still follows the Board */

DB.schemes = [
  ['NABL-T', 'NABL', 'Testing Laboratories', 'ISO/IEC 17025:2017'], ['NABL-C', 'NABL', 'Calibration Laboratories', 'ISO/IEC 17025:2017'],
  ['NABL-M', 'NABL', 'Medical Laboratories', 'ISO 15189:2022'], ['NABL-PT', 'NABL', 'Proficiency Testing Providers', 'ISO/IEC 17043:2023'],
  ['NABL-RMP', 'NABL', 'Reference Material Producers', 'ISO 17034:2016'],
  ['NABH-H', 'NABH', 'Hospitals', 'NABH Hospital Standards, 5th ed.'], ['NABH-SHCO', 'NABH', 'Small Healthcare Organisations (SHCO)', 'NABH SHCO Standards, 3rd ed.'],
  ['NABH-BB', 'NABH', 'Blood Banks / Blood Centres', 'NABH Blood Bank Standards, 4th ed.'], ['NABH-EL', 'NABH', 'Entry-level Hospitals', 'NABH Entry-level Standards'],
  ['NABH-DEN', 'NABH', 'Dental Healthcare Service Providers', 'NABH Dental Standards, 2nd ed.'],
  ['NABCB-CB', 'NABCB', 'Management System Certification Bodies', 'ISO/IEC 17021-1:2015'], ['NABCB-IB', 'NABCB', 'Inspection Bodies', 'ISO/IEC 17020:2012'],
  ['NABCB-PC', 'NABCB', 'Product Certification Bodies', 'ISO/IEC 17065:2012'],
  ['NABET-EIA', 'NABET', 'EIA Consultant Organisations', 'NABET EIA Scheme v3'], ['NABET-SCH', 'NABET', 'School Accreditation', 'NABET School Standard'],
  ['NABET-VT', 'NABET', 'Vocational Training Providers', 'NABET VTP Standard'],
  ['NBQP-PC', 'NBQP', 'Quality Professionals Certification', 'NBQP Personnel Scheme'], ['NBQP-TP', 'NBQP', 'Training Provider Recognition', 'NBQP TP Criteria'],
  ['NDIE-ZED', 'NDIE', 'ZED Certification (MSME)', 'ZED Maturity Assessment Model'], ['NDIE-IQR', 'NDIE', 'Industry Quality Rating', 'NDIE Rating Framework'],
  ['PADD-SQR', 'PADD', 'Public Service Quality Rating', 'PADD Service Quality Index'], ['PADD-PES', 'PADD', 'Programme Evaluation Studies', 'PADD Evaluation Protocol']
].map(([id, board, name, std]) => ({ id, board, name, std, status: 'Active' }));
/* Sponsoring Ministry (scheme master): the Ministry that funds or mandates the scheme, used for Ministry-viewer access and scheme reporting */
DB.MINISTRIES = ['Ministry of Fisheries, Animal Husbandry & Dairying', 'Ministry of Health & Family Welfare', 'Ministry of Micro, Small & Medium Enterprises', 'Ministry of Commerce & Industry (DPIIT)',
  'Ministry of Food Processing Industries', 'Ministry of Consumer Affairs, Food & Public Distribution', 'Ministry of Agriculture & Farmers Welfare', 'Ministry of Education', 'Ministry of Skill Development & Entrepreneurship', 'Ministry of Environment, Forest & Climate Change'];
{ const M = { 'NDIE-ZED': 2, 'NDIE-IQR': 3, 'NABH-H': 1, 'NABH-SHCO': 1, 'NABH-EL': 1, 'NABET-SCH': 7, 'NABET-VT': 8, 'NABET-EIA': 9, 'PADD-PES': 3 }; DB.schemes.forEach(s => { s.ministry = M[s.id] != null ? DB.MINISTRIES[M[s.id]] : ''; }); }
DB.scheme = id => DB.schemes.find(s => s.id === id);
/* organisation master for user accounts: the organisation name is picked from this list, never typed */
DB.REGULATORS = ['FSSAI', 'DPIIT', 'CDSCO', 'Bureau of Indian Standards (BIS)', 'Bureau of Energy Efficiency (BEE)', 'PESO', 'Central Pollution Control Board (CPCB)', 'Department of Consumer Affairs (Legal Metrology)', 'National Health Authority (NHA)', 'IRDAI'];
DB.orgOptions = ot => ot === 'QCI' ? ['Quality Council of India'] : ot === 'Board' || ot === 'Division' ? DB.boards.filter(b => b.kind === ot).map(b => b.id)
  : ot === 'Ministry' ? DB.MINISTRIES.slice() : ot === 'State Government' ? DB.states.map(x => 'Government of ' + x.name).sort() : ot === 'External regulator' ? DB.REGULATORS.slice() : [];
DB.boardSchemes = b => DB.schemes.filter(s => s.board === b);

DB.sectors = [
  ['86', 'Healthcare', 'NIC 86'], ['7120', 'Testing & analysis', 'NIC 7120'], ['C', 'Manufacturing', 'NIC 10–33'],
  ['85', 'Education & training', 'NIC 85'], ['M', 'Professional & technical services', 'NIC 69–75'], ['O', 'Public administration', 'NIC 84']
].map(([code, name, nic]) => ({ code, name, nic }));
DB.sector = c => DB.sectors.find(s => s.code === c);

/* ---------- geography (LGD state codes; districts are sample) ---------- */
const ST = (code, name, ab, lat, lng, tile, w, d) => ({ code, name, ab, lat, lng, tile, w, d: d.map(([n, la, ln], i) => ({ code: code + String(i + 1).padStart(3, '0'), name: n, lat: la, lng: ln, state: code })) });
DB.states = [
  ST('27', 'Maharashtra', 'MH', 19.6, 75.5, [1, 4], 16, [['Mumbai', 19.07, 72.88], ['Pune', 18.52, 73.86], ['Nashik', 20.0, 73.79], ['Nagpur', 21.15, 79.09], ['Aurangabad', 19.88, 75.34], ['Thane', 19.22, 72.98]]),
  ST('09', 'Uttar Pradesh', 'UP', 26.8, 80.9, [3, 2], 10, [['Lucknow', 26.85, 80.95], ['Kanpur Nagar', 26.45, 80.33], ['Gautam Buddha Nagar', 28.47, 77.5], ['Varanasi', 25.32, 82.97], ['Agra', 27.18, 78.01]]),
  ST('29', 'Karnataka', 'KA', 14.5, 75.9, [1, 5], 10, [['Bengaluru Urban', 12.97, 77.59], ['Mysuru', 12.3, 76.64], ['Dakshina Kannada', 12.87, 74.88], ['Belagavi', 15.85, 74.5], ['Kalaburagi', 17.33, 76.83]]),
  ST('33', 'Tamil Nadu', 'TN', 11.1, 78.6, [2, 6], 10, [['Chennai', 13.08, 80.27], ['Coimbatore', 11.0, 76.96], ['Madurai', 9.93, 78.12], ['Tiruchirappalli', 10.8, 78.69], ['Salem', 11.66, 78.15]]),
  ST('24', 'Gujarat', 'GJ', 22.6, 71.8, [0, 3], 9, [['Ahmedabad', 23.02, 72.57], ['Surat', 21.17, 72.83], ['Vadodara', 22.31, 73.18], ['Rajkot', 22.3, 70.8]]),
  ST('07', 'Delhi', 'DL', 28.65, 77.2, [2, 2], 8, [['New Delhi', 28.61, 77.21], ['South Delhi', 28.53, 77.25], ['North West Delhi', 28.72, 77.07]]),
  ST('36', 'Telangana', 'TS', 17.9, 79.0, [2, 4], 8, [['Hyderabad', 17.39, 78.49], ['Rangareddy', 17.25, 78.3], ['Warangal', 17.97, 79.6]]),
  ST('19', 'West Bengal', 'WB', 23.4, 87.8, [4, 3], 6, [['Kolkata', 22.57, 88.36], ['Howrah', 22.59, 88.26], ['Darjeeling', 26.7, 88.32], ['Paschim Bardhaman', 23.55, 87.3]]),
  ST('32', 'Kerala', 'KL', 10.4, 76.4, [1, 6], 5, [['Ernakulam', 9.98, 76.28], ['Thiruvananthapuram', 8.52, 76.94], ['Kozhikode', 11.26, 75.78]]),
  ST('08', 'Rajasthan', 'RJ', 26.6, 73.8, [0, 2], 5, [['Jaipur', 26.91, 75.79], ['Jodhpur', 26.24, 73.02], ['Udaipur', 24.59, 73.71], ['Kota', 25.21, 75.86]]),
  ST('06', 'Haryana', 'HR', 29.1, 76.3, [1, 2], 6, [['Gurugram', 28.46, 77.03], ['Faridabad', 28.41, 77.32], ['Panipat', 29.39, 76.97]]),
  ST('23', 'Madhya Pradesh', 'MP', 23.5, 78.2, [1, 3], 5, [['Indore', 22.72, 75.86], ['Bhopal', 23.26, 77.41], ['Jabalpur', 23.18, 79.99]]),
  ST('28', 'Andhra Pradesh', 'AP', 15.9, 79.7, [2, 5], 5, [['Visakhapatnam', 17.69, 83.22], ['Krishna', 16.5, 80.65], ['Guntur', 16.31, 80.44]]),
  ST('03', 'Punjab', 'PB', 30.9, 75.4, [1, 1], 4, [['Ludhiana', 30.9, 75.85], ['Amritsar', 31.63, 74.87], ['Sahibzada Ajit Singh Nagar', 30.7, 76.72]]),
  ST('10', 'Bihar', 'BR', 25.7, 85.6, [4, 2], 3, [['Patna', 25.59, 85.14], ['Muzaffarpur', 26.12, 85.39], ['Gaya', 24.79, 85.0]]),
  ST('21', 'Odisha', 'OD', 20.5, 84.4, [3, 4], 3, [['Khordha', 20.18, 85.62], ['Cuttack', 20.46, 85.88], ['Sundargarh', 22.12, 84.03]]),
  ST('18', 'Assam', 'AS', 26.2, 92.5, [6, 2], 2, [['Kamrup Metropolitan', 26.14, 91.74], ['Dibrugarh', 27.47, 94.91]]),
  ST('20', 'Jharkhand', 'JH', 23.6, 85.5, [3, 3], 2, [['Ranchi', 23.34, 85.31], ['Purbi Singhbhum', 22.8, 86.2]]),
  ST('22', 'Chhattisgarh', 'CG', 21.3, 81.9, [2, 3], 2, [['Raipur', 21.25, 81.63], ['Durg', 21.19, 81.28]]),
  ST('05', 'Uttarakhand', 'UK', 30.1, 79.1, [3, 1], 2, [['Dehradun', 30.32, 78.03], ['Haridwar', 29.95, 78.16]]),
  ST('02', 'Himachal Pradesh', 'HP', 31.9, 77.2, [2, 1], 1, [['Shimla', 31.1, 77.17], ['Solan', 30.9, 77.1]]),
  ST('01', 'Jammu and Kashmir', 'JK', 33.6, 75.0, [2, 0], 1, [['Srinagar', 34.08, 74.8], ['Jammu', 32.73, 74.86]]),
  ST('30', 'Goa', 'GA', 15.4, 74.0, [0, 5], 1, [['North Goa', 15.5, 73.83], ['South Goa', 15.2, 74.05]])
];
DB.state = c => DB.states.find(s => s.code === c);
DB.district = c => { for (const s of DB.states) { const d = s.d.find(x => x.code === c); if (d) return d; } return null; };
DB.districtByName = n => { for (const s of DB.states) { const d = s.d.find(x => x.name === n); if (d) return d; } return null; };
/* schematic outline of India (lng, lat) for the GIS view; the Bharat Maps base layer replaces it in production */
DB.INDIA = [[68.2, 23.7], [69, 22.4], [70.1, 21], [71.2, 20.8], [72.6, 21.4], [72.85, 19], [73.3, 17], [73.8, 15.5], [74.7, 13.2], [75.4, 11.8], [76.2, 9.9], [77, 8.3], [77.55, 8.08], [78.2, 8.9], [79.3, 10.3], [79.85, 10.6], [79.85, 11.9], [80.3, 13.1], [80.1, 15], [80.9, 15.9], [82.3, 16.6], [83.3, 17.7], [84.8, 19.2], [86.4, 20], [87, 21.5], [88.2, 21.6], [89.05, 21.9], [88.95, 22.9], [88.6, 23.9], [88.1, 24.5], [88.4, 25.2], [89.85, 25.3], [92, 25.15], [91.9, 24.2], [91.4, 23.9], [91.2, 23], [91.6, 22.9], [92.3, 23.7], [92.7, 22], [93.3, 23], [93.4, 23.9], [94.2, 24], [94.6, 25.4], [95.2, 26.5], [96.2, 27.3], [97.2, 27.8], [96.6, 28.3], [96, 29.4], [94.6, 29.3], [92.6, 27.9], [92, 26.85], [90.4, 26.9], [89.8, 26.75], [88.9, 27.2], [88.8, 28.1], [88.1, 27.9], [88, 26.5], [87.2, 26.4], [85.8, 26.6], [84.6, 27.3], [83.3, 27.4], [81.9, 27.9], [80.06, 28.8], [80.3, 29.8], [81, 30.2], [79.4, 31], [78.7, 31.5], [78.8, 32.5], [79.5, 32.7], [79.3, 33.4], [80.2, 34.6], [79.9, 35.5], [78, 35.6], [77.8, 35.9], [76, 36.3], [74.8, 37.05], [73.8, 36.8], [72.5, 36], [73.5, 34.8], [73.9, 34], [74.3, 33], [74.7, 32.5], [75, 32.3], [74.5, 31.8], [74.6, 31], [73.9, 30.1], [73.3, 29.4], [72.4, 28.1], [71, 28], [70.1, 27.8], [69.5, 26.9], [70.3, 25.7], [70.9, 25.1], [70.9, 24.4], [69.8, 24.3], [68.8, 24.2]];

/* ---------- common reporting stages (A-11) & tracking structures ---------- */
DB.COMMON = ['Received', 'Scrutiny', 'Assessment', 'Decision', 'Certificate', 'Surveillance', 'Renewal / Withdrawal'];
/* one approval per stage: stage.approval = the role that signs off the stage's work before it moves on ('' / 'Single' = none) */
DB.approverOf = s => !s || !s.approval || s.approval === 'Single' ? '' : s.approval === 'Two-level' ? 'Supervisor' : s.approval;
const S = (id, name, common, sla, owner, approval = 'Single', fields = []) => ({ id, name, common, sla, owner, approval, statuses: ['Pending', 'In progress', 'On hold – awaiting applicant', 'Completed'], fields });
const F = (label, type, req = true, mode = { 'Case officer': 'capture', 'Supervisor': 'review', 'Board officer': 'view' }, opts) => ({ id: DB.uid('f'), label, type, req, mode, opts });
const chain = st => st.slice(0, -1).map((s, i) => [s.id, st[i + 1].id]);
DB.structures = [
  { id: 'TS-NABL', board: 'NABL', schemes: ['NABL-T', 'NABL-C', 'NABL-M', 'NABL-PT', 'NABL-RMP'], version: 3, status: 'Published', published: '2026-08-14', by: 'Vikram Sethi',
    stages: [S('rcv', 'Application received', 'Received', 7, 'Case officer', 'Single', [F('Application form', 'file'), F('Fee paid', 'yesno')]), S('scr', 'Document scrutiny', 'Scrutiny', 15, 'Case officer', 'Single', [F('Quality manual', 'file'), F('Scope matches standard', 'yesno'), F('Scrutiny remarks', 'text', false)]),
      S('pre', 'Pre-assessment', 'Assessment', 20, 'Case officer'), S('asm', 'Assessment', 'Assessment', 30, 'Lead assessor', 'Single', [F('Assessment date', 'date'), F('Assessment report', 'file'), F('NCs raised', 'number')]),
      S('ncc', 'NC closure', 'Assessment', 30, 'Case officer', 'Supervisor', [F('Corrective action evidence', 'file'), F('All NCs closed', 'yesno')]), S('acc', 'Accreditation committee', 'Decision', 15, 'Supervisor', 'Single', [F('Committee recommendation', 'dropdown', true, undefined, ['Grant', 'Grant with conditions', 'Refuse'])]),
      S('dec', 'Decision', 'Decision', 7, 'Supervisor'), S('cer', 'Certificate issued', 'Certificate', 0, 'Case officer')] },
  { id: 'TS-NABH', board: 'NABH', schemes: ['NABH-H', 'NABH-SHCO', 'NABH-BB', 'NABH-EL', 'NABH-DEN'], version: 2, status: 'Published', published: '2026-05-02', by: 'Vikram Sethi',
    stages: [S('rcv', 'Application received', 'Received', 7, 'Case officer'), S('dar', 'Desktop assessment review', 'Scrutiny', 20, 'Case officer'), S('pre', 'Pre-assessment', 'Assessment', 30, 'Lead assessor'),
      S('fin', 'Final assessment', 'Assessment', 30, 'Lead assessor'), S('cap', 'Corrective action review', 'Assessment', 45, 'Case officer', 'Supervisor'), S('acc', 'Accreditation committee', 'Decision', 20, 'Supervisor'), S('cer', 'Certificate issued', 'Certificate', 0, 'Case officer')] },
  { id: 'TS-NABCB', board: 'NABCB', schemes: ['NABCB-CB', 'NABCB-IB', 'NABCB-PC'], version: 2, status: 'Published', published: '2026-03-20', by: 'Vikram Sethi',
    stages: [S('rcv', 'Application received', 'Received', 10, 'Case officer'), S('doc', 'Document review', 'Scrutiny', 20, 'Case officer'), S('off', 'Office assessment', 'Assessment', 30, 'Lead assessor'),
      S('wit', 'Witness assessment', 'Assessment', 45, 'Lead assessor', 'Supervisor'), S('acc', 'Accreditation committee', 'Decision', 20, 'Supervisor'), S('cer', 'Certificate issued', 'Certificate', 0, 'Case officer')] },
  { id: 'TS-NABET', board: 'NABET', schemes: ['NABET-EIA', 'NABET-SCH', 'NABET-VT'], version: 1, status: 'Published', published: '2026-02-11', by: 'Vikram Sethi',
    stages: [S('rcv', 'Application received', 'Received', 10, 'Case officer'), S('scr', 'Scrutiny', 'Scrutiny', 20, 'Case officer'), S('asm', 'Assessment', 'Assessment', 45, 'Lead assessor'), S('dec', 'Decision', 'Decision', 20, 'Supervisor'), S('cer', 'Certificate issued', 'Certificate', 0, 'Case officer')] },
  { id: 'TS-NBQP', board: 'NBQP', schemes: ['NBQP-PC', 'NBQP-TP'], version: 1, status: 'Published', published: '2026-02-11', by: 'Vikram Sethi',
    stages: [S('rcv', 'Application received', 'Received', 7, 'Case officer'), S('elg', 'Eligibility check', 'Scrutiny', 10, 'Case officer'), S('exm', 'Evaluation', 'Assessment', 30, 'Lead assessor'), S('dec', 'Decision', 'Decision', 10, 'Supervisor'), S('cer', 'Certificate issued', 'Certificate', 0, 'Case officer')] },
  { id: 'TS-NDIE', board: 'NDIE', schemes: ['NDIE-ZED', 'NDIE-IQR'], version: 1, status: 'Published', published: '2026-04-09', by: 'Vikram Sethi',
    stages: [S('rcv', 'Registration received', 'Received', 5, 'Case officer'), S('sel', 'Self-assessment check', 'Scrutiny', 10, 'Case officer'), S('dsa', 'Desktop assessment', 'Assessment', 15, 'Lead assessor'), S('sit', 'Site assessment', 'Assessment', 20, 'Lead assessor'), S('rat', 'Rating decision', 'Decision', 10, 'Supervisor'), S('cer', 'Certificate issued', 'Certificate', 0, 'Case officer')] },
  { id: 'TS-PADD', board: 'PADD', schemes: ['PADD-SQR', 'PADD-PES'], version: 1, status: 'Published', published: '2026-04-09', by: 'Vikram Sethi',
    stages: [S('rcv', 'Request received', 'Received', 7, 'Case officer'), S('tor', 'Terms of reference', 'Scrutiny', 15, 'Case officer'), S('fld', 'Field study', 'Assessment', 45, 'Lead assessor'), S('rpt', 'Report & rating', 'Decision', 20, 'Supervisor'), S('cer', 'Rating certificate', 'Certificate', 0, 'Case officer')] }
];
DB.structures.forEach(s => { s.transitions = chain(s.stages); s.baseV = s.version; s.history = [{ v: s.version, status: 'Published', t: s.published, by: s.by, note: 'Current version' }]; });
/* NABH transition back from corrective action to final assessment (re-assessment) */
DB.structures[1].transitions.push(['cap', 'fin']);
/* A scheme can have its own tracking structure (a variant under its Board, s.scheme = scheme code); every other scheme uses the Board's standard structure.
   A scheme structure counts only once its first version is published (version >= 1). */
DB.schemeStructure = scheme => scheme ? DB.structures.find(s => s.scheme === scheme && s.status === 'Published' && s.version >= 1) : null;
DB.structure = (board, scheme) => DB.schemeStructure(scheme) || DB.structures.find(s => s.board === board && !s.scheme && s.status === 'Published');
DB.stageOf = (board, sid, scheme) => { const s = DB.structure(board, scheme), f = s && s.stages.find(x => x.id === sid); if (f) return f;
  for (const v of DB.structures) if (v.board === board && v.scheme && v.stages) { const x = v.stages.find(y => y.id === sid); if (x) return x; }
  for (const v of DB.structures) if (v.board === board && v.versions) for (const k in v.versions) { const x = v.versions[k].stages.find(y => y.id === sid); if (x) return x; } return undefined; };
/* Versioned structures (A-06): an application stays on the structure version it started with.
   On publish the old version's stages / transitions are kept in s.versions[v]. a.tsId / a.tsv pin an application;
   seed and loaded applications without a pin are on the version that was live when the data was loaded (s.baseV). */
DB.structFor = a => {
  let s = a.tsId && DB.structures.find(x => x.id === a.tsId);
  if (!s) { const v = DB.schemeStructure(a.scheme); s = v && (v.baseV != null || a.tsId) ? v : DB.structures.find(x => x.board === a.board && !x.scheme && x.status === 'Published'); }
  if (!s) s = DB.structures.find(x => x.board === a.board); if (!s) return s;
  const v = a.tsv != null ? a.tsv : s.baseV, snap = v != null && v !== s.version && s.versions && s.versions[v];
  return snap ? Object.assign({}, s, snap, { version: v }) : s; };
DB.appStage = (a, sid) => { const s = DB.structFor(a), f = s && s.stages.find(x => x.id === sid); return f || DB.stageOf(a.board, sid, a.scheme); };

/* ---------- people: officers & assessors ---------- */
const FN = ['Aarav', 'Ananya', 'Rohit', 'Priya', 'Sanjay', 'Kavita', 'Amit', 'Deepa', 'Rahul', 'Sneha', 'Vivek', 'Meera', 'Arjun', 'Nisha', 'Karan', 'Pooja', 'Suresh', 'Lakshmi', 'Manoj', 'Divya', 'Harish', 'Swati', 'Naveen', 'Rekha', 'Gaurav', 'Anjali', 'Prakash', 'Shweta', 'Rajesh', 'Asha', 'Imran', 'Farah', 'Joseph', 'Mary', 'Gurpreet', 'Harpreet', 'Venkat', 'Revathi', 'Abhishek', 'Tanvi'];
const LN = ['Sharma', 'Iyer', 'Patil', 'Reddy', 'Gupta', 'Nair', 'Mehta', 'Das', 'Kulkarni', 'Singh', 'Verma', 'Menon', 'Joshi', 'Rao', 'Banerjee', 'Pillai', 'Chauhan', 'Desai', 'Khan', 'Thomas', 'Bhatt', 'Agarwal', 'Mishra', 'Kapoor', 'Saxena'];
const person = () => pick(FN) + ' ' + pick(LN);
DB.people = [];
DB.boards.forEach(b => { for (let i = 0; i < (b.id === 'NABL' ? 14 : b.id === 'NABH' ? 10 : 5); i++) { const st = wpick(DB.states, DB.states.map(s => s.w)); DB.people.push({ id: 'QP-' + String(30100 + DB.people.length * 7).padStart(6, '0'), name: (rnd() < .5 ? 'Dr. ' : '') + person(), boards: [b.id], state: st.code, type: 'Assessor', email: '', srcIds: { [b.id]: b.id.slice(0, 3) + '/AS/' + ri(100, 999) } }); } });
DB.person = id => DB.people.find(p => p.id === id);
DB.officers = {};
DB.boards.forEach(b => { DB.officers[b.id] = Array.from({ length: b.id === 'NABL' ? 6 : 4 }, () => person()); });
DB.officers.NABL[0] = 'Vivek Menon'; DB.officers.NABL[1] = 'Arun Pillai'; DB.officers.NABL[2] = 'Sneha Kulkarni'; DB.officers.NABL[3] = 'Imran Khan';

/* ---------- entities (organisation → sites, A-08) ---------- */
const NAMES = {
  NABL: [['Shree', 'Sai', 'Apex', 'Prime', 'Accurate', 'Precision', 'Sigma', 'Vardhman', 'Excel', 'Metro', 'Krishna', 'Universal', 'Pioneer', 'Supreme', 'Navkar', 'Sunrise', 'Trident', 'Aarti', 'Bharat', 'Unique'], ['Testing Laboratory', 'Analytical Labs Pvt Ltd', 'Calibration Services', 'Diagnostics', 'Pathology Laboratory', 'Test House LLP', 'Metrology Centre', 'Food Testing Laboratory', 'Environmental Labs']],
  NABH: [['City', 'Lifeline', 'Sanjeevani', 'Aarogya', 'Jeevan', 'Sunshine', 'Kalpana', 'Sparsh', 'Vatsalya', 'Swasthya', 'Ashirwad', 'Shanti', 'Galaxy', 'Unity', 'Sahyog', 'Niramaya'], ['Hospital', 'Multispeciality Hospital', 'Nursing Home', 'Eye Hospital', 'Dental Care', 'Blood Centre', 'Medical Centre', 'Superspeciality Hospital']],
  NABCB: [['Indus', 'Bharat', 'Assure', 'Certiq', 'Trust', 'QualiCert', 'Aegis', 'Unicert', 'Sterling', 'Kaveri'], ['Certification Pvt Ltd', 'Inspection Services', 'Assessment Services', 'Certifications LLP']],
  NABET: [['Green Earth', 'Enviro', 'Ecotech', 'Vidya', 'Gyan Jyoti', 'Bluebell', 'Riverdale', 'Pragati', 'Saraswati'], ['Environmental Consultants', 'EIA Associates', 'Public School', 'Skill Academy', 'Vocational Institute']],
  NBQP: [['Quality', 'Kaizen', 'Lean', 'Excellence', 'Samarth', 'Utkarsh'], ['Training Academy', 'Quality Institute', 'Professionals Forum']],
  NDIE: [['Shakti', 'Laxmi', 'Vijay', 'Mahalaxmi', 'Om Sai', 'Prakash', 'Rajdeep', 'Narmada', 'Kaveri', 'Jai Ambe'], ['Engineering Works', 'Auto Components', 'Polymers', 'Castings', 'Foods Pvt Ltd', 'Textiles', 'Electricals']],
  PADD: [['Municipal', 'Zilla Parishad', 'Regional Transport', 'District Registrar', 'Urban Local Body'], ['Citizen Service Centre', 'Office', 'Service Delivery Unit']]
};
const SECTOR_OF = { NABL: '7120', NABH: '86', NABCB: 'M', NABET: '85', NBQP: '85', NDIE: 'C', PADD: 'O' };
const TYPE_OF = { NABL: 'Laboratory', NABH: 'Healthcare organisation', NABCB: 'Conformity assessment body', NABET: 'Organisation', NBQP: 'Training provider', NDIE: 'MSME enterprise', PADD: 'Public office' };
const AL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const panFor = (name, typeCh = 'C') => 'AA' + pick(['A', 'B', 'C', 'D', 'F', 'G', 'K']) + typeCh + name.replace(/[^A-Z]/gi, '').toUpperCase()[0] + ri(1000, 9999) + AL[ri(0, 25)];
DB.orgs = []; DB.entities = [];
let entSeq = 3100;
const mkEntity = (board, stateCode, dist, o = {}) => {
  const st = DB.state(stateCode), d = dist || pick(st.d);
  let name = o.name; if (!name) { const [a, b] = NAMES[board]; name = board === 'PADD' ? `${d.name} ${pick(a)} ${pick(b)}` : `${pick(a)} ${pick(b)}`; }
  const org = o.org || (() => { const pan = o.pan || panFor(name); const g = { id: 'QO-' + String(9000 + DB.orgs.length * 3).padStart(6, '0'), name: name.replace(/ (LLP|Pvt Ltd)$/, '') + (/(Pvt Ltd|LLP)$/.test(name) ? '' : ' Pvt Ltd'), pan, cin: board === 'PADD' ? '' : 'U' + ri(10000, 99999) + stateCode.replace(/^0/, 'X') + ri(1990, 2021) + 'PTC' + ri(100000, 999999), gstin: stateCode + pan + '1Z' + ri(1, 9) }; if (board === 'PADD') { g.name = name; g.pan = ''; g.gstin = ''; } DB.orgs.push(g); return g; })();
  const id = o.id || 'QE-' + String(10000 + (++entSeq - 3100) * 3).padStart(8, '0');
  const e = { id, org: org.id, name, type: TYPE_OF[board], board, boards: [board], addr: o.addr || `${ri(1, 220)}, ${pick(['MIDC Industrial Area', 'Ring Road', 'Station Road', 'Civil Lines', 'Sector ' + ri(2, 63), 'MG Road', 'Industrial Estate Phase ' + ri(1, 3), 'Nehru Nagar', 'Gandhi Chowk'])}, ${d.name}`,
    pin: o.pin || String(ri(110001, 855117)), district: d.code, state: stateCode, sector: SECTOR_OF[board], pan: org.pan, gstin: org.gstin, cin: org.cin, udyam: board === 'NDIE' ? `UDYAM-${st.ab}-${ri(10, 30)}-${ri(1000000, 9999999)}` : '', hfr: board === 'NABH' ? 'IN' + stateCode + ri(10000000, 99999999) : '',
    src: { [board]: o.srcId || `${board === 'NABL' ? pick(['TC', 'CC', 'MC']) : board.slice(0, 3)}-${ri(1000, 19999)}` }, crm: rnd() < .55 ? 'ZC-' + ri(400000, 499999) : '', qsetu: rnd() < .4 ? 'QS-C-' + ri(10000, 99999) : '',
    lat: d.lat + (rnd() - .5) * .35, lng: d.lng + (rnd() - .5) * .35, contact: { name: person(), email: '', mobile: '9' + ri(100000000, 999999999) }, status: 'Active', created: o.created || DB.add('2016-01-01', ri(0, 3600)), history: [] };
  e.contact.email = e.contact.name.toLowerCase().replace(/[^a-z]+/g, '.') + '@' + name.split(' ')[0].toLowerCase().replace(/[^a-z]/g, '') + '.in';
  Object.assign(e, o.extra || {});
  DB.entities.push(e); return e;
};
DB.entity = id => DB.entities.find(e => e.id === id);
DB.org = id => DB.orgs.find(o => o.id === id);

/* ---------- applications ---------- */
DB.apps = []; DB.ncs = []; DB.certs = []; DB.invoices = [];
const BW = { NABL: 34, NABH: 26, NABCB: 8, NABET: 8, NBQP: 7, NDIE: 12, PADD: 5 };
const SW = { 'NABL-T': 46, 'NABL-C': 22, 'NABL-M': 26, 'NABL-PT': 3, 'NABL-RMP': 3, 'NABH-H': 36, 'NABH-SHCO': 30, 'NABH-BB': 10, 'NABH-EL': 18, 'NABH-DEN': 6, 'NABCB-CB': 50, 'NABCB-IB': 35, 'NABCB-PC': 15, 'NABET-EIA': 40, 'NABET-SCH': 35, 'NABET-VT': 25, 'NBQP-PC': 60, 'NBQP-TP': 40, 'NDIE-ZED': 80, 'NDIE-IQR': 20, 'PADD-SQR': 70, 'PADD-PES': 30 };
const FEE = { NABL: [45000, 160000], NABH: [90000, 480000], NABCB: [120000, 350000], NABET: [60000, 200000], NBQP: [15000, 60000], NDIE: [10000, 45000], PADD: [150000, 600000] };
const CLAUSES = {
  'ISO/IEC 17025:2017': ['6.2 Personnel', '6.4 Equipment', '6.5 Metrological traceability', '7.2 Selection & verification of methods', '7.6 Measurement uncertainty', '7.7 Ensuring validity of results', '7.8 Reporting of results', '8.7 Corrective actions'],
  'ISO 15189:2022': ['6.2 Personnel', '6.4 Equipment', '7.3 Examination processes', '7.3.7 Ensuring validity of results', '7.4 Post-examination processes', '8.7 Nonconformities & corrective actions'],
  NABH: ['AAC.4 Care of patients', 'COP.2 Uniform care', 'MOM.3 Storage of medication', 'HIC.2 Infection control programme', 'PRE.1 Patient rights', 'CQI.3 Clinical audit', 'FMS.4 Fire safety', 'HRM.6 Credentialing', 'IMS.3 Medical records'],
  'ISO/IEC 17021-1:2015': ['7.1 Competence of personnel', '9.2 Initial audit', '9.6 Maintaining certification', '8.4 Confidentiality'],
  GEN: ['Criterion 2.1 Governance', 'Criterion 3.4 Competence', 'Criterion 4.2 Process control', 'Criterion 5.1 Records', 'Criterion 6.3 Monitoring']
};
const clausesFor = sch => { const s = DB.scheme(sch).std; return CLAUSES[s] || (sch.startsWith('NABH') ? CLAUSES.NABH : s.includes('17020') || s.includes('17065') ? CLAUSES['ISO/IEC 17021-1:2015'] : CLAUSES.GEN); };
const SCOPES = { NABL: ['Chemical testing – food & agriculture products', 'Mechanical testing – metals', 'Electrical calibration – DC & LF', 'Clinical biochemistry & haematology', 'Microbiology – water & food', 'Thermal calibration', 'Dimension calibration'], NABH: ['Full hospital accreditation – 150 beds', 'SHCO – 30 beds', 'Blood centre – component separation', 'Entry-level – 50 beds', 'Dental clinic – 6 chairs'], NABCB: ['QMS – ISO 9001 certification', 'EMS – ISO 14001', 'Type A inspection – pressure equipment', 'Product certification – electrical appliances'], NABET: ['EIA – Category A sectors 1, 4, 38', 'School accreditation – CBSE senior secondary', 'VTP – electronics trades'], NBQP: ['Lead auditor – QMS', 'Training provider – ISO 9001 courses'], NDIE: ['ZED Bronze', 'ZED Silver', 'ZED Gold', 'Quality rating – auto components'], PADD: ['Service quality rating – citizen services', 'Evaluation study – district programme'] };
const seqs = {};
const appId = (board, year) => { const k = board + year; seqs[k] = (seqs[k] || (board === 'NABL' && year === 2026 ? 200 : 100)) + ri(1, 3); return `DQI-${board}-${year}-${String(seqs[k]).padStart(6, '0')}`; };
const mult = (board, state, sch) => (board === 'NABH' && state === '27' ? 1.45 : 1) * (sch === 'NABH-SHCO' ? 1.25 : 1) * (state === '09' || state === '10' ? 1.2 : 1) * (board === 'NDIE' ? .8 : 1);
const NOWD = DB.TODAY;
function buildApp(a) {
  const st = DB.structure(a.board), stages = st.stages, cut = a.forceStage ? stages.findIndex(s => s.id === a.forceStage) : -1;
  let t = a.received, hist = [], i = 0, decided = null, status = 'In progress';
  for (; i < stages.length; i++) {
    const s = stages[i];
    if (s.common === 'Certificate') break;
    const dur = a.forceStage && i === cut ? null : Math.max(1, Math.round(s.sla * (0.45 + rnd() * 0.95) * mult(a.board, a.state, a.scheme) * (s.id === 'ncc' || s.id === 'cap' ? 1.15 : 1)));
    if (cut >= 0 && i === cut) { hist.push({ stage: s.id, in: t, out: null, by: a.officer }); break; }
    if (cut < 0 && DB.add(t, dur) > NOWD) { hist.push({ stage: s.id, in: t, out: null, by: a.officer }); break; }
    hist.push({ stage: s.id, in: t, out: DB.add(t, dur), by: s.owner === 'Supervisor' ? 'Rakesh Iyer' : a.officer }); t = DB.add(t, dur);
    if (cut < 0 && s.common === 'Decision' && rnd() < (a.board === 'NDIE' ? .14 : .07)) { status = 'Rejected'; decided = t; i = stages.length; break; }
  }
  if (cut < 0 && i >= stages.length - 1 && status === 'In progress') { const cs = stages[stages.length - 1]; hist.push({ stage: cs.id, in: t, out: t, by: a.officer }); decided = t; status = 'Approved'; }
  if (status === 'In progress' && cut < 0 && rnd() < .025 && DB.days(a.received) > 60) { status = 'Withdrawn'; decided = DB.add(hist[hist.length - 1].in, ri(3, 25)); if (decided > NOWD) decided = NOWD; hist[hist.length - 1].out = decided; }
  const cur = hist[hist.length - 1], cs = stages.find(s => s.id === cur.stage);
  a.hist = hist; a.stage = cur.stage; a.status = status; a.decided = decided;
  a.common = status === 'Approved' ? (DB.days(decided) > 365 ? 'Surveillance' : 'Certificate') : status === 'Withdrawn' ? 'Renewal / Withdrawal' : cs.common;
  if (status === 'Approved' && a.renewal && DB.days(decided) > 365) a.common = 'Renewal / Withdrawal';
  a.days = status === 'In progress' ? DB.days(cur.in) : 0; a.sla = cs.sla; a.breach = status === 'In progress' && cs.sla > 0 && a.days > cs.sla;
  a.due = status === 'In progress' ? DB.add(cur.in, cs.sla) : null;
  a.tat = decided ? DB.days(a.received, decided) : null;
  return a;
}
function mkApp(o) {
  const board = o.board, scheme = o.scheme || wpick(DB.boardSchemes(board).map(s => s.id), DB.boardSchemes(board).map(s => SW[s.id])), e = o.entityObj;
  const received = o.received, year = +received.slice(0, 4);
  /* A-02: portal records are read-only in DQI; NDIE / PADD and (for the pilot) NABL Medical applications from Jun 2026 are captured natively in DQI */
  const native = board === 'NDIE' || board === 'PADD' || (scheme === 'NABL-M' && received >= '2026-06-01') || !!o.native;
  const a = buildApp({ id: o.id || appId(board, year), board, scheme, entity: e.id, state: e.state, district: e.district, sector: e.sector, native,
    srcId: native ? '' : `${board}/${scheme.split('-')[1]}/${year}/${ri(1000, 9999)}`, received, officer: o.officer || (scheme === 'NABL-M' && native ? pick(['Neha Joshi', 'Neha Joshi', 'Arun Pillai']) : pick(DB.officers[board])),
    assessor: o.assessor || pick(DB.people.filter(p => p.boards.includes(board))).id, fee: Math.round(ri(FEE[board][0], FEE[board][1]) / 500) * 500,
    scope: o.scope || pick(SCOPES[board]), renewal: !!o.renewal, forceStage: o.forceStage, kind: o.renewal ? 'Renewal' : 'Initial' });
  delete a.forceStage;
  DB.apps.push(a);
  /* NCs raised at assessment */
  const assessed = a.hist.find(h => { const s = DB.stageOf(board, h.stage); return s && s.common === 'Assessment' && h.out; });
  a.ncs = 0;
  if (assessed) {
    const spike = a.scheme === 'NABL-T' && assessed.out >= '2026-10-01';
    const n = o.ncs != null ? o.ncs : ri(0, board === 'NABH' ? 7 : 5) + (spike ? ri(2, 4) : 0);
    const cl = clausesFor(scheme);
    for (let k = 0; k < n; k++) {
      const raised = assessed.out, open = a.status === 'In progress' && rnd() < .55;
      const closed = open ? null : DB.add(raised, ri(8, 50));
      DB.ncs.push({ id: `NC-${a.id.slice(4)}-${k + 1}`, no: k + 1, app: a.id, board, scheme, clause: spike && k < 2 ? '7.7 Ensuring validity of results' : pick(cl), grade: wpick(['Major', 'Minor', 'Observation'], [2, 5, 3]), raised, closed: closed && closed <= NOWD ? closed : null, status: closed && closed <= NOWD ? 'Closed' : 'Open', state: a.state, desc: '' });
    }
    a.ncs = n;
  }
  /* certificate */
  if (a.status === 'Approved') {
    const yrs = board === 'NABH' ? 3 : board === 'NDIE' ? 3 : 2;
    const to = DB.add(a.decided, yrs * 365 - 1);
    const c = { no: `${board}/${scheme.split('-')[1]}-${ri(1000, 9999)}`, app: a.id, entity: e.id, board, scheme, scope: a.scope, from: a.decided, to, status: to < NOWD ? 'Expired' : 'Active', issuedIn: a.native ? 'DQI' : board + ' portal', state: a.state, district: a.district };
    if (c.status === 'Active' && rnd() < .03) c.status = rnd() < .6 ? 'Suspended' : 'Withdrawn';
    DB.certs.push(c); a.cert = c.no;
  }
  /* invoices: application fee + assessment fee */
  const inv = (kind, date, amt) => { let paid = DB.days(date) > 45 ? rnd() < .93 : rnd() < .55; const pd = DB.add(date, ri(2, 40)); if (pd > NOWD) paid = false; DB.invoices.push({ no: `INV/${board}/${date.slice(2, 4)}${date.slice(5, 7)}/${ri(10000, 99999)}`, date, due: DB.add(date, 30), amount: amt, kind, status: paid ? 'Paid' : 'Outstanding', paidOn: paid ? pd : null, board, scheme, entity: e.id, app: a.id, state: a.state }); };
  inv('Application fee', a.received, Math.round(a.fee * .25 / 100) * 100);
  if (assessed || a.status === 'Approved') inv('Assessment fee', a.hist[Math.min(2, a.hist.length - 1)].in, Math.round(a.fee * .75 / 100) * 100);
  return a;
}

/* --- hero records (UC1 / UC3): the same Nashik hospital-and-lab registered with NABH and NABL --- */
const nashik = DB.districtByName('Nashik');
const medOrg = { id: 'QO-004521', name: 'Medicare Diagnostic and Hospital Pvt Ltd', pan: 'AAKCM4521F', cin: 'U85110MH2009PTC194521', gstin: '27AAKCM4521F1Z3' };
DB.orgs.push(medOrg);
const heroH = mkEntity('NABH', '27', nashik, { id: 'QE-00004521', org: medOrg, name: 'MediCare Hospital & Diagnostics', addr: 'Plot 14, MIDC Satpur, Nashik', pin: '422007', srcId: 'NABH/H/2018/0871', created: '2018-03-12',
  extra: { hfr: 'IN2710004521', lat: 20.01, lng: 73.73, contact: { name: 'Dr. Prakash Deshmukh', email: 'quality@medicarenashik.in', mobile: '9822045210' }, crm: 'ZC-441872', qsetu: 'QS-C-55120' } });
const labOrg = { id: 'QO-009377', name: 'Medicare Diagnostic and Hospital Pvt. Ltd.', pan: 'AAKCM4521F', cin: '', gstin: '27AAKCM4521F1Z3' }; DB.orgs.push(labOrg);
const heroL = mkEntity('NABL', '27', nashik, { id: 'QE-00009377', org: labOrg, name: 'Medicare Diagnostic and Hospital Pvt. Ltd. – Laboratory Services', addr: 'Plot No. 14, Satpur MIDC, Nashik', pin: '422007', srcId: 'MC-11823', created: '2026-06-02',
  extra: { hfr: '', lat: 20.012, lng: 73.732, contact: { name: 'Dr. Sunita Kale', email: 'lab@medicarenashik.in', mobile: '9822045299' }, crm: '', qsetu: 'QS-C-57731' } });
mkApp({ board: 'NABH', scheme: 'NABH-H', entityObj: heroH, received: '2025-02-10', id: 'DQI-NABH-2025-000871', scope: 'Full hospital accreditation – 120 beds', officer: 'Kavita Menon' });
mkApp({ board: 'NABL', scheme: 'NABL-M', entityObj: heroL, received: '2026-06-04', id: 'DQI-NABL-2026-000123', scope: 'Clinical biochemistry, haematology & microbiology', officer: 'Neha Joshi', forceStage: 'ncc', ncs: 4 });
const hero = DB.apps.find(a => a.id === 'DQI-NABL-2026-000123');
/* fix the hero timeline so it reads well in the demo */
hero.hist = [{ stage: 'rcv', in: '2026-06-04', out: '2026-06-09', by: 'Neha Joshi' }, { stage: 'scr', in: '2026-06-09', out: '2026-06-26', by: 'Neha Joshi' }, { stage: 'pre', in: '2026-06-26', out: '2026-07-24', by: 'Neha Joshi' }, { stage: 'asm', in: '2026-07-24', out: '2026-10-19', by: 'Dr. Ramesh Patil' }, { stage: 'ncc', in: '2026-10-19', out: null, by: 'Neha Joshi' }];
hero.stage = 'ncc'; hero.common = 'Assessment'; hero.days = DB.days('2026-10-19'); hero.sla = 30; hero.breach = true; hero.due = DB.add('2026-10-19', 30); hero.status = 'In progress'; hero.fee = 128000;
DB.ncs = DB.ncs.filter(n => n.app !== hero.id);
[['7.3.7 Ensuring validity of results', 'Major', 'Internal quality control rules not applied for HbA1c runs (Jul–Sep 2026).', 'Open'], ['6.4 Equipment', 'Minor', 'Calibration certificate of centrifuge C-02 expired on 12 Aug 2026.', 'Closed'], ['7.4 Post-examination processes', 'Minor', 'Retention of primary samples not documented for microbiology.', 'Open'], ['6.2 Personnel', 'Observation', 'Competence records of two technicians not signed by the laboratory director.', 'Closed']]
  .forEach(([clause, grade, desc, status], k) => DB.ncs.push({ id: `NC-${hero.id.slice(4)}-${k + 1}`, no: k + 1, app: hero.id, board: 'NABL', scheme: 'NABL-M', clause, grade, desc, raised: '2026-10-19', closed: status === 'Closed' ? DB.add('2026-10-19', 9 + k * 6) : null, status, state: '27' }));
hero.ncs = 4; hero.assessor = DB.people.find(p => p.boards.includes('NABL')).id; DB.person(hero.assessor).name = 'Dr. Ramesh Patil';

/* --- bulk generation --- */
const startD = '2024-01-01', span = DB.days(startD, '2026-11-27');
const perBoardSites = {};
for (let k = 0; k < 2900; k++) {
  const board = wpick(Object.keys(BW), Object.values(BW));
  const reuse = (perBoardSites[board] || []).length > 20 && rnd() < .2;
  let e;
  if (reuse) e = pick(perBoardSites[board]);
  else { const st = wpick(DB.states, DB.states.map(s => s.w * (board === 'NDIE' && ['24', '27', '33', '09'].includes(s.code) ? 2 : 1))); e = mkEntity(board, st.code); (perBoardSites[board] = perBoardSites[board] || []).push(e); }
  const r = Math.pow(rnd(), .72); /* more applications recently */
  const received = DB.add(startD, Math.floor(r * span));
  mkApp({ board, entityObj: e, received, renewal: reuse });
}
/* migrated historical accreditations: base of active accredited entities (A-UAC-07) */
DB.entities.slice().forEach(e => {
  if (DB.certs.some(c => c.entity === e.id) || rnd() < .25) return;
  const b = e.board, sch = wpick(DB.boardSchemes(b).map(s => s.id), DB.boardSchemes(b).map(s => SW[s.id])), yrs = b === 'NABH' || b === 'NDIE' ? 3 : 2;
  const from = DB.add('2024-12-05', ri(0, 700)), to = DB.add(from, yrs * 365 - 1);
  let status = to < NOWD ? 'Expired' : 'Active'; if (status === 'Active' && rnd() < .035) status = rnd() < .55 ? 'Suspended' : 'Withdrawn';
  DB.certs.push({ no: `${b}/${sch.split('-')[1]}-${ri(1000, 9999)}`, app: null, entity: e.id, board: b, scheme: sch, scope: pick(SCOPES[b]), from, to, status, issuedIn: b + ' portal (migrated)', state: e.state, district: e.district });
});
DB.cert = no => DB.certs.find(c => c.no === no);
const heroCert = DB.certs.find(c => c.app === 'DQI-NABH-2025-000871'); if (heroCert) { heroCert.no = 'NABH/H-2025-0871'; heroCert.status = 'Active'; }
DB.app = id => DB.apps.find(a => a.id === id);

/* repeated assessor–entity pairings (A-13: same assessor, same entity, ≥3 times in 36 months) */
DB.pairings = [];
['NABL', 'NABH', 'NABCB'].forEach((b, bi) => {
  const asr = DB.people.filter(p => p.boards.includes(b))[bi + 2], e = (perBoardSites[b] || [])[5 + bi * 3];
  const visits = [DB.add('2024-02-15', bi * 20), DB.add('2025-01-20', bi * 15), DB.add('2026-01-12', bi * 9)].concat(bi === 0 ? [DB.add('2026-09-02', 0)] : []);
  DB.pairings.push({ assessor: asr.id, entity: e.id, board: b, visits });
});

/* ---------- assessment delay log: who is responsible for the days over SLA ----------
   When an assessment stage runs past its SLA the case officer puts the application on hold with a reason code; each hold
   names the party responsible. Here: every Assessment-stage visit over its SLA has its overrun days split into 1–2 holds.
   Uses its own hash-seeded generator, so the rest of the sample data is unchanged. */
DB.PARTIES = [['qci', 'QCI / Board secretariat', 'QCI side'], ['asr', 'Assessor', 'QCI side'], ['app', 'Applicant', 'Outside QCI'], ['tp', 'Third party', 'Outside QCI']];
DB.party = k => (DB.PARTIES.find(p => p[0] === k) || [k, k, ''])[1];
{
  const RS = {
    qci: ['Assessor not yet assigned', 'Assessment team approval pending', 'Visit not yet scheduled by Board secretariat', 'Assessment report review pending at Board'],
    asr: ['Assessor rescheduled the visit', 'Assessment report submitted late', 'Assessor replaced (conflict of interest)'],
    app: ['Applicant asked for a later date', 'Site not ready for assessment', 'Documents awaited from applicant', 'Assessment fee not paid'],
    tp: ['Technical expert not available', 'External clearance awaited (State / regulator)']
  };
  const TP = { NABL: 'PT / ILC results awaited from provider', NABCB: 'Witness client site not available', NABH: 'Biomedical calibration report awaited', NDIE: 'MSME facilitator visit pending', PADD: 'Field data from State department awaited' };
  const hrng = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
  const wp = (r, w) => { const t = Object.values(w).reduce((a, b) => a + b, 0); let x = r() * t; for (const k in w) { x -= w[k]; if (x < 0) return k; } return Object.keys(w)[0]; };
  const kind = s => /nc|cap|corrective/i.test(s.id + ' ' + s.name) ? 'nc' : /wit/i.test(s.id) ? 'wit' : 'visit';
  const W8 = { nc: { app: 60, asr: 20, qci: 15, tp: 5 }, wit: { tp: 40, app: 25, qci: 20, asr: 15 }, visit: { qci: 32, asr: 28, app: 25, tp: 15 } };
  const reasonOf = (r, p, k, b) => {
    if (k === 'nc') return { app: 'NC closure evidence awaited', asr: 'NC evidence verification pending with assessor', qci: 'NC closure review pending at Board', tp: 'Re-test results awaited from external lab' }[p];
    const L = p === 'tp' && TP[b] ? [TP[b], TP[b]].concat(RS.tp) : RS[p]; return L[Math.floor(r() * L.length)]; };
  DB.apps.forEach(a => { a.dly = [];
    a.hist.forEach((h, i) => { const s = DB.stageOf(a.board, h.stage, a.scheme); if (!s || s.common !== 'Assessment' || !s.sla) return;
      const open = !h.out || (i === a.hist.length - 1 && a.status === 'In progress'), dd = DB.days(h.in, open ? DB.TODAY : h.out), over = dd - s.sla; if (over <= 0) return;
      const r = hrng(a.id + '|' + h.stage + '|' + i), k = kind(s), n = over > 6 && r() < .45 ? 2 : 1, first = n === 2 ? Math.max(1, Math.round(over * (.35 + r() * .4))) : over;
      const p1 = wp(r, W8[k]); let p2 = wp(r, W8[k]); if (n === 2 && p2 === p1) p2 = wp(r, W8[k]);
      [[p1, first], [p2, over - first]].slice(0, n).filter(x => x[1] > 0).forEach(([p, d], j) =>
        a.dly.push({ stage: h.stage, stageName: s.name, party: p, reason: reasonOf(r, p, k, a.board), days: d, from: DB.add(h.in, s.sla + (j ? first : 0)), end: open ? null : h.out })); }); });
  /* hero application (demo story, note NT-1001 / Q-Setu QS-241777): NABL has not yet decided the applicant's extension request */
  const hero = DB.apps.find(x => x.id === 'DQI-NABL-2026-000123'), hh = hero && hero.dly.find(e => !e.end);
  if (hh) Object.assign(hh, { party: 'qci', reason: 'Board decision on extension request pending' });
}

/* ---------- Q-Setu tickets, complaints, CRM leads ---------- */
DB.tickets = [];
const TCAT = ['Application status query', 'Payment / invoice issue', 'Portal login problem', 'Assessment scheduling', 'Certificate correction', 'Complaint against accredited body', 'Scope extension query'];
for (let k = 0; k < 520; k++) {
  const a = pick(DB.apps), opened = DB.add('2025-06-01', ri(0, DB.days('2025-06-01'))), age = DB.days(opened);
  const closedP = age > 20 ? .93 : age > 7 ? .7 : .3, closed = rnd() < closedP ? DB.add(opened, ri(1, Math.max(1, Math.min(age, 24)))) : null;
  DB.tickets.push({ id: 'QS-' + (238000 + k * 3), board: a.board, cat: pick(TCAT), entity: a.entity, app: rnd() < .7 ? a.id : null, opened, closed, status: closed ? 'Closed' : rnd() < .5 ? 'Open' : 'In progress', state: a.state, sla: 7, subject: '' });
}
DB.tickets.forEach(t => { t.res = t.closed ? DB.days(t.opened, t.closed) : null; t.breach = t.closed ? t.res > t.sla : DB.days(t.opened) > t.sla; t.subject = t.cat + ' – ' + (DB.entity(t.entity) || {}).name; });
DB.tickets.unshift({ id: 'QS-241777', board: 'NABL', cat: 'Assessment scheduling', entity: heroL.id, app: hero.id, opened: '2026-11-02', closed: null, status: 'Open', state: '27', sla: 7, res: null, breach: true, subject: 'Request to extend NC closure deadline – Medicare lab, Nashik',
  desc: 'Two NCs are still open. The minor NC on sample retention in microbiology will be closed this week. The major NC on internal quality control for HbA1c runs needs a new control material lot, which our supplier will deliver only by mid-November. We request an extension of 30 days to submit the corrective action evidence for the major NC.' });
DB.complaints = [];
for (let k = 0; k < 64; k++) {
  const a = pick(DB.apps.filter(x => x.status !== 'In progress' || rnd() < .3)), d = DB.add('2025-09-01', ri(0, DB.days('2025-09-01')));
  DB.complaints.push({ id: `CAG-${2025 + (d >= '2026-01-01' ? 1 : 0)}-${String(300 + k).padStart(4, '0')}`, type: wpick(['Complaint', 'Appeal', 'Grievance'], [6, 2, 3]), board: a.board, entity: a.entity, app: a.id, from: pick(['Customer of accredited body', 'Applicant', 'Patient / attendant', 'Industry association', 'Anonymous']), received: d, status: wpick(['Open', 'Under investigation', 'Closed'], [2, 2, 5]), officer: pick(DB.officers[a.board]), state: a.state, desc: pick(['Test report issued outside accredited scope', 'Delay in assessment scheduling', 'Appeal against refusal of accreditation', 'Billing practice complaint', 'Use of accreditation symbol on non-accredited report', 'Grievance about assessor conduct']) });
}
/* hero hospital QE-00004521: one closed patient grievance and one closed Q-Setu ticket, so Entity 360 shows the complete relationship before the merge (fixed records, no random draws) */
DB.complaints.push({ id: 'CAG-2026-0364', type: 'Grievance', board: 'NABH', entity: 'QE-00004521', app: 'DQI-NABH-2025-000871', from: 'Patient / attendant', received: '2026-04-18', status: 'Closed', officer: 'Kavita Menon', state: '27',
  desc: 'Delay in sharing discharge summary and lab reports with the patient' });
DB.tickets.push({ id: 'QS-240412', board: 'NABH', cat: 'Certificate correction', entity: 'QE-00004521', app: 'DQI-NABH-2025-000871', opened: '2025-09-05', closed: '2025-09-09', status: 'Closed', state: '27', sla: 7, res: 4, breach: false,
  subject: 'Correct bed count on accreditation certificate (110 → 120 beds) – MediCare Hospital & Diagnostics',
  desc: 'Our re-accreditation certificate shows 110 beds. The assessment in June 2025 covered the new 10-bed ICU wing, so the certificate should show 120 beds. Please issue a corrected certificate; we need it for our empanelment renewal with the State health scheme.',
  resolution: 'Bed count verified against the June 2025 assessment report. Corrected certificate issued on 09 Sept 2025 with the same number and validity.' });
DB.leads = [];
const LSTAGES = ['Enquiry', 'Qualified', 'Proposal shared', 'Application started', 'Converted'];
const REGIONS = { '27': 'West', '24': 'West', '30': 'West', '08': 'North', '07': 'North', '06': 'North', '03': 'North', '09': 'North', '05': 'North', '02': 'North', '01': 'North', '29': 'South', '33': 'South', '32': 'South', '36': 'South', '28': 'South', '19': 'East', '10': 'East', '21': 'East', '20': 'East', '18': 'North-East', '23': 'Central', '22': 'Central' };
DB.region = sc => REGIONS[sc] || 'Central';
for (let k = 0; k < 1100; k++) {
  const board = wpick(Object.keys(BW), Object.values(BW)), st = wpick(DB.states, DB.states.map(s => s.w)), stage = wpick(LSTAGES, [38, 22, 16, 10, 14]);
  const [a, b] = NAMES[board];
  DB.leads.push({ id: 'ZL-' + (881000 + k * 7), board, name: board === 'PADD' ? `${pick(st.d).name} ${pick(a)} ${pick(b)}` : `${pick(a)} ${pick(b)}`, stage, state: st.code, region: DB.region(st.code), created: DB.add('2025-04-01', ri(0, DB.days('2025-04-01'))), owner: person() });
}

/* ---------- roles, users, data-access rules (A-DA-02, -04, -07, -09, -10) ---------- */
DB.FIELDS = [
  ['status', 'Application status & decision', 'Status, decision, certificate status'], ['dates', 'Stage & dates', 'Current stage, stage dates, days in stage, SLA'],
  ['scope', 'Scope of accreditation', 'Scope applied for / granted'], ['entity', 'Entity name & address', 'Name, address, PIN code'],
  ['ids', 'Entity identifiers', 'PAN, GSTIN, CIN / Udyam, ABDM HFR ID, Board registration nos.'], ['contact', 'Contact person (personal data)', 'Name, email and mobile of the applicant contact'],
  ['fee', 'Fee & invoice amounts', 'Fees, invoices, receivables'], ['nc', 'Non-conformity details', 'NC clause, grade, description'],
  ['assessor', 'Assessor names', 'Assessor / expert identity'], ['docs', 'Documents', 'Application dossier, reports, evidence']
].map(([id, name, desc]) => ({ id, name, desc }));
const ALLF = m => Object.fromEntries(DB.FIELDS.map(f => [f.id, m]));
const rule = (o = {}) => Object.assign({ boards: '*', schemes: '*', states: '*', sectors: '*', fields: ALLF('show') }, o);
DB.ALL = rule; DB.ALLF = ALLF;
DB.PERMS = [['view', 'View'], ['drill', 'Drill-down'], ['export', 'Export'], ['schedule', 'Schedule reports'], ['annotate', 'Annotate'], ['admin', 'Administer']];
const P = s => Object.fromEntries(DB.PERMS.map(([k]) => [k, s.includes(k)]));
const R = (id, name, desc, perms, mfa, landing, r, central = true) => ({ id, name, desc, perms: P(perms), mfa, landing, rule: r, central, seeded: true });
DB.roles = [
  R('super_admin', 'QCI Super Administrator', 'Central no-code administration of DQI', ['view', 'drill', 'export', 'schedule', 'annotate', 'admin'], true, 'Users', rule()),
  R('chair', 'Chairperson / QCI Leadership', 'QCI-wide view of every Board and division', ['view', 'drill', 'export', 'schedule', 'annotate'], true, 'QCI National Overview', rule()),
  R('board_ceo', 'Board CEO / Director', 'Head of a Board: full view of own Board', ['view', 'drill', 'export', 'schedule', 'annotate'], true, 'Board Dashboard', rule()),
  R('board_officer', 'Board officer', 'Board staff: view and drill-down within own Board', ['view', 'drill', 'export'], false, 'Board Dashboard', rule({ fields: Object.assign(ALLF('show'), { fee: 'hide' }) }), false),
  R('division_head', 'Division head', 'Head of a QCI division (NDIE / PADD)', ['view', 'drill', 'export', 'schedule'], true, 'Division & Scheme Dashboard', rule()),
  R('regulator', 'Regulator', 'External regulator relying on accreditation (e.g. FSSAI, CDSCO)', ['view', 'drill'], false, 'QCI National Overview', rule({ fields: Object.assign(ALLF('show'), { fee: 'hide', contact: 'hide', assessor: 'hide', docs: 'hide' }) })),
  R('ministry_viewer', 'Ministry viewer', 'Sponsoring Ministry: scheme progress (time-bound account)', ['view', 'drill'], false, 'Division & Scheme Dashboard', rule({ fields: Object.assign(ALLF('show'), { fee: 'hide', contact: 'hide', ids: 'mask', assessor: 'hide', docs: 'hide' }) })),
  R('state_nodal', 'State nodal officer', 'State Government: own State only (time-bound account)', ['view', 'drill'], false, 'QCI National Overview', rule({ fields: Object.assign(ALLF('show'), { fee: 'hide', contact: 'mask', ids: 'mask', assessor: 'hide', docs: 'hide' }) })),
  R('finance', 'Finance user', 'QCI finance team', ['view', 'drill', 'export', 'schedule'], true, 'Fee Collection', rule({ fields: Object.assign(ALLF('show'), { nc: 'hide', assessor: 'hide', docs: 'hide' }) })),
  R('data_steward', 'Data steward', 'Master data and data quality', ['view', 'drill', 'export'], true, 'Match Review Queue', rule()),
  R('case_officer', 'Case officer', 'Processes applications of own Board', ['view', 'drill', 'export', 'annotate'], false, 'My Work Queue', rule(), false),
  R('supervisor', 'Supervisor', 'Supervises case officers; approves the stages set to need Supervisor approval', ['view', 'drill', 'export', 'annotate'], true, 'Team Workload', rule(), false),
  R('board_admin', 'Board administrator', 'Delegated administration of one Board (A-DA-08)', ['view', 'drill', 'export', 'admin'], true, 'Board Users', rule(), false),
  /* workflow roles: can own a stage, approve a transition and have their own field visibility in a tracking structure */
  Object.assign(R('scheme_officer', 'Scheme officer', 'Runs applications of a scheme: document check, return to applicant, certificate', ['view', 'drill', 'export', 'annotate'], false, 'My Work Queue', rule(), false), { stage: true }),
  Object.assign(R('assessor', 'Assessor', 'Empanelled assessor: site inspection and inspection checklist', ['view', 'annotate'], false, 'My Work Queue', rule({ fields: Object.assign(ALLF('show'), { fee: 'hide' }) }), false), { stage: true }),
  Object.assign(R('committee', 'Committee', 'Certification committee secretary: records the committee decision', ['view', 'drill', 'annotate'], false, 'My Work Queue', rule(), false), { stage: true }),
  Object.assign(R('director', 'Director', 'Board / scheme Director: approves decisions that need Director approval', ['view', 'drill', 'export', 'annotate'], true, 'Approvals', rule(), false), { stage: true })
];
DB.role = id => DB.roles.find(r => r.id === id);
const U = (id, name, title, email, orgType, org, roles, o = {}) => Object.assign({ id, name, title, email, mobile: '9' + ri(100000000, 999999999), orgType, org, roles, rule: null, status: 'Active', from: '2026-02-01', to: null, lastLogin: DB.add(DB.TODAY, -ri(0, 9)), mfa: roles.some(r => (DB.role(r) || {}).mfa), consent: '2026-02-02', board: null, dashboards: [], created: '2026-02-01' }, o);
DB.users = [
  U('u-sa', 'Vikram Sethi', 'Head – Digital & DQI Platform, QCI', 'vikram.sethi@qcin.org', 'QCI', 'Quality Council of India', ['super_admin']),
  U('u-ld', 'Dr. Meenakshi Rao', 'Secretary General, QCI', 'sg.office@qcin.org', 'QCI', 'Quality Council of India', ['chair']),
  U('u-ba', 'Dr. Anil Kapoor', 'Director & Board Administrator, NABL', 'anil.kapoor@nabl.qcin.org', 'Board', 'NABL', ['board_admin', 'board_ceo'], { board: 'NABL', rule: rule({ boards: ['NABL'] }) }),
  U('u-co', 'Neha Joshi', 'Case Officer, NABL Medical', 'neha.joshi@nabl.qcin.org', 'Board', 'NABL', ['case_officer'], { board: 'NABL', rule: rule({ boards: ['NABL'] }) }),
  U('u-sv', 'Rakesh Iyer', 'Deputy Director (Supervisor), NABL', 'rakesh.iyer@nabl.qcin.org', 'Board', 'NABL', ['supervisor'], { board: 'NABL', rule: rule({ boards: ['NABL'] }) }),
  U('u-ds', 'Farhan Qureshi', 'Data Steward, DQI Cell', 'farhan.qureshi@qcin.org', 'QCI', 'Quality Council of India', ['data_steward']),
  U('u-fn', 'Pooja Bansal', 'Manager – Finance & Accounts, QCI', 'pooja.bansal@qcin.org', 'QCI', 'Quality Council of India', ['finance']),
  U('u-nh', 'Dr. Sameer Ghosh', 'CEO, NABH', 'ceo@nabh.qcin.org', 'Board', 'NABH', ['board_ceo'], { board: 'NABH', rule: rule({ boards: ['NABH'] }) }),
  U('u-nb', 'Kavita Menon', 'Assessment Officer, NABH', 'kavita.menon@nabh.qcin.org', 'Board', 'NABH', ['board_officer'], { board: 'NABH', rule: rule({ boards: ['NABH'] }) }),
  U('u-cb', 'Harish Agarwal', 'Director, NABCB', 'harish.agarwal@nabcb.qcin.org', 'Board', 'NABCB', ['board_ceo', 'board_admin'], { board: 'NABCB', rule: rule({ boards: ['NABCB'] }) }),
  U('u-ndie', 'Revathi Pillai', 'Head, NDIE', 'revathi.pillai@qcin.org', 'Division', 'NDIE', ['division_head'], { board: 'NDIE', rule: rule({ boards: ['NDIE'] }) }),
  U('u-mh', 'Ajay Deshpande', 'State Nodal Officer, Maharashtra', 'nodal.qci@maharashtra.gov.in', 'State Government', 'Government of Maharashtra', ['state_nodal'], { rule: rule({ states: ['27'] }), from: '2026-07-01', to: '2027-06-30' }),
  U('u-mohfw', 'Shalini Verma', 'Deputy Secretary, MoHFW', 'ds.quality@mohfw.gov.in', 'Ministry', 'Ministry of Health & Family Welfare', ['ministry_viewer'], { rule: rule({ boards: ['NABH', 'NABL'], schemes: ['NABH-H', 'NABH-SHCO', 'NABH-BB', 'NABH-EL', 'NABH-DEN', 'NABL-M'] }), from: '2026-04-01', to: '2026-12-06' }),
  U('u-msme', 'Gurpreet Singh', 'Director, Ministry of MSME', 'director.zed@msme.gov.in', 'Ministry', 'Ministry of MSME', ['ministry_viewer'], { rule: rule({ boards: ['NDIE'], schemes: ['NDIE-ZED'] }), from: '2026-04-01', to: '2027-03-31' }),
  U('u-fssai', 'Dr. Lakshmi Reddy', 'Director (Lab), FSSAI', 'lab.director@fssai.gov.in', 'External regulator', 'FSSAI', ['regulator'], { rule: rule({ boards: ['NABL'], schemes: ['NABL-T'] }) }),
  U('u-co2', 'Arun Pillai', 'Case Officer, NABL Testing', 'arun.pillai@nabl.qcin.org', 'Board', 'NABL', ['case_officer'], { board: 'NABL', rule: rule({ boards: ['NABL'] }) }),
  U('u-co3', 'Sneha Kulkarni', 'Case Officer, NABL Calibration', 'sneha.kulkarni@nabl.qcin.org', 'Board', 'NABL', ['case_officer'], { board: 'NABL', rule: rule({ boards: ['NABL'] }) }),
  U('u-co4', 'Imran Khan', 'Case Officer, NABL Testing', 'imran.khan@nabl.qcin.org', 'Board', 'NABL', ['case_officer'], { board: 'NABL', rule: rule({ boards: ['NABL'] }) }),
  U('u-nl1', 'Deepa Nair', 'Board Officer, NABL', 'deepa.nair@nabl.qcin.org', 'Board', 'NABL', ['board_officer'], { board: 'NABL', rule: rule({ boards: ['NABL'] }), lastLogin: '2026-05-14' }),
  U('u-pd', 'Rahul Verma', 'Head, PADD', 'rahul.verma@qcin.org', 'Division', 'PADD', ['division_head'], { board: 'PADD', rule: rule({ boards: ['PADD'] }) }),
  U('u-old', 'Manoj Saxena', 'Consultant (former), NABET', 'manoj.saxena@nabet.qcin.org', 'Board', 'NABET', ['board_officer'], { board: 'NABET', rule: rule({ boards: ['NABET'] }), status: 'Suspended', lastLogin: '2026-03-02', suspendReason: 'Contract ended' }),
  U('u-new', 'Tanvi Desai', 'Analyst, NBQP', 'tanvi.desai@nbqp.qcin.org', 'Board', 'NBQP', ['board_officer'], { board: 'NBQP', rule: null, status: 'Pending access', lastLogin: null, consent: null, roles: [], created: '2026-11-28', from: '2026-11-28' })
];
DB.user = id => DB.users.find(u => u.id === id);
DB.users.find(u => u.id === 'u-sa').dashboards = [];

/* ---------- access engine ---------- */
const RANK = { show: 2, mask: 1, hide: 0 }, NAME = ['hide', 'mask', 'show'];
const uni = (a, b) => a === '*' || b === '*' ? '*' : [...new Set([...(a || []), ...(b || [])])];
const isect = (a, b) => a === '*' ? b : b === '*' ? a : a.filter(x => b.includes(x));
DB.effRule = (u) => {
  if (!u) return null;
  const roles = (u.roles || []).map(DB.role).filter(Boolean);
  if (!roles.length) return null;                                  /* default deny (A-04) */
  let r = null;
  roles.forEach(ro => { const x = ro.rule; r = r ? { boards: uni(r.boards, x.boards), schemes: uni(r.schemes, x.schemes), states: uni(r.states, x.states), sectors: uni(r.sectors, x.sectors), fields: Object.fromEntries(DB.FIELDS.map(f => [f.id, NAME[Math.max(RANK[r.fields[f.id]], RANK[x.fields[f.id] || 'show'])]])) } : JSON.parse(JSON.stringify(x)); });
  const n = u.rule;                                                 /* user-level rule can only narrow */
  if (n) r = { boards: isect(r.boards, n.boards), schemes: isect(r.schemes, n.schemes), states: isect(r.states, n.states), sectors: isect(r.sectors, n.sectors), fields: Object.fromEntries(DB.FIELDS.map(f => [f.id, NAME[Math.min(RANK[r.fields[f.id]], RANK[(n.fields || {})[f.id] || 'show'])]])) };
  return r;
};
DB.can = (u, perm) => !!u && (u.roles || []).some(r => { const ro = DB.role(r); return ro && ro.perms[perm]; });
let ver = 1; const cache = {};
DB.bump = () => { ver++; };
const inRule = (r, row) => (r.boards === '*' || r.boards.includes(row.board)) && (r.schemes === '*' || !row.scheme || r.schemes.includes(row.scheme) || !r.schemes.some(s => s.startsWith(row.board + '-'))) && (r.states === '*' || r.states.includes(row.state)) && (r.sectors === '*' || !row.sector || r.sectors.includes(row.sector));
DB.inRule = inRule;
DB.scope = (u) => {
  const key = (u ? u.id : '-') + ':' + ver;
  if (cache[key]) return cache[key];
  const r = DB.effRule(u) || { boards: [], schemes: [], states: [], sectors: [], fields: ALLF('hide'), none: true };
  const ok = row => !r.none && inRule(r, row);
  const apps = DB.apps.filter(ok), appSet = new Set(apps.map(a => a.id));
  const entIds = new Set(); apps.forEach(a => entIds.add(a.entity));
  const certs = DB.certs.filter(c => ok(c) && (r.sectors === '*' || r.sectors.includes((DB.entity(c.entity) || {}).sector)));
  certs.forEach(c => entIds.add(c.entity));
  const sc = {
    user: u, rule: r, none: !!r.none, apps, certs,
    entities: DB.entities.filter(e => entIds.has(e.id) && e.status !== 'Merged'),
    ncs: DB.ncs.filter(n => appSet.has(n.app)),
    invoices: DB.invoices.filter(i => appSet.has(i.app)),
    tickets: DB.tickets.filter(t => ok({ board: t.board, state: t.state }) && (!t.app || appSet.has(t.app) || r.schemes === '*')),
    complaints: DB.complaints.filter(c => appSet.has(c.app)),
    leads: DB.leads.filter(l => ok({ board: l.board, state: l.state })),
    boards: DB.boards.filter(b => !r.none && (r.boards === '*' || r.boards.includes(b.id))).map(b => b.id),
    schemes: DB.schemes.filter(s => !r.none && (r.boards === '*' || r.boards.includes(s.board)) && (r.schemes === '*' || r.schemes.includes(s.id) || !r.schemes.some(x => x.startsWith(s.board + '-')))).map(s => s.id),
    mode: g => r.fields[g] || 'show',
    can: p => DB.can(u, p)
  };
  return (cache[key] = sc);
};

/* ---------- KPI library & dashboards (A-DA-01, -03) ---------- */
const K = (id, name, def, measure, statusF, fmt, target, th, field) => ({ id, name, def, measure, statusF, fmt, target, th, field, by: 'Vikram Sethi', updated: '2026-08-10' });
DB.kpis = [
  K('k_recv', 'Applications received', 'Count of applications received in the period', 'count_apps', 'received', 'num', null, null),
  K('k_appr', 'Applications approved', 'Count of applications with decision Approved in the period', 'count_apps', 'approved', 'num', null, null),
  K('k_rej', 'Applications rejected', 'Count of applications with decision Rejected in the period', 'count_apps', 'rejected', 'num', null, null),
  K('k_pend', 'Applications pending', 'Applications in progress (not yet decided), as of now', 'count_apps', 'pending', 'num', null, null),
  K('k_ent', 'Accredited / certified entities', 'Entities holding at least one active certificate', 'count_entities', 'active', 'num', null, null),
  K('k_susp', 'Suspensions & withdrawals', 'Certificates currently suspended or withdrawn', 'count_certs', 'suspended', 'num', null, null),
  K('k_tat', 'Average turnaround (days)', 'Average days from receipt to decision, decided applications in the period', 'avg_tat', 'decided', 'days', 120, [120, 150]),
  K('k_sla', 'SLA breach %', 'Share of pending applications past the SLA of their current stage', 'sla_pct', 'pending', 'pct', 10, [10, 20]),
  K('k_fee', 'Fee collected', 'Sum of invoices paid in the period', 'sum_fee', 'paid', 'inr', null, null, 'fee'),
  K('k_nc', 'Open non-conformities', 'NCs raised and not yet closed', 'count_ncs', 'open', 'num', null, null, 'nc'),
  K('k_cert', 'Certificates issued', 'Certificates issued in the period', 'count_certs', 'issued', 'num', null, null),
  K('k_tix', 'Open Q-Setu tickets', 'Stakeholder tickets not yet closed', 'count_tickets', 'open', 'num', null, null)
];
DB.kpi = id => DB.kpis.find(k => k.id === id);
DB.WIDGET_TYPES = [['kpi', 'KPI tile', 'chart'], ['bar', 'Bar chart', 'chart'], ['line', 'Line chart', 'chart'], ['donut', 'Donut chart', 'chart'], ['table', 'Table', 'list'], ['map', 'GIS map', 'pin'], ['funnel', 'Funnel', 'filter'], ['heat', 'Ageing heat-map', 'grid'], ['flags', 'Flags list', 'flag'],
  ['tva', 'Target vs achievement', 'target', 'Certifications against the scheme targets · FY'], ['delay', 'Who is delaying assessments', 'users', 'Days over assessment SLA, by responsible party'], ['problem', 'Problem index map', 'pin', 'States scored on SLA, delay, complaints and overdue fees']];
DB.BREAKDOWNS = [['status', 'Status'], ['board', 'Board'], ['scheme', 'Scheme'], ['sector', 'Sector'], ['state', 'State'], ['district', 'District'], ['common', 'Stage'], ['month', 'Period (month)'], ['scope', 'Scope / level']];
const W = (type, kpi, by, title, span = 1, filters = {}) => ({ id: DB.uid('w'), type, kpi, by, title, span, filters, roles: [], users: [] });
DB.dashboards = [
  { id: 'D-NAT', name: 'QCI National Overview', desc: 'QCI-wide performance across all Boards and divisions', audience: 'QCI leadership, Regulators, Ministries, States', status: 'Published', version: 4, owner: 'Vikram Sethi', updated: '2026-10-28', board: null,
    roles: ['chair', 'regulator', 'state_nodal', 'super_admin', 'board_ceo', 'division_head', 'ministry_viewer'], users: [], filters: ['board', 'scheme', 'sector', 'state', 'district', 'period'],
    pages: [{ id: 'p1', name: 'Overview', widgets: [W('kpi', 'k_recv'), W('kpi', 'k_appr'), W('kpi', 'k_pend'), W('kpi', 'k_ent'), W('kpi', 'k_tat'), W('kpi', 'k_sla'), W('kpi', 'k_susp'), W('kpi', 'k_fee'), W('bar', 'k_pend', 'common', 'Pending by common stage', 2), W('map', 'k_ent', 'state', 'Accredited entities by State', 2)] }],
    history: [{ v: 4, t: '2026-10-28', by: 'Vikram Sethi', note: 'Added SLA breach % tile' }, { v: 3, t: '2026-09-02', by: 'Vikram Sethi', note: 'Added GIS map' }] },
  { id: 'D-NABL', name: 'NABL Board Dashboard', desc: 'NABL applications, turnaround, NCs and expiring accreditations', audience: 'NABL CEO / Director and officers', status: 'Published', version: 2, owner: 'Dr. Anil Kapoor', updated: '2026-09-18', board: 'NABL',
    roles: ['board_ceo', 'board_officer'], users: [], filters: ['scheme', 'state', 'period'], pages: [{ id: 'p1', name: 'Board view', widgets: [W('kpi', 'k_recv', null, '', 1, { board: 'NABL' }), W('kpi', 'k_pend', null, '', 1, { board: 'NABL' }), W('kpi', 'k_tat', null, '', 1, { board: 'NABL' }), W('kpi', 'k_nc', null, '', 1, { board: 'NABL' }), W('bar', 'k_pend', 'scheme', 'Pending by scheme', 2, { board: 'NABL' }), W('heat', 'k_pend', 'common', 'Ageing by stage', 2, { board: 'NABL' })] }],
    history: [{ v: 2, t: '2026-09-18', by: 'Dr. Anil Kapoor', note: 'Published' }] },
  { id: 'D-NABH', name: 'NABH Board Dashboard', desc: 'NABH hospitals, SHCOs and blood centres', audience: 'NABH CEO and officers', status: 'Published', version: 1, owner: 'Vikram Sethi', updated: '2026-07-01', board: 'NABH', roles: ['board_ceo', 'board_officer'], users: [], filters: ['scheme', 'state', 'period'],
    pages: [{ id: 'p1', name: 'Board view', widgets: [W('kpi', 'k_recv', null, '', 1, { board: 'NABH' }), W('kpi', 'k_pend', null, '', 1, { board: 'NABH' }), W('kpi', 'k_tat', null, '', 1, { board: 'NABH' }), W('kpi', 'k_sla', null, '', 1, { board: 'NABH' }), W('bar', 'k_pend', 'state', 'Pending by State', 2, { board: 'NABH' })] }], history: [{ v: 1, t: '2026-07-01', by: 'Vikram Sethi', note: 'Published' }] },
  { id: 'D-FIN', name: 'Finance – Fee Collection', desc: 'Fee collected, invoices and receivables', audience: 'Finance team', status: 'Published', version: 1, owner: 'Vikram Sethi', updated: '2026-06-11', board: null, roles: ['finance'], users: [], filters: ['board', 'period'],
    pages: [{ id: 'p1', name: 'Collections', widgets: [W('kpi', 'k_fee'), W('line', 'k_fee', 'month', 'Fee collected by month', 3)] }], history: [{ v: 1, t: '2026-06-11', by: 'Vikram Sethi', note: 'Published' }] },
  { id: 'D-STATE', name: 'State Nodal View', desc: 'Accreditation and scheme progress for one State', audience: 'State nodal officers', status: 'Published', version: 1, owner: 'Vikram Sethi', updated: '2026-07-04', board: null, roles: ['state_nodal'], users: [], filters: ['board', 'district', 'period'],
    pages: [{ id: 'p1', name: 'State', widgets: [W('kpi', 'k_ent'), W('kpi', 'k_pend'), W('bar', 'k_ent', 'district', 'Accredited entities by district', 2)] }], history: [{ v: 1, t: '2026-07-04', by: 'Vikram Sethi', note: 'Published' }] },
  { id: 'D-ZED', name: 'ZED Scheme Progress', desc: 'ZED certification progress for the Ministry of MSME', audience: 'Ministry of MSME', status: 'Draft', version: 1, owner: 'Revathi Pillai', updated: '2026-11-24', board: 'NDIE', roles: [], users: ['u-msme'], filters: ['state', 'period'],
    pages: [{ id: 'p1', name: 'Progress', widgets: [W('kpi', 'k_recv', null, '', 1, { scheme: 'NDIE-ZED' }), W('kpi', 'k_cert', null, '', 1, { scheme: 'NDIE-ZED' }), W('bar', 'k_cert', 'state', 'Certifications by State', 2, { scheme: 'NDIE-ZED' })] }], history: [{ v: 1, t: '2026-11-24', by: 'Revathi Pillai', note: 'Draft created' }] },
  { id: 'D-OLD', name: 'Legacy MIS Summary (2025)', desc: 'Replaced by the National Overview', audience: 'QCI leadership', status: 'Retired', version: 3, owner: 'Vikram Sethi', updated: '2026-03-01', board: null, roles: [], users: [], filters: [], pages: [{ id: 'p1', name: 'Summary', widgets: [W('kpi', 'k_recv')] }], retiredReason: 'Replaced by QCI National Overview', history: [{ v: 3, t: '2026-03-01', by: 'Vikram Sethi', note: 'Retired' }] }
];
DB.dashboard = id => DB.dashboards.find(d => d.id === id);

/* ---------- data feeds (A-INT-01, -07; System #1–6) ---------- */
const FD = (id, source, board, method, mins, status, recv, rej, note = '') => ({ id, source, board, method, last: (() => { const d = new Date(Date.UTC(2026, 10, 30, 4, 45) - mins * 60000); return iso(d) + 'T' + new Date(d.getTime() + 5.5 * 3600000).toISOString().slice(11, 16); })(), mins, status, recv, rej, note, sla: method === 'File (daily)' ? 1440 : 15 });
DB.feeds = [
  FD('F-01', 'NABL Web Portal', 'NABL', 'CDC', 4, 'On time', 1842, 3), FD('F-02', 'NABL Medical Portal', 'NABL', 'CDC', 6, 'On time', 611, 0), FD('F-03', 'G-LAP', 'NABL', 'API', 9, 'On time', 214, 1),
  FD('F-04', 'NABH Accreditation Portal', 'NABH', 'API', 7, 'On time', 958, 2), FD('F-05', 'NABH Certification Portal', 'NABH', 'API', 38, 'Delayed', 402, 0, 'Source API responding slowly (p95 9.8 s)'),
  FD('F-06', 'NABCB Portal', 'NABCB', 'API', 11, 'On time', 233, 0), FD('F-07', 'NABET Portal', 'NABET', 'CDC', 5, 'On time', 188, 4), FD('F-08', 'NBQP Portal', 'NBQP', 'API', 13, 'On time', 160, 0),
  FD('F-09', 'NDIE Scheme MIS', 'NDIE', 'File (daily)', 610, 'On time', 2240, 17), FD('F-10', 'PADD Scheme MIS', 'PADD', 'File (daily)', 1530, 'Failed', 0, 0, 'File not received by 06:00 IST'),
  FD('F-11', 'Zoho CRM', null, 'API', 12, 'On time', 96, 0), FD('F-12', 'Q-Setu (Zoho Desk)', null, 'API', 8, 'On time', 41, 0), FD('F-13', 'QCI Accounting System (invoices)', null, 'File (daily)', 300, 'On time', 1203, 9)
];
DB.asOf = () => '2026-11-30T10:11';

/* ---------- MDM match queue (A-INT-02; UC3) ---------- */
const pairSide = (e, b) => ({ entity: e.id, board: b, name: e.name, addr: e.addr, pin: e.pin, pan: e.pan, gstin: e.gstin, cin: e.cin, hfr: e.hfr, udyam: e.udyam, srcId: e.src[b], district: e.district, state: e.state, contact: e.contact });
DB.matchQueue = [
  { id: 'MQ-2026-0412', score: 92, status: 'Pending review', created: '2026-11-30T09:52', reason: 'Same PAN and GSTIN · name similarity 88% · same PIN code and plot number · no shared Board registration / HFR ID', a: pairSide(heroH, 'NABH'), b: pairSide(heroL, 'NABL'), suggested: 'merge', hero: true,
    attrs: { name: .88, addr: .93, pin: 1, pan: 1, gstin: 1, cin: 0, hfr: 0 } }
];
(() => {
  const two = b => { const s = perBoardSites[b]; return [s[11], s[12], s[40], s[41], s[60]]; };
  const L = two('NABL'), H = two('NABH');
  const near = (e, b, mut) => { const c = Object.assign({}, pairSide(e, b)); Object.assign(c, mut); return c; };
  DB.matchQueue.push(
    { id: 'MQ-2026-0409', score: 81, status: 'Pending review', created: '2026-11-29T18:20', reason: 'Name similarity 91% · same district · different PIN code · PAN missing on one record', a: pairSide(L[0], 'NABL'), b: near(L[0], 'NABCB', { name: L[0].name.replace('Pvt Ltd', 'Private Limited'), pin: String(+L[0].pin + 3), pan: '', gstin: '', srcId: 'IB-0' + ri(100, 999), entity: 'QE-SRC-NABCB-' + ri(100, 999) }), suggested: 'review', attrs: { name: .91, addr: .72, pin: 0, pan: 0, gstin: 0 } },
    { id: 'MQ-2026-0405', score: 78, status: 'Pending review', created: '2026-11-28T11:05', reason: 'Same PAN · different address and PIN (likely another site of the same organisation)', a: pairSide(H[0], 'NABH'), b: near(H[0], 'NABH', { name: H[0].name + ' – ' + DB.state(H[0].state).d[0].name + ' Unit 2', addr: '77, Ring Road, ' + DB.state(H[0].state).d[0].name, pin: String(+H[0].pin + 120), hfr: 'IN' + H[0].state + ri(10000000, 99999999), srcId: 'NABH/SHCO/2026/' + ri(1000, 9999), entity: 'QE-SRC-NABH-' + ri(100, 999) }), suggested: 'link', attrs: { name: .79, addr: .31, pin: 0, pan: 1, gstin: 1 } },
    { id: 'MQ-2026-0401', score: 74, status: 'Pending review', created: '2026-11-27T15:40', reason: 'Name similarity 84% · same city · PAN differs', a: pairSide(L[1], 'NABL'), b: near(L[1], 'NABL', { name: L[1].name.split(' ')[0] + ' Analytical Services', pan: panFor('Z'), gstin: L[1].state + panFor('Z') + '1Z5', srcId: 'TC-' + ri(10000, 19999), entity: 'QE-SRC-NABL-' + ri(100, 999) }), suggested: 'not', attrs: { name: .84, addr: .66, pin: 1, pan: 0, gstin: 0 } },
    { id: 'MQ-2026-0398', score: 88, status: 'Pending review', created: '2026-11-26T10:12', reason: 'Same GSTIN · address similarity 90% · name abbreviated', a: pairSide(H[2], 'NABH'), b: near(H[2], 'NABL', { name: H[2].name.split(' ').map(w => w[0]).join('') + ' Lab Services', srcId: 'MC-' + ri(10000, 19999), entity: 'QE-SRC-NABL-' + ri(100, 999), hfr: '' }), suggested: 'merge', attrs: { name: .52, addr: .9, pin: 1, pan: 1, gstin: 1 } },
    { id: 'MQ-2026-0391', score: 71, status: 'Deferred', created: '2026-11-20T12:30', reason: 'Name similarity 80% · address partially matches', a: pairSide(L[2], 'NABL'), b: near(L[2], 'NABL', { name: L[2].name.replace(/Labs?|Laboratory/, 'Testing Centre'), srcId: 'TC-' + ri(10000, 19999), entity: 'QE-SRC-NABL-' + ri(100, 999) }), suggested: 'review', attrs: { name: .8, addr: .6, pin: 1, pan: 0, gstin: 0 }, decidedBy: 'Farhan Qureshi', note: 'Asked NABL to confirm with the lab' }
  );
})();
DB.mergeLog = [
  { id: 'MG-2026-0388', t: '2026-11-18T16:02', by: 'Farhan Qureshi', survivor: (perBoardSites.NABCB || [])[2].id, merged: ['QE-SRC-NABCB-311'], boards: ['NABCB', 'NABET'], reason: 'Same CIN and GSTIN; same office address', status: 'Merged' },
  { id: 'MG-2026-0371', t: '2026-11-09T11:40', by: 'System', survivor: (perBoardSites.NABL || [])[8].id, merged: ['QE-SRC-NABL-204'], boards: ['NABL'], reason: 'Auto-linked: exact match on NABL registration number TC-' + ri(1000, 9999), status: 'Auto-linked' }
];
DB.matchRules = { exact: [['pan_site', 'PAN + PIN code', true], ['gstin', 'GSTIN + address', true], ['reg', 'Board registration number', true], ['hfr', 'ABDM HFR ID', true], ['cin', 'CIN / Udyam', true]], fuzzy: [['name', 'Name (token similarity)', 40], ['addr', 'Address', 30], ['pin', 'PIN code', 15], ['pan', 'PAN / GSTIN agreement', 15]], auto: 95, review: 70, version: 6, updated: '2026-10-02', by: 'Farhan Qureshi' };

/* ---------- saved & scheduled reports, notifications, audit ---------- */
DB.reports = [
  { id: 'RP-101', name: 'NABL pending applications by State', dataset: 'applications', cols: ['id', 'entity', 'scheme', 'state', 'common', 'days'], filters: { board: 'NABL', status: 'In progress' }, group: 'state', owner: 'u-ld', shared: ['board_ceo'], schedule: { freq: 'Weekly', day: 'Monday', fmt: 'Excel', to: ['u-ld', 'u-ba'] }, lastRun: '2026-11-30T07:00' },
  { id: 'RP-102', name: 'Expiring accreditations – next 90 days', dataset: 'certificates', cols: ['no', 'entity', 'board', 'to', 'status'], filters: { expiring: 90 }, group: 'board', owner: 'u-ld', shared: [], schedule: { freq: 'Monthly', day: '1', fmt: 'PDF', to: ['u-ld'] }, lastRun: '2026-11-01T07:00' }
];
DB.myReports = [
  { id: 'MR-9001', report: 'RP-101', user: 'u-ld', t: '2026-11-30T07:00', fmt: 'Excel', rows: 0 }, { id: 'MR-8977', report: 'RP-101', user: 'u-ld', t: '2026-11-23T07:00', fmt: 'Excel', rows: 0 }, { id: 'MR-8890', report: 'RP-102', user: 'u-ld', t: '2026-11-01T07:00', fmt: 'PDF', rows: 0 }
];
DB.notifs = [
  { id: 'n1', roles: ['ld', 'sv', 'co'], users: [], title: 'SLA breached · DQI-NABL-2026-000123', text: 'NC closure has run 42 days against an SLA of 30 days.', tone: 'bad', go: '#/ld/app/DQI-NABL-2026-000123', t: '2026-11-18T09:00', read: false },
  { id: 'n2', roles: ['ld'], users: [], title: 'Scheduled report ready', text: 'NABL pending applications by State · Excel', tone: 'info', go: '#/ld/reports', t: '2026-11-30T07:00', read: false },
  { id: 'n3', roles: ['ds'], users: [], title: 'Possible duplicate across NABH and NABL', text: 'MediCare Hospital & Diagnostics, Nashik · match score 92', tone: 'warn', go: '#/ds/match/MQ-2026-0412', t: '2026-11-30T09:52', read: false },
  { id: 'n4', roles: ['ds'], users: [], title: 'Feed failed · PADD Scheme MIS', text: 'File not received by 06:00 IST', tone: 'bad', go: '#/ds/feeds', t: '2026-11-30T06:05', read: false },
  { id: 'n5', roles: ['sa'], users: [], title: 'Account expires in 6 days', text: 'Shalini Verma (MoHFW) · valid until 06 Dec 2026', tone: 'warn', go: '#/sa/users', t: '2026-11-30T08:00', read: false },
  { id: 'n6', roles: ['sa', 'ba'], users: [], title: 'Access review due 15 Dec 2026', text: 'H2 2026 six-monthly review · 4 of 7 Boards pending', tone: 'warn', go: '#/sa/review', t: '2026-11-29T10:00', read: true },
  { id: 'n7', roles: ['ld'], users: [], title: 'NC spike · NABL Testing', text: 'Clause 7.7 NCs in Nov are 2.1× the 6-month average', tone: 'warn', go: '#/ld/flags', t: '2026-11-29T21:00', read: false },
  { id: 'n8', roles: ['sv'], users: [], title: 'Approval needed', text: 'NC closure sign-off · 2 applications', tone: 'info', go: '#/sv/approvals', t: '2026-11-30T09:10', read: false }
];
DB.audit = [
  { t: '2026-11-30T09:52', user: 'System', role: 'system', module: 'Master data', action: 'Sent possible duplicate to steward review (score 92)', ref: 'MQ-2026-0412', old: '—', new: 'Pending review' },
  { t: '2026-11-30T09:31', user: 'Dr. Meenakshi Rao', role: 'ld', module: 'Dashboard access', action: 'Viewed dashboard', ref: 'QCI National Overview', old: '—', new: '—' },
  { t: '2026-11-30T08:58', user: 'Dr. Anil Kapoor', role: 'ba', module: 'Users', action: 'Changed roles', ref: 'Deepa Nair', old: 'Case officer', new: 'Board officer' },
  { t: '2026-11-29T17:44', user: 'Pooja Bansal', role: 'fn', module: 'Export', action: 'Exported receivables ageing (Excel)', ref: 'Receivables Ageing', old: '—', new: '412 rows' },
  { t: '2026-11-29T16:20', user: 'Vikram Sethi', role: 'sa', module: 'Data access rules', action: 'Narrowed user rule', ref: 'Dr. Lakshmi Reddy (FSSAI)', old: 'NABL – all schemes', new: 'NABL – Testing Laboratories' },
  { t: '2026-11-29T12:05', user: 'Vikram Sethi', role: 'sa', module: 'Dashboards', action: 'Published version 4', ref: 'QCI National Overview', old: 'v3', new: 'v4' },
  { t: '2026-11-28T15:12', user: 'Neha Joshi', role: 'co', module: 'Sensitive data', action: 'Viewed contact details', ref: 'DQI-NABL-2026-000123', old: '—', new: '—' },
  { t: '2026-11-27T11:00', user: 'System', role: 'system', module: 'Accounts', action: 'Suspended time-bound account (validity ended)', ref: 'former State consultant', old: 'Active', new: 'Suspended' },
  { t: '2026-08-14T10:30', user: 'Vikram Sethi', role: 'sa', module: 'Tracking structures', action: 'Published NABL structure v3', ref: 'TS-NABL', old: 'v2', new: 'v3' }
];
DB.helpdesk = [
  { id: 'HD-2026-0144', user: 'u-ld', cat: 'Dashboard', desc: 'Map takes long to load on mobile data', status: 'Resolved', t: '2026-11-12T10:00', updates: [{ t: '2026-11-13T15:00', by: 'DQI Support', text: 'Map tiles are now cached; please retry.' }] },
  { id: 'HD-2026-0151', user: 'u-ba', cat: 'Data', desc: 'Two NABL labs in Pune shown twice in the list', status: 'In progress', t: '2026-11-26T12:40', updates: [{ t: '2026-11-26T16:00', by: 'DQI Support', text: 'Sent to the data steward for de-duplication.' }] }
];


/* ---------- MDM merge / unmerge (Data Steward #2–3, System #8–9): one place so every screen agrees ---------- */
const ATTRS = ['name', 'addr', 'pin', 'pan', 'gstin', 'cin', 'hfr', 'udyam'];
DB.MATCH_ATTRS = ATTRS;
/* merge entity `otherId` into `survivorId`. choices = {attr: 'a'|'b'} picks the surviving value (a = survivor, b = other) */
DB.mergeEntities = (survivorId, otherId, { choices = {}, reason = '', by = 'System', queueId = null } = {}) => {
  const a = DB.entity(survivorId), b = DB.entity(otherId); if (!a || !b || a === b || a.status === 'Merged' || b.status === 'Merged') return null;
  const before = JSON.parse(JSON.stringify(a));
  ATTRS.forEach(k => { if (choices[k] === 'b' && b[k]) a[k] = b[k]; else if (!a[k] && b[k]) a[k] = b[k]; });
  b.boards.forEach(x => { if (!a.boards.includes(x)) a.boards.push(x); });
  Object.assign(a.src, b.src); if (!a.crm && b.crm) a.crm = b.crm; if (!a.qsetu && b.qsetu) a.qsetu = b.qsetu;
  const moved = DB.apps.filter(x => x.entity === b.id); moved.forEach(x => { x.origEntity = x.origEntity || b.id; x.entity = a.id; });
  const certs = DB.certs.filter(c => c.entity === b.id); certs.forEach(c => { c.origEntity = c.origEntity || b.id; c.entity = a.id; });
  [DB.invoices, DB.tickets, DB.complaints].forEach(list => list.forEach(x => { if (x.entity === b.id) { x.origEntity = x.origEntity || b.id; x.entity = a.id; } }));
  b.status = 'Merged'; b.mergedInto = a.id;
  a.mergedFrom = (a.mergedFrom || []).concat(b.id);
  const m = { id: 'MG-2026-' + String(400 + DB.mergeLog.length).padStart(4, '0'), t: null, by, survivor: a.id, merged: [b.id], boards: a.boards.slice(), reason, status: 'Merged', before, choices, apps: moved.map(x => x.id), certs: certs.map(c => c.no), queueId };
  a.history.unshift({ t: null, what: `Merged ${b.id} (${b.boards.join(', ')}) into this golden record`, by });
  DB.mergeLog.unshift(m); DB.bump(); return m;
};
DB.unmerge = (mergeId, { reason = '', by = 'System' } = {}) => {
  const m = DB.mergeLog.find(x => x.id === mergeId); if (!m || m.status !== 'Merged' || !m.before) return null;
  const a = DB.entity(m.survivor);
  m.merged.forEach(bid => { const b = DB.entity(bid); if (!b) return; b.status = 'Active'; delete b.mergedInto;
    DB.apps.forEach(x => { if (x.origEntity === bid) { x.entity = bid; delete x.origEntity; } });
    DB.certs.forEach(c => { if (c.origEntity === bid) { c.entity = bid; delete c.origEntity; } });
    [DB.invoices, DB.tickets, DB.complaints].forEach(list => list.forEach(x => { if (x.origEntity === bid) { x.entity = bid; delete x.origEntity; } })); });
  const hist = a.history; Object.keys(a).forEach(k => delete a[k]); Object.assign(a, JSON.parse(JSON.stringify(m.before))); a.history = hist;
  a.history.unshift({ t: null, what: `Unmerged ${m.merged.join(', ')} — ${reason}`, by });
  m.status = 'Unmerged'; m.unmergedBy = by; m.unmergeReason = reason; DB.bump(); return m;
};
/* all records of an entity across Boards (Entity 360, golden record) */
DB.entityApps = id => DB.apps.filter(a => a.entity === id);

/* ---------- profile layouts (Super Admin #12 Profile Designer; read by every record screen) ---------- */
DB.PROFILE_SECTIONS = {
  application: [['summary', 'Summary (ID, entity, Board, scheme, scope)'], ['timeline', 'Stage timeline'], ['ncs', 'Non-conformities'], ['decision', 'Decision & certificate'], ['invoices', 'Invoices'], ['tickets', 'Q-Setu tickets'], ['complaints', 'Complaints & appeals'], ['docs', 'Documents'], ['audit', 'Audit trail']],
  entity: [['golden', 'Golden record'], ['ids', 'Reference IDs'], ['sources', 'Source system IDs'], ['journey', 'Journey timeline'], ['apps', 'Applications (all Boards)'], ['certs', 'Certificates'], ['complaints', 'Complaints, appeals & grievances'], ['contact', 'Contact person']],
  assessor: [['person', 'Person'], ['boards', 'Board-wise IDs'], ['coverage', 'Coverage'], ['pairings', 'Assessment history']],
  user: [['account', 'Account'], ['roles', 'Roles'], ['access', 'Data access summary'], ['activity', 'Recent activity']]
};
DB.profiles = Object.fromEntries(Object.entries(DB.PROFILE_SECTIONS).map(([type, secs]) => [type, { version: 1, published: '2026-06-01', by: 'Vikram Sethi',
  default: secs.map(([id]) => id), byRole: type === 'application' ? { regulator: ['summary', 'timeline', 'decision', 'ncs'], ministry_viewer: ['summary', 'timeline', 'decision'], state_nodal: ['summary', 'timeline', 'decision'] } : {} }]));
/* sections a user sees on a profile type, in order (first matching role override wins) */
DB.profileFor = (type, u) => { const p = DB.profiles[type]; const r = (u && u.roles || []).find(x => p.byRole[x]); return r ? p.byRole[r] : p.default; };

/* ---------- API accounts (Super Admin #18–20, API Consumer sheet) ---------- */
DB.users.push(U('u-api', 'Sandeep Nair', 'Technical lead – QCO cell, DPIIT', 'api.qco@dpiit.gov.in', 'External regulator', 'DPIIT', ['regulator'], { rule: rule({ boards: ['NABL', 'NABCB'], fields: Object.assign(ALLF('show'), { fee: 'hide', contact: 'hide', assessor: 'hide', docs: 'hide' }) }), apiAccount: 'API-DPIIT' }));
const callsFor = (n, eps) => Array.from({ length: n }, (_, k) => { const ep = pick(eps), d = DB.add(DB.TODAY, -ri(0, 29)), code = wpick([200, 200, 200, 429, 401, 404], [80, 10, 5, 3, 1, 1]); return { id: 'C' + (900000 + k * 13), t: d + 'T' + String(ri(8, 21)).padStart(2, '0') + ':' + String(ri(0, 59)).padStart(2, '0'), ep, code, rows: code === 200 ? ri(1, ep.includes('verify') ? 1 : 500) : 0, ms: ri(60, 900), purpose: pick(['QCO compliance check', 'Lab recognition lookup', 'Monthly MIS']) }; }).sort((a, b) => a.t < b.t ? 1 : -1);
DB.apiAccounts = [
  { id: 'API-DPIIT', org: 'DPIIT – Quality Control Orders cell', contact: 'u-api', user: 'u-api', from: '2026-09-01', to: '2027-08-31', status: 'Active', rate: { min: 60, day: 20000 }, created: '2026-09-01',
    keys: [{ id: 'K-71', prefix: 'dqi_live_7Hk2', created: '2026-09-01', status: 'Revoked', revoked: '2026-11-02' }, { id: 'K-88', prefix: 'dqi_live_Qm9x', created: '2026-11-02', status: 'Active' }],
    subs: [{ id: 'SUB-12', events: ['certificate.suspended', 'certificate.withdrawn'], url: 'https://qco.dpiit.gov.in/hooks/dqi', status: 'Active', last: '2026-11-29T14:02', fails: 0 }],
    calls: callsFor(220, ['GET /v1/applications', 'GET /v1/entities', 'GET /v1/certificates/{no}/verify', 'GET /v1/schemes']) },
  { id: 'API-FSSAI', org: 'FSSAI – Laboratory division', contact: 'u-fssai', user: 'u-fssai', from: '2026-07-15', to: '2027-07-14', status: 'Active', rate: { min: 30, day: 10000 }, created: '2026-07-15',
    keys: [{ id: 'K-64', prefix: 'dqi_live_bT4r', created: '2026-07-15', status: 'Active' }], subs: [], calls: callsFor(140, ['GET /v1/certificates/{no}/verify', 'GET /v1/entities']) },
  { id: 'API-MP', org: 'Government of Madhya Pradesh – State dashboard', contact: null, user: null, rule: rule({ states: ['23'], fields: Object.assign(ALLF('show'), { fee: 'hide', contact: 'hide', ids: 'mask', assessor: 'hide', docs: 'hide' }) }), from: '2026-10-01', to: '2027-03-31', status: 'Active', rate: { min: 20, day: 5000 }, created: '2026-10-01',
    keys: [{ id: 'K-79', prefix: 'dqi_live_Lp0c', created: '2026-10-01', status: 'Active' }], subs: [], calls: callsFor(60, ['GET /v1/applications', 'GET /v1/schemes']) }
];
DB.apiAccount = id => DB.apiAccounts.find(a => a.id === id);
/* API accounts use the same rule engine as users (A-DA-13): a pseudo-user with the regulator role + the account rule */
DB.apiUser = acc => acc.user ? DB.user(acc.user) : { id: acc.id, name: acc.org, roles: ['regulator'], rule: acc.rule };
DB.privacy = { version: '2.0', date: '2026-11-25' };
/* NBQP dairy-scheme workflow users (appended last so the seeded random draws above are unchanged) */
DB.users.push(U('u-so', 'Priya Nair', 'Scheme Officer, NBQP Dairy Schemes', 'priya.nair@nbqp.qcin.org', 'Board', 'NBQP', ['scheme_officer'], { board: 'NBQP', rule: rule({ boards: ['NBQP'] }) }));
DB.users.push(U('u-as', 'Dr. Suresh Patil', 'Empanelled Assessor (Dairy & Food Safety), NBQP', 'suresh.patil.assessor@nbqp.qcin.org', 'Board', 'NBQP', ['assessor'], { board: 'NBQP', rule: rule({ boards: ['NBQP'], fields: Object.assign(ALLF('show'), { fee: 'hide' }) }) }));
DB.users.push(U('u-cm', 'Meera Banerjee', 'Certification Committee Secretary, NBQP', 'meera.banerjee@nbqp.qcin.org', 'Board', 'NBQP', ['committee'], { board: 'NBQP', rule: rule({ boards: ['NBQP'] }) }));
DB.users.push(U('u-dr', 'Dr. Ritu Malhotra', 'Director, NBQP', 'director@nbqp.qcin.org', 'Board', 'NBQP', ['director'], { board: 'NBQP', rule: rule({ boards: ['NBQP'] }) }));
/* more empanelled assessors (deterministic, no random draws, so every figure above is unchanged): one assessor per 9–24 accredited
   entities (varies by State, so some States show as stretched) in each State where a Board has 4 or more; smaller States keep no local assessor, which the coverage layer shows in red */
(() => { const ent = {}; DB.certs.filter(c => c.status === 'Active').forEach(c => { const k = c.board + '|' + c.state; ent[k] = (ent[k] || 0) + 1; });
  const have = {}; DB.people.forEach(p => p.boards.forEach(b => { const k = b + '|' + p.state; have[k] = (have[k] || 0) + 1; }));
  let n = 0; Object.keys(ent).sort().forEach(k => { const [b, st] = k.split('|'); if (ent[k] < 4) return;
    for (let i = have[k] || 0; i < Math.ceil(ent[k] / [9, 11, 13, 20, 24][(+st + b.length) % 5]); i++, n++) DB.people.push({ id: 'QP-' + String(40100 + n * 7).padStart(6, '0'), name: (n % 3 ? '' : 'Dr. ') + FN[(n * 7) % FN.length] + ' ' + LN[(n * 11 + 3) % LN.length], boards: [b], state: st }); }); })();
/* account creation dates: seeded users share a default, so spread them deterministically (no random draws, figures unchanged) */
DB.users.forEach(u => { if (u.created !== '2026-02-01') return; let h = 7; for (const ch of u.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; u.created = DB.add(u.from || '2026-02-01', -(h % 200) - 1); });
/* ZED (Ministry of MSME) flow: every ZED application and certificate carries its certification level, Bronze-heavy as in the live scheme
   (deterministic, no random draws, so every figure above is unchanged); the ZED dashboard gets the Ministry's scheme-review widgets */
(() => { const lvl = id => { let h = 11; for (const ch of id) h = (h * 33 + ch.charCodeAt(0)) >>> 0; const x = h % 100; return x < 62 ? 'ZED Bronze' : x < 89 ? 'ZED Silver' : 'ZED Gold'; };
  DB.apps.filter(a => a.scheme === 'NDIE-ZED').forEach(a => { a.scope = lvl(a.id); });
  DB.certs.filter(c => c.scheme === 'NDIE-ZED').forEach(c => { const a = DB.apps.find(x => x.id === c.app); c.scope = a ? a.scope : lvl(c.no); });
  const z = DB.dashboard('D-ZED'), Z = { scheme: 'NDIE-ZED' };
  if (z) z.pages = [{ id: 'p1', name: 'Scheme progress', widgets: [
    W('kpi', 'k_ent', null, 'ZED-certified MSMEs', 1, Z), W('kpi', 'k_cert', null, 'Certifications issued', 1, Z), W('kpi', 'k_pend', null, 'Applications in progress', 1, Z), W('kpi', 'k_tat', null, 'Average turnaround', 1, Z),
    W('line', 'k_cert', 'month', 'Certifications by month', 2, Z), Object.assign(W('donut', 'k_cert', 'scope', 'Certifications by ZED level', 2, Z), { vals: 'both' }),
    W('map', 'k_ent', 'state', 'ZED-certified MSMEs by State', 2, Z), W('bar', 'k_ent', 'state', 'Top States', 2, Z),
    W('bar', 'k_pend', 'common', 'Applications in progress by stage', 2, Z), W('bar', 'k_ent', 'district', 'Top districts', 2, Z)] }];
})();
return DB;
})();
