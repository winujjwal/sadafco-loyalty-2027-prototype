/* =====================================================================================
   SADAFCO Loyalty 2027 prototype — data layer + ONE shared calculation engine.
   Every screen (list, scorecard, matrix, SKU, region, tier, insights, what-if, rewards)
   calls E.calc(customer, month[, extraLines]) — no screen has its own formula.
   ===================================================================================== */
'use strict';
var E = (function () {
  var WB = window.WB;                                   // workbook extract (data.json)
  var MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  var MONL = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  var PROGRAM = { name: 'SADAFCO Loyalty Program 2027', start: '2027-01-01', end: '2027-12-31', currency: 'SAR', unit: 'Cases (CS)',
    loyaltyPct: 0.06, allPct: 0.20, focPct: 0.80, qualThreshold: 1.00, status: 'Active', version: 'CFG-2027.1' };

  /* ---------- demo scenarios (reporting dates) ---------- */
  var SCENARIOS = {
    s1: { id: 's1', name: 'Pre-Launch Planning', date: [2026, 11, 3], closures: {}, pendingDepots: [], note: 'All 2027 months are future periods — plans only, no actuals.' },
    s2: { id: 's2', name: 'Mid-Month Monitoring', date: [2027, 0, 23], closures: {}, pendingDepots: ['Najran'], note: 'January in progress (day 23). February onward are future periods.' },
    s3: { id: 's3', name: 'January Month-End Review', date: [2027, 1, 1], closures: { 0: 'Under Review' }, pendingDepots: [], note: 'January completed and under review; February has just started.' },
    s4: { id: 's4', name: 'Multi-Month Performance', date: [2027, 2, 20], closures: { 0: 'Closed', 1: 'Under Review' }, pendingDepots: ['Najran'], note: 'January closed, February completed (under review), March in progress.' }
  };

  /* ---------- default calculation policy (DEMONSTRATION assumptions — not SADAFCO-approved) ---------- */
  var DEFAULT_POLICY = {
    qualTargetSource: 'derived',      // derived = Loyalty ÷ 6%  | baseline = workbook 2027 monthly baseline
    basis: 'incremental',             // incremental = only purchases after qualification count | retrospective = focused cases bought any time count once qualified
    focusedInAll: false,              // focused SKU lines also count toward All SKU (overlap)
    crossing: 'prorata',              // prorata | toQual | toLoyalty
    focusRule: 'proportional',        // proportional (per SKU, capped 100%, weighted by allocated SAR) | allOrNothing | aggregate
    focusAllRequired: true,           // Focused component "achieved" only when every SKU ≥ 100%
    crossOffset: false,               // excess in one SKU offsets another (not allowed by default)
    capAt100: true,                   // reward-recognised achievement capped at 100%
    rewardRule: 'proportional',       // proportional | allOrNothing | pending
    nearThreshold: 0.95,
    onTrack: 1.00, atRisk: 0.85,      // projected achievement thresholds
    excludeFridays: false,            // selling calendar (calendar days when false)
    returns: 'postedMonth',           // credit notes reduce sales in the month they are posted
    vat: 'excl',                      // values exclude VAT
    freeGoods: 'exclude',             // free / promotional quantities excluded from cases and value
    lateInvoices: 'adjust',           // late postings after closure → controlled adjustment
    carryForward: false,
    smallGap: 10000
  };

  /* ---------- tiny deterministic helpers ---------- */
  function hash(s) { var h = 2166136261 >>> 0; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function dim(m) { return new Date(Date.UTC(2027, m + 1, 0)).getUTCDate(); }
  function ymd(y, m, d) { return y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0'); }
  function sum(a, f) { var s = 0; for (var i = 0; i < a.length; i++) s += f ? f(a[i]) : a[i]; return s; }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  // money in halalas (integers) to avoid floating drift when summing
  function money(x) { return Math.round(x * 100) / 100; }

  /* ---------- demonstration master-data enrichment (clearly labelled as demo) ---------- */
  var REGION_OF = { 'Riyadh': 'Central', 'Buraida': 'Central', 'AL Kharj': 'Central', 'Dawadmy': 'Central', 'Hail': 'North', 'Al-Jouf': 'North', 'Tabuk': 'North',
    'Hafr Al Baten': 'East', 'Dammam': 'East', 'Hofuf': 'East', 'Jeddah': 'West', 'Makkah': 'West', 'Madinah': 'West', 'Taif': 'West', 'Yanbu': 'West', 'Sahil': 'West',
    'Abha': 'South', 'Jizan': 'South', 'Najran': 'South', 'Al-Alaya': 'South' };
  var FIRST = ['Ahmed','Mohammed','Khalid','Faisal','Omar','Saad','Fahad','Nasser','Yousef','Abdullah','Majed','Turki','Sultan','Hamad','Ali','Ibrahim','Saleh','Bandar','Waleed','Hassan','Rakan','Ziyad','Imran','Rashid'];
  var LAST = ['Al-Harbi','Al-Otaibi','Al-Qahtani','Al-Ghamdi','Al-Zahrani','Al-Shehri','Al-Mutairi','Al-Dossary','Al-Anazi','Al-Shammari','Khan','Siddiqui','Al-Malki','Al-Juhani'];
  function person(seed) { return FIRST[seed % FIRST.length] + ' ' + LAST[(seed >>> 5) % LAST.length]; }
  var CHANNELS = ['Wholesale', 'Semi-Wholesale', 'Key Account', 'Traditional Trade'];

  var customers = WB.customers.filter(function (c) { return /^\d+$/.test(c.c); });
  var byCode = {};
  var depots = {}, regions = {};
  customers.forEach(function (c, i) {
    var h = hash(c.c);
    c.region = REGION_OF[c.d] || 'Unmapped';
    var dh = hash(c.d || 'x');
    c.salesman = person(dh + (h % 3) * 7919);
    c.salesmanId = 'SM-' + String((dh % 900) + 100) + (h % 3);
    c.supervisor = person(dh * 31 + 11);
    c.channel = (c.t === 'Platinum' || c.t === 'Gold') ? 'Key Account' : CHANNELS[h % CHANNELS.length];
    c.parent = c.n.split(/\s+/).slice(0, 2).join(' ').toUpperCase();
    c.assigned = c.bl > 0;                                // demo assignment policy: positive 2027 baseline ⇒ assigned
    c.eligible = c.assigned && c.lt > 0;                  // reward eligibility from workbook: loyalty target > 0 (Red = no points)
    c.enrolled = '2027-01-01'; c.removed = null; c.suspended = null;
    c.tierHist = [{ from: '2027-01-01', tier: c.t }];
    c.idx = i;
    byCode[c.c] = c;
    if (c.assigned) { depots[c.d] = c.region; regions[c.region] = 1; }
  });
  // demo master-data events (assignment changes, missing targets, missing SKU configuration, reversal) — deterministic picks
  var elig = customers.filter(function (c) { return c.eligible; });
  function pick(list, salt, n) { return list.slice().sort(function (a, b) { return hash(a.c + salt) - hash(b.c + salt); }).slice(0, n); }
  var DEMO = { missingTarget: {}, missingFocus: {}, reversal: {}, lateJoin: {}, removed: {}, tierChange: {} };
  pick(elig.filter(function (c) { return c.t === 'Blue' || c.t === 'Silver'; }), 'mt', 4).forEach(function (c) { DEMO.missingTarget[c.c] = [1, 2]; c.demoFlag = 'Monthly target missing for Feb–Mar (demo exception)'; });
  pick(elig.filter(function (c) { return c.t === 'Blue'; }), 'mf', 3).forEach(function (c) { DEMO.missingFocus[c.c] = [0]; c.demoFlag = 'Focused SKU plan missing for Jan (demo exception)'; });
  pick(elig.filter(function (c) { return c.t === 'Silver'; }), 'rv', 2).forEach(function (c) { DEMO.reversal[c.c] = 0; });
  pick(customers.filter(function (c) { return c.assigned && !c.eligible; }), 'lj', 3).forEach(function (c) { c.enrolled = '2027-02-01'; DEMO.lateJoin[c.c] = 1; });
  pick(customers.filter(function (c) { return c.assigned && !c.eligible; }), 'rm', 2).forEach(function (c) { c.removed = '2027-03-01'; DEMO.removed[c.c] = 1; });
  pick(elig.filter(function (c) { return c.t === 'Blue'; }), 'tc', 2).forEach(function (c) { c.tierHist = [{ from: '2027-01-01', tier: 'Red' }, { from: '2027-02-01', tier: c.t }]; DEMO.tierChange[c.c] = 1; });

  function tierAt(c, m) { var t = c.t; c.tierHist.forEach(function (h) { if (h.from <= ymd(2027, m, 1)) t = h.tier; }); return t; }
  function assignedIn(c, m) { var d = ymd(2027, m, 1); return c.assigned && c.enrolled <= d && (!c.removed || c.removed > d); }

  /* ---------- SKU master ---------- */
  var FOCUS_LINES = {};       // name -> {name, codes[], ppc, group}
  WB.skus.forEach(function (s) { FOCUS_LINES[s.name] = { name: s.name, codes: s.codes.split(','), ppc: s.ppc, group: s.codes.indexOf(',') > 0 }; });
  var SKU = {};               // code -> {code, name, ppc, line (focus line name or null), group}
  var ONE_L = { '1021P': 'WHOLE MILK 1L PROMO (1021P)', '1011MU': 'WHOLE MILK 12X1L MULTI (1011MU)', '1011BB': 'WHOLE MILK 12X1L (1011BB)', '1011M': 'WHOLE MILK 12X1L M (1011M)',
    '1011MBB': 'WHOLE MILK 12X1L MBB (1011MBB)', '1030': 'WHOLE MILK 1L FAMILY (1030)', '1021': 'WHOLE MILK 1L (1021)', '1023': 'WHOLE MILK 1L EXPORT (1023)' };
  WB.skus.forEach(function (s) {
    s.codes.split(',').forEach(function (code) { SKU[code] = { code: code, name: ONE_L[code] || s.name, ppc: s.ppc, line: s.name, group: s.codes.indexOf(',') > 0 ? s.name : null }; });
  });
  // non-focused range (demo item codes — illustrative)
  [['D2011', 'LOW FAT MILK 12X1L', 56.4], ['D2051', 'WHOLE MILK 12X500ML', 31.2], ['D2102', 'LOW FAT MILK 6X2L', 54.9], ['D2210', 'LABAN 12X1L', 44.6], ['D2214', 'LABAN 24X200ML', 27.8],
   ['D2301', 'MANGO MILK 18X200ML', 28.6], ['D2305', 'SKIMMED MILK 12X1L', 55.1], ['D2402', 'EVAPORATED MILK 48X170G', 118.0], ['D2510', 'CREAM CHEESE 12X500G', 162.0], ['D2601', 'ZABADI YOGHURT 24X170G', 33.5]
  ].forEach(function (a) { SKU[a[0]] = { code: a[0], name: a[1], ppc: a[2], line: null, group: null, demo: true }; });
  var GENERAL = Object.keys(SKU).filter(function (k) { return !SKU[k].line; });
  var ONE_L_CODES = FOCUS_LINES['1L WM (all 1L WM SKUs)'].codes;

  /* month plan: which focus lines exist (workbook covers Q1 only — illustrative) */
  function focusPlan(c, m) {
    if (m > 2) return null;                                        // not configured beyond Q1 — never extrapolated
    if (DEMO.missingFocus[c.c] && DEMO.missingFocus[c.c].indexOf(m) >= 0) return null;
    if (!c.fc) return null;
    var names = WB.plans[m];
    return names.map(function (n, i) { return { name: n, targetCases: c.fc[m][i], targetSar: c.fsar ? c.fsar[m][i] : c.fc[m][i] * FOCUS_LINES[n].ppc, ppc: FOCUS_LINES[n].ppc, codes: FOCUS_LINES[n].codes, group: FOCUS_LINES[n].codes.length > 1 }; })
      .filter(function (l) { return l.targetCases > 0.0001; });
  }
  function lineOf(code, m) { var s = SKU[code]; if (!s || !s.line || m > 2) return null; return WB.plans[m].indexOf(s.line) >= 0 ? s.line : null; }

  /* ---------- targets ---------- */
  function targets(c, m, pol) {
    var missing = DEMO.missingTarget[c.c] && DEMO.missingTarget[c.c].indexOf(m) >= 0;
    var lt = missing ? null : c.lm[m];
    var base = c.bm[m];
    var t = { lt: lt, base: base, missing: missing, zero: !missing && c.eligible && !(lt > 0), qual: null, src: '' };
    if (!c.eligible) { t.zero = !(base > 0); t.qual = base > 0 ? base : null; t.src = 'Workbook 2027 baseline (sales plan only — reward ineligible)'; }
    else if (missing) { t.qual = null; t.src = 'Missing'; }
    else if (!(lt > 0)) { t.qual = null; t.src = 'Zero loyalty target (negative history month)'; }
    else if (pol.qualTargetSource === 'baseline') { t.qual = base; t.src = 'Workbook 2027 monthly baseline'; }
    else { t.qual = lt / PROGRAM.loyaltyPct; t.src = 'Derived: Loyalty target ÷ 6%'; }
    t.derived = lt > 0 ? lt / PROGRAM.loyaltyPct : null;
    t.discrepancy = (t.derived && base) ? (t.derived - base) / base : null;
    t.allT = lt > 0 ? lt * PROGRAM.allPct : 0;
    t.focT = lt > 0 ? lt * PROGRAM.focPct : 0;
    return t;
  }

  /* ---------- deterministic simulated invoices ---------- */
  var PROFILES = [ // [weight, id]
    [7, 'none'], [12, 'low'], [17, 'partial'], [10, 'near'], [15, 'qual'], [10, 'allDone'], [8, 'focDone'], [8, 'missOne'], [13, 'full']];
  function profileFor(c, m, r) {
    var x = r() * 100, acc = 0;
    for (var i = 0; i < PROFILES.length; i++) { acc += PROFILES[i][0]; if (x < acc) return PROFILES[i][1]; }
    return 'qual';
  }
  var invCache = {};
  function invoices(c, m) {
    var key = c.c + '|' + m; if (invCache[key]) return invCache[key];
    var out = gen(c, m); invCache[key] = out; return out;
  }
  function gen(c, m) {
    if (!c.assigned) return [];
    var r = rng(hash(c.c + '#' + m + '#v3'));
    var pol = DEFAULT_POLICY, t = targets(c, m, pol), D = dim(m);
    var Q = t.derived || t.base;                         // sales scale for the simulation
    if (!(Q > 0)) return [];
    var prof = (c.c === '43000382' && m === 0) ? 'marsaa' : profileFor(c, m, r);
    if (DEMO.reversal[c.c] === m) prof = 'reversal';
    if (prof === 'none') return [];
    var plan = focusPlan(c, m) || [];
    var invs = [], seq = 0, prefix = 'INV-27' + String(m + 1).padStart(2, '0') + '-' + c.c.slice(-4);
    function line(code, cases, opt) {
      var s = SKU[code] || { code: code, name: 'UNKNOWN ITEM ' + code, ppc: 30 };
      cases = Math.round(cases) || (cases < 0 ? -1 : 1); var gross = money(cases * s.ppc);
      var disc = (opt && opt.disc) ? money(gross * opt.disc) : 0;
      return { code: code, name: s.name, cases: cases, price: s.ppc, gross: gross, disc: disc, net: money(gross - disc), foc: !!(opt && opt.foc), unmapped: !SKU[code] };
    }
    function genLines(value, focusShare) {
      var lines = [], n = 2 + Math.floor(r() * 4), rem = value;
      if (focusShare > 0 && plan.length && r() < 0.7) {
        var fl = plan[Math.floor(r() * plan.length)];
        var code = fl.codes[Math.floor(r() * fl.codes.length)];
        var fc = Math.min(value * focusShare / SKU[code].ppc, fl.targetCases * (0.04 + r() * 0.12));   // purchase activity before qualification
        if (fc >= 1) { var ln = line(code, fc); lines.push(ln); rem -= ln.net; }
      }
      for (var i = 0; i < n && rem > 60; i++) {
        var code2 = GENERAL[Math.floor(r() * GENERAL.length)], share = i === n - 1 ? 1 : (0.25 + r() * 0.4);
        var v = rem * share; var ln2 = line(code2, v / SKU[code2].ppc, { disc: r() < 0.3 ? 0.02 : 0 }); lines.push(ln2); rem -= ln2.net;
      }
      return lines;
    }
    function inv(day, lines, extra) {
      seq++; var o = { no: prefix + '-' + String(seq).padStart(3, '0'), date: ymd(2027, m, day), post: ymd(2027, m, day), type: 'INV', lines: lines, salesman: c.salesman, depot: c.d };
      if (extra) for (var k in extra) o[k] = extra[k];
      invs.push(o); return o;
    }
    function spread(total, d0, d1, k, focusShare) {          // k invoices between day d0..d1 summing ≈ total
      var w = [], s = 0; for (var i = 0; i < k; i++) { var x = 0.6 + r(); w.push(x); s += x; }
      var days = []; for (var j = 0; j < k; j++) days.push(Math.round(d0 + (d1 - d0) * (j + 0.5) / k));
      for (var q = 0; q < k; q++) inv(days[q], genLines(total * w[q] / s, focusShare));
    }
    if (prof === 'marsaa') {                                  // hand-built MARSAA January story (matches the brief's illustration)
      var Qm = t.qual; var pre = 3500000;
      spread(pre + 1050, 2, 18, 14, 0.035);                    // includes some focused purchase activity before qualification
      var pv = sum(invs, function (iv) { return sum(iv.lines, function (l) { return l.net; }); });
      if (pre + 1050 - pv > 60) invs[invs.length - 1].lines.push(line('D2011', (pre + 1050 - pv) / SKU['D2011'].ppc));
      inv(12, [line('D2210', -23.5)], { type: 'CRN', no: prefix + '-CRN-01', ref: invs[4].no, reason: 'Damaged on delivery' });
      inv(19, [line('D2402', 361), line('1011BB', 990)], { crossing: true });
      inv(20, [line('1055BB', 820), line('1721BB', 620)]);
      inv(21, [line('1055BB', 500), line('1723BB', 250), line('1011MU', 300)]);
      inv(22, [line('1011BB', 330), line('1051BB', 35)]);
      inv(22, [line('1055BB', 40, { foc: true })], { promo: 'Free goods — promotional' });
      return finalize(invs, c, m, r, true);
    }
    var k = clamp(Math.round(Q / 220000), 3, 18), q, a = 0, f = [];
    var early = r() < 0.4;                                    // ahead-of-pace customers (qualify earlier in the month)
    var dq = early ? 11 + Math.floor(r() * 8) : 17 + Math.floor(r() * (D - 19));
    var post = plan.map(function (l) { return l.targetCases; });
    switch (prof) {
      case 'low': q = 0.2 + r() * 0.3; break;
      case 'partial': q = 0.5 + r() * 0.4; break;
      case 'near': q = 0.9 + r() * 0.0999; break;
      case 'qual': q = 1; a = 0.1 + r() * 0.5; f = post.map(function () { return 0.1 + r() * 0.5; }); break;
      case 'allDone': q = 1; a = 1.08 + r() * 0.3; f = post.map(function () { return 0.3 + r() * 0.6; }); break;
      case 'focDone': q = 1; a = 0.2 + r() * 0.6; f = post.map(function () { return 1.01 + r() * 0.25; }); break;
      case 'missOne': q = 1; a = 1.08 + r() * 0.2; f = post.map(function () { return 1.01 + r() * 0.2; }); if (f.length) f[Math.floor(r() * f.length)] = 0.55 + r() * 0.35; break;
      case 'full': q = 1; a = 1.08 + r() * 0.25; f = post.map(function () { return 1.01 + r() * 0.3; }); break;
      case 'reversal': q = 1; a = 0.4; f = post.map(function () { return 0.5; }); break;
    }
    if (!c.eligible || t.zero || t.missing) { // no loyalty plan this month: plain sales vs plan
      q = prof === 'low' ? 0.3 + r() * 0.3 : 0.6 + r() * 0.65; spread(Q * q, 1, D - 1, k, 0.04); return finalize(invs, c, m, r);
    }
    if (q < 1) { spread(Q * q, 1, D - 1, k, 0.04); return finalize(invs, c, m, r); }
    // qualifiers: pre-qualification purchases, then a crossing invoice, then loyalty purchases
    var over = t.allT * a * (0.3 + r() * 0.4), crossVal = Math.max(Q / k * (0.8 + r() * 0.4), over * 1.6);
    var allPost = Math.max(0, t.allT * a - over);
    spread(Q - (crossVal - over), 1, dq - 1, Math.max(1, k - 1), 0.04);
    inv(dq, genLines(crossVal, 0), { crossing: true });
    var pd = Math.min(D, dq + 1), span = Math.max(1, Math.min(D, dq + 8) - pd);
    var postLines = [];
    plan.forEach(function (l, i) {
      var cases = l.targetCases * (f[i] || 0); if (cases < 0.5) return;
      var parts = l.codes.length > 1 ? Math.min(3, l.codes.length) : 1;
      for (var p = 0; p < parts; p++) postLines.push(line(l.codes[Math.floor(r() * l.codes.length)], Math.ceil(cases / parts) + (p === 0 ? 1 : 0)));
    });
    var gv = allPost, gi = 0;
    while (gv > 30 && gi < 6) { var cd = GENERAL[Math.floor(r() * GENERAL.length)], vv = gi === 5 ? gv : gv * (0.3 + r() * 0.5); var lg = line(cd, vv / SKU[cd].ppc); postLines.push(lg); gv -= lg.net; gi++; }
    var nPost = clamp(Math.ceil(postLines.length / 3), 1, 5);
    for (var pi = 0; pi < nPost; pi++) { var ls = postLines.filter(function (_, j) { return j % nPost === pi; }); if (ls.length) inv(pd + Math.round(span * pi / nPost), ls); }
    if (prof === 'reversal') {                                  // large credit note after qualification → qualification reversal
      var tot = sum(invs, function (iv) { return sum(iv.lines, function (l) { return l.net; }); });
      var amt = (tot - Q) + Q * 0.03, code = 'D2402';
      inv(Math.min(D, dq + 9), [line(code, -amt / SKU[code].ppc)], { type: 'CRN', no: prefix + '-CRN-RV', reason: 'Bulk return — expired stock', reversal: true });
    }
    return finalize(invs, c, m, r);
  }
  function finalize(invs, c, m, r, story) {
    var D = dim(m);
    if (!story && invs.length > 2 && r() < 0.22) {                        // ordinary small credit note
      var src = invs[Math.floor(r() * (invs.length - 1))], l0 = src.lines[src.lines.length - 1];
      if (l0 && l0.cases > 3) { var cs = -Math.max(1, Math.round(l0.cases * (0.02 + r() * 0.05))); var day = Math.min(D, +src.date.slice(8) + 2);
        invs.push({ no: src.no.replace(/-(\d+)$/, '-CRN-$1'), date: ymd(2027, m, day), post: ymd(2027, m, day), type: 'CRN', ref: src.no, reason: 'Short-dated return', salesman: src.salesman, depot: src.depot,
          lines: [{ code: l0.code, name: l0.name, cases: cs, price: l0.price, gross: money(cs * l0.price), disc: 0, net: money(cs * l0.price), foc: false, unmapped: false }] }); }
    }
    if (!story && invs.length > 1 && r() < 0.06) {                        // unmapped SKU line (master-data exception)
      var t0 = invs[Math.floor(r() * invs.length)]; if (t0.type === 'INV') t0.lines.push({ code: 'X-9901', name: 'UNMAPPED ITEM X-9901', cases: 12, price: 31, gross: 372, disc: 0, net: 372, foc: false, unmapped: true });
    }
    if (!story && invs.length > 2 && r() < 0.04) {                        // duplicate invoice received twice from SAP
      var d0 = invs[Math.floor(r() * invs.length)]; if (d0.type === 'INV') invs.push(Object.assign({}, d0, { dupOf: d0.no }));
    }
    if (!story && invs.length > 2 && r() < 0.05) {                        // late-posted invoice (dated in month, posted next month)
      var lt = invs.filter(function (x) { return x.type === 'INV' && !x.crossing; }).pop();
      if (lt) { lt.date = ymd(2027, m, D); lt.post = m < 11 ? ymd(2027, m + 1, 3) : ymd(2028, 0, 3); lt.late = true; }
    }
    invs.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.type === 'CRN') - (b.type === 'CRN') || (a.no < b.no ? -1 : 1); });
    return invs;
  }

  /* ---------- reporting date / period helpers ---------- */
  var state = { scen: SCENARIOS.s2, policy: Object.assign({}, DEFAULT_POLICY), closures: {}, approvals: {}, adjustments: {} };
  function repDate() { var d = state.scen.date; return ymd(d[0], d[1], d[2]); }
  function curMonth() { var d = state.scen.date; return d[0] < 2027 ? -1 : d[1]; }
  function period(m) { var d = state.scen.date; if (d[0] < 2027) return 'future'; if (m < d[1]) return 'completed'; if (m === d[1]) return 'current'; return 'future'; }
  function closure(m) { var p = period(m); if (p === 'future') return 'Not Open'; if (state.closures[m]) return state.closures[m]; if (state.scen.closures[m]) return state.scen.closures[m]; return p === 'current' ? 'Open' : 'Open'; }
  function syncCutoff(depot) { var d = state.scen.date; if (state.scen.pendingDepots.indexOf(depot) >= 0) { var x = new Date(Date.UTC(d[0], d[1], d[2] - 3)); return x.toISOString().slice(0, 10); } return repDate(); }
  function sellingDays(m, upto) { var n = 0; for (var d = 1; d <= upto; d++) { var wd = new Date(Date.UTC(2027, m, d)).getUTCDay(); if (state.policy.excludeFridays && wd === 5) continue; n++; } return n; }

  /* ---------- THE calculation engine ---------- */
  var cache = {}, cacheKey = '';
  function ck() { return state.scen.id + JSON.stringify(state.policy) + JSON.stringify(state.closures) + JSON.stringify(state.adjustments); }
  function calc(c, m, extra) {
    if (!extra) { var k0 = ck(); if (k0 !== cacheKey) { cache = {}; cacheKey = k0; } var hit = cache[c.c + '|' + m]; if (hit) return hit; }
    var pol = state.policy, per = period(m), t = targets(c, m, pol), plan = focusPlan(c, m), D = dim(m);
    var R = { c: c, m: m, period: per, closure: closure(m), t: t, tier: tierAt(c, m), assignedNow: assignedIn(c, m), eligible: c.eligible && t.lt > 0 && tierAt(c, m) !== 'Red', planned: !!plan,
      exceptions: [], ledger: [], invoices: [], excluded: [], lines: [] };
    if (!R.assignedNow) R.exceptions.push({ k: 'assign', msg: c.removed && c.removed <= ymd(2027, m, 1) ? 'Customer removed from program effective ' + c.removed : 'Customer enrolled from ' + c.enrolled + ' (not assigned this month)' });
    if (t.missing) R.exceptions.push({ k: 'target', msg: 'Monthly loyalty target not configured for ' + MONL[m] + ' — qualification cannot be calculated.' });
    if (c.eligible && !t.missing && !(t.lt > 0)) R.exceptions.push({ k: 'zero', msg: 'Loyalty target deliberately set to 0 for ' + MON[m] + ' (negative sales history month in workbook). Zero target does not auto-qualify.' });
    if (c.eligible && m <= 2 && !plan) R.exceptions.push({ k: 'focus', msg: 'Focused SKU case targets missing for ' + MON[m] + ' — Focused SKU component cannot be measured.' });
    if (t.discrepancy !== null && Math.abs(t.discrepancy) > 0.05) R.discrepancy = 'Derived qualification target (' + fmt0(t.derived) + ') differs from the workbook 2027 monthly baseline (' + fmt0(t.base) + ') by ' + (t.discrepancy * 100).toFixed(1) + '%.';
    // focus lines
    var F = (plan || []).map(function (l) { return { name: l.name, codes: l.codes, group: l.group, ppc: l.ppc, targetCases: l.targetCases, targetSar: l.targetSar, gross: 0, ret: 0, net: 0, elig: 0, eligSar: 0, actSar: 0, skus: {} }; });
    if (!R.eligible) F = [];                                     // ineligible this month (e.g. Red tier before an effective-dated upgrade): no loyalty components
    var FL = {}; F.forEach(function (l) { FL[l.name] = l; });

    if (per === 'future' || !R.assignedNow) { return finish(R, F, pol, t, extra); }
    var cutoff = syncCutoff(c.d), rep = repDate(), closedM = R.closure === 'Closed';
    R.dataPending = cutoff < rep && per === 'current';
    if (R.dataPending) R.exceptions.push({ k: 'sync', msg: 'SAP sales for depot ' + c.d + ' not received since ' + cutoff + ' — actuals are provisional (Data Pending).' });
    var seen = {}, all = invoices(c, m).slice();
    if (extra && extra.length) { all = all.concat(extra).map(function (x, i) { return [x, i]; }).sort(function (a, b) { return a[0].date < b[0].date ? -1 : a[0].date > b[0].date ? 1 : a[1] - b[1]; }).map(function (x) { return x[0]; }); }
    var Q = t.qual, cum = 0, qualified = false, everQ = false, qd = null, qinv = null, gross = 0, disc = 0, ret = 0, excl = 0, invCount = 0, days = {}, last = null;
    var allElig = 0, allGross = 0, allInv = {}, allSkus = {}, cumSeries = [];
    all.forEach(function (iv) {
      if (iv.post > rep && !iv.sim) return;                      // not yet posted at reporting date
      if (iv.post > cutoff && !iv.sim) return;                   // not yet received (sync gap)
      var reason = null;
      if (iv.dupOf || seen[iv.no]) reason = 'Duplicate invoice (same SAP document number) — ignored by idempotent load';
      else if (iv.late && closedM) reason = 'Posted ' + iv.post + ' after month closure — pending controlled adjustment';
      seen[iv.no] = 1;
      var rec = { iv: iv, lines: [], value: 0, excluded: reason };
      R.invoices.push(rec);
      if (reason) { iv.lines.forEach(function (l) { R.excluded.push({ iv: iv, l: l, reason: reason }); excl += l.net; }); return; }
      if (iv.type === 'INV') { invCount++; days[iv.date] = 1; last = iv.date; }
      var valid = [];
      iv.lines.forEach(function (l) {
        var lr = { iv: iv, l: l, line: lineOf(l.code, m), qual: 0, all: 0, focCases: 0, focSar: 0, status: 'Eligible', reason: '', rule: '' };
        if (l.unmapped) { lr.status = 'Excluded'; lr.reason = 'SKU code not mapped in SKU master'; excl += l.gross; R.excluded.push({ iv: iv, l: l, reason: lr.reason }); rec.lines.push(lr); R.lines.push(lr); return; }
        if (l.foc && pol.freeGoods === 'exclude') { lr.status = 'Excluded'; lr.reason = 'Free goods / promotional quantity excluded'; R.excluded.push({ iv: iv, l: l, reason: lr.reason }); rec.lines.push(lr); R.lines.push(lr); return; }
        if (l.net < 0) ret += -l.net; else { gross += l.gross; disc += l.disc; }
        var fl = lr.line && FL[lr.line];
        if (fl) { if (l.cases < 0) fl.ret += -l.cases; else fl.gross += l.cases; fl.net += l.cases; fl.actSar += l.net; fl.skus[l.code] = fl.skus[l.code] || { code: l.code, name: l.name, gross: 0, ret: 0, net: 0, elig: 0 }; var sk = fl.skus[l.code]; if (l.cases < 0) sk.ret += -l.cases; else sk.gross += l.cases; sk.net += l.cases; }
        else if (l.net > 0) allGross += l.net;
        valid.push(lr); rec.lines.push(lr); R.lines.push(lr);
      });
      var val = sum(valid, function (x) { return x.l.net; }); rec.value = val;
      var frac = 1;                                               // share of each line that goes to qualification
      if (Q > 0 && !qualified && val > 0 && cum + val >= Q - 1e-6) {
        var need = Q - cum;
        frac = pol.crossing === 'toQual' ? 1 : pol.crossing === 'toLoyalty' ? 0 : need / val;
        qualified = true; everQ = true; if (!qd) { qd = iv.date; qinv = iv.no; } rec.crossing = { need: need, frac: frac, before: cum };
      } else if (qualified && val >= 0) frac = 0;
      else if (qualified && val < 0) frac = 0;
      valid.forEach(function (lr) {
        var l = lr.l;
        lr.qual = l.net * frac; var loy = l.net - lr.qual;
        lr.rule = !Q ? 'No qualification target' : (frac === 1 ? 'Counts toward monthly qualification' : frac === 0 ? (pol.basis === 'incremental' ? 'Post-qualification: eligible for loyalty' : 'Post-qualification') : 'Crossing invoice — split pro-rata ' + (frac * 100).toFixed(2) + '% qualification / ' + ((1 - frac) * 100).toFixed(2) + '% loyalty');
        if (Q > 0 && (frac < 1 || pol.basis === 'retrospective')) {
          var fl = lr.line && FL[lr.line];
          if (fl) {
            var ec = pol.basis === 'retrospective' ? l.cases : l.cases * (1 - frac);
            var es = pol.basis === 'retrospective' ? l.net : loy;
            lr.focCases = ec; lr.focSar = es; fl.elig += ec; fl.eligSar += es; fl.skus[l.code].elig += ec;
            if (pol.focusedInAll && frac < 1) { lr.all = loy; allElig += loy; allInv[iv.no] = 1; allSkus[l.code] = 1; }
          } else if (frac < 1) { lr.all = loy; allElig += loy; allInv[iv.no] = 1; allSkus[l.code] = 1; }
          if (pol.basis === 'retrospective' && !fl && frac < 1) {/* already counted */ }
        }
      });
      cum += val;
      if (qualified && cum < Q - 1e-6) { qualified = false; R.reversal = { date: iv.date, no: iv.no, amount: -val }; }
      cumSeries.push([+iv.date.slice(8), cum]);
    });
    if (R.reversal && !qualified) R.exceptions.push({ k: 'reversal', msg: 'Qualification reversed by credit note ' + R.reversal.no + ' on ' + R.reversal.date + ' — net sales fell below the qualification target. Flagged for recalculation.' });
    if (everQ && qualified) R.reversal = null;
    if (pol.basis === 'retrospective' && Q > 0) { allElig = Math.max(0, cum - Q); }
    var net = cum;
    R.gross = gross; R.disc = disc; R.returns = ret; R.excl = excl; R.net = net; R.invCount = invCount; R.activeDays = Object.keys(days).length; R.lastInv = last;
    R.qualified = Q > 0 && net >= Q - 1e-6 && qualified; R.qualDate = R.qualified ? qd : null; R.qualInv = R.qualified ? qinv : null; R.cumSeries = cumSeries;
    if (R.excluded.length) R.exceptions.push({ k: 'data', msg: R.excluded.length + ' transaction line(s) excluded: ' + uniq(R.excluded.map(function (x) { return x.reason.split(' — ')[0]; })).join('; ') });
    R.allEligRaw = allElig; R.allGross = allGross; R.allInvoices = Object.keys(allInv).length; R.allSkus = Object.keys(allSkus).length;
    return finish(R, F, pol, t, extra);
  }
  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }

  function finish(R, F, pol, t, extra) {
    var per = R.period, Q = t.qual, has = per !== 'future' && R.assignedNow;
    var locked = !R.qualified;
    R.qualTarget = Q;
    if (has) {
      R.qualPct = Q > 0 ? R.net / Q : null;
      R.gap = Q > 0 ? Math.max(0, Q - R.net) : null;
      R.surplus = Q > 0 ? Math.max(0, R.net - Q) : null;
    }
    // ---- qualification status (independent dimension) ----
    var qs;
    if (!R.assignedNow) qs = 'Not Assigned';
    else if (per === 'future') qs = 'Upcoming';
    else if (t.missing) qs = 'Target Missing';
    else if (t.zero) qs = 'Zero Target';
    else if (!(Q > 0)) qs = 'Target Missing';
    else if (R.dataPending && !R.qualified) qs = 'Data Pending';
    else if (R.invCount === 0 && R.net <= 0) qs = per === 'completed' ? 'Not Qualified' : (state.scen.date[2] <= 1 ? 'Not Started' : 'No Sales');
    else if (R.qualified) qs = 'Qualified';
    else if (R.reversal) qs = 'Reversed';
    else if (per === 'completed') qs = 'Not Qualified';
    else if (R.qualPct >= pol.nearThreshold) qs = 'Near Qualification';
    else qs = 'In Progress';
    R.noSales = has && Q > 0 && R.invCount === 0 && !R.dataPending && !(per === 'current' && state.scen.date[2] <= 1);
    R.qStatus = qs;
    // ---- All SKU component ----
    var A = { target: R.eligible ? t.allT : 0, eligible: has && R.qualified ? R.allEligRaw : 0, activity: has ? R.allGross : 0, locked: locked, invoices: R.allInvoices || 0, skus: R.allSkus || 0 };
    A.pct = A.target > 0 && has ? A.eligible / A.target : null;
    A.gap = A.target > 0 ? Math.max(0, A.target - A.eligible) : null;
    A.excess = A.target > 0 ? Math.max(0, A.eligible - A.target) : null;
    A.recog = A.pct === null ? null : (pol.capAt100 ? Math.min(1, A.pct) : A.pct);
    A.status = !R.eligible ? 'N/A' : per === 'future' ? 'Upcoming' : locked ? 'Locked' : A.pct >= 1 ? 'Achieved' : A.eligible > 0 ? 'In Progress' : 'Not Started';
    R.all = A;
    // ---- Focused SKU component ----
    var Fo = { configured: F.length > 0, targetSar: R.eligible ? t.focT : 0, lines: F, locked: locked };
    F.forEach(function (l) {
      if (!R.qualified && has) { l.purchased = l.net; l.elig = 0; l.eligSar = 0; Object.keys(l.skus).forEach(function (k) { l.skus[k].elig = 0; }); }
      l.pct = has ? l.elig / l.targetCases : null;
      l.gapC = Math.max(0, l.targetCases - l.elig); l.excess = Math.max(0, l.elig - l.targetCases);
      l.status = per === 'future' ? 'Upcoming' : locked ? 'Locked' : l.pct >= 1 ? 'Achieved' : l.elig > 0 ? 'In Progress' : 'Not Started';
      l.skuList = Object.keys(l.skus).map(function (k) { return l.skus[k]; });
      if (l.group) l.codes.forEach(function (cd) { if (!l.skus[cd]) l.skuList.push({ code: cd, name: SKU[cd].name, gross: 0, ret: 0, net: 0, elig: 0 }); });
    });
    Fo.targetCases = sum(F, function (l) { return l.targetCases; });
    Fo.gross = sum(F, function (l) { return l.gross; }); Fo.ret = sum(F, function (l) { return l.ret; }); Fo.net = sum(F, function (l) { return l.net; });
    Fo.elig = sum(F, function (l) { return l.elig; });
    Fo.aggPct = has && Fo.targetCases ? Fo.elig / Fo.targetCases : null;
    Fo.achieved = F.filter(function (l) { return l.pct >= 1; }).length; Fo.total = F.length;
    Fo.sumGap = sum(F, function (l) { return l.gapC; });
    Fo.aggGap = Math.max(0, Fo.targetCases - Fo.elig);
    var ts = sum(F, function (l) { return l.targetSar; });
    Fo.weighted = !has || !ts ? null : pol.focusRule === 'aggregate' ? Math.min(1, Fo.aggPct) : sum(F, function (l) { return l.targetSar * (pol.focusRule === 'allOrNothing' ? (l.pct >= 1 ? 1 : 0) : Math.min(1, l.pct)); }) / ts;
    Fo.eligSar = sum(F, function (l) { return l.eligSar; });
    Fo.done = Fo.configured && has && (pol.focusAllRequired ? Fo.achieved === Fo.total : (pol.crossOffset ? Fo.aggPct >= 1 : Fo.weighted >= 1));
    Fo.status = !R.eligible ? 'N/A' : !Fo.configured ? (R.m > 2 ? 'Plan Pending' : 'Config Missing') : per === 'future' ? 'Upcoming' : locked ? 'Locked' : Fo.done ? 'Achieved' : Fo.elig > 0 ? 'In Progress' : 'Not Started';
    R.foc = Fo;
    // ---- overall ----
    R.overall = has && R.eligible && Fo.configured ? PROGRAM.allPct * (A.recog || 0) + PROGRAM.focPct * (Fo.weighted || 0) : (has && R.eligible && !Fo.configured ? null : null);
    R.full = R.qualified && A.pct >= 1 && Fo.done;
    // ---- rewards (demo rule from workbook wallets; unconfirmed partial-achievement rule) ----
    var q = Math.floor(R.m / 3), c = R.c, qlt = sum([0, 1, 2].map(function (i) { return c.lm[q * 3 + i]; }));
    var maxR = R.eligible && qlt > 0 ? c.wq[q] * (c.lm[R.m] / qlt) : 0;
    var rw = { max: maxR, allMax: maxR * PROGRAM.allPct, focMax: maxR * PROGRAM.focPct, earned: null, state: 'Planned' };
    if (!R.eligible) rw.state = 'Ineligible';
    else if (per === 'future') rw.state = 'Planned';
    else if (pol.rewardRule === 'pending') { rw.state = 'Calculation Pending'; }
    else {
      var allPart = R.qualified ? (pol.rewardRule === 'allOrNothing' ? (A.pct >= 1 ? 1 : 0) : (A.recog || 0)) : 0;
      var focPart = R.qualified && Fo.configured ? (pol.rewardRule === 'allOrNothing' ? (Fo.done ? 1 : 0) : (Fo.weighted || 0)) : 0;
      rw.allEarned = rw.allMax * allPart; rw.focEarned = Fo.configured ? rw.focMax * focPart : null;
      rw.earned = rw.allEarned + (rw.focEarned || 0);
      rw.focPending = !Fo.configured;
      var cl = R.closure, ap = state.approvals[c.c + '|' + R.m];
      rw.state = per === 'current' ? 'Provisional' : cl === 'Closed' ? (ap === 'Rejected' ? 'Reversed' : 'Approved') : ap === 'Approved' ? 'Approved' : 'Under Review';
      if (R.reversal) rw.state = 'Reversed';
    }
    rw.points = rw.earned && c.vpp ? rw.earned / c.vpp : 0;
    rw.potential = per === 'future' ? maxR : Math.max(0, maxR - (rw.earned || 0));
    R.reward = rw;
    // ---- projection (current month only) ----
    if (per === 'current' && Q > 0 && R.assignedNow) {
      var rd = state.scen.date[2], el = sellingDays(R.m, rd), tot = sellingDays(R.m, D_(R.m)), rem = tot - el;
      var avg = el > 0 ? R.net / el : 0, proj = R.net + avg * rem;
      var P = { elapsed: el, remaining: rem, avg: avg, required: rem > 0 ? (R.gap || 0) / rem : null, projected: proj, projPct: proj / Q, calendar: state.policy.excludeFridays ? 'Selling days (Fridays excluded)' : 'Calendar days (selling calendar not configured)' };
      P.reqCases = rem > 0 && Fo.configured ? Fo.sumGap / rem : null;
      if (R.qualified) { P.cls = 'Already Achieved'; P.why = 'Qualified on ' + R.qualDate + '.'; }
      else if (el < 3 || R.invCount < 2 || R.dataPending) { P.cls = 'Insufficient Data'; P.why = R.dataPending ? 'Depot sales feed is incomplete.' : 'Fewer than 3 elapsed days or 2 invoices.'; }
      else if (P.projPct >= pol.onTrack) { P.cls = 'On Track'; P.why = 'Projected ' + pct(P.projPct) + ' at the current run rate (SAR ' + fmt0(avg) + '/day vs SAR ' + fmt0(P.required || 0) + '/day required).'; }
      else if (P.projPct >= pol.atRisk) { P.cls = 'At Risk'; P.why = 'Projected ' + pct(P.projPct) + ': needs SAR ' + fmt0(P.required || 0) + '/day vs current SAR ' + fmt0(avg) + '/day.'; }
      else { P.cls = 'High Risk'; P.why = 'Projected only ' + pct(P.projPct) + ' of target at the current run rate.'; }
      if (rem === 0 && !R.qualified) { P.cls = R.qualPct >= 1 ? 'Already Achieved' : 'High Risk'; P.why = 'No selling days remain.'; }
      R.proj = P;
    }
    // ---- customer status (grid summary) ----
    var cs;
    if (!R.assignedNow) cs = 'Not Assigned';
    else if (per === 'future') cs = 'Upcoming';
    else if (t.missing) cs = 'Target Missing';
    else if (t.zero) cs = R.c.eligible ? 'Zero Target' : 'No Sales Plan';
    else if (!R.eligible) cs = R.qualified ? 'Plan Achieved' : (R.noSales ? 'No Sales' : 'Reward Ineligible');
    else if (R.full) cs = 'Fully Achieved';
    else if (R.qualified) cs = 'Loyalty Unlocked';
    else cs = qs;
    R.custStatus = cs;
    // ---- opportunity ----
    R.opp = opportunity(R);
    if (!extra) cache[R.c.c + '|' + R.m] = R;
    return R;
  }
  function D_(m) { return dim(m); }

  function opportunity(R) {
    var o = { qualGap: R.gap || 0, allGap: R.qualified || R.gap ? (R.all.gap || 0) : 0, skus: [], remainingSkus: 0, focGapSar: 0, potentialReward: R.reward.potential || 0, score: 0, actions: [] };
    if (R.period === 'future' || !R.eligible) return o;
    R.foc.lines.forEach(function (l) { if (l.gapC > 0.5) { o.skus.push({ name: l.name, cases: Math.ceil(l.gapC), sar: l.gapC * l.ppc }); o.focGapSar += l.gapC * l.ppc; } });
    o.remainingSkus = o.skus.length;
    o.additive = state.policy.basis === 'incremental' && !state.policy.focusedInAll;
    o.total = o.additive ? o.qualGap + o.allGap + o.focGapSar : Math.max(o.qualGap, o.allGap + o.focGapSar);
    if (!R.qualified && o.qualGap > 0) o.actions.push('Grow total sales by SAR ' + fmt0(o.qualGap) + ' to reach 100% qualification');
    if (o.allGap > 0) o.actions.push((R.qualified ? '' : 'After qualifying: ') + 'additional All SKU eligible sales of SAR ' + fmt0(o.allGap));
    o.skus.forEach(function (s) { o.actions.push(s.name + ': ' + fmtN(s.cases) + ' more cases'); });
    // ranking score (configurable weights live in UI; defaults here)
    var prox = R.qualPct ? clamp(R.qualPct, 0, 1) : 0, tierW = { Platinum: 1, Gold: 0.8, Silver: 0.6, Blue: 0.4, Red: 0 }[R.tier] || 0;
    var remD = R.proj ? R.proj.remaining : 0, days = dim(R.m);
    o.score = Math.round(100 * (0.35 * prox + 0.2 * (R.qualified ? 1 : 0) * (1 - Math.min(1, o.remainingSkus / 5)) + 0.2 * tierW + 0.15 * clamp(o.potentialReward / 50000, 0, 1) + 0.1 * (remD / days)));
    var why = [];
    if (!R.qualified && R.qualPct >= 0.9) why.push('within ' + pct(1 - R.qualPct) + ' of qualification');
    if (R.qualified && o.remainingSkus && o.remainingSkus <= 2) why.push('only ' + o.remainingSkus + ' Focused SKU(s) pending');
    if (o.potentialReward > 10000) why.push('SAR ' + fmt0(o.potentialReward) + ' unearned reward potential');
    if (tierW >= 0.8) why.push(R.tier + ' customer');
    o.why = why.join('; ') || 'Remaining opportunity this month';
    return o;
  }

  /* ---------- formatting shared with UI ---------- */
  function fmt0(x) { return x === null || x === undefined || isNaN(x) ? '—' : Math.round(x).toLocaleString('en-US'); }
  function fmt2(x) { return x === null || x === undefined || isNaN(x) ? '—' : (Math.round(x * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function fmtN(x) { return x === null || x === undefined || isNaN(x) ? '—' : Math.round(x).toLocaleString('en-US'); }
  function pct(x, d) { return x === null || x === undefined || isNaN(x) ? '—' : (x * 100).toFixed(d === undefined ? 1 : d) + '%'; }

  /* ---------- population helpers ---------- */
  function listCustomers(includeUnassigned) { return customers.filter(function (c) { return includeUnassigned || c.assigned; }); }
  function calcAll(m, includeUnassigned) { return listCustomers(includeUnassigned).map(function (c) { return calc(c, m); }); }

  /* ---------- aggregation (never averages percentages) ---------- */
  function agg(rows) {
    var a = { n: rows.length, eligible: 0, active: 0, target: 0, net: 0, qualified: 0, withTarget: 0, noSales: 0, full: 0, opp: 0, allT: 0, allE: 0, focTC: 0, focEC: 0, rewardMax: 0, earned: 0, pending: 0, missing: 0, lt: 0 };
    rows.forEach(function (R) {
      if (R.eligible) a.eligible++;
      if (R.invCount > 0) a.active++;
      if (R.qualTarget > 0) { a.target += R.qualTarget; a.withTarget++; if (R.period !== 'future') a.net += R.net || 0; }
      if (R.t.lt > 0) a.lt += R.t.lt;
      if (R.qualified) a.qualified++;
      if (R.noSales && R.period !== 'future') a.noSales++;
      if (R.full) a.full++;
      if (R.dataPending) a.pending++;
      if (R.t.missing) a.missing++;
      a.opp += R.opp && R.opp.total || 0;
      a.allT += R.all.target || 0; a.allE += R.all.eligible || 0;
      a.focTC += R.foc.targetCases || 0; a.focEC += R.foc.elig || 0;
      a.rewardMax += R.reward.max || 0; a.earned += R.reward.earned || 0;
    });
    a.ach = a.target ? a.net / a.target : null;                // Σ actual ÷ Σ target
    a.qrate = a.withTarget ? a.qualified / a.withTarget : null;
    a.allPct = a.allT ? a.allE / a.allT : null; a.focPct = a.focTC ? a.focEC / a.focTC : null;
    return a;
  }

  function reset() { cache = {}; cacheKey = ''; }
  return { WB: WB, MON: MON, MONL: MONL, PROGRAM: PROGRAM, SCENARIOS: SCENARIOS, DEFAULT_POLICY: DEFAULT_POLICY, customers: customers, byCode: byCode, depots: depots, regions: Object.keys(regions).sort(),
    SKU: SKU, FOCUS_LINES: FOCUS_LINES, GENERAL: GENERAL, DEMO: DEMO, state: state, calc: calc, calcAll: calcAll, agg: agg, invoices: invoices, targets: targets, focusPlan: focusPlan, lineOf: lineOf,
    period: period, closure: closure, curMonth: curMonth, repDate: repDate, dim: dim, ymd: ymd, tierAt: tierAt, hash: hash, rng: rng, sum: sum, clamp: clamp, uniq: uniq,
    fmt0: fmt0, fmt2: fmt2, fmtN: fmtN, pct: pct, reset: reset, listCustomers: listCustomers, sellingDays: sellingDays, REGION_OF: REGION_OF };
})();
