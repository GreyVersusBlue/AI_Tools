/* td-generate.js — 122 Tape Diagram Builder's seeded practice problems and worksheets. `TapeGen`.
   Pure: no DOM, no storage. Needs TapeModel (td-core.js) and Rng (_shared/rng.js). (WM25, AI-479.)

     TapeGen.KINDS                 [{ id, name }]: ratio, partwhole, comparison, percent, fraction
     TapeGen.make(kind, rng, opts) one problem; kind 'any' lets the rng choose the kind
     TapeGen.fromSeed(kind, seed)  make(kind, Rng.make(seed)): the same seed is the same problem
     TapeGen.sheet({ seed, count, kinds })   count problems that read as one worksheet
     TapeGen.checkSheet(problems, kinds)     the no-pattern test the sheet builder uses (also in the tests)

   A problem is { kind, variant, theme, text, model, ask, answer, steps, props, nums }:
     model    a td-core model (problem text, tapes, bracket, the one known amount), clean and solvable
     ask      where the question mark goes: { tape, seg } one part, { tape, seg: null } one whole tape,
              or { total: true } the bracket round the total
     answer   { n, text, line }: the whole number (dollars for money), "25 blue marbles" or "$45", "Answer: ..."
     steps    the key's working, every line plain arithmetic the test re-evaluates
     props    { askMode: 'whole' | 'first' | 'second', bigFirst }: what the sheet balances
   Every problem is built from the answer up (a unit value is chosen, every amount is a whole multiple of
   it), and finish() checks that TapeModel.solve() gives that same whole number at the asked place; a
   candidate that fails any rule (answer under 2, answer among the numbers in the text, a label too wide
   for its part) is dropped and the build tried again. The model never holds the answer: the answer is
   worked out by solve(). Money is whole dollars. Nobody's gender is named: a name or "they". */
(function (root) {
  'use strict';
  var M = root.TapeModel, R = root.Rng;

  var KINDS = [
    { id: 'ratio', name: 'Ratio' },
    { id: 'partwhole', name: 'Part and whole' },
    { id: 'comparison', name: 'Comparison' },
    { id: 'percent', name: 'Percent' },
    { id: 'fraction', name: 'Fraction of' }
  ];

  var NAMES = ['Ana', 'Ben', 'Carlos', 'Dev', 'Elena', 'Farid', 'Grace', 'Hana', 'Ivan', 'Jada', 'Kenji', 'Lena',
    'Mateo', 'Nia', 'Omar', 'Priya', 'Quinn', 'Rosa', 'Sam', 'Tariq', 'Uma', 'Viktor', 'Wen', 'Zara', 'Aiden',
    'Bao', 'Chloe', 'Diego', 'Emeka', 'Fatima', 'Gabe', 'Hugo', 'Imani', 'Jun', 'Kira', 'Liam', 'Maya', 'Noor',
    'Owen', 'Paloma', 'Raj', 'Sofia', 'Theo', 'Amara', 'Beto', 'Cleo', 'Dara', 'Eli', 'Finn', 'Gia', 'Hari',
    'Ines', 'Jamal', 'Keiko', 'Leo', 'Mina', 'Nico', 'Ola'];

  /* ---------- small helpers (rng is a function returning [0, 1)) ---------- */
  function ri(rng, lo, hi) { return R.int(rng, lo, hi); }
  function pick(rng, a) { return a[ri(rng, 0, a.length - 1)]; }
  function shuffle(rng, a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = ri(rng, 0, i), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
  function fill(tpl, v) { return tpl.replace(/\{(\w+)\}/g, function (m, k) { return v[k] !== undefined ? String(v[k]) : m; }); }

  /* a label has to fit its part at 24 units (the page draws practice tapes with .68 of the size per
     character, the width of a bold sans); `avail` is about 800 units of room on one labelled tape */
  var CHAR = 16.5, PAD = 14, AVAIL = 800;
  function fits(label, units, totalUnits) { return !label || label.length * CHAR + PAD <= units * AVAIL / Math.max(4, totalUnits); }

  /* a choice that favours what this sheet has used least */
  function pickLeast(rng, list, used, keyOf) {
    var best = 1e9, pool = [];
    list.forEach(function (x) {
      var n = used[keyOf(x)] || 0;
      if (n < best) { best = n; pool = []; }
      if (n === best) pool.push(x);
    });
    return pick(rng, pool);
  }
  function pickNames(st, count) {
    var out = [];
    while (out.length < count) {
      var n = pickLeast(st.rng, NAMES.filter(function (x) { return out.indexOf(x) < 0; }), st.used.name, function (x) { return x; });
      out.push(n);
    }
    return out;
  }

  /* ---------- the contexts ---------- */
  var RATIO_CTX = [
    { theme: 'marbles', cap: 150, a: 'red marbles', b: 'blue marbles', la: 'Red', lb: 'Blue', all: 'marbles', place: 'in the bag', tape: 'Marbles', short: 'marbles' },
    { theme: 'shelter', cap: 60, a: 'cats', b: 'dogs', la: 'Cats', lb: 'Dogs', all: 'animals', place: 'at the shelter', tape: 'Animals', short: 'animals' },
    { theme: 'orchard', cap: 80, a: 'oak trees', b: 'maple trees', la: 'Oak', lb: 'Maple', all: 'trees', place: 'in the park', tape: 'Trees', short: 'trees' },
    { theme: 'trip', cap: 60, a: 'sixth graders', b: 'seventh graders', la: '6th', lb: '7th', all: 'students', place: 'on the field trip', tape: 'Students', short: 'students' },
    { theme: 'music', cap: 60, a: 'guitars', b: 'drums', la: 'Guitar', lb: 'Drums', all: 'instruments', place: 'in the music store', tape: 'Music', short: 'instruments' },
    { theme: 'season', cap: 40, a: 'wins', b: 'losses', la: 'Wins', lb: 'Losses', all: 'games', place: 'in the season', tape: 'Games', short: 'games' },
    { theme: 'candy', cap: 150, a: 'cherry candies', b: 'lemon candies', la: 'Cherry', lb: 'Lemon', all: 'candies', place: 'in the jar', tape: 'Candy', short: 'candies' },
    { theme: 'sale', cap: 100, a: 'hardcover books', b: 'paperback books', la: 'Hard', lb: 'Paper', all: 'books', place: 'at the book sale', tape: 'Books', short: 'books' },
    { theme: 'drawer', cap: 60, a: 'pens', b: 'pencils', la: 'Pens', lb: 'Pencils', all: 'pens and pencils', place: 'in the drawer', tape: 'Drawer', short: 'items' },
    { theme: 'garden', cap: 60, a: 'tomato plants', b: 'pepper plants', la: 'Tomato', lb: 'Pepper', all: 'plants', place: 'in the garden', tape: 'Plants', short: 'plants' },
    { theme: 'choir', cap: 60, a: 'tenors', b: 'altos', la: 'Tenor', lb: 'Alto', all: 'singers', place: 'in the choir', tape: 'Choir', short: 'singers' },
    { theme: 'jar', cap: 100, a: 'quarters', b: 'dimes', la: 'Quarter', lb: 'Dimes', all: 'coins', place: 'in the jar', tape: 'Coins', short: 'coins' },
    { theme: 'lot', cap: 80, a: 'red cars', b: 'white cars', la: 'Red', lb: 'White', all: 'cars', place: 'in the lot', tape: 'Cars', short: 'cars' },
    { theme: 'fruit', cap: 60, a: 'apples', b: 'oranges', la: 'Apple', lb: 'Orange', all: 'pieces of fruit', place: 'in the basket', tape: 'Fruit', short: 'fruit' }
  ];
  var RATIO_PAIRS = (function () {
    var out = [];
    for (var x = 1; x <= 9; x++) for (var y = x + 1; y <= 10 - x + 0 && x + y <= 10; y++) if (gcd(x, y) === 1) out.push([x, y]);
    return out;
  })();

  function count(theme, tape, short, noun, phrase, pred, neg, wholeQ, lo, hi) {
    return {
      theme: theme, tape: tape, short: short, lo: lo, hi: hi, unit: noun,
      S: 'Of the {W} ' + phrase + ', {F} ' + pred + '.',
      Sw: 'Of the ' + phrase + ', {F} ' + pred + '. That is {K} ' + noun + '.',
      Qy: 'How many ' + noun + ' ' + pred + '?',
      Qn: 'How many ' + noun + ' ' + neg + '?',
      Qw: wholeQ
    };
  }
  /* shared by fraction and percent; a "person" context uses {name} */
  var PORTION_CTX = [
    count('class', 'Class', 'students', 'students', 'students in the class', 'walk to school', 'do not walk to school', 'How many students are in the class?', 20, 40),
    count('bag', 'Bag', 'marbles', 'marbles', 'marbles in the bag', 'are red', 'are not red', 'How many marbles are in the bag?', 20, 120),
    count('shelf', 'Shelf', 'books', 'books', 'books on the shelf', 'are mysteries', 'are not mysteries', 'How many books are on the shelf?', 20, 100),
    count('tank', 'Tank', 'fish', 'fish', 'fish in the tank', 'are goldfish', 'are not goldfish', 'How many fish are in the tank?', 20, 60),
    count('theater', 'Seats', 'seats', 'seats', 'seats in the theater', 'are filled', 'are empty', 'How many seats are in the theater?', 40, 200),
    count('plants', 'Garden', 'plants', 'plants', 'plants in the garden', 'are tomato plants', 'are not tomato plants', 'How many plants are in the garden?', 20, 100),
    count('cookies', 'Tray', 'cookies', 'cookies', 'cookies on the tray', 'have nuts', 'do not have nuts', 'How many cookies are on the tray?', 20, 60),
    count('quiz', 'Quiz', 'questions', 'questions', 'questions on the quiz', 'are multiple choice', 'are not multiple choice', 'How many questions are on the quiz?', 20, 50),
    count('lot', 'Cars', 'cars', 'cars', 'cars in the lot', 'are white', 'are not white', 'How many cars are in the lot?', 20, 150),
    count('playlist', 'Songs', 'songs', 'songs', 'songs on the playlist', 'are slow songs', 'are not slow songs', 'How many songs are on the playlist?', 20, 100),
    count('basket', 'Apples', 'apples', 'apples', 'apples in the basket', 'are green', 'are not green', 'How many apples are in the basket?', 20, 60),
    count('vase', 'Flowers', 'flowers', 'flowers', 'flowers in the vase', 'are roses', 'are not roses', 'How many flowers are in the vase?', 20, 40),
    { theme: 'spend-game', money: true, tape: 'Money', short: '', lo: 20, hi: 200,
      S: '{name} has ${W}. {name} spends {F} of it on a game.',
      Sw: '{name} spent {F} of their money on a game that cost ${K}.',
      Qy: 'How much money does {name} spend on the game?', Qn: 'How much money does {name} have left?', Qw: 'How much money did {name} have at first?' },
    { theme: 'spend-book', money: true, tape: 'Money', short: '', lo: 20, hi: 200,
      S: '{name} has ${W}. {name} uses {F} of it to buy a book.',
      Sw: '{name} used {F} of their money to buy a book that cost ${K}.',
      Qy: 'How much does the book cost?', Qn: 'How much money does {name} have left?', Qw: 'How much money did {name} have at first?' },
    { theme: 'earn-save', money: true, tape: 'Earned', short: '', lo: 20, hi: 240, pMax: 60,
      S: '{name} earned ${W} mowing lawns and saved {F} of it.',
      Sw: '{name} saved {F} of the money earned mowing lawns. The savings are ${K}.',
      Qy: 'How much money does {name} save?', Qn: 'How much of the money is not saved?', Qw: 'How much money did {name} earn?' },
    { theme: 'sale', money: true, tape: 'Price', short: '', lo: 20, hi: 240, pctOnly: true, pMax: 50,
      S: 'A jacket costs ${W}. It is on sale for {F} off.',
      Sw: 'A jacket is on sale for {F} off, which takes ${K} off the price.',
      Qy: 'How much money is taken off the price?', Qn: 'What is the sale price of the jacket, in dollars?', Qw: 'What is the regular price of the jacket, in dollars?' }
  ];

  var PW_CTX = [
    { theme: 'shelf', has: 'A shelf holds', noun: 'books', a: 'mysteries', b: 'fantasy novels', c: 'comics', where: 'on the shelf', whereQ: 'are on the shelf', tape: 'Books', short: 'books' },
    { theme: 'bag', has: 'A bag holds', noun: 'marbles', a: 'red marbles', b: 'blue marbles', c: 'green marbles', where: 'in the bag', whereQ: 'are in the bag', tape: 'Marbles', short: 'marbles' },
    { theme: 'club', has: 'A club has', noun: 'students', a: 'sixth graders', b: 'seventh graders', c: 'eighth graders', where: 'in the club', whereQ: 'are in the club', tape: 'Club', short: 'students' },
    { theme: 'aquarium', has: 'An aquarium has', noun: 'fish', a: 'goldfish', b: 'guppies', c: 'tetras', where: 'in the aquarium', whereQ: 'are in the aquarium', tape: 'Fish', short: 'fish' },
    { theme: 'garden', has: 'A garden has', noun: 'flowers', a: 'roses', b: 'tulips', c: 'daisies', where: 'in the garden', whereQ: 'are in the garden', tape: 'Flowers', short: 'flowers' },
    { theme: 'lot', has: 'A parking lot has', noun: 'cars', a: 'red cars', b: 'white cars', c: 'black cars', where: 'in the lot', whereQ: 'are in the lot', tape: 'Cars', short: 'cars' },
    { theme: 'drawer', has: 'A drawer has', noun: 'pencils', a: 'blue pencils', b: 'black pencils', c: 'red pencils', where: 'in the drawer', whereQ: 'are in the drawer', tape: 'Pencils', short: 'pencils' },
    { theme: 'park', has: 'A park has', noun: 'trees', a: 'oak trees', b: 'maple trees', c: 'pine trees', where: 'in the park', whereQ: 'are in the park', tape: 'Trees', short: 'trees' },
    { theme: 'tray', has: 'A tray holds', noun: 'cookies', a: 'oatmeal cookies', b: 'chocolate chip cookies', c: 'sugar cookies', where: 'on the tray', whereQ: 'are on the tray', tape: 'Cookies', short: 'cookies' },
    { theme: 'jar', has: 'A jar holds', noun: 'buttons', a: 'red buttons', b: 'blue buttons', c: 'yellow buttons', where: 'in the jar', whereQ: 'are in the jar', tape: 'Buttons', short: 'buttons' },
    { theme: 'spent', money: true, tape: 'Money',
      one: '{name} had ${T}. {name} spent ${A} on {i1}. How much money does {name} have left?',
      two: '{name} bought {i1} for ${A} and {i2} for ${B}. How much money did {name} spend in all?',
      three: '{name} had ${T}. {name} spent ${A} on {i1} and ${B} on {i2}. How much money does {name} have left?',
      items: [['a game', 'a snack'], ['a book', 'a bookmark'], ['a poster', 'a frame'], ['a hat', 'a scarf'], ['a puzzle', 'a card'], ['a soccer ball', 'a water bottle']] },
    { theme: 'saving', money: true, tape: 'Cost',
      one: '{name} wants to buy {i1} that costs ${T}. {name} has saved ${A}. How much more money does {name} need?',
      two: '{name} saved ${A} in May and ${B} in June. How much money did {name} save in all?',
      three: '{name} wants to buy {i1} that costs ${T}. {name} has ${A} in savings and gets ${B} as a gift. How much more money does {name} need?',
      items: [['a bike', ''], ['a tablet', ''], ['a skateboard', ''], ['a guitar', ''], ['a camera', ''], ['a telescope', '']] },
    { theme: 'earned', money: true, tape: 'Earned',
      one: '{name} earned ${T} this week. Of that, ${A} came from walking dogs and the rest came from washing cars. How much money did {name} earn from washing cars?',
      two: '{name} earned ${A} walking dogs and ${B} washing cars. How much money did {name} earn in all?',
      three: '{name} earned ${T} this week: ${A} from walking dogs, ${B} from washing cars, and the rest from raking leaves. How much money did {name} earn from raking leaves?',
      items: [['', '']] }
  ];

  /* the aux and the verb for a comparison question: "does {X} have", "did {X} read" */
  var CMP_CTX = [
    { theme: 'stickers', noun: 'stickers', v: 'has', tv: 'have', aux: 'does', auxT: 'do', base: 'have', cap: 150, tape: 'Stickers' },
    { theme: 'marbles', noun: 'marbles', v: 'has', tv: 'have', aux: 'does', auxT: 'do', base: 'have', cap: 150 },
    { theme: 'cards', noun: 'cards', v: 'has', tv: 'have', aux: 'does', auxT: 'do', base: 'have', cap: 200 },
    { theme: 'stamps', noun: 'stamps', v: 'has', tv: 'have', aux: 'does', auxT: 'do', base: 'have', cap: 120 },
    { theme: 'shells', noun: 'shells', v: 'has', tv: 'have', aux: 'does', auxT: 'do', base: 'have', cap: 100 },
    { theme: 'books', noun: 'books', v: 'has', tv: 'have', aux: 'does', auxT: 'do', base: 'have', cap: 60 },
    { theme: 'pages', noun: 'pages', v: 'read', tv: 'read', aux: 'did', auxT: 'did', base: 'read', cap: 300 },
    { theme: 'points', noun: 'points', v: 'scored', tv: 'scored', aux: 'did', auxT: 'did', base: 'score', cap: 120 },
    { theme: 'cans', noun: 'cans', v: 'collected', tv: 'collected', aux: 'did', auxT: 'did', base: 'collect', cap: 200 },
    { theme: 'laps', noun: 'laps', v: 'ran', tv: 'ran', aux: 'did', auxT: 'did', base: 'run', cap: 60 },
    { theme: 'minutes', noun: 'minutes', v: 'practiced', tv: 'practiced', aux: 'did', auxT: 'did', base: 'practice', cap: 200 },
    { theme: 'pencils', noun: 'pencils', v: 'has', tv: 'have', aux: 'does', auxT: 'do', base: 'have', cap: 80 },
    { theme: 'm-has', money: true, noun: 'money', v: 'has', tv: 'have', aux: 'does', auxT: 'do', base: 'have', cap: 300 },
    { theme: 'm-saved', money: true, noun: 'money', v: 'saved', tv: 'saved', aux: 'did', auxT: 'did', base: 'save', cap: 300 },
    { theme: 'm-earned', money: true, noun: 'money', v: 'earned', tv: 'earned', aux: 'did', auxT: 'did', base: 'earn', cap: 300 },
    { theme: 'm-spent', money: true, noun: 'money', v: 'spent', tv: 'spent', aux: 'did', auxT: 'did', base: 'spend', cap: 300 }
  ];

  /* ---------- the builders: each returns a candidate (or null) that finish() then checks ---------- */
  function seg(units, label, shade) { return { units: units, label: label || '', shade: shade }; }
  function fx(value, shade) { return { fixed: String(value), label: '', shade: shade }; }
  var UNIT_WORD = function (n) { return n === 1 ? '1 unit' : n + ' units'; };

  function buildRatio(st) {
    var rng = st.rng, w = st.want, c = pickLeast(rng, RATIO_CTX, st.used.theme, function (x) { return x.theme; });
    var pair = pick(rng, RATIO_PAIRS), big = w.bigFirst;
    var us = big ? [pair[1], pair[0]] : [pair[0], pair[1]];
    var flip = rng() < 0.5;
    var g = flip ? [c.b, c.a] : [c.a, c.b], lab = flip ? [c.lb, c.la] : [c.la, c.lb];
    var S = us[0] + us[1];
    if (Math.floor(c.cap / S) < 2) return null;
    var u = ri(rng, 2, Math.floor(c.cap / S));
    if (S * u < 12) return null;
    if (!fits(lab[0], us[0], S) || !fits(lab[1], us[1], S)) return null;
    var T = S * u, stmt = 'The ratio of ' + g[0] + ' to ' + g[1] + ' is ' + us[0] + ' : ' + us[1] + '.';
    var inAll = 'There are ' + T + ' ' + c.all + (c.place ? ' ' + c.place : '') + '.';
    var tapes = [{ label: c.tape, segments: [seg(us[0], lab[0], 1), seg(us[1], lab[1], 2)] }];
    var out = { kind: 'ratio', theme: c.theme, names: [], tapes: tapes, money: false };
    if (w.ask === 'whole') {
      var j = ri(rng, 0, 1), K = us[j] * u;
      out.text = stmt + ' There are ' + K + ' ' + g[j] + '. How many ' + c.all + ' are there' + (c.place ? ' ' + c.place : '') + '?';
      out.variant = 'part-to-whole';
      out.total = { tape: 0, label: '?', where: 'above' };
      out.known = { where: 'segment', tape: 0, seg: j, value: String(K) };
      out.ask = { total: true }; out.answer = T; out.unit = c.all;
      out.steps = [UNIT_WORD(us[j]) + ' = ' + K + ', so 1 unit = ' + (us[j] === 1 ? K : K + ' ÷ ' + us[j] + ' = ' + u) + '.',
        us[0] + ' + ' + us[1] + ' = ' + S + ' units in all.', S + ' × ' + u + ' = ' + T + ' ' + c.all + '.'];
      return out;
    }
    var a = w.ask === 'first' ? 0 : 1;
    out.ask = { tape: 0, seg: a }; out.answer = us[a] * u; out.unit = g[a];
    if (rng() < 0.5) {
      out.variant = 'total-given';
      out.text = stmt + ' ' + inAll + ' How many ' + g[a] + ' are there?';
      out.total = { tape: 0, label: T + ' ' + c.short, where: 'above' };
      out.known = { where: 'total', value: String(T) };
      out.steps = [us[0] + ' + ' + us[1] + ' = ' + S + ' units in all.', S + ' units = ' + T + ', so 1 unit = ' + T + ' ÷ ' + S + ' = ' + u + '.',
        g[a] + ': ' + us[a] + ' × ' + u + ' = ' + us[a] * u + '.'];
    } else {
      var o = 1 - a, Ko = us[o] * u;
      out.variant = 'other-part-given';
      out.text = stmt + ' There are ' + Ko + ' ' + g[o] + '. How many ' + g[a] + ' are there?';
      out.showTotal = false;
      out.total = { tape: 0, label: '', where: 'above' };
      out.known = { where: 'segment', tape: 0, seg: o, value: String(Ko) };
      out.steps = [UNIT_WORD(us[o]) + ' = ' + Ko + ', so 1 unit = ' + (us[o] === 1 ? Ko : Ko + ' ÷ ' + us[o] + ' = ' + u) + '.',
        g[a] + ': ' + us[a] + ' × ' + u + ' = ' + us[a] * u + '.'];
    }
    return out;
  }

  function buildPortion(st, pct) {
    var rng = st.rng, w = st.want;
    var list = PORTION_CTX.filter(function (x) { return pct || !x.pctOnly; });
    var c = pickLeast(rng, list, st.used.theme, function (x) { return x.theme; });
    var yesU, noU, grid, F, Fno, p, d, n;
    if (pct) {
      p = pick(rng, [5, 10, 15, 20, 25, 30, 35, 40, 45, 55, 60, 65, 70, 75, 80, 85, 90, 95].filter(function (x) { return !c.pMax || x <= c.pMax; }));
      grid = p % 10 ? 20 : 10; yesU = p / (100 / grid); noU = grid - yesU; F = p + '%'; Fno = (100 - p) + '%';
    } else {
      d = ri(rng, 2, 12); if (d === 2 && w.ask !== 'whole') return null; var ns = [];
      for (var i = 1; i < d; i++) if (gcd(i, d) === 1) ns.push(i);
      n = pick(rng, ns); grid = d; yesU = n; noU = d - n; F = n + '/' + d; Fno = (d - n) + '/' + d;
    }
    var yesFirst = yesU === noU ? rng() < 0.5 : (yesU > noU) === w.bigFirst;
    var us = yesFirst ? [yesU, noU] : [noU, yesU], labs = yesFirst ? [F, Fno] : [Fno, F];
    if (!fits(labs[0], us[0], grid) || !fits(labs[1], us[1], grid)) return null;
    var lo = Math.ceil(c.lo / grid), hi = Math.floor(c.hi / grid);
    if (hi < lo) return null;
    if (lo < 2) lo = 2;
    if (hi < lo) return null;
    var u = ri(rng, lo, hi), W = grid * u, Y = yesU * u, N = noU * u;
    var names = c.money ? pickNames(st, 1) : [], vars = { F: F, W: W, K: Y, name: names[0] };
    var mon = !!c.money, A = function (v) { return mon ? '$' + v : String(v); };
    var out = { kind: pct ? 'percent' : 'fraction', theme: c.theme, names: names, money: mon, tapes: null };
    var unitTxt = pct ? 'Each unit is ' + (100 / grid) + '%, so the tape has ' + grid + ' units.' : 'The tape has ' + grid + ' equal units.';
    out.tapes = [{ label: c.tape, segments: [seg(us[0], labs[0], yesFirst ? 1 : 0), seg(us[1], labs[1], yesFirst ? 0 : 1)] }];
    var whole = pct ? '100% = ' + A(W) + (mon ? '' : ' ' + c.short) : A(W) + (mon ? '' : ' ' + c.short);
    if (w.ask === 'whole') {
      out.variant = 'whole-from-part';
      out.text = fill(c.Sw, vars) + ' ' + fill(c.Qw, vars);
      out.total = { tape: 0, label: '?', where: 'above' };
      var yi = yesFirst ? 0 : 1;
      out.known = { where: 'segment', tape: 0, seg: yi, value: String(Y) };
      out.ask = { total: true }; out.answer = W; out.unit = mon ? '' : c.unit;
      out.steps = [UNIT_WORD(yesU) + ' = ' + A(Y) + ', so 1 unit = ' + (yesU === 1 ? A(Y) : A(Y) + ' ÷ ' + yesU + ' = ' + A(u)) + '.',
        unitTxt, grid + ' × ' + A(u) + ' = ' + A(W) + (mon ? '' : ' ' + c.unit) + '.'];
      return out;
    }
    var pos = w.ask === 'first' ? 0 : 1, askYes = (pos === 0) === yesFirst;
    if (!askYes && !c.Qn) return null;
    out.variant = askYes ? 'part' : 'rest';
    out.text = fill(c.S, vars) + ' ' + fill(askYes ? c.Qy : c.Qn, vars);
    out.total = { tape: 0, label: whole, where: 'above' };
    out.known = { where: 'total', value: String(W) };
    out.ask = { tape: 0, seg: pos }; out.answer = askYes ? Y : N; out.unit = mon ? '' : c.unit;
    var au = askYes ? yesU : noU, av = askYes ? Y : N, share = askYes ? F : Fno;
    out.steps = [unitTxt, '1 unit = ' + A(W) + ' ÷ ' + grid + ' = ' + A(u) + '.',
      share + ' is ' + UNIT_WORD(au) + ': ' + au + ' × ' + A(u) + ' = ' + A(av) + (mon ? '' : ' ' + c.unit) + '.'];
    return out;
  }

  function buildPartWhole(st) {
    var rng = st.rng, w = st.want, c = pickLeast(rng, PW_CTX, st.used.theme, function (x) { return x.theme; });
    var mon = !!c.money, names = mon ? pickNames(st, 1) : [];
    var lo = mon ? 12 : 6, hi = mon ? 120 : 50, lim = mon ? 300 : 100, A = function (v) { return mon ? '$' + v : String(v); };
    var items = mon ? pick(rng, c.items) : ['', ''];
    var vars = { name: names[0], i1: items[0], i2: items[1] };
    var out = { kind: 'partwhole', theme: c.theme, names: names, money: mon };
    var three = w.ask !== 'whole' && rng() < 0.35, big = w.bigFirst;
    var unitLabel = '', ratioOK = function (x, y) { return x >= 0.8 * y && x <= 3.5 * y; };
    if (w.ask === 'whole') {
      var uv = ri(rng, lo, hi), fv = ri(rng, lo, hi), unitFirst = rng() < 0.5;
      if (!ratioOK(uv, fv) || !ratioOK(fv, uv) || uv === fv || uv + fv > lim) return null;
      if ((unitFirst ? uv > fv : fv > uv) !== big) return null;
      var tapeSegs = unitFirst ? [seg(1, unitLabel, 1), fx(fv, 4)] : [fx(fv, 4), seg(1, unitLabel, 1)];
      out.tapes = [{ label: c.tape, segments: tapeSegs }];
      vars.A = uv; vars.B = fv; vars.a = c.a; vars.b = c.b;
      out.variant = 'two-parts';
      out.text = mon ? fill(c.two, vars) : 'There are ' + uv + ' ' + c.a + ' and ' + fv + ' ' + c.b + ' ' + c.where + '. How many ' + c.noun + ' ' + c.whereQ + ' in all?';
      out.total = { tape: 0, label: '?', where: 'above' };
      out.known = { where: 'segment', tape: 0, seg: unitFirst ? 0 : 1, value: String(uv) };
      out.ask = { total: true }; out.answer = uv + fv; out.unit = c.noun;
      out.steps = [A(uv) + ' + ' + A(fv) + ' = ' + A(uv + fv) + (mon ? '' : ' ' + c.noun) + '.'];
      return out;
    }
    var T, Aa, Bb, ans;
    if (!three) {
      ans = ri(rng, Math.max(4, lo / 2 | 0), hi); Aa = ri(rng, lo, hi);
      if (!ratioOK(Aa, ans) || !ratioOK(ans, Aa) || Aa === ans) return null;
      var first = w.ask === 'first';
      if ((first ? ans > Aa : Aa > ans) !== big) return null;
      T = Aa + ans;
      if (T > lim) return null;
      out.tapes = [{ label: c.tape, segments: first ? [seg(1, unitLabel, 1), fx(Aa, 4)] : [fx(Aa, 4), seg(1, unitLabel, 1)] }];
      vars.T = T; vars.A = Aa; vars.a = c.a; vars.b = c.b;
      out.variant = 'one-part-given';
      out.text = mon ? fill(c.one, vars) : fill(c.has, vars) + ' ' + T + ' ' + c.noun + '. Of these, ' + Aa + ' are ' + c.a + ' and the rest are ' + c.b + '. How many ' + c.b + ' ' + c.whereQ + '?';
      out.ask = { tape: 0, seg: first ? 0 : 1 }; out.answer = ans; out.unit = mon ? '' : c.b;
      out.steps = ['The whole is ' + A(T) + ' and one part is ' + A(Aa) + ', so the other part is what is left.', A(T) + ' − ' + A(Aa) + ' = ' + A(ans) + (mon ? '' : ' ' + c.b) + '.'];
    } else {
      Aa = ri(rng, lo, hi); Bb = ri(rng, lo, hi); ans = ri(rng, Math.max(4, lo / 2 | 0), hi);
      if (!ratioOK(Aa, ans) || !ratioOK(ans, Aa) || !ratioOK(Bb, ans) || !ratioOK(ans, Bb) || Aa === Bb || (T = Aa + Bb + ans) > lim) return null;
      var f3 = w.ask === 'first';
      var segs = f3 ? [seg(1, unitLabel, 1), fx(Aa, 4), fx(Bb, 5)] : [fx(Aa, 4), fx(Bb, 5), seg(1, unitLabel, 1)];
      var fv3 = f3 ? ans : Aa, lv3 = f3 ? Bb : ans;
      if ((fv3 > lv3) !== big) return null;
      out.tapes = [{ label: c.tape, segments: segs }];
      vars.T = T; vars.A = Aa; vars.B = Bb; vars.a = c.a; vars.b = c.b;
      out.variant = 'two-parts-given';
      out.text = mon ? fill(c.three, vars) : fill(c.has, vars) + ' ' + T + ' ' + c.noun + '. Of these, ' + Aa + ' are ' + c.a + ', ' + Bb + ' are ' + c.b + ', and the rest are ' + c.c + '. How many ' + c.c + ' ' + c.whereQ + '?';
      out.ask = { tape: 0, seg: f3 ? 0 : 2 }; out.answer = ans; out.unit = mon ? '' : c.c;
      out.steps = [A(Aa) + ' + ' + A(Bb) + ' = ' + A(Aa + Bb) + ' for the two known parts.', A(T) + ' − ' + A(Aa + Bb) + ' = ' + A(ans) + (mon ? '' : ' ' + c.c) + '.'];
    }
    out.total = { tape: 0, label: A(T) + (mon ? '' : ' ' + c.short), where: 'above' };
    out.known = { where: 'total', value: String(T) };
    return out;
  }

  function buildComparison(st) {
    var rng = st.rng, w = st.want, c = pickLeast(rng, CMP_CTX, st.used.theme, function (x) { return x.theme; });
    var mon = !!c.money, A = function (v) { return mon ? '$' + v : String(v); };
    var nm = pickNames(st, 2).filter(function (x) { return x.length <= 7; });
    if (nm.length < 2) return null;
    var X = nm[0], Y = nm[1];                      // X has more
    var times = rng() < 0.5, big = w.bigFirst;
    var many = mon ? 'much money' : 'many ' + c.noun;
    var out = { kind: 'comparison', theme: c.theme, names: [X, Y], money: mon, variant: times ? 'times' : 'more' };
    var k, d, s, V, T;
    if (times) {
      k = ri(rng, 2, 6); s = ri(rng, 3, Math.floor(c.cap / (k + 1)));
      V = k * s; T = (k + 1) * s;
    } else {
      d = ri(rng, 4, 40); s = ri(rng, Math.ceil(d / 3.5), Math.floor(d / 0.8));
      V = s + d; T = 2 * s + d;
      if (T > c.cap) return null;
    }
    if (s < 3 || T > c.cap) return null;
    var tX = times ? { label: X, segments: [seg(k, '', 2)] } : { label: X, segments: [seg(1, '', 2), fx(d, 5)] };
    var tY = { label: Y, segments: [seg(1, '', 2)] };
    out.tapes = big ? [tX, tY] : [tY, tX];
    var ix = big ? 0 : 1, iy = 1 - ix;
    var rel = times ? X + ' ' + c.v + ' ' + k + ' times as ' + many + ' as ' + Y + '.'
      : (rng() < 0.5 ? X + ' ' + c.v + ' ' + (mon ? '$' + d + ' more' : d + ' more ' + c.noun) + ' than ' + Y + '.'
        : Y + ' ' + c.v + ' ' + (mon ? '$' + d + ' less' : d + ' fewer ' + c.noun) + ' than ' + X + '.');
    var amt = function (n) { return mon ? '$' + n : n + ' ' + c.noun; };
    var qOf = function (who) { return (mon ? 'How much money ' : 'How many ' + c.noun + ' ') + c.aux + ' ' + who + ' ' + c.base + '?'; };
    var qTog = (mon ? 'How much money ' : 'How many ' + c.noun + ' ') + c.auxT + ' they ' + c.base + ' together?';
    var togetherSt = 'Together they ' + c.tv + ' ' + amt(T) + '.';
    var unitTxt = mon ? '' : c.noun;
    var calc = function (n) { return A(n) + (mon ? '' : ' ' + c.noun); };
    if (w.ask === 'whole') {
      out.variant += '-together';
      out.text = rel + ' ' + Y + ' ' + c.v + ' ' + amt(s) + '. ' + qTog;
      out.total = { tape: -1, label: mon ? '?' : '?', where: 'above' };
      out.known = { where: 'segment', tape: iy, seg: 0, value: String(s) };
      out.ask = { total: true }; out.answer = T; out.unit = unitTxt;
      out.steps = times ? [(k) + ' + 1 = ' + (k + 1) + ' units in all.', Y + ' has 1 unit = ' + A(s) + '.', (k + 1) + ' × ' + A(s) + ' = ' + calc(T) + '.']
        : [X + ': ' + A(s) + ' + ' + A(d) + ' = ' + A(V) + '.', 'Together: ' + A(s) + ' + ' + A(V) + ' = ' + calc(T) + '.'];
      return out;
    }
    var askPos = w.ask === 'first' ? 0 : 1, askWho = askPos === ix ? X : Y, askBig = askPos === ix;
    var givenBigger = !askBig && rng() < 0.5;
    out.ask = { tape: askPos, seg: null }; out.answer = askBig ? V : s; out.unit = unitTxt;
    if (givenBigger) {
      out.variant += '-bigger-given';
      out.text = rel + ' ' + X + ' ' + c.v + ' ' + amt(V) + '. ' + qOf(Y);
      out.total = { tape: ix, label: mon ? A(V) : V + ' ' + c.noun, where: 'above' };
      out.known = { where: 'total', value: String(V) };
      out.steps = times ? [X + ' has ' + k + ' units = ' + A(V) + ', so 1 unit = ' + A(V) + ' ÷ ' + k + ' = ' + A(s) + '.', Y + ' has 1 unit = ' + calc(s) + '.']
        : ['Take away the extra ' + A(d) + ' from ' + X + ': ' + A(V) + ' − ' + A(d) + ' = ' + calc(s) + '.'];
      return out;
    }
    out.variant += '-total-given';
    out.text = rel + ' ' + togetherSt + ' ' + qOf(askWho);
    out.total = { tape: -1, label: mon ? A(T) : T + ' ' + c.noun, where: 'above' };
    out.known = { where: 'total', value: String(T) };
    var lines;
    if (times) {
      lines = [k + ' + 1 = ' + (k + 1) + ' units in all.', (k + 1) + ' units = ' + A(T) + ', so 1 unit = ' + A(T) + ' ÷ ' + (k + 1) + ' = ' + A(s) + '.'];
      lines.push(askBig ? X + ': ' + k + ' × ' + A(s) + ' = ' + calc(V) + '.' : Y + ' has 1 unit = ' + calc(s) + '.');
    } else {
      lines = ['Take away the extra ' + A(d) + ': ' + A(T) + ' − ' + A(d) + ' = ' + A(T - d) + '.', 'Two equal parts: ' + A(T - d) + ' ÷ 2 = ' + A(s) + ', so ' + Y + ' has ' + calc(s) + '.'];
      if (askBig) lines.push(X + ': ' + A(s) + ' + ' + A(d) + ' = ' + calc(V) + '.');
    }
    out.steps = lines;
    return out;
  }

  /* ---------- checking a candidate ---------- */
  function finish(c, st) {
    var model = M.clean({ problem: c.text, money: !!c.money, showTotal: c.showTotal !== false, tapes: c.tapes, total: c.total, known: c.known });
    if (model.problem !== c.text) return null;
    var r = M.solve(model);
    if (!r.ok) return null;
    var ask = c.ask, val = ask.total ? r.total : ask.seg == null ? r.tapes[ask.tape] : r.values[ask.tape][ask.seg];
    if (val.d !== 1 || val.n !== c.answer || val.n < 2) return null;
    var whole = true;
    r.values.forEach(function (vs) { vs.forEach(function (v) { if (v.d !== 1 || v.n < 1) whole = false; }); });
    if (!whole || r.unit.d !== 1) return null;
    var nums = (c.text.match(/\d+/g) || []).map(Number);
    if (nums.indexOf(val.n) >= 0) return null;
    var maxV = 0;
    r.values.forEach(function (vs) { vs.forEach(function (v) { maxV = Math.max(maxV, v.n); }); });
    if (maxV > 400) return null;
    var text = c.money ? '$' + val.n : val.n + ' ' + c.unit;
    var t0 = r.values[0], first = t0[0].n / t0[0].d, last = t0[t0.length - 1].n / t0[t0.length - 1].d;
    var bigFirst = model.tapes.length > 1 ? r.tapes[0].n / r.tapes[0].d > r.tapes[1].n / r.tapes[1].d : first > last;
    var askMode = ask.total ? 'whole' : model.tapes.length > 1 ? (ask.tape === 0 ? 'first' : 'second') : (ask.seg === 0 ? 'first' : 'second');
    return {
      kind: c.kind, variant: c.variant, theme: c.theme, names: c.names, text: c.text, model: model, ask: ask,
      answer: { n: val.n, text: text.trim(), line: 'Answer: ' + text.trim() + '.' },
      steps: c.steps, props: { askMode: askMode, bigFirst: bigFirst }, nums: nums
    };
  }

  var BUILD = {
    ratio: buildRatio, partwhole: buildPartWhole, comparison: buildComparison,
    percent: function (st) { return buildPortion(st, true); },
    fraction: function (st) { return buildPortion(st, false); }
  };

  /** One problem. opts.want = { ask: 'whole' | 'first' | 'second', bigFirst } (a sheet asks for these),
      opts.used = what the sheet has used so far (it is updated). */
  function make(kind, rng, opts) {
    opts = opts || {};
    if (kind === 'any' || !BUILD[kind]) kind = pick(rng, KINDS).id;
    var used = opts.used || { theme: {}, name: {}, text: {} };
    for (var tries = 0; tries < 2000; tries++) {
      var want = opts.want ? { ask: opts.want.ask, bigFirst: opts.want.bigFirst } : { ask: pick(rng, ['whole', 'first', 'second']), bigFirst: rng() < 0.5 };
      var st = { rng: rng, want: want, used: used };
      var cand = BUILD[kind](st);
      if (!cand) continue;
      var p = finish(cand, st);
      if (!p || used.text[p.text]) continue;
      used.theme[p.theme] = (used.theme[p.theme] || 0) + 1;
      p.names.forEach(function (n) { used.name[n] = (used.name[n] || 0) + 1; });
      used.text[p.text] = 1;
      return p;
    }
    throw new Error('TapeGen: no problem for ' + kind);
  }
  function fromSeed(kind, seed) { return make(kind, R.make(seed)); }

  /* ---------- a sheet ---------- */
  function counts(seq) { var o = {}; seq.forEach(function (x) { o[x] = (o[x] || 0) + 1; }); return o; }
  function spread(seq) { var v = Object.keys(counts(seq)).map(function (k) { return counts(seq)[k]; }); return v.length ? Math.max.apply(null, v) - Math.min.apply(null, v) : 0; }
  /* a sequence that repeats with period 2 or 3, runs on, or is constant: what a class notices */
  function patterned(seq, allowConstant) {
    var n = seq.length, i, same = true;
    if (n < 4) return false;
    for (i = 1; i < n; i++) if (seq[i] !== seq[0]) same = false;
    if (same) return !allowConstant;
    var p2 = true, p3 = n >= 6;
    for (i = 2; i < n; i++) if (seq[i] !== seq[i - 2]) p2 = false;
    for (i = 3; i < n && p3; i++) if (seq[i] !== seq[i - 3]) p3 = false;
    if (p2 || p3) return true;
    var run = 1;
    for (i = 1; i < n; i++) { run = seq[i] === seq[i - 1] ? run + 1 : 1; if (run >= 4) return true; }
    return false;
  }
  function numberPatterned(a) {
    var n = a.length, i, inc = true, dec = true, zig = true, ap = true;
    if (n < 4) return false;
    for (i = 1; i < n; i++) { if (!(a[i] > a[i - 1])) inc = false; if (!(a[i] < a[i - 1])) dec = false; }
    for (i = 2; i < n; i++) {
      if (!((a[i] - a[i - 1]) * (a[i - 1] - a[i - 2]) < 0)) zig = false;
      if (a[i] - a[i - 1] !== a[1] - a[0]) ap = false;
    }
    return inc || dec || zig || ap;
  }
  function checkSheet(problems, kinds) {
    var n = problems.length, i;
    var ks = problems.map(function (p) { return p.kind; });
    var asks = problems.map(function (p) { return p.props.askMode; });
    var bigs = problems.map(function (p) { return p.props.bigFirst; });
    var ans = problems.map(function (p) { return p.answer.n; });
    var one = !kinds || kinds.length < 2;
    if (patterned(ks, one)) return 'kinds';
    if (!one && spread(ks) > 1) return 'kind balance';
    if (patterned(asks) || spread(asks) > 2) return 'asked part';
    if (patterned(bigs) || spread(bigs) > 2) return 'bigger first';
    if (n >= 4 && numberPatterned(ans)) return 'answers';
    var seen = {};
    for (i = 0; i < n; i++) { if (seen[ans[i]]) return 'tied answers'; seen[ans[i]] = 1; }
    var even = ans.filter(function (x) { return x % 2 === 0; }).length;
    if (n >= 4 && Math.abs(even - (n - even)) > 2) return 'answer parity';
    var txt = {};
    for (i = 0; i < n; i++) { if (txt[problems[i].text]) return 'repeat'; txt[problems[i].text] = 1; }
    return null;
  }
  function balanced(rng, n, values) {
    var out = [];
    while (out.length < n) out = out.concat(shuffle(rng, values));
    return shuffle(rng, out.slice(0, n));
  }
  function sheet(opts) {
    opts = opts || {};
    var seed = opts.seed == null ? Math.floor(Math.random() * 1e6) : opts.seed;
    var count = Math.max(1, Math.min(12, Math.round(Number(opts.count) || 6)));
    var kinds = (opts.kinds && opts.kinds.length ? opts.kinds : KINDS.map(function (k) { return k.id; })).filter(function (k) { return BUILD[k]; });
    if (!kinds.length) kinds = KINDS.map(function (k) { return k.id; });
    var rng = R.make(seed), best = null;
    for (var attempt = 0; attempt < 400; attempt++) {
      var ks = balanced(rng, count, kinds), asks = balanced(rng, count, ['whole', 'first', 'second']), bigs = balanced(rng, count, [true, false]);
      var used = { theme: {}, name: {}, text: {} }, problems = [];
      for (var i = 0; i < count; i++) problems.push(make(ks[i], rng, { want: { ask: asks[i], bigFirst: bigs[i] }, used: used }));
      var bad = checkSheet(problems, kinds);
      best = { seed: seed, count: count, kinds: kinds, problems: problems, attempts: attempt + 1, flaw: bad };
      if (!bad) return best;
    }
    return best;
  }

  /** The key's working for one problem: the steps then the answer line. */
  function keyLines(p) { return p.steps.concat([p.answer.line]); }

  root.TapeGen = { KINDS: KINDS, NAMES: NAMES, make: make, fromSeed: fromSeed, sheet: sheet, checkSheet: checkSheet, keyLines: keyLines };
})(typeof globalThis !== 'undefined' ? globalThis : this);
