/* cb-solver.js — CircuitSolver, the engine of 149 Circuit Builder (improvement list S07). Pure: no DOM, no storage,
   no randomness. The page (Tools/149-circuit-builder.html) draws what solve() returns;
   Tools/circuit-builder/test/cb-solver.test.mjs holds every number the spec names, checks every answer against
   Kirchhoff's laws and against a second, separate calculation, and plants bugs to prove the checks catch them.

   A NETLIST is
     { parts: [{ id, type, a, b, value }], wires: [[n1, n2], ...] }
   Nodes are integers (on the board, a grid point is row * 18 + col). `type` and `value`:
     'battery'    { V }            volts; terminal `a` is +, `b` is -
     'bulb'       { blown? }       an ohmic 10 ohm lamp rated 4.5 V (a stated simplification: a real filament's
                                   resistance rises when it is hot). `blown: true` on the way in keeps it open.
     'resistor'   { R }            ohms
     'switch'     { closed }       closed: 0 ohm; open: a break
     'ammeter'    {}               0 ohm; its reading is the current through it, a to b
     'voltmeter'  {}               10 megaohm; its reading is V(a) - V(b)
   A wire is 0 ohm.

   solve(net) returns
     { nodeV:  { node: volts },          every node the net names
       partV:  { id: V(a) - V(b) },
       partI:  { id: amperes },          a load: the current through it from a to b. A battery: the current it
                                         DELIVERS, out of its + terminal (a) into the circuit (conventional current).
       power:  { id: watts },            a load: what it uses (V * I, never negative). A battery: what it delivers.
       wireI:  [amperes],                one per net.wires entry, the current from n1 to n2
       blown:  [ids],                    bulbs that are open because more than 6.75 V was across them
       floating: [ids],                  parts with no path of parts or wires to any battery
       shorted: [ids],                   batteries whose terminals are joined by almost no resistance
       warnings: ['open' | 'short' | 'floating'] }

   HOW. Nodes joined by wires, closed switches and ammeters are one node ("supernode"). Modified nodal analysis over
   the supernodes: one unknown voltage for each, and one unknown current for each battery, whose row is
   V(a) - V(b) + r I = E. Gaussian elimination with partial pivoting. Ground (0 V) is the first battery's `b` node in
   each connected piece of the circuit. A piece with no battery has no ground, so each of its nodes gets
   gmin = 1e-9 S to ground: without it that piece's equations are singular.

   THREE THINGS DIFFER FROM THE SPEC'S WORDING, each so the numbers a teacher sees are the textbook ones:
   - The battery's internal resistance r is 1e-9 ohm, not 0.001. It is there only so a shorted battery, or two
     batteries side by side, is not a singular matrix, and as a row entry (not a 1000 S conductance) it does that at
     any size. At 0.001 ohm a 10 ohm bulb on 4.5 V carries 0.44996 A; at 1e-9 it is 0.45 to twelve figures.
   - gmin goes only on pieces with no battery. On every node it leaks about 1e-8 A out of a live circuit, which is
     more than the 1e-9 A that Kirchhoff's current law is held to here.
   - Blown bulbs: every bulb over 6.75 V in one pass blows together, then the circuit is solved again, until a pass
     blows none (at most one pass per bulb).

   THE CURRENT IN A WIRE, A CLOSED SWITCH AND AN AMMETER is not in the nodal equations (they are inside a supernode),
   so it is found afterwards from Kirchhoff's current law, in two steps that are the exact limit of
   "wire resistance << switch and meter resistance << everything else": first the wires are shrunk to points and each
   closed switch and ammeter is treated as one equal small resistance (two ammeters side by side share equally; an
   ammeter bypassed by a wire reads 0); then, inside each run of wire, each unit of wire is one equal small resistance.

   'short' is about RESISTANCE, not current: a battery is shorted when its own voltage divided by its current is
   under 0.000001 ohm (a wire, a closed switch or an ammeter straight across it, or two unequal batteries side by
   side). Until 2026-12-11 the rule was "more than 5 A", which called a legal circuit a short: 9 V on three 5 ohm
   resistors in parallel is 5.4 A through 1.67 ohm. The line sits between the two kinds of circuit with room on
   both sides: the closest a legal board of 40 parts comes is nineteen 9 V batteries and one 1.5 V battery in
   series on twenty 5 ohm resistors side by side (690 A, which puts the 1.5 V battery at 0.0022 ohm, 2,000 times
   over the line), and a true short is 1e-9 ohm a battery (forty batteries in one shorted loop: 1e-9 each; a 1.5 V
   battery beside a 9 V one: 4e-10), 1,000 times under it. 'open' is no battery carrying more than 1 microamp
   (a voltmeter in series, 10 megaohm, is an open circuit by this test: the bulb is dark). 'floating' is a part with
   no path to a battery.

   fmt(x, decimals) is how a number is shown: rounded half away from zero after a nudge of 4 parts in 1e9, which is
   more than r takes off any current that is not a short (so 0.0375 A held as 0.03749999999 shows as 0.038, as it
   does on paper) and far less than anything a teacher could read. */
(function (root) {
  'use strict';

  var BULB_R = 10, BULB_RATED_V = 4.5, BULB_RATED_P = BULB_RATED_V * BULB_RATED_V / BULB_R;
  var BULB_BLOW_V = 1.5 * BULB_RATED_V;
  var VOLTMETER_R = 1e7, R_INTERNAL = 1e-9, GMIN = 1e-9;
  var SHORT_OHM = 1e-6, OPEN_A = 1e-6;
  var BATTERY_VOLTS = [1.5, 3.0, 4.5, 6.0, 9.0], RESISTOR_OHMS = [5, 10, 20, 50, 100];
  var TYPES = ['battery', 'bulb', 'resistor', 'switch', 'ammeter', 'voltmeter'];

  /* Solve A x = b in place by Gaussian elimination with partial pivoting. Returns x, or null when singular (a pivot
     under 1e-13 of the largest entry: the smallest honest one is gmin or r, 1e-9, against entries near 1). */
  function linsolve(A, b) {
    var n = b.length, i, j, k, scale = 0;
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) if (Math.abs(A[i][j]) > scale) scale = Math.abs(A[i][j]);
    for (k = 0; k < n; k++) {
      var p = k, big = Math.abs(A[k][k]);
      for (i = k + 1; i < n; i++) if (Math.abs(A[i][k]) > big) { big = Math.abs(A[i][k]); p = i; }
      if (!(big > scale * 1e-13)) return null;
      if (p !== k) { var t = A[p]; A[p] = A[k]; A[k] = t; var tb = b[p]; b[p] = b[k]; b[k] = tb; }
      var row = A[k], piv = row[k];
      for (i = k + 1; i < n; i++) {
        var f = A[i][k] / piv;
        if (f === 0) continue;
        var ri = A[i];
        for (j = k; j < n; j++) ri[j] -= f * row[j];
        b[i] -= f * b[k];
      }
    }
    var x = new Array(n);
    for (k = n - 1; k >= 0; k--) {
      var s = b[k];
      for (j = k + 1; j < n; j++) s -= A[k][j] * x[j];
      x[k] = s / A[k][k];
    }
    return x;
  }

  function makeFinder() {
    var parent = {};
    function find(x) {
      if (parent[x] === undefined) parent[x] = x;
      while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; }
      return x;
    }
    function union(a, b) { a = find(a); b = find(b); if (a !== b) parent[b] = a; }
    return { find: find, union: union };
  }

  /* The flow in each edge of a network of equal resistances, given the current fed in at each node (the feeds of a
     connected piece sum to zero). nodes: [key]; edges: [[u, v]]; inject: { key: amperes in }. Returns one flow per
     edge, from u to v. This is Kirchhoff's current law plus "equal resistances share by the potentials". */
  function flows(nodes, edges, inject) {
    var n = nodes.length, index = {}, i;
    for (i = 0; i < n; i++) index[nodes[i]] = i;
    var adj = nodes.map(function () { return []; });
    edges.forEach(function (e) {
      var u = index[e[0]], v = index[e[1]];
      if (u !== v) { adj[u].push(v); adj[v].push(u); }
    });
    /* one grounded node in each connected piece */
    var grounded = new Array(n), seen = new Array(n);
    for (i = 0; i < n; i++) {
      if (seen[i]) continue;
      grounded[i] = true; seen[i] = true;
      var stack = [i];
      while (stack.length) {
        var u2 = stack.pop();
        for (var q = 0; q < adj[u2].length; q++) if (!seen[adj[u2][q]]) { seen[adj[u2][q]] = true; stack.push(adj[u2][q]); }
      }
    }
    var col = new Array(n), m = 0;
    for (i = 0; i < n; i++) col[i] = grounded[i] ? -1 : m++;
    var out = edges.map(function () { return 0; });
    if (!m) return out;
    var A = [], b = [];
    for (i = 0; i < m; i++) { A.push(new Array(m).fill(0)); b.push(0); }
    for (i = 0; i < n; i++) if (col[i] >= 0) b[col[i]] = inject[nodes[i]] || 0;
    edges.forEach(function (e) {
      var u = col[index[e[0]]], v = col[index[e[1]]];
      if (index[e[0]] === index[e[1]]) return;
      if (u >= 0) A[u][u] += 1;
      if (v >= 0) A[v][v] += 1;
      if (u >= 0 && v >= 0) { A[u][v] -= 1; A[v][u] -= 1; }
    });
    var phi = linsolve(A, b);
    if (!phi) return out;
    edges.forEach(function (e, k) {
      var u = col[index[e[0]]], v = col[index[e[1]]];
      if (index[e[0]] === index[e[1]]) return;
      out[k] = (u >= 0 ? phi[u] : 0) - (v >= 0 ? phi[v] : 0);
    });
    return out;
  }

  function resistanceOf(part, blown) {
    if (part.type === 'bulb') return blown[part.id] ? Infinity : BULB_R;
    if (part.type === 'resistor') return part.value && part.value.R > 0 ? part.value.R : Infinity;
    if (part.type === 'voltmeter') return VOLTMETER_R;
    if (part.type === 'switch') return part.value && part.value.closed ? 0 : Infinity;
    if (part.type === 'ammeter') return 0;
    return null;  /* a battery */
  }

  /* One pass: the node voltages and battery currents with the given bulbs open. */
  function pass(net, blown) {
    var parts = net.parts || [], wires = net.wires || [];
    var sup = makeFinder(), nodes = [], seenNode = {};
    function note(n) { if (!seenNode[n]) { seenNode[n] = true; nodes.push(n); sup.find(n); } }
    wires.forEach(function (w) { note(w[0]); note(w[1]); sup.union(w[0], w[1]); });
    parts.forEach(function (p) {
      note(p.a); note(p.b);
      if (resistanceOf(p, blown) === 0) sup.union(p.a, p.b);
    });
    /* the connected pieces, through anything that conducts at all, and through batteries */
    var piece = makeFinder();
    nodes.forEach(function (n) { piece.union(sup.find(n), n); });
    parts.forEach(function (p) {
      var r = resistanceOf(p, blown);
      if (r === null || r < Infinity) piece.union(p.a, p.b);
    });
    var groundOf = {}, isGround = {};
    var batteries = parts.filter(function (p) { return p.type === 'battery'; });
    batteries.forEach(function (p) {
      var c = piece.find(p.b);
      if (groundOf[c] === undefined) { groundOf[c] = sup.find(p.b); isGround[sup.find(p.b)] = true; }
    });
    var col = {}, m = 0;
    nodes.forEach(function (n) {
      var s = sup.find(n);
      if (col[s] === undefined && !isGround[s]) col[s] = m++;
    });
    var nb = batteries.length, size = m + nb, A = [], rhs = [], i;
    for (i = 0; i < size; i++) { A.push(new Array(size).fill(0)); rhs.push(0); }
    /* gmin on the nodes of a piece with no battery */
    Object.keys(col).forEach(function (s) {
      if (groundOf[piece.find(s)] === undefined) A[col[s]][col[s]] += GMIN;
    });
    function colOf(n) { var s = sup.find(n); return isGround[s] ? -1 : col[s]; }
    parts.forEach(function (p) {
      var r = resistanceOf(p, blown);
      if (r === null || r === 0 || r === Infinity) return;
      var g = 1 / r, u = colOf(p.a), v = colOf(p.b);
      if (u === v) return;
      if (u >= 0) A[u][u] += g;
      if (v >= 0) A[v][v] += g;
      if (u >= 0 && v >= 0) { A[u][v] -= g; A[v][u] -= g; }
    });
    batteries.forEach(function (p, k) {
      var u = colOf(p.a), v = colOf(p.b), c = m + k, E = p.value && isFinite(p.value.V) ? p.value.V : 0;
      /* the delivered current I enters node a and leaves node b */
      if (u >= 0) { A[u][c] -= 1; A[c][u] += 1; }
      if (v >= 0) { A[v][c] += 1; A[c][v] -= 1; }
      A[c][c] += R_INTERNAL;
      rhs[c] = E;
    });
    var x = size ? linsolve(A, rhs) : [];
    if (!x) { x = new Array(size).fill(NaN); }
    var nodeV = {};
    nodes.forEach(function (n) { var c = colOf(n); nodeV[n] = c >= 0 ? x[c] : 0; });
    var battI = {};
    batteries.forEach(function (p, k) { battI[p.id] = x[m + k]; });
    return { nodes: nodes, nodeV: nodeV, battI: battI, sup: sup, piece: piece, groundOf: groundOf };
  }

  function solve(net) {
    net = net || {};
    var parts = net.parts || [], wires = net.wires || [];
    var blown = {}, blownList = [];
    parts.forEach(function (p) { if (p.type === 'bulb' && p.value && p.value.blown) { blown[p.id] = true; blownList.push(p.id); } });
    var bulbs = parts.filter(function (p) { return p.type === 'bulb'; });
    var res = pass(net, blown);
    for (var round = 0; round < bulbs.length; round++) {
      var fresh = [];
      bulbs.forEach(function (p) {
        if (!blown[p.id] && Math.abs(res.nodeV[p.a] - res.nodeV[p.b]) > BULB_BLOW_V) fresh.push(p.id);
      });
      if (!fresh.length) break;
      fresh.forEach(function (id) { blown[id] = true; blownList.push(id); });
      res = pass(net, blown);
    }

    var nodeV = res.nodeV, partV = {}, partI = {}, power = {};
    /* what each part feeds into its two nodes, for the wires' and the meters' currents */
    var feed = {};
    function add(n, amps) { feed[n] = (feed[n] || 0) + amps; }
    var zero = [];  /* closed switches and ammeters */
    parts.forEach(function (p) {
      var v = nodeV[p.a] - nodeV[p.b], r = resistanceOf(p, blown), cur;
      partV[p.id] = v;
      if (r === null) {
        cur = res.battI[p.id];
        partI[p.id] = cur; power[p.id] = v * cur;
        add(p.a, cur); add(p.b, -cur);
      } else if (r === 0) {
        zero.push(p);
        partV[p.id] = 0; partI[p.id] = 0; power[p.id] = 0;
      } else {
        cur = r === Infinity ? 0 : v / r;
        partI[p.id] = cur; power[p.id] = v * cur;
        add(p.a, -cur); add(p.b, cur);
      }
    });
    /* step 1: wires shrunk to points; the closed switches and ammeters share as equal resistances */
    var wireSet = makeFinder();
    res.nodes.forEach(function (n) { wireSet.find(n); });
    wires.forEach(function (w) { wireSet.union(w[0], w[1]); });
    if (zero.length) {
      var clusterFeed = {}, clusters = [], seenC = {};
      res.nodes.forEach(function (n) {
        var c = wireSet.find(n);
        if (!seenC[c]) { seenC[c] = true; clusters.push(c); }
        clusterFeed[c] = (clusterFeed[c] || 0) + (feed[n] || 0);
      });
      var zf = flows(clusters, zero.map(function (p) { return [wireSet.find(p.a), wireSet.find(p.b)]; }), clusterFeed);
      zero.forEach(function (p, k) {
        partI[p.id] = zf[k];
        add(p.a, -zf[k]); add(p.b, zf[k]);
      });
    }
    /* step 2: inside each run of wire, each wire is one equal resistance */
    var wireI = wires.length ? flows(res.nodes, wires, feed) : [];

    /* parts with no path to a battery */
    var floating = [];
    parts.forEach(function (p) {
      if (p.type === 'battery') return;
      if (res.groundOf[res.piece.find(p.a)] === undefined && res.groundOf[res.piece.find(p.b)] === undefined) floating.push(p.id);
    });
    var warnings = [], anyCurrent = false, shorted = [];
    parts.forEach(function (p) {
      if (p.type !== 'battery') return;
      var c = Math.abs(partI[p.id]), E = p.value && isFinite(p.value.V) ? Math.abs(p.value.V) : 0;
      if (c * SHORT_OHM > E && c > OPEN_A) shorted.push(p.id);
      if (c > OPEN_A) anyCurrent = true;
    });
    if (!anyCurrent) warnings.push('open');
    if (shorted.length) warnings.push('short');
    if (floating.length) warnings.push('floating');
    return { nodeV: nodeV, partV: partV, partI: partI, power: power, wireI: wireI, blown: blownList, floating: floating, shorted: shorted, warnings: warnings };
  }

  /* How bright a bulb is drawn, 0 to 1: sqrt(P / P_rated), capped at 1. A display law; the readout shows watts. */
  function glow(watts) {
    if (!(watts > 0)) return 0;
    return Math.min(1, Math.sqrt(watts / BULB_RATED_P));
  }

  /* The whole circuit: what the batteries deliver. `current` and `resistance` are given only for one battery
     (with more than one, "the battery current" is not one number). */
  function summary(net, sol) {
    var batteries = (net.parts || []).filter(function (p) { return p.type === 'battery'; });
    var loads = 0;
    (net.parts || []).forEach(function (p) { if (p.type !== 'battery') loads += sol.power[p.id]; });
    var out = { batteries: batteries.length, power: loads, current: null, voltage: null, resistance: null };
    if (batteries.length === 1) {
      var id = batteries[0].id;
      out.current = sol.partI[id];
      out.voltage = sol.partV[id];
      out.resistance = Math.abs(out.current) > OPEN_A && sol.warnings.indexOf('short') < 0 ? out.voltage / out.current : null;
    }
    return out;
  }

  /* ── the I-V sweep (wishlist WS21) ───────────────────────────────────────────────────────────────────────── */

  /* THE REAL FILAMENT BULB, a stated model and a REFERENCE ONLY: the board's own bulb stays an ohmic 10 ohm lamp.
     A real filament's resistance rises as it heats, so below its rating a real bulb's resistance is under 10 ohm
     and above it over 10 ohm: its I-V line bends instead of running straight. R(V) = 10 * (0.3 + 0.7 * sqrt(V / 4.5)) ohm: 10 ohm at the rated 4.5 V (0.45 A there,
     as on the board) and 3 ohm when cold. */
  function realBulbR(v) { return BULB_R * (0.3 + 0.7 * Math.sqrt(Math.abs(v) / BULB_RATED_V)); }
  function realBulbI(v) { var a = Math.abs(v); return a === 0 ? 0 : a / realBulbR(a); }

  var SWEEP_FROM = 0, SWEEP_TO = 6, SWEEP_STEP = 0.25;

  /* sweep(net, ids, opts): the board's FIRST battery is set to each of 0, 0.25 ... 6 V (opts.from, to, step) on a
     COPY of the net and solved; for each id the voltage across it and the current through it (both made positive)
     are kept. The board's own net is never changed. A bulb that blows on the way (one not already blown) ends the
     sweep before that step: `stopped` = { volts, blown: [ids] }.
       -> { ok: true, battery: id, points: [{ battery: V, vals: { id: { V, I } } }], stopped: null | {...} }
        | { ok: false, reason: 'no-battery', points: [], stopped: null } */
  function sweep(net, ids, opts) {
    var o = opts || {}, from = o.from === undefined ? SWEEP_FROM : o.from, to = o.to === undefined ? SWEEP_TO : o.to;
    var step = o.step > 0 ? o.step : SWEEP_STEP;
    var copy = JSON.parse(JSON.stringify({ parts: (net && net.parts) || [], wires: (net && net.wires) || [] }));
    var bat = null, before = {};
    copy.parts.forEach(function (p) {
      if (!bat && p.type === 'battery') bat = p;
      if (p.type === 'bulb' && p.value && p.value.blown) before[p.id] = true;
    });
    if (!bat) return { ok: false, reason: 'no-battery', points: [], stopped: null };
    var points = [], stopped = null, n = Math.round((to - from) / step);
    for (var k = 0; k <= n; k++) {
      var v = from + k * step;
      bat.value = bat.value || {};
      bat.value.V = v;
      var sol = solve(copy);
      var fresh = sol.blown.filter(function (id) { return !before[id]; });
      if (fresh.length) { stopped = { volts: v, blown: fresh }; break; }
      var vals = {};
      (ids || []).forEach(function (id) {
        if (sol.partV[id] === undefined) return;
        vals[id] = { V: Math.abs(sol.partV[id]), I: Math.abs(sol.partI[id]) };
      });
      points.push({ battery: v, vals: vals });
    }
    return { ok: true, battery: bat.id, points: points, stopped: stopped };
  }

  /* ivData(sw, id, id2): what the plot draws. The x axis is the voltage ACROSS the first part (so its line has the
     slope 1 / R whatever else is in the circuit; alone on the battery that is the battery's voltage). Series `a`
     is its current. `b` is the second part's current, read at the same voltages by straight-line interpolation of
     its own sweep (null outside the voltages it saw). `ref` is the real-bulb reference at the same voltages.
       -> { records: [{ t, vals: { a, b, ref } }], slope: I / V at the last point with V > 0, or null } */
  function ivData(sw, id, id2) {
    var pts = sw.points.filter(function (p) { return p.vals[id]; }), second = id2 ? sw.points.filter(function (p) { return p.vals[id2]; }) : [];
    function at(x) {
      if (!second.length) return null;
      for (var i = 0; i < second.length; i++) {
        var q = second[i].vals[id2];
        if (Math.abs(q.V - x) < 1e-12) return q.I;
        if (i && second[i - 1].vals[id2].V < x && x < q.V) {
          var r = second[i - 1].vals[id2];
          return r.I + (q.I - r.I) * (x - r.V) / (q.V - r.V);
        }
      }
      return null;
    }
    var slope = null;
    var records = pts.map(function (p) {
      var a = p.vals[id];
      if (a.V > 0) slope = a.I / a.V;
      return { t: a.V, vals: { a: a.I, b: at(a.V), ref: realBulbI(a.V) } };
    });
    return { records: records, slope: slope };
  }

  function fmt(x, decimals) {
    if (typeof x !== 'number' || !isFinite(x)) return '—';
    var d = decimals === undefined ? 2 : decimals;
    var k = Math.pow(10, d);
    var r = Math.round(Math.abs(x) * k * (1 + 4e-9) + 1e-9) / k;
    if (r === 0) return (0).toFixed(d);
    return (x < 0 ? '-' : '') + r.toFixed(d);
  }

  root.CircuitSolver = {
    BULB_R: BULB_R, BULB_RATED_V: BULB_RATED_V, BULB_RATED_P: BULB_RATED_P, BULB_BLOW_V: BULB_BLOW_V,
    VOLTMETER_R: VOLTMETER_R, R_INTERNAL: R_INTERNAL, GMIN: GMIN, SHORT_OHM: SHORT_OHM, OPEN_A: OPEN_A,
    BATTERY_VOLTS: BATTERY_VOLTS, RESISTOR_OHMS: RESISTOR_OHMS, TYPES: TYPES,
    solve: solve, glow: glow, summary: summary, fmt: fmt, linsolve: linsolve, flows: flows,
    realBulbR: realBulbR, realBulbI: realBulbI, sweep: sweep, ivData: ivData, SWEEP_TO: SWEEP_TO, SWEEP_STEP: SWEEP_STEP
  };
})(typeof window !== 'undefined' ? window : globalThis);
