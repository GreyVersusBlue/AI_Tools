// smoke-bank-stations.mjs — 019's and 018's Question bank card (Path 12 P2, increment 6).
//
//   node Tools/stations/test/smoke-bank-stations.mjs      (or: npm run test:stations-bank-smoke; port 8593)
//
// What is worth holding still, per page:
//   1. a room (hunt) saved before the card loads and is saved as it was: opening the page, picking a source
//      and a unit and ticking boxes write nothing, and the bank's key is not written at all;
//   2. the chooser lists the teacher's bank and the built-in sets; a ticked question is added on a press and
//      only then, as one station in the page's own shape with `bankId` on it, and the bank is untouched;
//   3. a question already a station is shown as such, cannot be ticked and is skipped by Tick all; deleting
//      the station frees it;
//   4. a lone empty station is replaced; one typed by hand is kept;
//   5. a bank station encodes the player payload exactly as the same station typed by hand does;
//   6. a question's text is text on the page, never markup;
//   7. the card is clean under axe, and nothing logs an error.
// The mapping itself is in stations-bank.test.mjs (pure Node). Every name here is made up. Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import * as F from './_fixtures.mjs';

const PORT = 8593;
const BASE = `http://127.0.0.1:${PORT}`;
const KEY = 'gvb-question-bank';
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '';
let passed = 0, failed = 0;
const ok = (c, l) => { if (c) passed++; else { failed++; console.log('  FAIL ' + l); } };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const HOSTILE = '<img src=x onerror="window.__xss=1"> & <b>bold</b>';
const bankQ = (o) => ({ id: 'madeup-1', prompt: 'What is the made-up capital of Madeupia?', answer: 'Madeupville', choices: [], media: null, unit: 'Made-up Unit 1', standard: '', difficulty: '', tags: [], points: 0, createdAt: '2026-01-05T10:00:00.000Z', updatedAt: '2026-01-05T10:00:00.000Z', ...o });
const BANK = { schema: 1, legacy: {}, questions: [
  bankQ({}),
  bankQ({ id: 'madeup-2', prompt: 'Name the made-up river that runs through Madeupville.', answer: 'Madeup, the Great', unit: 'Made-up Unit 1' }),
  bankQ({ id: 'madeup-3', prompt: 'Which made-up colour is Madeupia\'s flag?', answer: 'Teal', choices: ['Teal', 'Mauve', 'Ochre'], unit: 'Made-up Unit 2' }),
  bankQ({ id: 'madeup-4', prompt: 'Which made-up animal is its emblem?', answer: 'Heron', choices: ['Fox', 'Wolf'], unit: 'Made-up Unit 2' }),
  bankQ({ id: 'madeup-5', prompt: HOSTILE, answer: 'safe', unit: 'Made-up Unit 3' }),
  bankQ({ id: 'madeup-6', prompt: 'A question with no answer', answer: '', unit: 'Made-up Unit 3' }),
] };

const server = await serve(PORT);
const browser = await launch();

const PAGES = [
  { n: '019', kind: 'room', url: '/Tools/019-escape-room-builder.html', key: 'escape-room-builder:rooms', plain: true, seed: F.R2, name: 'Crypt of Ammon', card: '#bankCard', src: '#sbroomSource', unit: '#sbroomUnit', rows: '#stationsList .station-card', remove: '#stationsList [data-remove]' },
  { n: '018', kind: 'hunt', url: '/Tools/018-qr-scavenger-hunt-builder.html', key: 'qr-scavenger-hunt-sets', plain: false, seed: F.H2, name: 'Rock cycle hunt', card: '#bankCard', src: '#sbhuntSource', unit: '#sbhuntUnit', rows: '#stations-body tr[data-idx]', remove: '#stations-body button[data-remove]' },
].filter(P => !ONLY || P.n === ONLY);

const storedStore = (page, P) => page.evaluate(([k, plain]) => {
  const raw = localStorage.getItem(k); if (!raw) return null;
  const v = JSON.parse(raw);
  return plain && v && v.data && v.v ? v.data : v;
}, [P.key, P.plain]);
const bankKey = (page) => page.evaluate((k) => localStorage.getItem(k), KEY);

async function open(P, seed, withBank = true) {
  const page = await prepPage(browser, BASE, { width: 1400, height: 1100 });
  page.on('dialog', d => d.accept());
  await page.goto(BASE + P.url, { waitUntil: 'load' });
  await page.evaluate(([k, name, seed, plain, bank, bk]) => {
    const store = { current: name, sets: { [name]: seed } };
    localStorage.setItem(k, JSON.stringify(plain ? { v: 1, data: store } : store));
    if (bank) localStorage.setItem(bk, JSON.stringify({ v: 1, data: bank }));
  }, [P.key, P.name, seed, P.plain, withBank === true ? BANK : (withBank || null), KEY]);
  await page.goto(BASE + P.url, { waitUntil: 'load' }); await settle(page, 500);
  return page;
}

for (const P of PAGES) {
  console.log(`${P.n} — the Question bank card`);
  const seed = P.seed();
  let page = await open(P, seed, true);

  // 1. nothing is written by looking
  ok(await page.locator(P.card).isVisible(), `${P.n}: the Question bank card is on the page`);
  const stored0 = JSON.stringify(await storedStore(page, P));
  const bank0 = await bankKey(page);
  const sources = await page.$$eval(P.src + ' option', os => os.map(o => o.textContent));
  ok(/^My question bank \(6 questions\)/.test(sources[0]) && sources.some(s => /Cultural Trivia/.test(s)) && sources.some(s => /Geography Bee/.test(s)), `${P.n}: the chooser lists the teacher's bank and the built-in sets (${sources.join(' | ')})`);
  const units = await page.$$eval(P.unit + ' option', os => os.map(o => o.textContent));
  eq(units, ['All units', 'Made-up Unit 1', 'Made-up Unit 2', 'Made-up Unit 3'], `${P.n}: the units of the bank`);
  await page.selectOption(P.src, { label: sources.find(s => /Cultural Trivia/.test(s)) }); await settle(page, 100);
  const trivia = await page.$$eval(P.card + ' .sb-row', r => r.length);
  ok(trivia === 30, `${P.n}: a built-in set lists its 30 questions (${trivia})`);
  await page.selectOption(P.src, ''); await settle(page, 100);
  await page.selectOption(P.unit, 'Made-up Unit 1'); await settle(page, 100);
  await page.locator(P.card + ' .sb-row input').first().check();
  eq(JSON.stringify(await storedStore(page, P)), stored0, `${P.n}: choosing a source and a unit and ticking a box saves nothing`);
  eq(await bankKey(page), bank0, `${P.n}: the bank's key is not written by looking`);

  // 2. Add
  const before = await page.$$eval(P.rows, r => r.length);
  await page.locator(P.card + ' .sb-row input').nth(1).check();
  await page.click(P.card + ' button:has-text("Add ticked as stations")'); await settle(page, 400);
  eq(await page.$$eval(P.rows, r => r.length), before + 2, `${P.n}: two ticked questions are two more stations`);
  let store = await storedStore(page, P);
  let sts = store.sets[P.name].stations;
  const added = sts.slice(-2);
  eq(added.map(s => s.bankId), ['madeup-1', 'madeup-2'], `${P.n}: the new stations carry the questions' ids as bankId`);
  const ROOM = P.kind === 'room';
  eq(added.map(s => ROOM ? s.clue : s.content), ['What is the made-up capital of Madeupia?', 'Name the made-up river that runs through Madeupville.'], `${P.n}: the question is the clue`);
  if (ROOM) {
    eq(added.map(s => s.answers), ['Madeupville', 'Madeup the Great'], `${P.n}: the answer is the accepted answer (a comma becomes a space)`);
    ok(added.every(s => s.type === 'text' && s.next === null), `${P.n}: text stations with no branch`);
  } else {
    eq(added.map(s => s.note), ['Answer: Madeupville', 'Answer: Madeup, the Great'], `${P.n}: a typed answer is written in the station's note, for the answer key`);
    ok(added.every(s => s.qType === 'text' && s.choices.length === 0), `${P.n}: text stations`);
  }
  ok(sts.slice(0, before).every((s, i) => s.bankId === undefined && (ROOM ? s.clue === seed.stations[i].clue : s.content === seed.stations[i].content)), `${P.n}: the stations that were there are as they were`);
  const status = await page.textContent(P.card + ' .sb-status');
  ok(/Added 2 stations/.test(status) && (!ROOM || /had a comma/.test(status)) && /bank itself was not changed/.test(status), `${P.n}: the status says what happened (${status})`);
  eq(await bankKey(page), bank0, `${P.n}: adding stations does not change the bank`);

  // 3. already a station
  await page.selectOption(P.unit, 'Made-up Unit 1'); await settle(page, 100);
  const dis = await page.$$eval(P.card + ' .sb-row input', xs => xs.map(x => x.disabled));
  eq(dis, [true, true], `${P.n}: a question already a station cannot be ticked`);
  ok(/Already a station here/.test(await page.textContent(P.card + ' .sb-list')), `${P.n}: and says so`);
  await page.selectOption(P.unit, ''); await settle(page, 100);
  await page.click(P.card + ' button:has-text("Tick all shown")');
  await page.click(P.card + ' button:has-text("Add ticked as stations")'); await settle(page, 400);
  store = await storedStore(page, P); sts = store.sets[P.name].stations;
  eq(sts.slice(before + 2).map(s => s.bankId), ['madeup-3', 'madeup-4', 'madeup-5'], `${P.n}: Tick all adds the rest, not the two held, not the one with no answer`);
  ok(/cannot be added/.test(await page.textContent(P.card)) && /no answer/.test(await page.textContent(P.card + ' .sb-list')), `${P.n}: the question with no answer says why it cannot be added`);
  ok(/had answer choices/.test(await page.textContent(P.card + ' .sb-status')), `${P.n}: choices that did not come are said`);
  if (ROOM) ok(sts.slice(-3).every(s => s.answers.indexOf(',') === -1), `${P.n}: no added answer holds a comma`);
  else {
    const [mc, none] = sts.slice(-3, -1);
    ok(mc.qType === 'choice' && JSON.stringify(mc.choices) === '["Teal","Mauve","Ochre"]' && mc.correctChoice === 0 && mc.note === '', `${P.n}: a multiple-choice question is a choice station, Teal marked`);
    ok(none.qType === 'text' && none.note === 'Answer: Heron', `${P.n}: an answer that is none of the choices is a text station`);
  }

  // 6. text is text
  ok((await page.evaluate(() => window.__xss)) === undefined, `${P.n}: a question with markup in it ran nothing`);
  const clueBox = await page.$$eval(P.rows + (ROOM ? ' .f-clue' : ' .f-content'), xs => xs.map(x => x.value));
  ok(clueBox.includes(HOSTILE), `${P.n}: the markup is the clue's text, as typed`);

  // 5. the payload is the one a hand-typed station gives
  const payloads = await page.evaluate(([name, room, key]) => {
    const raw = JSON.parse(localStorage.getItem(key));
    const saved = (raw.data && raw.v ? raw.data : raw).sets[name];
    const typed = JSON.parse(JSON.stringify(saved)); typed.stations.forEach(s => { delete s.bankId; });
    const mk = (o) => Stations.read(JSON.parse(JSON.stringify(o)));
    const one = (o) => { const set = mk(o); return room ? JSON.stringify(Stations.playPayload(set, { station: null })) : JSON.stringify(set.stations.map(st => Stations.codeText(set, st))); };
    return [one(saved), one(typed), one(saved).length];
  }, [P.name, ROOM, P.key]);
  ok(payloads[0] === payloads[1] && payloads[2] > 50, `${P.n}: the ${ROOM ? 'player payload' : 'station codes are'} the same with or without bankId`);

  // 3b. deleting a station frees its question
  await page.locator(P.remove).last().click(); await settle(page, 300);
  store = await storedStore(page, P);
  ok(store.sets[P.name].stations.every(s => s.bankId !== 'madeup-5'), `${P.n}: the removed station is gone`);
  await page.selectOption(P.unit, 'Made-up Unit 3'); await settle(page, 100);
  ok((await page.$$eval(P.card + ' .sb-row input', xs => xs[0].disabled)) === false, `${P.n}: its question can be added again`);

  // 7. a11y
  const bad = await a11yScan(page, { include: P.card });
  ok(!bad || bad.length === 0, `${P.n}: the card has no serious axe violations (${JSON.stringify(bad && bad.map(v => v.id))})`);
  ok(page.__errs.length === 0, `${P.n}: no page or console errors (${page.__errs.join(' | ')})`);
  await page.close();

  // 4. a lone empty station is replaced; a typed one is kept
  const empty = P.seed(); empty.stations = [ROOM ? F.rSt({}) : F.hSt('', '')];
  delete empty.run;
  page = await open(P, empty, true);
  await page.selectOption(P.unit, 'Made-up Unit 1'); await settle(page, 100);
  await page.locator(P.card + ' .sb-row input').first().check();
  await page.click(P.card + ' button:has-text("Add ticked as stations")'); await settle(page, 400);
  store = await storedStore(page, P);
  eq(store.sets[P.name].stations.map(s => s.bankId), ['madeup-1'], `${P.n}: a lone empty station is replaced`);
  await page.close();

  // no bank at all: the card is there, empty, and says so
  page = await open(P, P.seed(), false);
  ok(/Your question bank is empty/.test(await page.textContent(P.card + ' .sb-list')), `${P.n}: with no bank the card says it is empty`);
  eq(await bankKey(page), null, `${P.n}: and nothing is written to make it so`);
  ok(page.__errs.length === 0, `${P.n}: no errors with no bank (${page.__errs.join(' | ')})`);
  await page.close();
}

// ── open response (AI-486): 019 leaves it out and says so; 018 keeps it ─────────────────────────────
for (const P of PAGES) {
  const NOTE = 'Open response. Look for evidence from the text.';
  const ROOM = P.kind === 'room';
  console.log(`${P.n} — open-response questions`);
  const mixed = { schema: 1, legacy: {}, questions: [
    bankQ({ id: 'op-1', prompt: 'Why does Brian cry?', answer: NOTE, unit: 'Hatchet' }),
    bankQ({ id: 'op-2', prompt: 'What changes for Brian?', answer: '  ' + NOTE.toUpperCase(), unit: 'Hatchet' }),
    bankQ({ id: 'op-3', prompt: 'Who finds the plane?', answer: 'Brian', unit: 'Hatchet' }),
    bankQ({ id: 'op-4', prompt: 'Why the hatchet?', answer: 'It was a gift.', unit: 'Hatchet' }),
  ] };
  let page = await open(P, P.seed(), mixed);
  const stations = async () => (await storedStore(page, P)).sets[P.name].stations;
  const before = (await stations()).length, bank0 = await bankKey(page);
  eq(await page.$$eval(P.card + ' .sb-row input', xs => xs.map(x => x.disabled)), ROOM ? [true, true, false, false] : [false, false, false, false], `${P.n}: ${ROOM ? 'the two open-response questions cannot be ticked' : 'every question can be ticked, open response too'}`);
  const note = await page.textContent(P.card);
  if (ROOM) {
    ok(/2 questions shown here cannot be added/.test(note) && /2 questions are open-response questions and are left out/.test(note) && !/Nothing here can be added/.test(note), `${P.n}: the card says how many were left out and why`);
    eq(await page.$$eval(P.card + ' .sb-why', xs => xs.map(x => /open-response question/.test(x.textContent))), [true, true], `${P.n}: each says why`);
  } else ok(!/open-response/.test(note), `${P.n}: the hunt says nothing about them`);
  await page.click(P.card + ' button:has-text("Tick all shown")');
  await page.click(P.card + ' button:has-text("Add ticked as stations")'); await settle(page, 400);
  const after = await stations();
  eq(after.slice(before).map(s => s.bankId), ROOM ? ['op-3', 'op-4'] : ['op-1', 'op-2', 'op-3', 'op-4'], `${P.n}: ${ROOM ? 'Tick all adds the two ordinary questions and no station with the note' : 'Tick all adds all four, the note on the key as an answer'}`);
  if (!ROOM) eq(after.slice(before, before + 2).map(s => s.note), ['Answer: ' + NOTE, 'Answer: ' + NOTE.toUpperCase()], `${P.n}: the key shows the note as before`);
  eq(await bankKey(page), bank0, `${P.n}: the bank is as it was`);
  eq(page.__errs, [], `${P.n}: no errors`);
  await page.close();

  if (ROOM) {
    const only = { schema: 1, legacy: {}, questions: [bankQ({ id: 'op-1', prompt: 'Why does Brian cry?', answer: NOTE, unit: 'Hatchet' }), bankQ({ id: 'op-2', prompt: 'What changes for Brian?', answer: NOTE, unit: 'Hatchet' })] };
    const empty = P.seed(); empty.stations = [F.rSt({})]; delete empty.run;
    page = await open(P, empty, only);
    ok(/Nothing here can be added/.test(await page.textContent(P.card)), `${P.n}: a set of nothing else says so`);
    const s0 = JSON.stringify(await storedStore(page, P));
    await page.click(P.card + ' button:has-text("Tick all shown")');
    await page.click(P.card + ' button:has-text("Add ticked as stations")'); await settle(page, 300);
    eq([JSON.stringify(await storedStore(page, P)), (await page.textContent(P.card + ' .sb-status')).trim()], [s0, 'Tick the questions to add first.'], `${P.n}: Add changes nothing, and the lone blank station stays`);
    await page.close();
    const typed = { schema: 1, legacy: {}, questions: [bankQ({ id: 'op-1', prompt: 'Why does Brian cry?', answer: 'He is alone.', unit: 'Hatchet' })] };
    page = await open(P, P.seed(), typed);
    eq(await page.$$eval(P.card + ' .sb-row input', xs => xs.map(x => x.disabled)), [false], `${P.n}: an answer typed over the note makes it an ordinary question`);
    await page.close();
  }
}

await browser.close(); server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
