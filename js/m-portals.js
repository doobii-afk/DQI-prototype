/* QCI DQI prototype: Public Web Portal (sheet "8. Public - Web Portal", role pub, no login) and
 * API Consumer Developer Portal (sheet "9. API Consumer - Dev Portal", role api, Sandeep Nair · DPIIT · account API-DPIIT).
 * All rows are Go-Live. Also shows System #16 API Gateway (key validation, throttling, purpose logging) and
 * System #19 Open Data Publisher (aggregation, small-count suppression, publication after QCI approval).
 *   pub/home · pub/verify[/<certNo, URL-encoded>] · pub/opendata
 *   api/docs · api/sandbox · api/usage · api/events
 * Public aggregates use DB.scope(DB.user('u-ld')) for counting ONLY — never personal or fee data; counts below 5 show "<5" (A-17).
 * API responses are built from DB.scope(DB.apiUser(acc)) and drop hidden fields / mask masked ones (System #13, A-05).
 */
(() => {
const esc = App.esc, enc = encodeURIComponent;
const css = document.createElement('style');
css.textContent = `
/* ---------- public portal (sizes follow var(--fs); colours only from tokens so .pub.hc works) ---------- */
.pub-page .ph h1{font-size:calc(26px * var(--fs,1))}
.pub-page .ph-l > p{font-size:calc(14px * var(--fs,1));max-width:820px}
.pub-page .card-h h2{font-size:calc(12.5px * var(--fs,1));color:var(--ink-2)}
.pub-page .card-h p,.pub-page .hint,.pub-page .kv dt{font-size:calc(12.5px * var(--fs,1))}
.pub-page .kv dd{font-size:calc(14.5px * var(--fs,1))}
.pub-page .tbl{font-size:calc(13.5px * var(--fs,1))}.pub-page .tbl th{font-size:calc(11.5px * var(--fs,1));background:var(--card);color:var(--ink-2)}
.pub-page .tbl tbody tr:hover{background:var(--sunk)}
.pub-page .btn{font-size:calc(14px * var(--fs,1));height:calc(42px * var(--fs,1))}
.pub-page .inp input{font-size:calc(15px * var(--fs,1));height:calc(48px * var(--fs,1))}
.pub-page .callout b{font-size:calc(14px * var(--fs,1))}.pub-page .callout p{font-size:calc(13px * var(--fs,1))}
.pub-page .sel-wrap select{font-size:calc(13.5px * var(--fs,1));height:calc(40px * var(--fs,1));color:var(--ink);background:var(--card);border-color:var(--line)}
.pub-page a:focus-visible,.pub-page button:focus-visible,.pub-page [tabindex]:focus-visible{outline:3px solid var(--saffron);outline-offset:2px}
.pub-hero{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;padding:26px 28px;border-radius:var(--r);background:var(--card);border:1px solid var(--line);border-left:6px solid var(--saffron);margin-bottom:18px}
.pub-hero h1{font-size:calc(28px * var(--fs,1));line-height:1.2;letter-spacing:-.02em;color:var(--ink)}
.pub-hero p{font-size:calc(14.5px * var(--fs,1));color:var(--ink-2);margin-top:6px;max-width:720px}
.pub-hero .pub-asof{font-size:calc(12.5px * var(--fs,1));color:var(--ink-2);text-align:right;white-space:nowrap}
.pub-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:18px}
.pub-stat{padding:18px 20px;border-radius:var(--r);background:var(--card);border:1px solid var(--line)}
.pub-stat span{display:block;font-size:calc(13px * var(--fs,1));color:var(--ink-2);font-weight:500}
.pub-stat b{display:block;font-size:calc(30px * var(--fs,1));font-weight:700;letter-spacing:-.02em;color:var(--ink);margin-top:4px;line-height:1.15}
.pub-stat small{display:block;font-size:calc(12px * var(--fs,1));color:var(--ink-2);margin-top:4px}
.pub-bars{display:flex;flex-direction:column;gap:10px}
.pub-bar{display:grid;grid-template-columns:minmax(120px,1.1fr) minmax(60px,1.4fr) auto;gap:12px;align-items:center;font-size:calc(13.5px * var(--fs,1))}
.pub-bar > span{color:var(--ink);font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pub-bar > i{display:block;height:12px;border-radius:0 6px 6px 0;background:var(--sunk);position:relative}
.pub-bar > i > em{position:absolute;inset:0 auto 0 0;border-radius:0 6px 6px 0;background:var(--bc,var(--brand))}
.pub-bar > b{font-weight:700;color:var(--ink);text-align:right;min-width:52px}
.pub-mapw{border-radius:14px;background:var(--sunk);padding:8px}
.pub-map svg{width:100%;height:auto;display:block}
.pub-map .pt rect{stroke:var(--card);stroke-width:2}
.pub-map .pt{cursor:pointer}.pub-map .pt:hover rect,.pub-map .pt.sel rect,.pub-map .pt:focus rect{stroke:var(--ink);stroke-width:3}
.pub-map .pt:focus{outline:none}
.pub-map .pa{font-size:13px;font-weight:700;fill:var(--ink)}.pub-map .pv{font-size:11.5px;font-weight:600;fill:var(--ink-2)}
.pub-map .inv .pa,.pub-map .inv .pv{fill:var(--card)}
.pub-lg{display:flex;align-items:center;gap:8px;font-size:calc(12px * var(--fs,1));color:var(--ink-2);margin-top:8px;flex-wrap:wrap}
.pub-lg i{display:inline-block;width:90px;height:8px;border-radius:4px;background:linear-gradient(90deg,var(--seq-0),var(--seq))}
.pub-st h3{font-size:calc(20px * var(--fs,1));color:var(--ink)}
.pub-st .pub-st-k{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:14px 0}
.pub-st .pub-st-k div{padding:12px;border-radius:12px;background:var(--sunk)}
.pub-st .pub-st-k span{display:block;font-size:calc(12px * var(--fs,1));color:var(--ink-2)}
.pub-st .pub-st-k b{display:block;font-size:calc(22px * var(--fs,1));color:var(--ink)}
.pub-note{font-size:calc(12.5px * var(--fs,1));color:var(--ink-2);display:flex;gap:8px;align-items:flex-start}
.pub-note .i{width:16px;height:16px;flex:none;margin-top:2px;color:var(--brand)}
.pub-cam{position:relative;aspect-ratio:4/3;border-radius:16px;background:var(--ink);overflow:hidden;display:grid;place-items:center}
.pub-cam .pub-cb{position:absolute;inset:16%;border-radius:10px}
.pub-cam .pub-cb::before,.pub-cam .pub-cb::after,.pub-cam .pub-cb i::before,.pub-cam .pub-cb i::after{content:"";position:absolute;width:34px;height:34px;border-color:var(--saffron);border-style:solid}
.pub-cam .pub-cb::before{left:0;top:0;border-width:4px 0 0 4px;border-radius:10px 0 0 0}.pub-cam .pub-cb::after{right:0;top:0;border-width:4px 4px 0 0;border-radius:0 10px 0 0}
.pub-cam .pub-cb i::before{left:0;bottom:0;border-width:0 0 4px 4px;border-radius:0 0 0 10px}.pub-cam .pub-cb i::after{right:0;bottom:0;border-width:0 4px 4px 0;border-radius:0 0 10px 0}
.pub-cam .pub-line{position:absolute;left:18%;right:18%;height:2px;background:var(--saffron);box-shadow:0 0 12px var(--saffron);top:20%;animation:pubScan 1.6s ease-in-out infinite alternate}
.pub-cam .pub-qr{opacity:.9;width:38%;border-radius:8px;overflow:hidden}
.pub-cam .pub-camt{position:absolute;bottom:12px;left:0;right:0;text-align:center;font-size:calc(12.5px * var(--fs,1));color:var(--card);opacity:.85}
@keyframes pubScan{to{top:78%}}
.pub-res{border-radius:var(--r);border:2px solid var(--line);background:var(--card);overflow:hidden}
.pub-res-h{display:flex;align-items:center;gap:16px;padding:20px 24px;background:var(--tb);color:var(--tc)}
.pub-res-h > .i{width:44px;height:44px;flex:none}
.pub-res-h b{display:block;font-size:calc(20px * var(--fs,1));line-height:1.25}
.pub-res-h span{display:block;font-size:calc(13.5px * var(--fs,1));color:var(--ink);margin-top:2px}
.pub.hc .pub-res-h{background:var(--card);color:var(--ink);border-bottom:2px solid var(--line)}
.pub-res-b{display:grid;grid-template-columns:minmax(0,1fr) 170px;gap:24px;padding:22px 24px}
.pub-qrbox{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;font-size:calc(11.5px * var(--fs,1));color:var(--ink-2)}
.pub-qrbox svg{width:140px;height:140px;border:1px solid var(--line);border-radius:10px;padding:6px;background:var(--card)}
.pub-samples{display:flex;flex-wrap:wrap;gap:8px}
.pub-samples button{display:inline-flex;align-items:center;gap:6px;height:calc(32px * var(--fs,1));padding:0 12px;border-radius:999px;border:1px solid var(--line);background:var(--card);font-size:calc(12.5px * var(--fs,1));color:var(--ink);font-family:var(--mono)}
.pub-samples button:hover{border-color:var(--brand)}
.pub-ds{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:16px;padding:18px 20px;border-bottom:1px solid var(--line-2)}
.pub-ds:last-child{border-bottom:0}
.pub-ds h3{font-size:calc(16px * var(--fs,1));color:var(--ink)}
.pub-ds p{font-size:calc(13.5px * var(--fs,1));color:var(--ink-2);margin-top:4px}
.pub-ds .pub-meta{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:8px;font-size:calc(12.5px * var(--fs,1));color:var(--ink-2)}
.pub-ds .pub-meta span{display:inline-flex;align-items:center;gap:5px}.pub-ds .pub-meta .i{width:14px;height:14px}
.pub-ds .pub-go{align-self:center}
a.pub-ext{display:inline-flex;align-items:center;gap:7px;height:calc(40px * var(--fs,1));padding:0 15px;border-radius:12px;font-weight:600;font-size:calc(13.5px * var(--fs,1));background:var(--brand);color:var(--card);white-space:nowrap}
a.pub-ext:hover{background:var(--brand-d)}a.pub-ext .i{width:16px;height:16px}
.pub-flow{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;counter-reset:f}
.pub-flow div{padding:12px 14px;border-radius:12px;background:var(--sunk);font-size:calc(12.5px * var(--fs,1));color:var(--ink-2)}
.pub-flow b{display:flex;align-items:center;gap:8px;font-size:calc(13.5px * var(--fs,1));color:var(--ink);margin-bottom:4px}
.pub-flow b::before{counter-increment:f;content:counter(f);width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:var(--brand);color:var(--card);font-size:11px;flex:none}
@media (max-width:900px){.pub-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.pub-res-b{grid-template-columns:1fr}.pub-flow{grid-template-columns:1fr 1fr}.pub-hero{flex-direction:column;align-items:flex-start}}
/* ---------- developer portal ---------- */
.api-meth{display:inline-flex;align-items:center;justify-content:center;min-width:46px;height:22px;padding:0 7px;border-radius:6px;font:700 11px/1 var(--mono);background:var(--green-t);color:var(--green-d)}
.api-meth.post{background:var(--blue-t);color:var(--blue-ink)}
.api-path{font-family:var(--mono);font-size:13px;font-weight:600;color:var(--ink)}
.api-nav{display:flex;flex-direction:column;gap:2px}
.api-nav button{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;text-align:left;font-size:12.5px;color:var(--ink-2)}
.api-nav button:hover{background:var(--sunk)}.api-nav button.on{background:var(--brand-t);color:var(--brand-d)}
.api-nav button .api-path{font-size:12px;font-weight:500;color:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.api-nav button.off{opacity:.45}
.api-nav .api-g{font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3);font-weight:600;padding:10px 10px 4px}
.api-ep-h{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px}
.api-ep-h .api-path{font-size:16px}
.code{font-size:12px}
.code.api-sm{max-height:260px}
.code.api-lg{max-height:520px}
.api-tabs{display:flex;gap:2px;margin-bottom:-1px}
.api-tabs button{padding:7px 12px;border-radius:9px 9px 0 0;font-size:12px;font-weight:600;color:var(--ink-3);font-family:var(--mono)}
.api-tabs button.on{background:#0E1830;color:#D6E2F5}
.api-key{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:var(--sunk);font-family:var(--mono);font-size:13px}
.api-key .api-kv{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.api-status{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-family:var(--mono);font-size:12.5px;margin-bottom:8px}
.api-status b{padding:3px 9px;border-radius:7px;background:var(--tb);color:var(--tc)}
.api-status span{color:var(--ink-3)}
.api-hdrs{font-family:var(--mono);font-size:11.5px;color:var(--ink-2);background:var(--sunk);border-radius:10px;padding:8px 12px;margin-bottom:8px;line-height:1.6;white-space:pre-wrap}
.api-burst{display:flex;gap:3px;flex-wrap:wrap;margin-top:10px}
.api-burst i{width:9px;height:14px;border-radius:2px;background:var(--green)}
.api-burst i.t{background:var(--red)}
.api-fld td:first-child{font-family:var(--mono);font-size:12.5px;font-weight:600}
.api-rs{font-weight:700;font-variant-numeric:tabular-nums}
.api-cl{list-style:none;margin:0;padding:0}
.api-cl li{display:grid;grid-template-columns:110px minmax(0,1fr);gap:12px;padding:10px 0;border-bottom:1px solid var(--line-2);font-size:13px}
.api-cl li:last-child{border-bottom:0}
.api-cl ul{margin:4px 0 0;padding-left:18px;color:var(--ink-2)}
.api-ev{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
@media (max-width:1100px){.api-ev{grid-template-columns:1fr}}
`;
document.head.appendChild(css);

const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return h >>> 0; };
const sup = n => n > 0 && n < 5 ? '<5' : App.num(n);
const supTip = n => n > 0 && n < 5 ? 'fewer than 5 (suppressed)' : App.num(n);

/* =====================================================================
   PUBLIC PORTAL
   ===================================================================== */
const PS = () => DB.scope(DB.user('u-ld'));   /* aggregate counting only (A-17) */
const pubAgg = sc => {
  const active = sc.certs.filter(c => c.status === 'Active');
  const ents = new Set(active.map(c => c.entity));
  const byBoard = {}, byState = {}, bySector = {}, byStateBoard = {}, byStateSector = {}, byDist = {};
  const seen = {};
  active.forEach(c => { const e = DB.entity(c.entity) || {}, k = c.board + '|' + c.entity;
    if (!seen[k]) { seen[k] = 1; byBoard[c.board] = (byBoard[c.board] || 0) + 1; const sb = byStateBoard[c.state] = byStateBoard[c.state] || {}; sb[c.board] = (sb[c.board] || 0) + 1; }
    if (!seen['e|' + c.entity]) { seen['e|' + c.entity] = 1; byState[c.state] = (byState[c.state] || 0) + 1; bySector[e.sector] = (bySector[e.sector] || 0) + 1;
      const ss = byStateSector[c.state] = byStateSector[c.state] || {}; ss[e.sector] = (ss[e.sector] || 0) + 1; byDist[c.district] = (byDist[c.district] || 0) + 1; } });
  const years = ['2024', '2025', '2026'];
  const proc = st => Object.fromEntries(years.map(y => [y, sc.apps.filter(a => (!st || a.state === st) && a.decided && a.decided.slice(0, 4) === y && (a.status === 'Approved' || a.status === 'Rejected')).length]));
  const recv = st => Object.fromEntries(years.map(y => [y, sc.apps.filter(a => (!st || a.state === st) && a.received.slice(0, 4) === y).length]));
  return { active, ents, byBoard, byState, bySector, byStateBoard, byStateSector, byDist, years, proc, recv };
};
const pbar = (label, v, max, color) => `<div class="pub-bar" data-tip="${esc(label)}\n${esc(supTip(v))}"><span>${esc(label)}</span><i><em style="width:${v < 5 ? 1.5 : Math.max(1.5, v / max * 100)}%;${color ? `--bc:${color}` : ''}"></em></i><b>${sup(v)}</b></div>`;
const pubMap = (byState, sel) => {
  const T = 64, G = 6, mx = Math.max(1, ...Object.values(byState));
  const cols = Math.max(...DB.states.map(s => s.tile[0])) + 1, rows = Math.max(...DB.states.map(s => s.tile[1])) + 1;
  const tiles = DB.states.map(s => { const v = byState[s.code] || 0, a = v / mx, x = s.tile[0] * (T + G) + 4, y = s.tile[1] * (T + G) + 4;
    return `<g class="pt ${a > .5 ? 'inv' : ''} ${sel === s.code ? 'sel' : ''}" data-act="pub.state" data-state="${s.code}" role="button" tabindex="0" aria-label="${esc(s.name)}: ${esc(supTip(v))} accredited or certified entities" data-tip="${esc(s.name)}\n${esc(supTip(v))} accredited / certified entities\nSelect for State figures">
      <rect x="${x}" y="${y}" width="${T}" height="${T}" rx="10" style="fill:${v ? `color-mix(in srgb, var(--seq) ${Math.round(14 + a * 86)}%, var(--seq-0))` : 'var(--card)'}"/>
      <text x="${x + T / 2}" y="${y + 29}" text-anchor="middle" class="pa">${s.ab}</text><text x="${x + T / 2}" y="${y + 47}" text-anchor="middle" class="pv">${v ? sup(v) : '0'}</text></g>`; }).join('');
  return `<div class="pub-mapw pub-map"><svg viewBox="0 0 ${cols * (T + G) + 8} ${rows * (T + G) + 8}" role="group" aria-label="Map of India: accredited and certified entities by State (State tiles)">${tiles}</svg></div>
    <div class="pub-lg"><span>Fewer</span><i></i><span>More</span><span style="margin-left:auto">One tile per State / UT · values below 5 shown as “&lt;5”</span></div>`;
};

App.page('pub', 'home', {
  title: 'Public Dashboard', ref: '#1',
  render() {
    const sc = PS(), A = pubAgg(sc), sel = App.get('pub.st', '');
    const bMax = Math.max(1, ...Object.values(A.byBoard)), sMax = Math.max(1, ...Object.values(A.bySector));
    const proc = A.proc(), recv = A.recv();
    const st = sel ? DB.state(sel) : null;
    const statePanel = st ? (() => { const sb = A.byStateBoard[sel] || {}, ss = A.byStateSector[sel] || {}, p = A.proc(sel), r = A.recv(sel), tot = A.byState[sel] || 0;
      const dists = st.d.map(d => [d, A.byDist[d.code] || 0]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
      const sbMax = Math.max(1, ...Object.values(sb));
      return `<div class="pub-st"><div class="between"><h3>${esc(st.name)}</h3>${UI.btn('All India', { kind: 'ghost', sm: true, icon: 'x', act: 'pub.state', data: { state: '' } })}</div>
        <div class="pub-st-k"><div><span>Accredited / certified entities</span><b>${sup(tot)}</b></div><div><span>Applications processed in 2026</span><b>${sup(p['2026'])}</b></div><div><span>Districts with accredited entities</span><b>${App.num(dists.length)}</b></div></div>
        <div class="grid g2" style="gap:20px"><div><div class="sec-t">By Board</div><div class="pub-bars">${DB.boards.filter(b => sb[b.id]).map(b => pbar(b.id, sb[b.id], sbMax, DB.BOARD_COLORS[b.id])).join('') || '<p class="hint">None</p>'}</div></div>
          <div><div class="sec-t">By sector</div><div class="pub-bars">${Object.entries(ss).sort((a, b) => b[1] - a[1]).map(([k, v]) => pbar((DB.sector(k) || {}).name || k, v, sbMax, 'var(--brand)')).join('')}</div></div></div>
        <div class="sec-t mt">Applications by year</div>${UI.table({ rows: A.years, cols: [{ l: 'Year', r: y => y === '2026' ? '2026 (Jan–Nov)' : y }, { l: 'Received', al: 'r', r: y => sup(r[y]) }, { l: 'Processed (decided)', al: 'r', r: y => sup(p[y]) }] })}
        <div class="sec-t mt">Top districts</div><p class="hint">${dists.slice(0, 8).map(([d, v]) => `${esc(d.name)} ${sup(v)}`).join(' · ') || '—'}</p></div>`; })()
      : `<div class="pub-st"><h3>All India</h3><p class="hint" style="margin-top:6px">Select a State on the map, or choose it from the list, to see its aggregated figures.</p>
        <div class="mt">${UI.select('pub.st', [['', 'Choose a State / UT']].concat(DB.states.slice().sort((a, b) => a.name.localeCompare(b.name)).map(s => [s.code, s.name])), { label: 'State' })}</div>
        <div class="sec-t mt">Applications processed by year</div>
        ${Chart.bars({ data: A.years.map(y => ({ l: y === '2026' ? '2026 (Jan–Nov)' : y, v: proc[y], tip: `${y}\n${App.num(proc[y])} applications processed\n${App.num(recv[y])} received` })), h: 200, label: 'Applications processed by year', color: 'var(--brand)', bw: 56 })}</div>`;
    return `<div class="pub-hero"><div><span class="eyebrow">${UI.golive()} Public dashboard</span><h1>Accreditation and certification in India, at a glance</h1>
        <p>Aggregated, anonymised statistics from all QCI Boards and divisions. No personal or fee data is published, and any count below 5 is shown as “&lt;5”.</p></div>
        <div class="pub-asof">${UI.ref('Public #1')}<div style="margin-top:10px">Updated ${App.fd(DB.TODAY)}<br>Source: DQI Platform, QCI</div></div></div>
      <div class="pub-stats">
        <div class="pub-stat"><span>Accredited / certified entities</span><b>${sup(A.ents.size)}</b><small>holding at least one active certificate</small></div>
        <div class="pub-stat"><span>Active certificates</span><b>${sup(A.active.length)}</b><small>across all Boards and schemes</small></div>
        <div class="pub-stat"><span>Applications processed in 2026</span><b>${sup(proc['2026'])}</b><small>decided between Jan and Nov 2026</small></div>
        <div class="pub-stat"><span>States & UTs covered</span><b>${App.num(Object.keys(A.byState).length)}</b><small>with at least one accredited entity</small></div>
      </div>
      <div class="grid g2">
        ${UI.card({ title: 'Accredited entities by State', icon: 'map', sub: 'Shading by number of accredited / certified entities', body: pubMap(A.byState, sel) })}
        ${UI.card({ title: st ? 'State figures' : 'National figures', icon: 'chart', body: statePanel })}
      </div>
      <div class="grid g2 mt">
        ${UI.card({ title: 'By Board / division', icon: 'building', sub: 'Accredited / certified entities', body: `<div class="pub-bars">${DB.boards.map(b => pbar(`${b.id} · ${b.full.split(' · ')[0].replace(/^National Accreditation Board for /, '').replace(/^National Board for /, '')}`, A.byBoard[b.id] || 0, bMax, DB.BOARD_COLORS[b.id])).join('')}</div>` })}
        ${UI.card({ title: 'By sector', icon: 'layers', sub: 'Accredited / certified entities', body: `<div class="pub-bars">${Object.entries(A.bySector).sort((a, b) => b[1] - a[1]).map(([k, v]) => pbar((DB.sector(k) || {}).name || k, v, sMax, 'var(--brand)')).join('')}</div>` })}
      </div>
      <div class="pub-note mt">${UI.i('info')}<span>Figures are aggregated counts of entities and applications only. Counts below 5 are suppressed to prevent identifying an entity or a person (A-17). Certificate details can be checked on <a class="link" href="#/pub/verify">Verify a Certificate</a>.</span></div>`;
  }
});
App.act('pub.state', el => { App.ui['pub.st'] = el.dataset.state || ''; App.render(); });

/* ---------- #2 Certificate verification ---------- */
const findCert = no => { const q = String(no || '').trim().toUpperCase(); return q ? DB.certs.find(c => c.no.toUpperCase() === q) : null; };
const samples = () => { const f = s => DB.certs.find(c => c.status === s && c.board === 'NABL') || DB.certs.find(c => c.status === s); return [DB.cert('NABH/H-2025-0871'), f('Suspended'), f('Withdrawn'), f('Expired')].filter(Boolean); };
const qrSvg = (txt, cls = '') => { const N = 25; let s = hash(txt) || 1; const r = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296;
  const fin = (R, C) => [[0, 0], [0, N - 7], [N - 7, 0]].some(([a, b]) => R >= a && R < a + 7 && C >= b && C < b + 7);
  const finOn = (R, C) => { for (const [a, b] of [[0, 0], [0, N - 7], [N - 7, 0]]) { const y = R - a, x = C - b; if (y >= 0 && y < 7 && x >= 0 && x < 7) return y === 0 || y === 6 || x === 0 || x === 6 || (y >= 2 && y <= 4 && x >= 2 && x <= 4); } return false; };
  let d = ''; for (let R = 0; R < N; R++) for (let C = 0; C < N; C++) { const on = fin(R, C) ? finOn(R, C) : r() > .52; if (on) d += `M${C} ${R}h1v1h-1z`; }
  return `<svg viewBox="-1 -1 ${N + 2} ${N + 2}" class="${cls}" role="img" aria-label="QR code"><rect x="-1" y="-1" width="${N + 2}" height="${N + 2}" style="fill:var(--card)"/><path d="${d}" style="fill:var(--ink)"/></svg>`; };
const VERDICT = {
  Active: ['ok', 'checkc', 'Valid certificate', 'This certificate is genuine and currently active.'],
  Suspended: ['warn', 'alert', 'Certificate suspended', 'This certificate is genuine but is currently suspended by the Board.'],
  Withdrawn: ['bad', 'ban', 'Certificate withdrawn', 'This certificate is genuine but has been withdrawn by the Board and is no longer valid.'],
  Expired: ['bad', 'clock', 'Certificate expired', 'This certificate is genuine but its validity period has ended.']
};
App.page('pub', 'verify', {
  title: 'Verify a Certificate', ref: '#2', nav: 'verify',
  render([no]) {
    const c = no ? findCert(no) : null, scanning = App.get('pub.scanning', false);
    if (no && App.get('pub.cno.for') !== no) { App.ui['pub.cno'] = no; App.ui['pub.cno.for'] = no; }
    let result = '';
    if (no && !c) result = `<div class="pub-res" role="status"><div class="pub-res-h tone-bad">${UI.i('alert')}<div><b>No certificate found</b><span>We could not find a certificate with the number <b class="mono" style="display:inline;font-size:inherit">${esc(no)}</b>.</span></div></div>
      <div class="pub-res-b" style="grid-template-columns:1fr"><div class="pub-note">${UI.i('info')}<span>Check the number exactly as printed on the certificate, including the slash and hyphen (for example NABH/H-2025-0871). If it still does not match, the certificate may not be genuine — contact the issuing Board.</span></div></div></div>`;
    else if (c) { const [tone, ic, t, s] = VERDICT[c.status] || VERDICT.Expired, e = DB.entity(c.entity) || {}, sch = DB.scheme(c.scheme) || {}, b = DB.board(c.board), d = DB.district(c.district) || {}, stt = DB.state(c.state) || {};
      const url = `${location.href.split('#')[0]}#/pub/verify/${enc(c.no)}`;
      result = `<div class="pub-res" role="status"><div class="pub-res-h tone-${tone}">${UI.i(ic)}<div><b>${t}</b><span>${s}</span></div></div>
        <div class="pub-res-b"><div>${UI.kv([['Certificate number', `<span class="mono">${esc(c.no)}</span>`], ['Current status', UI.chip(c.status, tone)], ['Entity name', esc(e.name)], ['Location', esc([d.name, stt.name].filter(Boolean).join(', '))],
            ['Board', `${esc(b.id)} · ${esc(b.full.split(' · ')[0])}`], ['Scheme', `${esc(sch.name)} <span class="faint">(${esc(sch.std)})</span>`], ['Scope', esc(c.scope)], ['Validity', `${App.fd(c.from)} to ${App.fd(c.to)}`]], 2)}
          <div class="pub-note mt">${UI.i('shield')}<span>Checked against the DQI register on ${App.fdt(App.nowISO())} IST. ${c.issuedIn === 'DQI' ? 'Issued in DQI with a QR code and digital signature.' : `Issued by the ${esc(b.id)} portal; DQI holds the record and shows its current status (A-19).`}</span></div></div>
          <div class="pub-qrbox">${qrSvg(c.no)}<span>The QR code on this certificate opens this page</span><span class="mono" style="white-space:normal;word-break:break-all;font-size:10.5px">${esc(url.replace(/^file:\/\/.*?index\.html/, 'https://dqi.qcin.org/'))}</span></div></div></div>`; }
    return `${UI.ph({ title: 'Verify a Certificate', eyebrow: UI.golive(), sub: 'Check whether an accreditation or certification issued by a QCI Board is genuine, and its current status.' })}
      <div class="grid g2">
        ${UI.card({ title: 'Scan the QR code', icon: 'qr', body: `<div class="pub-cam" aria-live="polite">${scanning ? `<span class="pub-qr">${qrSvg('NABH/H-2025-0871')}</span><span class="pub-line"></span>` : `<span style="color:var(--card);opacity:.7;text-align:center;font-size:calc(13px * var(--fs,1));padding:0 20%">Point your camera at the QR code printed on the certificate</span>`}<span class="pub-cb"><i></i></span><span class="pub-camt">${scanning ? 'Reading QR code…' : 'Camera preview'}</span></div>
          <div class="row mt" style="flex-wrap:wrap">${UI.btn(scanning ? 'Scanning…' : 'Start camera and scan', { kind: 'primary', icon: 'scan', act: 'pub.scan', disabled: scanning })}<span class="hint">Demo: the camera reads a sample certificate (NABH/H-2025-0871)</span></div>` })}
        ${UI.card({ title: 'Or enter the certificate number', icon: 'search', body: `<div class="stack-14">
          ${UI.field({ l: 'Certificate number', k: 'pub.cno', ph: 'e.g. NABH/H-2025-0871', id: 'pub-cno', hint: 'As printed on the certificate, including the slash', attrs: 'autocomplete="off" aria-describedby="pub-cno-h"' })}
          ${UI.btn('Verify certificate', { kind: 'primary', icon: 'shield', act: 'pub.verify' })}
          <div><div class="sec-t">Try a sample</div><div class="pub-samples">${samples().map(x => `<button data-act="pub.sample" data-no="${esc(x.no)}" aria-label="Verify sample ${esc(x.no)} (${esc(x.status)})">${esc(x.no)} <span class="faint" style="font-family:var(--f)">· ${esc(x.status.toLowerCase())}</span></button>`).join('')}<button data-act="pub.sample" data-no="NABL/T-0000">NABL/T-0000 <span class="faint" style="font-family:var(--f)">· unknown</span></button></div></div></div>` })}
      </div>
      ${result ? `<div class="mt">${result}</div>` : ''}
      <div class="pub-note mt">${UI.i('info')}<span>This page shows only the public facts of a certificate: entity name, Board, scheme, scope, validity and status. No personal or fee data is shown.</span></div>`;
  },
  mount(root) { const i = root.querySelector('#pub-cno'); if (i) i.addEventListener('keydown', e => { if (e.key === 'Enter') App.actions['pub.verify'](); }); }
});
App.act('pub.verify', () => { const v = (App.get('pub.cno', '') || '').trim(); if (!v) { App.toast('Enter a certificate number', 'warn'); return; } App.go('#/pub/verify/' + enc(v)); });
App.act('pub.sample', el => { App.ui['pub.cno'] = el.dataset.no; App.go('#/pub/verify/' + enc(el.dataset.no)); });
App.act('pub.scan', () => { App.ui['pub.scanning'] = true; App.render(); setTimeout(() => { App.ui['pub.scanning'] = false; App.ui['pub.cno'] = 'NABH/H-2025-0871'; if (App.state.role === 'pub') App.go('#/pub/verify/' + enc('NABH/H-2025-0871')); }, 1800); });

/* ---------- #3 Open data (System #19 Open Data Publisher) ---------- */
const DATASETS = [
  { id: 'od-labs', t: 'Accredited laboratories by State and discipline', d: 'Number of NABL-accredited testing, calibration and medical laboratories, by State and discipline.', b: ['NABL'], lvl: 'State × scheme', freq: 'Monthly', upd: '2026-11-01', rows: 168, fmt: 'CSV · JSON' },
  { id: 'od-hosp', t: 'Accredited hospitals and healthcare organisations by State', d: 'NABH-accredited hospitals, SHCOs, blood centres and dental providers, by State and programme.', b: ['NABH'], lvl: 'State × programme', freq: 'Monthly', upd: '2026-11-01', rows: 155, fmt: 'CSV · JSON' },
  { id: 'od-cb', t: 'Accredited certification and inspection bodies', d: 'NABCB-accredited certification bodies and inspection bodies, by scheme.', b: ['NABCB'], lvl: 'National × scheme', freq: 'Quarterly', upd: '2026-10-01', rows: 12, fmt: 'CSV' },
  { id: 'od-apps', t: 'Applications received and processed by Board and year', d: 'Applications received and decided each year, by Board / division and common reporting stage.', b: ['All Boards'], lvl: 'National × Board × year', freq: 'Monthly', upd: '2026-11-01', rows: 147, fmt: 'CSV · JSON' },
  { id: 'od-zed', t: 'ZED certifications of MSMEs by State', d: 'MSMEs certified under the ZED scheme (Bronze, Silver, Gold) by State.', b: ['NDIE'], lvl: 'State × level', freq: 'Monthly', upd: '2026-11-01', rows: 96, fmt: 'CSV' },
  { id: 'od-status', t: 'Certificate status summary by Board', d: 'Active, suspended, withdrawn and expired certificates by Board / division.', b: ['All Boards'], lvl: 'National × Board', freq: 'Quarterly', upd: '2026-10-01', rows: 28, fmt: 'CSV · JSON' }
];
App.page('pub', 'opendata', {
  title: 'Open Data', ref: '#3',
  render() {
    const q = (App.get('pub.odq', '') || '').toLowerCase().trim(), list = DATASETS.filter(d => !q || (d.t + ' ' + d.d + ' ' + d.b.join(' ')).toLowerCase().includes(q));
    const sc = PS(), A = pubAgg(sc);
    const sample = DB.states.map(s => [s, A.byStateBoard[s.code] && A.byStateBoard[s.code].NABL || 0]).filter(x => x[1]).sort((a, b) => a[1] - b[1]);
    const sm = sample.slice(0, 3).concat(sample.slice(-3));
    return `${UI.ph({ title: 'Open Data', eyebrow: UI.golive(), sub: 'DQI datasets published as open data on the Open Government Data Platform India (data.gov.in), under the National Data Sharing and Accessibility Policy.' })}
      <div class="stack">
        ${UI.sys(`Open data publisher (System #19): datasets are aggregated, counts below 5 are suppressed and each release is published to data.gov.in only after QCI approval · last release ${App.fd('2026-11-01')}, next scheduled ${App.fd('2026-12-01')}`, '2026-11-01T06:00')}
        ${UI.card({ title: `Datasets (${list.length})`, icon: 'database', actions: UI.search('pub.odq', 'Search datasets'), flush: true, body: list.length ? list.map(d => `<div class="pub-ds"><div><h3>${esc(d.t)}</h3><p>${esc(d.d)}</p>
            <div class="pub-meta"><span>${UI.i('calendar')}Updated ${App.fd(d.upd)}</span><span>${UI.i('refresh')}${esc(d.freq)}</span><span>${UI.i('layers')}Aggregation: ${esc(d.lvl)}</span><span>${UI.i('building')}${d.b.map(esc).join(', ')}</span><span>${UI.i('file')}${esc(d.fmt)} · ${App.num(d.rows)} rows</span></div></div>
            <div class="pub-go"><a class="pub-ext" href="https://data.gov.in/search?title=${enc(d.t)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(d.t)} on data.gov.in (opens in a new tab)">Open on data.gov.in ${UI.i('ext')}</a></div></div>`).join('') : UI.empty('search', 'No dataset matches your search', '') })}
        ${UI.card({ title: 'How DQI publishes open data', icon: 'shield', body: `<div class="pub-flow">
            <div><b>Aggregate</b>Counts are rolled up to State, Board and scheme level. No record-level data leaves DQI.</div>
            <div><b>Suppress small counts</b>Any count below 5 is replaced with “&lt;5” so no entity or person can be identified (A-17).</div>
            <div><b>QCI approval</b>Each release is reviewed and approved by QCI before it is published.</div>
            <div><b>Publish on schedule</b>Approved files are pushed to data.gov.in monthly or quarterly.</div></div>
          <div class="sec-t mt">Sample rows · Accredited laboratories by State</div>
          ${UI.table({ rows: sm, cols: [{ l: 'State', r: x => esc(x[0].name) }, { l: 'LGD code', r: x => x[0].code }, { l: 'Board', r: () => 'NABL' }, { l: 'Accredited laboratories', al: 'r', r: x => `<b>${sup(x[1])}</b>` }] })}` })}
      </div>`;
  }
});

/* =====================================================================
   DEVELOPER PORTAL (role api)
   ===================================================================== */
const acc = () => DB.apiAccount('API-DPIIT');
const apiScope = () => DB.scope(DB.apiUser(acc()));
const LIVE_KEY = 'dqi_live_Qm9x8fT2kLwP4zRv', SBX_KEY = 'dqi_test_5Nc1Hs8QeXa2Lm7d';
const BASE = { sandbox: 'https://sandbox.api.dqi.qcin.org', live: 'https://api.dqi.qcin.org' };
const F = (n, t, g, d) => ({ n, t, g, d });
const APP_F = [F('application_id', 'string', null, 'Unique Application ID'), F('board', 'string', null, 'Board / division code'), F('scheme', 'string', null, 'Scheme code'), F('entity_id', 'string', null, 'Unique Entity ID (golden record)'),
  F('entity_name', 'string', 'entity', 'Entity name'), F('state_code', 'string', null, 'LGD State code'), F('district_code', 'string', null, 'LGD district code'), F('sector', 'string', null, 'Sector (NIC)'),
  F('received_on', 'date', 'dates', 'Date received'), F('current_stage', 'string', 'dates', 'Current Board stage'), F('common_stage', 'string', 'dates', 'Common reporting stage'), F('days_in_stage', 'integer', 'dates', 'Days in the current stage'),
  F('status', 'string', 'status', 'In progress | Approved | Rejected | Withdrawn'), F('decided_on', 'date', 'status', 'Decision date'), F('scope', 'string', 'scope', 'Scope applied for / granted'), F('open_ncs', 'integer', 'nc', 'Open non-conformities'),
  F('fee_amount', 'number', 'fee', 'Fee (INR)'), F('assessor_name', 'string', 'assessor', 'Lead assessor')];
const STATUS_F = [F('application_id', 'string', null, 'Unique Application ID'), F('status', 'string', 'status', 'Application status'), F('current_stage', 'string', 'dates', 'Current Board stage'), F('common_stage', 'string', 'dates', 'Common reporting stage'), F('days_in_stage', 'integer', 'dates', 'Days in stage'), F('sla_days', 'integer', 'dates', 'SLA of the stage'), F('sla_breached', 'boolean', 'dates', 'True when past the SLA'), F('certificate_no', 'string', 'status', 'Certificate number, when issued')];
const ENT_F = [F('entity_id', 'string', null, 'Unique Entity ID'), F('name', 'string', 'entity', 'Entity name'), F('address', 'string', 'entity', 'Address'), F('pin_code', 'string', 'entity', 'PIN code'), F('state_code', 'string', null, 'LGD State code'), F('district_code', 'string', null, 'LGD district code'),
  F('sector', 'string', null, 'Sector (NIC)'), F('boards', 'array', null, 'Boards holding records of this entity'), F('pan', 'string', 'ids', 'PAN'), F('gstin', 'string', 'ids', 'GSTIN'), F('cin', 'string', 'ids', 'CIN'), F('udyam', 'string', 'ids', 'Udyam registration'), F('hfr_id', 'string', 'ids', 'ABDM HFR ID'),
  F('contact_name', 'string', 'contact', 'Contact person'), F('contact_email', 'string', 'contact', 'Contact email')];
const SCH_F = [F('scheme_id', 'string', null, 'Scheme code'), F('board', 'string', null, 'Board / division'), F('name', 'string', null, 'Scheme name'), F('standard', 'string', null, 'Standard'), F('status', 'string', null, 'Active | Retired')];
const CERT_F = [F('certificate_no', 'string', null, 'Certificate number'), F('board', 'string', null, 'Board'), F('scheme', 'string', null, 'Scheme code'), F('entity_id', 'string', null, 'Unique Entity ID'), F('entity_name', 'string', 'entity', 'Entity name'), F('scope', 'string', 'scope', 'Scope of accreditation'), F('valid_from', 'date', 'status', 'Valid from'), F('valid_until', 'date', 'status', 'Valid until'), F('status', 'string', 'status', 'active | suspended | withdrawn | expired')];
const VER_F = [F('certificate_no', 'string', null, 'Certificate number'), F('valid', 'boolean', null, 'True only when the certificate is active'), F('status', 'string', null, 'active | suspended | withdrawn | expired'), F('valid_from', 'date', null, 'Valid from'), F('valid_until', 'date', null, 'Valid until'), F('board', 'string', null, 'Board'), F('scheme', 'string', null, 'Scheme code'), F('entity_name', 'string', 'entity', 'Entity name')];
const P = (n, t, d, inp = 'query', req = false) => ({ n, t, d, in: inp, req });
const LISTP = [P('board', 'string', 'Board code, e.g. NABL'), P('scheme', 'string', 'Scheme code, e.g. NABL-T'), P('state', 'string', 'LGD State code, e.g. 27'), P('limit', 'integer', '1–500 (default 50)')];
const EPS = [
  { id: 'apps', g: 'Applications', m: 'GET', p: '/v1/applications', sum: 'List applications with their current stage and status', params: LISTP.concat([P('status', 'string', 'In progress | Approved | Rejected | Withdrawn'), P('updated_since', 'date', 'Only records changed since this date')]), fields: APP_F, res: 'Application', list: true, since: '1.0', ref: '#4' },
  { id: 'app', g: 'Applications', m: 'GET', p: '/v1/applications/{id}', sum: 'One application', params: [P('id', 'string', 'Unique Application ID', 'path', true)], fields: APP_F, res: 'Application', since: '1.0', ref: '#4' },
  { id: 'appst', g: 'Applications', m: 'GET', p: '/v1/applications/{id}/status', sum: 'Status and stage of one application', params: [P('id', 'string', 'Unique Application ID', 'path', true)], fields: STATUS_F, res: 'ApplicationStatus', since: '1.1', ref: '#4' },
  { id: 'ents', g: 'Entities', m: 'GET', p: '/v1/entities', sum: 'List entities (golden records)', params: LISTP, fields: ENT_F, res: 'Entity', list: true, since: '1.0', ref: '#4' },
  { id: 'ent', g: 'Entities', m: 'GET', p: '/v1/entities/{id}', sum: 'One entity with its Boards', params: [P('id', 'string', 'Unique Entity ID', 'path', true)], fields: ENT_F, res: 'Entity', since: '1.0', ref: '#4' },
  { id: 'schemes', g: 'Schemes', m: 'GET', p: '/v1/schemes', sum: 'Schemes and programmes of the Boards you may see', params: [P('board', 'string', 'Board code')], fields: SCH_F, res: 'Scheme', list: true, since: '1.0', ref: '#4' },
  { id: 'certs', g: 'Certificates', m: 'GET', p: '/v1/certificates', sum: 'List certificates', params: LISTP.concat([P('status', 'string', 'active | suspended | withdrawn | expired')]), fields: CERT_F, res: 'Certificate', list: true, since: '1.0', ref: '#4' },
  { id: 'verify', g: 'Certificates', m: 'GET', p: '/v1/certificates/{no}/verify', sum: 'Verify a certificate number: status and validity', params: [P('no', 'string', 'Certificate number (URL-encode the slash)', 'path', true)], fields: VER_F, res: 'Verification', since: '1.2', ref: '#5' }
];
const VERSIONS = [
  { v: '1.2', d: '2026-11-02', notes: ['New: GET /v1/certificates/{no}/verify (Certificate Verification API)', 'New event: certificate.withdrawn', 'Responses carry meta.access_rule listing removed field groups'] },
  { v: '1.1', d: '2026-09-01', notes: ['New: GET /v1/applications/{id}/status', 'Entities: added udyam and hfr_id', 'Rate-limit headers on every response'] },
  { v: '1.0', d: '2026-07-15', notes: ['First release: applications, entities, schemes, certificates', 'API-key authentication, per-account data-access rule'] }
];
const vNum = v => +String(v).replace('.', '');
const GROUP_NAME = g => (DB.FIELDS.find(f => f.id === g) || {}).name || g;

/* ---------- sandbox (sample, non-real) data ---------- */
let SBX = null;
const sandbox = () => { if (SBX) return SBX;
  const ents = [['QE-SBX00001', 'Sample Testing Laboratory 01', 'NABL', '27', '7120'], ['QE-SBX00002', 'Sample Calibration Centre 02', 'NABL', '29', '7120'], ['QE-SBX00003', 'Sample Certification Body 03', 'NABCB', '07', 'M'], ['QE-SBX00004', 'Sample Hospital 04', 'NABH', '33', '86']]
    .map(([id, name, b, st, sec], k) => ({ id, name, board: b, boards: [b], state: st, district: (DB.state(st) || { d: [{}] }).d[0].code, sector: sec, addr: `${k + 1}, Sandbox Road`, pin: '1100' + (10 + k), pan: 'AAAPS' + (1000 + k) + 'Z', gstin: st + 'AAAPS' + (1000 + k) + 'Z1Z' + k, cin: 'U00000DL2020PTC00000' + k, udyam: '', hfr: b === 'NABH' ? 'IN0000000' + k : '', contact: { name: 'Sample Contact ' + (k + 1), email: `contact${k + 1}@example.org` } }));
  const sch = { NABL: ['NABL-T', 'NABL-C'], NABCB: ['NABCB-CB'], NABH: ['NABH-H'] };
  const apps = ents.flatMap((e, k) => [0, 1].map(j => ({ id: `DQI-${e.board}-2026-S${String(k * 2 + j + 1).padStart(5, '0')}`, board: e.board, scheme: sch[e.board][j % sch[e.board].length], entity: e.id, state: e.state, district: e.district, sector: e.sector, received: DB.add('2026-09-01', k * 9 + j * 4), stage: j ? 'asm' : 'scr', common: j ? 'Assessment' : 'Scrutiny', days: 6 + k + j * 3, sla: j ? 45 : 15, breach: false, status: 'In progress', decided: null, scope: 'Sample scope', ncs: j, fee: 50000, assessor: 'Sample Assessor', cert: null })));
  const certs = ents.map((e, k) => ({ no: `${e.board}/SBX-${1000 + k}`, board: e.board, scheme: sch[e.board][0], entity: e.id, state: e.state, scope: 'Sample scope', from: '2025-06-01', to: '2027-05-31', status: ['Active', 'Active', 'Suspended', 'Active'][k] }));
  return (SBX = { ents, apps, certs }); };

/* ---------- response builders (production format for both environments) ---------- */
const shape = (fields, vals, mode) => { const o = {}; fields.forEach(f => { const m = f.g ? mode(f.g) : 'show'; if (m === 'hide') return; let v = vals[f.n]; if (m === 'mask' && v != null && v !== '') v = App.mask(v); o[f.n] = v === undefined ? null : v; }); return o; };
const appVals = a => { const e = (a.__sbx ? sandbox().ents.find(x => x.id === a.entity) : DB.entity(a.entity)) || {}, st = a.__sbx ? { name: a.stage === 'asm' ? 'Assessment' : 'Scrutiny' } : DB.appStage(a, a.stage) || {};
  return { application_id: a.id, board: a.board, scheme: a.scheme, entity_id: a.entity, entity_name: e.name, state_code: a.state, district_code: a.district, sector: a.sector, received_on: a.received, current_stage: st.name || a.common, common_stage: a.common, days_in_stage: a.days, status: a.status, decided_on: a.decided, scope: a.scope, open_ncs: a.__sbx ? a.ncs : DB.ncs.filter(n => n.app === a.id && n.status === 'Open').length, fee_amount: a.fee, assessor_name: a.__sbx ? a.assessor : (DB.person(a.assessor) || {}).name,
    sla_days: a.sla, sla_breached: !!a.breach, certificate_no: a.cert || null }; };
const entVals = e => ({ entity_id: e.id, name: e.name, address: e.addr, pin_code: e.pin, state_code: e.state, district_code: e.district, sector: e.sector, boards: e.boards, pan: e.pan, gstin: e.gstin, cin: e.cin, udyam: e.udyam, hfr_id: e.hfr, contact_name: (e.contact || {}).name, contact_email: (e.contact || {}).email });
const certVals = (c, ents) => ({ certificate_no: c.no, board: c.board, scheme: c.scheme, entity_id: c.entity, entity_name: ((ents ? ents.find(x => x.id === c.entity) : DB.entity(c.entity)) || {}).name, scope: c.scope, valid_from: c.from, valid_until: c.to, status: String(c.status).toLowerCase(), valid: c.status === 'Active' });
const RL = { sandbox: { start: 0, n: 0 }, live: { start: 0, n: 0 } };
let throttledLogged = {};
function callApi({ env, ep, params = {}, key, purpose = 'QCO compliance check', log = true }) {
  const a = acc(), t0 = Date.now(), lim = env === 'live' ? a.rate.min : 30;
  const E = EPS.find(x => x.id === ep);
  let path = E.p.replace('{id}', enc(params.id || '')).replace('{no}', enc(params.no || ''));
  const qs = E.params.filter(p => p.in === 'query' && params[p.n]).map(p => `${p.n}=${enc(params[p.n])}`).join('&');
  const url = BASE[env] + path + (qs ? '?' + qs : '');
  const reqId = 'req_' + (hash(url + t0) % 1e8).toString(36);
  const H = { 'Content-Type': 'application/json', 'X-Request-Id': reqId };
  let code = 200, body;
  const expect = env === 'live' ? LIVE_KEY : SBX_KEY;
  /* System #16: key validation */
  if (!key || key !== expect) { code = 401; body = { error: 'invalid_api_key', message: !key ? 'Missing X-API-Key header.' : key.startsWith('dqi_live_7Hk2') ? 'This API key was revoked on 02 Nov 2026.' : key.startsWith(env === 'live' ? 'dqi_test_' : 'dqi_live_') ? `This key is not valid for the ${env === 'live' ? 'production' : 'sandbox'} environment.` : 'The API key is not valid.', request_id: reqId }; }
  else {
    /* System #16: rate limiting per key and minute */
    const w = RL[env], now = Date.now(); if (now - w.start >= 60000) { w.start = now; w.n = 0; }
    w.n++; const reset = Math.ceil((w.start + 60000 - now) / 1000);
    Object.assign(H, { 'X-RateLimit-Limit': String(lim), 'X-RateLimit-Remaining': String(Math.max(0, lim - w.n)), 'X-RateLimit-Reset': String(reset) });
    if (w.n > lim) { code = 429; H['Retry-After'] = String(reset); body = { error: 'rate_limited', message: `Rate limit of ${lim} requests per minute exceeded. Retry after ${reset} seconds.`, retry_after: reset, request_id: reqId };
      if (env === 'live' && !throttledLogged[w.start]) { throttledLogged[w.start] = 1; App.sysAudit({ module: 'API gateway', action: `Throttled calls of ${a.org} (over ${lim}/min)`, ref: a.id, new: '429 Too Many Requests' }); } }
    else body = buildBody(env, E, params, reqId);
    if (body && body.__code) { code = body.__code; delete body.__code; }
  }
  const ms = code === 429 || code === 401 ? 8 + hash(reqId) % 20 : 60 + hash(reqId) % 260;
  const rows = code === 200 ? (Array.isArray(body.data) ? body.data.length : 1) : 0;
  if (log) a.calls.unshift({ id: 'C' + (hash(reqId) % 1e6), t: App.nowISO(), ep: 'GET ' + E.p, code, rows, ms, purpose, env });
  return { code, H, body, url, ms, env, ep, purpose };
}
function buildBody(env, E, params, reqId) {
  const sbx = env === 'sandbox', sc = apiScope(), rule = sc.rule, mode = sc.mode;
  const inRule = row => DB.inRule(rule, row);
  const S = sandbox();
  const apps = sbx ? S.apps.map(x => Object.assign({ __sbx: true }, x)).filter(inRule) : sc.apps;
  const ents = sbx ? S.ents.filter(e => e.boards.some(b => inRule({ board: b, state: e.state, sector: e.sector }))) : sc.entities;
  const certs = sbx ? S.certs.filter(inRule) : sc.certs;
  const removed = DB.FIELDS.filter(f => mode(f.id) === 'hide').map(f => f.id), masked = DB.FIELDS.filter(f => mode(f.id) === 'mask').map(f => f.id);
  const meta = (extra = {}) => Object.assign({ request_id: reqId, environment: sbx ? 'sandbox (sample data)' : 'production', access_rule: { boards: rule.boards, schemes: rule.schemes, states: rule.states, sectors: rule.sectors, field_groups_removed: removed, field_groups_masked: masked } }, extra);
  const limit = Math.max(1, Math.min(500, +params.limit || (sbx ? 50 : 5)));
  const outside = params.board && rule.boards !== '*' && !rule.boards.includes(params.board) ? `Board ${params.board} is outside this account's data-access rule, so no records are returned.` : null;
  const listF = rows => rows.filter(r => (!params.board || r.board === params.board || (r.boards || []).includes(params.board)) && (!params.scheme || r.scheme === params.scheme) && (!params.state || r.state === params.state) && (!params.status || String(r.status).toLowerCase() === String(params.status).toLowerCase()));
  const list = (rows, fn, fields) => { const all = listF(rows); return { data: all.slice(0, limit).map(r => shape(fields, fn(r), mode)), meta: meta(Object.assign({ total: all.length, returned: Math.min(limit, all.length), limit, page: 1 }, outside ? { note: outside } : {})) }; };
  const nf = (what, id) => ({ __code: 404, error: 'not_found', message: `No ${what} ${id} is visible to this account.`, request_id: reqId });
  switch (E.id) {
    case 'apps': return list(apps, appVals, APP_F);
    case 'app': { const a = apps.find(x => x.id === params.id); return a ? { data: shape(APP_F, appVals(a), mode), meta: meta() } : nf('application', params.id); }
    case 'appst': { const a = apps.find(x => x.id === params.id); return a ? { data: shape(STATUS_F, appVals(a), mode), meta: meta() } : nf('application', params.id); }
    case 'ents': return list(ents, entVals, ENT_F);
    case 'ent': { const e = ents.find(x => x.id === params.id); return e ? { data: shape(ENT_F, entVals(e), mode), meta: meta() } : nf('entity', params.id); }
    case 'schemes': { const rows = DB.schemes.filter(s => sc.schemes.includes(s.id) && (!params.board || s.board === params.board)); return { data: rows.map(s => ({ scheme_id: s.id, board: s.board, name: s.name, standard: s.std, status: s.status })), meta: meta(Object.assign({ total: rows.length }, outside ? { note: outside } : {})) }; }
    case 'certs': return list(certs, c => certVals(c, sbx ? S.ents : null), CERT_F);
    case 'verify': { /* verification is public information: any certificate, status & validity only */
      const c = sbx ? S.certs.find(x => x.no.toUpperCase() === String(params.no || '').toUpperCase()) : findCert(params.no);
      return c ? { data: shape(VER_F, certVals(c, sbx ? S.ents : null), mode), meta: { request_id: reqId, checked_at: App.nowISO() + '+05:30' } } : nf('certificate', params.no); }
  }
  return {};
}

/* ---------- code rendering ---------- */
const hlJson = o => esc(JSON.stringify(o, null, 2)).replace(/&quot;(.*?)&quot;(\s*:)?/g, (m, s, c) => c ? `<span class="k">"${s}"</span>${c}` : `<span class="s">"${s}"</span>`);
const hlCode = src => src.split('\n').map(l => { const e = esc(l); if (/^\s*(#|\/\/)/.test(l)) return `<span class="c">${e}</span>`;
  return e.replace(/\b(import|from|const|await|async|print|for|in|if|return|curl|new|let)\b/g, '<span class="k">$1</span>').replace(/(&quot;.*?&quot;|&#39;.*?&#39;)/g, '<span class="s">$1</span>'); }).join('\n');
const snippets = (env, E, params) => {
  const qs = E.params.filter(p => p.in === 'query' && params[p.n]).map(p => `${p.n}=${enc(params[p.n])}`).join('&');
  const path = E.p.replace('{id}', enc(params.id || 'DQI-NABL-2026-000123')).replace('{no}', enc(params.no || 'NABH/H-2025-0871'));
  const url = BASE[env] + path + (qs ? '?' + qs : ''), kv = env === 'live' ? 'DQI_API_KEY' : 'DQI_SANDBOX_KEY';
  return {
    curl: `# ${E.sum}\ncurl -s "${url}" \\\n  -H "X-API-Key: $${kv}" \\\n  -H "X-Purpose: QCO compliance check"`,
    python: `# pip install requests\nimport os, requests\n\nresp = requests.get(\n    "${BASE[env] + path}",\n    params=${JSON.stringify(Object.fromEntries(E.params.filter(p => p.in === 'query' && params[p.n]).map(p => [p.n, params[p.n]])))},\n    headers={"X-API-Key": os.environ["${kv}"], "X-Purpose": "QCO compliance check"},\n    timeout=30,\n)\nif resp.status_code == 429:\n    print("Throttled, retry after", resp.headers["Retry-After"], "s")\nresp.raise_for_status()\nfor row in resp.json()["data"]${E.list ? '' : '  # single object'}:\n    print(row)`,
    javascript: `// Node 18+ or browser\nconst res = await fetch("${url}", {\n  headers: { "X-API-Key": process.env.${kv}, "X-Purpose": "QCO compliance check" }\n});\nif (res.status === 429) console.log("Retry after", res.headers.get("Retry-After"), "s");\nconst { data, meta } = await res.json();\nconsole.log(meta.access_rule, data);`
  };
};
/* small 1-second ticker for "rate limit resets in N s" labels */
setInterval(() => { document.querySelectorAll('[data-api-until]').forEach(el => { const s = Math.max(0, Math.ceil((+el.dataset.apiUntil - Date.now()) / 1000)); el.textContent = s ? s + ' s' : 'now'; if (!s && !el.dataset.done) { el.dataset.done = 1; if (App.state.role === 'api') setTimeout(App.render, 300); } }); }, 1000);
const limiter = env => { const w = RL[env], now = Date.now(), lim = env === 'live' ? acc().rate.min : 30, live = now - w.start < 60000; return { used: live ? w.n : 0, lim, throttled: live && w.n > lim, until: w.start + 60000, live }; };

/* ---------- #1, #4, #5 API documentation ---------- */
App.page('api', 'docs', {
  title: 'API Documentation', ref: '#1, #4–5',
  render() {
    const ver = App.get('api.ver', '1.2'), cur = EPS.find(e => e.id === App.get('api.doc', 'apps')) || EPS[0], sc = apiScope(), a = acc();
    const avail = e => vNum(e.since) <= vNum(ver), groups = [...new Set(EPS.map(e => e.g))];
    const ex = callApi({ env: 'sandbox', ep: cur.id, params: { id: 'DQI-NABL-2026-S00001', no: 'NABL/SBX-1000', limit: 1 }, key: SBX_KEY, log: false });
    RL.sandbox.n = Math.max(0, RL.sandbox.n - 1);   /* documentation examples are not metered */
    return `${UI.ph({ title: 'API Documentation', eyebrow: UI.golive(), sub: 'REST APIs for applications, entities, schemes and certificates. Every response follows your account’s data-access rule. OpenAPI 3.0 specification.', actions: `${UI.select('api.ver', VERSIONS.map(v => [v.v, 'v' + v.v + (v.v === '1.2' ? ' (current)' : '')]), { def: '1.2' })}${UI.btn('Download openapi.yaml', { kind: 'primary', icon: 'download', act: 'api.yaml' })}` })}
      <div class="grid g4" style="margin-bottom:16px">
        ${UI.card({ body: UI.stat('Base URL', `<span class="mono" style="font-size:13px">${BASE.live}</span>`, 'Sandbox: ' + BASE.sandbox.replace('https://', '')) })}
        ${UI.card({ body: UI.stat('Authentication', '<span class="mono" style="font-size:13px">X-API-Key</span>', 'Header · one key per environment') })}
        ${UI.card({ body: UI.stat('Rate limit', `${a.rate.min} / min`, `${App.num(a.rate.day)} calls / day · HTTP 429 with Retry-After`) })}
        ${UI.card({ body: UI.stat('Your data-access rule', esc(sc.rule.boards === '*' ? 'All Boards' : sc.rule.boards.join(' + ')), DB.FIELDS.filter(f => sc.mode(f.id) === 'hide').length + ' field groups removed from responses') })}
      </div>
      <div class="grid" style="grid-template-columns:260px minmax(0,1fr);align-items:start">
        ${UI.card({ title: 'Endpoints', body: `<div class="api-nav">${groups.map(g => `<div class="api-g">${g}</div>${EPS.filter(e => e.g === g).map(e => `<button class="${e.id === cur.id ? 'on' : ''} ${avail(e) ? '' : 'off'}" data-key="api.doc" data-tab="${e.id}" title="${esc(e.sum)}"><span class="api-meth">${e.m}</span><span class="api-path">${esc(e.p.replace('/v1', ''))}</span></button>`).join('')}`).join('')}</div>` })}
        <div class="stack">
          ${UI.card({ body: `<div class="api-ep-h"><span class="api-meth">${cur.m}</span><span class="api-path">${esc(cur.p)}</span>${UI.tag('since v' + cur.since, 'info')}${UI.tag('API Consumer ' + cur.ref, 'neutral')}${avail(cur) ? '' : UI.tag('Not in v' + ver, 'warn')}</div>
              <p class="muted" style="font-size:13.5px">${esc(cur.sum)}.${cur.id === 'verify' ? ' Returns the status and validity of any certificate number (public information); the entity name follows your field rule.' : ' Only Boards, schemes, geography, sectors and fields allowed by your account’s rule are returned; each call is logged.'}</p>
              <div class="sec-t mt">Parameters</div>${UI.table({ cls: 'dense api-fld', rows: cur.params, cols: [{ l: 'Name', r: p => esc(p.n) + (p.req ? ' <span class="faint">*</span>' : '') }, { l: 'In', r: p => p.in }, { l: 'Type', r: p => `<span class="mono">${p.t}</span>` }, { l: 'Description', r: p => esc(p.d) }] })}
              <div class="sec-t mt">Response fields</div>${UI.table({ cls: 'dense api-fld', rows: cur.fields, cols: [{ l: 'Field', r: f => esc(f.n) }, { l: 'Type', r: f => `<span class="mono">${f.t}</span>` }, { l: 'Field group', r: f => f.g ? esc(GROUP_NAME(f.g)) : '<span class="faint">always</span>' }, { l: 'Description', r: f => esc(f.d) },
                { l: 'For your account', r: f => { const m = f.g ? sc.mode(f.g) : 'show'; return m === 'hide' ? UI.chip('Removed', 'bad') : m === 'mask' ? UI.chip('Masked', 'warn') : UI.chip('Included', 'ok'); } }] })}
              <div class="sec-t mt">Responses</div><p class="hint">200 OK · 401 invalid or revoked key · 404 not visible to this account · 429 rate limit exceeded (Retry-After header)</p>` })}
          ${UI.card({ title: 'Example response · sandbox', icon: 'code', actions: UI.btn('Try it', { kind: 'soft', sm: true, icon: 'play', go: '#/api/sandbox', act: 'api.tryDoc', data: { ep: cur.id } }), body: `<pre class="code api-lg">${hlJson(ex.body)}</pre>` })}
          ${UI.card({ title: 'Change log', icon: 'history', body: `<ul class="api-cl">${VERSIONS.map(v => `<li><div><b class="mono">v${v.v}</b><div class="faint" style="font-size:12px">${App.fd(v.d)}</div></div><div>${v.v === '1.2' ? UI.tag('Current', 'ok') : ''}<ul>${v.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div></li>`).join('')}</ul>` })}
        </div>
      </div>`;
  }
});
App.act('api.tryDoc', el => { App.ui['api.ep'] = el.dataset.ep; App.go('#/api/sandbox'); });
const yamlStr = s => `'${String(s).replace(/'/g, "''")}'`;
const yType = t => t === 'date' ? 'type: string\n          format: date' : t === 'array' ? 'type: array\n          items:\n            type: string' : 'type: ' + t;
App.act('api.yaml', () => {
  const ver = App.get('api.ver', '1.2'), eps = EPS.filter(e => vNum(e.since) <= vNum(ver));
  const res = {}; eps.forEach(e => { res[e.res] = e.fields; });
  let y = `openapi: 3.0.3\ninfo:\n  title: QCI DQI Data API\n  version: ${ver}.0\n  description: ${yamlStr('Applications, entities, schemes and certificates from the QCI DQI Platform. Responses follow the data-access rule of the calling account; restricted field groups are removed (A-05).')}\n  contact:\n    name: DQI API support\n    email: dqi.api@qcin.org\nservers:\n  - url: ${BASE.live}\n    description: Production\n  - url: ${BASE.sandbox}\n    description: Sandbox (sample, non-real data)\nsecurity:\n  - ApiKey: []\npaths:\n`;
  eps.forEach(e => {
    y += `  ${e.p}:\n    get:\n      operationId: ${e.id}\n      summary: ${yamlStr(e.sum)}\n      tags:\n        - ${e.g}\n      parameters:\n        - $ref: '#/components/parameters/Purpose'\n`;
    e.params.forEach(p => { y += `        - name: ${p.n}\n          in: ${p.in}\n          required: ${p.in === 'path' ? 'true' : 'false'}\n          description: ${yamlStr(p.d)}\n          schema:\n            type: ${p.t === 'date' ? 'string\n            format: date' : p.t}\n`; });
    y += `      responses:\n        '200':\n          description: OK\n          headers:\n            X-RateLimit-Remaining:\n              schema:\n                type: integer\n          content:\n            application/json:\n              schema:\n                type: object\n                properties:\n                  data:\n${e.list ? `                    type: array\n                    items:\n                      $ref: '#/components/schemas/${e.res}'\n` : `                    $ref: '#/components/schemas/${e.res}'\n`}                  meta:\n                    $ref: '#/components/schemas/Meta'\n        '401':\n          $ref: '#/components/responses/Unauthorized'\n${e.list ? '' : `        '404':\n          $ref: '#/components/responses/NotFound'\n`}        '429':\n          $ref: '#/components/responses/TooManyRequests'\n`;
  });
  y += `components:\n  securitySchemes:\n    ApiKey:\n      type: apiKey\n      in: header\n      name: X-API-Key\n  parameters:\n    Purpose:\n      name: X-Purpose\n      in: header\n      required: false\n      description: ${yamlStr('Purpose of the call; logged with every request (System #16, consent and purpose logging)')}\n      schema:\n        type: string\n  schemas:\n`;
  Object.entries(res).forEach(([name, fields]) => { y += `    ${name}:\n      type: object\n      properties:\n`; fields.forEach(f => { y += `        ${f.n}:\n          ${yType(f.t).replace(/\n/g, '\n')}\n          description: ${yamlStr(f.d + (f.g ? ' · field group: ' + GROUP_NAME(f.g) + ' (removed when hidden by the account rule)' : ''))}\n`; }); });
  y += `    Meta:\n      type: object\n      properties:\n        request_id:\n          type: string\n        total:\n          type: integer\n        access_rule:\n          type: object\n          description: ${yamlStr('Boards, schemes, States, sectors and field groups applied to this response')}\n    Error:\n      type: object\n      properties:\n        error:\n          type: string\n        message:\n          type: string\n        retry_after:\n          type: integer\n  responses:\n    Unauthorized:\n      description: Missing, invalid or revoked API key\n      content:\n        application/json:\n          schema:\n            $ref: '#/components/schemas/Error'\n    NotFound:\n      description: Record does not exist or is outside the account rule\n      content:\n        application/json:\n          schema:\n            $ref: '#/components/schemas/Error'\n    TooManyRequests:\n      description: Rate limit exceeded\n      headers:\n        Retry-After:\n          schema:\n            type: integer\n      content:\n        application/json:\n          schema:\n            $ref: '#/components/schemas/Error'\n`;
  try { const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([y], { type: 'application/yaml' })); l.download = 'openapi.yaml'; document.body.appendChild(l); l.click(); l.remove(); } catch (e) { }
  App.toast('openapi.yaml downloaded', 'ok', `v${ver} · ${eps.length} endpoints · generate a client with openapi-generator`);
});

/* ---------- #2 Sandbox & sample code (+ try-it console, #4/#5 responses, System #16) ---------- */
let LAST = null, BURST = null;
App.page('api', 'sandbox', {
  title: 'Sandbox & Samples', ref: '#2',
  render() {
    const env = App.get('api.env', 'sandbox'), E = EPS.find(x => x.id === App.get('api.ep', 'apps')) || EPS[0], a = acc(), sc = apiScope();
    const params = { board: App.get('api.p.board', ''), scheme: App.get('api.p.scheme', ''), state: App.get('api.p.state', ''), status: App.get('api.p.status', ''), limit: App.get('api.p.limit', '5'), id: App.get('api.p.id', env === 'live' ? 'DQI-NABL-2026-000123' : 'DQI-NABL-2026-S00001'), no: App.get('api.p.no', env === 'live' ? 'NABH/H-2025-0871' : 'NABL/SBX-1000') };
    const keyK = 'api.key.' + env, key = App.get(keyK, env === 'live' ? LIVE_KEY : SBX_KEY);
    const sn = snippets(env, E, params), lang = App.get('api.lang', 'curl'), L = limiter(env);
    const qp = E.params.filter(p => p.in === 'query').map(p => p.n), pp = E.params.filter(p => p.in === 'path').map(p => p.n);
    const pf = n => n === 'board' ? UI.field({ l: 'board', k: 'api.p.board', opts: [['', '(any)']].concat(DB.boards.map(b => [b.id, b.id])), attrs: 'data-live' })
      : n === 'scheme' ? UI.field({ l: 'scheme', k: 'api.p.scheme', opts: [['', '(any)']].concat(DB.schemes.filter(s => !params.board || s.board === params.board).map(s => [s.id, s.id])) })
      : n === 'state' ? UI.field({ l: 'state', k: 'api.p.state', opts: [['', '(any)']].concat(DB.states.map(s => [s.code, s.code + ' · ' + s.name])) })
      : n === 'status' ? UI.field({ l: 'status', k: 'api.p.status', opts: [['', '(any)']].concat((E.id === 'certs' ? ['active', 'suspended', 'withdrawn', 'expired'] : ['In progress', 'Approved', 'Rejected', 'Withdrawn']).map(s => [s, s])) })
      : n === 'limit' ? UI.field({ l: 'limit', k: 'api.p.limit', v: '5', type: 'number' })
      : n === 'updated_since' ? UI.field({ l: 'updated_since', k: 'api.p.upd', type: 'date' })
      : UI.field({ l: n + ' <span class="faint">(path)</span>', k: 'api.p.' + n, v: params[n] });
    const R = LAST && LAST.env === env ? LAST : null;
    return `${UI.ph({ title: 'Sandbox & Samples', eyebrow: UI.golive(), sub: 'Test the APIs safely with sample (non-real) data. Sandbox responses use exactly the production format.' })}
      <div class="grid g-12" style="align-items:start">
        <div class="stack">
          ${UI.card({ title: 'Your keys', icon: 'key', body: `<div class="stack-8"><div class="sec-t" style="margin:0">Sandbox key</div><div class="api-key">${UI.i('key')}<span class="api-kv">${SBX_KEY}</span>${UI.btn('', { kind: 'subtle', sm: true, icon: 'copy', act: 'api.copy', data: { v: SBX_KEY }, tip: 'Copy' })}</div>
              <div class="sec-t" style="margin:8px 0 0">Production key</div><div class="api-key">${UI.i('lock')}<span class="api-kv">${a.keys.find(k => k.status === 'Active').prefix}••••••••••••</span>${UI.tag('Active', 'ok')}</div>
              <p class="hint">Keys are issued and revoked by the QCI Super Administrator (API Accounts). Sandbox data is sample data only.</p></div>` })}
          ${UI.card({ title: 'Request', icon: 'send', body: `<div class="stack-14">
              ${UI.seg('api.env', [['sandbox', 'Sandbox · sample data'], ['live', 'Production · your rule']], 'sandbox')}
              ${UI.field({ l: 'Endpoint', k: 'api.ep', opts: EPS.map(x => [x.id, x.m + ' ' + x.p]), attrs: 'data-live' })}
              <div class="form-grid">${pp.concat(qp.filter(n => n !== 'updated_since')).map(pf).join('')}</div>
              ${UI.field({ l: 'X-API-Key', k: keyK, v: key, hint: 'Edit the key to see the gateway reject it (401)' })}
              ${UI.field({ l: 'X-Purpose', k: 'api.purpose', opts: ['QCO compliance check', 'Lab recognition lookup', 'Monthly MIS'], hint: 'Logged with every call (System #16)' })}
              <div class="row" style="flex-wrap:wrap">${UI.btn('Send request', { kind: 'primary', icon: 'send', act: 'api.send' })}${UI.btn(`Send ${(env === 'live' ? a.rate.min : 30) + 10} requests`, { kind: 'ghost', icon: 'zap', act: 'api.burst', tip: 'Throttling demo: exceeds the per-minute limit' })}</div>
              <div class="hint">Limit ${L.lim} requests / minute on this key · used this minute: <b>${L.used}</b>${L.throttled ? ` · <span style="color:var(--red-ink);font-weight:600">throttled, resets in <span class="api-rs" data-api-until="${L.until}">${Math.ceil((L.until - Date.now()) / 1000)} s</span></span>` : ''}</div></div>` })}
        </div>
        <div class="stack">
          ${UI.card({ title: 'Response', icon: 'code', sub: R ? `${esc(R.url)}` : 'Send a request to see the response', body: R ? `<div class="api-status"><b class="tone-${R.code === 200 ? 'ok' : R.code === 429 ? 'bad' : 'warn'}">${R.code} ${{ 200: 'OK', 401: 'Unauthorized', 404: 'Not Found', 429: 'Too Many Requests' }[R.code] || ''}</b><span>${R.ms} ms</span><span>${R.env === 'live' ? 'production' : 'sandbox'}</span>${R.code === 200 && R.body.meta && R.body.meta.access_rule ? `<span>· rule applied: ${esc([].concat(R.body.meta.access_rule.boards).join(', '))}; removed ${esc(R.body.meta.access_rule.field_groups_removed.join(', ') || 'none')}</span>` : ''}</div>
              <div class="api-hdrs">${Object.entries(R.H).map(([k, v]) => `${esc(k)}: ${esc(v)}`).join('\n')}</div>
              ${BURST && BURST.env === env ? `<div class="callout tone-${BURST.t ? 'bad' : 'ok'}" style="margin-bottom:10px">${UI.i(BURST.t ? 'alert' : 'checkc')}<div><b>${BURST.ok} × 200 OK${BURST.t ? ` · ${BURST.t} × 429 Too Many Requests` : ''}</b><p>${BURST.t ? `The gateway throttled the calls above ${L.lim}/minute and logged the event. Calls work again when the window resets.` : 'All within the limit.'}</p><div class="api-burst">${BURST.codes.map(c => `<i class="${c === 429 ? 't' : ''}" title="${c}"></i>`).join('')}</div></div></div>` : ''}
              <pre class="code api-lg">${hlJson(R.body)}</pre>` : UI.empty('code', 'No request sent yet', 'Pick an endpoint and press “Send request”.') })}
          ${UI.card({ title: 'Sample code', icon: 'code', sub: 'For the request on the left', body: `<div class="api-tabs">${[['curl', 'curl'], ['python', 'Python'], ['javascript', 'JavaScript']].map(([k, l]) => `<button class="${lang === k ? 'on' : ''}" data-key="api.lang" data-tab="${k}">${l}</button>`).join('')}</div><pre class="code api-sm" style="border-top-left-radius:0">${hlCode(sn[lang])}</pre>
              <div class="row mt-8">${UI.btn('Copy', { kind: 'ghost', sm: true, icon: 'copy', act: 'api.copy', data: { v: sn[lang] } })}</div>` })}
        </div>
      </div>`;
  }
});
const curParams = () => { const env = App.get('api.env', 'sandbox'); return { env, ep: App.get('api.ep', 'apps'), key: App.get('api.key.' + env, env === 'live' ? LIVE_KEY : SBX_KEY), purpose: App.get('api.purpose', 'QCO compliance check'),
  params: { board: App.get('api.p.board', ''), scheme: App.get('api.p.scheme', ''), state: App.get('api.p.state', ''), status: App.get('api.p.status', ''), limit: App.get('api.p.limit', '5'), id: App.get('api.p.id', env === 'live' ? 'DQI-NABL-2026-000123' : 'DQI-NABL-2026-S00001'), no: App.get('api.p.no', env === 'live' ? 'NABH/H-2025-0871' : 'NABL/SBX-1000') } }; };
App.act('api.send', () => { const c = curParams(); BURST = null; LAST = callApi(c); App.render();
  if (LAST.code === 429) App.toast('429 Too Many Requests', 'bad', 'Retry after ' + LAST.H['Retry-After'] + ' s'); else if (LAST.code === 401) App.toast('401 Unauthorized', 'warn', 'The gateway rejected the key'); });
App.act('api.burst', el => { const c = curParams(), n = (c.env === 'live' ? acc().rate.min : 30) + 10; el.disabled = true; el.innerHTML = UI.i('refresh', 'spin') + `<span>Sending ${n}…</span>`;
  setTimeout(() => { const codes = []; let r; for (let i = 0; i < n; i++) { r = callApi(c); codes.push(r.code); } LAST = r; BURST = { env: c.env, codes, ok: codes.filter(x => x === 200).length, t: codes.filter(x => x === 429).length };
    App.render(); if (BURST.t) App.toast(`${BURST.t} requests throttled (429)`, 'bad', `Limit ${n - 10}/minute · Retry-After ${r.H['Retry-After'] || '—'} s`); }, 700); });
App.act('api.copy', el => { try { navigator.clipboard.writeText(el.dataset.v); } catch (e) { } App.toast('Copied to clipboard', 'ok'); });

/* ---------- #3 My usage ---------- */
App.page('api', 'usage', {
  title: 'My Usage', ref: '#3',
  render() {
    const a = acc(), live = a.calls.filter(c => c.env !== 'sandbox'), today = live.filter(c => c.t.startsWith(DB.TODAY)), month = live.filter(c => c.t.startsWith(DB.TODAY.slice(0, 7)));
    const errs = month.filter(c => c.code >= 400), L = limiter('live'), sbxToday = a.calls.filter(c => c.env === 'sandbox' && c.t.startsWith(DB.TODAY)).length;
    const days = Array.from({ length: 30 }, (_, i) => DB.add(DB.TODAY, i - 29)), byD = {}; live.forEach(c => { const d = c.t.slice(0, 10); byD[d] = (byD[d] || 0) + 1; });
    const codes = {}; errs.forEach(c => { codes[c.code] = (codes[c.code] || 0) + 1; });
    const sc = apiScope(), k = a.keys.find(x => x.status === 'Active');
    const ERRN = { 401: 'Invalid or revoked API key', 404: 'Record not found / outside your rule', 429: 'Rate limit exceeded (throttled)' };
    return `${UI.ph({ title: 'My Usage', eyebrow: UI.golive(), sub: `${esc(a.org)} · account ${a.id} · valid until ${App.fd(a.to)}` })}
      <div class="stack">
      ${UI.sys(`API gateway (System #16) validates the key, meters every call against the limits and logs its purpose · ${App.num(today.length)} production calls today`, live[0] ? live[0].t : DB.asOf())}
      ${L.throttled ? UI.callout('bad', `Throttled — 429 Too Many Requests until the limit resets in ${'<span class="api-rs" data-api-until="' + L.until + '">' + Math.ceil((L.until - Date.now()) / 1000) + ' s</span>'}`, `You sent more than ${L.lim} requests in this minute. Further calls return HTTP 429 with a Retry-After header until the window resets.`, 'alert')
        : UI.callout('ok', `Within limits · ${L.used} of ${L.lim} requests used this minute`, 'Calls above the per-minute or per-day limit receive HTTP 429 with a Retry-After header until the limit resets.')}
      <div class="kpis k4" style="margin-bottom:0">
        ${UI.kpi({ label: 'Calls today', value: App.num(today.length), icon: 'zap', tone: 'info', sub: `${sbxToday} sandbox calls (not counted)` })}
        ${UI.kpi({ label: 'Calls this month', value: App.num(month.length), icon: 'chart', tone: 'info', sub: 'November 2026' })}
        ${UI.kpi({ label: 'Remaining quota today', value: App.num(Math.max(0, a.rate.day - today.length)), icon: 'timer', tone: 'ok', sub: `of ${App.num(a.rate.day)} / day · ${a.rate.min} / minute` })}
        ${UI.kpi({ label: 'Errors this month', value: App.num(errs.length), icon: 'alert', tone: errs.length / Math.max(1, month.length) > .1 ? 'bad' : 'warn', sub: month.length ? App.pct(errs.length / month.length * 100) + ' of calls' : '' })}
      </div>
      <div class="grid g-21">
        ${UI.card({ title: 'Calls per day', icon: 'chart', sub: 'Production · last 30 days', body: Chart.bars({ data: days.map(d => ({ l: App.fds(d), v: byD[d] || 0 })), h: 220, label: 'Calls per day', hl: 29 }) })}
        ${UI.card({ title: 'Errors by type', icon: 'alert', sub: 'This month', flush: true, body: UI.table({ empty: 'No errors this month', rows: Object.entries(codes).sort((x, y) => y[1] - x[1]), cols: [{ l: 'HTTP', r: ([c]) => `<span class="mono">${c}</span>` }, { l: 'Meaning', r: ([c]) => esc(ERRN[c] || 'Error') }, { l: 'Calls', al: 'r', r: ([, n]) => `<b>${n}</b>` }] }) })}
      </div>
      <div class="grid g-21">
        ${UI.card({ title: 'Recent calls', icon: 'list', flush: true, body: UI.table({ cls: 'dense', rows: a.calls.slice(0, 15), cols: [
            { l: 'Time', cls: 'nw', r: c => App.fdt(c.t) }, { l: 'Endpoint', r: c => `<span class="mono" style="font-size:12px">${esc(c.ep)}</span>` },
            { l: 'Status', r: c => UI.chip(String(c.code), c.code === 200 ? 'ok' : c.code === 429 ? 'bad' : 'warn') }, { l: 'Rows', al: 'r', r: c => App.num(c.rows) }, { l: 'Latency', al: 'r', r: c => c.ms + ' ms' },
            { l: 'Purpose', r: c => esc(c.purpose) + (c.env === 'sandbox' ? ` ${UI.tag('sandbox', 'info')}` : '') }] }) })}
        ${UI.card({ title: 'Account & rule', icon: 'shield', body: `${UI.kv([['Active key', `<span class="mono">${esc(k.prefix)}••••</span>`], ['Issued', App.fd(k.created)], ['Boards', esc(sc.rule.boards === '*' ? 'All' : sc.rule.boards.join(', '))], ['Schemes', esc(sc.rule.schemes === '*' ? 'All schemes' : sc.rule.schemes.join(', '))], ['Geography', esc(sc.rule.states === '*' ? 'All India' : sc.rule.states.join(', '))], ['Sectors', esc(sc.rule.sectors === '*' ? 'All sectors' : sc.rule.sectors.join(', '))]], 1)}
            <div class="sec-t mt">Removed from every response</div><div class="row" style="flex-wrap:wrap;gap:6px">${DB.FIELDS.filter(f => sc.mode(f.id) !== 'show').map(f => UI.chip(f.name, sc.mode(f.id) === 'hide' ? 'bad' : 'warn')).join('') || '<span class="faint">None</span>'}</div>
            <p class="hint mt">Set by the QCI Super Administrator. The same rule engine applies to users and API accounts (A-DA-13).</p>` })}
      </div>
      </div>`;
  }
});

/* ---------- #6 Event subscriptions ---------- */
const EVENTS = [['application.stage_changed', 'Application stage changed'], ['certificate.issued', 'Certificate issued'], ['certificate.suspended', 'Certificate suspended'], ['certificate.withdrawn', 'Certificate withdrawn']];
let DELIV = null, WITHHELD = 0;
const payload = (ev, c) => { const sc = apiScope(); return { id: 'evt_' + (hash(ev + (c.no || c.id)) % 1e9).toString(36), type: ev, created_at: c.__t + ':00+05:30', data: c.no ? shape(CERT_F, certVals(c), sc.mode) : shape(STATUS_F, appVals(c), sc.mode) }; };
const deliveries = () => { if (DELIV) return DELIV;
  const a = acc(), sc = apiScope(), sub = a.subs[0];
  const all = DB.certs.filter(c => c.status === 'Suspended' || c.status === 'Withdrawn');
  const mine = all.filter(c => sc.certs.includes(c)); WITHHELD = all.length - mine.length;
  DELIV = mine.slice(0, 6).map((c, i) => { const t = DB.add(DB.TODAY, -i * 2 - 1) + 'T' + String(9 + i % 8).padStart(2, '0') + ':' + String(10 + i * 7 % 50).padStart(2, '0'); const ev = 'certificate.' + c.status.toLowerCase();
    const d = { id: 'DLV-' + (88120 - i * 7), sub: sub.id, ev, ref: c.no, board: c.board, t, att: [{ t, code: 200 }], status: 'Delivered', p: payload(ev, Object.assign({ __t: t }, c)) };
    if (i === 1) { d.att = [{ t, code: 503 }, { t: t.slice(0, 11) + String(+t.slice(11, 13)).padStart(2, '0') + ':' + String(Math.min(59, +t.slice(14) + 5)).padStart(2, '0'), code: 503 }, { t: t.slice(0, 11) + String(+t.slice(11, 13) + 1).padStart(2, '0') + ':' + t.slice(14), code: 200 }]; }
    return d; });
  /* one delivery currently failing and waiting for its next retry */
  const c0 = mine[6] || mine[0]; if (c0) { const t = App.nowISO(-22 * 60000); DELIV.unshift({ id: 'DLV-88127', sub: sub.id, ev: 'certificate.' + c0.status.toLowerCase(), ref: c0.no, board: c0.board, t, att: [{ t, code: 502 }, { t: App.nowISO(-17 * 60000), code: 504 }], status: 'Retrying', next: App.nowISO(8 * 60000), p: payload('certificate.' + c0.status.toLowerCase(), Object.assign({ __t: t }, c0)) }); }
  return DELIV; };
App.page('api', 'events', {
  title: 'Event Subscriptions', ref: '#6',
  render() {
    const a = acc(), list = deliveries(), sc = apiScope(), secret = App.get('api.newSecret', '');
    return `${UI.ph({ title: 'Event Subscriptions', eyebrow: UI.golive(), sub: 'Receive events on your callback URL instead of polling. Events are filtered by your account’s data-access rule; failed deliveries are retried automatically.' })}
      <div class="stack">
      ${UI.sys(`Event dispatcher sends each event only if it falls inside your rule (${esc(sc.rule.boards === '*' ? 'all Boards' : sc.rule.boards.join(' + '))}) · ${App.num(WITHHELD)} suspension / withdrawal events for other Boards were not sent to you · retries with backoff 1 min, 5 min, 30 min, 2 h, 12 h`, list[0] ? list[0].t : DB.asOf())}
      <div class="grid g-12" style="align-items:start">
        ${UI.card({ title: 'New subscription', icon: 'plus', body: `<div class="stack-14"><div class="field"><span class="lbl">Events<i class="req">*</i></span><div class="stack-8">${EVENTS.map(([id, l]) => UI.check({ k: 'api.ev.' + id, l: `${esc(l)} <span class="mono faint" style="font-size:11.5px">${id}</span>` })).join('')}</div></div>
            ${UI.field({ l: 'Callback URL', k: 'api.cb', ph: 'https://your-system.gov.in/hooks/dqi', req: true, hint: 'HTTPS only. Each delivery is signed (X-DQI-Signature, HMAC-SHA256).' })}
            ${UI.btn('Subscribe', { kind: 'primary', icon: 'check', act: 'api.sub' })}
            ${secret ? UI.callout('ok', 'Subscription created — copy your signing secret now', `<span class="mono">${esc(secret)}</span><br>It is shown only once.`, 'key') : ''}</div>` })}
        ${UI.card({ title: `My subscriptions (${a.subs.length})`, icon: 'send', flush: true, body: UI.table({ rows: a.subs, cols: [
            { l: 'Subscription', r: s => `<b class="mono">${s.id}</b><small class="mono" style="word-break:break-all">${esc(s.url)}</small>` },
            { l: 'Events', r: s => `<div class="row" style="flex-wrap:wrap;gap:4px">${s.events.map(e => UI.tag(e, 'info')).join('')}</div>` },
            { l: 'Status', r: s => UI.chip(s.status) + `<small>${s.last ? 'Last delivery ' + App.ago(s.last) : 'No deliveries yet'}</small>` },
            { l: '', al: 'r', r: s => UI.btn('Send test event', { kind: 'ghost', sm: true, icon: 'zap', act: 'api.test', data: { id: s.id } }) }] }) })}
      </div>
      ${UI.card({ title: 'Delivery log', icon: 'history', sub: 'Most recent first · only events inside your data-access rule', flush: true, body: UI.table({ rows: list, rowCls: d => d.status === 'Retrying' ? 'row-warn' : d.status === 'Failed' ? 'row-bad' : '', cols: [
          { l: 'Delivery', r: d => `<b class="mono">${d.id}</b><small>${App.fdt(d.t)} · ${d.sub}</small>` },
          { l: 'Event', r: d => `<span class="mono" style="font-size:12px">${esc(d.ev)}</span><small class="mono">${esc(d.ref)}</small>` },
          { l: 'Board', r: d => d.board ? UI.board(d.board, { sm: true }) : '—' },
          { l: 'Attempts', r: d => `<div class="row" style="gap:4px">${d.att.map(x => UI.tag(String(x.code), x.code === 200 ? 'ok' : 'bad')).join('')}</div>${d.status === 'Retrying' ? `<small>Next retry ${App.ft(d.next)}</small>` : d.att.length > 1 ? `<small>Delivered on attempt ${d.att.length}</small>` : ''}` },
          { l: 'Status', r: d => UI.chip(d.status === 'Retrying' ? 'Retrying' : d.status) },
          { l: '', al: 'r', r: d => `<div class="row" style="justify-content:flex-end;gap:6px">${d.status === 'Retrying' ? UI.btn('Retry now', { kind: 'soft', sm: true, icon: 'refresh', act: 'api.retry', data: { id: d.id } }) : ''}${UI.btn('Payload', { kind: 'ghost', sm: true, icon: 'code', act: 'api.payload', data: { id: d.id } })}</div>` }] }) })}
      </div>`;
  }
});
App.act('api.sub', () => {
  const evs = EVENTS.map(e => e[0]).filter(id => App.get('api.ev.' + id, false)), url = (App.get('api.cb', '') || '').trim();
  if (!evs.length) { App.toast('Pick at least one event', 'warn'); return; }
  if (!/^https:\/\/[^\s/]+\.[^\s]+/.test(url)) { App.toast('Enter a valid HTTPS callback URL', 'warn'); return; }
  const a = acc(), id = 'SUB-' + (12 + a.subs.length);
  a.subs.push({ id, events: evs, url, status: 'Active', last: null, fails: 0 });
  App.ui['api.newSecret'] = 'whsec_' + (hash(url + Date.now()).toString(36) + hash(id).toString(36)).slice(0, 24);
  EVENTS.forEach(e => delete App.ui['api.ev.' + e[0]]); delete App.ui['api.cb'];
  App.audit({ module: 'API subscriptions', action: 'Created event subscription', ref: id, new: evs.join(', ') });
  App.toast(`Subscription ${id} created`, 'ok', 'Matching events inside your rule will be delivered to ' + url.replace(/^https:\/\//, ''));
  App.render();
});
App.act('api.test', el => { const a = acc(), s = a.subs.find(x => x.id === el.dataset.id); const t = App.nowISO();
  deliveries().unshift({ id: 'DLV-' + (88200 + deliveries().length), sub: s.id, ev: 'ping', ref: 'test event', board: null, t, att: [{ t, code: 200 }], status: 'Delivered', p: { id: 'evt_test', type: 'ping', created_at: t + ':00+05:30', data: { message: 'Test event from DQI', subscription: s.id } } });
  s.last = t; App.toast('Test event delivered', 'ok', `200 OK from ${s.url.replace(/^https:\/\//, '')}`); App.render(); });
App.act('api.retry', el => { const d = deliveries().find(x => x.id === el.dataset.id); if (!d) return; el.disabled = true; el.innerHTML = UI.i('refresh', 'spin') + '<span>Retrying…</span>';
  setTimeout(() => { const t = App.nowISO(); d.att.push({ t, code: 200 }); d.status = 'Delivered'; delete d.next; const s = acc().subs.find(x => x.id === d.sub); if (s) s.last = t;
    App.sysAudit({ module: 'API events', action: 'Delivered event after retry', ref: d.id, old: 'Retrying', new: 'Delivered (attempt ' + d.att.length + ')' }); App.toast('Delivered on attempt ' + d.att.length, 'ok', d.ev + ' · ' + d.ref); App.render(); }, 900); });
App.act('api.payload', el => { const d = deliveries().find(x => x.id === el.dataset.id); if (!d) return;
  App.drawer({ title: d.id, sub: `${esc(d.ev)} · ${esc(d.ref)}`, width: 600, body: `<div class="stack"><div class="sec-t" style="margin:0">Payload (filtered by your rule)</div><pre class="code api-lg">${hlJson(d.p)}</pre>
    <div class="sec-t" style="margin:0">Attempts</div>${UI.timeline(d.att.map((x, i) => ({ title: `Attempt ${i + 1} · HTTP ${x.code}`, sub: x.code === 200 ? 'Accepted by your endpoint' : 'Your endpoint did not accept the event; it will be retried', t: x.t, tone: x.code === 200 ? 'ok' : 'bad', actor: 'System' })).reverse())}</div>` }); });
})();
