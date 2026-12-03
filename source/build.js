// Bundles the prototype into ONE self-contained HTML file (no network needed).
const fs = require('fs'), path = require('path');
const S = path.join(__dirname, 'src'), out = process.argv[2] || path.join(__dirname, '..', 'index.html');
const rd = (f) => fs.readFileSync(path.join(S, f), 'utf8');
const b64 = (f) => 'data:image/png;base64,' + fs.readFileSync(path.join(S, f)).toString('base64');
const mods = ['engine.js', 'core.js', 'grid.js', 'scorecard.js', 'analytics.js', 'intel.js', 'admin.js'].filter((f) => fs.existsSync(path.join(S, f)));
const js = mods.map((f) => '/* ===== ' + f + ' ===== */\n' + rd(f)).join('\n');
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SADAFCO Loyalty 2027 — Loyalty Management & Sales Acceleration (Prototype)</title>
<meta name="description" content="Interactive prototype · SADAFCO Loyalty Program 2027 · Powered by WINIT">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>${rd('app.css')}</style></head>
<body><header id="hdr"></header><nav id="side" aria-label="Main navigation"></nav><main id="main"></main><div id="toasts" aria-live="polite"></div><div id="printarea"></div>
<script>window.WB=${rd('data.json')};window.LOGO={saudia:"${b64('saudia-logo.png')}",winit:"${b64('winit-logo.png')}"};</script>
<script>${js}
boot();</script></body></html>`;
fs.writeFileSync(out, html); console.log('built', out, (html.length / 1024).toFixed(0) + ' KB', 'modules:', mods.join(', '));
