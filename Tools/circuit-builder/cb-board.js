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
     movePart(net, id, at)             move a part so its `a` terminal is on point `at`, `b` one step on in the SAME
                                       direction it lay; nothing else changes (a wire stays where it is: the part
                                       is joined to whatever it lands on). Refused, and nothing changed, when `b`
                                       would be off the board or the edge is taken by another part or a wire. A
                                       part dropped where it is stays. A preset's label side is dropped.
                                       -> { ok: true, part, moved: true | false } | { ok: false, reason: 'missing' | 'off' | 'taken' }
     setValue(net, id, value)          a battery's volts or a resistor's ohms, from the choices only. -> true | false
   and the questions:
     at(net, point)                    -> { part: the part Delete or Rotate would take there or null, wires: [index] }
     occupant(net, a, b)               -> { kind: 'part', part } | { kind: 'wire', index } | null
     where(point)                      -> 'column 4, row 3' (both counted from 1)
     nameFor(net, type), newId(net), walk(from, to), step(point, dir), dirOf(a, b), isEmpty(net)

   A BOARD THAT ARRIVES FROM OUTSIDE (part 3: the ?circuit= link) is never drawn as it came:
     clean(raw)                        any value in; a board that holds every rule above out, or null when `raw` is
                                       not an object. -> { net: { parts, wires }, dropped: how many things were left
                                       out }. A part is kept only with a known type on two neighbouring points of
                                       the board, on an edge nothing kept before it holds, while there are under 40;
                                       its value is one of the choices (a battery's volts, a resistor's ohms), a
                                       switch's `closed` and a bulb's `blown` are true or absent; its id is made here
                                       (p1, p2 ...) and so is its name, unless the name is one nameFor() could have
                                       given that type and no part kept before it has it. A wire is kept the same
                                       way, up to 120. Nothing else in `raw` is copied: no text of the sender's can
                                       reach the page.
     pack(net)                         the board as a short string of [0-9a-z_-] only (so a link stays short enough
                                       for a QR code): '1', then six characters a part (type letter, point `a` as
                                       two base 36 digits, the direction of `b`, the value's place in its choices or
                                       0 / 1 for a switch closed and a bulb blown, the name's number or _), '-', then
                                       three characters a wire (the lower point, and 0 right or 1 down).
     unpack(text)                      -> a board (as clean() gives it), or null. Null for anything pack() could not
                                       have written, and for a board that breaks a rule: a link is refused whole,
                                       never half drawn.
     sameLayout(netA, netB)            the same parts on the same edges in the same order, and the same wires */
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

  function movePart(net, id, at) {
    var part = find(net, id);
    if (!part) return { ok: false, reason: 'missing' };
    if (!onBoard(at)) return { ok: false, reason: 'off' };
    var b = step(at, dirOf(part.a, part.b));
    if (b === null) return { ok: false, reason: 'off' };
    if (occupant(net, at, b, id)) return { ok: false, reason: 'taken' };
    if (part.a === at) return { ok: true, part: part, moved: false };
    part.a = at; part.b = b;
    delete part.label;   /* a preset's label side was chosen for where the part lay */
    return { ok: true, part: part, moved: true };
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

  /* ── a board from outside ── */
  /* the name nameFor() gives the k-th part of a type (k from 0), and k for a name, or -1 */
  function nameOf(type, k) { return type === 'bulb' ? 'Bulb ' + letters(k) : NOUN[type] + (k ? ' ' + (k + 1) : ''); }
  var NAME_MAX = 36 * 36;
  function nameIndex(type, name) {
    if (typeof name !== 'string' || name.length > 20) return -1;
    var m, k;
    if (type === 'bulb') {
      m = /^Bulb ([A-Z]{1,2})$/.exec(name);
      if (!m) return -1;
      for (k = 0, m = m[1]; m.length; m = m.slice(1)) k = k * 26 + (m.charCodeAt(0) - 64);
      return k - 1;
    }
    if (name === NOUN[type]) return 0;
    m = /^([A-Za-z]+) ([1-9][0-9]{0,3})$/.exec(name);
    if (!m || m[1] !== NOUN[type] || Number(m[2]) < 2) return -1;
    return Number(m[2]) - 1;
  }
  function clean(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var net = { parts: [], wires: [] }, dropped = 0, used = {}, unnamed = [];
    var parts = Array.isArray(raw.parts) ? raw.parts : [], wires = Array.isArray(raw.wires) ? raw.wires : [];
    if (!Array.isArray(raw.parts) && raw.parts !== undefined) dropped++;
    if (!Array.isArray(raw.wires) && raw.wires !== undefined) dropped++;
    parts.forEach(function (p) {
      if (!p || typeof p !== 'object' || typeof p.type !== 'string' || TYPES.indexOf(p.type) < 0 || !adjacent(p.a, p.b)
        || net.parts.length >= MAX_PARTS || occupant(net, p.a, p.b)) { dropped++; return; }
      var v = p.value && typeof p.value === 'object' ? p.value : {}, value = defaultValue(p.type, v);
      if (p.type === 'bulb' && v.blown === true) value.blown = true;
      var part = { id: 'p' + (net.parts.length + 1), type: p.type, name: '', a: p.a, b: p.b, value: value };
      var k = nameIndex(p.type, p.name);
      if (k >= 0 && k < NAME_MAX && !used[nameOf(p.type, k)]) { part.name = nameOf(p.type, k); used[part.name] = true; }
      else unnamed.push(part);
      net.parts.push(part);
    });
    unnamed.forEach(function (part) { part.name = nameFor(net, part.type); });
    wires.forEach(function (w) {
      if (!Array.isArray(w) || w.length !== 2 || !adjacent(w[0], w[1]) || net.wires.length >= MAX_WIRES || occupant(net, w[0], w[1])) { dropped++; return; }
      net.wires.push([w[0], w[1]]);
    });
    return { net: net, dropped: dropped };
  }

  var LETTER = { battery: 'b', bulb: 'l', resistor: 'r', 'switch': 's', ammeter: 'a', voltmeter: 'v' };
  var TYPE_OF = { b: 'battery', l: 'bulb', r: 'resistor', s: 'switch', a: 'ammeter', v: 'voltmeter' };
  var PACKED = /^1((?:[blrsav][0-9a-z]{2}[0-3][0-9][0-9a-z_])*)-((?:[0-9a-z]{2}[01])*)$/;
  var PACK_MAX = 2 + MAX_PARTS * 6 + MAX_WIRES * 3;
  function two(n) { return (n < 36 ? '0' : '') + n.toString(36); }
  function pack(net) {
    var out = '1';
    (net.parts || []).forEach(function (p) {
      var v = p.type === 'battery' ? Math.max(0, BATTERY_VOLTS.indexOf(p.value.V)) : p.type === 'resistor' ? Math.max(0, RESISTOR_OHMS.indexOf(p.value.R))
        : p.type === 'switch' ? (p.value.closed ? 1 : 0) : p.type === 'bulb' ? (p.value.blown ? 1 : 0) : 0;
      var k = nameIndex(p.type, p.name);
      out += LETTER[p.type] + two(p.a) + dirOf(p.a, p.b) + v + (k >= 0 && k < 36 ? k.toString(36) : '_');
    });
    out += '-';
    (net.wires || []).forEach(function (w) {
      var lo = Math.min(w[0], w[1]), hi = Math.max(w[0], w[1]);
      out += two(lo) + (hi - lo === 1 ? 0 : 1);
    });
    return out;
  }
  function unpack(text) {
    if (typeof text !== 'string' || text.length > PACK_MAX) return null;
    var m = PACKED.exec(text);
    if (!m) return null;
    var raw = { parts: [], wires: [] }, i, bad = false;
    for (i = 0; i < m[1].length; i += 6) {
      var type = TYPE_OF[m[1].charAt(i)], a = parseInt(m[1].substr(i + 1, 2), 36), d = Number(m[1].charAt(i + 3)), v = Number(m[1].charAt(i + 4)), n = m[1].charAt(i + 5);
      var b = onBoard(a) ? step(a, d) : null, value = {};
      if (b === null) { bad = true; break; }
      if (type === 'battery') { if (v >= BATTERY_VOLTS.length) { bad = true; break; } value.V = BATTERY_VOLTS[v]; }
      else if (type === 'resistor') { if (v >= RESISTOR_OHMS.length) { bad = true; break; } value.R = RESISTOR_OHMS[v]; }
      else if (v > 1 || (v === 1 && type !== 'switch' && type !== 'bulb')) { bad = true; break; }
      else if (type === 'switch') value.closed = v === 1;
      else if (type === 'bulb' && v === 1) value.blown = true;
      raw.parts.push({ type: type, a: a, b: b, value: value, name: n === '_' ? '' : nameOf(type, parseInt(n, 36)) });
    }
    for (i = 0; !bad && i < m[2].length; i += 3) {
      var lo = parseInt(m[2].substr(i, 2), 36), hi = onBoard(lo) ? step(lo, Number(m[2].charAt(i + 2))) : null;
      if (hi === null) { bad = true; break; }
      raw.wires.push([lo, hi]);
    }
    if (bad) return null;
    var res = clean(raw);
    return res && !res.dropped ? res.net : null;
  }
  function sameLayout(x, y) {
    if (!x || !y || x.parts.length !== y.parts.length || x.wires.length !== y.wires.length) return false;
    for (var i = 0; i < x.parts.length; i++) {
      if (x.parts[i].type !== y.parts[i].type || x.parts[i].a !== y.parts[i].a || x.parts[i].b !== y.parts[i].b) return false;
    }
    for (var k = 0; k < x.wires.length; k++) if (!same(x.wires[k][0], x.wires[k][1], y.wires[k][0], y.wires[k][1])) return false;
    return true;
  }

  root.CircuitBoard = {
    COLS: COLS, ROWS: ROWS, MAX_PARTS: MAX_PARTS, MAX_WIRES: MAX_WIRES, TYPES: TYPES, NOUN: NOUN,
    BATTERY_VOLTS: BATTERY_VOLTS, RESISTOR_OHMS: RESISTOR_OHMS,
    col: col, row: row, node: node, onBoard: onBoard, adjacent: adjacent, step: step, dirOf: dirOf, where: where,
    occupant: occupant, find: find, newId: newId, nameFor: nameFor,
    place: place, rotate: rotate, movePart: movePart, addWire: addWire, walk: walk, lay: lay,
    removePart: removePart, removeWire: removeWire, at: at, removeAt: removeAt, setValue: setValue, isEmpty: isEmpty,
    clean: clean, pack: pack, unpack: unpack, sameLayout: sameLayout, PACK_MAX: PACK_MAX
  };
})(typeof window !== 'undefined' ? window : globalThis);
