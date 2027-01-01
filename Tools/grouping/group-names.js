/* group-names.js: window.GroupNames, whose memory, ratings and keep-apart pairs are whose in 002 Group & Team Generator, 022 Lab Group & Role
 * Randomizer and 027 Novel Study Circles (AI-507). Load leave-ask.js, name-records.js, roster.js and grouping.js first.
 *
 * WHY A FILE OF ITS OWN. The rule of who may be who is NameRecords.plan() and settle(), used as they are; the dialog is LeaveAsk.askList().
 * What differs is what a list change may cost: here most of what is remembered only balances groups, and groups are made in the first
 * minute of a lesson. So, unlike 001 and 008:
 *   - A NEW LIST IS THERE AT ONCE, and whoever may be another child STARTS EMPTY. What was remembered stays with the name it was made for
 *     ('Tom Ek (earlier)' when that name is taken), and nothing that is off the list counts in making groups. The question comes after it
 *     and stops nobody: 'Not now' leaves a line on the page (section.nameAsk) that opens it again, also after a reload.
 *   - IT ASKS ONLY ABOUT WHAT MATTERS (worth() below): strong = a keep-apart or keep-together pair, a rating, a discussion mark: always.
 *     light = 30 pairings (some ten groupings in fours) or 10 roles, a place in a circle, a project team or a group that is kept: only
 *     when something says it may be the same child: the id of the roster, the same name, or a first or last name in common. From four names on that
 *     come back or have new ids at once (a class made again), a third of that is enough. Less than that starts empty without a word.
 *   - THE FIRST IDS of a class that was a list of names (the Name Picker) prove nothing (AI-506), so it asks once, about everybody. Until it
 *     is answered the class stays the list of names it was: the ids are not taken.
 *   - A class that was loaded before and is loaded again over another one is the same class: rosterRolls says who was on it, by id.
 *   - A QUESTION THAT IS NOT ANSWERED ENDS ONLY WITH AN ANSWER, or when nothing is left of what it is about. While one of the two is not on
 *     the list, or another class is loaded, it rests in laterAsk; it is the waiting line again when both can be meant again.
 *   - WHAT THE TEACHER TICKED IN 006 (LeaveAsk.hub, AI-513) is not asked again: NameRecords.plan() carries it. Not for the first ids of a class.
 *   - What is typed is the teacher's own text: a rating stands in the line it is typed in. A loaded list has no ratings, so the page
 *     carries them over, and keeps those of who is off the list in awayRatings.
 *
 * STORED in the class's own record, each only while there is something in it: nameAsk [{ from, to, kind, how, id, in }]: from = the name it is
 * kept under, to = who may be the same student, id and in = the roster id and the class of `to`, where known; laterAsk, the same, for the ones that
 * cannot be asked now (no: [class], where the answer was another student; '' = a typed list); settledNames (the list
 * before the typing that is going on), rosterRolls { roster: [name] }, awayRatings { name: 1-5 }. idNames { id: name } is what says whose
 * id a name has here; the ids of the roster are looked at when a list is loaded, never when groups are made.
 *
 * THE PURE HALF
 *   change(kind, section, q) -> { section: the new one, asks, first, carry, kept, light }
 *       q = { typed: true, parse } or { to: roster, next: [name], rosters: [{ name, students: [{ id, name }] }], parse }
 *   answer(kind, section, ticks, q) -> { section, moved, apart }      ticks { index: true } of section.nameAsk
 *   same(kind, section, from, to)   -> the section with everything of `from` under `to`: 'Same student as...'
 *   asks(kind, section, parse) -> section.nameAsk with what each holds;  words(list, ticks, q) -> LeaveAsk.askList's
 *   idsOf(section, names) -> { name: id | null } for Grouping.history.identify();  held(kind, section, name) -> words or ''
 * THE PAGE HALF: mount() at the end. */
(function (root) {
  'use strict';
  var L = function () { return root.LeaveAsk; }, R = function () { return root.NameRecords; }, H = function () { return root.Grouping.history; };
  var PAIRINGS = 30, ROLES = 10, MANY = 4;
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function arr(a) { return Array.isArray(a) ? a : []; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function key(n) { return L().wordsKey(n); }
  function uniq(a) { var s = Object.create(null); return a.filter(function (x) { if (s[x]) return false; s[x] = true; return true; }); }
  function n(x, one, many) { return x + ' ' + (x === 1 ? one : many); }
  function listOf(p) { return p.length < 2 ? p.join('') : p.slice(0, -1).join(', ') + ' and ' + p[p.length - 1]; }
  function some(list, max) { return list.length > max ? list.slice(0, max).join(', ') + ' and ' + (list.length - max) + ' more' : listOf(list); }
  function put(o, k, v) { Object.defineProperty(o, k, { value: v, writable: true, enumerable: true, configurable: true }); }

  /* ---- the memory of the engine: { keys, names, pairs, roles } ---- */
  function memory(s) {
    if (isObj(s.groupHistory) && Array.isArray(s.groupHistory.keys)) return H().normalize(s.groupHistory);
    if (isObj(s.pairHistory) && Object.keys(s.pairHistory).length) return H().fromLegacy({ pairHistory: s.pairHistory, pairGen: s.pairGen, idNames: s.idNames });
    return H().empty();
  }
  function pairingsOf(h) {
    var c = h.keys.map(function () { return 0; });
    Object.keys(h.pairs).forEach(function (p) { p.split('.').forEach(function (i) { c[+i] += h.pairs[p][1]; }); });
    return c;
  }
  /* All moves at once. A key 'i:<id>' stays only while that id has the member's name in idNames: else identify() would hand the memory to
     whoever has the id now. */
  function moveMemory(h, moves, ids) {
    var H1 = H(), to = Object.create(null), going = [];
    moves.forEach(function (m) { to[m[0]] = m[1]; });
    function free(name) { var k = 'n:' + name, c = 1; while (h.keys.indexOf(k) !== -1) { c++; k = 'n:' + name + '#' + c; } return k; }
    h.keys.forEach(function (k, i) { if (to[h.names[i]] !== undefined && to[h.names[i]] !== h.names[i]) going.push([k, to[h.names[i]]]); });
    going.forEach(function (g) { h.names[h.keys.indexOf(g[0])] = '\u0000'; });
    going.forEach(function (g) {
      var i = h.keys.indexOf(g[0]), j = h.names.indexOf(g[1]);
      if (j === -1) { h.names[i] = g[1]; return; }
      var both = arr(h.roles[i]).concat(arr(h.roles[j])), k = h.keys[j];      // what was before comes first
      h = H1.rekey(h, g[0], k);
      if (both.length) h.roles[h.keys.indexOf(k)] = both;
    });
    h.keys.slice().forEach(function (k) {
      var i = h.keys.indexOf(k), name = h.names[i], id = k.indexOf('i:') === 0 ? k.slice(2) : null;
      if (id !== null) { if (own(ids, id) && ids[id] !== name) { h = H1.rekey(h, k, free(name)); } return; }
      if (k !== 'n:' + name && h.names.indexOf(name) === i && h.keys.indexOf('n:' + name) === -1) h = H1.rekey(h, k, 'n:' + name);
    });
    return h;
  }

  /* ---- what each tool keeps of a child, by name ---- */
  function bag(s, f) { return arr(s[f]).filter(function (p) { return Array.isArray(p) && typeof p[0] === 'string' && typeof p[1] === 'string'; }); }
  function partners(s, f, name) { return bag(s, f).filter(function (p) { return p[0] === name || p[1] === name; }).map(function (p) { return p[0] === name ? p[1] : p[0]; }); }
  function pairWords(l, one, many) { return l.length > 2 ? n(l.length, one + ' pair', one + ' pairs') : many + ' ' + listOf(l); }
  function rename(list, from, to) { list.forEach(function (x, i) { if (x === from) list[i] = to; }); }
  function movePairs(s, f, from, to) { bag(s, f).forEach(function (p) { rename(p, from, to); }); }
  function tidyPairs(s, f) {
    if (!Array.isArray(s[f])) return;
    var had = Object.create(null);
    s[f] = s[f].filter(function (p) {
      if (!Array.isArray(p)) return true;
      var k = JSON.stringify(p.slice().sort());
      if (p[0] === p[1] || had[k]) return false;
      return (had[k] = true);
    });
  }
  function moveMark(s, f, from, to) {
    var l = arr(s[f]), i = l.indexOf(from);
    if (i !== -1) { if (l.indexOf(to) === -1) l[i] = to; else l.splice(i, 1); }
  }
  function sum(o) { return isObj(o) ? Object.keys(o).reduce(function (t, k) { return t + (+o[k] || 0); }, 0) : 0; }
  function roleList(s, name) { return isObj(s.history) && own(s.history, name) ? arr(s.history[name]).length : 0; }
  function groupOf(groups, name, of) { for (var i = 0; i < groups.length; i++) if (of(groups[i]).indexOf(name) !== -1) return i; return -1; }
  function labMembers(g) { return arr(g && g.members).map(function (m) { return m && m.name; }); }
  function circle(g) { return arr(g && g.members); }

  /* worth(s, name, h) -> { strong: [words], light: [words], more: [words], part }; more = kept, but never a reason to ask; part = a third of
     what is light: reason enough when it is about many at once */
  var KINDS = {
    '002': {
      list: 'names', absent: 'absentNames',
      names: function (s, h) {
        var c = pairingsOf(h);
        return [].concat.apply([], bag(s, 'keepApart').concat(bag(s, 'keepTogether'))).concat(Object.keys(isObj(s.awayRatings) ? s.awayRatings : {}), arr(s.absentNames),
          Object.keys(isObj(s.roleHistory) ? s.roleHistory : {}), h.names.filter(function (x, i) { return c[i]; }), [].concat.apply([], arr(isObj(s.projectTeams) && s.projectTeams.teams).map(circle)));
      },
      worth: function (s, name, h) {
        var o = { strong: [], light: [], more: [] }, a = partners(s, 'keepApart', name), t = partners(s, 'keepTogether', name), c = 0, w = pairingsOf(h);
        if (a.length) o.strong.push(pairWords(a, 'keep-apart', 'kept apart from'));
        if (t.length) o.strong.push(pairWords(t, 'keep-together', 'kept together with'));
        if (isObj(s.awayRatings) && own(s.awayRatings, name)) o.strong.push('a rating of ' + s.awayRatings[name]);
        h.names.forEach(function (x, i) { if (x === name) c += w[i]; });
        if (c) o[c >= PAIRINGS ? 'light' : 'more'].push(n(c, 'pairing', 'pairings'));
        var r = isObj(s.roleHistory) && own(s.roleHistory, name) && isObj(s.roleHistory[name]) ? sum(s.roleHistory[name].counts) : 0;
        if (r) o[r >= ROLES ? 'light' : 'more'].push(n(r, 'turn at the roles', 'turns at the roles'));
        o.part = c * 3 >= PAIRINGS || r * 3 >= ROLES;
        var teams = arr(isObj(s.projectTeams) && s.projectTeams.teams), at = groupOf(teams, name, circle);
        if (at !== -1) o.light.push('a place in ' + (teams[at].name || 'Team ' + (at + 1)));
        if (arr(s.absentNames).indexOf(name) !== -1) o.more.push('an absent mark');
        return o;
      },
      move: function (s, from, to) {
        movePairs(s, 'keepApart', from, to); movePairs(s, 'keepTogether', from, to); moveMark(s, 'absentNames', from, to);
        if (isObj(s.roleHistory) && own(s.roleHistory, from)) s.roleHistory = root.GtgMemory.renameRoles(s.roleHistory, from, to);
        if (isObj(s.projectTeams) && Array.isArray(s.projectTeams.teams)) {
          var there = s.projectTeams.teams.some(function (t) { return circle(t).indexOf(to) !== -1; });
          s.projectTeams.teams.forEach(function (t) { if (there) t.members = circle(t).filter(function (x) { return x !== from; }); else rename(circle(t), from, to); });
        }
        var w = s.awayRatings;
        if (isObj(w) && own(w, from)) { if (!own(w, to)) put(w, to, w[from]); delete w[from]; }
      }
    },
    '022': {
      list: 'students', absent: 'absent',
      names: function (s) {
        return [].concat.apply([], bag(s, 'keepApart').concat(arr(s.lastGroups).map(labMembers))).concat(arr(s.absent), arr(s.lastExcludedForSafety), Object.keys(isObj(s.history) ? s.history : {}));
      },
      worth: function (s, name) {
        var o = { strong: [], light: [], more: [] }, a = partners(s, 'keepApart', name), r = roleList(s, name), at = groupOf(arr(s.lastGroups), name, labMembers);
        if (a.length) o.strong.push(pairWords(a, 'keep-apart', 'kept apart from'));
        if (r) o[r >= ROLES ? 'light' : 'more'].push(n(r, 'role', 'roles'));
        o.part = r * 3 >= ROLES;
        if (at !== -1) o[s.lastGroups[at].locked || s.day >= 2 ? 'light' : 'more'].push('a place in Group ' + (at + 1));
        if (arr(s.absent).indexOf(name) !== -1) o.more.push('an absent mark');
        if (!r && at === -1 && arr(s.lastExcludedForSafety).indexOf(name) !== -1) o.more.push('a note from the last shuffle');
        return o;
      },
      move: function (s, from, to) {
        movePairs(s, 'keepApart', from, to); moveMark(s, 'absent', from, to); moveMark(s, 'lastExcludedForSafety', from, to);
        if (groupOf(arr(s.lastGroups), to, labMembers) === -1) arr(s.lastGroups).forEach(function (g) { arr(g && g.members).forEach(function (m) { if (m && m.name === from) m.name = to; }); });
      }
    },
    '027': {
      list: 'students', absent: '',
      names: function (s) {
        return [].concat.apply([], arr(s.groups).map(circle)).concat(Object.keys(isObj(s.history) ? s.history : {}), [].concat.apply([], arr(s.meetings).map(function (m) {
          return root.NscAssess.studentsOf(m).concat(root.NscAssess.rowsOf(m).map(function (r) { return r.name; }));
        })));
      },
      worth: function (s, name) {
        var o = { strong: [], light: [], more: [] }, marks = 0, met = 0, r = roleList(s, name), at = groupOf(arr(s.groups), name, circle);
        arr(s.meetings).forEach(function (m) {
          if (root.NscAssess.rowsOf(m).some(function (x) { return x.name === name; })) marks++;
          if (root.NscAssess.studentsOf(m).indexOf(name) !== -1) met++;
        });
        if (marks) o.strong.push('discussion marks from ' + (!r && met > marks ? marks + ' of ' : '') + n(!r && met > marks ? met : marks, 'meeting', 'meetings'));
        if (at !== -1) o.light.push('a place in ' + (s.groups[at].label || 'Group ' + (at + 1)));
        if (r) o[r >= ROLES ? 'light' : 'more'].push(n(r, 'role', 'roles')); else if (met && !marks) o.more.push(n(met, 'meeting', 'meetings'));
        o.part = r * 3 >= ROLES;
        return o;
      },
      move: function (s, from, to) {
        /* whoever was put into a circle by hand meanwhile stays there, and has one place */
        var placed = groupOf(arr(s.groups), to, circle) !== -1;
        arr(s.groups).forEach(function (g) { if (placed) g.members = circle(g).filter(function (x) { return x !== from; }); else rename(circle(g), from, to); });
        arr(s.meetings).forEach(function (m) {
          if (root.NscAssess.studentsOf(m).indexOf(to) === -1) arr(m && m.groups).forEach(function (g) { arr(g && g.assignment).forEach(function (a) { if (a && a.name === from) a.name = to; }); });
          root.NscAssess.rename(m, from, to);
        });
      }
    }
  };
  function worth(kind, s, name, h) { var o = KINDS[kind].worth(s, name, h || memory(s)); o.say = listOf(o.strong.concat(o.light, o.more)); return o; }
  function heldAll(kind, s) {
    var h = memory(s), out = {};
    uniq(KINDS[kind].names(s, h).filter(function (x) { return typeof x === 'string' && x; })).forEach(function (x) { var w = worth(kind, s, x, h).say; if (w) put(out, x, w); });
    return out;
  }
  function held(kind, s, name) { return worth(kind, s, name).say; }

  function idsNow(s) {
    var out = {}, h = isObj(s.groupHistory) ? memory(s) : null;
    Object.keys(isObj(s.idNames) ? s.idNames : {}).forEach(function (i) { if (typeof s.idNames[i] === 'string') out[i] = s.idNames[i]; });
    if (h) h.keys.forEach(function (k, i) { var id = k.slice(2); if (k.indexOf('i:') === 0 && id.indexOf('#') === -1 && !own(out, id)) out[id] = h.names[i]; });
    return out;
  }
  /* the id a name has HERE. Of several, the one the memory knows him by */
  function idsOf(s, names) {
    var ids = idsNow(s), h = isObj(s.groupHistory) ? memory(s) : { keys: [] }, by = Object.create(null), out = {};
    Object.keys(ids).forEach(function (i) { if (by[ids[i]] === undefined || h.keys.indexOf('i:' + by[ids[i]]) === -1) by[ids[i]] = i; });
    names.forEach(function (x) { put(out, x, by[x] === undefined ? null : by[x]); });
    return out;
  }

  function shift(kind, s, moves, ids) {
    var K = KINDS[kind], h = memory(s), was = JSON.stringify(h), i;
    for (i = 0; i < moves.length; i++) K.move(s, moves[i][0], '\u0000' + i);
    for (i = 0; i < moves.length; i++) K.move(s, '\u0000' + i, moves[i][1]);
    for (i = 0; i < moves.length; i++) K.move(s, '\u0000' + i, moves[i][0]);      // one group or meeting that has both keeps both names
    tidyPairs(s, 'keepApart'); if (kind === '002') tidyPairs(s, 'keepTogether');
    s.idNames = ids;
    h = moveMemory(h, moves, ids);
    if (JSON.stringify(h) === was) return;
    s.groupHistory = h;
    if (kind === '002') { var old = H().toLegacyPairs(h); s.pairHistory = old.pairHistory; s.pairGen = old.pairGen; }
    else s.history = H().toLegacyRoles(h);
  }
  function waiting(s) { return arr(s.nameAsk).concat(arr(s.laterAsk)); }
  /* the same question: about one entry of the roster, or one name in one class ('' = a typed list) */
  function sameAsk(a, b) { return a.from === b.from && a.to === b.to && (a.id && b.id ? a.id === b.id : (a['in'] || '') === (b['in'] || '')); }
  /* Which questions can be asked now, one for each name; the others rest. One about nothing any more goes. */
  function sortAsks(kind, s, names) {
    var on = Object.create(null), of = Object.create(null), now = [], later = [], had = [], all = waiting(s);
    if (!all.length) { delete s.nameAsk; delete s.laterAsk; return; }
    var h = heldAll(kind, s);
    names.forEach(function (x) { on[x] = true; });
    all.forEach(function (x) {
      if (!own(h, x.from) || (x.kind !== 'first' && x.from === x.to) || had.some(function (y) { return sameAsk(x, y); })) return;
      had.push(x);
      var other = s.rosterName ? (x['in'] || '') !== s.rosterName : arr(x.no).indexOf('') !== -1;      // the one of this name in another class is not meant; a typed list may be any class
      if (on[x.to] && !other && !of[x.from] && (x.kind === 'first' ? x.from === x.to : !on[x.from])) { of[x.from] = true; now.push(x); } else later.push(x);
    });
    if (now.length) s.nameAsk = now; else delete s.nameAsk;
    if (later.length) s.laterAsk = later; else delete s.laterAsk;
  }
  function sweep(kind, s, names) {
    var on = Object.create(null), f = KINDS[kind].absent;
    names.forEach(function (x) { on[x] = true; });
    sortAsks(kind, s, names);
    /* an absent mark is for a day: that of a child who is off the list goes, unless a question waits */
    if (f && Array.isArray(s[f])) s[f] = s[f].filter(function (x) { return on[x] || arr(s.nameAsk).some(function (a) { return a.from === x; }); });
    ['awayRatings', 'rosterRolls'].forEach(function (k) { if (isObj(s[k]) && !Object.keys(s[k]).length) delete s[k]; });
  }
  /* 002: the ratings of the lines of the list, taken out of them: of everybody, or of the names given */
  function takeRatings(s, parse, only) {
    s.names = String(s.names || '').split('\n').map(function (line) {
      var p = parse(line)[0];
      if (!p || p.skill === null || p.skill === undefined || (only && only.indexOf(p.name) === -1)) return line;
      if (!isObj(s.awayRatings)) s.awayRatings = {};
      put(s.awayRatings, p.name, p.skill);
      return p.name;
    }).join('\n');
  }
  /* ... and put back */
  function writeRatings(s, parse) {
    var w = s.awayRatings;
    if (!isObj(w)) return;
    var done = Object.create(null);
    s.names = String(s.names).split('\n').map(function (line) {
      var p = parse(line)[0];
      if (!p || !own(w, p.name) || done[p.name]) return line;
      done[p.name] = true;
      return p.skill === null || p.skill === undefined ? p.name + ', ' + w[p.name] : line;
    }).join('\n');
    Object.keys(done).forEach(function (x) { delete w[x]; });
    if (!Object.keys(w).length) delete s.awayRatings;
  }
  function namesOf(kind, s, parse) { return uniq(parse(String(s[KINDS[kind].list] || '')).map(function (x) { return typeof x === 'string' ? x : x.name; })); }
  function near(a, b) { var w = key(a).split(' '); return key(b).split(' ').some(function (x) { return x.length > 1 && w.indexOf(x) !== -1; }); }

  function change(kind, section, q) {
    var K = KINDS[kind], s = clone(section), now = namesOf(kind, s, q.parse), typed = !!q.typed, was, next, to = typed ? s.rosterName || '' : q.to, from = s.rosterName || '';
    if (typed) { next = now; was = own(s, 'settledNames') ? uniq(q.parse(String(s.settledNames)).map(function (x) { return typeof x === 'string' ? x : x.name; })) : now; }
    else {
      next = uniq(q.next); was = now;
      if (kind === '002') takeRatings(s, q.parse);
    }
    var ids = idsNow(s), all = heldAll(kind, s), rosters = typed ? [] : q.rosters, turned = !typed && from !== to, other = turned && from !== '', rows = {};
    rosters.forEach(function (r) { if (r.name === to) r.students.forEach(function (x) { if (x.id) rows[x.id] = x.name; }); });
    /* loaded again after another class: whoever was on it with this id then */
    var roll = turned && isObj(s.rosterRolls) && Array.isArray(s.rosterRolls[to]) ? s.rosterRolls[to] : null;
    if (roll) {
      was = roll.filter(function (x) { return Object.keys(rows).some(function (i) { return ids[i] === x; }); });
      from = to;
    }
    /* the first ids of a class that was a list of names */
    var home = Object.create(null), there = rosters.some(function (r) { return r.name === from; });
    rosters.forEach(function (r) { r.students.forEach(function (x) { if (x.id) (home[x.id] = home[x.id] || {})[r.name] = true; }); });
    var known = Object.create(null);
    Object.keys(ids).forEach(function (i) { if (from && (!there || !home[i] || home[i][from])) known[ids[i]] = true; });
    var first = !typed && !turned && !!to && !(isObj(s.rosterRolls) && own(s.rosterRolls, to)) && was.filter(function (x) { return known[x]; }).length * 2 < was.length && Object.keys(rows).length > 0;

    var p = R().plan({ typed: typed, was: was, next: next, from: from, to: to, ids: ids, held: all, rosters: rosters, proved: first ? null : q.proved || L().hub.now() }), r = R().settle(p, {});
    var away = Object.create(null), h = memory(s), back = 0, asks = [];
    var waits = waiting(s);
    r.moves.forEach(function (m) { away[m[0]] = m[1]; });
    p.pairs.forEach(function (x) { if (x.kind === 'again') back++; });
    p.pairs.forEach(function (x) {
      var w = worth(kind, s, x.from, h), linked = x.kind !== 'new' || near(x.from, x.to);
      if (x.kind === 'new' && other) return;      // another class: that one goes and one comes says nothing
      if (!(w.strong.length || (linked && w.light.length) || (x.kind === 'again' && back >= MANY && w.part))) return;
      asks.push({ from: away[x.from] || x.from, to: x.to, kind: x.kind, how: x.kind !== 'again' ? '' : x.back ? 'back' : typed ? 'list' : turned ? 'class' : 'entry' });
    });
    /* the questions that wait: under the names of now */
    var before = [], byName = Object.create(null), target = Object.create(null);
    next.forEach(function (x) { (byName[key(x)] = byName[key(x)] || []).push(x); });
    /* one name gone and one new: the new one may be who the question was about */
    var gone = was.filter(function (x) { return !byName[key(x)]; }), came = next.filter(function (x) { return !was.some(function (y) { return key(y) === key(x); }); }), swap = !other && gone.length === 1 && came.length === 1;
    function here(x) { var l = byName[key(x)] || []; return l.indexOf(x) !== -1 || l.length !== 1 ? x : l[0]; }
    p.pairs.forEach(function (x) { target[x.to] = target[x.from] = true; });
    /* what belongs to the entry of the roster is known by its id, else by its class */
    var idOf = Object.create(null), at = typed && p.whole ? '' : to;
    if (!typed) next.forEach(function (x) { idOf[x] = ''; });
    Object.keys(rows).forEach(function (i) { idOf[here(rows[i])] = i; });
    function entry(x) { if (idOf[x.to] && x.kind !== 'first') x.id = idOf[x.to]; if (at) x['in'] = at; return x; }
    waits.forEach(function (x) {
      var y = Object.assign({}, x, { from: away[x.from] || x.from, to: here(x.to) });
      if (!typed && y['in'] && !rosters.some(function (o) { return o.name === y['in']; })) delete y['in'];
      if (swap && !y.id && y.kind !== 'first' && key(gone[0]) === key(y.to) && (y['in'] || '') === (typed && p.whole ? '' : to) || swap && typed && y.id && key(gone[0]) === key(y.to) && y['in'] === to) {
        before.push({ from: y.from, to: came[0], kind: 'new', how: '', 'in': y['in'], turn: true });
      }
      if (y.id && own(rows, y.id)) {
        y['in'] = to;
        /* yet another name stands in that row: it may be this one too */
        if (key(rows[y.id]) !== key(y.to)) { before.push({ from: y.from, to: here(rows[y.id]), kind: 'renamed', how: '', id: y.id, 'in': to, turn: true }); delete y.id; } else y.to = here(rows[y.id]);
      }
      if (y.kind === 'first' && y.from !== y.to) { y.kind = 'again'; y.how = 'back'; }
      /* it was a typed list, or another class and the name itself: the one of this class may be meant as well */
      if (!typed && y.to in idOf && (y['in'] || '') !== to && arr(y.no).indexOf(to) === -1 && (!y['in'] || y.kind === 'again')) {
        var also = entry(Object.assign({}, y));
        delete also.no; if (!idOf[y.to]) delete also.id;
        if (y['in']) { also.how = 'back'; also.turn = true; }
        before.push(also);
      }
      before.push(y);
    });
    shift(kind, s, r.moves, r.ids);
    delete s.settledNames;
    asks.forEach(entry);
    if (first || typed && !p.whole && before.some(function (x) { return x.kind === 'first'; })) {
      var has = heldAll(kind, s), firsts = next.filter(function (x) { return own(has, x) && !target[x] && (typed || was.indexOf(x) !== -1 || p.carry.some(function (m) { return m[1] === x; })); });
      first = first && firsts.length > 0;
      if (first) Object.keys(rows).forEach(function (i) { if (!own(ids, i)) delete s.idNames[i]; });
      asks = asks.concat(firsts.filter(function (x) { return !typed || before.some(function (b) { return b.kind === 'first' && b.from === x; }); }).map(function (x) { return entry({ from: x, to: x, kind: 'first', how: '' }); }));
    }
    if (!typed && !first) before = before.filter(function (x) { return x.kind !== 'first' || x['in'] !== to; });      // the roster has no ids any more
    var old = before.filter(function (x) { var t = x.turn; delete x.turn; return !t; });
    if (typed) { if (p.whole) s.rosterName = ''; }
    else {
      s[K.list] = q.next.join('\n'); s.rosterName = to;
      if (Object.keys(rows).length && !first) {
        if (!isObj(s.rosterRolls)) s.rosterRolls = {};
        put(s.rosterRolls, to, next.slice());
        Object.keys(s.rosterRolls).forEach(function (x) { if (!rosters.some(function (o) { return o.name === x; })) delete s.rosterRolls[x]; });
      }
    }
    if (kind === '002') writeRatings(s, q.parse);
    s.nameAsk = asks.concat(before); delete s.laterAsk;
    sweep(kind, s, next);
    return { section: s, asks: arr(s.nameAsk), fresh: arr(s.nameAsk).some(function (x) { return !old.some(function (b) { return sameAsk(b, x); }); }),
      carry: p.carry, moves: r.moves, kept: uniq(r.kept.concat(p.pairs.map(function (x) { return away[x.from] || x.from; }))).filter(function (x) { return next.indexOf(x) === -1; }) };
  }

  function carryIds(ids, moves) {
    var to = Object.create(null), out = {};
    moves.forEach(function (m) { to[m[0]] = m[1]; });
    Object.keys(ids).forEach(function (i) { out[i] = to[ids[i]] || ids[i]; });
    return out;
  }
  function answer(kind, section, ticks, q) {
    var s = clone(section), list = arr(s.nameAsk), moves = [], ids = idsNow(s), moved = [], apart = [], names = namesOf(kind, s, q.parse), taken = Object.create(null), first = false;
    Object.keys(heldAll(kind, s)).concat(names).forEach(function (x) { taken[x] = true; });
    list.forEach(function (x, i) {
      var yes = !!ticks && ticks[i] === true;
      if (x.kind === 'first') {
        first = true;
        if (yes) { moved.push(x); return; }
        var t = x.from + ' (earlier)', c = 2;
        while (taken[t]) t = x.from + ' (earlier ' + c++ + ')';
        taken[t] = true; moves.push([x.from, t]); apart.push(x);
      } else if (yes) { moves.push([x.from, x.to]); moved.push(x); } else apart.push(x);
    });
    if (kind === '002' && first) takeRatings(s, q.parse, apart.filter(function (x) { return x.kind === 'first'; }).map(function (x) { return x.from; }));
    ids = carryIds(ids, moves);
    if (first) arr(q.rosters).forEach(function (r) {
      if (r.name !== s.rosterName) return;
      r.students.forEach(function (x) { var hit = names.filter(function (y) { return key(y) === key(x.name); })[0]; if (x.id && hit) ids[x.id] = hit; });
      if (!isObj(s.rosterRolls)) s.rosterRolls = {};
      put(s.rosterRolls, r.name, names.slice());
    });
    shift(kind, s, moves, ids);
    var under = Object.create(null), one = Object.create(null);
    moves.forEach(function (m) { under[m[0]] = m[1]; });
    moved.forEach(function (x) { one[x.from] = x.to; });
    s.nameAsk = arr(s.laterAsk).filter(function (y) { return !own(one, y.from); })
      .concat(apart.filter(function (x) { return x.kind !== 'first' && x['in'] && x['in'] !== s.rosterName; }))      // a typed list: said of the one on it, not of the one in that class
      .map(function (y) { 
        var z = Object.assign({}, y, { from: under[y.from] || y.from, to: own(one, y.to) ? one[y.to] : y.to });
        if (apart.some(function (x) { return x.from === y.from && x.to === y.to; })) z.no = uniq(arr(z.no).concat(s.rosterName || ''));
        return z;
      }).filter(function (y) { return y.from !== y.to || y.kind === 'first'; });
    delete s.laterAsk;
    if (kind === '002') writeRatings(s, q.parse);
    sweep(kind, s, names);
    return { section: s, moves: moves, moved: moved, apart: apart };
  }
  function same(kind, section, from, to, q) {
    var s = clone(section), moves = [[from, to]];
    s.nameAsk = waiting(s).filter(function (x) { return x.from !== from; }).map(function (x) { return x.to === from ? Object.assign({}, x, { to: to }) : x; }); delete s.laterAsk;
    shift(kind, s, moves, carryIds(idsNow(s), moves));
    if (kind === '002') writeRatings(s, q.parse);
    sweep(kind, s, namesOf(kind, s, q.parse));
    return { section: s, moves: moves };
  }

  /* ---- the words ---- */
  /* two who were in one group, or at one meeting, are two students */
  function together(kind, s, a, b) {
    if (kind === '002') { var h = memory(s); return Object.keys(h.pairs).some(function (p) { var x = p.split('.').map(function (i) { return h.names[+i]; }); return (x[0] === a && x[1] === b) || (x[0] === b && x[1] === a); }); }
    if (kind === '022') return groupOf(arr(s.lastGroups), a, labMembers) !== -1 && groupOf(arr(s.lastGroups), b, labMembers) !== -1;
    return arr(s.meetings).some(function (m) { var l = root.NscAssess.studentsOf(m); return l.indexOf(a) !== -1 && l.indexOf(b) !== -1; });
  }
  function rated(kind, s, name, parse) { return kind === '002' && !!parse && parse(String(s.names || '')).some(function (x) { return x.name === name && x.skill; }); }
  function asks(kind, s, parse) {
    if (!arr(s.nameAsk).length) return [];
    var h = memory(s);
    return s.nameAsk.map(function (x) {
      var w = worth(kind, s, x.from, h).say, on = kind === '002' && x.kind === 'first' && parse ? parse(String(s.names || '')).filter(function (p) { return p.name === x.from && p.skill; })[0] : null;
      if (on) w = 'a rating of ' + on.skill + ', ' + w;
      return Object.assign({ say: w + (x.kind !== 'first' && /a rating of/.test(w) && rated(kind, s, x.to, parse) ? '; the rating on the list stays' : '') }, x);
    });
  }
  function line(x, q) {
    var spelt = x.to !== x.from && x.how && !L().sameWords(x.from.replace(/ \(earlier( \d+)?\)$/, ''), x.to) ? x.from + ' → ' + x.to : x.to;
    var t = x.kind === 'first' || x.kind === 'again' ? spelt + ({ back: ', on the list again', list: ', also on the new list', 'class': ', now the one of ' + (q.roster || 'the new list'), entry: ', a new entry on the roster' }[x.how] || '') : x.from + ' → ' + x.to;
    return t + ' (' + x.say + ')';
  }
  function words(list, ticks, q) {
    var one = list.length === 1 ? list[0] : null, on = list.filter(function (x, i) { return ticks && ticks[i] === true; }).length, firsts = list.filter(function (x) { return x.kind === 'first'; });
    var again = list.every(function (x) { return x.kind === 'again' || x.kind === 'first'; }), o = { head: '', lines: [], pairs: list.map(function (x) { return line(x, q); }) };
    o.title = again ? (one ? 'Is this the same ' + one.to + '?' : 'Are these the same students?') : 'Same student, new name?';
    if (firsts.length) {
      o.text = 'Until now ' + (q.roster || 'this class') + ' was only a list of names here. If somebody left and another student with the same name came, this page could not see it. So it asks this once.';
      o.buttons = [['cancel', 'Not now: leave it as it is'], ['show', firsts.length === list.length ? (one ? 'Yes, the same student' : 'All ' + list.length + ' are the same students') : 'Everybody whose name is the same is the same student']];
      if (on < list.length) o.buttons.push(['keep', one ? 'No, another student: keep apart' : on ? 'Only the ' + on + ' ticked ' + (on === 1 ? 'is the same student' : 'are the same students') : 'None of them is the same student: keep apart']);
      return o;
    }
    o.text = one ? 'Tick it only if this is the same student. If not, ' + one.to + ' starts empty, and this is kept for ' + (one.kind === 'again' ? 'the earlier ' + one.to : one.from) + '.'
      : 'Tick only the ones that are the same student. The others start empty, and what they had is kept under the old name.';
    var pairs = list.some(function (x, i) { return /\bkept |keep-/.test(x.say) && !(ticks && ticks[i]); });
    if (pairs) o.text += ' A pair counts only while both of its students are on the list.';
    o.buttons = [['keep', !on ? 'Not the same: keep apart' : one ? 'The same: ' + one.to + ' gets it' : 'The same for ' + (on === list.length ? 'all ' : '') + on + (on < list.length ? ', keep the others apart' : '')], ['cancel', 'Not now']];
    return o;
  }

  /* ---- the page half ----
   * mount(t): t = { kind, box: element for the lines below, input: the box of names, pick: the list of classes (LeaveAsk.pickClass), parse(text), get() the section on screen, raw() its stored text or null,
   *   put(section) -> did it go into the store? (nothing is drawn),  show(section, { moves, loaded, elsewhere }) it is the one on screen now: draw it. loaded: a step of the page's own Undo made before it would bring another child's memory back,
   *   mine(storage key),  gone() the section is not in the store any more }
   * -> load(roster), typing() before a typed list is saved, settle() -> the typed list is settled (also when a box is left, and before groups are made),
   *    opened(), wrote(ok) after every save, off(name), same(name), draw(), say(text),
 *    sure(read, then, none?) and text(q, then) instead of confirm() and prompt() (AI-509): read() -> LeaveAsk.sure's words with `about`, what
 *    the answer would touch, or null when there is nothing to ask. then() runs only while the section stored now says the same; else the
 *    question comes again, with why.  current() before the page stores something by itself: is the section on screen the stored one
 * sameButtonHtml(name, alone, cls) -> the markup of 'Same student as...' for one name; mount() listens for it anywhere on the page */
  function sameButtonHtml(name, alone, cls) {
    var b = el('button', (alone ? 'Same' : name + ': same') + ' student as\u2026', cls + ' gn-same');
    b.type = 'button'; b.setAttribute('data-gn-same', name); b.setAttribute('aria-label', name + ' is the same student as\u2026');
    return b.outerHTML;
  }
  var CSS = '.gn-box p { margin: .4rem 0 0; font-size: .85rem; overflow-wrap: anywhere; } .gn-box p:empty { display: none; }' +
    '.gn-box button { width: auto; max-width: 100%; margin: .4rem 0 0; white-space: normal; text-align: left; }' +
    '.gn-box .gn-wait { margin: .5rem 0 0; border: 2px solid var(--accent); border-radius: 8px; padding: .5rem .65rem; background: var(--card); color: var(--ink); }' +
    '.gn-box .gn-wait p { margin: 0; } .gn-box [hidden] { display: none !important; }' +
    '.gn-row { font-size: .85rem; margin: .3rem 0 0; overflow-wrap: anywhere; } #leaveAsk { margin: auto; } #leaveAsk label { color: var(--ink); }' +
    '.gn-off { display: block; font-size: .8rem; font-style: italic; color: var(--muted, var(--text-dim)); }' +
    '.gn-same { width: auto; margin: .2rem .4rem .1rem 0; padding: .25rem .55rem; font-size: .78rem; font-style: normal; white-space: normal; }' +
    '.gn-box button:focus-visible, .gn-same:focus-visible { outline: 3px solid var(--accent-2, currentColor); outline-offset: 2px; }';
  var PRESS = 'button, a, summary, [role="button"]';
  var ELSEWHERE = 'This class was changed in another tab, so nothing was done just now. Please look again.', REFUSED = 'Nothing was changed: this browser’s storage is full or blocked.',
    CHANGED = 'Something was changed in another tab meanwhile, so nothing was done yet. Please look again.';
  function el(tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }
  function rosters() {
    return root.Roster.listRosters().map(function (r) { return { name: r, students: root.Roster.getStudents(r).map(function (x) { return { id: x.id || null, name: x.name }; }) }; });
  }

  function mount(t) {
    if (!document.getElementById('groupNamesCss')) { var st = el('style', CSS); st.id = 'groupNamesCss'; document.head.appendChild(st); }
    var kind = t.kind, seen = t.raw(), back = null, open = false, opening = 0, quiet = false, unasked = false, pressed = false;
    var said = el('p'), undo = el('button', 'Undo', t.button || 'secondary small'), wait = el('div', '', 'gn-wait'), told = el('p'), look = el('button', '', t.button || 'secondary small');
    said.setAttribute('role', 'status'); undo.type = look.type = 'button'; undo.hidden = wait.hidden = true; undo.setAttribute('aria-label', 'Undo the answer about the names');
    t.box.classList.add('gn-box');
    wait.appendChild(told); wait.appendChild(look);
    [said, undo, wait].forEach(function (x) { t.box.appendChild(x); });
    look.addEventListener('click', function (e) { if (e.detail > 1) return; ask(''); });
    undo.addEventListener('click', function () {
      if (!back || t.raw() !== back.after) { back = null; draw(); return; }
      var s = JSON.parse(back.before);
      if (!t.put(s)) { say(REFUSED); return; }
      back = null; seen = t.raw(); redraw(s, { moves: [], loaded: true }); say('The answer was taken back.'); if (!wait.hidden) look.focus();
    });

    function say(text) { said.textContent = text; }
    function names() { return namesOf(kind, t.get(), t.parse); }
    function off(name) { var l = names(); return l.length > 0 && l.indexOf(name) === -1; }
    function draw() {
      undo.hidden = !back;
      if (waiting(t.get()).some(function (x) { return !held(kind, t.get(), x.from); })) sortAsks(kind, t.get(), names());      // a pair was removed by hand
      var l = asks(kind, t.get(), t.parse), firsts = l.filter(function (x) { return x.kind === 'first'; }).length;
      wait.hidden = !l.length;
      if (!l.length) return;
      var who = some(l.map(function (x) { return x.kind === 'first' || x.kind === 'again' ? x.to : x.from + ' → ' + x.to; }), 4);
      told.textContent = firsts ? 'The roster tells students apart now. Until you say who is the same student, this class stays a list of names: ' + who + '.'
        : (l.length === 1 ? 'A question about a name waits: ' : 'A question about ' + l.length + ' names waits: ') + who + '. Until it is answered, ' + (l.length === 1 ? l[0].to + ' starts' : 'they start') + ' empty' +
          (l.some(function (x) { return /\bkept |keep-/.test(x.say); }) ? ', and the earlier pairs do not count.' : '.');
      look.textContent = l.length === 1 ? 'Is this the same student?' : 'Are these the same students?';
    }
    function redraw(s, o) {
      var a = document.activeElement, id = a && a.id, from = null, to = null;
      try { from = a.selectionStart; to = a.selectionEnd; } catch (e) { /* not a text box */ }
      t.show(s, o); draw();
      var b = id && document.getElementById(id);
      if (!b || b === document.activeElement || document.activeElement !== document.body) return;
      b.focus();
      if (typeof from === 'number') try { b.setSelectionRange(from, to); } catch (e) { /* nor this one */ }
    }
    function wrote(ok) {
      if (ok === false) { say('Not stored: this browser’s storage is full or blocked.'); return; }
      seen = t.raw();
      if (back && seen !== back.after) back = null;
      if (t.get()) draw();
    }

    /* ---- what another tab has stored ----
       `seen` is the stored text that is on this screen: only what draws or stores the section sets it. (It was set when the page HEARD of a
       change too, and an answer given after that wrote this tab's old section over the new one.) */
    function fresh() { var now = t.raw(); return now === seen ? '' : now === null ? 'gone' : 'changed'; }
    function take() {
      if (t.raw() === null) { t.gone(); return false; }
      back = null; seen = t.raw(); redraw(JSON.parse(seen), { moves: [], elsewhere: true }); return true;
    }
    function typingNow() { var a = document.activeElement; return !!a && !a.closest('#leaveAsk') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !/^(checkbox|radio|button)$/.test(a.type); }
    var later = L().whenUp(function () { if (fresh() && !typingNow() && !open) take(); });
    root.addEventListener('storage', function (e) {
      if (e.key !== null && !t.mine(e.key)) return;
      if (fresh()) later();
    });
    document.addEventListener('focusout', function () { if (fresh()) setTimeout(later, 0); });
    ['click', 'input', 'change'].forEach(function (type) {
      root.addEventListener(type, function (e) {
        var at = e.target;
        if (!at || !at.closest || at.closest('#leaveAsk') || at.closest('a')) return;
        if (!fresh()) { if (type !== 'input' && at !== t.input) { quiet = type === 'click' && !!at.closest(PRESS); settle(); quiet = false; } return; }
        if (at === t.pick) return;      // another class: nothing of this one is touched, and LeaveAsk.pickClass() looks at the store
        if (t.raw() === null) { e.stopImmediatePropagation(); e.preventDefault(); t.gone(); return; }
        if (type === 'click' && typingNow() && at === document.activeElement) return;
        if (type === 'input' && /^(TEXTAREA|INPUT)$/.test(at.tagName) && at.id && !/^(checkbox|radio)$/.test(at.type)) {
          /* what is typed goes on, into what is stored now */
          var text = at.value; take(); if (document.getElementById(at.id) === at) at.value = text;
          return;
        }
        e.stopImmediatePropagation(); e.preventDefault(); take(); say(ELSEWHERE);
      }, true);
    });
    root.addEventListener('pointerdown', function (e) { pressed = !!(e.target && e.target.closest && e.target.closest(PRESS)); }, true);
    root.addEventListener('keydown', function () { pressed = false; }, true);

    /* ---- the question ---- */
    var soon = L().whenUp(function () { if (opening) ask(''); });
    function askSoon() { opening = 1; setTimeout(soon, 0); }
    /* Every answer looks at the store first, and what another tab stored meanwhile is on the screen before anything is done. */
    function sure(read, then, none, why) {
      var q = read(), on = t.get().name, mark = JSON.stringify(q);
      if (!q) { if (none) none(); return; }
      L().sure(Object.assign({}, q, { why: why }), function (yes) {
        if (fresh()) take();
        if (!yes) return;
        if (t.get().name !== on) { say('\u201c' + on + '\u201d was renamed or deleted in another tab, so nothing was done just now. This is \u201c' + t.get().name + '\u201d.'); return; }
        var now = read();
        if (JSON.stringify(now) === mark) { then(); return; }
        if (now || none) sure(read, then, none, CHANGED); else say(ELSEWHERE);
      });
    }
    function text(q, then) { L().askText(q, function (v) { if (fresh()) take(); then(v); }); }
    function ask(why) {
      opening = 0; unasked = false;
      var s = t.get(), list = asks(kind, s, t.parse), q = { roster: s.rosterName || '' }, mark = JSON.stringify([s.nameAsk, list, names()]), first = list.some(function (x) { return x.kind === 'first'; });
      if (!list.length || open || document.querySelector('dialog[open]')) return;
      open = true;
      L().askList({ why: why, safe: first ? 'cancel' : 'keep', ids: list.map(function (x, i) { return i; }), read: function (ticks) { return words(list, ticks, q); } }, function (a, ticks) {
        open = false;
        if (a === 'cancel') { if (!fresh() || take()) draw(); else return; if (!wait.hidden) { look.focus({ preventScroll: true }); wait.scrollIntoView({ block: 'nearest' }); } return; }
        if (fresh() && !take()) return;
        var now = t.get(), again = asks(kind, now, t.parse);
        if (JSON.stringify([now.nameAsk, again, names()]) !== mark) { if (again.length) ask(CHANGED); else say(ELSEWHERE); return; }
        if (a === 'show') list.forEach(function (x, i) { if (x.kind === 'first') ticks[i] = true; });
        var before = JSON.stringify(now), r = answer(kind, now, ticks, { parse: t.parse, rosters: rosters() }), text = [];
        if (!t.put(r.section)) { say(REFUSED); return; }
        seen = t.raw(); back = { before: before, after: seen };
        redraw(r.section, { moves: r.moves, loaded: true });
        var got = r.moved.filter(function (x) { return x.kind !== 'first'; });
        if (got.length) text.push(got.length === 1 ? 'The same student: ' + got[0].to + ' has it all.' : 'The same students: ' + some(got.map(function (x) { return x.to; }), 5) + '.');
        else if (r.moved.length) text.push(n(r.moved.length, 'student is', 'students are') + ' the same; everything stays.');
        if (r.apart.length) text.push('Kept apart: ' + some(r.apart.map(function (x) { return x.kind === 'renamed' || x.kind === 'new' ? x.from : 'the earlier ' + x.to; }), 5) + '.');
        say(text.join(' ')); undo.hidden = !back;
        /* the button that opened the question is gone with it: the Undo in its place, or the line that still waits */
        var on = document.activeElement;
        if (!on || on === document.body || !on.getClientRects().length) (!undo.hidden ? undo : !wait.hidden ? look : t.input).focus({ preventScroll: true });
      });
    }

    /* ---- a new list ---- */
    function update(q, lead) {
      var s = t.get(), before = JSON.stringify(s), r = change(kind, s, q), text = lead ? [lead] : [];
      if (!t.put(r.section)) {
        if (!q.typed) { say(REFUSED); return false; }
        wrote(false);      // the typed list goes on in this tab, as it always did
      }
      seen = t.raw(); back = null;
      if (q.typed && JSON.stringify(r.section) === before) return true;
      redraw(r.section, { moves: r.moves, loaded: !q.typed });
      var hub = r.carry.filter(function (m) { return m[2]; }), spelt = r.carry.filter(function (m) { return !m[2]; });
      if (hub.length) text.push(L().hub.told(hub));
      spelt.forEach(function (m, i) { if (i < 3) text.push(m[0] + ' is written ' + m[1] + ' now; what was remembered came along.'); });
      if (spelt.length > 3) text.push((spelt.length - 3) + ' more names are written another way; what was remembered came along.');
      var rest = r.kept.filter(function (x) { return !r.asks.some(function (a) { return a.from === x; }); });      // the line below says the others
      if (rest.length) text.push('Not on the list now, and kept: ' + some(rest, 5) + '.');
      say(text.join(' '));
      if (r.fresh && q.typed && (quiet || pressed)) unasked = true;      // groups may be on the projector now: only the line, until it is pressed or a list is loaded
      else if (r.fresh || !q.typed && unasked && r.asks.length) askSoon();
      return true;
    }
    function settle() {
      var s = t.get();
      if (!s || !own(s, 'settledNames')) return;
      if (typeof s.settledNames === 'string') { update({ typed: true, parse: t.parse }); return; }
      delete s.settledNames;
    }
    /* after the press that left the box: what is drawn again under a finger loses the tap */
    var left = L().whenUp(function () { if (document.activeElement !== t.input && !fresh()) settle(); });
    t.input.addEventListener('focusout', function () { setTimeout(left, 0); });
    t.input.addEventListener('focus', function () { pressed = false; });

    /* ---- one name that is off the list ---- */
    function sameAs(name, why) {
      var s = t.get(), a = L(), on = names().filter(function (x) { return !together(kind, s, name, x); }).map(function (x) { return { id: x, name: x }; }), say1 = held(kind, s, name), mark = JSON.stringify(s);
      if (!say1 || !off(name)) { draw(); return; }
      if (!on.length) { say('Everybody on the list has been in a group with ' + name + ' already, so nobody there is the same student.'); return; }
      a.askSame({ name: name, hint: 'Who has been in a group with ' + name + ' is another student, and is not offered.', held: { say: say1 }, why: why || '', people: a.pick({ id: '', name: name.replace(/ \(earlier( \d+)?\)$/, '') }, a.labels(on)), read: function (to) {
        var has = held(kind, s, to), w = /a rating of/.test(say1) && rated(kind, s, to, t.parse);
        return { text: 'Everything of ' + name + ' will be under ' + to + (has ? ', together with what ' + to + ' has already (' + has + ')' : '') + '.' + (w ? ' The rating of ' + to + ' on the list stays.' : ''), lines: [], tick: '', button: 'Move it to ' + to };
      } }, function (r) {
        if (!r) return;
        if (fresh() && !take()) return;
        if (JSON.stringify(t.get()) !== mark) { sameAs(name, 'Something was changed meanwhile, so nothing was done yet. Please look again.'); return; }
        var out = same(kind, t.get(), name, r.to, { parse: t.parse });
        if (!t.put(out.section)) { say(REFUSED); return; }
        seen = t.raw(); back = { before: mark, after: seen };
        redraw(out.section, { moves: out.moves, loaded: true }); say('Everything of ' + name + ' is under ' + r.to + ' now.'); undo.hidden = !back; undo.focus({ preventScroll: true });
      });
    }
    document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-gn-same]'); if (b && e.detail < 2) sameAs(b.getAttribute('data-gn-same')); });

    return {
      load: function (roster) {
        settle();
        var next = root.Roster.getRoster(roster) || [];
        if (!next.length) return false;
        return update({ to: roster, next: next.slice(), rosters: rosters(), parse: t.parse }, 'Loaded ' + n(next.length, 'student', 'students') + ' from ' + roster + '.');
      },
      typing: function () { var s = t.get(); if (!own(s, 'settledNames')) s.settledNames = String(s[KINDS[kind].list] || ''); },
      settle: settle, opened: function () { seen = t.raw(); back = null; unasked = false; say(''); draw(); }, wrote: wrote, draw: draw, off: off, same: sameAs, say: say, sure: sure, text: text, gone: t.gone,
      current: function () { return !fresh() || !open && !typingNow() && take(); },
      ids: function (list) { return idsOf(t.get(), list); }
    };
  }

  root.GroupNames = { sameButtonHtml: sameButtonHtml, change: change, answer: answer, same: same, asks: asks, waiting: waiting, words: words, idsOf: idsOf, held: held, together: together, namesOf: namesOf, KINDS: KINDS, mount: mount };
})(typeof window !== 'undefined' ? window : globalThis);
