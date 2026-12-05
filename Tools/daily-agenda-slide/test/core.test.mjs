// core.test.mjs — 107 Daily Agenda's pure model (Tools/daily-agenda-slide/das-core.js, G28).
//
//   node Tools/daily-agenda-slide/test/core.test.mjs   (npm run test:agenda-slide-core)
//
// The caps, the cleaning of anything that comes from storage, Copy yesterday's (the text
// comes, the ticks do not, Monday finds Friday), the tick and Space order, and the
// 60-day prune. Then deliberate breaks of das-core.js (MUTANTS): each must turn a check red.
// Pure: the file runs in a vm context; nothing reads storage or the clock.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = fs.readFileSync(path.join(here, '..', 'das-core.js'), 'utf8');

function load(src) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.window.DailyAgenda;
}
const plain = (v) => JSON.parse(JSON.stringify(v));

function checks(A) {
  const out = [];
  const t = (name, fn) => { let ok = false, msg = ''; try { ok = fn() === true; } catch (e) { msg = e.message; } out.push({ name, ok, msg }); };
  const same = (a, b) => JSON.stringify(plain(a)) === JSON.stringify(b);

  // dates
  t('a real date is a date; 2026-02-30, a time and junk are not', () => A.isIso('2026-12-04') && !A.isIso('2026-02-30') && !A.isIso('2026-12-04T00:00') && !A.isIso(20261204) && !A.isIso(''));
  t('addDays crosses a month and a year', () => A.addDays('2026-12-31', 1) === '2027-01-01' && A.addDays('2026-03-01', -1) === '2026-02-28');

  // blank and clean
  t('a blank day has every field empty and no items', () => same(A.blankDay(), { doNow: '', objective: '', standard: '', materials: '', homework: '', agenda: [] }));
  t('clean caps: 8 items of 140 characters, objective 200, homework 300', () => {
    const d = A.clean({ objective: 'o'.repeat(500), homework: 'h'.repeat(900), agenda: Array.from({ length: 12 }, (_, i) => ({ t: 'x'.repeat(200) + i })) });
    return d.agenda.length === 8 && d.agenda[0].t.length === 140 && d.objective.length === 200 && d.homework.length === 300;
  });
  t('clean caps the do now and materials at 300 and the standard at 80', () => {
    const d = A.clean({ doNow: 'd'.repeat(400), materials: 'm'.repeat(400), standard: 's'.repeat(100) });
    return d.doNow.length === 300 && d.materials.length === 300 && d.standard.length === 80;
  });
  t('clean drops an item with no words, keeps a bare string as an item, trims', () => same(A.clean({ agenda: ['  Warm-up  ', { t: '   ' }, null, 7, { t: 'Notes', min: '10' }] }).agenda, [{ t: 'Warm-up' }, { t: 'Notes', min: 10 }]));
  t('minutes: 1 to 240, whole, anything else is left off', () => same(A.clean({ agenda: [{ t: 'a', min: 0 }, { t: 'b', min: -5 }, { t: 'c', min: 999 }, { t: 'd', min: 7.6 }, { t: 'e', min: 'soon' }, { t: 'f', min: '' }] }).agenda,
    [{ t: 'a' }, { t: 'b' }, { t: 'c', min: 240 }, { t: 'd', min: 8 }, { t: 'e' }, { t: 'f' }]));
  t('a tick is kept only when it is exactly true', () => same(A.clean({ agenda: [{ t: 'a', done: true }, { t: 'b', done: 'yes' }, { t: 'c', done: 1 }] }).agenda, [{ t: 'a', done: true }, { t: 'b' }, { t: 'c' }]));
  t('the objective is one line; the do now keeps its line breaks', () => { const d = A.clean({ objective: 'I can\n  explain', doNow: 'Line one\r\nLine two' }); return d.objective === 'I can explain' && d.doNow === 'Line one\nLine two'; });
  t('clean of junk is a blank day, and never throws', () => [null, undefined, 7, 'x', [], { agenda: 'x' }, { doNow: 5 }].every((v) => same(A.clean(v), plain(A.blankDay()))));
  t('isEmpty: blank is empty, one item or one field is not', () => A.isEmpty({}) && A.isEmpty({ agenda: [{ t: ' ' }] }) && !A.isEmpty({ agenda: ['a'] }) && !A.isEmpty({ homework: 'p. 4' }));

  // the document
  t('cleanDoc keeps real dates with something in them, drops blank days and bad dates', () => {
    const d = A.cleanDoc({ current: '2026-12-04', days: { '2026-12-04': { doNow: 'x' }, '2026-12-03': {}, 'soon': { doNow: 'y' }, '2026-13-01': { doNow: 'z' } }, defaults: { className: '  Period 3  ' } });
    return Object.keys(d.days).join() === '2026-12-04' && d.current === '2026-12-04' && d.defaults.className === 'Period 3';
  });
  t('cleanDoc of junk opens on the date given', () => { const d = A.cleanDoc('x', '2026-12-04'); return d.current === '2026-12-04' && same(d.days, {}) && d.defaults.className === ''; });
  t('dayAt gives a copy, or a blank day', () => {
    const doc = { days: { '2026-12-04': { doNow: 'x', agenda: [{ t: 'a' }] } } };
    const a = A.dayAt(doc, '2026-12-04'); a.agenda.push({ t: 'b' });
    return doc.days['2026-12-04'].agenda.length === 1 && A.dayAt(doc, '2026-12-05').doNow === '' && A.dayAt(null, '2026-12-05').agenda.length === 0;
  });

  // Copy yesterday's
  const DAYS = {
    '2026-11-27': { doNow: 'Old', agenda: [{ t: 'Old item' }] },
    '2026-12-04': { doNow: 'Friday do now', objective: 'I can name three causes.', homework: 'Read p. 40', materials: 'Text', standard: 'SS.7.1', agenda: [{ t: 'Warm-up', min: 5, done: true }, { t: 'Notes', min: 20, done: true }, { t: 'Exit ticket' }] },
    '2026-12-05': {}
  };
  t('previousDay: on a Monday it is the Friday, skipping an empty Saturday', () => A.previousDay(DAYS, '2026-12-07') === '2026-12-04');
  t('previousDay: nothing earlier is ""', () => A.previousDay(DAYS, '2026-11-27') === '' && A.previousDay({}, '2026-12-07') === '' && A.previousDay(DAYS, 'x') === '');
  t('copyForward copies every field and every item to the new day', () => {
    const d = A.copyForward(DAYS, '2026-12-04', '2026-12-07')['2026-12-07'];
    return d.doNow === 'Friday do now' && d.objective === 'I can name three causes.' && d.homework === 'Read p. 40' && d.materials === 'Text' && d.standard === 'SS.7.1' && d.agenda.map((x) => x.t).join() === 'Warm-up,Notes,Exit ticket';
  });
  t('copyForward keeps the minutes and takes off every tick', () => same(A.copyForward(DAYS, '2026-12-04', '2026-12-07')['2026-12-07'].agenda, [{ t: 'Warm-up', min: 5 }, { t: 'Notes', min: 20 }, { t: 'Exit ticket' }]));
  t('copyForward leaves the source day as it was, ticks and all', () => {
    const before = JSON.stringify(DAYS);
    const out = A.copyForward(DAYS, '2026-12-04', '2026-12-07');
    return JSON.stringify(DAYS) === before && out['2026-12-04'].agenda[0].done === true;
  });
  t('copyForward from a day that is not saved changes nothing', () => !('2026-12-08' in A.copyForward(DAYS, '2026-12-01', '2026-12-08')));

  // ticks
  const D = { agenda: [{ t: 'a' }, { t: 'b' }, { t: 'c' }] };
  t('tick turns item i over, and back', () => { const once = A.tick(D, 1); return once.agenda[1].done === true && !once.agenda[0].done && !A.tick(once, 1).agenda[1].done; });
  t('tick does not change the day it was given', () => { A.tick(D, 0); return !D.agenda[0].done; });
  t('tick outside the list changes nothing', () => [-1, 3, 1.5, '1', null].every((i) => A.tick(D, i).agenda.every((x) => !x.done)));
  t('Space order: the next is the first not ticked, -1 when all are', () => {
    let d = D; const seen = [];
    for (let k = 0; k < 4; k++) { const n = A.nextIndex(d); seen.push(n); if (n >= 0) d = A.tick(d, n); }
    return seen.join() === '0,1,2,-1';
  });
  t('Backspace order: the last ticked, -1 when none is', () => A.lastTicked(D) === -1 && A.lastTicked({ agenda: [{ t: 'a', done: true }, { t: 'b', done: true }, { t: 'c' }] }) === 1);
  t('Space after an untick goes back to the gap', () => A.nextIndex({ agenda: [{ t: 'a', done: true }, { t: 'b' }, { t: 'c', done: true }] }) === 1);

  // prune
  t('prune keeps the 60 latest days', () => {
    const many = {}; for (let i = 0; i < 75; i++) many[A.addDays('2026-08-01', i)] = { doNow: 'd' + i };
    const p = A.prune(many, 60); const ks = Object.keys(p).sort();
    return ks.length === 60 && ks[0] === A.addDays('2026-08-01', 15) && ks[59] === A.addDays('2026-08-01', 74);
  });
  t('cleanDoc prunes to 60 days too', () => { const many = {}; for (let i = 0; i < 70; i++) many[A.addDays('2026-08-01', i)] = { doNow: 'x' }; return Object.keys(A.cleanDoc({ days: many }).days).length === 60; });

  t('totalMinutes adds the minutes given', () => A.totalMinutes(DAYS['2026-12-04']) === 25 && A.totalMinutes({}) === 0);
  return out;
}

const MUTANTS = [
  ['no item cap', (s) => s.replace('.slice(0, LIMITS.items)', '')],
  ['the objective is not capped', (s) => s.replace("(f === 'standard' || f === 'objective') ? line(d[f], LIMITS[f])", "(f === 'standard' || f === 'objective') ? line(d[f], 9999)")],
  ['copyForward keeps the ticks', (s) => s.replace('copy.agenda = copy.agenda.map(function (it) { var c = { t: it.t }; if (it.min) c.min = it.min; return c; });', '')],
  ['copyForward drops the minutes', (s) => s.replace('if (it.min) c.min = it.min; ', '')],
  ['previousDay takes an empty day', (s) => s.replace(' && !isEmpty(days[k])) best = k;', ') best = k;')],
  ['previousDay takes the earliest', (s) => s.replace('k > best', '(!best || k < best)')],
  ['tick changes the day it is given', (s) => s.replace('function tick(day, i) {\n    var d = clean(day);', 'function tick(day, i) {\n    var d = day;')],
  ['Space starts from the last item', (s) => s.replace('for (var i = 0; i < a.length; i++) if (!a[i].done) return i;', 'for (var i = a.length - 1; i >= 0; i--) if (!a[i].done) return i;')],
  ['prune keeps the oldest', (s) => s.replace('.sort().reverse().slice(0, n)', '.sort().slice(0, n)')],
  ['a truthy tick counts', (s) => s.replace('if (it.done === true) out.done = true;', 'if (it.done) out.done = true;')],
  ['minutes are not capped', (s) => s.replace('Math.min(n, LIMITS.minutes)', 'n')],
  ['a blank item is kept', (s) => s.replace("if (!t) return null;\n", '')]
];

let failed = 0;
const base = checks(load(SRC));
for (const c of base) if (!c.ok) { failed++; console.log('FAIL ' + c.name + (c.msg ? ' -- ' + c.msg : '')); }
console.log(`${base.length - failed}/${base.length} checks pass on das-core.js`);

let survived = 0;
for (const [name, mutate] of MUTANTS) {
  const src = mutate(SRC);
  if (src === SRC) { survived++; console.log('FAIL mutant "' + name + '" did not change the source (its pattern is stale)'); continue; }
  let red = false;
  try { red = checks(load(src)).some((c) => !c.ok); } catch (e) { red = true; }
  if (!red) { survived++; console.log('FAIL mutant survived: ' + name); }
}
console.log(`${MUTANTS.length - survived}/${MUTANTS.length} deliberate breaks caught`);
if (failed || survived) process.exit(1);
console.log('PASS das-core.js');
