/* rdg-model.js — the model of 163 Redistricting Grid (wishlist WH18, AI-489). `window.RdgModel` (globalThis in Node).
   Pure: no DOM, no storage, no clock. Held by Tools/redistricting-grid/test/rdg-model.test.mjs (npm run test:rdg-model).

   A plan is a square grid of voters (each 'P' Purple or 'O' Orange) and, for every cell, a district number 1..k, or 0 for "not in a
   district yet". Nothing here names a real place, party or person.

   HOW EQUAL IS MEASURED. Equality is the number of voters in a district. With the tolerance at 0 (the default) every district must have
   exactly cells / districts voters; a tolerance of t lets each district have that many, give or take t voters. It is never a
   percentage and never anything about who the voters are.

   CONTIGUOUS. A district is in one piece when every voter in it can be reached from every other by stepping from a cell to the cell
   above, below, left or right of it, staying inside the district. Two cells that touch only at a corner are NOT joined.

   FINISHED. A plan counts as finished only when every cell is in a district, every district is the right size and every district is
   one piece. Until then check() gives no seat count at all (seats is null) and says, district by district, what is missing.

   TIES. A district with exactly as many Purple as Orange voters is a tie and nobody's seat: seats.tie counts them, and
   seats.P + seats.O + seats.tie is always the number of districts.

   check(plan)            the full reading of a plan: per district { id, size, pieces, contiguous, purple, orange, winner }, the
                          overall flags, problems (sentences, in district order) and seats (null unless the plan is finished)
   districtCounts(w, h)   the numbers of districts that divide the grid evenly (2 to 8, at least 4 voters each)
   SIZES / TOLERANCES     what the page offers
   lineCells(...)         the cells between two cells, each sharing an edge with the one before (a fast drag leaves no gap)
   PRESETS / PRESET_VOTERS  three hand-made plans on one 10 x 10 layout of 60 Purple and 40 Orange
   makeVoters(w, h, nP, seed)  a seeded layout with exactly nP Purple voters, clumped a little like real neighbourhoods
   swapColors(voters)    every P to O and O to P: the same lesson the other way round
   validateRecord(rec)    a saved plan read with care: the clean record, or null */
(function (root) {
  'use strict';

  var SIZES = [5, 6, 7, 8, 9, 10];
  var TOLERANCES = [0, 1, 2];
  var MAX_DISTRICTS = 8;
  var MIN_DISTRICT_VOTERS = 4;
  var NAME_MAX = 40;

  /* ---- sizes ---- */
  function districtCounts(w, h) {
    var cells = w * h, out = [];
    for (var k = 2; k <= MAX_DISTRICTS; k++) {
      if (cells % k === 0 && cells / k >= MIN_DISTRICT_VOTERS) out.push(k);
    }
    return out;
  }
  function offered() {
    return SIZES.map(function (n) { return { w: n, h: n, counts: districtCounts(n, n) }; }).filter(function (o) { return o.counts.length > 0; });
  }
  function target(w, h, k) { return (w * h) / k; }
  function range(w, h, k, tol) { var t = target(w, h, k); return { target: t, lo: t - tol, hi: t + tol }; }

  /* ---- neighbours and pieces ---- */
  function neighbours(i, w, h) {
    var x = i % w, y = (i - x) / w, r = [];
    if (x > 0) r.push(i - 1);
    if (x < w - 1) r.push(i + 1);
    if (y > 0) r.push(i - w);
    if (y < h - 1) r.push(i + w);
    return r;
  }
  /* How many separate pieces district d is in (0 when it has no cell): breadth-first from each cell not yet reached. */
  function piecesOf(districts, w, h, d) {
    var n = w * h, seen = new Array(n), pieces = 0, i, j, q, nb, c;
    for (i = 0; i < n; i++) seen[i] = false;
    for (i = 0; i < n; i++) {
      if (districts[i] !== d || seen[i]) continue;
      pieces++;
      seen[i] = true; q = [i];
      while (q.length) {
        c = q.pop(); nb = neighbours(c, w, h);
        for (j = 0; j < nb.length; j++) {
          if (districts[nb[j]] === d && !seen[nb[j]]) { seen[nb[j]] = true; q.push(nb[j]); }
        }
      }
    }
    return pieces;
  }

  /* ---- words ---- */
  var NUM_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  function voters(n) { return n + (n === 1 ? ' voter' : ' voters'); }
  function piecesWords(n) { return (NUM_WORDS[n] || String(n)) + ' pieces'; }
  function needsText(rg) { return rg.lo === rg.hi ? String(rg.lo) : rg.lo + ' to ' + rg.hi; }
  function winnerName(c) { return c === 'P' ? 'Purple' : c === 'O' ? 'Orange' : 'a tie'; }

  /* ---- check ---- */
  function asArray(v) { return typeof v === 'string' ? v.split('') : v; }
  /* plan = { w, h, k, tol, voters: 'PO..' | ['P','O',..], districts: [0..k] } */
  function check(plan) {
    var w = plan.w, h = plan.h, k = plan.k, tol = plan.tol || 0, vs = asArray(plan.voters), ds = plan.districts;
    var n = w * h, rg = range(w, h, k, tol), i, d;
    var out = { w: w, h: h, k: k, tol: tol, cells: n, target: rg.target, lo: rg.lo, hi: rg.hi, districts: [], problems: [],
      votes: { P: 0, O: 0 }, unassigned: 0 };
    for (i = 0; i < n; i++) { if (vs[i] === 'P') out.votes.P++; else out.votes.O++; }
    var rows = [];
    for (d = 1; d <= k; d++) rows.push({ id: d, size: 0, pieces: 0, contiguous: false, purple: 0, orange: 0, winner: null, sizeOk: false });
    for (i = 0; i < n; i++) {
      d = ds[i];
      if (d >= 1 && d <= k) {
        rows[d - 1].size++;
        if (vs[i] === 'P') rows[d - 1].purple++; else rows[d - 1].orange++;
      } else out.unassigned++;
    }
    var allSize = true, allOne = true;
    rows.forEach(function (r) {
      r.pieces = piecesOf(ds, w, h, r.id);
      r.contiguous = r.pieces === 1;
      r.sizeOk = r.size >= rg.lo && r.size <= rg.hi && r.size > 0;
      r.winner = r.size === 0 ? null : r.purple > r.orange ? 'P' : r.orange > r.purple ? 'O' : 'tie';
      if (!r.sizeOk) allSize = false;
      if (r.size > 0 && !r.contiguous) allOne = false;
      if (r.size === 0) allOne = false;
    });
    out.districts = rows;
    out.complete = out.unassigned === 0;
    out.balanced = allSize;
    out.allContiguous = allOne;
    out.valid = out.complete && allSize && allOne;
    if (out.unassigned > 0) {
      out.problems.push(out.unassigned === 1 ? '1 voter is not in a district yet.' : out.unassigned + ' voters are not in a district yet.');
    }
    rows.forEach(function (r) {
      if (r.size === 0) { out.problems.push('District ' + r.id + ' has no voters yet.'); return; }
      if (!r.contiguous) out.problems.push('District ' + r.id + ' is in ' + piecesWords(r.pieces) + '.');
      if (!r.sizeOk) out.problems.push('District ' + r.id + ' has ' + voters(r.size) + ', needs ' + needsText(rg) + '.');
    });
    if (out.valid) {
      var s = { P: 0, O: 0, tie: 0 };
      rows.forEach(function (r) { s[r.winner]++; });
      out.seats = s;
    } else out.seats = null;
    return out;
  }

  /* percent of the voters, whole numbers */
  function percent(part, whole) { return whole ? Math.round((100 * part) / whole) : 0; }
  function seatWord(n) { return n === 1 ? 'seat' : 'seats'; }
  /* '60% of voters, 3 of 5 seats' */
  function shareLine(color, res) {
    var key = color === 'Purple' ? 'P' : 'O';
    var tot = res.votes.P + res.votes.O;
    var line = percent(res.votes[key], tot) + '% of voters';
    if (res.seats) line += ', ' + res.seats[key] + ' of ' + res.k + ' ' + seatWord(res.k);
    return line;
  }

  /* ---- a drag: the cells between two cells, 4-connected ---- */
  function lineCells(x0, y0, x1, y1) {
    var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x1 > x0 ? 1 : -1, sy = y1 > y0 ? 1 : -1;
    var x = x0, y = y0, ix = 0, iy = 0, cells = [[x, y]];
    while (ix < dx || iy < dy) {
      var stepX;
      if (ix >= dx) stepX = false;
      else if (iy >= dy) stepX = true;
      else stepX = (0.5 + ix) / dx < (0.5 + iy) / dy;
      if (stepX) { x += sx; ix++; } else { y += sy; iy++; }
      cells.push([x, y]);
    }
    return cells;
  }

  /* ---- voters ---- */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /* A layout with exactly nP Purple voters: a random field smoothed twice with its neighbours (so like voters sit a little
     together, as in a town), and the nP highest cells are Purple. Same seed, same layout, on any machine. */
  function makeVoters(w, h, nP, seed) {
    var n = w * h, r = rng((seed * 7919) + (w * 131) + (h * 17) + (nP * 3)), f = [], g, i, p, s, c, j, nb;
    for (i = 0; i < n; i++) f.push(r());
    for (p = 0; p < 2; p++) {
      g = [];
      for (i = 0; i < n; i++) {
        nb = neighbours(i, w, h); s = f[i] * 2; c = 2;
        for (j = 0; j < nb.length; j++) { s += f[nb[j]]; c++; }
        g.push(s / c);
      }
      f = g;
    }
    var order = [];
    for (i = 0; i < n; i++) order.push(i);
    order.sort(function (a, b) { return (f[b] - f[a]) || (a - b); });
    var v = [];
    for (i = 0; i < n; i++) v.push('O');
    for (i = 0; i < nP && i < n; i++) v[order[i]] = 'P';
    return v.join('');
  }
  function swapColors(v) {
    var s = asArray(v), out = '', i;
    for (i = 0; i < s.length; i++) out += s[i] === 'P' ? 'O' : 'P';
    return out;
  }
  /* The Purple counts the page offers for a grid: about 40, 50 and 60 percent, each at least one fewer than all. */
  function purpleChoices(cells) {
    var seen = {}, out = [];
    [0.4, 0.5, 0.6].forEach(function (f) {
      var v = Math.round(cells * f);
      if (v >= 1 && v < cells && !seen[v]) { seen[v] = true; out.push(v); }
    });
    return out;
  }

  /* ---- the presets: ONE layout of 100 voters, 60 Purple and 40 Orange, five districts of 20 ---- */
  var PRESET_VOTERS =
    'OOPPPPPPPP' +
    'PPPPPOOPOP' +
    'PPPPPOPPOO' +
    'POPOPOPPPP' +
    'OPOPPPOPPP' +
    'OPOPPPOOPP' +
    'OPOOOPPPOO' +
    'PPPOOPPOOO' +
    'OPPOOPPOPO' +
    'OPPOOOOOPP';
  var PRESETS = [
    { id: 'A', name: 'Plan A', short: 'Five bands across the grid',
      what: 'Five bands, each two rows tall. The voters are mixed: Purple has more voters in three bands and Orange in two, so the seats come out close to the shares of the votes.',
      plan:
        '1111111111' + '1111111111' +
        '2222222222' + '2222222222' +
        '3333333333' + '3333333333' +
        '4444444444' + '4444444444' +
        '5555555555' + '5555555555' },
    { id: 'B', name: 'Plan B', short: 'Five bands down the grid',
      what: 'Cracking Orange: the 40 Orange voters are split up so that they are 8 of the 20 voters in every district. Orange is a minority in all five, so it wins no seat, with 40% of the votes.',
      plan:
        '1122334455' + '1122334455' + '1122334455' + '1122334455' + '1122334455' +
        '1122334455' + '1122334455' + '1122334455' + '1122334455' + '1122334455' },
    { id: 'C', name: 'Plan C', short: 'Five districts of different shapes',
      what: 'Packing Purple: districts 1 and 2 gather 34 of the 60 Purple voters, far more than they need to win, and Purple wins those two. The 26 Purple voters left are spread over districts 3, 4 and 5, where Orange has 11, 12 and 11 of the 20 voters. Orange wins 3 of 5 seats with 40% of the votes.',
      plan:
        '1111112222' +
        '1111133222' +
        '1111132222' +
        '1113132222' +
        '3333333222' +
        '3333333422' +
        '5555553444' +
        '5555544444' +
        '5555544444' +
        '5555444444' }
  ];
  PRESETS.forEach(function (p) { p.districts = p.plan.split('').map(Number); });

  /* The words of a preset for the voters as they are: with the colors swapped, the 60-voter color is Orange. */
  function presetWhat(id, swapped) {
    var p = presetById(id);
    if (!p || !swapped) return p ? p.what : '';
    return p.what.replace(/Purple|Orange/g, function (m) { return m === 'Purple' ? 'Orange' : 'Purple'; });
  }
  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return null;
  }
  /* A preset read on the layout (swapped or not): the result of check(). */
  function presetResult(id, swapped) {
    var p = presetById(id);
    return check({ w: 10, h: 10, k: 5, tol: 0, voters: swapped ? swapColors(PRESET_VOTERS) : PRESET_VOTERS, districts: p.districts });
  }

  /* ---- plans as text ---- */
  function encodePlan(ds) { return ds.join(''); }
  function decodePlan(s, n, k) {
    if (typeof s !== 'string' || s.length !== n) return null;
    var out = [], i, c;
    for (i = 0; i < n; i++) {
      c = s.charCodeAt(i) - 48;
      if (c < 0 || c > k) return null;
      out.push(c);
    }
    return out;
  }
  function cleanName(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, NAME_MAX); }

  /* A saved plan read with care: the clean record, or null. Nothing here repairs a damaged record into something else. */
  function validateRecord(rec) {
    if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return null;
    var w = rec.w, h = rec.h, k = rec.k, tol = rec.tol;
    if (typeof w !== 'number' || w !== h || SIZES.indexOf(w) < 0) return null;
    if (districtCounts(w, h).indexOf(k) < 0) return null;
    if (TOLERANCES.indexOf(tol) < 0) return null;
    var n = w * h;
    if (typeof rec.voters !== 'string' || rec.voters.length !== n || !/^[PO]+$/.test(rec.voters)) return null;
    if (!decodePlan(rec.plan, n, k)) return null;
    if (typeof rec.name !== 'string') return null;
    var name = cleanName(rec.name);
    if (!name) return null;
    if (typeof rec.id !== 'string' || !/^[a-z0-9]{4,24}$/.test(rec.id)) return null;
    return { id: rec.id, name: name, w: w, h: h, k: k, tol: tol, voters: rec.voters, plan: rec.plan };
  }

  /* The plan left on the grid, kept beside the named plans: the same checks as a saved plan, without a name, plus whether the result was hidden. */
  function validateDraft(d) {
    if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
    var w = d.w, h = d.h, k = d.k, tol = d.tol;
    if (typeof w !== 'number' || w !== h || SIZES.indexOf(w) < 0) return null;
    if (districtCounts(w, h).indexOf(k) < 0) return null;
    if (TOLERANCES.indexOf(tol) < 0) return null;
    var n = w * h;
    if (typeof d.voters !== 'string' || d.voters.length !== n || !/^[PO]+$/.test(d.voters)) return null;
    if (!decodePlan(d.plan, n, k)) return null;
    return { w: w, h: h, k: k, tol: tol, voters: d.voters, plan: d.plan, hidden: d.hidden === true };
  }

  root.RdgModel = {
    SIZES: SIZES, TOLERANCES: TOLERANCES, MAX_DISTRICTS: MAX_DISTRICTS, NAME_MAX: NAME_MAX,
    districtCounts: districtCounts, offered: offered, target: target, range: range, neighbours: neighbours, piecesOf: piecesOf,
    check: check, percent: percent, shareLine: shareLine, voters: voters, needsText: needsText, winnerName: winnerName, seatWord: seatWord,
    lineCells: lineCells, makeVoters: makeVoters, swapColors: swapColors, purpleChoices: purpleChoices,
    PRESET_VOTERS: PRESET_VOTERS, PRESETS: PRESETS, presetById: presetById, presetWhat: presetWhat, presetResult: presetResult,
    encodePlan: encodePlan, decodePlan: decodePlan, cleanName: cleanName, validateRecord: validateRecord, validateDraft: validateDraft
  };
})(typeof window !== 'undefined' ? window : globalThis);
