/* =====================================================================================
   UI core: state, persistence, router, shell, shared widgets, drawers, modals.
   Screens register with UI.route(name, {title, render(params) -> html, after(params)}).
   Clicks: data-act="name" (+ data-* args) → ACT[name](el, ev). Inputs: data-chg="name" → CHG[name](el, ev).
   ===================================================================================== */
'use strict';
var ACT = {}, CHG = {}, ROUTES = {};
var LS_KEY = 'sadafco-loyalty-2027-proto-v1';
var S = {                       // shared application state
  route: 'customers', params: [], month: 0, view: 'overview', sort: { k: 'qPct', d: -1 }, page: 1, size: 50, sel: {}, scroll: 0,
  f: { eligible: 'Eligible' }, kpi: '', smart: '', q: '',
  density: 'compact', hidden: {}, order: {}, colW: {}, savedViews: [], recentViews: [], recent: [],
  tab: 'monthly', collapsed: false, role: 'Loyalty Manager', tasks: [], disputes: [], audit: [], notesRead: 0,
  imports: [], targetRevisions: [], configVersions: [], redemptions: null, matrix: { metric: 'qual', page: 1 }, skuSel: null,
  weights: { prox: 35, skus: 20, tier: 20, reward: 15, days: 10 }, lastList: null, advOpen: false
};
var PERSIST = ['month', 'view', 'sort', 'size', 'f', 'density', 'hidden', 'order', 'colW', 'savedViews', 'recentViews', 'recent', 'tab', 'collapsed', 'role', 'tasks', 'disputes', 'audit',
  'imports', 'targetRevisions', 'configVersions', 'redemptions', 'weights', 'notesRead'];
function save() {
  try {
    var o = {}; PERSIST.forEach(function (k) { o[k] = S[k]; });
    o.scen = E.state.scen.id; o.policy = E.state.policy; o.closures = E.state.closures; o.approvals = E.state.approvals; o.adjustments = E.state.adjustments;
    localStorage.setItem(LS_KEY, JSON.stringify(o));
  } catch (e) { /* storage unavailable (private window) — the prototype still works without persistence */ }
}
function load() {
  try {
    var o = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); if (!o) return;
    PERSIST.forEach(function (k) { if (o[k] !== undefined) S[k] = o[k]; });
    if (o.scen && E.SCENARIOS[o.scen]) E.state.scen = E.SCENARIOS[o.scen];
    if (o.policy) E.state.policy = Object.assign({}, E.DEFAULT_POLICY, o.policy);
    E.state.closures = o.closures || {}; E.state.approvals = o.approvals || {}; E.state.adjustments = o.adjustments || {};
  } catch (e) { }
}

/* ---------- html helpers ---------- */
function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var f0 = E.fmt0, f2 = E.fmt2, fN = E.fmtN, pc = E.pct;
function sar(x) { return x === null || x === undefined || isNaN(x) ? '—' : f0(x); }
function dash() { return '<span class="mut">—</span>'; }
function pcls(x) { return x === null || x === undefined ? 'pc-n' : x >= 1 ? 'pc-g' : x >= 0.9 ? 'pc-a' : x >= 0.5 ? 'pc-a' : 'pc-r'; }
function pctH(x, period) { if (x === null || x === undefined || period === 'future') return dash(); var c = x >= 1 ? 'pc-g' : (period === 'completed' ? 'pc-r' : x >= 0.9 ? 'pc-a' : ''); return '<span class="' + c + '">' + pc(x) + '</span>'; }
function minibar(x) { if (x === null || x === undefined) return ''; var c = x >= 1 ? '' : x >= 0.9 ? 'a' : x >= 0.5 ? 'a' : 'r'; return '<span class="minibar"><i class="' + c + '" style="width:' + Math.min(100, x * 100) + '%"></i></span>'; }
function bar(x, opt) { opt = opt || {}; var w = x === null || x === undefined ? 0 : Math.min(100, x * 100 / (opt.max || 1)); var c = x >= 1 ? 'g' : opt.future ? 'n' : x >= 0.9 ? 'a' : opt.neutral ? '' : 'r';
  return '<div class="bar ' + (opt.big ? 'big' : '') + '"><i class="' + c + '" style="width:' + w + '%"></i>' + (opt.marker ? '<b style="left:' + (100 / (opt.max || 1)) + '%" title="100% qualification marker"></b>' : '') + '</div>'; }
var ICON = {
  grid: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>', users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  matrix: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>', box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.3 7 12 12l8.7-5M12 22V12"/>',
  map: '<path d="M1 6v16l7-4 8 4 7-4V2l-7 4-8-4-7 4z"/><path d="M8 2v16M16 6v16"/>', medal: '<circle cx="12" cy="8" r="6"/><path d="M15.5 13.5 17 22l-5-3-5 3 1.5-8.5"/>', bulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>', check: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  wallet: '<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>', stamp: '<path d="M5 22h14M19 15H5l1-5h12zM12 10V3"/>', hist: '<path d="M3 3v5h5"/><path d="M3.05 13A9 9 0 1 0 6 5.3L3 8"/><path d="M12 7v5l4 2"/>',
  cog: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68 1.65 1.65 0 0 0 10 3.17V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>', cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>', sync: '<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>', lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  unlock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>', bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0"/>', db: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
  calc: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 10h2M14 10h2M8 14h2M14 14h2M8 18h2M14 18h2"/>', menu: '<path d="M3 12h18M3 6h18M3 18h18"/>', chev: '<path d="m15 18-6-6 6-6"/>', chevr: '<path d="m9 18 6-6-6-6"/>',
  dash: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>', warn: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
  print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>', dl: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>', flask: '<path d="M9 2h6M10 2v6L4 20a1 1 0 0 0 .9 1.5h14.2A1 1 0 0 0 20 20L14 8V2"/>', task: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>', full: '<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>', cols: '<path d="M12 3v18M3 3h18v18H3z"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>', phone: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>'
};
function ic(n, s) { return '<svg viewBox="0 0 24 24" width="' + (s || 14) + '" height="' + (s || 14) + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON[n] || '') + '</svg>'; }
var STATUS_CLS = {
  'Qualified': 'p-g', 'Fully Achieved': 'p-g', 'Loyalty Unlocked': 'p-g', 'Achieved': 'p-g', 'Plan Achieved': 'p-g', 'Approved': 'p-g', 'Available': 'p-g', 'Completed': 'p-g', 'Closed': 'p-n', 'Already Achieved': 'p-g', 'On Track': 'p-g', 'Resolved': 'p-g', 'Complete': 'p-g', 'Redeemed': 'p-b', 'Published': 'p-g',
  'Near Qualification': 'p-a', 'In Progress': 'p-a', 'At Risk': 'p-a', 'Provisional': 'p-a', 'Under Review': 'p-a', 'Open': 'p-b', 'Data Pending': 'p-p', 'Pending': 'p-p', 'Not Started': 'p-n', 'Insufficient Data': 'p-n', 'Calculation Pending': 'p-p', 'Plan Pending': 'p-n',
  'Not Qualified': 'p-r', 'High Risk': 'p-r', 'Reversed': 'p-r', 'Target Missing': 'p-r', 'Config Missing': 'p-r', 'Overdue': 'p-r', 'Rejected': 'p-r', 'Expired': 'p-n', 'Cancelled': 'p-n',
  'No Sales': 'p-n', 'Upcoming': 'p-n', 'Locked': 'p-n', 'N/A': 'p-n', 'Zero Target': 'p-n', 'Reward Ineligible': 'p-n', 'No Sales Plan': 'p-n', 'Not Assigned': 'p-n', 'Planned': 'p-n', 'Ineligible': 'p-n', 'Not Open': 'p-n', 'Potential': 'p-b', 'Earned': 'p-g'
};
var STATUS_IC = { 'Qualified': '✓', 'Fully Achieved': '★', 'Loyalty Unlocked': '🔓', 'Achieved': '✓', 'Plan Achieved': '✓', 'Near Qualification': '◔', 'In Progress': '◑', 'Data Pending': '⟳', 'Not Qualified': '✕', 'High Risk': '▲', 'At Risk': '▲', 'Reversed': '↺',
  'Target Missing': '!', 'Config Missing': '!', 'No Sales': '∅', 'Upcoming': '📅', 'Locked': '🔒', 'Closed': '🔒', 'Zero Target': '0', 'Not Started': '○', 'On Track': '↗', 'Already Achieved': '✓', 'Overdue': '!', 'Reward Ineligible': '–', 'Provisional': '≈', 'Approved': '✓' };
function pill(s, title) { if (!s) return ''; return '<span class="pill ' + (STATUS_CLS[s] || 'p-n') + '"' + (title ? ' title="' + esc(title) + '"' : '') + '>' + (STATUS_IC[s] ? '<span aria-hidden="true">' + STATUS_IC[s] + '</span>' : '') + esc(s) + '</span>'; }
function tier(t) { return '<span class="tier t-' + esc(t) + '"><i></i>' + esc(t) + '</span>'; }
function src(kind, txt) { var m = { imp: 'Imported', ill: 'Illustrative', sim: 'Simulated', calc: 'Calculated', unc: 'Unconfirmed rule', dem: 'Demo mapping' }; return '<span class="src ' + kind + '" title="' + esc(txt || m[kind]) + '">' + m[kind] + '</span>'; }
function lockIc(locked) { return locked ? '<span class="lockbox mut">' + ic('lock', 12) + 'Locked</span>' : '<span class="lockbox" style="color:var(--g)">' + ic('unlock', 12) + 'Unlocked</span>'; }

/* ---------- toasts, modal, drawer ---------- */
function toast(msg) { var t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.getElementById('toasts').appendChild(t); setTimeout(function () { t.remove(); }, 3200); }
var drawerStack = [];
function drawer(title, body, foot, cls) {
  closeDrawer(true);
  var sh = document.createElement('div'); sh.className = 'shade'; sh.setAttribute('data-act', 'closeDrawer');
  var d = document.createElement('aside'); d.className = 'drawer ' + (cls || ''); d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', title);
  d.innerHTML = '<div class="dh"><h3>' + title + '</h3><button class="btn ghost" data-act="closeDrawer" aria-label="Close">' + ic('x') + '</button></div><div class="db">' + body + '</div>' + (foot ? '<div class="df">' + foot + '</div>' : '');
  document.body.appendChild(sh); document.body.appendChild(d); drawerStack = [sh, d];
  var fi = d.querySelector('input,select,textarea,button:not([data-act=closeDrawer])'); if (fi) setTimeout(function () { try { fi.focus(); } catch (e) { } }, 30);
  return d;
}
function closeDrawer() { drawerStack.forEach(function (x) { x.remove(); }); drawerStack = []; }
ACT.closeDrawer = function () { closeDrawer(); };
var modalEls = [];
function modal(title, body, foot, cls) {
  closeModal();
  var sh = document.createElement('div'); sh.className = 'shade m'; sh.setAttribute('data-act', 'closeModal');
  var d = document.createElement('div'); d.className = 'modal ' + (cls || ''); d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
  d.innerHTML = '<div class="dh"><h3>' + title + '</h3><button class="btn ghost" data-act="closeModal" aria-label="Close">' + ic('x') + '</button></div><div class="db">' + body + '</div>' + (foot ? '<div class="df">' + foot + '</div>' : '');
  document.body.appendChild(sh); document.body.appendChild(d); modalEls = [sh, d];
  var fi = d.querySelector('input,select,textarea'); if (fi) setTimeout(function () { try { fi.focus(); } catch (e) { } }, 30);
  return d;
}
function closeModal() { modalEls.forEach(function (x) { x.remove(); }); modalEls = []; }
ACT.closeModal = function () { closeModal(); };
function confirmBox(title, msg, okLabel, fn, danger) {
  modal(title, '<p style="margin:0 0 6px">' + msg + '</p>', '<button class="btn" data-act="closeModal">Cancel</button><button class="btn ' + (danger ? 'warn' : 'pri') + '" data-act="confirmOk">' + esc(okLabel) + '</button>');
  ACT.confirmOk = function () { closeModal(); fn(); };
}

/* ---------- audit ---------- */
function audit(action, detail, entity) {
  S.audit.unshift({ ts: new Date().toISOString(), rep: E.repDate(), user: S.role, action: action, detail: detail, entity: entity || '' });
  if (S.audit.length > 500) S.audit.length = 500; save();
}

/* ---------- CSV export ---------- */
function csvCell(v) { v = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
function download(name, text, type) { var b = new Blob([text], { type: type || 'text/csv;charset=utf-8' }); var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function exportCSV(name, header, rows) { download(name, '﻿' + [header].concat(rows).map(function (r) { return r.map(csvCell).join(','); }).join('\r\n')); toast('Exported ' + rows.length + ' rows → ' + name); }

/* ---------- router ---------- */
var UI = {
  route: function (name, def) { ROUTES[name] = def; },
  render: render
};
function go(h) { if (location.hash === '#/' + h) render(); else location.hash = '#/' + h; }
function parseHash() { var h = (location.hash || '#/customers').replace(/^#\/?/, ''); var p = h.split('/'); return { name: p[0] || 'customers', params: p.slice(1).map(decodeURIComponent) }; }
function render() {
  var r = parseHash(); var def = ROUTES[r.name] || ROUTES.customers;
  S.route = ROUTES[r.name] ? r.name : 'customers'; S.params = r.params;
  renderHeader(); renderSide();
  var main = document.getElementById('main');
  try { main.innerHTML = def.render(r.params); } catch (e) { console.error(e); main.innerHTML = '<div class="page"><div class="errbox">' + ic('warn') + '<div><b>Something went wrong rendering this screen.</b><br>' + esc(e.message) + '</div></div></div>'; }
  if (def.after) def.after(r.params);
  document.title = (def.title ? (typeof def.title === 'function' ? def.title(r.params) : def.title) + ' · ' : '') + 'SADAFCO Loyalty 2027';
}
function rerender() { var y = window.scrollY; render(); window.scrollTo(0, y); }

/* ---------- header ---------- */
var LOGO = window.LOGO || {};
function lastSync() {
  var d = E.state.scen.date, pend = E.state.scen.pendingDepots;
  var dt = new Date(Date.UTC(d[0], d[1], d[2], 2, 15)); var s = dt.toISOString().slice(0, 10) + ' 02:15';
  return { text: s, pending: pend, status: pend.length ? 'Partial' : 'Success' };
}
function notifications() {
  var n = [];
  var ls = lastSync(); if (ls.pending.length) n.push({ k: 'sync', t: 'SAP sync incomplete for depot ' + ls.pending.join(', '), go: 'sync' });
  var cm = E.curMonth();
  if (cm >= 0) { var rows = E.calcAll(cm); var miss = rows.filter(function (r) { return r.t.missing; }).length; if (miss) n.push({ k: 'tgt', t: miss + ' assigned customers have no monthly target for ' + E.MON[cm], go: 'customers', kpi: 'missing' });
    var rev = rows.filter(function (r) { return r.reversal; }).length; if (rev) n.push({ k: 'rev', t: rev + ' qualification reversal(s) need review', go: 'insights' }); }
  for (var m = 0; m < 12; m++) if (E.closure(m) === 'Under Review') n.push({ k: 'close', t: E.MONL[m] + ' 2027 is under month-end review', go: 'closure' });
  var od = S.tasks.filter(function (t) { return taskStatus(t) === 'Overdue'; }).length; if (od) n.push({ k: 'task', t: od + ' follow-up task(s) overdue', go: 'actions' });
  var dis = S.disputes.filter(function (d) { return d.status !== 'Resolved'; }).length; if (dis) n.push({ k: 'disp', t: dis + ' open customer dispute(s)', go: 'audit' });
  return n;
}
/** redemptions for the active scenario (admin.js generates them deterministically) */
function redList() { return typeof adRedemptions === 'function' ? adRedemptions() : []; }
function taskStatus(t) { if (t.status === 'Completed' || t.status === 'Cancelled') return t.status; return t.due < E.repDate() ? 'Overdue' : t.status; }
function renderHeader() {
  var sc = E.state.scen, ls = lastSync(), d = E.repDate(), n = notifications();
  var fresh = ls.pending.length ? 'am' : '';
  document.getElementById('hdr').innerHTML =
    '<button class="ib" data-act="toggleSide" aria-label="Toggle navigation">' + ic('menu', 16) + '</button>' +
    '<div class="brand">' + (LOGO.saudia ? '<img src="' + LOGO.saudia + '" alt="Saudia">' : '<b>SADAFCO</b>') + '<div class="ttl"><b>SADAFCO Loyalty 2027</b><span>Loyalty Management &amp; Sales Acceleration</span></div></div>' +
    '<div class="chip hide-s" title="Only one active loyalty program at a time"><span class="dot"></span>Loyalty Program 2027 · Active</div>' +
    '<div class="chip" title="Reporting date (demo scenario)">' + ic('cal', 12) + ' Reporting date <b>' + d + '</b></div>' +
    '<div class="chip hide-s" title="' + (ls.pending.length ? 'Partial: depot ' + ls.pending.join(', ') + ' not received' : 'All depots received') + '"><span class="dot ' + fresh + '"></span>SAP sync ' + ls.text + (ls.pending.length ? ' · partial' : '') + '</div>' +
    '<span class="demo-tag" title="Planning data from the 2027 workbook; sales transactions are simulated">DEMO DATA</span>' +
    '<label class="row sm hide-s" style="color:#b9c6da">Scenario <select data-chg="scenario" aria-label="Demo scenario">' + Object.keys(E.SCENARIOS).map(function (k, i) { var s = E.SCENARIOS[k]; return '<option value="' + k + '"' + (s === sc ? ' selected' : '') + '>' + (i + 1) + '. ' + s.name + ' (' + E.ymd(s.date[0], s.date[1], s.date[2]) + ')</option>'; }).join('') + '</select></label>' +
    '<button class="ib" data-act="resetDemo" title="Reset demo to the original deterministic dataset">' + ic('sync', 14) + '<span class="hide-s">Reset</span></button>' +
    '<span class="sp-auto"></span>' +
    '<button class="ib" data-act="openSources" title="Data sources & assumptions">' + ic('db', 16) + '</button>' +
    '<button class="ib" data-act="openPolicy" title="Calculation policy">' + ic('calc', 16) + '</button>' +
    '<button class="ib" data-act="openNotes" title="Notifications">' + ic('bell', 16) + (n.length > S.notesRead ? '<span class="badge">' + n.length + '</span>' : '') + '</button>' +
    '<button class="ib" data-act="openSettings" title="Settings">' + ic('cog', 16) + '</button>' +
    '<button class="ib" data-act="openUser" title="Signed-in user (demo role)"><span style="width:24px;height:24px;border-radius:50%;background:#2c4a7a;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:11px">' + S.role.split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2) + '</span><span class="hide-s">' + esc(S.role) + '</span></button>' +
    (LOGO.winit ? '<img class="winit hide-s" src="' + LOGO.winit + '" alt="Powered by WINIT" title="Powered by WINIT">' : '<span class="sm">Powered by WINIT</span>');
}
var NAV = [
  ['Loyalty Management', [['overview', 'Program Overview', 'dash'], ['customers', 'Customer Performance', 'users'], ['matrix', 'Annual Performance Matrix', 'matrix'], ['skus', 'Focused SKU Performance', 'box'], ['regions', 'Region & Depot Performance', 'map'], ['tiers', 'Membership Tier Performance', 'medal']]],
  ['Intelligence & Actions', [['insights', 'Smart Insights', 'bulb'], ['opps', 'Sales Opportunities', 'target'], ['actions', 'Action Center', 'task']]],
  ['Rewards Management', [['rewards', 'Rewards & Wallet', 'wallet'], ['approval', 'Reward Approval', 'stamp'], ['redemptions', 'Redemption History', 'hist']]],
  ['Administration', [['config', 'Program Configuration', 'cog'], ['assignment', 'Customer Assignment', 'users'], ['targets', 'Monthly Target Management', 'upload'], ['focusconfig', 'Focused SKU Configuration', 'box'], ['sync', 'Data Synchronization', 'sync'], ['closure', 'Month-End Closure', 'lock'], ['audit', 'Audit History', 'hist']]]
];
function renderSide() {
  var cur = S.route === 'c' ? 'customers' : S.route;
  document.getElementById('side').innerHTML = '<div class="tog"><button class="btn ghost sm" data-act="toggleSide" title="Collapse / expand">' + ic(S.collapsed ? 'chevr' : 'chev') + '</button></div>' +
    NAV.map(function (s) { return '<div class="sec"><h6>' + s[0] + '</h6>' + s[1].map(function (it) { return '<a class="nv' + (cur === it[0] ? ' on' : '') + '" href="#/' + it[0] + '" title="' + it[1] + '">' + ic(it[2], 15) + '<span>' + it[1] + '</span></a>'; }).join('') + '</div>'; }).join('') +
    '<div class="sec" style="padding:10px 14px"><span class="xs mut">Prototype v1.0 · ' + E.PROGRAM.version + '</span></div>';
  document.body.classList.toggle('collapsed', !!S.collapsed);
  document.body.classList.toggle('comfy', S.density === 'comfortable');
}
ACT.toggleSide = function () { S.collapsed = !S.collapsed; save(); renderSide(); };
CHG.scenario = function (el) {
  E.state.scen = E.SCENARIOS[el.value]; E.reset();
  var cm = E.curMonth(); S.month = cm >= 0 ? cm : 0; S.page = 1; audit('Scenario changed', E.state.scen.name + ' · reporting date ' + E.repDate());
  save(); toast('Scenario: ' + E.state.scen.name + ' — ' + E.state.scen.note); rerender();
};
ACT.resetDemo = function () {
  confirmBox('Reset demo', 'Restore the original deterministic dataset and clear all prototype state (tasks, disputes, approvals, closures, imports, saved views, policy changes)?', 'Reset demo', function () {
    try { localStorage.removeItem(LS_KEY); } catch (e) { }
    location.hash = '#/customers'; location.reload();
  }, true);
};

/* ---------- notifications / user / settings ---------- */
ACT.openNotes = function () {
  var n = notifications(); S.notesRead = n.length; save(); renderHeader();
  drawer('Notifications', n.length ? n.map(function (x, i) { return '<div class="card" style="margin-bottom:6px"><div class="bd row sp"><span>' + esc(x.t) + '</span><button class="btn sm" data-act="noteGo" data-i="' + i + '">Open</button></div></div>'; }).join('') : '<div class="empty">No notifications.</div>', '', 'narrow');
  ACT.noteGo = function (el) { var x = n[+el.dataset.i]; closeDrawer(); if (x.kpi) { S.kpi = x.kpi; S.page = 1; } go(x.go); };
};
ACT.openUser = function () {
  var roles = ['Loyalty Manager', 'National Sales Manager', 'Regional Sales Manager — Central', 'Finance Manager', 'System Administrator'];
  modal('Signed-in user (demo)', '<p class="sm mut" style="margin-top:0">Switch the demo role to show role-based behaviour. The Regional Sales Manager role is restricted to the Central region; Finance can approve rewards; only the Loyalty Manager / Administrator can close months. <b>Prototype only — not production security.</b></p>' +
    roles.map(function (r) { return '<label class="row" style="padding:4px 0"><input type="radio" name="role" value="' + esc(r) + '"' + (S.role === r ? ' checked' : '') + '> ' + esc(r) + '</label>'; }).join(''),
    '<button class="btn" data-act="closeModal">Cancel</button><button class="btn pri" data-act="setRole">Switch role</button>');
};
ACT.setRole = function () { var v = document.querySelector('input[name=role]:checked'); if (v) { S.role = v.value; audit('Role switched', S.role); save(); closeModal(); toast('Now acting as ' + S.role); rerender(); } };
function regionScope() { return /Regional Sales Manager — (\w+)/.test(S.role) ? RegExp.$1 : null; }
function can(action) {
  var r = S.role;
  if (action === 'close') return r === 'Loyalty Manager' || r === 'System Administrator';
  if (action === 'approve') return r === 'Finance Manager' || r === 'Loyalty Manager';
  if (action === 'config') return r === 'System Administrator' || r === 'Loyalty Manager';
  return true;
}
ACT.openSettings = function () {
  modal('Settings', '<div class="col"><label class="f">Grid density<div class="seg"><button data-act="setDensity" data-v="compact" class="' + (S.density === 'compact' ? 'on' : '') + '">Compact (28px rows)</button><button data-act="setDensity" data-v="comfortable" class="' + (S.density !== 'compact' ? 'on' : '') + '">Comfortable</button></div></label>' +
    '<label class="f">Default page size<select class="inp" data-chg="pageSize">' + [25, 50, 100].map(function (n) { return '<option' + (S.size === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>' +
    '<label class="f">Language<select class="inp" disabled><option>English (default)</option><option>العربية — prepared for future RTL release</option></select></label>' +
    '<div class="note">Keyboard: <span class="kbd">/</span> search · <span class="kbd">[</span> <span class="kbd">]</span> previous / next month · <span class="kbd">Alt</span>+<span class="kbd">←</span>/<span class="kbd">→</span> previous / next customer (scorecard) · <span class="kbd">Esc</span> close panels. Shortcuts are ignored while typing.</div></div>',
    '<button class="btn pri" data-act="closeModal">Done</button>');
};
ACT.setDensity = function (el) { S.density = el.dataset.v; save(); closeModal(); rerender(); };
CHG.pageSize = function (el) { S.size = +el.value; S.page = 1; save(); rerender(); };

/* ---------- Data sources & assumptions drawer ---------- */
ACT.openSources = function () {
  var a = E.customers.length, asg = E.customers.filter(function (c) { return c.assigned; }).length, el = E.customers.filter(function (c) { return c.eligible; }).length;
  var body = '<div class="col">' +
    '<div class="card"><div class="hd">Source workbook ' + src('imp') + '</div><div class="bd sm">Sadafco 2027 Loyalty Calculator — new plan 2026 FINAL draft 1. Extracted ' + E.WB.generated + ' (Customer Summary, Source Data, Focused SKU Dummy, Focused SKU Cases, Reward Rules, Tier Summary, Sheet2, Data Sources).</div></div>' +
    '<table class="t"><tr><th>Data</th><th>Classification</th><th>Detail</th></tr>' +
    [['Customer master (code, name, depot)', 'imp', a + ' customer records (Customer Summary / Source Data)'],
     ['Membership tier', 'imp', 'One tier per customer for 2027 (Platinum ≥15M, Gold ≥5M, Silver ≥1M, Blue, Red) — Customer Summary col C'],
     ['2027 baseline target (annual)', 'imp', 'Customer Summary col D; monthly baseline = annual × base-period month share (Source Data Nov-25→Oct-26)'],
     ['Monthly loyalty sales target', 'imp', "Customer Summary \"Add'l target Jan…Dec\" (unrounded)"],
     ['Monthly qualification target', 'calc', 'Loyalty target ÷ 6% (brief rule). Workbook monthly baseline shown alongside; differences > 5% are flagged, never overwritten.'],
     ['All SKU 20% / Focused SKU 80%', 'imp', 'Customer Summary split row 3'],
     ['Focused SKU SAR & case targets', 'ill', 'Focused SKU Dummy / Focused SKU Cases — workbook marks them "Dummy illustration only"; Q1 2027 only (Jan–Mar). Not extrapolated to Apr–Dec.'],
     ['SAR per case (Q1 2026 avg)', 'imp', 'Sheet2 S33:S44 — used to convert cases ↔ SAR'],
     ['1L WM SKU group', 'imp', '8 item codes: 1021P, 1011MU, 1011BB, 1011M, 1011MBB, 1030, 1021, 1023 (Data Sources)'],
     ['Reward wallet (annual & Q1–Q4)', 'imp', 'Customer Summary cols K–M, AX–BA; value per point by tier (Reward Rules, scaled to SAR 4.6M budget)'],
     ['Reward at partial achievement', 'unc', 'Proportional to component achievement (demo assumption, switchable in Calculation Policy)'],
     ['Program assignment', 'dem', 'Assigned = positive 2027 baseline (' + asg + '); reward-eligible = loyalty target > 0 (' + el + '). The workbook does not flag assignment explicitly.'],
     ['Region, salesman, supervisor, channel', 'dem', 'Region-to-depot mapping and sales team are demonstration values — not authoritative SADAFCO mappings'],
     ['Non-focused SKUs (D-codes)', 'dem', 'Illustrative item codes and prices for the All SKU range'],
     ['Invoices, returns, credit notes', 'sim', 'Deterministic simulation (seeded by customer + month). Same inputs → same results. No invoice is dated after the reporting date.'],
     ['Demo exceptions', 'sim', 'Missing targets (4 customers Feb–Mar), missing Focused SKU plan (3 customers Jan), 2 qualification reversals, late joiners, removals, a tier change, unmapped SKUs, duplicate & late-posted invoices, Najran depot sync gap']
    ].map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + src(r[1]) + '</td><td class="sm" style="white-space:normal">' + r[2] + '</td></tr>'; }).join('') + '</table>' +
    '<div class="card"><div class="hd">Prototype limitations</div><div class="bd sm"><ul style="margin:0;padding-left:16px"><li>No live SAP / WINIT SFA connection; synchronisation, notifications and task assignment are simulated in the browser.</li><li>Role switching demonstrates behaviour only — it is not production security.</li><li>State (tasks, approvals, closures, imports) is kept in this browser (local storage). Use Reset to restore the original dataset.</li><li>Unconfirmed business rules are configurable in the Calculation Policy drawer and must be confirmed by SADAFCO.</li></ul></div></div></div>';
  drawer('Data sources & assumptions', body, '<button class="btn pri" data-act="closeDrawer">Close</button>', 'wide');
};

/* ---------- Calculation policy drawer ---------- */
var POLICY_DEF = [
  ['qualTargetSource', 'Monthly qualification target', [['derived', 'Loyalty target ÷ 6% (brief)'], ['baseline', 'Workbook 2027 monthly baseline']], 'Which value is the mandatory monthly target.'],
  ['basis', 'Loyalty purchases counted', [['incremental', 'Only after qualification (incremental)'], ['retrospective', 'Focused cases bought any time count once qualified']], 'Whether loyalty sales are incremental to the qualification target, or retrospective.'],
  ['focusedInAll', 'Focused SKU sales also count toward All SKU', [[false, 'No — mutually exclusive'], [true, 'Yes — overlap allowed']], 'Overlap between All SKU and Focused SKU contributions.'],
  ['crossing', 'Invoice crossing the qualification threshold', [['prorata', 'Split every line pro-rata'], ['toQual', 'Whole invoice to qualification'], ['toLoyalty', 'Whole invoice to loyalty']], 'How the threshold-crossing invoice and its line quantities are allocated.'],
  ['focusRule', 'Focused SKU reward-weighted achievement', [['proportional', 'Per SKU, capped 100%, weighted by allocated SAR'], ['allOrNothing', 'Only SKUs at 100% count'], ['aggregate', 'Aggregate volume (cases)']], 'Partial Focused SKU achievement & weighting.'],
  ['focusAllRequired', 'Focused component achieved when', [[true, 'Every Focused SKU reaches 100%'], [false, 'Weighted achievement reaches 100%']], 'Whether all individual SKUs must reach 100%.'],
  ['crossOffset', 'Excess in one SKU offsets another', [[false, 'No'], [true, 'Yes (aggregate)']], 'Cross-SKU offset of excess cases.'],
  ['rewardRule', 'Reward at partial achievement', [['proportional', 'Proportional (demo)'], ['allOrNothing', 'Only at 100% per component'], ['pending', 'Calculation Pending (not confirmed)']], 'Reward recognition rule.'],
  ['capAt100', 'Reward-recognised achievement capped at 100%', [[true, 'Yes'], [false, 'No']], 'Actual achievement above 100% is still shown.'],
  ['nearThreshold', 'Near Qualification threshold', [[0.9, '90%'], [0.95, '95%'], [0.97, '97%']], 'Status threshold.'],
  ['atRisk', 'Projection: "At Risk" below', [[0.85, 'On Track ≥100%, At Risk ≥85%'], [0.9, 'On Track ≥100%, At Risk ≥90%']], 'Run-rate classification thresholds.'],
  ['excludeFridays', 'Selling calendar', [[false, 'Calendar days (no SADAFCO calendar configured)'], [true, 'Exclude Fridays']], 'Elapsed / remaining selling days.']
];
var POLICY_FIXED = [['VAT', 'Sales values exclude VAT'], ['Discounts', 'Invoice line net = gross − discount (deducted once)'], ['Free goods', 'Free / promotional quantities excluded from value and cases'],
  ['Returns & credit notes', 'Reduce net sales in the month posted; a return that drops sales below target reverses qualification and is flagged'], ['Late-posted invoices', 'Included in open months; after closure they are excluded and flagged for controlled adjustment'],
  ['Customer-group consolidation', 'Not consolidated — each sold-to account is measured on its own'], ['Tier changes', 'Effective-dated; the tier applicable to the historical month is used'], ['Target revisions', 'Versioned with effective date; history preserved'],
  ['Carry-forward of excess', 'Not carried forward'], ['Calculation frequency', 'Monthly; quarterly wallet from workbook'], ['Reward expiry', 'Not configured in workbook — Calculation Pending'], ['Qualification reversal', 'Allowed while the month is open; flagged for review']];
ACT.openPolicy = function () {
  var p = E.state.policy;
  var body = '<div class="warnbox">' + ic('warn') + '<div><b>Demonstration assumptions — not SADAFCO-approved business rules.</b> Every screen uses this one policy; changing it recalculates all screens consistently.</div></div>' +
    '<table class="t" style="margin-top:8px"><tr><th>Rule</th><th>Current setting</th><th></th></tr>' + POLICY_DEF.map(function (d) {
      return '<tr><td style="white-space:normal"><b>' + d[1] + '</b><div class="xs mut">' + d[3] + '</div></td><td><select class="inp" data-chg="policy" data-k="' + d[0] + '">' + d[2].map(function (o) { return '<option value="' + o[0] + '"' + (String(p[d[0]]) === String(o[0]) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></td><td>' + (String(p[d[0]]) === String(E.DEFAULT_POLICY[d[0]]) ? '<span class="xs mut">default</span>' : '<span class="pill p-a">changed</span>') + '</td></tr>';
    }).join('') + '</table>' +
    '<h4 style="margin:12px 0 4px">Fixed demonstration rules</h4><table class="t">' + POLICY_FIXED.map(function (r) { return '<tr><td><b>' + r[0] + '</b></td><td style="white-space:normal">' + r[1] + ' ' + src('unc') + '</td></tr>'; }).join('') + '</table>' +
    '<h4 style="margin:12px 0 4px">Formulas</h4><div class="note" style="line-height:1.6">Qualification target = Loyalty target ÷ 0.06 · Achievement % = Net eligible sales ÷ Target · Gap = max(0, Target − Net) · Surplus = max(0, Net − Target)<br>All SKU target = Loyalty × 20% · Focused SKU target = Loyalty × 80% · SKU achievement = Eligible cases ÷ Target cases (no cross-SKU offset)<br>Overall completion = 20% × All SKU (recognised) + 80% × Focused reward-weighted · Aggregates = Σ actual ÷ Σ target (never averaged percentages)</div>';
  drawer('Calculation policy', body, '<button class="btn" data-act="policyDefault">Restore defaults</button><button class="btn pri" data-act="closeDrawer">Done</button>', 'wide');
};
CHG.policy = function (el) {
  var k = el.dataset.k, v = el.value; v = v === 'true' ? true : v === 'false' ? false : isNaN(+v) || v === '' ? v : +v;
  var old = E.state.policy[k]; E.state.policy[k] = v; E.reset(); audit('Calculation policy changed', k + ': ' + old + ' → ' + v + ' (recalculated all screens)');
  save(); toast('Policy updated — all screens recalculated'); var y = document.querySelector('.drawer .db').scrollTop; rerender(); ACT.openPolicy(); document.querySelector('.drawer .db').scrollTop = y;
};
ACT.policyDefault = function () { E.state.policy = Object.assign({}, E.DEFAULT_POLICY); E.reset(); audit('Calculation policy reset', 'Defaults restored'); save(); rerender(); ACT.openPolicy(); };

/* ---------- month navigator (list screens) ---------- */
function monthNav(sel, opts) {
  opts = opts || {}; var cm = E.curMonth();
  return '<div class="mnav" role="tablist" aria-label="Month">' +
    '<select class="inp" style="border:0" aria-label="Year" data-chg="year"><option>2027</option><option disabled>2026 (no program)</option></select><span class="sepv"></span>' +
    '<button class="m" data-act="mPrev" title="Previous month ([)" ' + (sel <= 0 ? 'disabled' : '') + '>‹</button>' +
    E.MON.map(function (m, i) { var p = E.period(i), cl = E.closure(i); return '<button class="m' + (i === sel ? ' on' : '') + (i === cm ? ' cur' : '') + '" role="tab" aria-selected="' + (i === sel) + '" data-act="setMonth" data-m="' + i + '">' + m + '<span class="k">' + (cl === 'Closed' ? '🔒 closed' : cl === 'Under Review' ? 'review' : p === 'current' ? 'current' : p === 'future' ? 'plan' : 'done') + '</span></button>'; }).join('') +
    '<button class="m" data-act="mNext" title="Next month (])" ' + (sel >= 11 ? 'disabled' : '') + '>›</button><span class="sepv"></span>' +
    '<button class="m" data-act="mCurrent" ' + (cm < 0 ? 'disabled title="Program has not started at this reporting date"' : '') + '>Current<span class="k">month</span></button>' +
    (opts.annual !== false ? '<button class="m" data-act="goAnnual">Annual<span class="k">view</span></button>' : '') + '</div>';
}
ACT.setMonth = function (el) { S.month = +el.dataset.m; S.page = 1; save(); rerender(); };
ACT.mPrev = function () { if (S.month > 0) { S.month--; S.page = 1; save(); rerender(); } };
ACT.mNext = function () { if (S.month < 11) { S.month++; S.page = 1; save(); rerender(); } };
ACT.mCurrent = function () { var c = E.curMonth(); if (c >= 0) { S.month = c; S.page = 1; save(); rerender(); } };
ACT.goAnnual = function () { go('matrix'); };

/* ---------- small SVG charts ---------- */
function lineChart(series, opt) {
  // series: [{pts:[[x,y]], color, dash, label}], opt: {w,h,xmax,ymax,hlines:[{y,label,color}], vlines:[{x,label}]}
  var w = opt.w || 520, h = opt.h || 150, pl = 54, pr = 10, pt = 10, pb = 20, xm = opt.xmax || 31, ym = opt.ymax || 1;
  function X(x) { return pl + (w - pl - pr) * x / xm; } function Y(y) { return pt + (h - pt - pb) * (1 - y / ym); }
  var g = '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="' + h + '" role="img" aria-label="' + esc(opt.label || 'chart') + '">';
  for (var i = 0; i <= 4; i++) { var yy = ym * i / 4; g += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + Y(yy) + '" y2="' + Y(yy) + '" stroke="#eef1f5"/><text x="' + (pl - 5) + '" y="' + (Y(yy) + 3) + '" font-size="9.5" fill="#7a8699" text-anchor="end">' + (yy >= 1e6 ? (yy / 1e6).toFixed(1) + 'M' : yy >= 1e3 ? Math.round(yy / 1e3) + 'k' : Math.round(yy)) + '</text>'; }
  [1, 5, 10, 15, 20, 25, xm].forEach(function (d) { if (d <= xm) g += '<text x="' + X(d) + '" y="' + (h - 5) + '" font-size="9.5" fill="#7a8699" text-anchor="middle">' + d + '</text>'; });
  (opt.hlines || []).forEach(function (l) { g += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + Y(l.y) + '" y2="' + Y(l.y) + '" stroke="' + l.color + '" stroke-dasharray="4 3" stroke-width="1.5"/><text x="' + (w - pr - 2) + '" y="' + (Y(l.y) - 3) + '" font-size="9.5" fill="' + l.color + '" text-anchor="end">' + esc(l.label) + '</text>'; });
  (opt.vlines || []).forEach(function (l) { g += '<line x1="' + X(l.x) + '" x2="' + X(l.x) + '" y1="' + pt + '" y2="' + (h - pb) + '" stroke="' + (l.color || '#1d7a46') + '" stroke-dasharray="2 2"/><text x="' + (X(l.x) + 3) + '" y="' + (pt + 9) + '" font-size="9.5" fill="' + (l.color || '#1d7a46') + '">' + esc(l.label) + '</text>'; });
  series.forEach(function (s) { if (!s.pts.length) return; g += '<polyline fill="none" stroke="' + s.color + '" stroke-width="2" ' + (s.dash ? 'stroke-dasharray="5 4"' : '') + ' points="' + s.pts.map(function (p) { return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join(' ') + '"/>';
    if (!s.dash) s.pts.forEach(function (p) { g += '<circle cx="' + X(p[0]) + '" cy="' + Y(p[1]) + '" r="2.2" fill="' + s.color + '"><title>Day ' + p[0] + ': SAR ' + f0(p[1]) + '</title></circle>'; }); });
  return g + '</svg>';
}
function barChart(items, opt) { // items [{label, v, v2, color}]
  opt = opt || {}; var w = opt.w || 520, h = opt.h || 140, pb = 18, pt = 8, max = opt.max || Math.max.apply(null, items.map(function (i) { return Math.max(i.v || 0, i.v2 || 0); }).concat([1]));
  var bw = (w - 20) / items.length;
  var g = '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="' + h + '" role="img" aria-label="' + esc(opt.label || 'bar chart') + '">';
  items.forEach(function (it, i) { var x = 10 + i * bw, hh = (h - pb - pt) * (it.v || 0) / max, h2 = (h - pb - pt) * (it.v2 || 0) / max;
    if (it.v2 !== undefined) g += '<rect x="' + (x + bw * 0.15) + '" y="' + (h - pb - h2) + '" width="' + (bw * 0.7) + '" height="' + h2 + '" fill="#dfe6f1" rx="2"><title>' + esc(it.label) + ' target: ' + f0(it.v2) + '</title></rect>';
    g += '<rect x="' + (x + bw * 0.28) + '" y="' + (h - pb - hh) + '" width="' + (bw * 0.44) + '" height="' + hh + '" fill="' + (it.color || '#1f5fbf') + '" rx="2"><title>' + esc(it.label) + ': ' + (opt.pct ? pc(it.v) : f0(it.v)) + '</title></rect>';
    g += '<text x="' + (x + bw / 2) + '" y="' + (h - 5) + '" font-size="9.5" text-anchor="middle" fill="#7a8699">' + esc(it.label) + '</text>'; });
  return g + '</svg>';
}

/* ---------- global events ---------- */
document.addEventListener('click', function (ev) {
  var el = ev.target.closest('[data-act]'); if (!el) { closePops(ev); return; }
  if (el.disabled) return;
  var fn = ACT[el.dataset.act]; if (fn) { if (el.tagName === 'A') ev.preventDefault(); fn(el, ev); }
  closePops(ev);
});
function closePops(ev) { document.querySelectorAll('.pop').forEach(function (p) { if (!p.parentNode.contains(ev.target)) p.remove(); }); }
document.addEventListener('change', function (ev) { var el = ev.target.closest('[data-chg]'); if (el && CHG[el.dataset.chg]) CHG[el.dataset.chg](el, ev); });
document.addEventListener('input', function (ev) { var el = ev.target.closest('[data-inp]'); if (el && CHG[el.dataset.inp]) CHG[el.dataset.inp](el, ev); });
document.addEventListener('keydown', function (ev) {
  var typing = /INPUT|TEXTAREA|SELECT/.test((ev.target.tagName || '')) || ev.target.isContentEditable;
  if (ev.key === 'Escape') { if (modalEls.length) closeModal(); else if (drawerStack.length) closeDrawer(); else if (document.body.classList.contains('fullgrid')) { document.body.classList.remove('fullgrid'); } return; }
  if (typing) return;
  if (ev.key === '/') { var s = document.querySelector('[data-search]'); if (s) { ev.preventDefault(); s.focus(); } }
  if (ev.key === '[' && ACT.keyPrevMonth) ACT.keyPrevMonth();
  if (ev.key === ']' && ACT.keyNextMonth) ACT.keyNextMonth();
  if (ev.altKey && ev.key === 'ArrowLeft' && S.route === 'c') { ev.preventDefault(); ACT.prevCust && ACT.prevCust(); }
  if (ev.altKey && ev.key === 'ArrowRight' && S.route === 'c') { ev.preventDefault(); ACT.nextCust && ACT.nextCust(); }
});
ACT.keyPrevMonth = function () { if (S.route === 'c') { var m = +S.params[1]; if (m > 0) openCustomer(S.params[0], m - 1, S.params[2]); } else if (S.month > 0) ACT.mPrev(); };
ACT.keyNextMonth = function () { if (S.route === 'c') { var m = +S.params[1]; if (m < 11) openCustomer(S.params[0], m + 1, S.params[2]); } else if (S.month < 11) ACT.mNext(); };
window.addEventListener('hashchange', function () { closeDrawer(); render(); if (S.route !== 'customers') window.scrollTo(0, 0); });

function openCustomer(code, m, tab) {
  if (S.route === 'customers') { var gw = document.querySelector('.gridwrap'); S.scroll = gw ? gw.scrollTop : 0; S.winScroll = window.scrollY; }
  S.recent = [code].concat(S.recent.filter(function (x) { return x !== code; })).slice(0, 8); save();
  go('c/' + code + '/' + (m === undefined ? S.month : m) + '/' + (tab || S.tab || 'monthly'));
}
function boot() {
  load();
  if (E.curMonth() >= 0 && S.month === undefined) S.month = E.curMonth();
  render();
}
