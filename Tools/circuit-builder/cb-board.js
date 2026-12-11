/* cb-board.js — CircuitBoard, the rules of building on 149 Circuit Builder's board (improvement list S07, part 2).
   Pure: no DOM, no storage, no randomness. The page (Tools/149-circuit-builder.html) calls these for every change a
   teacher makes by pointer or by keyboard, so the two routes cannot differ; Tools/circuit-builder/test/cb-board.test.mjs
   holds them and plants bugs.

   THE BOARD is 18 columns by 10 rows of points; a point's node number is row * 18 + col (CircuitPresets' numbering,
   and what CircuitSolver takes as it is). A PART sits on one EDGE, two neighbouring points: `a` and `b`. A WIRE entry
   is one edge too. An edge holds one thing: a part or one piece of wire, never both and never two. Parts and wires
   meet only at points, which is what joins them. At most 40 parts and 120 pieces of wire.

   Every function that changes a net changes it in place and returns what happened:
     place(net, type, at, dir, value)  put a part with terminal `a` on point `at` and `b` one step in direction `dir`
                                       (0 right, 1 down, 2 left, 3 up). If that edge is off the board or taken, the
                                       next direction clockwise is tried, and so on round.
                                       -> { ok: true, part, dir } | { ok: false, reason: 'full' | 'no-room' | 'type' }
     rotate(net, id)                   turn a part a quarter clockwise about its `a` terminal, to the next edge that
                                       is free. -> { ok: true, part, dir } | { ok: false, reason: 'no-room' | 'missing' }
     addWire(net, a, b)                one piece. -> { ok: true, added: true | false (a wire was there already) }
                                       | { ok: false, reason: 'part' | 'full' | 'apart' | 'off' }
     lay(net, from, to)                wire from one point to another, along the row first and then the column,
                                       stopping where a part is in the way or the board is full.
                                       -> { added, reached (the last point reached), blocked: null | 'part' | 'full' }
     removePart(net, id)               -> the part, or null
     removeWire(net, a, b)             -> true | false
     removeAt(net, point)              what Delete takes at a point: a part with a terminal there (one whose `a` is
                                       there first), or else every piece of wire that ends there.
                                       -> { kind: 'part', part } | { kind: 'wire', count } | null
     setValue(net, id, value)          a battery's volts or a resistor's ohms, from the choices only. -> true | false
   and the questions:
     at(net, point)                    -> { part: the part Delete or Rotate would take there or null, wires: [index] }
     occupant(net, a, b)               -> { kind: 'part', part } | { kind: 'wire', index } | null
     where(point)                      -> 'column 4, row 3' (both counted from 1)
     nameFor(net, type), newId(net), walk(from, to), step(point, dir), dirOf(a, b), isEmpty(net) */
(function (root) {
  'use strict';
  var COLS = 18, ROWS = 10, MAX_PARTS = 40, MAX_WIRES = 120;
  var TYPES = ['battery', 'bulb', 'resistor', 'switch', 'ammeter', 'voltmeter'];
  var NOUN = { battery: 'Battery', bulb: 'Bulb', resistor: 'Resistor', 'switch': 'Switch', ammeter: 'Ammeter', voltmeter: 'Voltmeter' };
  var BATTERY_VOLTS = [1.5, 3.0, 4.5, 6.0, 9.0], RESISTOR_OHMS = [5, 10, 20, 50, 100];
  var DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];

  function col(n) { return n % COLS; }
  function row(n) { return Math.floor(n / COLS); }
  function node(c, r) { return r * COLS + c; }
  function onBoard(n) { return typeof n === 'number' && n === Math.floor(n) && n >= 0 && n < COLS * ROWS; }
  function adjacent(a, b) {
    return onBoard(a) && onBoard(b) && Math.abs(col(a) - col(b)) + Math.abs(row(a) - row(b)) === 1;
  }
  /* one step from a point, or null off the edge of the board */
  function step(n, dir) {
    var c = col(n) + DX[dir], r = row(n) + DY[dir];
    return c < 0 || c >= COLS || r < 0 || r >= ROWS ? null : node(c, r);
  }
  function dirOf(a, b) {
    for (var d = 0; d < 4; d++) if (step(a, d) === b) return d;
    return -1;
  }
  function same(a, b, c, d) { return (a === c && b === d) || (a === d && b === c); }
  function where(n) { return 'column ' + (col(n) + 1) + ', row ' + (row(n) + 1); }

  function occupant(net, a, b, exceptId) {
    var i;
    for (i = 0; i < net.parts.length; i++) {
      var p = net.parts[i];
      if (p.id !== exceptId && same(p.a, p.b, a, b)) return { kind: 'part', part: p };
    }
    for (i = 0; i < net.wires.length; i++) if (same(net.wires[i][0], net.wires[i][1], a, b)) return { kind: 'wire', index: i };
    return null;
  }

  function find(net, id) {
    for (var i = 0; i < net.parts.length; i++) if (net.parts[i].id === id) return net.parts[i];
    return null;
  }
  function newId(net) {
    for (var k = 1; ; k++) if (!find(net, 'p' + k)) return 'p' + k;
  }
  /* A, B ... Z, AA, AB ... */
  function letters(k) {
    var s = '';
    for (k = k + 1; k > 0; k = Math.floor((k - 1) / 26)) s = String.fromCharCode(65 + (k - 1) % 26) + s;
    return s;
  }
  /* Bulbs are lettered (Bulb A, Bulb B); the rest are numbered from the second on (Battery, Battery 2). The first
     name no part on the board has. */
  function nameFor(net, type) {
    var used = {};
    net.parts.forEach(function (p) { used[p.name] = true; });
    for (var k = 0; ; k++) {
      var name = type === 'bulb' ? 'Bulb ' + letters(k) : NOUN[type] + (k ? ' ' + (k + 1) : '');
      if (!used[name]) return name;
    }
  }
  function defaultValue(type, value) {
    var v = value || {};
    if (type === 'battery') return { V: BATTERY_VOLTS.indexOf(v.V) >= 0 ? v.V : 3.0 };
    if (type === 'resistor') return { R: RESISTOR_OHMS.indexOf(v.R) >= 0 ? v.R : 10 };
    if (type === 'switch') return { closed: !!v.closed };
    return {};
  }

  function place(net, type, at, dir, value) {
    if (TYPES.indexOf(type) < 0 || !onBoard(at)) return { ok: false, reason: 'type' };
    if (net.parts.length >= MAX_PARTS) return { ok: false, reason: 'full' };
    var first = dir >= 0 && dir < 4 ? dir : 0;
    for (var k = 0; k < 4; k++) {
      var d = (first + k) % 4, b = step(at, d);
      if (b === null || occupant(net, at, b)) continue;
      var part = { id: newId(net), type: type, name: nameFor(net, type), a: at, b: b, value: defaultValue(type, value) };
      net.parts.push(part);
      return { ok: true, part: part, dir: d };
    }
    return { ok: false, reason: 'no-room' };
  }

  function rotate(net, id) {
    var part = find(net, id);
    if (!part) return { ok: false, reason: 'missing' };
    var now = dirOf(part.a, part.b);
    for (var k = 1; k < 4; k++) {
      var d = (now + k) % 4, b = step(part.a, d);
      if (b === null || occupant(net, part.a, b, id)) continue;
      part.b = b;
      delete part.label;   /* a preset's label side was chosen for where the part lay */
      return { ok: true, part: part, dir: d };
    }
    return { ok: false, reason: 'no-room' };
  }

  function addWire(net, a, b) {
    if (!onBoard(a) || !onBoard(b)) return { ok: false, reason: 'off' };
    if (!adjacent(a, b)) return { ok: false, reason: 'apart' };
    var o = occupant(net, a, b);
    if (o && o.kind === 'wire') return { ok: true, added: false };
    if (o) return { ok: false, reason: 'part' };
    if (net.wires.length >= MAX_WIRES) return { ok: false, reason: 'full' };
    net.wires.push([a, b]);
    return { ok: true, added: true };
  }

  /* the points from one to another, one step at a time: along the row first, then the column */
  function walk(from, to) {
    var out = [], c = col(from), r = row(from), c2 = col(to), r2 = row(to);
    while (c !== c2) { c += c2 > c ? 1 : -1; out.push(node(c, r)); }
    while (r !== r2) { r += r2 > r ? 1 : -1; out.push(node(c, r)); }
    return out;
  }
  function lay(net, from, to) {
    var out = { added: 0, reached: from, blocked: null };
    if (!onBoard(from) || !onBoard(to)) return out;
    var path = walk(from, to);
    for (var i = 0; i < path.length; i++) {
      var res = addWire(net, out.reached, path[i]);
      if (!res.ok) { out.blocked = res.reason; break; }
      if (res.added) out.added++;
      out.reached = path[i];
    }
    return out;
  }

  function removePart(net, id) {
    for (var i = 0; i < net.parts.length; i++) if (net.parts[i].id === id) return net.parts.splice(i, 1)[0];
    return null;
  }
  function removeWire(net, a, b) {
    for (var i = 0; i < net.wires.length; i++) {
      if (same(net.wires[i][0], net.wires[i][1], a, b)) { net.wires.splice(i, 1); return true; }
    }
    return false;
  }
  function at(net, n) {
    var part = null, wires = [], i;
    for (i = 0; i < net.parts.length; i++) if (net.parts[i].a === n) { part = net.parts[i]; break; }
    if (!part) for (i = 0; i < net.parts.length; i++) if (net.parts[i].b === n) { part = net.parts[i]; break; }
    for (i = 0; i < net.wires.length; i++) if (net.wires[i][0] === n || net.wires[i][1] === n) wires.push(i);
    return { part: part, wires: wires };
  }
  function removeAt(net, n) {
    var here = at(net, n);
    if (here.part) return { kind: 'part', part: removePart(net, here.part.id) };
    if (!here.wires.length) return null;
    net.wires = net.wires.filter(function (w) { return w[0] !== n && w[1] !== n; });
    return { kind: 'wire', count: here.wires.length };
  }

  function setValue(net, id, value) {
    var part = find(net, id), v = value || {};
    if (!part) return false;
    if (part.type === 'battery' && BATTERY_VOLTS.indexOf(v.V) >= 0) { part.value.V = v.V; return true; }
    if (part.type === 'resistor' && RESISTOR_OHMS.indexOf(v.R) >= 0) { part.value.R = v.R; return true; }
    return false;
  }
  function isEmpty(net) { return !net.parts.length && !net.wires.length; }

  root.CircuitBoard = {
    COLS: COLS, ROWS: ROWS, MAX_PARTS: MAX_PARTS, MAX_WIRES: MAX_WIRES, TYPES: TYPES, NOUN: NOUN,
    BATTERY_VOLTS: BATTERY_VOLTS, RESISTOR_OHMS: RESISTOR_OHMS,
    col: col, row: row, node: node, onBoard: onBoard, adjacent: adjacent, step: step, dirOf: dirOf, where: where,
    occupant: occupant, find: find, newId: newId, nameFor: nameFor,
    place: place, rotate: rotate, addWire: addWire, walk: walk, lay: lay,
    removePart: removePart, removeWire: removeWire, at: at, removeAt: removeAt, setValue: setValue, isEmpty: isEmpty
  };
})(typeof window !== 'undefined' ? window : globalThis);
