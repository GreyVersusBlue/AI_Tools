/* we-spectrum.js — the electromagnetic spectrum, for 114 Wave Explorer's fifth Scene, "Light and its relatives"
   (wishlist WS17 part 3, AI-500, 2026-12-26). `window.WaveSpectrum`. Pure data and lookup: no DOM, no storage, no clock.
   Held by Tools/wave-explorer/test/we-spectrum.test.mjs (npm run test:wave-explorer).

   ONE CONVENTION FOR THE EDGES (rounded; written from memory, the one most school charts and encyclopedias share; an independent
   reader should check it against a source). A band holds its SHORT edge and goes up to, not including, the next band's short edge:

       radio         1 m and longer                      (frequencies under 300 MHz)
       microwave     1 mm up to 1 m                      (300 MHz to 300 GHz)
       infrared      700 nm up to 1 mm                   (300 GHz to about 430 THz)
       visible       400 nm up to 700 nm                 (about 430 to 750 THz)
       ultraviolet   10 nm up to 400 nm
       X-ray         10 pm up to 10 nm
       gamma ray     shorter than 10 pm

   The edges agree with each other: every band's short edge is the next shorter band's long edge, so there is no gap and no wavelength
   is in two bands. A wavelength exactly on an edge belongs to the band whose SHORT edge it is (1 m is radio, 1 mm is microwave, 700 nm is
   visible (the one exception, below), 400 nm is visible, 10 nm is ultraviolet, 10 pm is X-ray). In nature the edges are rounded and neighbors overlap: X-rays and gamma
   rays are told apart by where they come from (gamma rays from the nucleus of an atom), not by a number. The page says so.

   ONE EXCEPTION, 700 nm (fix pass 1): the red end of the bar is "about 700 nm", so at 700 nm the marker reads as VISIBLE LIGHT, red. VISIBLE OWNS THE
   700 nm EDGE: infrared is wavelengths LONGER than 700 nm (the first infrared place is 750 nm).
   Every other edge is as above (the band whose short edge it is).

   The marker's places. A wavelength is held as an exact decimal, `m x 10^q` meters with m a whole number (10 to 125), never as a float, so the
   text shown is exact and the frequency c / wavelength (c = 3.00 x 10^8 m/s, in empty space) can be said to the figures shown. The places are
   10 to a power of ten (1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5 x 10^k: each has an exact two-figure frequency, 3.0 / 1.2 = 2.5, 3.0 / 7.5 = 0.4 ...), from
   1 km to 0.1 pm (161 places), plus every 10 nm from 410 to 700 nm except 500 and 600 (the colors, 28 more) and 12.5 cm (Wi-Fi's 2.4 GHz: 3.00e8 / 0.125 = 2.40e9).
   The shown frequency has two figures; the shown wavelength has two (three for most of the 28 colors). The shown wavelength times the shown
   frequency is 3.0 x 10^8 to the figures shown at every place (the test holds it: exactly at the 162, to two figures at the other 28). */
(function (global) {
  'use strict';

  var C = 3.00e8;                    // m/s, the speed of light in empty space

  /* ── the places the marker can stand, longest wavelength first ── */
  function key(p) { return Math.log10(p.m) + p.q; }                 // log10 of the wavelength in meters
  function place(m, q) { return { m: m, q: q }; }
  var places = [], seen = {};
  function add(m, q) { var k = m + 'e' + q; if (!seen[k]) { seen[k] = 1; places.push(place(m, q)); } }
  (function () {
    var series = [75, 60, 50, 40, 30, 25, 20, 15, 12];
    for (var e = 3; e >= -12; e--) {
      add(10, e - 1);
      for (var i = 0; i < series.length; i++) add(series[i], e - 2);
    }
    add(10, -14);                                                   // 0.1 pm
    for (var nm = 410; nm <= 700; nm += 10) add(nm / 10, -8);       // the colors, every 10 nm (400, 500 and 600 are above)
    add(125, -3);                                                   // 12.5 cm
  })();
  places.sort(function (a, b) { return key(b) - key(a); });
  places.forEach(function (p, i) { p.i = i; p.key = key(p); p.meters = Number(p.m + 'e' + p.q); });

  /* ── an exact decimal: m x 10^p, written plainly ── */
  function plain(m, p) {
    var s = String(m), out;
    if (p >= 0) { out = s; for (var i = 0; i < p; i++) out += '0'; return out; }
    var n = -p;
    if (s.length > n) out = s.slice(0, s.length - n) + '.' + s.slice(s.length - n);
    else { out = '0.'; for (var j = 0; j < n - s.length; j++) out += '0'; out += s; }
    return out.indexOf('.') >= 0 ? out.replace(/0+$/, '').replace(/\.$/, '') : out;
  }

  /* the wavelength in a sensible unit: km, m, cm, mm, micrometers, nm, pm; `say` spells the unit for speech */
  var W_UNITS = [
    { min: 3, u: 3, sym: 'km', say: 'kilometer' }, { min: 0, u: 0, sym: 'm', say: 'meter' }, { min: -2, u: -2, sym: 'cm', say: 'centimeter' },
    { min: -3, u: -3, sym: 'mm', say: 'millimeter' }, { min: -6, u: -6, sym: 'micrometers', say: 'micrometer' },
    { min: -9, u: -9, sym: 'nm', say: 'nanometer' }, { min: -99, u: -12, sym: 'pm', say: 'picometer' }
  ];
  function wavelength(p) {
    var u = W_UNITS[W_UNITS.length - 1];
    for (var i = 0; i < W_UNITS.length; i++) if (p.key >= W_UNITS[i].min - 1e-9) { u = W_UNITS[i]; break; }
    var num = plain(p.m, p.q - u.u);
    var one = num === '1';
    var sym = u.sym === 'micrometers' && one ? 'micrometer' : u.sym;
    return { num: num, unit: sym, text: num + ' ' + sym, say: num + ' ' + u.say + (one ? '' : 's') };
  }

  /* the frequency, two figures: c / wavelength (the wavelength as shown: exact), in Hz, kHz, MHz, GHz, THz, PHz, EHz, ZHz */
  var F_UNITS = [
    { u: 0, sym: 'Hz', say: 'hertz' }, { u: 3, sym: 'kHz', say: 'kilohertz' }, { u: 6, sym: 'MHz', say: 'megahertz' }, { u: 9, sym: 'GHz', say: 'gigahertz' },
    { u: 12, sym: 'THz', say: 'terahertz' }, { u: 15, sym: 'PHz', say: 'petahertz' }, { u: 18, sym: 'EHz', say: 'exahertz' }, { u: 21, sym: 'ZHz', say: 'zettahertz' }
  ];
  function frequency(p) {
    var ex = (C / p.meters).toExponential(1).split('e');           // "4.0", "+5"  ->  two figures
    var digits = ex[0].replace('.', ''), e10 = parseInt(ex[1], 10) - 1;   // value = digits x 10^e10 Hz
    var val = Number(digits) * Math.pow(10, e10), k = 0;
    for (var i = 0; i < F_UNITS.length; i++) if (e10 + (digits.length - 1) >= F_UNITS[i].u) k = i;
    var un = F_UNITS[k], num = plain(Number(digits), e10 - un.u);
    /* the same two figures in powers of ten (3.0 x 10^20 Hz): the sheet's key gives this first and the prefixed form after it */
    var sciExp = e10 + digits.length - 1, mant = digits.charAt(0) + '.' + digits.slice(1);
    return { num: num, unit: un.sym, text: num + ' ' + un.sym, say: num + ' ' + un.say, hz: val, mant: mant, exp: sciExp };
  }

  /* ── the bands ── */
  var BANDS = [
    { id: 'radio', name: 'Radio', plural: 'radio waves', lo: place(10, -1), range: '1 m and longer', use: 'radio and TV broadcasts',
      note: 'Radio waves are not sound: a radio turns them into sound.' },
    { id: 'microwave', name: 'Microwave', plural: 'microwaves', lo: place(10, -4), range: '1 mm to 1 m', use: 'Wi-Fi, phones and microwave ovens',
      note: 'A microwave oven uses microwaves to warm food.' },
    { id: 'infrared', name: 'Infrared', plural: 'infrared', lo: place(70, -8), range: '700 nm to 1 mm', use: 'cameras that see warm things',
      note: 'Warm things give off infrared.' },
    { id: 'visible', name: 'Visible', plural: 'visible light', lo: place(40, -8), range: '400 to 700 nm', use: 'what our eyes see',
      note: 'The only waves here our eyes can see.' },
    { id: 'ultraviolet', name: 'Ultraviolet', plural: 'ultraviolet', lo: place(10, -9), range: '10 to 400 nm', use: 'UV lamps that kill germs',
      note: 'Ultraviolet, X-rays and gamma rays can damage living cells.' },
    { id: 'xray', name: 'X-ray', plural: 'X-rays', lo: place(10, -12), range: '10 pm to 10 nm', use: 'pictures of bones',
      note: 'Ultraviolet, X-rays and gamma rays can damage living cells.' },
    { id: 'gamma', name: 'Gamma ray', plural: 'gamma rays', lo: place(0, 0), range: 'shorter than 10 pm', use: 'treating some cancers',
      note: 'Ultraviolet, X-rays and gamma rays can damage living cells.' }
  ];
  /* `lo` is each band's SHORT edge (inclusive); the last band has none, it goes on to shorter waves */
  BANDS[2].visibleOwnsEdge = true;                     // infrared is LONGER than 700 nm: at exactly 700 nm the marker reads as visible light (red)
  BANDS.forEach(function (b, i) { b.i = i; b.loKey = i === BANDS.length - 1 ? -Infinity : key(b.lo); });
  function bandIndex(p) {
    /* longest band first: the first whose short edge is not longer than this wavelength */
    for (var i = 0; i < BANDS.length - 1; i++) if (p.key >= BANDS[i].loKey - 1e-12 && !(BANDS[i].visibleOwnsEdge && p.key <= BANDS[i].loKey + 1e-12)) return i;
    return BANDS.length - 1;
  }
  function band(p) { return BANDS[bandIndex(p)]; }
  /* the edges as the page says them: each band's short edge is the next one's long edge */
  var EDGES = [place(10, -1), place(10, -4), place(70, -8), place(40, -8), place(10, -9), place(10, -12)];

  /* ── the colors of the visible band: about; neighbors blend, so no edge is a fact of nature ── */
  var COLORS = [
    { id: 'red', name: 'red', from: 700, to: 620, fill: '#d02a2a' },
    { id: 'orange', name: 'orange', from: 620, to: 590, fill: '#f08a1a' },
    { id: 'yellow', name: 'yellow', from: 590, to: 570, fill: '#f2d21a' },
    { id: 'green', name: 'green', from: 570, to: 495, fill: '#3a9a3a' },
    { id: 'blue', name: 'blue', from: 495, to: 450, fill: '#2a5fd0' },
    { id: 'violet', name: 'violet', from: 450, to: 400, fill: '#7b3fa0' }
  ];
  /* the color at a wavelength in the visible band (nm), or null outside it */
  function colorOf(p) {
    var nm = p.meters * 1e9;
    if (band(p).id !== 'visible') return null;
    for (var i = 0; i < COLORS.length; i++) if (nm <= COLORS[i].from + 1e-6 && nm > COLORS[i].to - 1e-6) return COLORS[i];
    return COLORS[COLORS.length - 1];
  }

  /* ── the strip: positions on a scale of powers of ten ── */
  var STRIP = { top: 1e3, decades: 16 };            // from 1 km to 0.1 pm: 16 powers of ten
  function decades(p) { return 3 - p.key; }          // how many tens shorter than 1 km (0 to 16)
  function nearest(meters) {
    var lk = Math.log10(meters), best = 0, bd = Infinity;
    for (var i = 0; i < places.length; i++) { var d = Math.abs(places[i].key - lk); if (d < bd) { bd = d; best = i; } }
    return best;
  }
  /* the place nearest to a position on the strip, in decades from the left end */
  function nearestDecades(dec) {
    var best = 0, bd = Infinity;
    for (var i = 0; i < places.length; i++) { var d = Math.abs(decades(places[i]) - dec); if (d < bd) { bd = d; best = i; } }
    return best;
  }

  /* what the marker says at place i: everything the page and the sheet print, from one place */
  function reading(i) {
    var p = places[Math.max(0, Math.min(places.length - 1, Math.round(i)))], b = band(p), w = wavelength(p), f = frequency(p), col = colorOf(p);
    return { i: p.i, place: p, band: b, wavelength: w, frequency: f, color: col, use: b.use, range: b.range, key: p.key };
  }
  /* one sentence for speech, never more than the marker shows */
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function says(i) {
    var r = reading(i);
    return cap(r.band.plural) + (r.color ? ', about ' + r.color.name : '') + '. Wavelength ' + r.wavelength.say + ', frequency ' + r.frequency.say + '. Used for: ' + r.use + '.';
  }

  /* ── the sheet's four wavelengths: the marker's own and three from other bands, in an order that is neither rising, falling nor zigzag ── */
  var POOL = {
    radio: [place(30, -1), place(20, 1), place(60, 1), place(10, 2), place(25, 1)],
    microwave: [place(12, -2), place(30, -3), place(50, -4), place(25, -2), place(20, -4), place(125, -3)],
    infrared: [place(10, -6), place(30, -7), place(10, -5), place(75, -8), place(20, -6)],
    visible: [place(45, -8), place(55, -8), place(60, -8), place(65, -8), place(42, -8)],
    ultraviolet: [place(30, -8), place(10, -8), place(20, -9), place(50, -9), place(15, -8)],
    xray: [place(10, -10), place(10, -11), place(20, -12), place(50, -12), place(30, -11)],
    gamma: [place(50, -13), place(10, -13), place(50, -14), place(10, -14), place(20, -13)]
  };
  function indexOfPlace(pl) { for (var i = 0; i < places.length; i++) if (places[i].m === pl.m && places[i].q === pl.q) return i; return -1; }
  function lcg(seed) { var s = (seed * 2654435761 + 40503) >>> 0; return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
  /* signs of the three steps between four numbers: not all the same (monotone) and not alternating (a zigzag) */
  function patternless(a) {
    var s = [], i;
    for (i = 1; i < 4; i++) s.push(a[i] > a[i - 1] ? 1 : -1);
    var mono = s[0] === s[1] && s[1] === s[2], zig = s[0] !== s[1] && s[1] !== s[2];
    return !mono && !zig;
  }
  function sheetRows(i) {
    var mine = reading(i), rnd = lcg(mine.i + 1), others = [0, 1, 2, 3, 4, 5, 6].filter(function (k) { return k !== mine.band.i; });
    for (var k = others.length - 1; k > 0; k--) { var j = Math.floor(rnd() * (k + 1)), t = others[k]; others[k] = others[j]; others[j] = t; }
    var bandsPicked = [mine.band.i].concat(others.slice(0, 3));
    var order, tries = 0;
    do {
      order = bandsPicked.slice();
      for (var q = order.length - 1; q > 0; q--) { var r = Math.floor(rnd() * (q + 1)), tt = order[q]; order[q] = order[r]; order[r] = tt; }
      tries++;
    } while (!patternless(order) && tries < 200);
    return order.map(function (bi, row) {
      var idx;
      if (bi === mine.band.i) idx = mine.i;
      else {
        var pool = POOL[BANDS[bi].id], at = Math.floor(rnd() * pool.length);
        idx = indexOfPlace(pool[at]);
      }
      var rd = reading(idx);
      rd.label = 'ABCD'.charAt(row);
      return rd;
    });
  }

  global.WaveSpectrum = {
    C: C, STRIP: STRIP, BANDS: BANDS, EDGES: EDGES, COLORS: COLORS, PLACES: places, COUNT: places.length,
    wavelength: wavelength, frequency: frequency, band: band, bandIndex: bandIndex, colorOf: colorOf,
    reading: reading, says: says, decades: decades, nearest: nearest, nearestDecades: nearestDecades,
    indexOfPlace: indexOfPlace, place: place, keyOf: key, sheetRows: sheetRows, patternless: patternless, plain: plain
  };
})(typeof window !== 'undefined' ? window : this);
