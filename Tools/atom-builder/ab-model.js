/* ab-model.js — what a set of protons, neutrons and electrons is, for 143 Atom Builder
   (improvement list S13, AI-237). `window.AtomModel`. Pure: no DOM, no storage, no clock.
   Reads `window.AtomData` (ab-data.js, loaded first). Held by
   Tools/atom-builder/test/ab-model.test.mjs (npm run test:atom-builder).

   THE IDEA (NGSS MS-PS1-1): the number of protons is what makes an atom a given element;
   atoms of one element with different numbers of neutrons are isotopes of it (carbon-12,
   carbon-14); an atom with more or fewer electrons than protons is an ion, with a charge.

       AtomModel.identify({ p, n, e }) ->
         { z, symbol, name, massNumber, charge, isotopeName, isCommonIsotope, family,
           familyName, shells, outer, valence, transition, kind, element }
   p = 0 is "no element": z 0, symbol/name/isotopeName/family null, and its electrons (if
   any) are still put into shells, so the picture can draw them. massNumber is p + n,
   charge is p - e.

   ION SHELLS (a simplification, said so on the page for the transition metals): start from
   the neutral atom's shells for p; take electrons away from the OUTERMOST shell first (an
   emptied shell goes, then the next one in loses them); add electrons to the outermost shell
   until it holds 8 (2 for the first shell), then start a new shell. This gives Na+ [2,8],
   Cl- [2,8,8], N3- [2,8], Fe2+ [2,8,14] (real iron(II) is [2,8,14] too: its 4s electrons go
   first). It does not try to say where an extra electron on a transition metal really goes.

   VALENCE: for a main-group element, the electrons in the outer shell. For Sc to Zn the page
   says "outer shell: n" and never "valence", so `valence` is null there and `outer` is set.

   RANGES, so a class cannot build nonsense the model has nothing to say about:
   p 0..36, n 0..50, e from max(0, p - 4) to p + 3 (eRange(p)). clamp() holds a triple to
   them, the electrons last, after p is known. */
(function (global) {
  'use strict';
  var D = global.AtomData;
  if (!D) throw new Error('ab-model.js needs ab-data.js loaded first');

  var P_MAX = 36, N_MAX = 50, E_BELOW = 4, E_ABOVE = 3;

  function int(v, lo, hi) {
    var x = Math.round(Number(v));
    if (!isFinite(x)) x = lo;
    return Math.min(hi, Math.max(lo, x));
  }
  function eRange(p) {
    var pp = int(p, 0, P_MAX);
    return { min: Math.max(0, pp - E_BELOW), max: pp + E_ABOVE };
  }
  function clamp(atom) {
    var a = atom || {};
    var p = int(a.p, 0, P_MAX), n = int(a.n, 0, N_MAX);
    var r = eRange(p);
    return { p: p, n: n, e: int(a.e === undefined ? p : a.e, r.min, r.max) };
  }

  function capOf(index) { return index === 0 ? 2 : 8; }

  /* the shells of p protons' atom holding e electrons */
  function ionShells(p, e) {
    var el = D.byZ(p);
    var shells = el ? el.shells.slice() : [];
    var have = 0;
    shells.forEach(function (k) { have += k; });
    var diff = e - have;
    while (diff < 0 && shells.length) {          /* take away: the outermost shell first */
      var last = shells.length - 1;
      var take = Math.min(shells[last], -diff);
      shells[last] -= take;
      diff += take;
      if (shells[last] === 0) shells.pop();
    }
    while (diff > 0) {                           /* add: fill the outermost shell to 8 (2), then a new one */
      var i = shells.length - 1;
      if (i < 0 || shells[i] >= capOf(i)) { shells.push(0); i++; }
      var room = capOf(i) - shells[i];
      var put = Math.min(room, diff);
      shells[i] += put;
      diff -= put;
    }
    return shells;
  }

  function identify(atom) {
    var a = clamp(atom);
    var el = D.byZ(a.p);
    var shells = ionShells(a.p, a.e);
    var outer = shells.length ? shells[shells.length - 1] : 0;
    var transition = !!el && el.family === 'transition';
    var charge = a.p - a.e;
    var fam = el ? D.family(el.family) : null;
    return {
      p: a.p, n: a.n, e: a.e,
      z: a.p,
      element: el,
      symbol: el ? el.symbol : null,
      name: el ? el.name : null,
      massNumber: a.p + a.n,
      charge: charge,
      kind: !el ? 'none' : charge === 0 ? 'atom' : charge > 0 ? 'positive' : 'negative',
      isotopeName: el ? el.name.toLowerCase() + '-' + (a.p + a.n) : null,
      isCommonIsotope: !!el && a.n === el.commonN,
      family: el ? el.family : null,
      familyName: fam ? fam.name : null,
      shells: shells,
      outer: outer,
      valence: el && !transition ? outer : null,
      transition: transition
    };
  }

  /* ── words, shared by the readouts, the picture and the suite ── */
  var MINUS = '−';
  function chargeText(q) {
    if (q === 0) return '0 (neutral)';
    return (q > 0 ? '+' : MINUS) + Math.abs(q);
  }
  /* the charge as written after a symbol: Na+, Cl-, Fe2+, N3- (the number before the sign; 1 left out) */
  function chargeSuffix(q) {
    if (q === 0) return '';
    return (Math.abs(q) === 1 ? '' : String(Math.abs(q))) + (q > 0 ? '+' : MINUS);
  }
  function shellText(shells) { return shells.length ? shells.join('-') : '0'; }
  function kindText(kind) {
    return kind === 'atom' ? 'Neutral atom' : kind === 'positive' ? 'Positive ion' : kind === 'negative' ? 'Negative ion' : 'No element';
  }

  /* ── the worksheet's three atoms (S13 part 2, AI-265) ──
     sheetAtoms(atom) -> [the atom on the board, an isotope of it, an ion of it (or, when the atom on the
     board is already an ion, the neutral atom)], each a clamped { p, n, e }. With no protons on the board
     the sheet uses carbon-12 (so its third atom is carbon-13, another isotope). The isotope has two more neutrons (two fewer at the top of the range) and
     is neutral. The ion's charge is the one a middle-school table gives: +1 for the alkali metals and
     hydrogen, +2 for the alkaline earth metals and most transition metals (scandium +3, titanium +4,
     vanadium +3, chromium +3), +3 for aluminum and gallium, -1 for the halogens, -2 for oxygen, sulfur
     and selenium, -3 for nitrogen, phosphorus and arsenic. The noble gases form no ions, and nor, as a
     middle-school table has it, do boron, carbon, silicon and germanium, which share electrons in
     covalent bonds instead (AI-297: the sheet had shown B3+, C4+, Si4+ and Ge4+, which are not real ions);
     for all of these ionCharge is 0 and the third atom is another isotope, one neutron off. Every charge is
     inside the electrons' range, so clamp() changes none. A second model checked these charges (AI-265,
     and the four covalent ones again in AI-297). */
  var ION_EXCEPT = { 21: 3, 22: 4, 23: 3, 24: 3, 5: 0, 6: 0, 14: 0, 32: 0, 33: -3 };   /* Sc Ti V Cr, B C Si Ge (no ion), As */
  function ionCharge(el) {
    if (!el) return 0;
    var f = el.family, outer = el.shells[el.shells.length - 1];
    if (ION_EXCEPT[el.z] !== undefined) return ION_EXCEPT[el.z];
    if (f === 'noble') return 0;
    if (f === 'alkali') return 1;
    if (f === 'alkaline-earth' || f === 'transition') return 2;
    if (f === 'post-transition') return 3;
    if (f === 'halogen') return -1;
    if (f === 'nonmetal' && el.z > 1 && outer >= 5) return outer - 8;
    return 1;
  }
  function sheetAtoms(atom) {
    var base = clamp(atom);
    if (!base.p) base = { p: 6, n: 6, e: 6 };
    var el = D.byZ(base.p);
    var iso = clamp({ p: base.p, n: base.n + 2 <= N_MAX ? base.n + 2 : base.n - 2, e: base.p });
    var q = ionCharge(el), ion;
    if (base.e !== base.p) ion = clamp({ p: base.p, n: base.n, e: base.p });
    else if (q) ion = clamp({ p: base.p, n: base.n, e: base.p - q });
    else ion = clamp({ p: base.p, n: base.n + 1 <= N_MAX ? base.n + 1 : base.n - 1, e: base.p });   /* no ion (a noble gas, B, C, Si, Ge) */
    return [base, iso, ion];
  }

  global.AtomModel = Object.freeze({
    P_MAX: P_MAX, N_MAX: N_MAX,
    eRange: eRange, clamp: clamp, ionShells: ionShells, identify: identify,
    chargeText: chargeText, chargeSuffix: chargeSuffix, shellText: shellText, kindText: kindText,
    capOf: capOf, ionCharge: ionCharge, sheetAtoms: sheetAtoms
  });
})(typeof window !== 'undefined' ? window : globalThis);
