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
 *     -> { next, pairs, leaving, stay, gone, carry, added, held: { id: what it held } }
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
 * a double click on the button that opened this is ignored. All text goes in with textContent. */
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
    var out = { next: q.next.slice(), pairs: [], leaving: [], stay: [], gone: [], carry: {}, added: 0, held: held };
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
    q.old.forEach(function (s) {
      if (on(s)) return;
      var t = nextBy[s.id], a = again(s);
      if (!s.kept && a && q.firstIds && q.firstIds(s.id)) { out.carry[s.id] = a.id; delete arrivals[a.id]; return; }
      if (!has(held[s.id])) { if (!t) (s.kept ? out.stay : out.gone).push(s.kept ? s : s.id); return; }
      if (a) pair(s, a, 'again');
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

  /* ---- the words, apart from the drawing, so a test can read them ---- */
  function what(h) {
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
  var CSS = '#leaveAsk { width: min(34rem, calc(100vw - 24px)); max-height: calc(100vh - 24px); max-height: calc(100dvh - 24px); overflow: auto; box-sizing: border-box;' +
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
    '#leaveAsk .la-btns { display: grid; gap: .5rem; flex: none; }' +
    '#leaveAsk .la-btns button { width: 100%; text-align: left; white-space: normal; overflow-wrap: anywhere; font-size: .95rem; padding: .6rem .8rem; }' +
    '#leaveAsk .la-btns button[data-answer="remove"] { background: var(--card); color: var(--err); border-color: var(--err); }' +
    '#leaveAsk .la-btns button[data-answer="remove"]:hover { background: var(--err); color: var(--status-ink); }' +
    '#leaveAsk button:focus-visible, #leaveAsk input:focus-visible, #leaveAsk .la-scroll:focus-visible { outline: 3px solid var(--accent-2); outline-offset: 2px; }' +
    '#leaveAsk .la-scroll:focus-visible { outline-offset: -3px; }';

  function node(tag, text, cls) { var n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; }

  /* read(ticks) -> { title, text, head, pairs, left, lines, buttons }; done(answer, ticks) */
  function open(q, done) {
    var ticks = {}, w = q.read(ticks), old = document.getElementById('leaveAsk'), answered = false, boxes = [], all = null;
    if (old) old.remove();
    if (!document.getElementById('leaveAskCss')) { var st = node('style', CSS); st.id = 'leaveAskCss'; document.head.appendChild(st); }
    var dlg = node('dialog'); dlg.id = 'leaveAsk';
    var h = node('h2', w.title), told = []; h.id = 'leaveAskTitle'; dlg.appendChild(h);
    function para(t, cls) { var p = node('p', t, cls); p.id = 'leaveAskP' + told.length; told.push(p.id); dlg.appendChild(p); }
    if (q.why) para(q.why, 'la-why');
    if (w.text) para(w.text);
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
    dlg.setAttribute('aria-labelledby', h.id); if (told.length) dlg.setAttribute('aria-describedby', told.join(' '));
    var row = node('div', '', 'la-btns'), btn = {};
    function answer(a) {
      if (answered) return;
      answered = true;
      window.removeEventListener('resize', fit);
      if (dlg.open) dlg.close();      // gives the focus back to the button that asked
      dlg.remove();
      done(a, ticks);
    }
    ['keep', 'remove', 'cancel'].forEach(function (a) {
      var b = node('button', '', a === q.safe ? '' : 'secondary'); b.type = 'button'; b.setAttribute('data-answer', a); btn[a] = b;
      b.addEventListener('click', function (e) { if (e.detail > 1) return; answer(a); });
    });
    (q.safe === 'cancel' ? ['cancel', 'keep', 'remove'] : ['keep', 'remove', 'cancel']).forEach(function (a) { row.appendChild(btn[a]); });
    function label() {
      var now = {}; q.read(ticks).buttons.forEach(function (b) { now[b[0]] = b[1]; });
      Object.keys(btn).forEach(function (a) { btn[a].hidden = !now[a]; if (now[a]) btn[a].textContent = now[a]; });
    }
    function fit() {
      if (!scroll) return;
      scroll.classList.toggle('la-short', n < 4);
      more.hidden = true;
      var over = scroll.scrollHeight > scroll.clientHeight + 1;
      more.hidden = !over || n < 2;
      if (over && lines.length) { scroll.tabIndex = 0; scroll.setAttribute('role', 'group'); scroll.setAttribute('aria-label', n + ' names'); }
    }
    label();
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); answer('cancel'); });
    dlg.addEventListener('close', function () { answer('cancel'); });
    dlg.appendChild(row);
    document.body.appendChild(dlg);
    dlg.showModal();
    fit(); window.addEventListener('resize', fit);
    btn[q.safe].focus();
  }

  root.LeaveAsk = {
    wordsKey: wordsKey, sameWords: sameWords, plan: plan, settle: settle, shift: shift, seal: seal, what: what, words: words,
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
