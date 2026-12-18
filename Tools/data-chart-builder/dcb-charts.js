/* dcb-charts.js — 038's histogram and dot plot (improvement list M16), drawn as SVG strings from plain
   data. Pure: no DOM, no storage. A plain global script publishing window.DcbCharts.

     DcbCharts.histogramBins(built, o)   built: { bins: [{ lo, hi, count }], n, label, color }
     DcbCharts.dotPlot(built, o)         built: { stacks: [{ value, count }], dots, decimals, label, color }
     DcbCharts.DOT_LIMITS                { distinct: 25, dots: 80 }
     DcbCharts.segmentedBars(built, o)   a 100% segmented bar chart (two-way tables, WM09)
     DcbCharts.stemPlot(built, o)        a stem-and-leaf plot in a monospace layout, one or back to back (WM09)
     DcbCharts.TWOWAY_LIMITS             { rows: 6, cols: 6 }

   o: { W, H, title, showValues, idPrefix } (the page's chartOpts() passes more; the rest is ignored).

   They follow _shared/chart-svg.js's conventions (role="img", a <title> and a generated <desc> named by
   aria-labelledby, a white ground, the ink and grid colours) but live with the tool: the spec put them in
   ChartSvg, and this wave's rules kept every worker out of _shared/ (HISTORY.md, M16). Nothing in
   ChartSvg changed, so its 21 adopters and chart-svg-draw-parity.test.mjs are untouched. ChartSvg's own
   histogram() is 037's letter-grade chart and is not this.

   TYPE IS SIZED FOR THE PROJECTOR: the viewBox is 640 x 400, the page draws it about 520 px wide at
   1280 x 720, and every label here is 20 units or more, so nothing is under 16 px there
   (smoke-hist-dot.mjs measures it). Bars touch; a bar's edges are labelled at the bin boundaries, every
   k-th one when they would collide. The count axis has whole-number ticks. A one-series chart in
   grayscale is the darkest grey, solid, as ChartSvg's first series is. */
(function (global) {
  'use strict';

  var INK = '#16222e', MUTED = '#4a5966', GRID = '#e1e5ea', AXIS = '#8a96a1';
  var FS = { title: 22, tick: 20, axis: 20, value: 20, msg: 20 };
  var DOT_LIMITS = { distinct: 25, dots: 80 };

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function num(x) {
    var r = Math.round(x * 1e10) / 1e10;
    return String(r === 0 ? 0 : r);
  }
  function lum(hex) {
    var c = [1, 3, 5].map(function (i) {
      var v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function textOn(hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return INK;
    var l = lum(hex), li = lum(INK);
    return (Math.max(l, li) + 0.05) / (Math.min(l, li) + 0.05) >= (1.05 / (l + 0.05)) ? INK : '#ffffff';
  }
  /* Rough text width for the label-thinning rule (Inter / DejaVu digits are about 0.6 em). */
  function textW(s, fs) { return String(s).length * fs * 0.6; }

  function opts(o) {
    o = o || {};
    return {
      W: o.W || 640, H: o.H || 400, title: o.title || '', showValues: !!o.showValues,
      idPrefix: o.idPrefix || 'cs', xLabel: o.xLabel || ''
    };
  }
  function open(c, kindTitle, desc) {
    var tid = c.idPrefix + '-title', did = c.idPrefix + '-desc';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + c.W + ' ' + c.H + '" role="img" aria-labelledby="' + tid + ' ' + did + '" font-family="Inter, system-ui, sans-serif">' +
      '<title id="' + tid + '">' + esc(c.title || kindTitle) + '</title><desc id="' + did + '">' + esc(desc) + '</desc>' +
      '<rect width="' + c.W + '" height="' + c.H + '" fill="#ffffff"/>' +
      (c.title ? '<text x="' + (c.W / 2) + '" y="28" text-anchor="middle" font-size="' + FS.title + '" font-weight="700" fill="' + INK + '">' + esc(c.title.length > 46 ? c.title.slice(0, 45) + '…' : c.title) + '</text>' : '');
  }

  /* Whole-number count ticks: a step of 1, 2, 5, 10, ... with at most 6 ticks above zero. */
  function countAxis(maxCount) {
    var step = 1, k = 0, steps = [1, 2, 5];
    while (Math.ceil(maxCount / step) > 6) { k++; step = steps[k % 3] * Math.pow(10, Math.floor(k / 3)); }
    var top = Math.max(step, Math.ceil(maxCount / step) * step);
    if (top === maxCount && maxCount > 0) top += step;   // room above the tallest bar for its count
    return { step: step, top: top };
  }

  /* Labels along an axis every `every` positions, so neighbours never overlap. */
  function thinning(n, spacingPx, widest) {
    var every = 1;
    while (every < n && spacingPx * every < widest + 8) every++;
    return every;
  }

  function histogramBins(built, o) {
    var c = opts(o), W = c.W, H = c.H;
    var bins = built.bins, nb = bins.length;
    var pad = { top: c.title ? 46 : 22, right: 28, bottom: 86, left: 74 };
    var plotW = W - pad.left - pad.right, plotH = H - pad.top - pad.bottom;
    var maxCount = bins.reduce(function (a, b) { return Math.max(a, b.count); }, 0);
    var ax = countAxis(maxCount);
    var bw = plotW / nb;
    var fill = built.color || '#0072B2';
    var x0 = pad.left, yBase = pad.top + plotH;
    var toY = function (v) { return yBase - v / ax.top * plotH; };

    var parts = [];
    var desc = 'Histogram of ' + built.n + ' value' + (built.n === 1 ? '' : 's') + ' in ' + nb + ' bin' + (nb === 1 ? '' : 's') + ': ' +
      bins.map(function (b) { return num(b.lo) + ' to ' + num(b.hi) + ': ' + b.count; }).join(', ') +
      '. Each bin includes its lower edge and not its upper edge.' + (built.label ? ' Values: ' + built.label + '.' : '');
    parts.push(open(c, 'Histogram', desc));

    for (var t = 0; t <= ax.top; t += ax.step) {
      var y = toY(t);
      parts.push('<line x1="' + x0 + '" y1="' + y.toFixed(1) + '" x2="' + (W - pad.right) + '" y2="' + y.toFixed(1) + '" stroke="' + GRID + '" stroke-width="1"/>');
      parts.push('<text x="' + (x0 - 10) + '" y="' + (y + 7).toFixed(1) + '" text-anchor="end" font-size="' + FS.tick + '" fill="' + MUTED + '">' + t + '</text>');
    }
    var valueInk = textOn(fill);
    bins.forEach(function (b, i) {
      var x = x0 + i * bw, top = toY(b.count), h = yBase - top;
      parts.push('<rect class="hist-bar" data-count="' + b.count + '" x="' + x.toFixed(2) + '" y="' + top.toFixed(2) + '" width="' + bw.toFixed(2) + '" height="' + h.toFixed(2) + '" fill="' + fill + '" stroke="' + INK + '" stroke-width="1.2"/>');
      if (c.showValues && b.count > 0) {
        var inside = h > FS.value + 10;
        parts.push('<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (inside ? top + FS.value + 2 : top - 6).toFixed(1) + '" text-anchor="middle" font-size="' + FS.value + '" font-weight="600" fill="' + (inside ? valueInk : INK) + '">' + b.count + '</text>');
      }
    });
    parts.push('<line x1="' + x0 + '" y1="' + pad.top + '" x2="' + x0 + '" y2="' + yBase + '" stroke="' + AXIS + '" stroke-width="1.5"/>');
    parts.push('<line x1="' + x0 + '" y1="' + yBase + '" x2="' + (W - pad.right) + '" y2="' + yBase + '" stroke="' + AXIS + '" stroke-width="1.5"/>');

    var edges = bins.map(function (b) { return b.lo; }).concat([bins[nb - 1].hi]);
    var widest = edges.reduce(function (a, e) { return Math.max(a, textW(num(e), FS.tick)); }, 0);
    var every = thinning(edges.length, bw, widest);
    edges.forEach(function (e, i) {
      var x = x0 + i * bw;
      parts.push('<line x1="' + x.toFixed(2) + '" y1="' + yBase + '" x2="' + x.toFixed(2) + '" y2="' + (yBase + 6) + '" stroke="' + AXIS + '" stroke-width="1.5"/>');
      if (i % every === 0) parts.push('<text class="edge" x="' + x.toFixed(2) + '" y="' + (yBase + 28) + '" text-anchor="middle" font-size="' + FS.tick + '" fill="' + MUTED + '">' + esc(num(e)) + '</text>');
    });
    var xl = c.xLabel || built.label || '';
    if (xl) parts.push('<text x="' + (x0 + plotW / 2).toFixed(1) + '" y="' + (H - 18) + '" text-anchor="middle" font-size="' + FS.axis + '" fill="' + INK + '">' + esc(xl.length > 44 ? xl.slice(0, 43) + '…' : xl) + '</text>');
    var ly = pad.top + plotH / 2;
    parts.push('<text x="22" y="' + ly.toFixed(1) + '" text-anchor="middle" font-size="' + FS.axis + '" fill="' + INK + '" transform="rotate(-90 22 ' + ly.toFixed(1) + ')">Frequency</text>');
    parts.push('</svg>');
    return parts.join('');
  }

  function message(c, text, kind) {
    return open(c, kind, text) +
      '<text x="' + (c.W / 2) + '" y="' + (c.H / 2 - 25) + '" text-anchor="middle" font-size="' + FS.msg + '" fill="' + INK + '">A dot plot suits up to 25 different values</text>' +
      '<text x="' + (c.W / 2) + '" y="' + (c.H / 2 + 5) + '" text-anchor="middle" font-size="' + FS.msg + '" fill="' + INK + '">and 80 values in all; try a histogram.</text></svg>';
  }

  function dotPlot(built, o) {
    var c = opts(o), W = c.W, H = c.H;
    var stacks = built.stacks;
    if (!stacks.length) return message(c, 'No values to plot.', 'Dot plot');
    if (stacks.length > DOT_LIMITS.distinct || built.dots > DOT_LIMITS.dots) {
      return message(c, 'A dot plot suits up to 25 different values and 80 values in all; try a histogram. This column has ' + stacks.length + ' different values and ' + built.dots + ' values in all.', 'Dot plot');
    }
    var pad = { top: c.title ? 46 : 22, right: 34, bottom: 86, left: 34 };
    var plotW = W - pad.left - pad.right, plotH = H - pad.top - pad.bottom;
    var min = stacks[0].value, max = stacks[stacks.length - 1].value;
    var span = max - min;
    /* A tick every unit, or every 0.5 when the span is under 5; past 60 ticks the step grows (2, 5, 10, ...)
       so a line from 0 to 1,000 is still a line. */
    var step = span < 5 ? 0.5 : 1, k = 0, grow = [2, 5, 10];
    while (span / step > 60) { step = grow[k % 3] * Math.pow(10, Math.floor(k / 3)); k++; }
    var lo = Math.floor(min / step) * step - step, hi = Math.ceil(max / step) * step + step;
    var toX = function (v) { return pad.left + (v - lo) / (hi - lo) * plotW; };
    var yLine = pad.top + plotH;
    var maxCount = stacks.reduce(function (a, s) { return Math.max(a, s.count); }, 0);
    var gap = Infinity;
    for (var i = 1; i < stacks.length; i++) gap = Math.min(gap, toX(stacks[i].value) - toX(stacks[i - 1].value));
    var r = Math.max(3, Math.min(14, gap / 2 * 0.9, (plotH - (c.showValues ? 30 : 6)) / (2 * maxCount) * 0.92));
    var fill = built.color || '#0072B2';

    var desc = 'Dot plot of ' + built.dots + ' value' + (built.dots === 1 ? '' : 's') + ', one dot each, stacked over a number line: ' +
      stacks.map(function (s) { return num(s.value) + ': ' + s.count + ' dot' + (s.count === 1 ? '' : 's'); }).join(', ') + '.' +
      (built.decimals ? ' Values are rounded to one decimal place.' : '') + (built.label ? ' Values: ' + built.label + '.' : '');
    var parts = [open(c, 'Dot plot', desc)];

    parts.push('<line x1="' + pad.left + '" y1="' + yLine + '" x2="' + (W - pad.right) + '" y2="' + yLine + '" stroke="' + INK + '" stroke-width="2"/>');
    var nTicks = Math.round((hi - lo) / step);
    var tickPx = plotW / nTicks;
    var widest = 0;
    for (i = 0; i <= nTicks; i++) widest = Math.max(widest, textW(num(lo + i * step), FS.tick));
    var every = thinning(nTicks + 1, tickPx, widest);
    for (i = 0; i <= nTicks; i++) {
      var v = Math.round((lo + i * step) * 1e10) / 1e10;
      var x = toX(v), major = i % every === 0;
      parts.push('<line x1="' + x.toFixed(2) + '" y1="' + (yLine - (major ? 7 : 4)) + '" x2="' + x.toFixed(2) + '" y2="' + (yLine + (major ? 7 : 4)) + '" stroke="' + INK + '" stroke-width="1.5"/>');
      if (major) parts.push('<text class="tick" x="' + x.toFixed(2) + '" y="' + (yLine + 32) + '" text-anchor="middle" font-size="' + FS.tick + '" fill="' + MUTED + '">' + esc(num(v)) + '</text>');
    }
    stacks.forEach(function (s) {
      var x = toX(s.value);
      for (var j = 0; j < s.count; j++) {
        var cy = yLine - 10 - r - j * 2 * r;
        parts.push('<circle class="dot" data-value="' + num(s.value) + '" cx="' + x.toFixed(2) + '" cy="' + cy.toFixed(2) + '" r="' + (r * 0.9).toFixed(2) + '" fill="' + fill + '" stroke="' + INK + '" stroke-width="1"/>');
      }
      if (c.showValues && s.count > 1) {
        var topY = yLine - 10 - 2 * r * s.count - 6;
        parts.push('<text x="' + x.toFixed(2) + '" y="' + topY.toFixed(1) + '" text-anchor="middle" font-size="' + FS.value + '" font-weight="600" fill="' + INK + '">' + s.count + '</text>');
      }
    });
    var xl = c.xLabel || built.label || '';
    if (xl) parts.push('<text x="' + (pad.left + plotW / 2).toFixed(1) + '" y="' + (H - 18) + '" text-anchor="middle" font-size="' + FS.axis + '" fill="' + INK + '">' + esc(xl.length > 44 ? xl.slice(0, 43) + '…' : xl) + '</text>');
    parts.push('</svg>');
    return parts.join('');
  }

  /* ── WM09: two-way tables and stem-and-leaf plots ─────────────────────────────────────────────────────
     Sized for the projector at 24 units: on the stage the chart is drawn at about its own size or larger
     (the stage column is 600 px or more wide for a 640-unit viewBox), so these labels land at 22 px or
     more in the stage's side-by-side layout and the smoke measures them. */
  var FS2 = { title: 26, label: 24, value: 24, legend: 24 };
  var TWOWAY_LIMITS = { rows: 6, cols: 6 };
  function cut(s, n) { s = String(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function pct(x) { return (Math.round(x * 10) / 10) + '%'; }

  /* built: { bars: [{ label, n, values: [percent per segment] }], segments: [{ label, color }], axisLabel }.
     Every bar runs from 0 to 100 percent, so bars of different sizes compare. */
  function segmentedBars(built, o) {
    var c = opts(o), W = c.W, H = c.H;
    var bars = built.bars, segs = built.segments;
    var longest = bars.reduce(function (a, b) { return Math.max(a, Math.min(12, String(b.label).length)); }, 1);
    var pad = { top: c.title ? 50 : 22, right: 44, bottom: 74, left: Math.min(236, Math.max(70, longest * FS2.label * 0.7 + 22)) };
    /* The legend flows in lines under the title. */
    var lines = [[]], lx = pad.left, maxX = W - pad.right;
    segs.forEach(function (sg, i) {
      var label = cut(sg.label, 14), w = 26 + textW(label, FS2.legend) + 18;
      if (lines[lines.length - 1].length && lx + w > maxX) { lines.push([]); lx = pad.left; }
      lines[lines.length - 1].push({ i: i, label: label, x: lx, w: w });
      lx += w;
    });
    var legendH = lines.length * 32 + 6;
    var top = pad.top + legendH;
    /* Each bar gets at least 42 units, so a value (24 units of type) always fits inside its bar; the page
       draws the viewBox by its own size, so a taller chart simply scales. */
    H = c.H = Math.max(H, Math.ceil(top + bars.length * 42 + pad.bottom));
    var plotW = W - pad.left - pad.right, plotH = H - top - pad.bottom;
    var band = plotH / bars.length, bh = Math.min(band - 8, 70);
    var parts = [];
    var desc = (built.axisLabel || 'Percent') + ', one bar each for ' + bars.map(function (b) { return b.label; }).join(', ') + ': ' +
      bars.map(function (b) { return b.label + ' (' + b.n + '): ' + segs.map(function (sg, j) { return sg.label + ' ' + pct(b.values[j]); }).join(', '); }).join('; ') + '.';
    parts.push(open(c, 'Segmented bar chart', desc));
    lines.forEach(function (ln, li) {
      ln.forEach(function (it) {
        var y = pad.top + li * 32;
        parts.push('<rect x="' + it.x + '" y="' + (y + 3) + '" width="22" height="22" fill="' + segs[it.i].color + '" stroke="' + INK + '" stroke-width="1.2"/>');
        parts.push('<text class="legend" x="' + (it.x + 30) + '" y="' + (y + 22) + '" font-size="' + FS2.legend + '" fill="' + INK + '">' + esc(it.label) + '</text>');
      });
    });
    var toX = function (v) { return pad.left + v / 100 * plotW; };
    [0, 25, 50, 75, 100].forEach(function (t) {
      var x = toX(t);
      parts.push('<line x1="' + x.toFixed(1) + '" y1="' + top + '" x2="' + x.toFixed(1) + '" y2="' + (top + plotH) + '" stroke="' + GRID + '" stroke-width="1"/>');
      parts.push('<text class="tick" x="' + x.toFixed(1) + '" y="' + (top + plotH + 28) + '" text-anchor="middle" font-size="' + FS2.label + '" fill="' + MUTED + '">' + t + '%</text>');
    });
    bars.forEach(function (b, i) {
      var y = top + i * band + (band - bh) / 2, acc = 0;
      parts.push('<text class="bar-label" x="' + (pad.left - 10) + '" y="' + (y + bh / 2 + 8).toFixed(1) + '" text-anchor="end" font-size="' + FS2.label + '" font-weight="600" fill="' + INK + '">' + esc(cut(b.label, 12)) + '</text>');
      b.values.forEach(function (v, j) {
        if (!(v > 0)) return;
        var x = toX(acc), w = v / 100 * plotW;
        parts.push('<rect class="seg" data-seg="' + j + '" data-pct="' + v + '" x="' + x.toFixed(2) + '" y="' + y.toFixed(2) + '" width="' + w.toFixed(2) + '" height="' + bh.toFixed(2) + '" fill="' + segs[j].color + '" stroke="' + INK + '" stroke-width="1.2"/>');
        var label = pct(v);
        if (c.showValues && w >= textW(label, FS2.value) + 10 && bh >= FS2.value + 4) {
          parts.push('<text class="seg-value" x="' + (x + w / 2).toFixed(1) + '" y="' + (y + bh / 2 + 8).toFixed(1) + '" text-anchor="middle" font-size="' + FS2.value + '" font-weight="600" fill="' + textOn(segs[j].color) + '">' + esc(label) + '</text>');
        }
        acc += v;
      });
    });
    parts.push('<line x1="' + pad.left + '" y1="' + (top + plotH) + '" x2="' + (W - pad.right) + '" y2="' + (top + plotH) + '" stroke="' + AXIS + '" stroke-width="1.5"/>');
    parts.push('<line x1="' + pad.left + '" y1="' + top + '" x2="' + pad.left + '" y2="' + (top + plotH) + '" stroke="' + AXIS + '" stroke-width="1.5"/>');
    parts.push('</svg>');
    return parts.join('');
  }

  /* built: one column { rows: [{ stem, neg, leaves: [] }], key, n, label, unit, rounded }, or back to back
     { back: true, rows: [{ stem, neg, leavesA, leavesB }], labelA, labelB, nA, nB, key, unit, rounded }.
     Leaves are digits in a monospace face; every row is one line, empty stems included. */
  function stemPlot(built, o) {
    var c = opts(o);
    var back = !!built.back, FSZ = 26, CW = FSZ * 0.6, LH = 36;
    var rows = built.rows;
    var stemChars = rows.reduce(function (a, r) { return Math.max(a, String(r.stem).length); }, 1);
    var leafStr = function (l) { return l.join(' '); };
    var lenA = back ? rows.reduce(function (a, r) { return Math.max(a, leafStr(r.leavesA).length); }, 0) : 0;
    var lenB = rows.reduce(function (a, r) { return Math.max(a, leafStr(back ? r.leavesB : r.leaves).length); }, 0);
    var pad = 28;
    var bodyW = (back ? lenA * CW + 22 : 0) + stemChars * CW + 44 + lenB * CW;
    var keyLines = [built.key ? 'Key: ' + built.key : '', back ? ('n = ' + built.nA + ' and ' + built.nB) : ('n = ' + built.n)];
    if (built.rounded) keyLines.push('Values are rounded to the leaf unit (' + num(built.unit) + ').');
    keyLines = keyLines.filter(Boolean);
    var keyW = keyLines.reduce(function (a, k) { return Math.max(a, k.length * FSZ * 0.58); }, 0);
    var headLines = back ? 1 : 0;
    var W = Math.max(c.W, Math.ceil(Math.max(bodyW, keyW) + pad * 2));
    var titleH = c.title ? 44 : 14;
    var H = Math.max(c.H, Math.ceil(titleH + headLines * LH + rows.length * LH + 16 + keyLines.length * LH + 20));
    var desc = (back ? 'Back-to-back stem-and-leaf plot' : 'Stem-and-leaf plot') + ' of ' + (back ? built.nA + ' and ' + built.nB + ' values' : built.n + ' value' + (built.n === 1 ? '' : 's')) +
      ', ' + rows.length + ' stem' + (rows.length === 1 ? '' : 's') + '. Key: ' + built.key + '. ' +
      rows.map(function (r) {
        return 'Stem ' + r.stem + ': ' + (back ? (r.leavesA.length ? r.leavesA.join(' ') : 'no leaves') + ' on the left, ' + (r.leavesB.length ? r.leavesB.join(' ') : 'no leaves') + ' on the right' : (r.leaves.length ? 'leaves ' + r.leaves.join(' ') : 'no leaves')) + '.';
      }).join(' ') + (back ? ' Left: ' + (built.labelA || 'first column') + '. Right: ' + (built.labelB || 'second column') + '.' : (built.label ? ' Values: ' + built.label + '.' : ''));
    var c2 = { W: W, H: H, title: c.title, idPrefix: c.idPrefix };
    var parts = [open(c2, 'Stem-and-leaf plot', desc)];
    var mono = 'JetBrains Mono, Fira Mono, DejaVu Sans Mono, monospace';
    var x0 = (W - bodyW) / 2;
    var stemX = x0 + (back ? lenA * CW + 22 : 0);
    var y = titleH + (headLines ? LH : 0);
    if (back) {
      parts.push('<text class="side-label" x="' + (stemX - 10) + '" y="' + (titleH + 24) + '" text-anchor="end" font-size="' + FS2.label + '" font-weight="700" fill="' + INK + '">' + esc(cut(built.labelA || 'First', 16)) + '</text>');
      parts.push('<text class="side-label" x="' + (stemX + stemChars * CW + 54) + '" y="' + (titleH + 24) + '" text-anchor="start" font-size="' + FS2.label + '" font-weight="700" fill="' + INK + '">' + esc(cut(built.labelB || 'Second', 16)) + '</text>');
    }
    var barX = stemX + stemChars * CW + 22;
    parts.push('<line x1="' + barX.toFixed(1) + '" y1="' + (y - 4) + '" x2="' + barX.toFixed(1) + '" y2="' + (y + rows.length * LH - 2) + '" stroke="' + INK + '" stroke-width="2"/>');
    rows.forEach(function (r, i) {
      var ty = y + i * LH + 26;
      parts.push('<text class="stem" x="' + (stemX + stemChars * CW).toFixed(1) + '" y="' + ty + '" text-anchor="end" font-family="' + mono + '" font-size="' + FSZ + '" font-weight="700" fill="' + INK + '" xml:space="preserve">' + esc(r.stem) + '</text>');
      if (back && r.leavesA.length) {
        parts.push('<text class="leaves leaves-a" x="' + (stemX - 22 + 10).toFixed(1) + '" y="' + ty + '" text-anchor="end" font-family="' + mono + '" font-size="' + FSZ + '" fill="' + INK + '" xml:space="preserve">' + esc(leafStr(r.leavesA.slice().reverse())) + '</text>');
      }
      var rl = back ? r.leavesB : r.leaves;
      if (rl.length) parts.push('<text class="leaves" x="' + (barX + 12).toFixed(1) + '" y="' + ty + '" font-family="' + mono + '" font-size="' + FSZ + '" fill="' + INK + '" xml:space="preserve">' + esc(leafStr(rl)) + '</text>');
    });
    var ky = y + rows.length * LH + 18;
    keyLines.forEach(function (k, i) {
      parts.push('<text class="key" x="' + (W / 2).toFixed(1) + '" y="' + (ky + i * LH + 24) + '" text-anchor="middle" font-size="' + FS2.label + '"' + (i === 0 ? ' font-weight="700"' : '') + ' fill="' + (i === 0 ? INK : MUTED) + '">' + esc(k) + '</text>');
    });
    parts.push('</svg>');
    return parts.join('');
  }

  global.DcbCharts = { histogramBins: histogramBins, dotPlot: dotPlot, DOT_LIMITS: DOT_LIMITS, FONT_SIZES: FS, segmentedBars: segmentedBars, stemPlot: stemPlot, TWOWAY_LIMITS: TWOWAY_LIMITS, FONT_SIZES_WM09: FS2 };
})(typeof window !== 'undefined' ? window : this);
