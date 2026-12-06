/* cpb-parse.js - reads what a teacher pastes into 129 Climograph & Population Pyramid Builder.
   Pure: no DOM, no storage. A plain global script publishing CpbParse (the page loads it with a
   <script> tag, cpb-charts.test.mjs loads it with vm), on top of _shared/paste-table.js.

     CpbParse.climate(text)   -> { rows, errors, problems, ok }
        rows      [{ month: 1..12, temp, precip, line }] in calendar order, when there are exactly 12
        errors    [{ line, text, why }]  a line that could not be read, by its line number in the paste
        problems  [string]  what is wrong with the set as a whole ("Only 10 months: Mar and Oct are missing")
        ok        true only with 12 readable, different months and nothing in errors
     CpbParse.pyramid(text)   -> { rows, errors, problems, labels, ok, reversed }
        rows      [{ age, left, right, line }] youngest first (a paste that starts at the oldest group
                  is turned round, `reversed`)
        labels    the header's two column names when the first line is a header ("Male", "Female")

   A line is never dropped or guessed at: it is read, or it is named in `errors` with its line number
   and the reason. Month is a name (Jan, january, SEPT) or a number 1 to 12. Numbers may carry a
   thousands comma only when the paste is tab or semicolon separated (a comma paste cannot tell
   "1,234" from two cells; the reason says so). */
(function (root) {
  'use strict';

  var PT = root.PasteTable;
  var MONTH_NAMES = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  var SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function monthOf(cell) {
    var s = String(cell == null ? '' : cell).trim().toLowerCase().replace(/\.$/, '');
    if (!s) return 0;
    if (/^\d{1,2}$/.test(s)) { var n = Number(s); return n >= 1 && n <= 12 ? n : 0; }
    if (s === 'sept') return 9;
    for (var i = 0; i < 12; i++) {
      if (s === MONTH_NAMES[i] || (s.length >= 3 && s === MONTH_NAMES[i].slice(0, 3))) return i + 1;
    }
    return 0;
  }

  function join(list) {
    if (list.length <= 1) return list.join('');
    if (list.length === 2) return list[0] + ' and ' + list[1];
    return list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
  }

  function table(text) { return PT.parse(text, { header: 'auto', pad: false }); }

  function climate(text) {
    var t = table(text);
    var rows = [], errors = [], problems = [], seen = {};
    // a header line is skipped only when PasteTable took it as one
    var data = t.rows;
    data.forEach(function (cells, i) {
      var line = t.lines[i];
      var raw = cells.join(t.delimiter === '\t' ? '\t' : t.delimiter + ' ');
      if (cells.length < 3) { errors.push({ line: line, text: raw, why: 'needs three values: month, temperature, precipitation' }); return; }
      if (cells.length > 3) {
        errors.push({ line: line, text: raw, why: t.delimiter === ',' ? 'has ' + cells.length + ' values, so a comma inside a number may have split it; paste from a spreadsheet (tabs) or leave the thousands commas out' : 'has ' + cells.length + ' values; expected three' });
        return;
      }
      var m = monthOf(cells[0]);
      if (!m) { errors.push({ line: line, text: raw, why: '"' + cells[0] + '" is not a month (use Jan to Dec, or 1 to 12)' }); return; }
      var temp = PT.toNumber(cells[1]);
      if (temp === null) { errors.push({ line: line, text: raw, why: 'temperature "' + cells[1] + '" is not a number' }); return; }
      var precip = PT.toNumber(cells[2]);
      if (precip === null) { errors.push({ line: line, text: raw, why: 'precipitation "' + cells[2] + '" is not a number' }); return; }
      if (precip < 0) { errors.push({ line: line, text: raw, why: 'precipitation cannot be negative' }); return; }
      if (seen[m]) { errors.push({ line: line, text: raw, why: SHORT[m - 1] + ' is already on line ' + seen[m] }); return; }
      seen[m] = line;
      rows.push({ month: m, temp: temp, precip: precip, line: line });
    });
    if (!data.length) problems.push('Paste 12 months: month, temperature, precipitation (one month per line).');
    else if (rows.length !== 12) {
      var missing = [];
      for (var k = 1; k <= 12; k++) if (!seen[k]) missing.push(SHORT[k - 1]);
      if (rows.length < 12) problems.push('A climograph needs all 12 months; ' + (rows.length === 0 ? 'none could be read' : 'only ' + rows.length + ' could be read') + (missing.length && rows.length ? ' (' + join(missing) + ' ' + (missing.length === 1 ? 'is' : 'are') + ' missing)' : '') + '.');
    }
    rows.sort(function (a, b) { return a.month - b.month; });
    var ok = rows.length === 12 && !errors.length;
    return { rows: rows, errors: errors, problems: problems, ok: ok };
  }

  /* an age label: "0-4", "5 to 9", "80+", "80 and over" -> { start, text } or null */
  function ageOf(cell) {
    var s = String(cell == null ? '' : cell).trim();
    if (!s) return null;
    var m = /^(\d{1,3})\s*(?:[-–—]|to)\s*(\d{1,3})(?:\s*(?:years?|yrs?))?$/i.exec(s);
    if (m && Number(m[2]) >= Number(m[1])) return { start: Number(m[1]), text: Number(m[1]) + '-' + Number(m[2]) };
    m = /^(\d{1,3})\s*(?:\+|and\s*(?:over|older|up)|or\s*(?:more|older|over)|plus)$/i.exec(s);
    if (m) return { start: Number(m[1]), text: Number(m[1]) + '+' };
    m = /^(?:under|<)\s*(\d{1,3})$/i.exec(s);
    if (m) return { start: 0, text: '0-' + (Number(m[1]) - 1) };
    return null;
  }

  function pyramid(text) {
    var t = table(text);
    var rows = [], errors = [], problems = [], labels = null;
    if (t.header && t.header.length >= 3) labels = [t.header[1], t.header[2]];
    t.rows.forEach(function (cells, i) {
      var line = t.lines[i];
      var raw = cells.join(t.delimiter === '\t' ? '\t' : t.delimiter + ' ');
      if (cells.length < 3) { errors.push({ line: line, text: raw, why: 'needs three values: age group, left, right' }); return; }
      if (cells.length > 3) {
        errors.push({ line: line, text: raw, why: t.delimiter === ',' ? 'has ' + cells.length + ' values, so a comma inside a number may have split it; paste from a spreadsheet (tabs) or leave the thousands commas out' : 'has ' + cells.length + ' values; expected three' });
        return;
      }
      var age = ageOf(cells[0]);
      if (!age) { errors.push({ line: line, text: raw, why: '"' + cells[0] + '" is not an age group (use 0-4, 5-9 ... 80+)' }); return; }
      var l = PT.toNumber(cells[1]);
      if (l === null) { errors.push({ line: line, text: raw, why: 'left value "' + cells[1] + '" is not a number' }); return; }
      var r = PT.toNumber(cells[2]);
      if (r === null) { errors.push({ line: line, text: raw, why: 'right value "' + cells[2] + '" is not a number' }); return; }
      if (l < 0 || r < 0) { errors.push({ line: line, text: raw, why: 'a population cannot be negative' }); return; }
      rows.push({ age: age.text, start: age.start, left: l, right: r, line: line });
    });
    var reversed = false;
    if (rows.length > 1 && rows[0].start > rows[rows.length - 1].start) { rows.reverse(); reversed = true; }
    for (var i = 1; i < rows.length; i++) {
      if (rows[i].start === rows[i - 1].start) {
        errors.push({ line: rows[i].line, text: rows[i].age, why: 'the age group ' + rows[i].age + ' is already on line ' + rows[i - 1].line });
        rows.splice(i, 1); i--;
      }
    }
    if (!t.rows.length) problems.push('Paste the age groups, one per line: age group, left value, right value.');
    else if (rows.length < 2) problems.push('A pyramid needs at least 2 age groups.');
    if (rows.length > 25) problems.push('A pyramid holds up to 25 age groups; ' + rows.length + ' were pasted.');
    var total = 0; rows.forEach(function (r) { total += r.left + r.right; });
    if (rows.length >= 2 && total === 0) problems.push('Every value is zero, so there is nothing to draw.');
    return { rows: rows, errors: errors, problems: problems, labels: labels, reversed: reversed, ok: rows.length >= 2 && rows.length <= 25 && !errors.length && total > 0 };
  }

  root.CpbParse = { climate: climate, pyramid: pyramid, monthOf: monthOf, ageOf: ageOf, MONTHS: SHORT };
})(typeof window !== 'undefined' ? window : globalThis);
