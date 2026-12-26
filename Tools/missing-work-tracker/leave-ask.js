/* leave-ask.js: window.LeaveAsk, the one question 123 Attendance and 124 Missing-Work Tracker ask before a mark
 * could be lost (AI-499).
 *
 * "Update from roster", "Use this roster" and "Use these names" used to delete the marks of every name that was not
 * on the new list, without a word. Now the page works out who would leave and holds marks (AttendanceCore.syncPlan,
 * MissingWork.studentsPlan) and asks here. This file only words and draws the question; the page acts on the answer.
 *
 *   LeaveAsk.ask({ roster,                          the roster's name, '' for names typed in a box
 *                  leaving: [{ name, what, same }], what: '14 marks'; same: the new list has this very name as a new entry
 *                  renamed: { from, to } | null,    names, when exactly one leaves and exactly one is new
 *                  full: bool }, done)              no room to keep them
 *   done(answer): 'keep' | 'move' (the renamed pair) | 'same' (every `same` one) | 'remove' | 'cancel'
 *   LeaveAsk.remove(name, what, done): done('remove') or done('cancel'), for the Remove button of one kept name.
 *
 * Keeping is the first button, has the focus, and is what Escape does: nobody loses a mark by hurrying. The second
 * click of a double click on the button that opened this is ignored. All text goes in with textContent. */
(function (root) {
  'use strict';

  var CSS = '#leaveAsk { width: min(34rem, calc(100vw - 24px)); max-height: calc(100vh - 24px); overflow: auto; box-sizing: border-box;' +
    ' background: var(--card); color: var(--ink); border: 1px solid var(--line-strong); border-radius: 12px; padding: 1rem 1.1rem; }' +
    '#leaveAsk::backdrop { background: rgba(0, 0, 0, .55); }' +
    '#leaveAsk h2 { margin: 0 0 .5rem; font-size: 1.15rem; overflow-wrap: anywhere; }' +
    '#leaveAsk ul { margin: 0 0 .6rem; padding: 0 0 0 1.2rem; max-height: 32vh; overflow: auto; }' +
    '#leaveAsk li, #leaveAsk p { overflow-wrap: anywhere; }' +
    '#leaveAsk p { margin: 0 0 .8rem; }' +
    '#leaveAsk .la-btns { display: grid; gap: .5rem; }' +
    '#leaveAsk .la-btns button { width: 100%; text-align: left; white-space: normal; overflow-wrap: anywhere; font-size: .95rem; padding: .6rem .8rem; }' +
    '#leaveAsk .la-btns button[data-answer="remove"] { background: var(--card); color: var(--err); border-color: var(--err); }' +
    '#leaveAsk .la-btns button[data-answer="remove"]:hover { background: var(--err); color: var(--status-ink); }' +
    '#leaveAsk button:focus-visible, #leaveAsk ul:focus-visible { outline: 3px solid var(--accent-2); outline-offset: 2px; }';

  function node(tag, text) { var n = document.createElement(tag); if (text) n.textContent = text; return n; }

  /* The words, apart from the drawing, so a test can read them: { title, lines, text, buttons: [[answer, label]], esc } */
  function words(q) {
    var n = q.leaving.length, one = n === 1 ? q.leaving[0] : null;
    var same = q.leaving.filter(function (x) { return x.same; }), rest = n - same.length;
    var where = q.roster ? 'on the ' + q.roster + ' roster' : 'among the names you typed';
    var out = { buttons: [], esc: q.full ? 'cancel' : 'keep' };
    out.title = !rest ? (one ? 'Is this the same ' + one.name + '?' : 'Are these the same students?')
      : same.length ? n + ' names in this class have no match ' + where + ' now'
      : (one ? one.name + ' is' : n + ' names are') + ' not ' + where + ' now';
    out.lines = q.leaving.map(function (x) {
      return x.name + ': ' + x.what + (x.same ? '. The new list has ' + x.name + ' as a new entry, maybe another student.' : '');
    });
    out.text = q.full ? 'There is no room to keep ' + (one ? 'this name' : 'these names') + ' as well, so nothing changes unless you say so.'
      : 'Keeping is safe: no mark is lost, and you can remove a name later.';
    if (!q.full) {
      out.buttons.push(['keep', one ? 'Keep ' + one.name + ' in this class, with the marks' : 'Keep them in this class, with their marks']);
      if (q.renamed) out.buttons.push(['move', q.renamed.from + ' is now ' + q.renamed.to + ': move the marks']);
      if (same.length) {
        out.buttons.push(['same', (same.length === 1 ? 'It is the same ' + same[0].name + ': move the marks' : 'The ' + same.length + ' with a new entry are the same students: move their marks') +
          (rest ? '. Keep the others' : '')]);
      }
    }
    out.buttons.push(['remove', one ? 'Remove ' + one.name + ' and ' + one.what : 'Remove ' + (n === 2 ? 'both' : 'all ' + n) + ' and their marks']);
    out.buttons.push(['cancel', 'Cancel: change nothing']);
    return out;
  }

  function open(w, done) {
    var old = document.getElementById('leaveAsk');
    if (old) old.remove();
    if (!document.getElementById('leaveAskCss')) { var st = node('style', CSS); st.id = 'leaveAskCss'; document.head.appendChild(st); }
    var dlg = node('dialog'); dlg.id = 'leaveAsk';
    var h = node('h2', w.title); h.id = 'leaveAskTitle';
    var body = node('div'); body.id = 'leaveAskBody';
    if (w.lines.length) {
      var ul = node('ul');
      w.lines.forEach(function (t) { ul.appendChild(node('li', t)); });
      if (w.lines.length > 6) { ul.tabIndex = 0; ul.setAttribute('aria-label', 'Names and what they hold'); }
      body.appendChild(ul);
    }
    body.appendChild(node('p', w.text));
    dlg.setAttribute('aria-labelledby', h.id); dlg.setAttribute('aria-describedby', body.id);
    var box = node('div'); box.className = 'la-btns';
    var answered = false;
    function answer(a) {
      if (answered) return;
      answered = true;
      if (dlg.open) dlg.close();      // gives the focus back to the button that asked
      dlg.remove();
      done(a);
    }
    w.buttons.forEach(function (b, i) {
      var x = node('button', b[1]); x.type = 'button'; x.setAttribute('data-answer', b[0]);
      if (i) x.className = 'secondary';
      x.addEventListener('click', function (e) { if (e.detail > 1) return; answer(b[0]); });
      box.appendChild(x);
    });
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); answer(w.esc); });
    dlg.addEventListener('close', function () { answer(w.esc); });
    dlg.appendChild(h); dlg.appendChild(body); dlg.appendChild(box);
    document.body.appendChild(dlg);
    dlg.showModal();
    /* the safe answer has the focus: Keep, or Cancel where nothing can be kept */
    var first = box.querySelector('[data-answer="' + w.esc + '"]');
    if (first) first.focus();
  }

  root.LeaveAsk = {
    words: words,
    ask: function (q, done) { open(words(q), done); },
    remove: function (name, what, done) {
      open({ title: 'Remove ' + name + ' from this class?', lines: [], text: name + ' holds ' + what + '. Removing cannot be undone.',
        buttons: [['cancel', 'Keep ' + name], ['remove', 'Remove ' + name + ' and ' + what]], esc: 'cancel' }, done);
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
