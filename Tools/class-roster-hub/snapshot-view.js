/* snapshot-view.js — SnapshotView: what Class Roster Hub's "Student snapshot" card shows and prints (WG01 part b).

   Pure apart from render(), which builds DOM nodes with textContent only (never markup). It takes the results
   of StudentSnapshot (_shared/student-snapshot.js, read for ONE named student) and decides, in one place, what
   goes to the teacher's screen and what may go on a sheet a family reads:

     model(results, { audience, today, rangeKind, rangeFrom, name, ticks, said }) -> model
        audience 'screen'  every source, every note (the teacher sees it all), the flags (absent today, do not cold call), and the
                           questions: for each group of records the reader could not prove (attendance, missing work), and for every
                           group of family contacts, the list as it is stored and a tick 'These are about <name>. Print them.' ticks
                           { source: { key: true } } says which are on; said: the tick for what was said, offered once a contact is ticked.
        audience 'print'   (opts.caps { attendance, missing, contacts } lowers or raises the rows per table; the sheet fits itself to one page with it)
                           Built from results read with ctx.include (the ticks). Only attendance, missing work and family
                           contacts (and what is ticked in the fold, below). NEVER: the flags (teacherOnly), a sentence for the teacher (a group, leftNote), the text of any note but
                           the 200-day one, a record that is held and not ticked, a contact that is not ticked (a contacts result read without
                           include prints as held), a clean record ('No record', '0 absences'): only what was FOUND (true in every
                           world: a record can hang on a name nothing ties to this child). A source with anything left out
                           (heldCount) prints what is proved or ticked, and directly under its numbers, before the rows, the neutral line
                           'Some records are not shown here. We can go over them together.', so that no number reads as complete;
                           with nothing proved or ticked it prints ONLY the line, never a zero or 'nothing was found'. Family contacts
                           with none ticked say 'Calls and messages home are not listed on this page.' instead; with some ticked and
                           some not, the neutral line.
                           'Matched by name', the 'Follow-ups due now' count and (unless opts.printOutcomes) what was said in a
                           family contact are the teacher's: screen only.
                           A source with nothing says NO_RECORD; a child with nothing at all gets one sentence and no
                           empty sections; every sheet ends with FOOT.

     render(doc, container, model, kind)    builds the sections into `container` ('screen' or 'print')
     formatDate(iso, todayIso)              'Dec 1' (the year is added when it is not today's year)
     KEEP_DAYS                              123 keeps 200 days of marks (the suite reads 123's own number)

   Points, hall passes, reading, awards and fitness (WG01 part c) are _shared/snapshot-tools.js's: the closed fold on the screen
   (model.fold), and on paper the sections of what is ticked, after these.

   A section: { source, tool, label, href, byName, notes[], notComplete, none, summary[[k,v]], columns[], rows[[..]],
                more, keepNote, ask: null | { warn, lead, after, moreText, said, groups: [{ key, head, columns[], rows[[..]], more, label, on, warn }] } }. */
(function (root) {
  'use strict';

  var KEEP_DAYS = 200;
  var NOT_COMPLETE = 'Some records are not shown here. We can go over them together.';
  var CONTACTS_OFF = 'Calls and messages home are not listed on this page.';     // no contact is ticked: true in every world, and an ordinary child's sheet does not sound as if something were kept back
  var NO_ASSIGNMENTS = 'No assignments were found under this name for these dates.';     // the reader's words, pinned to them by the suite
  var NO_MARKS = 'No attendance marks were found under this name for these dates.';
  var NO_RECORD = 'Nothing was found under this name for these dates.';
  var NOTHING_AT_ALL = 'Nothing was found under this name in attendance, missing work or family contacts for these dates.';
  var FOOT = 'This page shows only what was found under this name. If something seems to be missing, please ask.';
  var HELD_WARNING = 'These may be about another student.';
  var WHAT_ABOVE = 'What to do is said above.';
  var CONTACTS_LEAD = 'The contact log goes by name, so none of these print until you tick them.';
  var HELD_AFTER = 'Without a tick, the sheet says that some records are not shown.';
  var SAID_LABEL = 'Print what was said, too';
  var SAID_NOTE = 'These notes print word for word. Read them first.';
  var SCREEN_ROWS = 10;
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var PRINT_CAPS = { attendance: 10, missing: 8, contacts: 5 };
  var PER_SECTION = { attendance: 4, missing: 2, contacts: 0 };
  var PRINTED = { attendance: true, missing: true, contacts: true };

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function isIso(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z')); }
  function str(v) { return typeof v === 'string' ? v : (v === null || v === undefined ? '' : String(v)); }

  function formatDate(iso, today) {
    if (!isIso(iso)) return str(iso);
    var m = MONTHS[Number(iso.slice(5, 7)) - 1], d = Number(iso.slice(8, 10));
    var t = m + ' ' + d;
    if (isIso(today) && iso.slice(0, 4) !== today.slice(0, 4)) t += ', ' + iso.slice(0, 4);
    return t;
  }
  function dayNumber(iso) { return Math.round(Date.parse(iso + 'T00:00:00Z') / 86400000); }

  /* The sentence about 123's 200 days, as a person reads it. `keepNote` is the reader's own sentence
     ('Attendance is kept for the last 200 days: counts start on 2026-06-08.') or ''. */
  function keepSentence(res, o) {
    var note = str(res.note), m = /Attendance is kept for the last (\d+) days: counts start on (\d{4}-\d{2}-\d{2})\./.exec(note);
    if (m) return 'Attendance is kept for the last ' + m[1] + ' days, so these counts start on ' + formatDate(m[2], o.today) + '.';
    var g = /^No attendance is kept for these dates: 123 keeps the last (\d+) days, from (\d{4}-\d{2}-\d{2})\.$/.exec(note);
    if (g) return 'Nothing is shown for these dates: attendance is kept for the last ' + g[1] + ' days, from ' + formatDate(g[2], o.today) + '.';
    var open = o.rangeKind === 'all' || (isIso(o.rangeFrom) && isIso(o.today) && dayNumber(o.today) - dayNumber(o.rangeFrom) > KEEP_DAYS);
    return open ? 'Attendance is kept for the last ' + KEEP_DAYS + ' days, so earlier days are not on this sheet.' : '';
  }
  /* What is left of a note once the 200-day sentences are taken out: '' when the note was only those. */
  function restOfNote(res) {
    return str(res.note)
      .replace(/Attendance is kept for the last \d+ days: counts start on \d{4}-\d{2}-\d{2}\./, '')
      .replace(/^No attendance is kept for these dates: 123 keeps the last \d+ days, from \d{4}-\d{2}-\d{2}\.$/, '')
      .replace(NO_RECORD, '')
      .replace(/\s+/g, ' ').trim();
  }

  function cutText(t, max) {
    var chars = Array.from(str(t));
    return chars.length <= max ? str(t) : chars.slice(0, max - 1).join('').replace(/\s+$/, '') + '\u2026';
  }
  function dateCols(source) { return source === 'attendance' ? [0] : source === 'missing' ? [1] : source === 'contacts' ? [0] : []; }
  function fmtRows(source, rows, today) {
    var cols = dateCols(source);
    return (Array.isArray(rows) ? rows : []).map(function (r) {
      return (Array.isArray(r) ? r : []).map(function (c, i) { return cols.indexOf(i) >= 0 ? formatDate(str(c), today) : str(c); });
    });
  }

  function section(res) {
    return { source: str(res.source), tool: str(res.tool), label: str(res.label), href: str(res.href), byName: res.matchedBy === 'name',
      notes: [], notComplete: false, lines: false, none: '', summary: [], columns: [], rows: [], more: '', keepNote: '', ask: null };
  }
  function hasRecord(res) { return (Array.isArray(res.summary) && res.summary.length > 0) || (Array.isArray(res.rows) && res.rows.length > 0); }

  function noDayMarked(res) {
    if (res.source !== 'attendance' || !Array.isArray(res.summary)) return false;
    var marked = res.summary.filter(function (p) { return /Days marked$/.test(str(p[0])); });
    return marked.length > 0 && marked.every(function (p) { return str(p[1]) === '0'; });
  }
  /* Is anything of this child's possibly held back? heldCount says so when the reader gives it; without it, any
     held-back flag or leftover note counts (in doubt: held back). */
  function heldBack(res, rest) {
    if (typeof res.heldCount === 'number') return res.heldCount > 0;
    return res.ambiguous === true || res.noteTeacherOnly === true || rest !== '';
  }
  /* Is there a record to print beside the line? A result that does not say what it left out (no heldCount) proves nothing; a contact
     must be ticked; a list with no mark, or with nothing missing or late, is no record. */
  function proved(res) {
    if (typeof res.heldCount !== 'number' || !Array.isArray(res.summary)) return false;
    if (res.source === 'contacts') return res.included > 0;
    return res.summary.some(function (p) { return res.source === 'attendance' ? /Days marked$/.test(str(p[0])) && str(p[1]) !== '0' : /^[1-9]/.test(str(p[1])); });
  }
  var SUFFIX = ['Days marked', 'Turned in late', 'Absent', 'Tardy', 'Excused', 'Missing'];
  function suffixOf(label) {
    for (var i = 0; i < SUFFIX.length; i++) {
      var k = SUFFIX[i], at = label.length - k.length;
      if (at >= 0 && label.slice(at) === k && (at === 0 || label.slice(at - 2, at) === ': ')) return k;
    }
    return '';
  }
  /* A total of 0 says what was found, never that there was nothing. */
  function found(v) { return /^0( |$)/.test(v) ? 'none found' : v; }
  function part(v, words) { return /^0( |$)/.test(v) ? 'no ' + words + ' found' : v; }
  /* A child in several classes: one line per class instead of four rows each, so the sheet stays on one page. */
  function condense(source, summary) {
    var groups = [], idx = {};
    summary.forEach(function (p) {
      var label = str(p[0]), k = suffixOf(label), name = k && label.length > k.length ? label.slice(0, label.length - k.length - 2) : '';
      if (!(name in idx)) { idx[name] = groups.length; groups.push({ name: name, v: {} }); }
      groups[idx[name]].v[k] = str(p[1]);
    });
    return groups.map(function (g) {
      var v = g.v, parts;
      if (source === 'attendance') {
        var n = v['Days marked'];
        parts = n === '0' ? ['no marks found'] : [part(v.Absent, 'absences'), part(v.Tardy, 'tardies'), part(v.Excused, 'excused days'), n + (n === '1' ? ' day marked' : ' days marked')];
      } else if (v.Missing && !v['Turned in late']) parts = [v.Missing];
      else parts = [/^0 /.test(v.Missing) ? 'no missing work found' : v.Missing + ' missing', /^0 /.test(v['Turned in late']) ? 'no late work found' : v['Turned in late'] + ' turned in late'];
      return [g.name, parts.join(', ')];
    });
  }

  /* What stands over a group: the general warning, and what clears it (g.why, only where that is known), each once for each source: `said` is
     {} at the first group of a source; said.above is one for the whole fold, where the sentence is not written out again. When 068's own question is the only reason (g.sure), the sentence stands alone. */
  function warning(g, said) {
    if (g.counted === true) return '';
    var why = str(g.why), above = said.above;
    if (why && above && !said['=' + why]) { if (above['=' + why]) { said['=' + why] = true; why = WHAT_ABOVE; } else above['=' + why] = true; }
    var out = [g.sure ? '' : HELD_WARNING, why].filter(function (t) { return t && !said['=' + t]; });
    out.forEach(function (t) { said['=' + t] = true; });
    return out.join('\n');
  }
  /* The warning in bold; under it a plain line for each thing that clears it */
  function warnBox(doc, text) {
    var p = el(doc, 'p', 'snap-warn');
    p.setAttribute('data-snap', 'held-warning');
    str(text).split('\n').forEach(function (t, i) { if (i) p.appendChild(doc.createTextNode(' ')); p.appendChild(el(doc, 'span', i ? 'snap-do' : '', t)); });
    return p;
  }
  /* The questions of one source: its groups as they are stored, a tick under each. null when there is nothing to ask. */
  function askOf(res, o) {
    var groups = Array.isArray(res.groups) ? res.groups.filter(isObj) : [], src = str(res.source), contacts = src === 'contacts';
    if (!groups.length) return null;
    var on = isObj(o.ticks) && isObj(o.ticks[src]) ? o.ticks[src] : {}, said = {}, any = false;
    var ask = { lead: contacts ? CONTACTS_LEAD : '', after: contacts ? '' : HELD_AFTER, moreText: '', said: null, groups: groups.map(function (g) {
      var all = fmtRows(src, g.rows, o.today), rows = src === 'attendance' ? all.slice(0, SCREEN_ROWS) : all, total = typeof g.total === 'number' ? g.total : all.length;
      var is = Object.prototype.hasOwnProperty.call(on, g.key) && on[g.key] === true, warn = warning(g, said);
      if (is) any = true;
      return { key: str(g.key), head: str(g.head), columns: (Array.isArray(g.columns) ? g.columns : []).map(str), rows: rows, more: total > rows.length ? '+' + (total - rows.length) + ' more' : '',
        label: 'These are about ' + (str(o.name) || 'this student') + '. Print them' + (g.counted === true ? '.' : ' too.'), on: is, warn: warn };
    }) };
    if (res.moreGroups > 0) ask.moreText = res.moreGroups + ' more ' + (res.moreGroups === 1 ? 'list is' : 'lists are') + ' in ' + str(res.label) + '. Open it to see ' + (res.moreGroups === 1 ? 'it' : 'them') + '.';
    if (contacts && any) ask.said = { label: SAID_LABEL, on: o.said === true, note: SAID_NOTE };
    return ask;
  }

  function screenSection(res, o) {
    var s = section(res), rows = fmtRows(res.source, res.rows, o.today), contacts = res.source === 'contacts';
    s.ask = askOf(res, o);
    if (str(res.note)) s.notes.push(str(res.note));
    if (str(res.leftNote)) s.notes.push(str(res.leftNote));
    if (res.teacherOnly === true) s.notes.push('Only on your screen: this is never printed.');
    s.summary = (Array.isArray(res.summary) ? res.summary : []).map(function (p) { return [str(p[0]), str(p[0]) === 'Follow-ups due now' ? str(p[1]) : found(str(p[1]))]; });
    s.columns = Array.isArray(res.columns) ? res.columns.map(str) : [];
    if (contacts) {      // every contact stands in a group, over its tick
      rows = [];
      if (s.ask && res.total === 0) s.summary = s.summary.filter(function (p) { return p[0] !== 'Contacts'; });      // never 'none found' over a list of entries
    }
    var total = contacts ? 0 : typeof res.total === 'number' ? res.total : rows.length;
    if (res.source === 'attendance') rows = rows.slice(0, SCREEN_ROWS);
    s.rows = rows;
    if ((res.source === 'attendance' || res.source === 'missing') && res.sectionCount === 1 && s.columns.length === 3) {   // the class column is worth its room only with several classes
      s.columns = s.columns.slice(0, 2);
      s.rows = rows.map(function (r) { return r.slice(0, 2); });
    }
    if (total > rows.length) s.more = '+' + (total - rows.length) + ' more';
    if (!hasRecord(res) && !s.notes.length && !s.ask) s.none = NO_RECORD;
    if (noDayMarked(res)) { s.summary = []; s.none = s.ask ? '' : NO_MARKS; }   // the screen says what the sheet says; never 'no marks' over a list of marks
    return s;
  }

  function printSection(res, o) {
    var s = section(res), src = res.source, rest = restOfNote(res);
    s.byName = false;       // 'Matched by name' is for the teacher's screen only
    s.keepNote = src === 'attendance' ? keepSentence(res, o) : '';
    if (src === 'contacts' && res.asked !== true && (hasRecord(res) || (Array.isArray(res.groups) && res.groups.length > 0))) { s.notComplete = true; return s; }     // nobody was asked: no contact prints
    if (heldBack(res, rest)) {
      s.notComplete = true;     // something that may be this child's is left out: the line says so
      if (!proved(res)) return s;     // nothing else to print: the line alone. What is proved or ticked prints with the line under its numbers
    }
    if (src === 'attendance' && !hasRecord(res) && /^No attendance is kept for these dates/.test(str(res.note))) return s;   // the keep sentence says it
    if (src === 'missing' && str(res.note).indexOf(NO_ASSIGNMENTS) >= 0 && !(Array.isArray(res.summary) && res.summary.length)) { s.none = NO_ASSIGNMENTS; return s; }
    if (!hasRecord(res) || (src === 'contacts' && res.total === 0)) { s.none = NO_RECORD; return s; }
    if (noDayMarked(res)) { s.none = NO_MARKS; return s; }   // a record with no marked day is a gap, not a clean record
    var rows = fmtRows(src, res.rows, o.today), cap = (isObj(o.caps) && typeof o.caps[src] === 'number' ? o.caps[src] : PRINT_CAPS[src]) || 8, total = typeof res.total === 'number' ? res.total : rows.length;
    var sections = typeof res.sectionCount === 'number' ? res.sectionCount : (PER_SECTION[src] > 0 && Array.isArray(res.summary) && res.summary.length > PER_SECTION[src] ? 2 : 1);
    var cols = Array.isArray(res.columns) ? res.columns.map(str) : [];
    var sum = res.summary.map(function (p) { return [str(p[0]), str(p[1])]; });
    if (src === 'contacts') {
      sum = sum.filter(function (p) { return p[0] !== 'Follow-ups due now'; });   // a to-do of the teacher's: never on paper
      if (o.printOutcomes !== true && cols.length === 4) {                        // what was said is the teacher's own note: only when she asks
        cols = cols.slice(0, 3);
        rows = rows.map(function (r) { return r.slice(0, 3); });
      }
    }
    s.lines = sections > 1 && PER_SECTION[src] > 0;   // one line per class: laid out as label and text, not in pairs
    s.summary = s.lines ? condense(src, sum) : sum.map(function (p) { return [p[0], found(p[1])]; });
    // the class a row came from is named only when the child has marks in more than one section; with one, the sheet's header says the class
    if ((src === 'attendance' || src === 'missing') && sections < 2 && cols.length === 3) {
      cols = cols.slice(0, 2);
      rows = rows.map(function (r) { return r.slice(0, 2); });
    }
    s.columns = cols;
    // one page for a full student: long cells are cut on a whole character with an ellipsis (the screen shows them whole)
    var limits = src === 'missing' ? [70] : src === 'contacts' ? [0, 20, 40, 90] : [];
    rows = rows.map(function (r) { return r.map(function (c, i) { return limits[i] ? cutText(c, limits[i]) : c; }); });
    s.rows = rows.slice(0, cap);
    if (total > s.rows.length) s.more = '+' + (total - s.rows.length) + ' more';
    return s;
  }

  function model(results, opts) {
    var o = isObj(opts) ? opts : {}, print = o.audience === 'print';
    var all = (Array.isArray(results) ? results : []).filter(isObj), more = root.SnapshotTools;
    var list = all.filter(function (r) { return !more || !more.owns(r.source); });
    var out = { audience: print ? 'print' : 'screen', sections: [], nothing: false, nothingText: '', foot: '' };
    list.forEach(function (res) {
      if (print) {
        if (res.teacherOnly === true || !PRINTED[res.source]) return;   // flags and any source that is not for a family
        out.sections.push(printSection(res, o));
      } else out.sections.push(screenSection(res, o));
    });
    if (print) {
      out.nothing = out.sections.length > 0 && out.sections.every(function (s) { return s.none === NO_RECORD && !s.keepNote; });   // a gap ('no day marked', 'no assignments entered') is said as that, never as an empty record
      if (out.nothing) { out.nothingText = NOTHING_AT_ALL; out.sections = []; }
      if (more) out.sections = out.sections.concat(more.print(all, o, HELP));      // points, passes, reading, awards, fitness: what is ticked, no word of the rest
      out.foot = FOOT;
    } else if (more) out.fold = more.screen(all, o, HELP);
    return out;
  }

  /* ---------- DOM (textContent only) ---------- */
  function el(doc, tag, cls, text) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function table(doc, columns, rows, cls, dates) {
    var t = el(doc, 'table', cls), head = el(doc, 'thead'), hr = el(doc, 'tr'), body = el(doc, 'tbody');
    columns.forEach(function (c) { var th = el(doc, 'th', '', c); th.scope = 'col'; hr.appendChild(th); });
    head.appendChild(hr); t.appendChild(head);
    rows.forEach(function (r) { var tr = el(doc, 'tr'); r.forEach(function (c, i) { tr.appendChild(el(doc, 'td', dates.indexOf(i) >= 0 ? 'snap-date' : '', c)); }); body.appendChild(tr); });
    t.appendChild(body);
    return t;
  }
  function tick(doc, box, label, on, set) {
    var p = el(doc, 'p', 'snap-tick'), l = el(doc, 'label'), i = el(doc, 'input');
    i.type = 'checkbox'; i.checked = on; i.setAttribute('autocomplete', 'off');
    set(i);
    l.appendChild(i); l.appendChild(doc.createTextNode(' ' + label));
    p.appendChild(l); box.appendChild(p);
  }
  function renderAsk(doc, box, s) {
    if (s.ask.lead) box.appendChild(el(doc, 'p', 'snap-note', s.ask.lead));
    s.ask.groups.forEach(function (g, n) {
      if (g.warn) box.appendChild(warnBox(doc, g.warn));
      var q = el(doc, 'div', 'snap-ask'), h = el(doc, 'p', 'snap-ask-h', g.head);
      h.id = 'snapAsk-' + s.source + '-' + n;
      q.appendChild(h);
      if (g.rows.length) q.appendChild(table(doc, g.columns, g.rows, 'snap-table', dateCols(s.source)));
      if (g.more) q.appendChild(el(doc, 'p', 'snap-more', g.more));
      tick(doc, q, g.label, g.on, function (i) { i.setAttribute('data-tick', s.source); i.setAttribute('data-key', g.key); i.setAttribute('aria-describedby', h.id); });
      box.appendChild(q);
    });
    if (s.ask.moreText) box.appendChild(el(doc, 'p', 'snap-note', s.ask.moreText));
    if (s.ask.after) box.appendChild(el(doc, 'p', 'snap-note', s.ask.after));
    if (s.ask.said) {
      tick(doc, box, s.ask.said.label, s.ask.said.on, function (i) { i.id = 'snapOutcomes'; if (s.ask.said.on) i.setAttribute('aria-describedby', 'snapOutcomesNote'); });
      if (s.ask.said.on) { var note = el(doc, 'p', 'snap-tick-note', s.ask.said.note); note.id = 'snapOutcomesNote'; box.appendChild(note); }
    }
  }
  function render(doc, container, m, kind) {
    var print = kind === 'print', was = m.fold && !print ? container.querySelector('.snap-fold') : null;
    container.textContent = '';
    if (m.nothingText) container.appendChild(el(doc, 'p', 'snap-nothing', m.nothingText));
    m.sections.forEach(function (s) {
      var box = el(doc, 'section', 'snap-sec');
      box.setAttribute('data-source', s.source);
      var h = el(doc, print ? 'h3' : 'h4', 'snap-h');
      if (!print && s.href && s.source !== 'flags') { var a = el(doc, 'a', '', s.label); a.href = s.href; h.appendChild(a); } else h.appendChild(doc.createTextNode(s.label));
      if (s.byName) h.appendChild(el(doc, 'span', 'snap-by', 'Matched by name'));
      box.appendChild(h);
      s.notes.forEach(function (n) { box.appendChild(el(doc, 'p', 'snap-note', n)); });
      if (s.none) box.appendChild(el(doc, 'p', 'snap-none', s.none));
      if (s.summary.length) {
        var dl = el(doc, 'dl', s.lines ? 'snap-sum snap-sum-lines' : 'snap-sum');
        s.summary.forEach(function (p) { dl.appendChild(el(doc, 'dt', '', p[0])); dl.appendChild(el(doc, 'dd', '', p[1])); });
        box.appendChild(dl);
      }
      if (s.notComplete) { var nc = el(doc, 'p', s.source === 'contacts' && print && !s.rows.length ? 'snap-none' : 'snap-notcomplete', s.source === 'contacts' && print && !s.rows.length ? CONTACTS_OFF : NOT_COMPLETE); nc.setAttribute('data-snap', 'not-complete'); box.appendChild(nc); }
      if (s.rows.length) box.appendChild(table(doc, s.columns, s.rows, 'snap-table', s.source === 'awards' ? [0] : dateCols(s.source)));
      if (s.more) box.appendChild(el(doc, 'p', 'snap-more', s.more));
      if (s.keepNote) box.appendChild(el(doc, 'p', 'snap-keep', s.keepNote));
      if (s.ask && !print) renderAsk(doc, box, s);
      container.appendChild(box);
    });
    if (m.fold && !print) root.SnapshotTools.render(doc, container, m.fold, HELP).open = !!was && was.open;      // a tick redraws the card: the fold stays as it was
    if (m.foot) container.appendChild(el(doc, 'p', 'snap-foot', m.foot));
  }

  var HELP = { formatDate: formatDate, el: el, table: table, tick: tick, warning: warning, warnBox: warnBox };
  root.SnapshotView = { model: model, render: render, formatDate: formatDate, KEEP_DAYS: KEEP_DAYS, NOT_COMPLETE: NOT_COMPLETE, CONTACTS_OFF: CONTACTS_OFF, NO_ASSIGNMENTS: NO_ASSIGNMENTS, NO_MARKS: NO_MARKS, NO_RECORD: NO_RECORD, NOTHING_AT_ALL: NOTHING_AT_ALL, FOOT: FOOT, HELD_WARNING: HELD_WARNING, WHAT_ABOVE: WHAT_ABOVE, CONTACTS_LEAD: CONTACTS_LEAD, HELD_AFTER: HELD_AFTER, SAID_NOTE: SAID_NOTE, PRINT_CAPS: PRINT_CAPS };
})(typeof globalThis !== 'undefined' ? globalThis : this);
