/* dcb-lab.js — 038's lab-data mode (improvement list S22): a table of trials turned into one mean per
   condition, with its spread, and the chart of those means with error bars. Pure: no DOM, no storage.
   A plain global script publishing window.ChartLab.

     ChartLab.analyze(table, { labelCol, trialCols, sd, spread })
         table: { headers: [...], rows: [[cell strings]] } (what 038's parseTable returns)
         labelCol: the column that names each condition (default 0)
         trialCols: the trial columns (default every column but labelCol)
         sd: 'sample' (divide by n - 1, the default) or 'population' (divide by n)
         spread: 'sd' (error bar = 1 standard deviation, the default) or 'halfRange' (half of max - min)
       returns { rows: [{ label, values, n, mean, min, max, range, sd, err, row }], problems: [...],
                 sd, spread, labelCol, trialCols }
       A blank cell or a cell that is not a number, in a trial column, is listed in `problems` with its
       row (1 = the first data row) and column, and is not averaged: it is never dropped silently. A
       row with no number in it is listed too ({ kind: 'empty' }) and has a null mean.
     ChartLab.toSeries(rows)   { categories, series: [{ label: 'Mean of N trials', values, errors }] },
                               the rows with at least one number, in the shape ChartSvg.bar/line take
     ChartLab.trialsPhrase(rows)            '3 trials', '2 to 3 trials'
     ChartLab.spreadPhrase(spread, sd, short)
     ChartLab.caption(result)               the line under the chart that says what the bars show
     ChartLab.axis(rows)                    { lo, hi, step }: the fixed axis of the chart, from every row
     ChartLab.draw(built, o)                the chart as an SVG string (below)

   THE CHART IS DRAWN HERE, NOT IN _shared/chart-svg.js. The spec sent the means to ChartSvg.bar/line,
   with a one-line change to line() so it would take a fixed maximum. Three things kept it in 038's
   folder instead (HISTORY.md, S22): ChartSvg's type is 9.5 to 11 units, under 16 px on the projector
   at 1280 x 720, and line() has no fontScale; its maxOf() ignores error values, so a bar plus its
   error bar can leave the plot; and a reveal that redraws ChartSvg with the first k conditions moves
   both axes at every step. Here every category stays on the axis from the first step and only the
   first `shown` means are drawn, against an axis worked out from all the rows, so nothing moves. No
   other page's chart changes.

   TYPE IS SIZED FOR THE PROJECTOR, as dcb-charts.js's is: the viewBox is 640 x 400 and every text is
   20 units or more (the title 22), so nothing is under 16 px where the page draws the chart about
   520 px wide at 1280 x 720. Text widths come from o.measure(text, size, bold) when the page passes
   it (038 measures with a canvas in the font the SVG asks for); without it, a 0.62 em estimate is used.
   A label that does not fit its room is wrapped to two lines and then shortened with an ellipsis; the
   chart's <desc> and the page's table always carry it in full. */
(function (global) {
  'use strict';

  var INK = '#16222e', MUTED = '#4a5966', GRID = '#e1e5ea', AXIS = '#8a96a1';
  var FS = 20, FS_TITLE = 22, LINE = 28, LINE_TITLE = 32;

  /* ── reading cells ─────────────────────────────────────────────────── */
  var NUM_RE = /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/;
  /* The ONE reader of a table cell: 038's main view (isNumeric / toNumber) and the lab view both call it,
     so the two never disagree about a cell. It reads the typed text and stores nothing, so a saved table
     loads with the text it had and is read by these rules every time.
       "1.5" "-2" ".5" "1e3"           numbers
       "1,5" "12,5" "-2,25" "1234,5"   one comma between digits and not three digits after it: a decimal comma
       "0,500"                         a first group of a lone 0 is a decimal comma too: 0.5
       "1,500" "12,345" "12,345,678"   a first group of 1-3 digits then groups of exactly three: thousands, 1500
       "1,234.5"                       thousands with a dot decimal
     Anything made only of digits, dots and commas that is none of those ("1,5,7", ",5", "1.234,5", "1,")
     could be read two ways, so it is text with ambiguous: true and the page says so; it is never guessed. */
  var THOUSANDS_RE = /^([-+]?)(\d{1,3}(?:,\d{3})+)(\.\d+)?$/;
  var DECIMAL_COMMA_RE = /^([-+]?)(\d+),(\d+)$/;
  function cellOf(raw) {
    var s = raw == null ? '' : String(raw).trim();
    if (s === '') return { kind: 'blank' };
    var t = null, m;
    if (NUM_RE.test(s)) t = s;
    else if ((m = THOUSANDS_RE.exec(s))) {
      /* a lone 0 before a single comma is a decimal comma ("0,500" is 0.5, not 0500) */
      if (m[2].split(',')[0] === '0' && (m[2].indexOf(',') !== m[2].lastIndexOf(',') || m[3])) t = null; /* a leading 0 group is never thousands */
      else if (m[2].indexOf(',') !== m[2].lastIndexOf(',') || m[2].split(',')[0] !== '0' || m[3]) t = m[1] + m[2].replace(/,/g, '') + (m[3] || '');
    }
    if (t === null && (m = DECIMAL_COMMA_RE.exec(s))) t = m[1] + m[2] + '.' + m[3];
    if (t !== null && NUM_RE.test(t)) {
      var v = Number(t);
      if (isFinite(v)) return { kind: 'number', value: v };
    }
    var cell = { kind: 'text', text: s };
    if (s.indexOf(',') !== -1 && (/^[-+]?[\d.,]+$/.test(s) || NUM_RE.test(s.replace(',', '.')))) cell.ambiguous = true;
    return cell;
  }

  function isCol(c, width) { return typeof c === 'number' && c >= 0 && c < width && Math.floor(c) === c; }

  /* ── the analysis ──────────────────────────────────────────────────── */
  function analyze(table, o) {
    o = o || {};
    var headers = (table && table.headers) || [], rows = (table && table.rows) || [];
    var width = headers.length;
    rows.forEach(function (r) { if (r && r.length > width) width = r.length; });
    var labelCol = isCol(o.labelCol, width) ? o.labelCol : 0;
    var trialCols = [];
    if (Array.isArray(o.trialCols)) {
      o.trialCols.forEach(function (c) { if (isCol(c, width) && c !== labelCol && trialCols.indexOf(c) === -1) trialCols.push(c); });
      trialCols.sort(function (a, b) { return a - b; });
    } else {
      for (var c = 0; c < width; c++) if (c !== labelCol) trialCols.push(c);
    }
    var sdMode = o.sd === 'population' ? 'population' : 'sample';
    var spread = o.spread === 'halfRange' ? 'halfRange' : 'sd';
    var problems = [];
    var out = rows.map(function (r, ri) {
      r = r || [];
      var label = r[labelCol] == null ? '' : String(r[labelCol]).trim();
      var values = [];
      trialCols.forEach(function (col) {
        var cell = cellOf(r[col]);
        if (cell.kind === 'number') values.push(cell.value);
        else problems.push({ row: ri + 1, col: col, header: headers[col] == null ? '' : String(headers[col]), kind: cell.kind, text: cell.text || '', ambiguous: !!cell.ambiguous });
      });
      var n = values.length;
      var res = { label: label, values: values, n: n, mean: null, min: null, max: null, range: null, sd: null, err: null, row: ri + 1 };
      if (!n) {
        problems.push({ row: ri + 1, col: null, header: '', kind: 'empty', text: label });
        return res;
      }
      var sum = 0, min = Infinity, max = -Infinity;
      values.forEach(function (v) { sum += v; if (v < min) min = v; if (v > max) max = v; });
      var mean = sum / n;
      var ss = 0;
      values.forEach(function (v) { ss += (v - mean) * (v - mean); });
      var divisor = sdMode === 'sample' ? n - 1 : n;
      res.mean = mean; res.min = min; res.max = max; res.range = max - min;
      res.sd = divisor > 0 ? Math.sqrt(ss / divisor) : null;
      res.err = spread === 'halfRange' ? (max - min) / 2 : res.sd;
      return res;
    });
    return { rows: out, problems: problems, sd: sdMode, spread: spread, labelCol: labelCol, trialCols: trialCols };
  }

  function charted(rows) { return (rows || []).filter(function (r) { return r.n > 0; }); }

  function trialsPhrase(rows) {
    var ns = charted(rows).map(function (r) { return r.n; });
    if (!ns.length) return 'no trials';
    var lo = Math.min.apply(null, ns), hi = Math.max.apply(null, ns);
    if (lo === hi) return lo === 1 ? '1 trial' : lo + ' trials';
    return lo + ' to ' + hi + ' trials';
  }

  function spreadPhrase(spread, sd, short) {
    if (spread === 'halfRange') return short ? '± half the range' : '± half the range (half the distance from the lowest trial to the highest)';
    var kind = sd === 'population' ? 'population' : 'sample';
    return short ? '± 1 SD (' + kind + ')'
      : '± 1 standard deviation (' + kind + ', dividing by ' + (kind === 'sample' ? 'n − 1' : 'n') + ')';
  }

  function toSeries(rows) {
    var use = charted(rows);
    return {
      categories: use.map(function (r) { return r.label; }),
      series: [{
        label: 'Mean of ' + trialsPhrase(rows),
        values: use.map(function (r) { return r.mean; }),
        errors: use.map(function (r) { return r.err == null ? 0 : r.err; })
      }]
    };
  }

  function caption(result) {
    return 'Mean of ' + trialsPhrase(result.rows) + '. Error bars: ' + spreadPhrase(result.spread, result.sd, true) + '.';
  }

  /* ── the axis ──────────────────────────────────────────────────────── */
  function niceMax(v) {   /* the same rule as ChartSvg.niceMax */
    if (v <= 0) return 1;
    var mag = Math.pow(10, Math.floor(Math.log10(v)));
    var norm = v / mag;
    var step = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
    return step * mag;
  }
  /* The top is the largest mean + error with 5% room, moved out to a whole step; the bottom is 0
     unless a mean minus its error is below 0 (5% room likewise). The step is a 1, 2 or 5 times a
     power of ten that gives about six intervals. (It was niceMax(top x 1.15), which gave a chart
     whose largest bar reached 102 a 0-200 axis, half empty: AI-301.) Worked from every row, so a
     reveal never moves it. */
  function axis(rows) {
    var top = 0, bottom = 0;
    charted(rows).forEach(function (r) {
      var e = r.err || 0;
      if (r.mean + e > top) top = r.mean + e;
      if (r.mean - e < bottom) bottom = r.mean - e;
      if (r.mean > top) top = r.mean;
      if (r.mean < bottom) bottom = r.mean;
    });
    var hi = top > 0 ? top * 1.05 : (bottom < 0 ? 0 : 1);
    var lo = bottom < 0 ? bottom * 1.05 : 0;
    var step = niceMax((hi - lo) / 6);
    hi = Math.ceil(hi / step - 1e-9) * step;
    lo = -Math.ceil(-lo / step - 1e-9) * step;
    return { lo: clean(lo), hi: clean(hi), step: step };
  }

  /* ── text ──────────────────────────────────────────────────────────── */
  function clean(x) { var r = Math.round(x * 1e9) / 1e9; return r === 0 ? 0 : r; }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmt(v, decimals) {
    var d = decimals == null ? 2 : decimals;
    var k = Math.pow(10, d);
    var r = Math.round(v * k) / k;
    return String(r === 0 ? 0 : r).replace('-', '−');
  }
  function tickText(v) {
    if (Math.abs(v) >= 1000000) return fmt(v / 1000000, 2) + 'M';
    if (Math.abs(v) >= 10000) return fmt(v / 1000, 1) + 'k';
    return fmt(v, 3);
  }
  function estimate(text, size, bold) { return String(text).length * size * (bold ? 0.66 : 0.62); }

  /* The longest start of `text` that fits maxW with an ellipsis after it. */
  function shorten(text, size, bold, maxW, m) {
    if (m(text, size, bold) <= maxW) return text;
    var lo = 0, hi = text.length;
    while (lo < hi) {
      var mid = Math.ceil((lo + hi) / 2);
      if (m(text.slice(0, mid).replace(/\s+$/, '') + '…', size, bold) <= maxW) lo = mid; else hi = mid - 1;
    }
    return lo ? text.slice(0, lo).replace(/\s+$/, '') + '…' : '';
  }
  /* Greedy word wrap to at most maxLines lines of maxW; the last line is shortened if words are left. */
  function wrap(text, size, bold, maxW, maxLines, m) {
    text = String(text || '').replace(/\s+/g, ' ').trim();
    if (!text) return [];
    if (m(text, size, bold) <= maxW) return [text];
    var words = text.split(' '), lines = [], cur = '', start = 0;
    for (var i = 0; i < words.length; i++) {
      var tryLine = cur ? cur + ' ' + words[i] : words[i];
      if (m(tryLine, size, bold) <= maxW) { cur = tryLine; continue; }
      if (lines.length === maxLines - 1) break;          /* the last line: the rest is shortened below */
      if (cur) {
        lines.push(cur); cur = words[i]; start = i;
        if (m(cur, size, bold) > maxW && lines.length < maxLines - 1) { lines.push(shorten(cur, size, bold, maxW, m)); cur = ''; start = i + 1; }
      } else { lines.push(shorten(words[i], size, bold, maxW, m)); start = i + 1; }
    }
    var rest = words.slice(start).join(' ');
    if (rest) lines.push(shorten(rest, size, bold, maxW, m));
    return lines.slice(0, maxLines).filter(function (l) { return l !== ''; });
  }

  /* ── the chart ─────────────────────────────────────────────────────────
     built: { categories, means, errors (or null), kind: 'bar' | 'line', shown (default all),
              yLabel, xLabel, caption, color, dash, axis (default axis() of the rows) }
     o:     { W, H, title, showValues, idPrefix, measure }
     Marks carry classes and data attributes the suites read: g.lab-plot (data-y-max, data-y-min,
     data-shown, data-total, data-plot = "x y w h"), rect.lab-bar / circle.lab-point (data-mean),
     g.lab-err (data-err). */
  function draw(built, o) {
    o = o || {};
    var W = o.W || 640, H = o.H || 400, id = o.idPrefix || 'cs';
    var m = typeof o.measure === 'function' ? o.measure : estimate;
    var cats = (built.categories || []).map(function (c) { return String(c == null ? '' : c); });
    var means = built.means || [], errs = built.errors || null;
    var n = cats.length;
    var shown = typeof built.shown === 'number' ? Math.max(0, Math.min(n, Math.floor(built.shown))) : n;
    var kind = built.kind === 'line' ? 'line' : 'bar';
    var color = built.color || '#6c8ef5';
    var ax = built.axis || axis(cats.map(function (c, i) { return { n: 1, mean: means[i], err: errs ? errs[i] : 0 }; }));

    /* vertical layout, top down */
    var parts = [];
    var title = o.title || '';
    var titleLines = title ? wrap(title, FS_TITLE, true, W - 24, 2, m) : [];
    var y0 = titleLines.length ? 8 + titleLines.length * LINE_TITLE + 24 : 22;
    var capLines = wrap(built.caption || '', FS, false, W - 24, 2, m);
    var xLabelLines = built.xLabel ? wrap(built.xLabel, FS, false, W - 120, 1, m) : [];

    /* left: the y-axis title (rotated) and the widest tick */
    var ticks = [];
    for (var t = ax.lo; t <= ax.hi + ax.step * 1e-6; t += ax.step) ticks.push(clean(t));
    var tickW = 0;
    ticks.forEach(function (v) { tickW = Math.max(tickW, m(tickText(v), FS, false)); });
    var plotLeft = (built.yLabel ? 40 : 8) + Math.ceil(tickW) + 10;
    var plotRight = W - 16;
    var plotW = plotRight - plotLeft;
    var slot = n ? plotW / n : plotW;

    /* category labels: up to two lines inside their slot */
    var catLines = cats.map(function (c) { return wrap(c, FS, false, Math.max(slot - 8, 10), 2, m); });
    var catRows = catLines.reduce(function (a, l) { return Math.max(a, l.length); }, 1);

    var bottomBlock = 8 + catRows * LINE + (xLabelLines.length ? LINE + 4 : 0) + (capLines.length ? capLines.length * LINE + 8 : 0) + 6;
    var plotTop = y0;
    var plotBottom = H - bottomBlock;
    var plotH = Math.max(plotBottom - plotTop, 40);
    plotBottom = plotTop + plotH;
    function toY(v) { return plotBottom - (v - ax.lo) / (ax.hi - ax.lo) * plotH; }
    function cx(i) { return plotLeft + slot * (i + 0.5); }

    /* the y-axis title: as long as the plot is tall */
    var yLabel = built.yLabel ? shorten(String(built.yLabel), FS, false, plotH, m) : '';

    /* value labels: two decimals if every label fits its slot, else one, else none */
    var decimals = null;
    if (o.showValues && n) {
      for (var d = 2; d >= 0; d--) {
        var widest = 0;
        means.forEach(function (v) { if (v != null) widest = Math.max(widest, m(fmt(v, d), FS, false)); });
        if (widest <= slot - 6) { decimals = d; break; }
      }
    }

    var desc = describe(cats, means, errs, shown, kind, built, decimals == null ? 2 : decimals);
    parts.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-labelledby="' + id + '-title ' + id + '-desc" font-family="Inter, system-ui, sans-serif">');
    parts.push('<title id="' + id + '-title">' + esc(title || (kind === 'line' ? 'Line chart' : 'Bar chart') + ' of the means') + '</title><desc id="' + id + '-desc">' + esc(desc) + '</desc>');
    parts.push('<rect width="' + W + '" height="' + H + '" fill="#ffffff"/>');
    titleLines.forEach(function (l, i) {
      parts.push('<text class="lab-title" x="' + W / 2 + '" y="' + (8 + (i + 1) * LINE_TITLE - 6) + '" text-anchor="middle" font-size="' + FS_TITLE + '" font-weight="700" fill="' + INK + '">' + esc(l) + '</text>');
    });

    parts.push('<g class="lab-plot" data-y-max="' + ax.hi + '" data-y-min="' + ax.lo + '" data-shown="' + shown + '" data-total="' + n + '" data-plot="' + [plotLeft, plotTop, plotW, plotH].map(function (v) { return v.toFixed(1); }).join(' ') + '">');
    ticks.forEach(function (v) {
      var y = toY(v).toFixed(1);
      parts.push('<line x1="' + plotLeft + '" y1="' + y + '" x2="' + plotRight + '" y2="' + y + '" stroke="' + GRID + '" stroke-width="1"/>');
      parts.push('<text class="lab-tick" x="' + (plotLeft - 8) + '" y="' + (toY(v) + 7).toFixed(1) + '" text-anchor="end" font-size="' + FS + '" fill="' + MUTED + '">' + esc(tickText(v)) + '</text>');
    });
    var zeroY = toY(Math.max(ax.lo, Math.min(0, ax.hi)));
    parts.push('<line x1="' + plotLeft + '" y1="' + plotTop + '" x2="' + plotLeft + '" y2="' + plotBottom.toFixed(1) + '" stroke="' + AXIS + '" stroke-width="1.5"/>');
    parts.push('<line x1="' + plotLeft + '" y1="' + zeroY.toFixed(1) + '" x2="' + plotRight + '" y2="' + zeroY.toFixed(1) + '" stroke="' + AXIS + '" stroke-width="1.5"/>');

    /* the marks: the first `shown` conditions */
    var barW = Math.min(slot * 0.6, 90);
    var pts = [];
    for (var i = 0; i < shown; i++) {
      var v = means[i];
      if (v == null || !isFinite(v)) continue;
      var e = errs && errs[i] ? Math.abs(errs[i]) : 0;
      var x = cx(i), y = toY(v);
      if (kind === 'bar') {
        var top = Math.min(y, zeroY), h = Math.abs(zeroY - y);
        parts.push('<rect class="lab-bar" data-mean="' + clean(v) + '" x="' + (x - barW / 2).toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + Math.max(h, 0).toFixed(1) + '" fill="' + color + '" rx="2"/>');
      }
      pts.push([x, y, v, e]);
    }
    if (kind === 'line' && pts.length > 1) {
      parts.push('<polyline class="lab-line" points="' + pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') + '" fill="none" stroke="' + color + '" stroke-width="3"' + (built.dash ? ' stroke-dasharray="' + built.dash + '"' : '') + '/>');
    }
    pts.forEach(function (p) {
      if (p[3]) {
        var yt = toY(p[2] + p[3]), yb = toY(p[2] - p[3]);
        parts.push('<g class="lab-err" data-err="' + clean(p[3]) + '" stroke="' + INK + '" stroke-width="2">' +
          '<line x1="' + p[0].toFixed(1) + '" y1="' + yt.toFixed(1) + '" x2="' + p[0].toFixed(1) + '" y2="' + yb.toFixed(1) + '"/>' +
          '<line x1="' + (p[0] - 7).toFixed(1) + '" y1="' + yt.toFixed(1) + '" x2="' + (p[0] + 7).toFixed(1) + '" y2="' + yt.toFixed(1) + '"/>' +
          '<line x1="' + (p[0] - 7).toFixed(1) + '" y1="' + yb.toFixed(1) + '" x2="' + (p[0] + 7).toFixed(1) + '" y2="' + yb.toFixed(1) + '"/></g>');
      }
      if (kind === 'line') parts.push('<circle class="lab-point" data-mean="' + clean(p[2]) + '" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="6" fill="' + color + '" stroke="#ffffff" stroke-width="1.5"/>');
    });
    if (decimals != null) {
      pts.forEach(function (p) {
        var above = p[2] >= 0;
        var edge = above ? toY(p[2] + p[3]) : toY(p[2] - p[3]);
        if (kind === 'line' && !p[3]) edge = above ? p[1] - 6 : p[1] + 6;
        var ly = above ? edge - 8 : edge + 22;
        parts.push('<text class="lab-value" x="' + p[0].toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="middle" font-size="' + FS + '" fill="' + INK + '">' + esc(fmt(p[2], decimals)) + '</text>');
      });
    }
    parts.push('</g>');

    /* under the plot: category labels, the x title, the caption */
    var yCat = plotBottom + 8 + 18;
    catLines.forEach(function (lines, i) {
      lines.forEach(function (l, li) {
        parts.push('<text class="lab-cat" x="' + cx(i).toFixed(1) + '" y="' + (yCat + li * LINE).toFixed(1) + '" text-anchor="middle" font-size="' + FS + '" fill="' + MUTED + '">' + esc(l) + '</text>');
      });
    });
    var yNext = plotBottom + 8 + catRows * LINE;
    if (xLabelLines.length) {
      yNext += LINE + 4;
      parts.push('<text class="lab-xlabel" x="' + ((plotLeft + plotRight) / 2).toFixed(1) + '" y="' + (yNext - 6).toFixed(1) + '" text-anchor="middle" font-size="' + FS + '" font-weight="600" fill="' + INK + '">' + esc(xLabelLines[0]) + '</text>');
    }
    capLines.forEach(function (l, i) {
      parts.push('<text class="lab-caption" x="' + W / 2 + '" y="' + (yNext + 8 + (i + 1) * LINE - 6).toFixed(1) + '" text-anchor="middle" font-size="' + FS + '" fill="' + INK + '">' + esc(l) + '</text>');
    });
    if (yLabel) {
      var ycy = (plotTop + plotBottom) / 2;
      parts.push('<text class="lab-ylabel" x="26" y="' + ycy.toFixed(1) + '" text-anchor="middle" font-size="' + FS + '" fill="' + MUTED + '" transform="rotate(-90 26 ' + ycy.toFixed(1) + ')">' + esc(yLabel) + '</text>');
    }
    parts.push('</svg>');
    return parts.join('');
  }

  function describe(cats, means, errs, shown, kind, built, decimals) {
    var n = cats.length;
    var what = (kind === 'line' ? 'Line chart' : 'Bar chart') + ' of the means';
    var head = n === shown
      ? what + ' for ' + n + ' condition' + (n === 1 ? '' : 's') + (built.xLabel ? ' of ' + built.xLabel : '') + ': '
      : what + ', ' + shown + ' of ' + n + ' conditions shown so far' + (shown ? ': ' : '.');
    var items = [];
    for (var i = 0; i < shown; i++) {
      if (means[i] == null) continue;
      items.push(cats[i] + ' ' + fmt(means[i], decimals) + (errs && errs[i] ? ' ± ' + fmt(errs[i], decimals) : ''));
    }
    var out = head + items.join(', ') + (items.length ? '.' : '');
    if (built.caption) out += ' ' + built.caption;
    return out;
  }

  global.ChartLab = {
    analyze: analyze, toSeries: toSeries, caption: caption, trialsPhrase: trialsPhrase, spreadPhrase: spreadPhrase,
    axis: axis, draw: draw, cellOf: cellOf, fmt: fmt, niceMax: niceMax, wrap: wrap
  };
})(typeof window !== 'undefined' ? window : this);
