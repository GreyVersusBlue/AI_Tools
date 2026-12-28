// smoke-name-tabs.mjs: two tabs of 001, 008, 013 or 033, and 005 or 010 writing the same store, no longer overwrite each other (AI-504).
//
//   node Tools/roster/test/smoke-name-tabs.mjs   (npm run test:name-tabs; port 11751)
//
// Until AI-504 each tab wrote the whole section as it had read it. 'deaf' is a tab that hears no storage event: a press comes first.
// Two tabs can be two processes, and a write reaches the other one a moment later: nothing here presses in both within that moment.
// Random turns in two tabs: TABS=2 with smoke-name-fuzz.mjs.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';
import { TOOLS, open, hub } from './_names.mjs';

const PORT = 11751, BASE = `http://127.0.0.1:${PORT}`, ONLY = process.env.ONLY || '';
let passed = 0, failed = 0;
const sorted = v => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v);
const ok = (c, label) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(sorted(a)) === JSON.stringify(sorted(b)), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const server = await serve(PORT), browser = await launch();
const P1 = [['a1', 'Tom Ek'], ['a2', 'Ada Byron'], ['a3', 'Kai Oduya']];

async function block(label, f, tools = Object.keys(TOOLS)) {
  for (const id of tools) {
    const name = `${id} ${label}`; if (ONLY && !name.includes(ONLY)) continue;
    const page = await prepPage(browser, BASE, { width: 1280, height: 900 }), errors = [], T = TOOLS[id];
    const tab = async (p, deaf) => {
      p.setDefaultTimeout(6000); p.on('pageerror', e => errors.push(String(e)));
      if (deaf) await p.addInitScript(() => window.addEventListener('storage', e => e.stopImmediatePropagation(), true));
      await open(p, BASE, id); const D = (g, ...a) => p.evaluate(([g, a]) => window.D[g](...a), [g, a]); return { p, D };
    };
    try {
      const A = await tab(page); await hub(page, { P1 }); await page.goto(BASE + '/Tools/' + T.file); await A.D('load', 'P1');
      const X = { T, id, A, tab: deaf => page.context().newPage().then(p => tab(p, deaf)), ok: (c, l) => ok(c, `${name}: ${l}`), eq: (a, b, l) => eq(a, b, `${name}: ${l}`),
        marks: () => page.evaluate(() => { const o = {}; Object.entries(window.D.marks(Object.values(window.D.sets())[0])).forEach(([m, l]) => { o[m] = l.join(); }); return o; }) };
      await f(X, A);
    } catch (e) { failed++; console.log(`  FAIL ${name} threw: ${String(e.stack).split('\n').slice(0, 3).join(' ')}`); }
    eq(errors, [], name + ': no page errors'); await page.context().close();
  }
}
const count = X => (X.id === '013' ? '.s-note' : X.id === '033' ? '#studentList' : '#activityFeed .activity-item');

for (const deaf of [false, true]) await block(deaf ? 'two tabs, one hears nothing' : 'two tabs', async (X, A) => {
  const B = await X.tab(deaf);
  await A.D('record', 'Tom Ek', 'm1a'); await settle(B.p, 80);
  await B.D('record', 'Kai Oduya', 'm2b'); await settle(A.p, 80); await A.D('record', 'Ada Byron', 'm3a'); await settle(B.p, 80); await B.D('record', 'Tom Ek', 'm4b');
  X.eq(await X.marks(), { m1a: 'Tom Ek', m2b: 'Kai Oduya', m3a: 'Ada Byron', m4b: 'Tom Ek' }, 'every record of both');
  await settle(A.p, 100);
  if (X.id === '013') X.eq(await A.p.$$eval('.s-note', l => l.map(e => e.value)), ['m1a m4b', 'm3a', 'm2b'], 'the first tab shows them'); else X.ok(/m4b|2 log|Tom Ek/.test(await A.p.innerText(count(X))), 'the first tab shows them');
  /* the list changed over there: a press on the old one does nothing but show the new one */
  await A.D('type', ['Ada Byron', 'Kai Oduya', 'Zoe Lind']); await A.D('answer', 'keep'); await settle(B.p, 80);
  if (deaf) {
    await B.D('record', 'Ada Byron', 'm5b').catch(() => {}); X.ok(/This class was changed in another tab, so nothing was done just now/.test(await B.D('said')), 'the list is another one: the press is not carried out, and it is said'); if (X.id !== '001') X.eq((await X.marks()).m5b, undefined, '... nothing recorded');      // in 001 the chip is the press, and the card after it counts
    X.ok(/Zoe Lind/.test(await B.p.inputValue(X.T.box)), '... and the new list is there');
  } else { await settle(B.p, 80); X.ok(/Zoe Lind/.test(await B.p.inputValue(X.T.box)), 'the new list is there'); }
  await B.D('record', 'Ada Byron', 'm6b'); X.eq((await X.marks()).m6b, 'Ada Byron', 'the next press counts');
  /* renamed over there */
  await settle(A.p, 80); await A.D('rename', 'Period 9'); await settle(B.p, 80); if (deaf) await B.D('record', 'Kai Oduya', 'm7b').catch(() => {});
  X.eq([await B.D('now'), Object.keys(await A.p.evaluate(() => window.D.sets()))], ['Period 9', ['Period 9']], 'renamed over there: this tab follows, and there is one section');
  X.ok(/was renamed or deleted in another tab/.test(await B.D('said')), '... and says so');
});

await block('half written', async (X, A) => {
  const B = await X.tab(), p = A.p;
  if (X.id === '008') { await p.fill('#teamGiveLabel', 'tidy'); await p.fill('#goalValue', '4'); await p.click('.student-card[data-name="Ada Byron"]', { modifiers: ['Shift'] }); }
  if (X.id === '001') await p.fill('#rangeFrom', '2026-01-05');
  if (X.id === '033') { await p.click('.student-item >> nth=0'); await p.fill('#entryBook', 'Holes'); await p.fill('#entryPages', '12'); await p.fill('#noteText', 'half a note'); await p.click('#bulkDetails summary'); /* the toggle event is its own task and redraws the table: type after it */ await settle(p, 120); await p.fill('#bulkTableBody tr >> nth=1 >> [data-f=pages]', '9'); await p.fill('#rosterInput', 'Tom Ek\nAda Byron\nKai Oduya\nNew'); }
  if (X.id === '013') { await p.fill('.s-note >> nth=0', 'half a'); }
  await B.D('record', 'Kai Oduya', 'm1b'); await settle(p, 120);
  if (X.id === '008') { X.eq(await p.evaluate(() => [document.getElementById('teamGiveLabel').value, document.getElementById('goalValue').value, document.querySelectorAll('.student-card.picked').length]), ['tidy', '4', 1], 'typed text and ticks stay'); await p.mouse.click(5, 5); await settle(p, 150); }
  if (X.id === '001') X.eq(await p.inputValue('#rangeFrom'), '2026-01-05', 'the date stays');
  if (X.id === '033') {
    await p.focus('#dashBtn'); await settle(p, 150);
    X.eq(await p.evaluate(() => ['entryBook', 'entryPages', 'noteText', 'rosterInput'].map(i => document.getElementById(i).value).concat(document.querySelector('#bulkTableBody tr:nth-child(2) [data-f=pages]').value, document.getElementById('activeStudentName').textContent)), ['Holes', '12', 'half a note', 'Tom Ek\nAda Byron\nKai Oduya\nNew', '9', 'Tom Ek'], 'typed text stays');
    X.ok(/1 log entry/.test(await p.innerText('.student-item >> nth=2')), '... and the other tab’s entry is shown'); await p.click('#addEntryBtn'); X.eq(await p.evaluate(() => { const s = Object.values(window.D.sets())[0]; return [s.logs['Tom Ek'].length, s.logs['Kai Oduya'].length]; }), [1, 1], '... and is stored beside it');
  }
  if (X.id === '013') { X.eq(await p.evaluate(() => [document.activeElement.value, document.activeElement.className]), ['half a', 's-note'], 'the note and the focus stay'); await p.keyboard.type(' note'); await p.keyboard.press('Tab'); await settle(p, 120); X.eq(await p.$$eval('.s-note', l => l.map(e => e.value)), ['half a note', '', 'm1b'], '... then both are there'); }
  X.eq((await X.marks()).m1b, 'Kai Oduya', 'the other tab’s record stands');
});

await block('storage full', async (X, A) => {
  const B = await X.tab(true);
  await B.p.evaluate(k => { const set = Storage.prototype.setItem; window.free = () => { Storage.prototype.setItem = set; }; Storage.prototype.setItem = function (a, b) { if (a === k) throw new DOMException('full', 'QuotaExceededError'); set.call(this, a, b); }; }, X.T.key);
  await B.D('record', 'Tom Ek', 'm1b'); X.ok(/Couldn’t save/.test(await B.p.evaluate(() => (document.getElementById('msg') || {}).textContent + ' ' + window.D.said())), 'a refused write is said');
  await B.p.evaluate(() => window.free()); await B.D('record', 'Ada Byron', 'm2b'); X.eq(await X.marks(), { m1b: 'Tom Ek', m2b: 'Ada Byron' }, 'it goes in with the next one');
});

/* 010 signs a student in, 005 gives a point: they write the store while the tool is open */
await block('another tool writes', async (X, A) => {
  if (X.id === '001') { await A.p.evaluate(() => { [...document.querySelectorAll('.dest-chip')].find(c => c.textContent === 'Nurse').click(); window.D.say = 'm1o'; document.querySelector('.student-card[data-name="Tom Ek"]').click(); window.D.say = ''; }); }
  const other = await A.p.context().newPage(); await other.goto(BASE + '/works-with.html');
  await other.evaluate(([k, id]) => {
    const s = JSON.parse(localStorage.getItem(k)), x = s.sets[s.current];
    if (id === '001') { const o = x.outNow.pop(); x.log.unshift({ ...o, inMs: o.outMs + 60000, inStr: '9:01', durationMin: 1 }); }
    else { x.points['Tom Ek'] = 1; x.posCount['Tom Ek'] = 1; x.log.unshift({ id: 'z1', name: 'Tom Ek', tagLabel: 'Manual', cat: 'other', delta: 1, ts: '9:00', note: 'm1o' }); }
    localStorage.setItem(k, JSON.stringify(s));
  }, [X.T.key, X.id]);
  await settle(A.p, 100); await A.D('record', 'Ada Byron', 'm2a');
  const s = await A.p.evaluate(() => Object.values(window.D.sets())[0]); X.eq([s.log.length, (s.outNow || []).length, await X.marks()], [2, 0, { m1o: 'Tom Ek', m2a: 'Ada Byron' }], 'both stand');
}, ['001', '008']);

await block('a slow tap while another tab writes', async (X, A) => {
  const B = await X.tab(), sel = X.id === '013' ? '.student-row .status-toggle' : X.id === '033' ? '.student-item' : '.student-card', at = A.p.locator(sel).first(); await at.scrollIntoViewIfNeeded(); const box = await at.boundingBox();
  await A.p.mouse.move(box.x + 8, box.y + 8); await A.p.mouse.down(); await B.D('record', 'Kai Oduya', 'm1b'); await settle(A.p, 200); await A.p.mouse.up(); await settle(A.p, 120);
  const s = await A.p.evaluate(() => Object.values(window.D.sets())[0]), who = X.id === '033' ? await A.p.innerText('#activeStudentName') : '';
  X.ok({ '008': () => s.points['Ada Byron'] === 1 || s.points['Tom Ek'] === 1, '001': () => s.outNow.length === 1, '033': () => who === 'Tom Ek', '013': () => Object.values(s.contracts['Tom Ek'].docs || {}).some(d => d.signed) }[X.id](), 'the tap is not lost'); X.eq((await X.marks()).m1b, 'Kai Oduya', '... nor the other record');
});

await browser.close(); server.close();
console.log(`\n${passed} passed, ${failed} failed`);
console.log(failed ? 'FAIL' : 'PASS');
process.exit(failed ? 1 : 0);
