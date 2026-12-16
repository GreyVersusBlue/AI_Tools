/* bt-print.js — what 088 Braille Reading Trainer prints. Pure: no storage, no
   page. The page builds its sheets from the data and the cell drawings here.

     BraillePrint.cellSvg(mask, { mm })      → '<svg …>' for one cell, mm tall
     BraillePrint.cellNode(doc, mask, { mm }) → the same cell as an <svg> element
     BraillePrint.wordSvg(masks, { mm })     → a run of cells (a string)
     BraillePrint.wall(core)                 → the alphabet wall chart's four rows
     BraillePrint.chartRows(kind, core)      → [{ kind, label, items }] for the contraction chart
     BraillePrint.cardSheets(ids, core)      → fronts and mirrored backs, eight to a page
     BraillePrint.practice(text, level, known, core) → { rows, extra, clipped, skipped }
     BraillePrint.units(core), LEVELS, CHART_KINDS, PER_PAGE, MAX_WORDS

   A cell is drawn from the mask alone, as an SVG with its own colours: a filled
   dot is a solid circle, an empty position a faint ring. Print therefore does
   not depend on the screen CSS (the page's .bdot rules), and a cell is the same
   at 25 mm on a wall chart and 7.5 mm in an actual-size strip.

   The geometry is true braille in proportion. The viewBox is 24 wide and 30
   tall; the dots sit 10 apart both ways, and the cell is 24 across, so at
   0.25 mm to a unit the dots are 2.5 mm apart and cells are 6.0 mm from the
   same dot to the same dot: the Marburg Medium spacing (the US NLS range is
   6.1 to 7.6 mm between cells). { mm: 7.5 } is that size.

   Nothing here puts braille ASCII on paper: a sign is dots, its name and its
   dot numbers. Every string a page shows comes from the curriculum in
   bt-core.js, never from a teacher; the one thing a teacher types, the
   practice word list, only ever reaches translate(), and is shown by the page
   through textContent. */
(function (global) {
  'use strict';

  const VB_W = 24, VB_H = 30;
  const COL_X = [7, 17], ROW_Y = [5, 15, 25];
  const R_ON = 3, R_OFF = 2.6;
  const INK = '#000', RING = '#b0b0b0';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const PER_PAGE = 10;       // practice rows to a page
  const CARDS_PER_PAGE = 8;  // flashcards to a page (2 across, 4 down)
  const CARD_COLS = 2;
  const MAX_WORDS = 60;
  const MAX_WORD_CHARS = 24;

  const core = () => global.BrailleCore;
  const num = (n) => String(Math.round(n * 100) / 100);

  // Six positions, dot 1 at the top left down to dot 3, then dot 4 at the top right.
  function dots(mask) {
    const out = [];
    for (let i = 0; i < 6; i++) {
      out.push({ n: i + 1, cx: COL_X[i < 3 ? 0 : 1], cy: ROW_Y[i % 3], on: !!(mask & (1 << i)) });
    }
    return out;
  }
  function size(o) {
    const h = o && +o.mm > 0 ? +o.mm : 10;
    return { h: h, w: h * VB_W / VB_H };
  }
  function cellSvg(mask, o) {
    const s = size(o);
    let body = '';
    for (const d of dots(mask)) {
      body += d.on
        ? '<circle cx="' + d.cx + '" cy="' + d.cy + '" r="' + R_ON + '" fill="' + INK + '"/>'
        : '<circle cx="' + d.cx + '" cy="' + d.cy + '" r="' + R_OFF + '" fill="none" stroke="' + RING + '" stroke-width="0.6"/>';
    }
    return '<svg class="bt-cell" xmlns="' + SVG_NS + '" viewBox="0 0 ' + VB_W + ' ' + VB_H + '" width="' + num(s.w) + 'mm" height="' + num(s.h) +
      'mm" aria-hidden="true" focusable="false">' + body + '</svg>';
  }
  function cellNode(doc, mask, o) {
    const s = size(o);
    const svg = doc.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'bt-cell');
    svg.setAttribute('viewBox', '0 0 ' + VB_W + ' ' + VB_H);
    svg.setAttribute('width', num(s.w) + 'mm');
    svg.setAttribute('height', num(s.h) + 'mm');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    for (const d of dots(mask)) {
      const c = doc.createElementNS(SVG_NS, 'circle');
      c.setAttribute('cx', d.cx); c.setAttribute('cy', d.cy);
      if (d.on) { c.setAttribute('r', R_ON); c.setAttribute('fill', INK); }
      else { c.setAttribute('r', R_OFF); c.setAttribute('fill', 'none'); c.setAttribute('stroke', RING); c.setAttribute('stroke-width', '0.6'); }
      svg.appendChild(c);
    }
    return svg;
  }
  function wordSvg(masks, o) { return masks.map((m) => cellSvg(m, o)).join(''); }

  // "1-2-5 / 4" for a sign of two cells.
  function dotsText(masks) { return masks.map((m) => core().dotsOf(m)).join(' / '); }
  function masksOf(ascii) { return core().cells(ascii).filter((m) => m >= 0); }

  // ── the alphabet wall chart ───────────────────────────────────────────
  // Four rows that follow the three decades: a–j, k–t, u–z with the capital
  // and number signs, then the digits, which are a–j again after the number sign.
  function wall(C) {
    C = C || core();
    const L = (ch) => ({ id: 'l-' + ch, label: ch, masks: masksOf(C.ITEMS['l-' + ch].cells) });
    const letters = 'abcdefghijklmnopqrstuvwxyz'.split('');
    const sign = (id, label) => ({ id: id, label: label, masks: masksOf(C.ITEMS[id].cells) });
    const digit = (d) => ({ id: 'd-' + d, label: d, masks: masksOf(C.ITEMS['d-' + d].cells).slice(1) });
    return [
      letters.slice(0, 10).map(L),
      letters.slice(10, 20).map(L),
      letters.slice(20).map(L).concat([sign('cap', 'capital sign'), sign('num', 'number sign')]),
      '1234567890'.split('').map(digit)
    ];
  }

  // ── the contraction chart ─────────────────────────────────────────────
  const KIND_LABEL = {
    letter: 'Letters', indicator: 'Indicators', digit: 'Numbers', punct: 'Punctuation',
    wordsign: 'Alphabetic wordsigns', strong: 'Strong contractions', swordsign: 'Strong wordsigns', lowerword: 'Lower wordsigns',
    groupsign: 'Groupsigns', lower: 'Lower groupsigns', initial: 'Initial-letter contractions', final: 'Final-letter contractions',
    shortform: 'Shortforms'
  };
  const CHART_KINDS = [
    { id: 'wordsigns', label: 'Wordsigns', kinds: ['wordsign', 'strong', 'swordsign', 'lowerword'] },
    { id: 'groupsigns', label: 'Groupsigns', kinds: ['groupsign', 'lower'] },
    { id: 'initial', label: 'Initial-letter contractions', kinds: ['initial'] },
    { id: 'final', label: 'Final-letter contractions', kinds: ['final'] },
    { id: 'shortforms', label: 'Shortforms', kinds: ['shortform'] },
    { id: 'all', label: 'Every sign', kinds: ['letter', 'indicator', 'digit', 'punct', 'wordsign', 'strong', 'swordsign', 'lowerword', 'groupsign', 'lower', 'initial', 'final', 'shortform'] }
  ];
  function chartKind(id) { return CHART_KINDS.find((k) => k.id === id) || CHART_KINDS[0]; }
  function itemRow(it) {
    const masks = masksOf(it.cells);
    return { id: it.id, label: it.label, masks: masks, dots: dotsText(masks), kind: it.kind, note: it.note || '' };
  }
  // Groups in a fixed order of kind, each in curriculum order.
  function chartRows(kindId, C) {
    C = C || core();
    const spec = chartKind(kindId);
    const all = [];
    for (const u of C.UNITS) for (const id of u.items) all.push(C.ITEMS[id]);
    return spec.kinds.map((k) => {
      const items = all.filter((it) => it.kind === k).map(itemRow);
      // UEB lists "be" as a lower groupsign as well as a lower wordsign, so the groupsigns chart shows it in its Lower groupsigns row too. It is the same sign and the same id; the "all" chart lists it once, as a wordsign.
      if (kindId === 'groupsigns' && k === 'lower') {
        const be = all.find((it) => it.id === 'lw-be');
        if (be) items.push(Object.assign(itemRow(be), { note: 'First syllable of a word ("become"). Alone it is also the word "be".' }));
      }
      return { kind: k, label: KIND_LABEL[k] || k, items: items };
    }).filter((g) => g.items.length);
  }

  // ── flashcards ────────────────────────────────────────────────────────
  // Eight to a page, two across. The back page of each sheet has every row
  // reversed, so a card's back lands behind its front when the sheet is turned
  // over a long edge. A short last page is padded with blanks (null) so the
  // mirrored row keeps its place.
  function cardData(it) {
    const masks = masksOf(it.cells);
    return { id: it.id, label: it.label, masks: masks, dots: dotsText(masks), kind: it.kind, kindLabel: KIND_LABEL[it.kind] || it.kind, note: it.note || '' };
  }
  function mirrorRows(slots, cols) {
    const out = [];
    for (let i = 0; i < slots.length; i += cols) out.push(...slots.slice(i, i + cols).reverse());
    return out;
  }
  function cardSheets(ids, C) {
    C = C || core();
    const items = ids.map((id) => C.ITEMS[id]).filter(Boolean).map(cardData);
    const sheets = [];
    for (let i = 0; i < items.length; i += CARDS_PER_PAGE) {
      const slots = items.slice(i, i + CARDS_PER_PAGE);
      while (slots.length < CARDS_PER_PAGE) slots.push(null);
      sheets.push({ side: 'front', slots: slots });
      sheets.push({ side: 'back', slots: mirrorRows(slots, CARD_COLS) });
    }
    return sheets;
  }
  // Card sets: what the teacher can choose. 'learned' is filled by the page.
  function units(C) {
    C = C || core();
    return C.UNITS.map((u) => ({ id: u.id, title: u.title, items: u.items.slice() }));
  }

  // ── the practice sheet ────────────────────────────────────────────────
  const LEVELS = [
    { id: 'uncontracted', label: 'Uncontracted (letters, numbers, punctuation only)' },
    { id: 'contracted', label: 'Contracted (all signs)' },
    { id: 'known', label: 'Signs I know' }
  ];
  function uncontractedSet(C) {
    const s = new Set();
    for (const it of Object.values(C.ITEMS)) if (['letter', 'indicator', 'digit', 'punct'].indexOf(it.kind) >= 0) s.add(it.id);
    return s;
  }
  // Words are separated by spaces, commas, semicolons or new lines; a word is clipped at 24 characters and
  // the list at 60 words, and the sheet says how many it left out.
  function parseWords(text) {
    const raw = String(text == null ? '' : text).split(/[\s,;]+/).filter(Boolean);
    let clipped = 0;
    const words = raw.map((w) => { if (w.length > MAX_WORD_CHARS) { clipped++; return w.slice(0, MAX_WORD_CHARS); } return w; });
    return { words: words.slice(0, MAX_WORDS), extra: Math.max(0, words.length - MAX_WORDS), clipped: clipped };
  }
  function practice(text, level, known, C) {
    C = C || core();
    const p = parseWords(text);
    const set = level === 'contracted' ? null : level === 'known' ? (known || new Set()) : uncontractedSet(C);
    const rows = [];
    const skipped = [];
    for (const w of p.words) {
      const ascii = C.translate(w, set).ascii;
      const masks = masksOf(ascii);
      if (!masks.length) { skipped.push(w); continue; }
      rows.push({ n: rows.length + 1, word: w, masks: masks, dots: dotsText(masks) });
    }
    return { rows: rows, extra: p.extra, clipped: p.clipped, skipped: skipped };
  }
  function pages(rows, per) {
    per = per || PER_PAGE;
    const out = [];
    for (let i = 0; i < rows.length; i += per) out.push(rows.slice(i, i + per));
    return out;
  }

  global.BraillePrint = {
    cellSvg, cellNode, wordSvg, dots, wall, chartRows, chartKind, cardSheets, units, practice, parseWords, pages, uncontractedSet,
    KIND_LABEL, CHART_KINDS, LEVELS, PER_PAGE, CARDS_PER_PAGE, CARD_COLS, MAX_WORDS, MAX_WORD_CHARS
  };
})(typeof window !== 'undefined' ? window : globalThis);
