/* name-records.js: window.NameRecords, for the tools that keep a child's records under the child's NAME: 001 Hall Pass Log, 008 Behavior
 * Points, 013 Lab Safety Contracts, 033 Silent Reading Log (AI-504). Load Tools/missing-work-tracker/leave-ask.js and roster.js first.
 *
 * THE RULE (as in 068, 123 and 124): no record changes its child, and none disappears, unless the teacher said so in answer to a plain
 * question whose safe answer is the default. Until AI-504 each of the four followed an id: another child's name typed over a row in Class
 * Roster Hub took the records along, and so did the id of a namesake in another class.
 *   - Nothing moves when a page opens. Something can move when a list is LOADED or typed, by one question for all names, every tick off.
 *   - WITHOUT a question only: capitals, spaces, 'Smith, Ada' for 'Ada Smith' (LeaveAsk.sameWords), when nobody else can be meant.
 *   - A name with records that is not on the list keeps them, under that name: 'not on the roster'. The page lists it with 'Same student
 *     as...' and 'Remove', and leaves it out of everything the class sees and of every press for the whole class.
 *   - THE SAME NAME CAN BE ANOTHER CHILD, and here both would have one set of records. So it is asked about when the name was off the list
 *     and is back, when the roster gives it another id, when the section takes up another roster and no id says that it is the same child,
 *     and when a typed list takes up a roster and somebody else has the name too, is kept apart already, or most of the class is new.
 *     Kept apart, the old records go under 'Tom Ek (earlier)'.
 *   - and (AI-505) when most of a typed list is new: another class pasted over the old one, with a namesake in it.
 *   - A TYPED LIST IS NOT STORED BEFORE ITS QUESTION IS ANSWERED (001 and 008 took every key). What is being typed is kept beside the list
 *     (section.typing), so a reload or a closed tab loses nothing: the question comes again at the next opening.
 *   - HALF-WRITTEN TEXT BELONGS TO THE CHILD IT WAS BEGUN FOR: snap() when a form is opened, same() before it is stored. When another child
 *     has the name now, or nobody, the text goes to park(): on the screen, with whose it was, stored nowhere until the teacher chooses.
 * idNames { id: name } is the section's own, as before: which name's records an id has. It is written with a press, never by opening.
 *
 * THE PURE HALF
 *   plan({ was, next, from, to, typed, ids, held, rosters }) -> what the new list would do, WITHOUT doing it
 *       was, next  [name] the list before and after;  from, to  the roster it follows before and after ('' = none)
 *       typed      the list was typed, so no id says anything;  ids  idNames;  other(name)  typed on a list on which the name was another child
 *       held       { name: 'words for what is under it' }, only names with something
 *       rosters    [{ name, students: [{ id | null, name }] }]
 *       proved     LeaveAsk.hub's (AI-513): what the teacher ticked in 006. A new name that is proved there comes along without a question, as
 *                  [from, to, 'hub'] in carry, when this list had the child under that id and nothing here can mean anybody else (byHub)
 *     -> { pairs: [{ id, from, to, kind, say, own }], carry: [[from, to]], left: [name], whole: most of the typed list is new, q }
 *       kind  'renamed' (the id has another name), 'new' (one leaves, one is new), 'again' (the same name, maybe another child)
 *       own   what `to` has already under its own name, when that is another entry than `from`
 *   settle(plan, ticks) -> { moves: [[from, to]], ids, moved: [pair], kept: [name] }      nothing ticked = everybody kept apart
 *   words(plan, ticks, joinNote) -> LeaveAsk.askList's { title, text, pairs, buttons }
 *   KINDS.points | passes | reading | contracts = { names(section), held(section, name) -> words or '', move(section, from, to), drop(section, name), join }
 *       move() puts the records of one name under another and joins them with what is there. Nothing calls it but an answer.
 *   shift(kind, section, moves)      all moves at once, so two names can change places
 *   snap(kind, section, list) -> who is behind each name now;  same(before, now, name) -> is it the same child, by the ids, the
 *       '(earlier)' names and whole(list before, list now). A child without records or an id cannot be told from a namesake.
 *   earlierOf(name) -> 'Tom Ek' for 'Tom Ek (earlier)' or 'Tom Ek (earlier 2)', '' for any other name (AI-503: 006's Student snapshot)
 *   offRoster [name] is the section's own too: the names it has kept. One that is on the list all the same was put there without an answer
 *       (by a page older than this rule): asked about at opening.
 *
 * THE PAGE HALF: keeper({ ... }) at the end of this file has the flow: ask, look at the store again, all or nothing, the list of names kept. */
(function (root) {
  'use strict';
  var L = function () { return root.LeaveAsk; };
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function arr(a) { return Array.isArray(a) ? a : []; }
  function key(n) { return L().wordsKey(n); }
  function uniq(a) { var s = Object.create(null); return a.filter(function (x) { if (s[x]) return false; s[x] = true; return true; }); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* Another class was typed or pasted over the list: two names or more, and half of the list, are new. A list that only grew (every old name
     is still there, in its order, and there are three or more) is the same class. */
  function whole(was, next) {
    var w = uniq(was.map(key)), n = uniq(next.map(key)), had = Object.create(null), i = 0;
    w.forEach(function (k) { had[k] = true; });
    var fresh = n.filter(function (k) { return !had[k]; }).length;
    if (!w.length || fresh < 2 || fresh * 2 < n.length) return false;
    n.forEach(function (k) { if (k === w[i]) i++; });
    return w.length < 3 || i < w.length;
  }

  /* ---- who is behind a name ---- */
  function isEarlier(n) { return / \(earlier( \d+)?\)$/.test(n); }
  function earlierOf(n) { return typeof n === 'string' && isEarlier(n) ? n.slice(0, n.lastIndexOf(' (')) : ''; }
  function snap(kind, s, list) { return { list: list.slice(), roster: s.rosterName || '', ids: clone(isObj(s.idNames) ? s.idNames : {}), earlier: KINDS[kind].names(s).filter(isEarlier).sort() }; }
  function same(a, b, name) {
    if (arr(a.list).indexOf(name) === -1 || b.list.indexOf(name) === -1) return false;
    if (b.earlier.some(function (e) { return e.indexOf(name + ' (earlier') === 0 && arr(a.earlier).indexOf(e) === -1; })) return false;
    function idsIn(o) { return keysOf(o.ids).filter(function (i) { return o.ids[i] === name; }); }
    var x = idsIn(a), y = idsIn(b);
    if (x.length) return y.some(function (i) { return x.indexOf(i) !== -1; });
    return !whole(a.list, b.list) && (!a.roster || a.roster === b.roster);
  }

  function plan(q) {
    var ids = isObj(q.ids) ? q.ids : {}, next = uniq(q.next), was = uniq(q.was), held = q.held;
    var out = { pairs: [], carry: [], left: [], whole: !!q.typed && whole(was, next), q: { next: next, was: was, ids: ids, held: held, typed: !!q.typed, from: q.from, to: q.to, rowOf: Object.create(null) } };
    out.q.another = function (n) { return !!q.typed && (out.whole || !!q.other && was.indexOf(n) !== -1 && q.other(n)); };
    var onNext = Object.create(null), wasKey = Object.create(null), heldKey = Object.create(null), home = Object.create(null), nameOf = Object.create(null), fromThere = false;
    next.forEach(function (n) { (onNext[key(n)] = onNext[key(n)] || []).push(n); });
    was.forEach(function (n) { wasKey[key(n)] = true; });
    Object.keys(held).forEach(function (n) { (heldKey[key(n)] = heldKey[key(n)] || []).push(n); });
    var rosters = q.typed ? [] : q.rosters;
    rosters.forEach(function (r) {
      if (r.name === q.from) fromThere = true;
      r.students.forEach(function (s) {
        if (s.id) (home[s.id] = home[s.id] || {})[r.name] = true;
        if (r.name !== q.to || !s.id) return;
        var k = key(s.name), l = onNext[k];
        if (!l) return;
        var n = l.indexOf(s.name) !== -1 ? s.name : l[0];
        nameOf[s.id] = n; (out.q.rowOf[k] = out.q.rowOf[k] || []).push(s.id);
      });
    });
    function idsOf(n) { return Object.keys(ids).filter(function (i) { return ids[i] === n; }); }
    /* an id that only another class has was given to the name by a guess (the first class that has the name): it proves nothing */
    function sure(i) { return !!q.from && (!fromThere || !home[i] || !!home[i][q.from]); }
    var knows = Object.keys(ids).some(sure);
    function contested(k, mine, there, mineOf) {
      return mine.some(function (i) { return there.indexOf(i) === -1; }) || Object.keys(held).some(function (x) { return isEarlier(x) && x.slice(0, x.lastIndexOf(' (')) === mineOf; }) || rosters.some(function (r) {
        return r.name !== q.to && r.students.some(function (s) { return key(s.name) === k && (!s.id || there.indexOf(s.id) === -1); });
      });
    }
    function sameChild(n, k) {
      if (was.indexOf(n) === -1) return false;                       // it was off the list: asked, whatever the id says
      if (q.typed) return !out.q.another(n);
      var mine = idsOf(n), known = mine.filter(sure), there = out.q.rowOf[k] || [];
      if (known.length && there.length) return known.some(function (i) { return there.indexOf(i) !== -1; });
      if (!q.from && whole(was, next)) return false;                 // a typed list, and most of this class was not on it
      if (q.from && q.from !== q.to) return false;                   // loaded from another class, and no id says that it is the same child
      if (q.from && q.from === q.to && (!there.length || !mine.length && !knows)) return true;      // the same roster, which has just been given its ids or has none
      return !contested(k, mine, there, n);
    }
    function pair(from, to, kind) { out.pairs.push({ id: 'p' + out.pairs.length, from: from, to: to, kind: kind, say: held[from], back: was.indexOf(from) === -1, own: from !== to && own(held, to) ? held[to] : '' }); }
    var target = Object.create(null);
    /* 006 was told that this id has a new name and is the same student (LeaveAsk.hub). Followed only when this list had the child under the id (and
       the id is one of the class it follows: with that class gone it may be the guess of an older version),
       was on the list until now, and nobody else here has, or had, one of the two names: no other id or entry, nobody kept apart */
    function byHub(n, id) {
      var a = key(n), b = key(nameOf[id]);
      function either(x) { var k = key(x); return k === a || k === b; }
      return !!q.proved && !q.typed && was.indexOf(n) !== -1 && !!q.from && !!home[id] && !!home[id][q.from] && !isEarlier(n) && !onNext[a] && onNext[b].length === 1 && out.q.rowOf[b].length === 1 &&
        Object.keys(ids).every(function (i) { return i === id || typeof ids[i] !== 'string' || !either(ids[i]) && !either(earlierOf(ids[i])); }) &&
        Object.keys(held).concat(was).every(function (x) { return x === n || !either(x) && !either(earlierOf(x)); }) &&
        q.proved(id, n, nameOf[id]);
    }
    Object.keys(held).forEach(function (n) {
      /* 'tom ek' who was on the list beside 'Tom Ek' is another student */
      var k = key(n), l = (onNext[k] || []).filter(function (x) { return x === n || was.indexOf(x) === -1; }), to = l.indexOf(n) !== -1 ? n : l.length === 1 ? l[0] : '';
      if (to) {
        if (sameChild(n, k) && (to === n || heldKey[k].length === 1)) { if (to !== n) out.carry.push([n, to]); }
        else pair(n, to, 'again');
        target[to] = true;
        return;
      }
      var id = idsOf(n).filter(function (i) { return nameOf[i] && key(nameOf[i]) !== k; })[0];
      if (id && byHub(n, id)) { out.carry.push([n, nameOf[id], 'hub']); target[nameOf[id]] = true; }
      else if (id) { pair(n, nameOf[id], 'renamed'); target[nameOf[id]] = true; }
      else if (was.indexOf(n) !== -1) out.left.push(n);
    });
    var gone = was.filter(function (n) { return !onNext[key(n)]; }), fresh = next.filter(function (n) { return !wasKey[key(n)]; });
    if (gone.length === 1 && fresh.length === 1 && out.left.length === 1 && !target[fresh[0]] && !own(held, fresh[0])) pair(out.left.pop(), fresh[0], 'new');
    return out;
  }

  function settle(p, ticks) {
    var q = p.q, moves = p.carry.slice(), ids = {}, moved = [], kept = p.left.slice(), taken = Object.create(null);
    var away = Object.create(null);
    p.carry.forEach(function (m) { away[m[0]] = true; });
    p.pairs.forEach(function (x) { if (x.from !== x.to && ticks && ticks[x.id] === true) away[x.from] = true; });
    Object.keys(q.held).forEach(function (n) { if (!away[n]) taken[n] = true; });
    [q.next, q.was].forEach(function (l) { l.forEach(function (n) { taken[n] = true; }); });
    function apart(n) { var t = n + ' (earlier)', i = 2; while (taken[t]) t = n + ' (earlier ' + i++ + ')'; taken[t] = true; return t; }
    p.pairs.forEach(function (x) {
      if (ticks && ticks[x.id] === true) { moved.push(x); if (x.from !== x.to) moves.push([x.from, x.to]); }
      else if (x.kind === 'again') { var t = apart(x.to); moves.push([x.from, t]); kept.push(t); }
      else kept.push(x.from);
    });
    var to = Object.create(null);
    moves.forEach(function (m) { to[m[0]] = m[1]; });
    Object.keys(q.ids).forEach(function (i) {
      var n = q.ids[i];
      if (typeof n !== 'string') return;
      /* whoever had the name left nothing here: the id says nothing of the one who has it now, also when records of another come to the name */
      if (!own(q.held, n) && q.next.indexOf(n) !== -1 && (!q.typed || q.was.indexOf(n) === -1 || q.another(n))) return;
      ids[i] = to[n] || n;
    });
    q.next.forEach(function (n) {
      if (!q.typed) (q.rowOf[key(n)] || []).forEach(function (i) { ids[i] = n; });
    });
    return { moves: moves, ids: ids, moved: moved, kept: kept };
  }

  function words(p, ticks, joinNote) {
    var P = p.pairs, one = P.length === 1 ? P[0] : null, on = P.filter(function (x) { return ticks && ticks[x.id] === true; }), again = P.every(function (x) { return x.kind === 'again'; });
    function line(x) {
      var t = x.from + ' → ' + x.to;
      if (x.kind === 'again') t = x.from + (x.back ? (p.q.typed ? ', typed again' : ', on the roster again') : p.q.typed ? ', also on the new list' : p.q.from !== p.q.to ? ', now the one of ' + p.q.to : ', a new entry on the roster') + (x.from === x.to ? '' : ' as ' + x.to);
      return t + ' (' + x.say + ')' +
        (P.some(function (y) { return y !== x && y.to === x.to; }) ? '. If both lines with ' + x.to + ' are ticked, they are put together' : x.own ? '. ' + x.to + ' has ' + x.own + ' already: ticked, they are put together' : '');
    }
    var text = one ? 'Tick it only if this is the same student. If not, the records stay ' + (one.kind === 'again' ? 'apart, under “' + settle(p, {}).kept.pop() + '”.' : 'with ' + one.from + '.')
      : 'Tick only the ones that are the same student. The other records stay ' + (again ? 'apart, under the name with “(earlier)”.' : 'with the old name.');
    if (p.q.typed && P.some(function (x) { return x.kind === 'again' && !x.back; })) text = (p.whole ? 'Most of this list is new. ' : 'The class was changed in another tab while this list was being typed. ') + text;
    if (P.some(function (x) { return x.own; }) && joinNote) text += ' ' + joinNote;
    if (p.left.length) text += ' ' + (p.left.length === 1 ? p.left[0] + ' is' : p.left.length + ' other students are') + ' not on the new list; the records stay, under “Not on the roster”.';
    var go = 'Not the same: keep apart';
    if (on.length) go = one ? (one.from === one.to ? 'The same ' + one.to + ': the records stay' : 'Move ' + one.say + ' to ' + one.to)
      : 'The same for ' + (on.length === P.length ? 'all ' : '') + on.length + (on.length < P.length ? ', keep the others apart' : '');
    return { title: again ? (one ? 'Is this the same ' + one.from + '?' : 'Are these the same students?') : 'Same student, new name?', text: text, head: '', pairs: P.map(line), lines: [], buttons: [['keep', go], ['cancel', 'Cancel']] };
  }

  /* ---- the four shapes ---- */
  function n(x, one, many) { return x + ' ' + (x === 1 ? one : many); }
  function count(a, f) { return arr(a).filter(f).length; }
  function named(name) { return function (e) { return !!e && e.name === name; }; }
  function re(from, to) { return function (e) { if (e && e.name === from) e.name = to; }; }
  function collect(lists) { var s = Object.create(null); lists.forEach(function (l) { l.forEach(function (x) { if (typeof x === 'string' && x) s[x] = true; }); }); return Object.keys(s); }
  function nameIn(e) { return e && e.name; }
  function keysOf(o) { return isObj(o) ? Object.keys(o) : []; }
  function listOf(p) { return p.length < 2 ? p.join('') : p.slice(0, -1).join(', ') + ' and ' + p[p.length - 1]; }
  function fill(o, from, to) { if (!isObj(o) || !own(o, from)) return; if (!own(o, to)) o[to] = o[from]; delete o[from]; }
  function add(o, from, to) { if (!isObj(o) || !own(o, from)) return; o[to] = (own(o, to) ? +o[to] || 0 : 0) + (+o[from] || 0); delete o[from]; }

  var points = {
    join: 'Points are added up; where both have a daily target or a team, the one of the new name stays.',
    bags: function (s) { var c = isObj(s.storeCarry) ? s.storeCarry : {}; return { sum: [s.points, s.posCount, s.negCount, c.earned, c.spent], one: [s.goals, s.teamOf, s.noteHome] }; },
    names: function (s) {
      var b = points.bags(s);
      return collect([arr(s.log).map(nameIn), arr(s.spend).map(nameIn)].concat(arr(s.history).map(function (h) { return arr(h && h.rows).map(nameIn); }), b.sum.concat(b.one).map(keysOf)));
    },
    held: function (s, name) {
      var taps = count(s.log, named(name)), days = 0, buys = count(s.spend, named(name)), c = isObj(s.storeCarry) ? s.storeCarry : {}, p = [];
      function num(o) { return isObj(o) && own(o, name) ? +o[name] || 0 : 0; }
      var today = Math.max(taps, num(s.posCount) + num(s.negCount));      // the log keeps the last 300 taps, the counts all of them
      arr(s.history).forEach(function (h) { arr(h && h.rows).forEach(function (r) { if (r && r.name === name) { days++; today += (+r.pos || 0) + (+r.neg || 0); } }); });
      if (today) p.push(n(today, 'points entry', 'points entries')); else if (days) p.push(n(days, 'archived day', 'archived days'));
      if (!today && (num(s.points) || num(c.earned) || num(c.spent))) p.push('points');
      if (buys) p.push(n(buys, 'purchase', 'purchases'));
      if (!p.length) {
        if (isObj(s.goals) && own(s.goals, name) && s.goals[name] !== null) p.push('a daily target');
        if (isObj(s.teamOf) && own(s.teamOf, name)) p.push('a team');
        if (isObj(s.noteHome) && own(s.noteHome, name)) p.push('a note home');
      }
      return listOf(p);
    },
    move: function (s, from, to) {
      var b = points.bags(s);
      b.sum.forEach(function (o) { add(o, from, to); }); b.one.forEach(function (o) { fill(o, from, to); });
      arr(s.log).forEach(re(from, to)); arr(s.spend).forEach(re(from, to));
      arr(s.history).forEach(function (h) {
        var a = arr(h && h.rows).filter(named(from)), t = arr(h && h.rows).filter(named(to))[0];
        if (!a.length) return;
        if (!t) { a.forEach(function (r) { r.name = to; }); return; }
        a.forEach(function (r) {
          ['points', 'pos', 'neg'].forEach(function (f) { t[f] = (+t[f] || 0) + (+r[f] || 0); });
          if (t.goal === undefined || t.goal === null) t.goal = r.goal === undefined ? null : r.goal;
          t.notes = arr(t.notes).concat(arr(r.notes));
        });
        h.rows = h.rows.filter(function (r) { return !r || r.name !== from; });
      });
    },
    drop: function (s, name) {
      var b = points.bags(s);
      b.sum.concat(b.one).forEach(function (o) { if (isObj(o)) delete o[name]; });
      s.log = without(s.log, name); if (s.spend) s.spend = without(s.spend, name);
      arr(s.history).forEach(function (h) { if (h) h.rows = without(h.rows, name); });
    }
  };
  function without(a, name) { return arr(a).filter(function (e) { return !e || e.name !== name; }); }

  var passes = {
    join: 'All passes of both are then under the one name.',
    names: function (s) { return collect([arr(s.outNow).map(nameIn), arr(s.log).map(nameIn), arr(s.approvalNames)].concat(arr(s.history).map(function (h) { return arr(h && h.rows).map(nameIn); }))); },
    held: function (s, name) {
      var c = count(s.outNow, named(name)) + count(s.log, named(name));
      arr(s.history).forEach(function (h) { c += count(h && h.rows, named(name)); });
      return c ? n(c, 'pass', 'passes') : arr(s.approvalNames).indexOf(name) !== -1 ? 'a “needs approval” mark' : '';
    },
    move: function (s, from, to) {
      [s.outNow, s.log].concat(arr(s.history).map(function (h) { return h && h.rows; })).forEach(function (l) { arr(l).forEach(re(from, to)); });
      var i = arr(s.approvalNames).indexOf(from);
      if (i !== -1) { if (s.approvalNames.indexOf(to) === -1) s.approvalNames[i] = to; else s.approvalNames.splice(i, 1); }
    },
    drop: function (s, name) {
      s.outNow = without(s.outNow, name); s.log = without(s.log, name);
      arr(s.history).forEach(function (h) { if (h) h.rows = without(h.rows, name); });
      s.approvalNames = arr(s.approvalNames).filter(function (x) { return x !== name; });
    }
  };

  var reading = {
    join: 'The logs, finished books and notes of both are then under the one name.',
    bags: function (s) { return [s.logs, s.finished, s.notes].filter(isObj); },
    names: function (s) { return collect(reading.bags(s).map(function (b) { return Object.keys(b).filter(function (k) { return arr(b[k]).length; }); })); },
    held: function (s, name) {
      function c(b) { return isObj(b) && own(b, name) ? arr(b[name]).length : 0; }
      var p = [], a = c(s.logs), f = c(s.finished), t = c(s.notes);
      if (a) p.push(n(a, 'log entry', 'log entries')); if (f) p.push(n(f, 'finished book', 'finished books')); if (t) p.push(n(t, 'conference note', 'conference notes'));
      return listOf(p);
    },
    move: function (s, from, to) {
      reading.bags(s).forEach(function (b) {
        if (!own(b, from)) return;
        var t = own(b, to) ? arr(b[to]) : [];
        b[to] = t.concat(arr(b[from]).filter(function (x) { return typeof x !== 'string' || t.indexOf(x) === -1; }));
        delete b[from];
      });
    },
    drop: function (s, name) { reading.bags(s).forEach(function (b) { delete b[name]; }); }
  };

  function docsOf(c) { return isObj(c) && isObj(c.docs) ? c.docs : {}; }
  var contracts = {
    join: 'A signature or a payment of either then counts; where both are signed, the date of the new name stays.',
    names: function (s) { return keysOf(s.contracts).filter(function (k) { return contracts.held(s, k); }); },
    held: function (s, name) {
      var c = isObj(s.contracts) && own(s.contracts, name) ? s.contracts[name] : null, d = docsOf(c), signed = 0, paid = 0, dates = 0, p = [];
      Object.keys(d).forEach(function (k) { if (!d[k]) return; if (d[k] === true || d[k].signed) signed++; else if (d[k].date) dates++; if (d[k].paid) paid++; });
      if (signed) p.push(n(signed, 'signed document', 'signed documents')); if (paid) p.push(n(paid, 'payment', 'payments'));
      if (dates) p.push(n(dates, 'date', 'dates')); if (c && c.note) p.push('a note');
      return listOf(p);
    },
    move: function (s, from, to) {
      var all = s.contracts, a = isObj(all) && own(all, from) ? all[from] : null, b = a && own(all, to) ? all[to] : null;
      if (!a) return;
      delete all[from];
      if (!isObj(b)) { all[to] = a; return; }
      var x = docsOf(a), y = docsOf(b), out = {};
      Object.keys(y).concat(Object.keys(x)).forEach(function (k) {
        if (own(out, k)) return;
        var f = x[k], t = y[k];
        out[k] = !t || t === true || !isObj(f) ? t || f : Object.assign({}, f, t, { signed: !!(t.signed || f.signed), paid: !!(t.paid || f.paid), date: (t.signed ? t.date || f.date : f.signed ? f.date : t.date || f.date) || '' });
      });
      b.docs = out;
      if (a.note && a.note !== b.note) b.note = b.note ? b.note + ' / ' + a.note : a.note;
    },
    drop: function (s, name) { if (isObj(s.contracts)) delete s.contracts[name]; }
  };
  var KINDS = { points: points, passes: passes, reading: reading, contracts: contracts };

  function heldAll(kind, s) { var o = {}; KINDS[kind].names(s).forEach(function (x) { var w = KINDS[kind].held(s, x); if (w) o[x] = w; }); return o; }
  function shift(kind, s, moves) {
    var K = KINDS[kind];
    moves.forEach(function (m, i) { K.move(s, m[0], '\u0000' + i); });
    moves.forEach(function (m, i) { K.move(s, '\u0000' + i, m[1]); });
  }

  root.NameRecords = { plan: plan, settle: settle, words: words, earlierOf: earlierOf, KINDS: KINDS, held: heldAll, shift: shift, whole: whole, snap: snap, same: same };

  /* ---- the page half ----
   * keeper(t): t = {
   *   kind, box: the element for the status line and the list of names kept,
   *   raw() the stored text, section(text) -> this section as stored in that text, or null, get() the section on screen,
   *   put(section) -> did it go into the store? (the page's own save, which calls wrote()),  adopt(section, moves) it is the one on screen now (stored; not drawn yet),
   *   replace(section) take it, freshly read, without drawing,  redraw() draw it all again,  gone() this section is not in the store any more,
   *   key the storage key,  pick the list of classes (LeaveAsk.pickClass),
   *   names(section) the list that is stored, setNames(section, list), tidy(list)?,
   *   resume()? there is a section.typing: put it in the box and settle it,  hide()? the class may be watching: no names before a press,
   *   strip: the element for text whose child is another one now }
   * -> load(roster), typed(next, undo, on), opened(), wrote(ok), draw(), off(name), tag(name), say(text), sync(),
   *    snap(), same(before, name), park({ name, on, what, text, label, run(name) }), gone(),
   *    ask(q, then), text(q, then): LeaveAsk.sure() and askText(); then(answer, did the names change meanwhile?, away) with the section read again;
   *      away = '' or, when another section is open now because this one was renamed or deleted elsewhere, the words for it: do nothing then,
   *    sure(read, then, { no, none }?): read() -> LeaveAsk.sure's words with `about`, what the answer would touch, or null when there is nothing
   *    to ask. then() runs only while read() says the same as when it was asked; else the question comes again, with why (AI-509)
   *
   * All or nothing: an answer is worked out on a copy, and the page takes the copy only when it is stored. It is carried out only while the
   * section, the roster and its ids are what the question was about; else the question is asked again, with why.
   *
   * TWO TABS, and 005 and 010, which write the same store: every press starts from what is stored now (fresh(), in the capture phase, before
   * the page's own handler). A press made on a list of names that has changed since does nothing but show the new one. A change made elsewhere
   * is drawn at once, or when the text box that has the focus is left. A change the browser refused to store waits in this tab, as it always
   * did, for the next one that can be stored; if another tab has written the section since, it is let go, and that is said. */
  var CSS = '.nr-said { margin: .4rem 0 0; font-size: .85rem; overflow-wrap: anywhere; } .nr-said:empty { display: none; }' +
    '.nr-kept { margin: .5rem 0 0; font-size: .85rem; border: 1px solid var(--line-strong); border-radius: 7px; padding: .45rem .6rem; background: var(--card-2); color: var(--ink); }' +
    '.nr-kept summary { cursor: pointer; font-weight: 600; overflow-wrap: anywhere; }' +
    '.nr-kept p { margin: .4rem 0; color: var(--muted); }' +
    '.nr-kept ul { list-style: none; margin: 0; padding: 0; max-height: 16rem; overflow-y: auto; }' +
    '.nr-kept li { display: flex; flex-wrap: wrap; align-items: center; gap: .3rem .5rem; padding: .35rem 0; border-top: 1px dashed var(--line); }' +
    '.nr-kept li span { flex: 1 1 9rem; min-width: 0; overflow-wrap: anywhere; }' +
    '.nr-kept li button { width: auto; margin: 0; font-size: .8rem; padding: .3rem .6rem; }' +
    '.nr-kept summary:focus-visible, .nr-kept button:focus-visible { outline: 3px solid var(--accent-2); outline-offset: 2px; }' +
    '.nr-park { margin: 0 0 .9rem; border: 2px solid var(--accent); border-radius: 9px; padding: .7rem .8rem; background: var(--card); color: var(--ink); font-size: .95rem; }' +
    '.nr-park p { margin: 0 0 .5rem; overflow-wrap: anywhere; }' +
    '.nr-park .nr-text { white-space: pre-wrap; max-height: 12rem; overflow-y: auto; border-left: 3px solid var(--line-strong); padding-left: .6rem; user-select: text; }' +
    '.nr-park .nr-row { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem .5rem; }' +
    '.nr-park select { flex: 1 1 11rem; min-width: 0; width: auto; max-width: 100%; margin: 0; }' +
    '.nr-park button { flex: 0 1 auto; width: auto; margin: 0; }' +
    '.nr-park button:disabled { opacity: .5; cursor: default; }' +
    '.nr-park [hidden] { display: none !important; }' +
    '.nr-park select:focus-visible, .nr-park button:focus-visible { outline: 3px solid var(--accent-2); outline-offset: 2px; }' +
    '.nr-off { font-weight: 400; font-style: italic; color: var(--muted); }';
  var CHANGED = 'Something was changed in another tab meanwhile, so nothing was done yet. Please look again.';
  var ELSEWHERE = 'This class was changed in another tab, so nothing was done just now. Please look again.';
  var REFUSED = 'Nothing was changed: this browser’s storage is full or blocked.';
  function el(tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }
  function some(list, max) { return list.length > max ? list.slice(0, max).join(', ') + ' and ' + (list.length - max) + ' more' : list.join(', '); }
  function rosters() {
    return root.Roster.listRosters().map(function (r) { return { name: r, students: root.Roster.getStudents(r).map(function (s) { return { id: s.id || null, name: s.name }; }) }; });
  }
  /* the section that has this name already: capitals and spaces aside */
  function sectionNamed(list, name) {
    function norm(x) { return String(x).replace(/\s+/g, ' ').trim().toLowerCase(); }
    return list.indexOf(name) !== -1 ? name : list.filter(function (x) { return norm(x) === norm(name); })[0];
  }

  function keeper(t) {
    var K = KINDS[t.kind], seen = t.raw(), unsaved = false, drawn = '', due = false, stale = false, turns = 0, parked = [];
    if (!document.getElementById('nameRecordsCss')) { var st = el('style', CSS); st.id = 'nameRecordsCss'; document.head.appendChild(st); }
    var said = el('p', '', 'nr-said'), kept = el('details', '', 'nr-kept'), sum = el('summary'), list = el('ul');
    said.setAttribute('role', 'status'); kept.hidden = true;
    kept.appendChild(sum); kept.appendChild(el('p', 'Their records stay here, out of everything the class sees.')); kept.appendChild(list);
    t.box.appendChild(said); t.box.appendChild(kept);

    function snapNow() { return snap(t.kind, t.get(), t.names(t.get())); }
    function sameNow(on, name) { return !!on && !!t.get() && same(on, snapNow(), name); }
    function who(s) { return JSON.stringify([t.names(s), s.idNames, s.rosterName, K.names(s).filter(isEarlier).sort()]); }
    function say(text) { said.textContent = text; }
    function off(name) { return t.names(t.get()).indexOf(name) === -1; }
    function held() { return heldAll(t.kind, t.get()); }
    function keptNow() { var h = held(), on = Object.create(null); t.names(t.get()).forEach(function (x) { on[x] = true; }); return Object.keys(h).filter(function (x) { return !on[x]; }).sort(function (a, b) { return a.localeCompare(b); }).map(function (x) { return [x, h[x]]; }); }
    function draw() {
      var l = keptNow(), sig = JSON.stringify(l);
      if (sig === drawn) return;
      drawn = sig; kept.hidden = !l.length; list.textContent = '';
      sum.textContent = 'Not on the roster (' + l.length + '): ' + some(l.map(function (x) { return x[0]; }), 3);
      l.forEach(function (x) {
        var li = el('li'), same = el('button', 'Same student as…', 'secondary'), rem = el('button', 'Remove', 'secondary');
        same.type = rem.type = 'button';
        same.setAttribute('aria-label', x[0] + ' is the same student as…'); rem.setAttribute('aria-label', 'Remove ' + x[0] + ' and ' + x[1]);
        same.addEventListener('click', function () { askSame(x[0]); }); rem.addEventListener('click', function () { askRemove(x[0]); });
        li.appendChild(el('span', x[0] + ' (' + x[1] + ')')); li.appendChild(same); li.appendChild(rem); list.appendChild(li);
      });
    }

    /* ---- what is stored now ---- */
    function fresh() {
      var now = t.raw(), was = seen;
      if (now === was) return '';
      seen = now;
      var a = t.section(now), b = t.section(was || '');
      if (!a) { if (b) turns++; return b ? 'gone' : ''; }
      if (b && JSON.stringify(a) === JSON.stringify(b)) return '';
      var names = who(t.get());
      t.replace(a);
      if (unsaved) { unsaved = false; say('Not kept: a change that could not be saved, because another tab has changed this class since.'); }
      if (who(t.get()) === names) return 'changed';
      turns++; stale = true;      // until it is drawn: what is on the screen are the names of before
      return 'names';
    }
    function wrote(ok) { if (ok) { seen = t.raw(); unsaved = false; } else unsaved = true; if (t.get()) draw(); return ok; }
    function typing() { var a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !/^(checkbox|radio|button)$/.test(a.type) && !a.closest('#leaveAsk'); }
    function redraw() {
      var a = document.activeElement, id = a && a.id, from = null, to = null;
      try { from = a.selectionStart; to = a.selectionEnd; } catch (e) { /* not a text box */ }
      due = stale = false; t.redraw(); draw(); parked.forEach(function (x) { x.fill(); });
      var b = id && document.getElementById(id);
      if (!b || document.activeElement !== document.body && document.activeElement !== b) return;
      b.focus();
      if (typeof from === 'number') try { b.setSelectionRange(from, to); } catch (e) { /* nor this one */ }
    }
    var show = L().whenUp(function () { if (due && !typing()) redraw(); }), showNow = L().whenUp(redraw);
    function soon() { due = true; show(); }
    document.addEventListener('focusout', function () { if (due) setTimeout(show, 0); });
    root.addEventListener('storage', function (e) {
      if (e.key !== null && e.key !== t.key) return;
      var r = fresh();
      if (r === 'gone') t.gone(); else if (r === 'names') showNow(); else if (r) soon();
    });
    ['click', 'input', 'change', 'submit'].forEach(function (type) {
      root.addEventListener(type, function (e) {
        if (e.target && e.target.closest && e.target.closest('#leaveAsk')) return;
        if (t.pick && e.target === t.pick) return;      // another class: nothing of this one is touched, and LeaveAsk.pickClass() looks at the store
        var r = fresh();
        if (!r && stale) r = 'names';
        if (!r) return;
        if (r === 'changed') { setTimeout(soon, 0); return; }      // after the page's own handler, which may still read the box
        e.stopImmediatePropagation(); e.preventDefault();
        if (r === 'gone') { t.gone(); return; }
        redraw(); say(ELSEWHERE);
      }, true);
    });

    /* ---- a new list ---- */
    /* later: a press may be under way (leaving the box of names by a tap), and what is drawn again under a finger loses the tap */
    function store(copy, moves, text, later) {
      var on = Object.create(null), off = Object.keys(heldAll(t.kind, copy));
      t.names(copy).forEach(function (x) { on[x] = true; });
      off = off.filter(function (x) { return !on[x]; });
      if (off.length) copy.offRoster = off; else delete copy.offRoster;
      if (!t.put(copy)) { say(REFUSED); return false; }
      t.adopt(copy, moves); say(text);
      if (later) showNow(); else redraw();
      return true;
    }
    function moveIds(s, from, to) { Object.keys(s.idNames || {}).forEach(function (i) { if (s.idNames[i] === from) { if (to) s.idNames[i] = to; else delete s.idNames[i]; } }); }
    function update(c, why) {
      if (fresh() === 'gone') { t.gone(); return; }
      var next = c.next();
      if (!next.length && !c.typed) { say('That roster is empty, so nothing was changed.'); return; }
      function seal() { return JSON.stringify([t.get(), c.next(), c.typed ? [] : rosters()]); }
      var s = t.get(), all = c.typed ? [] : rosters(), mark = JSON.stringify([s, next, all]), now = snapNow();
      var p = plan({ other: c.on && function (x) { return !same(c.on, now, x); }, was: t.names(s), next: next, from: s.rosterName, to: c.to, typed: c.typed, ids: s.idNames, held: held(), rosters: all, proved: L().hub.now() }), hub = p.carry.filter(function (m) { return m[2]; }), spelt = p.carry.filter(function (m) { return !m[2]; });
      function finish(ticks) {
        var r = settle(p, ticks), copy = clone(s), text = [];
        shift(t.kind, copy, r.moves);
        t.setNames(copy, next); copy.rosterName = p.whole ? '' : c.to;      // another class was typed over it: it follows the old roster no more
        copy.idNames = r.ids; delete copy.typing;
        if (!c.typed) text.push('Loaded ' + n(next.length, 'student', 'students') + ' from ' + c.to + '.');
        if (hub.length) text.push(L().hub.told(hub, !!t.hide && !!t.hide()));
        spelt.forEach(function (m, i) { if (i < 3) text.push(m[0] + ' is written ' + m[1] + ' now; the records came along.'); });
        if (spelt.length > 3) text.push((spelt.length - 3) + ' more names are written another way; their records came along.');
        r.moved.forEach(function (x, i) { if (i < 5) text.push(x.from === x.to ? 'The same ' + x.to + ': the records stay.' : 'Moved ' + x.say + ' to ' + x.to + '.'); });
        if (r.moved.length > 5) text.push('And ' + (r.moved.length - 5) + ' more.');
        if (r.kept.length) text.push('Kept, not on the roster: ' + some(r.kept, 5) + '.');
        if (!store(copy, r.moves, text.join(' '), c.typed && !p.pairs.length) && c.undo) c.undo();
      }
      if (!p.pairs.length) { finish({}); return; }
      quiet('keep', why, function () { L().askList({ why: why, safe: 'keep', ids: p.pairs.map(function (x) { return x.id; }), read: function (ticks) { return words(p, ticks, K.join); } }, answered); }, answered);
      function answered(a, ticks) {
        if (a !== 'keep') { if (c.undo) c.undo(); say(c.none || 'Nothing was changed.'); return; }
        if (fresh() === 'gone') { t.gone(); return; }
        if (seal() !== mark) { redraw(); update(c, CHANGED); return; }
        finish(ticks);
      }
    }
    /* The names and counts of a question only after a press, while the page hides them from the class. */
    function quiet(safe, why, open, answered) {
      if (!t.hide || !t.hide()) { open(); return; }
      L().askList({ why: why, safe: safe, ids: [], read: function () {
        return { title: 'A question about names', text: 'The class may be watching, so the names are not shown yet.' + (safe === 'keep' ? ' Kept apart, every record stays with the student it was made for.' : ''),
          buttons: [['show', 'Show the names'], ['cancel', 'Cancel']].concat(safe === 'keep' ? [['keep', 'Keep apart']] : []) };
      } }, function (a) { if (a === 'show') open(); else answered(a, {}); });
    }

    /* ---- text whose child is another one now ---- */
    /* x = { name, on: the snap() it was begun on, what: 'a reading entry', text, label, run(name) -> done?, say? } */
    function park(x) {
      if (!t.strip) return;
      var box = el('div', '', 'nr-park'), whose = el('p'), text = el('p', x.text, 'nr-text'), row = el('div', '', 'nr-row'), pick = el('select'), go = el('button', x.label), show = el('button', 'Show it'), rem = el('button', 'Delete the text', 'secondary');
      box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Text that is not stored yet');
      go.type = show.type = rem.type = 'button'; pick.setAttribute('aria-label', 'Whose is it?');
      var from = x.on && x.on.roster ? x.name + ' of ' + x.on.roster : 'the ' + x.name + ' who was on the list then', hidden = !!t.hide && t.hide();
      var why = !x.name ? '' : ' ' + (t.names(t.get()).indexOf(x.name) !== -1 ? 'The class has changed: ' + x.name + ' is another student now.' : x.name + ' is not on the list any more.');
      whose.appendChild(el('b', 'Not stored: ' + x.what + (x.name ? ' for ' + from : '') + '.')); var reason = document.createTextNode(why); whose.appendChild(reason);
      function reveal() {
        whose.hidden = text.hidden = hidden; show.hidden = !hidden; pick.hidden = go.hidden = hidden || !x.run;
        if (hidden) { box.insertBefore(cover, whose); } else if (cover.parentNode) cover.remove();
      }
      var cover = el('p', 'Something half-written is not stored yet: the class was changed.');
      function close() { box.remove(); parked = parked.filter(function (y) { return y !== me; }); }
      var listed = '', me = { fill: function (another) {      // another = another section is open now: nobody chosen for the one before stays chosen
        var now = JSON.stringify(t.names(t.get()));
        if (now === listed && !another) return;
        listed = now;
        if (another) reason.data = ' Another class is open now.';
        var on = L().labels(uniq(t.names(t.get())).map(function (n) { return { id: n, name: n }; }));
        pick.textContent = ''; pick.appendChild(el('option', 'Whose is it? Choose a student\u2026')).value = '';
        on.forEach(function (s) { pick.appendChild(el('option', s.label)).value = s.id; });
        go.disabled = true;
      } };
      pick.addEventListener('change', function () { go.disabled = !pick.value; });
      show.addEventListener('click', function () { hidden = false; reveal(); (x.run ? pick : rem).focus(); });
      go.addEventListener('click', function () { if (pick.value && x.run(pick.value)) close(); });
      rem.addEventListener('click', function () { close(); say('The text was deleted.'); });
      [pick, go, show, rem].forEach(function (n) { row.appendChild(n); }); [whose, text, row].forEach(function (n) { box.appendChild(n); });
      me.fill(); reveal(); parked.push(me); t.strip.appendChild(box);
      later(function () { say((said.textContent + ' Something half-written was not stored, because the class has changed. It is still on the screen.').trim()); });
    }
    function later(f) { setTimeout(f, 0); }

    /* ---- instead of confirm() and prompt() (AI-509): this tab hears the others while it asks, and looks at the store again after it ---- */
    function put(open, q, then) {
      var turn = turns, on = t.get().name;
      open(q, function (v) {
        var r = fresh();
        if (r === 'gone') t.gone(); else if (r === 'names' || stale) redraw(); else if (r) soon();
        then(v, turns !== turn, t.get().name === on ? '' : '\u201c' + on + '\u201d was renamed or deleted in another tab, so nothing was done just now. This is \u201c' + t.get().name + '\u201d.');
      });
    }
    function ask(q, then) { put(L().sure, q, then); }
    function text(q, then) { put(L().askText, q, then); }
    function sure(read, then, o, why) {
      var q = read(), mark = JSON.stringify(q);
      if (!q) { if (o && o.none) o.none(); return; }
      ask(Object.assign({}, q, { why: why }), function (yes, turned, away) {
        if (!yes) { if (o && o.no) o.no(); return; }
        if (away) { say(away); return; }
        var now = read();
        if (!turned && JSON.stringify(now) === mark) { then(); return; }
        if (now || o && o.none) sure(read, then, o, CHANGED); else say(ELSEWHERE);
      });
    }

    /* ---- one name that is kept ---- */
    function one(name, ask) {
      if (fresh() === 'gone') { t.gone(); return; }
      var s = t.get(), say1 = K.held(s, name), mark = JSON.stringify(s);
      if (!say1 || !off(name)) { drawn = ''; draw(); say(name + ' is not in this list any more.'); return; }
      ask(s, say1, function (why) {
        if (fresh() === 'gone') { t.gone(); return null; }
        if (JSON.stringify(t.get()) === mark) return clone(t.get());
        redraw(); why(); return null;
      });
    }
    function refocus() { if (!kept.hidden) sum.focus(); }
    function askSame(name, why) {
      one(name, function (s, h, go) {
        var on = uniq(t.names(s)).map(function (x) { return { id: x, name: x }; }), a = L();
        if (!on.length) { say('There is nobody on the roster yet.'); return; }
        quiet('cancel', why, function () { a.askSame({ name: name, held: { say: h }, why: why, people: a.pick({ id: '', name: name.replace(/ \(earlier( \d+)?\)$/, '') }, a.labels(on)), read: function (to) {
          var has = K.held(s, to);
          return { text: name + '’s ' + h + ' will be under ' + to + '. ' + (has ? to + ' has ' + has + ' already: they are put together, and cannot be told apart afterwards. ' + K.join + ' ' : '') + name + ' is then off this list.',
            lines: [], tick: '', button: 'Move ' + h + ' to ' + to };
        } }, moved); }, function () {});
        function moved(r) {
          if (!r) return;
          var copy = go(function () { askSame(name, CHANGED); });
          if (!copy) return;
          shift(t.kind, copy, [[name, r.to]]); moveIds(copy, name, r.to);
          if (store(copy, [[name, r.to]], 'Moved ' + h + ' to ' + r.to + '.')) refocus();
        }
      });
    }
    function askRemove(name, why) {
      one(name, function (s, h, go) {
        quiet('cancel', why, function () { L().askRemove({ name: name, held: { say: h }, why: why }, function (yes) {
          if (!yes) return;
          var copy = go(function () { askRemove(name, CHANGED); });
          if (!copy) return;
          K.drop(copy, name); moveIds(copy, name, '');
          if (store(copy, [[name, '']], 'Removed ' + name + ' and ' + h + '.')) refocus();
        }); }, function () {});
      });
    }

    return {
      load: function (roster) { update({ to: roster, next: function () { return uniq((t.tidy || uniq)(root.Roster.getRoster(roster) || [])); } }); },
      /* undo() empties the box again when the question is cancelled; on = snap() of when the typing began */
      typed: function (next, undo, on) { update({ typed: true, on: on, to: t.get().rosterName, next: function () { return next; }, undo: undo }); },
      /* a section has been opened. One that follows a roster and has no ids yet learns them here; stored with the next press */
      opened: function () {
        seen = t.raw(); drawn = ''; stale = false; say('');
        var s = t.get(), on = Object.create(null), names = t.names(s), h = held(), kept = Object.create(null);
        if (s.rosterName && !Object.keys(s.idNames).length) {
          t.names(s).forEach(function (x) { on[x] = true; });
          rosters().forEach(function (r) { if (r.name === s.rosterName) r.students.forEach(function (x) { if (x.id && on[x.name]) s.idNames[x.id] = x.name; }); });
        }
        /* a list that waits for its answer, and a kept name that somebody put on the list without one: asked when the page is drawn */
        arr(s.offRoster).forEach(function (x) { if (typeof x === 'string' && own(h, x)) kept[key(x)] = true; });
        var without = names.filter(function (x) { return !kept[key(x)]; });
        if (without.length < names.length) t.setNames(s, without);
        draw(); parked.forEach(function (x) { x.fill(true); });
        later(function () {
          if (t.get() !== s) return;
          if (without.length < names.length) update({ typed: true, to: s.rosterName, next: function () { return names; }, undo: function () { t.redraw(); }, none: 'Not on the list now: ' + some(names.filter(function (x) { return kept[key(x)]; }), 5) + '. The records stay, under \u201cNot on the roster\u201d.' });
          else if (s.typing && t.resume) t.resume();
        });
      },
      hidden: function () { return !!t.hide && !!t.hide(); },
      snap: snapNow, same: sameNow, park: park, ask: ask, text: text, sure: sure,
      /* for something that is no press on this page (a scanned code): false when the section is not there any more */
      sync: function () { var r = fresh(); if (r === 'gone') { t.gone(); return false; } if (r) redraw(); return true; },
      wrote: wrote, draw: draw, off: off, say: say, gone: t.gone,
      /* with no list at all there is nobody to tell from the others */
      tag: function (name) { return off(name) && t.names(t.get()).length ? ' <span class="nr-off">(not on the roster)</span>' : ''; }
    };
  }
  root.NameRecords.keeper = keeper;
  root.NameRecords.sectionNamed = sectionNamed;
})(typeof window !== 'undefined' ? window : globalThis);
