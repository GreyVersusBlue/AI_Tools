/* ss-sheets.js — 084 Socratic Seminar's four printables: the sentence-stems
   poster, the observer tally sheet, the reflection half-sheet and the
   participation print. A plain script that publishes one global, `SSSheets`;
   load ss-queue.js first (it says who is in the circle and in what order, and
   names come only from the roster).

   Pure. A builder takes the seminar record and returns
   { page: <PrintKit.setPage options>, sheets: [node] }, where a node is
   { tag, cls, text } or { tag, cls, kids: [node] }. render(node, document)
   is the one place a node becomes an element, and it uses textContent, so
   nothing a teacher typed is ever markup. Nothing here reads or writes
   storage, and nothing is saved. */
(function (global) {
  'use strict';

  /* The poster: five groups of stems. */
  var STEMS = [
    { head: 'Agree and build', stems: [
      'I agree because…',
      'I’d like to add to what __ said…',
      'Another example of that is…',
      'That connects to my point that…'
    ] },
    { head: 'Disagree respectfully', stems: [
      'I see it differently because…',
      'I understand your point, but…',
      'I’m not sure I agree, because…',
      'Have we thought about…?'
    ] },
    { head: 'Ask for more', stems: [
      'Could you say more about…?',
      'What do you mean when you say…?',
      'What makes you think that?',
      'Can you give an example?'
    ] },
    { head: 'Point to the text', stems: [
      'On page __ the text says…',
      'The line “__” shows that…',
      'My evidence is in paragraph __, where…',
      'Where in the text do you see that?'
    ] },
    { head: 'Connect and sum up', stems: [
      'This reminds me of…',
      'So far we seem to be saying…',
      'I changed my mind because…',
      'A question we still haven’t answered is…'
    ] }
  ];

  var MOVES = ['Contributed', 'Built on idea', 'Cited evidence'];   // the tracker's own labels
  var TICKS = 5;            // boxes in each observer cell
  var BLANK_ROWS = 12;      // observer rows when there is no one to name
  var DENSE_ROWS = 18;      // more names than this and the rows close up
  var RATING = ['1 = Not yet', '2 = Getting there', '3 = Good', '4 = Great'];

  function n(tag, cls, content) {
    var node = { tag: tag, cls: cls || '' };
    if (Array.isArray(content)) node.kids = content.filter(Boolean);
    else if (content !== undefined) node.text = String(content);
    return node;
  }

  function render(node, doc) {
    var el = doc.createElement(node.tag);
    if (node.cls) el.className = node.cls;
    if (node.kids) node.kids.forEach(function (k) { el.appendChild(render(k, doc)); });
    else if (node.text !== undefined) el.textContent = node.text;
    return el;
  }

  function str(v) { return typeof v === 'string' ? v.trim() : ''; }

  /* "Label: value", or a line to write on when there is no value. */
  function field(label, value) {
    return n('p', 'ss-field', [n('b', '', label + ':'), value ? n('span', '', value) : n('span', 'ss-blank')]);
  }

  function lines(count) {
    var out = [];
    for (var i = 0; i < count; i++) out.push(n('div', 'ss-line'));
    return out;
  }

  /* Everyone on the roster in the tracker's order, whatever the circle. */
  function everyone(doc) { return global.SSQueue.queueView(Object.assign({}, doc, { fishbowl: false }), null); }

  function table(heads, rows) {
    return n('table', 'ss-table', [
      n('thead', '', [n('tr', '', heads.map(function (h) { return n('th', h.cls, h.text); }))]),
      n('tbody', '', rows)
    ]);
  }

  function poster() {
    var cards = STEMS.map(function (g) {
      return n('div', 'ss-card', [n('h2', '', g.head), n('ul', '', g.stems.map(function (s) { return n('li', '', s); }))]);
    });
    return {
      page: { paper: 'letter', orientation: 'landscape', margin: '0.4in' },
      sheets: [n('div', 'ss-sheet ss-poster pk-page', [n('h1', '', 'Seminar Talk: Ways to Say It'), n('div', 'ss-cards', cards)])]
    };
  }

  /* One page for each outer-circle student, listing the inner circle. With
     only one circle in use (no fishbowl, no one outside, or no one inside)
     one page with the observer's name left to write in. */
  function observer(doc) {
    var inner = global.SSQueue.queueView(doc, null).map(function (s) { return s.name; });
    var outer = doc.fishbowl ? everyone(doc).filter(function (s) { return s.group === 'outer'; }) : [];
    var observers = outer.length && inner.length ? outer.map(function (s) { return s.name; }) : [''];
    var rowNames = inner.length ? inner : new Array(BLANK_ROWS).fill('');
    var dense = rowNames.length > DENSE_ROWS ? ' ss-dense' : '';

    function cell() {
      var boxes = [];
      for (var i = 0; i < TICKS; i++) boxes.push(n('span', 'ss-box'));
      return n('td', 'ss-ticks', [n('div', 'ss-boxes', boxes)]);
    }

    return {
      page: { paper: 'letter', orientation: 'portrait', margin: '0.5in' },
      sheets: observers.map(function (who) {
        return n('div', 'ss-sheet ss-obs pk-page' + dense, [
          n('h1', '', 'Seminar Observer Sheet'),
          n('div', 'ss-fields', [field('Observer', who), field('Date', str(doc.date))]),
          str(doc.question) ? n('p', 'ss-q', [n('b', '', 'Central question:'), n('span', '', str(doc.question))]) : null,
          n('p', 'ss-how', 'Each time a speaker does what a column says, tick one of its boxes.'),
          table(
            [{ cls: 'ss-who', text: doc.fishbowl ? 'Inner circle' : 'Speaker' }].concat(MOVES.map(function (m) { return { cls: 'ss-ticks', text: m }; })),
            rowNames.map(function (name) { return n('tr', '', [n('th', 'ss-who', name), cell(), cell(), cell()]); })
          )
        ]);
      })
    };
  }

  /* One half sheet for each student in the speaking order, two to a page with
     a line to cut on; with no roster, one page of two with the names blank. */
  function reflection(doc) {
    var names = everyone(doc).map(function (s) { return s.name; });
    if (!names.length) names = ['', ''];
    return {
      page: { paper: 'letter', orientation: 'portrait', margin: '0.4in' },
      sheets: names.map(function (name, i) {
        return n('div', 'ss-sheet ss-reflect pk-half' + (i % 2 === 0 ? ' pk-cut' : ''), [
          n('h1', '', 'Seminar Reflection'),
          n('div', 'ss-fields', [field('Name', name), field('Date', str(doc.date))]),
          str(doc.question) ? n('p', 'ss-q', [n('b', '', 'Central question:'), n('span', '', str(doc.question))]) : null,
          n('p', 'ss-lbl', 'The best point made today was…')
        ].concat(lines(3), [n('p', 'ss-lbl', 'One thing I would add…')], lines(3), [
          n('p', 'ss-lbl', 'How I did today (circle one):'),
          n('div', 'ss-rating', RATING.map(function (r) { return n('span', '', r); }))
        ]));
      })
    };
  }

  /* The live tallies, one row a student in the tracker's order, with room for
     the teacher's note. `today` is the date as it should read on paper. */
  function participation(doc, today) {
    var bowl = !!doc.fishbowl;
    var heads = [{ cls: 'ss-who', text: 'Student' }]
      .concat(bowl ? [{ cls: 'ss-circle', text: 'Circle' }] : [])
      .concat([
        { cls: 'ss-note', text: 'Teacher notes' }
      ]);
    heads.splice.apply(heads, [heads.length - 1, 0].concat(MOVES.map(function (m) { return { cls: 'ss-num', text: m }; })));
    var rows = everyone(doc).map(function (s) {
      return n('tr', '', [n('th', 'ss-who', s.name)]
        .concat(bowl ? [n('td', 'ss-circle', s.group === 'outer' ? 'Outer' : 'Inner')] : [])
        .concat([
          n('td', 'ss-num', s.tally.c),
          n('td', 'ss-num', s.tally.b),
          n('td', 'ss-num', s.tally.e),
          n('td', 'ss-note')
        ]));
    });
    return {
      page: { paper: 'letter', orientation: 'portrait', margin: '0.5in' },
      sheets: [n('div', 'ss-sheet ss-part', [
        n('h1', '', 'Seminar Participation'),
        n('div', 'ss-fields', [field('Seminar', str(doc.name)), field('Printed', str(today))]),
        str(doc.date) ? field('Date of seminar', str(doc.date)) : null,
        str(doc.question) ? n('p', 'ss-q', [n('b', '', 'Central question:'), n('span', '', str(doc.question))]) : null,
        table(heads, rows)
      ])]
    };
  }

  global.SSSheets = {
    STEMS: STEMS,
    MOVES: MOVES,
    TICKS: TICKS,
    BLANK_ROWS: BLANK_ROWS,
    DENSE_ROWS: DENSE_ROWS,
    RATING: RATING,
    poster: poster,
    observer: observer,
    reflection: reflection,
    participation: participation,
    render: render
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.SSSheets;
})(typeof globalThis !== 'undefined' ? globalThis : this);
