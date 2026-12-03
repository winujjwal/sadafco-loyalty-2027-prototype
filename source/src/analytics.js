/* =====================================================================================
   Analytics screens: Program Overview (§24), Annual Performance Matrix (§14),
   Focused SKU Performance (§15), Region & Depot (§20), Membership Tier (§21).
   All figures come from the shared engine (E.calc / E.agg) — no screen-specific formulas.
   ===================================================================================== */
'use strict';
var TIERS = ['Platinum', 'Gold', 'Silver', 'Blue', 'Red'];
function anScope(rows) { var sc = regionScope(); return sc ? rows.filter(function (R) { return R.c.region === sc; }) : rows; }
function anRows(m, elig) { return anScope(E.calcAll(m)).filter(function (R) { return !elig || R.c.eligible; }); }
function anMonthsUpTo() { var out = []; for (var m = 0; m < 12; m++) if (E.period(m) !== 'future') out.push(m); return out; }
function anRatio(n, d) { return d ? n / d : null; }
function anPctCell(x, fut) { return fut || x === null || x === undefined ? dash() : pctH(x, E.period(S.month)) + minibar(x); }
var AN_CSS = '<style>.an-wrap table.t th{white-space:normal;vertical-align:bottom;line-height:1.2}</style>';
function anScopeNote() { var sc = regionScope(); return sc ? ' · <span class="pill p-b">Scope: ' + sc + ' region</span>' : ''; }
function anRedeemed() { var r = redList(); return E.sum(r, function (x) { return +(x.amount || x.sar || x.value || 0) || 0; }); }
/** sums for a set of engine rows (Σactual ÷ Σtarget for every ratio) */
function anSum(rows, fut) {
  var a = E.agg(rows);
  a.surplus = E.sum(rows, function (R) { return R.surplus || 0; });
  a.focCfg = rows.filter(function (R) { return R.foc.configured; }).length;
  a.focBuyers = rows.filter(function (R) { return R.foc.configured && R.foc.net > 0; }).length;
  a.prov = E.sum(rows, function (R) { return /Provisional|Under Review/.test(R.reward.state) ? R.reward.earned || 0 : 0; });
  a.appr = E.sum(rows, function (R) { return R.reward.state === 'Approved' ? R.reward.earned || 0 : 0; });
  a.fut = fut;
  return a;
}

/* ============================ 1. PROGRAM OVERVIEW ============================ */
UI.route('overview', {
  title: 'Program Overview',
  render: function () {
    var m = S.month, fut = E.period(m) === 'future', all = anRows(m), el = all.filter(function (R) { return R.c.eligible; });
    var a = anSum(el, fut), asg = all.length;
    var months = anMonthsUpTo();
    // program-to-date rewards (all non-future months, eligible customers)
    var budget = E.sum(E.customers.filter(function (c) { return c.eligible && (!regionScope() || c.region === regionScope()); }), function (c) { return c.w; });
    var prov = 0, appr = 0, ur = 0;
    months.forEach(function (mm) { anRows(mm, true).forEach(function (R) { var e = R.reward.earned || 0; if (R.reward.state === 'Approved') appr += e; else if (R.reward.state === 'Provisional') prov += e; else if (R.reward.state === 'Under Review') ur += e; }); });
    var red = anRedeemed(), earnedTot = prov + appr + ur;
    function T(l, v, s, drill, cls) { return '<div class="stat' + (drill ? ' click" data-act="anDrill" data-d="' + esc(JSON.stringify(drill)) + '"' : '"') + ' title="' + esc(l) + (drill ? ' — click to open the customer list' : '') + '"><div class="l">' + l + '</div><div class="v ' + (cls || '') + '">' + v + '</div><div class="s">' + (s || '&nbsp;') + '</div></div>'; }
    var E1 = { eligible: 'Eligible' };
    var h = '<div class="page"><div class="ph"><h1>Program Overview</h1><span class="sub">Executive dashboard · ' + E.MONL[m] + ' 2027 · reward-eligible population (' + el.length + ' of ' + asg + ' assigned)' + anScopeNote() + '</span><span class="sp-auto"></span>' +
      '<button class="btn" data-act="openSources">' + ic('info') + ' Data &amp; assumptions</button></div>' + monthNav(m) +
      (fut ? '<div class="infobox" style="margin-top:6px">' + ic('cal') + '<div><b>' + E.MONL[m] + ' is a future period.</b> Planned targets and reward budget only — achievement is shown as “—”.</div></div>' : '') +
      '<h4 style="margin:10px 0 4px">Participation &amp; performance — ' + E.MON[m] + '</h4><div class="split4" style="grid-template-columns:repeat(6,1fr)">' +
      T('Assigned customers', fN(asg), el.length + ' reward-eligible', { f: {}, m: m }) +
      T('Active purchasing', fut ? '—' : fN(a.active), fut ? 'future month' : 'eligible customers with invoices', fut ? null : { f: E1, kpi: 'active', m: m }) +
      T('Program participation rate', fut ? '—' : pc(anRatio(a.active, a.n)), 'active ÷ reward-eligible', fut ? null : { f: E1, kpi: 'active', m: m }) +
      T('Qualification rate', fut ? '—' : pc(a.qrate), fut ? '' : a.qualified + ' qualified of ' + a.withTarget + ' with target', fut ? null : { f: E1, kpi: 'qualified', m: m }, fut ? '' : pcls(a.qrate)) +
      T('Full loyalty completion rate', fut ? '—' : pc(anRatio(a.full, a.withTarget)), fut ? '' : a.full + ' fully achieved', fut ? null : { f: E1, kpi: 'full', m: m }) +
      T('Sales achievement', fut ? '—' : pc(a.ach), 'Σ actual ÷ Σ qualification target', fut ? null : { f: E1, m: m }, fut ? '' : pcls(a.ach)) +
      T('Sales above qualification targets', fut ? '—' : 'SAR ' + compact(a.surplus), '<span title="Sum of qualification surplus. This is NOT incremental sales attributable to the program — attribution needs a baseline / control group.">Not program-attributable ⓘ</span>', fut ? null : { f: E1, kpi: 'qualified', m: m, view: 'qual' }) +
      T('Focused SKU penetration', fut ? '—' : pc(anRatio(a.focBuyers, a.focCfg)), fut ? '' : (a.focCfg ? a.focBuyers + ' of ' + a.focCfg + ' with a Focused plan bought any Focused SKU' : 'no Focused SKU plan this month'), fut || !a.focCfg ? null : { f: E1, m: m, view: 'foc' }) +
      T('All SKU achievement', fut ? '—' : pc(a.allPct), 'Σ eligible ÷ Σ All SKU target', fut ? null : { f: E1, m: m, view: 'all' }) +
      T('Focused volume achievement', fut ? '—' : pc(a.focPct), 'Σ eligible cases ÷ Σ target cases', fut ? null : { f: E1, m: m, view: 'foc' }) +
      T('No-sales customers', fut ? '—' : fN(a.noSales), 'target, no invoices', fut ? null : { f: E1, kpi: 'noSales', m: m }) +
      T('Remaining opportunity', fut ? '—' : 'SAR ' + compact(a.opp), 'qualification + loyalty gaps', fut ? null : { f: E1, kpi: 'opp', m: m, view: 'opp' }) +
      '</div>' +
      '<h4 style="margin:10px 0 4px">Rewards &amp; budget — program to date ' + src('unc', 'Partial-achievement reward rule is a demo assumption') + '</h4><div class="split4" style="grid-template-columns:repeat(6,1fr)">' +
      T('Planned reward budget', 'SAR ' + compact(budget), 'Σ customer wallets (workbook, SAR 4.6M total)') +
      T('Provisional earned', 'SAR ' + compact(prov + ur), 'current month + under review') +
      T('Approved reward liability', 'SAR ' + compact(appr), 'closed / approved months') +
      T('Redeemed rewards', 'SAR ' + compact(red), redList().length ? redList().length + ' redemptions' : 'no redemptions recorded') +
      T('Reward utilisation', pc(anRatio(red, appr)), 'redeemed ÷ approved') +
      T('Remaining reward budget', 'SAR ' + compact(budget - earnedTot), 'budget − earned (provisional + approved)') + '</div>';
    // trends
    var tr = E.MON.map(function (mn, i) { var p = E.period(i); if (p === 'future') return { label: mn, v: 0, q: 0, fut: true }; var x = anSum(anRows(i, true)); return { label: mn, v: x.ach || 0, q: x.qualified, qr: x.qrate || 0, fut: false }; });
    h += '<div class="split" style="margin-top:10px"><div class="card"><div class="hd">Monthly sales achievement <span class="lt">Σ actual ÷ Σ target · future months blank</span></div><div class="bd">' +
      barChart(tr.map(function (t) { return { label: t.label, v: t.fut ? 0 : t.v, color: t.v >= 1 ? '#2f9a5e' : '#1f5fbf' }; }), { pct: true, h: 130, max: Math.max(1.2, Math.max.apply(null, tr.map(function (t) { return t.v; }))), label: 'Monthly achievement' }) +
      '</div></div><div class="card"><div class="hd">Qualified customers per month <span class="lt">quarterly: ' + [0, 1, 2, 3].map(function (q) { var s = 0, any = false; for (var i = q * 3; i < q * 3 + 3; i++) if (!tr[i].fut) { s += tr[i].q; any = true; } return 'Q' + (q + 1) + ' ' + (any ? s : '—'); }).join(' · ') + '</span></div><div class="bd">' +
      barChart(tr.map(function (t) { return { label: t.label, v: t.fut ? 0 : t.q, color: '#13315c' }; }), { h: 130, label: 'Qualified customers' }) + '</div></div></div>';
    // tier & region compact tables
    function mini(groups, key, label) {
      return '<table class="t"><tr><th>' + label + '</th><th class="num">Customers</th><th class="num">Target SAR</th><th class="num">Actual SAR</th><th class="num">Achievement</th><th class="num">Qualified</th><th class="num">Full</th></tr>' +
        groups.map(function (g) { var rs = el.filter(function (R) { return (key === 'tier' ? R.tier : R.c.region) === g; }); if (!rs.length) return ''; var x = anSum(rs);
          var d = { f: { eligible: 'Eligible' }, m: m }; d.f[key] = [g];
          return '<tr class="click" data-act="anDrill" data-d="' + esc(JSON.stringify(d)) + '"><td>' + (key === 'tier' ? tier(g) : esc(g)) + '</td><td class="num">' + rs.length + '</td><td class="num">' + sar(x.target) + '</td><td class="num">' + (fut ? '—' : sar(x.net)) + '</td><td class="num">' + anPctCell(x.ach, fut) + '</td><td class="num">' + (fut ? '—' : x.qualified) + '</td><td class="num">' + (fut ? '—' : x.full) + '</td></tr>'; }).join('') + '</table>';
    }
    h += '<div class="split" style="margin-top:10px"><div class="card"><div class="hd">Membership tier performance <a class="sm" style="margin-left:auto" href="#/tiers">Details →</a></div><div class="bd">' + mini(TIERS, 'tier', 'Tier') + '</div></div>' +
      '<div class="card"><div class="hd">Region performance ' + src('dem') + '<a class="sm" style="margin-left:auto" href="#/regions">Details →</a></div><div class="bd">' + mini(E.regions, 'region', 'Region') + '</div></div></div>';
    // consistency & reactivation
    var done = months.filter(function (mm) { return E.period(mm) === 'completed'; });
    var cons = { all: [], some: [], none: [] };
    if (done.length) anRows(done[0], true).forEach(function (R0) { var n = done.filter(function (mm) { return E.calc(R0.c, mm).qualified; }).length; (n === done.length ? cons.all : n ? cons.some : cons.none).push(R0.c.c); });
    var react = [];
    if (!fut && m > 0 && E.period(m - 1) !== 'future') el.forEach(function (R) { var p = E.calc(R.c, m - 1); if (p.qualTarget > 0 && p.invCount === 0 && R.invCount > 0) react.push(R.c.c); });
    h += '<div class="split3" style="margin-top:10px"><div class="card"><div class="hd">Customer consistency <span class="lt">' + (done.length ? 'completed months: ' + done.map(function (x) { return E.MON[x]; }).join(', ') : 'no completed months yet') + '</span></div><div class="bd">' +
      (done.length ? '<table class="t"><tr><td>Qualified in every completed month</td><td class="num b pc-g">' + cons.all.length + '</td></tr><tr><td>Qualified in some months (intermittent)</td><td class="num b pc-a">' + cons.some.length + '</td></tr><tr><td>Not qualified in any completed month</td><td class="num b pc-r">' + cons.none.length + '</td></tr></table><div class="xs mut" style="margin-top:4px">See the <a href="#/matrix">Annual Performance Matrix</a> for the month-by-month pattern.</div>' : '<div class="mut sm">Consistency is measured once at least one month is completed.</div>') + '</div></div>' +
      '<div class="card"><div class="hd">Customer reactivation</div><div class="bd">' + (fut || m === 0 || E.period(m - 1) === 'future' ? '<div class="mut sm">Needs a previous month with actuals.</div>' :
        '<div class="big">' + react.length + '</div><div class="sm ink2">customers with no sales in ' + E.MON[m - 1] + ' who purchased in ' + E.MON[m] + '</div>' + (react.length ? '<div class="xs" style="margin-top:4px">' + react.slice(0, 6).map(function (c) { return '<a data-act="openCust" data-c="' + c + '" data-m="' + m + '">' + esc(E.byCode[c].n) + '</a>'; }).join(' · ') + (react.length > 6 ? ' …' : '') + '</div>' : '')) + '</div></div>' +
      '<div class="card"><div class="hd">Program ROI ' + src('unc', 'Not calculated') + '</div><div class="bd sm"><div class="warnbox" style="margin-bottom:6px">' + ic('warn') + '<div>ROI is <b>not calculated</b>: the required data is not available in the prototype.</div></div>' +
        'Required before ROI can be reported:<ul style="margin:4px 0 0;padding-left:16px"><li>Agreed sales baseline / control group to measure <i>attributable</i> incremental sales</li><li>Contribution margin by SKU / channel</li><li>Actual reward cost (approved and redeemed) incl. fulfilment cost</li><li>Program operating cost</li></ul></div></div></div>';
    return h + '</div>';
  }
});
ACT.anDrill = function (el) { var d = JSON.parse(el.dataset.d); openList(d); };

/* ============================ 2. ANNUAL PERFORMANCE MATRIX ============================ */
var AN_METRICS = {
  qual: { n: 'Monthly qualification %', pct: true, v: function (R) { return R.qualPct; }, num: function (R) { return R.net || 0; }, den: function (R) { return R.qualTarget || 0; } },
  all: { n: 'All SKU achievement %', pct: true, v: function (R) { return R.qualified ? R.all.pct : (R.all.target ? 0 : null); }, num: function (R) { return R.all.eligible || 0; }, den: function (R) { return R.all.target || 0; } },
  foc: { n: 'Focused SKU achievement %', pct: true, v: function (R) { return R.foc.configured ? (R.qualified ? R.foc.aggPct : 0) : null; }, num: function (R) { return R.foc.elig || 0; }, den: function (R) { return R.foc.targetCases || 0; } },
  overall: { n: 'Overall loyalty completion', pct: true, v: function (R) { return R.overall; }, num: function (R) { return (R.overall || 0) * (R.t.lt || 0); }, den: function (R) { return R.overall === null || R.overall === undefined ? 0 : R.t.lt || 0; } },
  sales: { n: 'Actual sales SAR', v: function (R) { return R.net; }, plan: function (R) { return R.qualTarget || 0; } },
  reward: { n: 'Earned rewards SAR', v: function (R) { return R.reward.earned; }, plan: function (R) { return R.reward.max || 0; } },
  opp: { n: 'Remaining opportunity SAR', v: function (R) { return R.opp.total; } }
};
function anMx() { S.matrix = S.matrix || {}; var x = S.matrix; x.metric = x.metric || 'qual'; x.page = x.page || 1; x.f = x.f || {}; x.q = x.q || ''; x.sort = x.sort || 'code'; if (x.elig === undefined) x.elig = true; return x; }
function anCellCls(R) {
  if (R.period === 'future') return 'c-f';
  if (R.t.missing) return 'c-w';
  if (R.dataPending && !R.qualified) return 'c-w';
  if (R.full) return 'c-g2';
  if (R.qualified) return 'c-g';
  if (R.noSales) return 'c-n';
  if (R.period === 'current') return 'c-a';
  if (!(R.qualTarget > 0)) return 'c-n';
  return 'c-r';
}
function anMatrixRows() {
  var x = anMx(), scope = regionScope(), q = x.q.toLowerCase();
  var cs = E.customers.filter(function (c) {
    if (!c.assigned) return false; if (x.elig && !c.eligible) return false; if (scope && c.region !== scope) return false;
    var f = x.f; if (f.region && c.region !== f.region) return false; if (f.depot && c.d !== f.depot) return false; if (f.tier && c.t !== f.tier) return false; if (f.salesman && c.salesman !== f.salesman) return false; if (f.supervisor && c.supervisor !== f.supervisor) return false;
    if (q && c.n.toLowerCase().indexOf(q) < 0 && c.c.indexOf(q) < 0) return false; return true;
  });
  var M = AN_METRICS[x.metric], months = anMonthsUpTo();
  return cs.map(function (c) {
    var Rs = E.MON.map(function (_, m) { return E.calc(c, m); });
    var act = Rs.filter(function (R) { return R.period !== 'future'; });
    var o = { c: c, Rs: Rs, nq: act.filter(function (R) { return R.qualified; }).length, ns: act.filter(function (R) { return R.noSales; }).length };
    if (M.pct) { var n = E.sum(act, M.num), d = E.sum(act, M.den); o.ytd = d ? n / d : null; var dFY = E.sum(Rs, M.den === AN_METRICS.overall.den ? function (R) { return R.t.lt || 0; } : (x.metric === 'qual' ? function (R) { return R.qualTarget || 0; } : x.metric === 'all' ? function (R) { return R.all.target || 0; } : function (R) { return R.foc.targetCases || 0; })); o.fy = dFY ? n / dFY : null; }
    else { o.ytd = act.length ? E.sum(act, function (R) { return M.v(R) || 0; }) : null; o.fy = M.plan ? E.sum(Rs, M.plan) : null; }
    var vals = act.filter(function (R) { return R.period === 'completed'; }).map(function (R) { return M.v(R); }).filter(function (v) { return v !== null && v !== undefined; });
    o.trend = vals.length >= 2 ? vals[vals.length - 1] - vals[0] : 0;
    return o;
  });
}
UI.route('matrix', {
  title: 'Annual Performance Matrix',
  render: function () {
    var x = anMx(), M = AN_METRICS[x.metric], rows = anMatrixRows();
    var sorters = { code: function (a, b) { return a.c.c < b.c.c ? -1 : 1; }, name: function (a, b) { return a.c.n < b.c.n ? -1 : 1; }, mq: function (a, b) { return b.nq - a.nq; }, lq: function (a, b) { return a.nq - b.nq; },
      ns: function (a, b) { return b.ns - a.ns; }, decl: function (a, b) { return a.trend - b.trend; }, ytd: function (a, b) { return (b.ytd || -1) - (a.ytd || -1); }, ytdL: function (a, b) { return (a.ytd === null ? 9e15 : a.ytd) - (b.ytd === null ? 9e15 : b.ytd); } };
    rows.sort(sorters[x.sort] || sorters.code);
    var pages = Math.max(1, Math.ceil(rows.length / 50)); if (x.page > pages) x.page = pages; var pg = rows.slice((x.page - 1) * 50, x.page * 50);
    var cs = E.customers.filter(function (c) { return c.assigned; });
    function sel(k, label, opts) { return '<select class="inp" data-chg="anMxF" data-k="' + k + '" aria-label="' + label + '"><option value="">' + label + ': all</option>' + opts.map(function (o) { return '<option' + (x.f[k] === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>'; }
    function uq(fn) { return E.uniq(cs.map(fn)).filter(Boolean).sort(); }
    var fmtV = function (v) { return v === null || v === undefined ? '—' : M.pct ? pc(v, 0) : compact(v); };
    var h = '<div class="page"><div class="ph"><h1>Annual Performance Matrix</h1><span class="sub">All customers × 12 months · ' + esc(M.n) + anScopeNote() + '</span><span class="sp-auto"></span>' +
      '<button class="btn" data-act="anMxExport">' + ic('dl') + ' Export</button></div>' +
      '<div class="tb"><div class="seg">' + Object.keys(AN_METRICS).map(function (k) { return '<button class="' + (x.metric === k ? 'on' : '') + '" data-act="anMxMetric" data-k="' + k + '">' + AN_METRICS[k].n.replace(' achievement', '').replace('Monthly ', '') + '</button>'; }).join('') + '</div></div>' +
      '<div class="tb"><input class="inp" data-search placeholder="Search customer…" value="' + esc(x.q) + '" data-chg="anMxQ" style="width:200px">' +
      sel('region', 'Region', uq(function (c) { return c.region; })) + sel('depot', 'Depot', uq(function (c) { return x.f.region && c.region !== x.f.region ? null : c.d; })) + sel('tier', 'Tier', TIERS) + sel('salesman', 'Salesman', uq(function (c) { return c.salesman; })) + sel('supervisor', 'Supervisor', uq(function (c) { return c.supervisor; })) +
      '<label class="row sm"><input type="checkbox" data-chg="anMxElig"' + (x.elig ? ' checked' : '') + '> Reward-eligible only</label>' +
      '<label class="row sm">Sort <select class="inp" data-chg="anMxSort">' + [['code', 'Customer code'], ['name', 'Customer name'], ['mq', 'Most months qualified'], ['lq', 'Fewest months qualified'], ['ns', 'Most no-sales months'], ['decl', 'Declining performance'], ['ytd', 'YTD highest'], ['ytdL', 'YTD lowest']].map(function (o) { return '<option value="' + o[0] + '"' + (x.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<button class="btn ghost" data-act="anMxClear">Clear</button></div>' +
      '<div class="legend" style="margin-bottom:6px"><span><i class="c-g2"></i>Fully achieved</span><span><i class="c-g"></i>Qualified</span><span><i class="c-a"></i>Current month, in progress</span><span><i class="c-r"></i>Completed, not qualified</span><span><i class="c-n"></i>No sales / no target</span><span><i class="c-w"></i>Missing target / data pending</span><span><i class="c-f" style="border:1px solid #dde3ec"></i>Future month</span><span>🔒 closed month</span></div>' +
      '<div class="gridwrap" style="border-top:1px solid var(--line);border-radius:5px 5px 0 0;max-height:calc(100vh - 290px)"><table class="g hm"><thead><tr class="hd" style="top:0"><th class="fz" style="left:0;top:0;width:76px;min-width:76px">Code</th><th class="fz" style="left:76px;top:0;width:220px;min-width:220px;--w:220px">Customer</th><th style="top:0">Tier</th><th style="top:0">Depot</th>' +
      E.MON.map(function (mn, i) { var cl = E.closure(i); return '<th class="num" style="top:0;text-align:center" title="' + E.MONL[i] + ': ' + E.period(i) + ' · ' + cl + '">' + mn + (cl === 'Closed' ? ' 🔒' : E.period(i) === 'current' ? ' •' : '') + '</th>'; }).join('') +
      '<th class="num" style="top:0" title="Year to date: ' + (M.pct ? 'Σ actual ÷ Σ target of months to date' : 'sum of months to date') + '">YTD</th><th class="num" style="top:0" title="' + (M.pct ? 'Σ actual to date ÷ full-year target' : 'Full-year planned value') + '">' + (M.pct ? 'vs FY target' : 'FY plan') + '</th><th class="num" style="top:0">Months qualified</th></tr></thead><tbody>';
    if (!pg.length) h += '<tr><td colspan="19"><div class="empty">No customers match.</div></td></tr>';
    pg.forEach(function (o) {
      h += '<tr><td class="fz" style="left:0;width:76px"><span class="mut">' + o.c.c + '</span></td><td class="fz" style="left:76px;--w:220px;width:220px"><span class="cname lnk" data-act="openCust" data-c="' + o.c.c + '" data-m="' + Math.max(0, E.curMonth()) + '" title="' + esc(o.c.n) + '">' + esc(o.c.n) + '</span></td><td>' + tier(o.c.t) + '</td><td>' + esc(o.c.d) + '</td>' +
        o.Rs.map(function (R, i) { var cls = anCellCls(R), v = R.period === 'future' ? null : M.v(R);
          var tt = E.MONL[i] + ': ' + R.custStatus + (R.qualPct !== null && R.qualPct !== undefined && R.period !== 'future' ? ' · qualification ' + pc(R.qualPct) : '');
          return '<td class="cell ' + cls + '" data-act="anMxCell" data-c="' + o.c.c + '" data-m="' + i + '" title="' + esc(tt) + ' — open scorecard">' + (R.period === 'future' ? '—' : R.t.missing ? '!' : fmtV(v)) + '</td>'; }).join('') +
        '<td class="num b">' + fmtV(o.ytd) + '</td><td class="num">' + fmtV(o.fy) + '</td><td class="num">' + o.nq + ' / ' + anMonthsUpTo().length + '</td></tr>';
    });
    // totals: Σ over filtered rows
    var mths = anMonthsUpTo();
    h += '</tbody><tfoot><tr class="t2"><td class="fz" style="left:0"></td><td class="fz" style="left:76px">All filtered (' + rows.length + ')</td><td></td><td></td>' + E.MON.map(function (_, i) {
      if (E.period(i) === 'future') return '<td class="num mut">—</td>';
      var Rs = rows.map(function (o) { return o.Rs[i]; });
      if (M.pct) { var d = E.sum(Rs, M.den); return '<td class="num">' + (d ? pc(E.sum(Rs, M.num) / d, 0) : '—') + '</td>'; }
      return '<td class="num">' + compact(E.sum(Rs, function (R) { return M.v(R) || 0; })) + '</td>'; }).join('') +
      (function () { var Rs = []; rows.forEach(function (o) { mths.forEach(function (i) { Rs.push(o.Rs[i]); }); }); if (M.pct) { var d = E.sum(Rs, M.den); return '<td class="num">' + (d ? pc(E.sum(Rs, M.num) / d) : '—') + '</td>'; } return '<td class="num">' + compact(E.sum(Rs, function (R) { return M.v(R) || 0; })) + '</td>'; })() +
      '<td></td><td class="num">' + E.sum(rows, function (o) { return o.nq; }) + '</td></tr></tfoot></table></div>' +
      '<div class="gfoot"><span><b>' + rows.length + '</b> customers · page ' + x.page + ' / ' + pages + '</span><span class="sp-auto"></span><button class="btn sm" data-act="anMxPg" data-p="' + (x.page - 1) + '" ' + (x.page <= 1 ? 'disabled' : '') + '>‹ Prev</button><button class="btn sm" data-act="anMxPg" data-p="' + (x.page + 1) + '" ' + (x.page >= pages ? 'disabled' : '') + '>Next ›</button></div>' +
      '<p class="xs mut">Percent columns: YTD = Σ actual ÷ Σ target for months to date (never an average of monthly percentages); “vs FY target” compares actuals to date with the full-year target and is not a YTD achievement. Overall completion is weighted by each month’s loyalty target. Click any cell to open that customer’s scorecard for the month.</p></div>';
    return h;
  }
});
ACT.anMxMetric = function (el) { anMx().metric = el.dataset.k; save(); rerender(); };
ACT.anMxCell = function (el) { openCustomer(el.dataset.c, +el.dataset.m, 'monthly'); };
ACT.anMxPg = function (el) { anMx().page = +el.dataset.p; rerender(); };
ACT.anMxClear = function () { var x = anMx(); x.f = {}; x.q = ''; x.page = 1; save(); rerender(); };
CHG.anMxF = function (el) { var x = anMx(); if (el.value) x.f[el.dataset.k] = el.value; else delete x.f[el.dataset.k]; if (el.dataset.k === 'region') delete x.f.depot; x.page = 1; save(); rerender(); };
CHG.anMxQ = function (el) { var x = anMx(); x.q = el.value.trim(); x.page = 1; save(); rerender(); };
CHG.anMxElig = function (el) { anMx().elig = el.checked; anMx().page = 1; save(); rerender(); };
CHG.anMxSort = function (el) { anMx().sort = el.value; save(); rerender(); };
ACT.anMxExport = function () {
  var x = anMx(), M = AN_METRICS[x.metric], rows = anMatrixRows();
  exportCSV('annual-matrix-' + x.metric + '.csv', ['Code', 'Customer', 'Tier', 'Region', 'Depot'].concat(E.MON).concat(['YTD', M.pct ? 'vs FY target' : 'FY plan', 'Months qualified']),
    rows.map(function (o) { return [o.c.c, o.c.n, o.c.t, o.c.region, o.c.d].concat(o.Rs.map(function (R) { if (R.period === 'future') return ''; var v = M.v(R); return v === null || v === undefined ? '' : M.pct ? (v * 100).toFixed(2) + '%' : Math.round(v); }))
      .concat([o.ytd === null ? '' : M.pct ? (o.ytd * 100).toFixed(2) + '%' : Math.round(o.ytd), o.fy === null ? '' : M.pct ? (o.fy * 100).toFixed(2) + '%' : Math.round(o.fy), o.nq]); }));
  audit('Export', 'Annual matrix (' + M.n + ', ' + rows.length + ' rows)');
};

/* ============================ 3. FOCUSED SKU PERFORMANCE ============================ */
function anSkuF() { S.anSkuF = S.anSkuF || {}; return S.anSkuF; }
function anSkuRows(m, ignore) {
  var f = anSkuF();
  return anRows(m, true).filter(function (R) { var c = R.c;
    return (!f.region || c.region === f.region) && (!f.depot || c.d === f.depot) && (!f.tier || R.tier === f.tier) && (!f.salesman || c.salesman === f.salesman) && (!f.supervisor || c.supervisor === f.supervisor) && (!f.qs || R.qStatus === f.qs); });
}
function anSkuAgg(rows, name, fut) {
  var a = { name: name, n: 0, target: 0, gross: 0, ret: 0, net: 0, elig: 0, ach: 0, notAch: 0, noBuy: 0, gap: 0, ppc: (E.FOCUS_LINES[name] || {}).ppc || 0, codes: (E.FOCUS_LINES[name] || { codes: [] }).codes, items: {}, cust: [] };
  rows.forEach(function (R) { R.foc.lines.forEach(function (l) { if (l.name !== name) return;
    a.n++; a.target += l.targetCases; a.gross += l.gross; a.ret += l.ret; a.net += l.net; a.elig += l.elig; a.gap += l.gapC;
    if (!fut) { if (l.pct >= 1) a.ach++; else a.notAch++; if (l.net <= 0) a.noBuy++; }
    (l.skuList || []).forEach(function (s) { var it = a.items[s.code] = a.items[s.code] || { code: s.code, name: s.name, gross: 0, ret: 0, net: 0, elig: 0 }; it.gross += s.gross; it.ret += s.ret; it.net += s.net; it.elig += s.elig; });
    a.cust.push({ R: R, l: l }); }); });
  a.group = a.codes.length > 1;
  return a;
}
UI.route('skus', {
  title: 'Focused SKU Performance',
  render: function () {
    var m = S.month, fut = E.period(m) === 'future', f = anSkuF(), rows = anSkuRows(m), names = m <= 2 ? E.WB.plans[m] : [];
    var lines = names.map(function (n) { return anSkuAgg(rows, n, fut); });
    var all = anRows(m, true);
    function sel(k, label, opts) { return '<select class="inp" data-chg="anSkuF" data-k="' + k + '"><option value="">' + label + ': all</option>' + opts.map(function (o) { return '<option' + (f[k] === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>'; }
    function uq(fn) { return E.uniq(all.map(fn)).filter(Boolean).sort(); }
    var h = AN_CSS + '<div class="page an-wrap"><div class="ph"><h1>Focused SKU Performance</h1><span class="sub">' + E.MONL[m] + ' 2027 · all reward-eligible customers with a Focused SKU plan ' + src('ill', 'Focused SKU case targets come from the workbook “Focused SKU Dummy / Cases” sheets — illustration only') + anScopeNote() + '</span><span class="sp-auto"></span>' +
      (lines.length ? '<button class="btn" data-act="anSkuExport">' + ic('dl') + ' Export</button>' : '') + '</div>' + monthNav(m) +
      '<div class="tb" style="margin-top:6px">' + sel('region', 'Region', uq(function (R) { return R.c.region; })) + sel('depot', 'Depot', uq(function (R) { return f.region && R.c.region !== f.region ? null : R.c.d; })) + sel('tier', 'Tier', TIERS.slice(0, 4)) +
      sel('salesman', 'Salesman', uq(function (R) { return R.c.salesman; })) + sel('supervisor', 'Supervisor', uq(function (R) { return R.c.supervisor; })) + sel('qs', 'Qualification', uq(function (R) { return R.qStatus; })) + '<button class="btn ghost" data-act="anSkuClear">Clear</button></div>';
    if (!lines.length) return h + '<div class="infobox">' + ic('info') + '<div><b>No Focused SKU plan for ' + E.MONL[m] + '.</b> The workbook contains illustrative Focused SKU case targets for January–March 2027 only. They are not extrapolated to later months — load the plan in <a href="#/focusconfig">Focused SKU Configuration</a>.</div></div></div>';
    if (fut) h += '<div class="infobox" style="margin-bottom:6px">' + ic('cal') + '<div>' + E.MONL[m] + ' is a future period — planned case targets only.</div></div>';
    var tot = { n: 0, target: 0, gross: 0, ret: 0, net: 0, elig: 0, gap: 0, sar: 0 };
    lines.forEach(function (a) { tot.target += a.target; tot.gross += a.gross; tot.ret += a.ret; tot.net += a.net; tot.elig += a.elig; tot.gap += a.gap; tot.sar += a.gap * a.ppc; });
    tot.n = rows.filter(function (R) { return R.foc.configured; }).length;
    function D(v) { return fut ? '<span class="mut">—</span>' : fN(v); }
    h += '<div class="card"><div class="tscroll" style="max-height:none"><table class="t"><tr><th>SKU code(s)</th><th>Description</th><th class="num">Customers with targets</th><th class="num">Target cases</th><th class="num">Gross purchased</th><th class="num">Returned</th><th class="num">Net purchased</th><th class="num">Physical ach.</th><th class="num">Eligible loyalty cases</th><th class="num">Eligible ach.</th><th class="num">Achieving</th><th class="num">Not achieving</th><th class="num">No purchase</th><th class="num">Remaining cases</th><th class="num">Remaining SAR</th></tr>' +
      lines.map(function (a) {
        var open = S.anSkuOpen === a.name, on = S.skuSel === a.name;
        var r = '<tr class="click" data-act="anSkuSel" data-n="' + esc(a.name) + '" style="' + (on ? 'outline:2px solid var(--blue);outline-offset:-2px' : '') + '"><td>' + (a.group ? '<button class="btn sm ghost" data-act="anSkuExp" data-n="' + esc(a.name) + '" aria-label="Expand group">' + (open ? '▾' : '▸') + '</button>' : '') + '<span class="xs">' + esc(a.group ? a.codes.length + ' item codes' : a.codes.join(',')) + '</span></td><td><b>' + esc(a.name) + '</b>' + (a.group ? ' <span class="pill p-b">SKU group</span>' : '') + '</td><td class="num">' + a.n + '</td><td class="num">' + fN(a.target) + '</td><td class="num">' + D(a.gross) + '</td><td class="num">' + D(a.ret) + '</td><td class="num">' + D(a.net) + '</td><td class="num">' + anPctCell(anRatio(a.net, a.target), fut) + '</td><td class="num">' + D(a.elig) + '</td><td class="num">' + anPctCell(anRatio(a.elig, a.target), fut) + '</td><td class="num pc-g">' + D(a.ach) + '</td><td class="num">' + D(a.notAch) + '</td><td class="num">' + D(a.noBuy) + '</td><td class="num">' + fN(a.gap) + '</td><td class="num">' + sar(a.gap * a.ppc) + '</td></tr>';
        if (open) Object.keys(a.items).map(function (k) { return a.items[k]; }).forEach(function (it) { r += '<tr class="sub"><td>' + esc(it.code) + '</td><td>' + esc(it.name) + '</td><td class="num"></td><td class="num"><span class="mut">group target</span></td><td class="num">' + D(it.gross) + '</td><td class="num">' + D(it.ret) + '</td><td class="num">' + D(it.net) + '</td><td></td><td class="num">' + D(it.elig) + '</td><td colspan="6" class="mut xs">in group · counted once</td></tr>'; });
        return r;
      }).join('') +
      '<tr class="tot"><td colspan="2">Total (line level — group items not double-counted)</td><td class="num">' + tot.n + ' customers</td><td class="num">' + fN(tot.target) + '</td><td class="num">' + D(tot.gross) + '</td><td class="num">' + D(tot.ret) + '</td><td class="num">' + D(tot.net) + '</td><td class="num">' + anPctCell(anRatio(tot.net, tot.target), fut) + '</td><td class="num">' + D(tot.elig) + '</td><td class="num">' + anPctCell(anRatio(tot.elig, tot.target), fut) + '</td><td colspan="3"></td><td class="num">' + fN(tot.gap) + '</td><td class="num">' + sar(tot.sar) + '</td></tr></table></div></div>' +
      '<p class="xs mut">Physical = net cases purchased (any time in the month). Eligible = cases that count for loyalty under the current calculation policy (e.g. only after qualification) — the two differ by design. Remaining SAR = remaining cases × Q1 2026 average SAR per case. Click a SKU to see the customer breakdown.</p>';
    var selA = lines.filter(function (a) { return a.name === S.skuSel; })[0];
    if (selA) {
      var cl = selA.cust.slice().sort(function (x, y) { return y.l.gapC - x.l.gapC; });
      function by(key, list) { var g = {}; selA.cust.forEach(function (o) { var k = key(o.R); g[k] = g[k] || { k: k, t: 0, e: 0, n: 0, a: 0 }; g[k].t += o.l.targetCases; g[k].e += o.l.elig; g[k].n++; if (o.l.pct >= 1) g[k].a++; });
        return '<table class="t"><tr><th>' + list + '</th><th class="num">Customers</th><th class="num">Target</th><th class="num">Eligible</th><th class="num">Ach.</th><th class="num">Achieving</th></tr>' + Object.keys(g).map(function (k) { return g[k]; }).sort(function (x, y) { return anRatio(x.e, x.t) - anRatio(y.e, y.t); }).map(function (r) { return '<tr><td>' + (list === 'Tier' ? tier(r.k) : esc(r.k)) + '</td><td class="num">' + r.n + '</td><td class="num">' + fN(r.t) + '</td><td class="num">' + D(r.e) + '</td><td class="num">' + anPctCell(anRatio(r.e, r.t), fut) + '</td><td class="num">' + D(r.a) + '</td></tr>'; }).join('') + '</table>'; }
      h += '<div class="sgrid2" style="margin-top:10px"><div class="card" style="min-width:0"><div class="hd">' + esc(selA.name) + ' — customer breakdown <span class="lt">' + cl.length + ' customers · largest gap first</span><button class="btn sm" style="margin-left:auto" data-act="anSkuCustExport">' + ic('dl') + ' Export</button></div><div class="tscroll"><table class="t"><tr><th>Code</th><th>Customer</th><th>Tier</th><th>Depot</th><th class="num">Target cases</th><th class="num">Purchased</th><th class="num">Eligible</th><th class="num">Gap</th><th class="num">Ach.</th><th>Status</th></tr>' +
        cl.map(function (o) { return '<tr class="click" data-act="anSkuCust" data-c="' + o.R.c.c + '"><td class="mut">' + o.R.c.c + '</td><td class="lnk">' + esc(o.R.c.n) + '</td><td>' + tier(o.R.tier) + '</td><td>' + esc(o.R.c.d) + '</td><td class="num">' + fN(o.l.targetCases) + '</td><td class="num">' + D(o.l.net) + '</td><td class="num">' + (o.l.status === 'Locked' ? '<span class="mut">🔒 0</span>' : D(o.l.elig)) + '</td><td class="num">' + fN(o.l.gapC) + '</td><td class="num">' + anPctCell(o.l.pct, fut) + '</td><td>' + pill(o.l.status) + '</td></tr>'; }).join('') + '</table></div></div>' +
        '<div class="col" style="min-width:0"><div class="card"><div class="hd">Underperformance by region ' + src('dem') + '</div><div class="bd">' + by(function (R) { return R.c.region; }, 'Region') + '</div></div><div class="card"><div class="hd">Underperformance by tier</div><div class="bd">' + by(function (R) { return R.tier; }, 'Tier') + '</div></div></div></div>';
    }
    return h + '</div>';
  }
});
ACT.anSkuSel = function (el, ev) { if (ev.target.closest('[data-act=anSkuExp]')) return; S.skuSel = S.skuSel === el.dataset.n ? null : el.dataset.n; save(); rerender(); };
ACT.anSkuExp = function (el) { S.anSkuOpen = S.anSkuOpen === el.dataset.n ? null : el.dataset.n; rerender(); };
ACT.anSkuCust = function (el) { openCustomer(el.dataset.c, S.month, 'focused'); };
ACT.anSkuClear = function () { S.anSkuF = {}; rerender(); };
CHG.anSkuF = function (el) { var f = anSkuF(); if (el.value) f[el.dataset.k] = el.value; else delete f[el.dataset.k]; if (el.dataset.k === 'region') delete f.depot; rerender(); };
ACT.anSkuExport = function () {
  var m = S.month, fut = E.period(m) === 'future', rows = anSkuRows(m);
  exportCSV('focused-sku-' + E.MON[m] + '2027.csv', ['SKU', 'Item codes', 'Customers with targets', 'Target cases', 'Gross cases', 'Returned', 'Net purchased', 'Eligible cases', 'Achieving', 'Not achieving', 'No purchase', 'Remaining cases', 'Remaining SAR'],
    E.WB.plans[m].map(function (n) { var a = anSkuAgg(rows, n, fut); return [a.name, a.codes.join(' '), a.n, a.target.toFixed(2), a.gross, a.ret, a.net, a.elig.toFixed(2), a.ach, a.notAch, a.noBuy, a.gap.toFixed(2), Math.round(a.gap * a.ppc)]; }));
};
ACT.anSkuCustExport = function () {
  var m = S.month, a = anSkuAgg(anSkuRows(m), S.skuSel, E.period(m) === 'future');
  exportCSV('focused-sku-customers-' + E.MON[m] + '2027.csv', ['Code', 'Customer', 'Tier', 'Depot', 'Target cases', 'Purchased', 'Eligible', 'Gap', 'Status'], a.cust.map(function (o) { return [o.R.c.c, o.R.c.n, o.R.tier, o.R.c.d, o.l.targetCases.toFixed(2), o.l.net, o.l.elig.toFixed(2), o.l.gapC.toFixed(2), o.l.status]; }));
};

/* ============================ 4. REGION & DEPOT ============================ */
var AN_REG_COLS = [
  ['k', 'Region / depot'], ['asg', 'Assigned', 1], ['elig', 'Reward-eligible', 1], ['active', 'Active purchasing', 1], ['target', 'Monthly target SAR', 1], ['net', 'Actual SAR', 1], ['ach', 'Achievement', 1], ['qual', 'Qualified', 1], ['qrate', 'Qualification rate', 1],
  ['noSales', 'No-sales', 1], ['allPct', 'All SKU ach.', 1], ['focPct', 'Focused ach.', 1], ['full', 'Fully achieved', 1], ['opp', 'Remaining opportunity SAR', 1], ['liab', 'Potential reward liability SAR', 1]];
function anRegStats(asgRows) {
  var el = asgRows.filter(function (R) { return R.c.eligible; }), a = anSum(el);
  return { asg: asgRows.length, elig: el.length, active: a.active, target: a.target, net: a.net, ach: a.ach, qual: a.qualified, qrate: a.qrate, noSales: a.noSales, allPct: a.allPct, focPct: a.focPct, full: a.full, opp: a.opp, liab: a.earned, liabMax: a.rewardMax };
}
UI.route('regions', {
  title: 'Region & Depot Performance',
  render: function () {
    var m = S.month, fut = E.period(m) === 'future', all = anRows(m), so = S.anRegSort || { k: 'target', d: -1 }, open = S.anRegOpen || {};
    var regs = E.uniq(all.map(function (R) { return R.c.region; })).map(function (r) { var rr = all.filter(function (R) { return R.c.region === r; }); var s = anRegStats(rr); s.k = r;
      s.depots = E.uniq(rr.map(function (R) { return R.c.d; })).map(function (d) { var x = anRegStats(rr.filter(function (R) { return R.c.d === d; })); x.k = d; return x; }); return s; });
    function srt(a) { return a.sort(function (x, y) { var u = x[so.k], v = y[so.k]; if (u === v) return 0; if (typeof u === 'string') return (u < v ? -1 : 1) * so.d; return ((u || 0) - (v || 0)) * so.d; }); }
    srt(regs); regs.forEach(function (r) { srt(r.depots); });
    var tot = anRegStats(all); tot.k = 'Total';
    function cell(s, k) { var v = s[k];
      if (k === 'k') return '';
      if (/^(ach|qrate|allPct|focPct)$/.test(k)) return anPctCell(v, fut);
      if (fut && /^(active|net|qual|noSales|full|opp)$/.test(k)) return dash();
      if (k === 'liab') return fut ? 'SAR ' + compact(s.liabMax) + ' <span class="xs mut">max</span>' : compact(v);
      if (/target|net|opp/.test(k)) return compact(v); return fN(v); }
    function row(s, lvl, region) {
      var d = { f: { eligible: 'Eligible' }, m: m }; if (lvl) d.f.depot = [s.k]; else if (s.k !== 'Total') d.f.region = [s.k]; else d.f = { eligible: 'Eligible' };
      return '<tr class="click' + (lvl ? ' sub' : s.k === 'Total' ? ' tot' : '') + '" data-act="anDrill" data-d="' + esc(JSON.stringify(d)) + '"><td>' + (lvl || s.k === 'Total' ? '' : '<button class="btn sm ghost" data-act="anRegExp" data-r="' + esc(s.k) + '">' + (open[s.k] ? '▾' : '▸') + '</button>') + '<b>' + esc(s.k) + '</b>' + (lvl ? ' <span class="xs mut">' + esc(region) + '</span>' : '') + '</td>' +
        AN_REG_COLS.slice(1).map(function (c) { return '<td class="num">' + cell(s, c[0]) + '</td>'; }).join('') + '</tr>';
    }
    var h = AN_CSS + '<div class="page an-wrap"><div class="ph"><h1>Region &amp; Depot Performance</h1><span class="sub">' + E.MONL[m] + ' 2027 · loyalty metrics on reward-eligible customers · region mapping ' + src('dem', 'Region-to-depot mapping is a demonstration assumption, not an authoritative SADAFCO mapping') + anScopeNote() + '</span><span class="sp-auto"></span>' +
      '<button class="btn" data-act="anRegAll">' + (Object.keys(open).length ? 'Collapse all' : 'Expand all') + '</button><button class="btn" data-act="anRegExport">' + ic('dl') + ' Export</button></div>' + monthNav(m) +
      '<div class="card" style="margin-top:6px"><div class="tscroll" style="max-height:calc(100vh - 230px)"><table class="t"><tr>' + AN_REG_COLS.map(function (c) { return '<th class="' + (c[2] ? 'num' : '') + '" style="cursor:pointer" data-act="anRegSort" data-k="' + c[0] + '">' + c[1] + (so.k === c[0] ? (so.d > 0 ? ' ▲' : ' ▼') : '') + '</th>'; }).join('') + '</tr>' +
      regs.map(function (r) { return row(r, 0) + (open[r.k] ? r.depots.map(function (d) { return row(d, 1, r.k); }).join('') : ''); }).join('') + row(tot, 0) + '</table></div></div>' +
      '<p class="xs mut">Achievement and rates = Σ actual ÷ Σ target (never averaged). Potential reward liability = provisional / approved earned reward under the demo reward rule (future months show the planned maximum). Click a row to open the filtered customer list.</p></div>';
    return h;
  }
});
ACT.anRegExp = function (el, ev) { ev.stopPropagation(); S.anRegOpen = S.anRegOpen || {}; if (S.anRegOpen[el.dataset.r]) delete S.anRegOpen[el.dataset.r]; else S.anRegOpen[el.dataset.r] = 1; rerender(); };
ACT.anRegAll = function () { var o = S.anRegOpen || {}; if (Object.keys(o).length) S.anRegOpen = {}; else { S.anRegOpen = {}; E.regions.forEach(function (r) { S.anRegOpen[r] = 1; }); } rerender(); };
ACT.anRegSort = function (el) { var k = el.dataset.k, so = S.anRegSort || { k: 'target', d: -1 }; S.anRegSort = so.k === k ? { k: k, d: -so.d } : { k: k, d: k === 'k' ? 1 : -1 }; rerender(); };
// the row-level drill must not fire when the expand button is pressed
(function () { var orig = ACT.anDrill; ACT.anDrill = function (el, ev) { if (ev && ev.target.closest('[data-act=anRegExp]')) return; orig(el, ev); }; })();
ACT.anRegExport = function () {
  var m = S.month, all = anRows(m), out = [];
  E.regions.forEach(function (r) { var rr = all.filter(function (R) { return R.c.region === r; }); if (!rr.length) return; var s = anRegStats(rr); out.push(['Region', r, ''].concat(AN_REG_COLS.slice(1).map(function (c) { return s[c[0]] === null ? '' : s[c[0]]; })));
    E.uniq(rr.map(function (R) { return R.c.d; })).forEach(function (d) { var x = anRegStats(rr.filter(function (R) { return R.c.d === d; })); out.push(['Depot', d, r].concat(AN_REG_COLS.slice(1).map(function (c) { return x[c[0]] === null ? '' : x[c[0]]; }))); }); });
  exportCSV('region-depot-' + E.MON[m] + '2027.csv', ['Level', 'Name', 'Region'].concat(AN_REG_COLS.slice(1).map(function (c) { return c[1]; })), out);
};

/* ============================ 5. MEMBERSHIP TIERS ============================ */
UI.route('tiers', {
  title: 'Membership Tier Performance',
  render: function () {
    var m = S.month, fut = E.period(m) === 'future', all = anRows(m);
    var cols = [['Assigned', 'asg'], ['Reward-eligible', 'elig'], ['Active purchasing', 'active'], ['Monthly target SAR', 'target'], ['Actual SAR', 'net'], ['Achievement', 'ach'], ['Qualified', 'qual'], ['Qualification rate', 'qrate'], ['Fully achieved', 'full'],
      ['Planned reward potential SAR', 'max'], ['Provisional earned SAR', 'prov'], ['Approved SAR', 'appr'], ['Remaining opportunity SAR', 'opp']];
    function st(rows) { var a = anSum(rows); return { asg: rows.length, elig: rows.filter(function (R) { return R.eligible; }).length, active: a.active, target: a.target, net: a.net, ach: a.ach, qual: a.qualified, qrate: a.qrate, full: a.full, max: a.rewardMax, prov: a.prov, appr: a.appr, opp: a.opp }; }
    function cell(s, k) { var v = s[k]; if (/ach|qrate/.test(k)) return anPctCell(v, fut); if (fut && /active|net|qual|full|prov|appr|opp/.test(k)) return dash(); if (/target|net|max|prov|appr|opp/.test(k)) return compact(v); return fN(v); }
    var data = TIERS.map(function (t) { var s = st(all.filter(function (R) { return R.tier === t; })); s.t = t; return s; }), tot = st(all);
    var wbCount = {}, vpp = {}, wal = {};
    E.customers.forEach(function (c) { wbCount[c.t] = (wbCount[c.t] || 0) + 1; if (c.vpp > 0) vpp[c.t] = c.vpp; wal[c.t] = (wal[c.t] || 0) + (c.w || 0); });
    var h = AN_CSS + '<div class="page an-wrap"><div class="ph"><h1>Membership Tier Performance</h1><span class="sub">' + E.MONL[m] + ' 2027 · tier applicable to the selected month (effective-dated)' + anScopeNote() + '</span><span class="sp-auto"></span><button class="btn" data-act="anTierExport">' + ic('dl') + ' Export</button></div>' + monthNav(m) +
      '<div class="card" style="margin-top:6px"><div class="tscroll" style="max-height:none"><table class="t"><tr><th>Tier</th>' + cols.map(function (c) { return '<th class="num">' + c[0] + '</th>'; }).join('') + '</tr>' +
      data.map(function (s) { return '<tr class="click" data-act="anDrill" data-d="' + esc(JSON.stringify({ f: s.t === 'Red' ? { tier: ['Red'] } : { tier: [s.t], eligible: 'Eligible' }, m: m })) + '"><td>' + tier(s.t) + (s.t === 'Red' ? ' <span class="xs mut">no reward points — sales plan only</span>' : '') + '</td>' + cols.map(function (c) { return '<td class="num">' + cell(s, c[1]) + '</td>'; }).join('') + '</tr>'; }).join('') +
      '<tr class="tot"><td>Total</td>' + cols.map(function (c) { return '<td class="num">' + cell(tot, c[1]) + '</td>'; }).join('') + '</tr></table></div></div>' +
      '<p class="xs mut">Red-tier targets are the workbook 2027 baseline (sales plan only); other tiers use the qualification target (loyalty ÷ 6%). Totals mix both and are shown for reference. Achievement = Σ actual ÷ Σ target. Click a tier to open the filtered customer list.</p>';
    h += '<div class="split" style="margin-top:8px"><div class="card"><div class="hd">Workbook Tier Summary (reference) ' + src('imp') + '</div><div class="bd"><table class="t"><tr><th>Tier</th><th class="num">Customers (workbook)</th><th class="num">Value per point SAR</th><th class="num">Wallet SAR</th><th>Rule</th></tr>' +
      TIERS.map(function (t) { return '<tr><td>' + tier(t) + '</td><td class="num">' + (wbCount[t] || 0) + '</td><td class="num">' + (vpp[t] ? f2(vpp[t]) : '—') + '</td><td class="num">' + f0(wal[t] || 0) + '</td><td class="xs">' + { Platinum: '2027 baseline ≥ SAR 15M', Gold: '≥ 5M to < 15M', Silver: '≥ 1M', Blue: '≥ Red threshold (SAR 175k)', Red: '< threshold — no reward points' }[t] + '</td></tr>'; }).join('') +
      '<tr class="tot"><td>Total</td><td class="num">' + E.customers.length + '</td><td></td><td class="num">' + f0(E.sum(TIERS, function (t) { return wal[t] || 0; })) + '</td><td></td></tr></table></div></div>' +
      '<div class="card"><div class="hd">Effective-dated tier history</div><div class="bd sm">One tier per customer for the year in the workbook. The prototype supports tier changes with effective dates; historical months keep the tier applicable at that time.' +
      '<table class="t" style="margin-top:6px"><tr><th>Customer</th><th>Tier history</th><th>' + E.MON[m] + ' tier</th></tr>' + Object.keys(E.DEMO.tierChange).map(function (code) { var c = E.byCode[code]; return '<tr class="click" data-act="openCust" data-c="' + code + '" data-m="' + m + '"><td class="lnk">' + esc(c.n) + '</td><td>' + c.tierHist.map(function (x) { return x.from + ': ' + x.tier; }).join(' → ') + '</td><td>' + tier(E.tierAt(c, m)) + '</td></tr>'; }).join('') + '</table><div class="xs mut" style="margin-top:4px">Demo tier changes ' + src('sim') + '</div></div></div></div>';
    return h + '</div>';
  }
});
ACT.anTierExport = function () {
  var m = S.month, all = anRows(m);
  exportCSV('tiers-' + E.MON[m] + '2027.csv', ['Tier', 'Assigned', 'Reward-eligible', 'Active', 'Target SAR', 'Actual SAR', 'Achievement', 'Qualified', 'Qualification rate', 'Fully achieved', 'Reward potential', 'Provisional earned', 'Approved', 'Remaining opportunity'],
    TIERS.map(function (t) { var rs = all.filter(function (R) { return R.tier === t; }), a = anSum(rs); return [t, rs.length, rs.filter(function (R) { return R.eligible; }).length, a.active, Math.round(a.target), Math.round(a.net), a.ach === null ? '' : (a.ach * 100).toFixed(2) + '%', a.qualified, a.qrate === null ? '' : (a.qrate * 100).toFixed(2) + '%', a.full, Math.round(a.rewardMax), Math.round(a.prov), Math.round(a.appr), Math.round(a.opp)]; }));
};
