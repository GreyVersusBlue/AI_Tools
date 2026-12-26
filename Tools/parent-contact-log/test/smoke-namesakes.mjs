// smoke-namesakes.mjs: loading a renamed class in 068 never moves another child's contacts (AI-499).
//
//   node Tools/parent-contact-log/test/smoke-namesakes.mjs   (npm run test:parent-log-namesakes; port 11650)
//
// 068 keeps a student as a NAME. P1 and P2 each have a Tom Ek; a contact is logged for P2's; P1's is renamed in
// 006; "Load from Name Picker" of P1 used to rename the contact of P2's. Everything here is done with the real
// buttons of 006 and 068 (../../missing-work-tracker/test/_teacher.mjs).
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
  const T = await teacher(browser, BASE);
  try { await f(T); } catch (e) { failed++; console.log(`  FAIL ${label} threw: ${String(e.stack).split('\n').slice(0, 3).join(' ')}`); }
  eq(T.errors, [], label + ': no page errors'); await T.end();
};

await block('two classes, one name', async T => {
  await T.newClass('P1', P1); await T.newClass('P2', P2);
  await T.load068('P1'); await T.load068('P2'); await T.log068('Tom Ek', 'P2 Tom call');
  await T.rowRename('P1', 'Tom Ek', 'Tom Ekman');
  const said = await T.load068('P1');
  eq(await T.entries(), { 'P2 Tom call': 'Tom Ek' }, "loading P1 leaves the contact of P2's Tom Ek under his name");
  ok(/1 contact/.test(said) && /Tom Ek/.test(said) && /Tom Ekman/.test(said) && /Edit/.test(said), `068 says what stayed and how to change it (${JSON.stringify(said)})`);
  const p = T.page;
  if (SHOTS) await p.screenshot({ path: SHOTS + '/068-left.png', fullPage: true });
  eq((await a11yScan(p)).map(v => v.id), [], 'the page with the note is axe clean');
  ok(!/left under/.test(await T.load068('P1')), 'it is said once');
  // Edit of a contact whose student is not on the list hands it to nobody by itself
  await p.click('#entryRows [data-edit]'); eq(await p.inputValue('#entryStudent'), '', 'Edit: nobody is picked');
  await p.click('#saveRosterBtn'); await settle(p, 30); eq(await p.inputValue('#entryStudent'), '', '... nor after the list is drawn again');
  await p.click('#logEntryBtn'); await settle(p, 30); eq(await T.entries(), { 'P2 Tom call': 'Tom Ek' }, '... and Save changes does not give it to the first name');
  await p.selectOption('#entryStudent', 'Tom Ekman'); await p.click('#logEntryBtn'); await settle(p, 30); eq(await T.entries(), { 'P2 Tom call': 'Tom Ekman' }, 'the way it names works');
});

await block('one after the other', async T => {     // P1's renamed, then P2's: a contact that might be P1's still goes to nobody
  await T.newClass('P1', P1); await T.newClass('P2', P2);
  await T.load068('P1'); await T.log068('Tom Ek', 'P1 Tom call'); await T.load068('P2'); await T.log068('Tom Ek', 'P2 Tom call');
  await T.rowRename('P1', 'Tom Ek', 'Tom Ekman'); await T.load068('P1');
  await T.rowRename('P2', 'Tom Ek', 'Thomas Ek'); const said = await T.load068('P2');
  eq(await T.entries(), { 'P1 Tom call': 'Tom Ek', 'P2 Tom call': 'Tom Ek' }, 'neither is moved'); ok(/2 contacts/.test(said), '... and it is told');
});
await block('nobody else has the name', async T => {
  await T.newClass('P1', P1); await T.load068('P1'); await T.log068('Tom Ek', 'call'); await T.log068('Ada Byron', 'Ada call');
  await T.page.click('[data-guardian-for="Tom Ek"] summary'); await T.page.fill('[data-guardian-for="Tom Ek"] [data-g-name]', 'Mrs. Ek'); await T.page.press('[data-guardian-for="Tom Ek"] [data-g-name]', 'Tab');
  await T.rowRename('P1', 'Tom Ek', 'Tom Ekman'); const said = await T.load068('P1');
  eq(await T.entries(), { call: 'Tom Ekman', 'Ada call': 'Ada Byron' }, 'the contacts follow, as before');
  eq(Object.keys((await T.read('pcl_guardians_v1')).byName), ['Tom Ekman'], '... and the guardian note'); ok(/1 student renamed/.test(said) && !/left/.test(said), said);
});
await block('onto a name that is taken', async T => {
  await T.newClass('P1', ['Tom Ekman', 'Ada Byron']); await T.newClass('P2', P2);
  await T.load068('P2'); await T.log068('Tom Ek', 'P2 Tom call'); await T.load068('P1'); await T.log068('Tom Ekman', 'P1 Tom call');
  await T.rowRename('P1', 'Tom Ekman', 'Tom Ek'); await T.load068('P1');
  eq(await T.entries(), { 'P2 Tom call': 'Tom Ek', 'P1 Tom call': 'Tom Ekman' }, "P1's contacts are not put in with those of P2's Tom Ek");
});
await block('many, narrow and dark', async T => {
  const names = Array.from({ length: 30 }, (_, i) => 'Alexandria Montgomery ' + String.fromCharCode(65 + i % 26) + (i > 25 ? 'x' : '')), p = T.page;
  await T.newClass('P1', names); await T.newClass('P2', names); await T.load068('P1');
  await p.evaluate(n => localStorage.setItem('pcl_entries_v1', JSON.stringify(n.map((s, i) => ({ id: 'e' + i, student: s, date: '2026-12-01', method: 'Email', reason: 'Other', initials: '', outcome: 'o' + i })))), names);
  await T.hub('P1'); await p.evaluate(() => 0);
  const row = p.locator('.stu-row input.nm'); for (let i = 0; i < 30; i++) await row.nth(i).fill(names[i] + '-Featherstonehaugh'); await p.click('#saveBtn'); await settle(p, 80);
  await p.setViewportSize({ width: 360, height: 640 });
  const said = await T.load068('P1'); ok(/30 contacts were left/.test(said), 'all 30 are told');
  eq(new Set(Object.values(await T.entries())).size, 30, '... and none moved'); ok(!(await T.read('pcl_entries_v1')).some(e => /Feather/.test(e.student)), '... at all');
  for (const theme of ['light', 'dark']) {
    await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
    ok(await p.evaluate(() => { const n = document.getElementById('leftNote'); return document.documentElement.scrollWidth <= document.documentElement.clientWidth && n.scrollWidth <= n.clientWidth; }), theme + ': 360 px, no sideways scroll');
    eq((await a11yScan(p, { include: '#leftNote' })).map(v => v.id), [], theme + ': axe');
    if (SHOTS) { await p.locator('#leftNote').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${SHOTS}/068-many-360-${theme}.png` }); }
  }
});

console.log(`\nsmoke-namesakes: ${passed} passed, ${failed} failed`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
