/* =====================================================================================
   Screen 1 — Customer Loyalty Performance List (default landing screen)
   + smart insight definitions and the "Ask Loyalty Insights" rule-based parser (shared).
   ===================================================================================== */
'use strict';

/* ---------- smart insights (predicates over the shared engine results) ---------- */
function prevR(R) { return R.m > 0 ? E.calc(R.c, R.m - 1) : null; }
var INSIGHTS = [
  // 16.1 qualification opportunities
  { id: 'noSales', g: 'Qualification', n: 'Customers with no sales', why: 'Target configured, sales data complete, no invoices this month', act: 'Salesman visit / call today', p: function (R) { return R.noSales; }, v: function (R) { return R.gap; } },
  { id: 'lt25', g: 'Qualification', n: 'Below 25% achievement', why: 'Purchasing but far from the monthly target', act: 'Review order frequency with the customer', p: function (R) { return R.qualTarget > 0 && R.invCount > 0 && R.qualPct < 0.25; }, v: function (R) { return R.gap; } },
  { id: 'lt50', g: 'Qualification', n: '25% – 50% achievement', why: 'Below half of the qualification target', act: 'Plan an additional order this week', p: function (R) { return R.qualTarget > 0 && R.qualPct >= 0.25 && R.qualPct < 0.5; }, v: function (R) { return R.gap; } },
  { id: 'p50_90', g: 'Qualification', n: '50% – 90% achievement', why: 'Progressing but not yet near qualification', act: 'Push the run rate to the required daily sales', p: function (R) { return R.qualTarget > 0 && R.qualPct >= 0.5 && R.qualPct < 0.9; }, v: function (R) { return R.gap; } },
  { id: 'p90_99', g: 'Qualification', n: '90% – 99.99% achievement', why: 'Very close to unlocking loyalty', act: 'One more order unlocks loyalty', p: function (R) { return R.qualTarget > 0 && !R.qualified && R.qualPct >= 0.9 && R.qualPct < 1; }, v: function (R) { return R.gap; } },
  { id: 'smallGap', g: 'Qualification', n: 'Small purchase needed to qualify', why: 'Qualification gap ≤ SAR ' + f0(E.DEFAULT_POLICY.smallGap), act: 'Offer a top-up order', p: function (R) { return !R.qualified && R.gap > 0 && R.gap <= E.state.policy.smallGap && R.invCount > 0; }, v: function (R) { return R.gap; } },
  { id: 'hvNotQ', g: 'Qualification', n: 'High-value customers not yet qualified', why: 'Platinum / Gold customers below 100%', act: 'Supervisor joint visit', p: function (R) { return (R.tier === 'Platinum' || R.tier === 'Gold') && R.qualTarget > 0 && !R.qualified; }, v: function (R) { return R.gap; } },
  { id: 'projMiss', g: 'Qualification', n: 'Projected to miss qualification', why: 'Run-rate projection At Risk / High Risk', act: 'Raise the daily run rate', p: function (R) { return R.proj && (R.proj.cls === 'At Risk' || R.proj.cls === 'High Risk'); }, v: function (R) { return R.gap; } },
  { id: 'lastNotThis', g: 'Qualification', n: 'Qualified last month, not this month', why: 'Lost momentum vs previous month', act: 'Check for service or stock issues', p: function (R) { var p = prevR(R); return p && p.qualified && !R.qualified && R.qualTarget > 0; }, v: function (R) { return R.gap; } },
  // 16.2 loyalty opportunities
  { id: 'qNoLoy', g: 'Loyalty', n: 'Qualified, no loyalty achievement yet', why: 'Loyalty unlocked but no eligible loyalty purchases', act: 'Present the Focused SKU list', p: function (R) { return R.qualified && R.eligible && !(R.all.eligible > 1) && !(R.foc.elig > 0.5); }, v: function (R) { return R.opp.allGap + R.opp.focGapSar; } },
  { id: 'allNotFoc', g: 'Loyalty', n: 'All SKU achieved, Focused SKU pending', why: '20% component done; 80% component open', act: 'Sell the pending Focused SKUs', p: function (R) { return R.all.pct >= 1 && R.foc.configured && !R.foc.done; }, v: function (R) { return R.opp.focGapSar; }, c: function (R) { return R.foc.sumGap; } },
  { id: 'focNotAll', g: 'Loyalty', n: 'Focused SKU achieved, All SKU pending', why: '80% component done; All SKU value remaining', act: 'Add any-SKU volume', p: function (R) { return R.foc.done && R.all.pct < 1; }, v: function (R) { return R.all.gap; } },
  { id: 'missOne', g: 'Loyalty', n: 'Missing only one Focused SKU', why: 'Qualified; exactly one Focused SKU below 100%', act: 'Sell the single pending SKU', p: function (R) { return R.qualified && R.foc.configured && R.foc.total - R.foc.achieved === 1; }, v: function (R) { return R.opp.focGapSar; }, c: function (R) { return R.foc.sumGap; } },
  { id: 'missTwo', g: 'Loyalty', n: 'Missing only two Focused SKUs', why: 'Qualified; two Focused SKUs below 100%', act: 'Bundle the two pending SKUs', p: function (R) { return R.qualified && R.foc.configured && R.foc.total - R.foc.achieved === 2; }, v: function (R) { return R.opp.focGapSar; }, c: function (R) { return R.foc.sumGap; } },
  { id: 'closeFull', g: 'Loyalty', n: 'Close to full loyalty completion', why: 'Overall completion ≥ 85% but not fully achieved', act: 'Close the remaining gaps', p: function (R) { return R.overall >= 0.85 && !R.full; }, v: function (R) { return R.opp.allGap + R.opp.focGapSar; } },
  { id: 'bigPot', g: 'Loyalty', n: 'Significant unearned reward potential', why: 'More than SAR 10,000 of reward still to earn', act: 'Explain the reward the customer can still earn', p: function (R) { return R.eligible && R.period !== 'future' && R.reward.potential > 10000 && !R.full; }, v: function (R) { return R.reward.potential; } },
  { id: 'repIncomplete', g: 'Loyalty', n: 'Repeated incomplete loyalty achievement', why: 'Qualified in 2+ months this year without completing loyalty', act: 'Review the Focused SKU fit for this customer', p: function (R) { var n = 0; for (var m = 0; m <= R.m; m++) { var x = E.calc(R.c, m); if (x.qualified && !x.full && x.period !== 'future') n++; } return n >= 2; }, v: function (R) { return R.opp.allGap + R.opp.focGapSar; } },
  // 16.3 product opportunities
  { id: 'focZero', g: 'Product', n: 'Focused SKUs with zero purchases', why: 'At least one Focused SKU not bought at all this month', act: 'Introduce the missing SKU', p: function (R) { return R.foc.configured && R.invCount > 0 && R.foc.lines.some(function (l) { return l.net <= 0; }); }, v: function (R) { return E.sum(R.foc.lines.filter(function (l) { return l.net <= 0; }), function (l) { return l.targetSar; }); }, c: function (R) { return E.sum(R.foc.lines.filter(function (l) { return l.net <= 0; }), function (l) { return l.targetCases; }); } },
  { id: 'bigCaseGap', g: 'Product', n: 'Largest Focused SKU case gaps', why: 'Remaining SKU-specific cases ≥ 500', act: 'Prioritise high-volume SKU orders', p: function (R) { return R.foc.configured && R.period !== 'future' && R.foc.sumGap >= 500; }, v: function (R) { return R.opp.focGapSar; }, c: function (R) { return R.foc.sumGap; } },
  { id: 'otherNotFoc', g: 'Product', n: 'Buying other products but not Focused SKUs', why: 'Invoices exist but no Focused SKU purchase activity', act: 'Cross-sell the Focused range', p: function (R) { return R.foc.configured && R.invCount > 0 && R.foc.net <= 0; }, v: function (R) { return R.foc.targetSar; }, c: function (R) { return R.foc.targetCases; } },
  { id: 'skuSlow', g: 'Product', n: 'Focused SKU below required run rate', why: 'A Focused SKU is below 70% of the pace needed by today', act: 'Increase the SKU in the next order', p: function (R) { if (!R.foc.configured || R.period !== 'current') return false; var fr = E.state.scen.date[2] / E.dim(R.m); return R.foc.lines.some(function (l) { return l.net < l.targetCases * fr * 0.7; }); }, v: function (R) { return R.opp.focGapSar; }, c: function (R) { return R.foc.sumGap; } },
  { id: 'incompleteGroups', g: 'Product', n: 'SKU groups with incomplete achievement', why: '1L WM group below 100%', act: 'Push any 1L WM item code', p: function (R) { return R.qualified && R.foc.lines.some(function (l) { return l.group && l.pct < 1; }); }, v: function (R) { return E.sum(R.foc.lines.filter(function (l) { return l.group; }), function (l) { return l.gapC * l.ppc; }); }, c: function (R) { return E.sum(R.foc.lines.filter(function (l) { return l.group; }), function (l) { return l.gapC; }); } },
  // 16.4 risk & exceptions
  { id: 'declining', g: 'Risk', n: 'Declining comparable-period sales', why: 'Below 80% of the same month last year (pro-rated)', act: 'Investigate competitor activity', p: function (R) { var h = R.c.h25[R.m]; if (!(h > 0) || R.period === 'future') return false; var fr = R.period === 'current' ? E.state.scen.date[2] / E.dim(R.m) : 1; return R.net < 0.8 * h * fr; }, v: function (R) { return R.c.h25[R.m] - R.net; } },
  { id: 'returns', g: 'Risk', n: 'Unusual returns', why: 'Returns above 3% of gross sales or a qualification reversal', act: 'Review returns with the depot', p: function (R) { return R.gross > 0 && R.returns / R.gross > 0.03; }, v: function (R) { return R.returns; } },
  { id: 'noInvDays', g: 'Risk', n: 'No invoices for 7+ days', why: 'Last invoice more than 7 days before the reporting date', act: 'Call the customer', p: function (R) { if (R.period !== 'current' || !(R.qualTarget > 0)) return false; var d = E.state.scen.date[2]; if (d < 8) return false; return !R.lastInv || (d - +R.lastInv.slice(8)) > 7; }, v: function (R) { return R.gap; } },
  { id: 'missing', g: 'Risk', n: 'Missing monthly targets', why: 'Assigned customer without a monthly target', act: 'Load the target via Monthly Target Management', p: function (R) { return R.t.missing; } },
  { id: 'focCfg', g: 'Risk', n: 'Incomplete Focused SKU configuration', why: 'No Focused SKU plan for a Q1 month', act: 'Complete the Focused SKU plan', p: function (R) { return R.c.eligible && R.m <= 2 && !R.planned && R.t.lt > 0; } },
  { id: 'sync', g: 'Risk', n: 'Affected by delayed SAP synchronisation', why: 'Depot feed incomplete — actuals provisional', act: 'Follow up with IT / depot', p: function (R) { return R.dataPending; } },
  { id: 'reversal', g: 'Risk', n: 'Qualification reversals', why: 'Credit note dropped sales below target after qualifying', act: 'Recalculate and confirm with Finance', p: function (R) { return !!R.reversal; }, v: function (R) { return R.reversal ? R.reversal.amount : 0; } },
  { id: 'rewardExc', g: 'Risk', n: 'Unresolved reward exceptions', why: 'Open disputes or rejected / reversed rewards', act: 'Resolve in Reward Approval', p: function (R) { return S.disputes.some(function (d) { return d.code === R.c.c && d.m === R.m && d.status !== 'Resolved'; }) || R.reward.state === 'Reversed'; } }
];
var INS = {}; INSIGHTS.forEach(function (i) { INS[i.id] = i; });

/* ---------- KPI quick filters ---------- */
var KPIF = {
  active: { n: 'Active purchasing', p: function (R) { return R.invCount > 0; } },
  qualified: { n: 'Qualified', p: function (R) { return R.qualified; } },
  noSales: { n: 'No sales', p: function (R) { return R.noSales; } },
  full: { n: 'Fully achieved', p: function (R) { return R.full; } },
  notq: { n: 'Not yet qualified', p: function (R) { return R.qualTarget > 0 && !R.qualified && R.period !== 'future'; } },
  pending: { n: 'Data pending', p: function (R) { return R.dataPending; } },
  missing: { n: 'Target missing', p: function (R) { return R.t.missing; } },
  near: { n: 'Near qualification', p: function (R) { return R.qStatus === 'Near Qualification'; } },
  eligible: { n: 'Reward-eligible', p: function (R) { return R.eligible; } },
  opp: { n: 'With remaining opportunity', p: function (R) { return R.opp.total > 0; } }
};

/* ---------- filter model ---------- */
var FILTER_LABEL = { region: 'Region', depot: 'Depot', tier: 'Tier', qs: 'Qualification', channel: 'Channel', salesman: 'Salesman', supervisor: 'Supervisor', assign: 'Assignment', eligible: 'Eligibility',
  allS: 'All SKU status', focS: 'Focused SKU status', sku: 'Focused SKU', skuNone: 'Not purchased', pctMin: 'Achievement ≥', pctMax: 'Achievement <', gapMin: 'Gap ≥', gapMax: 'Gap ≤', oppMin: 'Opportunity ≥', data: 'Data status', closure: 'Period closure', action: 'Follow-up', focMin: 'Focused vol ≥', custS: 'Customer status', limit: 'Top' };
function fval(k, v) { if (/pct|focMin/.test(k)) return pc(v, 0); if (/gap|opp/.test(k)) return 'SAR ' + f0(v); return Array.isArray(v) ? v.join(', ') : v; }
function taskFor(code, m) { return S.tasks.filter(function (t) { return t.code === code && t.m === m; }); }
function passFilters(R, f, ignore) {
  var c = R.c;
  var scope = regionScope(); if (scope && c.region !== scope) return false;
  function inA(k, v) { return !f[k] || !f[k].length || ignore === k || f[k].indexOf(v) >= 0; }
  if (!inA('region', c.region) || !inA('depot', c.d) || !inA('tier', R.tier) || !inA('qs', R.qStatus) || !inA('channel', c.channel) || !inA('salesman', c.salesman) || !inA('supervisor', c.supervisor) || !inA('allS', R.all.status) || !inA('focS', R.foc.status) || !inA('custS', R.custStatus)) return false;
  if (f.assign && f.assign.length) { var as = !R.c.assigned ? 'Not assigned' : R.assignedNow ? 'Assigned' : R.c.removed ? 'Removed' : 'Not yet enrolled'; if (f.assign.indexOf(as) < 0) return false; } else if (!R.c.assigned) return false;
  if (f.eligible === 'Eligible' && !R.c.eligible) return false; if (f.eligible === 'Ineligible' && R.c.eligible) return false;
  if (f.data && f.data.length) { var ds = R.period === 'future' ? 'Not applicable' : R.dataPending ? 'Data Pending' : R.excluded.length ? 'Exceptions' : 'Complete'; if (f.data.indexOf(ds) < 0) return false; }
  if (f.closure && f.closure.length && f.closure.indexOf(R.closure) < 0) return false;
  if (f.action && f.action.length) { var ts = taskFor(c.c, R.m).map(taskStatus); var st = ts.length ? ts : ['No follow-up']; if (!st.some(function (s) { return f.action.indexOf(s) >= 0; })) return false; }
  if (f.sku) { var l = R.foc.lines.filter(function (x) { return x.name === f.sku; })[0]; if (!l) return false; }
  if (f.skuNone) { var l2 = R.foc.lines.filter(function (x) { return x.name === f.skuNone; })[0]; if (!l2 || l2.net > 0 || R.period === 'future') return false; }
  if (f.pctMin !== undefined && f.pctMin !== '' && !(R.qualPct >= f.pctMin)) return false;
  if (f.pctMax !== undefined && f.pctMax !== '' && !(R.qualPct < f.pctMax)) return false;
  if (f.gapMin !== undefined && f.gapMin !== '' && !(R.gap >= f.gapMin)) return false;
  if (f.gapMax !== undefined && f.gapMax !== '' && !(R.gap > 0 && R.gap <= f.gapMax)) return false;
  if (f.oppMin !== undefined && f.oppMin !== '' && !(R.opp.total >= f.oppMin)) return false;
  if (f.focMin !== undefined && f.focMin !== '' && !(R.foc.aggPct >= f.focMin)) return false;
  return true;
}
function searchMatch(R, q) { if (!q) return true; q = q.toLowerCase(); var c = R.c; return c.n.toLowerCase().indexOf(q) >= 0 || c.c.indexOf(q) >= 0 || (c.d || '').toLowerCase().indexOf(q) >= 0 || c.salesman.toLowerCase().indexOf(q) >= 0; }
function listRows(m, opt) {
  opt = opt || {}; m = m === undefined ? S.month : m;
  var rows = E.calcAll(m, true).filter(function (R) { return passFilters(R, S.f, opt.ignore) && searchMatch(R, S.q); });
  if (!opt.noKpi && S.kpi && KPIF[S.kpi]) rows = rows.filter(KPIF[S.kpi].p);
  if (S.smart && INS[S.smart]) rows = rows.filter(INS[S.smart].p);
  return rows;
}

/* ---------- columns ---------- */
function qpH(R) { return R.period === 'future' || R.qualPct === null || R.qualPct === undefined ? dash() : pctH(R.qualPct, R.period) + minibar(R.qualPct); }
function actualH(R) { if (R.period === 'future') return dash(); var v = '<a class="lnk" data-act="openTrace" data-c="' + R.c.c + '" data-m="' + R.m + '" title="Show contributing invoices">' + sar(R.net) + '</a>'; return R.dataPending ? '<i title="Provisional — depot data pending">' + v + ' ≈</i>' : v; }
var COLS = [
  { k: 'code', g: 'Customer', l: 'Code', w: 84, fz: 1, v: function (R) { return R.c.c; }, h: function (R) { return '<span class="mut">' + R.c.c + '</span>'; } },
  { k: 'name', g: 'Customer', l: 'Customer name', w: 230, fz: 1, v: function (R) { return R.c.n; }, h: function (R) { return '<button class="btn ghost sm" style="padding:0 3px;margin-right:2px" data-act="quickPreview" data-c="' + R.c.c + '" title="Quick preview" aria-label="Quick preview">👁</button><span class="cname lnk" data-act="openCust" data-c="' + R.c.c + '" title="' + esc(R.c.n) + '">' + esc(R.c.n) + '</span>'; } },
  { k: 'tier', g: 'Customer', l: 'Tier', w: 76, v: function (R) { return ['Platinum', 'Gold', 'Silver', 'Blue', 'Red'].indexOf(R.tier); }, h: function (R) { return tier(R.tier); } },
  { k: 'region', g: 'Customer', l: 'Region', w: 64, v: function (R) { return R.c.region; }, h: function (R) { return esc(R.c.region); } },
  { k: 'depot', g: 'Customer', l: 'Depot', w: 82, v: function (R) { return R.c.d; }, h: function (R) { return esc(R.c.d); } },
  { k: 'salesman', g: 'Customer', l: 'Salesman', w: 120, v: function (R) { return R.c.salesman; }, h: function (R) { return esc(R.c.salesman); } },
  { k: 'qT', g: 'Monthly Qualification', l: 'Monthly target SAR', w: 100, n: 1, sum: function (R) { return R.qualTarget || 0; }, v: function (R) { return R.qualTarget || -1; }, h: function (R) { return R.t.missing ? '<span class="pc-r" title="Target missing">Missing</span>' : R.t.zero ? '<span class="mut" title="Deliberately zero">0</span>' : sar(R.qualTarget); } },
  { k: 'net', g: 'Monthly Qualification', l: 'Actual net SAR', w: 100, n: 1, sum: function (R) { return R.period === 'future' ? 0 : R.net || 0; }, v: function (R) { return R.net || 0; }, h: actualH },
  { k: 'qPct', g: 'Monthly Qualification', l: 'Achievement %', w: 108, n: 1, pctOf: ['net', 'qT'], pctF: [function (R) { return R.qualTarget > 0 && R.period !== 'future' ? R.net || 0 : 0; }, function (R) { return R.qualTarget > 0 ? R.qualTarget : 0; }], v: function (R) { return R.qualPct === null || R.qualPct === undefined ? -1 : R.qualPct; }, h: qpH },
  { k: 'gap', g: 'Monthly Qualification', l: 'Qualification gap SAR', w: 104, n: 1, sum: function (R) { return R.gap || 0; }, v: function (R) { return R.gap || 0; }, h: function (R) { return R.period === 'future' ? dash() : R.gap > 0 ? sar(R.gap) : (R.qualTarget > 0 ? '<span class="pc-g">0</span>' : dash()); } },
  { k: 'surplus', g: 'Monthly Qualification', l: 'Surplus SAR', w: 90, n: 1, sum: function (R) { return R.surplus || 0; }, v: function (R) { return R.surplus || 0; }, h: function (R) { return R.surplus > 0 ? sar(R.surplus) : dash(); } },
  { k: 'inv', g: 'Monthly Qualification', l: 'Invoices', w: 62, n: 1, sum: function (R) { return R.invCount || 0; }, v: function (R) { return R.invCount || 0; }, h: function (R) { return R.period === 'future' ? dash() : fN(R.invCount); } },
  { k: 'lastInv', g: 'Monthly Qualification', l: 'Last invoice', w: 84, v: function (R) { return R.lastInv || ''; }, h: function (R) { return R.lastInv ? R.lastInv.slice(5) : dash(); } },
  { k: 'qDate', g: 'Monthly Qualification', l: 'Qualified on', w: 84, v: function (R) { return R.qualDate || ''; }, h: function (R) { return R.qualDate ? R.qualDate.slice(5) : dash(); } },
  { k: 'proj', g: 'Monthly Qualification', l: 'Projection', w: 104, v: function (R) { return R.proj ? R.proj.projPct : -1; }, h: function (R) { return R.proj ? pill(R.proj.cls, R.proj.why) : dash(); } },
  { k: 'projPct', g: 'Monthly Qualification', l: 'Projected %', w: 80, n: 1, v: function (R) { return R.proj ? R.proj.projPct : -1; }, h: function (R) { return R.proj ? pc(R.proj.projPct) : dash(); } },
  { k: 'lt', g: 'Loyalty Plan', l: 'Loyalty target SAR (6%)', w: 104, n: 1, sum: function (R) { return R.t.lt > 0 ? R.t.lt : 0; }, v: function (R) { return R.t.lt || 0; }, h: function (R) { return R.t.missing ? '<span class="pc-r">Missing</span>' : R.t.lt > 0 ? sar(R.t.lt) : '<span class="mut">0</span>'; } },
  { k: 'qs', g: 'Loyalty Plan', l: 'Qualification status', w: 128, v: function (R) { return R.qStatus; }, h: function (R) { return pill(R.qStatus); } },
  { k: 'allT', g: 'All SKU (20%)', l: 'Target SAR', w: 84, n: 1, sum: function (R) { return R.all.target || 0; }, v: function (R) { return R.all.target; }, h: function (R) { return R.all.target ? sar(R.all.target) : dash(); } },
  { k: 'allE', g: 'All SKU (20%)', l: 'Eligible actual SAR', w: 92, n: 1, sum: function (R) { return R.all.eligible || 0; }, v: function (R) { return R.all.eligible; }, h: function (R) { return R.period === 'future' || !R.all.target ? dash() : R.all.locked ? '<span class="mut" title="Locked until qualification">🔒 0</span>' : '<a class="lnk" data-act="openTrace" data-c="' + R.c.c + '" data-m="' + R.m + '" data-v="all">' + sar(R.all.eligible) + '</a>'; } },
  { k: 'allPct', g: 'All SKU (20%)', l: 'Achievement %', w: 96, n: 1, pctOf: ['allE', 'allT'], v: function (R) { return R.all.pct === null ? -1 : R.all.pct; }, h: function (R) { return R.all.pct === null || R.period === 'future' ? dash() : R.all.locked ? '<span class="mut">Locked</span>' : pctH(R.all.pct, R.period) + minibar(R.all.pct); } },
  { k: 'allGap', g: 'All SKU (20%)', l: 'Gap SAR', w: 80, n: 1, sum: function (R) { return R.period === 'future' ? 0 : R.all.gap || 0; }, v: function (R) { return R.all.gap || 0; }, h: function (R) { return R.period === 'future' || R.all.gap === null ? dash() : sar(R.all.gap); } },
  { k: 'allX', g: 'All SKU (20%)', l: 'Excess SAR', w: 76, n: 1, v: function (R) { return R.all.excess || 0; }, h: function (R) { return R.all.excess > 0 ? sar(R.all.excess) : dash(); } },
  { k: 'allS', g: 'All SKU (20%)', l: 'Status', w: 92, v: function (R) { return R.all.status; }, h: function (R) { return pill(R.all.status); } },
  { k: 'focT', g: 'Focused SKU (80%)', l: 'Target SAR', w: 84, n: 1, sum: function (R) { return R.foc.targetSar || 0; }, v: function (R) { return R.foc.targetSar; }, h: function (R) { return R.foc.targetSar ? sar(R.foc.targetSar) : dash(); } },
  { k: 'focTC', g: 'Focused SKU (80%)', l: 'Target cases', w: 78, n: 1, sum: function (R) { return R.foc.targetCases || 0; }, v: function (R) { return R.foc.targetCases; }, h: function (R) { return R.foc.configured ? fN(R.foc.targetCases) : (R.eligible ? '<span class="mut" title="Focused SKU plan not configured for this month">n/c</span>' : dash()); } },
  { k: 'focEC', g: 'Focused SKU (80%)', l: 'Eligible cases', w: 78, n: 1, sum: function (R) { return R.period === 'future' ? 0 : R.foc.elig || 0; }, v: function (R) { return R.foc.elig; }, h: function (R) { return !R.foc.configured || R.period === 'future' ? dash() : R.foc.locked ? '<span class="mut" title="Purchased ' + fN(R.foc.net) + ' cases — locked until qualification">🔒 ' + fN(R.foc.net) + '</span>' : fN(R.foc.elig); } },
  { k: 'focBuy', g: 'Focused SKU (80%)', l: 'Purchased cases', w: 80, n: 1, sum: function (R) { return R.period === 'future' ? 0 : R.foc.net || 0; }, v: function (R) { return R.foc.net; }, h: function (R) { return !R.foc.configured || R.period === 'future' ? dash() : fN(R.foc.net); } },
  { k: 'focN', g: 'Focused SKU (80%)', l: 'SKUs achieved', w: 74, v: function (R) { return R.foc.total ? R.foc.achieved / R.foc.total : -1; }, h: function (R) { return !R.foc.configured || R.period === 'future' ? (R.foc.configured ? '0 / ' + R.foc.total : dash()) : '<b class="' + (R.foc.achieved === R.foc.total ? 'pc-g' : '') + '">' + R.foc.achieved + '</b> / ' + R.foc.total; } },
  { k: 'focGap', g: 'Focused SKU (80%)', l: 'Remaining cases', w: 84, n: 1, sum: function (R) { return R.period === 'future' ? 0 : R.foc.sumGap || 0; }, v: function (R) { return R.foc.sumGap || 0; }, h: function (R) { return !R.foc.configured || R.period === 'future' ? dash() : fN(R.foc.sumGap); } },
  { k: 'focPct', g: 'Focused SKU (80%)', l: 'Volume ach. %', w: 96, n: 1, pctOf: ['focEC', 'focTC'], v: function (R) { return R.foc.aggPct === null ? -1 : R.foc.aggPct; }, h: function (R) { return R.foc.aggPct === null || R.period === 'future' ? dash() : R.foc.locked ? '<span class="mut">Locked</span>' : pctH(R.foc.aggPct, R.period) + minibar(R.foc.aggPct); } },
  { k: 'focW', g: 'Focused SKU (80%)', l: 'Reward-weighted %', w: 92, n: 1, v: function (R) { return R.foc.weighted === null ? -1 : R.foc.weighted; }, h: function (R) { return R.foc.weighted === null || R.foc.locked ? dash() : pc(R.foc.weighted); } },
  { k: 'focS', g: 'Focused SKU (80%)', l: 'Status', w: 92, v: function (R) { return R.foc.status; }, h: function (R) { return pill(R.foc.status); } },
  { k: 'overall', g: 'Overall', l: 'Loyalty completion', w: 92, n: 1, v: function (R) { return R.overall === null ? -1 : R.overall; }, h: function (R) { return R.overall === null || R.overall === undefined ? dash() : pc(R.overall) + minibar(R.overall); } },
  { k: 'rMax', g: 'Overall', l: 'Reward potential SAR', w: 96, n: 1, sum: function (R) { return R.reward.max || 0; }, v: function (R) { return R.reward.max; }, h: function (R) { return R.eligible ? sar(R.reward.max) : '<span class="mut" title="Reward ineligible">n/a</span>'; } },
  { k: 'rEarn', g: 'Overall', l: 'Earned reward SAR', w: 92, n: 1, sum: function (R) { return R.reward.earned || 0; }, v: function (R) { return R.reward.earned || 0; }, h: function (R) { return R.reward.state === 'Calculation Pending' ? '<span class="pill p-p">Pending</span>' : R.reward.earned === null ? dash() : '<span title="' + R.reward.state + '">' + sar(R.reward.earned) + '</span>'; } },
  { k: 'rState', g: 'Overall', l: 'Reward state', w: 100, v: function (R) { return R.reward.state; }, h: function (R) { return pill(R.reward.state); } },
  { k: 'rPts', g: 'Overall', l: 'Points', w: 66, n: 1, sum: function (R) { return R.reward.points || 0; }, v: function (R) { return R.reward.points || 0; }, h: function (R) { return R.reward.points ? f2(R.reward.points) : dash(); } },
  { k: 'cs', g: 'Overall', l: 'Customer status', w: 118, v: function (R) { return R.custStatus; }, h: function (R) { return pill(R.custStatus); } },
  { k: 'oppT', g: 'Opportunity', l: 'Remaining opportunity SAR', w: 112, n: 1, sum: function (R) { return R.opp.total || 0; }, v: function (R) { return R.opp.total || 0; }, h: function (R) { return R.opp.total ? sar(R.opp.total) + (R.opp.additive ? '' : ' <span class="xs mut" title="Components overlap under the current policy — not additive">ovl</span>') : dash(); } },
  { k: 'oppSku', g: 'Opportunity', l: 'Pending SKUs', w: 74, n: 1, v: function (R) { return R.opp.remainingSkus; }, h: function (R) { return R.opp.remainingSkus ? R.opp.remainingSkus : dash(); } },
  { k: 'reqD', g: 'Opportunity', l: 'Required SAR / day', w: 96, n: 1, v: function (R) { return R.proj && R.proj.required || 0; }, h: function (R) { return R.proj && R.proj.required ? sar(R.proj.required) : dash(); } },
  { k: 'score', g: 'Opportunity', l: 'Priority score', w: 74, n: 1, v: function (R) { return oppScore(R); }, h: function (R) { return R.period === 'future' || !R.eligible ? dash() : '<b>' + oppScore(R) + '</b>'; } },
  { k: 'next', g: 'Opportunity', l: 'Recommended next action', w: 280, v: function (R) { return R.opp.actions[0] || ''; }, h: function (R) { return R.opp.actions.length ? '<span title="' + esc(R.opp.actions.join(' · ') + ' — ' + R.opp.why) + '">' + esc(R.opp.actions[0]) + (R.opp.actions.length > 1 ? ' <span class="mut">+' + (R.opp.actions.length - 1) + '</span>' : '') + '</span>' : dash(); } },
  { k: 'fu', g: 'Opportunity', l: 'Follow-up', w: 92, v: function (R) { var t = taskFor(R.c.c, R.m)[0]; return t ? taskStatus(t) : ''; }, h: function (R) { var t = taskFor(R.c.c, R.m)[0]; return t ? pill(taskStatus(t), t.action) : '<button class="btn sm" data-act="newTask" data-c="' + R.c.c + '" title="Create follow-up">+ Task</button>'; } },
  { k: 'elig', g: 'Rewards', l: 'Reward eligibility', w: 92, v: function (R) { return R.eligible ? 1 : 0; }, h: function (R) { return R.eligible ? '<span class="pill p-g">Eligible</span>' : '<span class="pill p-n" title="' + (R.tier === 'Red' ? 'Red tier earns no reward points' : 'No loyalty target this month') + '">Ineligible</span>'; } },
  { k: 'data', g: 'Exceptions', l: 'Data status', w: 96, v: function (R) { return R.dataPending ? 2 : R.excluded.length ? 1 : 0; }, h: function (R) { return R.period === 'future' ? dash() : R.dataPending ? pill('Data Pending') : R.excluded.length ? '<span class="pill p-a">' + R.excluded.length + ' excluded</span>' : '<span class="pill p-g">Complete</span>'; } },
  { k: 'exc', g: 'Exceptions', l: 'Exception detail', w: 340, v: function (R) { return R.exceptions.length; }, h: function (R) { return R.exceptions.length ? '<span title="' + esc(R.exceptions.map(function (e) { return e.msg; }).join('\n')) + '">' + esc(R.exceptions[0].msg) + (R.exceptions.length > 1 ? ' <span class="mut">+' + (R.exceptions.length - 1) + '</span>' : '') + '</span>' : (R.discrepancy ? '<span class="mut" title="' + esc(R.discrepancy) + '">Target discrepancy vs workbook baseline</span>' : dash()); } },
  { k: 'closure', g: 'Exceptions', l: 'Period', w: 96, v: function (R) { return R.closure; }, h: function (R) { return R.closure === 'Closed' ? '<span class="pill p-n">🔒 Closed</span>' : pill(R.closure); } },
  { k: 'review', g: 'Exceptions', l: 'Action', w: 76, v: function () { return 0; }, h: function (R) { return R.exceptions.length || R.discrepancy ? '<button class="btn sm" data-act="openCust" data-c="' + R.c.c + '" data-tab="invoices">Review</button>' : ''; } }
];
var COLMAP = {}; COLMAP.chk = { k: 'chk' }; COLS.forEach(function (c) { COLMAP[c.k] = c; });
var VIEWS = {
  overview: { n: 'Overview', cols: ['code', 'name', 'tier', 'depot', 'qT', 'net', 'qPct', 'gap', 'lt', 'qs', 'allPct', 'focN', 'focPct', 'overall', 'rEarn', 'cs'] },
  qual: { n: 'Qualification', cols: ['code', 'name', 'tier', 'region', 'depot', 'qT', 'net', 'qPct', 'gap', 'surplus', 'inv', 'lastInv', 'qDate', 'proj', 'projPct', 'qs'] },
  all: { n: 'All SKU', cols: ['code', 'name', 'tier', 'depot', 'qs', 'lt', 'allT', 'allE', 'allPct', 'allGap', 'allX', 'allS'] },
  foc: { n: 'Focused SKU', cols: ['code', 'name', 'tier', 'depot', 'qs', 'focT', 'focTC', 'focBuy', 'focEC', 'focN', 'focGap', 'focPct', 'focW', 'focS'] },
  opp: { n: 'Opportunity', cols: ['code', 'name', 'tier', 'depot', 'qPct', 'gap', 'allGap', 'oppSku', 'focGap', 'reqD', 'proj', 'rMax', 'oppT', 'score', 'next', 'fu'] },
  rew: { n: 'Rewards', cols: ['code', 'name', 'tier', 'depot', 'elig', 'qs', 'allPct', 'focW', 'overall', 'rMax', 'rEarn', 'rPts', 'rState', 'cs'] },
  exc: { n: 'Exceptions', cols: ['code', 'name', 'tier', 'depot', 'qs', 'data', 'exc', 'closure', 'review'] }
};
function oppScore(R) { var w = S.weights, tw = { Platinum: 1, Gold: 0.8, Silver: 0.6, Blue: 0.4, Red: 0 }[R.tier] || 0; var prox = R.qualPct ? E.clamp(R.qualPct, 0, 1) : 0;
  var rd = R.proj ? R.proj.remaining / E.dim(R.m) : 0; var tot = w.prox + w.skus + w.tier + w.reward + w.days || 1;
  return Math.round(100 * (w.prox * prox + w.skus * (R.qualified ? 1 - Math.min(1, R.opp.remainingSkus / 5) : 0) + w.tier * tw + w.reward * E.clamp(R.opp.potentialReward / 50000, 0, 1) + w.days * rd) / tot); }
function viewCols() {
  var v = VIEWS[S.view] ? S.view : 'overview'; var ord = S.order[v] || VIEWS[v].cols; var hid = S.hidden[v] || {};
  return ord.filter(function (k) { return COLMAP[k] && !hid[k]; }).map(function (k) { return COLMAP[k]; });
}

/* ---------- render ---------- */
function sortRows(rows) { var c = COLMAP[S.sort.k]; if (!c || !c.v) return rows; var d = S.sort.d; return rows.slice().sort(function (a, b) { var x = c.v(a), y = c.v(b); if (x === y) return a.c.c < b.c.c ? -1 : 1; return (x > y ? 1 : -1) * d; }); }
function kpiStrip(rows, m) {
  var a = E.agg(rows), fut = E.period(m) === 'future';
  function K(id, l, v, s, cls) { return '<button class="kpi' + (id ? ' click' : '') + (S.kpi === id && id ? ' on' : '') + '"' + (id ? ' data-act="kpi" data-k="' + id + '"' : '') + ' title="' + esc(l) + (id ? ' — click to filter' : '') + '"><div class="l">' + l + '</div><div class="v ' + (cls || '') + '">' + v + '</div><div class="s">' + (s || '&nbsp;') + '</div></button>'; }
  var h = '<div class="kpis">' +
    K('', 'Assigned customers', fN(a.n), a.eligible + ' reward-eligible') +
    K('active', 'Active purchasing', fut ? '—' : fN(a.active), fut ? 'future month' : pc(a.n ? a.active / a.n : null, 0) + ' of customers') +
    K('', 'Monthly sales target', 'SAR ' + compact(a.target), a.withTarget + ' with targets') +
    K('', 'Actual net sales', fut ? '—' : 'SAR ' + compact(a.net), fut ? 'no actuals for future months' : (a.pending ? a.pending + ' provisional (data pending)' : 'net of returns, excl. VAT')) +
    K('', 'Sales achievement', fut ? '—' : pc(a.ach), 'Σ actual ÷ Σ target', fut ? '' : pcls(a.ach)) +
    K('qualified', 'Qualified customers', fut ? '—' : fN(a.qualified), fut ? '' : 'loyalty unlocked') +
    K('notq', 'Qualification rate', fut ? '—' : pc(a.qrate), fut ? '' : 'of customers with target') +
    K('noSales', 'No-sales customers', fut ? '—' : fN(a.noSales), fut ? '' : 'target, no invoices') +
    K('full', 'Fully achieved', fut ? '—' : fN(a.full), 'both components complete') +
    K('opp', 'Remaining opportunity', fut ? '—' : 'SAR ' + compact(a.opp), fut ? '' : 'qualification + loyalty gaps') + '</div>';
  if (S.kpiMore) h += '<div class="kpis kpis2">' +
    K('eligible', 'Reward-eligible', fN(a.eligible), '') + K('near', 'Near qualification', fut ? '—' : fN(rows.filter(KPIF.near.p).length), '≥ ' + pc(E.state.policy.nearThreshold, 0)) +
    K('pending', 'Data pending', fN(a.pending), 'provisional actuals') + K('missing', 'Target missing', fN(a.missing), 'configuration exception') +
    K('', 'All SKU achievement', fut ? '—' : pc(a.allPct), 'Σ eligible ÷ Σ target') + K('', 'Focused volume', fut ? '—' : pc(a.focPct), 'Σ eligible cases ÷ Σ target cases') +
    K('', 'Reward potential', 'SAR ' + compact(a.rewardMax), 'planned for month') + K('', 'Provisional earned', fut ? '—' : 'SAR ' + compact(a.earned), E.state.policy.rewardRule === 'pending' ? 'calculation pending' : 'demo reward rule') + '</div>';
  return h;
}
function compact(x) { if (x === null || x === undefined || isNaN(x)) return '—'; var a = Math.abs(x); return a >= 1e6 ? (x / 1e6).toFixed(2) + 'M' : a >= 1e4 ? (x / 1e3).toFixed(1) + 'k' : f0(x); }
function optionsFor(k, rows) {
  var base = { region: function (R) { return R.c.region; }, depot: function (R) { return R.c.d; }, tier: function (R) { return R.tier; }, qs: function (R) { return R.qStatus; }, channel: function (R) { return R.c.channel; }, salesman: function (R) { return R.c.salesman; }, supervisor: function (R) { return R.c.supervisor; }, allS: function (R) { return R.all.status; }, focS: function (R) { return R.foc.status; }, custS: function (R) { return R.custStatus; } }[k];
  var cnt = {}; rows.forEach(function (R) { var v = base(R); if (v) cnt[v] = (cnt[v] || 0) + 1; });
  var order = k === 'tier' ? ['Platinum', 'Gold', 'Silver', 'Blue', 'Red'] : Object.keys(cnt).sort();
  return order.filter(function (v) { return cnt[v] || (S.f[k] || []).indexOf(v) >= 0; }).map(function (v) { return [v, cnt[v] || 0]; });
}
function ddBtn(k, label) { var n = (S.f[k] || []).length; return '<div class="dd"><button class="btn" data-act="openDD" data-k="' + k + '" aria-haspopup="listbox">' + label + (n ? ' <span class="cnt">' + n + '</span>' : '') + ' ▾</button></div>'; }
ACT.openDD = function (el) {
  var k = el.dataset.k; document.querySelectorAll('.pop').forEach(function (p) { p.remove(); });
  var rows = E.calcAll(S.month, true).filter(function (R) { return passFilters(R, S.f, k) && searchMatch(R, S.q); });
  var opts = optionsFor(k, rows), sel = S.f[k] || [];
  var p = document.createElement('div'); p.className = 'pop';
  p.innerHTML = '<div class="ps"><input class="inp" style="width:100%" placeholder="Search ' + FILTER_LABEL[k].toLowerCase() + '…" data-inp="ddSearch"></div><div class="pl">' + opts.map(function (o) { return '<label data-v="' + esc(o[0]).toLowerCase() + '"><input type="checkbox" value="' + esc(o[0]) + '"' + (sel.indexOf(o[0]) >= 0 ? ' checked' : '') + ' data-chg="ddPick" data-k="' + k + '"> ' + esc(o[0]) + ' <span class="mut sm" style="margin-left:auto">' + o[1] + '</span></label>'; }).join('') + '</div><div class="pf"><button class="btn sm" data-act="ddClear" data-k="' + k + '">Clear</button><button class="btn sm pri" data-act="ddDone">Done</button></div>';
  el.parentNode.appendChild(p); p.querySelector('input').focus();
};
CHG.ddSearch = function (el) { var q = el.value.toLowerCase(); el.closest('.pop').querySelectorAll('label').forEach(function (l) { l.style.display = l.dataset.v.indexOf(q) >= 0 ? '' : 'none'; }); };
CHG.ddPick = function (el) { var k = el.dataset.k; var a = (S.f[k] || []).slice(); var i = a.indexOf(el.value); if (el.checked && i < 0) a.push(el.value); if (!el.checked && i >= 0) a.splice(i, 1); S.f[k] = a; if (k === 'region') pruneDepots(); S.page = 1; save(); refreshGrid(true); };
function pruneDepots() { if (S.f.region && S.f.region.length && S.f.depot) S.f.depot = S.f.depot.filter(function (d) { return S.f.region.indexOf(E.REGION_OF[d]) >= 0; }); }
ACT.ddClear = function (el) { S.f[el.dataset.k] = []; S.page = 1; save(); rerender(); };
ACT.ddDone = function () { rerender(); };
ACT.kpi = function (el) { var k = el.dataset.k; S.kpi = S.kpi === k ? '' : k; S.page = 1; save(); rerender(); };
ACT.rmChip = function (el) { var k = el.dataset.k; if (k === '_kpi') S.kpi = ''; else if (k === '_smart') S.smart = ''; else if (k === '_q') S.q = ''; else if (el.dataset.v) { S.f[k] = (S.f[k] || []).filter(function (x) { return x !== el.dataset.v; }); } else delete S.f[k]; if (k === 'limit') delete S.f.limit; S.page = 1; save(); rerender(); };
ACT.clearAll = function () { S.f = {}; S.kpi = ''; S.smart = ''; S.q = ''; S.page = 1; save(); rerender(); };
function chips() {
  var out = [];
  Object.keys(S.f).forEach(function (k) { var v = S.f[k]; if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) return;
    if (Array.isArray(v)) v.forEach(function (x) { out.push('<span class="chip2">' + FILTER_LABEL[k] + ': ' + esc(x) + '<button data-act="rmChip" data-k="' + k + '" data-v="' + esc(x) + '" aria-label="Remove">×</button></span>'); });
    else out.push('<span class="chip2">' + (k === 'eligible' ? (v === 'Eligible' ? 'Reward-eligible only' : 'Reward-ineligible only') : FILTER_LABEL[k] + ': ' + esc(fval(k, v))) + '<button data-act="rmChip" data-k="' + k + '" aria-label="Remove">×</button></span>'); });
  if (S.q) out.push('<span class="chip2">Search: “' + esc(S.q) + '”<button data-act="rmChip" data-k="_q">×</button></span>');
  if (S.kpi) out.push('<span class="chip2">KPI: ' + KPIF[S.kpi].n + '<button data-act="rmChip" data-k="_kpi">×</button></span>');
  if (S.smart && INS[S.smart]) out.push('<span class="chip2 smart">Smart filter: ' + INS[S.smart].n + '<button data-act="rmChip" data-k="_smart">×</button></span>');
  return out.join('');
}
UI.route('customers', {
  title: 'Customer Performance',
  render: function () {
    var m = S.month, all = listRows(m), rows = sortRows(all);
    if (S.f.limit) rows = rows.slice(0, S.f.limit);
    S.lastList = rows.map(function (R) { return R.c.c; });
    var pages = Math.max(1, Math.ceil(rows.length / S.size)); if (S.page > pages) S.page = pages;
    var pg = rows.slice((S.page - 1) * S.size, S.page * S.size);
    var p = E.period(m), cols = viewCols();
    var h = '<div class="page" style="padding-bottom:6px">' +
      '<div class="ph"><h1>Customer Performance</h1><span class="sub">' + E.MONL[m] + ' 2027 · ' + (p === 'future' ? 'Upcoming — planned targets only' : p === 'current' ? 'Current month (day ' + E.state.scen.date[2] + ' of ' + E.dim(m) + ')' : 'Completed month') + ' · ' + pill(E.closure(m)) + (regionScope() ? ' · <span class="pill p-b">Scope: ' + regionScope() + ' region</span>' : '') + '</span><span class="sp-auto"></span>' +
      '<button class="btn" data-act="openSources">' + ic('info') + ' Data &amp; assumptions</button><button class="btn" data-act="openPolicy">' + ic('calc') + ' Calculation policy</button></div>' +
      monthNav(m) +
      '<div style="margin-top:6px">' + kpiStrip(listRows(m, { noKpi: true }), m) + '<div class="row" style="justify-content:flex-end"><button class="btn ghost sm" data-act="kpiMore">' + (S.kpiMore ? 'Hide summary ▴' : 'More metrics ▾') + '</button></div></div>' +
      (p === 'future' ? '<div class="infobox" style="margin:2px 0 4px">' + ic('cal') + '<div><b>' + E.MONL[m] + ' is a future period.</b> Showing planned monthly, loyalty and Focused SKU targets. Actual sales and achievement are shown as “—”, not zero, and no run-rate projections are made.' + (m > 2 ? ' Focused SKU case plans exist only for Jan–Mar (illustrative workbook data) and are not extrapolated.' : '') + '</div></div>' : '') +
      '<div class="tb">' +
      '<div class="ask" style="flex:1;min-width:260px;max-width:430px;padding:2px 4px">' + ic('search') + '<input data-search placeholder="Search customer name, code, depot, salesman…  ( / )" value="' + esc(S.q) + '" data-inp="gridSearch" aria-label="Customer search"></div>' +
      ddBtn('region', 'Region') + ddBtn('depot', 'Depot') + ddBtn('tier', 'Membership tier') + ddBtn('qs', 'Qualification status') +
      '<button class="btn" data-act="openAdv">More filters' + (advCount() ? ' <span class="cnt" style="background:var(--blue);color:#fff;border-radius:8px;padding:0 5px;font-size:10px">' + advCount() + '</span>' : '') + '</button>' +
      '<button class="btn ghost" data-act="clearAll">Clear all</button><span class="sp-auto"></span>' +
      '<button class="btn" data-act="openNL" title="Ask Loyalty Insights">' + ic('bulb') + ' Ask</button>' +
      '<div class="dd"><button class="btn" data-act="viewsMenu">' + ic('flag') + ' Views ▾</button></div>' +
      '</div>' +
      '<div class="chips" style="margin-bottom:4px">' + chips() + '</div>' +
      '<div class="vtabs" role="tablist">' + Object.keys(VIEWS).map(function (v) { return '<button role="tab" class="' + (S.view === v ? 'on' : '') + '" data-act="setView" data-v="' + v + '">' + VIEWS[v].n + '</button>'; }).join('') +
      '<span class="sp-auto"></span><div class="row" style="padding:2px 0">' +
      (Object.keys(S.sel).length ? '<span class="sm b">' + Object.keys(S.sel).length + ' selected</span><button class="btn sm pri" data-act="bulkTask">' + ic('task') + ' Create follow-ups</button><button class="btn sm" data-act="exportSel">' + ic('dl') + ' Export selected</button><button class="btn sm ghost" data-act="clearSel">Clear</button>' : '') +
      '<button class="btn sm" data-act="exportGrid">' + ic('dl') + ' Export</button><button class="btn sm" data-act="colsMenu">' + ic('cols') + ' Columns</button><button class="btn sm" data-act="toggleDensity" title="Row density">' + (S.density === 'compact' ? 'Compact' : 'Comfortable') + '</button><button class="btn sm" data-act="fullGrid" title="Full-screen grid">' + ic('full') + '</button></div></div>' +
      gridTable(pg, rows, cols) +
      '<div class="gfoot"><span><b>' + fN(rows.length) + '</b> matching customers' + (S.f.limit ? ' (top ' + S.f.limit + ')' : '') + ' · showing ' + (rows.length ? ((S.page - 1) * S.size + 1) + '–' + Math.min(rows.length, S.page * S.size) : 0) + '</span><span class="sp-auto"></span>' +
      'Rows per page <select class="inp" data-chg="pageSize">' + [25, 50, 100].map(function (n) { return '<option' + (S.size === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select>' +
      '<button class="btn sm" data-act="pg" data-p="1" ' + (S.page <= 1 ? 'disabled' : '') + '>«</button><button class="btn sm" data-act="pg" data-p="' + (S.page - 1) + '" ' + (S.page <= 1 ? 'disabled' : '') + '>‹</button><span>Page ' + S.page + ' / ' + pages + '</span><button class="btn sm" data-act="pg" data-p="' + (S.page + 1) + '" ' + (S.page >= pages ? 'disabled' : '') + '>›</button><button class="btn sm" data-act="pg" data-p="' + pages + '" ' + (S.page >= pages ? 'disabled' : '') + '>»</button></div>' +
      '<div class="legend" style="margin-top:6px"><span><i style="background:#2f9a5e"></i>Achieved / qualified</span><span><i style="background:#e0a030"></i>In progress / near</span><span><i style="background:#d9534f"></i>Completed month, not achieved</span><span><i style="background:#a3adbb"></i>Future, locked or no data</span><span>🔒 loyalty components locked until 100% qualification</span><span>≈ provisional (data pending)</span><span>Click a customer to open the scorecard · click an actual value for invoice traceability</span></div>' +
      '</div>';
    return h;
  },
  after: function () {
    var gw = document.querySelector('.gridwrap'); if (gw) { var top = gw.getBoundingClientRect().top; gw.style.maxHeight = Math.max(320, window.innerHeight - top - 70) + 'px'; if (S.scroll) { gw.scrollTop = S.scroll; S.scroll = 0; } }
    if (S.winScroll) { window.scrollTo(0, S.winScroll); S.winScroll = 0; }
    bindResize();
  }
});
function gridTable(pg, rows, cols) {
  var lefts = [30], acc = 30; cols.forEach(function (c) { if (c.fz) { lefts.push(acc + (S.colW[c.k] || c.w)); acc += (S.colW[c.k] || c.w); } });
  var groups = []; cols.forEach(function (c) { var g = groups[groups.length - 1]; if (g && g.g === c.g) g.n++; else groups.push({ g: c.g, n: 1 }); });
  var fzLeft = {}, x = 30; cols.forEach(function (c) { if (c.fz) { fzLeft[c.k] = x; x += (S.colW[c.k] || c.w); } });
  function st(c) { var w = S.colW[c.k] || c.w; return 'style="--w:' + w + 'px;width:' + w + 'px;min-width:' + w + 'px' + (c.fz ? ';left:' + fzLeft[c.k] + 'px' : '') + '"'; }
  var allSel = pg.length && pg.every(function (R) { return S.sel[R.c.c]; });
  var h = '<div class="gridwrap" tabindex="0"><table class="g" aria-rowcount="' + rows.length + '"><thead><tr class="grp"><th class="chk fz" style="left:0" rowspan="1"></th>' + groups.map(function (g) { return '<th colspan="' + g.n + '"' + (g.g === 'Customer' ? ' class="fz" style="left:30px;text-align:left"' : '') + '>' + g.g + '</th>'; }).join('') + '</tr>' +
    '<tr class="hd"><th class="chk fz" style="left:0"><input type="checkbox" aria-label="Select page" data-chg="selPage"' + (allSel ? ' checked' : '') + '></th>' +
    cols.map(function (c) { return '<th ' + st(c) + ' class="' + (c.n ? 'num ' : '') + (c.fz ? 'fz' : '') + '" data-act="sort" data-k="' + c.k + '" title="Sort by ' + esc(c.l) + '" aria-sort="' + (S.sort.k === c.k ? (S.sort.d > 0 ? 'ascending' : 'descending') : 'none') + '">' + c.l + (S.sort.k === c.k ? '<span class="si">' + (S.sort.d > 0 ? '▲' : '▼') + '</span>' : '') + '<span class="rz" data-rz="' + c.k + '"></span></th>'; }).join('') + '</tr></thead><tbody>';
  if (!pg.length) h += '<tr><td colspan="' + (cols.length + 1) + '"><div class="empty">No customers match the current filters. <a data-act="clearAll">Clear all filters</a></div></td></tr>';
  pg.forEach(function (R) {
    h += '<tr data-act="rowOpen" data-c="' + R.c.c + '" class="' + (S.sel[R.c.c] ? 'sel' : '') + '"><td class="chk fz" style="left:0" data-stop="1"><input type="checkbox" aria-label="Select ' + esc(R.c.n) + '" data-chg="selRow" data-c="' + R.c.c + '"' + (S.sel[R.c.c] ? ' checked' : '') + '></td>' +
      cols.map(function (c) { return '<td ' + st(c) + ' class="' + (c.n ? 'num ' : '') + (c.fz ? 'fz' : '') + '">' + c.h(R) + '</td>'; }).join('') + '</tr>';
  });
  h += '</tbody>';
  // totals: current page + all filtered (Σ actual ÷ Σ target for percentages)
  function totRow(set, label, cls) {
    var sums = {}; cols.forEach(function (c) { if (c.sum) sums[c.k] = E.sum(set, c.sum); });
    var needs = {}; cols.forEach(function (c) { if (c.pctOf) c.pctOf.forEach(function (k) { if (sums[k] === undefined && COLMAP[k].sum) sums[k] = E.sum(set, COLMAP[k].sum); }); });
    return '<tr class="' + cls + '"><td class="chk fz" style="left:0"></td>' + cols.map(function (c, i) {
      var v = '';
      if (i === 0) v = label; else if (c.sum && c.k !== 'inv' || c.k === 'inv') v = c.sum ? (/rPts/.test(c.k) ? f2(sums[c.k]) : f0(sums[c.k])) : '';
      if (c.pctOf) { var nu = c.pctF ? E.sum(set, c.pctF[0]) : sums[c.pctOf[0]], de = c.pctF ? E.sum(set, c.pctF[1]) : sums[c.pctOf[1]]; v = de ? pc(nu / de) : '—'; }
      if (E.period(S.month) === 'future' && /net|qPct|gap|allE|allPct|allGap|focEC|focBuy|focGap|focPct|rEarn|surplus|inv|oppT/.test(c.k)) v = c.sum || c.pctOf ? '—' : v;
      return '<td ' + st(c) + ' class="' + (c.n ? 'num ' : '') + (c.fz ? 'fz' : '') + '"' + (i === 0 ? ' title="' + label + '"' : '') + '>' + v + '</td>';
    }).join('') + '</tr>';
  }
  h += '<tfoot>' + totRow(pg, 'Page total (' + pg.length + ')', 't1') + totRow(rows, 'All filtered (' + rows.length + ')', 't2') + '</tfoot></table></div>';
  return h;
}
function refreshGrid(keepPop) {
  // re-render while keeping an open filter popover usable
  var openK = keepPop && document.querySelector('.pop input[data-k]') ? document.querySelector('.pop input[data-k]').dataset.k : null;
  rerender(); if (openK) { var b = document.querySelector('[data-act=openDD][data-k="' + openK + '"]'); if (b) ACT.openDD(b); }
}
var searchT; CHG.gridSearch = function (el) { clearTimeout(searchT); searchT = setTimeout(function () { S.q = el.value.trim(); S.page = 1; save(); rerender(); var s = document.querySelector('[data-search]'); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } }, 220); };
ACT.kpiMore = function () { S.kpiMore = !S.kpiMore; rerender(); };
ACT.setView = function (el) { S.view = el.dataset.v; save(); rerender(); };
ACT.sort = function (el, ev) { if (ev.target.dataset.rz) return; var k = el.dataset.k; if (S.sort.k === k) S.sort.d = -S.sort.d; else S.sort = { k: k, d: COLMAP[k].n ? -1 : 1 }; save(); rerender(); };
ACT.pg = function (el) { S.page = +el.dataset.p; rerender(); var gw = document.querySelector('.gridwrap'); if (gw) gw.scrollTop = 0; };
ACT.rowOpen = function (el, ev) { if (ev.target.closest('[data-stop],input,button,a')) return; openCustomer(el.dataset.c, S.month); };
ACT.openCust = function (el) { openCustomer(el.dataset.c, el.dataset.m !== undefined ? +el.dataset.m : (S.route === 'c' ? +S.params[1] : S.month), el.dataset.tab); };
CHG.selRow = function (el) { if (el.checked) S.sel[el.dataset.c] = 1; else delete S.sel[el.dataset.c]; rerender(); };
CHG.selPage = function (el) { var rows = sortRows(listRows()); var pg = rows.slice((S.page - 1) * S.size, S.page * S.size); pg.forEach(function (R) { if (el.checked) S.sel[R.c.c] = 1; else delete S.sel[R.c.c]; }); rerender(); };
ACT.clearSel = function () { S.sel = {}; rerender(); };
ACT.toggleDensity = function () { S.density = S.density === 'compact' ? 'comfortable' : 'compact'; save(); rerender(); };
ACT.fullGrid = function () { document.body.classList.toggle('fullgrid'); rerender(); if (document.body.classList.contains('fullgrid')) toast('Full-screen grid — press Esc to exit'); };
function gridExport(rows, name) {
  var cols = viewCols();
  exportCSV(name, ['Month'].concat(cols.map(function (c) { return c.l; })), rows.map(function (R) { return [E.MON[R.m] + ' 2027'].concat(cols.map(function (c) { var v = c.v(R); if (typeof v === 'number' && v === -1) return ''; if (typeof v === 'number' && /Pct|pct|overall|focW|projPct/.test(c.k)) return (v * 100).toFixed(2) + '%'; return typeof v === 'number' ? Math.round(v * 100) / 100 : v; })); }));
}
ACT.exportGrid = function () { var rows = sortRows(listRows()); gridExport(rows, 'customer-performance-' + E.MON[S.month] + '2027-' + S.view + '.csv'); audit('Export', 'Customer list ' + E.MON[S.month] + ' (' + rows.length + ' rows, view ' + S.view + ')'); };
ACT.exportSel = function () { var rows = sortRows(listRows(S.month, {})).filter(function (R) { return S.sel[R.c.c]; }); var all = E.calcAll(S.month).filter(function (R) { return S.sel[R.c.c]; }); gridExport(rows.length ? rows : all, 'selected-customers-' + E.MON[S.month] + '2027.csv'); };
function advCount() { return ['channel', 'salesman', 'supervisor', 'assign', 'allS', 'focS', 'data', 'closure', 'action', 'custS'].reduce(function (n, k) { return n + ((S.f[k] || []).length ? 1 : 0); }, 0) + ['sku', 'skuNone', 'pctMin', 'pctMax', 'gapMin', 'gapMax', 'oppMin', 'focMin'].filter(function (k) { return S.f[k] !== undefined && S.f[k] !== ''; }).length + (S.f.eligible ? 1 : 0); }

/* ---------- advanced filter drawer ---------- */
ACT.openAdv = function () {
  var rows = E.calcAll(S.month, true);
  function multi(k, opts) { var sel = S.f[k] || []; return '<label class="f">' + FILTER_LABEL[k] + '<select class="inp" multiple size="' + Math.min(6, opts.length) + '" data-k="' + k + '" data-adv="multi">' + opts.map(function (o) { return '<option' + (sel.indexOf(o) >= 0 ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></label>'; }
  function uniq(fn) { return E.uniq(rows.map(fn)).filter(Boolean).sort(); }
  var skus = E.uniq([].concat.apply([], E.WB.plans));
  function num(k, ph, scale) { var v = S.f[k]; return '<label class="f">' + FILTER_LABEL[k] + '<input class="inp" type="number" data-k="' + k + '" data-adv="num" data-scale="' + (scale || 1) + '" placeholder="' + ph + '" value="' + (v === undefined || v === '' ? '' : v / (scale || 1)) + '"></label>'; }
  var body = '<div class="fgrid">' +
    multi('channel', uniq(function (R) { return R.c.channel; })) + multi('salesman', uniq(function (R) { return R.c.salesman; })) + multi('supervisor', uniq(function (R) { return R.c.supervisor; })) +
    multi('assign', ['Assigned', 'Not yet enrolled', 'Removed', 'Not assigned']) +
    '<label class="f">Reward eligibility<select class="inp" data-k="eligible" data-adv="one"><option value="">All customers</option><option' + (S.f.eligible === 'Eligible' ? ' selected' : '') + '>Eligible</option><option' + (S.f.eligible === 'Ineligible' ? ' selected' : '') + '>Ineligible</option></select></label>' +
    multi('custS', uniq(function (R) { return R.custStatus; })) +
    multi('allS', ['Achieved', 'In Progress', 'Not Started', 'Locked', 'Upcoming', 'N/A']) + multi('focS', ['Achieved', 'In Progress', 'Not Started', 'Locked', 'Upcoming', 'Plan Pending', 'Config Missing', 'N/A']) +
    '<label class="f">Focused SKU / SKU group (has target)<select class="inp" data-k="sku" data-adv="one"><option value="">Any</option>' + skus.map(function (s) { return '<option' + (S.f.sku === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></label>' +
    '<label class="f">Has not purchased Focused SKU<select class="inp" data-k="skuNone" data-adv="one"><option value="">—</option>' + skus.map(function (s) { return '<option' + (S.f.skuNone === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></label>' +
    num('pctMin', 'e.g. 50', 0.01) + num('pctMax', 'e.g. 90', 0.01) + num('gapMin', 'SAR') + num('gapMax', 'SAR') + num('oppMin', 'SAR') + num('focMin', 'e.g. 90', 0.01) +
    multi('data', ['Complete', 'Exceptions', 'Data Pending', 'Not applicable']) + multi('closure', ['Open', 'Under Review', 'Approved', 'Closed', 'Not Open']) + multi('action', ['No follow-up', 'Open', 'In Progress', 'Completed', 'Overdue', 'Cancelled']) +
    '</div><p class="xs mut">Multi-select: Ctrl/⌘-click. Achievement ranges use monthly qualification %. Filters apply instantly and are kept when you switch month or view.</p>';
  drawer('More filters', body, '<button class="btn" data-act="clearAll">Clear all</button><button class="btn pri" data-act="closeDrawer">Show ' + '<span id="advN">' + listRows().length + '</span> customers</button>', 'narrow');
  document.querySelectorAll('[data-adv]').forEach(function (el) { el.addEventListener('change', advChange); el.addEventListener('input', advChange); });
};
function advChange(ev) {
  var el = ev.target, k = el.dataset.k, t = el.dataset.adv;
  if (t === 'multi') S.f[k] = Array.prototype.filter.call(el.options, function (o) { return o.selected; }).map(function (o) { return o.value; });
  else if (t === 'one') { if (el.value) S.f[k] = el.value; else delete S.f[k]; }
  else { if (el.value === '') delete S.f[k]; else S.f[k] = +el.value * (+el.dataset.scale || 1); }
  S.page = 1; save(); var n = document.getElementById('advN'); if (n) n.textContent = listRows().length;
  var main = document.getElementById('main'); var y = window.scrollY; main.innerHTML = ROUTES.customers.render(); ROUTES.customers.after(); window.scrollTo(0, y);
}

/* ---------- columns menu (visibility + order) & resize ---------- */
ACT.colsMenu = function () {
  var v = S.view, ord = (S.order[v] || VIEWS[v].cols).slice(), hid = S.hidden[v] || {};
  var extra = COLS.map(function (c) { return c.k; }).filter(function (k) { return ord.indexOf(k) < 0; });
  var body = '<p class="sm mut" style="margin-top:0">Columns for the <b>' + VIEWS[v].n + '</b> view. Reorder with ↑ ↓; add more columns from the list below. Preferences are saved for you.</p><table class="t">' + ord.map(function (k, i) { var c = COLMAP[k]; return '<tr><td><input type="checkbox" data-chg="colVis" data-k="' + k + '"' + (hid[k] ? '' : ' checked') + (c.fz ? ' disabled title="Frozen column"' : '') + '></td><td>' + esc(c.g) + ' · <b>' + esc(c.l) + '</b></td><td class="num"><button class="btn sm" data-act="colMove" data-k="' + k + '" data-d="-1" ' + (i === 0 ? 'disabled' : '') + '>↑</button><button class="btn sm" data-act="colMove" data-k="' + k + '" data-d="1" ' + (i === ord.length - 1 ? 'disabled' : '') + '>↓</button></td></tr>'; }).join('') + '</table>' +
    '<label class="f" style="margin-top:8px">Add column<select class="inp" data-chg="colAdd"><option value="">Choose…</option>' + extra.map(function (k) { return '<option value="' + k + '">' + esc(COLMAP[k].g + ' · ' + COLMAP[k].l) + '</option>'; }).join('') + '</select></label>';
  drawer('Columns', body, '<button class="btn" data-act="colReset">Reset view columns</button><button class="btn pri" data-act="closeDrawer">Done</button>', 'narrow');
};
CHG.colVis = function (el) { var v = S.view; S.hidden[v] = S.hidden[v] || {}; if (el.checked) delete S.hidden[v][el.dataset.k]; else S.hidden[v][el.dataset.k] = 1; save(); rerender(); ACT.colsMenu(); };
ACT.colMove = function (el) { var v = S.view, ord = (S.order[v] || VIEWS[v].cols).slice(), i = ord.indexOf(el.dataset.k), j = i + (+el.dataset.d); if (j < 0 || j >= ord.length) return; var t = ord[i]; ord[i] = ord[j]; ord[j] = t; S.order[v] = ord; save(); rerender(); ACT.colsMenu(); };
CHG.colAdd = function (el) { if (!el.value) return; var v = S.view, ord = (S.order[v] || VIEWS[v].cols).slice(); ord.push(el.value); S.order[v] = ord; save(); rerender(); ACT.colsMenu(); };
ACT.colReset = function () { delete S.order[S.view]; delete S.hidden[S.view]; save(); rerender(); ACT.colsMenu(); };
function bindResize() {
  document.querySelectorAll('.rz').forEach(function (h) {
    h.addEventListener('mousedown', function (ev) {
      ev.preventDefault(); ev.stopPropagation(); var k = h.dataset.rz, th = h.parentNode, x0 = ev.clientX, w0 = th.offsetWidth;
      function mv(e) { var w = Math.max(48, w0 + e.clientX - x0); S.colW[k] = w; document.querySelectorAll('table.g [data-k="' + k + '"]').forEach(function () { }); th.style.width = th.style.minWidth = w + 'px'; th.style.setProperty('--w', w + 'px'); }
      function up() { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); save(); rerender(); }
      document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
    });
  });
}

/* ---------- saved & recent views ---------- */
function snapshot() { return { f: JSON.parse(JSON.stringify(S.f)), view: S.view, sort: S.sort, kpi: S.kpi, smart: S.smart, q: S.q }; }
function applySnap(v) { S.f = JSON.parse(JSON.stringify(v.f || {})); S.view = v.view || 'overview'; S.sort = v.sort || S.sort; S.kpi = v.kpi || ''; S.smart = v.smart || ''; S.q = v.q || ''; S.page = 1; save(); }
ACT.viewsMenu = function (el) {
  document.querySelectorAll('.pop').forEach(function (p) { p.remove(); });
  var p = document.createElement('div'); p.className = 'pop'; p.style.left = 'auto'; p.style.right = '0';
  var preset = [['Platinum & Gold not yet qualified', { f: { tier: ['Platinum', 'Gold'], eligible: 'Eligible' }, kpi: 'notq', view: 'qual' }], ['Near qualification', { f: { eligible: 'Eligible' }, kpi: 'near', view: 'opp' }], ['Missing one Focused SKU', { f: { eligible: 'Eligible' }, smart: 'missOne', view: 'foc' }], ['Exceptions to review', { f: {}, view: 'exc', sort: { k: 'exc', d: -1 } }]];
  p.innerHTML = '<div class="ps"><b class="sm">Saved views</b></div><div class="pl">' + (S.savedViews.length ? S.savedViews.map(function (v, i) { return '<label data-act="applyView" data-i="' + i + '">★ ' + esc(v.name) + '<button class="btn sm ghost" style="margin-left:auto" data-act="delView" data-i="' + i + '" title="Delete">×</button></label>'; }).join('') : '<label class="mut">No saved views yet</label>') +
    '<label class="mut xs" style="cursor:default">Shared presets</label>' + preset.map(function (v, i) { return '<label data-act="applyPreset" data-i="' + i + '">' + esc(v[0]) + '</label>'; }).join('') +
    (S.recentViews.length ? '<label class="mut xs" style="cursor:default">Recently used</label>' + S.recentViews.map(function (v, i) { return '<label data-act="applyRecent" data-i="' + i + '">↺ ' + esc(v.name) + '</label>'; }).join('') : '') +
    '</div><div class="pf"><input class="inp" id="vname" placeholder="Name current view…" style="flex:1;margin-right:6px"><button class="btn sm pri" data-act="saveView">Save</button></div>';
  el.parentNode.appendChild(p);
  ACT.applyPreset = function (e) { var v = preset[+e.dataset.i]; applySnap(v[1]); remember(v[0]); rerender(); };
};
function remember(name) { S.recentViews = [{ name: name, v: snapshot() }].concat(S.recentViews.filter(function (x) { return x.name !== name; })).slice(0, 5); save(); }
ACT.saveView = function () { var n = (document.getElementById('vname').value || '').trim() || 'View ' + (S.savedViews.length + 1); S.savedViews.push(Object.assign({ name: n }, snapshot())); save(); toast('Saved view “' + n + '”'); rerender(); };
ACT.applyView = function (el, ev) { if (ev.target.dataset.act === 'delView') return; var v = S.savedViews[+el.dataset.i]; applySnap(v); remember(v.name); rerender(); };
ACT.delView = function (el) { S.savedViews.splice(+el.dataset.i, 1); save(); rerender(); };
ACT.applyRecent = function (el) { var v = S.recentViews[+el.dataset.i]; applySnap(v.v); rerender(); };

/* ---------- Ask Loyalty Insights (deterministic rule-based parser) ---------- */
var NL_EXAMPLES = ['Show me Platinum customers in Riyadh who are close to qualification', 'Show me customers who have not purchased anything this month', 'Show me customers missing only one Focused SKU',
  'Show me Gold customers likely to miss their target', 'Show me customers who achieved All SKU but not Focused SKU', 'Show me the top 20 customers with the highest remaining sales opportunity',
  'Show me customers who have not purchased WHOLE MILK 24X125ML', 'Show me customers who qualified last month but have not qualified this month', 'Show me customers requiring less than SAR 10,000 to qualify',
  'Show me customers with more than 90% Focused SKU achievement', 'Show me Platinum customers in Riyadh missing only one Focused SKU'];
function parseNL(q) {
  var s = ' ' + q.toLowerCase().replace(/[,]/g, '') + ' ', out = { f: {}, smart: '', kpi: '', sort: null, view: null, understood: [], unknown: false };
  ['Platinum', 'Gold', 'Silver', 'Blue', 'Red'].forEach(function (t) { if (s.indexOf(' ' + t.toLowerCase() + ' ') >= 0) { (out.f.tier = out.f.tier || []).push(t); out.understood.push('tier ' + t); } });
  Object.keys(E.depots).forEach(function (d) { if (s.indexOf(' ' + d.toLowerCase() + ' ') >= 0 || s.indexOf(' ' + d.toLowerCase() + '?') >= 0) { (out.f.depot = out.f.depot || []).push(d); out.understood.push('depot ' + d); } });
  E.regions.forEach(function (r) { if (new RegExp(' ' + r.toLowerCase() + '(ern)? region').test(s)) { (out.f.region = out.f.region || []).push(r); out.understood.push('region ' + r); } });
  var skus = E.uniq([].concat.apply([], E.WB.plans)), skuHit = skus.filter(function (k) { return s.indexOf(k.toLowerCase()) >= 0 || (k.indexOf('1L WM') === 0 && / 1l wm /.test(s)); })[0];
  function has(re) { return re.test(s); }
  if (has(/not (purchased|bought|ordered) (anything|any)|no (sales|purchases|invoices)/)) { out.kpi = 'noSales'; out.understood.push('no sales this month'); }
  else if (skuHit && has(/not (purchased|bought)|haven.t (purchased|bought)|without/)) { out.f.skuNone = skuHit; out.understood.push('not purchased ' + skuHit); }
  else if (skuHit) { out.f.sku = skuHit; out.understood.push('has target for ' + skuHit); }
  if (has(/missing only one|only one focused|missing one focused|one focused sku (left|pending|missing)/)) { out.smart = 'missOne'; out.understood.push('missing only one Focused SKU'); }
  else if (has(/missing only two|only two focused|two focused/)) { out.smart = 'missTwo'; out.understood.push('missing only two Focused SKUs'); }
  else if (has(/achieved all sku but not focused|all sku but not focused/)) { out.smart = 'allNotFoc'; out.understood.push('All SKU achieved, Focused SKU pending'); }
  else if (has(/focused sku but not all sku|focused but not all/)) { out.smart = 'focNotAll'; out.understood.push('Focused achieved, All SKU pending'); }
  else if (has(/qualified last month but (have not|haven.t|not)/)) { out.smart = 'lastNotThis'; out.understood.push('qualified last month, not this month'); }
  else if (has(/likely to miss|projected to miss|at risk|high risk/)) { out.smart = 'projMiss'; out.understood.push('projected to miss qualification'); }
  else if (has(/close to (qualification|qualifying|qualify)|near(ly)? qualif|almost qualif/)) { out.smart = 'p90_99'; out.understood.push('close to qualification (90–99.99%)'); }
  else if (has(/fully achieved|full loyalty|completed both/)) { out.kpi = 'full'; out.understood.push('fully achieved'); }
  else if (has(/ (have )?qualified| unlocked/) && !has(/not qualified/)) { out.kpi = 'qualified'; out.understood.push('qualified'); }
  else if (has(/not (yet )?qualified/)) { out.kpi = 'notq'; out.understood.push('not yet qualified'); }
  else if (has(/declin/)) { out.smart = 'declining'; out.understood.push('declining sales'); }
  else if (has(/return/)) { out.smart = 'returns'; out.understood.push('unusual returns'); }
  else if (has(/missing target|no target/)) { out.kpi = 'missing'; out.understood.push('missing targets'); }
  var m1 = s.match(/(less than|under|below) sar ?([\d.]+) ?(k|thousand)? to qualif/); if (m1) { out.f.gapMax = +m1[2] * (m1[3] ? 1000 : 1); out.understood.push('qualification gap ≤ SAR ' + f0(out.f.gapMax)); }
  var m2 = s.match(/(more than|over|above|at least) (\d+)% focused/); if (m2) { out.f.focMin = +m2[2] / 100; out.understood.push('Focused volume ≥ ' + m2[2] + '%'); }
  var m3 = s.match(/(below|under|less than) (\d+)%( achievement)?/); if (m3 && !m2) { out.f.pctMax = +m3[2] / 100; out.understood.push('achievement < ' + m3[2] + '%'); }
  var m4 = s.match(/top (\d+)/); if (m4) { out.f.limit = +m4[1]; out.understood.push('top ' + m4[1]); }
  if (has(/highest (remaining )?(sales )?opportunit|largest opportunit/)) { out.sort = { k: 'oppT', d: -1 }; out.view = 'opp'; out.understood.push('sorted by remaining opportunity'); }
  if (has(/highest gap|largest gap/)) { out.sort = { k: 'gap', d: -1 }; out.understood.push('sorted by gap'); }
  if (!out.understood.length) out.unknown = true;
  return out;
}
ACT.openNL = function () {
  drawer('Ask Loyalty Insights', '<div class="ask">' + ic('bulb', 16) + '<input id="nlq" placeholder="e.g. Show me Platinum customers in Riyadh who are close to qualification" data-enter="runNL"></div>' +
    '<p class="xs mut">Rule-based natural-language filters (no live AI backend). Your question is translated into visible filter chips you can edit or remove.</p><div id="nlres"></div>' +
    '<h4 style="margin:12px 0 4px">Try</h4>' + NL_EXAMPLES.map(function (q) { return '<div><a data-act="nlEx">' + esc(q) + '</a></div>'; }).join(''),
    '<button class="btn pri" data-act="runNL">Apply</button>');
  var i = document.getElementById('nlq'); i.addEventListener('keydown', function (e) { if (e.key === 'Enter') ACT.runNL(); });
  i.addEventListener('input', function () { previewNL(i.value); });
};
function previewNL(q) {
  var r = parseNL(q), el = document.getElementById('nlres'); if (!el) return;
  if (!q.trim()) { el.innerHTML = ''; return; }
  el.innerHTML = r.unknown ? '<div class="warnbox">' + ic('warn') + '<div>Not understood. Supported: tiers, depots, regions, Focused SKU names, “no sales”, “close to qualification”, “missing only one/two Focused SKU”, “likely to miss”, “All SKU but not Focused”, “qualified last month but not this month”, “less than SAR N to qualify”, “more than N% Focused”, “top N … highest opportunity”.</div></div>'
    : '<div class="okbox">' + ic('check') + '<div>Understood: ' + r.understood.map(function (u) { return '<span class="chip2" style="padding-right:9px">' + esc(u) + '</span>'; }).join(' ') + '</div></div>';
}
ACT.nlEx = function (el) { var i = document.getElementById('nlq'); i.value = el.textContent; previewNL(i.value); };
ACT.runNL = function () {
  var q = document.getElementById('nlq').value, r = parseNL(q);
  if (r.unknown) { previewNL(q); return; }
  S.f = Object.assign({}, r.f); S.kpi = r.kpi; S.smart = r.smart; S.q = ''; if (r.sort) S.sort = r.sort; if (r.view) S.view = r.view;
  if (E.period(S.month) === 'future' && E.curMonth() >= 0) S.month = E.curMonth();
  S.page = 1; save(); remember('Ask: ' + q.slice(0, 40)); audit('Ask Loyalty Insights', q); closeDrawer(); go('customers');
};
/** open the customer list with a given filter set (used by insights, KPIs, matrix, region, tier, SKU screens) */
function openList(o) { S.f = Object.assign({}, o.f || {}); S.kpi = o.kpi || ''; S.smart = o.smart || ''; S.q = o.q || ''; if (o.view) S.view = o.view; if (o.m !== undefined) S.month = o.m; if (o.sort) S.sort = o.sort; S.page = 1; save(); go('customers'); }
