/* dcb-charts.js — 038's histogram and dot plot (improvement list M16), drawn as SVG strings from plain
   data. Pure: no DOM, no storage. A plain global script publishing window.DcbCharts.

     DcbCharts.histogramBins(built, o)   built: { bins: [{ lo, hi, count }], n, label, color }
     DcbCharts.dotPlot(built, o)         built: { stacks: [{ value, count }], dots, decimals, label, color }
     DcbCharts.DOT_LIMITS                { distinct: 25, dots: 80 }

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

  global.DcbCharts = { histogramBins: histogramBins, dotPlot: dotPlot, DOT_LIMITS: DOT_LIMITS, FONT_SIZES: FS };
})(typeof window !== 'undefined' ? window : this);
