/* =====================================================================================
   Screen 2 — Customer Monthly Loyalty Scorecard (+ traceability, annual, rewards, audit)
   What-If simulator, follow-up tasks, disputes, customer statement, quick preview.
   ===================================================================================== */
'use strict';
S.expand = S.expand || {};
var CALC_TS = new Date().toISOString().slice(0, 16).replace('T', ' ');
var SC_TABS = [['monthly', 'Monthly Scorecard'], ['allsku', 'All SKU Achievement'], ['focused', 'Focused SKU Achievement'], ['invoices', 'Invoice Transactions'], ['annual', 'Annual Performance'], ['rewards', 'Rewards & Wallet'], ['audit', 'Audit History']];

function navList() {
  if (S.lastList && S.lastList.length) return S.lastList;
  return E.customers.filter(function (c) { return c.eligible; }).map(function (c) { return c.c; });
}
function monthCell(c, i, sel) {
  var R = E.calc(c, i), cls = 's-n', icon = '', v = '—';
  if (R.period === 'future') { cls = 's-f'; icon = '📅'; }
  else if (R.t.missing || R.dataPending || R.t.zero && c.eligible || R.reversal) { cls = 's-w'; icon = '⚠'; v = R.qualPct !== null && R.qualPct !== undefined ? pc(R.qualPct, 0) : (R.t.zero ? 'zero tgt' : 'missing'); }
  else if (R.qualified) { cls = 's-g'; v = pc(R.qualPct, 0); icon = R.full ? '★' : '✓'; }
  else if (R.noSales || (R.invCount === 0)) { cls = 's-n'; v = R.qualTarget > 0 ? '0%' : '—'; icon = '∅'; }
  else if (R.period === 'current') { cls = 's-a'; v = pc(R.qualPct, 0); icon = '◑'; }
  else { cls = 's-r'; v = pc(R.qualPct, 0); icon = '✕'; }
  if (R.closure === 'Closed') icon = '🔒' + icon;
  var title = E.MONL[i] + ': ' + R.qStatus + (R.closure === 'Closed' ? ' · closed' : '') + (R.period === 'future' ? ' · planned target SAR ' + sar(R.qualTarget) : '');
  return '<button class="mc ' + cls + (i === sel ? ' on' : '') + '" data-act="scMonth" data-m="' + i + '" title="' + esc(title) + '" aria-label="' + esc(title) + '"><span class="t"><span>' + E.MON[i] + '</span><span aria-hidden="true">' + icon + '</span></span><span class="v">' + v + '</span></button>';
}
UI.route('c', {
  title: function (p) { var c = E.byCode[p[0]]; return c ? c.n : 'Customer'; },
  render: function (p) {
    var c = E.byCode[p[0]]; if (!c) return '<div class="page"><div class="errbox">' + ic('warn') + 'Customer ' + esc(p[0]) + ' not found.</div></div>';
    var m = E.clamp(+p[1] || 0, 0, 11), tab = SC_TABS.some(function (t) { return t[0] === p[2]; }) ? p[2] : 'monthly'; S.tab = tab;
    var R = E.calc(c, m), list = navList(), pos = list.indexOf(c.c);
    var h = '<div class="schead"><div class="who">' +
      '<button class="btn" data-act="scBack" title="Back to the customer list (filters, sort, page and scroll are kept)">‹ Customer list</button>' +
      '<h2 title="' + esc(c.n) + '">' + esc(c.n) + '</h2><span class="mut">' + c.c + '</span>' + tier(R.tier) +
      (R.eligible ? '<span class="pill p-g">Reward-eligible</span>' : '<span class="pill p-n" title="' + (R.tier === 'Red' ? 'Red tier in ' + E.MON[m] + ' — no reward points' : 'No loyalty target this month') + '">Reward-ineligible' + (c.eligible ? ' this month' : '') + '</span>') +
      '<span class="pill ' + (R.assignedNow ? 'p-b' : 'p-n') + '">' + (R.assignedNow ? 'Assigned' : c.assigned ? 'Not assigned this month' : 'Not assigned') + '</span>' + pill(R.custStatus) +
      '<span class="sp-auto"></span>' +
      '<div class="dd"><input class="inp" data-search data-inp="scSearch" placeholder="Find customer… ( / )" style="width:200px" aria-label="Customer search" autocomplete="off"></div>' +
      '<button class="btn" data-act="prevCust" ' + (pos <= 0 ? 'disabled' : '') + ' title="Previous customer (Alt+←)">‹ Prev</button><span class="sm b nowrap">' + (pos >= 0 ? (pos + 1) + ' of ' + fN(list.length) : 'not in list') + '</span><button class="btn" data-act="nextCust" ' + (pos < 0 || pos >= list.length - 1 ? 'disabled' : '') + ' title="Next customer (Alt+→)">Next ›</button></div>' +
      '<div class="meta"><span>Region <b>' + esc(c.region) + '</b> ' + src('dem') + '</span><span>Depot <b>' + esc(c.d) + '</b></span><span>Salesman <b>' + esc(c.salesman) + '</b></span><span>Supervisor <b>' + esc(c.supervisor) + '</b></span><span>Channel <b>' + esc(c.channel) + '</b></span><span>Enrolled <b>' + c.enrolled + '</b>' + (c.removed ? ' · removed from <b>' + c.removed + '</b>' : '') + '</span><span>Parent / group <b>' + esc(c.parent) + '</b></span>' +
      '<span class="sp-auto"></span><span class="row" style="gap:4px"><button class="btn sm" data-act="whatIf">' + ic('flask') + ' What-if</button><button class="btn sm" data-act="newTask" data-c="' + c.c + '">' + ic('task') + ' Follow-up</button><button class="btn sm" data-act="dispute">' + ic('flag') + ' Dispute</button><button class="btn sm" data-act="statement">' + ic('print') + ' Statement</button><button class="btn sm" data-act="scExport">' + ic('dl') + ' Export</button><button class="btn sm" data-act="scPrint">' + ic('print') + ' Print</button></span></div>' +
      '<div class="row" style="margin-top:6px;gap:6px"><button class="btn sm" data-act="scMonth" data-m="' + (m - 1) + '" ' + (m === 0 ? 'disabled' : '') + ' title="Previous month ([)">‹</button><div class="mstrip" role="tablist" aria-label="Months">' + E.MON.map(function (_, i) { return monthCell(c, i, m); }).join('') + '</div><button class="btn sm" data-act="scMonth" data-m="' + (m + 1) + '" ' + (m === 11 ? 'disabled' : '') + ' title="Next month (])">›</button>' +
      '<button class="btn sm" data-act="scMonth" data-m="' + E.curMonth() + '" ' + (E.curMonth() < 0 ? 'disabled' : '') + '>Current</button><button class="btn sm ' + (tab === 'annual' ? 'on' : '') + '" data-act="scTab" data-t="annual">Annual</button></div>' +
      '<div class="vtabs" style="margin-top:6px">' + SC_TABS.map(function (t) { return '<button class="' + (t[0] === tab ? 'on' : '') + '" data-act="scTab" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="page scbody">' + statusBanner(R) + TABR[tab](R) + '</div>';
    return h;
  }
});
function statusBanner(R) {
  var b = '';
  if (R.period === 'future') b += '<div class="infobox">' + ic('cal') + '<div><b>' + E.MONL[R.m] + ' 2027 is an upcoming period.</b> Planned targets only — actual sales and achievement are not available yet (shown as “—”, not zero). No run-rate projection is made.</div></div>';
  if (R.closure === 'Closed') b += '<div class="note" style="margin-bottom:6px">' + ic('lock', 12) + ' <b>' + E.MONL[R.m] + ' is closed</b> (finalized). Achievement and rewards are read-only; late postings are flagged for controlled adjustment.</div>';
  R.exceptions.forEach(function (x) { b += '<div class="' + (x.k === 'sync' || x.k === 'data' ? 'warnbox' : x.k === 'zero' || x.k === 'assign' ? 'infobox' : 'errbox') + '" style="margin-bottom:5px">' + ic(x.k === 'zero' ? 'info' : 'warn') + '<div>' + esc(x.msg) + (x.k === 'target' ? ' <a href="#/targets">Monthly Target Management →</a>' : x.k === 'focus' ? ' <a href="#/focusconfig">Focused SKU Configuration →</a>' : x.k === 'sync' ? ' <a href="#/sync">Data Synchronization →</a>' : x.k === 'data' ? ' <a data-act="scTab" data-t="invoices">Review excluded lines →</a>' : x.k === 'reversal' ? ' <a data-act="dispute">Review →</a>' : '') + '</div></div>'; });
  if (R.discrepancy) b += '<div class="note" style="margin-bottom:6px">⚑ <b>Target discrepancy flagged (not overwritten):</b> ' + esc(R.discrepancy) + ' Qualification uses: <b>' + esc(R.t.src) + '</b> — switch in the <a data-act="openPolicy">Calculation policy</a>.</div>';
  return b ? '<div style="margin-bottom:8px">' + b + '</div>' : '';
}
var TABR = {};

/* ---------------- Monthly scorecard ---------------- */
TABR.monthly = function (R) {
  var c = R.c, fut = R.period === 'future', P = R.prev = R.m > 0 ? E.calc(c, R.m - 1) : null;
  // Section A
  var A = '<div class="card"><div class="hd"><span class="lt">A</span> Monthly sales qualification <span class="sp-auto"></span>' + (R.eligible || R.qualTarget ? lockIc(!R.qualified) : '') + '</div><div class="bd">';
  A += '<div class="row sp" style="align-items:flex-end"><div><div class="xs mut">Net eligible sales</div><div class="big">' + (fut ? '—' : '<a class="lnk" data-act="openTrace" data-c="' + c.c + '" data-m="' + R.m + '" title="Show contributing invoices">SAR ' + sar(R.net) + '</a>' + (R.dataPending ? ' <span class="pill p-p">provisional</span>' : '')) + '</div></div>' +
    '<div style="text-align:right"><div class="xs mut">Achievement</div><div class="big ' + (fut ? 'mut' : pcls(R.qualPct)) + '">' + (fut || R.qualPct === null || R.qualPct === undefined ? '—' : pc(R.qualPct)) + '</div></div></div>';
  A += '<div style="margin:8px 0 4px">' + bar(fut ? 0 : R.qualPct, { big: 1, marker: 1, max: 1.2, future: fut }) + '<div class="row sp xs mut" style="margin-top:2px"><span>0</span><span style="margin-left:auto;margin-right:16%">100% = SAR ' + sar(R.qualTarget) + '</span><span>120%</span></div></div>';
  A += '<div class="kv">' +
    '<span>Monthly sales target ' + (R.t.missing ? '' : src(R.c.eligible && R.t.lt > 0 ? 'calc' : 'imp', R.t.src)) + '</span><span>' + (R.t.missing ? '<span class="pc-r">Missing</span>' : R.t.zero ? '0 <span class="xs mut">(deliberate)</span>' : 'SAR ' + f2(R.qualTarget)) + '</span>' +
    '<div class="xs mut" style="grid-column:1/-1;margin-top:-3px">' + esc(R.t.src) + (R.t.derived ? ' · loyalty SAR ' + f2(R.t.lt) + ' ÷ 0.06' : '') + ' · workbook baseline SAR ' + f0(R.t.base) + '</div>' +
    '<span>Gross sales</span><span>' + (fut ? '—' : 'SAR ' + sar(R.gross)) + '</span><span>Discounts</span><span>' + (fut ? '—' : '− ' + sar(R.disc)) + '</span>' +
    '<span>Returns &amp; credit notes</span><span>' + (fut ? '—' : '− ' + sar(R.returns)) + '</span><span>Excluded (not eligible)</span><span>' + (fut ? '—' : sar(R.excl) + ' <span class="xs mut">not counted</span>') + '</span>' +
    '<span>Qualification gap</span><span class="' + (R.gap > 0 && R.period === 'completed' ? 'pc-r' : '') + '">' + (fut ? 'SAR ' + sar(R.qualTarget) : R.gap === null || R.gap === undefined ? '—' : 'SAR ' + f2(R.gap)) + '</span>' +
    '<span>Qualification surplus</span><span>' + (fut || !R.surplus ? '—' : 'SAR ' + f2(R.surplus)) + '</span>' +
    '<span>Qualification date</span><span>' + (R.qualDate ? R.qualDate + ' · <a data-act="scTab" data-t="invoices">' + esc(R.qualInv) + '</a>' : '—') + '</span>' +
    '<span>Invoices · active days</span><span>' + (fut ? '—' : fN(R.invCount) + ' · ' + R.activeDays) + '</span><span>Last invoice</span><span>' + (R.lastInv || '—') + '</span>' +
    '<span>Status</span><span>' + pill(R.qStatus) + '</span>' +
    '<span>vs previous month</span><span>' + (P && P.period !== 'future' && P.qualPct !== null && P.qualPct !== undefined ? pc(P.qualPct) + ' (' + E.MON[R.m - 1] + ')' : '—') + '</span>' +
    '<span>Same month 2025 <span class="xs mut">(workbook)</span></span><span>SAR ' + f0(c.h25[R.m]) + (fut || !c.h25[R.m] ? '' : ' · ' + (R.net >= c.h25[R.m] ? '<span class="pc-g">+' : '<span class="pc-r">') + pc(R.net / c.h25[R.m] - 1) + '</span>') + '</span>' +
    '</div></div></div>';
  // Section B + C
  var lt = R.t.lt, F = R.foc, Al = R.all;
  var B = '<div class="card"><div class="hd"><span class="lt">B</span> Loyalty plan <span class="sp-auto"></span>' + (R.c.eligible ? '' : '<span class="pill p-n">Reward-ineligible</span>') + '</div><div class="bd">';
  if (!(lt > 0)) B += '<div class="note">' + (R.t.missing ? 'Loyalty target not configured for this month.' : !c.eligible ? 'This customer is in the Red tier (or has no loyalty target) — sales planning and achievement are shown, no loyalty components or rewards apply.' : 'Loyalty target is deliberately zero for this month (negative history month in workbook) — no loyalty components.') + '</div>';
  else {
    B += '<div class="row sp"><span>Total loyalty sales target (6%) ' + src('imp') + '</span><b class="med">SAR ' + f2(lt) + '</b></div>' +
      '<div class="alloc" style="margin:6px 0" title="20 : 80 allocation"><div style="width:20%;background:#3b6fb6">All SKU 20%</div><div style="width:80%;background:#173a6b">Focused SKU 80% · SAR ' + compact(F.targetSar) + '</div></div>' +
      '<table class="t"><tr><th>Component</th><th class="num">Target</th><th class="num">Eligible actual</th><th class="num">Achievement</th><th class="num">Remaining</th></tr>' +
      '<tr><td>Monthly qualification</td><td class="num">SAR ' + sar(R.qualTarget) + '</td><td class="num">' + (fut ? '—' : 'SAR ' + sar(R.net)) + '</td><td class="num">' + pctH(R.qualPct, R.period) + '</td><td class="num">' + (fut ? '—' : 'SAR ' + sar(R.gap)) + '</td></tr>' +
      '<tr><td>All SKU (20%)</td><td class="num">SAR ' + sar(Al.target) + '</td><td class="num">' + (fut ? '—' : Al.locked ? '🔒 locked' : 'SAR ' + sar(Al.eligible)) + '</td><td class="num">' + (Al.locked && !fut ? '<span class="mut">locked</span>' : pctH(Al.pct, R.period)) + '</td><td class="num">' + (fut ? '—' : 'SAR ' + sar(Al.gap)) + '</td></tr>' +
      '<tr><td>Focused SKU (80%)</td><td class="num">' + (F.configured ? fN(F.targetCases) + ' CS<br><span class="xs mut">SAR ' + sar(F.targetSar) + '</span>' : 'SAR ' + sar(F.targetSar) + '<br><span class="xs mut">cases n/c</span>') + '</td><td class="num">' + (fut || !F.configured ? '—' : F.locked ? '🔒 ' + fN(F.net) + ' CS bought' : fN(F.elig) + ' CS<br><span class="xs mut">SAR ' + sar(F.eligSar) + '</span>') + '</td><td class="num">' + (F.locked && !fut && F.configured ? '<span class="mut">locked</span>' : pctH(F.aggPct, R.period)) + '</td><td class="num">' + (fut || !F.configured ? '—' : fN(F.sumGap) + ' CS') + '</td></tr></table>' +
      '<div class="xs mut" style="margin-top:4px">Units are explicit: SAR for value, CS (cases) for volume. Percentages with different denominators are never added together.</div>';
  }
  B += '</div></div>';
  var C = '<div class="card" style="margin-top:10px"><div class="hd"><span class="lt">C</span> All SKU achievement <span class="sp-auto"></span>' + pill(Al.status) + '</div><div class="bd">' + (!(lt > 0) ? '<span class="mut sm">Not applicable this month.</span>' :
    '<div class="kv"><span>Target</span><span>SAR ' + f2(Al.target) + '</span><span>Eligible achieved</span><span>' + (fut ? '—' : Al.locked ? '<span class="mut">🔒 locked until qualification</span>' : '<a class="lnk" data-act="scTab" data-t="allsku">SAR ' + f2(Al.eligible) + '</a>') + '</span>' +
    '<span>Achievement</span><span>' + (Al.locked ? '—' : pctH(Al.pct, R.period) + (Al.pct > 1 && E.state.policy.capAt100 ? ' <span class="xs mut">(reward-recognised 100%)</span>' : '')) + '</span><span>Remaining / excess</span><span>' + (fut ? '—' : 'SAR ' + sar(Al.gap) + ' / ' + sar(Al.excess)) + '</span>' +
    '<span>Contributing invoices · SKUs</span><span>' + (fut ? '—' : Al.invoices + ' · ' + Al.skus) + '</span><span>Purchase activity (non-focused, whole month)</span><span>' + (fut ? '—' : 'SAR ' + sar(Al.activity)) + '</span></div>' +
    '<button class="btn sm" style="margin-top:6px" data-act="scTab" data-t="allsku">View achievement details →</button>') + '</div></div>';
  // Section E + projection
  var opp = opportunityText(R);
  var Eh = '<div class="card"><div class="hd"><span class="lt">E</span> Opportunity summary <span class="sp-auto"></span>' + (R.eligible && !fut ? '<button class="btn sm" data-act="newTask" data-c="' + c.c + '">+ Follow-up</button>' : '') + '</div><div class="bd"><ul class="opp">' + opp.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
    (R.opp.skus.length && R.qualified === false && !fut ? '<div class="xs mut" style="margin-top:4px">' + (R.opp.additive ? 'Under the current policy the qualification gap, All SKU gap and Focused SKU cases are independent and additive.' : 'Under the current policy these amounts overlap — do not add them.') + '</div>' : '') + '</div></div>';
  var Pj = '';
  if (R.proj) {
    var p = R.proj;
    Pj = '<div class="card" style="margin-top:10px"><div class="hd">Month-end projection <span class="sp-auto"></span>' + pill(p.cls) + '</div><div class="bd"><div class="kv">' +
      '<span>Elapsed · remaining days</span><span>' + p.elapsed + ' · ' + p.remaining + '</span><span>Average daily sales</span><span>SAR ' + sar(p.avg) + '</span><span>Required daily to qualify</span><span>' + (R.qualified ? '—' : p.required === null ? 'no days left' : 'SAR ' + sar(p.required)) + '</span>' +
      '<span>Projected month-end</span><span>SAR ' + sar(p.projected) + ' (' + pc(p.projPct) + ')</span>' + (p.reqCases ? '<span>Required daily Focused cases</span><span>' + fN(p.reqCases) + ' CS</span>' : '') + '</div>' +
      (!R.qualified && p.required ? '<div style="margin-top:6px" class="xs">Current vs required run rate</div>' + bar(p.required ? p.avg / p.required : 0, { neutral: 1, marker: 1, max: 1.5 }) : '') +
      '<div class="xs mut" style="margin-top:5px">' + esc(p.why) + ' Simple run-rate calculation (' + esc(p.calendar) + ') — not an AI prediction.</div></div></div>';
  }
  // Section G rewards summary
  var rw = R.reward, red = redeemedFor(c.c, R.m);
  var G = '<div class="card" style="margin-top:10px"><div class="hd"><span class="lt">G</span> Rewards <span class="sp-auto"></span>' + pill(rw.state) + '</div><div class="bd">' + (!R.eligible ? '<span class="mut sm">Reward-ineligible this month.</span>' : rw.state === 'Calculation Pending' ? '<div class="note">Reward rules are not confirmed — <b>Calculation Pending</b>. Maximum planned reward SAR ' + sar(rw.max) + ' (workbook wallet).</div>' :
    '<div class="kv"><span>Maximum planned reward ' + src('imp', 'Workbook quarterly wallet × month share') + '</span><span>SAR ' + f2(rw.max) + '</span><span>Potential (remaining)</span><span>SAR ' + f2(rw.potential) + '</span>' +
    '<span>' + (rw.state === 'Approved' ? 'Approved' : 'Provisional earned') + ' ' + src('unc', 'Proportional rule — unconfirmed') + '</span><span>' + (rw.earned === null ? '—' : 'SAR ' + f2(rw.earned)) + '</span>' +
    '<span>Points (value / SAR ' + f2(c.vpp) + ' per point)</span><span>' + (rw.points ? f2(rw.points) : '—') + '</span><span>Redeemed</span><span>SAR ' + f2(red) + '</span>' +
    '<span>Wallet balance (approved − redeemed)</span><span>SAR ' + f2(rw.state === 'Approved' ? (rw.earned || 0) - red : 0) + '</span></div>' + (rw.focPending ? '<div class="xs mut">Focused SKU reward pending: no Focused SKU plan this month.</div>' : '')) + '</div></div>';
  var h = '<div class="sgrid"><div>' + A + '</div><div>' + B + C + '</div><div>' + Eh + Pj + G + '</div></div>';
  // Section D focused SKU table
  h += '<div class="card" style="margin-top:10px"><div class="hd"><span class="lt">D</span> Focused SKU achievement ' + src('ill', 'Focused SKU case targets come from the workbook "Focused SKU Cases" sheet (dummy illustration, Q1 only)') + '<span class="sp-auto"></span>' + pill(F.status) + '</div><div class="bd">' + focusTable(R, false) + '</div></div>';
  // Section F chart + allocation waterfall + crossing
  h += '<div class="sgrid2" style="margin-top:10px"><div class="card"><div class="hd"><span class="lt">F</span> Cumulative monthly sales</div><div class="bd">' + cumChart(R) + '</div></div><div>' + waterfall(R) + crossingBox(R) + '</div></div>';
  return h;
};
function redeemedFor(code, m) { var r = redList(); return E.sum(r.filter(function (x) { return x.code === code && (x.m === undefined || x.m === m); }), function (x) { return +x.amount || +x.value || 0; }); }
function opportunityText(R) {
  var o = [], fut = R.period === 'future';
  if (fut) { o.push('Upcoming month — plan: qualification target SAR ' + sar(R.qualTarget) + (R.t.lt > 0 ? ', All SKU SAR ' + sar(R.all.target) + (R.foc.configured ? ', Focused ' + fN(R.foc.targetCases) + ' cases across ' + R.foc.total + ' SKUs' : ', Focused SKU plan not configured') : '') + '.'); return o; }
  if (R.t.missing) { o.push('<b>Target missing</b> — configure the monthly target before achievement can be calculated.'); return o; }
  if (!(R.qualTarget > 0)) { o.push('No sales plan for this month.'); return o; }
  if (R.noSales) o.push('<b>No purchases yet this month.</b> Full qualification gap of SAR ' + sar(R.gap) + ' remains.');
  else if (R.dataPending && !R.qualified) o.push('Depot sales feed incomplete — figures are provisional.');
  if (R.qualified) o.push('<span class="pc-g">✓</span> Monthly qualification achieved on ' + R.qualDate + ' (' + pc(R.qualPct) + ').');
  else if (!R.noSales) o.push((R.period === 'completed' ? '<span class="pc-r">✕</span> Not qualified — finished at ' : 'Qualification at ') + pc(R.qualPct) + '; ' + (R.period === 'completed' ? 'shortfall' : 'needs') + ' SAR ' + sar(R.gap) + (R.period === 'completed' ? '.' : ' more to unlock loyalty.'));
  if (!R.eligible) { o.push('Reward-ineligible: no loyalty components.'); return o; }
  if (R.all.target) o.push(R.all.pct >= 1 ? 'All SKU component achieved (' + pc(R.all.pct) + ').' : 'All SKU component requires an additional SAR ' + sar(R.all.gap) + (R.qualified ? '.' : ' after qualification.'));
  if (R.foc.configured) {
    var pend = R.foc.lines.filter(function (l) { return !(l.pct >= 1); });
    o.push(pend.length ? pend.length + ' of ' + R.foc.total + ' Focused SKU targets pending' + (R.qualified ? '.' : ' (locked until qualification).') : 'All ' + R.foc.total + ' Focused SKU targets achieved.');
    pend.forEach(function (l) { o.push('<b>' + esc(l.name) + '</b> requires ' + fN(Math.ceil(l.gapC)) + ' additional cases' + (R.qualified ? '' : ' (purchased ' + fN(l.net) + ' so far, not yet eligible)') + '.'); });
  } else if (R.m > 2) o.push('Focused SKU plan not configured for ' + E.MON[R.m] + ' (workbook covers Jan–Mar only).');
  if (R.full) o.push('<span class="pc-g">★ Fully achieved</span> — both loyalty components complete.');
  else if (R.reward.potential > 0 && R.reward.state !== 'Calculation Pending') o.push('Unearned reward potential: SAR ' + sar(R.reward.potential) + '.');
  return o;
}
function focusTable(R, full) {
  var F = R.foc, fut = R.period === 'future', key = R.c.c + '|' + R.m;
  if (!F.configured) return '<div class="note">' + (R.m > 2 ? 'Focused SKU case targets are available only for January–March 2027 (illustrative workbook plan). They are not extrapolated to ' + E.MONL[R.m] + '. Focused SKU target value for the month: SAR ' + sar(F.targetSar) + '.' : !R.eligible ? 'Not applicable (reward-ineligible or no loyalty target).' : '<b>Focused SKU configuration missing</b> for this customer and month — the component cannot be measured. <a href="#/focusconfig">Configure →</a>') + '</div>';
  var h = '<div class="tscroll" style="max-height:none"><table class="t"><tr><th>SKU code(s)</th><th>Description</th><th>Group</th><th class="num">Target CS</th><th class="num">Gross CS</th><th class="num">Returned</th><th class="num">Net purchased</th><th class="num">Eligible CS</th><th class="num">Remaining</th><th class="num">Excess</th><th style="width:130px">Achievement</th><th class="num">Target SAR</th><th class="num">Eligible SAR</th><th>Status</th></tr>';
  F.lines.forEach(function (l, i) {
    var open = S.expand[key + '|' + i];
    h += '<tr class="' + (l.group ? 'click' : '') + '"' + (l.group ? ' data-act="expandSku" data-k="' + key + '|' + i + '"' : '') + '><td>' + (l.group ? (open ? '▾ ' : '▸ ') + l.codes.length + ' codes' : esc(l.codes[0])) + '</td><td class="b">' + esc(l.name) + '</td><td>' + (l.group ? '<span class="pill p-b">SKU group</span>' : '—') + '</td>' +
      '<td class="num">' + f2(l.targetCases) + '</td><td class="num">' + (fut ? '—' : fN(l.gross)) + '</td><td class="num">' + (fut ? '—' : fN(l.ret)) + '</td><td class="num">' + (fut ? '—' : fN(l.net)) + '</td>' +
      '<td class="num b">' + (fut ? '—' : F.locked ? '<span class="mut" title="Locked until qualification">🔒 0</span>' : f2(l.elig)) + '</td><td class="num">' + (fut ? fN(l.targetCases) : f2(l.gapC)) + '</td><td class="num">' + (l.excess > 0 ? f2(l.excess) : '—') + '</td>' +
      '<td>' + (fut || F.locked ? '<span class="mut">' + (fut ? '—' : 'locked') + '</span>' : '<div class="row" style="gap:5px">' + bar(l.pct, { marker: 1, max: 1.2 }) + '<span class="' + pcls(l.pct) + ' sm">' + pc(l.pct) + '</span></div>') + '</td>' +
      '<td class="num">' + sar(l.targetSar) + '</td><td class="num">' + (fut || F.locked ? '—' : sar(l.eligSar)) + '</td><td>' + pill(l.status) + '</td></tr>';
    if (l.group && open) l.skuList.forEach(function (s) { h += '<tr class="sub"><td>' + esc(s.code) + '</td><td>' + esc(s.name) + '</td><td>member</td><td class="num">—</td><td class="num">' + fN(s.gross) + '</td><td class="num">' + fN(s.ret) + '</td><td class="num">' + fN(s.net) + '</td><td class="num">' + (F.locked ? '—' : f2(s.elig)) + '</td><td colspan="6" class="mut">contributes to group target; counted once (no double-counting)</td></tr>'; });
  });
  h += '<tr class="tot"><td colspan="3">Total (' + F.total + ' Focused SKUs)</td><td class="num">' + f2(F.targetCases) + '</td><td class="num">' + (fut ? '—' : fN(F.gross)) + '</td><td class="num">' + (fut ? '—' : fN(F.ret)) + '</td><td class="num">' + (fut ? '—' : fN(F.net)) + '</td><td class="num">' + (fut ? '—' : f2(F.elig)) + '</td><td class="num">' + (fut ? '—' : f2(F.sumGap)) + '</td><td></td><td>' + (fut || F.locked ? '' : '<b class="' + pcls(F.aggPct) + '">' + pc(F.aggPct) + '</b> <span class="xs mut">volume</span>') + '</td><td class="num">' + sar(sumT(F)) + '</td><td class="num">' + (fut ? '—' : sar(F.eligSar)) + '</td><td></td></tr></table></div>';
  if (!fut) h += '<div class="row wrap" style="margin-top:6px;gap:14px;font-size:12px"><span><b>' + F.achieved + ' of ' + F.total + '</b> Focused SKUs achieved · ' + (F.total - F.achieved) + ' pending</span><span>Aggregate volume achievement <b>' + pc(F.aggPct) + '</b></span><span>Reward-weighted achievement <b>' + pc(F.weighted) + '</b> ' + src('unc', 'Weighted by allocated SAR, capped at 100% per SKU (policy)') + '</span>' +
    (Math.abs(F.aggGap - F.sumGap) > 0.5 && !F.locked ? '<span class="note" style="flex-basis:100%">Aggregate volume shortfall is <b>' + f2(F.aggGap) + '</b> cases, but the sum of SKU-specific shortages is <b>' + f2(F.sumGap) + '</b> cases — the difference is excess achievement on other SKUs (' + F.lines.filter(function (l) { return l.excess > 0; }).map(function (l) { return esc(l.name) + ' +' + f2(l.excess); }).join(', ') + '), which ' + (E.state.policy.crossOffset ? 'is allowed to offset' : 'does <b>not</b> offset') + ' other SKUs under the current policy.</span>' : '') +
    (F.locked && F.net > 0 ? '<span class="note" style="flex-basis:100%">Purchase activity of ' + fN(F.net) + ' Focused SKU cases is shown separately — it is <b>not</b> eligible loyalty achievement until the monthly qualification is reached.</span>' : '') + '</div>';
  return h;
}
function sumT(F) { return E.sum(F.lines, function (l) { return l.targetSar; }); }
ACT.expandSku = function (el) { S.expand[el.dataset.k] = !S.expand[el.dataset.k]; rerender(); };
function cumChart(R) {
  if (R.period === 'future') return '<div class="empty">No sales yet — upcoming month. Planned qualification target SAR ' + sar(R.qualTarget) + '.</div>';
  if (!(R.qualTarget > 0)) return '<div class="empty">No qualification target for this month.</div>';
  var D = E.dim(R.m), pts = [[0, 0]], byDay = {};
  R.cumSeries.forEach(function (p) { byDay[p[0]] = p[1]; }); Object.keys(byDay).sort(function (a, b) { return a - b; }).forEach(function (d) { pts.push([+d, byDay[d]]); });
  var full = R.qualTarget + (E.state.policy.basis === 'incremental' && R.t.lt > 0 ? R.all.target + R.foc.targetSar : 0);
  var ym = Math.max(full, R.net, R.proj ? R.proj.projected : 0) * 1.08;
  var series = [{ pts: pts, color: '#1f5fbf', label: 'Cumulative actual' }];
  if (R.proj && !R.qualified && R.period === 'current') { var d0 = E.state.scen.date[2]; series.push({ pts: [[d0, R.net], [D, R.proj.projected]], color: '#a45c00', dash: 1, label: 'Projected' }); }
  var hl = [{ y: R.qualTarget, label: 'Qualification target ' + compact(R.qualTarget), color: '#b42318' }];
  if (full > R.qualTarget) hl.push({ y: full, label: 'Full incremental objective ' + compact(full), color: '#6b3fa0' });
  var vl = R.qualDate ? [{ x: +R.qualDate.slice(8), label: 'Qualified ' + R.qualDate.slice(5), color: '#1d7a46' }] : [];
  return lineChart(series, { w: 640, h: 190, xmax: D, ymax: ym, hlines: hl, vlines: vl, label: 'Cumulative sales vs qualification target' }) +
    '<div class="legend"><span><i style="background:#1f5fbf"></i>Cumulative net sales</span>' + (series[1] ? '<span><i style="background:#a45c00"></i>Run-rate projection (dashed)</span>' : '') + '<span><i style="background:#b42318"></i>Qualification target</span>' + (full > R.qualTarget ? '<span><i style="background:#6b3fa0"></i>Full incremental objective</span>' : '') + '</div>';
}
function waterfall(R) {
  if (!(R.t.lt > 0)) return '';
  var Q = R.qualTarget, a = R.all.target, f = R.foc.targetSar, tot = Q + a + f;
  if (E.state.policy.basis !== 'incremental') return '<div class="card"><div class="hd">Sales allocation</div><div class="bd note">Under the retrospective policy loyalty purchases may overlap the qualification target, so the components are not shown as an additive waterfall.</div></div>';
  var mx = tot, H = 100;
  function col(lbl, v, base, color) { return '<div class="col"><span class="b">' + compact(v) + '</span><div style="width:70%;height:' + (H * v / mx) + 'px;margin-bottom:' + (H * base / mx) + 'px;"><i style="height:100%;background:' + color + '"></i></div><span class="xs mut" style="text-align:center">' + lbl + '</span></div>'; }
  return '<div class="card"><div class="hd">Sales allocation waterfall <span class="sp-auto"></span>' + src('unc', 'Assumes incremental, non-overlapping allocations') + '</div><div class="bd">' +
    '<div class="wf" style="height:150px">' + col('Mandatory qualification', Q, 0, '#13315c') + col('+ All SKU', a, Q, '#3b6fb6') + col('+ Focused SKU', f, Q + a, '#173a6b') + col('= Full incremental objective', tot, 0, '#6b3fa0') + '</div>' +
    '<div class="xs mut">SAR ' + f2(Q) + ' + ' + f2(a) + ' + ' + f2(f) + ' = <b>SAR ' + f2(tot) + '</b>. The combined financial objective assumes incremental, non-overlapping allocations; Focused SKU <b>volume</b> conditions (cases per SKU) must also be met.</div></div></div>';
}
function crossingBox(R) {
  var cr = R.invoices.filter(function (r) { return r.crossing; })[0]; if (!cr) return R.period !== 'future' && R.qualTarget > 0 ? '<div class="card" style="margin-top:10px"><div class="hd">Qualification crossing</div><div class="bd sm mut">The qualification threshold has not been crossed this month.</div></div>' : '';
  var x = cr.crossing, pol = E.state.policy.crossing;
  return '<div class="card" style="margin-top:10px"><div class="hd">Invoice crossing the qualification threshold</div><div class="bd"><div class="kv">' +
    '<span>Cumulative sales before invoice</span><span>SAR ' + f2(x.before) + '</span><span>Crossing invoice ' + esc(cr.iv.no) + ' (' + cr.iv.date + ')</span><span>SAR ' + f2(cr.value) + '</span>' +
    '<span>Qualification target</span><span>SAR ' + f2(R.qualTarget) + '</span><span>Value required to qualify</span><span>SAR ' + f2(x.need) + '</span>' +
    '<span>Remaining invoice value</span><span>SAR ' + f2(cr.value - x.need) + '</span><span>Allocated to loyalty</span><span>SAR ' + f2(cr.value * (1 - x.frac)) + '</span></div>' +
    '<div class="xs" style="margin-top:5px">Rule applied: <b>' + (pol === 'prorata' ? 'every line split pro-rata — ' + pc(x.frac, 2) + ' to qualification, ' + pc(1 - x.frac, 2) + ' to loyalty (value and cases)' : pol === 'toQual' ? 'whole invoice counted toward qualification' : 'whole invoice counted toward loyalty') + '</b> ' + src('unc') + '. Contributing SKUs: ' + cr.lines.map(function (l) { return esc(l.l.name) + ' (' + fN(l.l.cases) + ' CS → ' + f2(l.focCases || 0) + ' focused CS / SAR ' + f2(l.all || 0) + ' All SKU)'; }).join('; ') + '.</div>' +
    '<button class="btn sm" style="margin-top:6px" data-act="scTab" data-t="invoices" data-sub="crossing">Open in traceability →</button></div></div>';
}

/* ---------------- All SKU tab ---------------- */
TABR.allsku = function (R) {
  var Al = R.all, fut = R.period === 'future';
  var h = '<div class="split4">' + stat('Target', 'SAR ' + f2(Al.target), 'Loyalty target × 20%') + stat('Eligible achieved', fut ? '—' : Al.locked ? '🔒 Locked' : 'SAR ' + f2(Al.eligible), Al.locked ? 'until 100% qualification' : (E.state.policy.basis === 'incremental' ? 'post-qualification, ' + (E.state.policy.focusedInAll ? 'incl.' : 'excl.') + ' focused SKUs' : 'qualification surplus')) +
    stat('Achievement', fut || Al.locked ? '—' : pc(Al.pct), Al.pct > 1 ? 'reward-recognised ' + pc(Al.recog) : '') + stat('Remaining · excess', fut ? '—' : 'SAR ' + sar(Al.gap) + ' · ' + sar(Al.excess), Al.invoices + ' invoices · ' + Al.skus + ' SKUs') + '</div>';
  var rows = R.lines.filter(function (l) { return Math.abs(l.all) > 0.004; });
  h += '<div class="card" style="margin-top:10px"><div class="hd">All SKU contribution ledger <span class="sp-auto"></span><button class="btn sm" data-act="ledgerExport" data-v="all">' + ic('dl') + ' Export</button></div><div class="bd">' + (rows.length ? ledgerTable(rows, ['all']) : '<div class="empty">' + (fut ? 'Upcoming month.' : Al.locked ? 'No eligible All SKU contributions — loyalty is locked until qualification. Purchase activity (non-focused SKUs this month): SAR ' + sar(Al.activity) + '.' : 'No eligible contributions yet.') + '</div>') + '</div></div>';
  return h;
};
function stat(l, v, s, act) { return '<div class="stat' + (act ? ' click" ' + act : '"') + '><div class="l">' + l + '</div><div class="v">' + v + '</div><div class="s">' + (s || '&nbsp;') + '</div></div>'; }
/* ---------------- Focused SKU tab ---------------- */
TABR.focused = function (R) {
  var h = '<div class="card"><div class="hd">Focused SKU achievement — ' + E.MONL[R.m] + ' ' + src('ill') + '<span class="sp-auto"></span><button class="btn sm" data-act="whatIf">' + ic('flask') + ' Simulate additional cases</button></div><div class="bd">' + focusTable(R, true) + '</div></div>';
  var rows = R.lines.filter(function (l) { return l.line; });
  h += '<div class="card" style="margin-top:10px"><div class="hd">Focused SKU lines — purchase activity vs eligible loyalty cases <span class="sp-auto"></span><button class="btn sm" data-act="ledgerExport" data-v="foc">' + ic('dl') + ' Export</button></div><div class="bd">' + (rows.length ? ledgerTable(rows, ['foc']) : '<div class="empty">No Focused SKU purchases.</div>') + '</div></div>';
  return h;
};
/* ---------------- Invoice transactions tab (traceability) ---------------- */
S.invSub = S.invSub || 'invoices';
TABR.invoices = function (R) {
  if (R.period === 'future') return '<div class="empty">No transactions — upcoming month.</div>';
  var sub = S.invSub, subs = [['invoices', 'Invoices'], ['lines', 'Invoice lines'], ['skus', 'By SKU'], ['eligible', 'Eligible'], ['excluded', 'Excluded (' + R.excluded.length + ')'], ['returns', 'Returns & credit notes'], ['crossing', 'Qualification crossing'], ['ledger', 'Contribution ledger']];
  var h = '<div class="sgrid2"><div class="card"><div class="hd">Reconciliation bridge</div><div class="bd">' + bridge(R) + '</div></div><div class="card"><div class="hd">Chronological cumulative sales</div><div class="bd tscroll" style="max-height:230px">' + chrono(R) + '</div></div></div>';
  h += '<div class="card" style="margin-top:10px"><div class="hd"><div class="seg">' + subs.map(function (s) { return '<button class="' + (sub === s[0] ? 'on' : '') + '" data-act="invSub" data-v="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div><span class="sp-auto"></span><button class="btn sm" data-act="ledgerExport" data-v="ledger">' + ic('dl') + ' Export ledger</button></div><div class="bd">';
  if (sub === 'invoices') {
    h += '<div class="tscroll"><table class="t"><tr><th></th><th>Invoice</th><th>Type</th><th>Invoice date</th><th>Posting date</th><th>Salesman</th><th>Depot</th><th class="num">Lines</th><th class="num">Net SAR</th><th class="num">Qualification SAR</th><th class="num">All SKU SAR</th><th class="num">Focused CS</th><th>Status</th></tr>';
    R.invoices.forEach(function (rec, i) {
      var k = 'inv|' + R.c.c + R.m + '|' + i, open = S.expand[k], iv = rec.iv;
      h += '<tr class="click" data-act="expandSku" data-k="' + k + '"><td>' + (open ? '▾' : '▸') + '</td><td class="b">' + esc(iv.no) + (iv.sim ? ' <span class="src sim">what-if</span>' : '') + '</td><td>' + (iv.type === 'CRN' ? '<span class="pill p-r">Credit note</span>' : 'Invoice') + '</td><td>' + iv.date + '</td><td>' + iv.post + (iv.late ? ' <span class="pill p-a">late</span>' : '') + '</td><td>' + esc(iv.salesman) + '</td><td>' + esc(iv.depot) + '</td><td class="num">' + iv.lines.length + '</td>' +
        '<td class="num">' + f2(E.sum(iv.lines, function (l) { return l.net; })) + '</td><td class="num">' + f2(E.sum(rec.lines, function (l) { return l.qual; })) + '</td><td class="num">' + f2(E.sum(rec.lines, function (l) { return l.all; })) + '</td><td class="num">' + f2(E.sum(rec.lines, function (l) { return l.focCases; })) + '</td>' +
        '<td>' + (rec.excluded ? '<span class="pill p-r" title="' + esc(rec.excluded) + '">Excluded</span>' : rec.crossing ? '<span class="pill p-p">Crossing</span>' : '<span class="pill p-g">Processed</span>') + '</td></tr>';
      if (open) h += '<tr class="sub"><td></td><td colspan="12">' + (rec.excluded ? '<div class="errbox" style="margin:4px 0">' + esc(rec.excluded) + '</div>' : '') + ledgerTable(rec.lines.length ? rec.lines : iv.lines.map(function (l) { return { iv: iv, l: l, qual: 0, all: 0, focCases: 0, focSar: 0, status: 'Excluded', reason: rec.excluded, rule: '' }; }), ['all', 'foc']) + '</td></tr>';
    });
    h += '</table></div>';
  } else if (sub === 'lines') h += ledgerTable(R.lines, ['all', 'foc']);
  else if (sub === 'eligible') h += ledgerTable(R.lines.filter(function (l) { return l.status === 'Eligible'; }), ['all', 'foc']);
  else if (sub === 'excluded') h += R.excluded.length ? '<table class="t"><tr><th>Invoice</th><th>Date</th><th>SKU</th><th>Description</th><th class="num">Cases</th><th class="num">Net SAR</th><th>Exclusion reason</th></tr>' + R.excluded.map(function (x) { return '<tr><td>' + esc(x.iv.no) + '</td><td>' + x.iv.date + '</td><td>' + esc(x.l.code) + '</td><td>' + esc(x.l.name) + '</td><td class="num">' + fN(x.l.cases) + '</td><td class="num">' + f2(x.l.net) + '</td><td style="white-space:normal">' + esc(x.reason) + '</td></tr>'; }).join('') + '</table><p class="xs mut">Problematic transactions are never silently discarded — they are listed here with the reason.</p>' : '<div class="empty">No excluded transactions.</div>';
  else if (sub === 'returns') { var rr = R.lines.filter(function (l) { return l.l.net < 0; }); h += rr.length ? ledgerTable(rr, ['all', 'foc']) + '<p class="xs mut">Returns reduce net sales in the month posted. ' + (R.reversal ? '<b class="pc-r">This return reversed the qualification.</b>' : '') + '</p>' : '<div class="empty">No returns or credit notes.</div>'; }
  else if (sub === 'crossing') h += crossingBox(R) + (R.invoices.filter(function (r) { return r.crossing; })[0] ? ledgerTable(R.invoices.filter(function (r) { return r.crossing; })[0].lines, ['all', 'foc']) : '');
  else if (sub === 'skus') {
    var by = {}; R.lines.forEach(function (l) { var k = l.l.code; var o = by[k] = by[k] || { code: k, name: l.l.name, line: l.line, gross: 0, ret: 0, net: 0, val: 0, qual: 0, all: 0, foc: 0 }; if (l.l.cases < 0) o.ret += -l.l.cases; else o.gross += l.l.cases; o.net += l.l.cases; o.val += l.l.net; o.qual += l.qual; o.all += l.all; o.foc += l.focCases; });
    h += '<table class="t"><tr><th>SKU</th><th>Description</th><th>Focused line</th><th class="num">Gross CS</th><th class="num">Returned</th><th class="num">Net CS</th><th class="num">Net SAR</th><th class="num">Qualification SAR</th><th class="num">All SKU SAR</th><th class="num">Eligible focused CS</th></tr>' + Object.keys(by).sort().map(function (k) { var o = by[k]; return '<tr><td>' + esc(o.code) + '</td><td>' + esc(o.name) + '</td><td>' + (o.line ? esc(o.line) : '<span class="mut">— (All SKU range)</span>') + '</td><td class="num">' + fN(o.gross) + '</td><td class="num">' + fN(o.ret) + '</td><td class="num">' + fN(o.net) + '</td><td class="num">' + f2(o.val) + '</td><td class="num">' + f2(o.qual) + '</td><td class="num">' + f2(o.all) + '</td><td class="num">' + f2(o.foc) + '</td></tr>'; }).join('') + '</table>';
  } else h += ledgerTable(R.lines, ['all', 'foc'], true);
  h += '</div></div>';
  return h;
};
ACT.invSub = function (el) { S.invSub = el.dataset.v; rerender(); };
function bridge(R) {
  var elig = R.net;
  return '<table class="t"><tr><td>Gross sales (invoices)</td><td class="num">SAR ' + f2(R.gross) + '</td></tr><tr><td>− Discounts (deducted once at line level)</td><td class="num">' + f2(-R.disc) + '</td></tr><tr><td>− Returns &amp; credit notes</td><td class="num">' + f2(-R.returns) + '</td></tr>' +
    '<tr><td>Excluded sales (duplicates, unmapped SKUs, free goods, post-closure) — not in gross</td><td class="num mut">' + f2(R.excl) + '</td></tr><tr class="tot"><td>= Net eligible sales</td><td class="num">SAR ' + f2(elig) + '</td></tr>' +
    '<tr><td>of which counted to qualification</td><td class="num">' + f2(E.sum(R.lines, function (l) { return l.qual; })) + '</td></tr><tr><td>of which eligible All SKU</td><td class="num">' + f2(R.all.eligible) + '</td></tr><tr><td>of which eligible Focused SKU (SAR · cases)</td><td class="num">' + f2(R.foc.eligSar) + ' · ' + f2(R.foc.elig) + ' CS</td></tr></table>' +
    '<div class="xs mut" style="margin-top:4px">Check: gross − discounts − returns = ' + f2(R.gross - R.disc - R.returns) + (Math.abs(R.gross - R.disc - R.returns - elig) < 0.05 ? ' <span class="pc-g">✓ reconciles</span>' : ' <span class="pc-r">≠ net</span>') + ' · Values exclude VAT.</div>';
}
function chrono(R) {
  var rows = [], cum = 0;
  R.invoices.forEach(function (rec) { if (rec.excluded) return; cum += rec.value; rows.push('<tr' + (rec.crossing ? ' style="background:#f1eafb"' : '') + '><td>' + rec.iv.date + '</td><td>' + esc(rec.iv.no) + '</td><td class="num">' + f2(rec.value) + '</td><td class="num b">' + f2(cum) + '</td><td>' + (rec.crossing ? '<span class="pill p-p">crosses target</span>' : R.qualTarget && cum >= R.qualTarget ? '<span class="xs pc-g">above target</span>' : '') + '</td></tr>'); });
  return rows.length ? '<table class="t"><tr><th>Date</th><th>Document</th><th class="num">Net SAR</th><th class="num">Cumulative</th><th></th></tr>' + rows.join('') + '</table><div class="xs mut" style="margin-top:4px">Qualification target SAR ' + f2(R.qualTarget) + (R.qualDate ? ' · qualification date ' + R.qualDate : '') + '</div>' : '<div class="empty">No invoices.</div>';
}
function ledgerTable(lines, comps, withMeta) {
  if (!lines.length) return '<div class="empty">No lines.</div>';
  return '<div class="tscroll"><table class="t"><tr><th>Invoice</th><th>Date</th><th>Posting</th><th>SKU</th><th>Description</th><th>SKU group / focused line</th><th class="num">Cases</th><th class="num">Gross SAR</th><th class="num">Discount</th><th class="num">Net SAR</th><th class="num">Qualification</th>' + (comps.indexOf('all') >= 0 ? '<th class="num">All SKU SAR</th>' : '') + (comps.indexOf('foc') >= 0 ? '<th class="num">Focused CS</th><th class="num">Focused SAR</th>' : '') + '<th>Eligibility</th><th>Rule / exclusion reason</th>' + (withMeta ? '<th>Calc timestamp</th><th>Version</th>' : '') + '</tr>' +
    lines.map(function (x) { var l = x.l; return '<tr><td>' + esc(x.iv.no) + '</td><td>' + x.iv.date + '</td><td>' + x.iv.post + '</td><td>' + esc(l.code) + '</td><td>' + esc(l.name) + '</td><td>' + (x.line ? esc(x.line) : '<span class="mut">—</span>') + '</td><td class="num">' + fN(l.cases) + '</td><td class="num">' + f2(l.gross) + '</td><td class="num">' + f2(l.disc) + '</td><td class="num">' + f2(l.net) + '</td><td class="num">' + f2(x.qual) + '</td>' +
      (comps.indexOf('all') >= 0 ? '<td class="num">' + (x.all ? f2(x.all) : '—') + '</td>' : '') + (comps.indexOf('foc') >= 0 ? '<td class="num">' + (x.focCases ? f2(x.focCases) : '—') + '</td><td class="num">' + (x.focSar ? f2(x.focSar) : '—') + '</td>' : '') +
      '<td>' + (x.status === 'Excluded' ? '<span class="pill p-r">Excluded</span>' : '<span class="pill p-g">Eligible</span>') + '</td><td class="xs" style="white-space:normal;min-width:200px">' + esc(x.reason || x.rule) + '</td>' + (withMeta ? '<td class="xs">' + CALC_TS + '</td><td class="xs">' + E.PROGRAM.version + ' / policy ' + policyHash() + '</td>' : '') + '</tr>'; }).join('') + '</table></div>';
}
function policyHash() { return (E.hash(JSON.stringify(E.state.policy)) % 46656).toString(36).toUpperCase(); }
ACT.ledgerExport = function () {
  var R = curR(); exportCSV('ledger-' + R.c.c + '-' + E.MON[R.m] + '2027.csv', ['Customer', 'Month', 'Invoice', 'Line SKU', 'Description', 'Invoice date', 'Posting date', 'Focused line', 'Cases', 'Gross SAR', 'Discount', 'Net SAR', 'Qualification SAR', 'All SKU SAR', 'Focused cases', 'Focused SAR', 'Eligibility', 'Rule / reason', 'Calc timestamp', 'Calc version'],
    R.lines.concat(R.excluded.map(function (x) { return { iv: x.iv, l: x.l, qual: 0, all: 0, focCases: 0, focSar: 0, status: 'Excluded', reason: x.reason }; })).map(function (x) { return [R.c.c, E.MON[R.m] + ' 2027', x.iv.no, x.l.code, x.l.name, x.iv.date, x.iv.post, x.line || '', x.l.cases, x.l.gross, x.l.disc, x.l.net, x.qual.toFixed(2), (x.all || 0).toFixed(2), (x.focCases || 0).toFixed(3), (x.focSar || 0).toFixed(2), x.status, x.reason || x.rule, CALC_TS, E.PROGRAM.version + '/' + policyHash()]; }));
};
function curR() { return E.calc(E.byCode[S.params[0]], +S.params[1]); }

/* ---------------- Annual performance tab ---------------- */
S.ytdProrate = S.ytdProrate || false;
TABR.annual = function (R) {
  var c = R.c, rows = E.MON.map(function (_, i) { return E.calc(c, i); }), cm = E.curMonth();
  var h = '<div class="card"><div class="hd">12-month performance — ' + esc(c.n) + '<span class="sp-auto"></span><button class="btn sm" data-act="annExport">' + ic('dl') + ' Export</button></div><div class="bd tscroll" style="max-height:none"><table class="t"><tr><th>Month</th><th>Tier</th><th class="num">Monthly target</th><th class="num">Actual sales</th><th class="num">Qualification</th><th class="num">Loyalty target</th><th class="num">All SKU target</th><th class="num">All SKU %</th><th class="num">Focused target SAR</th><th class="num">Focused %</th><th class="num">SKUs achieved</th><th class="num">Reward potential</th><th class="num">Earned</th><th>Status</th></tr>';
  var q = [0, 1, 2, 3].map(function () { return { t: 0, a: 0, lt: 0, max: 0, earn: 0, at: 0, ae: 0, ft: 0, fe: 0 }; });
  rows.forEach(function (x, i) {
    var fut = x.period === 'future', Q = q[Math.floor(i / 3)];
    Q.t += x.qualTarget || 0; if (!fut) Q.a += x.net || 0; Q.lt += x.t.lt > 0 ? x.t.lt : 0; Q.max += x.reward.max || 0; Q.earn += x.reward.earned || 0;
    if (!fut) { Q.at += x.all.target || 0; Q.ae += x.all.eligible || 0; Q.ft += x.foc.targetCases || 0; Q.fe += x.foc.elig || 0; Q.tAct = (Q.tAct || 0) + (x.qualTarget || 0); }
    h += '<tr class="click' + (i === R.m ? '" style="background:#f5f8fd' : '') + '" data-act="annOpen" data-m="' + i + '"><td class="b">' + E.MONL[i] + (x.closure === 'Closed' ? ' 🔒' : '') + '</td><td>' + tier(x.tier) + '</td><td class="num">' + (x.t.missing ? '<span class="pc-r">Missing</span>' : sar(x.qualTarget)) + '</td><td class="num">' + (fut ? '—' : sar(x.net)) + '</td><td class="num">' + pctH(x.qualPct, x.period) + '</td>' +
      '<td class="num">' + (x.t.lt > 0 ? sar(x.t.lt) : '0') + '</td><td class="num">' + (x.all.target ? sar(x.all.target) : '—') + '</td><td class="num">' + (x.all.locked && !fut && x.all.target ? '<span class="mut">locked</span>' : pctH(x.all.pct, x.period)) + '</td><td class="num">' + (x.foc.targetSar ? sar(x.foc.targetSar) : '—') + '</td><td class="num">' + (x.foc.configured ? (x.foc.locked && !fut ? '<span class="mut">locked</span>' : pctH(x.foc.aggPct, x.period)) : '<span class="mut">n/c</span>') + '</td>' +
      '<td class="num">' + (x.foc.configured && !fut ? x.foc.achieved + ' / ' + x.foc.total : '—') + '</td><td class="num">' + (x.eligible ? sar(x.reward.max) : '—') + '</td><td class="num">' + (x.reward.earned === null || x.reward.earned === undefined ? '—' : sar(x.reward.earned)) + '</td><td>' + pill(x.custStatus) + '</td></tr>';
    if (i % 3 === 2) h += '<tr class="tot"><td colspan="2">Q' + (i / 3 + 1 | 0) + ' summary</td><td class="num">' + sar(Q.t) + '</td><td class="num">' + (Q.tAct ? sar(Q.a) : '—') + '</td><td class="num">' + (Q.tAct ? pc(Q.a / Q.tAct) + ' <span class="xs mut">elapsed</span>' : '—') + '</td><td class="num">' + sar(Q.lt) + '</td><td></td><td class="num">' + (Q.at ? pc(Q.ae / Q.at) : '—') + '</td><td></td><td class="num">' + (Q.ft ? pc(Q.fe / Q.ft) : '—') + '</td><td></td><td class="num">' + sar(Q.max) + '</td><td class="num">' + sar(Q.earn) + '</td><td>Wallet Q' + (i / 3 + 1 | 0) + ' SAR ' + sar(c.wq[i / 3 | 0]) + '</td></tr>';
  });
  h += '</table></div></div>';
  // YTD
  var done = rows.filter(function (x) { return x.period === 'completed'; }), cur = rows.filter(function (x) { return x.period === 'current'; })[0];
  var ytdT = E.sum(done, function (x) { return x.qualTarget || 0; }), ytdA = E.sum(done, function (x) { return x.net || 0; });
  if (cur) { ytdA += cur.net || 0; ytdT += (cur.qualTarget || 0) * (S.ytdProrate ? E.state.scen.date[2] / E.dim(cur.m) : 1); }
  var fy = E.sum(rows, function (x) { return x.qualTarget || 0; }), fyl = E.sum(rows, function (x) { return x.t.lt > 0 ? x.t.lt : 0; });
  var qm = rows.filter(function (x) { return x.qualified; }).length, fm = rows.filter(function (x) { return x.full; }).length, nm = rows.filter(function (x) { return x.noSales && x.period === 'completed'; }).length;
  var remOpp = E.sum(rows.filter(function (x) { return x.period !== 'completed'; }), function (x) { return x.period === 'future' ? (x.qualTarget || 0) + (x.all.target || 0) + (x.foc.targetSar || 0) : x.opp.total || 0; });
  h += '<div class="split4" style="margin-top:10px">' + stat('YTD sales target', cm < 0 ? '—' : 'SAR ' + sar(ytdT), cur ? (S.ytdProrate ? 'current month pro-rated to day ' + E.state.scen.date[2] : 'current month at full monthly target') + ' · <a data-act="ytdToggle">switch</a>' : 'completed months') +
    stat('YTD actual sales', cm < 0 ? '—' : 'SAR ' + sar(ytdA), 'net eligible') + stat('YTD achievement', cm < 0 || !ytdT ? '—' : pc(ytdA / ytdT), 'YTD actual ÷ YTD target (never vs full-year)') + stat('Full-year sales target', 'SAR ' + sar(fy), 'full-year loyalty plan SAR ' + sar(fyl)) +
    stat('Qualified months', qm + ' / ' + (done.length + (cur ? 1 : 0)), 'fully achieved ' + fm) + stat('No-sales months', nm, 'completed months') + stat('Remaining annual opportunity', 'SAR ' + compact(remOpp), 'open gaps + future plans') + stat('Annual wallet (workbook)', 'SAR ' + sar(c.w), 'All SKU ' + sar(c.wr) + ' · Focused ' + sar(c.wf)) + '</div>';
  return h;
};
ACT.ytdToggle = function () { S.ytdProrate = !S.ytdProrate; rerender(); };
ACT.annOpen = function (el) { openCustomer(S.params[0], +el.dataset.m, 'monthly'); };
ACT.annExport = function () { var c = E.byCode[S.params[0]]; exportCSV('annual-' + c.c + '.csv', ['Month', 'Tier', 'Monthly target', 'Actual', 'Qualification %', 'Loyalty target', 'All SKU %', 'Focused %', 'SKUs achieved', 'Reward potential', 'Earned', 'Status'], E.MON.map(function (mm, i) { var x = E.calc(c, i); var f = x.period === 'future'; return [mm + ' 2027', x.tier, (x.qualTarget || 0).toFixed(2), f ? '' : (x.net || 0).toFixed(2), f || x.qualPct == null ? '' : (x.qualPct * 100).toFixed(2), (x.t.lt || 0).toFixed(2), f || x.all.pct == null ? '' : (x.all.pct * 100).toFixed(2), f || x.foc.aggPct == null ? '' : (x.foc.aggPct * 100).toFixed(2), x.foc.configured && !f ? x.foc.achieved + '/' + x.foc.total : '', (x.reward.max || 0).toFixed(2), x.reward.earned == null ? '' : x.reward.earned.toFixed(2), x.custStatus]; })); };

/* ---------------- Rewards & wallet tab ---------------- */
TABR.rewards = function (R) {
  var c = R.c, rows = E.MON.map(function (_, i) { return E.calc(c, i); });
  if (!c.eligible) return '<div class="note">Reward-ineligible customer (Red tier: baseline below the reward threshold — no reward points). Sales planning and achievement are still tracked.</div>';
  var approved = E.sum(rows.filter(function (x) { return x.reward.state === 'Approved'; }), function (x) { return x.reward.earned || 0; }), prov = E.sum(rows.filter(function (x) { return /Provisional|Under Review/.test(x.reward.state); }), function (x) { return x.reward.earned || 0; });
  var red = redeemedFor(c.c), reds = redList().filter(function (x) { return x.code === c.c; });
  var h = '<div class="split4">' + stat('Annual wallet (planned)', 'SAR ' + sar(c.w), 'Total range ' + sar(c.wr) + ' · Selected SKU ' + sar(c.wf)) + stat('Provisional / under review', 'SAR ' + sar(prov), 'not yet a liability') + stat('Approved', 'SAR ' + sar(approved), 'financial liability') + stat('Wallet balance', 'SAR ' + sar(approved - red), 'approved − redeemed (SAR ' + sar(red) + ')') + '</div>';
  h += '<div class="card" style="margin-top:10px"><div class="hd">Reward ledger ' + src('unc', 'Demo reward rule: workbook wallet × component achievement') + '</div><div class="bd"><table class="t"><tr><th>Period</th><th>Tier</th><th>Rule</th><th class="num">Max planned</th><th class="num">All SKU recognised</th><th class="num">Focused weighted</th><th class="num">Reward SAR</th><th class="num">Points</th><th>State</th><th>Adjustment</th></tr>' +
    rows.map(function (x) { var adj = S.disputes.filter(function (d) { return d.code === c.c && d.m === x.m && d.adj; }).map(function (d) { return d.adj.component + ' ' + f0(d.adj.value) + ' (' + d.adj.status + ')'; }).join('; ');
      return '<tr><td>' + E.MON[x.m] + ' 2027</td><td>' + tier(x.tier) + '</td><td class="xs">' + (E.state.policy.rewardRule === 'pending' ? 'Calculation Pending' : E.state.policy.rewardRule === 'allOrNothing' ? '100% per component' : 'Proportional, capped 100%') + ' · SAR ' + f2(c.vpp) + '/pt</td><td class="num">' + sar(x.reward.max) + '</td><td class="num">' + (x.period === 'future' ? '—' : x.qualified ? pc(x.all.recog) : '—') + '</td><td class="num">' + (x.period === 'future' || !x.foc.configured ? '—' : x.qualified ? pc(x.foc.weighted) : '—') + '</td><td class="num">' + (x.reward.earned === null || x.reward.earned === undefined ? '—' : f2(x.reward.earned)) + '</td><td class="num">' + (x.reward.points ? f2(x.reward.points) : '—') + '</td><td>' + pill(x.reward.state) + '</td><td class="xs">' + esc(adj) + '</td></tr>'; }).join('') + '</table></div></div>';
  h += '<div class="card" style="margin-top:10px"><div class="hd">Redemptions</div><div class="bd">' + (reds.length ? '<table class="t"><tr><th>Date</th><th>Type</th><th>Reference</th><th class="num">SAR</th></tr>' + reds.map(function (r) { return '<tr><td>' + esc(r.date || '') + '</td><td>' + esc(r.type || r.kind || '') + '</td><td>' + esc(r.ref || r.id || '') + '</td><td class="num">' + f2(+r.amount || +r.value || 0) + '</td></tr>'; }).join('') + '</table>' : '<div class="empty">No redemptions for this customer. <a href="#/redemptions">Redemption history →</a></div>') + '</div></div>';
  return h;
};
/* ---------------- Audit tab ---------------- */
TABR.audit = function (R) {
  var c = R.c;
  var a = S.audit.filter(function (x) { return x.entity === c.c || (x.detail || '').indexOf(c.c) >= 0; });
  var d = S.disputes.filter(function (x) { return x.code === c.c; }), t = S.tasks.filter(function (x) { return x.code === c.c; });
  var sys = [['2027-01-01', 'Enrolled in SADAFCO Loyalty Program 2027 (' + c.enrolled + ')'], ['2026-11-24', 'Planning data imported from workbook (tier ' + c.t + ', targets, wallets)']];
  c.tierHist.forEach(function (x) { sys.push([x.from, 'Tier ' + x.tier + ' effective']); }); if (c.removed) sys.push([c.removed, 'Removed from program']);
  E.MON.forEach(function (_, i) { var cl = E.closure(i); if (cl === 'Closed') sys.push([E.ymd(2027, i + 1 > 11 ? 11 : i + 1, 1), E.MONL[i] + ' closed — snapshot ' + E.PROGRAM.version]); });
  return '<div class="split"><div class="card"><div class="hd">Activity</div><div class="bd"><div class="tl">' + (a.length ? a.map(function (x) { return '<div class="e"><b>' + esc(x.action) + '</b> · ' + esc(x.detail) + '<div class="xs mut">' + x.ts.slice(0, 16).replace('T', ' ') + ' · ' + esc(x.user) + ' · reporting date ' + x.rep + '</div></div>'; }).join('') : '<div class="mut sm">No user actions recorded for this customer yet.</div>') + '</div>' +
    '<h4 style="margin:10px 0 4px">System events</h4><div class="tl">' + sys.sort().reverse().map(function (x) { return '<div class="e">' + esc(x[1]) + '<div class="xs mut">' + x[0] + ' · system</div></div>'; }).join('') + '</div></div></div>' +
    '<div><div class="card"><div class="hd">Disputes <span class="sp-auto"></span><button class="btn sm" data-act="dispute">+ New</button></div><div class="bd">' + (d.length ? d.map(function (x) { return '<div class="row sp" style="padding:3px 0;border-bottom:1px solid var(--line2)"><span>' + E.MON[x.m] + ' · ' + esc(x.reason) + (x.adj ? ' · adj ' + x.adj.component + ' SAR ' + f0(x.adj.value) + ' (' + x.adj.status + ')' : '') + '</span>' + pill(x.status) + '<button class="btn sm" data-act="dispute" data-id="' + x.id + '">Open</button></div>'; }).join('') : '<div class="mut sm">No disputes.</div>') + '</div></div>' +
    '<div class="card" style="margin-top:10px"><div class="hd">Follow-up tasks</div><div class="bd">' + (t.length ? t.map(function (x) { return '<div class="row sp" style="padding:3px 0;border-bottom:1px solid var(--line2)"><span>' + E.MON[x.m] + ' · ' + esc(x.action) + ' → ' + esc(x.assignee) + ' (due ' + x.due + ')</span>' + pill(taskStatus(x)) + '</div>'; }).join('') : '<div class="mut sm">No tasks. <a data-act="newTask" data-c="' + c.c + '">Create follow-up</a></div>') + '</div></div></div></div>';
};

/* ---------------- navigation actions ---------------- */
ACT.scTab = function (el) { if (S.route !== 'c') return; if (el.dataset.sub) S.invSub = el.dataset.sub; S.tab = el.dataset.t; save(); go('c/' + S.params[0] + '/' + S.params[1] + '/' + el.dataset.t); };
ACT.scMonth = function (el) { var m = +el.dataset.m; if (m < 0 || m > 11 || isNaN(m)) return; go('c/' + S.params[0] + '/' + m + '/' + (S.params[2] || 'monthly')); };
ACT.scBack = function () { S.month = +S.params[1]; save(); go('customers'); };
ACT.prevCust = function () { var l = navList(), i = l.indexOf(S.params[0]); if (i > 0) go('c/' + l[i - 1] + '/' + S.params[1] + '/' + (S.params[2] || 'monthly')); };
ACT.nextCust = function () { var l = navList(), i = l.indexOf(S.params[0]); if (i >= 0 && i < l.length - 1) go('c/' + l[i + 1] + '/' + S.params[1] + '/' + (S.params[2] || 'monthly')); };
CHG.scSearch = function (el) {
  var q = el.value.trim().toLowerCase(); document.querySelectorAll('.pop').forEach(function (p) { p.remove(); });
  var res = q ? E.customers.filter(function (c) { return c.assigned && (c.n.toLowerCase().indexOf(q) >= 0 || c.c.indexOf(q) >= 0); }).slice(0, 12) : S.recent.map(function (k) { return E.byCode[k]; }).filter(Boolean);
  var p = document.createElement('div'); p.className = 'pop'; p.style.width = '330px';
  p.innerHTML = '<div class="pl">' + (q ? '' : '<label class="xs mut" style="cursor:default">Recently viewed</label>') + (res.length ? res.map(function (c) { return '<label data-act="scGo" data-c="' + c.c + '">' + tier(c.t) + ' <span>' + esc(c.n) + '</span><span class="mut sm" style="margin-left:auto">' + c.c + '</span></label>'; }).join('') : '<label class="mut">No match</label>') + '</div>';
  el.parentNode.appendChild(p);
};
document.addEventListener('focusin', function (ev) { if (ev.target.dataset && ev.target.dataset.inp === 'scSearch') CHG.scSearch(ev.target); });
ACT.scGo = function (el) { go('c/' + el.dataset.c + '/' + S.params[1] + '/' + (S.params[2] || 'monthly')); };
ACT.openTrace = function (el) {
  var c = E.byCode[el.dataset.c], m = +el.dataset.m, R = E.calc(c, m);
  drawer('Achievement traceability — ' + esc(c.n) + ' · ' + E.MON[m] + ' 2027', '<div class="split"><div>' + bridge(R) + '</div><div class="tscroll" style="max-height:260px">' + chrono(R) + '</div></div>' +
    '<h4 style="margin:10px 0 4px">' + (el.dataset.v === 'all' ? 'All SKU contributions' : 'Contributing invoice lines') + '</h4>' + ledgerTable(el.dataset.v === 'all' ? R.lines.filter(function (l) { return l.all; }) : R.lines, ['all', 'foc']),
    '<button class="btn" data-act="closeDrawer">Close</button><button class="btn pri" data-act="traceFull" data-c="' + c.c + '" data-m="' + m + '">Open full reconciliation</button>', 'wide');
};
ACT.traceFull = function (el) { closeDrawer(); S.invSub = 'ledger'; openCustomer(el.dataset.c, +el.dataset.m, 'invoices'); };
ACT.quickPreview = function (el) {
  var c = E.byCode[el.dataset.c], R = E.calc(c, S.month);
  drawer('Quick preview — ' + esc(c.n), '<div class="row wrap" style="gap:6px">' + tier(R.tier) + pill(R.custStatus) + '<span class="mut sm">' + c.c + ' · ' + esc(c.d) + ' · ' + esc(c.salesman) + '</span></div>' +
    '<div class="split" style="margin-top:8px">' + stat('Qualification', R.period === 'future' ? '—' : pc(R.qualPct), 'target SAR ' + sar(R.qualTarget)) + stat('Gap', R.period === 'future' ? '—' : 'SAR ' + sar(R.gap), R.qualDate ? 'qualified ' + R.qualDate : '') + stat('All SKU', R.all.locked ? 'Locked' : pc(R.all.pct), 'target SAR ' + sar(R.all.target)) + stat('Focused SKUs', R.foc.configured ? R.foc.achieved + ' / ' + R.foc.total : 'n/c', R.foc.configured ? pc(R.foc.aggPct) + ' volume' : '') + '</div>' +
    '<ul class="opp">' + opportunityText(R).map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>', '<button class="btn" data-act="closeDrawer">Close</button><button class="btn pri" data-act="openCust" data-c="' + c.c + '">Open scorecard</button>', 'narrow');
};

/* ---------------- What-If simulator ---------------- */
var WI = null;
ACT.whatIf = function () {
  var c = E.byCode[S.params[0]], m = +S.params[1], R = E.calc(c, m);
  if (R.period === 'future') { toast('What-if needs an open month with actuals — select the current month.'); }
  WI = WI && WI.c === c.c && WI.m === m ? WI : { c: c.c, m: m, gen: 0, foc: {}, day: Math.min(E.dim(m), R.period === 'current' ? E.state.scen.date[2] + 1 : E.dim(m)) };
  renderWI();
};
function wiLines(R) {
  var c = R.c, m = R.m, inv = [], day = E.clamp(WI.day, 1, E.dim(m)), date = E.ymd(2027, m, day);
  function L(code, cases) { var s = E.SKU[code]; cases = Math.max(0, cases); return { code: code, name: s.name, cases: cases, price: s.ppc, gross: cases * s.ppc, disc: 0, net: cases * s.ppc, foc: false, unmapped: false }; }
  var gl = [], fl = [];
  if (WI.gen > 0) gl.push(L('D2011', WI.gen / E.SKU['D2011'].ppc));
  R.foc.lines.forEach(function (l, i) { var v = +WI.foc[i] || 0; if (v > 0) fl.push(L(l.codes[0], v)); });
  if (WI.split && gl.length) { inv.push({ no: 'SIM-001', date: date, post: date, type: 'INV', sim: true, salesman: c.salesman, depot: c.d, lines: [L('D2011', WI.split / E.SKU['D2011'].ppc)] }); var rest = WI.gen - WI.split; gl = rest > 0.01 ? [L('D2011', rest / E.SKU['D2011'].ppc)] : []; }
  if (gl.length || fl.length) inv.push({ no: 'SIM-002', date: date, post: date, type: 'INV', sim: true, salesman: c.salesman, depot: c.d, lines: gl.concat(fl) });
  return inv;
}
function renderWI() {
  var c = E.byCode[WI.c], R = E.calc(c, WI.m), sim = wiLines(R), X = sim.length ? E.calc(c, WI.m, sim) : R, closed = R.closure === 'Closed';
  function row(l, a, b, fmt, better) { var d = (typeof a === 'number' && typeof b === 'number') ? b - a : null; return '<tr><td>' + l + '</td><td class="num">' + fmt(a) + '</td><td class="num b">' + fmt(b) + '</td><td class="num ' + (d > 0.0001 ? (better === false ? 'pc-r' : 'pc-g') : d < -0.0001 ? 'pc-r' : 'mut') + '">' + (d === null || Math.abs(d) < 0.0001 ? '—' : (d > 0 ? '+' : '') + fmt(d)) + '</td></tr>'; }
  var sp = function (x) { return x === null || x === undefined ? '—' : 'SAR ' + f0(x); }, pp = function (x) { return x === null || x === undefined ? '—' : pc(x); }, cn = function (x) { return x === null || x === undefined ? '—' : fN(x); };
  var body = (closed ? '<div class="errbox">' + ic('lock') + '<div>' + E.MONL[WI.m] + ' is closed — simulation is read-only and cannot change achievement.</div></div>' : '') +
    '<div class="infobox">' + ic('flask') + '<div>Simulation uses the <b>same calculation engine</b> as the scorecard. It never changes actual transactions or achievement. Prices: Focused SKUs use the workbook Q1 2026 average SAR/case; general range priced at the illustrative LOW FAT MILK 12X1L case price. Recommendations are subject to stock, price and credit-limit validation.</div></div>' +
    '<div class="fgrid" style="margin-top:8px"><label class="f">Additional general (All SKU) purchase value, SAR<input class="inp" type="number" min="0" step="100" value="' + (WI.gen || '') + '" data-wi="gen" placeholder="0"></label><label class="f">Simulated invoice date (day of ' + E.MON[WI.m] + ')<input class="inp" type="number" min="1" max="' + E.dim(WI.m) + '" value="' + WI.day + '" data-wi="day"></label>' +
    R.foc.lines.map(function (l, i) { return '<label class="f">' + esc(l.name) + ' — additional cases <span class="xs mut">(gap ' + fN(Math.ceil(l.gapC)) + ' · SAR ' + f2(l.ppc) + '/CS)</span><input class="inp" type="number" min="0" step="1" value="' + (WI.foc[i] || '') + '" data-wi="foc" data-i="' + i + '" placeholder="0"></label>'; }).join('') +
    (R.foc.configured ? '' : '<div class="note full">No Focused SKU plan this month — only general purchases can be simulated.</div>') + '</div>' +
    '<table class="t" style="margin-top:10px"><tr><th>Measure</th><th class="num">Current</th><th class="num">Simulated</th><th class="num">Change</th></tr>' +
    row('Projected monthly sales', R.net || 0, X.net || 0, sp) + row('Qualification achievement', R.qualPct, X.qualPct, pp) + row('Remaining qualification gap', R.gap, X.gap, sp, false) +
    row('All SKU achievement', R.qualified ? R.all.pct : 0, X.qualified ? X.all.pct : 0, pp) + row('All SKU remaining SAR', R.all.gap, X.all.gap, sp, false) +
    (R.foc.configured ? row('Focused SKU volume achievement', R.qualified ? R.foc.aggPct : 0, X.qualified ? X.foc.aggPct : 0, pp) + row('Focused SKUs achieved', R.foc.achieved, X.foc.achieved, cn) + row('Remaining SKU-specific cases', R.foc.sumGap, X.foc.sumGap, cn, false) : '') +
    row('Overall loyalty completion', R.overall, X.overall, pp) + row('Earned reward (demo rule)', R.reward.earned || 0, X.reward.earned || 0, sp) + '</table>' +
    '<div class="row" style="margin-top:4px;gap:8px">' + pill(R.custStatus) + ' → ' + pill(X.custStatus) + '</div>' +
    (R.foc.configured ? '<table class="t" style="margin-top:8px"><tr><th>Focused SKU</th><th class="num">Current eligible</th><th class="num">Simulated eligible</th><th class="num">Remaining after simulation</th></tr>' + X.foc.lines.map(function (l, i) { var a = R.foc.lines[i]; return '<tr><td>' + esc(l.name) + '</td><td class="num">' + (R.qualified ? f2(a.elig) : '🔒 0') + '</td><td class="num">' + (X.qualified ? f2(l.elig) : '🔒 0') + '</td><td class="num">' + f2(l.gapC) + (l.pct >= 1 ? ' <span class="pc-g">✓</span>' : '') + '</td></tr>'; }).join('') + '</table>' : '') +
    '<div id="wiRec"></div><p class="xs mut">Actual achievement remains unchanged: current values above are recalculated from the real ledger every time.</p>';
  drawer('What-If simulator — ' + esc(c.n) + ' · ' + E.MON[WI.m] + ' 2027', body, '<button class="btn" data-act="wiReset">Reset simulation</button><button class="btn" data-act="wiMin" ' + (closed ? 'disabled' : '') + '>Calculate minimum remaining purchase</button><button class="btn" data-act="wiRecBtn">Generate proposed purchase</button><button class="btn pri" data-act="wiTask">Create follow-up task</button>', 'wide');
  document.querySelectorAll('[data-wi]').forEach(function (el) { el.addEventListener('change', wiChange); });
}
function wiChange(ev) { var el = ev.target, k = el.dataset.wi; if (k === 'foc') WI.foc[el.dataset.i] = Math.max(0, +el.value || 0); else if (k === 'day') WI.day = +el.value || 1; else WI.gen = Math.max(0, +el.value || 0); WI.split = 0; var y = document.querySelector('.drawer .db').scrollTop; renderWI(); document.querySelector('.drawer .db').scrollTop = y; }
ACT.wiReset = function () { WI = null; ACT.whatIf(); };
ACT.wiMin = function () {
  var c = E.byCode[WI.c], R = E.calc(c, WI.m), pol = E.state.policy;
  if (!(R.qualTarget > 0)) { toast('No qualification target — minimum purchase cannot be calculated.'); return; }
  WI.foc = {}; R.foc.lines.forEach(function (l, i) { WI.foc[i] = Math.ceil(l.gapC); });
  var focVal = E.sum(R.foc.lines, function (l, i) { return Math.ceil(l.gapC) * l.ppc; });
  var qg = R.gap || 0, ag = R.qualified ? (R.all.gap || 0) : R.all.target;
  if (pol.basis === 'incremental') { WI.gen = Math.ceil(qg + ag + (pol.focusedInAll ? -Math.min(ag, focVal) : 0)); WI.split = Math.ceil(qg); }
  else { WI.gen = Math.max(0, Math.ceil(qg + ag - focVal)); WI.split = 0; }
  if (!pol.focusedInAll && pol.basis === 'incremental' && ag === 0) WI.split = 0;
  renderWI();
  var el = document.getElementById('wiRec'); if (el) el.innerHTML = '<div class="okbox" style="margin-top:8px">' + ic('check') + '<div>Minimum remaining purchase under the current policy (' + (pol.basis === 'incremental' ? 'incremental: first SAR ' + f0(qg) + ' completes qualification, then SAR ' + f0(ag) + ' general and the Focused cases count to loyalty' : 'retrospective: Focused cases also count toward the qualification target') + '). Assumes the order is placed as two invoices in this order; ' + (pol.crossing === 'prorata' ? 'a single combined invoice would be split pro-rata at the threshold and need more.' : 'crossing rule: ' + pol.crossing + '.') + ' Exact minimum depends on unconfirmed rules.</div></div>';
};
function wiRecText() {
  var c = E.byCode[WI.c], R = E.calc(c, WI.m), lines = [];
  if (WI.gen > 0) lines.push('General range (any SKU): SAR ' + f0(WI.gen));
  R.foc.lines.forEach(function (l, i) { if (WI.foc[i] > 0) lines.push(l.name + ': ' + fN(WI.foc[i]) + ' cases (≈ SAR ' + f0(WI.foc[i] * l.ppc) + ')'); });
  return lines;
}
ACT.wiRecBtn = function () {
  var lines = wiRecText(); if (!lines.length) { ACT.wiMin(); lines = wiRecText(); }
  var el = document.getElementById('wiRec'); if (el) el.innerHTML = '<div class="card" style="margin-top:8px"><div class="hd">Proposed purchase recommendation <span class="sp-auto"></span><span class="xs mut">ready for WINIT Recommended Sales Order (future)</span></div><div class="bd"><ol style="margin:0;padding-left:18px">' + lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ol><div class="xs mut" style="margin-top:4px">Subject to stock availability, price list and credit-limit validation (not available in the prototype).</div></div></div>';
};
ACT.wiTask = function () { var lines = wiRecText(); var c = E.byCode[WI.c]; closeDrawer(); taskModal({ codes: [c.c], m: WI.m, action: lines.length ? 'Proposed order from What-If simulation' : 'Close remaining loyalty gaps', rec: lines.length ? lines : E.calc(c, WI.m).opp.actions }); };

/* ---------------- follow-up tasks (shared with Action Center) ---------------- */
function addDays(iso, n) { var d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function taskModal(o) {
  var codes = o.codes, m = o.m === undefined ? (S.route === 'c' ? +S.params[1] : S.month) : o.m, c0 = E.byCode[codes[0]], R0 = E.calc(c0, m);
  var rec = o.rec || R0.opp.actions, multi = codes.length > 1;
  var body = (multi ? '<div class="infobox">' + ic('users') + '<div>Creating <b>' + codes.length + '</b> follow-up tasks — one per customer, each assigned to that customer’s own salesman or supervisor, with its own recommended action.</div></div>' : '<div class="row" style="gap:6px;margin-bottom:6px">' + tier(R0.tier) + '<b>' + esc(c0.n) + '</b><span class="mut">' + c0.c + ' · ' + E.MON[m] + ' 2027</span></div>') +
    '<div class="fgrid"><label class="f">Assign to<select class="inp" id="tkRole"><option value="Salesman">Customer’s salesman' + (multi ? '' : ' — ' + esc(c0.salesman)) + '</option><option value="Supervisor">Supervisor' + (multi ? '' : ' — ' + esc(c0.supervisor)) + '</option></select></label>' +
    '<label class="f">Due date<input class="inp" type="date" id="tkDue" value="' + addDays(E.repDate(), 3) + '"></label>' +
    '<label class="f">Priority<select class="inp" id="tkPri"><option>High</option><option selected>Medium</option><option>Low</option></select></label>' +
    '<label class="f">Action<input class="inp" id="tkAct" value="' + esc(o.action || (R0.qualified ? 'Complete remaining Focused SKU / All SKU targets' : 'Reach monthly qualification')) + '"></label>' +
    (multi ? '' : '<label class="f full">Recommended action (from the opportunity engine)<textarea class="inp" id="tkRec" rows="4">' + esc(rec.join('\n')) + '</textarea></label>') +
    '<label class="f full">Notes<textarea class="inp" id="tkNotes" rows="2" placeholder="Optional"></textarea></label></div><p class="xs mut">Simulated task assignment — no email, SMS or WhatsApp is sent from the prototype.</p>';
  modal(multi ? 'Create follow-ups' : 'Create follow-up', body, '<button class="btn" data-act="closeModal">Cancel</button><button class="btn pri" data-act="tkSave">Create ' + (multi ? codes.length + ' tasks' : 'task') + '</button>');
  ACT.tkSave = function () {
    var role = document.getElementById('tkRole').value, due = document.getElementById('tkDue').value, pri = document.getElementById('tkPri').value, act = document.getElementById('tkAct').value, notes = document.getElementById('tkNotes').value, recEl = document.getElementById('tkRec');
    codes.forEach(function (code) {
      var c = E.byCode[code], R = E.calc(c, m);
      var t = { id: 'T' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), code: code, m: m, action: act, rec: recEl ? recEl.value.split('\n').filter(Boolean) : R.opp.actions.slice(), assignee: role === 'Salesman' ? c.salesman : c.supervisor, assigneeRole: role,
        due: due, priority: pri, notes: notes, status: 'Open', created: E.repDate(), createdBy: S.role, history: [{ ts: new Date().toISOString(), rep: E.repDate(), user: S.role, txt: 'Created and assigned to ' + (role === 'Salesman' ? c.salesman : c.supervisor) }],
        base: { net: R.net || 0, allE: R.all.eligible || 0, focE: R.foc.elig || 0, qualPct: R.qualPct || 0 }, opp: R.opp.total || 0, skus: R.opp.skus };
      S.tasks.unshift(t); audit('Follow-up created', c.c + ' · ' + act + ' → ' + t.assignee, c.c);
    });
    S.sel = {}; save(); closeModal(); toast(codes.length + ' follow-up task' + (codes.length > 1 ? 's' : '') + ' created (simulated assignment)'); rerender();
  };
}
ACT.newTask = function (el) { taskModal({ codes: [el.dataset.c || S.params[0]] }); };
ACT.bulkTask = function () { var codes = Object.keys(S.sel); if (!codes.length) { toast('Select customers first'); return; } taskModal({ codes: codes, m: S.month }); };

/* ---------------- disputes ---------------- */
ACT.dispute = function (el) {
  var code = S.params[0], m = +S.params[1], c = E.byCode[code], R = E.calc(c, m);
  var d = el && el.dataset && el.dataset.id ? S.disputes.filter(function (x) { return x.id === el.dataset.id; })[0] : S.disputes.filter(function (x) { return x.code === code && x.m === m && x.status !== 'Resolved'; })[0];
  var body = '<div class="row" style="gap:6px">' + tier(R.tier) + '<b>' + esc(c.n) + '</b><span class="mut">' + E.MON[m] + ' 2027</span>' + pill(R.qStatus) + '</div>' +
    '<div class="split" style="margin-top:8px">' + stat('Net eligible sales', 'SAR ' + sar(R.net), 'target ' + sar(R.qualTarget)) + stat('Qualification', pc(R.qualPct), R.qualDate || '') + stat('All SKU', R.all.locked ? 'Locked' : pc(R.all.pct), 'SAR ' + sar(R.all.eligible)) + stat('Focused', R.foc.configured ? R.foc.achieved + ' / ' + R.foc.total : 'n/c', R.foc.configured ? fN(R.foc.elig) + ' eligible CS' : '') + '</div>' +
    '<div class="row" style="margin:8px 0;gap:6px"><button class="btn sm" data-act="traceFull" data-c="' + code + '" data-m="' + m + '">Review contributing invoices</button><button class="btn sm" data-act="dsGo" data-sub="excluded">Excluded invoices (' + R.excluded.length + ')</button><button class="btn sm" data-act="dsGo" data-sub="returns">Returns &amp; adjustments</button><button class="btn sm" data-act="dsGo" data-sub="skus">SKU quantities</button></div>';
  if (d) {
    body += '<div class="card"><div class="hd">Dispute ' + d.id + ' — ' + esc(d.reason) + '<span class="sp-auto"></span>' + pill(d.status) + '</div><div class="bd"><div class="tl">' + d.notes.map(function (n) { return '<div class="e">' + esc(n.txt) + '<div class="xs mut">' + n.ts.slice(0, 16).replace('T', ' ') + ' · ' + esc(n.user) + '</div></div>'; }).join('') + '</div>' +
      (d.adj ? '<div class="note">Adjustment request: <b>' + esc(d.adj.component) + ' SAR ' + f2(d.adj.value) + '</b> — ' + esc(d.adj.justification) + ' · maker ' + esc(d.adj.maker) + ' · ' + pill(d.adj.status) + (d.adj.checker ? ' checker ' + esc(d.adj.checker) : '') + '</div>' : '') +
      (d.status !== 'Resolved' ? '<label class="f" style="margin-top:6px">Investigation note<textarea class="inp" id="dsNote" rows="2"></textarea></label>' + (d.adj ? '' : '<div class="fgrid" style="margin-top:6px"><label class="f">Adjustment request (optional) — component<select class="inp" id="dsComp"><option value="">No adjustment</option><option>Qualification</option><option>All SKU</option><option>Focused SKU</option><option>Reward</option></select></label><label class="f">Value SAR (±)<input class="inp" type="number" id="dsVal"></label><label class="f full">Justification<input class="inp" id="dsJust"></label></div>') : '') + '</div></div>';
  } else {
    body += '<div class="fgrid"><label class="f full">Dispute reason<select class="inp" id="dsReason"><option>Customer claims missing invoice</option><option>Return wrongly applied</option><option>Focused SKU quantity disputed</option><option>Target disputed</option><option>Qualification reversal disputed</option><option>Reward amount disputed</option></select></label>' +
      '<label class="f full">Notes<textarea class="inp" id="dsNote" rows="3"></textarea></label><label class="f">Adjustment request (optional) — component<select class="inp" id="dsComp"><option value="">No adjustment</option><option>Qualification</option><option>All SKU</option><option>Focused SKU</option><option>Reward</option></select></label><label class="f">Value SAR (±)<input class="inp" type="number" id="dsVal"></label><label class="f full">Justification<input class="inp" id="dsJust"></label></div>';
  }
  body += '<p class="xs mut">Calculated achievement cannot be overwritten directly. Adjustments go through maker-checker approval (Reward Approval) and are recorded in the audit trail.</p>';
  var foot = d ? (d.status !== 'Resolved' ? '<button class="btn" data-act="dsSave" data-id="' + d.id + '" data-st="Under Investigation">Add note</button><button class="btn pri" data-act="dsSave" data-id="' + d.id + '" data-st="Resolved">Mark resolved</button>' : '<button class="btn" data-act="closeDrawer">Close</button>') : '<button class="btn" data-act="closeDrawer">Cancel</button><button class="btn pri" data-act="dsSave">Record dispute</button>';
  drawer('Achievement review & dispute', body, foot, 'wide');
};
ACT.dsGo = function (el) { closeDrawer(); S.invSub = el.dataset.sub; go('c/' + S.params[0] + '/' + S.params[1] + '/invoices'); };
ACT.dsSave = function (el) {
  var code = S.params[0], m = +S.params[1], now = new Date().toISOString(), note = (document.getElementById('dsNote') || {}).value || '';
  var comp = document.getElementById('dsComp'), adj = comp && comp.value ? { component: comp.value, value: +document.getElementById('dsVal').value || 0, justification: document.getElementById('dsJust').value || '', status: 'Pending', maker: S.role, checker: null, decided: null } : null;
  var d;
  if (el.dataset.id) { d = S.disputes.filter(function (x) { return x.id === el.dataset.id; })[0]; if (note) d.notes.push({ ts: now, user: S.role, txt: note }); if (adj && !d.adj) d.adj = adj; d.status = el.dataset.st; if (d.status === 'Resolved') d.notes.push({ ts: now, user: S.role, txt: 'Marked resolved' }); }
  else { d = { id: 'D' + (S.disputes.length + 101), code: code, m: m, reason: document.getElementById('dsReason').value, status: 'Open', created: E.repDate(), notes: [{ ts: now, user: S.role, txt: note || 'Dispute recorded' }], adj: adj }; S.disputes.unshift(d); }
  audit('Dispute ' + (el.dataset.id ? d.status.toLowerCase() : 'recorded'), code + ' ' + E.MON[m] + ' · ' + d.reason + (adj ? ' · adjustment ' + adj.component + ' SAR ' + adj.value + ' sent for approval' : ''), code);
  save(); closeDrawer(); toast('Dispute ' + d.id + ' — ' + d.status); rerender();
};

/* ---------------- customer statement ---------------- */
var STMT_AR = { 'Customer Loyalty Statement': 'كشف ولاء العميل', 'Customer': 'العميل', 'Customer code': 'رمز العميل', 'Membership tier': 'فئة العضوية', 'Month': 'الشهر', 'Monthly sales target': 'هدف المبيعات الشهري', 'Actual eligible sales': 'المبيعات المؤهلة الفعلية',
  'Qualification achievement': 'نسبة التأهل', 'Qualification status': 'حالة التأهل', 'All SKU target and achievement': 'هدف جميع الأصناف والإنجاز', 'Focused SKU target and achievement': 'هدف الأصناف المركزة والإنجاز', 'Remaining opportunities': 'الفرص المتبقية', 'Rewards': 'المكافآت',
  'Reporting date': 'تاريخ التقرير', 'Last synchronisation': 'آخر مزامنة', 'Calculation notes': 'ملاحظات الحساب', 'SKU': 'الصنف', 'Target CS': 'الهدف (كرتون)', 'Eligible CS': 'المؤهل (كرتون)', 'Remaining': 'المتبقي', 'Achievement': 'الإنجاز' };
S.stmtLang = 'en';
ACT.statement = function () {
  var c = E.byCode[S.params[0]], m = +S.params[1], R = E.calc(c, m), L = function (k) { return S.stmtLang === 'ar' ? (STMT_AR[k] || k) : k; };
  var kind = R.period === 'future' ? 'DRAFT' : R.closure === 'Closed' ? 'FINALIZED' : 'PROVISIONAL';
  var html = '<div class="stmt" id="stmt" dir="' + (S.stmtLang === 'ar' ? 'rtl' : 'ltr') + '"><div class="wm">' + kind + '</div>' +
    '<div class="row sp"><div>' + (LOGO.saudia ? '<img src="' + LOGO.saudia + '" style="height:42px">' : '') + '</div><div style="text-align:' + (S.stmtLang === 'ar' ? 'left' : 'right') + '"><h1>' + L('Customer Loyalty Statement') + '</h1><div>SADAFCO Loyalty Program 2027 · ' + E.MONL[m] + ' 2027</div><div class="pill ' + (kind === 'FINALIZED' ? 'p-g' : kind === 'DRAFT' ? 'p-n' : 'p-a') + '">' + kind + ' STATEMENT</div></div></div><hr>' +
    '<table class="t"><tr><td>' + L('Customer') + '</td><td><b>' + esc(c.n) + '</b></td><td>' + L('Customer code') + '</td><td>' + c.c + '</td></tr><tr><td>' + L('Membership tier') + '</td><td>' + R.tier + '</td><td>' + L('Month') + '</td><td>' + E.MONL[m] + ' 2027</td></tr>' +
    '<tr><td>' + L('Monthly sales target') + '</td><td>SAR ' + f2(R.qualTarget) + '</td><td>' + L('Actual eligible sales') + '</td><td>' + (R.period === 'future' ? '—' : 'SAR ' + f2(R.net)) + '</td></tr><tr><td>' + L('Qualification achievement') + '</td><td>' + (R.period === 'future' ? '—' : pc(R.qualPct)) + '</td><td>' + L('Qualification status') + '</td><td>' + R.qStatus + '</td></tr>' +
    '<tr><td>' + L('All SKU target and achievement') + '</td><td colspan="3">SAR ' + f2(R.all.target) + ' · ' + (R.all.locked ? 'locked until qualification' : 'SAR ' + f2(R.all.eligible) + ' (' + pc(R.all.pct) + ')') + '</td></tr>' +
    '<tr><td>' + L('Focused SKU target and achievement') + '</td><td colspan="3">' + (R.foc.configured ? fN(R.foc.targetCases) + ' CS · ' + (R.foc.locked ? 'locked until qualification' : f2(R.foc.elig) + ' CS (' + pc(R.foc.aggPct) + '), ' + R.foc.achieved + ' of ' + R.foc.total + ' SKUs achieved') : 'not configured for this month') + '</td></tr></table>' +
    (R.foc.configured ? '<table class="t" style="margin-top:8px"><tr><th>' + L('SKU') + '</th><th class="num">' + L('Target CS') + '</th><th class="num">' + L('Eligible CS') + '</th><th class="num">' + L('Remaining') + '</th><th class="num">' + L('Achievement') + '</th></tr>' + R.foc.lines.map(function (l) { return '<tr><td>' + esc(l.name) + '</td><td class="num">' + f2(l.targetCases) + '</td><td class="num">' + (R.period === 'future' ? '—' : f2(l.elig)) + '</td><td class="num">' + f2(l.gapC) + '</td><td class="num">' + (R.period === 'future' ? '—' : pc(l.pct)) + '</td></tr>'; }).join('') + '</table>' : '') +
    '<h4>' + L('Remaining opportunities') + '</h4><ul class="opp">' + opportunityText(R).map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
    '<h4>' + L('Rewards') + '</h4><div>' + (R.eligible ? (R.reward.state === 'Calculation Pending' ? 'Calculation Pending' : R.reward.state + ': SAR ' + f2(R.reward.earned || 0) + ' of SAR ' + f2(R.reward.max) + ' planned (' + f2(R.reward.points) + ' points)') : 'Not eligible for rewards (Red tier)') + '</div>' +
    '<h4>' + L('Calculation notes') + '</h4><div class="xs">' + L('Reporting date') + ' ' + E.repDate() + ' · ' + L('Last synchronisation') + ' ' + lastSync().text + ' · Qualification target = loyalty target ÷ 6% · values exclude VAT · ' + (kind !== 'FINALIZED' ? 'Figures are provisional and may change until the month is closed. ' : '') + 'Demonstration data: simulated transactions. Powered by WINIT.</div></div>';
  modal('Customer loyalty statement', '<div class="row noprint" style="margin-bottom:8px;gap:6px"><div class="seg"><button class="' + (S.stmtLang === 'en' ? 'on' : '') + '" data-act="stmtLang" data-v="en">English</button><button class="' + (S.stmtLang === 'ar' ? 'on' : '') + '" data-act="stmtLang" data-v="ar">العربية (preview)</button></div><span class="xs mut">Arabic statement labels prepared for a future release.</span></div>' + html,
    '<button class="btn" data-act="stmtDl">' + ic('dl') + ' Download (HTML)</button><button class="btn pri" data-act="stmtPrint">' + ic('print') + ' Print / PDF</button>', 'wide');
};
ACT.stmtLang = function (el) { S.stmtLang = el.dataset.v; ACT.statement(); };
function printHTML(inner) { var pa = document.getElementById('printarea'); pa.innerHTML = inner; setTimeout(function () { window.print(); }, 50); }
ACT.stmtPrint = function () { printHTML(document.getElementById('stmt').outerHTML); audit('Statement printed', S.params[0] + ' ' + E.MON[+S.params[1]], S.params[0]); };
ACT.stmtDl = function () { var css = Array.prototype.map.call(document.querySelectorAll('style'), function (s) { return s.textContent; }).join('\n'); download('loyalty-statement-' + S.params[0] + '-' + E.MON[+S.params[1]] + '2027.html', '<!doctype html><meta charset="utf-8"><title>Loyalty statement</title><style>' + css + '</style><body style="background:#fff">' + document.getElementById('stmt').outerHTML, 'text/html'); };
ACT.scPrint = function () { printHTML('<div style="padding:10px">' + document.querySelector('.schead .who').outerHTML + document.querySelector('.scbody').innerHTML + '</div>'); };
ACT.scExport = function () {
  var R = curR(), c = R.c;
  var rows = [['Customer', c.c + ' ' + c.n], ['Month', E.MONL[R.m] + ' 2027'], ['Tier', R.tier], ['Qualification target', (R.qualTarget || 0).toFixed(2)], ['Net eligible sales', (R.net || 0).toFixed(2)], ['Achievement %', R.qualPct == null ? '' : (R.qualPct * 100).toFixed(2)], ['Gap', (R.gap || 0).toFixed(2)], ['Status', R.qStatus],
    ['Loyalty target', (R.t.lt || 0).toFixed(2)], ['All SKU target', R.all.target.toFixed(2)], ['All SKU eligible', (R.all.eligible || 0).toFixed(2)], ['Focused target cases', (R.foc.targetCases || 0).toFixed(2)], ['Focused eligible cases', (R.foc.elig || 0).toFixed(2)], ['Focused SKUs achieved', R.foc.achieved + '/' + R.foc.total], ['Reward max', (R.reward.max || 0).toFixed(2)], ['Reward earned', R.reward.earned == null ? '' : R.reward.earned.toFixed(2)], ['Reward state', R.reward.state]]
    .concat(R.foc.lines.map(function (l) { return ['SKU ' + l.name, 'target ' + l.targetCases.toFixed(2) + ' / eligible ' + l.elig.toFixed(2) + ' / gap ' + l.gapC.toFixed(2)]; }));
  exportCSV('scorecard-' + c.c + '-' + E.MON[R.m] + '2027.csv', ['Field', 'Value'], rows);
};
