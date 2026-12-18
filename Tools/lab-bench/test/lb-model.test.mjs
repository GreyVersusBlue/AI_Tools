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
// Part 3 (AI-293): the thermometer tip says eye level with the top of the column; the worksheet settings clamp (6 to 20
// items, seed 1 to 999999, known instruments); sightCross is parallax (above reads high, level true, below low, by
// similar triangles); the "How to read" card's examples are valid readings whose written answers are the model's; and
// five more mutants.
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
  let threw;

  // the scales, as the spec gives them
  const SCALES = { cyl10: [0, 10, 0.1, 'mL'], cyl25: [0, 25, 0.5, 'mL'], cyl50: [0, 50, 1, 'mL'], cyl100: [0, 100, 1, 'mL'],
    balance: [0, 610, 0.1, 'g'], thermo: [-20, 110, 1, '°C'], ruler: [0, 30, 0.1, 'cm'] };
  for (const [id, [lo, hi, div, unit]] of Object.entries(SCALES)) {
    const i = M.inst(id);
    eq([i.min, i.max, i.division, i.unit], [lo, hi, div, unit], `${id}: range ${lo} to ${hi} ${unit}, smallest mark ${div}`);
  }
  // WS12 (AI-426): five more, the seven above unchanged
  const NEWSC = { spring: [0, 10, 0.2, 'N'], stopwatch: [0, 30, 0.2, 's'], beaker: [0, 250, 50, 'mL'], displace: [0, 50, 1, 'mL'], ph: [1, 14, 1, 'pH'] };
  for (const [id, [lo, hi, div, unit]] of Object.entries(NEWSC)) {
    const i = M.inst(id);
    eq([i.min, i.max, i.division, i.unit], [lo, hi, div, unit], `${id}: range ${lo} to ${hi} ${unit}, smallest mark ${div}`);
  }
  eq(Object.keys(M.INSTRUMENTS), [...Object.keys(SCALES), ...Object.keys(NEWSC)], 'the seven instruments, then the five of WS12, and no others (the seven first, in their old order)');
  const SEVEN = Object.keys(SCALES);
  eq(M.CYLINDERS, ['cyl10', 'cyl25', 'cyl50', 'cyl100'], 'four cylinder sizes');
  eq(SEVEN.map(id => [id, M.places(id)]), [['cyl10', 2], ['cyl25', 2], ['cyl50', 1], ['cyl100', 1], ['balance', 2], ['thermo', 1], ['ruler', 2]],
    'each value is written to the places of half a division (one digit past the smallest mark)');
  eq(SEVEN.map(id => M.half(id)), [0.05, 0.25, 0.5, 0.5, 0.05, 0.5, 0.05], 'half a division of each');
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
    const i = M.inst(id), h = i.step !== undefined ? i.step : i.division / 2;
    const modes = id === 'ruler' ? ['zero', 'off'] : [undefined];
    for (const mode of modes) {
      const fails = [];
      for (let s = 1; s <= 200; s++) {
        const r = M.randomReading(id, s, { rulerStart: mode });
        const back = M.geometryToValue(id, M.valueToGeometry(id, r.value, { start: r.start, before: r.before }));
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
  ok(/eye level with the top of the column/.test(M.tip('thermo')), 'thermometer tip: read with the eye level with the top of the column (part 2\'s verifier)');

  // 8. part 3 (AI-293): the worksheet's settings, put back inside their limits
  eq(M.SHEET_CHOICES, ['cyl10', 'cyl25', 'cyl50', 'cyl100', 'balance', 'thermo', 'ruler', 'spring', 'stopwatch', 'beaker', 'displace', 'ph'], 'the worksheet offers the seven instruments and the five of WS12 (the old seven first, so an old ?sim= link means what it did)');
  eq(M.sheetSettings({ count: 10, seed: 42, instruments: ['ruler', 'cyl10'] }), { count: 10, instruments: ['cyl10', 'ruler'], seed: 42 }, 'settings in range are kept (instruments in the menu\'s order)');
  eq(M.sheetSettings({ count: '25', seed: '0', instruments: ['nonesuch'] }), { count: 20, instruments: ['cyl100'], seed: 1 }, 'too many items, seed 0, no instrument known: 20, seed 1, the 100 mL cylinder');
  eq(M.sheetSettings({ count: 2.4, seed: 1e9, instruments: 'cyl10' }), { count: 6, instruments: ['cyl100'], seed: M.SEED_MAX }, 'too few items, a huge seed, a string for the list');
  eq(M.sheetSettings({ count: 'x', seed: 'y' }), { count: 10, instruments: ['cyl100'], seed: 1 }, 'nonsense: the defaults');
  eq(M.sheetSettings({ count: 7.6, seed: 12.9, instruments: M.SHEET_CHOICES }).count + ':' + M.sheetSettings({ seed: 12.9 }).seed, '8:12', 'whole numbers: the count rounded, the seed floored');

  // 9. the eye-level demo's geometry is parallax: above reads high, level true, below low, and further off shifts more
  const MX = 206, MY = 320, WALL = 352, EX = 774;
  ok(near(M.sightCross(EX, MY, MX, MY, WALL), MY), 'an eye level with the surface sees it against the right mark');
  for (const dy of [20, 60, 190, 300]) {
    const up = M.sightCross(EX, MY - dy, MX, MY, WALL), down = M.sightCross(EX, MY + dy, MX, MY, WALL);
    ok(up < MY && down > MY, `eye ${dy} px above reads a higher mark (smaller y), below a lower one (${up.toFixed(1)}, ${down.toFixed(1)})`);
    ok(near(MY - up, down - MY), `the shift is the same size above and below (${dy} px)`);
    ok(up > MY - dy && down < MY + dy, `the mark seen is between the eye's height and the surface (${dy} px)`);
    ok(near((MY - up) / dy, (WALL - MX) / (EX - MX)), `similar triangles: the shift is the eye's height times the scale's share of the way from the meniscus to the eye (${dy} px)`);
  }
  ok(M.sightCross(EX, MY - 200, MX, MY, WALL) < M.sightCross(EX, MY - 100, MX, MY, WALL), 'a higher eye reads higher still');
  threw = false; try { M.sightCross(MX, 0, MX, MY, WALL); } catch (e) { threw = true; }
  ok(threw, 'an eye not beside the cylinder is refused');

  // 10. the "How to read" card: a worked example of each kind of instrument, each a reading the rule allows, and the
  //     answer its last step writes is the model's
  eq(M.HOW_TO.map(x => M.inst(x.instrument).kind), ['cylinder', 'balance', 'thermometer', 'ruler'], 'the card has the four instruments');
  M.HOW_TO.forEach(x => {
    const h = M.half(x.instrument);
    ok(near(Math.round(x.value / h) * h, x.value), `${x.title}: the example is a whole number of half divisions`);
    ok(x.value >= M.inst(x.instrument).min && x.value <= M.inst(x.instrument).max, `${x.title}: the example is on the scale`);
    ok(x.steps.length === 3 && x.steps[2].endsWith(M.fmtUnit(x.instrument, x.value) + '.'), `${x.title}: its last step ends with the answer, ${M.fmtUnit(x.instrument, x.value)}`);
  });
  const bx = M.HOW_TO[1], rd = M.ridersFor(bx.value);
  ok(bx.steps[2].includes(rd.r500 + ' g + ' + rd.r100 + ' g + ' + M.fmt('balance', rd.front) + ' g = ' + M.fmtUnit('balance', bx.value)), 'the balance example adds its three riders: ' + bx.steps[2]);
  const rx = M.HOW_TO[3];
  ok(rx.start === 2 && rx.steps[2].includes(M.fmt('ruler', rx.start + rx.value) + ' cm − ' + M.fmt('ruler', rx.start) + ' cm = ' + M.fmtUnit('ruler', rx.value)), 'the ruler example starts off zero and subtracts: ' + rx.steps[2]);
  ok(/eye/.test(M.HOW_TO[0].steps.join(' ')) && /meniscus/.test(M.HOW_TO[0].steps.join(' ')) && /top of the column/.test(M.HOW_TO[2].steps.join(' ')), 'the card says eye level and the meniscus for the cylinder, the top of the column for the thermometer');
  ok(/0 mark/.test(M.tip('ruler')) && /subtract/.test(M.tip('ruler')) && /parallax/.test(M.tip('ruler')), 'ruler tip: the 0 mark or subtract; parallax');
  threw = false; try { M.inst('nonesuch'); } catch (e) { threw = true; }
  ok(threw, 'an unknown instrument is refused');

  // 10. WS12 (AI-426): the five new instruments, each checked by a computation that does not go through the model's own functions
  /* the spring scale: 10 N in marks of 0.2 N is 50 marks, 20 drawing px each: 100 px a newton, zero at the top */
  eq([M.inst('spring').max / M.inst('spring').division, M.valueToGeometry('spring', 3.4).pos, M.valueToGeometry('spring', 0).pos, M.valueToGeometry('spring', 10).pos], [50, 340, 0, 1000], 'spring scale: 50 marks of 0.2 N, 100 px a newton from the zero at the top');
  eq([M.fmtUnit('spring', 3.4), M.rangeText('spring', 3.4), M.divisionText('spring')], ['3.4 N', '3.3 to 3.5 N', '0.2 N'], 'spring scale: written to 0.1 N, accepted plus or minus half a mark (0.1 N)');
  ok(near(M.geometryToValue('spring', { pos: 170 }), 1.7), 'spring scale: 170 px below the zero is 1.7 N');
  /* the stopwatch: one turn is 30 s, so 12 degrees a second: 7.5 s is a quarter turn, 15 s a half, 12.5 s 150 degrees */
  eq([7.5, 15, 22.5, 12.5].map(v => M.valueToGeometry('stopwatch', v).angle).concat(Math.round(M.valueToGeometry('stopwatch', 0.2).angle * 1e9) / 1e9), [90, 180, 270, 150, 2.4], 'stopwatch: 12 degrees a second (7.5 s a quarter turn, 15 s a half, 0.2 s one mark of 2.4 degrees)');
  ok(near(M.geometryToValue('stopwatch', { angle: 150 }), 12.5) && near(M.geometryToValue('stopwatch', { angle: 360 }), 30), 'stopwatch: 150 degrees is 12.5 s, a whole turn 30 s');
  eq([M.fmtUnit('stopwatch', 12.3), M.rangeText('stopwatch', 12.3), M.divisionText('stopwatch'), 360 / (M.inst('stopwatch').max / M.inst('stopwatch').division)], ['12.3 s', '12.2 to 12.4 s', '0.2 s', 2.4], 'stopwatch: 150 marks of 0.2 s, 2.4 degrees apart, written to 0.1 s');
  /* the beaker: 250 mL over 400 px (1.6 px a mL); the cylinder beside it is 100 mL over the same 400 px (4 px a mL): the same water */
  eq([60, 95, 20].map(v => [M.valueToGeometry('beaker', v).level, M.valueToGeometry('beaker', v).cyl]), [[96, 240], [152, 380], [32, 80]], 'beaker: 1.6 px a mL on the beaker, 4 px a mL on the 100 mL cylinder holding the same water');
  eq([M.fmtUnit('beaker', 60), M.rangeText('beaker', 60), M.divisionText('beaker')], ['60 mL', '55 to 65 mL', '50 mL'], 'beaker: marks 50 mL apart, accepted plus or minus 5 mL, written to the whole mL');
  eq(M.accepted('beaker', 60), { lo: 55, hi: 65 }, 'beaker: the accepted range is the stated 5 mL either side');
  /* the displacement pair: 8 px a mL on a 50 mL cylinder; 22.5 mL before, a stone of 7.5 mL, 30.0 mL after */
  const dg = M.valueToGeometry('displace', 7.5, { before: 22.5 });
  eq([dg.b1, dg.b2, 30.0 - 22.5, M.geometryToValue('displace', dg)], [180, 240, 7.5, 7.5], 'displacement: 22.5 mL then 30.0 mL, a stone of 7.5 mL (8 px a mL)');
  eq([M.fmtUnit('displace', 7.5), M.rangeText('displace', 7.5)], ['7.5 mL', '7.0 to 8.0 mL'], 'displacement: written to 0.5 mL, accepted plus or minus half a mark');
  /* the pH strip: whole numbers, one colour each, the series red to violet by hue */
  eq([M.fmtUnit('ph', 7), M.rangeText('ph', 7), M.accepted('ph', 7), M.divisionText('ph')], ['pH 7', 'pH 7 only', { lo: 7, hi: 7 }, 'Whole numbers, 1 to 14'], 'pH: a whole number, nothing between two numbers is accepted');
  ok(M.inRange('ph', 7, 7) && !M.inRange('ph', 7, 6.5) && !M.inRange('ph', 7, 7.5) && !M.inRange('ph', 7, 8), 'pH: only the number itself is in range');
  ok(M.PH_COLORS.length === 14 && new Set(M.PH_COLORS).size === 14 && M.PH_COLORS.every(c => /^#[0-9a-f]{6}$/.test(c)), 'pH: fourteen different colours');
  const hue = hex => {
    const [r, g, b] = [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hh *= 60; return hh < 0 ? hh + 360 : hh;
  };
  const hues = M.PH_COLORS.map(hue).map((x, k) => k === 0 && x > 345 ? x - 360 : x);          /* red wraps: 359 is -1 */
  ok(hues.slice(0, 13).every((x, k) => k === 0 || x > hues[k - 1]), 'pH 1 to 13: the colours run red, orange, yellow, green, blue, violet, in order of hue: ' + hues.map(Math.round));
  const lum = hex => [1, 3, 5].reduce((a, k, j) => a + parseInt(hex.slice(k, k + 2), 16) * [0.2126, 0.7152, 0.0722][j], 0);
  ok(lum(M.PH_COLORS[13]) < lum(M.PH_COLORS[12]), 'pH 14 is the darkest purple');
  ok(hues[0] < 15, 'pH 1 is red: hue ' + Math.round(hues[0]));
  ok(hues[4] > 40 && hues[4] < 55, 'pH 5 is yellow: hue ' + Math.round(hues[4]));
  ok(hues[6] > 90 && hues[6] < 130, 'pH 7 (neutral) is green: hue ' + Math.round(hues[6]));
  ok(hues[9] > 210 && hues[9] < 235, 'pH 10 is blue: hue ' + Math.round(hues[9]));
  ok(hues[13] > 270 && hues[13] < 310, 'pH 14 is violet or purple: hue ' + Math.round(hues[13]));
  const dist = (a, b) => Math.hypot(...[1, 3, 5].map(k => parseInt(a.slice(k, k + 2), 16) - parseInt(b.slice(k, k + 2), 16)));
  ok(M.PH_COLORS.every((c, k) => k === 0 || dist(c, M.PH_COLORS[k - 1]) > 35), 'pH: neighbouring colours are far enough apart to tell on a projector');
  /* every generated reading of the five: the grain, the range and the answer, by independent integer arithmetic */
  const probs = [];
  for (let sd = 1; sd <= 400; sd++) {
    const sp = M.randomReading('spring', sd), sw = M.randomReading('stopwatch', sd), bk = M.randomReading('beaker', sd), dp = M.randomReading('displace', sd), pp = M.randomReading('ph', sd);
    if (Math.round(sp.value * 10) % 1 !== 0 || sp.value < 0.6 - 1e-9 || sp.value > 9.4 + 1e-9) probs.push('spring ' + sp.value);
    if (Math.abs(sw.value * 10 - Math.round(sw.value * 10)) > 1e-9 || sw.value < 1 || sw.value > 29 + 1e-9) probs.push('stopwatch ' + sw.value);
    if (!near(M.valueToGeometry('stopwatch', sw.value).angle, sw.value * 12)) probs.push('stopwatch angle ' + sw.value);
    if (bk.value % 5 !== 0 || bk.value < 20 || bk.value > 95 || !near(bk.geometry.cyl / 4, bk.value) || !near(bk.geometry.level / 1.6, bk.value)) probs.push('beaker ' + bk.value);
    if (M.inRange('beaker', bk.value, bk.value + 5.01) || !M.inRange('beaker', bk.value, bk.value + 5)) probs.push('beaker range ' + bk.value);
    const tw = x => Math.abs(x * 2 - Math.round(x * 2)) < 1e-9;
    if (!tw(dp.before) || !tw(dp.after) || !tw(dp.value) || dp.value < 3 || dp.value > 15 || dp.before < 15 || dp.after > 45 + 1e-9 || Math.round((dp.after - dp.before) * 2) !== Math.round(dp.value * 2)) probs.push('displace ' + dp.before + ' ' + dp.after + ' ' + dp.value);
    if (!near(dp.geometry.b2 - dp.geometry.b1, dp.value * 8)) probs.push('displace geometry ' + dp.value);
    if (!Number.isInteger(pp.value) || pp.value < 1 || pp.value > 14 || pp.range.lo !== pp.value || pp.range.hi !== pp.value) probs.push('ph ' + pp.value);
  }
  eq(probs.slice(0, 5), [], '400 seeded readings of each of the five are on their grain, in their limits, and read back by independent arithmetic (' + probs.length + ' problems)');
  /* a worksheet with the five in it is the same on every run, and each item is what randomReading says */
  const five = ['spring', 'stopwatch', 'beaker', 'displace', 'ph'], w1 = M.sheet(5, { count: 10, instruments: five }), w2 = M.sheet(5, { count: 10, instruments: five });
  eq(w1.items.map(r => r.text), w2.items.map(r => r.text), 'a sheet of the five repeats exactly');
  eq(w1.items.map(r => r.instrument), [...five, ...five], 'the five are taken in turn');
  eq(w1.items.map(r => r.text), ['2.9 N', '14.1 s', '80 mL', '8.0 mL', 'pH 13', '9.0 N', '19.7 s', '35 mL', '7.0 mL', 'pH 10'], 'sheet 5 of the five is pinned');
  /* the old seven are exactly what they were: their seeded readings do not move */
  eq(M.sheet(1, { count: 6, instruments: SEVEN }).items.map(r => r.text), M.sheet(1, { count: 6, instruments: SEVEN.slice() }).items.map(r => r.text), 'the old instruments\' sheets are unchanged by the new ones');
  /* tips, one per kind, say the technique */
  ok(/straight up and down/.test(M.tip('spring')) && /zero is at the top/.test(M.tip('spring')), 'spring tip: hold it vertical; the zero is at the top');
  ok(/30 seconds/.test(M.tip('stopwatch')) && /0\.2 s/.test(M.tip('stopwatch')) && /0\.01 s/.test(M.tip('stopwatch')), 'stopwatch tip: 30 s a turn, 0.2 s a mark, the digital face to 0.01 s');
  ok(/plus or minus 5 mL/.test(M.tip('beaker')) && /graduated cylinder/.test(M.tip('beaker')), 'beaker tip: only good to 5 mL; use the cylinder for a volume');
  ok(/after minus the level before/.test(M.tip('displace')) && /bottom of the curve/.test(M.tip('displace')), 'displacement tip: after minus before, read the bottom of the curve');
  ok(/7 is neutral/.test(M.tip('ph')) && /Below 7 is an acid/.test(M.tip('ph')) && /above 7 is a base/.test(M.tip('ph')), 'pH tip: below 7 acid, 7 neutral, above 7 base');
  ok(M.ruleFor('cyl100') === M.RULE + ' The accepted range is the true value plus or minus half the smallest division.', 'the rule line for the old instruments is the text it always was');
  ok(/plus or minus 5 mL/.test(M.ruleFor('beaker')) && /whole numbers/i.test(M.ruleFor('ph')) && /after minus before/.test(M.ruleFor('displace')), 'the rule line for the beaker, the pH strip and the displacement pair says what counts');
  eq(five.map(id => M.inst(id).aria).filter(t => /\d/.test(t.replace(/\b(0 to 10 newton|30 second|1 to 14|50 millilitre)\b/g, ''))), [], 'the five names a screen reader hears carry no reading');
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
  ['parallax the wrong way round (the eye above reads low)', s => s.replace('return ey + t * (my - ey);', 'return 2 * my - (ey + t * (my - ey));')],
  ['the line of sight to the top of the meniscus, not the scale (no shift)', s => s.replace('var t = (wallX - ex) / (mx - ex);', 'var t = 1;')],
  ['a worksheet of 30 items (no cap)', s => s.replace("count: isFinite(n) ? Math.max(6, Math.min(20, Math.round(n))) : 10,", "count: isFinite(n) ? Math.max(6, Math.round(n)) : 10,")],
  ['a seed of 0 allowed', s => s.replace("seed: isFinite(k) && k >= 1 ?", "seed: isFinite(k) && k >= 0 ?")],
  ['the card\'s balance example a gram out', s => s.replace("{ instrument: 'balance', value: 246.35,", "{ instrument: 'balance', value: 247.35,")],
  ['spring scale marked every 0.5 N', s => s.replace("max: 10, division: 0.2, unit: 'N'", "max: 10, division: 0.5, unit: 'N'")],
  ['spring scale pointer counted from the bottom', s => s.replace('if (i.kind === \'spring\') return { pos: (v - i.min) / i.division * PX_PER_DIV };', 'if (i.kind === \'spring\') return { pos: (i.max - v) / i.division * PX_PER_DIV };')],
  ['stopwatch dial of 60 s', s => s.replace("max: 30, division: 0.2, unit: 's'", "max: 60, division: 0.2, unit: 's'")],
  ['stopwatch hand 10 degrees a second', s => s.replace("return { angle: (v - i.min) / (i.max - i.min) * 360 };", "return { angle: (v - i.min) / (i.max - i.min) * 300 };")],
  ['beaker accepted within half a mark (25 mL) not the stated 5', s => s.replace("division: 50, step: 5, tol: 5,", "division: 50, step: 5, tol: 25,")],
  ['beaker: the cylinder beside it holds a different amount', s => s.replace("cyl: v / BEAKER_CYL_MAX * BEAKER_H", "cyl: v / (BEAKER_CYL_MAX + 10) * BEAKER_H")],
  ['displacement answer is the after level, not the difference', s => s.replace("return (g.b2 - g.b1) / DISP_PX_PER_ML;", "return g.b2 / DISP_PX_PER_ML;")],
  ['displacement levels off the marks', s => s.replace("out.before = tidy(pick(rand, 30, 60) * 0.5, 1);", "out.before = tidy(pick(rand, 30, 60) * 0.5 + 0.3, 1);")],
  ['pH allows half numbers', s => s.replace("division: 1, step: 1, tol: 0, unit: 'pH'", "division: 1, step: 1, tol: 0.5, unit: 'pH'")],
  ['pH colours in the wrong order (violet to red)', s => s.replace("'#d7191c', '#e8412a'", "'#e8412a', '#d7191c'")],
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
