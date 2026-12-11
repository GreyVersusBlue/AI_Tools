/* cb-presets.js — CircuitPresets, the seven circuits 149 Circuit Builder opens with (improvement list S07, step 7).
   Pure data: each preset is a netlist CircuitSolver.solve() takes as it is, laid out on the board's grid.

   THE BOARD is 18 columns by 10 rows of points, 50 px apart; a point's node number is row * 18 + col. A part sits
   on two neighbouring points (a, b); a wire entry is one unit edge between neighbours. A battery's `a` is its +
   terminal. Row 0 is left empty (the stage's banner is drawn over it).

   Besides what the solver reads, a part carries what the page shows: `name` (its label) and `label`, the side of
   the part its label is drawn on ('below', 'above', 'left', 'right'), chosen here so no two labels meet.
   `say` is the one sentence the page puts beside the circuit. */
(function (root) {
  'use strict';
  var COLS = 18, ROWS = 10;
  function N(col, row) { return row * COLS + col; }
  /* unit wire edges along a path of corner points [[col, row], ...]; each leg is straight */
  function path(points) {
    var out = [];
    for (var i = 0; i + 1 < points.length; i++) {
      var c = points[i][0], r = points[i][1], c2 = points[i + 1][0], r2 = points[i + 1][1];
      if (c !== c2 && r !== r2) throw new Error('CircuitPresets: a wire leg must be straight');
      while (c !== c2 || r !== r2) {
        var nc = c + Math.sign(c2 - c), nr = r + Math.sign(r2 - r);
        out.push([N(c, r), N(nc, nr)]);
        c = nc; r = nr;
      }
    }
    return out;
  }
  function wires() { return Array.prototype.concat.apply([], Array.prototype.map.call(arguments, path)); }
  function battery(V) { return { id: 'battery', type: 'battery', name: 'Battery', a: N(3, 5), b: N(3, 6), value: { V: V }, label: 'left' }; }
  function bulb(id, name, a, b, label) { return { id: id, type: 'bulb', name: name, a: N(a[0], a[1]), b: N(b[0], b[1]), value: {}, label: label }; }

  var PRESETS = [
    { id: 'one', name: 'One bulb',
      say: 'One bulb on a 4.50 V battery. The bulb is at the voltage it is rated for, so it is at full brightness.',
      parts: [battery(4.5), bulb('A', 'Bulb A', [8, 2], [9, 2], 'below')],
      wires: wires([[3, 5], [3, 2], [8, 2]], [[9, 2], [15, 2], [15, 9], [3, 9], [3, 6]]) },
    { id: 'series', name: 'Two bulbs in series',
      say: 'Two bulbs in series share the battery’s 3.00 V: 1.50 V across each. The same current passes through both, and each is dim.',
      parts: [battery(3.0), bulb('A', 'Bulb A', [6, 2], [7, 2], 'below'), bulb('B', 'Bulb B', [11, 2], [12, 2], 'below')],
      wires: wires([[3, 5], [3, 2], [6, 2]], [[7, 2], [11, 2]], [[12, 2], [15, 2], [15, 9], [3, 9], [3, 6]]) },
    { id: 'parallel', name: 'Two bulbs in parallel',
      say: 'Two bulbs in parallel: each has the battery’s full 3.00 V across it. Each is brighter than in series on the same 3.00 V battery, and the battery’s current is the two bulb currents added: 0.600 A.',
      parts: [battery(3.0), bulb('A', 'Bulb A', [8, 5], [8, 6], 'right'), bulb('B', 'Bulb B', [13, 5], [13, 6], 'right')],
      wires: wires([[3, 5], [3, 2], [13, 2], [13, 5]], [[8, 2], [8, 5]], [[8, 6], [8, 9]], [[13, 6], [13, 9], [3, 9], [3, 6]]) },
    { id: 'mix', name: 'Series and parallel mix',
      say: 'All of the current passes through bulb A, then divides equally between B and C. A has twice the current of B or C and is the brightest.',
      parts: [battery(4.5), bulb('A', 'Bulb A', [5, 2], [6, 2], 'below'), bulb('B', 'Bulb B', [9, 5], [9, 6], 'right'), bulb('C', 'Bulb C', [14, 5], [14, 6], 'right')],
      wires: wires([[3, 5], [3, 2], [5, 2]], [[6, 2], [14, 2], [14, 5]], [[9, 2], [9, 5]], [[9, 6], [9, 9]], [[14, 6], [14, 9], [3, 9], [3, 6]]) },
    { id: 'switch', name: 'Switch in series',
      say: 'A switch in series with a bulb. When the switch is open there is no complete loop, so there is no current anywhere; when it is closed, the bulb lights.',
      parts: [battery(4.5),
        { id: 'S', type: 'switch', name: 'Switch', a: N(6, 2), b: N(7, 2), value: { closed: false }, label: 'below' },
        bulb('A', 'Bulb A', [11, 2], [12, 2], 'below')],
      wires: wires([[3, 5], [3, 2], [6, 2]], [[7, 2], [11, 2]], [[12, 2], [15, 2], [15, 9], [3, 9], [3, 6]]) },
    { id: 'short', name: 'Short circuit (what not to do)',
      say: 'A wire joins the battery’s two terminals with almost no resistance. A very large current would pass through that wire and the battery, and almost none through the bulb. Never do this with a real battery: it overheats.',
      parts: [battery(4.5), bulb('A', 'Bulb A', [10, 2], [11, 2], 'below')],
      wires: wires([[3, 5], [3, 2], [10, 2]], [[11, 2], [15, 2], [15, 9], [3, 9], [3, 6]], [[6, 2], [6, 9]]) },
    { id: 'meters', name: 'Meters practice',
      say: 'The ammeter is in series, so the current being measured passes through it. The voltmeter is connected across the resistor, in parallel with it.',
      parts: [battery(4.5),
        { id: 'AM', type: 'ammeter', name: 'Ammeter', a: N(6, 2), b: N(7, 2), value: {}, label: 'below' },
        { id: 'R', type: 'resistor', name: 'Resistor', a: N(11, 2), b: N(12, 2), value: { R: 20 }, label: 'below' },
        { id: 'VM', type: 'voltmeter', name: 'Voltmeter', a: N(11, 1), b: N(12, 1), value: {}, label: 'right' }],
      wires: wires([[3, 5], [3, 2], [6, 2]], [[7, 2], [11, 2]], [[12, 2], [15, 2], [15, 9], [3, 9], [3, 6]],
        [[11, 2], [11, 1]], [[12, 1], [12, 2]]) }
  ];

  /* a fresh copy, so the page can toggle a switch without changing the preset */
  function get(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return JSON.parse(JSON.stringify(PRESETS[i]));
    return null;
  }
  root.CircuitPresets = { COLS: COLS, ROWS: ROWS, node: N, path: path, list: PRESETS, get: get,
    ids: PRESETS.map(function (p) { return p.id; }) };
})(typeof window !== 'undefined' ? window : globalThis);
