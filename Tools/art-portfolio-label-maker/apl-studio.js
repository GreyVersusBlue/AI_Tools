/* Art Portfolio Label Maker: the studio pack (WG21, 2026-12): fill entries from a saved roster, the Medium
   and Size fields, the Placard and Table tent layouts, and the projected gallery slideshow.
   Pure functions, no storage, no DOM. The page turns what they return into cards, QR codes and slides.

   An entry is { id, title, artist, description, image, medium, size }. `medium` and `size` are free text of
   at most MAX_FIELD characters and are '' on every entry that was saved before they existed.

   THE ARTIST NEVER REACHES A PROJECTED VIEW. slides() and caption() return the title and the medium and
   nothing else: no artist, no statement. The placard and the table tent are printed, so they carry the artist. */
(function (global) {
  'use strict';

  var MAX_FIELD = 60;
  var STATEMENT_MAX = 300;          // characters of the artist statement a placard carries
  var LAYOUTS = ['labels', 'placard', 'tent'];
  var INTERVALS = [0, 5, 10, 20];   // slideshow auto-advance, in seconds; 0 is off

  function str(v) { return typeof v === 'string' ? v : (v == null ? '' : String(v)); }

  /* cleanField(v): a Medium or Size value as it is stored: one line, trimmed at the ends, at most MAX_FIELD. */
  function cleanField(v) {
    return str(v).replace(/[\r\n\t]+/g, ' ').slice(0, MAX_FIELD);
  }

  function cleanLayout(v) { return LAYOUTS.indexOf(v) === -1 ? 'labels' : v; }
  function cleanInterval(v) { var n = parseInt(v, 10); return INTERVALS.indexOf(n) === -1 ? 0 : n; }

  function isBlank(e) {
    return !e.title && !e.artist && !e.description && !e.image && !e.medium && !e.size;
  }

  /* rosterNames(entries, names): the names from a roster that no entry has as its artist yet, in roster order,
     each once. An exact match (after trimming both) counts as "already there". */
  function rosterNames(entries, names) {
    var have = {};
    (entries || []).forEach(function (e) { var a = str(e && e.artist).trim(); if (a) have[a] = true; });
    var out = [];
    (names || []).forEach(function (n) {
      var name = str(n).trim();
      if (!name || have[name]) return;
      have[name] = true;
      out.push(name);
    });
    return out;
  }

  /* addFromRoster(entries, names, make): the entries with one new entry per new name (title blank, artist the
     name), and the counts. A single untouched starter row is used up rather than left in front of them.
     `make(name)` builds an entry; the page gives it the id. */
  function addFromRoster(entries, names, make) {
    var fresh = rosterNames(entries, names);
    var kept = (entries || []).slice();
    if (fresh.length && kept.length === 1 && isBlank(kept[0])) kept = [];
    return {
      entries: kept.concat(fresh.map(make)),
      added: fresh.length,
      skipped: (names || []).filter(function (n) { return str(n).trim(); }).length - fresh.length
    };
  }

  /* yearFrom(title): a four-digit year (1900 to 2099) in the portfolio title, or ''. */
  function yearFrom(title) {
    var m = /(?:^|[^0-9])((?:19|20)[0-9]{2})(?![0-9])/.exec(str(title));
    return m ? m[1] : '';
  }

  /* statement(text): the first STATEMENT_MAX characters, cut at a word where there is one, with an ellipsis. */
  function statement(text) {
    var t = str(text).replace(/\s+/g, ' ').trim();
    if (t.length <= STATEMENT_MAX) return t;
    var cut = t.slice(0, STATEMENT_MAX);
    var sp = cut.lastIndexOf(' ');
    if (sp > STATEMENT_MAX - 40) cut = cut.slice(0, sp);
    return cut.replace(/[\s,;:.—-]+$/, '') + '…';
  }

  /* placard(entry, portfolioTitle): what one placard says. */
  function placard(e, portfolioTitle) {
    return {
      title: str(e.title).trim() || 'Untitled',
      artist: str(e.artist).trim(),
      medium: str(e.medium).trim(),
      size: str(e.size).trim(),
      year: yearFrom(portfolioTitle),
      statement: statement(e.description),
      qrText: str(e.description).trim()
    };
  }

  /* tentSheets(entries): the cards for the table tents, two per entry in the order the page prints them: the top
     half (printed upside down) then the bottom half. A folded tent reads the same from both sides. */
  function tentSheets(entries) {
    var out = [];
    (entries || []).forEach(function (e) {
      out.push({ entry: e, half: 'top' });
      out.push({ entry: e, half: 'bottom' });
    });
    return out;
  }

  /* slides(entries): the entries that have a photo, in order, as { id, image, title, medium }. No artist. */
  function slides(entries) {
    return (entries || []).filter(function (e) { return e && typeof e.image === 'string' && e.image; }).map(function (e) {
      return { id: e.id, image: e.image, title: str(e.title).trim() || 'Untitled', medium: str(e.medium).trim() };
    });
  }

  /* caption(slide): the one line under a projected photo: the title, then the medium when there is one. */
  function caption(s) { return s.medium ? s.title + ' · ' + s.medium : s.title; }

  /* step(index, count, by): the next slide index, wrapping both ways; 0 when there are no slides. */
  function step(index, count, by) {
    if (!(count > 0)) return 0;
    return (((index + by) % count) + count) % count;
  }

  global.PortfolioStudio = {
    MAX_FIELD: MAX_FIELD, STATEMENT_MAX: STATEMENT_MAX, LAYOUTS: LAYOUTS, INTERVALS: INTERVALS,
    cleanField: cleanField, cleanLayout: cleanLayout, cleanInterval: cleanInterval,
    rosterNames: rosterNames, addFromRoster: addFromRoster, yearFrom: yearFrom, statement: statement,
    placard: placard, tentSheets: tentSheets, slides: slides, caption: caption, step: step
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
