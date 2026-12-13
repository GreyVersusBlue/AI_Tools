// ab-model.test.mjs — AtomData and AtomModel (Tools/atom-builder/ab-data.js, ab-model.js), 143 Atom Builder (S13, AI-237).
// The spec's "Done when" for the data and the model: 36 elements; the shells of every neutral element add up to Z;
// |commonN + z - mass| is under 1.5 for all 36 (the largest are Zn 1.38 and Ge 1.37); identify({6,6,6}) is carbon-12,
// neutral; {6,8,6} carbon-14, not the common isotope; {7,7,10} charge -3 with shells [2,8]; Na+ [2,8], Cl- [2,8,8],
// Fe2+ [2,8,14]; {0,0,0} no element; the family counts 3/3/10/2/4/7/3/4. Then the whole table against an independent
// copy, the ranges, the words, and every (p, e) the page can build. Then each rule is run against a deliberately broken
// copy of the files (the spec's two mutants, outermost-first dropped and charge off by one, and more), which must fail.
// Part 2 (AI-265): every element's period and group against an independently typed layout of periods 1-4, the
// masses as written (trailing zeros kept), and the worksheet's three atoms (sheetAtoms, ionCharge) for every element.
//   node Tools/atom-builder/test/ab-model.test.mjs   (npm run test:atom-builder)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DATA = fs.readFileSync(path.join(site, 'Tools/atom-builder/ab-data.js'), 'utf8');
const MODEL = fs.readFileSync(path.join(site, 'Tools/atom-builder/ab-model.js'), 'utf8');

function load(mutate) {
  let data = DATA, model = MODEL;
  if (mutate) {
    const o = mutate({ data, model });
    if (o.data === data && o.model === model) throw new Error('mutant changed nothing');
    ({ data, model } = o);
  }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(data, ctx);
  vm.runInContext(model, ctx);
  return { D: ctx.AtomData, M: ctx.AtomModel };
}

/* An independent copy of the table, typed again from IUPAC CIAAW's 2021 abridged standard atomic weights (argon's
   conventional value 39.95) and the most abundant isotope of each element: symbol, mass, mass number of that isotope,
   neutral shells, family. Not read from ab-data.js. */
/* The layout of periods 1-4, typed again by hand (symbol, period, group), not worked out from the shells. */
const LAYOUT = `
H 1 1|He 1 18
Li 2 1|Be 2 2|B 2 13|C 2 14|N 2 15|O 2 16|F 2 17|Ne 2 18
Na 3 1|Mg 3 2|Al 3 13|Si 3 14|P 3 15|S 3 16|Cl 3 17|Ar 3 18
K 4 1|Ca 4 2|Sc 4 3|Ti 4 4|V 4 5|Cr 4 6|Mn 4 7|Fe 4 8|Co 4 9|Ni 4 10|Cu 4 11|Zn 4 12|Ga 4 13|Ge 4 14|As 4 15|Se 4 16|Br 4 17|Kr 4 18`
  .trim().split(/[|\n]/).map(s => s.trim().split(' '));
/* The worksheet's ion charge for each element, typed again (as the second-model check corrected it): 0 for the noble
   gases, which form no ions, and for boron, carbon, silicon and germanium, which bond covalently (AI-297). */
const ION = 'H 1|He 0|Li 1|Be 2|B 0|C 0|N -3|O -2|F -1|Ne 0|Na 1|Mg 2|Al 3|Si 0|P -3|S -2|Cl -1|Ar 0|K 1|Ca 2|Sc 3|Ti 4|V 3|Cr 3|Mn 2|Fe 2|Co 2|Ni 2|Cu 2|Zn 2|Ga 3|Ge 0|As -3|Se -2|Br -1|Kr 0'
  .split('|').map(s => s.split(' '));

const TABLE = `
H 1.008 1 1 nonmetal|He 4.0026 4 2 noble|Li 6.94 7 2,1 alkali|Be 9.0122 9 2,2 alkaline-earth|B 10.81 11 2,3 metalloid
C 12.011 12 2,4 nonmetal|N 14.007 14 2,5 nonmetal|O 15.999 16 2,6 nonmetal|F 18.998 19 2,7 halogen|Ne 20.180 20 2,8 noble
Na 22.990 23 2,8,1 alkali|Mg 24.305 24 2,8,2 alkaline-earth|Al 26.982 27 2,8,3 post-transition|Si 28.085 28 2,8,4 metalloid
P 30.974 31 2,8,5 nonmetal|S 32.06 32 2,8,6 nonmetal|Cl 35.45 35 2,8,7 halogen|Ar 39.95 40 2,8,8 noble
K 39.098 39 2,8,8,1 alkali|Ca 40.078 40 2,8,8,2 alkaline-earth|Sc 44.956 45 2,8,9,2 transition|Ti 47.867 48 2,8,10,2 transition
V 50.942 51 2,8,11,2 transition|Cr 51.996 52 2,8,13,1 transition|Mn 54.938 55 2,8,13,2 transition|Fe 55.845 56 2,8,14,2 transition
Co 58.933 59 2,8,15,2 transition|Ni 58.693 58 2,8,16,2 transition|Cu 63.546 63 2,8,18,1 transition|Zn 65.38 64 2,8,18,2 transition
Ga 69.723 69 2,8,18,3 post-transition|Ge 72.630 74 2,8,18,4 metalloid|As 74.922 75 2,8,18,5 metalloid|Se 78.971 80 2,8,18,6 nonmetal
Br 79.904 79 2,8,18,7 halogen|Kr 83.798 84 2,8,18,8 noble`.trim().split(/[|\n]/).map(s => s.trim().split(' '));

function check({ D, M }) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const id = (p, n, e) => M.identify({ p, n, e });

  /* ── the data ── */
  const E = D.ELEMENTS;
  eq(E.length, 36, '36 elements');
  ok(E.every((el, i) => el.z === i + 1), 'in order, z 1 to 36');
  ok(E.every(el => el.shells.reduce((a, b) => a + b, 0) === el.z), 'the shells of every neutral element add up to Z: ' + E.filter(el => el.shells.reduce((a, b) => a + b, 0) !== el.z).map(el => el.symbol));
  const gaps = E.map(el => [el.symbol, Math.abs(el.commonN + el.z - el.mass)]);
  ok(gaps.every(g => g[1] < 1.5), '|commonN + z - mass| < 1.5 for all 36: ' + gaps.filter(g => g[1] >= 1.5).map(g => g[0]));
  const top = gaps.slice().sort((a, b) => b[1] - a[1]).slice(0, 2).map(g => g[0] + ' ' + g[1].toFixed(2));
  eq(top, ['Zn 1.38', 'Ge 1.37'], 'the largest gaps are Zn 1.38 and Ge 1.37');
  eq(TABLE.length, 36, 'the independent copy has 36 rows');
  TABLE.forEach(([sym, mass, A, sh, fam], i) => {
    const el = E[i];
    eq([el.symbol, el.mass, el.massText, el.z + el.commonN, el.shells.join(','), el.family], [sym, Number(mass), mass, Number(A), sh, fam], `row ${i + 1} matches the independent copy`);
  });
  /* ── the table's layout (part 2) ── */
  eq(LAYOUT.length, 36, 'the typed layout has 36 places');
  LAYOUT.forEach(([sym, period, group], i) => eq([E[i].symbol, E[i].period, E[i].group], [sym, Number(period), Number(group)], `${sym} is in period ${period}, group ${group}`));
  eq(new Set(E.map(el => el.period + '/' + el.group)).size, 36, 'no two elements share a place');
  eq([1, 2, 3, 4].map(p => E.filter(el => el.period === p).length), [2, 8, 8, 18], 'periods of 2, 8, 8 and 18');
  ok(E.every(el => el.period === el.shells.length), 'the period is the number of shells');
  ok(E.filter(el => el.period <= 3).every(el => el.group <= 2 || el.group >= 13), 'periods 1-3 have nothing in groups 3-12');
  eq(E.filter(el => el.group === 1).map(el => el.symbol), ['H', 'Li', 'Na', 'K'], 'group 1: H, Li, Na, K (hydrogen sits there and is still a nonmetal)');
  eq(E.filter(el => el.group === 18).map(el => el.symbol), ['He', 'Ne', 'Ar', 'Kr'], 'group 18: the noble gases');
  eq(E.filter(el => el.group === 17).map(el => el.family), ['halogen', 'halogen', 'halogen'], 'group 17: the halogens');
  ok(E.filter(el => el.group >= 3 && el.group <= 12).every(el => el.family === 'transition'), 'groups 3-12 are the transition metals');
  /* ── the worksheet's atoms (part 2) ── */
  ION.forEach(([sym, q], i) => eq([E[i].symbol, M.ionCharge(E[i])], [sym, Number(q)], `the worksheet's ion of ${sym} has charge ${q}`));
  eq(M.ionCharge(null), 0, 'no element: no ion');
  eq(M.sheetAtoms({ p: 6, n: 6, e: 6 }), [{ p: 6, n: 6, e: 6 }, { p: 6, n: 8, e: 6 }, { p: 6, n: 7, e: 6 }], 'carbon-12: the atom, carbon-14, and carbon-13 (carbon forms no simple ion)');
  eq([5, 14, 32].map(p => M.sheetAtoms({ p, n: p, e: p })[2]), [{ p: 5, n: 6, e: 5 }, { p: 14, n: 15, e: 14 }, { p: 32, n: 33, e: 32 }], 'boron, silicon, germanium: another isotope, never B3+, Si4+ or Ge4+');
  eq(M.sheetAtoms({ p: 13, n: 14, e: 13 })[2], { p: 13, n: 14, e: 10 }, 'aluminum still gets Al3+');
  eq(M.sheetAtoms({ p: 10, n: 10, e: 10 }), [{ p: 10, n: 10, e: 10 }, { p: 10, n: 12, e: 10 }, { p: 10, n: 11, e: 10 }], 'neon (no ions): the atom, neon-22, and neon-21, another isotope');
  eq(M.sheetAtoms({ p: 11, n: 12, e: 10 }), [{ p: 11, n: 12, e: 10 }, { p: 11, n: 14, e: 11 }, { p: 11, n: 12, e: 11 }], 'Na+ on the board: Na+, sodium-25, and the neutral atom');
  eq(M.sheetAtoms({ p: 0, n: 3, e: 1 }), [{ p: 6, n: 6, e: 6 }, { p: 6, n: 8, e: 6 }, { p: 6, n: 7, e: 6 }], 'no element on the board: the sheet uses carbon-12');
  eq(M.sheetAtoms({ p: 36, n: 50, e: 36 }), [{ p: 36, n: 50, e: 36 }, { p: 36, n: 48, e: 36 }, { p: 36, n: 49, e: 36 }], 'at 50 neutrons the isotopes have two and one fewer (krypton: no ion)');
  eq(M.sheetAtoms({ p: 17, n: 18, e: 17 })[2], { p: 17, n: 18, e: 18 }, 'chlorine: the chloride ion');
  let sheetOk = true;
  for (let p = 0; p <= 36; p++) for (const n of [0, 1, 25, 48, 49, 50]) {
    const r = M.eRange(p);
    for (let e = r.min; e <= r.max; e++) {
      const s3 = M.sheetAtoms({ p, n, e }), pp = p || 6;
      const [a0, a1, a2] = s3;
      if (s3.some(t => JSON.stringify(t) !== JSON.stringify(M.clamp(t)))) sheetOk = false;
      if (a0.p !== pp || a1.p !== pp || a2.p !== pp) sheetOk = false;                       /* one element throughout */
      if (a1.n === a0.n || Math.abs(a1.n - a0.n) !== 2 || a1.e !== a1.p) sheetOk = false;    /* an isotope: n differs by 2, neutral */
      const noble = D.byZ(pp).family === 'noble' || [5, 6, 14, 32].includes(pp);   /* no ion: the noble gases, B, C, Si, Ge */
      if (a0.e === a0.p && noble) { if (Math.abs(a2.n - a0.n) !== 1 || a2.e !== a2.p) sheetOk = false; }   /* a noble gas: another isotope, never an ion */
      else {
        if (a2.n !== a0.n) sheetOk = false;
        if (a0.e === a0.p ? a2.e === a2.p : a2.e !== a2.p) sheetOk = false;                 /* an ion of a neutral atom, or the neutral atom of an ion */
      }
    }
  }
  ok(sheetOk, 'for every atom the page can build: one element, an isotope two neutrons off and neutral, an ion (or the neutral atom of an ion), all in range');
  const counts = D.FAMILIES.map(f => E.filter(el => el.family === f.id).length);
  eq(counts, [3, 3, 10, 2, 4, 7, 3, 4], 'family counts alkali 3, alkaline earth 3, transition 10, post-transition 2, metalloid 4, nonmetal 7, halogen 3, noble gas 4');
  eq(counts.reduce((a, b) => a + b, 0), 36, 'every element has one of the eight families');
  eq(D.FAMILIES.map(f => f.name), ['Alkali metals', 'Alkaline earth metals', 'Transition metals', 'Post-transition metals', 'Metalloids', 'Nonmetals', 'Halogens', 'Noble gases'], 'the families\' names');
  eq(D.FAMILIES.map(f => f.one), ['alkali metal', 'alkaline earth metal', 'transition metal', 'post-transition metal', 'metalloid', 'nonmetal', 'halogen', 'noble gas'], 'each family\'s member, for a tile\'s label (noble gas, not "noble gase")');
  eq(D.byZ(1).family, 'nonmetal', 'hydrogen is a nonmetal, never a metal');
  eq(E.filter(el => el.family === 'transition').map(el => el.symbol).join(' '), 'Sc Ti V Cr Mn Fe Co Ni Cu Zn', 'the transition metals are Sc to Zn');
  ok(new Set(E.map(el => el.symbol)).size === 36 && new Set(E.map(el => el.name)).size === 36, 'symbols and names are unique');
  ok(E.every(el => el.shells.every((k, i) => k >= 1 && k <= [2, 8, 18, 32][i])), 'no shell holds more than 2, 8, 18');
  eq([D.bySymbol('Na').z, D.byZ(0), D.byZ(37), D.bySymbol('Xe')], [11, null, null, null], 'byZ / bySymbol, nothing past 36');

  /* ── identify: the spec's cases ── */
  { const a = id(6, 6, 6); eq([a.name, a.symbol, a.z, a.massNumber, a.charge, a.isotopeName, a.isCommonIsotope, a.kind], ['Carbon', 'C', 6, 12, 0, 'carbon-12', true, 'atom'], '{6,6,6} is carbon-12, neutral, the common isotope'); }
  { const a = id(6, 8, 6); eq([a.name, a.massNumber, a.charge, a.isotopeName, a.isCommonIsotope], ['Carbon', 14, 0, 'carbon-14', false], '{6,8,6} is carbon-14, not the common isotope'); }
  { const a = id(7, 7, 10); eq([a.name, a.charge, a.shells, a.kind], ['Nitrogen', -3, [2, 8], 'negative'], '{7,7,10} is nitrogen, charge -3, shells [2,8]'); }
  eq(id(11, 12, 10).shells, [2, 8], 'Na+ is [2,8]');
  eq(id(11, 12, 10).charge, 1, 'Na+ has charge +1');
  eq(id(17, 18, 18).shells, [2, 8, 8], 'Cl- is [2,8,8]');
  eq(id(26, 30, 24).shells, [2, 8, 14], 'Fe2+ is [2,8,14]');
  { const a = id(0, 0, 0); eq([a.z, a.name, a.symbol, a.isotopeName, a.family, a.kind, a.shells, a.isCommonIsotope], [0, null, null, null, null, 'none', [], false], '{0,0,0} is no element'); }

  /* ── identify: more ── */
  eq(id(11, 12, 11).shells, [2, 8, 1], 'neutral sodium [2,8,1]');
  eq([id(11, 12, 11).valence, id(17, 18, 17).valence, id(10, 10, 10).valence, id(2, 2, 2).valence], [1, 7, 8, 2], 'valence: Na 1, Cl 7, Ne 8, He 2');
  { const a = id(26, 30, 26); eq([a.valence, a.outer, a.transition], [null, 2, true], 'iron: no "valence", outer shell 2'); }
  ok(E.every(el => { const a = id(el.z, el.commonN, el.z); return JSON.stringify(a.shells) === JSON.stringify(el.shells); }), 'every neutral atom has its table shells');
  eq(id(8, 8, 10).shells, [2, 8], 'O2- [2,8]');
  eq(id(12, 12, 10).shells, [2, 8], 'Mg2+ [2,8]');
  eq(id(13, 14, 10).shells, [2, 8], 'Al3+ [2,8]');
  eq(id(20, 20, 18).shells, [2, 8, 8], 'Ca2+ [2,8,8]');
  eq(id(21, 24, 18).shells, [2, 8, 8], 'Sc3+ [2,8,8] (both outer electrons go, then one from the third shell)');
  eq(id(29, 34, 28).shells, [2, 8, 18], 'Cu+ [2,8,18]');
  eq(id(35, 44, 36).shells, [2, 8, 18, 8], 'Br- [2,8,18,8]');
  eq(id(10, 10, 11).shells, [2, 8, 1], 'a neon with one extra electron starts a new shell');
  eq(id(1, 0, 0).shells, [], 'H+ has no electrons');
  eq(id(1, 0, 2).shells, [2], 'H- [2]');
  eq(id(1, 0, 3).shells, [2, 1], 'the first shell holds 2: a third electron starts the second');
  eq(id(0, 1, 3).shells, [2, 1], 'no protons: electrons still fill shells, first 2 then 8');
  eq(id(36, 48, 39).shells, [2, 8, 18, 8, 3], 'Kr with 3 extra electrons: a fifth shell');
  eq(id(22, 26, 18).shells, [2, 8, 8], 'Ti4+ [2,8,8]');
  { const a = id(1, 1, 1); eq([a.isotopeName, a.isCommonIsotope, a.massNumber], ['hydrogen-2', false, 2], 'hydrogen-2 is not the common isotope'); }
  { const a = id(17, 20, 17); eq([a.isotopeName, a.isCommonIsotope], ['chlorine-37', false], 'chlorine-37 is not the common one (chlorine-35 is)'); }
  eq([id(11, 12, 10).kind, id(17, 18, 18).kind, id(17, 18, 17).kind], ['positive', 'negative', 'atom'], 'kind: positive ion, negative ion, atom');
  eq([id(11, 12, 10).familyName, id(1, 0, 1).familyName, id(36, 48, 36).familyName], ['Alkali metals', 'Nonmetals', 'Noble gases'], 'family names');

  /* every (p, e) the page can build: electrons all placed, no shell past its cap, an electron removed only from the outside */
  let allOk = true, outsideOk = true;
  for (let p = 0; p <= 36; p++) {
    const r = M.eRange(p);
    for (let e = r.min; e <= r.max; e++) {
      const s = M.identify({ p, n: 0, e }).shells;
      if (s.reduce((a, b) => a + b, 0) !== e || s.some(k => k <= 0) || s.some((k, i) => k > [2, 8, 18, 32, 8][i])) allOk = false;
      const el = D.byZ(p);
      if (el && e < p) {                     /* a positive ion keeps every inner shell it had, but for the one it ends in */
        const neutral = el.shells;
        for (let i = 0; i < s.length - 1; i++) if (s[i] !== neutral[i]) outsideOk = false;
      }
    }
  }
  ok(allOk, 'every (p, e) in range: all electrons placed, none empty, none past its cap');
  ok(outsideOk, 'a positive ion loses electrons from the outside only');

  /* ── ranges and clamp ── */
  eq([M.P_MAX, M.N_MAX], [36, 50], 'p up to 36, n up to 50');
  eq([M.eRange(0), M.eRange(2), M.eRange(11), M.eRange(36)], [{ min: 0, max: 3 }, { min: 0, max: 5 }, { min: 7, max: 14 }, { min: 32, max: 39 }], 'e from max(0, p-4) to p+3');
  eq(M.clamp({ p: 40, n: 60, e: 99 }), { p: 36, n: 50, e: 39 }, 'clamp holds everything to its range');
  eq(M.clamp({ p: 11, n: 12, e: 0 }), { p: 11, n: 12, e: 7 }, 'clamp holds e to max(0, p-4)');
  eq(M.clamp({ p: -3, n: -1, e: -9 }), { p: 0, n: 0, e: 0 }, 'clamp holds negatives to 0');
  eq(M.clamp({ p: 'x', n: 2.6, e: 1.2 }), { p: 0, n: 3, e: 1 }, 'clamp rounds and refuses what is not a number');
  eq(M.clamp({ p: 9 }), { p: 9, n: 0, e: 9 }, 'clamp with no electrons given makes it neutral');
  eq(M.identify({ p: 11, n: 12, e: 2 }).e, 7, 'identify clamps too');

  /* ── words ── */
  eq([M.chargeText(0), M.chargeText(1), M.chargeText(-1), M.chargeText(3), M.chargeText(-3)], ['0 (neutral)', '+1', '−1', '+3', '−3'], 'charge words');
  eq([M.chargeSuffix(0), M.chargeSuffix(1), M.chargeSuffix(-1), M.chargeSuffix(2), M.chargeSuffix(-3)], ['', '+', '−', '2+', '3−'], 'charge as written after a symbol');
  eq([M.shellText([2, 8, 1]), M.shellText([]), M.shellText([2])], ['2-8-1', '0', '2'], 'shells as "2-8-1"');
  eq([M.kindText('atom'), M.kindText('positive'), M.kindText('negative'), M.kindText('none')], ['Neutral atom', 'Positive ion', 'Negative ion', 'No element'], 'kind words');
  return bad;
}

let failures = 0;
const real = check(load());
if (real.length) { failures += real.length; real.forEach(m => console.log('  FAIL ' + m)); }
else console.log('  ok  the data and the model, every check');

/* ── mutants: each must fail at least one check ── */
const MUTANTS = [
  ['drop the outermost-first rule (take electrons from the innermost shell)', ({ data, model }) => ({ data, model: model.replace('var last = shells.length - 1;', 'var last = 0;').replace('if (shells[last] === 0) shells.pop();', 'if (shells[last] === 0) shells.shift();') })],
  ['charge off by one', ({ data, model }) => ({ data, model: model.replace('var charge = a.p - a.e;', 'var charge = a.p - a.e + 1;') })],
  ['the first shell holds 8', ({ data, model }) => ({ data, model: model.replace("return index === 0 ? 2 : 8;", 'return 8;') })],
  ['add electrons past 8 into the outer shell', ({ data, model }) => ({ data, model: model.replace('if (i < 0 || shells[i] >= capOf(i))', 'if (i < 0)').replace('var room = capOf(i) - shells[i];', 'var room = 99;') })],
  ['mass number as p + e', ({ data, model }) => ({ data, model: model.replace("massNumber: a.p + a.n,", 'massNumber: a.p + a.e,') })],
  ['call the transition metals\' outer shell valence', ({ data, model }) => ({ data, model: model.replace('valence: el && !transition ? outer : null,', 'valence: el ? outer : null,') })],
  ['the electron range one wider below', ({ data, model }) => ({ data, model: model.replace('E_BELOW = 4', 'E_BELOW = 5') })],
  ['argon at the old 39.948', ({ data, model }) => ({ data: data.replace("'Argon', '39.95',", "'Argon', '39.948',"), model })],
  ['neon\'s mass written without its trailing zero', ({ data, model }) => ({ data: data.replace("'Neon', '20.180',", "'Neon', '20.18',"), model })],
  ['periods 2-3 groups off by one past the gap', ({ data, model }) => ({ data: data.replace('outer <= 2 ? outer : outer + 10', 'outer <= 2 ? outer : outer + 11'), model })],
  ['period 4 shifted one group', ({ data, model }) => ({ data: data.replace('period === 4 ? z - 18', 'period === 4 ? z - 17'), model })],
  ['helium in group 2', ({ data, model }) => ({ data: data.replace('(z === 1 ? 1 : 18)', '(z === 1 ? 1 : 2)'), model })],
  ['the worksheet\'s isotope keeps the same neutrons', ({ data, model }) => ({ data, model: model.replace('n: base.n + 2 <= N_MAX ? base.n + 2 : base.n - 2', 'n: base.n') })],
  ['the worksheet\'s ion of an ion is another ion', ({ data, model }) => ({ data, model: model.replace("var ion = base.e !== base.p ? clamp({ p: base.p, n: base.n, e: base.p }) :", 'var ion =') })],
  ['noble gases given an ion', ({ data, model }) => ({ data, model: model.replace("if (f === 'noble') return 0;", '') })],
  ['carbon given its old C4+ again', ({ data, model }) => ({ data, model: model.replace('6: 0, ', '6: 4, ') })],
  ['silicon falls through to the nonmetal rule', ({ data, model }) => ({ data, model: model.replace('14: 0, ', '') })],
  ['scandium\'s worksheet ion +2', ({ data, model }) => ({ data, model: model.replace('21: 3, ', '') })],
  ['halogens\' worksheet ion +1', ({ data, model }) => ({ data, model: model.replace("if (f === 'halogen') return -1;", "if (f === 'halogen') return 1;") })],
  ['nickel\'s common isotope as nickel-60', ({ data, model }) => ({ data: data.replace("[2, 8, 16, 2], 30]", "[2, 8, 16, 2], 32]"), model })],
  ['chromium\'s shells as [2,8,12,2]', ({ data, model }) => ({ data: data.replace('[2, 8, 13, 1], 28]', '[2, 8, 12, 2], 28]'), model })],
  ['hydrogen called an alkali metal', ({ data, model }) => ({ data: data.replace("[1, 'H', 'Hydrogen', '1.008', 'nonmetal'", "[1, 'H', 'Hydrogen', '1.008', 'alkali'"), model })],
  ['the common isotope test off', ({ data, model }) => ({ data, model: model.replace('isCommonIsotope: !!el && a.n === el.commonN,', 'isCommonIsotope: !!el,') })],
  ['charge suffix with the sign first', ({ data, model }) => ({ data, model: model.replace("return (Math.abs(q) === 1 ? '' : String(Math.abs(q))) + (q > 0 ? '+' : MINUS);", "return (q > 0 ? '+' : MINUS) + (Math.abs(q) === 1 ? '' : String(Math.abs(q)));") })]
];
for (const [name, fn] of MUTANTS) {
  let res;
  try { res = check(load(fn)); } catch (err) { res = ['threw: ' + err.message]; }
  if (res.length) console.log(`  ok  mutant caught: ${name} (${res.length} check${res.length === 1 ? '' : 's'})`);
  else { failures++; console.log(`  FAIL mutant survived: ${name}`); }
}

console.log(failures ? `ab-model.test: ${failures} FAILED` : `ab-model.test: all passed (${MUTANTS.length} mutants caught)`);
process.exit(failures ? 1 : 0);
