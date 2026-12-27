// we-spectrum.test.mjs — WaveSpectrum (Tools/wave-explorer/we-spectrum.js), 114 Wave Explorer's fifth Scene, "Light and its relatives"
// (wishlist WS17 part 3, AI-500, 2026-12-26).
//
//   node Tools/wave-explorer/test/we-spectrum.test.mjs     (part of npm run test:wave-explorer)
//
// Pure Node. Written from first principles, not from the file's own tables: the shown wavelength is parsed from its TEXT and compared with the
// place's own meters; the shown frequency TIMES the shown wavelength is c = 3.00 x 10^8 m/s to the figures shown, at EVERY place of the marker
// (exactly, for the 162 places whose frequency has two exact figures; to two figures for the other 28); the bands are classified here again, by
// comparing meters with the edges, and the file's own band must agree at every place and on a sweep of 20,001 wavelengths; the edges agree with
// each other (no gap, no wavelength in two bands, one band after another as the wavelength shortens); the colors are in order; no unit is
// plural when the number is one; the sheet's four waves are from four different bands, include the marker's own, and are in an order that is
// neither rising, falling nor a zigzag, at every setting of the marker; and a sentence never says what the brief forbids.
// Then each rule is run against a deliberately broken copy of the file, which must fail it. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/wave-explorer/we-spectrum.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.WaveSpectrum;
}

const W_UNIT = { km: 1e3, m: 1, cm: 1e-2, mm: 1e-3, micrometer: 1e-6, micrometers: 1e-6, nm: 1e-9, pm: 1e-12 };
const F_UNIT = { Hz: 1, kHz: 1e3, MHz: 1e6, GHz: 1e9, THz: 1e12, PHz: 1e15, EHz: 1e18, ZHz: 1e21 };
const SAY_W = { kilometer: 1e3, meter: 1, centimeter: 1e-2, millimeter: 1e-3, micrometer: 1e-6, nanometer: 1e-9, picometer: 1e-12 };
const SAY_F = { hertz: 1, kilohertz: 1e3, megahertz: 1e6, gigahertz: 1e9, terahertz: 1e12, petahertz: 1e15, exahertz: 1e18, zettahertz: 1e21 };
/* the edges, in meters, as the page says them: 1 m, 1 mm, 700 nm, 400 nm, 10 nm, 10 pm; a band holds its short edge */
const EDGES = [1, 1e-3, 7e-7, 4e-7, 1e-8, 1e-11];
const BAND_IDS = ['radio', 'microwave', 'infrared', 'visible', 'ultraviolet', 'xray', 'gamma'];
/* a band holds its short edge, except 700 nm, which VISIBLE owns (the red end of the bar is about 700 nm) */
function bandOf(meters) { for (let i = 0; i < EDGES.length; i++) if (i === 2 ? meters > EDGES[i] * (1 + 1e-9) : meters >= EDGES[i] * (1 - 1e-9)) return i; return 6; }
const sig = (x, n) => Number(x.toPrecision(n));

function check(S, heavy) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const P = S.PLACES;

  // the places: 161 + 28 + 1, longest first, no two alike, 1 km to 0.1 pm, no big jump between neighbors
  eq(P.length, 190, 'places: 190 (161 in tens, 28 colors, Wi-Fi)');
  eq(S.COUNT, 190, 'COUNT');
  for (let i = 1; i < P.length; i++) ok(P[i].meters < P[i - 1].meters, `places run from long to short at ${i}`);
  ok(Math.abs(P[0].meters - 1000) < 1e-9 && Math.abs(P[189].meters - 1e-13) < 1e-25, 'from 1 km to 0.1 pm');
  let maxGap = 0;
  for (let i = 1; i < P.length; i++) maxGap = Math.max(maxGap, Math.log10(P[i - 1].meters / P[i].meters));
  ok(maxGap < 0.1261, `no step of more than 1.34 times between neighbors (the largest is ${Math.pow(10, maxGap).toFixed(3)})`);
  ok(Math.log10(P[0].meters / P[189].meters) > 15.99 && Math.log10(P[0].meters / P[189].meters) < 16.01, 'sixteen powers of ten');
  eq(S.decades(P[0]), 0, 'the strip begins at 1 km'); ok(Math.abs(S.decades(P[189]) - 16) < 1e-9, 'and ends sixteen powers of ten on');

  // what is shown, place by place
  let exact = 0, three = 0;
  for (let i = 0; i < P.length; i++) {
    const r = S.reading(i), w = r.wavelength, f = r.frequency;
    const wm = Number(w.num) * W_UNIT[w.unit], fh = Number(f.num) * F_UNIT[f.unit];
    ok(Math.abs(wm / P[i].meters - 1) < 1e-9, `place ${i}: the shown wavelength "${w.text}" is the place's ${P[i].meters}`);
    ok(w.text === w.num + ' ' + w.unit && /^[0-9]+(\.[0-9]+)?$/.test(w.num), `place ${i}: wavelength text "${w.text}" is a plain number and a unit`);
    ok(Number(w.num) >= 0.1 - 1e-12 && Number(w.num) < 1000, `place ${i}: the number shown is from 0.1 to 999 (${w.text})`);
    ok(Number(f.num) >= 1 - 1e-12 && Number(f.num) < 1000, `place ${i}: the frequency number is from 1 to 999 (${f.text})`);
    if (/^micrometer/.test(w.unit)) ok((Number(w.num) === 1) === (w.unit === 'micrometer'), `place ${i}: micrometer is singular only for one (${w.text})`);
    // the product, to the figures shown
    const prod = wm * fh;
    ok(sig(prod, 2) === 3e8, `place ${i}: ${w.text} x ${f.text} = ${prod.toExponential(3)}, which is 3.0 x 10^8 to two figures`);
    if ([10, 12, 15, 20, 25, 30, 40, 50, 60, 75, 125].includes(P[i].m)) { exact++; ok(Math.abs(prod / 3e8 - 1) < 1e-9, `place ${i}: with a two-figure wavelength the product is 3.00 x 10^8 exactly (${prod})`); } else three++;
    // the same in words
    const mw = /^([0-9.]+) (\w+?)s?$/.exec(w.say), mf = /^([0-9.]+) (\w+)$/.exec(f.say);
    ok(mw && Math.abs(Number(mw[1]) * SAY_W[mw[2]] / P[i].meters - 1) < 1e-9, `place ${i}: "${w.say}" says the same wavelength`);
    ok(mf && Math.abs(Number(mf[1]) * SAY_F[mf[2]] / fh - 1) < 1e-9, `place ${i}: "${f.say}" says the same frequency`);
    // the band, classified again here
    ok(r.band.id === BAND_IDS[bandOf(P[i].meters)], `place ${i}: ${w.text} is in ${BAND_IDS[bandOf(P[i].meters)]}, not ${r.band.id}`);
  }
  eq([exact, three], [162, 28], 'the 161 tens and Wi-Fi are exact (3.0 / 1.2 = 2.5 ...); the 28 other colors are to two figures');
  // the fixed meanings
  const at = (m, q) => S.reading(S.indexOfPlace(S.place(m, q)));
  eq(at(30, -1).frequency.text, '100 MHz', 'an FM station: 3 m is 100 MHz'); eq(at(30, -1).wavelength.text, '3 m', '3 m is shown in meters');
  eq(at(125, -3).frequency.text, '2.4 GHz', 'Wi-Fi: 12.5 cm is 2.4 GHz');
  eq(at(125, -3).wavelength.text, '12.5 cm', '12.5 cm is shown in centimeters');
  eq(at(65, -8).wavelength.text, '650 nm', 'a red laser pointer: 650 nm'); eq(at(65, -8).color.id, 'red', '650 nm is red');
  eq(at(40, -12).wavelength.text, '40 pm', 'a dentist\'s X-ray: 40 pm'); eq(at(40, -12).band.id, 'xray', '40 pm is an X-ray'); eq(at(40, -12).frequency.text, '7.5 EHz', '40 pm is 7.5 EHz');
  eq([at(10, 2).wavelength.text, at(10, -1).wavelength.text, at(10, -4).wavelength.text, at(10, -7).wavelength.text, at(10, -10).wavelength.text, at(10, -14).wavelength.text],
    ['1 km', '1 m', '1 mm', '1 micrometer', '1 nm', '0.1 pm'], 'the unit follows the size: km, m, mm, micrometer, nm, pm');

  // the edges agree with each other: on an edge the band whose short edge it is; no gap and no overlap along a sweep
  eq([at(10, -1).band.id, at(10, -4).band.id, at(70, -8).band.id, at(40, -8).band.id, at(10, -9).band.id, at(10, -12).band.id],
    ['radio', 'microwave', 'visible', 'visible', 'ultraviolet', 'xray'], 'a wavelength on an edge belongs to the band that has it as its short edge, except 700 nm: visible owns that edge');
  eq([at(70, -8).color.id, at(75, -8).band.id, at(70, -8).wavelength.text], ['red', 'infrared', '700 nm'], '700 nm reads as red visible light (the red end of the bar is about 700 nm); 750 nm is infrared');
  let last = -1, jumps = 0, seen = new Set();
  for (let k = 0; k <= 20000; k++) {
    const lg = 4 - 18 * k / 20000, bi = S.bandIndex({ key: lg });
    if (bi < last || bi - last > 1) jumps++;
    last = bi; seen.add(bi);
    if (Math.min.apply(null, EDGES.map(e => Math.abs(lg - Math.log10(e)))) > 1e-9) ok(bi === bandOf(Math.pow(10, lg)), `sweep ${lg}: band ${bi} against ${bandOf(Math.pow(10, lg))}`);
    if (bad.length > 30) break;
  }
  eq([jumps, seen.size], [0, 7], 'a sweep from 10 km to 0.01 pm goes through the seven bands in order, none skipped, none twice');
  eq(S.BANDS.map(b => b.id), BAND_IDS, 'the seven bands in order');
  eq(S.BANDS.map(b => b.range), ['1 m and longer', '1 mm to 1 m', '700 nm to 1 mm', '400 to 700 nm', '10 to 400 nm', '10 pm to 10 nm', 'shorter than 10 pm'],
    'the ranges as the page says them: each short edge is the next one\'s long edge');
  eq(S.EDGES.map(e => e.m * Math.pow(10, e.q)).map(x => sig(x, 3)), EDGES, 'the six edges');

  // the colors of the visible band
  const vis = P.filter(p => bandOf(p.meters) === 3);
  eq(vis.length, 31, 'the visible band has 31 places: 400 to 700 nm, every 10 nm (visible owns 700 nm)');
  const order = ['red', 'orange', 'yellow', 'green', 'blue', 'violet'];
  let prev = -1;
  P.forEach((p, i) => {
    const c = S.reading(i).color;
    ok((c === null) === (bandOf(p.meters) !== 3), `place ${i}: a color only in the visible band`);
    if (c) { const k = order.indexOf(c.id); ok(k >= prev, `colors run red to violet as the wavelength shortens (place ${i})`); prev = k; }
  });
  const nmColor = nm => { const p = P.find(q => Math.abs(q.meters * 1e9 - nm) < 1e-6); return p ? S.reading(p.i).color.id : null; };
  eq([nmColor(690), nmColor(620), nmColor(610), nmColor(590), nmColor(580), nmColor(570), nmColor(560), nmColor(500), nmColor(490), nmColor(450), nmColor(440), nmColor(400)],
    ['red', 'red', 'orange', 'orange', 'yellow', 'yellow', 'green', 'green', 'blue', 'blue', 'violet', 'violet'], 'the colors by wavelength (about)');
  eq(new Set(P.map((p, i) => S.reading(i).color).filter(Boolean).map(c => c.id)).size, 6, 'all six colors can be reached');
  eq(S.COLORS.map(c => c.name), order, 'six color names in order');

  // the words
  const FORBID = [/radiation is dangerous/i, /infrared is heat/i, /from the inside/i, /sound .*on the (electromagnetic )?spectrum/i, /light needs nothing/i, /colour|metre|travelling/i, /\bUV rays are dangerous/i];
  for (let i = 0; i < P.length; i++) { const t = S.says(i); FORBID.forEach(re => ok(!re.test(t), `place ${i}: "${t}" must not match ${re}`)); ok(/^[A-Z]/.test(t) && /\.$/.test(t), `place ${i}: says() is a sentence`); }
  eq(S.BANDS.map(b => b.use), ['radio and TV broadcasts', 'Wi-Fi, phones and microwave ovens', 'cameras that see warm things', 'what our eyes see', 'UV lamps that kill germs', 'pictures of bones', 'treating some cancers'], 'one use for each band');
  S.BANDS.forEach(b => FORBID.forEach(re => ok(!re.test(b.note || '') && !re.test(b.use), `band ${b.id}: note and use must not match ${re}`)));
  [4, 5, 6].forEach(i => ok(/Ultraviolet, X-rays and gamma rays can damage living cells\./.test(S.BANDS[i].note), `band ${S.BANDS[i].id}: the cell-damage sentence names the three bands`));
  ok(!/damage/.test(S.BANDS[0].note + S.BANDS[1].note + S.BANDS[2].note + S.BANDS[3].note), 'and on none of the others');
  ok(/warm things give off infrared/i.test(S.BANDS[2].note), 'infrared: warm things give off it');
  ok(/not sound/.test(S.BANDS[0].note), 'radio waves are not sound');

  // the sheet: four waves from four bands, the marker's own among them, in an order with no pattern, at every setting
  const where = [0, 0, 0, 0];
  for (let i = 0; i < P.length; i++) {
    const rows = S.sheetRows(i), bs = rows.map(r => bandOf(r.place.meters));
    eq(rows.map(r => r.label), ['A', 'B', 'C', 'D'], `sheet ${i}: rows A to D`);
    eq(new Set(bs).size, 4, `sheet ${i}: four different bands`);
    eq(new Set(rows.map(r => r.i)).size, 4, `sheet ${i}: four different wavelengths`);
    ok(rows.some(r => r.i === i), `sheet ${i}: the marker's own wavelength is one of them`);
    where[rows.findIndex(r => r.i === i)]++;
    const d = [bs[1] - bs[0], bs[2] - bs[1], bs[3] - bs[2]], sg = d.map(x => Math.sign(x));
    ok(!(sg[0] === sg[1] && sg[1] === sg[2]), `sheet ${i}: the bands ${bs} do not rise or fall all the way`);
    ok(!(sg[0] !== sg[1] && sg[1] !== sg[2]), `sheet ${i}: the bands ${bs} do not zigzag`);
    rows.forEach(r => ok(r.band.id === BAND_IDS[bandOf(r.place.meters)] && sig(Number(r.wavelength.num) * W_UNIT[r.wavelength.unit] * Number(r.frequency.num) * F_UNIT[r.frequency.unit], 2) === 3e8, `sheet ${i}: row ${r.label} is right`));
  }
  ok(where.every(n => n >= 20), `the marker's own wave is in every row of the table, not always the same (${where})`);

  return bad;
}

const real = load();
const badReal = check(real);
let failed = badReal.length;
if (badReal.length) { console.log(badReal.slice(0, 40).map(m => '  FAIL ' + m).join('\n')); }

/* each rule against a broken copy */
const MUTANTS = {
  'the speed of light is 3 x 10^7': s => s.replace('var C = 3.00e8;', 'var C = 3.00e7;'),
  'microwave starts at 1 cm': s => s.replace("lo: place(10, -4), range: '1 mm to 1 m'", "lo: place(10, -3), range: '1 mm to 1 m'"),
  'the visible edge is 750 nm': s => s.replace("lo: place(70, -8), range: '700 nm to 1 mm'", "lo: place(75, -8), range: '700 nm to 1 mm'"),
  'a frequency of one figure': s => s.replace('toExponential(1)', 'toExponential(0)'),
  'frequency in the wrong unit step': s => s.replace("{ u: 9, sym: 'GHz', say: 'gigahertz' }", "{ u: 8, sym: 'GHz', say: 'gigahertz' }"),
  'a band holds its long edge, not its short': s => s.replace('p.key >= BANDS[i].loKey - 1e-12 &&', 'p.key > BANDS[i].loKey + 1e-12 &&'),
  'infrared owns the 700 nm edge again': s => s.replace('BANDS[2].visibleOwnsEdge = true;', ''),
  'micrometers plural for one': s => s.replace("var sym = u.sym === 'micrometers' && one ? 'micrometer' : u.sym;", "var sym = u.sym;"),
  'the colors are out of order': s => s.replace("{ id: 'orange', name: 'orange', from: 620, to: 590, fill: '#f08a1a' },\n    { id: 'yellow', name: 'yellow', from: 590, to: 570, fill: '#f2d21a' },", "{ id: 'yellow', name: 'yellow', from: 620, to: 590, fill: '#f2d21a' },\n    { id: 'orange', name: 'orange', from: 590, to: 570, fill: '#f08a1a' },"),
  'the sheet may zigzag': s => s.replace('return !mono && !zig;', 'return !mono;'),
  'the sheet may rise all the way': s => s.replace('return !mono && !zig;', 'return !zig;'),
  'the sheet leaves out the marker': s => s.replace('var bandsPicked = [mine.band.i].concat(others.slice(0, 3));', 'var bandsPicked = others.slice(0, 4);'),
  'the cell-damage sentence names only X-rays': s => s.replace("note: 'Ultraviolet, X-rays and gamma rays can damage living cells.' },\n    { id: 'xray'", "note: 'Ultraviolet is a kind of light.' },\n    { id: 'xray'"),
  'infrared is heat': s => s.replace("note: 'Warm things give off infrared.'", "note: 'Infrared is heat.'"),
  'a place is missing': s => s.replace('add(125, -3);', ''),
  'the places are not in order': s => s.replace('places.sort(function (a, b) { return key(b) - key(a); });', 'places.sort(function (a, b) { return key(a) - key(b); });')
};
for (const [name, mut] of Object.entries(MUTANTS)) {
  let bad;
  try { bad = check(load(mut)); } catch (e) { bad = ['threw ' + e.message]; }
  if (!bad.length) { failed++; console.log('  FAIL the broken copy "' + name + '" was not caught'); }
}
console.log(failed ? `we-spectrum.test.mjs: ${failed} failed` : `we-spectrum.test.mjs: all passed (${Object.keys(MUTANTS).length} broken copies caught)`);
process.exit(failed ? 1 : 0);
