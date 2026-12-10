/* ss-queue.js — who speaks now and who is next, for 084 Socratic Seminar's
   projected queue. A plain script that publishes one global, `SSQueue`, so the
   page can call it and a pure-Node suite can import it.

   Nothing here touches the page or storage. It reads the seminar record 084
   already keeps ({ roster:[{id,name}], order:[id], fishbowl, groups, tallies,
   speakSeconds? }) and writes nothing back. A name comes only from the roster:
   an id in `order` that the roster does not have is not in the queue.

   The queue is `order`, or with `fishbowl` on, the inner circle of it (a
   student with no group counts as inner, as the tracker shows them). It goes
   round: after the last speaker comes the first. */
(function (global) {
  'use strict';

  var LENGTHS = [60, 90, 120, 180];
  var DEFAULT_SECONDS = 90;

  /** The speaking time a seminar asks for: one of LENGTHS, else 90. */
  function speakSeconds(doc) {
    var n = doc && doc.speakSeconds;
    return LENGTHS.indexOf(n) > -1 ? n : DEFAULT_SECONDS;
  }

  function nameMap(doc) {
    var map = Object.create(null);
    // an entry with no name (a damaged record) is not in the queue, never "undefined"
    ((doc && doc.roster) || []).forEach(function (r) {
      if (r && r.id && typeof r.name === 'string' && r.name.trim()) map[r.id] = r.name;
    });
    return map;
  }

  /* `order` as it can be spoken: ids the roster has, once each. */
  function orderIds(doc, names) {
    var seen = Object.create(null);
    return ((doc && doc.order) || []).filter(function (id) {
      if (!(id in names) || seen[id]) return false;
      seen[id] = true;
      return true;
    });
  }

  function groupOf(doc, id) { return (doc.groups && doc.groups[id]) === 'outer' ? 'outer' : 'inner'; }

  function speaks(doc, id) { return !doc.fishbowl || groupOf(doc, id) === 'inner'; }

  /* The first speaker found walking `order` from `from` (not counting it) in
     direction `dir`, wrapping; null when nobody speaks. */
  function walk(doc, order, from, dir) {
    var n = order.length;
    for (var k = 1; k <= n; k++) {
      var id = order[(((from + dir * k) % n) + n) % n];
      if (speaks(doc, id)) return id;
    }
    return null;
  }

  /* Whose turn it is when the page holds `currentId`: that student if they are
     in the queue; if they have since moved to the outer circle, the next one
     after their place; with no id (or one no longer on the roster), the first. */
  function currentOf(doc, order, currentId) {
    var at = order.indexOf(currentId);
    if (at === -1) return walk(doc, order, -1, 1);
    return speaks(doc, currentId) ? currentId : walk(doc, order, at, 1);
  }

  function step(doc, currentId, dir) {
    var order = orderIds(doc, nameMap(doc));
    var at = order.indexOf(currentId);
    if (at === -1) return walk(doc, order, dir > 0 ? -1 : 0, dir);
    return walk(doc, order, at, dir);
  }

  function nextSpeaker(doc, currentId) { return step(doc, currentId, 1); }
  function prevSpeaker(doc, currentId) { return step(doc, currentId, -1); }

  /** The queue in speaking order: [{ id, name, group, tally:{c,b,e}, current }]. */
  function queueView(doc, currentId) {
    var names = nameMap(doc);
    var order = orderIds(doc, names);
    var cur = currentOf(doc || {}, order, currentId);
    return order.filter(function (id) { return speaks(doc, id); }).map(function (id) {
      var t = (doc.tallies && doc.tallies[id]) || {};
      return {
        id: id,
        name: String(names[id]),
        group: groupOf(doc, id),
        tally: { c: t.c || 0, b: t.b || 0, e: t.e || 0 },
        current: id === cur
      };
    });
  }

  /** The current speaker and up to `count` after them, nobody twice:
      { current, next: [...], position (1-based), total }. current is null
      when the queue is empty. */
  function turn(doc, currentId, count) {
    var q = queueView(doc, currentId);
    var at = -1;
    for (var i = 0; i < q.length; i++) if (q[i].current) at = i;
    var next = [];
    for (var k = 1; k <= count && k < q.length; k++) next.push(q[(at + k) % q.length]);
    return { current: at > -1 ? q[at] : null, next: next, position: at + 1, total: q.length };
  }

  global.SSQueue = {
    LENGTHS: LENGTHS,
    DEFAULT_SECONDS: DEFAULT_SECONDS,
    speakSeconds: speakSeconds,
    queueView: queueView,
    nextSpeaker: nextSpeaker,
    prevSpeaker: prevSpeaker,
    turn: turn
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.SSQueue;
})(typeof globalThis !== 'undefined' ? globalThis : this);
