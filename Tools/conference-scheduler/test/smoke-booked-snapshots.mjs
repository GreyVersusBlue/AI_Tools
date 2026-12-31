// smoke-booked-snapshots.mjs — 153 Conference Scheduler: the Student snapshots for the booked slots, and the Spanish slip (WG26, AI-511).
//
//   node Tools/conference-scheduler/test/smoke-booked-snapshots.mjs      (npm run test:booked-snapshots)
//   EVENINGS=300 node ...     that many random evenings (default 12); SEED=<n> the first one; ONLY=fuzz|presses|cases|mutants (PART=<text>: only the broken copies with it in the name)
//
//   1. random evenings (_booked-world.mjs) against a ledger of children: no record of another child on a page, nothing unasked, whoever is
//      certain has a page and nobody else, in the order of the evening, a page that leaves something out says so; the teacher's picks; and
//      every page is, to the last character of its markup, the one 006 prints for that student with nothing ticked;
//  1b. random presses of every button and field in the slot rows, with a slot or a family chosen, against a ledger of each slot's student, guardian, language, note and what waits;
//   2. the cases one by one: every button of a slot row, last year's class in the archive, an evening of before v1119, one student on two rosters, the guardian of the one before, renamed, replaced, archived, by name only, an import with a namesake in another class; the list, the ticks, the
//      projector, a change in another tab, the night view, what is left behind, the link to 006, the pages in the PDF, the Spanish slip;
//   3. broken copies of the page and its modules: each has to be noticed.
// Every name is invented. Port 11900. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { world, env, time, rng } from './_booked-world.mjs';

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
const T = { evenings: 0, old: 0, asked: 0, sheets: 0, held: 0, picks: 0, others: 0, none: 0, same: 0, slips: 0, waited: 0 };
const pmTime = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} PM`; };
function judge(w, made, slotsWanted, label) {
  const dateOwner = {}; Object.entries(w.dayOf).forEach(([d, u]) => { dateOwner[shortDate(d)] = u; });
  eq(made.map(m => m.h + '|' + m.sub.split(' · ')[0]), slotsWanted.map(s => w.now[s.u].name + '|' + w.now[s.u].roster), label + ': a page for each slot that is certain, in the order of the evening, and no other');
  made.forEach((m, i) => {
    const u = slotsWanted[i] && slotsWanted[i].u; if (!u) return;
    T.sheets++;
    const toks = m.text.match(/W\d+x/g) || [], other = toks.filter(t => w.owners[t] !== u), days = m.dates.filter(d => d[0] === 'attendance');
    ok(!other.length && days.every(d => dateOwner[d[1]] === u), `${label}: ${m.h}: nothing of another child (${other} ${days.filter(d => dateOwner[d[1]] !== u)})`);
    ok(!/GU\d+n|NOTE|Email|Points|PM|Done|booked/.test(m.text), `${label}: ${m.h}: no contact, no points, nothing of the slot`);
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
  const sure = s => { const k = w.now[s.u]; return !!s.id && !!k.roster && k.id === s.id && k.name === s.name && !(s.old && s.twin); };
  const lines = await list(page);
  eq(lines.map(l => l.time + '|' + l.name), w.slots.map(s => pmTime(time(s.i)) + '|' + s.name), label + ': a line for each booked slot');
  eq(lines.map(l => l.on), w.slots.map(sure), label + ': ticked when it is certain, no tick to set when it is not');
  let made = await print(page); T.evenings++; T.none += lines.filter(l => !l.on).length;
  judge(w, made || [], w.slots.filter(sure), label);
  lines.filter(l => l.on).forEach((l, i) => ok(/some records are not shown/.test(l.says) === ((made || [])[i] || { text: '' }).text.includes(LINE), `${label}: ${l.name}: the list says what the page says (${l.says})`));
  await after(page);
  if (w.slots[0] && w.slots[0].old) T.old++;
  // the teacher says who it is, for up to four slots whose child is on a roster
  const said = w.slots.filter(s => !sure(s) && w.now[s.u].roster && w.now[s.u].id && !w.slots.some(x => x !== s && x.id === w.now[s.u].id)).slice(0, 4);
  for (const s of said) {
    const sel = page.locator(`#snapList select[data-fk="w:${s.i}"]`), k = w.now[s.u];
    if (!await sel.count()) { ok(false, `${label}: ${s.name}: a student can be picked`); continue; }
    if (s.id === k.id && k.name === s.name) { T.asked++; await page.click(`#snapList [data-fk="y:${s.i}"]`); }
    else { await sel.selectOption({ label: `${k.name} (${k.roster})` }); await page.click(`#snapList li:has(select[data-fk="w:${s.i}"]) .who2 button.secondary`); T.picks++; }
    s.moved = s.id ? s.id !== k.id : s.name.toLowerCase() !== k.name.toLowerCase();
  }
  // ... and one slot is given to somebody else, who has none
  const gone = w.slots.find(s => !sure(s) && !said.includes(s)), used = w.slots.map(s => (said.includes(s) ? w.now[s.u].id : s.id));
  const next = gone && Object.entries(w.now).find(([u, k]) => k.roster && k.id && +u !== gone.u && k.name.toLowerCase() !== gone.name.toLowerCase() && !used.includes(k.id) && !w.slots.some(s => s.u === +u));
  if (next) {
    await page.locator(`#snapList select[data-fk="w:${gone.i}"]`).selectOption({ label: `${next[1].name} (${next[1].roster})` }); await page.click(`#snapList li:has(select[data-fk="w:${gone.i}"]) .who2 button.secondary`);
    gone.was = gone.u; gone.u = +next[0]; gone.moved = true; said.push(gone); T.others++;
  }
  // whose guardian is on paper: only the one of the child who is in the slot now, and never one that waits for a word
  const papers = async (word, waits) => {
    for (const [b, q] of [['#printSlips', '.csch-slip'], ['#printSched', '.csch-table tbody tr']]) {
      await page.click(b); const got = await page.$$eval('#printArea ' + q, x => x.filter(y => y.lang !== 'es').map(y => y.textContent)); await after(page);
      const es = b === '#printSlips' ? await page.$$eval('#printArea .csch-slip[lang=es]', x => x.length) : -1;
      w.slots.forEach(s => {
        const mine = got.find(x => x.includes(pmTime(time(s.i)))) || '', g = mine.match(/GU\d+n/g) || [], want = s.guardian && (s.was ? false : !s.moved || !waits); T.slips++;
        ok(JSON.stringify(g) === JSON.stringify(want ? [s.guardian] : []) && g.every(x => x === 'GU' + s.u + 'n'), `${label}: ${s.name}: ${word}, ${b}: the guardian (${g}, wanted ${want ? s.guardian : 'none'})`);
      });
      if (es >= 0) eq(es, w.slots.filter(s => s.lang === 'es' && !s.was && (!s.moved || !waits)).length, `${label}: ${word}: the Spanish slips`);
    }
  };
  await papers('before the word', true);
  for (const s of w.slots.filter(x => x.moved)) { T.waited++; await page.click(`#snapList [data-fk="xsnap${s.was ? 'Clear' : 'Keep'}${s.i}"]`); }
  await papers('after it', false);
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
  ok(T.held > 0 && T.picks > 0 && T.none > 0 && T.asked > 0 && T.others > 0 && T.waited > 0, 'the evenings had held records, picks, old slots asked about, slots given to somebody else and slots without a page');
  await page.context().close();
}

/* ── 1b. random presses in the slot rows, against a ledger of what is in each slot ── */
const P2 = { evenings: 0, presses: 0, keep: 0, clearWas: 0, withSlot: 0, withFamily: 0, moves: 0, placed: 0, seated: 0, twice: 0 };
async function pressing(page, no, presses = 60) {
  const w = world(no, TODAY), r = rng(no * 7 + 3), n = k => Math.floor(r() * k), label = 'presses ' + no, NIL = { id: null, name: '', guardian: '', lang: 'en', note: '', status: 'open', was: null };
  await seed(page, w.store); await show(page); P2.evenings++;
  const book = w.store['conference-scheduler'].data.events.e1.slots.map(s => ({ id: s.studentId, name: s.name, guardian: s.guardian, lang: s.lang, note: s.note, status: s.status, was: null }));
  let sel = null, no2 = 0;      // sel: { slot } or { fam: { id, name } }
  const click = q => page.evaluate(q => { const b = document.querySelector(q); if (!b || b.disabled) return false; b.click(); return true; }, q);
  const set = (q, v) => page.evaluate(([q, v]) => { const e = document.querySelector(q); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [q, v]);
  const ids = Object.fromEntries(w.store.crh_students_v1 ? Object.entries(w.store.crh_students_v1.rosters).map(([c, x]) => [c, x.students]) : []), evening = w.store['conference-scheduler'].data.events.e1.roster;
  const taken = s => s.status === 'booked' || s.status === 'done';
  for (let k = 0; k < presses; k++) {
    const free = book.map((x, j) => (x.status === 'open' ? j : -1)).filter(j => j >= 0), i = sel && sel.fam && free.length && r() < 0.5 ? free[n(free.length)] : n(20), s = book[i], waits = book.map((x, j) => (x.was ? j : -1)).filter(j => j >= 0), kind = n(12); let what = '';
    if (sel) P2[sel.fam ? 'withFamily' : 'withSlot']++;
    if (kind < 3) {
      what = 'slot ' + i; const did = await click(`#slotList .slot-btn[data-slot="${i}"]`);
      ok(did === (s.status !== 'blocked'), `${label}: ${what} can be pressed`);
      if (did && sel && sel.fam) { if (s.status === 'open') { Object.assign(s, NIL, { id: sel.fam.id, name: sel.fam.name, status: 'booked' }); sel = null; P2.placed++; } }
      else if (did && sel) { if (sel.slot !== i) { const t = { ...s }; Object.assign(s, book[sel.slot]); Object.assign(book[sel.slot], t); P2.moves++; } sel = null; }
      else if (did && taken(s)) sel = { slot: i };
    } else if (kind < 5) {
      const got = await page.evaluate(x => { const b = [...document.querySelectorAll('#famList button')]; if (!b.length) return null; const c = b[Math.floor(x * b.length)]; c.click(); return c.textContent; }, r());
      what = 'family ' + got; if (got) { const one = (ids[evening] || []).find(x => x.name === got); sel = sel && sel.fam && sel.fam.name === got ? null : { fam: { id: one ? one.id : null, name: got } }; }
    } else if (kind < 8 && waits.length) {
      const j = waits[n(waits.length)], keep = r() < 0.5, at = r() < 0.7 ? '#slotList' : '#snapList', x = book[j]; what = `${keep ? 'Keep' : 'Clear what waits'} ${j} in ${at}`;
      ok(await click(`${at} [data-fk="x${at === '#slotList' ? 'slot' : 'snap'}${keep ? 'Keep' : 'Clear'}${j}"]`), `${label}: ${what}: the button is there`);
      if (keep) { x.guardian = x.guardian || x.was.guardian; if (x.lang === 'en') x.lang = x.was.lang; x.note = [x.was.note, x.note].filter(Boolean).join('\n'); P2.keep++; } else P2.clearWas++;
      x.was = null;
    } else if (kind < 10) {
      // somebody else is put into a slot in the list below: what was entered waits
      const got = await page.evaluate(x => { const s = [...document.querySelectorAll('#snapList select')]; if (!s.length) return null; const away = s.filter(e => e.closest('li').querySelector('.was')), e = away[0] || s[Math.floor(x * s.length)], o = [...e.options].filter(q => q.value !== ''), c = o[Math.floor(x * 997) % o.length]; e.value = c.value; e.dispatchEvent(new Event('change')); const l = /^(.*?) \((.*)\)$/.exec(c.textContent), i = +e.dataset.fk.slice(2); [...e.parentNode.querySelectorAll('button')].find(b => b.textContent === 'Use').click(); return [i, l[1], l[2]]; }, r());
      if (got) {
        const x = book[got[0]], st = ids[got[2]].find(q => q.name === got[1]), same = x.id ? x.id === st.id : x.name.toLowerCase() === st.name.toLowerCase(); what = `${got[1]} into ${got[0]}`; P2.seated++;
        if (!same && (x.guardian || x.note || x.lang !== 'en')) { if (x.was) P2.twice++; x.was = { name: x.name, guardian: x.guardian, lang: x.lang, note: x.note }; Object.assign(x, { guardian: '', lang: 'en', note: '' }); }
        x.id = st.id; x.name = st.name; sel = null;
      }
    } else if (kind === 11 && waits.length && r() < 0.6) {
      // the student of a slot where something waits leaves every roster (the store is changed and read again): somebody else can be put in
      const j = waits[n(waits.length)]; what = 'gone ' + j; book[j].id = 'away' + k; sel = null;
      if (r() < 0.6) { book[j].guardian = 'NEW' + (++no2); await set(`#slotList [data-fk="g:${j}"]`, book[j].guardian); }
      await page.evaluate(([j, id]) => { const d = JSON.parse(localStorage.getItem('conference-scheduler')); d.data.events.e1.slots[j].studentId = id; localStorage.setItem('conference-scheduler', JSON.stringify(d)); }, [j, book[j].id]); await show(page);
    } else if (kind === 10 && taken(s)) {
      if (r() < 0.6) { s.guardian = 'NEW' + (++no2); what = `guardian ${i}`; await set(`#slotList [data-fk="g:${i}"]`, s.guardian); } else { s.lang = s.lang === 'es' ? 'en' : 'es'; what = `language ${i}`; await set(`#slotList li:nth-child(${i + 1}) select`, s.lang); }
    } else {
      const act = taken(s) ? 'clear' : s.status === 'open' ? 'block' : 'unblock'; what = act + ' ' + i;
      if (act === 'clear' && r() < 0.5) continue;
      ok(await click(`#slotList [data-act="${act}"][data-slot="${i}"]`), `${label}: ${what} can be pressed`);
      if (act === 'clear') Object.assign(s, NIL); else s.status = act === 'block' ? 'blocked' : 'open'; sel = null;
    }
    P2.presses++;
    const got = (await page.evaluate(() => JSON.parse(localStorage.getItem('conference-scheduler')).data.events.e1.slots)).map((x, j) => [x.time, x.studentId, x.name, x.guardian, x.lang, x.note, x.status, x.was ? [x.was.name, x.was.guardian, x.was.lang, x.was.note] : 0].join('~'));
    const want = book.map((x, j) => [time(j), x.id, x.name, x.guardian, x.lang, x.note, x.status, x.was ? [x.was.name, x.was.guardian, x.was.lang, x.was.note] : 0].join('~'));
    const bad = got.findIndex((x, j) => x !== want[j]);
    if (!ok(bad < 0, `${label}, press ${k}, ${what}: slot ${bad}: ${got[bad]}, the ledger ${want[bad]}`)) return;
  }
}
if (!ONLY || ONLY === 'fuzz' || ONLY === 'presses') {
  const page = await newPage(), first = Number(process.env.SEED || 1), n = Number(process.env.EVENINGS || 6);
  for (let i = first; i < first + n; i++) { try { await pressing(page, i); } catch (e) { failed++; console.log(`  FAIL presses ${i} threw: ${String(e.message).split('\n')[0]}`); } }
  console.log('  ', JSON.stringify(P2));
  ok(n < 6 || Object.values(P2).every(x => x > 0), 'the presses had every kind, with a slot and with a family chosen');
  await page.context().close();
}

/* ── 2. the cases ─────────────────────────────────────────────────────── */
const rec = (id, name, preferred = '') => ({ id, name, preferred, say: '' });
const school = (classes, slots, more = {}, ev = {}) => ({
  np_rosters: Object.fromEntries(Object.entries(classes).map(([c, l]) => [c, l.map(x => x.name)])),
  crh_students_v1: { version: 1, rosters: Object.fromEntries(Object.entries(classes).map(([c, l]) => [c, { meta: {}, students: l, orphans: [] }])) },
  'conference-scheduler': env({ v: 1, current: 'e1', events: { e1: { title: 'Fall', date: '2027-03-02', start: '16:00', end: '18:00', minutes: 10, breakEvery: 0, breakMinutes: 0, room: '12', roster: 'P1', ...ev,
    slots: Array.from({ length: 12 }, (_, i) => ({ time: time(i), mins: 10, studentId: null, name: '', guardian: '', lang: 'en', status: 'open', note: '', ...(slots[i] ? { studentId: slots[i][0], name: slots[i][1], status: 'booked', ...(slots[i][0] ? { sure: true } : {}), ...slots[i][2] } : {}) })) } } }), ...more });
const TOM = rec('it', 'Tom Ek'), BEA = rec('ib', 'Bea Lund'), LEO = rec('il', 'Leo Marsh');
const missing = (cls, rows) => ({ mwt_v1: env({ v: 1, current: cls, sections: { [cls]: { rosterName: cls, students: rows.map(([id, name]) => ({ id, name })).filter((x, i, a) => a.findIndex(y => y.id === x.id) === i), assignments: rows.map((r, i) => ({ id: 'a' + i, title: r[2], due: dayN(3) })), cells: Object.fromEntries(rows.map((r, i) => ['a' + i, { [r[0]]: 'M' }])) } } }) });
const says = async page => (await list(page)).map(l => l.says);

async function cases(o = {}) {
  let page; const part = process.env.CASE ? { presses, lastYear, yesOrOther, numbers, guardians, before119, sameStudent }[process.env.CASE] : null;
  const go = async (store, x = {}) => { if (page) await page.context().close(); page = await open(store, { ...o, ...x }); };
  if (part) { await part(go, () => page); await page.context().close(); return; }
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

  if (!quiet) for (const f of [before119, sameStudent, guardians, lastYear, yesOrOther, presses, numbers]) await f(go, () => page);      // each has broken copies of its own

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
  // the link to a student of the second class
  await go(school({ P1: [TOM, BEA], P2: [rec('ix', 'Una Ek'), rec('it2', 'Tom Ek')] }, [['it2', 'Tom Ek']], missing('P2', [['s1', 'Tom Ek', 'Poster']])));
  const [hub2] = await Promise.all([page.context().waitForEvent('page'), page.click('#snapList a')]); await hub2.waitForLoadState(); await settle(hub2, 400);
  eq([await hub2.inputValue('#rosterSwitch'), await hub2.$eval('#snapStudent', x => x.selectedOptions[0].textContent)], ['P2', 'Tom Ek'], 'the link opens the class of the student, not the first one'); await hub2.close();
  await go(held);
  // another tab changes a roster and the list stays as it was: the preview does not close without a word
  await page.click('#previewSnaps'); await page.waitForSelector('dialog.pk-preview[data-pk-pages]');
  await elsewhere(page, () => { const v = JSON.parse(localStorage.getItem('np_rosters')); v.P2.push('New Kid'); localStorage.setItem('np_rosters', JSON.stringify(v)); });
  eq([await page.$$eval('dialog.pk-preview', x => x.length), await page.textContent('#snapNote')], [0, 'Something changed in the other tools, so the preview was closed. 3 of 3 booked slots will have a page.'], 'the preview closes and the list says why');
  await elsewhere(page, () => localStorage.setItem('gvb-command-center:settings', '{"projector":true}'));
  eq([await page.isVisible('#snapList'), await page.$$eval('#snapList li', x => x.length), await page.isVisible('#snapShow')], [false, 0, true], 'projector mode: the list is gone');
  await page.click('#snapShow'); eq(await page.$$eval('#snapList li', x => x.length), 3, 'Show here brings it back');
  await page.click('#viewNight'); await settle(page, 60); eq([await page.$eval('#snapBox', x => x.open), await page.$$eval('#snapList li', x => x.length)], [false, 0], 'the night view closes the list');
  eq([await page.isVisible('#snapBox'), await page.isVisible('#snapNight') && /are in the setup view/.test(await page.textContent('#snapNight'))], [false, true], 'the night view: it cannot be opened, and a sentence says where it is');
  await page.click('#viewPlan'); eq([await page.isVisible('#snapBox > summary'), await page.isVisible('#snapNight'), await page.$eval('#snapBox', x => x.open)], [true, false, false], '... and in the setup view it is there, closed');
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
/* one part of the cases by itself, for a broken copy */
const alone = part => async o => { let page; await part(async (store, x = {}) => { if (page) await page.context().close(); page = await open(store, { ...o, ...x }); }, () => page); await page.context().close(); };
const slot = (page, i) => page.evaluate(i => JSON.parse(localStorage.getItem('conference-scheduler')).data.events.e1.slots[i], i);
const slips = async page => { await page.click('#printSlips'); const t = await page.$$eval('#printArea .csch-slip', x => x.map(y => (y.lang || 'en') + ' ' + y.textContent)); await after(page); return t; };
const OLD = { sure: undefined };
/* an evening of before v1119: whose name another student has or had */
async function before119(go, now) {
  const P1 = [TOM, BEA], twin = rec('it2', 'Tom Ek'), ask = where => `Booked as Tom Ek of P1, and ${where} another student of this name. No page until you say who is coming.`;
  const two = [['it', 'Tom Ek', OLD], ['ib', 'Bea Lund', OLD]];
  await go(school({ P1, P2: [twin] }, two)); let page = now();
  eq([(await says(page))[0], (await print(page) || []).map(x => x.h)], [ask('P2 has'), ['Bea Lund']], 'an old slot with a namesake in P2: asked, no page; the one with a name of her own is ready'); await after(page);
  await page.click('#snapList button:has-text("Yes, this one")');
  eq([(await print(page) || []).map(x => x.h + ' ' + x.sub.slice(0, 2)), (await slot(page, 0)).sure, (await says(page))[0]], [['Tom Ek P1', 'Bea Lund P1'], true, 'P1: ready, but nothing was found for these dates. P2 has another student of this name.'], 'Yes, this one: a page, and the slot keeps the word'); await after(page);
  await show(page); eq((await list(page)).map(l => l.on), [true, true], 'asked once: not again after a reload');
  const away = (label, where, f) => async () => {
    const s = school({ P1 }, two); f(s, s.crh_students_v1.rosters); await go(s); page = now();
    eq([(await says(page))[0], (await print(page) || []).map(x => x.h)], [ask(where), ['Bea Lund']], 'an old slot, ' + label); await after(page);
  };
  await away('the namesake archived in P2', 'P2 had', (s, r) => { s.np_rosters.P2 = ['Una Ek']; r.P2 = { meta: {}, students: [rec('iu', 'Una Ek')], orphans: [], archived: [twin] }; })();
  await away('the namesake archived in the same class', 'this roster had', (s, r) => { r.P1.archived = [twin]; })();
  await away('an archived name whose record was not kept', 'P2 had', s => { s.np_rosters.P2 = ['Una Ek']; s.crh_archived_students = { P2: ['Tom Ek'] }; })();
  await away('the namesake in an archived class', 'P7 had', s => { s.crh_archive_v1 = { version: 1, rosters: [{ name: 'P7', names: ['Tom Ek'], students: [twin], archivedAt: 5 }], years: [] }; })();
  await away('a class archived before 006 had opened it', 'P7 had', s => { s.crh_archive_v1 = { version: 1, rosters: [{ name: 'P7', names: ['Tom Ek'], students: [], archivedAt: 5 }], years: [] }; })();
  await away('a past year', 'P8 had', s => { s.crh_archive_v1 = { version: 1, rosters: [], years: [{ label: '2025-26', rosters: [{ name: 'P8', names: ['Tom Ek'], students: [twin] }] }] }; })();
  const wrong = school({ P2: [twin] }, two); wrong.crh_archive_v1 = { version: 1, rosters: [{ name: 'P1', names: ['Tom Ek', 'Bea Lund'], students: P1, archivedAt: 5 }], years: [] }; await go(wrong); page = now();
  eq([(await print(page)).length, await page.$eval('#snapList select', s => s.options[1].textContent)], [0, 'Tom Ek (P2)'], 'the class of the old slot is archived: nobody is ready, the other one is offered');
  // a press on the student in this version is not asked about, and an import neither when the namesake is only archived
  const s = school({ P1 }, []); s.crh_archive_v1 = { version: 1, rosters: [{ name: 'P7', names: ['Tom Ek'], students: [twin], archivedAt: 5 }], years: [] }; await go(s); page = now();
  await page.click('#famList button:has-text("Tom Ek")'); await page.click('.slot-btn[data-slot="0"]');
  eq((await says(page))[0], 'P1: ready, but nothing was found for these dates. P7 had another student of this name.', 'pressed on the roster: not asked');
  await page.click('#slotList button[data-act="clear"]'); await page.fill('#impPaste', 'Teacher\tTime\tStudent\tGuardian\nMs. A\t4:00\tTom Ek\tMr. Ek'); await page.click('#impRead'); await page.click('#impPlace');
  eq([await page.$$eval('#impList li.ask', x => x.length), (await slot(page, 0)).studentId, (await slot(page, 0)).sure, (await says(page))[0]], [0, 'it', true, 'P1: ready, but nothing was found for these dates. P7 had another student of this name.'], 'an import: the one of the roster is the one, nothing is asked, and the archived namesake is named');
  // an import's own question: the answer is the teacher's word, the guardian came with the name
  await go(school({ P1, P2: [twin] }, [])); page = now();
  await page.fill('#impPaste', 'Teacher\tTime\tStudent\tGuardian\nMs. A\t4:00\tTom Ek\tMr. Ek\nMs. A\t4:10\tBea Lund\tMs. Lund'); await page.click('#impRead'); await page.click('#impPlace');
  // the slots get other numbers while it stands: the answer still goes to the booking it is about
  await page.selectOption('#impList select', { label: 'Tom Ek' }); await page.fill('#fStart', '15:50'); await page.press('#fStart', 'Tab');
  await page.click('.slot-btn[data-slot="1"]'); await page.click('.slot-btn[data-slot="2"]'); ok(/^4:10 PM: Tom Ek is the name of more than one/.test(await page.textContent('#impList li.ask')), 'the question follows the booking to its new time: ' + await page.textContent('#impList li.ask .what'));
  await page.click('#impList li.ask button');
  eq([(await slot(page, 1)).studentId, (await slot(page, 1)).guardian, (await slot(page, 2)).studentId, (await list(page)).map(l => l.on), /Guardian: Mr\. Ek/.test((await slips(page)).join()), await page.$$eval('.was', x => x.length)], ['ib', 'Ms. Lund', 'it', [true, true], true, 0], '... the answer is the teacher\'s word, also after new times and a trade, and the guardian came with the name');
}
/* last year's class with the same names is archived */
async function lastYear(go, now) {
  const kids = Array.from({ length: 20 }, (_, i) => rec('n' + i, ['Tom', 'Bea', 'Ana', 'Leo', 'Mia'][i % 5] + ' ' + ['Ek', 'Lund', 'Marsh', 'Oduya'][Math.floor(i / 5)]));
  const N = 12, mine = kids.slice(0, N), put = (id, more) => Object.fromEntries(mine.map((k, i) => [i, [id ? k.id : null, k.name, more]]));
  const w = (slots, more = []) => { const s = school({ P1: kids, P2: [rec('x0', 'Una Ek')].concat(more) }, slots); s.crh_archive_v1 = { version: 1, rosters: [{ name: '2025 P1', names: kids.map(k => k.name), students: kids.map(k => ({ ...k, id: 'o' + k.id })), archivedAt: 5 }], years: [] }; return s; };
  await go(w({})); let page = now();
  await page.fill('#impPaste', 'Teacher\tTime\tStudent\n' + mine.map((k, i) => `Ms. A\t${4 + Math.floor(i / 6)}:${i % 6}0\t${k.name}`).join('\n')); await page.click('#impRead'); await page.click('#impPlace');
  eq([await page.$$eval('#impList li.ask', x => x.length), (await list(page)).filter(l => l.on).length], [0, N], 'the same children in the archived class of last year: an import asks nothing and all are ready');
  await go(w(put(false))); page = now();
  ok(/^Booked by name only\. One student has this name, in P1, and 2025 P1 had another student of this name\. No page until/.test((await says(page))[0]), 'by name only: ' + (await says(page))[0]);
  eq([await page.textContent('#snapAllBtn'), await page.isVisible('#snapOld')], [`Use the ${N} students found by name`, false], '... they are found by name');
  await page.click('#snapAllBtn'); eq((await list(page)).filter(l => l.on).length, N, '... in one press');
  // an old evening: one question, one button for all, and a slot whose namesake is on a roster is not one of them
  await go(w(put(true, OLD), [rec('x1', mine[2].name)])); page = now();
  const names = mine.filter((k, i) => i !== 2);
  eq([await page.textContent('#snapOldBtn'), await page.textContent('#snapOldWho'), await page.$$eval('#snapList [data-fk^="y:"]', x => x.length), (await list(page)).filter(l => l.on).length], [`All ${N - 1} are these students`, names.map(k => k.name + ' (P1)').join(', '), N, 0], 'an old evening: one button for all whose namesake is archived, with their names, beside the single ones');
  // somebody else is chosen in the list of one: that slot answers for itself
  await page.selectOption('#snapList select[data-fk="w:4"]', { label: 'Una Ek (P2)' });
  eq([await page.textContent('#snapOldBtn'), (await page.textContent('#snapOldWho')).includes(mine[4].name)], [`All ${N - 2} are these students`, false], 'a slot with somebody chosen beside it is not one of them');
  await page.click('#snapOldBtn');
  const got = await page.evaluate(() => JSON.parse(localStorage.getItem('conference-scheduler')).data.events.e1.slots);
  eq(got.map(s => [s.studentId, s.name, !!s.sure]), mine.map((k, i) => [k.id, k.name, i !== 2 && i !== 4]), 'one press: each of them sure, the other two still asked about');
  eq([await page.isVisible('#snapOld'), (await list(page)).filter(l => l.on).length, await page.$$eval('#snapList [data-fk^="y:"]', x => x.length)], [false, N - 2, 2], '... and the button is gone');
}
/* somebody else is chosen in the list beside 'Yes, this one' */
async function yesOrOther(go, now) {
  await go(school({ P1: [TOM, BEA], P2: [rec('it2', 'Tom Ek')] }, [['it', 'Tom Ek', OLD]])); const page = now(), yes = '#snapList [data-fk="y:0"]', before = JSON.stringify(await slot(page, 0));
  await page.selectOption('#snapList select', { label: 'Tom Ek (P2)' }); eq(await page.isDisabled(yes), true, 'the other one is chosen: Yes, this one is off');
  await page.evaluate(q => document.querySelector(q).click(), yes); eq(JSON.stringify(await slot(page, 0)), before, '... and does nothing');
  await page.selectOption('#snapList select', ''); eq(await page.isDisabled(yes), false, 'nobody is chosen any more: it is on again');
  await page.selectOption('#snapList select', { label: 'Tom Ek (P2)' }); await page.click('#snapList .who2 button.secondary'); eq([(await slot(page, 0)).studentId, (await slot(page, 0)).sure], ['it2', true], 'Use takes the chosen one');
}
/* every button and field of a slot row, with a slot chosen before, a family chosen before, nothing chosen: it does its own work and no other. The whole store is compared. */
async function presses(go, now) {
  const DI = rec('id', 'Di Voss'), KIT = rec('ik', 'Kit Oduya'), left = { name: 'Una Ek', guardian: 'Mr. Una', lang: 'es', note: 'HERS' };
  const seedOf = () => school({ P1: [TOM, BEA, LEO, DI, KIT] }, [['it', 'Tom Ek', { guardian: 'G. Tom' }], ['ib', 'Bea Lund', { guardian: 'G. Bea', lang: 'es', note: 'N' }], ['il', 'Leo Marsh', { was: left }], undefined, [null, '', { status: 'blocked' }]]);
  const evt = page => page.evaluate(() => JSON.parse(localStorage.getItem('conference-scheduler')).data.events.e1);
  const open = s => Object.assign(s, { studentId: null, name: '', guardian: '', lang: 'en', status: 'open', note: '' }) && (delete s.sure, delete s.was), trade = (a, b) => { const t = [a.time, a.mins, b.time, b.mins], x = { ...a }, y = { ...b }; for (const k of Object.keys(a)) delete a[k]; for (const k of Object.keys(b)) delete b[k]; Object.assign(a, y, { time: t[0], mins: t[1] }); Object.assign(b, x, { time: t[2], mins: t[3] }); };
  const FIELDS = [['Keep', '[data-was=keep]', e => { Object.assign(e.slots[2], { guardian: 'Mr. Una', lang: 'es', note: 'HERS' }); delete e.slots[2].was; }], ['Clear of what waits', '[data-was=clear]', e => { delete e.slots[2].was; }],
    ['Clear', '[data-act=clear][data-slot="1"]', e => open(e.slots[1])], ['Block', '[data-act=block][data-slot="3"]', e => { e.slots[3].status = 'blocked'; }], ['Unblock', '[data-act=unblock]', e => { e.slots[4].status = 'open'; }],
    ['a guardian', '[data-fk="g:2"]', e => { e.slots[2].guardian = 'New'; }, (p, q) => p.fill(q, 'New').then(() => p.press(q, 'Tab'))], ['a click in the guardian field', '[data-fk="g:2"]', () => {}],
    ['a language', 'li:nth-child(3) select', e => { e.slots[2].lang = 'es'; }, (p, q) => p.selectOption(q, 'es')], ['a click on the words beside Keep', '.was > span', () => {}],
    ['a slot button without a number', '.slot-btn[data-slot="3"]', () => {}, (p, q) => p.$eval(q, b => { b.removeAttribute('data-slot'); b.click(); })], ['... with an empty one', '.slot-btn[data-slot="3"]', () => {}, (p, q) => p.$eval(q, b => { b.setAttribute('data-slot', ''); b.click(); })]];
  for (const [before, choose] of [['nothing chosen', null], ['a slot chosen', '#slotList .slot-btn[data-slot="1"]'], ['a family chosen', '#famList button:text-is("Di Voss")']]) for (const [what, q, change, act] of FIELDS) {
    await go(seedOf()); const page = now(); if (choose) await page.click(choose);
    const want = await evt(page), was0 = await stored(page); change(want);
    await (act || ((p, x) => p.click(x)))(page, '#slotList ' + q);
    const same = (a, b) => JSON.stringify(a, Object.keys(a).sort()) === JSON.stringify(b, Object.keys(b).sort()), got = await evt(page);
    ok(got.slots.every((s, i) => same(s, want.slots[i])) && JSON.stringify(got.slots.map(s => s.was || 0)) === JSON.stringify(want.slots.map(s => s.was || 0)) && noMain(await stored(page)) === noMain(was0), `${what}, ${before}: only its own work (${got.slots.slice(0, 5).map(s => s.name + '/' + s.guardian + '/' + s.status).join(' | ')})`);
    // what was chosen is still chosen, unless the press has used it up
    if (choose && /^(Keep|Clear of|a |\.\.\.)/.test(what) && !/number|empty/.test(what)) { await page.click('.slot-btn[data-slot="3"]'); const e = await evt(page), exp = want; if (choose.includes('famList')) Object.assign(exp.slots[3], { studentId: 'id', name: 'Di Voss', status: 'booked', sure: true }); else trade(exp.slots[1], exp.slots[3]); ok(e.slots.every((s, i) => same(s, exp.slots[i])), `${what}, ${before}: and the next press on a slot is the teacher's own (${e.slots.slice(0, 4).map(s => s.name).join(' | ')})`); }
  }
}
/* the list is the same in words and the slots have other numbers: a press goes to the slot beside it */
async function numbers(go, now) {
  await go(school({ P1: [BEA, TOM, LEO] }, [undefined, undefined, [null, 'Tom Ek', { guardian: 'G. Tom' }], ['ib', 'Bea Lund', { was: { name: 'Una Ek', guardian: 'Mr. Una', lang: 'en', note: '' } }], [null, 'Leo Marsh', { guardian: 'G. Leo' }]])); const page = now(), said = await says(page);
  await page.fill('#fStart', '16:10'); await page.press('#fStart', 'Tab'); eq(await says(page), said, 'new times, and the list says the same');
  await page.selectOption('#snapList li:nth-child(1) select', { index: 1 }); await page.click('#snapList li:nth-child(1) .who2 button.secondary'); await page.click('#snapList [data-was=keep]');
  eq((await page.evaluate(() => JSON.parse(localStorage.getItem('conference-scheduler')).data.events.e1.slots.slice(0, 4))).map(s => s.name + '|' + s.studentId + '|' + s.guardian), ['|null|', 'Tom Ek|it|G. Tom', 'Bea Lund|ib|Mr. Una', 'Leo Marsh|null|G. Leo'], 'each press is for the slot beside it');
}
/* the same id on two rosters is one student */
async function sameStudent(go, now) {
  const both = { P1: [TOM, BEA], P2: [TOM, rec('ib2', 'Bea Lund')] }, s = school(both, [[null, 'Tom Ek', { guardian: 'G. Ek' }], [null, 'Bea Lund'], [null, 'Leo Marsh']]);
  both.P1.push(LEO); s.np_rosters.P1.push('Leo Marsh'); s.crh_archive_v1 = { version: 1, rosters: [{ name: 'P7', names: ['Leo Marsh', 'Tom Ek'], students: [LEO, TOM], archivedAt: 5 }], years: [] };
  await go(s); let page = now(); const said = await says(page);
  eq([said.map(x => /One student has this name, in P1\. No page/.test(x)), await page.textContent('#snapAllBtn')], [[true, false, true], 'Use the 2 students found by name'], 'one student on two rosters, or on one and in an archived class, is found by name, and is no namesake of himself; two students of a name are not');
  await page.click('#snapAllBtn'); eq([(await print(page) || []).map(x => x.h), /Guardian: G\. Ek/.test((await slips(page))[0]), await page.$$eval('.was', x => x.length)], [['Tom Ek', 'Leo Marsh'], true, 0], '... and used in one press, with the guardian who came with the name'); await after(page);
  const e = school({ P1: [TOM, BEA], P2: [TOM, rec('ib2', 'Bea Lund')] }, []); await go(e); page = now();
  await page.fill('#impPaste', 'Teacher\tTime\tStudent\nMs. A\t4:00\tTom Ek\nMs. A\t4:10\tBea Lund'); await page.click('#impRead'); await page.click('#impPlace');
  eq([(await slot(page, 0)).studentId, (await slot(page, 1)).studentId, await page.$$eval('#impList li.ask', x => x.length), (await list(page))[0].on], ['it', null, 1, true], 'import: the same student on two rosters is booked, two students of a name are asked about');
  await go(school({ P1: [TOM], P2: [TOM] }, [['it', 'Tom Ek', OLD]])); eq((await says(now()))[0], 'P1: ready, but nothing was found for these dates', 'an old slot: he is no namesake of himself');
}
/* another student in the slot: whose guardian, language and note are they */
async function guardians(go, now) {
  const KAI = rec('k1', 'Kai Li'), KAI2 = rec('k2', 'Kai Li'), had = { guardian: 'Mr. Li', lang: 'es', note: 'PRIVATE' };
  const start = async (classes, id = 'k1', name = 'Kai Li') => { await go(school(classes, [[id, name, had]])); return now(); };
  const line = page => page.$$eval('.was > span', x => x.map(y => y.textContent)), WAS = 'Entered for Kai Li, who was here before: guardian Mr. Li, language Spanish, a private note', SET = { name: 'Kai Li', ...had };
  let page = await start({ P1: [KAI2, BEA] });
  await page.selectOption('#snapList select', { label: 'Kai Li (P1)' }); await page.click('#snapList .who2 button.secondary');
  let t = await slips(page); ok(t.length === 1 && !/Li,|Mr\. Li|Guardian/.test(t[0].replace('Conference for Kai Li', '')) && /^en/.test(t[0]), 'a namesake is put into the slot: the slip has no guardian and no Spanish of the one before: ' + t);
  await page.click('#printSched'); ok(!/Mr\. Li/.test(await page.textContent('#printArea')), '... nor has the schedule'); await after(page);
  eq(await line(page), [WAS, WAS], 'the slot and the list say it');
  await page.click('#viewNight'); ok(!/Mr\. Li|PRIVATE/.test(await page.$eval('#nightView', x => x.textContent + [...x.querySelectorAll('textarea')].map(y => y.value).join())), 'the Night view does not show them'); await page.click('#viewPlan');
  await page.click('.slot-btn[data-slot="0"]'); await page.click('.slot-btn[data-slot="3"]'); eq((await slot(page, 3)).was, SET, 'a move takes them along');
  await page.reload(); await page.waitForFunction(() => window.__ready); eq(await line(page), [WAS], 'and a reload keeps them');
  await page.click('#slotList [data-was="keep"]'); t = await slips(page);
  eq([t.length, /Guardian: Mr\. Li/.test(t[0]), (await slot(page, 3)).note, await line(page)], [2, true, 'PRIVATE', []], 'Keep: all three are back');
  page = await start({ P1: [KAI, BEA], P2: [KAI2] }); await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('conference-scheduler')); delete d.data.events.e1.slots[0].sure; localStorage.setItem('conference-scheduler', JSON.stringify(d)); }); await show(page);
  await page.selectOption('#snapList select', { label: 'Kai Li (P2)' }); await page.click('#snapList .who2 button.secondary'); eq(await line(page), [WAS, WAS], 'an old slot, and the teacher picks the other one: asked');
  await page.click('#snapList [data-was="clear"]'); t = await slips(page); eq([t.length, /Guardian/.test(t[0]), (await slot(page, 0)).note, (await slot(page, 0)).guardian, await line(page)], [1, false, '', '', []], 'Clear: gone');
  page = await start({ P1: [rec('k1', 'Kai Lindt'), BEA] }); await page.selectOption('#snapList select', { index: 1 }); await page.click('#snapList .who2 button.secondary');
  t = await slips(page); eq([t.length, /Guardian: Mr\. Li/.test(t[0]), (await slot(page, 0)).note, await line(page)], [2, true, 'PRIVATE', []], 'a mere rename keeps everything');
  page = await start({ P1: [KAI, BEA] }, null, 'Kai Li'); await page.selectOption('#snapList select', { label: 'Bea Lund (P1)' }); await page.click('#snapList .who2 button.secondary');
  eq([await line(page), /Mr\. Li/.test((await slips(page))[0])], [[WAS, WAS], false], 'a slot with a name only is given to a student of another name: asked');
  // the slot changes twice: only what stood there last waits, whole and under its own student's name
  const put = async l => { await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('conference-scheduler')); d.data.events.e1.slots[0].studentId = 'away'; localStorage.setItem('conference-scheduler', JSON.stringify(d)); }); await show(page); await page.selectOption('#snapList select', { label: l }); await page.click('#snapList .who2 button.secondary'); };
  page = await start({ P1: [BEA, LEO] }); await put('Bea Lund (P1)'); await page.fill('[data-fk="g:0"]', 'Mr. Moe'); await page.press('[data-fk="g:0"]', 'Tab'); await put('Leo Marsh (P1)');
  eq(await line(page), Array(2).fill('Entered for Bea Lund, who was here before: guardian Mr. Moe'), 'the slot changes twice: what the second had, and nothing of the first');
  await page.click('#slotList [data-was=keep]'); const kept = await slot(page, 0); eq([kept.name, kept.guardian, kept.lang, kept.note], ['Leo Marsh', 'Mr. Moe', 'en', ''], '... and Keep gives that alone');
  page = await start({ P1: [BEA, LEO] }); await put('Bea Lund (P1)'); await put('Leo Marsh (P1)'); eq(await line(page), [WAS, WAS], 'nothing was entered for the second: the first one\'s waits on, under his name');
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
  const st = school({ [C]: [rec('it', long), BEA, LEO, rec('ia', 'Ana Oduya'), rec('ii', 'Ivo Oduya')], P2: [rec('it2', long)] }, [['it', long], ['ib', 'Bea Lund', { was: { name: long, guardian: long, lang: 'es', note: 'x' } }], ['xx', long], [null, long], [null, 'Leo Marsh'], ['it2', long, OLD], ['ia', 'Ana Oduya', OLD], ['ii', 'Ivo Oduya', OLD]], missing(C, [['s1', long, 'Poster'], ['ib', 'Bea Lund', 'Essay']]), { roster: C });
  st.crh_archive_v1 = { version: 1, rosters: [{ name: C, names: ['Ana Oduya', 'Ivo Oduya'], students: [rec('oa', 'Ana Oduya'), rec('oi', 'Ivo Oduya')], archivedAt: 5 }], years: [] };
  for (const [width, height] of [[1280, 720], [1024, 768], [1920, 1080], [360, 740]]) {
    const page = await open(st, { width, height }); ok(await page.isVisible('#snapOldBtn'), 'the button for all is there');
    const bad = await page.evaluate(() => { const out = [], box = document.getElementById('snapBox').getBoundingClientRect(), w = document.createTreeWalker(document.getElementById('snapBox'), NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (!n.textContent.trim() || n.parentElement.closest('option')) continue; const r = document.createRange(); r.selectNodeContents(n); const c = n.parentElement.closest('.nm, .says, button, .hint, summary, p') || document.getElementById('snapBox'), b = c.getBoundingClientRect(); for (const q of r.getClientRects()) if (q.width && (q.right > b.right + 1 || q.left < b.left - 1 || q.right > box.right + 1)) { out.push(n.textContent.slice(0, 30)); break; } }
      document.querySelectorAll('.snap-line, #slotList .slot, .was').forEach(l => { const k = [...l.children].map(x => x.getBoundingClientRect()); k.forEach((a, i) => k.slice(i + 1).forEach(b => { if (a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1) out.push('overlap'); })); }); if (document.documentElement.scrollWidth > document.documentElement.clientWidth) out.push('sideways'); return out; });
    eq(bad, [], `${width} px, with an old slot and a guardian to check: every text inside its box, nothing overlaps, no sideways scroll`);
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
if (!ONLY || ONLY === 'cases') { await cases(); if (!process.env.CASE) { await spanish(); await look(); } }

/* ── 3. broken copies ─────────────────────────────────────────────────── */
if (!ONLY || ONLY === 'mutants') {
  const P = '153-conference-scheduler.html', K = 'csch-core.js', S = 'snapshot-sheet.js', keep = [passed, failed];
  for (const [name, story, ...m] of [
    ['a name of now is not compared', cases, [K, 'his = here.filter(has)', 'his = here']],
    ['one student found by name is taken', cases, [K, "    return out;\n  }\n\n  /* ---- the sign-up export", "    if (out.why === 'one') out.who = out.maybe[0];\n    return out;\n  }\n\n  /* ---- the sign-up export"]],
    ['a namesake takes the slot', cases, [K, "      if (his.length) {", "      if (!his.length) his = list.filter(sounds);\n      if (his.length) {"]],
    ['an import guesses between two', cases, [K, 'if (t) { twin', 'if (false) { twin']],
    ['two of a name count as one', cases, [K, "out.maybe.length > 1 || same", "same"]],
    ['an old record gives its id to a new child', cases, [P, "if (!ids['=' + s.id]) s.id = null; ", '']],
    ['the guard at Print is gone', cases, [P, 'if (snapSig(lines) !== was)', 'if (false)']],
    ['the ticks are not read', cases, [P, 'return l.who && !snap.off[l.key];', 'return l.who;']],
    ['the pages stay after a print', cases, [P, "built = false; snapWipe(); });", 'built = false; });']],
    ['another tab is not heard', cases, [P, 'if (snapClose()) { renderSnaps(); if', 'if (false) { renderSnaps(); if']],
    ['the projector is not heard', cases, [P, 'return SnapshotSheet.projector() && !snap.override;', 'return false;']],
    ['the night view leaves it open', cases, [P, 'els.snapBox.open = false; renderNight()', 'renderNight()']],
    ['an old slot is ready', alone(before119), [K, 'if (!t || slot.sure) out.who = me;', 'if (true) out.who = me;']],
    ['Yes is not kept', alone(before119), [K, 'if (id) t.sure = true; else', 'if (!id)']],
    ['a press on the student is not marked', alone(before119), [K, 'if (t.studentId) t.sure = true;', '']],
    ['archived namesakes do not count', alone(before119), [K, 'now[0] || gone.filter(other)[0]', 'now[0]']],
    ['archived classes are not read', alone(before119), [P, 'arr(old && old.rosters).forEach(shelf);', '']],
    ['past years are not read', alone(before119), [P, 'arr(old && old.years).forEach(shelf);', '']],
    ['a name without a record does not count', alone(before119), [P, "if (typeof n === 'string' && !kept", 'if (false && !kept']],
    ['an import asks because of the archive', alone(lastYear), [P, "return f.roster !== e.roster; }));", "return f.roster !== e.roster; }).concat(hubAway()));"]],
    ['found by name asks because of the archive', alone(lastYear), [K, "return !p.id; }) ? 'several' : 'one';", "return !p.id; }) || gone.some(function (p) { return p.id !== out.maybe[0].id && sounds(p); }) ? 'several' : 'one';"]],
    ['found by name does not say that one is archived', alone(lastYear), [K, "if (left) { out.twin", "if (false) { out.twin"]],
    ['one button for all answers for a namesake on a roster', alone(lastYear), [P, "l.why === 'old' && l.had && !snap", "l.why === 'old' && !snap"]],
    ['one button for all goes over a choice', alone(lastYear), [P, "l.had && !snap.chosen[l.i];", "l.had;"]],
    ['Yes stays on beside a choice', alone(yesOrOther), [P, "if (yes) yes.disabled = pickEl.value !== '';", '']],
    ['a press without a slot number is slot 0', alone(presses), [P, "return t !== null && /^\\d+$/.test(t) ? Number(t) : -1;", 'return Number(t);']],
    ['an empty slot number is slot 0', alone(presses), [P, "t !== null && /^\\d+$/.test(t)", 't !== null']],
    ['the list keeps old slot numbers', alone(numbers), [P, 'return [l.i, l.key,', 'return [l.key,']],
    ['an import\'s question keeps the old slot number', alone(before119), [P, 'return { ev: doc.current, name: u.name,', 'return { ev: doc.current, was: u.slot, name: u.name,'], [P, 'C.seat(ev(), impSlot(p), f, true)', 'C.seat(ev(), p.was, f, true)']],
    ['two guardians are mixed', alone(guardians), [K, 't.was = { name: t.name, guardian: t.guardian, lang: t.lang, note: t.note };', "t.was = { name: t.name, guardian: t.guardian, lang: t.was && t.lang === 'en' ? t.was.lang : t.lang, note: joinNotes(t.was && t.was.note, t.note) };"]],
    ['what waits has the name of the one who is there', alone(guardians), [K, 't.was = { name: t.name,', 't.was = { name: name,']],
    ['a student is his own namesake', alone(sameStudent), [K, 'return p.id !== slot.studentId && (sounds', 'return p !== me && (sounds']],
    ['his archived record makes two of him', alone(sameStudent), [K, 'return p.id !== out.maybe[0].id && sounds(p);', 'return sounds(p);']],
    ['an import takes one student for two', alone(sameStudent), [K, 'return o && o.id !== hit.student.id;', 'return o;']],
    ['the guardian of the one before stays', alone(guardians), [K, "t.guardian = ''; t.lang = 'en'; t.note = '';\n      }", '}']],
    ['the guardian goes without a word', alone(guardians), [K, 't.was = { name: t.name', 'var none = { name: t.name']],
    ['a rename asks for the guardian', alone(guardians), [K, 't.studentId ? t.studentId !== id :', 't.studentId ? true :']],
    ['a name asks for the guardian', alone(sameStudent), [K, '!same && !called(student, t.name)', '!same']],
    ['Clear keeps', alone(guardians), [K, 'if (keep) { t.guardian', 'if (true) { t.guardian']],
    ['the preview closes without a word', cases, [P, 'if (snap.sig) snapSay(', 'if (false) snapSay(']],
    ['the night view has the list', cases, [P, "els.snapBox.hidden = view === 'night'; ", '']],
    ['006 opens the first class', cases, ['006-class-roster-hub.html', "loadRosterByName(snapAsked && snapClassOf(snapAsked.id) || names[0]);", 'loadRosterByName(names[0]);']],
    ['contacts are asked for without ticks', cases, [S, 'include: o.include || {},', ''], ['snapshot-view.js', "src === 'contacts' && res.asked !== true", "src === 'contacts' && false"]],
    ['no page break between two children', cases, [P, 'pk-ink-safe pk-page', 'pk-ink-safe']],
    ['held is called ready', cases, [S, "s.notComplete && s.source !== 'contacts'", 'false']],
    ['006 does not hear the link', cases, ['006-class-roster-hub.html', 'snapStart(); snapOpenAsked();', 'snapStart();']],
    ['the Spanish pair starts anywhere', spanish, [P, "if (!p) return h('div', 'csch-gap');", 'if (!p) return null;']],
    ['the Spanish slip keeps a blank', spanish, [K, "if (!date) line = line.replace(ES_DATE, '');", '']],
  ]) {
    if (process.env.PART && !name.includes(process.env.PART)) continue;
    quiet = true; const f0 = failed, t0 = Date.now(); try { await story({ break: m }); } catch (e) { if (/mutant text/.test(e.message)) console.log('  ' + e.message); failed++; }
    for (const c of browser.contexts()) await c.close();
    if (process.env.TIMES) console.log(`  ${((Date.now() - t0) / 1000).toFixed(1)} s ${name}`);
    const died = failed > f0; quiet = false; [passed, failed] = keep; if (died) keep[0] = ++passed; else { keep[1] = ++failed; console.log('  FAIL broken copy survived: ' + name); }
  }
}
eq([...new Set(errors)].filter(e => !/mutant text/.test(e)), [], 'no page error');
console.log(`\n${passed} passed, ${failed} failed`);
await browser.close(); server.close(); process.exit(failed ? 1 : 0);
