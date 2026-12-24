// smoke-bank-named.mjs — the teacher's NAMED question sets in the Question bank card of 019 and 018 (AI-477).
//
//   node Tools/stations/test/smoke-bank-named.mjs      (or: npm run test:stations-bank-named; port 11170)
//
// The card's "Questions from" list offers the named sets the way 007 does (QuestionBank.sources({ named: true })): the bank,
// then the named sets in the teacher's order (an empty set is left out), then the built-in sets, each labelled by
// QuestionBank.sourceLabel. Held still, per page:
//   1. the list is exactly 007's order and wording; with no named set it is the list main had (the bank and the built-in sets);
//   2. a set lists its questions in ITS OWN order, a question it holds twice once; adding gives stations in that order;
//   3. a set with an item this page cannot find lists the rest and says how many are left out; a set that is nothing but
//      such items says so; two sets with one name each give their own questions; a set with markup in its name is text;
//   4. a set deleted after the list was drawn is said, the list falls back to the bank, and Add adds nothing;
//      a set renamed elsewhere shows its new name when the tab is looked at again;
//   5. 019 only: an answer with working in it or a long sentence says so beside its station, is never changed, is said in the
//      status and the row, and the note follows the field live; 018 says nothing of the kind;
//   6. at 360 px wide under both fonts the page does not scroll sideways; the card is clean under axe; no console errors.
// Every name here is made up. Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import * as F from './_fixtures.mjs';

const PORT = 11170;
const BASE = `http://127.0.0.1:${PORT}`;
const KEY = 'gvb-question-bank';
let passed = 0, failed = 0;
const ok = (c, l) => { if (c) passed++; else { failed++; console.log('  FAIL ' + l); } };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const HOSTILE = '<img src=x onerror="window.__xss=1"> Unit & <b>bold</b>';
const bankQ = (o) => ({ id: 'madeup-1', prompt: 'What is the made-up capital of Madeupia?', answer: 'Madeupville', choices: [], media: null, unit: 'Made-up Unit 1', standard: '', difficulty: '', tags: [], points: 0, createdAt: '2026-01-05T10:00:00.000Z', updatedAt: '2026-01-05T10:00:00.000Z', ...o });
const WORKING = '29 (7 x 9 = 63, then 63 - 34)';
const BANK = { schema: 1, legacy: {}, questions: [
  bankQ({ id: 'madeup-1' }),
  bankQ({ id: 'madeup-2', prompt: 'Name the made-up river.', answer: 'Madeup River', unit: 'Made-up Unit 1' }),
  bankQ({ id: 'madeup-3', prompt: 'Which made-up colour is the flag?', answer: 'Teal', unit: 'Made-up Unit 2' }),
  bankQ({ id: 'madeup-4', prompt: 'A made-up product of 7 and 9, then take away 34?', answer: WORKING, unit: 'Made-up Unit 2' }),
  bankQ({ id: 'madeup-5', prompt: 'Why did the made-up war begin?', answer: 'Because the made-up colonists would not pay the tax that Parliament had placed on tea', unit: 'Made-up Unit 3' })
] };

const server = await serve(PORT);
const browser = await launch();

const PAGES = [
  { n: '019', kind: 'room', url: '/Tools/019-escape-room-builder.html', key: 'escape-room-builder:rooms', plain: true, seed: F.R2, name: 'Crypt of Ammon', card: '#bankCard', src: '#sbroomSource', unit: '#sbroomUnit', rows: '#stationsList .station-card' },
  { n: '018', kind: 'hunt', url: '/Tools/018-qr-scavenger-hunt-builder.html', key: 'qr-scavenger-hunt-sets', plain: false, seed: F.H2, name: 'Rock cycle hunt', card: '#bankCard', src: '#sbhuntSource', unit: '#sbhuntUnit', rows: '#stations-body tr[data-idx]' }
];

async function open(P, { sets = true, width = 1400, height = 1100 } = {}) {
  const page = await prepPage(browser, BASE, { width, height });
  page.on('dialog', d => d.accept());
  await page.goto(BASE + P.url, { waitUntil: 'load' });
  await page.evaluate(([k, name, seed, plain, bank, bk]) => {
    const store = { current: name, sets: { [name]: seed } };
    localStorage.setItem(k, JSON.stringify(plain ? { v: 1, data: store } : store));
    localStorage.setItem(bk, JSON.stringify({ v: 1, data: bank }));
  }, [P.key, P.name, P.seed(), P.plain, BANK, KEY]);
  await page.goto(BASE + P.url, { waitUntil: 'load' }); await settle(page, 500);
  if (sets) {
    // the teacher's sets, made the way 030 makes them: through the bank's own call
    await page.evaluate(([hostile]) => {
      const mk = (name, items) => QuestionBank.saveSet({ name, items });
      mk('Unit 1 review', ['madeup-3', 'madeup-1', 'madeup-2']);
      mk('Empty set', []);
      mk('Twin', ['madeup-1']);
      mk('Twin', ['madeup-2']);
      mk('Asks twice', ['madeup-2', 'madeup-1', 'madeup-2']);
      mk('Has a stranger', ['madeup-2', 'seed:not-loaded-here', 'madeup-1']);
      mk('Only strangers', ['seed:not-loaded-a', 'seed:not-loaded-b']);
      mk('Hard answers', ['madeup-4', 'madeup-1', 'madeup-5']);
      mk(hostile, ['madeup-1']);
    }, [HOSTILE]);
    await page.reload({ waitUntil: 'load' }); await settle(page, 500);
  }
  return page;
}
const storedStore = (page, P) => page.evaluate(([k, plain]) => {
  const raw = localStorage.getItem(k); if (!raw) return null;
  const v = JSON.parse(raw);
  return plain && v && v.data && v.v ? v.data : v;
}, [P.key, P.plain]);
const optionTexts = (page, P) => page.$$eval(P.src + ' option', os => os.map(o => o.textContent));
const rowTexts = (page, P) => page.$$eval(P.card + ' .sb-row .sb-q', os => os.map(o => o.textContent));
const choose = async (page, P, re) => {
  const texts = await optionTexts(page, P);
  const hit = texts.findIndex(t => re.test(t));
  const vals = await page.$$eval(P.src + ' option', os => os.map(o => o.value));
  await page.selectOption(P.src, vals[hit]); await settle(page, 150);
  return vals[hit];
};

for (const P of PAGES) {
  console.log(`${P.n} — named sets in the Question bank card`);
  const ROOM = P.kind === 'room';

  // 1. the list is 007's
  let page = await open(P);
  const texts = await optionTexts(page, P);
  const want = await page.evaluate(() => QuestionBank.sources({ peek: true, named: true }).filter(s => !s.named || s.count > 0).map(s => QuestionBank.sourceLabel(s)));
  eq(texts, want, `${P.n}: the list is the bank, the named sets, then the built-in sets, worded by sourceLabel`);
  ok(texts[0] === 'My question bank (5 questions)', `${P.n}: it opens with the bank (${texts[0]})`);
  eq(texts.slice(1, 9).map(t => t.replace(/ \(named set.*$/, '')), ['Unit 1 review', 'Twin', 'Twin', 'Asks twice', 'Has a stranger', 'Only strangers', 'Hard answers', HOSTILE], `${P.n}: the named sets are in the teacher's order, and the empty one is left out`);
  ok(/\(named set, 3 questions\)$/.test(texts[1]) && texts.slice(9).every(t => /built in/.test(t)) && texts.length > 12, `${P.n}: wording "(named set, 3 questions)", built-in sets after (${texts.length} entries)`);
  const stored0 = JSON.stringify(await storedStore(page, P));
  const bank0 = await page.evaluate(k => localStorage.getItem(k), KEY);

  // 2. its own order; a repeat once; stations in that order
  await choose(page, P, /^Unit 1 review/);
  eq(await rowTexts(page, P), ['Which made-up colour is the flag?', 'What is the made-up capital of Madeupia?', 'Name the made-up river.'], `${P.n}: a named set lists its questions in the set's own order`);
  ok(/Your named set, in its own order/.test(await page.textContent(P.card)), `${P.n}: the card says it is a named set`);
  eq(JSON.stringify(await storedStore(page, P)), stored0, `${P.n}: choosing a named set saves nothing`);
  eq(await page.evaluate(k => localStorage.getItem(k), KEY), bank0, `${P.n}: and does not write the bank`);
  const before = await page.$$eval(P.rows, r => r.length);
  await page.click(P.card + ' button:has-text("Tick all shown")');
  await page.click(P.card + ' button:has-text("Add ticked as stations")'); await settle(page, 400);
  let store = await storedStore(page, P);
  eq(store.sets[P.name].stations.slice(before).map(s => s.bankId), ['madeup-3', 'madeup-1', 'madeup-2'], `${P.n}: the stations come in the set's order`);
  eq(await page.evaluate(k => localStorage.getItem(k), KEY), bank0, `${P.n}: adding does not change the bank or its sets`);
  await page.close();

  page = await open(P);
  await choose(page, P, /^Asks twice/);
  eq(await rowTexts(page, P), ['Name the made-up river.', 'What is the made-up capital of Madeupia?'], `${P.n}: a question the set holds twice is listed once, at its first place`);

  // 3. a stranger, only strangers, twins, markup
  await choose(page, P, /^Has a stranger/);
  eq(await rowTexts(page, P), ['Name the made-up river.', 'What is the made-up capital of Madeupia?'], `${P.n}: a set with an unknown item lists the rest`);
  ok(/1 question in it cannot be found on this page, and is left out/.test(await page.textContent(P.card)), `${P.n}: and says one was left out`);
  await choose(page, P, /^Only strangers/);
  eq((await page.textContent(P.card + ' .sb-list')).trim(), 'This named set has no questions that can be found on this page.', `${P.n}: a set of nothing found says so`);
  const twin = await page.$$eval(P.src + ' option', os => os.filter(o => /^Twin/.test(o.textContent)).map(o => o.value));
  eq(twin.length, 2, `${P.n}: two sets with one name are two entries`);
  await page.selectOption(P.src, twin[0]); await settle(page, 100);
  const t0 = await rowTexts(page, P);
  await page.selectOption(P.src, twin[1]); await settle(page, 100);
  const t1 = await rowTexts(page, P);
  eq([t0, t1], [['What is the made-up capital of Madeupia?'], ['Name the made-up river.']], `${P.n}: each of them gives its own questions`);
  await choose(page, P, /Unit & <b>bold/);
  ok((await page.evaluate(() => window.__xss)) === undefined && (await page.$$eval(P.src + ' option', os => os.some(o => o.textContent.includes('<img')))), `${P.n}: a set name with markup is text`);

  // 4. deleted after the list was drawn; renamed elsewhere
  await choose(page, P, /^Unit 1 review/);
  const id = await page.evaluate(() => QuestionBank.namedSets().find(s => s.name === 'Unit 1 review').id);
  await page.click(P.card + ' button:has-text("Tick all shown")');
  await page.evaluate(i => QuestionBank.deleteSet(i), id);
  const n0 = await page.$$eval(P.rows, r => r.length);
  await page.click(P.card + ' button:has-text("Add ticked as stations")'); await settle(page, 300);
  eq(await page.$$eval(P.rows, r => r.length), n0, `${P.n}: a set deleted after the list was drawn adds nothing`);
  ok(/“Unit 1 review” is not in your named sets any more/.test(await page.textContent(P.card + ' .sb-status')), `${P.n}: and the card says so`);
  ok(/^My question bank/.test(await page.$eval(P.src, s => s.selectedOptions[0].textContent)), `${P.n}: the list falls back to the bank`);
  await choose(page, P, /^Asks twice/);
  const id2 = await page.evaluate(() => QuestionBank.namedSets().find(s => s.name === 'Asks twice').id);
  await page.evaluate(i => { const s = QuestionBank.namedSets().find(x => x.id === i); QuestionBank.saveSet({ id: i, name: 'Renamed elsewhere', items: s.items.slice().reverse() }); }, id2);
  await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await settle(page, 150);
  const kept = await page.evaluate(async card => {
    const box = document.querySelector(card + ' input[type="checkbox"]');
    window.dispatchEvent(new Event('focus')); await new Promise(r => setTimeout(r, 60));
    return !!box && box.isConnected;
  }, P.card);
  ok(kept, `${P.n}: coming back to the tab with the bank unchanged does not draw the list again (the first click is not lost)`);
  ok(/^Renamed elsewhere \(named set/.test(await page.$eval(P.src, s => s.selectedOptions[0].textContent)), `${P.n}: a renamed set shows its new name when the tab is looked at again`);
  ok(page.__errs.length === 0, `${P.n}: no console errors (${page.__errs.join(' | ')})`);
  await page.close();

  // 5. the hard-to-type note (019 only)
  page = await open(P);
  await choose(page, P, /^Hard answers/);
  const rowsHard = await page.textContent(P.card + ' .sb-list');
  if (ROOM) ok(/Hard to type exactly/.test(rowsHard), `${P.n}: the rows of hard answers say so`);
  else ok(!/Hard to type/.test(rowsHard), `${P.n}: 018 says nothing of the kind`);
  await page.click(P.card + ' button:has-text("Tick all shown")');
  await page.click(P.card + ' button:has-text("Add ticked as stations")'); await settle(page, 400);
  store = await storedStore(page, P);
  const sts = store.sets[P.name].stations;
  if (ROOM) {
    eq(sts.slice(-3).map(s => s.answers), ['29 (7 x 9 = 63 then 63 - 34)', 'Madeupville', 'Because the made-up colonists would not pay the tax that Parliament had placed on tea'], `${P.n}: the answers were added as they were (commas to spaces only), nothing shortened`);
    ok(/2 answers may be hard for a student to type exactly/.test(await page.textContent(P.card + ' .sb-status')), `${P.n}: the status counts them`);
    const warns = await page.$$eval('#stationsList .station-card', cs => cs.slice(-3).map(c => { const w = c.querySelector('.type-warn'); return w && getComputedStyle(w).display !== 'none' ? w.textContent : ''; }));
    ok(/Hard for a student to type exactly/.test(warns[0]) && warns[1] === '' && /long/.test(warns[2]), `${P.n}: the note is beside the two stations, not the plain one (${JSON.stringify(warns.map(w => w.slice(0, 50)))})`);
    // live: shortening the answer clears the note; the answer is the teacher's
    const input = page.locator('#stationsList .station-card').nth(sts.length - 3).locator('.f-answers');
    await input.fill('29'); await settle(page, 100);
    const shown = await page.$$eval('#stationsList .station-card', (cs, at) => { const w = cs[at].querySelector('.type-warn'); return w ? getComputedStyle(w).display !== 'none' : null; }, sts.length - 3);
    eq(shown, false, `${P.n}: shortening the answer takes the note away at once`);
    await input.fill('29 (7 x 9 = 63, then ...)'); await settle(page, 100);
    ok(await page.$$eval('#stationsList .station-card', (cs, at) => getComputedStyle(cs[at].querySelector('.type-warn')).display !== 'none', sts.length - 3), `${P.n}: and typing working back brings it back`);
    // a short answer beside a long one is enough
    await input.fill('29, ' + WORKING); await settle(page, 100);
    ok(await page.$$eval('#stationsList .station-card', (cs, at) => getComputedStyle(cs[at].querySelector('.type-warn')).display === 'none', sts.length - 3), `${P.n}: one short accepted answer beside a long one is enough`);
  } else {
    ok(sts.slice(-3).every(s => s.qType === 'text'), `${P.n}: stations added`);
    ok((await page.$$('.type-warn')).length === 0, `${P.n}: no hard-to-type note on 018`);
  }
  const bad = await a11yScan(page, { include: P.card });
  ok(!bad || bad.length === 0, `${P.n}: the card has no serious axe violations (${JSON.stringify(bad && bad.map(v => v.id))})`);
  ok(page.__errs.length === 0, `${P.n}: no console errors (${page.__errs.join(' | ')})`);
  await page.close();

  // a teacher with no named sets sees the page as it was
  page = await open(P, { sets: false });
  const plain = await optionTexts(page, P);
  const plainWant = await page.evaluate(() => QuestionBank.sources({ peek: true }).map(s => QuestionBank.sourceLabel(s)));
  eq(plain, plainWant, `${P.n}: with no named set the list is the bank and the built-in sets, as before`);
  ok(!plain.some(t => /named set/.test(t)), `${P.n}: no "named set" anywhere in it`);
  await page.close();

  // 6. 360 px, no sideways scroll, with a long set name and every row
  page = await open(P, { width: 360, height: 740 });
  await choose(page, P, /^Hard answers/);
  const w = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, c: document.documentElement.clientWidth }));
  ok(w.s <= w.c, `${P.n}: at 360 px the page does not scroll sideways (${w.s} <= ${w.c})`);
  const cardBox = await page.evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(); return { l: r.left, r: r.right, w: innerWidth }; }, P.card);
  ok(cardBox.l >= 0 && cardBox.r <= cardBox.w + 1, `${P.n}: the card is inside the window at 360 px (${JSON.stringify(cardBox)})`);
  const overflow = await page.evaluate(sel => Array.from(document.querySelectorAll(sel + ' *')).filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible' && e.getBoundingClientRect().right > innerWidth + 1).length, P.card);
  eq(overflow, 0, `${P.n}: no text in the card runs past the window at 360 px`);
  await page.close();
}

await browser.close(); server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
