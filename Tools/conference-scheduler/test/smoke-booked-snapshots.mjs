// smoke-booked-snapshots.mjs — 153 Conference Scheduler: the Student snapshots for the booked slots, and the Spanish slip (WG26, AI-511).
//
//   node Tools/conference-scheduler/test/smoke-booked-snapshots.mjs      (npm run test:booked-snapshots)
//   EVENINGS=300 node ...     that many random evenings (default 12); SEED=<n> the first one; ONLY=fuzz|cases|mutants
//
//   1. random evenings (_booked-world.mjs) against a ledger of children: no record of another child on a page, nothing unasked, whoever is
//      certain has a page and nobody else, in the order of the evening, a page that leaves something out says so; the teacher's picks; and
//      every page is, to the last character of its markup, the one 006 prints for that student with nothing ticked;
//   2. the cases one by one: renamed, replaced, archived, by name only, an import with a namesake in another class; the list, the ticks, the
//      projector, a change in another tab, the night view, what is left behind, the link to 006, the pages in the PDF, the Spanish slip;
//   3. broken copies of the page and its modules: each has to be noticed.
// Every name is invented. Port 11900. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { world, env, time } from './_booked-world.mjs';

const PORT = 11900, BASE = `http://127.0.0.1:${PORT}`, URL153 = BASE + '/Tools/153-conference-scheduler.html', URL006 = BASE + '/Tools/006-class-roster-hub.html', ONLY = process.env.ONLY || '';
let passed = 0, failed = 0, quiet = false;
const ok = (v, label) => { if (v) { passed++; return true; } failed++; if (quiet) throw new Error('noticed'); console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const server = await serve(PORT), browser = await launch(), errors = [];
const dayN = n => { const t = new Date(), d = new Date(t.getFullYear(), t.getMonth(), t.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const TODAY = dayN(0), MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDate = iso => `${MONTHS[+iso.slice(5, 7) - 1]} ${+iso.slice(8)}` + (iso.slice(0, 4) === TODAY.slice(0, 4) ? '' : ', ' + iso.slice(0, 4));
const LINE = 'Some records are not shown here. We can go over them together.', OFF = 'Calls and messages home are not listed on this page.';

async function newPage(o = {}) {
  const page = await prepPage(browser, BASE, { width: o.width || 1280, height: o.height || 800 });
  page.setDefaultTimeout(quiet ? 3000 : 6000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  // the page, and the tabs of 006 opened beside it
  if (o.break) for (const at of [page, page.context()]) await at.route('**/*', async r => {
    const m = o.break.filter(x => r.request().url().split(/[?#]/)[0].endsWith(x[0]));
    if (!m.length) return r.fallback();
    let t = await (await r.fetch()).text();
    for (const [f, a, b] of m) { if (t.split(a).length !== 2) throw new Error(`mutant text in ${f}: ${a}`); t = t.replace(a, () => b); }
    await r.fulfill({ body: t, contentType: /html$/.test(m[0][0]) ? 'text/html' : 'text/javascript' });
  });
  await page.addInitScript(() => { window.print = () => { window.__p = (window.__p || 0) + 1; }; });
  return page;
}
const seed = async (page, store, dark) => { await page.goto(BASE + '/_shared/base.css'); await page.evaluate(([s, dark]) => { localStorage.clear(); if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })); Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))); }, [store, !!dark]); };
const show = async (page, kind = 'all') => { await page.goto(URL153); await page.waitForFunction(() => window.__ready); await page.click('#snapBox > summary'); await page.waitForFunction(() => document.querySelector('#snapNote').textContent); if (kind !== '30d') await page.selectOption('#snapKind', kind); await settle(page, 20); };
const open = async (store, o = {}) => { const page = await newPage(o); await seed(page, store, o.dark); await show(page, o.kind); return page; };
const list = page => page.$$eval('#snapList > li', l => l.map(x => ({ time: x.querySelector('.t').textContent, name: x.querySelector('.nm').textContent, says: x.querySelector('.says').textContent, on: x.querySelector('input').checked, off: x.querySelector('input').disabled })));
const sheets = page => page.$$eval('#printArea > *', s => s.map(x => ({ cls: x.className, html: x.innerHTML, size: x.style.fontSize, h: x.querySelector('h2') ? x.querySelector('h2').textContent : '', sub: x.querySelector('.p-sub') ? x.querySelector('.p-sub').textContent : '', text: x.textContent, dates: [...x.querySelectorAll('td.snap-date')].map(d => [d.closest('section').dataset.source, d.textContent]) })));
const print = async page => { await page.evaluate(() => { window.__p = 0; }); if (await page.isDisabled('#printSnaps')) return []; await page.click('#printSnaps'); const n = await page.evaluate(() => window.__p); return n ? sheets(page) : null; };
const after = page => page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
const pdfPages = b => (b.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const elsewhere = async (page, f, a) => { const o = await page.context().newPage(); await o.goto(BASE + '/_shared/base.css'); await o.evaluate(f, a); await settle(page, 250); await o.close(); };
const noMain = s => { const o = {}; Object.keys(s).forEach(k => { if (!/^(conference-scheduler|gvb-a11y-prefs)$/.test(k)) o[k] = s[k]; }); return JSON.stringify(o, Object.keys(o).sort()); };
const stored = page => page.evaluate(() => ({ ...localStorage }));

/* ── 1. random evenings ───────────────────────────────────────────────── */
const T = { evenings: 0, sheets: 0, held: 0, picks: 0, none: 0, same: 0 };
const pmTime = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} PM`; };
function judge(w, made, slotsWanted, label) {
  const dateOwner = {}; Object.entries(w.dayOf).forEach(([d, u]) => { dateOwner[shortDate(d)] = u; });
  eq(made.map(m => m.h + '|' + m.sub.split(' · ')[0]), slotsWanted.map(s => w.now[s.u].name + '|' + w.now[s.u].roster), label + ': a page for each slot that is certain, in the order of the evening, and no other');
  made.forEach((m, i) => {
    const u = slotsWanted[i] && slotsWanted[i].u; if (!u) return;
    T.sheets++;
    const toks = m.text.match(/W\d+x/g) || [], other = toks.filter(t => w.owners[t] !== u), days = m.dates.filter(d => d[0] === 'attendance');
    ok(!other.length && days.every(d => dateOwner[d[1]] === u), `${label}: ${m.h}: nothing of another child (${other} ${days.filter(d => dateOwner[d[1]] !== u)})`);
    ok(!/GUARDIAN|NOTE|Email|Points|PM|Done|booked/.test(m.text), `${label}: ${m.h}: no contact, no points, nothing of the slot`);
    const contact = w.store.pcl_entries_v1.some(e => w.owners[e.reason] === u && e.student === m.h);
    if (contact) ok(m.text.includes(OFF), `${label}: ${m.h}: the page says that contacts are not listed`);
    const his = Object.keys(w.dayOf).filter(d => w.dayOf[d] === u).length + w.store.mwt_items.filter(t => w.owners[t] === u).length;
    if (his > days.length + toks.length && !w.now[u].cut) { T.held++; ok(m.text.includes(LINE), `${label}: ${m.h}: ${his} records, ${days.length + toks.length} on the page, and it says so`); }
  });
}
async function evening(page, hub, no) {
  const w = world(no, TODAY), label = 'evening ' + no;
  w.store.mwt_items = Object.values(w.store.mwt_v1.data.sections).flatMap(s => s.assignments.map(a => a.title));
  const { mwt_items, ...store } = w.store;
  await seed(page, store); const before = await stored(page); await show(page);
  const sure = s => { const k = w.now[s.u]; return !!s.id && !!k.roster && k.id === s.id && k.name === s.name; };
  const lines = await list(page);
  eq(lines.map(l => l.time + '|' + l.name), w.slots.map(s => pmTime(time(s.i)) + '|' + s.name), label + ': a line for each booked slot');
  eq(lines.map(l => l.on), w.slots.map(sure), label + ': ticked when it is certain, no tick to set when it is not');
  let made = await print(page); T.evenings++; T.none += lines.filter(l => !l.on).length;
  judge(w, made || [], w.slots.filter(sure), label);
  lines.filter(l => l.on).forEach((l, i) => ok(/some records are not shown/.test(l.says) === ((made || [])[i] || { text: '' }).text.includes(LINE), `${label}: ${l.name}: the list says what the page says (${l.says})`));
  await after(page);
  // the teacher says who it is, for up to three slots whose child is on a roster
  const said = w.slots.filter(s => !sure(s) && w.now[s.u].roster && w.now[s.u].id && !w.slots.some(x => x !== s && x.id === w.now[s.u].id)).slice(0, 3);
  for (const s of said) {
    const sel = page.locator(`#snapList select[data-fk="w:${s.i}"]`), k = w.now[s.u];
    if (!await sel.count()) { ok(false, `${label}: ${s.name}: a student can be picked`); continue; }
    await sel.selectOption({ label: `${k.name} (${k.roster})` }); await page.click(`#snapList li:has(select[data-fk="w:${s.i}"]) button`); T.picks++;
  }
  if (said.length) { made = await print(page); judge(w, made || [], w.slots.filter(s => sure(s) || said.includes(s)), label + ', picked'); await after(page); }
  ok(noMain(await stored(page)) === noMain(before), label + ': no key of another tool was written');
  // 006 prints the same page for each of them
  if (!made || !made.length) return;
  await hub.goto(URL006); await settle(hub, 60);
  const kids = w.slots.filter(s => sure(s) || said.includes(s)); let cls = '';
  for (let i = 0; i < made.length; i++) {
    const k = w.now[kids[i].u];
    if (cls !== k.roster) { await hub.selectOption('#rosterSwitch', k.roster); cls = k.roster; await settle(hub, 20); await hub.selectOption('#snapRange', 'all'); }
    await hub.selectOption('#snapStudent', k.id); await hub.click('#snapPrintBtn');
    const g = await hub.evaluate(() => { const a = document.getElementById('snapPrintArea'), o = { html: a.innerHTML, size: a.style.fontSize }; window.dispatchEvent(new Event('afterprint')); return o; });
    T.same++; ok(g.html === made[i].html && g.size === made[i].size, `${label}: ${k.name}: the page is the one 006 prints`);
  }
}
if (!ONLY || ONLY === 'fuzz') {
  const page = await newPage(), hub = await page.context().newPage(); hub.setDefaultTimeout(6000); hub.on('pageerror', e => errors.push(e.message)); await hub.addInitScript(() => { window.print = () => {}; });
  const first = Number(process.env.SEED || 1), n = Number(process.env.EVENINGS || 12);
  for (let i = first; i < first + n; i++) { try { await evening(page, hub, i); } catch (e) { failed++; console.log(`  FAIL evening ${i} threw: ${String(e.message).split('\n')[0]}`); } }
  console.log('  ', JSON.stringify(T));
  ok(T.held > 0 && T.picks > 0 && T.none > 0, 'the evenings had held records, picks and slots without a page');
  await page.context().close();
}

/* ── 2. the cases ─────────────────────────────────────────────────────── */
const rec = (id, name, preferred = '') => ({ id, name, preferred, say: '' });
const school = (classes, slots, more = {}, ev = {}) => ({
  np_rosters: Object.fromEntries(Object.entries(classes).map(([c, l]) => [c, l.map(x => x.name)])),
  crh_students_v1: { version: 1, rosters: Object.fromEntries(Object.entries(classes).map(([c, l]) => [c, { meta: {}, students: l, orphans: [] }])) },
  'conference-scheduler': env({ v: 1, current: 'e1', events: { e1: { title: 'Fall', date: '2027-03-02', start: '16:00', end: '18:00', minutes: 10, breakEvery: 0, breakMinutes: 0, room: '12', roster: 'P1', ...ev,
    slots: Array.from({ length: 12 }, (_, i) => ({ time: time(i), mins: 10, studentId: null, name: '', guardian: '', lang: 'en', status: 'open', note: '', ...(slots[i] ? { studentId: slots[i][0], name: slots[i][1], status: 'booked', ...slots[i][2] } : {}) })) } } }), ...more });
const TOM = rec('it', 'Tom Ek'), BEA = rec('ib', 'Bea Lund'), LEO = rec('il', 'Leo Marsh');
const missing = (cls, rows) => ({ mwt_v1: env({ v: 1, current: cls, sections: { [cls]: { rosterName: cls, students: rows.map(([id, name]) => ({ id, name })).filter((x, i, a) => a.findIndex(y => y.id === x.id) === i), assignments: rows.map((r, i) => ({ id: 'a' + i, title: r[2], due: dayN(3) })), cells: Object.fromEntries(rows.map((r, i) => ['a' + i, { [r[0]]: 'M' }])) } } }) });
const says = async page => (await list(page)).map(l => l.says);

async function cases(o = {}) {
  let page;
  const go = async (store, x = {}) => { if (page) await page.context().close(); page = await open(store, { ...o, ...x }); };
  // who it is
  await go(school({ P1: [rec('it', 'Tomas Ek'), BEA, LEO] }, [['it', 'Tom Ek'], ['ib', 'Bea Lund']], missing('P1', [['it', 'Tomas Ek', 'Poster'], ['ib', 'Bea Lund', 'Essay']])));
  ok(/^This student is Tomas Ek in Class Roster Hub now/.test((await says(page))[0]), 'renamed: the list says the name of now: ' + (await says(page))[0]);
  eq((await print(page) || []).map(s => s.h), ['Bea Lund'], 'renamed: no page until the teacher has said who is coming'); await after(page);
  eq(await page.$eval('#snapList select', s => s.options[1].textContent), 'Tomas Ek (P1)', 'renamed: the student of now is offered first');
  await page.click('#snapList .who2 button'); ok(/Choose a student first/.test(await page.textContent('#snapNote')), 'Use without a choice asks for one');
  await page.selectOption('#snapList select', { index: 1 }); await page.click('#snapList .who2 button');
  eq((await print(page) || []).map(s => s.h), ['Tomas Ek', 'Bea Lund'], 'picked: both, in the order of the evening'); await after(page);
  eq(await page.textContent('.slot-btn[data-slot="0"]'), '4:00 PM: Tomas Ek', 'and the slot has the name of now');
  // replaced by a namesake; archived; nobody; preferred name
  const arch = school({ P1: [rec('new', 'Tom Ek'), rec('ip', 'Samuel Oduya', 'Sam Oduya')] }, [['it', 'Tom Ek'], ['ix', 'Una Ek'], ['iz', 'Kit Lund'], ['ip', 'Sam Oduya']]);
  arch.crh_students_v1.rosters.P1.archived = [rec('ix', 'Una Ek')];
  await go(arch); let s = await says(page);
  ok(/is on no roster now; another one has this name in P1/.test(s[0]), 'replaced by a namesake: ' + s[0]); ok(/archived/.test(s[1]), 'archived: ' + s[1]); ok(/is on no roster now\. No page/.test(s[2]), 'removed: ' + s[2]);
  eq((await print(page) || []).map(x => x.h), ['Samuel Oduya'], 'the namesake gets nothing; the preferred name is his name too');
  // by name only
  await go(school({ P1: [TOM, BEA, LEO], P2: [rec('it2', 'Tom Ek')] }, [[null, 'Tom Ek'], [null, 'bea  lund'], [null, 'Leo Marsh'], [null, 'Zed Q']])); s = await says(page);
  ok(/more than one student/.test(s[0]) && /One student has this name, in P1/.test(s[1]) && /No student in Class Roster Hub/.test(s[3]), 'by name only: two, one, none: ' + s.join(' / '));
  eq([await page.isDisabled('#printSnaps'), await page.isDisabled('#previewSnaps'), await page.textContent('#snapNote'), await page.textContent('#snapAllBtn')], [true, true, '0 of 4 booked slots will have a page.', 'Use the 2 students found by name'], 'by name only: no page, and one button for all that one student has');
  await page.click('#snapAllBtn'); eq((await print(page) || []).map(x => x.h), ['Bea Lund', 'Leo Marsh'], 'one press: those two and nobody else');
  // a class 006 has not opened
  const np = school({ P1: [TOM] }, [[null, 'Tom Ek']]); delete np.crh_students_v1; await go(np); ok(/open P1 there and save it/.test((await says(page))[0]), 'a class without records: open it there');
  // a name put back in the Name Picker, and the old record that is still beside the class
  const orphan = school({ P1: [BEA] }, [['it', 'Tom Ek'], ['ib', 'Bea Lund']]); orphan.np_rosters.P1.push('Tom Ek'); orphan.crh_students_v1.rosters.P1.orphans = [TOM]; await go(orphan);
  eq([/archived/.test((await says(page))[0]), (await print(page) || []).map(x => x.h)], [true, ['Bea Lund']], 'an old record is not the child who has the name now until 006 has asked'); await after(page);
  // an import with a name that another roster has too
  await go(school({ P1: [TOM, BEA], P2: [rec('it2', 'Tom Ek')] }, []));
  await page.fill('#impPaste', 'Teacher\tTime\tStudent\nMs. A\t4:00\tTom Ek\nMs. A\t4:10\tBea Lund'); await page.click('#impRead'); await page.click('#impPlace');
  const d = await page.evaluate(() => JSON.parse(localStorage.getItem('conference-scheduler')).data.events.e1.slots.slice(0, 2).map(x => [x.name, x.studentId]));
  eq(d, [['Tom Ek', null], ['Bea Lund', 'ib']], 'import: a name two rosters have is nobody\'s id');
  ok(/more than one student \(P2 has one\)\. Who is it/.test(await page.textContent('#impList li.ask')), 'import: and it asks');
  await page.selectOption('#impList select', { label: 'Tom Ek (P2)' }); await page.click('#impList li.ask button');
  eq((await print(page) || []).map(x => x.h + ' ' + x.sub.slice(0, 2)), ['Tom Ek P2', 'Bea Lund P1'], 'import: the one of the other roster can be chosen'); await after(page);

  // held, nothing found, ticks, the link, the projector, another tab, night
  const held = school({ P1: [TOM, BEA, LEO], P2: [rec('it2', 'Tom Ek')] }, [['it', 'Tom Ek', { note: 'PRIVATE', guardian: 'G. Ek' }], ['ib', 'Bea Lund'], ['il', 'Leo Marsh']],
    { ...missing('P1', [['s1', 'Tom Ek', 'Poster'], ['ib', 'Bea Lund', 'Essay']]), pcl_entries_v1: [{ id: 'e1', student: 'Bea Lund', date: dayN(2), method: 'Email', reason: 'SECRET', initials: '', outcome: 'SECRET' }] });
  await go(held); s = await says(page);
  eq(s, ['P1: some records are not shown: look at this student in Class Roster Hub. P2 has another student of this name.', 'P1: ready', 'P1: ready, but nothing was found for these dates'], 'the three kinds of line');
  let m = await print(page); ok(m && m.length === 3 && m[0].text.includes(LINE) && !/Poster/.test(m[0].text) && /Essay/.test(m[1].text) && !m.some(x => /SECRET|PRIVATE|G\. Ek/.test(x.text)), 'held is said and not printed; contacts, note and guardian are not there');
  eq(await page.title(), 'Conference Scheduler', 'the file name has no child in it');
  await after(page); eq(await page.$$eval('#printArea *', x => x.length), 0, 'nothing is left after the print');
  await page.click('#snapList li:nth-child(2) .pick'); eq([(await print(page) || []).map(x => x.h), await page.textContent('#snapNote')], [['Tom Ek', 'Leo Marsh'], '2 of 3 booked slots will have a page.'], 'a tick taken off: no page'); await after(page);
  await page.click('#previewSnaps'); await page.waitForSelector('dialog.pk-preview[data-pk-pages]'); eq(await page.getAttribute('dialog.pk-preview', 'data-pk-pages'), '2', 'the preview has a page each');
  await elsewhere(page, () => localStorage.setItem('mwt_v1', localStorage.getItem('mwt_v1').replace('Essay', 'Essay 2')));
  eq([await page.$$eval('dialog.pk-preview', x => x.length), await page.$$eval('#printArea *', x => x.length)], [0, 0], 'a record changed in another tab: the open preview is closed and wiped');
  await page.evaluate(() => { const v = JSON.parse(localStorage.getItem('np_rosters')); v.P1[2] = 'Leo Lund'; localStorage.setItem('np_rosters', JSON.stringify(v)); const c = JSON.parse(localStorage.getItem('crh_students_v1')); c.rosters.P1.students[2].name = 'Leo Lund'; localStorage.setItem('crh_students_v1', JSON.stringify(c)); });
  eq([await print(page), /Look at the list again/.test(await page.textContent('#snapNote')), /Leo Lund/.test((await says(page))[2])], [null, true, true], 'the list was out of date and nobody told the page: nothing prints, the list is new');
  const href = await page.getAttribute('#snapList a', 'href'); ok(/^006-class-roster-hub\.html#snapshot=it&dates=all$/.test(href), 'the link has an id and no name: ' + href);
  const hub = await page.context().newPage(); await hub.goto(BASE + '/Tools/' + href); await settle(hub, 400);
  eq([await hub.$eval('#snapStudent', x => x.selectedOptions[0].textContent), await hub.inputValue('#snapRange'), await hub.inputValue('#rosterName'), await hub.evaluate(() => location.hash), /Poster/.test(await hub.textContent('#snapBody'))], ['Tom Ek', 'all', 'P1', '', true], '006 opens at that student with the same dates, and what was held is on its screen');
  await hub.close();
  await elsewhere(page, () => localStorage.setItem('gvb-command-center:settings', '{"projector":true}'));
  eq([await page.isVisible('#snapList'), await page.$$eval('#snapList li', x => x.length), await page.isVisible('#snapShow')], [false, 0, true], 'projector mode: the list is gone');
  await page.click('#snapShow'); eq(await page.$$eval('#snapList li', x => x.length), 3, 'Show here brings it back');
  await page.click('#viewNight'); await settle(page, 60); eq([await page.$eval('#snapBox', x => x.open), await page.$$eval('#snapList li', x => x.length)], [false, 0], 'the night view closes the list');
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint'))); eq(await page.getAttribute('#printArea', 'data-print'), 'schedule', 'Ctrl+P is the schedule as before');

  // two pages for one child, and the next child on a page of its own
  const many = Array.from({ length: 14 }, (_, c) => 'Section ' + (c + 1) + ' of a very long name for one class of the day');
  const big = school({ P1: [TOM, BEA] }, [['it', 'Tom Ek'], ['ib', 'Bea Lund']], { alc_v1: env({ v: 1, current: many[0], sections: Object.fromEntries(many.map((c, i) => [c, { rosterName: 'P1', students: [{ id: 'it', name: 'Tom Ek' }], days: Object.fromEntries([1, 2, 3].map(q => [dayN(q + 3 * i), { a: { it: 'A' }, l: {} }])) }])) }),
    mwt_v1: env({ v: 1, current: many[0], sections: Object.fromEntries(many.concat(many.map(x => x + ' b')).map((c, i) => [c, { rosterName: 'P1', students: [{ id: 'it', name: 'Tom Ek' }], assignments: [{ id: 'q' + i, title: 'Item ' + i, due: dayN(4) }], cells: { ['q' + i]: { it: 'M' } } }])) }) });
  await go(big); m = await print(page); eq(m && m.length, 2, 'two children');
  const shot = process.env.SNAP_SHOTS, n = pdfPages(await page.pdf({ preferCSSPageSize: true, ...(shot ? { path: shot + '/two-children.pdf' } : {}) }));
  const one = await page.context().newPage(); await one.goto(URL006); await settle(one, 200); await one.selectOption('#snapRange', 'all'); await one.selectOption('#snapStudent', 'it'); await one.evaluate(() => { window.print = () => {}; }); await one.click('#snapPrintBtn');
  const alone = pdfPages(await one.pdf({ preferCSSPageSize: true }));
  ok(alone > 1 && n === alone + 1 && m && /snap-wrap/.test(m[0].html), `the PDF: the first child has as many pages as in 006 (${alone}), the next one starts on a new page (${n} in all)`);
  await page.context().close(); page = null;
}
/* the Spanish slip */
async function spanish(o = {}) {
  const page = await newPage(o), es = { lang: 'es', guardian: 'Ana Ek' };
  const read = () => page.$$eval('#printArea .pk-card', c => c.map(x => [x.className.includes('gap') ? 'gap' : x.lang || 'en', [...x.children].map(y => y.textContent.replace(/ /g, ' '))]));
  await seed(page, school({ P1: [TOM, BEA, LEO] }, [['ib', 'Bea Lund'], ['it', 'Tom Ek', es], ['il', 'Leo Marsh']])); await page.goto(URL153); await page.click('#printSlips');
  eq(await read(), [['en', ['Parent-teacher conference', 'Conference for Bea Lund on Tuesday, March 2, 2027, at 4:00 PM, room 12.']], ['en', ['Parent-teacher conference', 'Conference for Leo Marsh on Tuesday, March 2, 2027, at 4:20 PM, room 12.']],
    ['en', ['Parent-teacher conference', 'Conference for Tom Ek on Tuesday, March 2, 2027, at 4:10 PM, room 12.', 'Guardian: Ana Ek']],
    ['es', ['Confirmación de nuestra reunión sobre Tom Ek', 'Estimado/a Ana Ek:', 'Le confirmo nuestra reunión sobre Tom Ek el martes 2 de marzo de 2027, a la hora acordada (4:10 p. m.). Avíseme si algo cambia de su parte.', 'Room 12']]], 'the Spanish slip beside its English one, in the words of 085');
  await seed(page, school({ P1: [TOM, BEA] }, [['ib', 'Bea Lund'], ['it', 'Tom Ek', { lang: 'es' }]], {}, { date: '', room: '' })); await page.goto(URL153); await page.click('#printSlips');
  eq((await read()).slice(1), [['gap', []], ['en', ['Parent-teacher conference', 'Conference for Tom Ek at 4:10 PM.']], ['es', ['Confirmación de nuestra reunión sobre Tom Ek', 'Le confirmo nuestra reunión sobre Tom Ek, a la hora acordada (4:10 p. m.). Avíseme si algo cambia de su parte.']]], 'no date, room or guardian: left out whole; the pair starts on the left');
  const long = 'Wolfeschlegelsteinhausenbergerdorff-Featherstonehaugh the Younger of Somewhere Far';
  await seed(page, school({ P1: [TOM] }, Object.fromEntries([0, 1, 2, 3].map(i => [i, [null, long.slice(0, 78) + i, { lang: 'es', guardian: long.slice(0, 80) }]])))); await page.goto(URL153); await page.click('#printSlips'); await page.emulateMedia({ media: 'print' });
  const bad = await page.evaluate(() => { const out = [], c = [...document.querySelectorAll('#printArea .csch-slip')]; c.forEach((x, i) => { const b = x.getBoundingClientRect(); if (x.scrollHeight > x.clientHeight + 1) out.push('tall'); if (x.lang === 'es' && Math.abs(b.top - c[i - 1].getBoundingClientRect().top) > 1) out.push('not beside'); x.querySelectorAll('h2, p').forEach(e => { const r = document.createRange(); r.selectNodeContents(e); for (const q of r.getClientRects()) if (q.right > b.right + 1 || q.bottom > b.bottom + 1 || q.left < b.left - 1) out.push(e.textContent.slice(0, 20)); }); }); return out; });
  eq(bad, [], 'the longest names stay inside the slip'); await page.emulateMedia({ media: null });
  eq(pdfPages(await page.pdf({ preferCSSPageSize: true })), 2, 'four pairs, three to a page: two pages');
  await page.context().close();
}
/* the look of the list, and that the sheet is drawn in 153 as in 006 */
async function look() {
  const long = 'Wolfeschlegelsteinhausenbergerdorff-Featherstonehaugh the Younger of Somewhere', C = 'Period 2 Geography of the whole wide world and its many seas, honors';
  const st = school({ [C]: [rec('it', long), BEA, LEO], P2: [rec('it2', long)] }, [['it', long], ['ib', 'Bea Lund'], ['xx', long], [null, long], [null, 'Leo Marsh']], missing(C, [['s1', long, 'Poster'], ['ib', 'Bea Lund', 'Essay']]), { roster: C });
  for (const [width, height] of [[1280, 720], [1024, 768], [1920, 1080], [360, 740]]) {
    const page = await open(st, { width, height });
    const bad = await page.evaluate(() => { const out = [], box = document.getElementById('snapBox').getBoundingClientRect(), w = document.createTreeWalker(document.getElementById('snapBox'), NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (!n.textContent.trim() || n.parentElement.closest('option')) continue; const r = document.createRange(); r.selectNodeContents(n); const c = n.parentElement.closest('.nm, .says, button, .hint, summary, p') || document.getElementById('snapBox'), b = c.getBoundingClientRect(); for (const q of r.getClientRects()) if (q.width && (q.right > b.right + 1 || q.left < b.left - 1 || q.right > box.right + 1)) { out.push(n.textContent.slice(0, 30)); break; } }
      document.querySelectorAll('.snap-line').forEach(l => { const k = [...l.children].map(x => x.getBoundingClientRect()); k.forEach((a, i) => k.slice(i + 1).forEach(b => { if (a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1) out.push('overlap'); })); }); if (document.documentElement.scrollWidth > document.documentElement.clientWidth) out.push('sideways'); return out; });
    eq(bad, [], `${width} px: every text inside its box, nothing overlaps, no sideways scroll`);
    await page.context().close();
  }
  for (const dark of [false, true]) { const page = await open(st, { dark }); eq((await a11yScan(page)).map(x => x.id + ' ' + JSON.stringify(x.nodes).slice(0, 200)), [], 'axe, ' + (dark ? 'dark' : 'light')); await page.context().close(); }
  const css = root => { const d = document.querySelector(root); return [d, ...d.querySelectorAll('*')].map(e => { const c = getComputedStyle(e); return [e === d ? '' : e.tagName, ...['font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'text-transform', 'color', 'margin', 'padding', 'border-top', 'border-left', 'display', 'text-align', 'width', 'height', 'overflow-wrap', 'break-inside'].map(k => c.getPropertyValue(k))].join('|'); }); };
  const page = await open(st, { kind: 'all' }); await page.click('#snapList li:nth-child(2) .pick'); await page.click('#printSnaps');
  const hub = await page.context().newPage(); await hub.goto(URL006); await settle(hub, 200); await hub.selectOption('#rosterSwitch', C); await hub.selectOption('#snapRange', 'all'); await hub.selectOption('#snapStudent', 'it'); await hub.evaluate(() => { window.print = () => {}; }); await hub.click('#snapPrintBtn');
  const seen = []; for (const p of [page, hub]) { await p.setViewportSize({ width: 720, height: 960 }); await p.emulateMedia({ media: 'print' }); seen.push(await p.evaluate(css, p === page ? '.snap-one' : '#snapPrintArea')); }
  const at = seen[0].findIndex((x, i) => x !== seen[1][i]); ok(seen[0].length > 10 && seen[0].length === seen[1].length && at < 0, `on paper every part of the page is drawn as in 006: ${seen[0][at]} / ${seen[1][at]}`);
  await page.context().close();
}
if (!ONLY || ONLY === 'cases') { await cases(); await spanish(); await look(); }

/* ── 3. broken copies ─────────────────────────────────────────────────── */
if (!ONLY || ONLY === 'mutants') {
  const P = '153-conference-scheduler.html', K = 'csch-core.js', S = 'snapshot-sheet.js', keep = [passed, failed];
  for (const [name, story, ...m] of [
    ['a name of now is not compared', cases, [K, 'his = here.filter(has)', 'his = here']],
    ['one student found by name is taken', cases, [K, "    return out;\n  }\n\n  /* ---- the sign-up export", "    if (out.why === 'one') out.who = out.maybe[0];\n    return out;\n  }\n\n  /* ---- the sign-up export"]],
    ['a namesake takes the slot', cases, [K, "      if (his.length) {", "      if (!his.length) his = same;\n      if (his.length) {"]],
    ['an import guesses between two', cases, [K, 'if (t) { twin', 'if (false) { twin']],
    ['two of a name count as one', cases, [K, "out.maybe.length > 1 || same", "same"]],
    ['an old record gives its id to a new child', cases, [P, "if (!ids['=' + s.id]) s.id = null; ", '']],
    ['the guard at Print is gone', cases, [P, 'if (snapSig(lines) !== was)', 'if (false)']],
    ['the ticks are not read', cases, [P, 'return l.who && !snap.off[l.key];', 'return l.who;']],
    ['the pages stay after a print', cases, [P, "built = false; snapWipe(); });", 'built = false; });']],
    ['another tab is not heard', cases, [P, "    snapClose();      // a preview or a page made before", '    // ']],
    ['the projector is not heard', cases, [P, 'return SnapshotSheet.projector() && !snap.override;', 'return false;']],
    ['the night view leaves it open', cases, [P, 'els.snapBox.open = false; renderNight()', 'renderNight()']],
    ['contacts are asked for without ticks', cases, [S, 'include: o.include || {},', ''], ['snapshot-view.js', "src === 'contacts' && res.asked !== true", "src === 'contacts' && false"]],
    ['no page break between two children', cases, [P, 'pk-ink-safe pk-page', 'pk-ink-safe']],
    ['held is called ready', cases, [S, "s.notComplete && s.source !== 'contacts'", 'false']],
    ['006 does not hear the link', cases, ['006-class-roster-hub.html', 'snapStart(); snapOpenAsked();', 'snapStart();']],
    ['the Spanish pair starts anywhere', spanish, [P, "if (!p) return h('div', 'csch-gap');", 'if (!p) return null;']],
    ['the Spanish slip keeps a blank', spanish, [K, "if (!date) line = line.replace(ES_DATE, '');", '']],
  ]) {
    quiet = true; const f0 = failed; try { await story({ break: m }); } catch (e) { if (/mutant text/.test(e.message)) console.log('  ' + e.message); failed++; }
    for (const c of browser.contexts()) await c.close();
    const died = failed > f0; quiet = false; [passed, failed] = keep; if (died) keep[0] = ++passed; else { keep[1] = ++failed; console.log('  FAIL broken copy survived: ' + name); }
  }
}
eq([...new Set(errors)].filter(e => !/mutant text/.test(e)), [], 'no page error');
console.log(`\n${passed} passed, ${failed} failed`);
await browser.close(); server.close(); process.exit(failed ? 1 : 0);
