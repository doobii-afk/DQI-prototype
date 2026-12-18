/* QCI DQI prototype: Finance – Web App (features list sheet "7. Finance - Web App"), persona Pooja Bansal (role fn).
 *   fn/fees      #1 Fee Collection Overview   (select a Board → its invoice list)
 *   fn/ageing    #2 Receivables Ageing        (select a bucket → invoices with linked entity & application)
 *   fn/invoices  #3 Invoice View              (search; read-only invoice with links to entity & application)
 *   fn/recon     #4 Reconciliation View       (Board portal vs QCI accounting system; mark "explained" with a remark — A-23)
 * Data: App.scope().invoices only (the "fee" field group applies). System #4 invoice connector = DB.feeds F-13.
 * Module-local data: DB.recon (reconciliation items seeded deterministically from DB.invoices).
 */
(() => {
const esc = App.esc;
const css = document.createElement('style');
css.textContent = `
.fn-bk{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:16px}
.fn-b{display:flex;flex-direction:column;gap:6px;text-align:left;padding:16px 18px;border-radius:var(--r);background:var(--card);box-shadow:var(--shadow);border:1.5px solid transparent;transition:transform .18s var(--ease),box-shadow .18s,border-color .18s}
.fn-b:hover{transform:translateY(-2px);box-shadow:var(--shadow-2)}
.fn-b.on{border-color:var(--brand);box-shadow:0 0 0 3px var(--brand-t),var(--shadow)}
.fn-b small{font-size:12px;color:var(--ink-3);font-weight:500}
.fn-b b{font-size:24px;font-weight:700;letter-spacing:-.02em}
.fn-b em{font-style:normal;font-size:12px;color:var(--ink-2)}
.fn-b .fn-bl{display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:600;color:var(--ink-2)}
.fn-b .fn-bl i{width:10px;height:10px;border-radius:3px;background:var(--bc)}
.fn-mx{width:100%;border-collapse:separate;border-spacing:4px;font-size:13px}
.fn-mx th{font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--ink-3);text-align:right;padding:4px 8px}
.fn-mx th:first-child{text-align:left}
.fn-mx td{padding:0}
.fn-mx td:first-child{padding:6px 8px 6px 0;white-space:nowrap}
.fn-c{display:block;width:100%;text-align:right;padding:9px 10px;border-radius:9px;background:color-mix(in srgb,var(--seq) calc(var(--a)*100%),var(--sunk));font-weight:600;font-variant-numeric:tabular-nums}
.fn-c.dark{color:#fff}.fn-c:hover{outline:2px solid var(--ink);outline-offset:1px}
.fn-c.on{outline:2.5px solid var(--saffron);outline-offset:1px}
.fn-c small{display:block;font-size:10.5px;font-weight:500;opacity:.8}
.fn-tot{font-weight:700;text-align:right;padding:9px 10px!important}
.fn-diff{font-weight:700;color:var(--red-ink)}
.fn-rmk{font-size:12px;color:var(--ink-2);max-width:300px;line-height:1.45}
.fn-rmk b{display:block;color:var(--ink);font-weight:600}
@media (max-width:1100px){.fn-bk{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;
document.head.appendChild(css);

/* data hygiene (module-local): an invoice cannot be paid after the demo date — treat such rows as still outstanding */
DB.invoices.forEach(i => { if (i.paidOn && i.paidOn > DB.TODAY) { i.status = 'Outstanding'; i.paidOn = null; } });
const sc_ = () => App.scope();
const stChip = i => i.status === 'Outstanding' ? (i.due < DB.TODAY ? UI.chip('Overdue', 'bad') : UI.chip('Outstanding', 'warn')) : UI.chip(i.status);
const feeHidden = () => sc_().mode('fee') === 'hide';
const M = v => App.fvh('fee', UI.money(v), App.inr(v));
const MC = v => feeHidden() ? UI.restricted() : sc_().mode('fee') === 'mask' ? `<span class="masked">${App.mask(App.inr(v))}</span>` : App.compactINR(v);
const sum = rows => rows.reduce((s, i) => s + i.amount, 0);
const ent = id => (DB.entity(id) || {});
const feed = () => { const f = DB.feeds.find(x => x.id === 'F-13'); return f ? UI.sys(`Invoice connector (System #4) read ${App.num(f.recv)} invoice records from Board portals and the ${esc(f.source)} · ${esc(f.method)} · ${f.status.toLowerCase()}${f.rej ? ` · ${f.rej} rejected to the data steward` : ''} — feeds this dashboard and the reconciliation view`, f.last) : ''; };
const inP = (d, p) => d && d >= Dash.pStart(p) && d <= DB.TODAY;
const pLabel = p => (Dash.PERIODS.find(x => x[0] === p) || [, ''])[1];
const INV_COLS = [{ k: 'no', l: 'Invoice no.' }, { k: 'date', l: 'Date' }, { k: 'due', l: 'Due' }, { k: 'kind', l: 'Type' }, { k: 'board', l: 'Board' }, { k: 'scheme', l: 'Scheme' },
  { l: 'Entity', g: 'entity', v: i => ent(i.entity).name }, { k: 'entity', l: 'Entity ID' }, { k: 'app', l: 'Application' }, { k: 'amount', l: 'Amount (INR)', g: 'fee' }, { k: 'status', l: 'Status' }, { k: 'paidOn', l: 'Paid on' }];
const invTable = (rows, { age = false, limit = 60, more = '' } = {}) => UI.table({ empty: 'No invoices', rows, cls: 'dense', rowAct: i => ({ act: 'fn.inv', data: { no: i.no } }), cols: [
  { l: 'Invoice', r: i => `<b class="mono">${esc(i.no)}</b><small>${esc(i.kind)}</small>` },
  { l: 'Date', cls: 'nw', r: i => App.fd(i.date) },
  age ? { l: 'Age', al: 'r', cls: 'nw', r: i => `<b>${DB.days(i.date)}</b>&nbsp;d` } : { l: 'Board', r: i => UI.board(i.board, { sm: true }) },
  { l: 'Entity', r: i => App.cmRec('entity', i.entity, App.fv('entity', ent(i.entity).name)) },
  { l: 'Application', r: i => App.cmRec('app', i.app) },
  { l: 'Amount', al: 'r', r: i => `<b>${M(i.amount)}</b>` },
  { l: 'Status', r: i => stChip(i) + (i.paidOn ? `<small>Paid ${App.fd(i.paidOn)}</small>` : `<small>Due ${App.fd(i.due)}</small>`) }] })
  ;

/* =====================================================================
   #1 Fee Collection Overview
   ===================================================================== */
App.page('fn', 'fees', {
  title: 'Fee Collection', ref: '#1',
  render() {
    const sc = sc_(), px = 'fn.f', f = Dash.F(px), d = Dash.apply(sc, f);
    const raised = d.invoices.filter(i => inP(i.date, f.period)), paid = d.invoices.filter(i => i.status === 'Paid' && inP(i.paidOn, f.period));
    const out = raised.filter(i => i.status === 'Outstanding'), overdue = out.filter(i => i.due < DB.TODAY), rPaid = raised.filter(i => i.status === 'Paid');
    const months = DB.months(12), byM = {}; d.invoices.forEach(i => { if (i.status === 'Paid' && i.paidOn) { const m = DB.month(i.paidOn); byM[m] = (byM[m] || 0) + i.amount; } });
    const boards = sc.boards.filter(b => !f.board || b === f.board).map(b => { const r = raised.filter(i => i.board === b), p = paid.filter(i => i.board === b), o = r.filter(i => i.status === 'Outstanding');
      return { b, n: r.length, amt: sum(r), col: sum(p), out: sum(o), on: o.length, rate: sum(r) ? sum(r.filter(i => i.status === 'Paid')) / sum(r) * 100 : 0 }; }).filter(x => x.n || x.col);
    const sel = f.board || App.get('fn.sel', '');
    const schemes = {}; paid.forEach(i => { schemes[i.scheme] = (schemes[i.scheme] || 0) + i.amount; });
    const sch = Object.entries(schemes).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const selRows = sel ? raised.filter(i => i.board === sel).sort((a, b) => a.date < b.date ? 1 : -1) : [];
    const lim = +App.get('fn.selN', 40);
    return `${UI.ph({ title: 'Fee Collection Overview', sub: `Fee collected across QCI by Board, scheme and period · ${esc(pLabel(f.period))}`, actions: UI.btn('Export', { kind: 'ghost', icon: 'download', act: 'fn.expFees' }) })}
      ${Dash.filterBar(px, ['board', 'scheme', 'period'])}
      <div class="stack">
      ${feed()}
      <div class="kpis k4" style="margin-bottom:0">
        ${UI.kpi({ label: 'Fee collected', value: MC(sum(paid)), icon: 'rupee', tone: 'ok', sub: `${App.num(paid.length)} payments received in the period` })}
        ${UI.kpi({ label: 'Invoices raised', value: App.num(raised.length), icon: 'receipt', tone: 'info', sub: feeHidden() ? 'Amounts restricted' : `${App.compactINR(sum(raised))} invoiced` })}
        ${UI.kpi({ label: 'Invoices paid', value: App.num(rPaid.length), icon: 'checkc', tone: 'ok', sub: raised.length ? `${App.pct(rPaid.length / raised.length * 100)} of invoices raised in the period` : '—' })}
        ${UI.kpi({ label: 'Outstanding', value: MC(sum(out)), icon: 'clock', tone: overdue.length ? 'warn' : 'info', sub: `${App.num(out.length)} invoices · ${App.num(overdue.length)} past due date`, go: '#/fn/ageing' })}
      </div>
      <div class="grid g-21">
        ${UI.card({ title: 'Fee collected by month', icon: 'chart', sub: 'Payments received · last 12 months' + (f.board ? ' · ' + f.board : ''), body: feeHidden() ? `<div class="w-restricted">${UI.restricted()}</div>` : Chart.bars({ data: months.map(m => ({ l: DB.mLabel(m), v: byM[m] || 0, tip: DB.mLabel(m) + '\n' + App.inr(byM[m] || 0) })), h: 250, label: 'Fee collected by month', yfmt: App.compact, hl: 11 }) })}
        ${UI.card({ title: 'Collected by scheme', icon: 'layers', sub: 'Top schemes in the period', body: feeHidden() ? `<div class="w-restricted">${UI.restricted()}</div>` : sch.length ? Chart.hbars({ data: sch.map(([s, v]) => ({ l: DB.scheme(s).board + ' · ' + DB.scheme(s).name, v, color: DB.BOARD_COLORS[DB.scheme(s).board], tip: DB.scheme(s).name + '\n' + App.inr(v) })), fmt: App.compactINR }) : UI.empty('chart', 'No payments in the period', '') })}
      </div>
      ${UI.card({ title: 'By Board', icon: 'building', sub: 'Select a Board to see its invoice list', flush: true, body: UI.table({ rows: boards, rowAct: x => ({ act: 'fn.selBoard', data: { b: x.b } }), rowCls: x => x.b === sel ? 'row-frozen' : '', cols: [
          { l: 'Board', r: x => UI.board(x.b) + `<small>${esc(DB.board(x.b).full.split(' · ')[0])}</small>` },
          { l: 'Invoices raised', al: 'r', r: x => App.num(x.n) },
          { l: 'Amount invoiced', al: 'r', r: x => M(x.amt) },
          { l: 'Fee collected', al: 'r', r: x => `<b>${M(x.col)}</b>` },
          { l: 'Outstanding', al: 'r', r: x => M(x.out) + `<small>${App.num(x.on)} invoices</small>` },
          { l: 'Collection rate', r: x => `<div class="row" style="gap:8px">${UI.prog(x.rate, x.rate >= 85 ? 'ok' : x.rate >= 70 ? 'warn' : 'bad')}<b style="font-size:12.5px">${App.pct(x.rate)}</b></div>` },
          { l: '', al: 'r', r: x => UI.i(x.b === sel ? 'cd' : 'cr') }] }) })}
      ${sel ? UI.card({ title: `${sel} invoices · ${esc(pLabel(f.period))}`, icon: 'receipt', sub: `${App.num(selRows.length)} invoices raised · ${feeHidden() ? '' : App.inr(sum(selRows)) + ' · '}from the ${esc(DB.board(sel).portal.split(' · ')[0])} and the QCI accounting system`,
          actions: `${UI.lock('Read-only · source systems')}${UI.btn('Export', { kind: 'ghost', sm: true, icon: 'download', act: 'fn.expSel' })}${f.board ? '' : UI.btn('', { kind: 'subtle', sm: true, icon: 'x', act: 'fn.selBoard', data: { b: '' }, tip: 'Close' })}`, flush: true,
          body: invTable(selRows) }) : ''}
      </div>`;
  }
});
App.act('fn.selBoard', el => { const b = el.dataset.b; App.ui['fn.sel'] = App.get('fn.sel') === b ? '' : b; App.ui['fn.selN'] = 40; App.render(); if (App.ui['fn.sel']) setTimeout(() => { const c = document.querySelectorAll('#page .card'); const last = c[c.length - 1]; if (last) last.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60); });
App.act('fn.more', el => { App.ui[el.dataset.k] = +el.dataset.n; App.render(); });
App.act('fn.expFees', () => { const sc = sc_(), f = Dash.F('fn.f'); const rows = Dash.apply(sc, f).invoices.filter(i => inP(i.date, f.period)); App.download('Fee_collection_' + f.period, rows, INV_COLS, { what: 'Fee collection invoices' }); });
App.act('fn.expSel', () => { const sc = sc_(), f = Dash.F('fn.f'), b = f.board || App.get('fn.sel'); const rows = Dash.apply(sc, f).invoices.filter(i => i.board === b && inP(i.date, f.period)); App.download(b + '_invoices', rows, INV_COLS, { what: b + ' invoice list' }); });

/* =====================================================================
   #2 Receivables Ageing
   ===================================================================== */
const BK = Viz.BUCKETS;
const bucketOf = i => (BK.find(b => DB.days(i.date) >= b[1] && DB.days(i.date) <= b[2]) || BK[3])[0];
App.page('fn', 'ageing', {
  title: 'Receivables Ageing', ref: '#2',
  render() {
    const sc = sc_(), fb = App.get('fn.ag.board', ''), selB = App.get('fn.ag.b', '>90'), selBoard = App.get('fn.ag.sb', '');
    const out = sc.invoices.filter(i => i.status === 'Outstanding' && (!fb || i.board === fb));
    const tot = sum(out), byB = Object.fromEntries(BK.map(b => [b[0], out.filter(i => bucketOf(i) === b[0])]));
    const boards = sc.boards.filter(b => out.some(i => i.board === b));
    const cellMax = Math.max(1, ...boards.flatMap(b => BK.map(k => sum(byB[k[0]].filter(i => i.board === b)))));
    const ents = {}; out.forEach(i => { const e = ents[i.entity] = ents[i.entity] || { id: i.entity, n: 0, amt: 0, old: 0, boards: new Set() }; e.n++; e.amt += i.amount; e.old = Math.max(e.old, DB.days(i.date)); e.boards.add(i.board); });
    const topE = Object.values(ents).sort((a, b) => b.amt - a.amt).slice(0, 8);
    const list = byB[selB].filter(i => !selBoard || i.board === selBoard).sort((a, b) => a.date > b.date ? 1 : -1);
    const lim = +App.get('fn.agN', 40);
    return `${UI.ph({ title: 'Receivables Ageing', sub: 'Outstanding invoice amounts by age (days since the invoice date), Board and entity. Select a bucket or a cell to list its invoices.', actions: UI.select('fn.ag.board', [['', 'All Boards']].concat(sc.boards.map(b => [b, b]))) })}
      <div class="stack">
      ${feed()}
      <div class="fn-bk" style="margin-bottom:0">${BK.map(([k], ix) => { const r = byB[k], a = sum(r); return `<button class="fn-b ${selB === k && !selBoard ? 'on' : ''}" data-act="fn.bucket" data-b="${k}">
        <span class="fn-bl"><i style="--bc:${['#9DB7E0', '#5E8BD0', '#2F64B8', '#173E80'][ix]}"></i>${k} days</span><b>${MC(a)}</b><em>${App.num(r.length)} invoices · ${tot ? App.pct(a / tot * 100) : '0%'} of outstanding</em>${UI.prog(tot ? a / tot * 100 : 0, ix === 3 ? 'bad' : ix === 2 ? 'warn' : 'info')}</button>`; }).join('')}</div>
      <div class="grid g-32">
        ${UI.card({ title: 'By Board and age', icon: 'grid', sub: `Outstanding amount · ${App.num(out.length)} invoices · ${MC(tot)} in total`, body: `<div class="tbl-wrap"><table class="fn-mx"><thead><tr><th>Board</th>${BK.map(b => `<th>${b[0]} d</th>`).join('')}<th>Total</th></tr></thead><tbody>
          ${boards.map(b => `<tr><td>${UI.board(b)}</td>${BK.map(([k]) => { const r = byB[k].filter(i => i.board === b), a = sum(r), al = a / cellMax;
            return `<td><button class="fn-c ${al > .55 ? 'dark' : ''} ${selB === k && selBoard === b ? 'on' : ''}" style="--a:${a ? .06 + al * .85 : 0}" data-act="fn.cell" data-b="${k}" data-board="${b}" data-tip="${esc(b)} · ${k} days\n${App.num(r.length)} invoices${feeHidden() ? '' : '\n' + App.inr(a)}">${feeHidden() ? App.num(r.length) : App.compactINR(a)}<small>${App.num(r.length)} inv.</small></button></td>`; }).join('')}
            <td class="fn-tot">${MC(sum(out.filter(i => i.board === b)))}</td></tr>`).join('')}</tbody></table></div>` })}
        ${UI.card({ title: 'Entities with the largest dues', icon: 'building', flush: true, body: UI.table({ rows: topE, cls: 'dense', cols: [
            { l: 'Entity', r: e => App.cmRec('entity', e.id, App.fv('entity', ent(e.id).name)) + `<small>${[...e.boards].join(', ')} · ${App.num(e.n)} invoice${e.n > 1 ? 's' : ''}</small>` },
            { l: 'Oldest', al: 'r', r: e => `${e.old} d` },
            { l: 'Outstanding', al: 'r', r: e => `<b>${M(e.amt)}</b>` }] }) })}
      </div>
      ${UI.card({ title: `${selB} days${selBoard ? ' · ' + selBoard : ''} · ${App.num(list.length)} invoices`, icon: 'receipt', sub: 'Outstanding invoices with the linked entity and application', flush: true,
        actions: `${selBoard ? UI.btn('All Boards', { kind: 'subtle', sm: true, icon: 'x', act: 'fn.bucket', data: { b: selB } }) : ''}${UI.btn('Export', { kind: 'ghost', sm: true, icon: 'download', act: 'fn.expAge' })}`,
        body: invTable(list, { age: true }) })}
      </div>`;
  }
});
App.act('fn.bucket', el => { App.ui['fn.ag.b'] = el.dataset.b; App.ui['fn.ag.sb'] = ''; App.ui['fn.agN'] = 40; App.render(); });
App.act('fn.cell', el => { App.ui['fn.ag.b'] = el.dataset.b; App.ui['fn.ag.sb'] = el.dataset.board; App.ui['fn.agN'] = 40; App.render(); });
App.act('fn.expAge', () => { const sc = sc_(), b = App.get('fn.ag.b', '>90'), sb = App.get('fn.ag.sb', ''), fb = App.get('fn.ag.board', '');
  const rows = sc.invoices.filter(i => i.status === 'Outstanding' && bucketOf(i) === b && (!sb || i.board === sb) && (!fb || i.board === fb));
  App.download('Receivables_ageing_' + b.replace('>', 'over'), rows, INV_COLS.concat([{ l: 'Age (days)', v: i => DB.days(i.date) }]), { what: 'Receivables ageing ' + b + ' days' }); });

/* =====================================================================
   #3 Invoice View (read-only)
   ===================================================================== */
App.page('fn', 'invoices', {
  title: 'Invoices', ref: '#3',
  render() {
    const sc = sc_(), q = (App.get('fn.inv.q', '') || '').trim().toLowerCase(), st = App.get('fn.inv.st', 'all'), b = App.get('fn.inv.b', ''), p = App.get('fn.inv.p', '12m');
    const nameOk = sc.mode('entity') === 'show';
    const rows = sc.invoices.filter(i => (!b || i.board === b) && inP(i.date, p) && (st === 'all' || (st === 'Overdue' ? i.status === 'Outstanding' && i.due < DB.TODAY : i.status === st))
      && (!q || i.no.toLowerCase().includes(q) || i.app.toLowerCase().includes(q) || i.entity.toLowerCase().includes(q) || (nameOk && ent(i.entity).name.toLowerCase().includes(q)))).sort((a, c) => a.date < c.date ? 1 : -1);
    const lim = +App.get('fn.invN', 50);
    const c = s => sc.invoices.filter(i => (!b || i.board === b) && inP(i.date, p) && (s === 'Overdue' ? i.status === 'Outstanding' && i.due < DB.TODAY : i.status === s)).length;
    return `${UI.ph({ title: 'Invoices', sub: 'Search and view invoices from the Board portals and the QCI accounting system. Invoices are read-only in DQI.', actions: UI.lock('From Board portals & QCI accounting system · read-only') })}
      <div class="stack">
      ${feed()}
      ${UI.toolbar(`${UI.search('fn.inv.q', 'Invoice no., application ID, entity name or ID')}${UI.select('fn.inv.b', [['', 'All Boards']].concat(sc.boards.map(x => [x, x])))}${UI.select('fn.inv.p', Dash.PERIODS, { def: '12m' })}`,
        `${UI.seg('fn.inv.st', [['all', 'All'], ['Paid', 'Paid', c('Paid')], ['Outstanding', 'Outstanding', c('Outstanding')], ['Overdue', 'Overdue', c('Overdue')]], 'all')}${UI.btn('Export', { kind: 'ghost', icon: 'download', act: 'fn.expInv' })}`)}
      ${UI.card({ title: `${App.num(rows.length)} invoices`, sub: feeHidden() ? '' : `${App.inr(sum(rows))} in total · select an invoice to view it`, flush: true, body: invTable(rows) })}
      </div>`;
  }
});
App.act('fn.expInv', () => { const sc = sc_(), b = App.get('fn.inv.b', ''), p = App.get('fn.inv.p', '12m'); App.download('Invoices_' + (b || 'all'), sc.invoices.filter(i => (!b || i.board === b) && inP(i.date, p)), INV_COLS, { what: 'Invoice list' }); });
App.act('fn.inv', el => {
  const sc = sc_(), i = sc.invoices.find(x => x.no === el.dataset.no); if (!i) return;
  const e = ent(i.entity), a = DB.app(i.app) || {}, rc = recon().find(r => r.inv === i.no);
  App.drawer({ title: esc(i.no), sub: `${esc(i.kind)} · ${esc(DB.board(i.board).id)} · read-only`, width: 580, body: `<div class="stack">
    <div class="row" style="flex-wrap:wrap">${stChip(i)}${UI.lock(`From ${DB.board(i.board).portal.split(' · ')[0]} & QCI accounting system · read-only`)}</div>
    ${UI.card({ title: 'Invoice', body: UI.kv([['Invoice number', UI.mono(i.no)], ['Type', esc(i.kind)], ['Invoice date', App.fd(i.date)], ['Due date', App.fd(i.due)], ['Amount', `<b>${M(i.amount)}</b>`], ['Status', esc(i.status)], ['Paid on', i.paidOn ? App.fd(i.paidOn) : '—'], ['Days outstanding', i.status === 'Outstanding' ? DB.days(i.date) + ' days' : '—']]) })}
    ${UI.card({ title: 'Linked records', body: UI.kv([['Board', UI.board(i.board)], ['Scheme', esc((DB.scheme(i.scheme) || {}).name)], ['Entity', App.cmRec('entity', i.entity, App.fv('entity', e.name))], ['Unique Entity ID', UI.mono(i.entity)],
      ['Application', App.cmRec('app', i.app)], ['Application status', App.fvh('status', UI.chip(a.status || '—'), a.status)], ['State', esc((DB.state(i.state) || {}).name)], ['GSTIN', App.fv('ids', e.gstin)]]) })}
    ${rc ? UI.callout(rc.status === 'Matched' ? 'ok' : rc.explained ? 'neutral' : 'warn', `Reconciliation: ${rc.status}${rc.explained ? ' · explained' : ''}`, rc.status === 'Matched' ? 'Same amount in the Board portal and the QCI accounting system.' : rc.note) : ''}
    <p class="hint">Corrections are made in the Board portal or the QCI accounting system; DQI does not post entries (A-23).</p></div>` });
  App.audit({ module: 'Finance', action: 'Viewed invoice', ref: i.no });
});

/* =====================================================================
   #4 Reconciliation View (A-23)
   ===================================================================== */
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h >>> 0; };
function recon() {
  if (DB.recon) return DB.recon;
  const items = []; let k = 0;
  const base = DB.invoices.filter(i => i.date >= '2026-04-01' && i.date <= DB.TODAY);
  base.forEach(i => {
    const h = hash(i.no) % 1000, it = { id: 'RC-' + String(5000 + (++k)), inv: i.no, acc: 'JV/26/' + String(10000 + hash(i.no + 'a') % 89999), board: i.board, scheme: i.scheme, entity: i.entity, app: i.app, state: i.state, date: i.date, portal: i.amount, accAmt: i.amount, status: 'Matched', explained: null, note: '' };
    if (h < 6) { it.status = 'Missing in accounting'; it.accAmt = null; it.acc = null; it.note = 'Invoice raised on the Board portal but no matching entry in the QCI accounting system.'; }
    else if (h < 13) { it.status = 'Amount mismatch'; it.accAmt = h % 2 ? Math.round(i.amount / 1.18 / 100) * 100 : i.amount - (h % 3 + 1) * 500; it.note = h % 2 ? 'Accounting entry is net of 18% GST; Board portal invoice is gross.' : 'Amounts differ between the Board portal and the accounting entry.'; }
    else if (h < 18) { items.push({ id: 'RC-' + String(5000 + (++k)), inv: null, acc: 'JV/26/' + String(10000 + hash(i.no + 'b') % 89999), board: i.board, scheme: i.scheme, entity: i.entity, app: i.app, state: i.state, date: DB.add(i.date, 3), portal: null, accAmt: Math.round(i.amount * .4 / 100) * 100, status: 'Missing in Board portal', explained: null, note: 'Receipt booked in the accounting system with no invoice on the Board portal.' }); }
    items.push(it);
  });
  /* one difference already explained by Finance last week */
  const ex = items.find(x => x.status === 'Amount mismatch');
  if (ex) ex.explained = { by: 'Pooja Bansal', t: '2026-11-24T16:40', remark: 'GST shown net in the accounting system; Board portal invoice is gross. No correction needed.' };
  DB.recon = items; return items;
}
const DIFF = ['Missing in accounting', 'Missing in Board portal', 'Amount mismatch'];
App.page('fn', 'recon', {
  title: 'Reconciliation', ref: '#4',
  render() {
    const sc = sc_(), appSet = new Set(sc.apps.map(a => a.id)), all = recon().filter(r => appSet.has(r.app));
    const fb = App.get('fn.rc.b', ''), tab = App.get('fn.rc.t', 'diff');
    const rows0 = all.filter(r => !fb || r.board === fb);
    const cnt = s => rows0.filter(r => r.status === s).length;
    const diffs = rows0.filter(r => DIFF.includes(r.status)), open = diffs.filter(r => !r.explained);
    const rows = (tab === 'diff' ? open : tab === 'explained' ? diffs.filter(r => r.explained) : tab === 'Matched' ? rows0.filter(r => r.status === 'Matched') : rows0.filter(r => r.status === tab && !r.explained)).sort((a, b) => a.date < b.date ? 1 : -1);
    const lim = +App.get('fn.rcN', 50);
    const f13 = DB.feeds.find(x => x.id === 'F-13');
    return `${UI.ph({ title: 'Reconciliation View', sub: 'Invoices on the Board portals compared with the QCI accounting system, FY 2026-27. Review each difference and mark it explained; corrections are made in the source systems.', actions: `${UI.select('fn.rc.b', [['', 'All Boards']].concat(sc.boards.map(b => [b, b])))}${UI.btn('Export', { kind: 'ghost', icon: 'download', act: 'fn.expRc' })}` })}
      <div class="stack">
      ${feed()}
      ${UI.sys(`Reconciliation ran after the accounting file arrived: ${App.num(rows0.length)} records compared on invoice number, Board, application and amount — ${App.num(diffs.length)} differences flagged`, f13 ? f13.last : DB.asOf())}
      <div class="kpis k4" style="margin-bottom:0">
        ${UI.kpi({ label: 'Matched', value: App.num(cnt('Matched')), icon: 'checkc', tone: 'ok', sub: rows0.length ? App.pct(cnt('Matched') / rows0.length * 100, 1) + ' of records' : '' })}
        ${UI.kpi({ label: 'Missing in accounting', value: App.num(cnt('Missing in accounting')), icon: 'alert', tone: 'bad', sub: 'Invoice on Board portal only' })}
        ${UI.kpi({ label: 'Missing in Board portal', value: App.num(cnt('Missing in Board portal')), icon: 'alert', tone: 'bad', sub: 'Accounting entry only' })}
        ${UI.kpi({ label: 'Amount mismatch', value: App.num(cnt('Amount mismatch')), icon: 'scale', tone: 'warn', sub: `${App.num(diffs.filter(r => r.explained).length)} of ${App.num(diffs.length)} differences explained` })}
      </div>
      ${UI.callout('info', 'DQI flags differences; it does not post entries (A-23)', 'Corrections are made in the Board portal or the QCI accounting system. Once corrected there, the item matches on the next run.')}
      ${UI.card({ flush: true, title: 'Items', icon: 'coins',
        body: `<div style="padding:4px 20px 12px">${UI.seg('fn.rc.t', [['diff', 'To review', open.length], ['Missing in accounting', 'Missing in accounting', open.filter(r => r.status === 'Missing in accounting').length], ['Missing in Board portal', 'Missing in Board portal', open.filter(r => r.status === 'Missing in Board portal').length], ['Amount mismatch', 'Amount mismatch', open.filter(r => r.status === 'Amount mismatch').length], ['explained', 'Explained', diffs.filter(r => r.explained).length], ['Matched', 'Matched', cnt('Matched')]], 'diff')}</div>`
        + UI.table({ empty: tab === 'diff' ? 'All differences have been explained' : 'Nothing here', rows: rows, cls: 'dense', rowCls: r => r.explained || r.status === 'Matched' ? '' : r.status === 'Amount mismatch' ? 'row-warn' : 'row-bad', cols: [
          { l: 'Invoice / entry', r: r => (r.inv ? `<b class="mono">${esc(r.inv)}</b>` : '<span class="faint">no portal invoice</span>') + `<small>${r.acc ? `<span class="mono">${esc(r.acc)}</span>` : 'not in accounting'}</small><small>${App.fd(r.date)}</small>` },
          { l: 'Board', r: r => UI.board(r.board, { sm: true }) },
          { l: 'Entity / application', r: r => App.cmRec('entity', r.entity, App.fv('entity', ent(r.entity).name)) + `<small>${App.cmRec('app', r.app)}</small>` },
          { l: 'Portal', al: 'r', cls: 'nw', r: r => r.portal == null ? '—' : M(r.portal) },
          { l: 'Accounting', al: 'r', cls: 'nw', r: r => r.accAmt == null ? '—' : M(r.accAmt) },
          { l: 'Difference', al: 'r', cls: 'nw', r: r => { const d = (r.portal || 0) - (r.accAmt || 0); return d ? `<span class="fn-diff">${M(d)}</span>` : '<span class="faint">0</span>'; } },
          { l: 'Status & remark', r: r => `<div class="row" style="gap:6px;flex-wrap:wrap">${UI.chip(r.status)}${r.explained ? UI.chip('Explained') : ''}</div>` + (r.explained ? `<div class="fn-rmk mt-8"><b>${esc(r.explained.remark)}</b>${esc(r.explained.by)} · ${App.fdt(r.explained.t)}</div>` : r.status === 'Matched' ? '' : `<div class="fn-rmk mt-8">${esc(r.note)}</div>`) + (r.status !== 'Matched' && !r.explained ? `<div class="mt-8">${UI.btn('Mark explained', { kind: 'soft', sm: true, icon: 'check', act: 'fn.explain', data: { id: r.id } })}</div>` : '') }] }) })}
      </div>`;
  }
});
App.act('fn.explain', el => {
  const r = recon().find(x => x.id === el.dataset.id); if (!r) return;
  delete App.ui['fn.rc.rmk'];
  App.modal({ title: 'Mark as explained', sub: `${esc(r.status)} · ${esc(r.inv || r.acc)}`, size: 'sm', body: `<div class="stack-14">
      ${UI.kv([['Board', UI.board(r.board)], ['Application', UI.mono(r.app)], ['Portal amount', r.portal == null ? '—' : M(r.portal)], ['Accounting amount', r.accAmt == null ? '—' : M(r.accAmt)]])}
      ${UI.field({ l: 'Remark', k: 'fn.rc.rmk', type: 'textarea', rows: 3, req: true, ph: 'Why the difference is acceptable, or where it is being corrected', hint: 'Saved with your name and time; the item is not changed in any source system.' })}</div>`,
    foot: UI.btn('Cancel', { kind: 'ghost', attrs: 'data-close="modal"' }) + UI.btn('Mark explained', { kind: 'primary', icon: 'check', act: 'fn.explainOk', data: { id: r.id } }) });
});
App.act('fn.explainOk', el => {
  const r = recon().find(x => x.id === el.dataset.id), rm = (App.get('fn.rc.rmk', '') || '').trim(); if (!r) return;
  if (rm.length < 5) { App.toast('Please add a remark', 'warn', 'A remark is required to mark an item explained'); return; }
  r.explained = { by: App.user().name, t: App.nowISO(), remark: rm };
  App.audit({ module: 'Finance', action: 'Marked reconciliation item explained', ref: r.inv || r.acc, old: r.status, new: 'Explained: ' + rm });
  App.closeModal(); App.toast('Marked as explained', 'ok', 'Recorded with your remark in the audit log'); App.render();
});
App.act('fn.expRc', () => { const sc = sc_(), appSet = new Set(sc.apps.map(a => a.id)), fb = App.get('fn.rc.b', '');
  App.download('Reconciliation_FY2026-27', recon().filter(r => appSet.has(r.app) && (!fb || r.board === fb) && r.status !== 'Matched'), [{ k: 'inv', l: 'Board portal invoice' }, { k: 'acc', l: 'Accounting entry' }, { k: 'board', l: 'Board' }, { k: 'app', l: 'Application' }, { k: 'entity', l: 'Entity ID' },
    { k: 'portal', l: 'Portal amount', g: 'fee' }, { k: 'accAmt', l: 'Accounting amount', g: 'fee' }, { k: 'status', l: 'Status' }, { l: 'Explained', v: r => r.explained ? 'Yes' : 'No' }, { l: 'Remark', v: r => r.explained ? r.explained.remark : '' }], { what: 'Reconciliation differences' }); });
App.badge('fn', 'recon', () => { const sc = App.scope(); if (!sc || App.state.role !== 'fn') return 0; const appSet = new Set(sc.apps.map(a => a.id)); return recon().filter(r => appSet.has(r.app) && DIFF.includes(r.status) && !r.explained).length; });
})();
