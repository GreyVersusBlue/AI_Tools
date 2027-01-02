/* leave-ask.js: window.LeaveAsk, what 123 Attendance and 124 Missing-Work Tracker do when a class is brought in line
 * with a roster: whose marks go where, and the one question asked before any mark could change its student or go (AI-499).
 *
 * THE RULE: no record changes its child, and none disappears, unless the teacher said so in answer to a plain question
 * whose safe answer is the default. An id alone proves nothing: in Class Roster Hub another child's name can be typed
 * over a row, and the row keeps its id. So an id is followed without a question only while its name is the SAME WORDS:
 * capitals and spaces aside, and 'Smith, Ada' for 'Ada Smith'. Any other order, an accent or a sign is asked about, and
 * there is no rule for a near spelling: Jon and John are asked about, because Ada and Ana look just as alike.
 *
 * The pure half (no DOM, no storage), used by alc-core.js and mw-core.js:
 *   sameWords(a, b)
 *   plan({ old, next, held, firstIds, max }) -> what the update would do, WITHOUT doing it
 *       old       [{ id, name, kept? }] the class; kept = the day a student who is not on the roster was kept
 *       next      [{ id, name }]        the new list, ids settled
 *       held      id => { marks, lunches? }
 *       firstIds  (id) => true for an id the tool made from a name, while the list has only just been given its ids
 *     -> { next, pairs, leaving, stay, gone, carry, added, held: { id: what it held }, said: [[from, to]] }
 *       said      a new name that the teacher gave in 006 as the same student's (hub, below): the marks stay with the id, nobody is asked
 *       pairs     [{ id, from, to: { id, name }, kind }]: maybe the same student. kind: 'renamed' (the id has another
 *                 name now), 'new' (one leaves, one is new), 'again' (the name of one who left or was kept is back)
 *       leaving   [{ id, name }] not on the list any more, and nobody they could be
 *       stay      kept before; not asked about again
 *       gone      ids that leave and hold nothing;  carry { oldId: newId } the class has just been given its ids
 *   settle(plan, answer, today, max) -> { students, moves, drop, moved, kept, removed } or { full: true }
 *       answer    { same: { <pair id>: true }, remove: bool }. Nothing said = everybody is kept apart, with all marks.
 *       moves     { oldId: newId } for the records;  drop [id] records that go
 *   seal(plan, record) -> text that differs when anything the question named, or its answer would touch, is different
 *
 * The question:
 *   ask({ roster, plan, why, max }, done)   done(null) = change nothing, or done(answer) for settle()
 *   askRemove({ name, held, why }, done)    done(true | false), for the Remove button of one kept student
 * Keeping is the first button and has the focus; every tick is off. Escape and Cancel change nothing. The second click of
 * a double click on the button that opened this is ignored. All text goes in with textContent.
 *
 * A WAY BACK FROM 'KEEP APART' (AI-501): 'Same student as...' on the row of a student who is not on the roster.
 *   pick(kept, list) -> { likely, rest }     the students to choose from, the likeliest first: the one whose id the kept id
 *                                            was made from, then the same first or last name. A guess for the ORDER only.
 *   labels(list)                           the same students with { label }, two of one name told apart
 *   join(from, to, { other, away })          what putting the records of one with the other's would do, WITHOUT doing it.
 *       from, to  { marks: { key: value }, lunches: { key: value } };  key = a day (123) or an assignment (124)
 *       other     where both have one, those of `from` stay; else those of `to` do. One of the two always goes, and the
 *                 dialog names each. away(mark) = true for a mark with no lunch beside it (123: absent, excused)
 *     -> { to: the records after it, moved: { marks, lunches }, lost: [{ key, kind, of: 'from' | 'to', value, away? }], both: [...] }
 *   joinWords({ from, to, plan, per, day, say, other }) -> { text, lines, button, tick, done }
 *   askSame({ name, held, people, read, why, hint }, done)     done(null) or done({ to: <id>, other }). Nobody is chosen at
 *                                            first, and until somebody is there is nothing to press but Cancel.
 *
 * TWO TABS (AI-501): keeper({ read, write, lost }) is one stored document. read() gives what is stored NOW, with the changes
 * made here that could not be stored yet done again on top of it; make(doc, change) does one change and remembers it;
 * write(doc) forgets them all once they are stored. So a press changes only its own mark, whatever another tab has written since.
 *   change = { f, at, what, bulk }
 *     f(doc)    does it. It is run again and again: it may use nothing that a later change alters (a name or a title is copied first)
 *     at(doc)   { slot: value } of everything f may change, or null when what it is about is not there any more
 *     what      the change in words;  bulk  the press in words, when one press made many of them (All present)
 *   A CHANGE THAT WAITS NEVER OVERWRITES WHAT WAS WRITTEN LATER: it is done again only while each of its slots still holds what
 *   was stored when it was made (or already holds what this tab wants there). Else it is let go and lost([change]) hears of it;
 *   notKept() has the words. make() is false, and nothing is done, when at() is null, f() is false, or the read just before let
 *   go of a change of the same slot: the press was made on a value that is not there.
 * whenUp(run) -> a function that runs `run` now, or, while a key or the pointer is down, right after the press has ended (one
 * second at most): a list that is drawn again under a finger loses the tap.
 *
 * WHAT THE TEACHER SAID IN 006 COUNTS HERE TOO (AI-513; Devon, 2026-12-31). One mended name used to cost a question in every tool. A name that was
 * ticked as 'the same student' in 006's own question is written on that student's record in crh_students_v1, and a tool that has the student under the SAME
 * ID and under a name from which those lines lead to the name of now takes the new name without asking, when nobody else can be meant on either side. hub:
 *   the field `mended` of a record: [from, to], one for each tick; a name alone, 'Tom Ek' = SPENT: somebody else has, or had, it, and it never leads anywhere
 *              again, also when that child is gone (shorter than the tick it stands for). Written by 006's Save alone (store(); 009 only takes lines off), never by
 *              opening, importing, restoring, a guess or a respelling, and with the rename itself, in one write. Not in a link, an export or 006's transfer
 *   THE MARKS, np_ticks_off: { id: 'hash hash' }, the names of a student that are spent because 007 Name Picker changed the list of his class. 007 writes this key
 *              and nothing of 006's: whatever it writes into crh_students_v1 can be a stale copy over what 006 saved in another window (AI-513, fix pass 2).
 *              No name is in it, and nobody has to take a mark off again: it says that an id under THAT name is not to be believed, for good. 0 instead of an
 *              object (or anything unreadable): no tick counts any more; that is what is left of it where the store is full
 *   marks() -> the marks as they are stored now, null without any;   mark(put, db, was, now) for 007, when the lists `was` have become `now`: who is loose in
 *              one of them is marked. mark(put) alone puts back what this page has marked and another window of 007 has written over
 *   keep(put, text)    stores them, where there is room enough for the next page to open as well; else 0; else nothing
 *   room(put, write) -> true when write() went through after all, with 0 instead of the marks, or with nothing where 0 would fill the store: nothing
 *              fails because of them. put(text, or null to take the key off) is the page's own write
 *   idle() -> true when 006 holds nobody any more of whom the marks speak (0: nobody at all): only then may they be erased, for no tick can come alive by it
 *   joined(file, here) -> the text of the marks after a restore (009): those of both
 *   reader(db, lists, marks) -> proved(id, from, to)      from what is stored: crh_students_v1, np_rosters as { class: [name] }, the marks (null = none; left out,
 *              it is always false). now() is the same for the page.
 *              False in every doubt: another student with one of the two names in any class or archive of 006, a name there without a record, no live
 *              row of that id with the new name, lines that do not lead there, and a class with one of the two names whose list is not the one that
 *              006 stored with its records, the same names in the same order: the Name Picker (007) writes the list alone, and a child typed there
 *              under the name of another one gets that one's id. The tool adds what only it knows: plan() here, NameRecords.plan(),
 *              GroupNames.change() and ContactCore.renames(). No page reads the field
 *   had(x, lists, db, marks)   the lines of every record in x, by id; with lists (and db, when that is not x), those of loose() as spent, so that no later
 *              Save brings them back;   put(list, had) writes them on records;   clean(x) a copy without any;   hasSpent(x) is there a spent name in it?
 *   loose(db, lists, marks) -> { id: [name] }   who can be another child by now, with every name that is spent with it: in a class whose list is another one than
 *              006 stored with its records, every student with a line, and everyone else who is off the list or not in his place among the others (inPlace):
 *              a tick in 006 later on is about the one who has the name then. What the marks say already is left out
 *   restored(text, here) -> the text of crh_students_v1 or crh_archive_v1 out of a backup, for 009 to store: a file is about another day than the lists and
 *              the tools it meets, so its lines prove nothing and go; what is spent, in the file or here (the text stored now), stays spent
 *   store(db, { had, same: [{ id, from, to }], lists, away, shelf, marks })      the lines on the records of db, before it is stored
 *   told([[from, to]], hide) -> the sentence for the page: the teacher is told, not asked. hide: without the names
 *   A CHILD WHO WAS OFF THE LIST OF A TOOL AND IS BACK is still asked about there, whatever 006 knows: the Name Picker gives a name its id by the
 *   name alone, and no tool can see whether 006's tick came before or after that.
 *
 * FOR TOOLS THAT KEEP RECORDS UNDER A NAME (AI-504: 001, 008, 013, 033, through _shared/name-records.js): `held` may be { say: '14 points
 * entries' }, the words themselves; askList(q, done) is the dialog alone, for a question with lines of its own:
 *   q = { why, safe: 'keep' | 'cancel', ids: [pair id], read(ticks) -> { title, text, head, pairs, left, lines, buttons } };  done(button, ticks)
 *   a button is 'keep', 'show' (AI-505: the names, while the class may be watching), 'remove' or 'cancel'
 *
 * INSTEAD OF confirm() AND prompt() (AI-509): while one of those stands this tab stands still, and right after it the browser still
 * gives the OLD copy of what another window has stored meanwhile, so the answer wrote over that window's work. With a question in the
 * page the storage events go on, and the store is read fresh when the answer comes. The caller does that, and asks again (`why`) when
 * what it asked about is not the same any more: NameRecords.keeper().sure, GroupNames.mount().sure, or by hand in 068, 123 and 124.
 *   sure({ title, text, yes, del, why }, done)          done(true | false).  del: something goes, so Cancel is first and has the focus
 *   askText({ title, text, value, choices, yes, none, why }, done)    done(the text) or done(null).  The old value is selected, Enter is
 *                                            yes. choices [name] = a list to pick from instead of a box. none = the words of a button that
 *                                            goes on without a text, before Cancel: done('')
 * Escape is the way back in both: false, null. A question asked while another one stands waits for its turn, as a second confirm() did. A key
 * that is still held down, the second click of a double click and a second tap in the first moment at the PLACE of the tap that opened the
 * question (again()) are the end of the press that opened it and answer nothing; a tap anywhere else and a key that is pressed anew count at
 * once. After the answer: place(). A box is never printed.
 * A DOUBLE TAP ON AN ANSWER (AI-510): its second half would fall on what lies under the box; in 001 it signed out another child. A tap that begins
 * within 400 ms after the answer and at its place does nothing on the page. When the answer leads to a second question, the tap
 * falls on that box: it counts there if the finger was up for more than 250 ms, because then it is a press of its own; the halves of a double tap are
 * closer. Not where something goes, and not in a question that is asked again (`why`): those take a tap 400 ms later, or at another place
 * (a mouse: when the browser does not count a double click any more, half a second).
 *   guard()                                for a page with a box of its own (006), called in the press that opens or closes it: the same for that box
 *   sureOf(read, then, { no, none }?)      sure() about something that is stored: read() -> sure()'s words with `about`, what the answer would touch,
 *                                            or null when there is nothing (more) to ask about. It is run again after the answer: the same, and
 *                                            then() is run; not the same, and it is asked again with why; null, and none(asked) hears of it;
 *                                            asked = a question had been answered
 *   tell(text)      a small bar at the edge of the window, where it can be seen wherever the page is scrolled, for a few seconds and read out
 *                   once; tell('') takes it away. For a press that did nothing. It is never in the way of a press.
 *   pickClass({ select, names, open, now, gone, refresh })      what the list of classes does: a class that was renamed or deleted in another
 *                   tab is not opened, the bar says so, and the list shows the class that is really open. names() the stored ones, open(name),
 *                   now() the name of the open one, gone() what the page does when that one is not stored any more, refresh() draws the list */
(function (root) {
  'use strict';

  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase(); }
  /* 'Smith, Ada' and 'Ada Smith' are one key, and that is the only change of order: Li Ana and Ana Li can be two
     children, so can Tú and Tư. The shape of an apostrophe does not count. */
  function wordsKey(s) {
    var t = norm(String(s == null ? '' : s).normalize('NFC')).replace(/[‘’ʼ`´]/g, "'"), p = t.split(',');
    return p.length === 2 && p[0].trim() && p[1].trim() ? p[1].trim() + ' ' + p[0].trim() : t;
  }
  function sameWords(a, b) { return wordsKey(a) === wordsKey(b); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function has(h) { return !!h && !!(h.marks || h.lunches); }

  function plan(q) {
    var held = {}, had = {}, nextBy = {}, count = {}, oldCount = {};
    var out = { next: q.next.slice(), pairs: [], leaving: [], stay: [], gone: [], carry: {}, added: 0, held: held, said: [] }, proved = q.proved || now();
    q.old.forEach(function (s) { had[s.id] = s; held[s.id] = q.held(s.id); var k = wordsKey(s.name); (oldCount[k] = oldCount[k] || []).push(s); });
    q.next.forEach(function (s) { nextBy[s.id] = s; var k = wordsKey(s.name); (count[k] = count[k] || []).push(s); });
    var arrivals = {};
    q.next.forEach(function (s) { if (!had[s.id]) arrivals[s.id] = s; });
    /* the one new student with this student's name, when nobody else has the name, here or on the list */
    function again(s) {
      var k = wordsKey(s.name), l = count[k] || [];
      return l.length === 1 && arrivals[l[0].id] && oldCount[k].filter(function (x) { return !on(x); }).length === 1 ? l[0] : null;
    }
    /* still on the list as the same student: the id, with the same words for a name that only one student has */
    function on(s) {
      var t = nextBy[s.id];
      if (!t || s.kept) return false;
      return norm(t.name) === norm(s.name) || (sameWords(t.name, s.name) && count[wordsKey(t.name)].length === 1 && oldCount[wordsKey(s.name)].length === 1);
    }
    function pair(s, t, kind) { out.pairs.push({ id: s.id, from: s.name, to: { id: t.id, name: t.name }, kind: kind, kept: s.kept || '' }); if (t.id !== s.id) delete arrivals[t.id]; }
    /* 006 was told that it is the same student, and here nobody else has, or had, one of the two names */
    function told(s, t) {
      var a = wordsKey(s.name), b = wordsKey(t.name);
      return a !== b && !s.kept && !count[a] && count[b].length === 1 && oldCount[a].length === 1 && !oldCount[b] && proved(s.id, s.name, t.name);
    }
    q.old.forEach(function (s) {
      if (on(s)) return;
      var t = nextBy[s.id], a = again(s);
      if (!s.kept && a && q.firstIds && q.firstIds(s.id)) { out.carry[s.id] = a.id; delete arrivals[a.id]; return; }
      if (!has(held[s.id])) { if (!t) (s.kept ? out.stay : out.gone).push(s.kept ? s : s.id); return; }
      if (a) pair(s, a, 'again');
      else if (t && told(s, t)) out.said.push([s.name, t.name]);
      else if (t) pair(s, t, sameWords(s.name, t.name) ? 'again' : 'renamed');
      else if (s.kept) out.stay.push(s);
      else out.leaving.push({ id: s.id, name: s.name });
    });
    var fresh = Object.keys(arrivals);
    if (out.leaving.length === 1 && fresh.length === 1 && !out.gone.length) { var one = out.leaving.pop(); pair(one, arrivals[fresh[0]], 'new'); }
    out.added = q.next.filter(function (s) { return !had[s.id]; }).length;
    return out;
  }

  function settle(p, answer, today, max) {
    var a = answer || {}, same = a.same || {}, ids = {}, moves = {}, drop = p.gone.slice(), kept = [], moved = [], removed = [], n = 0;
    p.next.forEach(function (s) { ids[s.id] = true; });
    var taken = Object.assign({}, ids);
    Object.keys(p.held).forEach(function (id) { taken[id] = true; });
    Object.keys(p.carry).forEach(function (o) { moves[o] = p.carry[o]; });
    /* a kept student whose id is somebody else's now gets one of its own, which no roster has */
    function keep(id, name, day) {
      var to = id, i = 1;
      if (ids[id]) { do { to = ('k' + i++ + '-' + id).slice(0, 24); } while (taken[to]); taken[to] = true; moves[id] = to; }
      kept.push({ id: to, name: name, kept: day || today });
    }
    p.stay.forEach(function (s) { keep(s.id, s.name, s.kept); });
    p.pairs.forEach(function (x) {
      if (own(same, x.id) && same[x.id]) { if (x.to.id !== x.id) moves[x.id] = x.to.id; moved.push(x); }
      else if (x.kind === 'new' && a.remove) { drop.push(x.id); removed.push({ id: x.id, name: x.from }); }
      else { keep(x.id, x.from, x.kept); n++; }
    });
    p.leaving.forEach(function (s) { if (a.remove) { drop.push(s.id); removed.push(s); } else { keep(s.id, s.name); n++; } });
    if (p.next.length + kept.length > max) return { full: true };
    return { students: p.next.map(function (s) { return { id: s.id, name: s.name }; }).concat(kept), moves: moves, drop: drop, moved: moved, kept: kept.slice(kept.length - n), removed: removed };
  }
  /* The records of one student after settle(): `row` = { id: value }, changed in place. All moves at once, so two
     students can change places. */
  function shift(row, s) {
    var next = {};
    Object.keys(s.moves).forEach(function (o) { if (own(row, o)) { next[s.moves[o]] = row[o]; delete row[o]; } });
    s.drop.forEach(function (id) { delete row[id]; });
    Object.assign(row, next);
  }
  function seal(p, record) {
    function r(x) { return [x.id, x.from || x.name, x.to || '', x.kind || '', record(x.id)]; }
    return JSON.stringify([p.next, p.pairs.map(r), p.leaving.map(r), p.stay.map(function (s) { return [s.id, s.name]; }), p.gone, p.carry]);
  }

  /* ---- what the teacher said in 006 (the header) ---- */
  var MENDED = 'mended', LINES = 12;
  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function arr(a) { return Array.isArray(a) ? a : []; }
  function isRec(r) { return isObj(r) && typeof r.id === 'string' && !!r.id && typeof r.name === 'string' && !!wordsKey(r.name); }
  function isSpent(p) { return typeof p === 'string'; }
  function namesOf(p) { return isSpent(p) ? [p] : p; }
  function lines(r) { return arr(r[MENDED]).filter(function (p) { return (isSpent(p) || Array.isArray(p) && p.length === 2) && namesOf(p).every(function (n) { return isSpent(n) && !!wordsKey(n); }); }); }
  /* every record of crh_students_v1: f(record, class, 'students' | 'archived' | 'orphans') */
  function everyRec(db, f) {
    var all = isObj(db) && isObj(db.rosters) ? db.rosters : {};
    Object.keys(all).forEach(function (c) { ['students', 'archived', 'orphans'].forEach(function (k) { arr(isObj(all[c]) && all[c][k]).filter(isRec).forEach(function (r) { f(r, c, k); }); }); });
  }
  function text(n) { return String(n).replace(/\s+/g, ' ').trim(); }
  function namesIn(db, c) { return isObj(db) && isObj(db.rosters) && isObj(db.rosters[c]) ? arr(db.rosters[c].students).filter(isRec).map(function (r) { return text(r.name); }) : null; }
  /* is the list of this class the one that 006 stored with its records: the same names in the same order? */
  function asStored(db, lists, c) { var was = namesIn(db, c); return !!was && own(lists, c) && JSON.stringify(arr(lists[c]).map(text)) === JSON.stringify(was); }
  /* When the list is another one: the names that stayed where they were while others came, went or moved. That is, those in EVERY longest run of names that are
     still in the order of before (Tom from the first line to the last: only he moved; two that changed places: both did). Nobody, unless it is the same
     class still: more than half of it is there, and more than half of the list was. */
  function inPlace(was, list) {
    var at = Object.create(null), out = Object.create(null), there;
    list.forEach(function (n, i) { at[n] = i; });
    there = was.filter(function (n) { return n in at; });
    if (there.length * 2 <= was.length || there.length * 2 <= list.length) return out;
    var up = [], down = [], level = Object.create(null), most = 0, i, k;
    for (i = 0; i < there.length; i++) for (up[i] = 1, k = 0; k < i; k++) if (at[there[k]] < at[there[i]]) up[i] = Math.max(up[i], up[k] + 1);
    for (i = there.length; i--;) { for (down[i] = 1, k = i + 1; k < there.length; k++) if (at[there[k]] > at[there[i]]) down[i] = Math.max(down[i], down[k] + 1); most = Math.max(most, up[i] + down[i] - 1); }
    function longest(j) { return up[j] + down[j] - 1 === most; }
    there.forEach(function (n, j) { if (longest(j)) level[up[j]] = (level[up[j]] || 0) + 1; });
    there.forEach(function (n, j) { if (longest(j) && level[up[j]] === 1) out[n] = true; });
    return out;
  }
  /* ---- the marks of 007 (the header) ---- */
  function hash(name) { for (var t = wordsKey(name), h = 2166136261, i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }
  function marked(m, id, name) {
    if (m === null) return false;
    return !isObj(m) || own(m, id) && (typeof m[id] !== 'string' || (' ' + m[id] + ' ').indexOf(' ' + hash(name) + ' ') !== -1);
  }
  function parsed(t) { try { var v = JSON.parse(t); return isObj(v) ? v : 0; } catch (e) { return 0; } }
  function marks() { try { var t = root.localStorage ? root.localStorage.getItem('np_ticks_off') : null; return t === null ? null : parsed(t); } catch (e) { return 0; } }
  function addMarks(m, l) {
    var out = Object.assign({}, m), n = 0;
    Object.keys(l).forEach(function (id) { l[id].forEach(function (name) { if (!marked(out, id, name)) { out[id] = (out[id] ? out[id] + ' ' : '') + hash(name); n++; } }); });
    return n ? out : null;
  }
  var mine = null;      // what this page has marked
  function mark(put, db, was, now) {
    var m = marks(), l = Object.create(null), next;
    if (m !== null && !isObj(m)) return;
    if (db) [was, now].forEach(function (x) { var y = loose(db, x, m); Object.keys(y).forEach(function (id) { l[id] = (l[id] || []).concat(y[id]); }); });
    else if (mine) Object.keys(mine).forEach(function (id) { l[id] = mine[id]; });
    if (!(next = addMarks(m, l))) return;
    if (db) { mine = mine || Object.create(null); Object.keys(l).forEach(function (id) { mine[id] = (mine[id] || []).concat(l[id]); }); }
    keep(put, JSON.stringify(next));
  }
  /* A store that is full to the last characters is a blocked one for _shared/store.js, and the next page says that there are no classes. So what is written here goes
     in only where as many spaces more would still fit behind it; false = nothing is changed */
  function spare(put, t, n) { try { put(t + new Array(n + 1).join(' ')); put(t); return true; } catch (e) { return false; } }
  /* the marks; or 0; or, when something longer than 0 stands there, 0 in its place. Else nothing: the lists themselves are compared all the same */
  function keep(put, t) { if (!spare(put, t, 60) && !spare(put, '0', 60) && marks()) try { put('0'); } catch (e) { /* shorter than what was there: it fits */ } }
  function room(put, write) {
    var was;
    function goes() { try { return write() !== false; } catch (e) { return false; } }
    try { was = root.localStorage.getItem('np_ticks_off'); } catch (e) { return false; }
    if (was === null) return false;
    put(null);
    if (goes()) { spare(put, '0', 20); return true; }      // 20 = what _shared/store.js tries when a page is opened
    try { put(was); } catch (e) { spare(put, '0', 0); }
    return false;
  }
  function idle() {
    try {
      var m = marks(), t = ['crh_students_v1', 'crh_archive_v1'].map(function (k) { return root.localStorage.getItem(k) || ''; }).join('\n');
      return m === null || (m ? Object.keys(m) : ['"id"']).every(function (id) { return t.indexOf(id) === -1; });
    } catch (e) { return false; }
  }
  function joined(file, here) {
    if (typeof file !== 'string' || typeof here !== 'string') return file;
    var a = parsed(file), b = parsed(here);
    if (!a || !b) return '0';
    Object.keys(b).forEach(function (id) { a[id] = own(a, id) && a[id] !== b[id] ? a[id] + ' ' + b[id] : b[id]; });
    return JSON.stringify(a);
  }

  function loose(db, lists, m) {
    var out = Object.create(null), same = Object.create(null);
    if (m === undefined) m = null;
    everyRec(db, function (r, c, where) {
      if (where !== 'students' || text(c) !== c) return;      // 'Period 3  Bio': what a version before v1109 left under a name that no list can have stays as it is
      if (!(c in same)) same[c] = asStored(db, lists, c) || inPlace(namesIn(db, c), own(lists, c) ? arr(lists[c]).map(text) : []);
      if (same[c] === true) return;
      var l = lines(r), all = [r.name], dead = l.filter(isSpent).map(text);
      l.forEach(function (p) { if (!isSpent(p)) all = all.concat(p); });
      if (all.length === 1 && same[c][text(r.name)]) return;
      all = all.filter(function (n, i) { return all.indexOf(n) === i && dead.indexOf(text(n)) === -1 && !marked(m, r.id, n); });
      if (all.length) out[r.id] = (out[r.id] || []).concat(all);
    });
    return out;
  }
  function spendIn(h, l) { Object.keys(l).forEach(function (id) { var dead = arr(h[id]).filter(isSpent); h[id] = dead.concat(l[id].filter(function (n, i) { return dead.indexOf(n) === -1 && l[id].indexOf(n) === i; })); }); return h; }
  function had(x, lists, db, m) {
    var out = Object.create(null);
    (function walk(v) {
      if (Array.isArray(v)) { v.forEach(walk); return; }
      if (!isObj(v)) return;
      if (isRec(v)) { lines(v).forEach(function (p) { var l = out[v.id] = out[v.id] || [], s = JSON.stringify(p); if (!l.some(function (y) { return JSON.stringify(y) === s; })) l.push(p); }); return; }
      Object.keys(v).forEach(function (k) { walk(v[k]); });
    })(x);
    return lists ? spendIn(out, loose(db || x, lists, m)) : out;
  }
  function putLines(list, h) { list.forEach(function (r) { if (h[r.id] && h[r.id].length) r[MENDED] = h[r.id].map(function (p) { return isSpent(p) ? p : p.slice(); }); else delete r[MENDED]; }); return list; }
  function clean(x) { return JSON.parse(JSON.stringify(x, function (k, v) { return k === MENDED ? undefined : v; })); }
  function hasSpent(x) { var h = had(x); return Object.keys(h).some(function (id) { return h[id].some(isSpent); }); }
  function restored(file, here) {
    function single(h) { Object.keys(h).forEach(function (id) { h[id] = h[id].filter(isSpent); }); return h; }
    function read(t) { try { return JSON.parse(t); } catch (e) { return null; } }
    if (typeof file !== 'string' || file.indexOf('"' + MENDED + '"') === -1 && String(here).indexOf('"' + MENDED + '"') === -1) return file;
    var x = read(file), h;
    if (!x) return file;
    h = single(had([x, read(here)]));
    (function walk(v) { if (Array.isArray(v)) v.forEach(walk); else if (isRec(v)) putLines([v], h); else if (isObj(v)) Object.keys(v).forEach(function (k) { walk(v[k]); }); })(x);
    return JSON.stringify(x);
  }
  function store(db, q) {
    var h = q.had, who = Object.create(null), m = q.marks === undefined ? null : q.marks;
    arr(q.same).forEach(function (x) { if (wordsKey(x.from) !== wordsKey(x.to)) (h[x.id] = h[x.id] || []).push([x.from, x.to]); });
    if (!Object.keys(h).length) return;
    /* who has a name, anywhere in 006: by id; '?' = a name without a record, which can be anybody */
    function add(id, name) { var k = typeof name === 'string' ? wordsKey(name) : ''; if (k) (who[k] = who[k] || Object.create(null))[id] = true; }
    function bare(names, recs) { var on = Object.create(null); recs.forEach(function (r) { on[wordsKey(r.name)] = true; }); arr(names).forEach(function (n) { if (typeof n === 'string' && !on[wordsKey(n)]) add('?', n); }); }
    function recsOf(c, keys) { var e = isObj(db.rosters[c]) ? db.rosters[c] : {}; return [].concat.apply([], keys.map(function (k) { return arr(e[k]).filter(isRec); })); }
    everyRec(db, function (r) { add(r.id, r.name); });
    Object.keys(q.lists || {}).forEach(function (c) { bare(q.lists[c], recsOf(c, ['students'])); });
    Object.keys(isObj(q.away) ? q.away : {}).forEach(function (c) { bare(q.away[c], recsOf(c, ['archived', 'orphans'])); });
    (function shelf(list) {
      arr(list).forEach(function (x) {
        if (!isObj(x)) return;
        var on = arr(x.students).filter(isRec), off = arr(x.archivedRecords).filter(isRec);
        on.concat(off).forEach(function (r) { add(r.id, r.name); });
        bare(x.names, on); bare(x.archivedStudents, off);
        shelf(x.rosters);
      });
    })(isObj(q.shelf) ? arr(q.shelf.rosters).concat(arr(q.shelf.years)) : []);
    Object.keys(h).forEach(function (id) {
      var not = Object.create(null), dead = [], live;
      h[id].forEach(function (p) { namesOf(p).forEach(function (n) { var k = wordsKey(n); if (!not[k] && (isSpent(p) || Object.keys(who[k] || {}).some(function (i) { return i !== id; }))) { not[k] = true; dead.push(n); } }); });
      live = h[id].filter(function (p) { return !isSpent(p) && !not[wordsKey(p[0])] && !not[wordsKey(p[1])] && !marked(m, id, p[0]) && !marked(m, id, p[1]); });
      h[id] = live.slice(-LINES).concat(dead);
    });
    everyRec(db, function (r) { putLines([r], h); });
  }
  function reader(db, lists, m) {
    return function (id, from, to) {
      var a = wordsKey(from), b = wordsKey(to), pairs = [], live = false, other = false, not = Object.create(null), seen = Object.create(null), go = [a], k;
      if (!id || !a || !b || a === b || !isObj(lists) || m !== null && !isObj(m)) return false;
      function listed(c, key) { return own(lists, c) && arr(lists[c]).some(function (n) { return wordsKey(n) === key; }); }
      everyRec(db, function (r, c, where) {
        var n = wordsKey(r.name);
        if (r.id !== id) { if (n === a || n === b) other = true; return; }
        lines(r).forEach(function (p) { namesOf(p).forEach(function (x) { if (isSpent(p) || marked(m, id, x)) not[wordsKey(x)] = true; }); if (!isSpent(p)) pairs.push([wordsKey(p[0]), wordsKey(p[1])]); });
        if (where !== 'students') return;
        if (n === b && listed(c, b)) live = true;
      });
      Object.keys(lists).forEach(function (c) { [a, b].forEach(function (key) { if (listed(c, key) && !asStored(db, lists, c)) other = true; }); });
      if (!live || other || not[a] || not[b]) return false;
      while (go.length) {
        k = go.pop();
        if (k === b) return true;
        if (seen[k] || not[k]) continue;
        seen[k] = true;
        pairs.forEach(function (p) { if (p[0] === k) go.push(p[1]); });
      }
      return false;
    };
  }
  /* the same for this page, as it is stored now; read when it is asked for the first time */
  function now() {
    var f = null;
    return function (id, from, to) {
      var R = root.Roster, lists = {};
      if (!R || !R.getStudentMeta || !R.listRosters) return false;
      if (!f) { R.listRosters().forEach(function (c) { lists[c] = R.getRoster(c); }); f = reader(R.getStudentMeta(), lists, marks()); }
      return f(id, from, to);
    };
  }
  function told(list, hide) {
    if (!list.length) return '';
    if (hide) return (list.length === 1 ? 'One student has the new name' : list.length + ' students have the new names') + ' you gave in Class Roster Hub.';
    var t = list.slice(0, 4).map(function (p) { return p[0] + ' is now ' + p[1]; }), more = list.length - t.length;
    if (more) t.push(more + ' more ' + (more === 1 ? 'has a new name' : 'have new names'));
    return (t.length > 1 ? t.slice(0, -1).join(', ') + ' and ' + t[t.length - 1] : t[0]) + ', as you said in Class Roster Hub.';
  }

  /* ---- a way back from 'keep apart' ---- */
  function pick(kept, list) {
    var m = /^k(\d+)-/.exec(kept.id), key = wordsKey(kept.name).split(' ');
    function from(s) { return !!m && ('k' + m[1] + '-' + s.id).slice(0, 24) === kept.id; }
    function near(s) { var k = wordsKey(s.name).split(' '); return k[0] === key[0] || k[k.length - 1] === key[key.length - 1]; }
    function byName(a, b) { return a.name.localeCompare(b.name); }
    var first = list.filter(from), then = list.filter(function (s) { return !from(s) && near(s); }).sort(byName);
    return { likely: first.concat(then), rest: list.filter(function (s) { return !from(s) && !near(s); }).sort(byName) };
  }
  /* The students for the list of the dialog: two of one name are told apart by their place in the class. */
  function labels(list) {
    return list.map(function (s, i) {
      return { id: s.id, name: s.name, label: s.name + (list.some(function (x) { return x !== s && sameWords(x.name, s.name); }) ? ' (number ' + (i + 1) + ' in the class)' : '') };
    });
  }
  function join(from, to, o) {
    var out = { to: { marks: {}, lunches: {} }, moved: { marks: 0, lunches: 0 }, lost: [], both: [] };
    ['marks', 'lunches'].forEach(function (kind) {
      var a = from[kind] || {}, b = to[kind] || {}, r = out.to[kind];
      function keys(x) { return Object.keys(x); }
      keys(b).forEach(function (k) { r[k] = b[k]; });
      keys(a).forEach(function (k) {
        if (own(b, k)) {
          out.both.push({ key: k, kind: kind, from: a[k], to: b[k] });
          out.lost.push(o.other ? { key: k, kind: kind, of: 'to', value: b[k] } : { key: k, kind: kind, of: 'from', value: a[k] });
          if (!o.other) return;
        }
        r[k] = a[k]; out.moved[kind]++;
      });
    });
    if (o.away) Object.keys(out.to.lunches).forEach(function (k) {
      if (!own(out.to.marks, k) || !o.away(out.to.marks[k])) return;
      var mine = own(from.lunches, k) && (o.other || !own(to.lunches, k));
      out.lost.push({ key: k, kind: 'lunches', of: mine ? 'from' : 'to', value: out.to.lunches[k], away: true });
      if (mine) out.moved.lunches--;
      delete out.to.lunches[k];
    });
    return out;
  }
  function upper(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  /* q.per(n) = 'On 2 days';  q.day(key) = 'Dec 21';  q.say(value) = 'Absent' */
  function joinWords(q) {
    var p = q.plan, twins = sameWords(q.from, q.to), F = twins ? 'the old ' + q.from : q.from, T = twins ? 'the ' + q.to + ' in the class' : q.to;
    var moved = what(p.moved), lost = { marks: 0, lunches: 0 }, t = [];
    p.lost.forEach(function (x) { lost[x.kind]++; });
    function both(kind) { return p.both.filter(function (x) { return x.kind === kind; }).length; }
    var m = both('marks'), l = both('lunches'), gone = p.lost.filter(function (x) { return x.away; }).length;
    if (moved) t.push(upper(F) + '\u2019s ' + (p.lost.some(function (x) { return x.of === 'from'; }) ? 'other ' + moved.replace(/^1 /, '') : moved) + (p.moved.marks + p.moved.lunches === 1 ? ' goes' : ' go') + ' to ' + T + '.');
    if (m || l) t.push([m ? q.per(m) + ' both have a mark' : '', l ? q.per(l) + ' both have a lunch choice' : ''].filter(Boolean).map(function (x, i) { return i ? x.charAt(0).toLowerCase() + x.slice(1) : x; }).join(', ') +
      ': those of ' + (q.other ? F : T) + ' stay, those of ' + (q.other ? T : F) + ' are removed.');
    if (gone) t.push(gone + (gone === 1 ? ' lunch choice is' : ' lunch choices are') + ' removed too: the student is marked absent on ' + (gone === 1 ? 'that day.' : 'those days.'));
    t.push(upper(F) + ' is then off this list.');
    var out = what(lost);
    return {
      text: t.join(' '),
      lines: p.both.map(function (x) { return q.day(x.key) + (x.kind === 'lunches' ? ', lunch' : '') + ': ' + T + ' ' + q.say(x.to) + ', ' + F + ' ' + q.say(x.from); })
        .concat(p.lost.filter(function (x) { return x.away; }).map(function (x) { return q.day(x.key) + ', lunch: ' + q.say(x.value) + ' is removed'; })),
      tick: m || l ? 'Keep those of ' + F + ' instead' : '',
      button: moved ? 'Move ' + moved + ' to ' + T + (out ? ', remove ' + out : '') : 'Remove ' + out + ' of ' + F,
      done: moved ? 'Moved ' + moved + ' to ' + T + '.' + (out ? ' Removed ' + out + '.' : '') : 'Removed ' + out + ' of ' + F + '.'
    };
  }

  /* ---- one stored document and two tabs ---- */
  function keeper(q) {
    var wait = [], off = {};
    return {
      read: function () {
        var d = q.read(), first = {}, last = {}, now = {}, all = wait, gone = [], open = {}, bad, n;
        function slots(w) { return Object.keys(w.was); }
        all.forEach(function (w) {
          slots(w).forEach(function (s) { if (!own(first, s)) first[s] = w.was[s]; last[s] = w.now[s]; });
        });
        function run() {
          bad = {}; gone = [];
          wait = all.filter(function (w) {
            if (w.dead) return false;
            var v = w.at(d), clash = slots(w).filter(function (s) {
              if (v && !own(now, s)) now[s] = v[s];
              return !v || own(bad, s) || (v[s] !== w.was[s] && v[s] !== first[s] && v[s] !== last[s]);
            });
            if (!clash.length && w.f(d) !== false) return true;
            (clash.length ? clash : slots(w)).forEach(function (s) { bad[s] = true; });
            gone.push(w);
            return false;
          });
          /* Present and then Absent waited, and Absent is let go: Present was only the way there */
          n = 0;
          wait.forEach(function (w) { if (w.key && gone.some(function (g) { return g.key === w.key && all.indexOf(g) > all.indexOf(w); })) { w.dead = true; n++; } });
          if (n) { d = q.read(); run(); }
        }
        run();
        off = bad;
        /* where the other tab stored the same there is nothing left to do: a later change over there is not this tab's to undo */
        wait.forEach(function (w) { w.open = !w.key; });
        do {
          n = 0;
          wait.forEach(function (w) {
            if (w.open || !slots(w).some(function (s) { return now[s] !== last[s] || own(open, s); })) return;
            w.open = true; n++; slots(w).forEach(function (s) { open[s] = true; });
          });
        } while (n);
        wait = wait.filter(function (w) { return w.open; });
        /* what is left was made on what was stored before all of them, also when a step on the way is gone; where the other tab
           stored what is wanted here, on that */
        open = {};
        wait.forEach(function (w) { slots(w).forEach(function (s) { if (!own(open, s)) { open[s] = true; w.was[s] = now[s] === last[s] ? now[s] : first[s]; } }); });
        /* of several changes of one thing only the last is said, and none when that one is done */
        gone = gone.filter(function (w) { return w.what && !all.some(function (x) { return x.key === w.key && all.indexOf(x) > all.indexOf(w); }); });
        if (gone.length && q.lost) q.lost(gone);
        return d;
      },
      make: function (d, c) {
        var at = c.at || function () { return {}; }, was = at(d), slots = Object.keys(was || {});
        if (!was || slots.some(function (s) { return own(off, s); }) || c.f(d) === false) return false;
        wait.push({ f: c.f, at: at, what: c.what || '', bulk: c.bulk || '', key: slots[0] || '', was: was, now: at(d) });
        return true;
      },
      write: function (d) { var ok = q.write(d); if (ok) wait = []; return ok; },
      waiting: function () { return wait.length > 0; }
    };
  }
  /* list = [{ what, bulk }]. The students of one press are named, or counted when more than three */
  function notKept(list) {
    var t = [];
    list.forEach(function (x) {
      var n = x.bulk ? list.filter(function (y) { return y.bulk === x.bulk; }).length : 1, w = n > 3 ? n + ' students of ' + x.bulk : x.what;
      if (n < 4 || t.indexOf(w) === -1) t.push(w);
    });
    return 'Not kept, because ' + (list.length === 1 ? 'this was' : 'these were') + ' changed in another tab: ' + t.join('; ').replace(/\.$/, '') + '.';
  }
  function whenUp(run) {
    var down = false, due = false, limit = 0, up = 0;
    function go() { clearTimeout(limit); clearTimeout(up); down = false; if (due) { due = false; run(); } }
    /* the click comes after the finger or the key is up */
    function ended() { if (!down) return; clearTimeout(up); up = setTimeout(go, 50); }
    ['pointerdown', 'keydown'].forEach(function (t) { window.addEventListener(t, function () { down = true; clearTimeout(up); }, true); });
    ['pointerup', 'pointercancel', 'keyup', 'blur'].forEach(function (t) { window.addEventListener(t, function (e) { if (t !== 'blur' || e.target === window) ended(); }, true); });
    return function () {
      if (!down) { run(); return; }
      if (!due) { due = true; limit = setTimeout(go, 1000); }
    };
  }

  /* ---- the words, apart from the drawing, so a test can read them ---- */
  function what(h) {
    if (h && typeof h.say === 'string') return h.say;
    function n(x, one, many) { return x ? x + ' ' + (x === 1 ? one : many) : ''; }
    return [n(h.marks, 'mark', 'marks'), n(h.lunches, 'lunch choice', 'lunch choices')].filter(Boolean).join(' and ');
  }
  function sum(list) { return list.reduce(function (t, h) { return { marks: t.marks + (h.marks || 0), lunches: t.lunches + (h.lunches || 0) }; }, { marks: 0, lunches: 0 }); }
  function words(q, same) {
    var p = q.plan, P = p.pairs, L = p.leaving, on = P.filter(function (x) { return same && same[x.id]; });
    var hold = function (x) { return p.held[x.id]; }, first = P[0] || {};
    var gone = P.filter(function (x) { return x.kind === 'new'; }).map(function (x) { return { id: x.id, name: x.from }; }).concat(L);
    var off = gone.filter(function (x) { return !same || !same[x.id]; });
    var away = q.roster ? ' not on the roster any more.' : ' not in the names you typed.', back = q.roster ? 'on the roster again' : 'typed again';
    var o = { title: '', text: '', head: '', left: '', buttons: [] };
    function count(n) { return n + (n === 1 ? ' student is' : ' students are'); }
    if (gone.length === 1 && P.length + L.length === 1) o.title = gone[0].name + ' is' + away + ' Keep ' + what(hold(gone[0])) + '?';
    else if (!P.length) { o.title = count(L.length) + away; o.text = 'Together they have ' + what(sum(L.map(hold))) + '.'; }
    else if (!L.length) o.title = P.every(function (x) { return x.kind === 'again'; }) ? (P.length === 1 ? 'Is this the same ' + first.from + '?' : 'Are these the same students?') : 'Same student, new name?';
    else { o.title = q.roster ? 'The roster has changed' : 'The names have changed'; o.left = count(L.length) + away; }
    if (P.length && o.title !== 'Same student, new name?' && first.kind !== 'again') o.head = 'Same student, new name?';
    else if (P.length && L.length) o.head = 'Same student?';
    if (P.length) o.text = P.length === 1 ? 'Tick it only if this is the same student. If not, the marks stay with ' + first.from + '.'
      : 'Tick only the ones that are the same student. The other marks stay with the old name.';
    if (q.full) o.text += (o.text ? ' ' : '') + 'There is no room to keep everybody.';
    o.pairs = P.map(function (x) { return x.kind === 'again' ? x.from + ', ' + back + (sameWords(x.from, x.to.name) && norm(x.from) !== norm(x.to.name) ? ' as ' + x.to.name : '') + ' (' + what(hold(x)) + ')' : x.from + ' → ' + x.to.name + ' (' + what(hold(x)) + ')'; });
    o.lines = P.length + L.length > 1 ? L.map(function (x) { return x.name + ': ' + what(hold(x)); }) : [];
    var keep = !P.length ? (L.length === 1 ? 'Keep' : 'Keep all ' + L.length)
      : on.length ? 'Move ' + (P.length === 1 ? what(hold(on[0])) + ' to ' + (on[0].kind === 'again' ? 'this ' : '') + on[0].to.name : 'the marks of ' + (on.length === P.length ? 'all ' : '') + on.length) + (on.length < P.length || L.length ? ', keep the others' : '')
      : gone.length === 1 && P.length + L.length === 1 ? 'Keep' : L.length ? 'Keep everybody' : 'Not the same: keep apart';
    o.buttons.push(['keep', keep]);
    if (off.length) {
      var w = what(sum(off.map(hold)));
      o.buttons.push(['remove', (on.length ? 'Move the ticked, remove ' : 'Remove ') + (off.length === 1 ? off[0].name : P.length ? 'the ' + off.length + ' not on the roster' : off.length === 2 ? 'both' : 'all ' + off.length) + ' and ' + w]);
    }
    o.buttons.push(['cancel', 'Cancel']);
    return o;
  }

  /* ---- the drawing ---- */
  var CSS = '#leaveAsk { margin: auto; width: min(34rem, calc(100vw - 24px)); max-height: calc(100vh - 24px); max-height: calc(100dvh - 24px); overflow: auto; box-sizing: border-box;' +
    ' background: var(--card); color: var(--ink); border: 1px solid var(--line-strong); border-radius: 12px; padding: 1rem 1.1rem; }' +
    '#leaveAsk[open] { display: flex; flex-direction: column; }' +
    '#leaveAsk [hidden] { display: none !important; }' +
    '#leaveAsk::backdrop { background: rgba(0, 0, 0, .55); }' +
    '#leaveAsk h2 { margin: 0 0 .5rem; font-size: 1.15rem; overflow-wrap: anywhere; }' +
    '#leaveAsk h3 { margin: .2rem 0 .3rem; font-size: 1rem; }' +
    '#leaveAsk p { margin: 0 0 .7rem; overflow-wrap: anywhere; }' +
    '#leaveAsk .la-why { font-weight: 700; }' +
    '#leaveAsk .la-scroll { flex: 0 1 auto; min-height: 5.5rem; overflow: auto; margin: 0 0 .5rem; }' +
    '#leaveAsk .la-scroll.la-short { min-height: 0; flex-shrink: 0; }' +
    '#leaveAsk .la-more { margin: 0 0 .6rem; font-size: .9rem; color: var(--muted); }' +
    '#leaveAsk ul { margin: 0 0 .5rem; padding: 0; list-style: none; }' +
    '#leaveAsk li { overflow-wrap: anywhere; padding: .1rem 0; }' +
    '#leaveAsk label { display: flex; gap: .6rem; align-items: flex-start; margin: 0; padding: .35rem .2rem; font-weight: 400; font-size: 1rem; cursor: pointer; }' +
    '#leaveAsk label span { min-width: 0; overflow-wrap: anywhere; }' +
    '#leaveAsk input[type="checkbox"] { flex: none; width: 1.25rem; height: 1.25rem; margin: .1rem 0 0; accent-color: var(--accent); }' +
    '#leaveAsk .la-all { border-bottom: 1px solid var(--line); font-weight: 600; }' +
    '#leaveAsk .la-pick { display: block; margin: 0 0 .7rem; padding: 0; font-weight: 600; cursor: default; }' +
    '#leaveAsk select { display: block; width: 100%; max-width: 100%; margin: .3rem 0 0; padding: .5rem; font: inherit; font-weight: 400; color: var(--ink); background: var(--card); border: 1px solid var(--line-strong); border-radius: 6px; text-overflow: ellipsis; }' +
    '#leaveAsk .la-form { margin: 0; padding: 0; }' +
    '#leaveAsk input[type="text"] { display: block; box-sizing: border-box; width: 100%; margin: 0 0 .9rem; padding: .55rem .6rem; font: inherit; font-size: 1rem; color: var(--ink); background: var(--card); border: 1px solid var(--line-strong); border-radius: 6px; }' +
    '#leaveAsk .la-form select { margin: 0 0 .9rem; font-size: 1rem; }' +
    /* above the keyboard of a phone */
    '@media (max-width: 700px), (max-height: 520px) { #leaveAsk.la-typed { margin-top: 12px; } }' +
    '#leaveAsk .la-hint { font-size: .9rem; color: var(--muted); }' +
    '#leaveAsk .la-btns button:disabled { opacity: .55; cursor: default; }' +
    '#leaveAsk .la-btns { display: grid; gap: .5rem; flex: none; }' +
    '#leaveAsk .la-btns button { width: 100%; margin: 0; text-align: left; white-space: normal; overflow-wrap: anywhere; font-size: .95rem; padding: .6rem .8rem; }' +
    '#leaveAsk .la-btns button[data-answer="remove"] { background: var(--card); color: var(--err); border-color: var(--err); }' +
    '#leaveAsk .la-btns button[data-answer="remove"]:hover { background: var(--err); color: var(--status-ink); }' +
    '#leaveAsk button:focus-visible, #leaveAsk input:focus-visible, #leaveAsk select:focus-visible, #leaveAsk .la-scroll:focus-visible { outline: 3px solid var(--accent-2); outline-offset: 2px; }' +
    '#leaveAsk .la-scroll:focus-visible { outline-offset: -3px; }' +
    '[data-ask-rest]:focus { outline: none; } [data-ask-rest]:focus-visible { outline: 3px solid var(--accent-2, currentColor); outline-offset: 2px; }' +
    '#leaveTold { position: fixed; z-index: 2147483000; box-sizing: border-box; width: max-content; max-width: min(30rem, calc(100vw - 24px)); padding: .55rem 1rem; pointer-events: none;' +
    ' background: var(--ink, #16222E); color: var(--card, #fff); border: 1px solid var(--card, #fff); border-radius: 10px; box-shadow: 0 6px 18px rgba(0, 0, 0, .3); font-weight: 600; font-size: .95rem; line-height: 1.35; text-align: center; overflow-wrap: anywhere; }' +
    '#leaveHeard { position: fixed; left: 0; top: 0; width: 1px; height: 1px; margin: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }' +
    '@media print { #leaveAsk, #leaveAsk[open], #leaveTold, #leaveHeard { display: none !important; } }' +
    '@media (max-height: 480px) { #leaveAsk { padding: .7rem .9rem; } #leaveAsk h2 { font-size: 1rem; margin-bottom: .3rem; } #leaveAsk p { margin-bottom: .4rem; } #leaveAsk .la-btns { gap: .35rem; } #leaveAsk .la-btns button { padding: .45rem .7rem; } }';

  /* ---- one question at a time ---- */
  var next = [];
  function turn(run) { var d = document.getElementById('leaveAsk'); if (d && d.open) next.push(run); else run(); }
  function ended(done) { try { done(); } finally { if (next.length) { var run = next.shift(); turn(run); } } }

  /* Where the focus was when a question opened, for the time after the answer: the page may have drawn that button again, or taken it away
     with what was removed. Then the same button; else the button of the same kind on the next item, or the last one, because that one only
     asks as well; else something that does nothing: the heading or the list of that part. Never another button: the next Space or Enter
     would press it (it unlinked a roster and made groups, AI-509). */
  var kept = null;      // while an answer is carried out: a question that it leads to gives the focus back where this one would have
  function shown(n) { return !!n && n.isConnected && n.getClientRects().length > 0 && (!n.checkVisibility || n.checkVisibility()) && (!document.fullscreenElement || document.fullscreenElement.contains(n)); }
  function can(n) { return shown(n) && !n.disabled; }
  function list(sel, x) { return Array.prototype.slice.call((x || document).querySelectorAll(sel)); }
  /* the data- attributes of a button in a list; of 'del|a1' only the 'del'. A button with an id is the only one of its kind */
  function kindOf(x) {
    return x.id ? '' : x.tagName + Array.prototype.filter.call(x.attributes, function (t) { return t.name.indexOf('data-') === 0; }).map(function (t) { return ' ' + t.name + (t.value.indexOf('|') > 0 ? '=' + t.value.split('|')[0] : ''); }).sort().join('');
  }
  function alike(kind, tag) { return kind.indexOf(' data-') === -1 ? [] : list(tag).filter(function (x) { return kindOf(x) === kind && !x.closest('#leaveAsk'); }); }
  function heads(x) { return list('h1, h2, h3, h4, .card-title', x).filter(function (h) { return !h.closest('summary, button, a, label, dialog'); }); }
  function place() {
    var a = document.activeElement;
    if (!a || a === document.body || !a.closest || a.closest('#leaveAsk')) return kept || function () {};
    var marks = Array.prototype.filter.call(a.attributes, function (x) { return x.name.indexOf('data-') === 0; }).map(function (x) { return '[' + x.name + '="' + quoted(x.value) + '"]'; }).join('');
    var kind = kindOf(a), at = alike(kind, a.tagName).indexOf(a), up = [];
    var over = heads().filter(function (h) { return h.compareDocumentPosition(a) & 4; }).reverse();      // the nearest one above it first
    for (var u = a.parentElement; u && u !== document.body; u = u.parentElement) up.push(u);
    function same() {
      if (can(a)) return a;
      if (a.id) return can(document.getElementById(a.id)) ? document.getElementById(a.id) : null;
      return marks ? list(a.tagName + marks).filter(can)[0] : null;
    }
    function next() { var l = alike(kind, a.tagName).filter(can); return at === -1 ? null : l[Math.min(at, l.length - 1)]; }
    function still() {
      var inner = null;
      for (var i = 0; i < up.length; i++) {
        if (!shown(up[i])) continue;
        var h = over.filter(function (x) { return up[i].contains(x) && shown(x); })[0] || heads(up[i]).filter(shown)[0];
        if (h || up[i].tagName === 'DETAILS' && inner) return h || inner;
        inner = up[i];
      }
      return inner;
    }
    function back() {
      var now = document.activeElement;
      if (now && now !== document.body && can(now)) return;
      [same, next].some(function (f) { var to = f(); if (to) go(to); return !!to && document.activeElement === to; }) || rest(still());
    }
    return function () { back(); setTimeout(back, 120); };
  }
  /* seen by who uses the keyboard; the page does not jump for a mouse */
  function go(n) { n.focus({ preventScroll: true }); if (n.matches(':focus-visible')) n.scrollIntoView({ block: 'nearest' }); }
  function rest(n) {
    if (!n) return;
    if (!n.hasAttribute('tabindex')) {
      n.tabIndex = -1;
      n.addEventListener('blur', function off() { if (document.activeElement === n) return; n.removeEventListener('blur', off); n.removeAttribute('tabindex'); n.removeAttribute('data-ask-rest'); });
    }
    n.setAttribute('data-ask-rest', ''); go(n);
  }
  /* The answer is carried out, then the focus finds its place. A key that is still held down from the answer presses nothing there. */
  function finish(back, done) {
    var was = kept;
    function off() { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); }
    function up(e) { if (e.key === 'Enter' || e.key === ' ') off(); }      // the last letter of a name can come up after Enter went down
    function down(e) { if (e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopImmediatePropagation(); } else off(); }
    window.addEventListener('keydown', down, true); window.addEventListener('keyup', up, true);
    kept = back;
    try { done(); } finally { kept = was; }
    back();
  }
  function quoted(v) { return String(v).replace(/["\\]/g, '\\$&').replace(/\n/g, '\\a '); }

  function node(tag, text, cls) { var n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; }

  function css() { if (!document.getElementById('leaveAskCss')) { var st = node('style', CSS); st.id = 'leaveAskCss'; document.head.appendChild(st); } }

  /* The second half of a double tap: within 400 ms of the tap that opened the box, and where that one was, about a finger's width. The same
     finger cannot mean both. By time alone every quick tap on a button was lost. A mouse stays nearly still, and its own count of a double click holds too.
     A tap that ANSWERED the box before (`opener.box`) is a tap of its own here once the finger was up for LIFT: note, then Apply (008). */
  var FINGER = 40, HAND = 8, MOMENT = 400, LIFT = 250, tapped = null, down = null, shut = null, dead = false;
  function inBox(e) { return !!(e.target && e.target.closest && e.target.closest('#leaveAsk')); }
  /* a click says in Chrome alone what made it; the press before it does everywhere */
  function byMouse(e) { var t = down && down.type || e.pointerType; return t !== 'touch' && t !== 'pen'; }
  function near(e, t) { return Math.hypot(e.screenX - t.x, e.screenY - t.y) < (byMouse(e) ? HAND : FINGER); }
  function begun(e, t) { return (down && down.at >= t.at ? down.at : e.timeStamp) - t.at; }      // ms from the end of tap t to the beginning of this one
  /* after the answer: the same place, on the page that lies there now */
  function spent(e) { return !!shut && !inBox(e) && begun(e, shut) < MOMENT && near(e, shut); }
  function swallow(e) { e.preventDefault(); e.stopImmediatePropagation(); }
  if (root.document) {
    root.addEventListener('pointerdown', function (e) { if (!e.isTrusted) return; down = { at: e.timeStamp, type: e.pointerType }; dead = spent(e); if (dead) swallow(e); }, true);
    ['mousedown', 'dblclick'].forEach(function (t) { root.addEventListener(t, function (e) { if (e.isTrusted && dead && !inBox(e)) swallow(e); }, true); });      // a list would open, a field take the focus
    root.addEventListener('click', function (e) {
      if (!e.isTrusted) { tapped = null; return; }
      if (!e.detail) return;
      if (!inBox(e) && (dead || spent(e))) { swallow(e); return; }
      tapped = { x: e.screenX, y: e.screenY, at: e.timeStamp, box: inBox(e) };
    }, true);
    root.addEventListener('keydown', function () { tapped = null; }, true);      // a box that a key opens was opened by no tap
  }
  /* For a page with a box of its own (006): called in the press that opens or closes it, it keeps the second half of a double tap off what lies there then. */
  function guard() { shut = tapped; dead = false; }
  function again(e, opener) {
    var asked = opener && opener.box && !e.currentTarget.querySelector('.la-why') && !e.target.closest('[data-answer="remove"]');
    if (asked && begun(e, opener) > LIFT) return false;
    if (byMouse(e) && e.detail > 1) return true;
    return !!opener && !!e.detail && e.timeStamp - opener.at < MOMENT && near(e, opener);
  }

  /* The empty dialog: { dlg, title, para(text, cls), show(focus, fit), close() }. closed() is called once, when it goes by
     Escape or by itself. */
  function frame(title, closed) {
    var old = document.getElementById('leaveAsk'), dlg = node('dialog'), h = node('h2', title), told = [], over = false, fit = null;
    if (old) old.remove();
    var opener = tapped;
    css(); ears();
    dlg.id = 'leaveAsk'; h.id = 'leaveAskTitle'; dlg.appendChild(h); dlg.setAttribute('aria-labelledby', h.id);
    function close() {
      if (over) return false;
      over = true;
      shut = tapped && tapped.box ? tapped : null;      // by a key, or by itself: no tap
      if (fit) window.removeEventListener('resize', fit);
      if (dlg.open) dlg.close();      // gives the focus back to the button that asked
      dlg.remove();
      return true;
    }
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); closed(); });
    dlg.addEventListener('close', function () { closed(); });
    dlg.addEventListener('click', function (e) { if (again(e, opener)) { e.preventDefault(); e.stopPropagation(); } }, true);
    dlg.addEventListener('keydown', function (e) { e.stopPropagation(); });      // the keys of the page (a stage, an overlay) rest
    return {
      dlg: dlg, title: h, close: close,
      para: function (t, cls) { var p = node('p', t, cls); p.id = 'leaveAskP' + told.length; told.push(p.id); dlg.appendChild(p); },
      show: function (focus, f) {
        if (told.length) dlg.setAttribute('aria-describedby', told.join(' '));
        document.body.appendChild(dlg); dlg.showModal();
        fit = f; fit(); window.addEventListener('resize', fit);
        focus.focus();
      }
    };
  }

  /* read(ticks) -> { title, text, head, pairs, left, lines, buttons }; done(answer, ticks) */
  function open(q, done) { turn(function () { openNow(q, done); }); }
  function openNow(q, done) {
    var ticks = {}, w = q.read(ticks), boxes = [], all = null, box = frame(w.title, function () { answer('cancel'); }), dlg = box.dlg, h = box.title;
    if (q.why) box.para(q.why, 'la-why');
    if (w.text) box.para(w.text);
    var pairs = w.pairs || [], lines = w.lines || [], n = pairs.length + lines.length, scroll = null, more = null;
    if (n) {
      scroll = node('div', '', 'la-scroll');
      if (pairs.length) {
        var g = node('div'); g.setAttribute('role', 'group');
        if (w.head) { var h3 = node('h3', w.head); h3.id = 'leaveAskHead'; g.appendChild(h3); g.setAttribute('aria-labelledby', h3.id); } else g.setAttribute('aria-labelledby', h.id);
        var tick = function (text, cls, change) {
          var l = node('label', '', cls), b = node('input'); b.type = 'checkbox'; b.autocomplete = 'off';
          b.addEventListener('change', function () { change(b.checked); if (all) all.checked = boxes.every(function (x) { return x.checked; }); label(); });
          l.appendChild(b); l.appendChild(node('span', text)); g.appendChild(l); return b;
        };
        if (pairs.length > 5) all = tick('Tick all', 'la-all', function (on) { boxes.forEach(function (b, i) { b.checked = on; ticks[q.ids[i]] = on; }); });
        pairs.forEach(function (t, i) { boxes.push(tick(t, '', function (on) { ticks[q.ids[i]] = on; })); });
        scroll.appendChild(g);
      }
      if (lines.length) {
        if (w.left) scroll.appendChild(node('h3', w.left));
        var ul = node('ul'); lines.forEach(function (t) { ul.appendChild(node('li', t)); }); scroll.appendChild(ul);
      }
      dlg.appendChild(scroll);
      more = node('p', n + ' names, scroll to see all', 'la-more'); more.hidden = true; dlg.appendChild(more);
    }
    var row = node('div', '', 'la-btns'), btn = {};
    function answer(a) { if (box.close()) ended(function () { done(a, ticks); }); }
    ['keep', 'show', 'remove', 'cancel'].forEach(function (a) {
      var b = node('button', '', a === q.safe ? '' : 'secondary'); b.type = 'button'; b.setAttribute('data-answer', a); btn[a] = b;
      b.addEventListener('click', function () { answer(a); });
    });
    if (q.plain) heldKey(dlg);
    (q.safe === 'cancel' ? ['cancel', 'show', 'keep', 'remove'] : ['keep', 'show', 'remove', 'cancel']).forEach(function (a) { row.appendChild(btn[a]); });
    function label() {
      var now = {}; q.read(ticks).buttons.forEach(function (b) { now[b[0]] = b[1]; });
      Object.keys(btn).forEach(function (a) { btn[a].hidden = !now[a]; if (now[a]) btn[a].textContent = now[a]; });
    }
    function fit() {
      if (!scroll) return;
      scroll.classList.toggle('la-short', n < 4);
      if (n < 4 && dlg.scrollHeight > dlg.clientHeight + 1) scroll.classList.remove('la-short');      // three long names on a phone: the buttons stay in sight
      more.hidden = true;
      var over = scroll.scrollHeight > scroll.clientHeight + 1;
      more.hidden = !over || n < 2;
      if (over && lines.length) { scroll.tabIndex = 0; scroll.setAttribute('role', 'group'); scroll.setAttribute('aria-label', n + ' names'); }
    }
    label();
    dlg.appendChild(row);
    box.show(btn[q.safe], fit);
  }

  /* people = pick() with { id, label } in it;  read(id, other) -> joinWords() */
  function openSame(q, done) { turn(function () { openSameNow(q, done); }); }
  function openSameNow(q, done) {
    var box = frame('Which student is ' + q.name + '?', function () { answer(null); }), dlg = box.dlg, other = false;
    if (q.why) box.para(q.why, 'la-why');
    box.para(q.name + ' is not on the roster and has ' + what(q.held) + '.');
    var l = node('label', 'Same student as', 'la-pick'), sel = node('select'), none = node('option', 'Choose a student\u2026');
    none.value = ''; sel.id = 'leaveAskPick'; sel.autocomplete = 'off'; sel.appendChild(none);
    [['Likely', q.people.likely], [q.people.likely.length ? 'Everybody else in the class' : '', q.people.rest]].forEach(function (g) {
      if (!g[1].length) return;
      var to = g[0] ? node('optgroup') : sel;
      if (g[0]) { to.label = g[0]; sel.appendChild(to); }
      g[1].forEach(function (s) { var o = node('option', s.label); o.value = s.id; to.appendChild(o); });
    });
    l.appendChild(sel); dlg.appendChild(l);
    if (q.hint) dlg.appendChild(node('p', q.hint, 'la-hint'));
    var said = node('div'), text = node('p'), scroll = node('div', '', 'la-scroll'), ul = node('ul'), more = node('p', '', 'la-more');
    said.setAttribute('role', 'status'); text.hidden = true; said.appendChild(text); scroll.appendChild(ul);
    var tl = node('label'), tick = node('input'), tt = node('span'); tick.type = 'checkbox'; tick.autocomplete = 'off'; tl.appendChild(tick); tl.appendChild(tt);
    var row = node('div', '', 'la-btns'), go = node('button'), no = node('button', 'Cancel', 'secondary');
    go.type = no.type = 'button'; go.setAttribute('data-answer', 'move'); no.setAttribute('data-answer', 'cancel');
    [said, scroll, more, tl, row].forEach(function (n) { dlg.appendChild(n); }); row.appendChild(go); row.appendChild(no);
    function answer(a) { if (box.close()) ended(function () { done(a); }); }
    function draw() {
      var w = sel.value ? q.read(sel.value, other) : null;
      text.hidden = !w; text.textContent = w ? w.text : '';
      ul.textContent = ''; (w ? w.lines : []).forEach(function (t) { ul.appendChild(node('li', t)); });
      scroll.hidden = !w || !w.lines.length;
      tl.hidden = !w || !w.tick; tt.textContent = w ? w.tick : '';
      go.disabled = !w; go.textContent = w ? w.button : 'Move ' + what(q.held);
      more.textContent = (w ? w.lines.length : 0) + ' lines, scroll to see all';
      fit();
    }
    function fit() {
      var n = ul.childNodes.length;
      scroll.classList.toggle('la-short', n < 4);
      more.hidden = true;
      more.hidden = scroll.hidden || scroll.scrollHeight <= scroll.clientHeight + 1 || n < 2;
      if (more.hidden) { scroll.removeAttribute('tabindex'); scroll.removeAttribute('role'); scroll.removeAttribute('aria-label'); }
      else { scroll.tabIndex = 0; scroll.setAttribute('role', 'group'); scroll.setAttribute('aria-label', n + ' lines'); }
    }
    sel.addEventListener('change', function () { other = tick.checked = false; draw(); });
    tick.addEventListener('change', function () { other = tick.checked; draw(); });
    go.addEventListener('click', function () { if (!sel.value) return; answer({ to: sel.value, other: other }); });
    no.addEventListener('click', function () { answer(null); });
    draw();
    box.show(sel, fit);
  }

  /* ---- instead of confirm() and prompt() ---- */
  function heldKey(dlg) {
    dlg.addEventListener('keydown', function (e) { if (e.repeat && (e.key === 'Enter' || e.key === ' ' && e.target.tagName === 'BUTTON')) e.preventDefault(); }, true);
  }
  function sure(q, done) {
    turn(function () {
      var back = place();
      openNow({ why: q.why, plain: true, safe: q.del ? 'cancel' : 'keep', ids: [], read: function () {
        return { title: q.title, text: q.text || '', buttons: q.del ? [['cancel', 'Cancel'], ['remove', q.yes]] : [['keep', q.yes], ['cancel', 'Cancel']] };
      } }, function (a) { finish(back, function () { done(a !== 'cancel'); }); });
      document.getElementById('leaveAsk').setAttribute('data-ask', 'sure');
    });
  }
  var CHANGED = 'Something was changed in another tab meanwhile, so nothing was done yet. Please look again.';
  function sureOf(read, then, o, why) {
    var q = read(), was = JSON.stringify(q);
    if (!q) { if (o && o.none) o.none(!!why); return; }
    sure(Object.assign({}, q, { why: why }), function (yes) {
      if (!yes) { if (o && o.no) o.no(); return; }
      var now = read();
      if (JSON.stringify(now) === was) then(); else if (now) sureOf(read, then, o, CHANGED); else if (o && o.none) o.none(true);
    });
  }
  function askText(q, done) {
    turn(function () {
      var back = place(), box = frame(q.title, function () { answer(null); }), dlg = box.dlg, form = node('form', '', 'la-form'), row = node('div', '', 'la-btns');
      var field = node(q.choices ? 'select' : 'input'), go = node('button', q.yes || 'OK'), no = node('button', q.none || 'Cancel', 'secondary');
      if (q.why) box.para(q.why, 'la-why');
      if (q.text) box.para(q.text);
      if (q.choices) q.choices.forEach(function (c) { var o = node('option', c); o.value = c; field.appendChild(o); });
      else { field.type = 'text'; field.setAttribute('enterkeyhint', 'done'); }
      if (q.value) field.value = q.value;
      field.id = 'leaveAskText'; field.autocomplete = 'off'; field.setAttribute('aria-labelledby', box.title.id);
      go.type = 'submit'; no.type = 'button'; go.setAttribute('data-answer', 'keep'); no.setAttribute('data-answer', q.none ? 'none' : 'cancel');
      function answer(v) { if (box.close()) ended(function () { finish(back, function () { done(v); }); }); }
      form.addEventListener('submit', function (e) { e.preventDefault(); answer(field.value); });
      no.addEventListener('click', function () { answer(q.none ? '' : null); });
      row.appendChild(go); row.appendChild(no);
      if (q.none) {      // a touch screen has no Escape: the way back is a button too
        var way = node('button', 'Cancel', 'secondary'); way.type = 'button'; way.setAttribute('data-answer', 'cancel');
        way.addEventListener('click', function () { answer(null); });
        row.appendChild(way);
      }
      form.appendChild(field); form.appendChild(row); dlg.appendChild(form);
      dlg.classList.add('la-typed'); dlg.setAttribute('data-ask', 'text'); heldKey(dlg);
      box.show(field, function () {});
      if (field.select) field.select();
    });
  }

  /* ---- a press that did nothing ----
     The bar is only seen; what a screen reader hears is a line of its own that is there before anything is said in it. */
  var telling = 0;
  function ears() {
    var n = document.getElementById('leaveHeard');
    if (!n) { n = node('p'); n.id = 'leaveHeard'; n.setAttribute('role', 'status'); document.body.appendChild(n); }
    return n;
  }
  function tell(text) {
    var old = document.getElementById('leaveTold'), heard = ears();
    clearTimeout(telling); if (old) old.remove(); heard.textContent = '';
    if (!text) return;
    css();
    var bar = node('div', text); bar.id = 'leaveTold'; bar.setAttribute('aria-hidden', 'true');
    (document.fullscreenElement || document.body).appendChild(bar); edge(bar);
    telling = setTimeout(function () { heard.textContent = text; telling = setTimeout(function () { tell(''); }, 6000); }, 150);      // after the focus has gone back
  }
  /* at the bottom or the top, in the middle or a corner: where the least of any button lies under it. A press goes through it all the same */
  function edge(bar) {
    var w = document.documentElement.clientWidth, h = root.innerHeight, r = bar.getBoundingClientRect(), best = null;
    var under = list('button, a, input, select, textarea, summary, label, [tabindex], [role="button"], .student-card').filter(shown).map(function (n) { return n.getBoundingClientRect(); });
    [h - r.height - 12, 12].forEach(function (y) {
      [(w - r.width) / 2, 12, w - r.width - 12].forEach(function (x) {
        var n = under.reduce(function (t, u) { return t + Math.max(0, Math.min(u.right, x + r.width) - Math.max(u.left, x)) * Math.max(0, Math.min(u.bottom, y + r.height) - Math.max(u.top, y)); }, 0);
        if (!best || n < best.n) best = { n: n, x: x, y: y };
      });
    });
    bar.style.left = best.x + 'px'; bar.style.top = best.y + 'px';
  }
  function pickClass(q) {
    q.select.addEventListener('change', function () {
      var name = q.select.value, on = q.now();
      if (q.names().indexOf(name) !== -1) { q.open(name); return; }
      if (q.names().indexOf(on) === -1) q.gone();
      q.refresh();
      tell('\u201c' + name + '\u201d was renamed or deleted in another tab. ' + (q.now() === on ? 'This is still' : 'This is') + ' \u201c' + q.now() + '\u201d.');
    });
  }

  root.LeaveAsk = {
    CHANGED: CHANGED, sure: sure, sureOf: sureOf, askText: askText, tell: tell, pickClass: pickClass, guard: guard,
    hub: { had: had, put: putLines, clean: clean, store: store, reader: reader, now: now, told: told, loose: loose, restored: restored, marks: marks, hash: hash, mark: mark, keep: keep, room: room, idle: idle, joined: joined, hasSpent: hasSpent },
    wordsKey: wordsKey, sameWords: sameWords, plan: plan, settle: settle, shift: shift, seal: seal, what: what, words: words,
    pick: pick, labels: labels, join: join, joinWords: joinWords, keeper: keeper, notKept: notKept, whenUp: whenUp, askSame: openSame, askList: open,
    ask: function (q, done) {
      var p = q.plan, full = !!settle(p, {}, 'x', q.max).full;
      function fits(a) { return !settle(p, a, 'x', q.max).full; }
      open({
        why: q.why, safe: full ? 'cancel' : 'keep', ids: p.pairs.map(function (x) { return x.id; }),
        read: function (t) {
          var w = words({ roster: q.roster, plan: p, full: full }, t);
          if (full) w.buttons = w.buttons.filter(function (b) { return b[0] === 'cancel' || fits({ same: t, remove: b[0] === 'remove' }); });
          return w;
        }
      }, function (a, t) { done(a === 'cancel' ? null : { same: t, remove: a === 'remove' }); });
    },
    askRemove: function (q, done) {
      var w = what(q.held);
      open({ why: q.why, safe: 'cancel', ids: [], read: function () {
        return { title: 'Remove ' + q.name + ' and ' + w + '?', text: 'This cannot be undone.', buttons: [['cancel', 'Cancel'], ['remove', 'Remove ' + q.name + ' and ' + w]] };
      } }, function (a) { done(a === 'remove'); });
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
