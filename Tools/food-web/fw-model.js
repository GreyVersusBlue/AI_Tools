/* fw-model.js — the food-web model for 141 Food Web (improvement list S09, AI-235). `window.WebModel`.

   Pure: no DOM, no storage, no clock, no randomness. The page draws what this file works out, and
   Tools/food-web/test/fw-model.test.mjs holds every rule here (with mutants).

   A WEB is { name, species: [{ id, name, kind: 'producer' | 'consumer', eats: [ids] }] }. An arrow
   on the page goes FROM a food TO its eater, the way the energy moves; `eats` is the list of foods.
   Decomposers are drawn by the page as a bar under the web and take no part in anything here.

     WebModel.levels(web)            { id: level }. A producer is level 1; any other species is one
                                     more than the highest level it eats (the page says so in those
                                     words). The webs are acyclic, so this always ends.
     WebModel.eatersOf(web, id)      the ids of the species that eat `id`
     WebModel.byLevel(web)           [[ids at level 1], [ids at level 2], ...], in web order
     WebModel.ripple(web, removed)   { rounds: [{ statuses, changed }], final }: what removing
                                     species may do, round by round (below)
     WebModel.reason(web, prev, id, status)   why `id` took `status`, from the round before's statuses
     WebModel.sentences(web, result) [[sentence, ...] for each round], the words the page shows
     WebModel.statusWords(status)    'may disappear', 'may decrease', ... ('' for stable)
     WebModel.pyramid(E1, pct, n)    the energy at levels 1..n: E1 x (pct/100)^(k-1)
     WebModel.kcal(v)                that energy as text: '10,000', '0.0625' (exact, no rounding shown)
     WebModel.validate(obj)          a clean copy of a web, or null; WebModel.problems(obj) says why
     WebModel.LIMITS                 { species: 24, name: 30, levels: 5 }. A web more than 5 levels tall is refused
                                     (part 3, AI-286): the energy pyramid and the exact kcal are drawn for 5, and real
                                     food chains are rarely longer

   THE RIPPLE (the spec's rules, S09 item 2). Every species starts `stable`; the removed ones are
   `removed`. Each round looks only at the round before. Loss weights: removed or collapse 1,
   decrease 0.5, slight 0.25, anything else 0. For each species not removed:
     preyLoss = the mean loss weight of what it eats (0 for a producer)
     predLoss = the mean loss weight of what eats it (0 when nothing does)
     preyLoss >= 1         collapse  ("may disappear")
     0.5 <= preyLoss < 1   decrease  ("may decrease")
     0 < preyLoss < 0.5    slight    ("may decrease a little")
     preyLoss = 0 and predLoss > 0   increase ("may increase")
     otherwise             stable
   A down status always wins over an increase, and only the down statuses (and removed) carry a
   weight, so an increase never spreads to anything. A round that changes nothing ends the ripple
   and is not counted: removing krill from the Ocean web takes 3 rounds. The model is qualitative:
   no population numbers, and every word is "may". */
(function (root) {
  'use strict';

  var LIMITS = { species: 24, name: 30, levels: 5 };
  var WEIGHT = { removed: 1, collapse: 1, decrease: 0.5, slight: 0.25 };
  var WORDS = {
    removed: 'removed', collapse: 'may disappear', decrease: 'may decrease',
    slight: 'may decrease a little', increase: 'may increase', stable: ''
  };

  function join(list) {
    var L = root.ListSentence;
    if (L && typeof L.join === 'function') return L.join(list);
    throw new Error('fw-model.js needs _shared/list-sentence.js loaded first');
  }
  function index(web) {
    var m = {};
    web.species.forEach(function (s) { m[s.id] = s; });
    return m;
  }
  function weight(status) { return WEIGHT[status] || 0; }
  function mean(ids, statuses) {
    if (!ids.length) return 0;
    var sum = 0;
    ids.forEach(function (id) { sum += weight(statuses[id]); });
    return sum / ids.length;
  }

  function levels(web) {
    var by = index(web), memo = {};
    function lv(id, seen) {
      if (memo[id]) return memo[id];
      var s = by[id];
      if (!s) throw new Error('no species "' + id + '"');
      if (seen[id]) throw new Error('the web has a cycle through "' + id + '"');
      if (s.kind === 'producer' || !s.eats.length) return (memo[id] = 1);
      seen[id] = true;
      var hi = 0;
      s.eats.forEach(function (p) { hi = Math.max(hi, lv(p, seen)); });
      seen[id] = false;
      return (memo[id] = 1 + hi);
    }
    var out = {};
    web.species.forEach(function (s) { out[s.id] = lv(s.id, {}); });
    return out;
  }

  function eatersOf(web, id) {
    return web.species.filter(function (s) { return s.eats.indexOf(id) >= 0; }).map(function (s) { return s.id; });
  }

  function byLevel(web) {
    var L = levels(web), rows = [];
    web.species.forEach(function (s) {
      var k = L[s.id] - 1;
      while (rows.length <= k) rows.push([]);
      rows[k].push(s.id);
    });
    return rows;
  }

  function nextStatus(s, prev, eaters) {
    var preyLoss = s.kind === 'producer' ? 0 : mean(s.eats, prev);
    if (preyLoss >= 1) return 'collapse';
    if (preyLoss >= 0.5) return 'decrease';
    if (preyLoss > 0) return 'slight';
    if (mean(eaters, prev) > 0) return 'increase';
    return 'stable';
  }

  function ripple(web, removed) {
    var gone = {};
    (removed || []).forEach(function (id) { gone[id] = true; });
    var eaters = {}, prev = {};
    web.species.forEach(function (s) {
      eaters[s.id] = eatersOf(web, s.id);
      prev[s.id] = gone[s.id] ? 'removed' : 'stable';
    });
    var start = Object.assign({}, prev), rounds = [];
    /* each round moves at least one species further, and a web of n species settles in fewer than n
       rounds; the cap is only a guard */
    for (var r = 0; r <= web.species.length; r++) {
      var next = {}, changed = [];
      web.species.forEach(function (s) {
        next[s.id] = gone[s.id] ? 'removed' : nextStatus(s, prev, eaters[s.id]);
        if (next[s.id] !== prev[s.id]) changed.push(s.id);
      });
      if (!changed.length) break;
      rounds.push({ statuses: next, changed: changed });
      prev = next;
    }
    return { start: start, rounds: rounds, final: Object.assign({}, prev) };
  }

  function lower(name) { return String(name).toLowerCase(); }

  /* why `id` took `status` in a round, from `prev`, the statuses of the round before */
  function reason(web, prev, id, status) {
    var by = index(web), s = by[id];
    var name = function (x) { return lower(by[x].name); };
    if (status === 'collapse') {
      if (s.eats.length === 1) {
        var only = s.eats[0];
        return prev[only] === 'removed' ? 'its only food, ' + name(only) + ', is gone'
          : 'its only food, ' + name(only) + ', may disappear';
      }
      return 'all of its food (' + join(s.eats.map(name)) + ') is gone or may disappear';
    }
    if (status === 'decrease' || status === 'slight') {
      var pick = function (fn) { return s.eats.filter(function (x) { return fn(prev[x]); }); };
      var out = pick(function (st) { return st === 'removed'; });
      var dis = pick(function (st) { return st === 'collapse'; });
      var less = pick(function (st) { return st === 'decrease' || st === 'slight'; });
      var parts = [];
      if (out.length) parts.push(join(out.map(name)) + (out.length > 1 ? ' are' : ' is') + ' gone');
      if (dis.length) parts.push(join(dis.map(name)) + ' may disappear');
      if (less.length) parts.push(join(less.map(name)) + ' may decrease');
      /* the parts each hold an "and" of their own, so two or more are joined with commas: "krill is gone, and herring and
         squid may decrease" */
      var said = parts.length > 1 ? parts.slice(0, -1).join(', ') + ', and ' + parts[parts.length - 1] : parts[0];
      return (status === 'slight' ? 'it may lose a little of its food, because ' : 'it may lose much of its food, because ') + said;
    }
    if (status === 'increase') {
      /* name each eater that has changed, by what happened to it: "krill, which ate it, is gone" */
      var eaters = eatersOf(web, id);
      var group = function (fn) { return eaters.filter(function (x) { return fn(prev[x]); }); };
      var clause = function (ids, past, one, many) {
        var n = ids.length > 1;
        return join(ids.map(name)) + ', which ' + (past ? 'ate' : (n ? 'eat' : 'eats')) + ' it, ' + (n ? many : one);
      };
      var bits = [];
      var g1 = group(function (st) { return st === 'removed'; });
      var g2 = group(function (st) { return st === 'collapse'; });
      var g3 = group(function (st) { return st === 'decrease'; });
      var g4 = group(function (st) { return st === 'slight'; });
      if (g1.length) bits.push(clause(g1, true, 'is gone', 'are gone'));
      if (g2.length) bits.push(clause(g2, false, 'may disappear', 'may disappear'));
      if (g3.length) bits.push(clause(g3, false, 'may decrease', 'may decrease'));
      if (g4.length) bits.push(clause(g4, false, 'may decrease a little', 'may decrease a little'));
      return bits.join('; ');
    }
    if (status === 'removed') return 'it was taken out of the web';
    return 'nothing it eats or that eats it has changed';
  }

  function sentences(web, result) {
    var by = index(web), prev = result.start;
    return result.rounds.map(function (round) {
      var out = round.changed.map(function (id) {
        var st = round.statuses[id];
        return by[id].name + ' ' + WORDS[st] + ': ' + reason(web, prev, id, st) + '.';
      });
      prev = round.statuses;
      return out;
    });
  }

  function statusWords(status) { return WORDS[status] === undefined ? '' : WORDS[status]; }

  /* E1 x (pct/100)^(k-1), worked out as E1 x pct^(k-1) / 100^(k-1) so that 10,000 at 10 percent is
     exactly 1,000, 100, 10 and 1 (0.1 to the 4th in floating point is not exactly 0.0001) */
  function pyramid(E1, pct, n) {
    var out = [];
    for (var k = 1; k <= n; k++) {
      var e = E1 * Math.pow(pct, k - 1) / Math.pow(100, k - 1);
      out.push(Math.round(e * 1e8) / 1e8);
    }
    return out;
  }

  /* the energy as the page writes it: grouped thousands and every decimal the exact value has. With E1 a
     whole number of kcal and pct a whole percent, E1 x pct^(k-1) / 100^(k-1) has at most 2(k-1) decimals,
     so up to level 5 nothing is cut off (the suite checks every slider position against exact integers) */
  function kcal(v) {
    var neg = v < 0, x = Math.abs(v);
    var whole = Math.floor(x), frac = Math.round((x - whole) * 1e8);
    if (frac >= 1e8) { whole += 1; frac -= 1e8; }
    var w = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    var f = frac ? '.' + String(frac + 1e8).slice(1).replace(/0+$/, '') : '';
    return (neg ? '-' : '') + w + f;
  }

  /* ── validate: a web from anywhere (a link, a file) is checked, never trusted ── */
  var ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
  function problems(v) {
    var why = [];
    if (!v || typeof v !== 'object' || Array.isArray(v)) return ['not a web'];
    if (typeof v.name !== 'string' || !v.name.trim() || v.name.trim().length > 60) why.push('the web needs a name of 1 to 60 characters');
    if (!Array.isArray(v.species) || !v.species.length) return why.concat(['the web has no species']);
    if (v.species.length > LIMITS.species) why.push('more than ' + LIMITS.species + ' species');
    var seen = {};
    v.species.forEach(function (s, i) {
      if (!s || typeof s !== 'object') { why.push('species ' + (i + 1) + ' is not a species'); return; }
      if (typeof s.id !== 'string' || !ID.test(s.id)) why.push('species ' + (i + 1) + ' has a bad id');
      else if (seen[s.id]) why.push('the id "' + s.id + '" is used twice');
      else seen[s.id] = true;
      var nm = typeof s.name === 'string' ? s.name.trim() : '';
      if (!nm || nm.length > LIMITS.name) why.push('species ' + (i + 1) + ' needs a name of 1 to ' + LIMITS.name + ' characters');
      if (s.kind !== 'producer' && s.kind !== 'consumer') why.push('species ' + (i + 1) + ' is neither a producer nor a consumer');
      if (!Array.isArray(s.eats)) { why.push('species ' + (i + 1) + ' has no list of what it eats'); return; }
      if (s.kind === 'producer' && s.eats.length) why.push('a producer eats nothing: ' + nm);
      if (s.kind === 'consumer' && !s.eats.length) why.push('a consumer must eat something: ' + nm);
    });
    if (why.length) return why;
    v.species.forEach(function (s) {
      var dup = {};
      s.eats.forEach(function (p) {
        if (typeof p !== 'string' || !seen[p]) why.push(s.name.trim() + ' eats "' + String(p) + '", which is not in the web');
        else if (p === s.id) why.push(s.name.trim() + ' eats itself');
        else if (dup[p]) why.push(s.name.trim() + ' lists "' + p + '" twice');
        dup[p] = true;
      });
    });
    if (why.length) return why;
    try {
      var L = levels(v), top = 0;
      Object.keys(L).forEach(function (id) { top = Math.max(top, L[id]); });
      if (top > LIMITS.levels) why.push('the web is ' + top + ' levels tall, more than ' + LIMITS.levels + ' levels');
    } catch (e) { why.push(e.message); }
    return why;
  }

  function validate(v) {
    if (problems(v).length) return null;
    return {
      name: v.name.trim(),
      species: v.species.map(function (s) {
        return { id: s.id, name: s.name.trim(), kind: s.kind, eats: s.eats.slice() };
      })
    };
  }

  root.WebModel = {
    LIMITS: LIMITS, levels: levels, eatersOf: eatersOf, byLevel: byLevel, ripple: ripple,
    reason: reason, sentences: sentences, statusWords: statusWords, pyramid: pyramid, kcal: kcal,
    problems: problems, validate: validate
  };
})(typeof window !== 'undefined' ? window : globalThis);
