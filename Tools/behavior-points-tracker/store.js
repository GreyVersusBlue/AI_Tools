/* store.js — the class store for 008 Behavior & Points Tracker: rewards with a
   cost, a spendable balance per student, and the "positive note home" mark. A
   plain script that publishes one global, `BPStore`, so the page can call it
   and a pure-Node suite can import it (as teams.js and term.js do).

   Nothing here touches the page or storage. The arithmetic is what has to be
   right, because a student is told what they can afford:

     earned(name)   every archived day's points for that name, plus today's,
                    plus anything carried (below). Negative points take away
                    from it, as they always have.
     spent(name)    the costs of that name's spend entries, plus carried.
     balance(name)  earned minus spent, never below 0.

   Every field is OPTIONAL, and nothing here adds one until it is used. That is
   what keeps a section that never opened the store byte for byte what it was
   (test/golden-no-teams.json):

       rewards     [{ id, label, cost }]       at most 12; cost a whole number 1..9999
       spend       [{ id, name, cost, label, iso }]   newest first, at most 300
       noteHomeAt  whole number; 0 = off
       noteHome    { name: iso }               a note home marked as sent
       storeCarry  { earned: {name: n}, spent: {name: n} }
                   what fell off the end: an archived day past the page's
                   90-day limit (foldDays) or a spend past the 300 entries. Only
                   made once something falls off a section whose store is in use,
                   so the balance does not jump when old records are trimmed.

   The archive shape and HISTORY_LIMIT are the page's and unchanged; this file
   only reads `history[].rows[].points` and `points`. Nothing here goes in a link. */
(function (global) {
  'use strict';

  var MAX_REWARDS = 12;
  var SPEND_LIMIT = 300;
  var LABEL_MAX = 40;
  var COST_MAX = 9999;
  var ISO_RE = /^\d{4}-\d{2}-\d{2}/;

  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function num(n) { return typeof n === 'number' && isFinite(n) ? n : 0; }
  function cleanCost(c) {
    var n = Math.round(Number(c));
    if (!isFinite(n) || n < 1) return null;
    return Math.min(n, COST_MAX);
  }
  function cleanLabel(l) { return String(l === undefined || l === null ? '' : l).trim().slice(0, LABEL_MAX); }

  /** Cleans whatever a saved or hand-edited section holds. A field that is
      absent stays absent. */
  function normalize(s) {
    if (!isObj(s)) return s;
    if (has(s, 'rewards')) {
      var seen = {};
      var out = [];
      (Array.isArray(s.rewards) ? s.rewards : []).forEach(function (r) {
        if (!isObj(r) || typeof r.id !== 'string' || !r.id || seen[r.id] || out.length >= MAX_REWARDS) return;
        var cost = cleanCost(r.cost);
        if (cost === null) cost = 1;
        seen[r.id] = true;
        out.push({ id: r.id, label: cleanLabel(r.label) || 'Reward', cost: cost });
      });
      s.rewards = out;
    }
    if (has(s, 'spend')) {
      s.spend = (Array.isArray(s.spend) ? s.spend : []).filter(function (e) {
        return isObj(e) && typeof e.id === 'string' && typeof e.name === 'string' && cleanCost(e.cost) !== null;
      }).map(function (e) {
        return { id: e.id, name: e.name, cost: cleanCost(e.cost), label: cleanLabel(e.label), iso: typeof e.iso === 'string' ? e.iso : '' };
      }).slice(0, SPEND_LIMIT);
    }
    if (has(s, 'noteHomeAt')) {
      var at = Math.round(Number(s.noteHomeAt));
      s.noteHomeAt = isFinite(at) && at > 0 ? at : 0;
    }
    if (has(s, 'noteHome')) {
      var nh = {};
      if (isObj(s.noteHome)) Object.keys(s.noteHome).forEach(function (n) {
        if (typeof s.noteHome[n] === 'string') nh[n] = s.noteHome[n];
      });
      s.noteHome = nh;
    }
    if (has(s, 'storeCarry')) {
      var c = isObj(s.storeCarry) ? s.storeCarry : {};
      var clean = function (m) {
        var o = {};
        if (isObj(m)) Object.keys(m).forEach(function (n) { if (num(m[n])) o[n] = num(m[n]); });
        return o;
      };
      s.storeCarry = { earned: clean(c.earned), spent: clean(c.spent) };
    }
    return s;
  }

  /** True once the section has a reward to spend on. */
  function active(s) { return !!(s && Array.isArray(s.rewards) && s.rewards.length); }

  function carry(s, which, name) {
    return (s && isObj(s.storeCarry) && isObj(s.storeCarry[which])) ? num(s.storeCarry[which][name]) : 0;
  }

  function earned(s, name) {
    var total = carry(s, 'earned', name);
    (s && Array.isArray(s.history) ? s.history : []).forEach(function (h) {
      (h && Array.isArray(h.rows) ? h.rows : []).forEach(function (r) {
        if (r && r.name === name) total += num(r.points);
      });
    });
    if (s && isObj(s.points)) total += num(s.points[name]);
    return total;
  }

  function spent(s, name) {
    var total = carry(s, 'spent', name);
    (s && Array.isArray(s.spend) ? s.spend : []).forEach(function (e) {
      if (e && e.name === name) total += num(e.cost);
    });
    return total;
  }

  function balance(s, name) { return Math.max(0, earned(s, name) - spent(s, name)); }

  function findReward(s, id) {
    return (s && Array.isArray(s.rewards) ? s.rewards : []).filter(function (r) { return r.id === id; })[0] || null;
  }

  /** { ok, reward, balance, reason } — reason is a sentence a teacher reads. */
  function canSpend(s, name, rewardId) {
    var reward = findReward(s, rewardId);
    var bal = balance(s, name);
    if (!name) return { ok: false, reward: reward, balance: bal, reason: 'Pick a student first.' };
    if (!reward) return { ok: false, reward: null, balance: bal, reason: 'That reward is not in the store any more.' };
    if (reward.cost > bal) {
      return { ok: false, reward: reward, balance: bal,
        reason: name + ' has ' + bal + ' point' + (bal === 1 ? '' : 's') + ' to spend; ' + reward.label + ' costs ' + reward.cost + ' point' + (reward.cost === 1 ? '' : 's') + '.' };
    }
    return { ok: true, reward: reward, balance: bal, reason: '' };
  }

  function addCarry(s, which, name, n) {
    if (!n) return;
    if (!isObj(s.storeCarry)) s.storeCarry = { earned: {}, spent: {} };
    if (!isObj(s.storeCarry[which])) s.storeCarry[which] = {};
    s.storeCarry[which][name] = num(s.storeCarry[which][name]) + n;
    if (!s.storeCarry[which][name]) delete s.storeCarry[which][name];
  }

  /** Spends one reward for one student. Refused past the balance. `id` is the
      entry's id (the page makes it, as it does a log id). Returns
      { ok, entry, reason, balance } with `balance` the one after the spend. */
  function spend(s, name, rewardId, iso, id) {
    var check = canSpend(s, name, rewardId);
    if (!check.ok) return { ok: false, entry: null, reason: check.reason, balance: check.balance };
    var entry = { id: String(id), name: name, cost: check.reward.cost, label: check.reward.label, iso: ISO_RE.test(iso || '') ? iso : '' };
    if (!Array.isArray(s.spend)) s.spend = [];
    s.spend.unshift(entry);
    /* A spend past the limit is folded into the carry, so trimming the log
       never hands a student points back. */
    while (s.spend.length > SPEND_LIMIT) {
      var old = s.spend.pop();
      addCarry(s, 'spent', old.name, old.cost);
    }
    return { ok: true, entry: entry, reason: '', balance: balance(s, name) };
  }

  /** Takes one spend back. Returns the entry, or null if there is none. */
  function undoSpend(s, id) {
    if (!s || !Array.isArray(s.spend)) return null;
    for (var i = 0; i < s.spend.length; i++) {
      if (s.spend[i].id === id) return s.spend.splice(i, 1)[0];
    }
    return null;
  }

  /** The page calls this with the archived days it is about to drop past its
      limit. Only a section whose store is in use carries them; any other is
      left exactly as it is. */
  function foldDays(s, days) {
    if (!active(s) && !(Array.isArray(s.spend) && s.spend.length)) return;
    (days || []).forEach(function (h) {
      (h && Array.isArray(h.rows) ? h.rows : []).forEach(function (r) {
        if (r && typeof r.name === 'string') addCarry(s, 'earned', r.name, num(r.points));
      });
    });
  }

  /** The students on `names` who have earned at least noteHomeAt and have no
      note marked: [{ name, earned }], in the order given. */
  function notesDue(s, names) {
    var at = s ? num(s.noteHomeAt) : 0;
    if (at <= 0) return [];
    var sent = isObj(s.noteHome) ? s.noteHome : {};
    var out = [];
    (names || []).forEach(function (n) {
      if (has(sent, n)) return;
      var e = earned(s, n);
      if (e >= at) out.push({ name: n, earned: e });
    });
    return out;
  }

  function markNote(s, name, iso) {
    if (!isObj(s.noteHome)) s.noteHome = {};
    s.noteHome[name] = ISO_RE.test(iso || '') ? iso : '';
  }
  function unmarkNote(s, name) {
    if (isObj(s.noteHome)) delete s.noteHome[name];
  }

  /** A student renamed in Class Roster Hub: their spends, carry and note mark
      follow them. Does nothing when the new name already has any. */
  function rename(s, from, to) {
    if (!s) return;
    if (Array.isArray(s.spend) && !s.spend.some(function (e) { return e.name === to; })) {
      s.spend.forEach(function (e) { if (e.name === from) e.name = to; });
    }
    if (isObj(s.noteHome) && has(s.noteHome, from) && !has(s.noteHome, to)) {
      s.noteHome[to] = s.noteHome[from];
      delete s.noteHome[from];
    }
    if (isObj(s.storeCarry)) ['earned', 'spent'].forEach(function (w) {
      var m = s.storeCarry[w];
      if (isObj(m) && has(m, from) && !has(m, to)) { m[to] = m[from]; delete m[from]; }
    });
  }

  global.BPStore = {
    MAX_REWARDS: MAX_REWARDS, SPEND_LIMIT: SPEND_LIMIT, LABEL_MAX: LABEL_MAX, COST_MAX: COST_MAX,
    normalize: normalize, active: active, earned: earned, spent: spent, balance: balance,
    findReward: findReward, canSpend: canSpend, spend: spend, undoSpend: undoSpend, foldDays: foldDays,
    notesDue: notesDue, markNote: markNote, unmarkNote: unmarkNote, rename: rename, cleanCost: cleanCost, cleanLabel: cleanLabel
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.BPStore;
})(typeof globalThis !== 'undefined' ? globalThis : this);
