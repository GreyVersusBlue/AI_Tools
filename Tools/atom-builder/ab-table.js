/* ab-table.js — all 118 elements, for 143 Atom Builder's Table and Valence views (wishlist WS15, AI-493).
   `window.PeriodicTable`. Pure data and arithmetic: no DOM, no storage. Held by
   Tools/atom-builder/test/ab-table.test.mjs (npm run test:atom-table). The Bohr builder stays at Z 1 to 36 on
   ab-data.js (AtomData); this file never changes it, and rows 1 to 36 agree with it by test.

   THE VALUES ARE THE PRODUCT. Each came from a named table, fetched on 2026-12-24 (the fetched copies, with their
   addresses, were compared with this file by script before it landed). None is from memory alone.

     mass        massText. CIAAW's ABRIDGED standard atomic weights (https://ciaaw.org/abridged-atomic-weights.htm,
                 "Atomic Weights 2021" with the 2024 revisions of Zr, Gd and Lu), five figures, as ab-data.js has them
                 (rows 1 to 36 keep ab-data's own text: hydrogen 1.008, argon 39.95 with its interval, neon 20.180).
                 NO STANDARD WEIGHT, so a number in SQUARE BRACKETS: technetium, promethium, polonium to actinium,
                 neptunium to oganesson have no stable isotope and CIAAW gives them no standard atomic weight. The
                 bracketed number is the MASS NUMBER (protons + neutrons) of the longest-lived isotope known, taken from
                 CIAAW's own compilation (https://ciaaw.org/radioactive-elements.htm, "the 2026 Nubase Evaluation"). Where
                 that table lists several isotopes of an element (their half-lives overlap within the measurement's
                 uncertainty: Tc, Lr, Sg, Bh, Hs, Mt, Ds, Cn, Nh, Fl, Lv) this file takes the one with the longest half-life as
                 listed; it is a convention, and a bracketed number is never a weight to compute with.
     radius_pm   ONE set for the whole table: the COVALENT RADIUS of Cordero, Gomez, Platero-Prats, Reves, Echeverria,
                 Cremades, Barragan and Alvarez, "Covalent radii revisited", Dalton Trans. 2008, 2832-2838
                 (doi 10.1039/b801115j). It is a bond length shared out between the two bonded atoms, from a survey of a great many crystal
                 structures: roughly half the distance between the nuclei of two bonded atoms, the size an atom has in a molecule. Hydrogen
                 31 pm, cesium 244 pm. It exists for Z 1 to 96: null (no value) for 97 and up, where nobody has measured
                 it. Where the paper gives more than one (carbon sp3 76, sp2 73, sp 69; manganese, iron and cobalt low spin
                 and high spin) this file takes the first: carbon sp3, low spin. Read from Wikipedia's "Covalent radius"
                 table of that paper and from periodictable.com's; the two agree for all 96 but boron (84 in the paper,
                 85 on periodictable.com: 84). Rounded to whole picometres, as the paper prints them.
     en_pauling  Electronegativity on Pauling's scale (the values as Allred revised them in 1961, the set WebElements and most
                 school charts print), read from the first column of Wikipedia's "Electronegativities of the elements (data
                 page)" and from PubChem's periodic table. (Its CRC Handbook column differs for a few heavy elements: W 1.7,
                 Pb 1.8 and Au 2.4 there; this table keeps the school set.) A value is shipped only where BOTH have the
                 same number; null otherwise, which is a rule about the sources, not a claim that no one ever gave one. So null: the noble gases helium,
                 neon, argon and radon (no value); promethium, europium, terbium and ytterbium (one source gives 1.1, the
                 other none); francium and lawrencium (the other way round); and 104 to 118. Americium to nobelium are 1.3
                 in both: Pauling's rough estimate. Always shown to two decimals (1.90, 2.20), one look for every tile, heading and sentence; a trailing zero adds no precision and the sources print some values with one.
     ie1_kJmol   First ionization energy of the NEUTRAL atom: NIST Atomic Spectra Database, "Ionization Energies"
                 (https://physics.nist.gov/cgi-bin/ASD/ie.pl, ion charge 0, Z 1 to 103), in electron-volts, times
                 96.485 332 12 kJ/mol per eV, rounded to whole kJ/mol. Null for 104 to 118 (NIST has none). NIST prints
                 the value for praseodymium, protactinium, fermium and mendelevium in brackets, an estimate: these four
                 carry `ie1Estimate`.
     "no value"  null is NEVER 0 and never a guess: the page draws it with its own pattern and says "no value".

   FAMILIES, one choice for each disputed one (the others follow ab-data.js: hydrogen is a nonmetal, never a metal;
   B, Si, Ge, As are metalloids, so Sb and Te are too; Al and Ga are post-transition metals; names as a US classroom
   spells them): helium is in group 18 and a noble gas. Group 12 (zinc, cadmium, mercury) is TRANSITION METALS, as zinc is
   in ab-data.js. Polonium is a post-transition metal. Astatine is a halogen (its group) and counts as a nonmetal for the
   metal / metalloid / nonmetal map, though little is known of it. Lanthanum to lutetium (57 to 71) are the LANTHANIDES and
   actinium to lawrencium (89 to 103) the ACTINIDES, each a full row of 15 below the table; GROUP 3 HOLDS SCANDIUM AND
   YTTRIUM AND A MARKER (57 to 71, 89 to 103) in periods 6 and 7, as in many textbooks. The IUPAC 2021 recommendation puts
   lutetium and lawrencium in group 3 instead; this table does not follow it, so neither La nor Lu is "in" group 3.
   Rutherfordium to hassium (104 to 108) are transition metals by their group; ELEMENTS 109 TO 118 ARE THE FAMILY
   'unknown' ("properties not known"): too few atoms have ever been made to say what they are like, and `metallic` is
   null for them.

   LAYOUT: `row` 1 to 7 is the period, row 8 the lanthanides and row 9 the actinides (the two rows below the table);
   `col` 1 to 18. A main-group or transition element's col is its group; La to Lu sit in cols 3 to 17 of row 8, Ac to Lr in
   cols 3 to 17 of row 9; `group` is null for them. The marker cells in (row 6, col 3) and (row 7, col 3) are MARKERS.

   VALENCE DOTS (the Valence view, Z 1 to 20): `valenceOf(z)` is the number of electrons in the outer shell (the last
   number of ab-data.js's `shells`, held by test): the group number for groups 1 and 2, the group number minus 10 for 13 to 18,
   and 2 for helium, whose only shell is full at two. `dotsFor(n)` places them as a school Lewis diagram does: one dot on
   each of the four sides (top, right, bottom, left) before any side gets a second. THAT IS A DRAWING RULE, not where the
   electrons are. Helium alone is drawn as a pair on one side (its shell is one full pair); some books also draw a
   pair for beryllium, magnesium and calcium: this file keeps one rule.

   TRENDS: one numeric key per trend (seven steps, light to dark, `edges` are the values where each later step
   starts) and one rounding rule each: radius whole pm; electronegativity two decimals; ionization energy whole kJ/mol. */
(function (global) {
  'use strict';

  /* the families; `one` is a member of it, for a spoken label; `metallic` is the class for the metal / metalloid / nonmetal
     map (null where it is not known); `fill` is the color the table draws it in: light enough for dark text (held by
     test). Its pattern (hatching) is the page's, by the same id */
  var FAMILIES = [
    { id: 'alkali', name: 'Alkali metals', one: 'alkali metal', metallic: 'metal', fill: '#f6c6c0' },
    { id: 'alkaline-earth', name: 'Alkaline earth metals', one: 'alkaline earth metal', metallic: 'metal', fill: '#f8d9a8' },
    { id: 'transition', name: 'Transition metals', one: 'transition metal', metallic: 'metal', fill: '#efe39a' },
    { id: 'post-transition', name: 'Post-transition metals', one: 'post-transition metal', metallic: 'metal', fill: '#cbe5bb' },
    { id: 'lanthanide', name: 'Lanthanides', one: 'lanthanide', metallic: 'metal', fill: '#e6cfae' },
    { id: 'actinide', name: 'Actinides', one: 'actinide', metallic: 'metal', fill: '#d3cbc2' },
    { id: 'metalloid', name: 'Metalloids', one: 'metalloid', metallic: 'metalloid', fill: '#b9e1db' },
    { id: 'nonmetal', name: 'Nonmetals', one: 'nonmetal', metallic: 'nonmetal', fill: '#c6daf3' },
    { id: 'halogen', name: 'Halogens', one: 'halogen', metallic: 'nonmetal', fill: '#dccdf0' },
    { id: 'noble', name: 'Noble gases', one: 'noble gas', metallic: 'nonmetal', fill: '#f0cbe2' },
    { id: 'unknown', name: 'Properties not known', one: 'family not known', metallic: null, fill: '#ffffff' }
  ];

  /* z, symbol, name, mass text, family, period, group (null for the two f-rows), radius pm, electronegativity,
     first ionization energy kJ/mol, [1 = NIST gives this ionization energy in brackets, an estimate] */
  var ROWS = [
    [1,   'H',  'Hydrogen',       '1.008',   'nonmetal',        1, 1,    31,   2.2,  1312],
    [2,   'He', 'Helium',         '4.0026',  'noble',           1, 18,   28,   null, 2372],
    [3,   'Li', 'Lithium',        '6.94',    'alkali',          2, 1,    128,  0.98, 520],
    [4,   'Be', 'Beryllium',      '9.0122',  'alkaline-earth',  2, 2,    96,   1.57, 900],
    [5,   'B',  'Boron',          '10.81',   'metalloid',       2, 13,   84,   2.04, 801],
    [6,   'C',  'Carbon',         '12.011',  'nonmetal',        2, 14,   76,   2.55, 1086],
    [7,   'N',  'Nitrogen',       '14.007',  'nonmetal',        2, 15,   71,   3.04, 1402],
    [8,   'O',  'Oxygen',         '15.999',  'nonmetal',        2, 16,   66,   3.44, 1314],
    [9,   'F',  'Fluorine',       '18.998',  'halogen',         2, 17,   57,   3.98, 1681],
    [10,  'Ne', 'Neon',           '20.180',  'noble',           2, 18,   58,   null, 2081],
    [11,  'Na', 'Sodium',         '22.990',  'alkali',          3, 1,    166,  0.93, 496],
    [12,  'Mg', 'Magnesium',      '24.305',  'alkaline-earth',  3, 2,    141,  1.31, 738],
    [13,  'Al', 'Aluminum',       '26.982',  'post-transition', 3, 13,   121,  1.61, 578],
    [14,  'Si', 'Silicon',        '28.085',  'metalloid',       3, 14,   111,  1.9,  787],
    [15,  'P',  'Phosphorus',     '30.974',  'nonmetal',        3, 15,   107,  2.19, 1012],
    [16,  'S',  'Sulfur',         '32.06',   'nonmetal',        3, 16,   105,  2.58, 1000],
    [17,  'Cl', 'Chlorine',       '35.45',   'halogen',         3, 17,   102,  3.16, 1251],
    [18,  'Ar', 'Argon',          '39.95',   'noble',           3, 18,   106,  null, 1521],
    [19,  'K',  'Potassium',      '39.098',  'alkali',          4, 1,    203,  0.82, 419],
    [20,  'Ca', 'Calcium',        '40.078',  'alkaline-earth',  4, 2,    176,  1,    590],
    [21,  'Sc', 'Scandium',       '44.956',  'transition',      4, 3,    170,  1.36, 633],
    [22,  'Ti', 'Titanium',       '47.867',  'transition',      4, 4,    160,  1.54, 659],
    [23,  'V',  'Vanadium',       '50.942',  'transition',      4, 5,    153,  1.63, 651],
    [24,  'Cr', 'Chromium',       '51.996',  'transition',      4, 6,    139,  1.66, 653],
    [25,  'Mn', 'Manganese',      '54.938',  'transition',      4, 7,    139,  1.55, 717],
    [26,  'Fe', 'Iron',           '55.845',  'transition',      4, 8,    132,  1.83, 762],
    [27,  'Co', 'Cobalt',         '58.933',  'transition',      4, 9,    126,  1.88, 760],
    [28,  'Ni', 'Nickel',         '58.693',  'transition',      4, 10,   124,  1.91, 737],
    [29,  'Cu', 'Copper',         '63.546',  'transition',      4, 11,   132,  1.9,  745],
    [30,  'Zn', 'Zinc',           '65.38',   'transition',      4, 12,   122,  1.65, 906],
    [31,  'Ga', 'Gallium',        '69.723',  'post-transition', 4, 13,   122,  1.81, 579],
    [32,  'Ge', 'Germanium',      '72.630',  'metalloid',       4, 14,   120,  2.01, 762],
    [33,  'As', 'Arsenic',        '74.922',  'metalloid',       4, 15,   119,  2.18, 944],
    [34,  'Se', 'Selenium',       '78.971',  'nonmetal',        4, 16,   120,  2.55, 941],
    [35,  'Br', 'Bromine',        '79.904',  'halogen',         4, 17,   120,  2.96, 1140],
    [36,  'Kr', 'Krypton',        '83.798',  'noble',           4, 18,   116,  3,    1351],
    [37,  'Rb', 'Rubidium',       '85.468',  'alkali',          5, 1,    220,  0.82, 403],
    [38,  'Sr', 'Strontium',      '87.62',   'alkaline-earth',  5, 2,    195,  0.95, 549],
    [39,  'Y',  'Yttrium',        '88.906',  'transition',      5, 3,    190,  1.22, 600],
    [40,  'Zr', 'Zirconium',      '91.222',  'transition',      5, 4,    175,  1.33, 640],
    [41,  'Nb', 'Niobium',        '92.906',  'transition',      5, 5,    164,  1.6,  652],
    [42,  'Mo', 'Molybdenum',     '95.95',   'transition',      5, 6,    154,  2.16, 684],
    [43,  'Tc', 'Technetium',     '[97]',    'transition',      5, 7,    147,  1.9,  687],
    [44,  'Ru', 'Ruthenium',      '101.07',  'transition',      5, 8,    146,  2.2,  710],
    [45,  'Rh', 'Rhodium',        '102.91',  'transition',      5, 9,    142,  2.28, 720],
    [46,  'Pd', 'Palladium',      '106.42',  'transition',      5, 10,   139,  2.2,  804],
    [47,  'Ag', 'Silver',         '107.87',  'transition',      5, 11,   145,  1.93, 731],
    [48,  'Cd', 'Cadmium',        '112.41',  'transition',      5, 12,   144,  1.69, 868],
    [49,  'In', 'Indium',         '114.82',  'post-transition', 5, 13,   142,  1.78, 558],
    [50,  'Sn', 'Tin',            '118.71',  'post-transition', 5, 14,   139,  1.96, 709],
    [51,  'Sb', 'Antimony',       '121.76',  'metalloid',       5, 15,   139,  2.05, 831],
    [52,  'Te', 'Tellurium',      '127.60',  'metalloid',       5, 16,   138,  2.1,  869],
    [53,  'I',  'Iodine',         '126.90',  'halogen',         5, 17,   139,  2.66, 1008],
    [54,  'Xe', 'Xenon',          '131.29',  'noble',           5, 18,   140,  2.6,  1170],
    [55,  'Cs', 'Cesium',         '132.91',  'alkali',          6, 1,    244,  0.79, 376],
    [56,  'Ba', 'Barium',         '137.33',  'alkaline-earth',  6, 2,    215,  0.89, 503],
    [57,  'La', 'Lanthanum',      '138.91',  'lanthanide',      6, null, 207,  1.1,  538],
    [58,  'Ce', 'Cerium',         '140.12',  'lanthanide',      6, null, 204,  1.12, 534],
    [59,  'Pr', 'Praseodymium',   '140.91',  'lanthanide',      6, null, 203,  1.13, 528, 1],
    [60,  'Nd', 'Neodymium',      '144.24',  'lanthanide',      6, null, 201,  1.14, 533],
    [61,  'Pm', 'Promethium',     '[145]',   'lanthanide',      6, null, 199,  null, 539],
    [62,  'Sm', 'Samarium',       '150.36',  'lanthanide',      6, null, 198,  1.17, 545],
    [63,  'Eu', 'Europium',       '151.96',  'lanthanide',      6, null, 198,  null, 547],
    [64,  'Gd', 'Gadolinium',     '157.25',  'lanthanide',      6, null, 196,  1.2,  593],
    [65,  'Tb', 'Terbium',        '158.93',  'lanthanide',      6, null, 194,  null, 566],
    [66,  'Dy', 'Dysprosium',     '162.50',  'lanthanide',      6, null, 192,  1.22, 573],
    [67,  'Ho', 'Holmium',        '164.93',  'lanthanide',      6, null, 192,  1.23, 581],
    [68,  'Er', 'Erbium',         '167.26',  'lanthanide',      6, null, 189,  1.24, 589],
    [69,  'Tm', 'Thulium',        '168.93',  'lanthanide',      6, null, 190,  1.25, 597],
    [70,  'Yb', 'Ytterbium',      '173.05',  'lanthanide',      6, null, 187,  null, 603],
    [71,  'Lu', 'Lutetium',       '174.97',  'lanthanide',      6, null, 187,  1.27, 524],
    [72,  'Hf', 'Hafnium',        '178.49',  'transition',      6, 4,    175,  1.3,  659],
    [73,  'Ta', 'Tantalum',       '180.95',  'transition',      6, 5,    170,  1.5,  728],
    [74,  'W',  'Tungsten',       '183.84',  'transition',      6, 6,    162,  2.36, 759],
    [75,  'Re', 'Rhenium',        '186.21',  'transition',      6, 7,    151,  1.9,  756],
    [76,  'Os', 'Osmium',         '190.23',  'transition',      6, 8,    144,  2.2,  814],
    [77,  'Ir', 'Iridium',        '192.22',  'transition',      6, 9,    141,  2.2,  865],
    [78,  'Pt', 'Platinum',       '195.08',  'transition',      6, 10,   136,  2.28, 864],
    [79,  'Au', 'Gold',           '196.97',  'transition',      6, 11,   136,  2.54, 890],
    [80,  'Hg', 'Mercury',        '200.59',  'transition',      6, 12,   132,  2,    1007],
    [81,  'Tl', 'Thallium',       '204.38',  'post-transition', 6, 13,   145,  1.62, 589],
    [82,  'Pb', 'Lead',           '207.2',   'post-transition', 6, 14,   146,  2.33, 716],
    [83,  'Bi', 'Bismuth',        '208.98',  'post-transition', 6, 15,   148,  2.02, 703],
    [84,  'Po', 'Polonium',       '[209]',   'post-transition', 6, 16,   140,  2,    812],
    [85,  'At', 'Astatine',       '[210]',   'halogen',         6, 17,   150,  2.2,  899],
    [86,  'Rn', 'Radon',          '[222]',   'noble',           6, 18,   150,  null, 1037],
    [87,  'Fr', 'Francium',       '[223]',   'alkali',          7, 1,    260,  null, 393],
    [88,  'Ra', 'Radium',         '[226]',   'alkaline-earth',  7, 2,    221,  0.9,  509],
    [89,  'Ac', 'Actinium',       '[227]',   'actinide',        7, null, 215,  1.1,  519],
    [90,  'Th', 'Thorium',        '232.04',  'actinide',        7, null, 206,  1.3,  609],
    [91,  'Pa', 'Protactinium',   '231.04',  'actinide',        7, null, 200,  1.5,  568, 1],
    [92,  'U',  'Uranium',        '238.03',  'actinide',        7, null, 196,  1.38, 598],
    [93,  'Np', 'Neptunium',      '[237]',   'actinide',        7, null, 190,  1.36, 605],
    [94,  'Pu', 'Plutonium',      '[244]',   'actinide',        7, null, 187,  1.28, 581],
    [95,  'Am', 'Americium',      '[243]',   'actinide',        7, null, 180,  1.3,  576],
    [96,  'Cm', 'Curium',         '[247]',   'actinide',        7, null, 169,  1.3,  578],
    [97,  'Bk', 'Berkelium',      '[247]',   'actinide',        7, null, null, 1.3,  598],
    [98,  'Cf', 'Californium',    '[251]',   'actinide',        7, null, null, 1.3,  606],
    [99,  'Es', 'Einsteinium',    '[252]',   'actinide',        7, null, null, 1.3,  614],
    [100, 'Fm', 'Fermium',        '[257]',   'actinide',        7, null, null, 1.3,  627, 1],
    [101, 'Md', 'Mendelevium',    '[258]',   'actinide',        7, null, null, 1.3,  635, 1],
    [102, 'No', 'Nobelium',       '[259]',   'actinide',        7, null, null, 1.3,  639],
    [103, 'Lr', 'Lawrencium',     '[266]',   'actinide',        7, null, null, null, 479],
    [104, 'Rf', 'Rutherfordium',  '[267]',   'transition',      7, 4,    null, null, null],
    [105, 'Db', 'Dubnium',        '[268]',   'transition',      7, 5,    null, null, null],
    [106, 'Sg', 'Seaborgium',     '[269]',   'transition',      7, 6,    null, null, null],
    [107, 'Bh', 'Bohrium',        '[270]',   'transition',      7, 7,    null, null, null],
    [108, 'Hs', 'Hassium',        '[271]',   'transition',      7, 8,    null, null, null],
    [109, 'Mt', 'Meitnerium',     '[276]',   'unknown',         7, 9,    null, null, null],
    [110, 'Ds', 'Darmstadtium',   '[282]',   'unknown',         7, 10,   null, null, null],
    [111, 'Rg', 'Roentgenium',    '[282]',   'unknown',         7, 11,   null, null, null],
    [112, 'Cn', 'Copernicium',    '[286]',   'unknown',         7, 12,   null, null, null],
    [113, 'Nh', 'Nihonium',       '[286]',   'unknown',         7, 13,   null, null, null],
    [114, 'Fl', 'Flerovium',      '[291]',   'unknown',         7, 14,   null, null, null],
    [115, 'Mc', 'Moscovium',      '[286]',   'unknown',         7, 15,   null, null, null],
    [116, 'Lv', 'Livermorium',    '[293]',   'unknown',         7, 16,   null, null, null],
    [117, 'Ts', 'Tennessine',     '[294]',   'unknown',         7, 17,   null, null, null],
    [118, 'Og', 'Oganesson',      '[295]',   'unknown',         7, 18,   null, null, null]
  ];

  var F_ROW_FIRST = { 8: 57, 9: 89 };      /* the first element of each of the two rows below the table */

  var ELEMENTS = ROWS.map(function (r) {
    var z = r[0], fam = r[4];
    var lan = z >= 57 && z <= 71, act = z >= 89 && z <= 103;
    var row = lan ? 8 : act ? 9 : r[5];
    var col = lan ? 3 + (z - 57) : act ? 3 + (z - 89) : r[6];
    var f = null;
    for (var i = 0; i < FAMILIES.length; i++) if (FAMILIES[i].id === fam) f = FAMILIES[i];
    var bracket = r[3].charAt(0) === '[';
    var obj = {
      z: z, symbol: r[1], name: r[2],
      mass: parseFloat(bracket ? r[3].slice(1, -1) : r[3]), massText: r[3], massKind: bracket ? 'longest-lived' : 'standard',
      family: fam, period: r[5], group: r[6], row: row, col: col,
      radius_pm: r[7], en_pauling: r[8], ie1_kJmol: r[9], ie1Estimate: r[10] === 1,
      metallic: f.metallic
    };
    return Object.freeze(obj);
  });

  var MARKERS = Object.freeze([
    Object.freeze({ row: 6, col: 3, text: '57–71', sub: 'La–Lu', below: 8 }),
    Object.freeze({ row: 7, col: 3, text: '89–103', sub: 'Ac–Lr', below: 9 })
  ]);

  function byZ(z) { return ELEMENTS[z - 1] || null; }
  function bySymbol(sym) {
    for (var i = 0; i < ELEMENTS.length; i++) if (ELEMENTS[i].symbol === sym) return ELEMENTS[i];
    return null;
  }
  function family(id) {
    for (var i = 0; i < FAMILIES.length; i++) if (FAMILIES[i].id === id) return FAMILIES[i];
    return null;
  }
  /* the element drawn at a place in the layout, or null (a gap, a marker) */
  function at(row, col) {
    for (var i = 0; i < ELEMENTS.length; i++) if (ELEMENTS[i].row === row && ELEMENTS[i].col === col) return ELEMENTS[i];
    return null;
  }

  /* ── colour: a sequential ramp, light to dark in greyscale too, and text on every shade at 4.5:1 or more ── */
  var INK = '#1f2430', WHITE = '#ffffff';
  var RAMP = ['#ffffcc', '#c7e9b4', '#7fcdbb', '#41b6c4', '#2f9ac9', '#225ea8', '#0c2c84'];
  var CATEGORY_FILLS = { metal: '#c3d3ea', metalloid: '#f3d77f', nonmetal: '#dff0d8' };
  var NO_VALUE_FILL = '#ffffff';

  function rgb(hex) { return [1, 3, 5].map(function (i) { return parseInt(hex.slice(i, i + 2), 16) / 255; }); }
  function luminance(hex) {
    var c = rgb(hex).map(function (v) { return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrast(a, b) {
    var la = luminance(a), lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }
  /* the text colour that reads best on a fill */
  function textOn(hex) { return contrast(INK, hex) >= contrast(WHITE, hex) ? INK : WHITE; }

  /* ── trends ── */
  function rangeText(edges, decimals, i) {
    function f(v) { return decimals ? v.toFixed(decimals) : String(v); }
    var step = decimals ? Math.pow(10, -decimals) : 1;
    if (i === 0) return 'under ' + f(edges[0]);
    if (i === edges.length) return f(edges[edges.length - 1]) + ' and up';
    return f(edges[i - 1]) + ' to ' + f(Math.round((edges[i] - step) * 100) / 100);
  }
  var TRENDS = [
    { id: 'family', label: 'Family', kind: 'family' },
    { id: 'radius', label: 'Atomic radius', kind: 'number', key: 'radius_pm', unit: 'pm', decimals: 0, edges: [100, 125, 140, 160, 190, 220],
      title: 'Covalent radius, pm', word: 'Covalent radius' },
    { id: 'en', label: 'Electronegativity', kind: 'number', key: 'en_pauling', unit: '', decimals: 2, edges: [1, 1.3, 1.6, 2, 2.5, 3],
      title: 'Electronegativity (Pauling)', word: 'Electronegativity' },
    { id: 'ie', label: 'First ionization energy', kind: 'number', key: 'ie1_kJmol', unit: 'kJ/mol', decimals: 0, edges: [500, 600, 700, 800, 1000, 1400],
      title: 'First ionization energy, kJ/mol', word: 'First ionization energy' },
    { id: 'metallic', label: 'Metal, metalloid, nonmetal', kind: 'category', key: 'metallic', cats: ['metal', 'metalloid', 'nonmetal'],
      title: 'Metal, metalloid or nonmetal', word: 'Class' }
  ];
  TRENDS.forEach(function (t) {
    if (t.kind === 'number') t.labels = t.edges.concat([null]).map(function (e, i) { return rangeText(t.edges, t.decimals, i); });
  });
  function trend(id) {
    for (var i = 0; i < TRENDS.length; i++) if (TRENDS[i].id === id) return TRENDS[i];
    return null;
  }
  /* the element's value for a trend: a number, a string (the class), or null for "no value" */
  function valueOf(e, id) {
    var t = trend(id);
    if (!t || t.kind === 'family') return null;
    var v = e[t.key];
    return v === undefined ? null : v;
  }
  /* the value as the page prints it: one rounding rule per trend; "no value" for null */
  function formatValue(id, v) {
    var t = trend(id);
    if (v === null || v === undefined) return 'no value';
    if (t.kind === 'category') return String(v);
    return t.decimals ? v.toFixed(t.decimals) : String(v);
  }
  function formatWithUnit(id, v) {
    var t = trend(id), s = formatValue(id, v);
    return v === null || v === undefined || !t.unit ? s : s + ' ' + t.unit;
  }
  /* which step of the key a value falls in: 0 to 6 for a number, 0 to 2 for a class, -1 for no value */
  function binOf(id, v) {
    var t = trend(id);
    if (v === null || v === undefined) return -1;
    if (t.kind === 'category') return t.cats.indexOf(v);
    var n = 0;
    for (var i = 0; i < t.edges.length; i++) if (v >= t.edges[i]) n = i + 1;
    return n;
  }
  /* the fill of a cell under a trend (the family's for 'family') */
  function fillFor(e, id) {
    var t = trend(id);
    if (t.kind === 'family') return family(e.family).fill;
    var b = binOf(id, valueOf(e, id));
    if (b < 0) return NO_VALUE_FILL;
    return t.kind === 'category' ? CATEGORY_FILLS[t.cats[b]] : RAMP[b];
  }
  /* what is said of one element, once: "Iron, 26, transition metal, electronegativity 1.83" */
  function spoken(e, id) {
    var t = trend(id), s = e.name + ', ' + e.z + ', ' + family(e.family).one;
    if (t.kind === 'family') return s;
    var v = valueOf(e, id);
    if (t.kind === 'category') return s + (v === null ? ', no class known' : ', ' + v);
    return s + ', ' + t.word.toLowerCase() + ' ' + (v === null ? 'no value' : formatWithUnit(id, v));
  }
  /* how the mass reads on a line: "55.845 u", "[97], the mass number of its longest-lived isotope" */
  function massWords(e) {
    return e.massKind === 'standard' ? e.massText + ' u' : e.massText + ' (mass number of the longest-lived isotope)';
  }
  /* the mass on a tile: one decimal place, a bracketed number as it is */
  function massShort(e) {
    return e.massKind === 'standard' ? e.mass.toFixed(1) : e.massText;
  }

  /* trend words: "in general", with the known exceptions visible in the numbers above (held by test against the data) */
  var SENTENCES = {
    family: 'Color and pattern both show the family. Choices here: hydrogen is a nonmetal; zinc, cadmium and mercury are transition metals; polonium is a post-transition metal, astatine a halogen; elements 109 to 118 are shown as "properties not known".',
    radius: 'In general, radius shrinks across a period and grows down a main group. Exception: argon (106 pm) is larger than chlorine (102 pm). Transition metals barely grow after period 5: hafnium (175 pm) matches zirconium (175 pm), gold (136 pm) is smaller than silver (145 pm). No value from berkelium (97) on.',
    en: 'In general, electronegativity rises across a period and falls down a main group. Fluorine is highest (3.98), cesium lowest of those shown (0.79). Exceptions show in the numbers: gallium (1.81) is higher than aluminum (1.61), and zinc (1.65) is lower than copper (1.90). Some elements have no value.',
    ie: 'In general, first ionization energy rises across a period and falls down a main group. Exceptions show in the numbers: boron (801) is lower than beryllium (900) and oxygen (1314) lower than nitrogen (1402), and period 3 dips the same way. Francium (393) is higher than cesium (376).',
    metallic: 'Metals fill the left and middle of the table, nonmetals the upper right, and the metalloids (B, Si, Ge, As, Sb, Te) sit on the staircase between. Hydrogen is a nonmetal though it is in group 1. Elements 109 to 118 have no class: their properties are not known.'
  };

  /* the one sentence and one exception the fullscreen table has room for at 24 px; the whole of it is SENTENCES, on the page under the table */
  var SHORT = {
    family: 'Color and pattern both show the family.',
    radius: 'In general, radius shrinks across a period, grows down a main group; exception: argon (106 pm) is larger than chlorine (102 pm).',
    en: 'In general, electronegativity rises across a period, falls down a main group; exception: gallium (1.81) is higher than aluminum (1.61).',
    ie: 'In general, ionization energy rises across a period, falls down a main group; exception: boron (801) is lower than beryllium (900).',
    metallic: 'Metals fill the left and middle, nonmetals the upper right, and metalloids the staircase between them.'
  };

  /* ── valence electrons and Lewis dots (Z 1 to 20) ── */
  function valenceOf(z) {
    var e = byZ(z);
    if (!e) return null;
    if (z === 2) return 2;
    if (e.group === 1 || e.group === 2) return e.group;
    if (e.group >= 13 && e.group <= 18) return e.group - 10;
    return null;
  }
  /* [top, right, bottom, left]: one on each side first, then a second on the sides in the same order; helium a pair on top */
  function dotsFor(n, z) {
    var sides = [0, 0, 0, 0];
    if (z === 2) { sides[0] = n; return sides; }
    for (var i = 0; i < n; i++) sides[i % 4]++;
    return sides;
  }

  global.PeriodicTable = Object.freeze({
    ELEMENTS: Object.freeze(ELEMENTS),
    FAMILIES: Object.freeze(FAMILIES.map(function (f) { return Object.freeze(f); })),
    TRENDS: Object.freeze(TRENDS), MARKERS: MARKERS,
    RAMP: Object.freeze(RAMP), CATEGORY_FILLS: Object.freeze(CATEGORY_FILLS), NO_VALUE_FILL: NO_VALUE_FILL, INK: INK, WHITE: WHITE,
    SENTENCES: Object.freeze(SENTENCES), SHORT: Object.freeze(SHORT), F_ROW_FIRST: F_ROW_FIRST,
    byZ: byZ, bySymbol: bySymbol, family: family, at: at, trend: trend,
    valueOf: valueOf, formatValue: formatValue, formatWithUnit: formatWithUnit, binOf: binOf, fillFor: fillFor,
    spoken: spoken, massWords: massWords, massShort: massShort,
    luminance: luminance, contrast: contrast, textOn: textOn,
    valenceOf: valenceOf, dotsFor: dotsFor
  });
})(typeof window !== 'undefined' ? window : globalThis);
