/* snapshot-tools.js — SnapshotTools: the fold 'From other tools' of Class Roster Hub's "Student snapshot" card, and what of it a sheet may
   carry (WG01 part c). Points (008), hall passes (001), reading (033), awards (042), fitness (060): the results of StudentSnapshot's
   readers of those names (_shared/student-snapshot.js), read for ONE named student. Used by Tools/class-roster-hub/snapshot-view.js only;
   it stands in _shared/ because 006 and its folder have to stay under 200,000 bytes together.

     owns(source)                 is this one of the five?
     screen(results, opts, V)     the model of the fold, for the teacher's screen: what was found, one block for each source that has something,
                                  each with one tick ('Print this too') and one for every list the rule does not count ('These are about
                                  <name>. Print them too.'), and one line that names the tools where nothing was found
     print(results, opts, V)      the sections of the sheet, in SnapshotView's shape: ONLY what is ticked (a result read without ctx.include, or
                                  with nothing ticked, gives none), and of that only the numbers marked 'paper' by the reader, at most three
                                  awards (date, title) and five test results. Nothing else is said of them: no tick, no word of the five on paper
     render(doc, box, fold, V)    the <details> for the screen, textContent only
     V = SnapshotView's helpers { formatDate, el, table, tick, warning }. */
(function (root) {
  'use strict';

  var OWN = { points: true, passes: true, reading: true, awards: true, fitness: true };
  var PAPER_ROWS = { awards: 3, fitness: 5 };
  var LEAD = 'Nothing here prints until you tick it, and then only in short: numbers, award titles and test results. Reasons, notes, places and book titles stay in their tools.';
  var PARTLY = 'If you tick only part of this, the sheet says that some records are not shown.';
  var NO_DATES = 'Results are kept without dates, so they are the same for any dates you choose.';
  var NO_DATES_PAPER = 'Results are kept without dates.';
  var BOARD_LEFT = 'Points that are not filed under a date yet are not in this number.';
  var UNREADABLE = 'What is stored there could not be read.';

  function owns(source) { return Object.prototype.hasOwnProperty.call(OWN, source); }
  function str(v) { return typeof v === 'string' ? v : v === null || v === undefined ? '' : String(v); }
  function listOf(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function mine(results) { return (Array.isArray(results) ? results : []).filter(function (r) { return r && owns(r.source); }); }
  function pairs(summary, paper) {
    return (Array.isArray(summary) ? summary : []).filter(function (p) { return !paper || p[2] === 'paper'; }).map(function (p) { return [str(paper && p[3] || p[0]), str(p[1])]; });
  }
  function kept(res, o, V) { return res.keptFrom ? 'Only the days from ' + V.formatDate(res.keptFrom, o.today) + ' on are still kept.' : ''; }
  function dated(res) { return res.source !== 'fitness'; }
  function fmt(res, rows, o, V) { return rows.map(function (r) { return r.map(function (c, i) { return i === 0 && dated(res) ? V.formatDate(str(c), o.today) || 'No date' : str(c); }); }); }

  function screen(results, o, V) {
    var fold = { found: [], printing: '', lead: LEAD, blocks: [], nothing: '' }, none = [], prints = [], above = {};
    mine(results).forEach(function (res) {
      var groups = Array.isArray(res.groups) ? res.groups : [], on = o.ticks && o.ticks[res.source] || {}, said = { above: above }, any = false;
      if (res.failed) { fold.found.push(res.label + ': not readable'); fold.blocks.push({ source: res.source, label: res.label, href: res.href, byName: false, notes: [UNREADABLE], groups: [], after: [] }); return; }
      if (!groups.length && res.leftNote) { fold.found.push(res.label + ': see the note'); fold.blocks.push({ source: res.source, label: res.label, href: res.href, byName: false, notes: ['Nothing was found under this name for these dates.', res.leftNote], groups: [], after: [] }); return; }
      if (!groups.length) { none.push(res.label); return; }
      var his = groups.filter(function (g) { return g.counted; }), held = groups.length - his.length + (res.moreGroups || 0);
      fold.found.push(res.label + ': ' + his.map(function (g) { return g.short; }).concat(held ? [(held > 1 ? held + ' lists' : '1 list') + ' to check'] : []).join(', '));
      var block = { source: res.source, label: res.label, href: res.href, byName: res.matchedBy === 'name', notes: [], after: [] };
      if (!dated(res)) block.notes.push(NO_DATES);
      if (kept(res, o, V)) block.notes.push(kept(res, o, V));
      if (res.leftNote) block.notes.push(res.leftNote);
      block.groups = groups.map(function (g) {
        var prints = pairs(g.summary, true).length > 0, is = prints && Object.prototype.hasOwnProperty.call(on, g.key) && on[g.key] === true, warn = V.warning(g, said);
        if (is) any = true;
        return { key: g.key, head: str(g.head), warn: warn, summary: pairs(g.summary), columns: g.columns.slice(), rows: fmt(res, g.rows, o, V),
          more: g.total > g.rows.length ? '+' + (g.total - g.rows.length) + ' more' : '', on: is,
          label: !prints ? '' : g.counted ? 'Print this too' : 'These are about ' + (str(o.name) || 'this student') + '. Print them too.' };
      });
      if (any) prints.push(res.label);
      if (res.moreGroups > 0) block.after.push(res.moreGroups + ' more ' + (res.moreGroups === 1 ? 'list is' : 'lists are') + ' in ' + res.label + '. Open it to see ' + (res.moreGroups === 1 ? 'it' : 'them') + '.');
      if (groups.length + (res.moreGroups || 0) > 1) block.after.push(PARTLY);
      fold.blocks.push(block);
    });
    if (!fold.found.length) fold.found.push('nothing found');
    if (prints.length) fold.printing = 'Ticked to print: ' + listOf(prints);
    if (none.length) fold.nothing = 'Nothing was found under this name for these dates in: ' + listOf(none) + '.';
    return fold;
  }

  function print(results, o, V) {
    var out = [];
    mine(results).forEach(function (res) {
      if (res.asked !== true || !(res.included > 0)) return;      // nobody ticked it: not a word of it
      var sum = pairs(res.summary, true), rows = [], columns = [], cap = PAPER_ROWS[res.source] || 0;
      if (!sum.length) return;
      if (cap) {
        rows = fmt(res, res.rows, o, V).slice(0, cap);
        columns = res.columns.slice(0, 2);
        if (res.source === 'fitness') { columns = ['Test', 'Latest result']; rows = rows.map(function (r) { return [r[0], r[2] || r[1]]; }); }
      }
      out.push({ source: res.source, tool: str(res.tool), label: str(res.label), href: '', byName: false, notes: [], notComplete: res.heldCount !== 0, lines: false, none: '', summary: sum,
        columns: columns, rows: rows, more: cap && res.total > rows.length ? '+' + (res.total - rows.length) + ' more' : '',
        keepNote: [dated(res) ? '' : NO_DATES_PAPER, res.boardLeft ? BOARD_LEFT : '', kept(res, o, V)].filter(Boolean).join(' '), ask: null });
    });
    return out;
  }

  function render(doc, box, fold, V) {
    var el = V.el, d = el(doc, 'details', 'snap-fold'), s = el(doc, 'summary', ''), n = 0;
    s.appendChild(el(doc, 'span', 'snap-fold-h', 'From other tools'));
    s.appendChild(doc.createTextNode(' '));
    s.appendChild(el(doc, 'span', 'snap-fold-found', fold.found.join(' · ')));
    if (fold.printing) { s.appendChild(doc.createTextNode(' ')); s.appendChild(el(doc, 'span', 'snap-by', fold.printing)); }
    d.appendChild(s);
    if (fold.blocks.length) d.appendChild(el(doc, 'p', 'snap-note', fold.lead));
    fold.blocks.forEach(function (b) {
      var sec = el(doc, 'section', 'snap-sec'), h = el(doc, 'h4', 'snap-h'), a = el(doc, 'a', '', b.label);
      sec.setAttribute('data-source', b.source);
      a.href = b.href; h.id = 'snapMore-' + b.source;
      h.appendChild(a);
      if (b.byName) h.appendChild(el(doc, 'span', 'snap-by', 'Matched by name'));
      sec.appendChild(h);
      b.notes.forEach(function (t) { sec.appendChild(el(doc, 'p', 'snap-note', t)); });
      b.groups.forEach(function (g) {
        if (g.warn) { var w = el(doc, 'p', 'snap-warn', g.warn); w.setAttribute('data-snap', 'held-warning'); sec.appendChild(w); }
        var q = el(doc, 'div', 'snap-ask'), by = h.id;
        if (g.head) { var p = el(doc, 'p', 'snap-ask-h', g.head); p.id = by = 'snapMoreAsk-' + n++; q.appendChild(p); }
        var dl = el(doc, 'dl', 'snap-sum');
        g.summary.forEach(function (x) { dl.appendChild(el(doc, 'dt', '', x[0])); dl.appendChild(el(doc, 'dd', '', x[1])); });
        q.appendChild(dl);
        if (g.rows.length) q.appendChild(V.table(doc, g.columns, g.rows, 'snap-table', b.source === 'fitness' ? [] : [0]));
        if (g.more) q.appendChild(el(doc, 'p', 'snap-more', g.more));
        if (g.label) V.tick(doc, q, g.label, g.on, function (i) { i.setAttribute('data-tick', b.source); i.setAttribute('data-key', g.key); i.setAttribute('aria-describedby', by); });
        else q.appendChild(el(doc, 'p', 'snap-more', 'This does not print.'));
        sec.appendChild(q);
      });
      b.after.forEach(function (t) { sec.appendChild(el(doc, 'p', 'snap-note', t)); });
      d.appendChild(sec);
    });
    if (fold.nothing) d.appendChild(el(doc, 'p', 'snap-note', fold.nothing));
    box.appendChild(d);
    return d;
  }

  root.SnapshotTools = { owns: owns, screen: screen, print: print, render: render, LEAD: LEAD, PARTLY: PARTLY, NO_DATES: NO_DATES, NO_DATES_PAPER: NO_DATES_PAPER, BOARD_LEFT: BOARD_LEFT, PAPER_ROWS: PAPER_ROWS };
})(typeof globalThis !== 'undefined' ? globalThis : this);
