/* Reading Sorts (136): the pure parts of a sort round, the teacher's own cards and the print order.

   Publishes window.RsSort = { mix, shuffle, deal, check, clean, merge }. A plain script that needs
   RsBank (rs-bank.js, loaded first) only for clean(), and touches no DOM or storage;
   rs-bank.test.mjs runs it in a vm (with rs-bank.js, through test/_load.mjs).

   The round mechanics are 133's FllSort (Tools/figurative-language-lab/fll-sort.js, E15) lifted
   here and keyed on a card's `answer` instead of its `device`, so 133 is not touched (AI-221).

   mix(list, keys)   — the cards in round-robin order by answer: the first card of each column in
                       `keys` order, then the second of each, and so on (an answer not in `keys`
                       comes after). The order of the printed cards, so neighbours on the cut-apart
                       sheet are not all one column. Pure; returns a new array.
   shuffle(a, rng)   — Fisher-Yates in place with rng() in [0, 1); returns a.
   deal(list, keys, n, rng)
                     — one round: cards whose answer is one of `keys`, at most n, at least one from
                       every column that has a card, the rest from what is left, then shuffled.
                       Never repeats a card. Fewer than n come back when the list is short.
   check(cards, placed)
                     — cards [{ id, answer }], placed { id: columnKey }. Returns { marks: { id:
                       'right' | 'wrong' | 'unplaced' }, right, wrong, unplaced, total }.
   clean(r, mint)    — a teacher's own card { id, sort, text, answer } or null: the sort must exist,
                       the answer must be one of its columns, the text is trimmed to 400 characters
                       and must not be empty. A missing or non-string id is replaced by mint().
   merge(have, incoming, mint)
                     — a shared link's cards added to the teacher's own: each cleaned with a fresh
                       id, and one whose sort, answer and text (case-insensitive) is already there
                       is skipped. Returns { list, added, skipped }; `have` is not changed. */
(function (global) {
  'use strict';

  function mix(list, keys) {
    var queues = {}, order = (keys || []).slice();
    list.forEach(function (r) {
      if (!Object.prototype.hasOwnProperty.call(queues, r.answer)) {
        queues[r.answer] = [];
        if (order.indexOf(r.answer) === -1) order.push(r.answer);
      }
      queues[r.answer].push(r);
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

  function deal(list, keys, n, rng) {
    var r = rng || Math.random;
    var want = Math.max(0, Math.floor(n) || 0);
    var pool = shuffle(list.filter(function (x) { return keys.indexOf(x.answer) !== -1; }), r);
    var out = [], used = {};
    shuffle(keys.slice(), r).forEach(function (k) {
      if (out.length >= want) return;
      for (var i = 0; i < pool.length; i++) {
        if (pool[i].answer === k && !used[pool[i].id]) { used[pool[i].id] = true; out.push(pool[i]); return; }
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
      var m = !p ? 'unplaced' : (p === c.answer ? 'right' : 'wrong');
      res.marks[c.id] = m;
      res[m]++;
    });
    return res;
  }

  function clean(r, mint) {
    var B = global.RsBank;
    if (!r || typeof r !== 'object' || !B || !B.column(r.sort, r.answer)) return null;
    var text = String(r.text == null ? '' : r.text).trim().slice(0, 400);
    if (!text) return null;
    return { id: typeof r.id === 'string' && r.id ? r.id : mint(), sort: r.sort, text: text, answer: r.answer };
  }

  function merge(have, incoming, mint) {
    var fp = function (r) { return (r.sort + '\u0000' + r.answer + '\u0000' + r.text).toLowerCase(); };
    var seen = {}, list = have.slice(), added = 0, skipped = 0;
    have.forEach(function (r) { seen[fp(r)] = true; });
    (Array.isArray(incoming) ? incoming : []).forEach(function (raw) {
      var r = clean(raw && typeof raw === 'object' ? Object.assign({}, raw, { id: null }) : raw, mint);
      if (!r) return;
      var f = fp(r);
      if (seen[f]) { skipped++; return; }
      seen[f] = true; list.push(r); added++;
    });
    return { list: list, added: added, skipped: skipped };
  }

  global.RsSort = { mix: mix, shuffle: shuffle, deal: deal, check: check, clean: clean, merge: merge };
})(typeof window !== 'undefined' ? window : globalThis);
