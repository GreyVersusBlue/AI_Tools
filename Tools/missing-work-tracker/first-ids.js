/* first-ids.js: window.FirstIds, the one question of 123 Attendance and 124 Missing-Work Tracker when a class that had only names
 * gets the ids of its roster (AI-506). Which records wait, and what an answer does, is in the two cores: waiting(section) and
 * answerWaiting(section, same). Here are the words and the drawing; the dialog is LeaveAsk's.
 *
 * WHY IT ASKS. A class made in the Name Picker is a list of names. If Tom Ek leaves and another Tom Ek is typed in before Class
 * Roster Hub gives the class its ids, everything stored is the same as in a class where nobody left. So nobody's marks go to the
 * student with the id unasked. The list is new at once and can be marked; the marks from before wait beside it, `ask` on each, and
 * the box on the page says so until the question is answered: also after a reload, and in another tab.
 *
 *   list = waiting(section): [{ id, from, to: { id, name }, gap, held, clash }]
 *   words(q, ticks) -> { title, text, head, pairs, lines, buttons }      q = { roster, list, day(key), say(value) }
 *   ask(q, done)       done(null) = not now, or done({ id: true }) for core.answerWaiting(): whoever is not in it is another student
 *   told(r)            the answer that was carried out, in words;  r = answerWaiting()'s
 *   show(node)         after 'Not now': the box is brought into the window
 *   maybe(list, st)    those of the list whose marks may be the student st's
 *   split(q)           whose marks reach q.min only together: while they wait, no list may say 'nobody' about them (below)
 *   note(at, lines, n, open)   sentences at the place where they belong, with the button to the question of n students
 *   box(node, q, open) draws the box, or hides it when nobody waits. q.also = one more sentence; open() = the button */
(function (root) {
  'use strict';
  var L = function () { return root.LeaveAsk; };

  function some(l) { return l.length < 3 ? l.join(' and ') : l.length > 6 ? l.slice(0, 5).join(', ') + ' and ' + (l.length - 5) + ' more' : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]; }
  /* where both have something for one day or assignment, the one made since the update stays */
  function clash(x, q) {
    return x.clash.map(function (c) {
      var lunch = c.kind === 'lunches';
      if (c.away) return 'the lunch of ' + q.day(c.key) + ', ' + q.say(c.value) + ', goes: marked absent that day';
      return 'for ' + q.day(c.key) + ' the newer ' + (lunch ? 'lunch' : 'mark') + ' stays, not ' + q.say(c.value);
    }).join('; ');
  }
  function line(x, q) {
    var other = !L().sameWords(x.from, x.to.name), c = clash(x, q);
    return x.from + (other ? ' → ' + x.to.name : '') + ' (' + L().what(x.held) + (c ? '; ' + c : '') + ')' +
      (x.gap && !other ? ': this name was off the list before' : '');
  }
  function words(q, ticks) {
    var l = q.list, n = l.length, on = l.filter(function (x) { return ticks[x.id]; }).length, first = l[0], b = [['cancel', 'Not now: keep the marks aside']];
    var doubt = l.filter(function (x) { return x.gap && !ticks[x.id]; }), sure = l.filter(function (x) { return !x.gap; });
    var o = {
      title: n === 1 ? 'Is this the same ' + first.from + '?' : 'Are these the same students?',
      text: 'Until now ' + (q.roster || 'this class') + ' was only a list of names here. If somebody left and another student with the same name came, this page could not see it. So it asks this once.',
      head: '', pairs: [], lines: []
    };
    if (n === 1) {
      o.lines = [line(first, q)];
      b.push(['show', 'Yes, the same student: move ' + L().what(first.held)], ['keep', 'No, another student: keep the marks apart']);
    } else {
      o.head = 'These have marks from before';
      o.pairs = l.map(function (x) { return line(x, q); });
      if (!doubt.length) b.push(['show', n === 2 ? 'Both are the same students' : 'All ' + n + ' are the same students']);
      else if (sure.length) b.push(['show', sure.length === 1 && n - doubt.length === 1 ? 'Only ' + sure[0].from + ' is the same student' : 'All but ' + some(doubt.map(function (x) { return x.from; })) + ' are the same students']);
      if (on < n) b.push(['keep', on ? 'Only the ' + on + ' ticked ' + (on === 1 ? 'is the same student' : 'are the same students') : (n === 2 ? 'Neither is' : 'None of them is') + ' the same student: keep the marks apart']);
    }
    o.buttons = b;
    return o;
  }
  function ask(q, done) {
    L().askList({ why: q.why, safe: 'cancel', ids: q.list.map(function (x) { return x.id; }), read: function (t) { return words(q, t); } }, function (a, t) {
      if (a === 'cancel') { done(null); return; }
      var same = {};
      q.list.forEach(function (x) { if (a === 'show' ? !x.gap || t[x.id] || q.list.length === 1 : t[x.id]) same[x.id] = true; });
      done(same);
    });
  }
  function told(r) {
    var t = [], m = r.moved, names = some(r.apart.map(function (x) { return x.from; }));
    if (m.length === 1) t.push('Moved ' + L().what(m[0].held) + ' to ' + m[0].to.name + '.');
    else if (m.length) t.push('Moved the marks of ' + m.length + ' students.');
    if (r.apart.length) t.push('Kept apart, not on the roster: ' + names + '.');
    return t.join(' ');
  }
  function node(tag, text, cls) { var n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; }
  function box(at, q, open) {
    var n = q.list.length, lines = q.list.map(function (x) { return x.from + ': ' + L().what(x.held); }), face = JSON.stringify([lines, q.also]);
    at.hidden = !n;
    if (at.getAttribute('data-face') === face) return;      // the names stay unfolded, and the focus where it is
    at.setAttribute('data-face', face);
    at.textContent = '';
    if (!n) return;
    at.appendChild(node('p', (n === 1 ? q.list[0].from + ' has marks' : n + ' students have marks') + ' from before the roster told students apart. They are kept aside until you say if ' +
      (n === 1 ? 'this is the same student.' : 'these are the same students.') + (q.also ? ' ' + q.also : '')));
    var b = node('button', n === 1 ? 'Is this the same student?' : 'Are these the same students?'), d = node('details'), ul = node('ul');
    b.type = 'button'; b.setAttribute('data-f', 'first'); b.addEventListener('click', function (e) { if (e.detail > 1) return; open(); });
    d.appendChild(node('summary', n === 1 ? 'Show the marks' : 'Show the names'));
    lines.forEach(function (t) { ul.appendChild(node('li', t)); });
    d.appendChild(ul); at.appendChild(b); at.appendChild(d);
  }
  /* WHILE MARKS WAIT NO COUNT, LIST, SHEET OR FILE MAY READ AS IF THERE WERE NONE: they are counted, or the place says that some
     wait. And they are never given to the student on the list. */
  function maybe(list, st) { return list.filter(function (x) { return x.id !== st.id && (x.to.id === st.id || L().sameWords(x.from, st.name)); }); }
  /* q = { list: waiting(), now(id), all(id), min }: what a student has as counted now, and if all of them are the same students, as a
     list of numbers ([absences, tardies]). -> [{ name, from, i, n, newer, listed }]: with the marks that wait he has n of the i-th, and
     the list of those with `min` or more does not show all of it. listed: it shows a part. */
  function split(q) {
    var out = [], done = {};
    q.list.forEach(function (x) {
      if (done[x.to.id]) return;
      done[x.to.id] = true;
      var who = [x.to.id].concat(q.list.filter(function (y) { return y.to.id === x.to.id; }).map(function (y) { return y.id; }));
      var shown = who.map(function (id) { return q.now(id).some(function (n) { return n >= q.min; }); });
      q.all(x.to.id).forEach(function (n, i) {
        var newer = q.now(x.to.id)[i];
        if (n < q.min || n === newer || !who.some(function (id, k) { return !shown[k] && q.now(id)[i] > 0; })) return;
        out.push({ name: x.to.name, from: x.from, i: i, n: n, newer: newer, listed: shown.indexOf(true) !== -1 });
      });
    });
    return out;
  }
  /* 'Tom Ek may have 3 absences: 2 from before the update and 1 newer.' */
  function splitText(x, what) {
    return x.name + ' may have ' + what + ': ' + (x.n - x.newer) + ' from before the update' + (L().sameWords(x.from, x.name) ? '' : ' (' + x.from + ')') + ' and ' + x.newer + ' newer.';
  }
  function note(at, lines, n, open) {
    at.textContent = ''; at.hidden = !lines.length;
    if (at.hidden) return;
    lines.forEach(function (t) { at.appendChild(node('p', t)); });
    var b = node('button', n === 1 ? 'Is this the same student?' : 'Are these the same students?', 'secondary');
    b.type = 'button'; b.setAttribute('data-f', at.id); b.addEventListener('click', function (e) { if (e.detail > 1) return; open(); });
    at.appendChild(b);
  }
  function show(at) { if (!at.hidden && at.scrollIntoView) at.scrollIntoView({ block: 'nearest' }); }
  root.FirstIds = { words: words, ask: ask, told: told, maybe: maybe, split: split, splitText: splitText, note: note, box: box, show: show };
})(typeof window !== 'undefined' ? window : globalThis);
