/* ab-data.js — the first 36 elements, for 143 Atom Builder (improvement list S13, AI-237).
   `window.AtomData`. Pure data: no DOM, no storage. Held by
   Tools/atom-builder/test/ab-model.test.mjs (npm run test:atom-builder).

   ONE ROW PER ELEMENT, Z 1 to 36 (periods 1 to 4; nothing heavier is on the page, and no
   lanthanide or actinide):
       z        atomic number: the number of protons, which is what makes it this element
       symbol, name
       mass     the atomic weight as IUPAC's abridged five-figure table gives it (CIAAW, standard
                atomic weights 2021). An average over the element's natural isotopes,
                which is why it is not a whole number. ARGON IS 39.95, NOT 39.948: since 2017
                IUPAC gives argon an interval, [39.792, 39.963], because its isotopes vary from
                place to place, and 39.95 (+/- 0.16) is its value in the abridged table. (The S13
                spec carried the older single value, 39.948.)
       family   one of FAMILIES' ids (below)
       shells   electrons in each shell of the NEUTRAL atom, innermost first. Shell 3 holds up
                to 18; in period 4 the fourth shell starts before the third is full, which is
                why K is [2,8,8,1] and Sc to Zn fill the third shell. Cr [2,8,13,1] and
                Cu [2,8,18,1] are the real exceptions (one electron moves in).
       commonN  neutrons in the element's most abundant natural isotope, so z + commonN is
                that isotope's mass number (carbon-12, chlorine-35, bromine-79, nickel-58).

   Families, as a middle-school table colours them: hydrogen is a nonmetal (never a metal); the
   metalloids are B, Si, Ge and As; Al and Ga are post-transition metals. Names are spelled as a
   US classroom spells them (aluminum, sulfur; IUPAC accepts both). */
(function (global) {
  'use strict';

  var FAMILIES = [
    { id: 'alkali', name: 'Alkali metals' },
    { id: 'alkaline-earth', name: 'Alkaline earth metals' },
    { id: 'transition', name: 'Transition metals' },
    { id: 'post-transition', name: 'Post-transition metals' },
    { id: 'metalloid', name: 'Metalloids' },
    { id: 'nonmetal', name: 'Nonmetals' },
    { id: 'halogen', name: 'Halogens' },
    { id: 'noble', name: 'Noble gases' }
  ];

  /* z, symbol, name, mass, family, shells, commonN */
  var ROWS = [
    [1, 'H', 'Hydrogen', 1.008, 'nonmetal', [1], 0],
    [2, 'He', 'Helium', 4.0026, 'noble', [2], 2],
    [3, 'Li', 'Lithium', 6.94, 'alkali', [2, 1], 4],
    [4, 'Be', 'Beryllium', 9.0122, 'alkaline-earth', [2, 2], 5],
    [5, 'B', 'Boron', 10.81, 'metalloid', [2, 3], 6],
    [6, 'C', 'Carbon', 12.011, 'nonmetal', [2, 4], 6],
    [7, 'N', 'Nitrogen', 14.007, 'nonmetal', [2, 5], 7],
    [8, 'O', 'Oxygen', 15.999, 'nonmetal', [2, 6], 8],
    [9, 'F', 'Fluorine', 18.998, 'halogen', [2, 7], 10],
    [10, 'Ne', 'Neon', 20.180, 'noble', [2, 8], 10],
    [11, 'Na', 'Sodium', 22.990, 'alkali', [2, 8, 1], 12],
    [12, 'Mg', 'Magnesium', 24.305, 'alkaline-earth', [2, 8, 2], 12],
    [13, 'Al', 'Aluminum', 26.982, 'post-transition', [2, 8, 3], 14],
    [14, 'Si', 'Silicon', 28.085, 'metalloid', [2, 8, 4], 14],
    [15, 'P', 'Phosphorus', 30.974, 'nonmetal', [2, 8, 5], 16],
    [16, 'S', 'Sulfur', 32.06, 'nonmetal', [2, 8, 6], 16],
    [17, 'Cl', 'Chlorine', 35.45, 'halogen', [2, 8, 7], 18],
    [18, 'Ar', 'Argon', 39.95, 'noble', [2, 8, 8], 22],
    [19, 'K', 'Potassium', 39.098, 'alkali', [2, 8, 8, 1], 20],
    [20, 'Ca', 'Calcium', 40.078, 'alkaline-earth', [2, 8, 8, 2], 20],
    [21, 'Sc', 'Scandium', 44.956, 'transition', [2, 8, 9, 2], 24],
    [22, 'Ti', 'Titanium', 47.867, 'transition', [2, 8, 10, 2], 26],
    [23, 'V', 'Vanadium', 50.942, 'transition', [2, 8, 11, 2], 28],
    [24, 'Cr', 'Chromium', 51.996, 'transition', [2, 8, 13, 1], 28],
    [25, 'Mn', 'Manganese', 54.938, 'transition', [2, 8, 13, 2], 30],
    [26, 'Fe', 'Iron', 55.845, 'transition', [2, 8, 14, 2], 30],
    [27, 'Co', 'Cobalt', 58.933, 'transition', [2, 8, 15, 2], 32],
    [28, 'Ni', 'Nickel', 58.693, 'transition', [2, 8, 16, 2], 30],
    [29, 'Cu', 'Copper', 63.546, 'transition', [2, 8, 18, 1], 34],
    [30, 'Zn', 'Zinc', 65.38, 'transition', [2, 8, 18, 2], 34],
    [31, 'Ga', 'Gallium', 69.723, 'post-transition', [2, 8, 18, 3], 38],
    [32, 'Ge', 'Germanium', 72.630, 'metalloid', [2, 8, 18, 4], 42],
    [33, 'As', 'Arsenic', 74.922, 'metalloid', [2, 8, 18, 5], 42],
    [34, 'Se', 'Selenium', 78.971, 'nonmetal', [2, 8, 18, 6], 46],
    [35, 'Br', 'Bromine', 79.904, 'halogen', [2, 8, 18, 7], 44],
    [36, 'Kr', 'Krypton', 83.798, 'noble', [2, 8, 18, 8], 48]
  ];

  var ELEMENTS = ROWS.map(function (r) {
    return Object.freeze({ z: r[0], symbol: r[1], name: r[2], mass: r[3], family: r[4], shells: Object.freeze(r[5].slice()), commonN: r[6] });
  });

  function byZ(z) { return ELEMENTS[z - 1] || null; }
  function bySymbol(sym) {
    for (var i = 0; i < ELEMENTS.length; i++) if (ELEMENTS[i].symbol === sym) return ELEMENTS[i];
    return null;
  }
  function family(id) {
    for (var i = 0; i < FAMILIES.length; i++) if (FAMILIES[i].id === id) return FAMILIES[i];
    return null;
  }

  global.AtomData = Object.freeze({
    ELEMENTS: Object.freeze(ELEMENTS),
    FAMILIES: Object.freeze(FAMILIES.map(function (f) { return Object.freeze(f); })),
    byZ: byZ, bySymbol: bySymbol, family: family
  });
})(typeof window !== 'undefined' ? window : globalThis);
