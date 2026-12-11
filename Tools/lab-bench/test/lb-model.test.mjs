// lb-model.test.mjs — BenchModel (Tools/lab-bench/lb-model.js), 147 Virtual Lab Bench (S19 part 1, AI-245).
//
//   node Tools/lab-bench/test/lb-model.test.mjs   (npm run test:lab-bench)
//
// The spec's "Done when" for the model: geometryToValue(valueToGeometry(v)) = v within 1e-9 for 200 seeded values
// per instrument; the accepted range for the 100 mL cylinder at 62.5 is 62.0 to 63.0; for the 10 mL cylinder at
// 6.35 it is 6.30 to 6.40; the balance reading for riders (200, 40, 6.35) is 246.35 g (range 246.30 to 246.40);
// thermometer 23.5 C, range 23.0 to 24.0; the ruler object from 2.0 to 9.35 reads 7.35 cm (range 7.30 to 7.40); a
// generated sheet with the same seed repeats exactly and its key matches randomReading. Also: the scales the spec
// gives (ranges and smallest marks), every generated value a whole number of half divisions inside the range the
// drawing can show, the cylinder read at the BOTTOM of the meniscus, no Math.random in the file, and the seeded
// readings pinned. Then the mutants the spec names (read the top of the meniscus; add the beams wrongly) and a few
// more, each of which must fail.
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/lab-bench/lb-model.js'), 'utf8');
const GROUPING = fs.readFileSync(path.join(site, '_shared/grouping.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(GROUPING, ctx);
  vm.runInContext(src, ctx);
  return ctx.BenchModel;
}
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

function check(M) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const range = (id, v) => { const r = M.accepted(id, v); return [M.fmt(id, r.lo), M.fmt(id, r.hi)]; };

  // the scales, as the spec gives them
  const SCALES = { cyl10: [0, 10, 0.1, 'mL'], cyl25: [0, 25, 0.5, 'mL'], cyl50: [0, 50, 1, 'mL'], cyl100: [0, 100, 1, 'mL'],
    balance: [0, 610, 0.1, 'g'], thermo: [-20, 110, 1, '°C'], ruler: [0, 30, 0.1, 'cm'] };
  for (const [id, [lo, hi, div, unit]] of Object.entries(SCALES)) {
    const i = M.inst(id);
    eq([i.min, i.max, i.division, i.unit], [lo, hi, div, unit], `${id}: range ${lo} to ${hi} ${unit}, smallest mark ${div}`);
  }
  eq(Object.keys(M.INSTRUMENTS).sort(), Object.keys(SCALES).sort(), 'the seven instruments and no others');
  eq(M.CYLINDERS, ['cyl10', 'cyl25', 'cyl50', 'cyl100'], 'four cylinder sizes');
  eq(Object.keys(M.INSTRUMENTS).map(id => [id, M.places(id)]), [['cyl10', 2], ['cyl25', 2], ['cyl50', 1], ['cyl100', 1], ['balance', 2], ['thermo', 1], ['ruler', 2]],
    'each value is written to the places of half a division (one digit past the smallest mark)');
  eq(Object.keys(M.INSTRUMENTS).map(id => M.half(id)), [0.05, 0.25, 0.5, 0.5, 0.05, 0.5, 0.05], 'half a division of each');
  eq([M.inst('cyl100').aria, M.inst('cyl10').aria, M.inst('ruler').aria], ['Graduated cylinder, 100 millilitre', 'Graduated cylinder, 10 millilitre', 'Ruler, 30 centimetre'],
    'the names a screen reader hears carry no reading');

  // 1. the Done-when numbers
  eq(range('cyl100', 62.5), ['62.0', '63.0'], '100 mL cylinder at 62.5: accepted 62.0 to 63.0');
  eq(M.rangeText('cyl100', 62.5), '62.0 to 63.0 mL', 'and it is written "62.0 to 63.0 mL"');
  eq(M.fmtUnit('cyl100', 62.5), '62.5 mL', 'the best answer is written 62.5 mL');
  eq(range('cyl10', 6.35), ['6.30', '6.40'], '10 mL cylinder at 6.35: accepted 6.30 to 6.40');
  eq(M.fmtUnit('cyl10', 6.35), '6.35 mL', 'written 6.35 mL');
  eq(M.readBalance({ r500: 200, r100: 40, front: 6.35 }), 246.35, 'balance riders 200, 40, 6.35 read 246.35 g');
  eq(range('balance', 246.35), ['246.30', '246.40'], 'and the range is 246.30 to 246.40');
  eq(M.fmtUnit('balance', M.readBalance({ r500: 200, r100: 40, front: 6.35 })), '246.35 g', 'written 246.35 g');
  eq(M.ridersFor(246.35), { r500: 200, r100: 40, front: 6.35 }, 'and 246.35 g is those riders');
  eq([M.ridersFor(610), M.ridersFor(605.5), M.ridersFor(0)], [{ r500: 500, r100: 100, front: 10 }, { r500: 500, r100: 100, front: 5.5 }, { r500: 0, r100: 0, front: 0 }],
    'the top of the scale: 610 g is every rider at its end (500 + 100 + 10)');
  eq(range('thermo', 23.5), ['23.0', '24.0'], 'thermometer at 23.5: accepted 23.0 to 24.0');
  eq(M.fmtUnit('thermo', 23.5), '23.5 °C', 'written 23.5 °C');
  eq(M.readRuler(2.0, 9.35), 7.35, 'ruler object from 2.0 to 9.35 reads 7.35 cm');
  ok(near(M.geometryToValue('ruler', M.valueToGeometry('ruler', 7.35, { start: 2 })), 7.35), 'and through the geometry too');
  ok(near(M.geometryToValue('ruler', { x0: 2.0 / 0.1 * M.PX_PER_DIV, x1: 9.35 / 0.1 * M.PX_PER_DIV }), 7.35), 'an object drawn from 2.0 to 9.35 reads 7.35, not 9.35');
  eq(range('ruler', 7.35), ['7.30', '7.40'], 'and the range is 7.30 to 7.40');
  eq([M.rangeText('cyl25', 12.25), M.rangeText('cyl50', 30), M.rangeText('thermo', -4.5), M.rangeText('ruler', 12)],
    ['12.00 to 12.50 mL', '29.5 to 30.5 mL', '-5.0 to -4.0 °C', '11.95 to 12.05 cm'], 'other ranges, written');
  eq([M.inRange('cyl100', 62.5, 62.0), M.inRange('cyl100', 62.5, 63.0), M.inRange('cyl100', 62.5, 63.1), M.inRange('cyl10', 6.35, 6.29), M.inRange('cyl10', 6.35, 6.4)],
    [true, true, false, false, true], 'inRange includes both ends and nothing past them');
  eq([M.divisionText('cyl10'), M.divisionText('cyl100'), M.divisionText('ruler')], ['0.1 mL', '1 mL', '0.1 cm (1 mm)'], 'the smallest division, written');

  // 2. the cylinder is read at the bottom of the meniscus
  const g = M.valueToGeometry('cyl100', 62.5);
  ok(g.top > g.bottom, 'the meniscus climbs the glass: its top is above its bottom');
  ok(near(M.geometryToValue('cyl100', g), 62.5), 'the reading is the bottom of the curve');
  ok(!near(M.geometryToValue('cyl100', { bottom: g.top, top: g.top + M.MENISCUS }), 62.5), 'reading where it climbs the glass gives a different (wrong) value');
  ok(near(g.bottom, 62.5 * M.PX_PER_DIV), 'the bottom is 62.5 marks above zero');

  // 3. round trip, 200 seeded values per instrument, every value a whole number of half divisions, inside its scale
  for (const id of Object.keys(M.INSTRUMENTS)) {
    const i = M.inst(id), h = i.division / 2;
    const modes = id === 'ruler' ? ['zero', 'off'] : [undefined];
    for (const mode of modes) {
      const fails = [];
      for (let s = 1; s <= 200; s++) {
        const r = M.randomReading(id, s, { rulerStart: mode });
        const back = M.geometryToValue(id, M.valueToGeometry(id, r.value, { start: r.start }));
        if (!near(back, r.value)) fails.push(`seed ${s}: ${r.value} came back ${back}`);
        if (!near(Math.round(r.value / h) * h, r.value)) fails.push(`seed ${s}: ${r.value} is not a whole number of halves`);
        if (r.value < i.min || r.value > i.max) fails.push(`seed ${s}: ${r.value} is off the scale`);
        if (!near(M.geometryToValue(id, r.geometry), r.value)) fails.push(`seed ${s}: the reading's own geometry reads ${M.geometryToValue(id, r.geometry)}`);
        if (r.text !== M.fmtUnit(id, r.value) || r.rangeText !== M.rangeText(id, r.value)) fails.push(`seed ${s}: text`);
        if (i.kind === 'cylinder' && (r.value < i.max * 0.15 - 1e-9 || r.value > i.max * 0.9 + 1e-9)) fails.push(`seed ${s}: ${r.value} is outside 15-90% full`);
        if (id === 'ruler') {
          if (mode === 'zero' && r.start !== 0) fails.push(`seed ${s}: from zero starts at ${r.start}`);
          if (mode === 'off' && !(r.start >= 1 && r.start <= 5 && near(r.start * 2, Math.round(r.start * 2)))) fails.push(`seed ${s}: off zero starts at ${r.start}`);
          if (r.end > 29.5 + 1e-9 || r.value < 3 - 1e-9 || r.value > 20 + 1e-9) fails.push(`seed ${s}: object ${r.start} to ${r.end}`);
          if (!near(r.end - r.start, r.value)) fails.push(`seed ${s}: end minus start is not the reading`);
        }
        if (id === 'balance') {
          const rd = r.riders;
          if (rd.r500 % 100 || rd.r500 > 500 || rd.r100 % 10 || rd.r100 > 90 || rd.front < 0 || rd.front >= 10) fails.push(`seed ${s}: riders ${JSON.stringify(rd)}`);
          if (!near(M.readBalance(rd), r.value) || JSON.stringify(M.ridersFor(r.value)) !== JSON.stringify(rd)) fails.push(`seed ${s}: riders do not sum to the reading`);
        }
      }
      eq(fails.slice(0, 5), [], `${id}${mode ? ' ' + mode : ''}: 200 seeded readings round-trip to 1e-9, on whole halves, on the scale`);
    }
    // the round trip also holds for every half-division value on the whole scale
    const steps = Math.round((i.max - i.min) / h), fails = [];
    for (let k = 0; k <= steps; k++) {
      const v = Number((i.min + k * h).toFixed(M.places(id)));
      if (!near(M.geometryToValue(id, M.valueToGeometry(id, v, { start: id === 'ruler' ? 0 : undefined })), v)) fails.push(v);
    }
    eq(fails.slice(0, 5), [], `${id}: every half-division value from ${i.min} to ${i.max} round-trips`);
  }

  // 4. seeded: the same seed is the same reading; different seeds vary; the start choice changes the ruler
  eq(M.randomReading('cyl100', 7), M.randomReading('cyl100', 7), 'Reading #7 is the same reading every time');
  const many = new Set(); for (let s = 1; s <= 40; s++) many.add(M.randomReading('cyl100', s).value);
  ok(many.size >= 25, `40 seeds give many different readings (${many.size})`);
  ok(M.randomReading('ruler', 3, { rulerStart: 'off' }).start > 0, 'the ruler off zero starts past 0');
  // the halves are hit both on a mark and between marks
  const onMark = new Set(); for (let s = 1; s <= 200; s++) { const r = M.randomReading('cyl10', s); onMark.add(near(Math.round(r.value * 10), r.value * 10)); }
  eq([...onMark].sort(), [false, true], 'some readings sit on a mark and some halfway between');
  // pinned: if the rng or the arithmetic drifts, these move
  eq([1, 2, 3].map(s => M.randomReading('cyl100', s).text), PIN.cyl100, 'pinned: cyl100 readings 1-3');
  eq([1, 2, 3].map(s => M.randomReading('cyl10', s).text), PIN.cyl10, 'pinned: cyl10 readings 1-3');
  eq([1, 2, 3].map(s => { const r = M.randomReading('ruler', s, { rulerStart: 'off' }); return r.start + '-' + r.end; }), PIN.rulerOff, 'pinned: ruler off zero 1-3');

  // 5. practice: six readings, seed 1, fixed
  const p1 = M.practice(1), p1b = M.practice();
  eq(p1.length, 6, 'the practice run is six readings');
  eq(p1, p1b, 'and its seed is 1');
  eq(p1.map(r => r.instrument), ['cyl100', 'balance', 'ruler', 'thermo', 'ruler', 'cyl10'], 'every instrument, both ruler starts (part 2 put in the balance and the thermometer)');
  eq([p1[2].start === 0, p1[4].start > 0], [true, true], 'the first ruler reading starts at 0, the second off zero');

  // 6. a worksheet: the same seed repeats exactly, and its key is randomReading's
  const a = M.sheet(42, { count: 12, instruments: ['cyl100', 'cyl10', 'ruler', 'thermo', 'balance'] });
  const b = M.sheet(42, { count: 12, instruments: ['cyl100', 'cyl10', 'ruler', 'thermo', 'balance'] });
  eq(a, b, 'a sheet with the same seed repeats exactly');
  eq(a.items.length, 12, 'twelve items');
  ok(JSON.stringify(M.sheet(43, { count: 12 }).items) !== JSON.stringify(M.sheet(42, { count: 12 }).items), 'another seed is another sheet');
  const keyFails = a.items.filter((it, k) => JSON.stringify(Object.assign({}, it, { rulerStart: undefined })) !== JSON.stringify(Object.assign({}, M.randomReading(it.instrument, 'sheet:42:' + (k + 1), { rulerStart: it.rulerStart }), { rulerStart: undefined })));
  eq(keyFails.length, 0, 'every key entry is randomReading\'s for that item');
  eq([M.sheet(1, { count: 3 }).count, M.sheet(1, { count: 99 }).count], [6, 20], 'a sheet has 6 to 20 items');
  eq(a.items.filter(i => i.instrument === 'ruler').map(i => i.rulerStart), ['zero', 'off'], 'ruler items alternate from zero and not');

  // 7. the tips name the technique the spec asks for
  ok(/eye level/.test(M.tip('cyl100')) && /bottom of the curved surface/.test(M.tip('cyl10')) && /meniscus/.test(M.tip('cyl25')), 'cylinder tip: eye level, the bottom of the curve, the meniscus');
  ok(/Zero the balance first/.test(M.tip('balance')) && /largest rider first/.test(M.tip('balance')), 'balance tip: zero first, largest rider first');
  ok(/bulb/.test(M.tip('thermo')) && /stop/.test(M.tip('thermo')), 'thermometer tip: the bulb, wait for it to stop');
  ok(/0 mark/.test(M.tip('ruler')) && /subtract/.test(M.tip('ruler')) && /parallax/.test(M.tip('ruler')), 'ruler tip: the 0 mark or subtract; parallax');
  let threw = false; try { M.inst('beaker'); } catch (e) { threw = true; }
  ok(threw, 'an unknown instrument is refused');
  return bad;
}

// pinned readings (written from the first green run; a change here is a change to every sheet ever printed)
const PIN = {
  cyl100: ['16.0 mL', '32.5 mL', '40.5 mL'],
  cyl10: ['5.30 mL', '6.25 mL', '7.85 mL'],
  rulerOff: ['1.5-19.8', '2-20.55', '2.5-9.45']
};

let failed = 0;
const M = load();
if (process.argv.includes('--pin')) {
  console.log(JSON.stringify({
    cyl100: [1, 2, 3].map(s => M.randomReading('cyl100', s).text),
    cyl10: [1, 2, 3].map(s => M.randomReading('cyl10', s).text),
    rulerOff: [1, 2, 3].map(s => { const r = M.randomReading('ruler', s, { rulerStart: 'off' }); return r.start + '-' + r.end; })
  }));
  process.exit(0);
}
const real = check(M);
real.forEach(m => console.log('  FAIL ' + m));
failed += real.length;
const count = (() => { let n = 0; const src = check.toString(); n += (src.match(/\beq\(|\bok\(/g) || []).length; return n; })();

ok2(!/Math\.random\s*\(/.test(SRC), 'lb-model.js never calls Math.random');
function ok2(c, m) { if (!c) { console.log('  FAIL ' + m); failed++; } }

// mutants: each must make check() fail
const MUTANTS = [
  ['read the top of the meniscus', s => s.replace('return i.min + g.bottom / PX_PER_DIV * i.division;', 'return i.min + g.top / PX_PER_DIV * i.division;')],
  ['add the beams wrongly (the 10 g beam counted as 100 g notches)', s => s.replace('return tidy(r.r500 + r.r100 + r.front, 2);', 'return tidy(r.r500 + r.r100 * 10 + r.front, 2);')],
  ['add the beams wrongly (the front beam left out)', s => s.replace('return tidy(r.r500 + r.r100 + r.front, 2);', 'return tidy(r.r500 + r.r100, 2);')],
  ['read the ruler from zero when the object does not start there', s => s.replace('return (g.x1 - g.x0) / PX_PER_DIV * i.division;', 'return g.x1 / PX_PER_DIV * i.division;')],
  ['accepted range of a whole division either side', s => s.replace('var h = inst(id).division / 2, d = places(id);', 'var h = inst(id).division, d = places(id);')],
  ['values on whole divisions, not halves', s => s.replace("var h = i.division / 2, d = places(id), out", "var h = i.division, d = places(id), out")],
  ['written to the places of the division, not one past it', s => s.replace('function places(id) { return placesOf(inst(id).division / 2); }', 'function places(id) { return placesOf(inst(id).division); }')],
  ['10 mL cylinder marked every 0.2 mL', s => s.replace("max: 10, division: 0.1,", "max: 10, division: 0.2,")],
  ['the riders split wrongly (no cap on the 100 g beam)', s => s.replace('var b = Math.min(10, Math.floor(n / 1000));', 'var b = Math.floor(n / 1000) % 10;')],
  ['a sheet that is not seeded', s => s.replace("randomReading(id, 'sheet:' + seed + ':' + (k + 1), o)", "randomReading(id, 'sheet:' + seed + ':' + (k + 1) + ':' + items.length * 0 + Date.now(), o)")]
];
let mutantsCaught = 0;
for (const [name, fn] of MUTANTS) {
  let res;
  try { res = check(load(fn)); } catch (e) { res = ['threw: ' + e.message]; }
  if (res.length) mutantsCaught++;
  else { console.log('  FAIL mutant survived: ' + name); failed++; }
}

const total = count + 1 + MUTANTS.length;
console.log(failed ? `lb-model: ${failed} FAILED` : `lb-model: all checks passed (${count} check sites, ${mutantsCaught}/${MUTANTS.length} mutants caught; ${total} items)`);
process.exit(failed ? 1 : 0);
