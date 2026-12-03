/* =====================================================================================
   Intelligence & Actions: Smart Insights (§16), Sales Opportunities engine (§17),
   Action Center + WINIT SFA preview (§19). Uses only the shared engine results.
   ===================================================================================== */
'use strict';
var IN_GROUPS = [['Qualification', 'Qualification opportunities', 'qual'], ['Loyalty', 'Loyalty opportunities', 'foc'], ['Product', 'Product opportunities', 'foc'], ['Risk', 'Risk & exception insights', 'exc']];
var IN_CONFIG_ONLY = { missing: 1, focCfg: 1, rewardExc: 1 };   // meaningful before actuals exist
function inMonth() { var c = E.curMonth(); return c >= 0 ? c : 0; }
function inRows(m) { var sc = regionScope(); return E.calcAll(m).filter(function (R) { return !sc || R.c.region === sc; }); }
function inEval(ins, rows) {
  var hit = rows.filter(function (R) { try { return ins.p(R); } catch (e) { return false; } });
  return { rows: hit, n: hit.length, v: ins.v ? E.sum(hit, function (R) { var x = ins.v(R); return x > 0 ? x : 0; }) : null, c: ins.c ? E.sum(hit, function (R) { var x = ins.c(R); return x > 0 ? x : 0; }) : null };
}
function inGroupOf(id) { var g = INS[id].g; return IN_GROUPS.filter(function (x) { return x[0] === g; })[0]; }

/* ---------------- Smart Insights ---------------- */
UI.route('insights', {
  title: 'Smart Insights',
  render: function () {
    var pre = E.curMonth() < 0, m = inMonth(), rows = inRows(m);
    var h = '<div class="page"><div class="ph"><h1>Smart Insights</h1><span class="sub">' + (pre ? 'Pre-launch — no actual sales yet' : E.MONL[m] + ' 2027 · ' + (E.period(m) === 'current' ? 'current month, day ' + E.state.scen.date[2] : 'completed month')) + ' · ' + rows.length + ' assigned customers' + (regionScope() ? ' · scope ' + regionScope() : '') + '</span><span class="sp-auto"></span><a class="btn" href="#/opps">' + ic('target') + ' Sales opportunities</a><a class="btn" href="#/actions">' + ic('task') + ' Action Center</a></div>' +
      '<div class="ask" style="margin-bottom:6px">' + ic('bulb', 16) + '<input id="inq" placeholder="Ask Loyalty Insights — e.g. Show me Platinum customers in Riyadh who are close to qualification" aria-label="Ask Loyalty Insights"><button class="btn pri" data-act="inAsk">Ask</button></div>' +
      '<div id="inres"></div><div class="xs mut" style="margin-bottom:8px">Rule-based natural-language filters (no live AI backend). Examples: ' + NL_EXAMPLES.slice(0, 5).map(function (q) { return '<a data-act="inEx">' + esc(q.replace(/^Show me /, '')) + '</a>'; }).join(' · ') + '</div>';
    if (pre) h += '<div class="infobox" style="margin-bottom:8px">' + ic('cal') + '<div><b>Insights need actual sales.</b> At this reporting date every 2027 month is a future period, so no underperformance or opportunity insights are produced. Only configuration insights for January are listed below.</div></div>';
    IN_GROUPS.forEach(function (g) {
      var list = INSIGHTS.filter(function (i) { return i.g === g[0] && (!pre || IN_CONFIG_ONLY[i.id]); });
      if (!list.length) return;
      h += '<h3 style="font-size:13px;margin:10px 0 5px">' + g[1] + '</h3><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px">';
      list.forEach(function (ins) {
        var r = inEval(ins, g[0] === 'Risk' ? rows : rows.filter(function (R) { return R.c.eligible; }));   // same population the tile opens
        h += '<div class="ins' + (r.n ? '' : ' zero') + '" data-act="inOpen" data-id="' + ins.id + '" data-m="' + m + '" role="button" tabindex="0" title="Open the filtered customer list">' +
          '<div class="row sp"><span class="t">' + esc(ins.n) + '</span><span class="n">' + fN(r.n) + '</span></div>' +
          '<div class="row sm ink2" style="gap:12px">' + (r.v !== null ? '<span>SAR <b>' + compact(r.v) + '</b></span>' : '') + (r.c !== null ? '<span><b>' + fN(r.c) + '</b> cases</span>' : '') + '<span class="mut">customers</span></div>' +
          '<div class="w">' + esc(ins.why) + '</div><div class="w"><b>Next:</b> ' + esc(ins.act) + '</div></div>';
      });
      h += '</div>';
    });
    if (!pre) {
      var top = rows.filter(function (R) { return R.eligible && R.opp.total > 0; }).sort(function (a, b) { return oppScore(b) - oppScore(a); }).slice(0, 10);
      h += '<div class="split" style="margin-top:12px"><div class="card"><div class="hd">Top recommendations <span class="lt">by priority score</span><span class="sp-auto"></span><a class="sm" href="#/opps">All opportunities →</a></div><div class="bd" style="padding:0"><table class="t"><tr><th class="num">Score</th><th>Customer</th><th>Why</th><th>Next action</th><th></th></tr>' +
        top.map(function (R) { return '<tr class="click" data-act="openCust" data-c="' + R.c.c + '" data-m="' + m + '"><td class="num b">' + oppScore(R) + '</td><td>' + tier(R.tier) + ' ' + esc(R.c.n.slice(0, 30)) + '</td><td class="sm" style="white-space:normal">' + esc(R.opp.why) + '</td><td class="sm" style="white-space:normal">' + esc(R.opp.actions[0] || '') + '</td><td><button class="btn sm" data-act="inTask1" data-c="' + R.c.c + '" data-m="' + m + '">+ Task</button></td></tr>'; }).join('') +
        (top.length ? '' : '<tr><td colspan="5" class="empty">No open opportunities.</td></tr>') + '</table></div></div>' + inSummary(rows, m) + '</div>';
    }
    return h + '</div>';
  },
  after: function () { var i = document.getElementById('inq'); if (i) { i.addEventListener('keydown', function (e) { if (e.key === 'Enter') ACT.inAsk(); }); i.addEventListener('input', function () { inPreview(i.value); }); } }
});
function inSummary(rows, m) {
  var ids = INSIGHTS.filter(function (i) { return i.g !== 'Risk'; });
  function biggest(set) { var best = null; ids.forEach(function (i) { var r = inEval(i, set); if (r.n && (!best || r.n > best.n)) best = { id: i.id, n: r.n, v: r.v }; }); return best; }
  function tbl(title, key, vals, fn) {
    return '<tr><th colspan="4" style="background:#e9eef5">' + title + '</th></tr>' + vals.map(function (v) {
      var set = rows.filter(function (R) { return fn(R) === v; }); if (!set.length) return ''; var b = biggest(set);
      return '<tr' + (b ? ' class="click" data-act="inOpenSeg" data-id="' + b.id + '" data-k="' + key + '" data-v="' + esc(v) + '" data-m="' + m + '"' : '') + '><td>' + esc(v) + '</td><td class="num">' + set.length + '</td><td>' + (b ? esc(INS[b.id].n) : '<span class="mut">—</span>') + '</td><td class="num">' + (b ? b.n : '') + '</td></tr>';
    }).join('');
  }
  return '<div class="card"><div class="hd">Biggest insight by segment <span class="lt">click to open</span></div><div class="bd" style="padding:0"><table class="t"><tr><th>Segment</th><th class="num">Customers</th><th>Largest opportunity insight</th><th class="num">Affected</th></tr>' +
    tbl('Region', 'region', E.regions, function (R) { return R.c.region; }) + tbl('Membership tier', 'tier', ['Platinum', 'Gold', 'Silver', 'Blue'], function (R) { return R.tier; }) + '</table></div></div>';
}
function inPreview(q) {
  var el = document.getElementById('inres'); if (!el) return; if (!q.trim()) { el.innerHTML = ''; return; }
  var r = parseNL(q);
  el.innerHTML = r.unknown ? '<div class="warnbox" style="margin-bottom:6px">' + ic('warn') + '<div>Not understood. Supported: tiers, depots, regions, Focused SKU names, “no sales”, “close to qualification”, “missing only one/two Focused SKU”, “likely to miss”, “All SKU but not Focused”, “qualified last month but not this month”, “less than SAR N to qualify”, “more than N% Focused”, “top N … highest opportunity”.</div></div>'
    : '<div class="okbox" style="margin-bottom:6px">' + ic('check') + '<div>Will filter: ' + r.understood.map(function (u) { return '<span class="chip2" style="padding-right:9px">' + esc(u) + '</span>'; }).join(' ') + ' — press Enter or Ask.</div></div>';
}
ACT.inEx = function (el) { var i = document.getElementById('inq'); i.value = 'Show me ' + el.textContent; inPreview(i.value); i.focus(); };
ACT.inAsk = function () {
  var q = (document.getElementById('inq').value || '').trim(); if (!q) return; var r = parseNL(q);
  if (r.unknown) { inPreview(q); return; }
  audit('Ask Loyalty Insights', q);
  openList({ f: r.f, kpi: r.kpi, smart: r.smart, sort: r.sort || undefined, view: r.view || undefined, m: E.curMonth() >= 0 ? E.curMonth() : S.month });
};
ACT.inOpen = function (el) {
  var id = el.dataset.id, g = inGroupOf(id);
  audit('Smart insight opened', INS[id].n);
  openList({ smart: id, f: g[0] !== 'Risk' ? { eligible: 'Eligible' } : {}, m: +el.dataset.m, view: g[2] });
};
ACT.inOpenSeg = function (el) { var id = el.dataset.id, g = inGroupOf(id), f = { eligible: 'Eligible' }; f[el.dataset.k] = [el.dataset.v]; openList({ smart: id, f: f, m: +el.dataset.m, view: g[2] }); };
function inTaskModal(codes, m) {
  if (typeof taskModal === 'function') taskModal({ codes: codes, m: m });
  else toast('Follow-up form not available in this build');
}
ACT.inTask1 = function (el, ev) { ev.stopPropagation(); inTaskModal([el.dataset.c], +el.dataset.m); };

/* ---------------- Sales Opportunities (Customer Opportunity Engine) ---------------- */
S.inOpp = S.inOpp || { tier: '', region: '', min: 0, page: 1 }; S.inSel = S.inSel || {};
var IN_W = [['prox', 'Proximity to qualification', 'How close the customer is to 100% (and qualified customers rank higher for loyalty follow-up)'], ['skus', 'Few pending Focused SKUs', 'Qualified customers with only 1–2 pending SKUs are quick wins'],
  ['tier', 'Membership tier', 'Platinum › Gold › Silver › Blue'], ['reward', 'Potential reward value', 'Unearned reward still available this month (capped at SAR 50k)'], ['days', 'Remaining selling days', 'More days left = more time to act']];
function inHist(R) { var h = R.c.h25[R.m]; if (!(h > 0) || R.period === 'future') return null; var fr = R.period === 'current' ? E.state.scen.date[2] / E.dim(R.m) : 1; return R.net / (h * fr); }
function inOppRows(m) {
  var o = S.inOpp;
  return inRows(m).filter(function (R) { return R.eligible && R.period !== 'future' && R.opp.total > 0 && (!o.tier || R.tier === o.tier) && (!o.region || R.c.region === o.region); })
    .map(function (R) { return { R: R, s: oppScore(R) }; }).filter(function (x) { return x.s >= (o.min || 0); }).sort(function (a, b) { return b.s - a.s || b.R.opp.total - a.R.opp.total; });
}
UI.route('opps', {
  title: 'Sales Opportunities',
  render: function () {
    var pre = E.curMonth() < 0, m = inMonth(), o = S.inOpp, w = S.weights;
    var h = '<div class="page"><div class="ph"><h1>Sales Opportunities</h1><span class="sub">Customer opportunity engine · ' + E.MONL[m] + ' 2027' + (pre ? '' : ' · ' + (E.period(m) === 'current' ? 'day ' + E.state.scen.date[2] + ' of ' + E.dim(m) : 'completed month')) + '</span><span class="sp-auto"></span><a class="btn" href="#/insights">' + ic('bulb') + ' Smart insights</a></div>';
    if (pre) return h + '<div class="infobox">' + ic('cal') + '<div><b>No opportunities before the program starts.</b> Opportunities are calculated from actual sales against targets; at this reporting date all 2027 months are future periods. Switch the demo scenario to Mid-Month Monitoring to see the engine.</div></div></div>';
    var rows = inOppRows(m), pages = Math.max(1, Math.ceil(rows.length / 50)); if (o.page > pages) o.page = pages;
    var pg = rows.slice((o.page - 1) * 50, o.page * 50), nsel = Object.keys(S.inSel).length;
    var tot = E.sum(rows, function (x) { return x.R.opp.total; });
    h += '<div class="sgrid2" style="margin-bottom:8px"><div class="card"><div class="hd">Ranking criteria <span class="lt">weights — configurable</span><span class="sp-auto"></span><button class="btn sm" data-act="inWReset">Defaults</button></div><div class="bd"><div style="display:grid;grid-template-columns:repeat(5,1fr);gap:10px">' +
      IN_W.map(function (x) { return '<label class="f" title="' + esc(x[2]) + '">' + x[1] + '<input type="range" min="0" max="50" step="5" value="' + w[x[0]] + '" data-chg="inWeight" data-k="' + x[0] + '" aria-label="' + x[1] + ' weight"><span class="xs b">' + w[x[0]] + '</span></label>'; }).join('') +
      '</div><div class="xs mut" style="margin-top:4px">Score 0–100 = weighted blend of the criteria (weights are normalised). <b>Historical purchasing pattern</b> is shown as “vs LY” (net sales ÷ same month 2025, pro-rated) to explain recommendations; it is not yet weighted — planned once 2026 SKU history is loaded.</div></div></div>' +
      '<div class="card"><div class="hd">Population</div><div class="bd"><div class="kv"><span>Customers with opportunity</span><span>' + fN(rows.length) + '</span><span>Total remaining opportunity</span><span>SAR ' + f0(tot) + '</span><span>Pending Focused SKU cases</span><span>' + fN(E.sum(rows, function (x) { return x.R.foc.sumGap; })) + '</span><span>Unearned reward potential</span><span>SAR ' + f0(E.sum(rows, function (x) { return x.R.opp.potentialReward; })) + '</span></div>' +
      (rows.length && !rows[0].R.opp.additive ? '<div class="warnbox" style="margin-top:6px">' + ic('warn') + '<div>Under the current calculation policy the qualification, All SKU and Focused SKU gaps <b>overlap</b> — they are not additive.</div></div>' : '<div class="note" style="margin-top:6px">Current policy: incremental, mutually exclusive components — qualification gap, All SKU gap and Focused SKU gap values are additive.</div>') + '</div></div></div>' +
      '<div class="tb"><select class="inp" data-chg="inOppF" data-k="tier"><option value="">All tiers</option>' + ['Platinum', 'Gold', 'Silver', 'Blue'].map(function (t) { return '<option' + (o.tier === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select>' +
      '<select class="inp" data-chg="inOppF" data-k="region"><option value="">All regions</option>' + E.regions.map(function (t) { return '<option' + (o.region === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select>' +
      '<label class="row sm">Min score <input class="inp" type="number" min="0" max="100" style="width:64px" value="' + (o.min || 0) + '" data-chg="inOppF" data-k="min"></label><span class="sp-auto"></span>' +
      (nsel ? '<span class="sm b">' + nsel + ' selected</span><button class="btn sm pri" data-act="inBulkTask">' + ic('task') + ' Create follow-ups</button><button class="btn sm ghost" data-act="inClrSel">Clear</button>' : '') +
      '<button class="btn sm" data-act="inOppExport">' + ic('dl') + ' Export</button></div>' +
      '<div class="card" style="overflow:auto"><table class="t"><tr><th><input type="checkbox" data-chg="inSelAll" aria-label="Select page"></th><th class="num">Score</th><th>Customer</th><th>Tier</th><th>Depot</th><th class="num">Qual. %</th><th class="num">SAR to qualify</th><th class="num">All SKU gap SAR</th><th>Pending Focused SKUs (cases)</th><th class="num">Days left</th><th class="num">Req. SAR/day</th><th class="num">Req. cases/day</th><th class="num">Potential reward</th><th class="num">vs LY</th><th>Why recommended</th><th>Recommended next action</th></tr>' +
      pg.map(function (x) {
        var R = x.R, op = R.opp, hi = inHist(R);
        return '<tr class="click" data-act="inRow" data-c="' + R.c.c + '"><td data-stop="1"><input type="checkbox" data-chg="inSel" data-c="' + R.c.c + '"' + (S.inSel[R.c.c] ? ' checked' : '') + '></td><td class="num b">' + x.s + '</td><td><span class="cname">' + esc(R.c.n.slice(0, 34)) + '</span> <span class="mut xs">' + R.c.c + '</span></td><td>' + tier(R.tier) + '</td><td>' + esc(R.c.d) + '</td>' +
          '<td class="num">' + pctH(R.qualPct, R.period) + '</td><td class="num">' + (op.qualGap > 0 ? sar(op.qualGap) : '<span class="pc-g">0</span>') + '</td><td class="num">' + (op.allGap > 0 ? sar(op.allGap) : '—') + '</td>' +
          '<td class="sm" style="white-space:normal;min-width:180px">' + (op.skus.length ? op.skus.map(function (s) { return esc(s.name) + ' <b>' + fN(s.cases) + '</b>'; }).join('<br>') : (R.foc.configured ? '<span class="pc-g">none</span>' : '<span class="mut">plan not configured</span>')) + '</td>' +
          '<td class="num">' + (R.proj ? R.proj.remaining : 0) + '</td><td class="num">' + (R.proj && R.proj.required ? sar(R.proj.required) : '—') + '</td><td class="num">' + (R.proj && R.proj.reqCases ? fN(R.proj.reqCases) : '—') + '</td>' +
          '<td class="num">' + sar(op.potentialReward) + '</td><td class="num">' + (hi === null ? '—' : '<span class="' + (hi < 0.8 ? 'pc-r' : hi >= 1 ? 'pc-g' : '') + '">' + pc(hi, 0) + '</span>') + '</td>' +
          '<td class="sm" style="white-space:normal;min-width:170px">' + esc(op.why) + (op.additive ? '' : ' <span class="pill p-a" title="Components overlap under the current policy">overlap — not additive</span>') + '</td><td class="sm" style="white-space:normal;min-width:200px">' + esc(op.actions[0] || '') + (op.actions.length > 1 ? ' <span class="mut">+' + (op.actions.length - 1) + ' more</span>' : '') + '</td></tr>';
      }).join('') + (pg.length ? '' : '<tr><td colspan="16"><div class="empty">No customers match.</div></td></tr>') + '</table></div>' +
      '<div class="gfoot"><span>' + fN(rows.length) + ' customers ranked</span><span class="sp-auto"></span><button class="btn sm" data-act="inOppPg" data-p="' + (o.page - 1) + '"' + (o.page <= 1 ? ' disabled' : '') + '>‹</button><span>Page ' + o.page + ' / ' + pages + '</span><button class="btn sm" data-act="inOppPg" data-p="' + (o.page + 1) + '"' + (o.page >= pages ? ' disabled' : '') + '>›</button></div></div>';
    return h;
  }
});
CHG.inWeight = function (el) { S.weights[el.dataset.k] = +el.value; save(); rerender(); };
ACT.inWReset = function () { S.weights = { prox: 35, skus: 20, tier: 20, reward: 15, days: 10 }; save(); rerender(); };
CHG.inOppF = function (el) { var k = el.dataset.k; S.inOpp[k] = k === 'min' ? +el.value || 0 : el.value; S.inOpp.page = 1; rerender(); };
ACT.inOppPg = function (el) { S.inOpp.page = +el.dataset.p; rerender(); };
ACT.inRow = function (el, ev) { if (ev.target.closest('[data-stop],input,button,a')) return; openCustomer(el.dataset.c, inMonth()); };
CHG.inSel = function (el) { if (el.checked) S.inSel[el.dataset.c] = 1; else delete S.inSel[el.dataset.c]; rerender(); };
CHG.inSelAll = function (el) { var rows = inOppRows(inMonth()).slice((S.inOpp.page - 1) * 50, S.inOpp.page * 50); rows.forEach(function (x) { if (el.checked) S.inSel[x.R.c.c] = 1; else delete S.inSel[x.R.c.c]; }); rerender(); };
ACT.inClrSel = function () { S.inSel = {}; rerender(); };
ACT.inBulkTask = function () { inTaskModal(Object.keys(S.inSel), inMonth()); };
ACT.inOppExport = function () {
  var m = inMonth(), rows = inOppRows(m);
  exportCSV('sales-opportunities-' + E.MON[m] + '2027.csv', ['Score', 'Code', 'Customer', 'Tier', 'Depot', 'Qualification %', 'SAR to qualify', 'All SKU gap SAR', 'Pending SKUs', 'Days left', 'Required SAR/day', 'Potential reward SAR', 'Additive', 'Why', 'Next action'],
    rows.map(function (x) { var R = x.R, op = R.opp; return [x.s, R.c.c, R.c.n, R.tier, R.c.d, R.qualPct === null ? '' : (R.qualPct * 100).toFixed(2) + '%', Math.round(op.qualGap), Math.round(op.allGap), op.skus.map(function (s) { return s.name + ' ' + s.cases; }).join('; '), R.proj ? R.proj.remaining : '', R.proj && R.proj.required ? Math.round(R.proj.required) : '', Math.round(op.potentialReward), op.additive ? 'yes' : 'no (overlap)', op.why, op.actions.join(' | ')]; }));
};

/* ---------------- Action Center ---------------- */
S.inTab = S.inTab || 'All'; S.inTSel = S.inTSel || {};
function inTaskRow(t) { var c = E.byCode[t.code]; return c ? E.calc(c, t.m) : null; }
function inProgress(t, R) {
  if (!R || !t.base || R.period === 'future') return '<span class="mut">—</span>';
  var dn = (R.net || 0) - (t.base.net || 0), dq = (R.qualPct || 0) - (t.base.qualPct || 0), dc = (R.foc.elig || 0) - (t.base.focE || 0);
  if (Math.abs(dn) < 1 && Math.abs(dc) < 0.5) return '<span class="mut sm">no new sales since task</span>';
  return '<span class="sm">' + (dn >= 0 ? '+' : '') + 'SAR ' + f0(dn) + ' · ' + (dq >= 0 ? '+' : '') + (dq * 100).toFixed(1) + ' pts' + (Math.abs(dc) >= 0.5 ? ' · ' + (dc >= 0 ? '+' : '') + fN(dc) + ' cs' : '') + '</span>';
}
function inTasksFiltered() { return S.tasks.filter(function (t) { var c = E.byCode[t.code]; if (regionScope() && c && c.region !== regionScope()) return false; return S.inTab === 'All' || taskStatus(t) === S.inTab; }); }
UI.route('actions', {
  title: 'Action Center',
  render: function () {
    var tabs = ['All', 'Open', 'In Progress', 'Overdue', 'Completed', 'Cancelled'];
    var cnt = {}; S.tasks.forEach(function (t) { var s = taskStatus(t); cnt[s] = (cnt[s] || 0) + 1; });
    var list = inTasksFiltered().slice().sort(function (a, b) { var p = { High: 0, Medium: 1, Low: 2 }; return (a.due < b.due ? -1 : a.due > b.due ? 1 : 0) || p[a.priority] - p[b.priority]; });
    var nsel = Object.keys(S.inTSel).length;
    var h = '<div class="page"><div class="ph"><h1>Action Center</h1><span class="sub">Sales-team follow-ups · ' + S.tasks.length + ' tasks · reporting date ' + E.repDate() + '</span><span class="sp-auto"></span>' +
      '<button class="btn" data-act="inGen"' + (E.curMonth() < 0 ? ' disabled title="Needs actual sales (program not started)"' : '') + '>' + ic('bulb') + ' Generate follow-ups from top opportunities</button><button class="btn" data-act="inTaskExport">' + ic('dl') + ' Export</button></div>' +
      '<div class="infobox" style="margin-bottom:8px">' + ic('info') + '<div>Task assignment is <b>simulated in this browser</b>. No emails, WhatsApp or SMS messages are sent. In production these tasks flow to WINIT SFA (see preview below).</div></div>' +
      '<div class="vtabs" role="tablist">' + tabs.map(function (t) { return '<button role="tab" class="' + (S.inTab === t ? 'on' : '') + '" data-act="inTab" data-v="' + t + '">' + t + ' <span class="mut xs">' + (t === 'All' ? S.tasks.length : cnt[t] || 0) + '</span></button>'; }).join('') +
      '<span class="sp-auto"></span>' + (nsel ? '<div class="row"><span class="sm b">' + nsel + ' selected</span><button class="btn sm" data-act="inBulkSt" data-v="In Progress">Start</button><button class="btn sm pri" data-act="inBulkSt" data-v="Completed">Complete</button><button class="btn sm" data-act="inBulkSt" data-v="Cancelled">Cancel</button><button class="btn sm ghost" data-act="inTClr">Clear</button></div>' : '') + '</div>' +
      '<div class="card" style="border-top:0;border-radius:0 0 5px 5px;overflow:auto"><table class="t"><tr><th><input type="checkbox" data-chg="inTSelAll" aria-label="Select all"></th><th>Customer</th><th>Month</th><th>Assigned to</th><th>Recommended action</th><th class="num">Remaining opp. SAR</th><th>Remaining SKU quantities</th><th>Due</th><th>Priority</th><th>Status</th><th>Sales progress since task</th><th></th></tr>' +
      list.map(function (t) {
        var R = inTaskRow(t), st = taskStatus(t), c = E.byCode[t.code];
        return '<tr><td><input type="checkbox" data-chg="inTSel" data-id="' + t.id + '"' + (S.inTSel[t.id] ? ' checked' : '') + '></td><td><a data-act="openCust" data-c="' + t.code + '" data-m="' + t.m + '">' + esc(c ? c.n.slice(0, 30) : t.code) + '</a> <span class="xs mut">' + t.code + '</span></td><td>' + E.MON[t.m] + '</td>' +
          '<td>' + esc(t.assignee) + '<div class="xs mut">' + esc(t.assigneeRole || '') + '</div></td><td class="sm" style="white-space:normal;min-width:180px;max-width:260px">' + esc(t.action) + (t.notes ? '<div class="xs mut">' + esc(t.notes) + '</div>' : '') + '</td>' +
          '<td class="num">' + (R ? sar(R.opp.total) : '—') + '</td><td class="xs" style="white-space:normal;min-width:150px;max-width:220px">' + (R && R.opp.skus.length ? R.opp.skus.map(function (s) { return esc(s.name.replace(' (all 1L WM SKUs)', '')) + ' <b>' + fN(s.cases) + '</b>'; }).join(' · ') : '<span class="mut">—</span>') + '</td>' +
          '<td class="nowrap' + (st === 'Overdue' ? ' pc-r' : '') + '">' + t.due + '</td><td>' + '<span class="pill ' + ({ High: 'p-r', Medium: 'p-a', Low: 'p-n' }[t.priority] || 'p-n') + '">' + esc(t.priority) + '</span>' + '</td><td>' + pill(st) + '</td><td>' + inProgress(t, R) + '</td>' +
          '<td class="nowrap">' + (st === 'Open' || st === 'Overdue' ? '<button class="btn sm" data-act="inSt" data-id="' + t.id + '" data-v="In Progress">Start</button>' : '') + (st !== 'Completed' && st !== 'Cancelled' ? '<button class="btn sm" data-act="inSt" data-id="' + t.id + '" data-v="Completed">Complete</button>' : '') +
          '<button class="btn sm" data-act="inEdit" data-id="' + t.id + '">Edit</button><button class="btn sm" data-act="inNote" data-id="' + t.id + '">Note</button><button class="btn sm ghost" data-act="inHist" data-id="' + t.id + '" title="History">' + ic('hist', 12) + '</button>' +
          (st !== 'Completed' && st !== 'Cancelled' ? '<button class="btn sm ghost" data-act="inSt" data-id="' + t.id + '" data-v="Cancelled" title="Cancel task">' + ic('x', 12) + '</button>' : '') + '<button class="btn sm ghost" data-act="inDel" data-id="' + t.id + '" title="Delete">🗑</button></td></tr>';
      }).join('') + (list.length ? '' : '<tr><td colspan="12"><div class="empty">No follow-up tasks' + (S.inTab !== 'All' ? ' with status ' + S.inTab : '') + '. Create them from the customer list, a scorecard, Sales Opportunities, or with “Generate follow-ups”.</div></td></tr>') + '</table></div>' +
      inSfa() + '</div>';
    return h;
  }
});
ACT.inTab = function (el) { S.inTab = el.dataset.v; S.inTSel = {}; rerender(); };
CHG.inTSel = function (el) { if (el.checked) S.inTSel[el.dataset.id] = 1; else delete S.inTSel[el.dataset.id]; rerender(); };
CHG.inTSelAll = function (el) { inTasksFiltered().forEach(function (t) { if (el.checked) S.inTSel[t.id] = 1; else delete S.inTSel[t.id]; }); rerender(); };
ACT.inTClr = function () { S.inTSel = {}; rerender(); };
function inFind(id) { return S.tasks.filter(function (t) { return t.id === id; })[0]; }
function inHistPush(t, txt) { t.history = t.history || []; t.history.push({ ts: new Date().toISOString(), rep: E.repDate(), user: S.role, txt: txt }); }
function inSetStatus(t, v) { var old = taskStatus(t); t.status = v; inHistPush(t, 'Status ' + old + ' → ' + v); audit('Follow-up ' + v.toLowerCase(), t.action, t.code); }
ACT.inSt = function (el) { var t = inFind(el.dataset.id); if (!t) return; inSetStatus(t, el.dataset.v); save(); toast('Task ' + el.dataset.v.toLowerCase()); rerender(); };
ACT.inBulkSt = function (el) { var n = 0; Object.keys(S.inTSel).forEach(function (id) { var t = inFind(id); if (t && t.status !== 'Completed' && t.status !== 'Cancelled') { inSetStatus(t, el.dataset.v); n++; } }); S.inTSel = {}; save(); toast(n + ' task(s) updated'); rerender(); };
ACT.inDel = function (el) { var t = inFind(el.dataset.id); if (!t) return; confirmBox('Delete follow-up', 'Delete the task for <b>' + esc((E.byCode[t.code] || {}).n || t.code) + '</b>? This cannot be undone (an audit entry is kept).', 'Delete', function () { S.tasks = S.tasks.filter(function (x) { return x.id !== t.id; }); audit('Follow-up deleted', t.action, t.code); save(); rerender(); }, true); };
ACT.inEdit = function (el) {
  var t = inFind(el.dataset.id); if (!t) return; var c = E.byCode[t.code] || {};
  var people = E.uniq([c.salesman + '|Salesman', c.supervisor + '|Supervisor', t.assignee + '|' + t.assigneeRole]);
  modal('Edit follow-up', '<div class="fgrid"><label class="f full">Assign to<select class="inp" id="inEA">' + people.map(function (p) { var a = p.split('|'); return '<option value="' + esc(p) + '"' + (a[0] === t.assignee ? ' selected' : '') + '>' + esc(a[0]) + ' (' + esc(a[1]) + ')</option>'; }).join('') + '</select></label>' +
    '<label class="f">Due date<input class="inp" type="date" id="inED" value="' + t.due + '"></label><label class="f">Priority<select class="inp" id="inEP">' + ['High', 'Medium', 'Low'].map(function (p) { return '<option' + (t.priority === p ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select></label>' +
    '<label class="f full">Recommended action<textarea class="inp" id="inEX" rows="2">' + esc(t.action) + '</textarea></label></div>',
    '<button class="btn" data-act="closeModal">Cancel</button><button class="btn pri" data-act="inEditSave" data-id="' + t.id + '">Save</button>');
};
ACT.inEditSave = function (el) {
  var t = inFind(el.dataset.id); var a = document.getElementById('inEA').value.split('|'), d = document.getElementById('inED').value, p = document.getElementById('inEP').value, x = document.getElementById('inEX').value.trim();
  var ch = []; if (a[0] !== t.assignee) ch.push('reassigned to ' + a[0]); if (d && d !== t.due) ch.push('due ' + t.due + ' → ' + d); if (p !== t.priority) ch.push('priority ' + t.priority + ' → ' + p); if (x && x !== t.action) ch.push('action updated');
  t.assignee = a[0]; t.assigneeRole = a[1]; if (d) t.due = d; t.priority = p; if (x) t.action = x;
  if (ch.length) { inHistPush(t, ch.join('; ')); audit('Follow-up edited', ch.join('; '), t.code); }
  save(); closeModal(); rerender();
};
ACT.inNote = function (el) { modal('Add note', '<textarea class="inp" id="inNT" rows="4" style="width:100%" placeholder="e.g. Customer agreed to an extra order on Thursday"></textarea>', '<button class="btn" data-act="closeModal">Cancel</button><button class="btn pri" data-act="inNoteSave" data-id="' + el.dataset.id + '">Add note</button>'); };
ACT.inNoteSave = function (el) { var t = inFind(el.dataset.id), v = document.getElementById('inNT').value.trim(); if (!v) return; t.notes = v; inHistPush(t, 'Note: ' + v); audit('Follow-up note', v, t.code); save(); closeModal(); rerender(); };
ACT.inHist = function (el) { var t = inFind(el.dataset.id); drawer('Task history', '<div class="sm mut" style="margin-bottom:8px">' + esc(t.action) + '</div><div class="tl">' + (t.history || []).slice().reverse().map(function (x) { return '<div class="e"><b>' + esc(x.txt) + '</b><div class="xs mut">' + esc(x.user) + ' · ' + x.ts.slice(0, 16).replace('T', ' ') + ' · reporting date ' + x.rep + '</div></div>'; }).join('') + '<div class="e"><b>Created</b><div class="xs mut">' + esc(t.createdBy || '') + ' · reporting date ' + t.created + '</div></div></div>', '', 'narrow'); };
ACT.inGen = function () {
  var m = inMonth(), open = {}; S.tasks.forEach(function (t) { if (t.m === m && t.status !== 'Completed' && t.status !== 'Cancelled') open[t.code] = 1; });
  var top = inRows(m).filter(function (R) { return R.eligible && R.period !== 'future' && R.opp.total > 0 && !open[R.c.c]; }).sort(function (a, b) { return oppScore(b) - oppScore(a); }).slice(0, 10);
  var rd = E.state.scen.date, due = new Date(Date.UTC(rd[0], rd[1], rd[2] + 3)).toISOString().slice(0, 10);
  top.forEach(function (R, i) {
    var t = { id: 'T-' + Date.now().toString(36) + '-' + i, code: R.c.c, m: m, action: R.qualified ? 'Complete remaining loyalty targets' : 'Reach 100% monthly qualification (SAR ' + f0(R.opp.qualGap) + ' more)', rec: R.opp.actions.slice(),
      assignee: R.tier === 'Platinum' || R.tier === 'Gold' ? R.c.supervisor : R.c.salesman, assigneeRole: R.tier === 'Platinum' || R.tier === 'Gold' ? 'Supervisor' : 'Salesman', due: due, priority: oppScore(R) >= 70 ? 'High' : oppScore(R) >= 50 ? 'Medium' : 'Low',
      notes: R.opp.why, status: 'Open', created: E.repDate(), createdBy: S.role + ' (generated)', history: [], base: { net: R.net || 0, allE: R.all.eligible || 0, focE: R.foc.elig || 0, qualPct: R.qualPct || 0 } };
    S.tasks.push(t);
  });
  audit('Follow-ups generated', top.length + ' tasks from top opportunities (' + E.MON[m] + ')'); save(); toast(top.length ? top.length + ' follow-ups created' : 'No new opportunities without an open task'); rerender();
};
ACT.inTaskExport = function () {
  exportCSV('follow-up-tasks.csv', ['Task', 'Code', 'Customer', 'Month', 'Assignee', 'Role', 'Action', 'Due', 'Priority', 'Status', 'Created', 'Notes'],
    inTasksFiltered().map(function (t) { return [t.id, t.code, (E.byCode[t.code] || {}).n, E.MON[t.m], t.assignee, t.assigneeRole, t.action, t.due, t.priority, taskStatus(t), t.created, t.notes || '']; }));
};

/* ---------------- WINIT SFA preview (future integration) ---------------- */
function inSfa() {
  var m = inMonth(), firstTask = S.tasks.filter(function (t) { return t.status !== 'Completed' && t.status !== 'Cancelled'; })[0];
  var code = S.inSfa || (firstTask ? firstTask.code : '43000382'); var c = E.byCode[code] || E.byCode['43000382'];
  var R = E.calc(c, firstTask && code === firstTask.code ? firstTask.m : m), fut = R.period === 'future', op = R.opp;
  var cands = E.uniq(['43000382'].concat(S.tasks.map(function (t) { return t.code; }))).filter(function (x) { return E.byCode[x]; });
  var phone = '<div class="phone"><div class="row sp" style="margin-bottom:6px"><b style="font-size:12px">WINIT SFA · Customer visit</b><span class="xs mut">' + E.repDate() + '</span></div>' +
    '<div class="card" style="margin-bottom:6px"><div class="bd"><b>' + esc(c.n) + '</b><div class="xs mut">' + c.c + ' · ' + esc(c.d) + ' · ' + tier(R.tier) + '</div></div></div>' +
    '<div class="card" style="margin-bottom:6px"><div class="bd"><div class="row sp"><span class="sm">Loyalty ' + E.MON[R.m] + '</span>' + pill(R.qStatus) + '</div>' +
    (fut ? '<div class="sm" style="margin-top:4px">Target SAR ' + sar(R.qualTarget) + ' (month not started)</div>' : bar(R.qualPct || 0, { marker: true, max: Math.max(1, R.qualPct || 0) }) +
      '<div class="kv" style="margin-top:5px"><span>Achievement</span><span>' + pc(R.qualPct) + '</span><span>Gap to qualify</span><span>SAR ' + sar(op.qualGap) + '</span><span>All SKU gap</span><span>SAR ' + sar(R.eligible ? R.all.gap : null) + '</span><span>Days left</span><span>' + (R.proj ? R.proj.remaining : 0) + '</span><span>Potential reward</span><span>SAR ' + sar(op.potentialReward) + '</span></div>') + '</div></div>' +
    '<div class="card"><div class="hd" style="padding:5px 8px">Recommended additional order</div><div class="bd" style="padding:4px 8px">' +
    (op.skus.length ? op.skus.map(function (s) { return '<div class="row sp sm"><span>' + esc(s.name) + '</span><b>' + fN(s.cases) + ' cs</b></div>'; }).join('') : '<div class="sm mut">' + (fut ? 'Plan only — no order recommendation yet' : R.foc.configured ? 'All Focused SKUs achieved' : 'Focused SKU plan not configured') + '</div>') +
    (op.allGap > 0 && !fut ? '<div class="row sp sm"><span>Any SKU (All SKU top-up)</span><b>SAR ' + sar(op.allGap) + '</b></div>' : '') +
    (op.qualGap > 0 && !fut ? '<div class="row sp sm"><span>To reach qualification</span><b>SAR ' + sar(op.qualGap) + '</b></div>' : '') +
    '<button class="btn pri sm" style="width:100%;justify-content:center;margin-top:6px" disabled>Add to order (preview)</button></div></div></div>';
  return '<div class="card" style="margin-top:12px"><div class="hd">' + ic('phone') + ' WINIT SFA preview <span class="pill p-a">Preview of future integration — not live</span><span class="sp-auto"></span><label class="row sm">Customer <select class="inp" data-chg="inSfa">' + cands.map(function (x) { return '<option value="' + x + '"' + (x === c.c ? ' selected' : '') + '>' + esc(E.byCode[x].n.slice(0, 34)) + '</option>'; }).join('') + '</select></label></div>' +
    '<div class="bd"><div class="split"><div>' + phone + '</div><div class="col"><div class="note">When a salesman opens this customer in the WINIT Salesman app, the loyalty opportunity calculated by this platform would appear on the visit screen: qualification status, remaining gaps, Focused SKU case gaps, potential reward and a recommended additional order. Values shown here come from the same calculation engine as the scorecard.</div>' +
    '<table class="t"><tr><th>Future integration</th><th>Use</th></tr>' + [['WINIT Van Sales', 'Show gaps & recommended lines while invoicing on the van'], ['WINIT Pre-Sales', 'Pre-fill the order with the pending Focused SKU cases'], ['WINIT Supervisor', 'Joint-visit list of high-value customers not yet qualified'],
      ['Recommended Sales Order', 'Feed What-If minimum purchase into the suggested order'], ['Smart Call Plan', 'Prioritise visits by opportunity score and remaining days'], ['Task Management', 'Sync follow-up tasks and completion status both ways']].map(function (r) { return '<tr><td><b>' + r[0] + '</b></td><td class="sm" style="white-space:normal">' + r[1] + '</td></tr>'; }).join('') + '</table>' +
    '<div class="xs mut">Not implemented in the prototype: no data leaves this browser.</div></div></div></div></div>';
}
CHG.inSfa = function (el) { S.inSfa = el.value; rerender(); };
