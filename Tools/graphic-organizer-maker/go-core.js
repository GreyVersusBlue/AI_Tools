/* go-core.js — the pure half of 120 Graphic Organizer Maker (G31, AI-189).

   One organizer is one document:
     { v: 1, type, title, count, headings: { key: text }, items: { key: text },
       showTitleLines, paper: 'letter'|'a4', perPage: 1|2, mode: 'filled'|'blank' }
   `count` is the number of repeating parts (T-chart rows, cause-and-effect
   pairs, sequence steps, main-idea details) and is 0 for the three fixed
   types. A heading or item key the type does not have is dropped by clean().

   fieldsOf(type, count) is the one list of labelled fields a type has, in
   reading order. The page's form and the page's sheet both walk it, so the
   editor and the printer cannot disagree about what an organizer holds.

   No DOM, no storage. The page reads `GoCore` from the window; Node reads
   module.exports. */
(function (root) {
  'use strict';

  var TYPES = ['venn', 'tchart', 'cause-effect', 'sequence', 'kwl', 'main-idea'];
  var NAMES = {
    'venn': 'Venn diagram',
    'tchart': 'T-chart',
    'cause-effect': 'Cause and effect',
    'sequence': 'Sequence chain',
    'kwl': 'KWL chart',
    'main-idea': 'Main idea and details'
  };
  /* The repeating part of each type: its bounds and its starting number. */
  var COUNTS = {
    'tchart': { min: 2, max: 12, start: 5, noun: 'row' },
    'cause-effect': { min: 1, max: 5, start: 3, noun: 'pair' },
    'sequence': { min: 3, max: 8, start: 4, noun: 'step' },
    'main-idea': { min: 3, max: 5, start: 3, noun: 'detail' }
  };
  var CAPS = { title: 120, heading: 60, item: 400 };
  var SEQ_WORDS = ['First', 'Next', 'Then', 'After that', 'Later', 'After this', 'Soon after', 'Finally'];

  function str(v, cap) {
    if (v === null || v === undefined) return '';
    var s = String(v).replace(/\r\n?/g, '\n');
    return s.length > cap ? s.slice(0, cap) : s;
  }
  function isType(t) { return TYPES.indexOf(t) !== -1; }
  function countFor(type, n) {
    var c = COUNTS[type];
    if (!c) return 0;
    var v = Math.round(Number(n));
    if (!isFinite(v)) return c.start;
    return Math.max(c.min, Math.min(c.max, v));
  }

  /* The heading a sequence step gets by default: First, Next, ... Finally. */
  function stepWord(i, n) {
    if (i === 0) return 'First';
    if (i === n - 1) return 'Finally';
    return SEQ_WORDS[i];
  }

  /* Every field of a type, in reading order. A field is
       { kind: 'heading'|'item', key, label, def, part, group }
     `def` is the default text of a heading (items start empty); `part` names
     where it sits on the sheet, which the page's renderer reads; `group` is
     the row, pair, step or detail number (1-based) for the repeating types. */
  function fieldsOf(type, count) {
    var f = [];
    function h(key, label, def, part, group) { f.push({ kind: 'heading', key: key, label: label, def: def, part: part, group: group || 0 }); }
    function it(key, label, part, group) { f.push({ kind: 'item', key: key, label: label, def: '', part: part, group: group || 0 }); }
    var n = countFor(type, count), i;
    if (type === 'venn') {
      h('a', 'Left circle heading', 'Topic A', 'left');
      h('b', 'Right circle heading', 'Topic B', 'right');
      h('c', 'Middle heading', 'Both', 'both');
      it('left', 'Only in the left circle', 'left');
      it('both', 'In both (the middle)', 'both');
      it('right', 'Only in the right circle', 'right');
    } else if (type === 'tchart') {
      h('a', 'Left column heading', 'Pros', 'left');
      h('b', 'Right column heading', 'Cons', 'right');
      for (i = 1; i <= n; i++) {
        it('l' + i, 'Row ' + i + ', left', 'left', i);
        it('r' + i, 'Row ' + i + ', right', 'right', i);
      }
    } else if (type === 'cause-effect') {
      h('a', 'Cause heading', 'Cause', 'cause');
      h('b', 'Effect heading', 'Effect', 'effect');
      for (i = 1; i <= n; i++) {
        it('c' + i, 'Cause ' + i, 'cause', i);
        it('e' + i, 'Effect ' + i, 'effect', i);
      }
    } else if (type === 'sequence') {
      for (i = 1; i <= n; i++) {
        h('s' + i, 'Step ' + i + ' heading', stepWord(i - 1, n), 'step', i);
        it('t' + i, 'Step ' + i, 'step', i);
      }
    } else if (type === 'kwl') {
      h('k', 'First column heading', 'What I Know', 'k');
      h('w', 'Second column heading', 'What I Want to Know', 'w');
      h('l', 'Third column heading', 'What I Learned', 'l');
      it('k', 'What goes under the first heading', 'k');
      it('w', 'What goes under the second heading', 'w');
      it('l', 'What goes under the third heading', 'l');
    } else if (type === 'main-idea') {
      h('main', 'Main idea heading', 'Main Idea', 'main');
      h('detail', 'Detail heading', 'Detail', 'detail');
      it('main', 'The main idea', 'main');
      for (i = 1; i <= n; i++) it('d' + i, 'Detail ' + i, 'detail', i);
    }
    return f;
  }

  function headingsOf(type, count) { return fieldsOf(type, count).filter(function (x) { return x.kind === 'heading'; }); }
  function itemsOf(type, count) { return fieldsOf(type, count).filter(function (x) { return x.kind === 'item'; }); }

  function blank(type) {
    if (!isType(type)) type = 'venn';
    var count = COUNTS[type] ? COUNTS[type].start : 0;
    var headings = {}, items = {};
    fieldsOf(type, count).forEach(function (x) {
      if (x.kind === 'heading') headings[x.key] = x.def;
      else items[x.key] = '';
    });
    return { v: 1, type: type, title: '', count: count, headings: headings, items: items,
      showTitleLines: true, paper: 'letter', perPage: 1, mode: 'filled' };
  }

  /* Anything (a stored record, a hand-edited file) into a valid document.
     Unknown keys are dropped; every heading the type has is present (its
     default when missing; an empty string is kept, since a teacher may clear
     one on purpose); every item is present. */
  function clean(doc) {
    var d = doc && typeof doc === 'object' ? doc : {};
    var type = isType(d.type) ? d.type : 'venn';
    var count = COUNTS[type] ? countFor(type, d.count === undefined ? COUNTS[type].start : d.count) : 0;
    var hs = d.headings && typeof d.headings === 'object' ? d.headings : {};
    var is = d.items && typeof d.items === 'object' ? d.items : {};
    var headings = {}, items = {};
    fieldsOf(type, count).forEach(function (x) {
      if (x.kind === 'heading') {
        headings[x.key] = typeof hs[x.key] === 'string' ? str(hs[x.key], CAPS.heading).replace(/\n/g, ' ') : x.def;
      } else {
        items[x.key] = typeof is[x.key] === 'string' ? str(is[x.key], CAPS.item) : '';
      }
    });
    return {
      v: 1, type: type,
      title: str(d.title, CAPS.title).replace(/\n/g, ' '),
      count: count, headings: headings, items: items,
      showTitleLines: d.showTitleLines !== false,
      paper: d.paper === 'a4' ? 'a4' : 'letter',
      perPage: Number(d.perPage) === 2 ? 2 : 1,
      mode: d.mode === 'blank' ? 'blank' : 'filled'
    };
  }

  /* Change type, keeping the title, the print settings and any heading or
     item whose key the new type also has (a T-chart's "a" and "b"). */
  function retype(doc, type) {
    var d = clean(doc);
    if (!isType(type) || type === d.type) return d;
    var b = blank(type);
    b.title = d.title; b.showTitleLines = d.showTitleLines; b.paper = d.paper; b.perPage = d.perPage; b.mode = d.mode;
    return b;
  }

  /* One more (or one fewer) row, pair, step or detail, inside the bounds.
     Removing drops the last group's text; adding gives empty items and, for a
     sequence, re-words the default step headings the teacher had not changed. */
  function resize(doc, delta) {
    var d = clean(doc);
    var c = COUNTS[d.type];
    if (!c) return d;
    var n = countFor(d.type, d.count + delta);
    if (n === d.count) return d;
    var oldDefs = {};
    headingsOf(d.type, d.count).forEach(function (x) { oldDefs[x.key] = x.def; });
    var next = clean({ type: d.type, title: d.title, count: n, headings: d.headings, items: d.items,
      showTitleLines: d.showTitleLines, paper: d.paper, perPage: d.perPage, mode: d.mode });
    if (d.type === 'sequence') {
      headingsOf('sequence', n).forEach(function (x) {
        var was = d.headings[x.key];
        if (was === undefined || was === oldDefs[x.key]) next.headings[x.key] = x.def;
      });
    }
    return next;
  }
  function addRow(doc) { return resize(doc, 1); }
  function removeRow(doc) { return resize(doc, -1); }
  function canAdd(doc) { var d = clean(doc), c = COUNTS[d.type]; return !!c && d.count < c.max; }
  function canRemove(doc) { var d = clean(doc), c = COUNTS[d.type]; return !!c && d.count > c.min; }

  /* How many writing lines a blank item gets on paper: by type and by whether
     the sheet is a full page or half of one. A filled item prints its text and
     no lines. The repeating types share their room among their groups. */
  function linesFor(type, part, perPage, count) {
    var half = Number(perPage) === 2;
    var n = countFor(type, count);
    switch (type) {
      case 'venn': return half ? 5 : 9;
      case 'kwl': return half ? 7 : 18;
      case 'tchart': return Math.max(1, Math.floor((half ? 10 : 26) / n));
      case 'cause-effect': return Math.max(1, Math.floor((half ? 8 : 20) / n));
      case 'sequence': return n > 4 ? (half ? 2 : 5) : (half ? 4 : 9);
      case 'main-idea': return part === 'main' ? (half ? 2 : 4) : (half ? 4 : 10);
      default: return 3;
    }
  }

  /* Is there anything to print in "filled" mode? */
  function hasText(doc) {
    var d = clean(doc);
    return Object.keys(d.items).some(function (k) { return d.items[k].trim() !== ''; });
  }

  /* THE VENN DIAGRAM'S GEOMETRY (AI-189b). Two ellipses in a 160 x 100 viewBox
     drawn with preserveAspectRatio="none", so a point's place as a fraction of
     the box is the same at every size and shape the diagram is drawn. Each
     region's text sits in a rectangle that vennRect() fits inside its part of
     the picture: `half` is the rectangle's half-height in viewBox units, centred
     on the middle line, and the taller it is the narrower it gets. The margin
     keeps the text off the stroke. vennInside() is the test (and the page's
     suite) that a point is in a region. */
  var VENN = { w: 160, h: 100, cy: 50, rx: 52, ry: 47, cx: [58, 102], margin: 2.5 };
  var VENN_HALVES = [18, 21, 24, 27, 30, 33, 36, 39];

  function vennRect(part, half) {
    var V = VENN, m = V.margin, a = V.rx - m, b = V.ry - m;
    half = Number(half);
    if (!(half > 0) || half >= b) return null;
    var s = Math.sqrt(1 - (half / b) * (half / b)), L = V.cx[0], R = V.cx[1], x0, x1;
    if (part === 'left') { x0 = L - a * s; x1 = R - V.rx - m; }
    else if (part === 'both') { x0 = R - a * s; x1 = L + a * s; }
    else if (part === 'right') { x0 = L + V.rx + m; x1 = R + a * s; }
    else return null;
    if (x1 - x0 <= 0) return null;
    return { left: x0 / V.w * 100, width: (x1 - x0) / V.w * 100, top: (V.cy - half) / V.h * 100, height: 2 * half / V.h * 100 };
  }

  /* fx, fy: a point as fractions (0..1) of the diagram's box. */
  function vennInside(part, fx, fy) {
    var V = VENN, x = fx * V.w, y = fy * V.h;
    function inE(cx) { var dx = (x - cx) / V.rx, dy = (y - V.cy) / V.ry; return dx * dx + dy * dy <= 1; }
    var l = inE(V.cx[0]), r = inE(V.cx[1]);
    return part === 'left' ? l && !r : part === 'right' ? r && !l : part === 'both' ? l && r : false;
  }

  var api = {
    TYPES: TYPES, NAMES: NAMES, COUNTS: COUNTS, CAPS: CAPS,
    isType: isType, fieldsOf: fieldsOf, headingsOf: headingsOf, itemsOf: itemsOf,
    blank: blank, clean: clean, retype: retype,
    addRow: addRow, removeRow: removeRow, canAdd: canAdd, canRemove: canRemove,
    linesFor: linesFor, hasText: hasText,
    VENN: VENN, VENN_HALVES: VENN_HALVES, vennRect: vennRect, vennInside: vennInside
  };
  root.GoCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
