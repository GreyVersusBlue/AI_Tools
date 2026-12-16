/* sm-model.js — the energy model of 139 States of Matter (improvement list S04, AI-233).
   `window.StatesModel`. Pure: no DOM, no storage, no clock. Held by
   Tools/states-of-matter/test/sm-model.test.mjs (npm run test:states-of-matter).

   THE IDEA (NGSS MS-PS1-4: particle motion, temperature and state change as thermal energy is
   added or removed). Energy goes into a 1 gram sample at a steady rate. While the sample is one
   state its temperature rises in a straight line (energy = mass x specific heat x temperature
   change). At the melting point and at the boiling point the temperature stops rising until the
   whole sample has changed state: that energy is changing how the particles are arranged, not
   how fast they move. The two flat parts of the heating curve are those two changes.

   THIS MODEL IS THE ONE SOURCE OF THE TEMPERATURE AND THE STATE. It is analytic (worked out,
   not simulated), so its flat parts sit exactly at the melting and boiling points. Any particle
   picture a page draws is driven by stateAt(); a small 2-D particle run cannot give clean
   plateaus of its own and is not asked to.

   ENERGY Q is joules added per gram since the start state, which is 20 degrees C below the
   melting point (water: ice at -20 C), and the run ends 20 degrees above the boiling point
   (water: steam at 120 C). The breakpoints, cumulative:
       Q1 = cS (Tm - T0)            the solid reaches the melting point
       Q2 = Q1 + Lf                 the last of it has melted
       Q3 = Q2 + cL (Tb - Tm)       the liquid reaches the boiling point
       Q4 = Q3 + Lv                 the last of it has boiled
       QMAX = Q4 + cG (Tend - Tb)   the gas, 20 degrees hotter
   For water: 41.8, 375.8, 793.8, 3053.8 and 3094.0 J per gram.

   AT A BREAKPOINT the state is the one on the cool side of a plateau's start and the warm side
   of its end: Q1 exactly is still solid (nothing has melted, fMelt 0), Q2 exactly is liquid,
   Q3 exactly is liquid at the boiling point, Q4 exactly is gas.

   THE NUMBERS FOR WATER (per gram, at 1 atmosphere), the values most textbooks print:
       specific heat of ice    2.09 J/g per degree C   (Serway and Jewett, Physics for Scientists
       specific heat of steam  2.01 J/g per degree C    and Engineers, Table 20.1: ice 2090, steam 2010
                                                        J/kg per degree C)
       specific heat of water  4.18 J/g per degree C   (4.184, the value chemistry textbooks print;
                                                        Serway's Table 20.1 has 4186 J/kg per degree C)
       latent heat of fusion        334 J/g   (measured 333.6 J/g: 6.01 kJ/mol over 18.015 g/mol;
                                               Serway's Table 20.2 rounds it to 333)
       latent heat of vaporization 2260 J/g   (measured 2257 J/g at 100 C: 40.65 kJ/mol; Serway's
                                               Table 20.2 has 2.26 x 10^6 J/kg)
       melting point 0 C, boiling point 100 C (at 1 atmosphere)
   The specific heats of ice and steam change a little with temperature (ice is about 1.94 at
   -20 C and 2.05 at 0 C); one value for each state is the model's simplification, and the one
   the textbooks' heating curves use.

   THE MYSTERY SUBSTANCE is made up on purpose so a class can read its two plateau temperatures off
   the graph: melting point 10 to 150 C in steps of 10, boiling point at least 20 C above it and at
   most 300 C, every specific heat 2.0 J/g per degree C, Lf 200 J/g, Lv 1000 J/g. It is not a real
   substance and the page must not call it one. Its curve does NOT start 20 degrees below the melting
   point and end 20 above the boiling point as water's does (AI-297): with a fixed margin the start
   readout and the top of the axis gave the hidden points away. It starts `below` degrees below and ends
   `above` degrees above, each 10 to 30 in steps of 5, both drawn evenly for EVERY substance (randomMargins).
   Neither is ever held in to fit an axis (AI-326: until then the end was held to 320 C, so at a boiling
   point of 300 the margin above was never 25 or 30, and a curve ending at 320 said "300" more often); the
   axes are made to hold the curve instead: the highest end is 300 + 30 = 330 C (MYSTERY_RANGES.margin.top),
   and the sheet's blank axes run to 400. A substance made without margins (an old share link) keeps 20
   and 20; an old link's margins, made under the cap, are all still in range and open as they were.

   THE HEATER adds P x PMAX joules per second, P from -1 to +1 (a negative P removes energy) and
   PMAX 100 J/s; the loop's speed multiplies the time, not the power.

   API
       StatesModel.WATER, StatesModel.PMAX, StatesModel.MYSTERY_RANGES
       StatesModel.water()                    the water substance (a fresh copy)
       StatesModel.SUBSTANCES                 water, ethanol, nitrogen, mercury, lead, iron (frozen; WS14)
       StatesModel.substance(id)              one of them by id (a fresh copy), or null
       StatesModel.tempSpan(sub)              degrees from where its curve starts to where it ends
       StatesModel.compareCheck(a, b)         { ok, ratio, say }: ok unless they are one substance or one's temperature
                                              range is more than COMPARE_RATIO (20) times the other's
       StatesModel.axisFor(sub, other)        { T0, Tend, QMAX } of the axis sub's curve (and other's) is drawn on
       StatesModel.mystery(Tm, Tb, below, above)
                                              the mystery substance, Tm and Tb clamped and snapped;
                                              below and above (the margins) snapped to 5 and clamped,
                                              20 each when left out
       StatesModel.randomMargins(Tb, rand)    { below, above }, each 10 to 30 in steps of 5, drawn evenly with
                                              rand() (0 to 1; Math.random when left out), the same for any
                                              boiling point Tb
       StatesModel.breakpoints(sub)           { Q0: 0, Q1, Q2, Q3, Q4, QMAX }
       StatesModel.stateAt(Q, sub)            { Q, T, phase, fMelt, fBoil, limit }
                                              phase 'solid' | 'melting' | 'liquid' | 'boiling' | 'gas';
                                              limit null, 'cold' (Q was below 0) or 'hot' (above QMAX);
                                              Q is the clamped value
       StatesModel.clampQ(Q, sub)             Q held to 0..QMAX
       StatesModel.heat(Q, P, dt, sub)        Q after dt seconds of the heater at P, clamped
       StatesModel.nextChange(Q, dir, sub)    the next breakpoint beyond Q in the direction dir
                                              (+1 heating, -1 cooling), or null at the end
       StatesModel.qForTemp(T, sub)           the least Q at which the sample is at T (null outside)
       StatesModel.curve(sub, upTo)           the heating curve's corners [{ Q, T }] from 0 to upTo
       StatesModel.kelvin(T)                  T + 273.15
       StatesModel.speedRatio(T)              the average particle speed as a ratio to its speed at
                                              0 C: sqrt(T_K / 273.15) (speed goes as the square root
                                              of the absolute temperature)
       StatesModel.phaseName(phase, dir)      'Solid', 'Melting' or 'Freezing', 'Liquid', 'Boiling'
                                              or 'Condensing', 'Gas'
       StatesModel.niceStep(span, most)       a 1, 2 or 5 times a power of ten step giving at most
                                              `most` intervals over span
       StatesModel.fmt1(v)                    v to one decimal, with a true minus sign
       StatesModel.PRESETS, StatesModel.presetById(id)
                                              the seven starting points (AI-278): { id, label, substance,
                                              Q, heater, T, phase, say }; Q is joules per gram on that
                                              substance's curve, heater a percent of PMAX, T and phase what
                                              stateAt(Q) gives there (the suite holds every one to it); the
                                              mystery preset has no Q of its own and starts at 0, its margin
                                              below whatever melting point the teacher set

   THE PRESETS' NUMBERS (water, 1 g): half melted is Q1 + Lf / 2 = 41.8 + 167 = 208.8; liquid water at 20 C is
   Q2 + cL x 20 = 375.8 + 83.6 = 459.4 (the spec's 460.0 is 20.1 C); half boiled is Q3 + Lv / 2 = 793.8 + 1130 =
   1923.8; steam at 120 C is QMAX = 3094. "Cooling steam" starts there with the heater taking out 50 J/s. */
(function (global) {
  'use strict';

  var PMAX = 100;            /* J/s at full power */
  var MARGIN = 20;           /* degrees below the melting point to start, above the boiling point to end */

  var WATER = Object.freeze({
    id: 'water', name: 'Water',
    solid: 'ice', liquid: 'liquid water', gas: 'steam',
    Tm: 0, Tb: 100, cS: 2.09, cL: 4.18, cG: 2.01, Lf: 334, Lv: 2260
  });
  var MYSTERY_RANGES = Object.freeze({
    melt: { min: 10, max: 150, step: 10, value: 60 },
    boil: { min: 30, max: 300, step: 10, value: 140, gap: 20 },
    margin: { min: 10, max: 30, step: 5, value: 20, top: 330 }   /* top: the highest end any curve reaches, 300 + 30 */
  });

  /* THE SUBSTANCE PACK (WS14, AI-372): water first, frozen, then five real ones. Per gram: temperatures in C, specific
     heats cS, cL and cG (solid, liquid, gas) in J per gram per C, latent heats Lf and Lv in J per gram, at 1 atmosphere.
     A specific heat is held constant across each state, which is the model's own simplification (a real solid's
     changes a good deal between its coldest and its melting point). below and above are how far under the melting
     point the curve starts and over the boiling point it ends (water's 20 is MARGIN; a metal gets a wider margin so its
     starting and ending temperatures are not bunched against the plateaus). `source` names where each number comes
     from; every value was checked by a second reader before it shipped (HISTORY, AI-372). Paraffin wax is left out on
     purpose: it has no single melting point and breaks down before it boils, so a flat plateau would teach something false. */
  var SUBSTANCES = Object.freeze([
    WATER,
    { id: 'ethanol', name: 'Ethanol', solid: 'solid ethanol', liquid: 'liquid ethanol', gas: 'ethanol vapour',
      Tm: -114, Tb: 78, cS: 1.4, cL: 2.44, cG: 1.6, Lf: 108, Lv: 841, below: 20, above: 20,
      source: 'NIST Chemistry WebBook (ethanol): fusion 4.93 kJ/mol, vaporization 38.6 kJ/mol (at the boiling point), M = 46.07 g/mol; liquid cp 2.44 J/g/K (25 C, a fair middle of its range); vapour cp about 1.6 J/g/K near its boiling point; solid cp 1.4 J/g/K is approximate (worked out from NIST entropy data for the solid; it rises with temperature, and one value is used over the whole solid range)' },
    { id: 'nitrogen', name: 'Nitrogen', solid: 'solid nitrogen', liquid: 'liquid nitrogen', gas: 'nitrogen gas',
      Tm: -210, Tb: -196, cS: 1.6, cL: 2.04, cG: 1.04, Lf: 25.7, Lv: 199, below: 20, above: 20,
      source: 'NIST Chemistry WebBook (nitrogen, N2): fusion 0.72 kJ/mol, vaporization 5.57 kJ/mol, M = 28.01 g/mol; liquid cp 2.04 J/g/K at its boiling point; gas cp 1.04 J/g/K; solid cp an average, rounded' },
    { id: 'mercury', name: 'Mercury', solid: 'solid mercury', liquid: 'liquid mercury', gas: 'mercury vapour',
      Tm: -38.8, Tb: 356.7, cS: 0.14, cL: 0.14, cG: 0.104, Lf: 11.4, Lv: 295, below: 20, above: 20,
      source: 'CRC Handbook of Chemistry and Physics (mercury): fusion 2.29 kJ/mol, vaporization 59.1 kJ/mol, M = 200.59 g/mol; liquid cp 0.140 J/g/K; vapour is monatomic, cp = 5R/2 / M = 0.104 J/g/K; solid cp near its melting point, rounded' },
    { id: 'lead', name: 'Lead', solid: 'solid lead', liquid: 'molten lead', gas: 'lead vapour',
      Tm: 327.5, Tb: 1749, cS: 0.14, cL: 0.14, cG: 0.10, Lf: 23.0, Lv: 866, below: 100, above: 100,
      source: 'CRC Handbook of Chemistry and Physics (lead): fusion 4.77 kJ/mol, vaporization 179.5 kJ/mol, M = 207.2 g/mol; solid cp about 0.14 J/g/K over 230-330 C (0.128 at 25 C); liquid cp about 0.14; vapour monatomic, cp = 0.100 J/g/K' },
    { id: 'iron', name: 'Iron', solid: 'solid iron', liquid: 'molten iron', gas: 'iron vapour',
      Tm: 1538, Tb: 2862, cS: 0.7, cL: 0.82, cG: 0.45, Lf: 247, Lv: 6090, below: 200, above: 200,
      source: 'CRC Handbook of Chemistry and Physics (iron): fusion 13.8 kJ/mol, vaporization about 340 kJ/mol, M = 55.85 g/mol; solid cp about 0.7 J/g/K over 1340-1540 C (gamma and delta iron; 0.449 at 25 C is lower); liquid cp about 0.82; vapour cp about 0.45 J/g/K (monatomic 0.37 plus electronic levels)' }
  ].map(function (o) { return Object.freeze(o); }));
  /* the compare view will not set two curves on one axis when one's temperature range is more than this many times the other's */
  var COMPARE_RATIO = 20;

  /* float noise off a sum of products (2.09 * 20 is 41.800000000000004) */
  function tidy(v) { return Math.round(v * 1e6) / 1e6; }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function water() { return Object.assign({}, WATER); }

  /* a margin snapped to its step and held to its range, the same range above and below (never capped: AI-326) */
  function snapMargin(v) {
    var R = MYSTERY_RANGES.margin;
    var n = Number(v);
    if (!isFinite(n)) n = R.value;
    return clamp(Math.round(n / R.step) * R.step, R.min, R.max);
  }
  function mystery(Tm, Tb, below, above) {
    var R = MYSTERY_RANGES;
    var m = Number(Tm), b = Number(Tb);
    if (!isFinite(m)) m = R.melt.value;
    if (!isFinite(b)) b = R.boil.value;
    m = clamp(Math.round(m / R.melt.step) * R.melt.step, R.melt.min, R.melt.max);
    b = clamp(Math.round(b / R.boil.step) * R.boil.step, m + R.boil.gap, R.boil.max);
    return { id: 'mystery', name: 'Mystery substance', solid: 'solid', liquid: 'liquid', gas: 'gas',
      Tm: m, Tb: b, cS: 2.0, cL: 2.0, cG: 2.0, Lf: 200, Lv: 1000,
      below: snapMargin(below), above: snapMargin(above) };
  }
  /* Tb is not read since AI-326 (the margins no longer depend on the boiling point); it stays in the signature */
  function randomMargins(Tb, rand) {
    var R = MYSTERY_RANGES.margin, r = typeof rand === 'function' ? rand : Math.random;
    function pick() {
      var n = Math.floor((R.max - R.min) / R.step) + 1;
      return R.min + Math.min(n - 1, Math.floor(r() * n)) * R.step;
    }
    return { below: pick(), above: pick() };
  }

  function sub0(sub) { return sub || WATER; }

  /* a substance of the pack by id (a fresh copy), or null */
  function substance(id) {
    for (var i = 0; i < SUBSTANCES.length; i++) if (SUBSTANCES[i].id === id) return Object.assign({}, SUBSTANCES[i]);
    return null;
  }

  function breakpoints(sub) {
    var s = sub0(sub);
    var T0 = s.Tm - (s.below === undefined ? MARGIN : s.below), Tend = s.Tb + (s.above === undefined ? MARGIN : s.above);
    var Q1 = tidy(s.cS * (s.Tm - T0));
    var Q2 = tidy(Q1 + s.Lf);
    var Q3 = tidy(Q2 + s.cL * (s.Tb - s.Tm));
    var Q4 = tidy(Q3 + s.Lv);
    var QMAX = tidy(Q4 + s.cG * (Tend - s.Tb));
    return { Q0: 0, Q1: Q1, Q2: Q2, Q3: Q3, Q4: Q4, QMAX: QMAX, T0: T0, Tend: Tend };
  }

  function clampQ(Q, sub) {
    var b = breakpoints(sub);
    var q = Number(Q);
    if (!isFinite(q)) q = 0;
    return clamp(q, 0, b.QMAX);
  }

  /* the temperature range a substance's own curve covers, in degrees */
  function tempSpan(sub) { var b = breakpoints(sub); return b.Tend - b.T0; }

  /* can two curves share an axis? Not when one's temperature range is more than COMPARE_RATIO times the other's: the
     smaller would be a speck. { ok, ratio, say } */
  function compareCheck(a, c) {
    var sa = tempSpan(a), sc = tempSpan(c);
    var ratio = tidy(Math.max(sa, sc) / Math.min(sa, sc));
    if (a && c && a.id === c.id) return { ok: false, ratio: 1, say: 'Pick a different substance to compare with.' };
    if (ratio > COMPARE_RATIO) return { ok: false, ratio: ratio, say: 'Pick a substance closer in temperature.' };
    return { ok: true, ratio: ratio, say: '' };
  }

  /* the axes two curves share: the lowest start to the highest end, and the larger energy, so each is drawn at its own
     size on one scale. With nothing to compare it is the substance's own (what the page used before). */
  function axisFor(sub, other) {
    var b = breakpoints(sub);
    var ax = { T0: b.T0, Tend: b.Tend, QMAX: b.QMAX };
    if (other) {
      var o = breakpoints(other);
      ax.T0 = Math.min(ax.T0, o.T0); ax.Tend = Math.max(ax.Tend, o.Tend); ax.QMAX = Math.max(ax.QMAX, o.QMAX);
    }
    return ax;
  }

  function stateAt(Q, sub) {
    var s = sub0(sub), b = breakpoints(s);
    var q = Number(Q);
    if (!isFinite(q)) q = 0;
    var limit = null;
    if (q < 0) { q = 0; limit = 'cold'; }
    else if (q > b.QMAX) { q = b.QMAX; limit = 'hot'; }
    var T, phase, fMelt = 0, fBoil = 0;
    if (q <= b.Q1) {
      phase = 'solid'; T = b.T0 + q / s.cS;
    } else if (q < b.Q2) {
      phase = 'melting'; T = s.Tm; fMelt = (q - b.Q1) / s.Lf;
    } else if (q <= b.Q3) {
      phase = 'liquid'; T = s.Tm + (q - b.Q2) / s.cL; fMelt = 1;
    } else if (q < b.Q4) {
      phase = 'boiling'; T = s.Tb; fMelt = 1; fBoil = (q - b.Q3) / s.Lv;
    } else {
      phase = 'gas'; T = s.Tb + (q - b.Q4) / s.cG; fMelt = 1; fBoil = 1;
    }
    return { Q: q, T: tidy(T), phase: phase, fMelt: tidy(fMelt), fBoil: tidy(fBoil), limit: limit };
  }

  function heat(Q, P, dt, sub) {
    var p = clamp(Number(P) || 0, -1, 1);
    return clampQ(Number(Q) + p * PMAX * (Number(dt) || 0), sub);
  }

  function nextChange(Q, dir, sub) {
    var b = breakpoints(sub), q = clampQ(Q, sub);
    var list = [b.Q0, b.Q1, b.Q2, b.Q3, b.Q4, b.QMAX];
    var EPS = 1e-9, i;
    if (dir < 0) {
      for (i = list.length - 1; i >= 0; i--) if (list[i] < q - EPS) return list[i];
    } else {
      for (i = 0; i < list.length; i++) if (list[i] > q + EPS) return list[i];
    }
    return null;
  }

  function qForTemp(T, sub) {
    var s = sub0(sub), b = breakpoints(s);
    var t = Number(T);
    if (!isFinite(t) || t < b.T0 - 1e-9 || t > b.Tend + 1e-9) return null;
    if (t <= s.Tm) return tidy((t - b.T0) * s.cS);
    if (t <= s.Tb) return tidy(b.Q2 + (t - s.Tm) * s.cL);
    return tidy(b.Q4 + (t - s.Tb) * s.cG);
  }

  function curve(sub, upTo) {
    var s = sub0(sub), b = breakpoints(s);
    var end = upTo === undefined ? b.QMAX : clampQ(upTo, s);
    var out = [];
    [b.Q0, b.Q1, b.Q2, b.Q3, b.Q4, b.QMAX].forEach(function (q) {
      if (q <= end + 1e-9) out.push({ Q: q, T: stateAt(q, s).T });
    });
    if (out[out.length - 1].Q < end - 1e-9) out.push({ Q: end, T: stateAt(end, s).T });
    return out;
  }

  function kelvin(T) { return tidy(T + 273.15); }
  function speedRatio(T) { return Math.sqrt(Math.max(0, T + 273.15) / 273.15); }

  function phaseName(phase, dir) {
    var cooling = dir < 0;
    return phase === 'solid' ? 'Solid'
      : phase === 'melting' ? (cooling ? 'Freezing' : 'Melting')
        : phase === 'liquid' ? 'Liquid'
          : phase === 'boiling' ? (cooling ? 'Condensing' : 'Boiling')
            : 'Gas';
  }

  function niceStep(span, most) {
    var n = most > 0 ? most : 8;
    var raw = span / n;
    var p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    var steps = [1, 2, 5, 10];
    for (var i = 0; i < steps.length; i++) if (steps[i] * p >= raw - 1e-9) return steps[i] * p;
    return 10 * p;
  }

  function fmt1(v) {
    var r = Math.round(v * 10) / 10;
    if (r === 0) r = 0;                       /* no "-0.0" */
    var s = r.toFixed(1);
    return s.charAt(0) === '-' ? '−' + s.slice(1) : s;
  }

  /* the presets: where a run starts, paused (the page puts the cursor at Q and draws the curve up to it, or for
     cooling steam the whole curve with the cursor at its end) */
  var PRESETS = Object.freeze([
    { id: 'ice', label: 'Ice at −20 °C', substance: 'water', Q: 0, heater: 0, T: -20, phase: 'solid',
      say: 'Ice at −20 °C: no energy added yet.' },
    { id: 'melting', label: 'Melting (half melted)', substance: 'water', Q: 208.8, heater: 0, T: 0, phase: 'melting',
      say: 'Ice half melted: 208.8 J per gram added, and the temperature is still 0 °C.' },
    { id: 'liquid', label: 'Liquid water at 20 °C', substance: 'water', Q: 459.4, heater: 0, T: 20, phase: 'liquid',
      say: 'Liquid water at 20 °C: 459.4 J per gram added.' },
    { id: 'boiling', label: 'Boiling (half boiled)', substance: 'water', Q: 1923.8, heater: 0, T: 100, phase: 'boiling',
      say: 'Water half boiled: 1923.8 J per gram added, and the temperature is still 100 °C.' },
    { id: 'steam', label: 'Steam at 120 °C', substance: 'water', Q: 3094, heater: 0, T: 120, phase: 'gas',
      say: 'Steam at 120 °C, the end of the model: 3094 J per gram added.' },
    { id: 'mystery', label: 'Mystery substance', substance: 'mystery', Q: 0, heater: 0, T: null, phase: 'solid',
      say: 'A mystery substance, starting as a solid. Its melting and boiling points are hidden: heat it and read them off the curve.' },
    { id: 'cooling', label: 'Cooling steam', substance: 'water', Q: 3094, heater: -50, T: 120, phase: 'gas',
      say: 'Steam at 120 °C with the heater taking out 50 J each second. Press Play to cool it.' }
  ].map(Object.freeze));
  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }

  global.StatesModel = {
    SUBSTANCES: SUBSTANCES, COMPARE_RATIO: COMPARE_RATIO, substance: substance, tempSpan: tempSpan, compareCheck: compareCheck, axisFor: axisFor,
    WATER: WATER, PMAX: PMAX, MARGIN: MARGIN, MYSTERY_RANGES: MYSTERY_RANGES,
    water: water, mystery: mystery, randomMargins: randomMargins, breakpoints: breakpoints, stateAt: stateAt, clampQ: clampQ, heat: heat,
    nextChange: nextChange, qForTemp: qForTemp, curve: curve, kelvin: kelvin, speedRatio: speedRatio,
    phaseName: phaseName, niceStep: niceStep, fmt1: fmt1, PRESETS: PRESETS, presetById: presetById
  };
})(typeof window !== 'undefined' ? window : globalThis);
