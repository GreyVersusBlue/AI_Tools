// smoke-saves.mjs — 051 Classroom Label Maker: saved work is never written over or lost (AI-460).
//
//   node Tools/classroom-label-maker/test/smoke-saves.mjs
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ...   (CI renders with DejaVu Sans only: run it both ways)
//
// What this holds down, in a real page, for the named saves of 051-classroom-label-maker.html (keys *):
//   (1) New, Duplicate, a share link and Rename never land on a record that is stored but missing from the list;
//   (3) a first or current save that cannot be read (bad JSON, null, an array, a string) is not opened as a blank
//       over a real save, is not overwritten, and the other saves still open; (4) so after Delete;
//   (5) Rename writes the new record first: with storage refusing it nothing is lost, the name is put back and the page says so;
//   (6) a list key holding junk does not stop the page and the menu is rebuilt from the stored records;
//   (7) a share link that cannot be saved is not reported as loaded;
//   a damaged save chosen from the menu is not opened and says so; the sheet is current after a closed preview (Ctrl+P);
//   the notes stay inside the page at 1280x720, 1920x1080 and 1024x768, and at 360 px nothing scrolls sideways.
// Port 10685. print() is stubbed. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 10685;
const BASE = `http://127.0.0.1:${PORT}`;
const M = n => 'REALMARK-' + n.slice(0, 12);
const T = {
  file: '051-classroom-label-maker.html', list: 'clm_lists_v1', data: 'clm_list_v1:', current: 'clm_current_v1', def: 'New Label List',
  rec: n => ({ name: n, words: [{ target: 'hola', english: M(n) }], lang: 'es-ES' }),
  nameSel: '#listName', switchSel: '#listSwitch', newBtn: '#newListBtn', dupBtn: '#duplicateListBtn', delBtn: '#deleteListBtn', note: '#shareNote', share: 'labels',
  edit: async pg => { await pg.selectOption('#langSelect', 'fr-FR'); await pg.dispatchEvent('#langSelect', 'change'); }
};
const DAMAGED = ['{{{', 'null', '[1,2]', '"text"'];

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('051 Classroom Label Maker — saved work');
const server = await serve(PORT);
const browser = await launch();

const seedOf = (saves, current, listRaw) => {
  const o = listRaw === 'MISSING' ? [] : [[T.list, listRaw != null ? listRaw : JSON.stringify(saves.filter(s => !s.unlisted).map(s => s.name))]];
  saves.forEach(s => o.push([T.data + s.name, s.raw != null ? s.raw : JSON.stringify(T.rec(s.name))]));
  if (current !== null) o.push([T.current, current === undefined ? saves[0].name : current]);
  return o;
};
const open = async (pairs, o = {}) => {
  const pg = await prepPage(browser, BASE, { width: o.width || 1280, height: o.height || 900 });
  const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.__errs = errs;
  pg.on('dialog', d => d.accept(o.answer));
  await pg.addInitScript(([ps, full]) => {
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); ps.forEach(([k, v]) => localStorage.setItem(k, v)); }
    window.print = () => {};
    const _s = Storage.prototype.setItem; window.__full = !!full;
    window.__failAll = false; window.__failN = 0; window.__cnt = 0;
    Storage.prototype.setItem = function (k, v) {
      if (window.__failAll || (window.__full && this.getItem(k) === null) || (window.__failN && ++window.__cnt === window.__failN)) throw new DOMException('full', 'QuotaExceededError');
      return _s.call(this, k, v);
    };
  }, [pairs, !!o.full]);
  await pg.goto(o.url || `${BASE}/Tools/${T.file}`, { waitUntil: 'load' }); await settle(pg, 250);
  return pg;
};
const real = (pg, name) => pg.evaluate(([k, m]) => (localStorage.getItem(k) || '').includes(m), [T.data + name, M(name)]);
const stored = (pg, name) => pg.evaluate(k => localStorage.getItem(k), T.data + name);
const listOf = pg => pg.evaluate(k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return 'unreadable'; } }, T.list);
const nameBox = pg => pg.$eval(T.nameSel, i => i.value);
const noteText = pg => pg.evaluate(sel => (document.querySelector(sel).textContent || '').trim(), T.note);
const edit = async pg => { await T.edit(pg); await settle(pg, 250); };

try {
  // ---- (1) a name whose record is stored: New, Duplicate, a share link, Rename ----
  let pg = await open(seedOf([{ name: 'Mine' }]), { answer: 'Mine' });
  await pg.click(T.newBtn); await settle(pg, 200);
  ok(await real(pg, 'Mine'), 'saved work: New typed with a name that is saved does not write over it');
  await pg.context().close();

  pg = await open(seedOf([{ name: 'Other' }, { name: 'Mine', unlisted: true }], 'Other'), { answer: 'Mine' });
  await pg.click(T.newBtn); await settle(pg, 200);
  ok(await real(pg, 'Mine'), 'saved work: New typed with a name whose record is stored but missing from the list does not write over it');
  await pg.context().close();

  if (T.dupBtn) {
    pg = await open(seedOf([{ name: 'Other' }, { name: 'Other (copy)', unlisted: true }], 'Other'));
    await pg.click(T.dupBtn); await settle(pg, 200);
    ok(await real(pg, 'Other (copy)'), 'saved work: Duplicate onto a name whose record is stored but missing from the list does not write over it');
    await pg.context().close();
  }

  pg = await open(seedOf([{ name: 'Other' }]));
  const mk = n => pg.evaluate(([prm, rawRec, n]) => { const d = JSON.parse(rawRec); d.name = n; return StateLink.buildShareUrl(prm, d, { base: location.href.split('?')[0] }); }, [T.share, JSON.stringify(T.rec('Other')).replace(/REALMARK/g, 'ARRIVAL'), n]);
  const SN = T.shareFixed || 'Mine';
  const linkMine = await mk(SN);
  const linkN80 = T.nameMax ? await mk('N'.repeat(80)) : null;
  await pg.context().close();
  pg = await open(seedOf([{ name: 'Other' }, { name: SN, unlisted: true }], 'Other'), { url: linkMine });
  ok(await real(pg, SN), 'saved work: a share link named like a record that is stored but missing from the list does not write over it');
  ok((await nameBox(pg)) !== SN, 'saved work: the arrival opens under another name');
  await pg.context().close();

  pg = await open(seedOf([{ name: 'Other' }, { name: 'Mine', unlisted: true }], 'Other'));
  await pg.fill(T.nameSel, 'Mine'); await pg.dispatchEvent(T.nameSel, 'change'); await settle(pg, 250);
  await pg.reload({ waitUntil: 'load' }); await settle(pg, 250);
  ok(await real(pg, 'Mine'), 'saved work: Rename to a name whose record is stored but missing from the list does not write over it');
  await pg.context().close();

  // ---- (2) names at the limit ----
  if (T.nameMax) {
    const N80 = 'N'.repeat(80), N81 = N80 + 'X';
    pg = await open(seedOf([{ name: N80 }]), { answer: N80 });
    await pg.click(T.newBtn); await settle(pg, 200);
    ok(await real(pg, N80), 'saved work: New typed with an 80-character saved name does not write over it');
    ok((await listOf(pg)).length === 2, 'saved work: and it is a second save');
    await pg.context().close();
    pg = await open(seedOf([{ name: N80 }]), { url: linkN80 });
    ok(await real(pg, N80), 'saved work: a share link named like an 80-character saved name does not write over it');
    await pg.context().close();
    pg = await open(seedOf([{ name: N80 }, { name: 'Z' }], 'Z'));
    await pg.fill(T.nameSel, N81); await pg.dispatchEvent(T.nameSel, 'change'); await settle(pg, 200);
    await pg.reload({ waitUntil: 'load' }); await settle(pg, 250); await edit(pg);
    ok(await real(pg, N80), 'saved work: Rename to a name whose first 80 characters are a saved name does not write over it');
    await pg.context().close();
    pg = await open(seedOf([{ name: 'Capital  Inner Spaces' }]), { answer: 'Capital  Inner Spaces' });
    await pg.click(T.newBtn); await settle(pg, 200);
    ok((await listOf(pg)).includes('Capital  Inner Spaces (2)'), 'saved work: capitals and inner spaces of a name are kept when a suffix is added');
    await pg.context().close();
  }

  // ---- (3) the first or current save cannot be read ----
  for (const raw of DAMAGED) {
    for (const [label, saves, current] of [
      ['a damaged current save', [{ name: 'Bad', raw }, { name: T.def }], 'Bad'],
      ['a damaged first save and no current one', [{ name: 'Bad', raw }, { name: T.def }], null]]) {
      pg = await open(seedOf(saves, current));
      ok(!pg.__errs.length, `saved work: ${label} (${raw}) does not stop the page (${pg.__errs[0] || ''})`);
      await edit(pg);
      ok(await real(pg, T.def), `saved work: ${label} (${raw}) does not open a blank over the real "${T.def}"`);
      eq(await stored(pg, 'Bad'), raw, `saved work: ${label} (${raw}) stays stored as it was`);
      await pg.context().close();
    }
  }
  pg = await open(seedOf([{ name: 'Bad', raw: '{{{' }, { name: 'Good' }], 'Bad'));
  eq(await nameBox(pg), 'Good', 'saved work: a damaged current save opens the next save that can be read');
  await pg.context().close();
  for (const raw of DAMAGED) {
    pg = await open(seedOf([{ name: T.def, raw }], T.def));
    await edit(pg);
    eq(await stored(pg, T.def), raw, `saved work: a damaged save (${raw}) is not written over by the blank that opens`);
    ok((await listOf(pg)).length === 2, `saved work: the blank (${raw}) has its own name`);
    await pg.context().close();
  }

  // ---- (4) Delete, then the page falls back ----
  pg = await open(seedOf([{ name: 'A' }, { name: 'Bad', raw: '{{{' }, { name: T.def }], 'A'));
  await pg.click(T.delBtn); await settle(pg, 250);
  ok(await real(pg, T.def), `saved work: Delete, with a damaged save first, does not open a blank over the real "${T.def}"`);
  eq(await stored(pg, 'Bad'), '{{{', 'saved work: and the damaged save stays stored');
  await pg.context().close();
  pg = await open(seedOf([{ name: 'A' }, { name: T.def, raw: '{{{' }], 'A'));
  await pg.click(T.delBtn); await settle(pg, 250);
  eq(await stored(pg, T.def), '{{{', 'saved work: Delete, with only a damaged save left, does not write over it');
  ok((await listOf(pg)).length === 2, 'saved work: and the blank that opens has its own name');
  await pg.context().close();

  // ---- a damaged save chosen from the menu ----
  pg = await open(seedOf([{ name: 'A' }, { name: 'Bad', raw: '{{{' }], 'A'));
  await pg.selectOption(T.switchSel, 'Bad'); await settle(pg, 250);
  eq(await stored(pg, 'Bad'), '{{{', 'saved work: choosing a damaged save leaves it stored');
  eq(await nameBox(pg), 'A', 'saved work: and the page stays on the save that was open');
  ok(/could not be read/i.test(await noteText(pg)), 'saved work: and says it could not be read');
  await pg.context().close();

  // ---- (6) a list key holding junk ----
  for (const junk of ['{"a":1}', 'null', '"text"', '[1,2', '7', '[1,"B"]', '[null]', '[["A"]]', '[1,null,{},"A"]', '[]', '[""]', 'MISSING']) {
    pg = await open(seedOf([{ name: 'A' }, { name: 'B' }], 'A', junk));
    ok(!pg.__errs.length, `saved work: a list key holding ${junk} does not stop the page (${pg.__errs[0] || ''})`);
    eq(await nameBox(pg), 'A', `saved work: with ${junk} as the list, the current save still opens`);
    const opts0 = await pg.$$eval(`${T.switchSel} option`, os => os.map(o => o.value));
    ok(opts0.includes('A') && opts0.includes('B'), `saved work: with ${junk} as the list, the menu shows both saves as soon as the page opens (got ${JSON.stringify(opts0)})`);
    await edit(pg);
    const l = await listOf(pg);
    ok(Array.isArray(l) && l.includes('A') && l.includes('B'), `saved work: with ${junk} as the list, the next save rebuilds the menu from the records (got ${JSON.stringify(l)})`);
    const opts = await pg.$$eval(`${T.switchSel} option`, os => os.map(o => o.value));
    ok(opts.includes('A') && opts.includes('B'), `saved work: with ${junk} as the list, the menu shows both saves (got ${JSON.stringify(opts)})`);
    eq(await stored(pg, 'B'), JSON.stringify(T.rec('B')), `saved work: with ${junk} as the list, a record that was not open is byte-identical`);
    await pg.context().close();
  }
  for (const junk of ['[null]', '[]', 'MISSING', '{"a":1}']) {
    pg = await open(seedOf([{ name: 'A' }, { name: 'B' }], 'A', junk), { answer: 'Cee' });
    await pg.click(T.newBtn); await settle(pg, 250);
    const l2 = await listOf(pg);
    ok(Array.isArray(l2) && ['A', 'B', 'Cee'].every(x => l2.includes(x)), `saved work: with ${junk} as the list, New writes the rebuilt list, not only its own name (got ${JSON.stringify(l2)})`);
    await pg.context().close();
  }
  pg = await open([]);
  ok(!pg.__errs.length, 'saved work: a first visit (nothing stored) opens without an error');
  await edit(pg);
  ok(Array.isArray(await listOf(pg)) && (await listOf(pg)).length === 1, 'saved work: and its first save is the only name in the list');
  await pg.context().close();
  pg = await open(seedOf([{ name: 'A' }], 'A'));
  await pg.click(T.delBtn); await settle(pg, 250);
  ok(!pg.__errs.length && (await stored(pg, 'A')) === null, 'saved work: deleting the only save leaves no record under its name');
  { const l3 = await listOf(pg); ok(Array.isArray(l3) && l3.length === 1 && l3[0] !== 'A', `saved work: and the blank that opens is the only name in the list (got ${JSON.stringify(l3)})`); }
  await pg.context().close();
  pg = await open(seedOf([{ name: 'B' }, { name: 'A' }], 'A'));
  await edit(pg);
  eq(await listOf(pg), ['B', 'A'], 'saved work: a readable list keeps its order');
  await pg.context().close();

  // ---- (5) Rename with storage refusing ----
  pg = await open(seedOf([{ name: 'A' }, { name: 'Z' }], 'A'));
  const before = await stored(pg, 'A');
  await pg.evaluate(() => { window.__full = true; });
  await pg.fill(T.nameSel, 'Renamed'); await pg.dispatchEvent(T.nameSel, 'change'); await settle(pg, 250);
  eq(await stored(pg, 'A'), before, 'saved work: Rename with storage full leaves the old record byte-identical');
  eq(await stored(pg, 'Renamed'), null, 'saved work: and writes nothing under the new name');
  eq(await nameBox(pg), 'A', 'saved work: and the name is put back in the box');
  eq(await listOf(pg), ['A', 'Z'], 'saved work: and the list is as it was');
  ok(/could not rename/i.test(await noteText(pg)), 'saved work: and the page says so');
  await pg.evaluate(() => { window.__full = false; });
  await pg.fill(T.nameSel, 'Renamed'); await pg.dispatchEvent(T.nameSel, 'change'); await settle(pg, 250);
  eq([await stored(pg, 'A'), (await stored(pg, 'Renamed')) !== null, await listOf(pg)], [null, true, ['Renamed', 'Z']], 'saved work: with room, Rename moves the record (old gone, new there, the new name takes the old name in the list)');
  await pg.context().close();

  // ---- (5b) fail each setItem of a Rename in turn: whenever it cannot finish, everything is as it was ----
  for (let k = 1; k <= 5; k++) {
    pg = await open(seedOf([{ name: 'A' }, { name: 'Z' }], 'A'));
    const rawBefore = await pg.evaluate(([l, c, d]) => [localStorage.getItem(l), localStorage.getItem(c), localStorage.getItem(d + 'A')], [T.list, T.current, T.data]);
    await pg.evaluate(n => { window.__cnt = 0; window.__failN = n; }, k);
    await pg.fill(T.nameSel, 'Renamed'); await pg.dispatchEvent(T.nameSel, 'change'); await settle(pg, 300);
    await pg.evaluate(() => { window.__failN = 0; });
    const nt2 = await noteText(pg);
    const keys = await pg.evaluate(d => Object.keys(localStorage).filter(x => x.indexOf(d) === 0).sort(), T.data);
    const rawAfter = await pg.evaluate(([l, c]) => [localStorage.getItem(l), localStorage.getItem(c)], [T.list, T.current]);
    if (/could not rename/i.test(nt2)) {
      eq(await stored(pg, 'A'), rawBefore[2], `rename write ${k} refused: the old record is byte-identical`);
      eq(await stored(pg, 'Renamed'), null, `rename write ${k} refused: no second copy`);
      eq(rawAfter, [rawBefore[0], rawBefore[1]], `rename write ${k} refused: the list and the pointer are as they were`);
      eq(await nameBox(pg), 'A', `rename write ${k} refused: the name is back in the box`);
    } else {
      eq(keys, [T.data + 'Renamed', T.data + 'Z'], `rename write ${k}: finished with one record under the new name and none under the old`);
      eq(JSON.parse(rawAfter[0]), ['Renamed', 'Z'], `rename write ${k}: the list has the new name in the old name’s place`);
      eq(rawAfter[1], 'Renamed', `rename write ${k}: the pointer follows`);
      eq(await nameBox(pg), 'Renamed', `rename write ${k}: the box shows the new name`);
    }
    await pg.context().close();
  }
  // ---- (5c) a save that fails says so, and no "started / loaded" message replaces it; a later save clears it ----
  pg = await open(seedOf([{ name: 'A' }, { name: 'B' }], 'A'));
  await pg.evaluate(() => { window.__failAll = true; });
  await edit(pg);
  ok(/could not save/i.test(await noteText(pg)), 'saved work: an edit that cannot be saved says so');
  await pg.evaluate(() => { window.__failAll = false; });
  await edit(pg);
  ok(!/could not save/i.test(await noteText(pg)), 'saved work: and the note goes when a later save works');
  await pg.evaluate(() => { window.__failAll = true; });
  await pg.context().close();
  pg = await open(seedOf([{ name: 'A' }, { name: 'B' }], 'A'), { answer: 'Fresh one' });
  await pg.evaluate(() => { window.__failAll = true; });
  await pg.click(T.newBtn); await settle(pg, 300);
  ok(/could not save/i.test(await noteText(pg)), `saved work: New that cannot be saved says so (note: ${JSON.stringify(await noteText(pg))})`);
  if (T.dupBtn) {
    await pg.click(T.dupBtn); await settle(pg, 300);
    ok(/could not save/i.test(await noteText(pg)), 'saved work: Duplicate that cannot be saved says so');
  }
  await pg.context().close();

  // ---- (7) a link that cannot be saved is not reported as loaded ----
  pg = await open(seedOf([{ name: 'Other' }], 'Other'));
  const linkNew = await mk('Fresh arrival');
  await pg.context().close();
  pg = await open(seedOf([{ name: 'Other' }], 'Other'), { url: linkNew, full: true });
  const nt = await noteText(pg);
  ok(/could not save/i.test(nt) && !/^Loaded/.test(nt), `saved work: a share link with storage full is not reported as loaded (note: ${JSON.stringify(nt)})`);
  eq(await stored(pg, 'Other'), JSON.stringify(T.rec('Other')), 'saved work: and the saved work is as it was');
  await pg.context().close();

  // ---- (8) Ctrl+P after a closed preview prints the current sheet ----
  if (T.preview) {
    pg = await open(seedOf([{ name: 'Mine' }]));
    await pg.click(T.preview.btn); await settle(pg, 400);
    await pg.keyboard.press('Escape'); await settle(pg, 400);
    await pg.evaluate(a => { document.querySelector(a).textContent = 'STALE SHEET'; window.dispatchEvent(new Event('beforeprint')); }, T.preview.area);
    ok(!(await pg.$eval(T.preview.area, a => a.textContent)).includes('STALE SHEET'), 'saved work: Ctrl+P after a closed preview builds the current sheet');
    await pg.context().close();
  }

  // ---- the notes stay inside the page; 360 px does not scroll sideways ----
  const LONG = 'W'.repeat(60);
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
    pg = await open(seedOf([{ name: 'A' }, { name: LONG, raw: '{{{' }], 'A'), { width: w, height: h });
    await pg.selectOption(T.switchSel, LONG); await settle(pg, 250);
    const m = await pg.evaluate(sel => {
      const n = document.querySelector(sel), r = n.getBoundingClientRect(), de = document.documentElement;
      return { text: n.textContent.trim().length, left: r.left, right: r.right, over: n.scrollWidth - n.clientWidth, doc: de.scrollWidth - de.clientWidth, vw: de.clientWidth };
    }, T.note);
    ok(m.text > 0, `notes ${w}x${h}: the "could not be read" note is shown`);
    ok(m.left >= -0.5 && m.right <= m.vw + 0.5 && m.over <= 1, `notes ${w}x${h}: the note stays inside its box and the window (${JSON.stringify(m)})`);
    ok(m.doc <= 0, `notes ${w}x${h}: the page does not scroll sideways (${m.doc} px over)`);
    await pg.evaluate(() => { window.__full = true; });
    await pg.fill(T.nameSel, 'Q'.repeat(60)); await pg.dispatchEvent(T.nameSel, 'change'); await settle(pg, 250);
    const m2 = await pg.evaluate(sel => {
      const n = document.querySelector(sel), r = n.getBoundingClientRect(), de = document.documentElement;
      return { text: n.textContent.trim().length, left: r.left, right: r.right, over: n.scrollWidth - n.clientWidth, doc: de.scrollWidth - de.clientWidth, vw: de.clientWidth };
    }, T.note);
    ok(m2.text > 0 && m2.left >= -0.5 && m2.right <= m2.vw + 0.5 && m2.over <= 1 && m2.doc <= 0, `notes ${w}x${h}: the "could not rename" note stays inside and nothing scrolls sideways (${JSON.stringify(m2)})`);
    await pg.context().close();
  }

  // Ctrl+P after a closed preview: this page rebuilds its sheet on every change, so the hidden sheet is the current one
  pg = await open(seedOf([{ name: 'Mine' }]));
  await pg.click('#previewBtn'); await settle(pg, 400);
  await pg.keyboard.press('Escape'); await settle(pg, 400);
  await pg.fill('#wordInput', 'gato: cat'); await pg.click('#saveWordsBtn'); await settle(pg, 300);
  ok((await pg.$eval('#printArea', a => a.textContent)).includes('gato'), 'saved work: Ctrl+P after a closed preview prints the current sheet');
  await pg.context().close();
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
