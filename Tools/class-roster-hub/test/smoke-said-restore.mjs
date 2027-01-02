// smoke-said-restore.mjs: a tick 'the same student' of 006 (AI-513) and the files and lines it can leave by: 009's backup, its restore and its year-end
// rollover, and 006's own transfer to another device. All of it through the real pages; one tool for each of the four rules reads the class afterwards.
//
//   node Tools/class-roster-hub/test/smoke-said-restore.mjs   (npm run test:said-restore; port 11952)
//
// A file is about the day it was made, and the lists it meets may be of another day: a tick out of a file proves nothing, and the tools ask, as they did
// before AI-513. Invented children only.
import { serve, launch, prepPage, settle, downloadText } from '../../board-check/harness.mjs';
import { hands } from './_hub-hands.mjs';
import { picker } from './_picker-hands.mjs';
import { tenTools } from './_ten-tools.mjs';
const PORT = 11952, BASE = `http://127.0.0.1:${PORT}`, server = await serve(PORT), browser = await launch(), OLD = 'Tom Ek', NEW = 'Tom B. Ek', REST = ['Ada Ruiz', 'Ben Ott', 'Mia Kim', 'Kai Day'], FOUR = ['001', '002', '124', '068'];
let passed = 0, failed = 0;
const ok = (c, t) => { if (c) passed++; else { failed++; console.log('  FAIL ' + t); } return c; };
const eq = (a, b, t) => ok(JSON.stringify(a) === JSON.stringify(b), `${t} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const errs = [], watch = p => { p.on('pageerror', e => errs.push(p.url().split('/').pop() + ': ' + e.message)); return p; };

async function files() {
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 }), ctx = page.context(), tab = async () => watch(await ctx.newPage()), H = await hands(page, BASE), K = picker(await tab(), BASE), B = await tab();
  await B.addInitScript(() => { window.showSaveFilePicker = undefined; });
  await H.go(); await H.make('P1', [OLD, ...REST], { [OLD]: ['Tommy', '', false] }); const four = await tenTools(browser, BASE, tab, 'P1', OLD, REST[0], FOUR);
  const store = () => page.evaluate(() => JSON.stringify(localStorage)), close = async () => { for (const p of ctx.pages()) if (p !== page) await p.goto('about:blank'); };
  const back = async s => { await close(); await page.goto(BASE + '/manifest.json'); await page.evaluate(s => { localStorage.clear(); for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, v); }, s); };
  const hub = async () => { await B.goto(BASE + '/Tools/009-backup-restore.html'); await B.waitForSelector('#downloadBtn'); await settle(B, 400); };
  const backup = async () => { await hub(); const t = await downloadText(B, '#downloadBtn', { what: 'the backup' }); await B.goto('about:blank'); return t; };
  /* what = the tools whose rows stay ticked, or a test for them */
  const restore = async (file, what, mode = 'replace') => {
    await hub(); await B.setInputFiles('#fileInput', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(file) }); await B.waitForSelector('.restore-grp-check'); await settle(B, 200); await B.check(`input[name="restoreMode"][value="${mode}"]`); await settle(B, 200);
    const on = await B.evaluate(w => [...document.querySelectorAll('.restore-grp-check')].map(c => { const t = c.closest('li').textContent, y = w === 'all' ? true : w.not ? !w.not.some(n => t.includes(n)) : w.some(n => t.includes(n)); if (c.checked !== y) c.click(); return y; }).filter(Boolean).length, what); ok(on > 0, 'something is ticked to restore');
    await B.click('#restoreBtn'); await B.waitForFunction(() => /^Restored/.test(document.body.innerText.match(/Restored \d+ item[^\n]*/)?.[0] || '')); await settle(B, 100); await B.goto('about:blank');
  };
  const see = async (what, want) => { for (const t of FOUR) { const [asks, whose] = await four[t](), n = whose.split(',').filter(Boolean); if (want === 'stays') ok(n.length && n.every(x => x === OLD), `${what}: ${t} keeps it under the old name (${whose})`); else ok(asks && n.length && n.every(x => x === want), `${what}: ${t} asks, and nothing has moved (${asks ? 'asked' : 'did not ask'}, it is ${whose}'s)`); } };
  const before = await store(), file0 = await backup();
  await H.reload(); await H('open', 'P1'); await H.over(OLD, NEW); await H('save'); await H('answer', [true]); const mended = await store(), file1 = await backup(), LISTS = ['Class Roster Hub', 'Name Picker'];
  ok(!file0.includes('mended') && /mended/.test(file1), 'the backup holds all of 006, the tick too');

  for (const t of FOUR) { const [asks, whose] = await four[t](); ok(!asks && whose.split(',').every(x => x === NEW), `${t} follows the tick`); }
  await restore(file0, LISTS); await see('an older backup of the lists, made before the name was mended', NEW);
  await back(before); await restore(file1, LISTS); await see('a newer backup of the lists, made after it', OLD);
  await back(before); await restore(file1, LISTS, 'merge'); await see('... put together with what is here', OLD);
  await back(mended); await K.save('P1', [...REST, NEW]); await restore(file1, ['Class Roster Hub']); await see('the Name Picker has another child of the new name, and the records of 006 come back', OLD);
  await back(mended); await K.save('P1', REST, [NEW, ...REST]); await restore(file1, ['Class Roster Hub']); await see('... on the very same line', OLD);
  await back(mended); await K.save('P1', REST, [NEW, ...REST]); await restore(file1, ['Name Picker']); await see('... and only the lists of that day come back', OLD);
  await back(before); await K.save('P1', REST, [OLD, ...REST]); await restore(file0, ['Class Roster Hub']); await H.go(); await H('open', 'P1'); await H.over(OLD, NEW); await H('save'); await H('answer', [true]); await see('another child of the OLD name came by the Name Picker, the records of 006 come back, and that child is mended', OLD);
  /* the marks of the file and those of here are both kept: a file with marks of another class must not take Tom's away */
  await back(mended); await H.go(); await H.make('P2', ['Zoe Li', 'Sam Cole', 'Leo Poe'], {}); await K.save('P2', ['Leo Poe', 'Sam Cole', 'Zoe Li'], ['Zoe Li', 'Sam Cole', 'Leo Poe']); const file2 = await backup(); ok(/np_ticks_off/.test(file2), 'the backup holds the marks');
  await K.save('P1', REST, [NEW, ...REST]); await restore(file2, ['Name Picker']); await see('another child on the same line, and a file with the marks of another class comes back', OLD);
  /* ... and where hardly anything is free they do not fill the store */
  await back(mended); await page.evaluate(() => { let lo = 0, hi = 6e6; const set = n => { try { localStorage.setItem('FILL', 'x'.repeat(n)); return true; } catch { return false; } }; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (set(m)) lo = m; else hi = m; } localStorage.setItem('FILL', 'x'.repeat(lo - 120)); });
  await restore(JSON.stringify((f => { f.data = { np_rosters: f.data.np_rosters, np_ticks_off: '{"s1":"' + 'abcdefg '.repeat(11) + 'x"}' }; return f; })(JSON.parse(file1))), ['Name Picker']); await H.go(); ok(await page.evaluate(() => document.body.innerText.includes('P1')), 'a restore into a nearly full store: the next page has the classes');
  await back(mended); await page.evaluate(() => { for (const k of Object.keys(localStorage)) localStorage.removeItem(k); }); await restore(file1, 'all'); await see('another computer, with everything out of the file', OLD);

  /* the year is ended with 009, and the archive of it comes back over the new lists */
  await back(mended); await K.save('P1', REST, [NEW, ...REST]); ok(await page.evaluate(() => !!localStorage.getItem('np_ticks_off')), 'the Name Picker has marked him'); await hub(); await B.waitForSelector('#roTabsOkBtn:not([hidden])', { timeout: 10000 }); await B.click('#roTabsOkBtn'); await settle(B, 300);
  const year = await downloadText(B, '#roSaveBtn', { what: 'the year archive' }); await B.waitForFunction(() => !document.getElementById('roCheckFile').disabled); await B.setInputFiles('#roCheckFile', { name: 'year.json', mimeType: 'application/json', buffer: Buffer.from(year) });
  await B.waitForSelector('#roReview .ro-table', { timeout: 10000 }); await settle(B, 300); await B.click('#roClearBtn'); await B.waitForFunction(() => !JSON.parse(localStorage.getItem('np_rosters') || '{}').P1?.length, null, { timeout: 15000 }); await settle(B, 800); await B.goto('about:blank');
  ok(!/Tom|mended/.test(await page.evaluate(() => localStorage.getItem('np_rosters') + localStorage.getItem('crh_students_v1') + localStorage.getItem('hall-pass-log-sections'))), 'the year is ended: no name and no tick is left'); eq(await page.evaluate(() => localStorage.getItem('np_ticks_off')), null, '... and no mark');
  const empty = await store();
  await K.save('P1', [NEW, ...REST]); await restore(year, { not: ['Name Picker'] }); await see('a new year: a child of the new name on the same line of a new list, and last year comes back without the lists', OLD);
  await back(empty); await H.go(); await H('open', 'P1'); await H('text', [NEW, 'Zed Oak', 'Nia Fox']); await H('save'); await settle(page, 40); await restore(year, { not: LISTS }); await see('a new year in 006, a child of the new name in it, and the tools of last year come back', 'stays');
  await back(empty); await restore(year, 'all'); await see('last year is put back whole', OLD);
  await ctx.close();
}

/* 006's own transfer: what is sent has nothing of the ticks, and what is received is not believed */
async function transfer() {
  const a = watch(await prepPage(browser, BASE, { width: 1280, height: 900 })), b = watch(await prepPage(browser, BASE, { width: 1280, height: 900 })), A = await hands(a, BASE), R = await hands(b, BASE);
  const wait = (p, s) => p.waitForFunction(s => document.querySelector(s) && document.querySelector(s).value.length > 10, s, { timeout: 20000 }).then(() => p.$eval(s, e => e.value));
  const send = async honest => {
    await A.go(); await R.go(); await b.evaluate(() => localStorage.clear()); await R.reload();
    await a.evaluate(() => { window.__sent = []; const f = RTCDataChannel.prototype.send; RTCDataChannel.prototype.send = function (x) { window.__sent.push(typeof x === 'string' ? x : ''); return f.call(this, x); }; });
    if (!honest) await a.evaluate(() => { window.LeaveAsk.hub.clean = x => JSON.parse(JSON.stringify(x)); });      // the sender is a page that does not take them out
    await a.click('#handoffBtn'); await a.click('#handoffStartSendBtn'); const offer = await wait(a, '#handoffOfferText'); await b.click('#handoffBtn'); await b.click('#handoffStartReceiveBtn'); await b.fill('#handoffOfferInput', offer); await b.click('#handoffCreateAnswerBtn');
    await a.fill('#handoffAnswerInput', await wait(b, '#handoffAnswerText')); await a.click('#handoffConnectBtn'); await b.waitForSelector('#handoffStepApply', { state: 'visible', timeout: 20000 }); const sent = await a.evaluate(() => window.__sent.join(''));
    await b.click('#handoffApplyBtn'); await settle(b, 400); return [sent, await b.evaluate(() => JSON.stringify(localStorage))];
  };
  await A.go(); await A.make('P1', [OLD, ...REST], { [OLD]: ['Tommy', '', false] }); await A.over(OLD, NEW); await A('save'); await A('answer', [true]); ok(/mended/.test(await a.evaluate(() => localStorage.getItem('crh_students_v1'))), 'the tick is stored here');
  let [sent, got] = await send(true); ok(sent.includes(NEW), 'the class is sent'); ok(!sent.includes('mended') && !sent.includes(OLD), 'the transfer: neither the tick nor the earlier name is in what is sent'); ok(got.includes(NEW) && !got.includes('mended'), '... nor on the other device');
  [sent, got] = await send(false); ok(sent.includes('mended'), '(a sender that leaves it in)'); ok(got.includes(NEW) && !got.includes('mended'), 'the transfer: it is not taken from what is received');
  await a.context().close(); await b.context().close();
}
try { if (process.env.ONLY !== 'transfer') await files(); if (process.env.ONLY !== 'files') await transfer(); eq(errs, [], 'no page error'); } catch (e) { failed++; console.log('  FAIL threw: ' + String(e.stack || e).split('\n').slice(0, 6).join('\n')); }
await browser.close(); await server.close();
console.log(`smoke-said-restore: ${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
