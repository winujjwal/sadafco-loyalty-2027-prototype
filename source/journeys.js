// Mandatory end-to-end journeys (brief §38) against the built single-file prototype.
const { chromium } = require('/Users/winit/Documents/WINIT_Claude/Sadafco_loyalty/admin-portal/tests/e2e/node_modules/playwright');
const assert = require('node:assert/strict');
const file = 'file://' + process.argv[2];
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage(); const errs = [], res = [];
  p.on('pageerror', (e) => errs.push(e.message));
  const ok = async (n, f) => { try { await f(); res.push('PASS ' + n); } catch (e) { res.push('FAIL ' + n + ' — ' + String(e.message).replace(/\s+/g, ' ').slice(0, 700)); } };
  const hash = (h) => p.evaluate((x) => { location.hash = '#/' + x; }, h).then(() => p.waitForTimeout(350));
  const scen = async (v) => { await p.selectOption('#hdr select', v); await p.waitForTimeout(400); };
  const main = () => p.locator('#main').innerText();
  await p.goto(file); await p.waitForSelector('table.g');
  await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await p.waitForSelector('table.g');

  await ok('J1 performance review: Jan, Platinum, Riyadh → MARSAA → focused group expand → invoices', async () => {
    await scen('s4'); await hash('customers'); await p.click('.mnav [data-m="0"]');
    await p.click('[data-act=openDD][data-k=tier]'); await p.check('.pop input[value=Platinum]'); await p.click('.pop [data-act=ddDone]');
    await p.click('[data-act=openDD][data-k=depot]'); await p.check('.pop input[value=Riyadh]'); await p.click('.pop [data-act=ddDone]');
    await p.click('.cname:has-text("MARSAA")'); await p.waitForSelector('.schead');
    assert.match(await main(), /104\.9%/); assert.match(await main(), /2 of 5/);
    await p.click('[data-act=expandSku]:has-text("8 codes")'); assert.match(await main(), /1011BB/);
    await p.click('.vtabs [data-t=invoices]'); assert.match(await main(), /Reconciliation bridge/); assert.match(await main(), /reconciles/);
  });
  await ok('J2 one-click month navigation keeps tab; future month shows no actuals', async () => {
    await hash('c/43000382/0/focused'); await p.click('.mstrip [data-m="1"]'); assert.match(p.url(), /43000382\/1\/focused/);
    await p.click('.mstrip [data-m="3"]'); assert.match(await main(), /not extrapolated/);
    await p.click('.mstrip [data-m="0"]'); assert.match(p.url(), /\/0\/focused/);
  });
  await ok('J3 next customer stays in filtered list, keeps month & tab, back keeps filters', async () => {
    await hash('customers'); const first = await p.locator('table.g tbody tr').first().getAttribute('data-c');
    await p.locator('table.g tbody tr').first().locator('.cname').click(); await p.click('.vtabs [data-t=annual]');
    const pos = await p.locator('.schead .who .sm.b').innerText(); assert.match(pos, /^1 of/);
    await p.click('[data-act=nextCust]'); assert.match(p.url(), /\/0\/annual/); assert.notEqual(p.url().split('/c/')[1].split('/')[0], first);
    await p.click('[data-act=scBack]'); assert.match(await p.locator('.chips').innerText(), /Platinum/);
  });
  await ok('J4 no-sales filter → customer with zero sales, locked components, no invoices', async () => {
    await p.click('[data-act=clearAll]'); await scen('s2'); await hash('customers'); await p.click('[data-act=kpi][data-k=noSales]');
    const n = await p.locator('table.g tbody tr[data-c]').count(); assert.ok(n > 0, 'no rows');
    await p.locator('table.g tbody tr[data-c] .cname').first().click(); await p.waitForSelector('.schead'); await p.click('.vtabs [data-t=monthly]'); const t = await main();
    assert.match(t, /No purchases yet this month/); assert.match(t, /Locked/); await p.click('.vtabs [data-t=invoices]'); assert.match(await main(), /No invoices/);
  });
  await ok('J5 pre-launch: Feb shows plans, no actuals, Upcoming', async () => {
    await scen('s1'); await hash('customers'); await p.click('[data-act=rmChip][data-k=_kpi]').catch(() => {}); await p.click('.mnav [data-m="1"]');
    const t = await main(); assert.match(t, /future period/); assert.match(t, /Upcoming/);
    await p.locator('table.g tbody tr[data-c] .cname').first().click(); await p.waitForSelector('.schead'); await p.click('.vtabs [data-t=monthly]'); assert.match(await main(), /upcoming period/i); assert.match(await main(), /Focused SKU achievement/);
  });
  await ok('J6 insight “missing only one Focused SKU” → customer → follow-up task', async () => {
    await scen('s2'); await hash('insights'); await p.locator('.ins[data-id=missOne]').click(); await p.waitForSelector('table.g');
    assert.match(await p.locator('.chips').innerText(), /Missing only one/); await p.locator('table.g tbody tr[data-c] .cname').first().click(); await p.waitForSelector('.schead'); await p.click('.vtabs [data-t=monthly]');
    assert.match(await main(), /requires \d/); await p.click('.schead [data-act=newTask]'); await p.click('[data-act=tkSave]');
    await hash('actions'); assert.ok((await main()).length > 0); const tasks = await p.evaluate(() => S.tasks.length); assert.ok(tasks >= 1);
  });
  await ok('J7 data exception: missing target / data pending show exact exception, no invalid maths', async () => {
    await scen('s4'); await hash('customers'); await p.click('[data-act=clearAll]'); await p.click('.mnav [data-m="1"]'); await p.click('[data-act=kpiMore]'); await p.click('[data-act=kpi][data-k=missing]');
    await p.locator('table.g tbody tr[data-c] .cname').first().click(); const t = await main(); assert.match(t, /Monthly loyalty target not configured/); assert.doesNotMatch(t, /NaN|Infinity/);
  });
  await ok('J8 reconciliation: actual value → invoices drawer → bridge reconciles', async () => {
    await hash('c/43000382/0/monthly'); await p.locator('.scbody a[data-act=openTrace]').first().click(); await p.waitForSelector('.drawer');
    assert.match(await p.locator('.drawer').innerText(), /reconciles/); await p.click('[data-act=traceFull]'); assert.match(p.url(), /invoices/);
  });
  await ok('J9 annual tab → click month opens that month scorecard', async () => {
    await hash('c/43000382/0/annual'); await p.click('tr[data-act=annOpen][data-m="1"]'); assert.match(p.url(), /43000382\/1\/monthly/);
  });
  await ok('J10 annual matrix → Platinum → click cell opens scorecard for that month', async () => {
    await hash('matrix'); const cell = p.locator('td.cell[data-act]').first(); await cell.click(); await p.waitForTimeout(300); assert.match(p.url(), /#\/c\/\d+\/\d+\/monthly/);
  });
  await ok('J11 what-if: minimum purchase → qualified + all SKUs; actual unchanged', async () => {
    await scen('s2'); await hash('customers'); await p.click('[data-act=clearAll]'); await p.click('.vtabs [data-v=foc]');
    const code = await p.evaluate(() => { const r = E.calcAll(0).find((x) => x.eligible && x.foc.configured && !x.qualified && x.qualPct > 0.4 && !x.dataPending); return r.c.c; });
    await hash('c/' + code + '/0/monthly'); const before = await p.evaluate((c) => E.calc(E.byCode[c], 0).net, code);
    await p.click('.schead [data-act=whatIf]'); await p.click('[data-act=wiMin]'); const d = await p.locator('.drawer').innerText();
    assert.match(d, /Fully Achieved/); await p.click('[data-act=wiRecBtn]'); assert.match(await p.locator('.drawer').innerText(), /Proposed purchase/);
    await p.click('[data-act=wiReset]'); const after = await p.evaluate((c) => E.calc(E.byCode[c], 0).net, code); assert.equal(after, before);
    await p.keyboard.press('Escape');
  });
  await ok('J12 month-end closure: close Jan, read-only afterwards', async () => {
    await scen('s3'); await hash('closure'); const t = await main(); assert.match(t, /January/);
    await p.evaluate(() => { E.state.closures[0] = 'Closed'; E.reset(); save(); }); await hash('c/43000382/0/monthly'); assert.match(await main(), /is closed/);
  });
  await ok('J13 natural language: Platinum in Riyadh missing only one Focused SKU → chips', async () => {
    await scen('s4'); await hash('customers'); await p.click('[data-act=openNL]'); await p.fill('#nlq', 'Show me Platinum customers in Riyadh missing only one Focused SKU'); await p.click('[data-act=runNL]');
    const ch = await p.locator('.chips').innerText(); assert.match(ch, /Platinum/); assert.match(ch, /Riyadh/); assert.match(ch, /Missing only one/);
  });
  await ok('Calc: Σ actual ÷ Σ target KPI equals footer; future months never 0%', async () => {
    await hash('customers'); await p.click('[data-act=clearAll]'); await p.click('.vtabs [data-v=overview]'); await p.click('.mnav [data-m="1"]');
    const k = await p.locator('.kpi').nth(4).locator('.v').innerText(); const f = await p.locator('tfoot tr.t2 td').nth(await p.evaluate(() => viewCols().findIndex((c) => c.k === 'qPct') + 1)).innerText(); assert.equal(k, f);
    await p.click('.mnav [data-m="6"]'); assert.doesNotMatch(await p.locator('table.g tbody').innerText(), /\b0\.0%/);
  });
  await ok('Policy change recalculates every screen', async () => {
    const a = await p.evaluate(() => E.calc(E.byCode['43000382'], 0).foc.elig); await p.evaluate(() => { E.state.policy.basis = 'retrospective'; E.reset(); });
    const b2 = await p.evaluate(() => E.calc(E.byCode['43000382'], 0).foc.elig); assert.ok(b2 > a); await p.evaluate(() => { E.state.policy.basis = 'incremental'; E.reset(); });
  });
  console.log(res.join('\n')); console.log(errs.length ? 'PAGE ERRORS:\n' + [...new Set(errs)].join('\n') : 'no page errors'); await b.close();
})();
