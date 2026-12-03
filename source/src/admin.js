/* =====================================================================================
   Rewards management + Administration & governance screens
   rewards · approval · redemptions · config · assignment · targets · focusconfig · sync · closure · audit
   All numbers come from the shared engine (E.calc / E.calcAll / E.agg).
   ===================================================================================== */
'use strict';
PERSIST.push('closureLog', 'assignEvents', 'programs');
S.closureLog = []; S.assignEvents = []; S.programs = null;
var AD = { led: { m: '', st: '', tier: '', q: '', page: 1 }, apr: { m: '', sel: {}, onlyEarned: true }, red: { q: '', type: '' }, asg: { q: '', st: '', page: 1 },
  tg: { tab: 'view', m: 0, q: '', page: 1 }, imp: null, fc: 0, sy: null, cl: null, au: { user: '', action: '', q: '', page: 1 } };

/* ---------- helpers ---------- */
function adMonthsTo() { var cm = E.curMonth(), a = []; for (var m = 0; m <= cm && m < 12; m++) a.push(m); return a; }
function adCompleted() { return adMonthsTo().filter(function (m) { return E.period(m) === 'completed'; }); }
function adPager(key, total, size, obj) {
  var pages = Math.max(1, Math.ceil(total / size)); if (obj.page > pages) obj.page = pages;
  return '<div class="gfoot" style="border-top:1px solid var(--line);border-radius:0 0 5px 5px"><span><b>' + fN(total) + '</b> rows</span><span class="sp-auto"></span>' +
    '<button class="btn sm" data-act="adPg" data-k="' + key + '" data-p="' + (obj.page - 1) + '" ' + (obj.page <= 1 ? 'disabled' : '') + '>‹</button><span>Page ' + obj.page + ' / ' + pages + '</span>' +
    '<button class="btn sm" data-act="adPg" data-k="' + key + '" data-p="' + (obj.page + 1) + '" ' + (obj.page >= pages ? 'disabled' : '') + '>›</button></div>';
}
ACT.adPg = function (el) { AD[el.dataset.k].page = +el.dataset.p; rerender(); };
function adStat(l, v, s, act) { return '<div class="stat' + (act ? ' click" ' + act : '"') + '><div class="l">' + l + '</div><div class="v">' + v + '</div><div class="s">' + (s || '&nbsp;') + '</div></div>'; }
function adRO(action, what) { return can(action) ? '' : '<div class="warnbox" style="margin-bottom:8px">' + ic('lock') + '<div><b>Read-only for ' + esc(S.role) + '.</b> ' + what + ' Switch role from the user menu (demo).</div></div>'; }
function adMonthSel(chg, val, opts) { opts = opts || {}; return '<select class="inp" data-chg="' + chg + '">' + (opts.all ? '<option value="">All months</option>' : '') + E.MON.map(function (m, i) { if (opts.only && opts.only.indexOf(i) < 0) return ''; return '<option value="' + i + '"' + (String(val) === String(i) ? ' selected' : '') + '>' + m + ' 2027</option>'; }).join('') + '</select>'; }
function adNow() { return new Date().toISOString().replace('T', ' ').slice(0, 16); }

/* =====================================================================================
   1. Rewards & Wallet
   ===================================================================================== */
var AD_VPP = [['Platinum', 185.61, 179.2295], ['Gold', 130.48, 125.9947], ['Silver', 90.79, 87.6690], ['Blue', 42.27, 40.8169], ['Red', null, null]];
function adLedger() {
  var rows = [];
  adMonthsTo().forEach(function (m) {
    E.calcAll(m).forEach(function (R) {
      if (!R.eligible) return;
      var key = R.c.c + '|' + m, adj = (S.disputes || []).filter(function (d) { return d.code === R.c.c && d.m === m && d.adj; }).map(function (d) { return d.adj; })[0];
      rows.push({ R: R, m: m, key: key, adj: adj });
    });
  });
  return rows;
}
function adRedemptions() {
  var sid = E.state.scen.id; if (!S.redemptions || typeof S.redemptions !== 'object' || Array.isArray(S.redemptions)) S.redemptions = {};
  if (S.redemptions[sid]) return S.redemptions[sid];
  var out = [], rep = E.repDate(), types = ['YouGotaGift gift card', 'Free product (cases)', 'Credit note on invoice'];
  adCompleted().forEach(function (m) {
    if (E.closure(m) !== 'Closed') return;
    E.calcAll(m).forEach(function (R) {
      if (!R.eligible || R.reward.state !== 'Approved' || !(R.reward.earned > 100)) return;
      var r = E.rng(E.hash(R.c.c + '#red#' + m)); if (r() > 0.45) return;
      var amt = Math.round(R.reward.earned * (0.3 + r() * 0.7) / 50) * 50; if (amt < 50) return;
      var d = new Date(Date.UTC(2027, m + 1, 5 + Math.floor(r() * 20))).toISOString().slice(0, 10); if (d > rep) return;
      var t = types[Math.floor(r() * 3)];
      out.push({ id: 'RD-' + String(27000 + out.length + 1), code: R.c.c, m: m, date: d, type: t, amount: amt, ref: t[0] === 'Y' ? 'YGG-' + (100000 + Math.floor(r() * 899999)) : t[0] === 'F' ? 'FOC-' + Math.round(amt / 57.97) + ' CS 1L WM' : 'CN-' + (500000 + Math.floor(r() * 99999)), status: 'Completed', by: 'System (simulated)' });
    });
  });
  out.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  S.redemptions[sid] = out; save(); return out;
}
function adWallets() {
  var w = {}; function g(code) { return w[code] = w[code] || { code: code, approved: 0, provisional: 0, review: 0, redeemed: 0 }; }
  adLedger().forEach(function (x) { var rw = x.R.reward, o = g(x.R.c.c); if (rw.state === 'Approved') o.approved += rw.earned || 0; else if (rw.state === 'Provisional') o.provisional += rw.earned || 0; else if (rw.state === 'Under Review') o.review += rw.earned || 0; });
  adRedemptions().forEach(function (r) { g(r.code).redeemed += r.amount; });
  Object.keys(w).forEach(function (k) { w[k].balance = Math.max(0, w[k].approved - w[k].redeemed); });
  return w;
}
UI.route('rewards', {
  title: 'Rewards & Wallet',
  render: function () {
    var pend = E.state.policy.rewardRule === 'pending', led = adLedger(), cm = E.curMonth();
    var budget = E.sum(E.customers, function (c) { return c.w || 0; });
    var t = { planned: 0, potential: 0, provisional: 0, review: 0, approved: 0, reversed: 0 };
    for (var m = Math.max(0, cm + 1); m < 12; m++) E.calcAll(m).forEach(function (R) { if (R.eligible) t.planned += R.reward.max || 0; });
    led.forEach(function (x) { var rw = x.R.reward; t.potential += rw.potential || 0; if (rw.state === 'Provisional') t.provisional += rw.earned || 0; if (rw.state === 'Under Review') t.review += rw.earned || 0; if (rw.state === 'Approved') t.approved += rw.earned || 0; if (rw.state === 'Reversed') t.reversed += rw.earned || 0; });
    var redeemed = E.sum(adRedemptions(), function (r) { return r.amount; }), available = Math.max(0, t.approved - redeemed);
    var earnedAll = t.provisional + t.review + t.approved;
    var f = AD.led, rows = led.filter(function (x) { return (f.m === '' || x.m === +f.m) && (!f.st || x.R.reward.state === f.st) && (!f.tier || x.R.tier === f.tier) && (!f.q || (x.R.c.n + ' ' + x.R.c.c).toLowerCase().indexOf(f.q.toLowerCase()) >= 0); });
    rows.sort(function (a, b) { return (b.R.reward.earned || 0) - (a.R.reward.earned || 0); });
    var pg = rows.slice((f.page - 1) * 50, f.page * 50);
    var wal = adWallets(), wl = Object.keys(wal).map(function (k) { return wal[k]; }).filter(function (o) { return o.approved + o.provisional + o.review > 0; }).sort(function (a, b) { return (b.balance + b.provisional) - (a.balance + a.provisional); }).slice(0, 12);
    var h = '<div class="page"><div class="ph"><h1>Rewards &amp; Wallet</h1><span class="sub">Reporting date ' + E.repDate() + ' · rewards are separate from sales targets (the 6% loyalty target is not a reward rate)</span><span class="sp-auto"></span><button class="btn" data-act="openPolicy">' + ic('calc') + ' Reward rule policy</button><button class="btn" data-act="adLedExp">' + ic('dl') + ' Export ledger</button></div>' +
      (pend ? '<div class="warnbox" style="margin-bottom:8px">' + ic('warn') + '<div><b>Calculation Pending.</b> The reward rule for partial achievement is set to “not confirmed”; earned values are not shown until SADAFCO confirms the rule.</div></div>' : '<div class="infobox" style="margin-bottom:8px">' + ic('info') + '<div>Wallets per customer are imported from the workbook. Earned rewards at partial achievement use the <b>proportional demo rule</b> ' + src('unc') + ' — potential rewards are <b>not</b> financial liability; only approved rewards are.</div></div>') +
      '<div class="split4" style="grid-template-columns:repeat(6,1fr)">' +
      adStat('Planned reward budget ' + src('imp'), 'SAR ' + compact(budget), 'Σ customer wallets (workbook SAR 4.6M)') +
      adStat('Planned — future months', 'SAR ' + compact(t.planned), cm < 0 ? 'all of 2027' : 'after ' + E.MON[cm]) +
      adStat('Potential (unearned)', 'SAR ' + compact(t.potential), 'months to date, not liability') +
      adStat('Provisional earned', pend ? 'Pending' : 'SAR ' + compact(t.provisional), 'current month, may change') +
      adStat('Under review', pend ? 'Pending' : 'SAR ' + compact(t.review), 'completed months awaiting approval', 'data-act="adGo" data-r="approval"') +
      adStat('Approved liability', pend ? 'Pending' : 'SAR ' + compact(t.approved), 'financial liability') + '</div>' +
      '<div class="split4" style="grid-template-columns:repeat(6,1fr);margin-top:8px">' +
      adStat('Available (wallet)', 'SAR ' + compact(available), 'approved − redeemed') +
      adStat('Redeemed', 'SAR ' + compact(redeemed), adRedemptions().length + ' redemptions', 'data-act="adGo" data-r="redemptions"') +
      adStat('Reversed', 'SAR ' + compact(t.reversed), 'qualification reversals / rejected') +
      adStat('Expired', 'SAR 0', 'expiry rule not configured ' + src('unc')) +
      adStat('Remaining program budget', 'SAR ' + compact(budget - earnedAll), 'budget − (provisional + review + approved)') +
      adStat('Reward utilisation', pc(budget ? earnedAll / budget : null), 'earned ÷ budget') + '</div>' +
      '<div class="sgrid2" style="margin-top:10px"><div class="card"><div class="hd">Reward ledger <span class="lt">customer × month</span><span class="sp-auto"></span>' +
      '<input class="inp" placeholder="Search customer…" value="' + esc(f.q) + '" data-chg="adLedQ" style="width:170px">' + adMonthSel('adLedM', f.m, { all: 1, only: adMonthsTo() }) +
      '<select class="inp" data-chg="adLedSt"><option value="">All states</option>' + ['Provisional', 'Under Review', 'Approved', 'Reversed', 'Calculation Pending'].map(function (s) { return '<option' + (f.st === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
      '<select class="inp" data-chg="adLedT"><option value="">All tiers</option>' + ['Platinum', 'Gold', 'Silver', 'Blue'].map(function (s) { return '<option' + (f.tier === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>' +
      '<div class="tscroll" style="max-height:520px"><table class="t"><tr><th>Customer</th><th>Period</th><th>Tier</th><th>Reward rule</th><th class="num">Eligible achievement</th><th class="num">Max SAR</th><th class="num">Points</th><th class="num">SAR</th><th>Approval status</th><th>Adjustment</th><th>Date</th></tr>' +
      (pg.length ? pg.map(function (x) { var R = x.R, rw = R.reward;
        return '<tr class="click" data-act="openCust" data-c="' + R.c.c + '" data-m="' + x.m + '" data-tab="rewards"><td><span class="cname">' + esc(R.c.n) + '</span> <span class="mut xs">' + R.c.c + '</span></td><td>' + E.MON[x.m] + ' 2027</td><td>' + tier(R.tier) + '</td><td class="sm">' + (E.state.policy.rewardRule === 'allOrNothing' ? 'All-or-nothing' : 'Proportional') + ' · ' + f2(R.c.vpp) + '/pt</td>' +
          '<td class="num">' + (R.qualified ? 'All ' + pc(R.all.recog, 0) + ' · Foc ' + (R.foc.weighted === null ? 'n/c' : pc(R.foc.weighted, 0)) : '<span class="mut">not qualified</span>') + '</td><td class="num">' + sar(rw.max) + '</td><td class="num">' + (rw.points ? f2(rw.points) : '—') + '</td><td class="num b">' + (rw.state === 'Calculation Pending' ? '<span class="pill p-p">Pending</span>' : sar(rw.earned)) + '</td><td>' + pill(rw.state) + '</td>' +
          '<td class="sm">' + (x.adj ? esc(x.adj.component + ' ' + f0(x.adj.value) + ' · ' + x.adj.status) : '—') + '</td><td class="sm">' + (E.period(x.m) === 'current' ? E.repDate() : E.ymd(2027, x.m, E.dim(x.m))) + '</td></tr>'; }).join('') : '<tr><td colspan="11"><div class="empty">' + (adMonthsTo().length ? 'No ledger entries match.' : 'Program has not started at this reporting date — rewards are planned only.') + '</div></td></tr>') +
      '</table></div>' + adPager('led', rows.length, 50, f) + '</div>' +
      '<div class="col"><div class="card"><div class="hd">Reward rules ' + src('imp') + '</div><div class="bd"><table class="t"><tr><th>Tier</th><th class="num">Fixed SAR / point</th><th class="num">Scaled (×0.9656)</th><th class="num">Return %</th></tr>' +
      AD_VPP.map(function (r) { return '<tr><td>' + tier(r[0]) + '</td><td class="num">' + (r[1] ? f2(r[1]) : '—') + '</td><td class="num">' + (r[2] ? f2(r[2]) : '<span class="mut">no points</span>') + '</td><td class="num">' + (r[2] ? pc(r[2] / 1000, 2) : '—') + '</td></tr>'; }).join('') +
      '</table><div class="note" style="margin-top:6px">1 point = SAR 1,000 bought above the 2027 baseline. Scale factor 0.9656 fits the SAR 4.6M wallet budget. Red tier (baseline &lt; SAR 175,000) earns no points. Wallet split 20% All SKU / 80% Focused SKU. Monthly reward potential = quarterly wallet × month loyalty target ÷ quarter loyalty target.</div>' +
      '<div class="warnbox" style="margin-top:6px">' + ic('warn') + '<div>Partial-achievement rule (' + esc(E.state.policy.rewardRule) + ') ' + src('unc') + ' — must be confirmed by SADAFCO.</div></div></div></div>' +
      '<div class="card"><div class="hd">Wallet balances <span class="lt">top 12</span></div><div class="bd" style="padding:0"><table class="t"><tr><th>Customer</th><th class="num">Approved</th><th class="num">Redeemed</th><th class="num">Balance</th><th class="num">Provisional</th></tr>' +
      (wl.length ? wl.map(function (o) { var c = E.byCode[o.code]; return '<tr class="click" data-act="openCust" data-c="' + o.code + '" data-tab="rewards"><td class="cname" style="max-width:170px;overflow:hidden;text-overflow:ellipsis" title="' + esc(c.n) + '">' + esc(c.n) + '</td><td class="num">' + sar(o.approved) + '</td><td class="num">' + sar(o.redeemed) + '</td><td class="num b">' + sar(o.balance) + '</td><td class="num mut">' + sar(o.provisional + o.review) + '</td></tr>'; }).join('') : '<tr><td colspan="5"><div class="empty">No earned rewards yet.</div></td></tr>') +
      '</table></div></div></div></div></div>';
    return h;
  }
});
ACT.adGo = function (el) { go(el.dataset.r); };
CHG.adLedQ = function (el) { AD.led.q = el.value; AD.led.page = 1; rerender(); };
CHG.adLedM = function (el) { AD.led.m = el.value; AD.led.page = 1; rerender(); };
CHG.adLedSt = function (el) { AD.led.st = el.value; AD.led.page = 1; rerender(); };
CHG.adLedT = function (el) { AD.led.tier = el.value; AD.led.page = 1; rerender(); };
ACT.adLedExp = function () {
  var rows = adLedger();
  exportCSV('reward-ledger-' + E.repDate() + '.csv', ['Customer code', 'Customer', 'Period', 'Tier', 'Qualified', 'All SKU recognised %', 'Focused weighted %', 'Max reward SAR', 'Points', 'Earned SAR', 'State', 'Value per point'],
    rows.map(function (x) { var R = x.R; return [R.c.c, R.c.n, E.MON[x.m] + ' 2027', R.tier, R.qualified ? 'Yes' : 'No', R.all.recog === null ? '' : (R.all.recog * 100).toFixed(2), R.foc.weighted === null ? '' : (R.foc.weighted * 100).toFixed(2), Math.round(R.reward.max * 100) / 100, R.reward.points ? R.reward.points.toFixed(2) : '', R.reward.earned === null ? '' : Math.round(R.reward.earned * 100) / 100, R.reward.state, R.c.vpp]; }));
  audit('Export', 'Reward ledger (' + rows.length + ' rows)');
};

/* =====================================================================================
   2. Reward Approval (maker-checker)
   ===================================================================================== */
function adQueue() {
  var a = AD.apr, out = [];
  adCompleted().forEach(function (m) { if (a.m !== '' && +a.m !== m) return;
    E.calcAll(m).forEach(function (R) { if (R.eligible && R.reward.state === 'Under Review' && (!a.onlyEarned || R.reward.earned > 0)) out.push(R); }); });
  return out.sort(function (x, y) { return (y.reward.earned || 0) - (x.reward.earned || 0); });
}
UI.route('approval', {
  title: 'Reward Approval',
  render: function () {
    var q = adQueue(), a = AD.apr, ok = can('approve');
    var sel = q.filter(function (R) { return a.sel[R.c.c + '|' + R.m]; });
    var adjs = []; (S.disputes || []).forEach(function (d) { if (d.adj) adjs.push(d); });
    var approved = 0, rejected = 0; adCompleted().forEach(function (m) { E.calcAll(m).forEach(function (R) { if (R.reward.state === 'Approved') approved += R.reward.earned || 0; if (R.reward.state === 'Reversed') rejected++; }); });
    var h = '<div class="page"><div class="ph"><h1>Reward Approval</h1><span class="sub">Completed months under review · simulated maker-checker</span></div>' + adRO('approve', 'Reward approval requires the Finance Manager or Loyalty Manager role.') +
      (E.state.policy.rewardRule === 'pending' ? '<div class="warnbox" style="margin-bottom:8px">' + ic('warn') + '<div>Reward rule is <b>Calculation Pending</b> — rewards cannot be approved until the rule is confirmed.</div></div>' : '') +
      '<div class="split4"><div class="stat"><div class="l">Awaiting approval</div><div class="v">' + fN(q.length) + '</div><div class="s">customer-months</div></div>' +
      '<div class="stat"><div class="l">Value awaiting approval</div><div class="v">SAR ' + compact(E.sum(q, function (R) { return R.reward.earned || 0; })) + '</div><div class="s">becomes liability on approval</div></div>' +
      '<div class="stat"><div class="l">Approved liability</div><div class="v">SAR ' + compact(approved) + '</div><div class="s">completed months</div></div>' +
      '<div class="stat"><div class="l">Pending adjustment requests</div><div class="v">' + adjs.filter(function (d) { return d.adj.status === 'Pending'; }).length + '</div><div class="s">from customer disputes</div></div></div>' +
      '<div class="card" style="margin-top:10px"><div class="hd">Approval queue<span class="sp-auto"></span>' + adMonthSel('adAprM', a.m, { all: 1, only: adCompleted() }) +
      '<label class="row sm"><input type="checkbox" data-chg="adAprE"' + (a.onlyEarned ? ' checked' : '') + '> earned &gt; 0 only</label>' +
      '<span class="sm">' + sel.length + ' selected · SAR ' + f0(E.sum(sel, function (R) { return R.reward.earned || 0; })) + '</span>' +
      '<button class="btn sm pri" data-act="adAprBulk" data-v="Approved" ' + (!ok || !sel.length || E.state.policy.rewardRule === 'pending' ? 'disabled' : '') + '>Approve selected</button><button class="btn sm warn" data-act="adAprBulk" data-v="Rejected" ' + (!ok || !sel.length ? 'disabled' : '') + '>Reject selected</button></div>' +
      '<div class="tscroll" style="max-height:440px"><table class="t"><tr><th><input type="checkbox" data-chg="adAprAll" aria-label="Select all"' + (q.length && sel.length === q.length ? ' checked' : '') + '></th><th>Customer</th><th>Period</th><th>Tier</th><th class="num">Qualification</th><th class="num">All SKU</th><th>Focused SKUs</th><th class="num">Max SAR</th><th class="num">Earned SAR</th><th>Exceptions</th><th></th></tr>' +
      (q.length ? q.slice(0, 300).map(function (R) { var k = R.c.c + '|' + R.m; return '<tr><td><input type="checkbox" data-chg="adAprSel" data-k="' + k + '"' + (a.sel[k] ? ' checked' : '') + '></td><td><a data-act="openCust" data-c="' + R.c.c + '" data-m="' + R.m + '" data-tab="rewards">' + esc(R.c.n) + '</a> <span class="xs mut">' + R.c.c + '</span></td><td>' + E.MON[R.m] + '</td><td>' + tier(R.tier) + '</td><td class="num">' + pc(R.qualPct) + '</td><td class="num">' + pc(R.all.pct) + '</td><td>' + (R.foc.configured ? R.foc.achieved + ' / ' + R.foc.total : 'n/c') + '</td><td class="num">' + sar(R.reward.max) + '</td><td class="num b">' + sar(R.reward.earned) + '</td><td class="sm">' + (R.exceptions.length ? '<span class="pill p-a" title="' + esc(R.exceptions.map(function (e) { return e.msg; }).join('\n')) + '">' + R.exceptions.length + '</span>' : '—') + '</td>' +
        '<td class="nowrap"><button class="btn sm" data-act="adApr1" data-k="' + k + '" data-v="Approved" ' + (!ok || E.state.policy.rewardRule === 'pending' ? 'disabled' : '') + '>Approve</button> <button class="btn sm" data-act="adApr1" data-k="' + k + '" data-v="Rejected" ' + (!ok ? 'disabled' : '') + '>Reject</button></td></tr>'; }).join('') : '<tr><td colspan="11"><div class="empty">' + (adCompleted().length ? 'Nothing awaiting approval. Closed months are approved on closure.' : 'No completed months at this reporting date.') + '</div></td></tr>') +
      '</table></div></div>' +
      '<div class="card" style="margin-top:10px"><div class="hd">Adjustment requests (maker-checker) <span class="lt">from customer disputes</span></div><div class="bd" style="padding:0"><table class="t"><tr><th>Customer</th><th>Period</th><th>Component</th><th class="num">Value SAR</th><th>Justification</th><th>Maker</th><th>Status</th><th>Checker</th><th></th></tr>' +
      (adjs.length ? adjs.map(function (d) { var c = E.byCode[d.code] || { n: d.code }; var same = d.adj.maker === S.role;
        return '<tr><td><a data-act="openCust" data-c="' + d.code + '" data-m="' + d.m + '">' + esc(c.n) + '</a></td><td>' + E.MON[d.m] + '</td><td>' + esc(d.adj.component) + '</td><td class="num">' + f0(d.adj.value) + '</td><td class="sm" style="white-space:normal;max-width:260px">' + esc(d.adj.justification || '') + '</td><td class="sm">' + esc(d.adj.maker || '') + '</td><td>' + pill(d.adj.status) + '</td><td class="sm">' + esc(d.adj.checker || '—') + '</td>' +
          '<td class="nowrap">' + (d.adj.status === 'Pending' ? '<button class="btn sm" data-act="adAdj" data-id="' + d.id + '" data-v="Approved" ' + (!ok ? 'disabled' : '') + (same ? ' title="Maker cannot approve their own request"' : '') + '>Approve</button> <button class="btn sm" data-act="adAdj" data-id="' + d.id + '" data-v="Rejected" ' + (!ok ? 'disabled' : '') + '>Reject</button>' : '') + '</td></tr>'; }).join('') : '<tr><td colspan="9"><div class="empty">No adjustment requests. Raise one from a customer scorecard (Dispute).</div></td></tr>') +
      '</table></div></div></div>';
    return h;
  }
});
CHG.adAprM = function (el) { AD.apr.m = el.value; AD.apr.sel = {}; rerender(); };
CHG.adAprE = function (el) { AD.apr.onlyEarned = el.checked; rerender(); };
CHG.adAprSel = function (el) { if (el.checked) AD.apr.sel[el.dataset.k] = 1; else delete AD.apr.sel[el.dataset.k]; rerender(); };
CHG.adAprAll = function (el) { AD.apr.sel = {}; if (el.checked) adQueue().forEach(function (R) { AD.apr.sel[R.c.c + '|' + R.m] = 1; }); rerender(); };
function adDecide(keys, v) {
  var tot = 0; keys.forEach(function (k) { E.state.approvals[k] = v; var p = k.split('|'); var R = E.calc(E.byCode[p[0]], +p[1]); tot += R.reward.earned || 0; });
  E.reset(); save(); audit('Reward ' + (v === 'Approved' ? 'approval' : 'rejection'), keys.length + ' customer-month(s), SAR ' + f0(tot) + ' — ' + keys.slice(0, 5).join(', ') + (keys.length > 5 ? '…' : ''));
  AD.apr.sel = {}; toast(keys.length + ' reward(s) ' + v.toLowerCase()); rerender();
}
ACT.adApr1 = function (el) { var k = el.dataset.k, v = el.dataset.v, p = k.split('|'), R = E.calc(E.byCode[p[0]], +p[1]);
  confirmBox(v === 'Approved' ? 'Approve reward' : 'Reject reward', (v === 'Approved' ? 'Approve' : 'Reject') + ' SAR <b>' + f0(R.reward.earned) + '</b> for <b>' + esc(R.c.n) + '</b> (' + E.MONL[R.m] + ' 2027)? ' + (v === 'Approved' ? 'It becomes approved financial liability.' : 'The reward will be reversed.'), v === 'Approved' ? 'Approve' : 'Reject', function () { adDecide([k], v); }, v !== 'Approved'); };
ACT.adAprBulk = function (el) { var v = el.dataset.v, keys = Object.keys(AD.apr.sel); var tot = E.sum(keys, function (k) { var p = k.split('|'); return E.calc(E.byCode[p[0]], +p[1]).reward.earned || 0; });
  confirmBox((v === 'Approved' ? 'Approve ' : 'Reject ') + keys.length + ' rewards', 'Total <b>SAR ' + f0(tot) + '</b>. This is a financial action and is recorded in the audit history.', v === 'Approved' ? 'Approve all' : 'Reject all', function () { adDecide(keys, v); }, v !== 'Approved'); };
ACT.adAdj = function (el) {
  var d = (S.disputes || []).filter(function (x) { return x.id === el.dataset.id; })[0]; if (!d) return; var v = el.dataset.v;
  if (d.adj.maker === S.role) { modal('Maker-checker control', '<div class="errbox">' + ic('lock') + '<div>The request was raised by <b>' + esc(d.adj.maker) + '</b>. A different user must approve or reject it (four-eyes principle). Switch role from the user menu to act as the checker.</div></div>', '<button class="btn pri" data-act="closeModal">OK</button>'); return; }
  confirmBox(v + ' adjustment', v + ' the ' + esc(d.adj.component) + ' adjustment of SAR ' + f0(d.adj.value) + ' for ' + esc((E.byCode[d.code] || {}).n || d.code) + '?', v, function () {
    d.adj.status = v; d.adj.checker = S.role; d.adj.decided = adNow();
    d.notes = d.notes || []; d.notes.push({ ts: adNow(), user: S.role, txt: 'Adjustment ' + v.toLowerCase() + ' by checker' });
    if (v === 'Approved') { E.state.adjustments[d.code + '|' + d.m] = { component: d.adj.component, value: d.adj.value, approvedBy: S.role }; E.reset(); }
    save(); audit('Adjustment ' + v.toLowerCase(), d.adj.component + ' SAR ' + f0(d.adj.value) + ' · maker ' + d.adj.maker + ' · checker ' + S.role, d.code); rerender();
  }, v !== 'Approved');
};

/* =====================================================================================
   3. Redemption History
   ===================================================================================== */
UI.route('redemptions', {
  title: 'Redemption History',
  render: function () {
    var all = adRedemptions(), f = AD.red;
    var rows = all.filter(function (r) { var c = E.byCode[r.code]; return (!f.type || r.type === f.type) && (!f.q || (c.n + ' ' + r.code + ' ' + r.id).toLowerCase().indexOf(f.q.toLowerCase()) >= 0); });
    var wal = adWallets(), types = ['YouGotaGift gift card', 'Free product (cases)', 'Credit note on invoice'];
    var h = '<div class="page"><div class="ph"><h1>Redemption History</h1><span class="sub">Redemptions against approved rewards of closed months ' + src('sim') + '</span><span class="sp-auto"></span><button class="btn" data-act="adRedNew">+ Record redemption</button><button class="btn" data-act="adRedExp">' + ic('dl') + ' Export</button></div>' +
      '<div class="split4">' + adStat('Redemptions', fN(all.length), 'this scenario') + adStat('Redeemed value', 'SAR ' + compact(E.sum(all, function (r) { return r.amount; })), '') +
      adStat('Available wallet balance', 'SAR ' + compact(E.sum(Object.keys(wal), function (k) { return wal[k].balance; })), 'approved − redeemed') +
      adStat('Customers redeeming', fN(E.uniq(all.map(function (r) { return r.code; })).length), '') + '</div>' +
      '<div class="card" style="margin-top:10px"><div class="hd">Redemptions<span class="sp-auto"></span><input class="inp" placeholder="Search customer / ID…" value="' + esc(f.q) + '" data-chg="adRedQ"><select class="inp" data-chg="adRedT"><option value="">All types</option>' + types.map(function (t) { return '<option' + (f.type === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div>' +
      '<div class="tscroll" style="max-height:560px"><table class="t"><tr><th>ID</th><th>Date</th><th>Customer</th><th>Reward period</th><th>Type</th><th>Reference</th><th class="num">Amount SAR</th><th class="num">Wallet balance</th><th>Status</th><th>Processed by</th></tr>' +
      (rows.length ? rows.map(function (r) { var c = E.byCode[r.code]; return '<tr class="click" data-act="openCust" data-c="' + r.code + '" data-m="' + r.m + '" data-tab="rewards"><td>' + r.id + '</td><td>' + r.date + '</td><td class="cname">' + esc(c.n) + ' <span class="xs mut">' + r.code + '</span></td><td>' + E.MON[r.m] + ' 2027</td><td>' + esc(r.type) + '</td><td class="sm">' + esc(r.ref) + '</td><td class="num b">' + f0(r.amount) + '</td><td class="num">' + sar((wal[r.code] || {}).balance) + '</td><td>' + pill(r.status === 'Completed' ? 'Redeemed' : r.status) + '</td><td class="sm">' + esc(r.by) + '</td></tr>'; }).join('')
        : '<tr><td colspan="10"><div class="empty">No redemptions. Rewards become redeemable once a month is closed and approved' + (E.state.scen.id !== 's4' ? ' — switch to scenario 4 (January closed) to see redemption history.' : '.') + '</div></td></tr>') + '</table></div></div></div>';
    return h;
  }
});
CHG.adRedQ = function (el) { AD.red.q = el.value; rerender(); };
CHG.adRedT = function (el) { AD.red.type = el.value; rerender(); };
ACT.adRedExp = function () { var rows = adRedemptions(); exportCSV('redemptions-' + E.repDate() + '.csv', ['ID', 'Date', 'Customer code', 'Customer', 'Reward period', 'Type', 'Reference', 'Amount SAR', 'Status'], rows.map(function (r) { return [r.id, r.date, r.code, E.byCode[r.code].n, E.MON[r.m] + ' 2027', r.type, r.ref, r.amount, r.status]; })); };
ACT.adRedNew = function () {
  var wal = adWallets(), opts = Object.keys(wal).filter(function (k) { return wal[k].balance > 0; }).sort(function (a, b) { return wal[b].balance - wal[a].balance; });
  if (!opts.length) { modal('Record redemption', '<div class="empty">No customer has an available (approved, unredeemed) balance in this scenario.</div>', '<button class="btn pri" data-act="closeModal">OK</button>'); return; }
  modal('Record redemption (simulated)', '<div class="fgrid"><label class="f full">Customer<select class="inp" id="adRC">' + opts.map(function (k) { return '<option value="' + k + '">' + esc(E.byCode[k].n) + ' — balance SAR ' + f0(wal[k].balance) + '</option>'; }).join('') + '</select></label>' +
    '<label class="f">Type<select class="inp" id="adRT"><option>YouGotaGift gift card</option><option>Free product (cases)</option><option>Credit note on invoice</option></select></label><label class="f">Amount SAR<input class="inp" id="adRA" type="number" min="1"></label></div><p class="xs mut">No external call is made — the prototype records the redemption locally.</p>',
    '<button class="btn" data-act="closeModal">Cancel</button><button class="btn pri" data-act="adRedSave">Record</button>');
};
ACT.adRedSave = function () {
  var code = document.getElementById('adRC').value, amt = +document.getElementById('adRA').value, t = document.getElementById('adRT').value, bal = adWallets()[code].balance;
  if (!(amt > 0) || amt > bal + 0.01) { toast('Amount must be between 1 and the available balance (SAR ' + f0(bal) + ')'); return; }
  var list = adRedemptions(), m = adCompleted().filter(function (x) { return E.closure(x) === 'Closed'; })[0] || 0;
  list.unshift({ id: 'RD-' + (27900 + list.length), code: code, m: m, date: E.repDate(), type: t, amount: amt, ref: 'MAN-' + Date.now().toString().slice(-6), status: 'Completed', by: S.role });
  save(); audit('Redemption recorded', t + ' SAR ' + f0(amt), code); closeModal(); toast('Redemption recorded'); rerender();
};

/* =====================================================================================
   4. Program Configuration
   ===================================================================================== */
function adPrograms() { if (!S.programs) S.programs = [{ id: 'LP2027', name: E.PROGRAM.name, start: E.PROGRAM.start, end: E.PROGRAM.end, status: 'Active' }, { id: 'LP2028', name: 'SADAFCO Loyalty Program 2028 (draft)', start: '2028-01-01', end: '2028-12-31', status: 'Draft' }]; return S.programs; }
var AD_CFG = [['name', 'Program name', function () { return E.PROGRAM.name; }], ['start', 'Start date', function () { return E.PROGRAM.start; }], ['end', 'End date', function () { return E.PROGRAM.end; }], ['status', 'Program status', function () { return E.PROGRAM.status; }],
  ['currency', 'Currency', function () { return E.PROGRAM.currency; }], ['unit', 'Primary volume unit', function () { return E.PROGRAM.unit; }], ['loyaltyPct', 'Loyalty sales percentage', function () { return pc(E.PROGRAM.loyaltyPct, 0); }],
  ['split', 'All SKU / Focused SKU allocation', function () { return pc(E.PROGRAM.allPct, 0) + ' / ' + pc(E.PROGRAM.focPct, 0); }], ['qualThreshold', 'Qualification threshold', function () { return pc(E.PROGRAM.qualThreshold, 0); }],
  ['near', 'Near-qualification threshold', function () { return pc(E.state.policy.nearThreshold, 0); }], ['calendar', 'Selling calendar', function () { return E.state.policy.excludeFridays ? 'Fridays excluded' : 'Calendar days (SADAFCO calendar not configured)'; }],
  ['tiers', 'Membership tiers', function () { return 'Platinum ≥15M · Gold ≥5M · Silver ≥1M · Blue · Red (no reward)'; }], ['eligibility', 'Reward eligibility', function () { return 'Loyalty target > 0 and tier ≠ Red'; }], ['budget', 'Wallet budget', function () { return 'SAR 4,600,000 (scale factor 0.9656)'; }]];
UI.route('config', {
  title: 'Program Configuration',
  render: function () {
    var ok = can('config'), progs = adPrograms();
    var vers = [{ v: E.PROGRAM.version, eff: '2027-01-01', change: 'Initial configuration from 2027 workbook', by: 'System', status: 'Active', ts: '2026-11-24' }].concat(S.configVersions || []);
    return '<div class="page"><div class="ph"><h1>Program Configuration</h1><span class="sub">One active loyalty program at a time · versioned, effective-dated changes</span><span class="sp-auto"></span><button class="btn" data-act="openPolicy">' + ic('calc') + ' Calculation policy</button>' +
      '<button class="btn pri" data-act="adCfgNew" ' + (ok ? '' : 'disabled') + '>Propose change</button></div>' + adRO('config', 'Configuration changes require the Loyalty Manager or System Administrator role.') +
      '<div class="sgrid2"><div class="card"><div class="hd">Current configuration <span class="lt">' + E.PROGRAM.version + '</span></div><div class="bd" style="padding:0"><table class="t">' +
      AD_CFG.map(function (r) { return '<tr><td style="width:240px">' + r[1] + '</td><td class="b">' + esc(r[2]()) + '</td></tr>'; }).join('') +
      '<tr><td>Validation</td><td>' + (Math.abs(E.PROGRAM.allPct + E.PROGRAM.focPct - 1) < 1e-9 ? '<span class="pill p-g">✓ All SKU + Focused SKU = 100%</span>' : '<span class="pill p-r">Allocations do not total 100%</span>') + '</td></tr></table></div></div>' +
      '<div class="col"><div class="card"><div class="hd">Loyalty programs</div><div class="bd" style="padding:0"><table class="t"><tr><th>Program</th><th>Period</th><th>Status</th><th></th></tr>' +
      progs.map(function (p) { return '<tr><td>' + esc(p.name) + '</td><td class="sm">' + p.start + ' → ' + p.end + '</td><td>' + pill(p.status === 'Active' ? 'Approved' : 'Planned') + ' <span class="xs">' + p.status + '</span></td><td>' + (p.status !== 'Active' ? '<button class="btn sm" data-act="adProgAct" data-id="' + p.id + '" ' + (ok ? '' : 'disabled') + '>Activate</button>' : '') + '</td></tr>'; }).join('') +
      '</table><div class="bd"><button class="btn sm" data-act="adProgNew" ' + (ok ? '' : 'disabled') + '>+ New program</button> <span class="xs mut">Overlapping active programs are blocked.</span></div></div></div>' +
      '<div class="card"><div class="hd">Configuration version history</div><div class="bd" style="padding:0"><table class="t"><tr><th>Version</th><th>Effective</th><th>Change</th><th>By</th><th>Status</th><th></th></tr>' +
      vers.map(function (v, i) { return '<tr><td>' + esc(v.v) + '</td><td>' + v.eff + '</td><td class="sm" style="white-space:normal">' + esc(v.change) + (v.reason ? '<div class="xs mut">Reason: ' + esc(v.reason) + '</div>' : '') + '</td><td class="sm">' + esc(v.by) + '</td><td>' + pill(v.status === 'Active' ? 'Approved' : v.status === 'Scheduled' ? 'Planned' : v.status === 'Rejected' ? 'Rejected' : 'Pending') + ' <span class="xs">' + v.status + '</span></td>' +
        '<td>' + (v.status === 'Pending approval' && i > 0 ? '<button class="btn sm" data-act="adCfgApprove" data-i="' + (i - 1) + '" ' + (ok ? '' : 'disabled') + '>Approve</button>' : '') + '</td></tr>'; }).join('') +
      '</table></div></div><div class="note">Approved changes are scheduled from their effective date and applied through a controlled recalculation; historical achievements are never altered retroactively. In this prototype, scheduled changes are recorded only — they do not change the demo calculations.</div></div></div></div>';
  }
});
ACT.adCfgNew = function () {
  modal('Propose configuration change', '<div class="fgrid"><label class="f full">Setting<select class="inp" id="adCK" data-chg="adCfgK">' + AD_CFG.filter(function (r) { return ['name', 'start', 'end', 'loyaltyPct', 'split', 'qualThreshold', 'near', 'calendar'].indexOf(r[0]) >= 0; }).map(function (r) { return '<option value="' + r[0] + '">' + r[1] + ' (now ' + esc(r[2]()) + ')</option>'; }).join('') + '</select></label>' +
    '<div class="full" id="adCV"><label class="f">New value<input class="inp" id="adCval"></label></div>' +
    '<label class="f">Effective date<input class="inp" type="date" id="adCE" value="' + E.ymd(2027, Math.min(11, Math.max(0, E.curMonth() + 1)), 1) + '"></label><label class="f">Reason<input class="inp" id="adCR" placeholder="Why is this change needed?"></label></div><div id="adCErr"></div>',
    '<button class="btn" data-act="closeModal">Cancel</button><button class="btn pri" data-act="adCfgSave">Submit for approval</button>');
};
CHG.adCfgK = function (el) { document.getElementById('adCV').innerHTML = el.value === 'split' ? '<div class="row"><label class="f">All SKU %<input class="inp" type="number" id="adCA" value="20"></label><label class="f">Focused SKU %<input class="inp" type="number" id="adCF" value="80"></label></div>' : '<label class="f">New value<input class="inp" id="adCval"></label>'; };
ACT.adCfgSave = function () {
  var k = document.getElementById('adCK').value, eff = document.getElementById('adCE').value, reason = document.getElementById('adCR').value.trim(), err = [], val;
  if (k === 'split') { var a = +document.getElementById('adCA').value, f = +document.getElementById('adCF').value; if (a + f !== 100) err.push('All SKU and Focused SKU allocations must total 100% (now ' + (a + f) + '%).'); val = a + '% / ' + f + '%'; }
  else { val = (document.getElementById('adCval').value || '').trim(); if (!val) err.push('Enter a new value.'); if (/Pct|Threshold|near/.test(k) && val && !(+val.replace('%', '') > 0)) err.push('Enter a positive percentage.'); }
  if (!eff) err.push('Effective date is required.'); if (eff && eff < E.repDate()) err.push('Effective date cannot be in the past (no retroactive changes).'); if (!reason) err.push('A reason is required.');
  if (err.length) { document.getElementById('adCErr').innerHTML = '<div class="errbox" style="margin-top:8px">' + ic('warn') + '<div>' + err.map(esc).join('<br>') + '</div></div>'; return; }
  var lbl = AD_CFG.filter(function (r) { return r[0] === k; })[0];
  S.configVersions = S.configVersions || []; S.configVersions.push({ v: 'CFG-2027.' + (S.configVersions.length + 2), eff: eff, change: lbl[1] + ': ' + lbl[2]() + ' → ' + val, reason: reason, by: S.role, status: 'Pending approval', ts: adNow() });
  save(); audit('Configuration change proposed', lbl[1] + ' → ' + val + ' effective ' + eff); closeModal(); toast('Change submitted for approval'); rerender();
};
ACT.adCfgApprove = function (el) { var v = S.configVersions[+el.dataset.i]; if (v.by === S.role) { modal('Maker-checker control', '<div class="errbox">' + ic('lock') + '<div>You proposed this change. Another authorised user must approve it.</div></div>', '<button class="btn pri" data-act="closeModal">OK</button>'); return; }
  confirmBox('Approve configuration change', esc(v.change) + '<br>Effective ' + v.eff + '. It will apply from that date after a controlled recalculation.', 'Approve', function () { v.status = 'Scheduled'; v.approvedBy = S.role; save(); audit('Configuration change approved', v.change + ' (' + v.v + ')'); rerender(); }); };
ACT.adProgAct = function (el) {
  var p = adPrograms().filter(function (x) { return x.id === el.dataset.id; })[0], act = adPrograms().filter(function (x) { return x.status === 'Active'; })[0];
  if (act && act !== p) { modal('Activation blocked', '<div class="errbox">' + ic('lock') + '<div><b>Only one loyalty program can be active at a time.</b><br>“' + esc(act.name) + '” is active ' + act.start + ' → ' + act.end + '. “' + esc(p.name) + '” can be activated only after the current program ends' + (p.start <= act.end ? ' — and its period overlaps the active program' : '') + '.</div></div>', '<button class="btn pri" data-act="closeModal">OK</button>'); audit('Program activation blocked', p.name + ' (overlap with ' + act.name + ')'); }
};
ACT.adProgNew = function () { modal('New loyalty program', '<div class="fgrid"><label class="f full">Name<input class="inp" id="adPN" value="SADAFCO Loyalty Program 2028"></label><label class="f">Start<input class="inp" type="date" id="adPS" value="2028-01-01"></label><label class="f">End<input class="inp" type="date" id="adPE" value="2028-12-31"></label></div>', '<button class="btn" data-act="closeModal">Cancel</button><button class="btn pri" data-act="adProgSave">Create as draft</button>'); };
ACT.adProgSave = function () { var s = document.getElementById('adPS').value, e = document.getElementById('adPE').value; if (!s || !e || e < s) { toast('Enter a valid period'); return; }
  adPrograms().push({ id: 'LP' + Date.now().toString().slice(-5), name: document.getElementById('adPN').value, start: s, end: e, status: 'Draft' }); save(); audit('Program created (draft)', document.getElementById('adPN').value); closeModal(); rerender(); };

/* =====================================================================================
   5. Customer Assignment & master data
   ===================================================================================== */
function adAsgStatus(c) { if (!c.assigned) return 'Not assigned (no 2027 baseline)'; if (c.removed) return 'Removed from ' + c.removed; if (c.enrolled > '2027-01-01') return 'Enrolled from ' + c.enrolled; if (c.suspended) return 'Suspended'; return 'Assigned'; }
UI.route('assignment', {
  title: 'Customer Assignment',
  render: function () {
    var f = AD.asg, sc = regionScope();
    var rows = E.customers.filter(function (c) { var st = adAsgStatus(c); return (!sc || c.region === sc) && (!f.st || st.indexOf(f.st) === 0) && (!f.q || (c.n + ' ' + c.c + ' ' + (c.d || '') + ' ' + c.salesman).toLowerCase().indexOf(f.q.toLowerCase()) >= 0); });
    var pg = rows.slice((f.page - 1) * 50, f.page * 50);
    var cnt = {}; E.customers.forEach(function (c) { var s = adAsgStatus(c).split(' ')[0]; cnt[s] = (cnt[s] || 0) + 1; });
    return '<div class="page"><div class="ph"><h1>Customer Assignment &amp; Master Data</h1><span class="sub">' + fN(E.customers.length) + ' customer master records · effective-dated assignment ' + src('dem', 'Assignment = positive 2027 baseline; sales team & region are demo mappings') + '</span><span class="sp-auto"></span><button class="btn" data-act="adAsgExp">' + ic('dl') + ' Export</button></div>' +
      '<div class="split4" style="grid-template-columns:repeat(5,1fr)">' + adStat('Customer master', fN(E.customers.length), 'workbook records') + adStat('Assigned', fN(E.customers.filter(function (c) { return c.assigned; }).length), 'positive 2027 baseline') +
      adStat('Reward-eligible', fN(E.customers.filter(function (c) { return c.eligible; }).length), 'loyalty target > 0') + adStat('Not assigned', fN(cnt.Not || 0), 'no 2027 baseline') + adStat('Scheduled changes', fN(S.assignEvents.length), 'enrol / remove / transfer') + '</div>' +
      '<div class="tb"><input class="inp" style="width:280px" placeholder="Search name, code, depot, salesman…" value="' + esc(f.q) + '" data-chg="adAsgQ"><select class="inp" data-chg="adAsgSt"><option value="">All statuses</option>' + ['Assigned', 'Enrolled', 'Removed', 'Suspended', 'Not assigned'].map(function (s) { return '<option' + (f.st === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>' +
      '<div class="card"><div class="tscroll" style="max-height:560px"><table class="t"><tr><th>Code</th><th>Customer</th><th>Parent / group</th><th>Tier</th><th>Tier history</th><th>Region</th><th>Depot</th><th>Salesman</th><th>Supervisor</th><th>Assignment</th><th>Effective</th><th>Pending change</th><th></th></tr>' +
      pg.map(function (c) { var ev = S.assignEvents.filter(function (e) { return e.code === c.c; }).slice(-1)[0];
        return '<tr><td class="mut">' + c.c + '</td><td><a data-act="adAsgView" data-c="' + c.c + '">' + esc(c.n) + '</a></td><td class="sm">' + esc(c.parent) + '</td><td>' + tier(c.t) + '</td><td class="sm">' + c.tierHist.map(function (h) { return h.tier + ' from ' + h.from.slice(5); }).join(' → ') + '</td><td>' + esc(c.region) + '</td><td>' + esc(c.d) + '</td><td class="sm">' + esc(c.salesman) + '</td><td class="sm">' + esc(c.supervisor) + '</td>' +
          '<td>' + pill(c.assigned && !c.removed ? 'Approved' : c.removed ? 'Expired' : 'N/A') + ' <span class="sm">' + esc(adAsgStatus(c)) + '</span></td><td class="sm">' + (c.assigned ? c.enrolled + (c.removed ? ' → ' + c.removed : '') : '—') + '</td><td class="sm">' + (ev ? esc(ev.action + ' ' + (ev.value || '') + ' from ' + ev.eff) : '—') + '</td>' +
          '<td><button class="btn sm" data-act="adAsgAct" data-c="' + c.c + '">Change…</button></td></tr>'; }).join('') + '</table></div>' + adPager('asg', rows.length, 50, f) + '</div>' +
      '<div class="note" style="margin-top:8px">Sold-to, bill-to and ship-to accounts equal the customer code in this demo; sales across accounts are <b>not</b> consolidated unless an explicit aggregation rule is configured. Changes are effective-dated and historical months keep the assignment and tier that applied at the time.</div></div>';
  }
});
CHG.adAsgQ = function (el) { AD.asg.q = el.value; AD.asg.page = 1; rerender(); };
CHG.adAsgSt = function (el) { AD.asg.st = el.value; AD.asg.page = 1; rerender(); };
ACT.adAsgExp = function () { exportCSV('customer-assignment.csv', ['Code', 'Customer', 'Parent', 'Tier', 'Region (demo)', 'Depot', 'Salesman (demo)', 'Supervisor (demo)', 'Channel (demo)', 'Assignment', 'Enrolled', 'Removed', 'Reward eligible', '2027 baseline SAR', 'Loyalty target SAR'],
  E.customers.map(function (c) { return [c.c, c.n, c.parent, c.t, c.region, c.d, c.salesman, c.supervisor, c.channel, adAsgStatus(c), c.assigned ? c.enrolled : '', c.removed || '', c.eligible ? 'Yes' : 'No', Math.round(c.bl), Math.round(c.lt)]; })); };
ACT.adAsgView = function (el) {
  var c = E.byCode[el.dataset.c], ev = S.assignEvents.filter(function (e) { return e.code === c.c; });
  drawer(esc(c.n), '<div class="kv">' + [['Customer code / SAP id', c.c], ['Parent customer / group', c.parent], ['Sold-to · Bill-to · Ship-to', c.c + ' · ' + c.c + ' · ' + c.c], ['Region ' + src('dem'), c.region], ['Depot', c.d], ['Channel ' + src('dem'), c.channel], ['Salesman ' + src('dem'), c.salesman + ' (' + c.salesmanId + ')'], ['Supervisor ' + src('dem'), c.supervisor],
    ['Tier (2027)', c.t], ['Assignment', adAsgStatus(c)], ['Reward eligible', c.eligible ? 'Yes' : 'No'], ['2027 baseline', 'SAR ' + f0(c.bl)], ['Loyalty target', 'SAR ' + f0(c.lt)], ['Wallet', 'SAR ' + f0(c.w)]].map(function (r) { return '<span>' + r[0] + '</span><span>' + esc(r[1]) + '</span>'; }).join('') + '</div>' +
    '<h4 style="margin:12px 0 4px">Tier history (effective-dated)</h4><table class="t"><tr><th>From</th><th>Tier</th></tr>' + c.tierHist.map(function (h) { return '<tr><td>' + h.from + '</td><td>' + tier(h.tier) + '</td></tr>'; }).join('') + '</table>' +
    '<h4 style="margin:12px 0 4px">Assignment changes</h4>' + (ev.length ? '<table class="t"><tr><th>Action</th><th>Value</th><th>Effective</th><th>Reason</th><th>By</th></tr>' + ev.map(function (e) { return '<tr><td>' + esc(e.action) + '</td><td>' + esc(e.value || '') + '</td><td>' + e.eff + '</td><td class="sm">' + esc(e.reason) + '</td><td class="sm">' + esc(e.by) + '</td></tr>'; }).join('') + '</table>' : '<div class="mut sm">No changes recorded.</div>'),
    '<button class="btn" data-act="adAsgAct" data-c="' + c.c + '">Change…</button>' + (c.assigned ? '<button class="btn pri" data-act="openCust" data-c="' + c.c + '">Open scorecard</button>' : ''), 'narrow');
};
ACT.adAsgAct = function (el) {
  var c = E.byCode[el.dataset.c]; closeDrawer();
  modal('Change assignment — ' + esc(c.n), '<div class="fgrid"><label class="f">Action<select class="inp" id="adAA">' + ['Enrol in program', 'Remove from program', 'Temporarily suspend', 'Transfer depot', 'Reassign salesman', 'Change membership tier'].map(function (a) { return '<option>' + a + '</option>'; }).join('') + '</select></label>' +
    '<label class="f">New value (depot / salesman / tier)<input class="inp" id="adAV" placeholder="optional"></label><label class="f">Effective date<input class="inp" type="date" id="adAE" value="' + E.ymd(2027, Math.min(11, Math.max(0, E.curMonth() + 1)), 1) + '"></label><label class="f">Reason<input class="inp" id="adAR"></label></div>' +
    '<p class="xs mut">Recorded with an effective date; history is preserved. The prototype records the change without altering current demo calculations.</p><div id="adAErr"></div>',
    '<button class="btn" data-act="closeModal">Cancel</button><button class="btn pri" data-act="adAsgSave" data-c="' + c.c + '">Schedule change</button>');
};
ACT.adAsgSave = function (el) {
  var a = document.getElementById('adAA').value, v = document.getElementById('adAV').value.trim(), e = document.getElementById('adAE').value, r = document.getElementById('adAR').value.trim(), err = [];
  if (!e) err.push('Effective date is required.'); if (!r) err.push('Reason is required.'); if (/Transfer|Reassign|tier/.test(a) && !v) err.push('Enter the new value.');
  if (/tier/.test(a) && v && ['Platinum', 'Gold', 'Silver', 'Blue', 'Red'].indexOf(v) < 0) err.push('Tier must be Platinum, Gold, Silver, Blue or Red.');
  if (err.length) { document.getElementById('adAErr').innerHTML = '<div class="errbox">' + ic('warn') + '<div>' + err.join('<br>') + '</div></div>'; return; }
  S.assignEvents.push({ code: el.dataset.c, action: a, value: v, eff: e, reason: r, by: S.role, ts: adNow(), status: 'Scheduled' });
  save(); audit('Assignment change scheduled', a + (v ? ' → ' + v : '') + ' effective ' + e + ' · ' + r, el.dataset.c); closeModal(); toast('Change scheduled'); rerender();
};

/* =====================================================================================
   6. Monthly Target Management + import workflow
   ===================================================================================== */
var AD_STEPS = ['Upload', 'Map columns', 'Preview', 'Validate', 'Compare', 'Review', 'Approve', 'Publish'];
var AD_FIELDS = [['code', 'Customer code', /cust|code/i], ['month', 'Month (YYYY-MM)', /month|period/i], ['type', 'Target type', /type|measure/i], ['sku', 'SKU / SKU group', /sku|item|group/i], ['value', 'Target value', /value|target|amount|qty/i], ['uom', 'Unit (SAR / CS)', /uom|unit/i], ['tier', 'Membership tier', /tier/i]];
UI.route('targets', {
  title: 'Monthly Target Management',
  render: function () {
    var t = AD.tg;
    var tabs = '<div class="vtabs">' + [['view', 'Targets'], ['import', 'Excel / CSV import'], ['hist', 'Revision history (' + (S.targetRevisions || []).length + ')']].map(function (x) { return '<button class="' + (t.tab === x[0] ? 'on' : '') + '" data-act="adTgTab" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    var h = '<div class="page"><div class="ph"><h1>Monthly Target Management</h1><span class="sub">Customer × month × SKU targets · versioned revisions, never silent overwrites</span><span class="sp-auto"></span><button class="btn" data-act="adTpl">' + ic('dl') + ' Download template</button></div>' + tabs;
    if (t.tab === 'view') h += adTgView(); else if (t.tab === 'import') h += adImpView(); else h += adHistView();
    return h + '</div>';
  }
});
ACT.adTgTab = function (el) { AD.tg.tab = el.dataset.v; rerender(); };
function adTgView() {
  var t = AD.tg, sc = regionScope();
  var rows = E.customers.filter(function (c) { return c.assigned && (!sc || c.region === sc) && (!t.q || (c.n + ' ' + c.c).toLowerCase().indexOf(t.q.toLowerCase()) >= 0); });
  var pg = rows.slice((t.page - 1) * 50, t.page * 50);
  return '<div class="tb" style="margin-top:8px">' + adMonthSel('adTgM', t.m) + '<input class="inp" style="width:260px" placeholder="Search customer…" value="' + esc(t.q) + '" data-chg="adTgQ"><span class="sp-auto"></span><span class="legend">' + src('imp') + ' workbook ' + src('calc') + ' derived ' + src('ill') + ' Focused SKU (Q1 only)</span></div>' +
    '<div class="card"><div class="tscroll" style="max-height:560px"><table class="t"><tr><th>Code</th><th>Customer</th><th>Tier</th><th class="num">Loyalty target SAR</th><th class="num">Qualification target (÷6%)</th><th class="num">Workbook baseline</th><th class="num">Difference</th><th class="num">All SKU 20%</th><th class="num">Focused 80%</th><th class="num">Focused cases</th><th>Status</th><th class="num">Revisions</th></tr>' +
    pg.map(function (c) { var tg = E.targets(c, t.m, E.state.policy), fp = E.focusPlan(c, t.m), rv = (S.targetRevisions || []).filter(function (r) { return r.code === c.c && r.m === t.m; }).length;
      var d = tg.discrepancy, flag = d !== null && Math.abs(d) > 0.05;
      return '<tr class="click" data-act="openCust" data-c="' + c.c + '" data-m="' + t.m + '"><td class="mut">' + c.c + '</td><td class="cname">' + esc(c.n) + '</td><td>' + tier(c.t) + '</td><td class="num">' + (tg.missing ? '<span class="pc-r">Missing</span>' : sar(tg.lt)) + '</td><td class="num">' + sar(tg.derived) + '</td><td class="num">' + sar(tg.base) + '</td>' +
        '<td class="num">' + (d === null ? '—' : '<span class="' + (flag ? 'pc-a' : 'mut') + '" title="' + (flag ? 'Flagged: derived target differs from the workbook baseline by more than 5% — neither value is overwritten' : '') + '">' + (d > 0 ? '+' : '') + pc(d) + (flag ? ' ⚑' : '') + '</span>') + '</td><td class="num">' + (tg.allT ? sar(tg.allT) : '—') + '</td><td class="num">' + (tg.focT ? sar(tg.focT) : '—') + '</td>' +
        '<td class="num">' + (fp ? fN(E.sum(fp, function (l) { return l.targetCases; })) : (t.m > 2 ? '<span class="mut">not configured</span>' : '<span class="mut">—</span>')) + '</td><td>' + pill(tg.missing ? 'Target Missing' : tg.zero ? (c.eligible ? 'Zero Target' : 'No Sales Plan') : 'Published') + '</td><td class="num">' + (rv || '—') + '</td></tr>'; }).join('') +
    '</table></div>' + adPager('tg', rows.length, 50, t) + '</div>';
}
CHG.adTgM = function (el) { AD.tg.m = +el.value; rerender(); };
CHG.adTgQ = function (el) { AD.tg.q = el.value; AD.tg.page = 1; rerender(); };
function adHistView() {
  var rv = (S.targetRevisions || []).slice().reverse(), im = (S.imports || []).slice().reverse();
  return '<div class="split" style="margin-top:8px"><div class="card"><div class="hd">Target revisions</div><div class="tscroll"><table class="t"><tr><th>Customer</th><th>Month</th><th>Measure</th><th class="num">Original</th><th class="num">Revised</th><th>Effective</th><th>Changed by</th><th>Date</th><th>Reason</th><th>Approval</th></tr>' +
    (rv.length ? rv.map(function (r) { return '<tr><td>' + esc(r.code) + ' <span class="xs mut">' + esc((E.byCode[r.code] || {}).n || '') + '</span></td><td>' + E.MON[r.m] + '</td><td>' + esc(r.measure) + '</td><td class="num">' + f2(r.original) + '</td><td class="num b">' + f2(r.revised) + '</td><td>' + r.eff + '</td><td class="sm">' + esc(r.by) + '</td><td class="sm">' + r.ts + '</td><td class="sm">' + esc(r.reason) + '</td><td>' + pill(r.status) + '</td></tr>'; }).join('') : '<tr><td colspan="10"><div class="empty">No revisions yet — publish an import to create versioned revisions.</div></td></tr>') + '</table></div></div>' +
    '<div class="card"><div class="hd">Import log</div><div class="tscroll"><table class="t"><tr><th>Import</th><th>File</th><th class="num">Rows</th><th class="num">Errors</th><th class="num">Published</th><th>Maker</th><th>Approver</th><th>Date</th></tr>' +
    (im.length ? im.map(function (r) { return '<tr><td>' + r.id + '</td><td class="sm">' + esc(r.file) + '</td><td class="num">' + r.rows + '</td><td class="num">' + r.errors + '</td><td class="num">' + r.published + '</td><td class="sm">' + esc(r.maker) + '</td><td class="sm">' + esc(r.approver) + '</td><td class="sm">' + r.ts + '</td></tr>'; }).join('') : '<tr><td colspan="8"><div class="empty">No imports yet.</div></td></tr>') + '</table></div></div></div>';
}
ACT.adTpl = function () { exportCSV('target-import-template.csv', ['customer_code', 'month', 'type', 'sku', 'value', 'uom', 'tier'], [['43000382', '2027-04', 'LOYALTY_TARGET', '', '250000', 'SAR', 'Platinum'], ['43000382', '2027-04', 'FOCUSED_CASES', 'WHOLE MILK 24X125ML', '1600', 'CS', 'Platinum']]); };
function adCsvParse(text) {
  var rows = [], row = [], cur = '', q = false; text = text.replace(/^﻿/, '');
  for (var i = 0; i < text.length; i++) { var ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ',' || ch === ';') { row.push(cur); cur = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some(function (x) { return x.trim() !== ''; })) rows.push(row); row = []; } else cur += ch; }
  row.push(cur); if (row.some(function (x) { return x.trim() !== ''; })) rows.push(row); return rows;
}
function adSampleCsv() {
  var el = E.customers.filter(function (c) { return c.eligible; }).slice(0, 6), m = Math.min(11, Math.max(0, E.curMonth() + 1)), mm = '2027-' + String(m + 1).padStart(2, '0'), q1 = '2027-03';
  var L = [['customer_code', 'month', 'type', 'sku', 'value', 'uom', 'tier']];
  el.forEach(function (c, i) { L.push([c.c, mm, 'LOYALTY_TARGET', '', String(Math.round(c.lm[m] * (1.05 + i * 0.02))), 'SAR', c.t]); });
  L.push([el[0].c, q1, 'FOCUSED_CASES', 'WHOLE MILK 24X200ML', String(Math.round(el[0].fc ? el[0].fc[2][2] * 1.1 : 1500)), 'CS', el[0].t]);
  L.push([el[1].c, q1, 'FOCUSED_CASES', '1L WM (all 1L WM SKUs)', String(Math.round(el[1].fc ? el[1].fc[2][4] * 1.05 : 900)), 'CS', el[1].t]);
  L.push([el[0].c, mm, 'LOYALTY_TARGET', '', '199000', 'SAR', el[0].t]);                  // duplicate customer-month
  L.push(['99999999', mm, 'LOYALTY_TARGET', '', '50000', 'SAR', 'Blue']);                     // unknown customer
  L.push([el[2].c, mm, 'LOYALTY_TARGET', '', '-12000', 'SAR', el[2].t]);                      // negative (also duplicate of row 3)
  L.push([el[3].c, '2027-13', 'LOYALTY_TARGET', '', '40000', 'SAR', el[3].t]);                // invalid month
  L.push([el[4].c, q1, 'FOCUSED_CASES', 'MANGO LASSI 6X1L', '300', 'CS', el[4].t]);           // unknown SKU
  L.push([el[1].c, q1, 'FOCUSED_CASES', '1011BB', '200', 'CS', el[1].t]);                     // overlaps 1L WM group
  L.push([el[5].c, q1, 'FOCUSED_CASES', 'STRAW MILK 24X125ML', '450', 'KG', el[5].t]);       // invalid UoM
  L.push([el[5].c, mm, 'LOYALTY_TARGET', '', '61000', 'SAR', 'Diamond']);                     // invalid tier
  return L.map(function (r) { return r.join(','); }).join('\n');
}
function adImpLoad(name, text) {
  var rows = adCsvParse(text); if (rows.length < 2) { toast('File has no data rows'); return; }
  var head = rows[0].map(function (h) { return h.trim(); }), map = {};
  AD_FIELDS.forEach(function (f) { var i = head.findIndex(function (h) { return f[2].test(h) && !Object.keys(map).some(function (k) { return map[k] === head.indexOf(h); }); }); if (f[0] === 'value') i = head.findIndex(function (h) { return /^value$|target_value|^value/i.test(h); }); if (i < 0) i = head.findIndex(function (h) { return f[2].test(h); }); map[f[0]] = i; });
  if (head.indexOf('customer_code') >= 0) map.code = head.indexOf('customer_code'); if (head.indexOf('type') >= 0) map.type = head.indexOf('type');
  AD.imp = { step: 1, file: name, head: head, raw: rows.slice(1), map: map, reason: '', eff: '', approved: false };
  audit('Target import uploaded', name + ' (' + (rows.length - 1) + ' rows)'); rerender();
}
function adImpParse() {
  var I = AD.imp, mp = I.map;
  I.rows = I.raw.map(function (r, i) { function g(k) { return mp[k] >= 0 ? (r[mp[k]] || '').trim() : ''; } return { n: i + 2, code: g('code'), month: g('month'), type: g('type').toUpperCase(), sku: g('sku'), value: g('value'), uom: g('uom').toUpperCase(), tier: g('tier'), err: [], warn: [] }; });
}
function adImpValidate() {
  var I = AD.imp, seenM = {}, seenS = {}, skuNames = {}, codeLine = {};
  Object.keys(E.FOCUS_LINES).forEach(function (n) { skuNames[n.toUpperCase()] = n; }); Object.keys(E.SKU).forEach(function (k) { codeLine[k.toUpperCase()] = E.SKU[k]; });
  I.rows.forEach(function (r) {
    var c = E.byCode[r.code];
    if (!r.code) r.err.push('Customer code missing'); else if (!c) r.err.push('Missing customer mapping: ' + r.code + ' not in customer master');
    var mm = /^2027-(\d{2})$/.exec(r.month); r.m = mm ? +mm[1] - 1 : -1; if (!mm || r.m < 0 || r.m > 11) r.err.push('Invalid month “' + r.month + '” (expected 2027-01 … 2027-12)');
    else if (E.closure(r.m) === 'Closed') r.err.push(E.MON[r.m] + ' is closed — targets of a closed month cannot be revised');
    else if (E.period(r.m) !== 'future') r.warn.push('Revises a month already started (' + E.MON[r.m] + ') — requires controlled recalculation');
    var v = +r.value; if (r.value === '' || isNaN(v)) r.err.push('Target value is not a number'); else if (v < 0) r.err.push('Negative target'); else if (v === 0) r.warn.push('Zero target — distinct from a missing target; does not auto-qualify');
    if (r.tier && ['PLATINUM', 'GOLD', 'SILVER', 'BLUE', 'RED'].indexOf(r.tier.toUpperCase()) < 0) r.err.push('Invalid membership tier “' + r.tier + '”');
    else if (c && r.tier && r.tier.toUpperCase() !== c.t.toUpperCase()) r.warn.push('Tier differs from master (' + c.t + ') — tier change needs an effective-dated assignment change');
    if (r.type === 'LOYALTY_TARGET') {
      if (r.uom && r.uom !== 'SAR') r.err.push('Invalid unit of measure “' + r.uom + '” for a SAR target');
      var k = r.code + '|' + r.month; if (seenM[k]) r.err.push('Duplicate customer-month record (also row ' + seenM[k] + ')'); else seenM[k] = r.n;
      if (c && r.m >= 0 && v > 0) { var base = c.bm[r.m]; if (base > 0 && Math.abs(v / 0.06 - base) / base > 0.25) r.warn.push('Inconsistent derivation: ' + f0(v) + ' ÷ 6% = ' + f0(v / 0.06) + ' vs workbook baseline ' + f0(base)); }
      if (r.m >= 0 && r.m <= 2 && !I.rows.some(function (x) { return x.code === r.code && x.month === r.month && x.type === 'FOCUSED_CASES'; }) && !(c && E.focusPlan(c, r.m))) r.warn.push('Missing Focused SKU targets for this customer-month');
    } else if (r.type === 'FOCUSED_CASES') {
      if (r.uom && r.uom !== 'CS') r.err.push('Invalid unit of measure “' + r.uom + '” (Focused SKU targets are in cases, CS)');
      var line = skuNames[r.sku.toUpperCase()], item = codeLine[r.sku.toUpperCase()];
      if (!line && !item) r.err.push('Missing SKU code / group mapping: “' + r.sku + '” not in SKU master');
      else if (!line && item && item.group) { r.err.push('Overlapping SKU group assignment: item ' + r.sku + ' is already in group “' + item.group + '” — would double-count'); }
      else if (!line && item && !item.line) r.err.push('Item ' + r.sku + ' is not a Focused SKU');
      var ks = r.code + '|' + r.month + '|' + (line || r.sku).toUpperCase(); if (seenS[ks]) r.err.push('Duplicate customer-month-SKU target (also row ' + seenS[ks] + ')'); else seenS[ks] = r.n;
      if (line && r.m >= 0 && r.m <= 2 && E.WB.plans[r.m].indexOf(line) < 0) r.warn.push('“' + line + '” is not in the ' + E.MON[r.m] + ' Focused SKU plan — adds a new SKU to the plan');
      if (c && line && r.m >= 0 && !isNaN(v)) { var lt = c.lm[r.m]; var sarV = v * E.FOCUS_LINES[line].ppc; if (lt > 0 && sarV > lt * 0.8 * 1.1) r.warn.push('Allocation mismatch: SAR ' + f0(sarV) + ' exceeds the 80% Focused allocation (' + f0(lt * 0.8) + ')'); }
      if (!r.month || !I.rows.some(function (x) { return x.code === r.code && x.month === r.month && x.type === 'LOYALTY_TARGET'; }) && c && r.m >= 0 && !(c.lm[r.m] > 0)) r.warn.push('Missing monthly target for this customer-month');
    } else r.err.push('Unknown target type “' + r.type + '” (LOYALTY_TARGET or FOCUSED_CASES)');
    // compare with existing
    if (c && r.m >= 0) {
      if (r.type === 'LOYALTY_TARGET') r.old = E.targets(c, r.m, E.state.policy).lt;
      else { var fp = E.focusPlan(c, r.m), nm = line || r.sku; var l = fp && fp.filter(function (x) { return x.name === nm; })[0]; r.old = l ? l.targetCases : null; }
    }
  });
  I.validated = true;
}
function adImpView() {
  var I = AD.imp;
  var steps = '<div class="steps" style="margin-top:10px">' + AD_STEPS.map(function (s, i) { var st = I ? I.step : 0; return '<div class="' + (i === st ? 'on' : i < st ? 'done' : '') + '">' + (i + 1) + '. ' + s + '</div>'; }).join('') + '</div>';
  if (!I) return steps + '<div class="card"><div class="bd"><div class="col" style="align-items:flex-start"><b>Upload a target file</b><span class="sm mut">CSV (save the Excel sheet as CSV). Columns: customer_code, month (YYYY-MM), type (LOYALTY_TARGET / FOCUSED_CASES), sku, value, uom (SAR / CS), tier.</span>' +
    '<input type="file" accept=".csv,text/csv" data-chg="adImpFile"><div class="row"><button class="btn" data-act="adImpSample">Load sample file (with deliberate errors)</button><button class="btn" data-act="adTpl">' + ic('dl') + ' Download template</button></div>' +
    '<div class="note">Validation covers: duplicate customer codes / customer-month / customer-month-SKU, missing customer and SKU mappings, missing SKU group mappings, invalid tiers, missing monthly or Focused SKU targets, negative targets, invalid dates, allocation mismatches, inconsistent monthly target derivation, overlapping SKU group assignments and invalid units of measure. Existing targets are never overwritten silently: every change is compared, reviewed, approved and published as a versioned revision.</div></div></div></div>';
  var body = '', foot = '';
  var errs = I.rows ? I.rows.filter(function (r) { return r.err.length; }).length : 0, warns = I.rows ? I.rows.filter(function (r) { return !r.err.length && r.warn.length; }).length : 0;
  var good = I.rows ? I.rows.filter(function (r) { return !r.err.length; }) : [];
  if (I.step === 1) {
    body = '<p class="sm">File <b>' + esc(I.file) + '</b> · ' + I.raw.length + ' data rows. Map each required field to a file column:</p><table class="t" style="max-width:560px">' + AD_FIELDS.map(function (f) { return '<tr><td>' + f[1] + '</td><td><select class="inp" data-chg="adImpMap" data-k="' + f[0] + '"><option value="-1">— not mapped —</option>' + I.head.map(function (h, i) { return '<option value="' + i + '"' + (I.map[f[0]] === i ? ' selected' : '') + '>' + esc(h) + '</option>'; }).join('') + '</select></td></tr>'; }).join('') + '</table>';
    foot = '<button class="btn pri" data-act="adImpNext" ' + (I.map.code >= 0 && I.map.month >= 0 && I.map.value >= 0 ? '' : 'disabled') + '>Preview →</button>';
  } else if (I.step === 2) {
    body = '<div class="tscroll"><table class="t"><tr><th>Row</th><th>Customer</th><th>Month</th><th>Type</th><th>SKU</th><th class="num">Value</th><th>UoM</th><th>Tier</th></tr>' + I.rows.map(function (r) { return '<tr><td>' + r.n + '</td><td>' + esc(r.code) + '</td><td>' + esc(r.month) + '</td><td>' + esc(r.type) + '</td><td>' + esc(r.sku) + '</td><td class="num">' + esc(r.value) + '</td><td>' + esc(r.uom) + '</td><td>' + esc(r.tier) + '</td></tr>'; }).join('') + '</table></div>';
    foot = '<button class="btn pri" data-act="adImpNext">Validate →</button>';
  } else if (I.step === 3) {
    body = '<div class="row" style="margin-bottom:8px">' + (errs ? '<span class="pill p-r">' + errs + ' rows with errors</span>' : '<span class="pill p-g">No errors</span>') + ' <span class="pill p-a">' + warns + ' rows with warnings only</span> <span class="pill p-g">' + good.length + ' valid rows</span></div>' +
      '<div class="tscroll"><table class="t"><tr><th>Row</th><th>Customer</th><th>Month</th><th>Type / SKU</th><th class="num">Value</th><th>Result</th></tr>' + I.rows.map(function (r) { return '<tr><td>' + r.n + '</td><td>' + esc(r.code) + ' <span class="xs mut">' + esc((E.byCode[r.code] || {}).n || '') + '</span></td><td>' + esc(r.month) + '</td><td class="sm">' + esc(r.type) + (r.sku ? ' · ' + esc(r.sku) : '') + '</td><td class="num">' + esc(r.value) + ' ' + esc(r.uom) + '</td><td style="white-space:normal">' +
      r.err.map(function (e) { return '<div class="pc-r sm">✕ ' + esc(e) + '</div>'; }).join('') + r.warn.map(function (e) { return '<div class="pc-a sm">▲ ' + esc(e) + '</div>'; }).join('') + (!r.err.length && !r.warn.length ? '<span class="pc-g sm">✓ valid</span>' : '') + '</td></tr>'; }).join('') + '</table></div>' +
      '<p class="xs mut">Rows with errors are rejected and never imported. Fix the file and upload again, or continue with the valid rows.</p>';
    foot = '<button class="btn" data-act="adImpErrExp">' + ic('dl') + ' Download error report</button><button class="btn pri" data-act="adImpNext" ' + (good.length ? '' : 'disabled') + '>Compare ' + good.length + ' valid rows →</button>';
  } else if (I.step === 4) {
    body = '<div class="tscroll"><table class="t"><tr><th>Customer</th><th>Month</th><th>Measure</th><th class="num">Existing</th><th class="num">New</th><th class="num">Change</th><th>Effect</th></tr>' + good.map(function (r) { var nv = +r.value, ch = r.old ? (nv - r.old) / r.old : null; return '<tr><td>' + esc((E.byCode[r.code] || {}).n || r.code) + '</td><td>' + E.MON[r.m] + '</td><td>' + (r.type === 'LOYALTY_TARGET' ? 'Loyalty target SAR' : esc(r.sku) + ' cases') + '</td><td class="num">' + (r.old === null || r.old === undefined ? '<span class="mut">none</span>' : f2(r.old)) + '</td><td class="num b">' + f2(nv) + '</td><td class="num">' + (ch === null ? '<span class="pill p-b">new</span>' : '<span class="' + (Math.abs(ch) > 0.1 ? 'pc-a' : '') + '">' + (ch > 0 ? '+' : '') + pc(ch) + '</span>') + '</td><td class="sm">' + (r.old === null || r.old === undefined ? 'Adds a target' : 'Revision — original kept in history') + '</td></tr>'; }).join('') + '</table></div>';
    foot = '<button class="btn pri" data-act="adImpNext">Review →</button>';
  } else if (I.step === 5) {
    body = '<div class="fgrid" style="max-width:640px"><label class="f">Effective date<input class="inp" type="date" id="adIE" value="' + (I.eff || E.ymd(2027, Math.min(11, Math.max(0, E.curMonth() + 1)), 1)) + '"></label><label class="f">Change reason<input class="inp" id="adIR" value="' + esc(I.reason) + '" placeholder="e.g. Q2 target revision agreed with Sales"></label></div>' +
      '<div class="note" style="margin-top:8px">' + good.length + ' revisions (' + good.filter(function (r) { return r.type === 'LOYALTY_TARGET'; }).length + ' monthly targets, ' + good.filter(function (r) { return r.type !== 'LOYALTY_TARGET'; }).length + ' Focused SKU targets) will be submitted for approval by ' + esc(S.role) + '. Approval must be by a different user (maker-checker).</div><div id="adIErr"></div>';
    foot = '<button class="btn pri" data-act="adImpSubmit">Submit for approval →</button>';
  } else if (I.step === 6) {
    var same = I.maker === S.role;
    body = '<div class="kv" style="max-width:520px"><span>File</span><span>' + esc(I.file) + '</span><span>Valid revisions</span><span>' + good.length + '</span><span>Rejected rows</span><span>' + errs + '</span><span>Effective date</span><span>' + I.eff + '</span><span>Reason</span><span>' + esc(I.reason) + '</span><span>Maker</span><span>' + esc(I.maker) + '</span></div>' +
      (same ? '<div class="warnbox" style="margin-top:8px">' + ic('lock') + '<div>Waiting for a checker. Switch role (user menu) to a different user — e.g. Finance Manager — to approve.</div></div>' : '');
    foot = '<button class="btn warn" data-act="adImpReject" ' + (same ? 'disabled' : '') + '>Reject</button><button class="btn pri" data-act="adImpApprove" ' + (same ? 'disabled' : '') + '>Approve</button>';
  } else if (I.step === 7) {
    body = I.published ? '<div class="okbox">' + ic('check') + '<div><b>Published ' + I.published + ' target revisions</b> effective ' + I.eff + ' (import ' + I.id + '). Originals are kept in the revision history. In production the revised targets drive calculations from the effective date after a controlled recalculation; the prototype records the revisions without changing the demo dataset.</div></div>' :
      '<div class="kv" style="max-width:520px"><span>Approved by</span><span>' + esc(I.approver) + '</span><span>Revisions to publish</span><span>' + good.length + '</span><span>Effective</span><span>' + I.eff + '</span></div>';
    foot = I.published ? '<button class="btn" data-act="adImpReset">New import</button><button class="btn pri" data-act="adTgTab" data-v="hist">View revision history</button>' : '<button class="btn pri" data-act="adImpPublish">Publish targets</button>';
  }
  return steps + '<div class="card"><div class="hd">' + AD_STEPS[I.step] + ' <span class="lt">' + esc(I.file) + '</span><span class="sp-auto"></span>' + (I.step > 1 && I.step < 6 ? '<button class="btn sm" data-act="adImpBack">← Back</button>' : '') + '<button class="btn sm ghost" data-act="adImpReset">Cancel import</button></div><div class="bd">' + body + '</div><div class="df row" style="justify-content:flex-end;padding:8px 10px;border-top:1px solid var(--line2)">' + foot + '</div></div>';
}
CHG.adImpFile = function (el) { var f = el.files && el.files[0]; if (!f) return; var rd = new FileReader(); rd.onload = function () { adImpLoad(f.name, String(rd.result)); }; rd.onerror = function () { toast('Could not read the file'); }; rd.readAsText(f); };
ACT.adImpSample = function () { adImpLoad('sample-target-revision.csv', adSampleCsv()); };
CHG.adImpMap = function (el) { AD.imp.map[el.dataset.k] = +el.value; rerender(); };
ACT.adImpNext = function () { var I = AD.imp; if (I.step === 1) adImpParse(); if (I.step === 2) adImpValidate(); I.step++; rerender(); };
ACT.adImpBack = function () { AD.imp.step--; rerender(); };
ACT.adImpReset = function () { AD.imp = null; rerender(); };
ACT.adImpErrExp = function () { var I = AD.imp; exportCSV('import-validation-report.csv', ['Row', 'Customer', 'Month', 'Type', 'SKU', 'Value', 'UoM', 'Errors', 'Warnings'], I.rows.map(function (r) { return [r.n, r.code, r.month, r.type, r.sku, r.value, r.uom, r.err.join(' | '), r.warn.join(' | ')]; })); };
ACT.adImpSubmit = function () {
  var I = AD.imp, e = document.getElementById('adIE').value, r = document.getElementById('adIR').value.trim();
  if (!e || !r) { document.getElementById('adIErr').innerHTML = '<div class="errbox" style="margin-top:8px">' + ic('warn') + '<div>Effective date and reason are required.</div></div>'; return; }
  I.eff = e; I.reason = r; I.maker = S.role; I.step = 6; audit('Target import submitted', I.file + ' · effective ' + e + ' · ' + r); rerender();
};
ACT.adImpApprove = function () { var I = AD.imp; confirmBox('Approve target import', 'Approve ' + I.rows.filter(function (r) { return !r.err.length; }).length + ' target revisions effective ' + I.eff + '?', 'Approve', function () { I.approver = S.role; I.step = 7; audit('Target import approved', I.file + ' · maker ' + I.maker + ' · checker ' + S.role); rerender(); }); };
ACT.adImpReject = function () { var I = AD.imp; confirmBox('Reject target import', 'Reject the import? Nothing will be published.', 'Reject', function () { audit('Target import rejected', I.file); AD.imp = null; toast('Import rejected'); rerender(); }, true); };
ACT.adImpPublish = function () {
  var I = AD.imp, good = I.rows.filter(function (r) { return !r.err.length; }), id = 'IMP-' + String((S.imports || []).length + 1).padStart(4, '0'), ts = adNow();
  S.targetRevisions = S.targetRevisions || []; S.imports = S.imports || [];
  good.forEach(function (r) { S.targetRevisions.push({ code: r.code, m: r.m, measure: r.type === 'LOYALTY_TARGET' ? 'Loyalty target SAR' : r.sku + ' (cases)', original: r.old === undefined ? null : r.old, revised: +r.value, eff: I.eff, by: I.maker, approver: I.approver, ts: ts, reason: I.reason, status: 'Approved', importId: id }); });
  S.imports.push({ id: id, file: I.file, rows: I.rows.length, errors: I.rows.length - good.length, published: good.length, maker: I.maker, approver: I.approver, ts: ts });
  I.published = good.length; I.id = id; save(); audit('Targets published', id + ' · ' + good.length + ' revisions effective ' + I.eff); rerender();
};

/* =====================================================================================
   7. Focused SKU Configuration
   ===================================================================================== */
UI.route('focusconfig', {
  title: 'Focused SKU Configuration',
  render: function () {
    var m = AD.fc, plan = m <= 2 ? E.WB.plans[m] : null;
    var h = '<div class="page"><div class="ph"><h1>Focused SKU Configuration</h1><span class="sub">Customer × month × SKU / SKU group case targets ' + src('ill', 'Workbook marks the Focused SKU sheets as “Dummy illustration only”') + '</span></div>' +
      '<div class="tb">' + E.MON.map(function (x, i) { return '<button class="btn sm ' + (i === m ? 'on' : '') + '" data-act="adFcM" data-m="' + i + '">' + x + (i > 2 ? ' <span class="xs mut">n/c</span>' : '') + '</button>'; }).join('') + '</div>';
    if (!plan) h += '<div class="warnbox">' + ic('warn') + '<div><b>' + E.MONL[m] + ' 2027 — Focused SKU plan not configured.</b> The workbook provides illustrative Focused SKU plans for January–March only. They are <b>not extrapolated</b> to later months; the Focused SKU component shows “Plan Pending” until a plan is imported via Monthly Target Management.</div></div>';
    else {
      var tot = 0, lines = plan.map(function (n, i) { var fl = E.FOCUS_LINES[n], cust = 0, cases = 0, sarT = 0;
        E.customers.forEach(function (c) { if (c.fc && c.fc[m][i] > 0) { cust++; cases += c.fc[m][i]; sarT += c.fsar ? c.fsar[m][i] : c.fc[m][i] * fl.ppc; } }); tot += sarT;
        var sk = E.WB.skus.filter(function (s) { return s.name === n; })[0] || {};
        return { n: n, fl: fl, cust: cust, cases: cases, sarT: sarT, cut: sk.share_cut || 0 }; });
      h += '<div class="card"><div class="hd">' + E.MONL[m] + ' 2027 Focused SKU plan <span class="lt">' + plan.length + ' lines</span></div><div class="bd" style="padding:0"><table class="t"><tr><th>Focused SKU / group</th><th>Item code(s)</th><th>Type</th><th class="num">SAR per case (Q1 2026 avg) ' + src('imp') + '</th><th class="num">Split % of Focused target</th><th class="num">Share cut</th><th class="num">Customers with target</th><th class="num">Total target cases</th><th class="num">Total target SAR</th></tr>' +
        lines.map(function (l) { return '<tr><td class="b">' + esc(l.n) + '</td><td class="sm">' + l.fl.codes.join(', ') + '</td><td>' + (l.fl.group ? '<span class="pill p-b">SKU group (' + l.fl.codes.length + ')</span>' : 'Single SKU') + '</td><td class="num">' + f2(l.fl.ppc) + '</td><td class="num">' + pc(tot ? l.sarT / tot : null) + '</td><td class="num">' + (l.cut ? pc(l.cut, 0) : '—') + '</td><td class="num">' + fN(l.cust) + '</td><td class="num">' + fN(l.cases) + '</td><td class="num">' + f0(l.sarT) + '</td></tr>'; }).join('') +
        '<tr class="tot"><td>Total</td><td></td><td></td><td></td><td class="num">100%</td><td></td><td></td><td class="num">' + fN(E.sum(lines, function (l) { return l.cases; })) + '</td><td class="num">' + f0(tot) + '</td></tr></table></div></div>' +
        '<div class="note" style="margin-top:6px">Split % = SKU share of the month’s 2026 actual sales (KSA Retail, Sheet2) after share cuts; the freed share is redistributed pro-rata to the month’s other SKUs. Cases = SAR target ÷ SAR per case. Customer-specific targets are visible on each scorecard.</div>';
    }
    // groups + overlap validation
    var groups = Object.keys(E.FOCUS_LINES).filter(function (n) { return E.FOCUS_LINES[n].group; }), overlaps = adOverlaps(E.FOCUS_LINES);
    h += '<div class="split" style="margin-top:10px"><div class="card"><div class="hd">SKU group definitions</div><div class="bd" style="padding:0"><table class="t"><tr><th>Group</th><th>Member item codes</th><th>Members</th></tr>' +
      groups.map(function (g) { return '<tr><td class="b">' + esc(g) + '</td><td class="sm" style="white-space:normal">' + E.FOCUS_LINES[g].codes.map(function (c) { return c + ' <span class="mut">' + esc(E.SKU[c].name) + '</span>'; }).join('<br>') + '</td><td class="num">' + E.FOCUS_LINES[g].codes.length + '</td></tr>'; }).join('') + '</table></div></div>' +
      '<div class="card"><div class="hd">Mapping validation</div><div class="bd">' + (overlaps.length ? '<div class="errbox">' + ic('warn') + '<div>' + overlaps.map(esc).join('<br>') + '</div></div>' : '<div class="okbox">' + ic('check') + '<div><b>No overlapping mappings.</b> Each item code maps to exactly one Focused SKU line per month, so group totals and individual SKU totals are never double-counted.</div></div>') +
      '<div class="row" style="margin-top:8px"><button class="btn" data-act="adFcTest">Test: add 1011BB to a second group</button></div><p class="xs mut">Runs the same validation on a hypothetical configuration to demonstrate the overlap check. Nothing is saved.</p></div></div></div></div>';
    return h;
  }
});
function adOverlaps(lines) { var seen = {}, out = []; Object.keys(lines).forEach(function (n) { lines[n].codes.forEach(function (c) { if (seen[c] && seen[c] !== n) out.push('Item ' + c + ' is mapped to both “' + seen[c] + '” and “' + n + '”'); else seen[c] = n; }); }); return out; }
ACT.adFcM = function (el) { AD.fc = +el.dataset.m; rerender(); };
ACT.adFcTest = function () {
  var test = {}; Object.keys(E.FOCUS_LINES).forEach(function (n) { test[n] = { codes: E.FOCUS_LINES[n].codes.slice() }; }); test['WHOLE MILK 1L PROMO GROUP (test)'] = { codes: ['1021P', '1011BB'] };
  var o = adOverlaps(test);
  modal('Overlap validation — test configuration', '<div class="errbox">' + ic('warn') + '<div><b>' + o.length + ' overlapping mapping(s) — configuration rejected.</b><br>' + o.map(esc).join('<br>') + '</div></div><p class="sm">A SKU counted in two groups would inflate Focused SKU achievement. The configuration cannot be published until every item belongs to one line.</p>', '<button class="btn pri" data-act="closeModal">OK</button>');
};

/* =====================================================================================
   8. Data Synchronization & data quality
   ===================================================================================== */
function adSyncData() {
  var key = E.state.scen.id + JSON.stringify(E.state.policy) + JSON.stringify(E.state.closures);
  if (AD.sy && AD.sy.key === key) return AD.sy;
  var rep = E.repDate(), d = { key: key, received: 0, processed: 0, rejected: 0, pending: 0, invoices: 0, checks: {}, depots: {} };
  function chk(id, R, msg) { (d.checks[id] = d.checks[id] || []).push({ code: R.c.c, n: R.c.n, m: R.m, msg: msg }); }
  adMonthsTo().forEach(function (m) {
    E.calcAll(m).forEach(function (R) {
      var dp = d.depots[R.c.d] = d.depots[R.c.d] || { depot: R.c.d, region: R.c.region, cust: 0, inv: 0, lines: 0, pending: 0 };
      if (m === E.curMonth()) dp.cust++;
      R.invoices.forEach(function (x) { d.invoices++; dp.inv++; d.received += x.iv.lines.length; dp.lines += x.iv.lines.length; if (x.iv.type === 'CRN') chk('crn', R, x.iv.no + ' ' + (x.iv.reason || '')); if (x.iv.late && x.iv.post <= rep) chk('late', R, x.iv.no + ' dated ' + x.iv.date + ', posted ' + x.iv.post); });
      R.lines.forEach(function (lr) { if (lr.status !== 'Excluded') d.processed++; if (lr.l.net < 0) chk('ret', R, lr.iv.no + ' ' + lr.l.name + ' ' + lr.l.cases + ' CS'); });
      R.excluded.forEach(function (x) { d.rejected++; var id = /^Duplicate/.test(x.reason) ? 'dup' : /not mapped/.test(x.reason) ? 'sku' : /Free goods/.test(x.reason) ? 'foc' : /closure/.test(x.reason) ? 'late2' : 'oth'; chk(id, R, x.iv.no + ' · ' + x.l.name + ' — ' + x.reason); });
      R.exceptions.forEach(function (e) { if (e.k === 'target') chk('tgt', R, e.msg); if (e.k === 'focus') chk('ftgt', R, e.msg); if (e.k === 'reversal') chk('rev', R, e.msg); if (e.k === 'sync') chk('sync', R, e.msg); });
      if (R.dataPending) { var n = E.invoices(R.c, m).filter(function (iv) { return iv.post <= rep && iv.post > E.ymd(E.state.scen.date[0], E.state.scen.date[1], E.state.scen.date[2] - 3); }).length; d.pending += n; dp.pending += n; }
    });
  });
  AD.sy = d; return d;
}
var AD_CHECKS = [['dup', 'Duplicate invoices / invoice lines', 'Same SAP document number received twice — ignored by idempotent load'], ['cnc', 'Cancelled invoices', 'Cancelled documents reverse the original'], ['crn', 'Credit notes', 'Negative documents reduce net sales in the posting month'],
  ['ret', 'Sales returns (lines)', 'Negative quantities preserved, never zeroed'], ['late', 'Late-posted transactions', 'Invoice dated in one month, posted in the next'], ['late2', 'Late postings after month closure', 'Excluded from the closed month; flagged for controlled adjustment'],
  ['cust', 'Missing customer mappings', 'Sold-to not in customer master'], ['sku', 'Missing SKU mappings', 'Item code not in SKU master — line excluded, not discarded'], ['uom', 'Invalid unit-of-measure conversions', 'Effective-dated UoM conversion missing'],
  ['foc', 'Free goods / promotional quantities', 'Excluded from value and cases per policy'], ['tgt', 'Missing monthly targets', 'Assigned customer without a target'], ['ftgt', 'Missing Focused SKU targets', 'Q1 month without a Focused SKU plan'],
  ['ovl', 'Overlapping SKU group assignments', 'Item mapped to two Focused lines'], ['rev', 'Incorrect reward allocation / qualification reversal', 'Returns reversed a qualification'], ['sync', 'Incomplete synchronisation', 'Depot feed missing — actuals provisional']];
UI.route('sync', {
  title: 'Data Synchronization',
  render: function () {
    var ls = lastSync(), d = adSyncData(), cm = E.curMonth(), pend = E.state.scen.pendingDepots;
    var cutoffPend = cm >= 0 && pend.length ? new Date(Date.UTC(E.state.scen.date[0], E.state.scen.date[1], E.state.scen.date[2] - 3)).toISOString().slice(0, 10) : null;
    var exc = E.sum(AD_CHECKS, function (c) { return c[0] === 'crn' || c[0] === 'ret' ? 0 : (d.checks[c[0]] || []).length; });
    var h = '<div class="page"><div class="ph"><h1>Data Synchronization &amp; Data Quality</h1><span class="sub">SAP → loyalty engine · ' + src('sim', 'Simulated feed') + '</span><span class="sp-auto"></span><button class="btn pri" data-act="adSyncRun">' + ic('sync') + ' Run sync now</button></div>' +
      (cm < 0 ? '<div class="infobox" style="margin-bottom:8px">' + ic('cal') + '<div>The program starts on 2027-01-01 — no sales transactions are expected yet at this reporting date.</div></div>' : '') +
      '<div class="split4" style="grid-template-columns:repeat(6,1fr)">' + adStat('Last successful sync', ls.text, pend.length ? 'all depots except ' + pend.join(', ') : 'all depots') + adStat('Last attempted', ls.text, 'nightly 02:15') +
      adStat('Status', pend.length ? '<span class="pc-a">Partial</span>' : '<span class="pc-g">Success</span>', pend.length ? 'depot ' + pend.join(', ') + ' not received since ' + cutoffPend : 'complete') +
      adStat('Records received', fN(d.received), fN(d.invoices) + ' documents') + adStat('Processed / rejected', fN(d.processed) + ' / ' + fN(d.rejected), 'rejected = excluded with reason') + adStat('Pending records', fN(d.pending), 'awaiting depot feed') + '</div>' +
      '<div class="split4" style="grid-template-columns:repeat(6,1fr);margin-top:8px">' + adStat('Exception count', fN(exc), 'see checks below') + adStat('Data coverage', cm < 0 ? '—' : '2027-01-01 → ' + (cutoffPend ? E.repDate() + '*' : E.repDate()), cutoffPend ? '* ' + pend.join(', ') + ' only to ' + cutoffPend : 'all depots') + '</div>' +
      '<div class="sgrid2" style="margin-top:10px"><div class="card"><div class="hd">Validation checks <span class="lt">months to date</span></div><div class="bd" style="padding:0"><table class="t"><tr><th>Check</th><th>Rule</th><th class="num">Records</th><th class="num">Customers</th><th>Result</th></tr>' +
      AD_CHECKS.map(function (c) { var a = d.checks[c[0]] || [], cu = E.uniq(a.map(function (x) { return x.code; })).length, info = c[0] === 'crn' || c[0] === 'ret' || c[0] === 'late' || c[0] === 'foc';
        return '<tr class="' + (a.length ? 'click' : '') + '"' + (a.length ? ' data-act="adSyncDet" data-k="' + c[0] + '"' : '') + '><td class="b">' + c[1] + '</td><td class="sm" style="white-space:normal">' + c[2] + '</td><td class="num">' + fN(a.length) + '</td><td class="num">' + fN(cu) + '</td><td>' + (!a.length ? '<span class="pill p-g">✓ None</span>' : info ? '<span class="pill p-b">Processed</span>' : '<span class="pill p-a">Review</span>') + '</td></tr>'; }).join('') + '</table></div></div>' +
      '<div class="col"><div class="card"><div class="hd">Depot feeds</div><div class="tscroll" style="max-height:380px"><table class="t"><tr><th>Depot</th><th>Region ' + src('dem') + '</th><th class="num">Customers</th><th class="num">Documents</th><th>Last received</th><th>Status</th></tr>' +
      Object.keys(d.depots).sort().map(function (k) { var x = d.depots[k], p = pend.indexOf(k) >= 0; return '<tr class="click" data-act="adSyncDepot" data-d="' + esc(k) + '"><td>' + esc(k) + '</td><td>' + esc(x.region) + '</td><td class="num">' + x.cust + '</td><td class="num">' + fN(x.inv) + '</td><td class="sm">' + (p ? cutoffPend : ls.text) + '</td><td>' + (p ? pill('Data Pending') : '<span class="pill p-g">✓ Received</span>') + '</td></tr>'; }).join('') +
      (Object.keys(d.depots).length ? '' : '<tr><td colspan="6"><div class="empty">No transactions yet.</div></td></tr>') + '</table></div></div>' +
      '<div class="card"><div class="hd">Business-date policy</div><div class="bd sm"><ul style="margin:0;padding-left:16px;line-height:1.55"><li><b>Invoice date</b> decides the loyalty month a transaction belongs to.</li><li><b>Posting date</b> decides when it becomes visible; nothing posted after the reporting date is included.</li><li><b>Sync date</b> is when SAP delivered it; customers in a depot whose feed is missing show <i>Data Pending</i>, never <i>No Sales</i>.</li><li>Loads are <b>idempotent</b> on SAP document + line number, so a re-sent invoice cannot inflate achievement.</li><li>Unit-of-measure conversions are effective-dated; problem records are excluded with a reason and kept for review — never silently discarded.</li></ul></div></div></div></div></div>';
    return h;
  }
});
ACT.adSyncRun = function () { AD.sy = null; E.reset(); audit('SAP sync run (simulated)', E.state.scen.pendingDepots.length ? 'Depot ' + E.state.scen.pendingDepots.join(', ') + ' still unavailable' : 'All depots received'); toast(E.state.scen.pendingDepots.length ? 'Sync completed — depot ' + E.state.scen.pendingDepots.join(', ') + ' still not received (simulated)' : 'Sync completed — all depots received (simulated)'); rerender(); };
ACT.adSyncDet = function (el) {
  var k = el.dataset.k, a = (adSyncData().checks[k] || []), c = AD_CHECKS.filter(function (x) { return x[0] === k; })[0];
  drawer(esc(c[1]) + ' — ' + a.length + ' record(s)', '<p class="sm mut" style="margin-top:0">' + esc(c[2]) + '</p><table class="t"><tr><th>Customer</th><th>Month</th><th>Detail</th></tr>' + a.slice(0, 400).map(function (x) { return '<tr class="click" data-act="adSyncOpen" data-c="' + x.code + '" data-m="' + x.m + '"><td>' + esc(x.n) + ' <span class="xs mut">' + x.code + '</span></td><td>' + E.MON[x.m] + '</td><td class="sm" style="white-space:normal">' + esc(x.msg) + '</td></tr>'; }).join('') + '</table>' + (a.length > 400 ? '<p class="xs mut">First 400 shown.</p>' : ''),
    '<button class="btn" data-act="adSyncFilter" data-k="' + k + '">Show customers in list</button><button class="btn pri" data-act="closeDrawer">Close</button>', 'wide');
};
ACT.adSyncOpen = function (el) { closeDrawer(); openCustomer(el.dataset.c, +el.dataset.m, 'invoices'); };
ACT.adSyncFilter = function (el) { var map = { sync: { smart: 'sync' }, tgt: { kpi: 'missing' }, ftgt: { smart: 'focCfg' }, rev: { smart: 'reversal' }, ret: { smart: 'returns' } }; closeDrawer(); var o = map[el.dataset.k] || { f: { data: ['Exceptions'] } }; o.view = 'exc'; o.m = Math.max(0, E.curMonth()); openList(o); };
ACT.adSyncDepot = function (el) { openList({ f: { depot: [el.dataset.d] }, m: Math.max(0, E.curMonth()), view: 'exc' }); };

/* =====================================================================================
   9. Month-End Closure
   ===================================================================================== */
var AD_FLOW = ['Open', 'Under Review', 'Approved', 'Closed'];
function adCloseStats(m) {
  var rows = E.calcAll(m), s = { n: rows.length, done: 0, pend: 0, missing: 0, sync: 0, exc: 0, rev: 0, prov: 0, review: 0, appr: 0, rej: 0, qual: 0, earnedN: 0 };
  rows.forEach(function (R) { if (!R.assignedNow) return; if (R.dataPending) s.pend++; else s.done++; if (R.t.missing) s.missing++; if (R.exceptions.some(function (e) { return e.k === 'sync'; })) s.sync++;
    if (R.excluded.length) s.exc++; if (R.reversal) s.rev++; if (R.qualified) s.qual++;
    var rw = R.reward; if (rw.state === 'Provisional') s.prov += rw.earned || 0; if (rw.state === 'Under Review') { s.review += rw.earned || 0; if (rw.earned > 0) s.earnedN++; } if (rw.state === 'Approved') s.appr += rw.earned || 0; if (rw.state === 'Reversed') s.rej++; });
  return s;
}
UI.route('closure', {
  title: 'Month-End Closure',
  render: function () {
    var comp = adCompleted(); if (AD.cl === null || AD.cl === undefined) AD.cl = comp.length ? comp[comp.length - 1] : Math.max(0, E.curMonth());
    var m = AD.cl, p = E.period(m), st = E.closure(m), s = p === 'future' ? null : adCloseStats(m), canC = can('close');
    var log = (S.closureLog || []).filter(function (l) { return l.scen === E.state.scen.id; });
    var h = '<div class="page"><div class="ph"><h1>Month-End Closure</h1><span class="sub">Open → Under Review → Approved → Closed · simulated maker-checker</span></div>' + adRO('close', 'Only the Loyalty Manager or System Administrator can close or reopen a month.') +
      '<div class="mstrip" style="margin-bottom:10px">' + E.MON.map(function (x, i) { var pp = E.period(i), cc = E.closure(i);
        return '<button class="mc ' + (i === m ? 'on ' : '') + (cc === 'Closed' ? 's-n' : cc === 'Under Review' || cc === 'Approved' ? 's-a' : pp === 'current' ? 's-a' : pp === 'future' ? 's-f' : 's-r') + '" data-act="adClM" data-m="' + i + '"><span class="t">' + x + (cc === 'Closed' ? ' 🔒' : '') + '</span><span class="v">' + (pp === 'future' ? '📅 future' : pp === 'current' ? 'in progress' : cc) + '</span></button>'; }).join('') + '</div>';
    if (p === 'future') return h + '<div class="infobox">' + ic('cal') + '<div><b>' + E.MONL[m] + ' 2027 is a future month.</b> Future months cannot be reviewed or closed.</div></div></div>';
    var idx = AD_FLOW.indexOf(st);
    h += '<div class="steps">' + AD_FLOW.map(function (f, i) { return '<div class="' + (i === idx ? 'on' : i < idx ? 'done' : '') + '">' + (i + 1) + '. ' + f + '</div>'; }).join('') + '</div>' +
      (p === 'current' ? '<div class="warnbox" style="margin-bottom:8px">' + ic('warn') + '<div><b>' + E.MONL[m] + ' is still in progress</b> (reporting date ' + E.repDate() + '). A month can be closed only after it has ended.</div></div>' : '') +
      (st === 'Closed' ? '<div class="infobox" style="margin-bottom:8px">' + ic('lock') + '<div><b>' + E.MONL[m] + ' is closed and read-only.</b> Achievements and rewards are final; late invoices, returns and credit notes posted afterwards are excluded and flagged for controlled adjustment.</div></div>' : '') +
      '<div class="split4" style="grid-template-columns:repeat(5,1fr)">' + adStat('Assigned customers', fN(s.n), s.qual + ' qualified') + adStat('Calculations completed', fN(s.done), s.pend + ' pending (data pending)') +
      adStat('Missing targets', fN(s.missing), 'configuration', s.missing ? 'data-act="adClList" data-k="missing"' : '') + adStat('Sync exceptions', fN(s.sync), 'customers affected', s.sync ? 'data-act="adClList" data-k="sync"' : '') +
      adStat('Unresolved transaction exceptions', fN(s.exc), 'customers with excluded lines', s.exc ? 'data-act="adClList" data-k="exc"' : '') + '</div>' +
      '<div class="split4" style="grid-template-columns:repeat(5,1fr);margin-top:8px">' + adStat('Qualification reversals', fN(s.rev), 'flagged', s.rev ? 'data-act="adClList" data-k="rev"' : '') + adStat('Provisional rewards', 'SAR ' + compact(s.prov), 'current month only') +
      adStat('Under review', 'SAR ' + compact(s.review), s.earnedN + ' customers awaiting approval', 'data-act="adGo" data-r="approval"') + adStat('Approved rewards', 'SAR ' + compact(s.appr), s.rej + ' rejected / reversed') +
      adStat('Total approved financial liability', 'SAR ' + compact(st === 'Closed' ? s.appr : s.appr), st === 'Closed' ? 'final' : 'so far') + '</div>' +
      '<div class="card" style="margin-top:10px"><div class="hd">Actions — ' + E.MONL[m] + ' 2027 · ' + pill(st) + '</div><div class="bd row wrap">' +
      '<button class="btn" data-act="adClRecalc" ' + (st === 'Closed' ? 'disabled title="Closed months are read-only"' : '') + '>' + ic('sync') + ' Recalculate achievement</button>' +
      '<button class="btn" data-act="adClList" data-k="exc">Review exceptions</button>' +
      '<button class="btn" data-act="adClSet" data-v="Under Review" ' + (st !== 'Open' || p !== 'completed' || !canC ? 'disabled' : '') + '>Start review</button>' +
      '<button class="btn" data-act="adGo" data-r="approval">Approve rewards</button>' +
      '<button class="btn" data-act="adClSet" data-v="Approved" ' + (st !== 'Under Review' || !canC ? 'disabled' : '') + '>Mark approved</button>' +
      '<button class="btn pri" data-act="adClFinal" ' + (p !== 'completed' || st === 'Closed' || !canC ? 'disabled' : '') + '>' + ic('lock') + ' Finalize month</button>' +
      '<button class="btn" data-act="adClRep">' + ic('dl') + ' Download reconciliation report</button>' +
      '<button class="btn warn" data-act="adClReopen" ' + (st !== 'Closed' || !canC ? 'disabled' : '') + '>Reopen…</button></div>' +
      '<div class="bd note" style="margin:0 10px 10px">Finalizing records the calculation version (' + E.PROGRAM.version + '), target version, reward rule version and the approved liability. Rewards still under review are approved on closure unless rejected. Closed months cannot be changed by unauthorised users; reopening requires a reason and is logged.</div></div>' +
      '<div class="card" style="margin-top:10px"><div class="hd">Closure &amp; reopening history <span class="lt">this scenario</span></div><div class="bd" style="padding:0"><table class="t"><tr><th>Month</th><th>Event</th><th>Date</th><th>By</th><th>Calc version</th><th>Target version</th><th>Reward rule</th><th class="num">Approved liability SAR</th><th>Reason</th></tr>' +
      (log.length || E.state.scen.closures[0] === 'Closed' ? (E.state.scen.closures[0] === 'Closed' ? '<tr><td>Jan</td><td>' + pill('Closed') + '</td><td>2027-02-10</td><td>Loyalty Manager (scenario)</td><td>' + E.PROGRAM.version + '</td><td>TGT-2027.1</td><td>RW-DEMO-1</td><td class="num">—</td><td class="sm">Scenario baseline</td></tr>' : '') +
        log.slice().reverse().map(function (l) { return '<tr><td>' + E.MON[l.m] + '</td><td>' + pill(l.event === 'Closed' ? 'Closed' : l.event === 'Reopened' ? 'Reversed' : 'Under Review') + ' <span class="xs">' + l.event + '</span></td><td class="sm">' + l.ts + '</td><td class="sm">' + esc(l.by) + '</td><td>' + l.calc + '</td><td>' + l.tgt + '</td><td>' + l.rule + '</td><td class="num">' + (l.liab === null ? '—' : f0(l.liab)) + '</td><td class="sm">' + esc(l.reason || '') + '</td></tr>'; }).join('') : '<tr><td colspan="9"><div class="empty">No closures yet in this scenario.</div></td></tr>') + '</table></div></div></div>';
    return h;
  }
});
ACT.adClM = function (el) { AD.cl = +el.dataset.m; rerender(); };
ACT.adClList = function (el) { var k = el.dataset.k, o = { m: AD.cl, view: 'exc' }; if (k === 'missing') o.kpi = 'missing'; else if (k === 'sync') o.smart = 'sync'; else if (k === 'rev') o.smart = 'reversal'; else o.f = { data: ['Exceptions', 'Data Pending'] }; openList(o); };
function adClLog(m, ev, reason, liab) { S.closureLog = S.closureLog || []; S.closureLog.push({ scen: E.state.scen.id, m: m, event: ev, ts: E.repDate(), by: S.role, calc: E.PROGRAM.version, tgt: 'TGT-2027.' + (1 + (S.imports || []).length), rule: 'RW-' + E.state.policy.rewardRule.toUpperCase(), liab: liab === undefined ? null : liab, reason: reason || '' }); }
ACT.adClRecalc = function () { E.reset(); AD.sy = null; audit('Achievement recalculated', E.MONL[AD.cl] + ' 2027 (calc ' + E.PROGRAM.version + ')'); toast('Recalculated ' + E.MONL[AD.cl] + ' — results reproduced from transactions'); rerender(); };
ACT.adClSet = function (el) { var m = AD.cl, v = el.dataset.v; E.state.closures[m] = v; E.reset(); adClLog(m, v); save(); audit('Month status changed', E.MONL[m] + ' 2027 → ' + v); rerender(); };
ACT.adClFinal = function () {
  var m = AD.cl, s = adCloseStats(m);
  if (E.period(m) !== 'completed') { toast('Only completed months can be closed'); return; }
  var warn = []; if (s.pend) warn.push(s.pend + ' customers still have pending calculations'); if (s.missing) warn.push(s.missing + ' customers have missing targets'); if (s.rev) warn.push(s.rev + ' qualification reversals'); if (s.earnedN) warn.push(s.earnedN + ' rewards (SAR ' + f0(s.review) + ') still under review will be approved on closure');
  confirmBox('Finalize ' + E.MONL[m] + ' 2027', 'Closing makes the month <b>read-only</b> and fixes approved liability of about <b>SAR ' + f0(s.appr + s.review) + '</b>.' + (warn.length ? '<div class="warnbox" style="margin-top:8px">' + ic('warn') + '<div>' + warn.map(esc).join('<br>') + '</div></div>' : '') + '<p class="sm">This is recorded with calculation version ' + E.PROGRAM.version + '.</p>', 'Close month', function () {
    E.state.closures[m] = 'Closed'; E.reset(); var s2 = adCloseStats(m); adClLog(m, 'Closed', '', s2.appr); AD.sy = null;
    if (S.redemptions && S.redemptions[E.state.scen.id]) delete S.redemptions[E.state.scen.id];
    save(); audit('Month closed', E.MONL[m] + ' 2027 · approved liability SAR ' + f0(s2.appr) + ' · calc ' + E.PROGRAM.version); toast(E.MONL[m] + ' closed'); rerender();
  });
};
ACT.adClReopen = function () {
  modal('Reopen ' + E.MONL[AD.cl] + ' 2027', '<p class="sm" style="margin-top:0">Reopening allows controlled adjustments (e.g. late invoices). The reason is logged permanently.</p><label class="f">Reason<textarea class="inp" id="adRo" rows="3"></textarea></label>', '<button class="btn" data-act="closeModal">Cancel</button><button class="btn warn" data-act="adClReopenOk">Reopen month</button>');
};
ACT.adClReopenOk = function () { var r = document.getElementById('adRo').value.trim(); if (!r) { toast('A reason is required'); return; } var m = AD.cl; E.state.closures[m] = 'Under Review'; E.reset(); adClLog(m, 'Reopened', r); save(); audit('Month reopened', E.MONL[m] + ' 2027 · ' + r); closeModal(); rerender(); };
ACT.adClRep = function () {
  var m = AD.cl, rows = E.calcAll(m);
  exportCSV('reconciliation-' + E.MON[m] + '2027.csv', ['Customer code', 'Customer', 'Tier', 'Depot', 'Qualification target', 'Gross sales', 'Discounts', 'Returns', 'Excluded', 'Net eligible sales', 'Achievement %', 'Qualified', 'Qualification date', 'All SKU target', 'All SKU eligible', 'Focused target cases', 'Focused eligible cases', 'SKUs achieved', 'Reward max', 'Reward earned', 'Reward state', 'Exceptions', 'Period status', 'Calc version'],
    rows.map(function (R) { return [R.c.c, R.c.n, R.tier, R.c.d, R.qualTarget ? R.qualTarget.toFixed(2) : '', (R.gross || 0).toFixed(2), (R.disc || 0).toFixed(2), (R.returns || 0).toFixed(2), (R.excl || 0).toFixed(2), (R.net || 0).toFixed(2), R.qualPct === null || R.qualPct === undefined ? '' : (R.qualPct * 100).toFixed(2), R.qualified ? 'Yes' : 'No', R.qualDate || '', R.all.target.toFixed(2), (R.all.eligible || 0).toFixed(2), (R.foc.targetCases || 0).toFixed(2), (R.foc.elig || 0).toFixed(2), R.foc.configured ? R.foc.achieved + '/' + R.foc.total : '', (R.reward.max || 0).toFixed(2), R.reward.earned === null ? '' : R.reward.earned.toFixed(2), R.reward.state, R.exceptions.map(function (e) { return e.msg; }).join(' | '), R.closure, E.PROGRAM.version]; }));
  audit('Reconciliation report downloaded', E.MONL[m] + ' 2027');
};

/* =====================================================================================
   10. Audit History
   ===================================================================================== */
UI.route('audit', {
  title: 'Audit History',
  render: function () {
    var f = AD.au, all = S.audit || [];
    var users = E.uniq(all.map(function (a) { return a.user; })).sort(), acts = E.uniq(all.map(function (a) { return a.action; })).sort();
    var rows = all.filter(function (a) { return (!f.user || a.user === f.user) && (!f.action || a.action === f.action) && (!f.q || (a.detail + ' ' + a.entity + ' ' + a.action).toLowerCase().indexOf(f.q.toLowerCase()) >= 0); });
    var pg = rows.slice((f.page - 1) * 50, f.page * 50), ds = S.disputes || [];
    return '<div class="page"><div class="ph"><h1>Audit History</h1><span class="sub">Every configuration, approval, closure, import, policy and dispute action</span><span class="sp-auto"></span><button class="btn" data-act="adAuExp">' + ic('dl') + ' Export</button></div>' +
      '<div class="infobox" style="margin-bottom:8px">' + ic('info') + '<div>Production design: append-only, immutable audit records with user, timestamp, before/after values and calculation version. The prototype keeps this log in the browser and is not tamper-proof.</div></div>' +
      '<div class="sgrid2"><div class="card"><div class="hd">Audit log<span class="sp-auto"></span><select class="inp" data-chg="adAuU"><option value="">All users</option>' + users.map(function (u) { return '<option' + (f.user === u ? ' selected' : '') + '>' + esc(u) + '</option>'; }).join('') + '</select>' +
      '<select class="inp" data-chg="adAuA"><option value="">All actions</option>' + acts.map(function (u) { return '<option' + (f.action === u ? ' selected' : '') + '>' + esc(u) + '</option>'; }).join('') + '</select><input class="inp" placeholder="Search…" value="' + esc(f.q) + '" data-chg="adAuQ"></div>' +
      '<div class="tscroll" style="max-height:600px"><table class="t"><tr><th>Timestamp</th><th>Business date</th><th>User</th><th>Action</th><th>Detail</th><th>Entity</th></tr>' +
      (pg.length ? pg.map(function (a) { var c = a.entity && E.byCode[a.entity]; return '<tr><td class="sm">' + esc(a.ts.replace('T', ' ').slice(0, 19)) + '</td><td class="sm">' + esc(a.rep) + '</td><td class="sm">' + esc(a.user) + '</td><td class="b">' + esc(a.action) + '</td><td class="sm" style="white-space:normal">' + esc(a.detail) + '</td><td class="sm">' + (c ? '<a data-act="openCust" data-c="' + a.entity + '">' + esc(c.n) + '</a>' : esc(a.entity)) + '</td></tr>'; }).join('') : '<tr><td colspan="6"><div class="empty">No audit entries' + (all.length ? ' match the filters.' : ' yet. Approvals, closures, imports, policy changes and follow-ups are recorded here.') + '</div></td></tr>') +
      '</table></div>' + adPager('au', rows.length, 50, f) + '</div>' +
      '<div class="card"><div class="hd">Customer disputes <span class="lt">' + ds.filter(function (d) { return d.status !== 'Resolved'; }).length + ' open</span></div><div class="bd" style="padding:0"><table class="t"><tr><th>Customer</th><th>Month</th><th>Reason</th><th>Status</th><th>Adjustment</th></tr>' +
      (ds.length ? ds.slice().reverse().map(function (d) { var c = E.byCode[d.code] || { n: d.code }; return '<tr class="click" data-act="openCust" data-c="' + d.code + '" data-m="' + d.m + '"><td class="cname">' + esc(c.n) + '</td><td>' + E.MON[d.m] + '</td><td class="sm" style="white-space:normal">' + esc(d.reason) + '</td><td>' + pill(d.status === 'Under Investigation' ? 'In Progress' : d.status) + '</td><td class="sm">' + (d.adj ? esc(d.adj.component + ' ' + f0(d.adj.value) + ' · ' + d.adj.status) : '—') + '</td></tr>'; }).join('') : '<tr><td colspan="5"><div class="empty">No disputes. Raise one from a customer scorecard.</div></td></tr>') +
      '</table></div></div></div></div>';
  }
});
CHG.adAuU = function (el) { AD.au.user = el.value; AD.au.page = 1; rerender(); };
CHG.adAuA = function (el) { AD.au.action = el.value; AD.au.page = 1; rerender(); };
CHG.adAuQ = function (el) { AD.au.q = el.value; AD.au.page = 1; rerender(); };
ACT.adAuExp = function () { exportCSV('audit-history.csv', ['Timestamp', 'Business date', 'User', 'Action', 'Detail', 'Entity'], (S.audit || []).map(function (a) { return [a.ts, a.rep, a.user, a.action, a.detail, a.entity]; })); };
