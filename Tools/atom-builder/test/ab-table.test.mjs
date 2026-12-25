// ab-table.test.mjs — PeriodicTable (Tools/atom-builder/ab-table.js), 143 Atom Builder's Table and Valence views
// (wishlist WS15, AI-493). The spec's "Done when" for the data: 118 rows, unique symbols, positions, rows 1 to 36
// against ab-data.js, trend values finite or null. Then what the pages rely on: the layout against an independently typed
// copy, the family counts, which values are null and why, the masses (brackets exactly where CIAAW gives no standard
// weight), one rounding rule per trend, the key's steps (every one used), the palette (light to dark in greyscale, text
// at 4.5:1 on every shade, every family fill and every cell under every trend), the Lewis dots (one on each side before
// any pairs; helium a pair; the count equals the outer shell in ab-data.js for Z 1 to 20), and every number the trend
// sentences quote against the data. Each rule is run against a deliberately broken copy of the file, which must fail.
//   node Tools/atom-builder/test/ab-table.test.mjs   (npm run test:atom-table)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const TABLE_SRC = fs.readFileSync(path.join(site, 'Tools/atom-builder/ab-table.js'), 'utf8');
const DATA_SRC = fs.readFileSync(path.join(site, 'Tools/atom-builder/ab-data.js'), 'utf8');

function load(src) {
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.PeriodicTable;
}
function loadData() {
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(DATA_SRC, ctx);
  return ctx.AtomData;
}

/* the table's layout, typed again by hand: 18 columns, rows 1 to 7 the periods, rows 8 and 9 the two rows below;
   . is a gap, * and ** the markers */
const LAYOUT = `
H  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  He
Li Be .  .  .  .  .  .  .  .  .  .  B  C  N  O  F  Ne
Na Mg .  .  .  .  .  .  .  .  .  .  Al Si P  S  Cl Ar
K  Ca Sc Ti V  Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr
Rb Sr Y  Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I  Xe
Cs Ba *  Hf Ta W  Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn
Fr Ra ** Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og
.  .  La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu .
.  .  Ac Th Pa U  Np Pu Am Cm Bk Cf Es Fm Md No Lr .`
  .trim().split('\n').map(r => r.trim().split(/\s+/));

/* the families, typed again by atomic number */
const FAMILY_Z = {
  alkali: [3, 11, 19, 37, 55, 87],
  'alkaline-earth': [4, 12, 20, 38, 56, 88],
  transition: [].concat(range(21, 30), range(39, 48), range(72, 80), range(104, 108)),
  'post-transition': [13, 31, 49, 50, 81, 82, 83, 84],
  lanthanide: range(57, 71),
  actinide: range(89, 103),
  metalloid: [5, 14, 32, 33, 51, 52],
  nonmetal: [1, 6, 7, 8, 15, 16, 34],
  halogen: [9, 17, 35, 53, 85],
  noble: [2, 10, 18, 36, 54, 86],
  unknown: range(109, 118)
};
function range(a, b) { const o = []; for (let i = a; i <= b; i++) o.push(i); return o; }

/* the masses with no standard weight (CIAAW's abridged table gives a dash): Tc, Pm, Po to Ac, Np to Og */
const BRACKET_Z = [43, 61].concat(range(84, 89), range(93, 118));
/* electronegativity: no value (two sources must agree; see the file's header) */
const EN_NULL = [2, 10, 18, 61, 63, 65, 70, 86, 87].concat(range(103, 118));

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

function check(P, D, tag) {
  const E = P.ELEMENTS;
  const t = s => (tag ? tag + ': ' : '') + s;

  /* 118 rows, in order, unique symbols and names */
  ok(E.length === 118, t('118 rows'));
  ok(E.every((e, i) => e.z === i + 1), t('z runs 1 to 118 in order'));
  ok(new Set(E.map(e => e.symbol)).size === 118, t('118 unique symbols'));
  ok(new Set(E.map(e => e.name)).size === 118, t('118 unique names'));
  ok(E.every(e => /^[A-Z][a-z]?$/.test(e.symbol)), t('symbols are one capital and at most one lower-case letter'));
  ok(E[117].symbol === 'Og' && E[117].name === 'Oganesson' && E[25].symbol === 'Fe' && E[25].name === 'Iron', t('Og is 118, Fe is 26'));
  ok(E.every((e, i) => P.byZ(i + 1) === e && P.bySymbol(e.symbol) === e), t('byZ and bySymbol find each element'));
  ok(P.byZ(0) === null && P.byZ(119) === null && P.bySymbol('Xx') === null, t('no element 0, 119 or Xx'));

  /* positions: against the typed layout, one element in each place */
  const placed = new Set();
  let bad = [];
  LAYOUT.forEach((r, ri) => r.forEach((s, ci) => {
    const e = P.at(ri + 1, ci + 1);
    if (s === '.' || s === '*' || s === '**') { if (e) bad.push(`${s} at ${ri + 1},${ci + 1} holds ${e.symbol}`); return; }
    if (!e || e.symbol !== s) bad.push(`${s} not at ${ri + 1},${ci + 1}`);
    else placed.add(e.symbol);
  }));
  eq(bad, [], t('every element where the typed layout puts it, gaps and markers empty'));
  ok(placed.size === 118, t('the layout holds all 118'));
  ok(E.every(e => e.row >= 1 && e.row <= 9 && e.col >= 1 && e.col <= 18), t('row 1 to 9, col 1 to 18'));
  ok(new Set(E.map(e => e.row + ',' + e.col)).size === 118, t('no two elements share a cell'));
  ok(E.filter(e => e.row <= 7).every(e => e.period === e.row && e.group === e.col), t('a main-table element: period is the row, group the column'));
  ok(E.filter(e => e.row >= 8).every(e => e.group === null && (e.row === 8 ? e.period === 6 : e.period === 7)), t('the two rows below: group null, period 6 and 7'));
  ok(P.MARKERS.length === 2 && P.MARKERS[0].row === 6 && P.MARKERS[0].col === 3 && P.MARKERS[1].row === 7 && P.MARKERS[1].col === 3, t('two markers, in group 3 of periods 6 and 7'));
  ok(P.MARKERS[0].text === '57–71' && P.MARKERS[1].text === '89–103', t('the markers name 57-71 and 89-103'));
  ok(P.at(8, 3).symbol === 'La' && P.at(8, 17).symbol === 'Lu' && P.at(9, 3).symbol === 'Ac' && P.at(9, 17).symbol === 'Lr', t('the f rows are La-Lu and Ac-Lr, 15 each'));

  /* rows 1 to 36 agree with ab-data.js */
  const bad36 = [];
  D.ELEMENTS.forEach(a => {
    const e = P.byZ(a.z);
    if (e.symbol !== a.symbol || e.name !== a.name) bad36.push(a.z + ' name');
    if (e.massText !== a.massText || e.mass !== a.mass) bad36.push(a.z + ' mass ' + e.massText + ' vs ' + a.massText);
    if (e.period !== a.period || e.group !== a.group) bad36.push(a.z + ' place');
    if (e.family !== a.family) bad36.push(a.z + ' family ' + e.family + ' vs ' + a.family);
    if (P.family(e.family).name !== D.family(a.family).name || P.family(e.family).one !== D.family(a.family).one) bad36.push(a.z + ' family words');
  });
  eq(bad36, [], t('Z 1 to 36 agree with ab-data.js: symbol, name, mass text, period, group, family and its words'));

  /* families */
  eq(P.FAMILIES.map(f => f.id), ['alkali', 'alkaline-earth', 'transition', 'post-transition', 'lanthanide', 'actinide', 'metalloid', 'nonmetal', 'halogen', 'noble', 'unknown'], t('eleven families, in order'));
  Object.keys(FAMILY_Z).forEach(f => eq(E.filter(e => e.family === f).map(e => e.z), FAMILY_Z[f], t('family ' + f + ' is the typed list')));
  ok(P.FAMILIES.every(f => f.metallic === null || ['metal', 'metalloid', 'nonmetal'].includes(f.metallic)), t('each family has a class or null'));
  ok(E.every(e => e.metallic === P.family(e.family).metallic), t('an element is in its family\'s class'));
  eq(['metal', 'metalloid', 'nonmetal', null].map(m => E.filter(e => e.metallic === m).length), [84, 6, 18, 10], t('84 metals, 6 metalloids, 18 nonmetals, 10 not known'));
  ok(P.byZ(1).family === 'nonmetal' && P.byZ(30).family === 'transition' && P.byZ(48).family === 'transition' && P.byZ(80).family === 'transition', t('hydrogen a nonmetal; group 12 transition'));
  ok(P.byZ(84).family === 'post-transition' && P.byZ(85).family === 'halogen' && P.byZ(2).family === 'noble', t('Po post-transition, At a halogen, He a noble gas'));
  ok(P.byZ(109).metallic === null && P.byZ(118).metallic === null && P.byZ(108).metallic === 'metal', t('109 to 118: no class; 108 a metal'));

  /* masses: the number as text, brackets exactly where there is no standard weight, never a weight to compute with */
  ok(E.every(e => typeof e.massText === 'string' && Number.isFinite(e.mass) && e.mass > 0), t('every mass is a text and a finite number'));
  eq(E.filter(e => e.massKind === 'longest-lived').map(e => e.z), BRACKET_Z, t('brackets exactly for the typed list'));
  ok(E.every(e => (e.massKind === 'longest-lived') === /^\[\d+\]$/.test(e.massText)), t('a bracketed text is [mass number]; a standard one is a plain number'));
  ok(E.filter(e => e.massKind === 'standard').every(e => /^\d+(\.\d+)?$/.test(e.massText) && parseFloat(e.massText) === e.mass), t('a standard mass text parses to its number'));
  ok(E.filter(e => e.massKind === 'longest-lived').every(e => Number.isInteger(e.mass) && e.mass >= 2 * e.z - 10 && e.mass <= 3 * e.z), t('a bracketed number is a whole mass number near 2 to 3 times Z'));
  ok(E.filter(e => e.massKind === 'standard').every((e, i, a) => e.z > 1 || e.mass > 0), t('hydrogen has a standard weight'));
  ok(E.filter(e => e.massKind === 'standard' && e.z > 3).every(e => e.mass > e.z * 1.5 - 0.5 && e.mass < e.z * 3 + 3), t('a standard mass is about 2 to 2.6 times Z'));
  ok(P.massShort(P.byZ(26)) === '55.8' && P.massShort(P.byZ(43)) === '[97]' && P.massShort(P.byZ(2)) === '4.0', t('massShort: one decimal, brackets as they are'));
  ok(/longest-lived/.test(P.massWords(P.byZ(43))) && P.massWords(P.byZ(26)) === '55.845 u', t('massWords says what the bracketed number is'));

  /* trend values: finite or null, one rounding rule each */
  ok(E.every(e => [e.radius_pm, e.en_pauling, e.ie1_kJmol].every(v => v === null || (typeof v === 'number' && Number.isFinite(v) && v > 0))), t('every trend value is finite and positive, or null (never 0)'));
  eq(E.filter(e => e.radius_pm === null).map(e => e.z), range(97, 118), t('radius: no value from 97 on'));
  eq(E.filter(e => e.ie1_kJmol === null).map(e => e.z), range(104, 118), t('first ionization energy: no value from 104 on'));
  eq(E.filter(e => e.en_pauling === null).map(e => e.z), EN_NULL, t('electronegativity: no value for the typed list'));
  ok(E.every(e => e.radius_pm === null || Number.isInteger(e.radius_pm)), t('radius: whole pm'));
  ok(E.every(e => e.ie1_kJmol === null || Number.isInteger(e.ie1_kJmol)), t('ionization energy: whole kJ/mol'));
  ok(E.every(e => e.en_pauling === null || Math.abs(e.en_pauling * 100 - Math.round(e.en_pauling * 100)) < 1e-9), t('electronegativity: at most two decimals'));
  ok(P.formatValue('en', 1.9) === '1.90' && P.formatValue('en', 2.2) === '2.20' && P.formatValue('en', 1.83) === '1.83' && P.formatValue('radius', 76) === '76' && P.formatValue('ie', 1312) === '1312', t('format: electronegativity always two decimals, whole pm, whole kJ/mol'));
  ok(P.formatValue('en', null) === 'no value' && P.formatWithUnit('radius', null) === 'no value' && P.formatWithUnit('ie', 762) === '762 kJ/mol' && P.formatWithUnit('radius', 132) === '132 pm' && P.formatWithUnit('en', 1.83) === '1.83', t('format with unit; "no value" for null'));
  /* a few values read against the sources by hand: the full comparison is the script named in HISTORY */
  const fe = P.bySymbol('Fe'), cs = P.bySymbol('Cs'), f = P.bySymbol('F'), he = P.bySymbol('He');
  ok(fe.radius_pm === 132 && fe.en_pauling === 1.83 && fe.ie1_kJmol === 762, t('Fe 132 pm, 1.83, 762 kJ/mol'));
  ok(cs.radius_pm === 244 && cs.en_pauling === 0.79 && cs.ie1_kJmol === 376, t('Cs 244 pm, 0.79, 376 kJ/mol'));
  ok(f.en_pauling === 3.98 && he.ie1_kJmol === 2372 && P.bySymbol('C').radius_pm === 76 && P.bySymbol('B').radius_pm === 84, t('F 3.98, He 2372, C (sp3) 76, B 84'));
  ok(E.filter(e => e.ie1Estimate).map(e => e.z).join() === '59,91,100,101', t('four ionization energies are NIST estimates'));

  /* the trends and their keys */
  eq(P.TRENDS.map(x => x.id), ['family', 'radius', 'en', 'ie', 'metallic'], t('trends: family, radius, en, ie, metallic'));
  ['radius', 'en', 'ie'].forEach(id => {
    const tr = P.trend(id);
    ok(tr.edges.length === 6 && tr.labels.length === 7 && tr.edges.every((x, i, a) => i === 0 || x > a[i - 1]), t(id + ': six edges rising, seven steps'));
    const used = new Array(7).fill(0);
    E.forEach(e => { const b = P.binOf(id, P.valueOf(e, id)); if (b >= 0) used[b]++; });
    ok(used.every(n => n > 0), t(id + ': every step of the key holds an element ' + used.join(',')));
    ok(E.every(e => (P.valueOf(e, id) === null) === (P.binOf(id, P.valueOf(e, id)) === -1)), t(id + ': no value is no step, a value is a step'));
    ok(P.binOf(id, tr.edges[0]) === 1 && P.binOf(id, tr.edges[0] - 0.001) === 0 && P.binOf(id, tr.edges[5]) === 6 && P.binOf(id, tr.edges[5] - 0.001) === 5, t(id + ': a value on an edge goes up a step'));
    ok(tr.labels.every(l => /\d/.test(l)) && tr.labels[0].indexOf('under') === 0 && /and up$/.test(tr.labels[6]), t(id + ': labels are numbers'));
  });
  eq(P.trend('radius').labels, ['under 100', '100 to 124', '125 to 139', '140 to 159', '160 to 189', '190 to 219', '220 and up'], t('radius labels'));
  eq(P.trend('en').labels, ['under 1.00', '1.00 to 1.29', '1.30 to 1.59', '1.60 to 1.99', '2.00 to 2.49', '2.50 to 2.99', '3.00 and up'], t('electronegativity labels'));
  eq(P.trend('ie').labels, ['under 500', '500 to 599', '600 to 699', '700 to 799', '800 to 999', '1000 to 1399', '1400 and up'], t('ionization energy labels'));
  ok(P.binOf('metallic', 'metal') === 0 && P.binOf('metallic', 'metalloid') === 1 && P.binOf('metallic', 'nonmetal') === 2 && P.binOf('metallic', null) === -1, t('metallic bins'));
  ok(P.valueOf(P.byZ(1), 'family') === null && P.valueOf(P.byZ(109), 'metallic') === null, t('family has no value; 109 has no class'));

  /* the words said of one element, once */
  eq(P.spoken(fe, 'en'), 'Iron, 26, transition metal, electronegativity 1.83', t('spoken, electronegativity'));
  eq(P.spoken(fe, 'family'), 'Iron, 26, transition metal', t('spoken, family'));
  eq(P.spoken(he, 'en'), 'Helium, 2, noble gas, electronegativity no value', t('spoken, a null'));
  eq(P.spoken(P.byZ(118), 'metallic'), 'Oganesson, 118, family not known, no class known', t('spoken, class not known'));
  eq(P.spoken(fe, 'ie'), 'Iron, 26, transition metal, first ionization energy 762 kJ/mol', t('spoken, ionization energy'));

  /* the palette: light to dark, also in greyscale; text at 4.5:1 or better on every shade */
  const lum = P.RAMP.map(c => P.luminance(c));
  ok(P.RAMP.length === 7 && lum.every((l, i) => i === 0 || lum[i - 1] - l >= 0.07), t('the ramp: seven shades, each at least 0.07 darker in luminance (greyscale) than the last'));
  ok(P.RAMP.every((c, i) => P.contrast(P.textOn(c), c) >= 4.5), t('text is 4.5:1 or better on every ramp shade'));
  ok(P.RAMP.every((c, i) => i === 0 || P.luminance(c) < P.luminance(P.RAMP[i - 1])), t('strictly darker'));
  ok(P.FAMILIES.every(fm => P.contrast(P.INK, fm.fill) >= 4.5), t('ink is 4.5:1 or better on every family fill'));
  ok(Object.keys(P.CATEGORY_FILLS).every(k => P.contrast(P.INK, P.CATEGORY_FILLS[k]) >= 4.5) && P.contrast(P.INK, P.NO_VALUE_FILL) >= 4.5, t('ink on the class fills and on "no value"'));
  const fills = new Set(P.FAMILIES.map(fm => fm.fill));
  ok(fills.size === 11, t('eleven different family fills'));
  let worst = 99, cells = 0;
  P.TRENDS.forEach(tr => E.forEach(e => { const c = P.fillFor(e, tr.id); worst = Math.min(worst, P.contrast(P.textOn(c), c)); cells++; }));
  ok(worst >= 4.5 && cells === 590, t('every cell under every trend: text contrast at least 4.5 (worst ' + worst.toFixed(2) + ')'));
  ok(P.fillFor(P.byZ(109), 'en') === P.NO_VALUE_FILL && P.fillFor(he, 'en') === P.NO_VALUE_FILL && P.fillFor(f, 'en') !== P.NO_VALUE_FILL, t('no value gets its own fill'));
  ok(P.fillFor(fe, 'family') === P.family('transition').fill && P.fillFor(cs, 'radius') === P.RAMP[6] && P.fillFor(P.bySymbol('H'), 'radius') === P.RAMP[0], t('fills: family, darkest for the biggest, lightest for the smallest'));

  /* Lewis dots */
  eq(range(1, 20).map(z => P.valenceOf(z)), [1, 2, 1, 2, 3, 4, 5, 6, 7, 8, 1, 2, 3, 4, 5, 6, 7, 8, 1, 2], t('valence electrons, Z 1 to 20, typed'));
  if (D) eq(range(1, 20).map(z => P.valenceOf(z)), range(1, 20).map(z => { const s = D.byZ(z).shells; return s[s.length - 1]; }), t('the count equals the outer shell in ab-data.js, Z 1 to 20'));
  ok(P.valenceOf(26) === null && P.valenceOf(30) === null && P.valenceOf(0) === null, t('a transition metal has no dot count'));
  eq(P.dotsFor(1), [1, 0, 0, 0], t('1 dot: top'));
  eq(P.dotsFor(3), [1, 1, 1, 0], t('3 dots: top, right, bottom'));
  eq(P.dotsFor(4), [1, 1, 1, 1], t('4 dots: one on each side'));
  eq(P.dotsFor(5), [2, 1, 1, 1], t('5 dots: the fifth pairs the top'));
  eq(P.dotsFor(6), [2, 2, 1, 1], t('6 dots'));
  eq(P.dotsFor(7), [2, 2, 2, 1], t('7 dots'));
  eq(P.dotsFor(8), [2, 2, 2, 2], t('8 dots: four pairs'));
  eq(P.dotsFor(2, 2), [2, 0, 0, 0], t('helium: one pair'));
  ok(range(0, 8).every(n => P.dotsFor(n).reduce((a, b) => a + b, 0) === n), t('the dots add up'));
  ok(range(0, 8).every(n => { const d = P.dotsFor(n); return n > 4 ? d.every(x => x >= 1) : d.every(x => x <= 1); }), t('every side has one before any side has two'));
  ok(range(0, 8).every(n => P.dotsFor(n).every(x => x <= 2)), t('no side has more than two'));
  ok(range(1, 20).every(z => P.dotsFor(P.valenceOf(z), z).reduce((a, b) => a + b, 0) === P.valenceOf(z)), t('each of Z 1 to 20 draws its valence count'));

  /* trend words: every number the sentences quote is in the data, and what they call higher or lower is */
  const S = P.SENTENCES;
  eq(Object.keys(S), ['family', 'radius', 'en', 'ie', 'metallic'], t('a sentence for each trend'));
  const v = (s, k) => P.bySymbol(s)[k];
  ok(v('Hf', 'radius_pm') === 175 && v('Zr', 'radius_pm') === 175 && /175 pm/.test(S.radius), t('radius sentence: hafnium is no bigger than zirconium, 175 and 175'));
  ok(v('Au', 'radius_pm') === 136 && v('Ag', 'radius_pm') === 145 && /gold \(136 pm\)/.test(S.radius) && /silver \(145 pm\)/.test(S.radius), t('radius sentence: gold 136 is smaller than silver 145'));
  ok(/berkelium \(97\)/.test(S.radius) && P.byZ(96).radius_pm !== null && P.byZ(97).radius_pm === null && P.byZ(97).name === 'Berkelium', t('radius sentence: no value from berkelium (97) on'));
  const enVals = E.filter(e => e.en_pauling !== null);
  ok(enVals.every(e => e.en_pauling <= f.en_pauling) && f.en_pauling === 3.98 && /3\.98/.test(S.en), t('en sentence: fluorine is highest, 3.98'));
  ok(enVals.every(e => e.en_pauling >= cs.en_pauling) && cs.en_pauling === 0.79 && /0\.79/.test(S.en), t('en sentence: cesium is lowest, 0.79'));
  ok(v('Ga', 'en_pauling') === 1.81 && v('Al', 'en_pauling') === 1.61 && v('Zn', 'en_pauling') === 1.65 && v('Cu', 'en_pauling') === 1.9 && /1\.81/.test(S.en) && /1\.61/.test(S.en) && /1\.65/.test(S.en) && /1\.90/.test(S.en), t('en sentence: gallium over aluminum, zinc under copper'));
  ok(/no value/.test(S.en) && /of those shown/.test(S.en) && ['He', 'Ne', 'Ar'].every(s => v(s, 'en_pauling') === null), t('en sentence: says some have no value, and cesium is lowest of those shown'));
  ok(v('B', 'ie1_kJmol') === 801 && v('Be', 'ie1_kJmol') === 900 && v('O', 'ie1_kJmol') === 1314 && v('N', 'ie1_kJmol') === 1402 && v('Al', 'ie1_kJmol') === 578 && v('Mg', 'ie1_kJmol') === 738 && v('S', 'ie1_kJmol') === 1000 && v('P', 'ie1_kJmol') === 1012, t('ie sentence: the four dips, with their numbers'));
  ok(['801', '900', '1314', '1402', '393', '376'].every(n => S.ie.indexOf('(' + n + ')') >= 0) && /period 3 dips the same way/.test(S.ie), t('ie sentence quotes those numbers and says period 3 dips the same way'));
  const ieVals = E.filter(e => e.ie1_kJmol !== null);
  ok(ieVals.every(e => e.ie1_kJmol <= he.ie1_kJmol) && ieVals.every(e => e.ie1_kJmol >= cs.ie1_kJmol), t('ie sentence: helium highest, cesium lowest'));
  /* "in general": across periods 2 and 3 (groups 1, 2, 13 to 18) first ionization energy rises in most steps, and the steps where it does not are those four */
  const falls = [];
  [2, 3].forEach(r => E.filter(e => e.row === r).sort((a, b) => a.col - b.col).forEach((e, i, a) => { if (i && e.ie1_kJmol < a[i - 1].ie1_kJmol) falls.push(a[i - 1].symbol + '>' + e.symbol); }));
  eq(falls, ['Be>B', 'N>O', 'Mg>Al', 'P>S'], t('ie: across periods 2 and 3 it falls only at Be>B, N>O, Mg>Al, P>S'));
  /* down a group it falls through period 6, and period 7's first two come out a little higher than the ones above them */
  const down = (g, last) => E.filter(e => e.group === g && e.ie1_kJmol !== null && e.row <= last).sort((a, b) => a.row - b.row).map(e => e.ie1_kJmol);
  ok([1, 2].every(g => down(g, 6).every((x, i, a) => i === 0 || x < a[i - 1])) && [17, 18].every(g => down(g, 7).every((x, i, a) => i === 0 || x < a[i - 1])), t('ie: falls down groups 1 and 2 to period 6, and groups 17 and 18 all the way'));
  ok(v('Fr', 'ie1_kJmol') === 393 && v('Ra', 'ie1_kJmol') === 509 && v('Cs', 'ie1_kJmol') === 376 && v('Ba', 'ie1_kJmol') === 503 && v('Fr', 'ie1_kJmol') > v('Cs', 'ie1_kJmol') && v('Ra', 'ie1_kJmol') > v('Ba', 'ie1_kJmol') && ['393', '376'].every(n => S.ie.indexOf('(' + n + ')') >= 0), t('ie sentence: francium above cesium'));
  ok([1, 2].every(g => E.filter(e => e.group === g && e.row <= 7 && e.row > 1 && e.radius_pm !== null).sort((a, b) => a.row - b.row).every((e, i, a) => i === 0 || e.radius_pm > a[i - 1].radius_pm)), t('radius: grows down groups 1 and 2'));
  ok(/Hydrogen is a nonmetal/.test(S.metallic) && /109 to 118/.test(S.metallic) && /109 to 118/.test(S.family), t('class and family sentences name hydrogen and 109 to 118'));
  ok(Object.keys(S).every(k => !/\b(always|never|all|every)\b/i.test(S[k])), t('no sentence says always, never, all or every'));
  ok(Object.keys(S).every(k => S[k].length <= 300), t('each full sentence is at most 300 characters'));
  ok(['radius', 'en', 'ie'].every(k => /^In general/.test(S[k]) && /main group/.test(S[k])), t('each numeric trend begins "In general" and says "main group"'));
  /* the one sentence and one exception that fit the fullscreen table at 24 px */
  const SH = P.SHORT;
  eq(Object.keys(SH), Object.keys(S), t('a short sentence for each trend'));
  ok(Object.keys(SH).every(k => SH[k].length <= 135), t('each short sentence is at most 135 characters (two lines at 24 px, 1024 wide)'));
  ok(['radius', 'en', 'ie'].every(k => /^In general/.test(SH[k]) && /main group/.test(SH[k]) && /exception:/.test(SH[k])), t('short numeric sentences: In general, main group, one exception'));
  ok(v('Ar', 'radius_pm') === 106 && v('Cl', 'radius_pm') === 102 && /argon \(106 pm\) is larger than chlorine \(102 pm\)/.test(SH.radius) && /argon \(106 pm\) is larger than chlorine \(102 pm\)/.test(S.radius), t('radius: argon 106 larger than chlorine 102, an exception to the rule as it is said'));
  ok(!/ (is )?(above|below) /.test(SH.radius + SH.en + SH.ie + S.radius + S.en + S.ie), t('no "above" or "below" for a value: on a table they are places'));
  ok(v('Ga', 'en_pauling') === 1.81 && v('Al', 'en_pauling') === 1.61 && /gallium \(1\.81\) is higher than aluminum \(1\.61\)/.test(SH.en), t('short en: gallium 1.81 above aluminum 1.61'));
  ok(v('B', 'ie1_kJmol') === 801 && v('Be', 'ie1_kJmol') === 900 && /boron \(801\) is lower than beryllium \(900\)/.test(SH.ie), t('short ie: boron 801 below beryllium 900'));
  ok(/^Metals fill the left/.test(SH.metallic) && /^Color and pattern/.test(SH.family), t('short class and family sentences'));
  ok(Object.keys(S).every(k => !/colour/i.test(S[k] + SH[k])), t('American spelling in every sentence'));
}

const P = load(TABLE_SRC);
const D = loadData();
check(P, D);

/* each rule against a deliberately broken copy of the file: the check above must fail it */
function mutant(name, from, to) {
  if (TABLE_SRC.indexOf(from) < 0) { failed++; console.log('  FAIL mutant text not found: ' + name); return; }
  const before = failed, beforePassed = passed;
  const P2 = load(TABLE_SRC.replace(from, to));
  const savedLog = console.log; console.log = () => {};
  let threw = false;
  try { check(P2, D, name); } catch (e) { threw = true; }
  console.log = savedLog;
  const tripped = failed > before || threw;
  failed = before; passed = beforePassed;
  ok(tripped, 'the check catches a broken copy: ' + name);
}
mutant('Fe radius off by one', "'transition',      4, 8,    132,  1.83, 762]", "'transition',      4, 8,    133,  1.83, 762]");
mutant('Zn a post-transition metal', "'Zinc',           '65.38',   'transition'", "'Zinc',           '65.38',   'post-transition'");
mutant('Hg moved to period 7', "'200.59',  'transition',      6, 12,", "'200.59',  'transition',      7, 12,");
mutant('a noble-gas electronegativity of 0', "'noble',           1, 18,   28,   null,", "'noble',           1, 18,   28,   0,");
mutant('Tc loses its bracket', "'[97]'", "'98.0'");
mutant('boron ionization energy above beryllium', "2.04, 801]", "2.04, 901]");
mutant('the dots pair before they spread', "for (var i = 0; i < n; i++) sides[i % 4]++;", "for (var i = 0; i < n; i++) sides[Math.floor(i / 2) % 4]++;");
mutant('a pale ramp shade replaced by a dark mid one', "'#c7e9b4'", "'#1b6e8c'");
mutant('helium not a pair', "if (z === 2) { sides[0] = n; return sides; }", "");
mutant('a lanthanide moved one column', "var col = lan ? 3 + (z - 57)", "var col = lan ? 4 + (z - 57)");
mutant('a family renamed', "name: 'Halogens'", "name: 'Halogen group'");
mutant('cesium radius from another set', "'Cesium',         '132.91',  'alkali',          6, 1,    244", "'Cesium',         '132.91',  'alkali',          6, 1,    265");


/* ── the values: a second, independently built copy of all 118 rows (fixtures/periodic-118.json, built by script from the
   fetched source tables), every field of every row compared; then 60 random single changes to ab-table.js, every one red ── */
const FIXTURE = JSON.parse(fs.readFileSync(path.join(site, 'Tools/atom-builder/test/fixtures/periodic-118.json'), 'utf8'));
function mismatches(P) {
  const bad = [];
  const E = P.ELEMENTS;
  if (E.length !== 118) bad.push('length ' + E.length);
  FIXTURE.rows.forEach(f => {
    const e = E[f.z - 1];
    if (!e) { bad.push('missing ' + f.z); return; }
    const one = (k, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) bad.push(`${f.z} ${k}: ${JSON.stringify(a)} vs fixture ${JSON.stringify(b)}`); };
    one('z', e.z, f.z); one('symbol', e.symbol, f.symbol); one('name', e.name, f.name);
    if (f.mass[0] === '[') one('mass', e.massText, f.mass);
    else { one('mass number', e.mass, parseFloat(f.mass)); one('mass kind', e.massKind, 'standard'); if (f.z > 36) one('mass text', e.massText, f.mass); }
    one('family', e.family, f.family); one('metallic', e.metallic, f.metallic);
    one('row', e.row, f.row); one('col', e.col, f.col); one('period', e.period, f.period); one('group', e.group, f.group);
    one('radius', e.radius_pm, f.radius_pm); one('en', e.en_pauling, f.en_pauling); one('ie1', e.ie1_kJmol, f.ie1_kJmol); one('ie1Estimate', e.ie1Estimate, f.ie1Estimate);
  });
  return bad;
}
eq(mismatches(P), [], 'every field of all 118 rows equals the independently built copy');
{
  /* the module's own row lines, mutated one field at a time (a fixed seed, so the same 60 every run) */
  const lines = TABLE_SRC.split('\n');
  const rowIdx = lines.map((l, i) => /^ {4}\[\d+,\s+'/.test(l) ? i : -1).filter(i => i >= 0);
  let seed = 493;
  const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const split = body => body.split(/,\s*(?=(?:[^']*'[^']*')*[^']*$)/);
  const FAMS = ['alkali', 'alkaline-earth', 'transition', 'post-transition', 'lanthanide', 'actinide', 'metalloid', 'nonmetal', 'halogen', 'noble', 'unknown'];
  let red = 0, total = 0; const green = [];
  for (let n = 0; n < 60; n++) {
    const li = rowIdx[rnd(rowIdx.length)];
    const m = /^( {4}\[)(.*)(\],?)$/.exec(lines[li]);
    const toks = split(m[2]).map(x => x.trim());
    const fields = ['symbol', 'name', 'mass', 'family', 'period', 'group', 'radius', 'en', 'ie'];
    const idx = { symbol: 1, name: 2, mass: 3, family: 4, period: 5, group: 6, radius: 7, en: 8, ie: 9 };
    let f = fields[rnd(fields.length)], i = idx[f], old = toks[i];
    if (f === 'group' && old === 'null') f = 'period', i = 5, old = toks[5];
    let nw;
    if (f === 'symbol' || f === 'name') nw = old.replace(/'([^']*)'/, (a, w) => "'" + w.slice(0, -1) + (w.slice(-1) === 'z' ? 'y' : String.fromCharCode(w.charCodeAt(w.length - 1) + 1)) + "'");
    else if (f === 'mass') nw = old.replace(/\d(?=[^\d]*$)/, d => String((+d + 1) % 10)).replace(/\[(\d+)\]/, (a, d) => '[' + (+d + 1) + ']');
    else if (f === 'family') nw = "'" + FAMS[(FAMS.indexOf(old.replace(/'/g, '')) + 1 + rnd(10)) % 11] + "'";
    else if (old === 'null') nw = '5';
    else if (f === 'period') nw = String(+old === 7 ? 6 : +old + 1);
    else if (f === 'group') nw = String(+old === 18 ? 17 : +old + 1);
    else if (f === 'en') nw = rnd(3) === 0 ? 'null' : String(Math.round((+old + 0.01) * 100) / 100);
    else nw = rnd(4) === 0 ? 'null' : String(+old + 1);
    if (nw === old) nw = old + '1';
    toks[i] = nw;
    const copy = lines.slice(); copy[li] = m[1] + toks.join(', ') + m[3];
    let bad;
    try { bad = mismatches(load(copy.join('\n'))); } catch (e) { bad = ['threw']; }
    total++;
    if (bad.length) red++; else green.push(`row ${li} ${f}: ${old} -> ${nw}`);
  }
  eq(green, [], `60 random single changes to ab-table.js: all red (${red} of ${total})`);
}

console.log(`\nab-table.test: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
