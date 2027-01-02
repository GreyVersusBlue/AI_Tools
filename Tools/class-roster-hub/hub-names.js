/* hub-names.js: window.HubNames, who is who when a class is saved in 006 Class Roster Hub (AI-508). Load leave-ask.js first.
 *
 * THE FAULT IT ENDS. A row belongs to an id, and everything the site holds by that id goes with it: the name the student goes by, how it is
 * said, the flags, and the records of the tools that follow an id. Another child's name typed over the row kept the id, and all of it.
 *
 * THE RULE (as in 001, 008, 123, 124 and the rest of the family): nothing changes its child, and nothing disappears, unless the teacher said so in
 * answer to a plain question whose safe answer is the default. Here that is one question at the SAVE, for every row at once:
 *   - A NAME THAT IS STILL ON THE LIST BELONGS TO THE STUDENT WHO HAD IT, whatever row it stands in: two names exchanged, a list retyped in
 *     another order. 'Tom Ek' and 'Ek, Tom' on one list are two students: the exact names are given out first. The same words
 *     (LeaveAsk.sameWords: capitals, spaces, 'Smith, Ada') pass without a question while nobody else has them. 'Li Ana' for 'Ana Li' does not.
 *   - ANOTHER NAME IS ASKED ABOUT, but only when the earlier student has something: here, or in another tool (`has` below). Ticked: the
 *     same student, who keeps the id and all of it. Not ticked: a new student with a new id and nothing of the earlier one's. With nothing
 *     to lose there is no question, and the name simply gets a new id: a typo mended a minute after the class was typed.
 *   - WHOEVER LEAVES the list with something goes to the archived students with what was theirs, and can be restored. The Remove button of a row
 *     still removes. An archived name that is typed again is asked about too: is it the same student?
 *
 * THE TICK COUNTS IN THE OTHER TOOLS TOO (AI-513): a line of kind 'renamed' that was ticked is written on the record (LeaveAsk.hub, by putClasses() on
 * the page), and the tools that have the student under the same id take the new name without asking. So the question says that before the tick, for those of
 * whom it is true (not when the name is spent or marked, or somebody else has it).
 *
 * No DOM and no storage in this file. A record is { id, name, preferred, say }.
 *   match(rows, recs)         whose name is whose: { of: [the record of each row, or null], left: [records nobody has] }
 *   tidy(rows, recs, max)     the rows as they are stored: no blank ones, one row for a name (the row of the student who has it), names cut to max
 *   merge(opened, now, mine, q)  two tabs: what is stored now, with what was changed here since `opened` done on top. q = { take, removed, has, flags }:
 *       where the other tab changed the same thing since, or gave something to a student who was taken off here, take[key] says whether what was
 *       typed here goes over it; without an answer the other tab's stays, and .clash = [{ key, text }] has the line to ask. flags(id) -> the words
 *       for the flags set since. .stay = the ids that were taken off here and stay. Without q.take what was typed here wins.
 *   clashWords(clash, ticks) -> LeaveAsk.askList's words for those lines
 *   both(there, here) -> [{ key, text }], where one student, moved to a class that has them already, has something else on either list;
 *       bothWords(target, clash, ticks) the words, oneOf(there, here, ticks) the one record: what is ticked from here, else what is there, else what is here
 *   plan({ roster, rows, base, archived, removed, gone, has, into }) -> what the save would do, WITHOUT doing it
 *       base      the records stored for this class;  archived  the students archived there;  removed  { id: true } taken off with the row's button
 *       gone      { id: true } ids that another tab has given up, not to be used again
 *       has(rec)  the words for what is theirs, or '';  into  the class is saved under this new name: nobody leaves the old one
 *     -> { pairs: [{ id, row, rec, from, to, kind, say }], leavers: [{ rec, say }], ... }    kind 'renamed' | 'again' | 'removed'
 *   settle(plan, ticks, newId) -> { students, archive: [record], back: [id], flags: [[from id, to id]], same: [pair], fresh: [pair] }
 *   words(plans, ticks, counts) -> LeaveAsk.askList's { title, text, pairs, left, lines, buttons }, for one class or for all classes of a file
 *       counts(id, pair) -> would the other tools believe this tick, with those of `ticks`? Without it nothing is said about them
 *   notes(plans, results) -> the sentences for the page after the save */
(function (root) {
  'use strict';
  function L() { return root.LeaveAsk; }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase(); }
  function key(s) { return L().wordsKey(s); }
  function tokens(s) { return key(s).replace(/[.,;]/g, ' ').split(/\s+/).filter(Boolean).sort().join(' '); }
  /* typed: what was typed into the row's details, when what another tab has saved for the same student stands in them (merge) */
  function copy(r) { var c = { id: r.id || '', name: r.name, preferred: r.preferred || '', say: r.say || '' }; if (r.typed) c.typed = r.typed; return c; }
  function by(list, f) { var o = Object.create(null); list.forEach(function (x) { var k = f(x); (o[k] = o[k] || []).push(x); }); return o; }
  function byId(list) { var o = Object.create(null); list.forEach(function (r) { if (r.id) o[r.id] = r; }); return o; }

  function match(rows, recs) {
    var of = rows.map(function () { return null; }), used = [];
    function give(i, r) { of[i] = r; used.push(r); }
    function free(r) { return used.indexOf(r) === -1; }
    /* the row's own record first: two rows can have one name while somebody is typing */
    rows.forEach(function (x, i) { var r = recs.filter(function (y) { return x.id && y.id === x.id && norm(y.name) === norm(x.name); })[0]; if (r && free(r)) give(i, r); });
    rows.forEach(function (x, i) { if (of[i]) return; var r = recs.filter(function (y) { return free(y) && norm(y.name) === norm(x.name); })[0]; if (r) give(i, r); });
    var a = by(rows, function (x) { return key(x.name); }), b = by(recs, function (x) { return key(x.name); });
    rows.forEach(function (x, i) { var k = key(x.name); if (!of[i] && a[k].length === 1 && b[k] && b[k].length === 1 && free(b[k][0])) give(i, b[k][0]); });
    return { of: of, left: recs.filter(free) };
  }

  function tidy(rows, recs, max) {
    var out = [], at = Object.create(null), cut = 0;
    rows.forEach(function (x) {
      var r = copy(x), k;
      r.name = String(r.name || '').replace(/\s+/g, ' ').trim();
      if (!r.name) return;
      if (r.name.length > max) { r.name = r.name.slice(0, max); cut++; }
      k = r.name.toLowerCase();
      if (!(k in at)) { at[k] = out.length; out.push(r); return; }
      if (r.id && recs.some(function (y) { return y.id === r.id && norm(y.name) === norm(r.name); })) out[at[k]] = r;
    });
    out.cut = cut;
    return out;
  }

  var FIELDS = ['name', 'preferred', 'say'];
  function detail(f, v) { return (f === 'say' ? 'said ' : 'goes by ') + (v ? '“' + v + '”' : 'nothing'); }
  function merge(opened, now, mine, q) {
    q = q || {};
    var O = byId(opened), N = byId(now), M = byId(mine), taken = Object.create(null), stay = Object.create(null), clash = [], out = [];
    function here(id, field, there, typed, text) {
      var k = [id, field, there, typed].join('\n');
      if (!q.take) return true;
      if (own(q.take, k)) return q.take[k];
      clash.push({ key: k, text: text });
      return false;
    }
    function mineGoes(n, f, m, name) {
      return here(n.id, f, n[f], m[f] || '', n.name + (key(name) === key(n.name) ? '' : ' (' + name + ' here)') + ': ' + detail(f, n[f]) + ' there, ' + detail(f, m[f]) + ' here');
    }
    /* taken off here, and changed there since. Whoever leaves with something goes to the archived students, but not by the Remove button */
    now.forEach(function (n) {
      var o = O[n.id], m = M[n.id];
      if (!o || (m && norm(m.name)) || mine.some(function (x) { return key(x.name) === key(n.name); })) return;
      var news = (key(n.name) !== key(o.name) ? [o.name + ' before'] : []).concat(['preferred', 'say'].filter(function (f) { return n[f] && n[f] !== (o[f] || ''); }).map(function (f) { return detail(f, n[f]); }), q.flags ? q.flags(n.id) : []);
      if (!news.length || (!own(q.removed || {}, n.id) && q.has && q.has(n))) return;
      if (!here(n.id, 'off', news.join(), '', n.name + ': changed there (' + news.join(', ') + '), taken off the list here')) stay[n.id] = true;
    });
    function end(l) { l.clash = clash; l.stay = Object.keys(stay); return l; }
    if (!Object.keys(stay).length && JSON.stringify(opened.map(copy)) === JSON.stringify(now.map(copy))) return end(mine.map(copy));
    /* added in both tabs */
    function twin(m) { return now.filter(function (n) { return !O[n.id] && !M[n.id] && !taken[n.id] && norm(n.name) === norm(m.name); })[0]; }
    mine.forEach(function (m) {
      var o = O[m.id], n = N[m.id], r = copy(m), t;
      if (stay[m.id]) { out.push(copy(n)); return; }
      if (o && n) {
        /* a new name on both sides: the student who has something is asked about by plan() */
        if (norm(m.name) && key(m.name) !== key(o.name) && key(n.name) !== key(o.name) && key(m.name) !== key(n.name) && !(q.has && q.has(n)) &&
          !here(n.id, 'name', n.name, m.name, o.name + ': “' + n.name + '” there, “' + m.name + '” here')) { out.push(copy(n)); return; }
        FIELDS.forEach(function (f) {
          var a = m[f] || '', b = o[f] || '', c = n[f] || '';
          if (a === b) r[f] = c;
          else if (f !== 'name' && c && c !== b && c !== a && !mineGoes(n, f, m, m.name)) { r[f] = c; (r.typed = r.typed || {})[f] = a; }
        });
      } else if (!n) {
        if (o && FIELDS.every(function (f) { return (m[f] || '') === (o[f] || ''); })) return;       // taken off in the other tab, not touched here
        /* a row typed over here whose student has left there: what is still that student's in it is not for the new name */
        if (o) { r.id = ''; ['preferred', 'say'].forEach(function (f) { if ((m[f] || '') === (o[f] || '')) r[f] = ''; }); }
        t = twin(m);
        if (t) { taken[t.id] = true; r.id = t.id; ['preferred', 'say'].forEach(function (f) { if (!r[f] || (t[f] && t[f] !== r[f] && !mineGoes(t, f, r, t.name))) r[f] = t[f] || ''; }); }
      }
      out.push(r);
    });
    /* the order of the other tab, unless it was changed here */
    function order(l, set) { return l.filter(function (r) { return r.id && set[r.id]; }).map(function (r) { return r.id; }).join('\n'); }
    if (order(mine, O) === order(opened, M)) {
      var place = Object.create(null), last = -1;
      now.forEach(function (n, i) { place[n.id] = i; });
      out = out.map(function (r, i) { if (r.id && own(place, r.id)) last = place[r.id]; return { r: r, at: last, i: i }; })
        .sort(function (a, b) { return a.at - b.at || a.i - b.i; }).map(function (x) { return x.r; });
    }
    var prev = '';
    now.forEach(function (n) {
      if ((!O[n.id] || stay[n.id]) && !M[n.id] && !taken[n.id]) {
        var i = out.map(function (r) { return r.id; }).indexOf(prev);
        out.splice(prev ? i + 1 : 0, 0, copy(n));
        if (i === -1 && prev) out.push(out.splice(0, 1)[0]);
      }
      if (out.some(function (r) { return r.id === n.id; })) prev = n.id;
    });
    return end(out);
  }
  function clashWords(clash, ticks) {
    var on = clash.filter(function (c) { return ticks && ticks[c.key] === true; }).length;
    return {
      title: 'Changed in another window too', head: '',
      text: 'This class was saved in another window after you began typing here. Tick only what should go over it. What is not ticked stays as it was saved there.',
      pairs: clash.map(function (c) { return c.text; }), left: '', lines: [],
      buttons: [['keep', !on ? 'Keep what was saved there' : on === clash.length ? 'Save what is here' : 'Save what is ticked, keep the rest'], ['cancel', 'Not now: save nothing yet']]
    };
  }

  /* one student on two lists: `there` on the one they are moved to, `here` on the other */
  function bothKey(there, here, f) { return [there.id, f, there[f] || '', here[f] || ''].join('\n'); }
  function both(there, here) {
    return FIELDS.filter(function (f) { return there[f] && here[f] && there[f] !== here[f]; }).map(function (f) {
      return { key: bothKey(there, here, f), text: there.name + ': ' + (f === 'name' ? '“' + there.name + '” there, “' + here.name + '” here' : detail(f, there[f]) + ' there, ' + detail(f, here[f]) + ' here') };
    });
  }
  function oneOf(there, here, ticks) {
    var r = { id: there.id };
    FIELDS.forEach(function (f) { r[f] = (there[f] && here[f] && ticks[bothKey(there, here, f)] === true ? here[f] : there[f] || here[f]) || ''; });
    return r;
  }
  function bothWords(target, clash, ticks) {
    var on = clash.filter(function (c) { return ticks && ticks[c.key] === true; }).length;
    return {
      title: 'On “' + target + '” already, with something else', head: '',
      text: 'It is the same student, on one list afterwards. Tick only what should go over what is there. What is not ticked stays as it is in “' + target + '”.',
      pairs: clash.map(function (c) { return c.text; }), left: '', lines: [],
      buttons: [['keep', !on ? 'Move, and keep what is there' : on === clash.length ? 'Move, with what is here' : 'Move, with what is ticked, and keep the rest'], ['cancel', 'Not now: move nothing']]
    };
  }

  function plan(q) {
    var removed = q.removed || {}, rows = q.rows.map(copy), base = q.base.filter(function (r) { return !own(removed, r.id); }), taken = q.base.filter(function (r) { return own(removed, r.id); });
    var m = match(rows, base), left = m.left.slice(), pairs = [], say = Object.create(null), shut = {}, shutRecs = [];
    function words(r) { if (!(r.id in say)) say[r.id] = q.has(r) || ''; return say[r.id]; }
    var open = rows.map(function (x, i) { return i; }).filter(function (i) { return !m.of[i]; });
    function pair(i, r, kind) {
      open = open.filter(function (x) { return x !== i; });
      left = left.filter(function (x) { return x !== r; });
      if (words(r)) pairs.push({ id: 'p' + pairs.length, row: i, rec: r, from: r.name, to: rows[i].name, kind: kind, say: words(r) });
    }
    /* the name of somebody who was archived, or just taken off, is back */
    [[q.archived || [], 'again'], [taken, 'removed']].forEach(function (s) {
      var here = by(s[0], function (r) { return key(r.name); });
      open.slice().forEach(function (i) { var l = (here[key(rows[i].name)] || []).filter(words); if (l.length) pair(i, l[l.length - 1], s[1]); });
    });
    /* typed over in its row */
    open.slice().forEach(function (i) { var r = rows[i].id && left.filter(function (x) { return x.id === rows[i].id; })[0]; if (r) pair(i, r, 'renamed'); });
    if (!q.into) {
      /* The first and the last word, with or without what stands between them: a whole list out of a gradebook with middle initials. Two of
         them on either side ('Tom A. Ek', 'Tom B. Ek'): only the one whose initial fits, and else nothing is offered for them at all. */
      initials();
      /* then the same words in another order; then, unless most of the list is new, one word in common, the same place on the list, the only two left */
      hint(tokens);
      if (!(open.length > 1 && open.length * 2 > rows.length)) {
        hint(function (n) { return key(n).split(' ')[0]; });
        hint(function (n) { return key(n).split(' ').pop(); });
        gaps();
        if (open.length === 1 && left.length === 1 && !shut[open[0]] && shutRecs.indexOf(left[0]) === -1) pair(open[0], left[0], 'renamed');
      }
    }
    function initials() {
      function ends(n) { var p = key(n).split(' '); return p[0] + ' ' + p.pop(); }
      function middle(n) { return key(n).split(' ').slice(1, -1).join(' ').replace(/\./g, ''); }
      function fits(i, r) { var x = middle(rows[i].name), y = middle(r.name); return !!x && !!y && (x.indexOf(y) === 0 || y.indexOf(x) === 0); }
      var a = by(open, function (i) { return ends(rows[i].name); }), b = by(left, function (r) { return ends(r.name); });
      Object.keys(a).forEach(function (k) {
        if (!b[k]) return;
        if (a[k].length === 1 && b[k].length === 1) { pair(a[k][0], b[k][0], 'renamed'); return; }
        a[k].forEach(function (i) { shut[i] = true; });
        shutRecs = shutRecs.concat(b[k]);
        a[k].forEach(function (i) {
          var l = b[k].filter(function (r) { return fits(i, r); });
          if (l.length === 1 && a[k].filter(function (x) { return fits(x, l[0]); }).length === 1) pair(i, l[0], 'renamed');
        });
      });
    }
    function hint(f) {
      var a = by(open.filter(function (i) { return !shut[i]; }), function (i) { return f(rows[i].name); }), b = by(left.filter(function (r) { return shutRecs.indexOf(r) === -1; }), function (r) { return f(r.name); });
      Object.keys(a).forEach(function (k) { if (a[k].length === 1 && b[k] && b[k].length === 1) pair(a[k][0], b[k][0], 'renamed'); });
    }
    function gaps() {
      var a = Object.create(null), b = Object.create(null), last = '';
      rows.forEach(function (x, i) { if (m.of[i]) last = m.of[i].id; else if (open.indexOf(i) !== -1) (a['=' + last] = a['=' + last] || []).push(i); });
      last = '';
      base.forEach(function (r) { if (m.of.indexOf(r) !== -1) last = r.id; else if (left.indexOf(r) !== -1) (b['=' + last] = b['=' + last] || []).push(r); });
      Object.keys(a).forEach(function (k) { if (b[k] && b[k].length === a[k].length) a[k].forEach(function (i, j) { if (!shut[i] && shutRecs.indexOf(b[k][j]) === -1) pair(i, b[k][j], 'renamed'); }); });
    }
    return { q: q, rows: rows, base: base, of: m.of, pairs: pairs, leavers: q.into ? [] : left.filter(words).map(function (r) { return { rec: r, say: words(r) }; }) };
  }

  function settle(p, ticks, newId) {
    var q = p.q, origin = byId(q.base), stays = Object.create(null), bad = Object.create(null), pairOf = Object.create(null);
    var out = { students: [], archive: [], back: [], flags: [], same: [], fresh: [] };
    q.base.concat(q.archived || []).forEach(function (r) { bad[r.id] = true; });
    Object.keys(q.gone || {}).forEach(function (id) { bad[id] = true; });
    p.pairs.forEach(function (x) { pairOf[x.row] = x; });
    p.rows.forEach(function (row, i) {
      var x = pairOf[i], same = !!x && !!ticks && ticks[x.id] === true, rec = p.of[i] || (same ? x.rec : null), was = row.id ? origin[row.id] : null, id = rec ? rec.id : row.id;
      if (!rec) { if (!id || bad[id] || stays[id]) id = newId(); }
      else if (row.id && row.id !== rec.id && !bad[row.id]) out.flags.push([row.id, rec.id]);      // pressed on a row that was not saved yet
      stays[id] = true;
      /* what the row shows is the student's of its own id; what was typed into it since belongs to the name that stands there now */
      function field(f) {
        var v = (was !== rec && row.typed && row.typed[f]) || row[f] || '';
        if (rec && was === rec) return v;
        if (was && v === (was[f] || '')) v = '';
        return v || (rec && rec[f]) || '';
      }
      out.students.push({ id: id, name: row.name, preferred: field('preferred'), say: field('say') });
      if (x) out[same ? 'same' : 'fresh'].push(x);
      if (same && x.kind === 'again') out.back.push(rec.id);
      if (x && !same && x.kind === 'renamed' && !q.into) out.archive.push(copy(x.rec));
    });
    p.leavers.forEach(function (l) { out.archive.push(copy(l.rec)); });
    return out;
  }

  function some(list, max) { return list.length > max ? list.slice(0, max).join(', ') + ' and ' + (list.length - max) + ' more' : list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1] : list.join(''); }
  function words(plans, ticks, counts) {
    var P = [], lines = [], many = plans.length > 1;
    plans.forEach(function (p, j) {
      p.pairs.forEach(function (x) { P.push({ x: x, t: j + x.id, p: p }); });
      p.leavers.forEach(function (l) { lines.push(l.rec.name + (many ? ', ' + p.q.roster : '') + ' (' + l.say + ')'); });
    });
    var on = P.filter(function (y) { return ticks && ticks[y.t] === true; }).length, one = P.length === 1 ? P[0] : null, x = one && one.x, into = P.some(function (y) { return y.p.q.into; });
    var gone = P.some(function (y) { return y.x.kind === 'removed'; });
    var text = !one ? 'Tick only the ones that are the same student. The others start as new students, and the earlier ones ' + (into ? 'stay in “' + P[0].p.q.roster + '”.' : 'are in the archived students with everything that is theirs.') + (gone ? ' One you took off the list stays off.' : '')
      : 'Tick it only if this is the same student. If not, ' + x.to + ' starts as a new student, and ' + (x.kind === 'again' ? 'the earlier one stays in the archived students.' : x.kind === 'removed' ? 'the one you took off the list stays off.'
        : into ? x.from + ' stays in “' + one.p.q.roster + '”.' : x.from + ' goes to the archived students with everything that is theirs.');
    var far = counts ? P.filter(function (y) { return y.x.kind === 'renamed' && counts(y.t, y.x); }) : [], also = ' tick also answers for the other tools that ask this: they move the records to the new name.';
    if (far.length) text += far.length === P.length ? ' A' + also : ' For ' + some(far.map(function (y) { return y.x.from; }), 3) + ' a' + also + ' For the others they will ask too.';
    return {
      title: P.every(function (y) { return y.x.kind !== 'renamed'; }) ? (one ? 'Is this the same ' + x.from + '?' : 'Are these the same students?') : 'Same student, new name?',
      text: text, head: '',
      pairs: P.map(function (y) {
        var z = y.x, where = many ? ', ' + y.p.q.roster : '';
        return (z.kind === 'renamed' ? z.from + ' → ' + z.to : z.from + (z.kind === 'again' ? ', archived and now on the list again' : ', taken off and typed again')) + where + ' (' + z.say + ')';
      }),
      left: 'Not on the list any more, kept in the archived students', lines: lines,
      buttons: [['keep', !on ? (one ? 'Not the same: save as a new student' : 'None is the same: save them as new students') : one ? 'The same student: save'
        : on === P.length ? 'All ' + on + ' are the same students: save' : on + (on === 1 ? ' is the same, ' : ' are the same, ') + (P.length - on) + (P.length - on === 1 ? ' is new' : ' are new') + ': save'], ['cancel', 'Not now: save nothing yet']]
    };
  }
  function ids(plans) { var l = []; plans.forEach(function (p, j) { p.pairs.forEach(function (x) { l.push(j + x.id); }); }); return l; }
  function ticksOf(ticks, j) { var o = {}; Object.keys(ticks || {}).forEach(function (k) { if (k.indexOf(j + 'p') === 0) o[k.slice(String(j).length)] = ticks[k]; }); return o; }
  function notes(results) {
    var same = [], off = [];
    results.forEach(function (r) {
      r.same.forEach(function (x) { same.push(x.kind === 'renamed' ? x.from + ' is ' + x.to + ' now' : x.to + ' has everything back'); });
      r.archive.forEach(function (a) { off.push(a.name); });
    });
    var t = [];
    if (same.length) t.push(some(same, 3) + '.');
    if (off.length) t.push(some(off, 3) + (off.length === 1 ? ' is' : ' are') + ' in the archived students now, with everything that is theirs.');
    return t.join(' ');
  }

  root.HubNames = { tidy: tidy, match: match, merge: merge, clashWords: clashWords, both: both, oneOf: oneOf, bothWords: bothWords, plan: plan, settle: settle, words: words, ids: ids, ticksOf: ticksOf, notes: notes, norm: norm };
})(typeof window !== 'undefined' ? window : globalThis);
