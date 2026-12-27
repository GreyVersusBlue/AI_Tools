// smoke-namesakes.mjs: loading a renamed class in 068 never moves another child's contacts (AI-499).
//
//   node Tools/parent-contact-log/test/smoke-namesakes.mjs   (npm run test:parent-log-namesakes; port 11650)
//
// 068 keeps a student as a NAME. P1 and P2 each have a Tom Ek; a contact is logged for P2's; P1's is renamed in
// 006; "Load from Name Picker" of P1 used to rename the contact of P2's. Everything here is done with the real
// buttons of 006 and 068 (../../missing-work-tracker/test/_teacher.mjs). Since its fix pass 1 nothing moves without the
// teacher's answer: another child's name can be typed over a row of 006, which keeps its id. ONLY=<label> runs one block.
import { serve, launch, settle, a11yScan } from '../../board-check/harness.mjs';
import { teacher } from '../../missing-work-tracker/test/_teacher.mjs';

const PORT = 11650, BASE = `http://127.0.0.1:${PORT}`;
let passed = 0, failed = 0;
const ok = (c, label) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT), browser = await launch();
const SHOTS = process.env.SHOTS || '';
const P1 = ['Tom Ek', 'Ada Byron', 'Kai Oduya'], P2 = ['Tom Ek', 'Bea Cole', 'Cy Dunn'];
const block = async (label, f) => {
  if (process.env.ONLY && !label.includes(process.env.ONLY)) return;
  const T = await teacher(browser, BASE);
  try { await f(T); } catch (e) { failed++; console.log(`  FAIL ${label} threw: ${String(e.stack).split('\n').slice(0, 3).join(' ')}`); }
  eq(T.errors, [], label + ': no page errors'); await T.end();
};


const box = p => p.evaluate(() => [...document.querySelectorAll('#leftNote li')].map(li => [li.querySelector('p').textContent, ...[...li.querySelectorAll('button')].map(b => b.textContent)]));
const KEYS = ['pcl_roster_v1', 'pcl_entries_v1', 'pcl_guardians_v1', 'pcl_idnames_v1'];
const all = T => T.page.evaluate(k => k.map(x => localStorage.getItem(x)), KEYS);
const put = (T, l) => T.page.evaluate(([k, l]) => k.forEach((x, i) => (l[i] === null ? localStorage.removeItem(x) : localStorage.setItem(x, l[i]))), [KEYS, l]);
const open068 = T => T.go('068-parent-contact-log.html');
const SAME = 'Same student: move them', LEAVE = 'Different students: leave them';
const guardian = async (T, name, g) => { await T.page.click(`[data-guardian-for="${name}"] summary`); await T.page.fill(`[data-guardian-for="${name}"] [data-g-name]`, g); await T.page.press(`[data-guardian-for="${name}"] [data-g-name]`, 'Tab'); };

await block('two classes, one name', async T => {
  const p = T.page; await T.newClass('P1', P1); await T.newClass('P2', P2);
  await T.load068('P1'); await T.load068('P2'); await T.log068('Tom Ek', 'P2 Tom call');
  await T.rowRename('P1', 'Tom Ek', 'Tom Ekman');
  await T.load068('P1');
  eq(await T.entries(), { 'P2 Tom call': 'Tom Ek' }, "loading P1 leaves the contact of P2's Tom Ek under his name");
  eq(await box(p), [['Tom Ek is now Tom Ekman on the roster. 1 contact is still under Tom Ek. Another student may have one of these names, so nothing is moved. To change a contact, press Edit beside it.', 'OK']], '068 says what stayed and how to change it, and offers no move');
  if (SHOTS) await p.screenshot({ path: SHOTS + '/068-namesake.png', fullPage: true });
  eq((await a11yScan(p)).map(v => v.id), [], 'the page with the note is axe clean');
  await T.pair068('Tom Ek', 'leave'); eq([await box(p), await p.evaluate(() => document.activeElement.id)], [[], 'loadNamePickerBtn'], 'OK puts it away, and the focus goes back'); await T.load068('P1'); eq(await box(p), [], '... for good');
  // Edit of a contact whose student is not on the list hands it to nobody by itself
  await p.click('#entryRows [data-edit]'); eq(await p.inputValue('#entryStudent'), '', 'Edit: nobody is picked');
  await p.click('#saveRosterBtn'); await settle(p, 30); eq(await p.inputValue('#entryStudent'), '', '... nor after the list is drawn again');
  await p.click('#logEntryBtn'); await settle(p, 30); eq(await T.entries(), { 'P2 Tom call': 'Tom Ek' }, '... and Save changes does not give it to the first name');
  await p.selectOption('#entryStudent', 'Tom Ekman'); await p.click('#logEntryBtn'); await settle(p, 30); eq(await T.entries(), { 'P2 Tom call': 'Tom Ekman' }, 'the way it names works');
});

await block('one after the other', async T => {     // P1's renamed, then P2's: a contact that might be P1's still goes to nobody
  for (const answered of [true, false]) {
    await T.page.evaluate(() => 0).catch(() => {}); await T.go('068-parent-contact-log.html'); await T.page.evaluate(() => localStorage.clear());
    await T.newClass('P1', P1); await T.newClass('P2', P2);
    await T.load068('P1'); await T.log068('Tom Ek', 'P1 Tom call'); await T.load068('P2'); await T.log068('Tom Ek', 'P2 Tom call');
    await T.rowRename('P1', 'Tom Ek', 'Tom Ekman'); await T.load068('P1'); if (answered) await T.pair068('Tom Ek', 'leave');
    await T.rowRename('P2', 'Tom Ek', 'Thomas Ek'); await T.load068('P2');
    eq([await T.entries(), (await box(T.page)).some(x => x.includes(SAME)), (await box(T.page)).length > 0], [{ 'P1 Tom call': 'Tom Ek', 'P2 Tom call': 'Tom Ek' }, false, true], `neither is moved or offered, and it is told (first note ${answered ? 'answered' : 'open'})`);
  }
});

await block('another name on the row', async T => {   // renamed, or another child typed over it: nothing stored tells
  const p = T.page; await T.newClass('P1', P1); await T.load068('P1'); for (const x of ['a', 'b', 'c']) await T.log068('Tom Ek', x); await T.log068('Ada Byron', 'Ada call'); await guardian(T, 'Tom Ek', 'Mrs. Ek');
  await T.rowRename('P1', 'Tom Ek', 'Nia Cole'); const was = await all(T);
  await open068(T); eq(await all(T), was, 'opening the page changes nothing: no entry, no roster slot, no guardian note, no map');
  const TEXT = 'Tom Ek is now Nia Cole on the roster. 3 contacts and the guardian note are still under Tom Ek.';
  eq(await box(p), [[TEXT, SAME, LEAVE]], 'the box'); if (SHOTS) await p.screenshot({ path: SHOTS + '/068-one-pair.png' }); eq((await a11yScan(p)).map(v => v.id), [], 'axe');
  // main's way: the new name is on 068's own list, and the page is opened again
  await T.load068('P1'); ok(/1 name has changed on the roster/.test(await p.innerText('#leftSaid')), 'the load button shows it: ' + await p.innerText('#leftSaid')); await open068(T); await open068(T); eq([(await T.entries()).a, (await box(p)).length], ['Tom Ek', 1], 'loaded, saved and opened twice: still nothing moved, still asked'); const saved = await all(T);
  await T.pair068('Tom Ek', 'leave'); eq([await T.entries(), await p.innerText('#leftSaid')], [{ a: 'Tom Ek', b: 'Tom Ek', c: 'Tom Ek', 'Ada call': 'Ada Byron' }, 'Left under Tom Ek.'], 'different students'); await open068(T); await T.load068('P1'); eq(await box(p), [], '... not shown again');
  await put(T, was); await open068(T); await p.selectOption('#entryStudent', 'Tom Ek'); await p.fill('#entryOutcome', 'half typed'); eq(await T.pair068('Tom Ek', 'same'), 'Moved 3 contacts and the guardian note to Nia Cole.', 'same student');
  eq([await T.entries(), Object.keys((await T.read('pcl_guardians_v1')).byName), await T.read('pcl_roster_v1'), await box(p), await p.inputValue('#entryStudent')], [{ a: 'Nia Cole', b: 'Nia Cole', c: 'Nia Cole', 'Ada call': 'Ada Byron' }, ['Nia Cole'], ['Nia Cole', 'Ada Byron', 'Kai Oduya'], [], 'Nia Cole'], '... the contacts, the note and the slot, and the form still on this student');
  // the new name has a guardian note already: neither is thrown away
  await put(T, saved); await open068(T); await guardian(T, 'Nia Cole', 'Mr. Cole'); ok(/^Moved 3 contacts to Nia Cole\. Nia Cole has a guardian note already, so the old one stays under Tom Ek\.$/.test(await T.pair068('Tom Ek', 'same')), await p.innerText('#leftSaid')); eq(Object.keys((await T.read('pcl_guardians_v1')).byName).sort(), ['Nia Cole', 'Tom Ek'], '... both notes are there');
  // a second tab logs one more while the box stands
  const other = await T.tab();
  for (const a of ['same', 'leave']) {
    await put(T, was); await open068(T); await open068(other); await p.evaluate(() => { window.addEventListener('storage', e => e.stopImmediatePropagation(), true); }); await other.log068('Tom Ek', 'later'); const now = await all(T);
    await p.bringToFront(); ok(/^Something changed while this was open, so nothing was done/.test(await T.pair068('Tom Ek', a)), a + ': says why'); eq([await all(T), (await box(p))[0][0]], [now, TEXT.replace('3', '4')], '... nothing is changed, and it asks again with the new number');
  }
  await other.close();
  // storage full
  for (const a of ['same', 'leave']) for (const from of [1, 2, 3]) {
    await put(T, was); await open068(T); await p.evaluate(from => { const real = Storage.prototype.setItem; let n = 0; Storage.prototype.setItem = function (k, v) { if (++n === from) throw new DOMException('full', 'QuotaExceededError'); return real.call(this, k, v); }; }, a === 'leave' ? 1 : from);
    const said = await T.pair068('Tom Ek', a); ok(/could not save/.test(said) && !/Moved|Left/.test(said), `${a}, write ${from} refused: ${said}`); eq([await all(T), (await box(p)).length], [was, 1], '... everything stored is as it was, and it still asks');
  }
});

await block('the same words', async T => {
  const p = T.page; await T.newClass('P1', ['Ek, Tom', 'Ada Byron']); await T.load068('P1'); await T.log068('Ek, Tom', 'call'); await T.rowRename('P1', 'Ek, Tom', 'TOM Ek');
  await open068(T); eq([await T.entries(), await box(p)], [{ call: 'Ek, Tom' }, []], 'opening moves nothing'); const said = await T.load068('P1');
  eq([await T.entries(), await box(p)], [{ call: 'TOM Ek' }, []], 'the load button brings them under the new spelling, without a question'); ok(/1 name is spelled as on the roster now/.test(said), said);
  await T.rowRename('P1', 'TOM Ek', 'Ek Tom'); await T.load068('P1');
  ok((await box(p)).length === 1 && (await T.entries()).call === 'TOM Ek', 'another order without a comma is asked about: Li Ana and Ana Li can be two children');
});
await block('onto a name that is taken', async T => {
  await T.newClass('P1', ['Tom Ekman', 'Ada Byron']); await T.newClass('P2', P2);
  await T.load068('P2'); await T.log068('Tom Ek', 'P2 Tom call'); await T.load068('P1'); await T.log068('Tom Ekman', 'P1 Tom call');
  await T.rowRename('P1', 'Tom Ekman', 'Tom Ek'); await T.load068('P1');
  eq([await T.entries(), (await box(T.page)).map(x => x.length)], [{ 'P2 Tom call': 'Tom Ek', 'P1 Tom call': 'Tom Ekman' }, [2]], "P1's contacts are not put in with those of P2's Tom Ek, nor is it offered");
});
await block('five pairs and thirty', async T => {
  const names = Array.from({ length: 30 }, (_, i) => 'Alexandria Montgomery ' + String.fromCharCode(65 + i % 26) + (i > 25 ? 'x' : '')), p = T.page;
  for (const n of [5, 30]) {
    await open068(T); await p.evaluate(() => localStorage.clear()); await T.newClass('P1', names); await T.load068('P1');
    await p.evaluate(n => localStorage.setItem('pcl_entries_v1', JSON.stringify(n.map((s, i) => ({ id: 'e' + i, student: s, date: '2026-12-01', method: 'Email', reason: 'Other', initials: '', outcome: 'o' + i })))), names);
    await T.hub('P1'); const row = p.locator('.stu-row input.nm'); for (let i = 0; i < n; i++) await row.nth(i).fill('Bartholomew Featherstonehaugh ' + names[i].split(' ')[2]); await p.click('#saveBtn'); await settle(p, 80);
    await T.load068('P1'); eq([(await box(p)).length, new Set(Object.values(await T.entries())).size, /Feather/.test(await all(T).then(x => x[1]))], [n, 30, false], n + ': all are told in one box, none moved');
    for (const [w, h, theme] of [[360, 640, 'light'], [360, 640, 'dark'], [1280, 800, 'light'], [1280, 800, 'dark']]) {
      await p.setViewportSize({ width: w, height: h }); await open068(T); await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme); await settle(p, 40);
      ok(await p.evaluate(() => { const n = document.getElementById('leftNote'); return document.documentElement.scrollWidth <= document.documentElement.clientWidth && n.scrollWidth <= n.clientWidth && [...n.querySelectorAll('button, p')].every(e => e.scrollWidth <= e.clientWidth + 1); }), `${n}, ${w} ${theme}: nothing cut, no sideways scroll`);
      if (n === 30) ok(await p.locator('.left-more').innerText() === '30 names, scroll to see all', '... and says that there are more');
      eq((await a11yScan(p, { include: '#leftNote' })).map(v => v.id), [], '... axe');
      if (SHOTS) { await p.locator('#leftNote').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${SHOTS}/068-${n}-pairs-${w}-${theme}.png` }); }
    }
    // each its own answer, by keyboard; the focus goes on to the next, on the safe one
    await p.locator('#leftNote [data-pair="same"]').first().focus(); await p.keyboard.press('Enter'); await settle(p, 40); eq(await p.evaluate(() => [document.activeElement.dataset.pair, document.activeElement.closest('li').textContent.startsWith('Alexandria Montgomery B')]), ['leave', true], 'the focus is on the next one'); await p.keyboard.press('Enter'); await settle(p, 40);
    const e = await T.entries(); eq([e.o0, e.o1, e.o2, (await box(p)).length], ['Bartholomew Featherstonehaugh A', names[1], names[2], n - 2], 'one moved, one left, the others as they were');
  }
});

console.log(`\nsmoke-namesakes: ${passed} passed, ${failed} failed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
