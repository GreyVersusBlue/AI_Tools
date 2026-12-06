/* Figurative Language Lab (133): the pure parts of the order, the Sort tab and the posters.

   Publishes window.FllSort = { mix, shuffle, deal, check, examples }. A plain script that needs
   nothing and touches no DOM or storage; fll-sort.test.mjs runs it in a vm.

   mix(list, keys)   — the rows in round-robin order by device: the first row of each device in
                       `keys` order, then the second of each, and so on. A device not in `keys`
                       comes after, in the order it first appears. This is the default order of
                       Name it and the worksheet when no device is chosen, so the first eight are
                       eight devices and not eight similes (AI-216). Rows keep their bank order
                       within a device. Pure; returns a new array.
   shuffle(a, rng)   — Fisher-Yates in place with rng() in [0, 1); returns a.
   deal(list, devices, n, rng)
                     — the cards for one Sort round: rows of the chosen devices only, at most n,
                       at least one from every chosen device that has a row (so no column starts
                       with nothing to find), the rest drawn from what is left, then shuffled.
                       Never repeats a row. Fewer than n come back when the list is short.
   check(cards, placed)
                     — cards [{ id, device }], placed { id: deviceKey }. Returns { marks: { id:
                       'right' | 'wrong' | 'unplaced' }, right, wrong, unplaced, total }.
   examples(list, key, count)
                     — a poster's examples: the first `count` grade-6 built-in rows of the device,
                       topped up with its other built-in rows in grade order, then the teacher's own.
                       `list` is the page's rows(), so a hidden row is never printed. */
(function (global) {
  'use strict';

  function mix(list, keys) {
    var queues = {}, order = (keys || []).slice();
    list.forEach(function (r) {
      if (!Object.prototype.hasOwnProperty.call(queues, r.device)) {
        queues[r.device] = [];
        if (order.indexOf(r.device) === -1) order.push(r.device);
      }
      queues[r.device].push(r);
    });
    var out = [];
    for (var i = 0, more = true; more; i++) {
      more = false;
      order.forEach(function (k) {
        var q = queues[k];
        if (q && i < q.length) { out.push(q[i]); more = true; }
      });
    }
    return out;
  }

  function shuffle(a, rng) {
    var r = rng || Math.random;
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(r() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function deal(list, devices, n, rng) {
    var r = rng || Math.random;
    var want = Math.max(0, Math.floor(n) || 0);
    var pool = shuffle(list.filter(function (x) { return devices.indexOf(x.device) !== -1; }), r);
    var out = [], used = {};
    shuffle(devices.slice(), r).forEach(function (k) {
      if (out.length >= want) return;
      for (var i = 0; i < pool.length; i++) {
        if (pool[i].device === k && !used[pool[i].id]) { used[pool[i].id] = true; out.push(pool[i]); return; }
      }
    });
    for (var j = 0; j < pool.length && out.length < want; j++) {
      if (!used[pool[j].id]) { used[pool[j].id] = true; out.push(pool[j]); }
    }
    return shuffle(out, r);
  }

  function check(cards, placed) {
    var res = { marks: {}, right: 0, wrong: 0, unplaced: 0, total: cards.length };
    cards.forEach(function (c) {
      var p = placed && Object.prototype.hasOwnProperty.call(placed, c.id) ? placed[c.id] : null;
      var m = !p ? 'unplaced' : (p === c.device ? 'right' : 'wrong');
      res.marks[c.id] = m;
      res[m]++;
    });
    return res;
  }

  function examples(list, key, count) {
    var mine = list.filter(function (r) { return r.device === key; });
    var built = mine.filter(function (r) { return !r.mine; });
    var g6 = built.filter(function (r) { return r.grade === 6; });
    var rest = built.filter(function (r) { return r.grade !== 6; }).sort(function (a, b) { return a.grade - b.grade; });
    var own = mine.filter(function (r) { return r.mine; });
    return g6.concat(rest, own).slice(0, count);
  }

  global.FllSort = { mix: mix, shuffle: shuffle, deal: deal, check: check, examples: examples };
})(typeof window !== 'undefined' ? window : globalThis);
