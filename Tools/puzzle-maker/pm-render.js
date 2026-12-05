/* pm-render.js — the sheets of 109 Bingo, Word Search & Crossword Maker (G32).

   The puzzles themselves are 040's generators, loaded unmodified from
   Tools/vocab-flashcard-generator/vfg-printables.js (window.VfgPrintables);
   this file only turns a generator's `{ ok: true, ... }` result into sheets.
   Every sheet is built with createElement and textContent: a word a teacher
   typed never reaches a markup sink. Each function returns an array of
   elements, one per printed page, which the page hands to PrintKit.renderSet
   and also shows on screen.

   The sheets are styled by the page's own CSS (`pm-` classes) with the site's
   tokens; inside #printArea and `.paper-sheet` those are the light values in
   either theme, and `.pk-paper` makes the printed sheet white with black ink.
   Nothing on a sheet depends on a background colour, because a browser prints
   without backgrounds unless asked: the answer key marks a found letter by a
   ring and bold type, and a crossword's empty square is simply not drawn.

   Sizes are in inches so a sheet fits one portrait Letter page inside the
   page's 0.5 in margins (7.5 x 10 in). A grid's cell is shrunk to fit that
   box, never clipped. */
(function (global) {
  'use strict';

  var WIDTH_IN = 7.3;      // what a grid may take across the page
  // How tall a grid may be, leaving room for what follows it. An answer key's
  // list is longer (where each word starts; the answer after each clue), so its
  // grid is smaller: the key is for the teacher's desk, not for solving on.
  var WS_HEIGHT_IN = { puzzle: 6.6, key: 5.2 };
  var CW_HEIGHT_IN = { puzzle: 5.2, key: 4.2 };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function cellSize(cols, rows, maxIn, heightIn) {
    var s = Math.min(maxIn, WIDTH_IN / cols, heightIn / rows);
    return Math.floor(s * 100) / 100;
  }

  /* The top of every sheet: the teacher's title (or the kind of sheet), what
     it is, and a name line on a student's copy. */
  function head(sheet, meta, kind, forStudent) {
    var title = String((meta && meta.title) || '').trim();
    sheet.appendChild(el('h2', 'pm-title', title || kind));
    var sub = el('p', 'pm-sub');
    sub.appendChild(document.createTextNode(title ? kind : ''));
    if (forStudent) {
      sub.appendChild(el('span', 'pm-name', 'Name ______________________   Date __________'));
    }
    if (sub.childNodes.length && (title || forStudent)) sheet.appendChild(sub);
  }

  function leftOut(sheet, words, why) {
    if (!words || !words.length) return;
    sheet.appendChild(el('p', 'pm-note', words.length + (words.length === 1 ? ' word was' : ' words were') +
      ' left out because ' + why + ': ' + words.join(', ') + '.'));
  }

  /* ---- word search ---- */
  function renderWordSearch(res, answers, meta) {
    var sheet = el('div', 'pm-sheet pm-ws' + (answers ? ' pm-key' : ''));
    head(sheet, meta, answers ? 'Word search: answer key' : 'Word search', !answers);
    var found = {};
    res.placements.forEach(function (pl) {
      for (var i = 0; i < pl.length; i++) found[(pl.row + pl.dr * i) + ',' + (pl.col + pl.dc * i)] = true;
    });
    var size = cellSize(res.size, res.size, 0.34, WS_HEIGHT_IN[answers ? 'key' : 'puzzle']);
    var grid = el('div', 'pm-ws-grid');
    grid.setAttribute('role', 'img');
    grid.setAttribute('aria-label', (answers ? 'Answer key: ' : '') + 'a ' + res.size + ' by ' + res.size + ' grid of letters');
    grid.style.gridTemplateColumns = 'repeat(' + res.size + ', ' + size + 'in)';
    grid.style.gridAutoRows = size + 'in';
    grid.style.fontSize = Math.max(7, Math.round(size * 40)) + 'pt';
    for (var r = 0; r < res.size; r++) {
      for (var c = 0; c < res.size; c++) {
        var cell = el('span', 'pm-ws-cell', res.grid[r][c]);
        if (answers && found[r + ',' + c]) cell.classList.add('pm-found');
        cell.setAttribute('data-rc', r + ',' + c);
        grid.appendChild(cell);
      }
    }
    sheet.appendChild(grid);
    var placed = res.placements.map(function (p) { return p.term; });
    var words = res.words.filter(function (w) { return placed.indexOf(w) !== -1; });
    var box = el('div', 'pm-wordlist');
    box.appendChild(el('h3', '', answers ? 'The words, where they start' : 'Find these words'));
    var ul = el('ul');
    if (answers) {
      // the four directions the generator places in (vfg-printables.js, WORD_SEARCH_DIRECTIONS)
      var dirName = { '0,1': 'across', '1,0': 'down', '1,1': 'diagonally down to the right', '1,-1': 'diagonally down to the left' };
      res.placements.slice().sort(function (a, b) { return words.indexOf(a.term) - words.indexOf(b.term); }).forEach(function (p) {
        ul.appendChild(el('li', '', p.term + ': row ' + (p.row + 1) + ', column ' + (p.col + 1) + ', ' + (dirName[p.dr + ',' + p.dc] || '')));
      });
    } else {
      words.forEach(function (w) { ul.appendChild(el('li', '', w)); });
    }
    box.appendChild(ul);
    sheet.appendChild(box);
    if (answers) leftOut(sheet, res.skipped, 'they did not fit in the grid');
    return [sheet];
  }

  /* ---- crossword ---- */
  function renderCrossword(res, answers, meta) {
    var sheet = el('div', 'pm-sheet pm-cw' + (answers ? ' pm-key' : ''));
    head(sheet, meta, answers ? 'Crossword: answer key' : 'Crossword', !answers);
    var numberAt = {};
    res.placements.forEach(function (pl) { numberAt[pl.row + ',' + pl.col] = pl.number; });
    var size = cellSize(res.width, res.height, 0.38, CW_HEIGHT_IN[answers ? 'key' : 'puzzle']);
    var grid = el('div', 'pm-cw-grid');
    grid.setAttribute('role', 'img');
    grid.setAttribute('aria-label', (answers ? 'Answer key: ' : '') + 'a crossword grid of ' + res.placements.length + ' words');
    grid.style.gridTemplateColumns = 'repeat(' + res.width + ', ' + size + 'in)';
    grid.style.gridAutoRows = size + 'in';
    grid.style.fontSize = Math.max(7, Math.round(size * 36)) + 'pt';
    for (var r = 0; r < res.height; r++) {
      for (var c = 0; c < res.width; c++) {
        var letter = res.grid[r][c];
        if (!letter) { grid.appendChild(el('span', 'pm-cw-gap')); continue; }
        var cell = el('span', 'pm-cw-cell');
        var num = numberAt[r + ',' + c];
        if (num) cell.appendChild(el('span', 'pm-cw-num', String(num)));
        if (answers) cell.appendChild(el('span', 'pm-cw-letter', letter));
        grid.appendChild(cell);
      }
    }
    sheet.appendChild(grid);
    var clues = el('div', 'pm-clues');
    ['across', 'down'].forEach(function (dir) {
      var rows = res.placements.filter(function (p) { return p.dir === dir; });
      var col = el('div', 'pm-clue-col');
      col.appendChild(el('h3', '', dir === 'across' ? 'Across' : 'Down'));
      var ol = el('ol', 'pm-clue-list');
      rows.forEach(function (p) {
        var li = el('li');
        li.value = p.number;
        li.appendChild(document.createTextNode(p.definition));
        if (answers) li.appendChild(el('strong', 'pm-clue-answer', ' ' + p.term));
        ol.appendChild(li);
      });
      if (!rows.length) col.appendChild(el('p', 'pm-none', 'None'));
      else col.appendChild(ol);
      clues.appendChild(col);
    });
    sheet.appendChild(clues);
    if (answers) leftOut(sheet, res.skipped, 'they could not be fitted across another word');
    return [sheet];
  }

  /* ---- bingo: a page per card ---- */
  function renderBingo(res, meta) {
    return res.cards.map(function (card, i) {
      var sheet = el('div', 'pm-sheet pm-bingo');
      head(sheet, meta, 'Bingo card ' + (i + 1) + ' of ' + res.cards.length, true);
      if (!String((meta && meta.title) || '').trim()) sheet.querySelector('.pm-title').textContent = 'Bingo card ' + (i + 1);
      var grid = el('div', 'pm-bingo-grid pm-bingo-' + card.size);
      grid.style.gridTemplateColumns = 'repeat(' + card.size + ', 1fr)';
      card.cells.forEach(function (cell) {
        grid.appendChild(el('div', 'pm-bingo-cell' + (cell.free ? ' pm-free' : ''), cell.free ? 'FREE' : cell.text));
      });
      sheet.appendChild(grid);
      return sheet;
    });
  }

  /* ---- bingo: the caller's list, which is its answer key ---- */
  function renderBingoCaller(res, meta) {
    var sheet = el('div', 'pm-sheet pm-caller pm-key');
    head(sheet, meta, 'Bingo: caller’s list', false);
    var onCard = res.cellField === 'term' ? 'words' : 'clues';
    var other = res.cellField === 'term' ? 'definition' : 'term';
    var hasOther = res.callList.some(function (c) { return String(c[other] || '').trim(); });
    sheet.appendChild(el('p', 'pm-how', 'The cards show the ' + onCard + '. ' + (hasOther
      ? 'Read the ' + (other === 'definition' ? 'clue' : 'word') + ' aloud (or the entry itself, where it has none) and let students find its ' + (onCard === 'words' ? 'word' : 'clue') + '. Tick each one as you call it.'
      : 'Read each one aloud and tick it as you call it.')));
    var ol = el('ol', 'pm-call-list');
    res.callList.forEach(function (c) {
      var li = el('li');
      li.appendChild(el('span', 'pm-tick', '☐ '));
      if (hasOther && String(c[other] || '').trim()) {
        li.appendChild(document.createTextNode(c[other] + ' '));
        li.appendChild(el('strong', '', '(' + c.text + ')'));
      } else {
        li.appendChild(el('strong', '', c.text));
      }
      ol.appendChild(li);
    });
    sheet.appendChild(ol);
    return [sheet];
  }

  global.PuzzleRender = {
    renderWordSearch: renderWordSearch,
    renderCrossword: renderCrossword,
    renderBingo: renderBingo,
    renderBingoCaller: renderBingoCaller,
  };
})(typeof window !== 'undefined' ? window : globalThis);
