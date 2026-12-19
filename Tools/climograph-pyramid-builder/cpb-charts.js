/* cpb-charts.js - the two charts on 129 Climograph & Population Pyramid Builder, as SVG strings.
   Pure: no DOM, no storage. A plain global script publishing CpbCharts; the page loads it with a
   <script> tag after _shared/chart-svg.js, and cpb-charts.test.mjs loads both with vm.

     CpbCharts.climographLayout(rows, opts)   the geometry: where every bar, point, tick and label goes
     CpbCharts.climograph(rows, opts)         the SVG string (rows null = the blank sheet)
     CpbCharts.pyramidLayout(rows, opts)      the same for the pyramid
     CpbCharts.pyramid(rows, opts)            the SVG string (rows null = the blank sheet)
     CpbCharts.tempAxis(min, max)             { lo, hi, step } five equal steps that cover the data
     CpbCharts.size(svg)                      { w, h } read off an SVG string's viewBox

   Both charts stand on ChartSvg's helpers (escapeXml, niceMax, textColorFor, hatchPattern) and do not
   edit ChartSvg. Every chart is drawn at the size it is shown (viewBox = its box in px), so a font-size
   in the string is a real size on screen: opts.fontSize defaults to 17, the projector floor (16 px at
   1280x720). Two series always differ by pattern as well as colour: climograph precipitation is
   hatched bars and temperature a line with round dots; pyramid left is a solid fill and right a hatch.

   Text is never sized by a guess: every width comes from opts.measure(text, fontSize, weight) -> px (the page hands in
   a canvas measureText of the chart's own font stack). Without one, a conservative per-character estimate in DejaVu
   Sans widths (the widest font CI renders with) is used, so the pure module and its tests err on the side of room.
   Legends, titles, captions and the source line wrap by that width; the age gap, the side padding and the plot height
   grow to fit the widest label. Every <text> then lies inside the viewBox (smoke-climograph.mjs measures it).

   climograph rows  [{ month: 1..12, temp, precip }] in calendar order (CpbParse.climate gives them)
   climograph opts  { W, fontSize, title, tempUnit: 'C'|'F', precipUnit: 'mm'|'in', hemisphere: 'north'|'south',
                      dryBelow (a number in precipUnit; months under it are shaded), source, idPrefix,
                      tempLo, tempHi, precipMax  (the blank sheet's scales), measure }
   pyramid rows     [{ age, left, right }] youngest first
   pyramid opts     { W, fontSize, title, labels: [left, right], valueType: 'counts'|'percent',
                      show: 'percent'|'counts', caption, source, idPrefix, axisMax (the blank sheet's scale),
                      sharedMax (a data chart's scale, set instead of the one worked out from its own bars),
                      minTopH (least height above the plot, so two pyramids' plots line up), measure }

   CpbCharts.pyramidPair(items, opts)       two pyramids as percent of each one's own total on ONE scale, in one SVG:
                      side by side when opts.W >= 960, else one above the other. items [{ rows, title, labels, valueType,
                      caption, source }], opts { W, fontSize, measure, idPrefix }. The scale is the nicest maximum of the
                      biggest bar of either pyramid, so a bar of the same length is the same share in both. */
(function (root) {
  'use strict';

  var CS = root.ChartSvg;
  var MONTH_LETTERS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  var MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var INK = '#1f2430', GRID = '#c9ced6', MUTED = '#4a5260';
  var BAR_BASE = '#9cc0e0', BAR_EDGE = '#1f4e79', LINE = '#b3351a';
  var LEFT_FILL = '#1f4e79', RIGHT_BASE = '#f0b45a', RIGHT_EDGE = '#8a4b00';
  var DRY = '#f1e6cc';
  var FONT = 'Segoe UI, system-ui, -apple-system, Roboto, Arial, sans-serif';
  var STEPS = 5;

  function esc(s) { return CS.escapeXml(s); }
  function r1(v) { return Math.round(v * 10) / 10; }
  function num(v) { return Math.round(v * 100) / 100; }
  function trim(v) { return String(num(v)); }

  function size(svg) {
    var m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
    return m ? { w: Number(m[1]), h: Number(m[2]) } : { w: 0, h: 0 };
  }

  /* five equal steps that cover min..max; the step is 1, 2, 5, 10, 20 or 50 and the bottom is a
     multiple of it, so a temperature axis starts at a round number, not at the smallest value */
  function tempAxis(min, max) {
    var steps = [1, 2, 5, 10, 20, 50, 100];
    for (var i = 0; i < steps.length; i++) {
      var step = steps[i];
      var lo = Math.floor(min / step + 1e-9) * step;
      if (lo + STEPS * step >= max - 1e-9) return { lo: lo, hi: lo + STEPS * step, step: step };
    }
    var big = CS.niceMax(max - min) / STEPS;
    var l = Math.floor(min / big) * big;
    return { lo: l, hi: l + STEPS * big, step: big };
  }

  /* DejaVu Sans advance widths in em, by character; anything not listed is 0.65. Bold is 12% wider. */
  var NARROW = "il.,:;'!|j", MID = 'frt()-[]/ I', WIDE = 'mwMW%@';
  function estimate(text, fs, weight) {
    var w = 0, t = String(text);
    for (var i = 0; i < t.length; i++) {
      var c = t.charAt(i);
      if (c === ' ') w += 0.32;
      else if (NARROW.indexOf(c) >= 0) w += 0.3;
      else if (MID.indexOf(c) >= 0) w += 0.42;
      else if (c === 'm') w += 0.98;
      else if (WIDE.indexOf(c) >= 0) w += 0.95;
      else if (c >= '0' && c <= '9') w += 0.64;
      else if (c >= 'A' && c <= 'Z') w += 0.72;
      else w += 0.65;
    }
    return w * fs * (weight >= 600 ? 1.12 : 1);
  }
  function measurer(opts) {
    var f = opts && opts.measure;
    return function (text, fs, weight) {
      var v = f ? f(String(text), fs, weight || 400) : estimate(text, fs, weight || 400);
      return Number.isFinite(v) && v >= 0 ? v : estimate(text, fs, weight || 400);
    };
  }

  /* cut a string down, with an ellipsis, until it measures no more than maxW */
  function fit(M, text, fs, weight, maxW) {
    var t = String(text);
    if (M(t, fs, weight) <= maxW) return t;
    while (t.length > 1 && M(t + '\u2026', fs, weight) > maxW) t = t.slice(0, -1);
    return t.replace(/\s+$/, '') + '\u2026';
  }

  /* wrap text on spaces to lines no wider than maxW px; a word wider than that is cut down by fit(); at most
     maxLines lines, the last one cut with an ellipsis if there is more */
  function wrapPx(M, text, fs, weight, maxW, maxLines) {
    var words = String(text).split(/\s+/).filter(Boolean), lines = [], cur = '';
    words.forEach(function (w) {
      var tryLine = cur ? cur + ' ' + w : w;
      if (cur && M(tryLine, fs, weight) > maxW) { lines.push(cur); cur = w; }
      else cur = tryLine;
    });
    if (cur) lines.push(cur);
    lines = lines.map(function (l) { return fit(M, l, fs, weight, maxW); });
    if (maxLines && lines.length > maxLines) {
      var rest = lines.slice(maxLines - 1).join(' ');
      lines = lines.slice(0, maxLines - 1).concat([fit(M, rest, fs, weight, maxW)]);
    }
    return lines.length ? lines : [''];
  }

  function textEl(x, y, s, fs, extra) {
    extra = extra || {};
    return '<text x="' + r1(x) + '" y="' + r1(y) + '" font-size="' + fs + '"' +
      (extra.anchor ? ' text-anchor="' + extra.anchor + '"' : '') +
      (extra.weight ? ' font-weight="' + extra.weight + '"' : '') +
      ' fill="' + (extra.fill || INK) + '"' + (extra.transform ? ' transform="' + extra.transform + '"' : '') + '>' + esc(s) + '</text>';
  }

  function header(W, H, id, title, desc) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H +
      '" role="img" aria-labelledby="' + id + 't ' + id + 'd" font-family="' + FONT + '">' +
      '<title id="' + id + 't">' + esc(title) + '</title><desc id="' + id + 'd">' + esc(desc) + '</desc>' +
      '<rect width="' + W + '" height="' + H + '" fill="#ffffff"/>';
  }

  function footerLines(M, source, W, fs, padX) {
    if (!source) return [];
    return wrapPx(M, source, fs, 400, W - 2 * padX, 6);
  }

  /* ---------- climograph ---------- */

  function climographLayout(rows, opts) {
    opts = opts || {};
    var blank = !rows;
    var W = Math.max(480, Math.round(opts.W || 760));
    var fs = opts.fontSize || 17;
    var order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    if (opts.hemisphere === 'south') order = [6, 7, 8, 9, 10, 11, 0, 1, 2, 3, 4, 5];
    var byMonth = {};
    if (rows) rows.forEach(function (r) { byMonth[r.month - 1] = r; });
    var temps = [], precs;
    if (rows) {
      precs = [];
      rows.forEach(function (r) { temps.push(r.temp); precs.push(r.precip); });
    }
    var tAx, pMax;
    if (blank) {
      var lo = Number.isFinite(opts.tempLo) ? opts.tempLo : 0, hi = Number.isFinite(opts.tempHi) ? opts.tempHi : 40;
      if (!(hi > lo)) hi = lo + 10;
      tAx = { lo: lo, hi: hi, step: (hi - lo) / STEPS };
      pMax = Number.isFinite(opts.precipMax) && opts.precipMax > 0 ? opts.precipMax : 100;
    } else {
      tAx = tempAxis(Math.min.apply(null, temps), Math.max.apply(null, temps));
      pMax = CS.niceMax(Math.max.apply(null, precs));
    }
    var title = opts.title || '';
    var M = measurer(opts);
    var tU = opts.tempUnit === 'C' ? '\u00b0C' : '\u00b0F', pU = opts.precipUnit === 'in' ? 'in' : 'mm';
    var lineH = Math.round(fs * 1.5);
    var titleLines = wrapPx(M, title || (blank ? 'Climograph of ________________' : 'Climograph'), fs + 2, 700, W - 24, 3);
    var titleH = Math.round(fs * 1.7) + (titleLines.length - 1) * lineH;
    // the legend wraps to a second row rather than run off the edge
    var anyDry = false;
    if (rows && Number.isFinite(opts.dryBelow)) anyDry = rows.some(function (r) { return r.precip < opts.dryBelow; });
    var items = [{ kind: 'line', label: 'Temperature (' + tU + ')' }, { kind: 'bars', label: 'Precipitation (' + pU + ')' }];
    if (anyDry) items.push({ kind: 'dry', label: 'Under ' + trim(opts.dryBelow) + ' ' + pU });
    var tickLabels = [], ptickLabels = [], ii;
    for (ii = 0; ii <= STEPS; ii++) { tickLabels.push(trim(tAx.lo + tAx.step * ii)); ptickLabels.push(trim(pMax / STEPS * ii)); }
    var widest = function (arr) { return Math.max.apply(null, arr.map(function (t) { return M(t, fs, 400); })); };
    var swatch = fs * 1.5 + 6;
    var padLeft = Math.max(Math.round(fs * 3.7), Math.ceil(fs * 1.6 + 8 + widest(tickLabels) + 4));
    var padRight = Math.max(Math.round(fs * 3.7), Math.ceil(fs * 1.6 + 8 + widest(ptickLabels) + 4));
    var legend = [], lx = padLeft, lrow = 0, legendMax = W - 12;
    items.forEach(function (it) {
      var label = fit(M, it.label, fs, 400, legendMax - padLeft - swatch);
      var wItem = swatch + M(label, fs, 400);
      if (lx > padLeft && lx + wItem > legendMax) { lrow++; lx = padLeft; }
      legend.push({ kind: it.kind, label: label, x: lx, row: lrow, w: wItem });
      lx += wItem + fs * 1.2;
    });
    var legendH = Math.round(fs * 1.7) + lrow * lineH;
    var pad = { top: titleH + legendH + 6, left: padLeft, right: padRight };
    var plotW = W - pad.left - pad.right;
    var axisW = Math.max(M('Temperature (' + tU + ')', fs, 400), M('Precipitation (' + pU + ')', fs, 400));
    var plotH = Math.max(Math.round(Math.max(210, W * 0.36)), Math.ceil(axisW) + 16);
    var footer = footerLines(M, opts.source, W, fs, 12);
    var monthRowH = Math.round(fs * 1.7);
    var axisTitleH = Math.round(fs * 1.3);
    var H = pad.top + plotH + monthRowH + (footer.length ? footer.length * Math.round(fs * 1.3) + 10 : 6) + 6;
    var colW = plotW / 12;
    var barW = Math.round(colW * 0.6 * 10) / 10;
    var months = order.map(function (m, i) {
      var cx = pad.left + colW * (i + 0.5);
      var r = byMonth[m];
      var o = { i: i, m: m + 1, letter: MONTH_LETTERS[m], cx: cx };
      if (r) {
        o.temp = r.temp; o.precip = r.precip;
        o.barH = r.precip / pMax * plotH;
        o.bar = { x: cx - barW / 2, y: pad.top + plotH - o.barH, w: barW, h: o.barH };
        o.point = { x: cx, y: pad.top + plotH * (1 - (r.temp - tAx.lo) / (tAx.hi - tAx.lo)) };
        o.dry = Number.isFinite(opts.dryBelow) && r.precip < opts.dryBelow;
      }
      return o;
    });
    return {
      blank: blank, W: W, H: H, fs: fs, pad: pad, plot: { x: pad.left, y: pad.top, w: plotW, h: plotH },
      colW: colW, barW: barW, tempAxis: tAx, precipMax: pMax, precipStep: pMax / STEPS, months: months,
      footer: footer, titleH: titleH, legendH: legendH, monthRowH: monthRowH, axisTitleH: axisTitleH, title: title,
      titleLines: titleLines, legend: legend, lineH: lineH, tickLabels: tickLabels, ptickLabels: ptickLabels
    };
  }

  function tf(v) { return trim(r1(v)); }

  function climographDesc(L, opts) {
    var tU = opts.tempUnit === 'C' ? '°C' : '°F', pU = opts.precipUnit === 'in' ? 'inches' : 'millimetres';
    if (L.blank) return 'A blank climograph for students to fill in: months along the bottom, temperature in ' + tU + ' on the left from ' + tf(L.tempAxis.lo) + ' to ' + tf(L.tempAxis.hi) + ', precipitation in ' + pU + ' on the right from 0 to ' + trim(L.precipMax) + '.';
    var parts = L.months.map(function (m) { return MONTH_NAMES[m.m - 1] + ' ' + tf(m.temp) + ' ' + tU + ', ' + trim(m.precip) + ' ' + (opts.precipUnit === 'in' ? 'in' : 'mm'); });
    var pu = opts.precipUnit === 'in' ? ' in' : ' mm';
    function pick(key, best) {   // every month tied for the extreme, in display order
      var v = L.months[0][key];
      L.months.forEach(function (m) { if (best(m[key], v)) v = m[key]; });
      return { v: v, names: L.months.filter(function (m) { return m[key] === v; }).map(function (m) { return MONTH_NAMES[m.m - 1]; }) };
    }
    var more = function (a, b) { return a > b; }, less = function (a, b) { return a < b; };
    var warm = pick('temp', more), cold = pick('temp', less), wet = pick('precip', more), dry = pick('precip', less);
    var list = function (a) { return a.length === 1 ? a[0] : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; };
    return 'Climograph: temperature as a line with dots on the left axis (' + tU + ') and precipitation as hatched bars on the right axis (' + pU + '), by month. ' +
      'Warmest ' + list(warm.names) + ' (' + tf(warm.v) + ' ' + tU + '), coolest ' + list(cold.names) + ' (' + tf(cold.v) + ' ' + tU + '); ' +
      'wettest ' + list(wet.names) + ' (' + trim(wet.v) + pu + '), driest ' + list(dry.names) + ' (' + trim(dry.v) + pu + '). Values: ' + parts.join('; ') + '.';
  }

  function legendItem(x, y, fs, kind, label, id) {
    var out = '';
    if (kind === 'bars') out += '<rect x="' + r1(x) + '" y="' + r1(y - fs * 0.8) + '" width="' + r1(fs * 1.5) + '" height="' + r1(fs * 0.9) + '" fill="url(#' + id + 'h)" stroke="' + BAR_EDGE + '" stroke-width="1.5"/>';
    else if (kind === 'line') out += '<line x1="' + r1(x) + '" y1="' + r1(y - fs * 0.35) + '" x2="' + r1(x + fs * 1.5) + '" y2="' + r1(y - fs * 0.35) + '" stroke="' + LINE + '" stroke-width="3"/><circle cx="' + r1(x + fs * 0.75) + '" cy="' + r1(y - fs * 0.35) + '" r="' + r1(fs * 0.28) + '" fill="#ffffff" stroke="' + LINE + '" stroke-width="2.5"/>';
    else if (kind === 'left') out += '<rect x="' + r1(x) + '" y="' + r1(y - fs * 0.8) + '" width="' + r1(fs * 1.5) + '" height="' + r1(fs * 0.9) + '" fill="' + LEFT_FILL + '"/>';
    else if (kind === 'right') out += '<rect x="' + r1(x) + '" y="' + r1(y - fs * 0.8) + '" width="' + r1(fs * 1.5) + '" height="' + r1(fs * 0.9) + '" fill="url(#' + id + 'r)" stroke="' + RIGHT_EDGE + '" stroke-width="1.5"/>';
    else if (kind === 'dry') out += '<rect x="' + r1(x) + '" y="' + r1(y - fs * 0.8) + '" width="' + r1(fs * 1.5) + '" height="' + r1(fs * 0.9) + '" fill="' + DRY + '" stroke="' + GRID + '" stroke-width="1.5"/>';
    return out + textEl(x + fs * 1.5 + 6, y, label, fs);
  }

  function climograph(rows, opts) {
    opts = opts || {};
    var L = climographLayout(rows, opts);
    var id = (opts.idPrefix || 'cpb') + 'c';
    var fs = L.fs, W = L.W, H = L.H, p = L.plot;
    var tU = opts.tempUnit === 'C' ? '°C' : '°F', pU = opts.precipUnit === 'in' ? 'in' : 'mm';
    var title = L.title || (L.blank ? 'Climograph of ________________' : 'Climograph');
    var o = header(W, H, id, title + (opts.hemisphere === 'south' ? ' (months start in July)' : ''), climographDesc(L, opts));
    o += '<defs>' + CS.hatchPattern(id + 'h', BAR_BASE, 'rgba(31,36,48,.45)') + '</defs>';
    // title and legend
    L.titleLines.forEach(function (t, k) { o += textEl(W / 2, Math.round(fs * 1.7) - 4 + k * L.lineH, t, fs + 2, { anchor: 'middle', weight: 700 }); });
    var ly0 = L.titleH + Math.round(fs * 1.2);
    L.legend.forEach(function (it) { o += legendItem(it.x, ly0 + it.row * L.lineH, fs, it.kind, it.label, id); });
    // dry-month bands, under everything
    L.months.forEach(function (m) {
      if (m.dry) o += '<rect x="' + r1(p.x + L.colW * m.i) + '" y="' + p.y + '" width="' + r1(L.colW) + '" height="' + p.h + '" fill="' + DRY + '"/>';
    });
    // gridlines, both axes share the five steps
    var i;
    for (i = 0; i <= STEPS; i++) {
      var gy = p.y + p.h * (1 - i / STEPS);
      o += '<line x1="' + p.x + '" y1="' + r1(gy) + '" x2="' + (p.x + p.w) + '" y2="' + r1(gy) + '" stroke="' + (i === 0 ? INK : GRID) + '" stroke-width="' + (i === 0 ? 1.5 : 1) + '"/>';
      o += textEl(p.x - 8, gy + fs * 0.35, L.tickLabels[i], fs, { anchor: 'end' });
      o += textEl(p.x + p.w + 8, gy + fs * 0.35, L.ptickLabels[i], fs, { anchor: 'start' });
    }
    if (L.blank) for (i = 1; i < 12; i++) o += '<line x1="' + r1(p.x + L.colW * i) + '" y1="' + p.y + '" x2="' + r1(p.x + L.colW * i) + '" y2="' + (p.y + p.h) + '" stroke="' + GRID + '" stroke-width="1" stroke-dasharray="4 4"/>';
    o += '<line x1="' + p.x + '" y1="' + p.y + '" x2="' + p.x + '" y2="' + (p.y + p.h) + '" stroke="' + INK + '" stroke-width="1.5"/>';
    o += '<line x1="' + (p.x + p.w) + '" y1="' + p.y + '" x2="' + (p.x + p.w) + '" y2="' + (p.y + p.h) + '" stroke="' + INK + '" stroke-width="1.5"/>';
    // axis titles
    o += textEl(fs * 1.1, p.y + p.h / 2, 'Temperature (' + tU + ')', fs, { anchor: 'middle', transform: 'rotate(-90 ' + r1(fs * 1.1) + ' ' + r1(p.y + p.h / 2) + ')' });
    o += textEl(W - fs * 1.1, p.y + p.h / 2, 'Precipitation (' + pU + ')', fs, { anchor: 'middle', transform: 'rotate(90 ' + r1(W - fs * 1.1) + ' ' + r1(p.y + p.h / 2) + ')' });
    // bars, then the line over them
    L.months.forEach(function (m) {
      if (m.bar) o += '<rect x="' + r1(m.bar.x) + '" y="' + r1(m.bar.y) + '" width="' + r1(m.bar.w) + '" height="' + r1(m.bar.h) + '" fill="url(#' + id + 'h)" stroke="' + BAR_EDGE + '" stroke-width="1.5"/>';
    });
    if (!L.blank) {
      o += '<polyline fill="none" stroke="' + LINE + '" stroke-width="3" stroke-linejoin="round" points="' + L.months.map(function (m) { return r1(m.point.x) + ',' + r1(m.point.y); }).join(' ') + '"/>';
      L.months.forEach(function (m) {
        o += '<circle cx="' + r1(m.point.x) + '" cy="' + r1(m.point.y) + '" r="5" fill="#ffffff" stroke="' + LINE + '" stroke-width="3"/>';
      });
    }
    // months
    L.months.forEach(function (m) { o += textEl(m.cx, p.y + p.h + fs * 1.15, m.letter, fs, { anchor: 'middle', weight: 600 }); });
    // source
    var fy = p.y + p.h + L.monthRowH + Math.round(fs * 1.0);
    L.footer.forEach(function (line, k) { o += textEl(12, fy + k * Math.round(fs * 1.3), line, fs, { fill: MUTED }); });
    return o + '</svg>';
  }

  /* ---------- pyramid ---------- */

  /* 1,200,000 -> 1.2M; 40,000 -> 40K; 0.4 -> 0.4 */
  function compact(v) {
    var a = Math.abs(v);
    if (a >= 1e6) return trim(v / 1e6) + 'M';
    if (a >= 1e3) return trim(v / 1e3) + 'K';
    return trim(v);
  }

  var DEFAULT_AGES = ['0-4', '5-9', '10-14', '15-19', '20-24', '25-29', '30-34', '35-39', '40-44', '45-49', '50-54', '55-59', '60-64', '65-69', '70-74', '75-79', '80+'];

  function pyramidLayout(rows, opts) {
    opts = opts || {};
    var blank = !rows;
    var W = Math.max(480, Math.round(opts.W || 760));
    var fs = opts.fontSize || 17;
    var labels = opts.labels && opts.labels.length === 2 ? opts.labels : ['Male', 'Female'];
    var valueType = opts.valueType === 'percent' ? 'percent' : 'counts';
    var show = valueType === 'percent' ? 'percent' : (opts.show === 'counts' ? 'counts' : 'percent');
    var ages = blank ? DEFAULT_AGES.slice() : rows.map(function (r) { return r.age; });
    var total = 0;
    if (rows) rows.forEach(function (r) { total += r.left + r.right; });
    // the numbers that are drawn: percent of the whole population (both sides together), or as given
    var vals = rows ? rows.map(function (r) {
      var l = r.left, rt = r.right;
      if (valueType === 'counts' && show === 'percent') { l = total ? l / total * 100 : 0; rt = total ? rt / total * 100 : 0; }
      return { left: l, right: rt };
    }) : null;
    var maxV = 0;
    if (vals) vals.forEach(function (v) { maxV = Math.max(maxV, v.left, v.right); });
    var axisMax = blank ? (Number.isFinite(opts.axisMax) && opts.axisMax > 0 ? opts.axisMax : 5) : (Number.isFinite(opts.sharedMax) && opts.sharedMax > 0 ? opts.sharedMax : CS.niceMax(maxV));
    var title = opts.title || '';
    var M = measurer(opts);
    var lineH = Math.round(fs * 1.5);
    var titleLines = wrapPx(M, title || (blank ? 'Population pyramid of ________________' : 'Population pyramid'), fs + 2, 700, W - 24, 3);
    var titleH = Math.round(fs * 1.7) + (titleLines.length - 1) * lineH;
    var capLines = opts.caption ? wrapPx(M, opts.caption, fs, 400, W - 24, 3) : [];
    var capH = capLines.length * lineH;
    var tickLabels = [], ti;
    for (ti = 0; ti <= STEPS; ti++) tickLabels.push(tickString(show, axisMax / STEPS * ti));
    var tickW = Math.max.apply(null, tickLabels.map(function (t) { return M(t, fs, 400); }));
    // the age gap holds the widest label (bold) with room either side of it; the outer ticks sit half over the edge
    var ageW = Math.max.apply(null, ages.map(function (a) { return M(a, fs, 600); }));
    var gw = Math.max(Math.round(fs * 2.5), Math.ceil(ageW + fs * 1.2));
    var padX = Math.max(Math.round(fs * 1.4), Math.ceil(tickW / 2 + 6));
    var ageLabW = M('Age', fs, 600);
    var sw = fs * 1.5 + 6;
    var sideMax = Math.max(40, W / 2 - padX - ageLabW / 2 - 12 - sw);
    var legendLabels = [fit(M, labels[0], fs, 400, sideMax), fit(M, labels[1], fs, 400, sideMax)];
    var legendH = Math.round(fs * 1.7);
    var padTop = Math.max(titleH + capH + legendH + 8, Math.round(opts.minTopH || 0));
    var hw = (W - 2 * padX - gw) / 2;
    var n = ages.length;
    var rowH = Math.max(fs * 1.25, Math.min(34, (W * 0.5) / n));
    var plotH = rowH * n;
    var footer = footerLines(M, opts.source, W, fs, 12);
    var axisText = show === 'percent' ? (valueType === 'percent' ? 'Percent of the population' : 'Percent of the whole population (both sides together)') : 'Number of people';
    var axisLines = wrapPx(M, axisText, fs, 400, W - 24, 2);
    var tickRowH = Math.round(fs * 1.5), axisTitleH = axisLines.length * lineH;
    var H = Math.round(padTop + plotH + tickRowH + axisTitleH + (footer.length ? footer.length * Math.round(fs * 1.3) + 10 : 6) + 6);
    var cx = W / 2;
    var bars = ages.map(function (age, i) {
      var y = padTop + plotH - rowH * (i + 1);
      var barH = rowH * 0.78;
      var by = y + (rowH - barH) / 2;
      var o = { i: i, age: age, y: by, h: barH, cy: y + rowH / 2 };
      if (vals) {
        var lw = vals[i].left / axisMax * hw, rw = vals[i].right / axisMax * hw;
        o.left = { x: cx - gw / 2 - lw, w: lw, v: vals[i].left };
        o.right = { x: cx + gw / 2, w: rw, v: vals[i].right };
      }
      return o;
    });
    return {
      blank: blank, W: W, H: H, fs: fs, labels: labels, valueType: valueType, show: show, axisMax: axisMax, step: axisMax / STEPS,
      hw: hw, gw: gw, padX: padX, padTop: padTop, rowH: rowH, plotH: plotH, cx: cx, bars: bars, vals: vals, total: total,
      footer: footer, titleH: titleH, capH: capH, legendH: legendH, tickRowH: tickRowH, axisTitleH: axisTitleH, title: title,
      titleLines: titleLines, capLines: capLines, lineH: lineH, tickLabels: tickLabels, legendLabels: legendLabels, axisLines: axisLines, ageW: ageW,
      leftEdge: cx - gw / 2, rightEdge: cx + gw / 2
    };
  }

  function tickString(show, v) {
    return show === 'percent' ? trim(v) + '%' : compact(v);
  }

  function pyramidDesc(L) {
    var what = L.show === 'percent' ? 'percent of the whole population' : 'number of people';
    if (L.blank) return 'A blank population pyramid for students to fill in: age groups from ' + L.bars[0].age + ' up to ' + L.bars[L.bars.length - 1].age + ' in the middle, ' + L.labels[0] + ' bars to the left and ' + L.labels[1] + ' bars to the right, both scaled from 0 to ' + trim(L.axisMax) + ' (' + what + ').';
    var parts = L.bars.map(function (b) { return b.age + ': ' + L.labels[0] + ' ' + trim(b.left.v) + (L.show === 'percent' ? '%' : '') + ', ' + L.labels[1] + ' ' + trim(b.right.v) + (L.show === 'percent' ? '%' : ''); });
    return 'Population pyramid, ' + what + ', both sides on one scale from 0 to ' + trim(L.axisMax) + '. ' + L.labels[0] + ' on the left, ' + L.labels[1] + ' on the right, youngest age group at the bottom. ' + parts.join('; ') + '.';
  }

  function pyramid(rows, opts) {
    opts = opts || {};
    var L = pyramidLayout(rows, opts);
    var id = (opts.idPrefix || 'cpb') + 'p';
    var fs = L.fs, W = L.W, H = L.H;
    var title = L.title || (L.blank ? 'Population pyramid of ________________' : 'Population pyramid');
    var o = header(W, H, id, title, pyramidDesc(L));
    o += '<defs>' + CS.hatchPattern(id + 'r', RIGHT_BASE, 'rgba(31,36,48,.45)') + '</defs>';
    L.titleLines.forEach(function (t, k) { o += textEl(W / 2, Math.round(fs * 1.7) - 4 + k * L.lineH, t, fs + 2, { anchor: 'middle', weight: 700 }); });
    L.capLines.forEach(function (t, k) { o += textEl(W / 2, L.titleH + (k + 1) * L.lineH - 6, t, fs, { anchor: 'middle', fill: MUTED }); });
    var ly = L.padTop - L.legendH - 8 + Math.round(fs * 1.2);
    o += legendItem(L.padX, ly, fs, 'left', L.legendLabels[0], id);
    var rlabW = fs * 1.5 + 6 + measurer(opts)(L.legendLabels[1], fs, 400);
    o += legendItem(W - L.padX - rlabW, ly, fs, 'right', L.legendLabels[1], id);
    o += textEl(L.cx, ly, 'Age', fs, { anchor: 'middle', weight: 600 });
    var bottom = L.padTop + L.plotH, i;
    // vertical gridlines, both sides on one scale
    for (i = 0; i <= STEPS; i++) {
      var dx = L.hw * i / STEPS;
      [L.leftEdge - dx, L.rightEdge + dx].forEach(function (x, k) {
        o += '<line x1="' + r1(x) + '" y1="' + L.padTop + '" x2="' + r1(x) + '" y2="' + r1(bottom) + '" stroke="' + (i === 0 ? INK : GRID) + '" stroke-width="' + (i === 0 ? 1.5 : 1) + '"/>';
        if (k === 0 || i > 0) o += textEl(x, bottom + fs * 1.15, L.tickLabels[i], fs, { anchor: 'middle' });
      });
    }
    o += '<line x1="' + r1(L.leftEdge - L.hw) + '" y1="' + r1(bottom) + '" x2="' + r1(L.rightEdge + L.hw) + '" y2="' + r1(bottom) + '" stroke="' + INK + '" stroke-width="1.5"/>';
    if (L.blank) for (i = 1; i < L.bars.length; i++) {
      var yy = bottom - L.rowH * i;
      o += '<line x1="' + r1(L.leftEdge - L.hw) + '" y1="' + r1(yy) + '" x2="' + r1(L.leftEdge) + '" y2="' + r1(yy) + '" stroke="' + GRID + '" stroke-width="1"/>' +
        '<line x1="' + r1(L.rightEdge) + '" y1="' + r1(yy) + '" x2="' + r1(L.rightEdge + L.hw) + '" y2="' + r1(yy) + '" stroke="' + GRID + '" stroke-width="1"/>';
    }
    // bars and the age labels in the middle
    L.bars.forEach(function (b) {
      if (b.left) {
        if (b.left.w > 0) o += '<rect x="' + r1(b.left.x) + '" y="' + r1(b.y) + '" width="' + r1(b.left.w) + '" height="' + r1(b.h) + '" fill="' + LEFT_FILL + '"/>';
        if (b.right.w > 0) o += '<rect x="' + r1(b.right.x) + '" y="' + r1(b.y) + '" width="' + r1(b.right.w) + '" height="' + r1(b.h) + '" fill="url(#' + id + 'r)" stroke="' + RIGHT_EDGE + '" stroke-width="1.5"/>';
      }
      o += textEl(L.cx, b.cy + fs * 0.35, b.age, fs, { anchor: 'middle', weight: 600 });
    });
    L.axisLines.forEach(function (t, k) { o += textEl(W / 2, bottom + L.tickRowH + fs * 1.0 + k * L.lineH, t, fs, { anchor: 'middle' }); });
    var fy = bottom + L.tickRowH + L.axisTitleH + Math.round(fs * 0.9);
    L.footer.forEach(function (line, k) { o += textEl(12, fy + k * Math.round(fs * 1.3), line, fs, { fill: MUTED }); });
    return o + '</svg>';
  }

  /* two pyramids on one scale (percent of each one's own total), one SVG */
  function pyramidPair(items, opts) {
    opts = opts || {};
    var W = Math.max(360, Math.round(opts.W || 1000)), fs = opts.fontSize || 17;
    var side = W >= 960, half = side ? Math.floor(W / 2) : Math.max(480, W);   // a pyramid is never drawn under 480 wide
    var prefix = opts.idPrefix || 'cpb';
    function one(it, k, extra) {
      var o = { W: half, fontSize: fs, title: it.title, labels: it.labels, valueType: it.valueType === 'percent' ? 'percent' : 'counts', show: 'percent',
        caption: it.caption || '', source: it.source || '', idPrefix: prefix + 'ab'.charAt(k), measure: opts.measure };
      for (var key in extra) o[key] = extra[key];
      return o;
    }
    var first = items.map(function (it, k) { return pyramidLayout(it.rows, one(it, k, {})); });
    var peak = 0;
    first.forEach(function (L) { L.vals.forEach(function (v) { peak = Math.max(peak, v.left, v.right); }); });
    var shared = CS.niceMax(peak);
    var tops = items.map(function (it, k) { return pyramidLayout(it.rows, one(it, k, { sharedMax: shared })).padTop; });
    var extra = { sharedMax: shared, minTopH: Math.max.apply(null, tops) };
    var svgs = items.map(function (it, k) { return pyramid(it.rows, one(it, k, extra)); });
    var sizes = svgs.map(size);
    var gap = side ? 0 : 12;
    var outW = side ? half * 2 : half;
    var outH = side ? Math.max(sizes[0].h, sizes[1].h) : sizes[0].h + gap + sizes[1].h;
    var id = prefix + 'pp';
    var title = (items[0].title || 'Population pyramid') + ' and ' + (items[1].title || 'population pyramid') + ', on one scale';
    var desc = 'Two population pyramids drawn on one scale, each bar as a percent of its own population, from 0 to ' + trim(shared) + ' percent on each side. ' +
      'First: ' + (items[0].title || 'pyramid') + '. Second: ' + (items[1].title || 'pyramid') + '. ' + (side ? 'Side by side.' : 'One above the other.');
    var o = header(outW, outH, id, title, desc);
    svgs.forEach(function (sv, k) {
      var x = side ? k * half : 0, y = side ? 0 : (k ? sizes[0].h + gap : 0);
      // the inner chart becomes a nested <svg> at its place; its own title and desc go (the outer one names both)
      var inner = sv.replace(/^<svg [^>]*>/, '<svg x="' + x + '" y="' + y + '" width="' + sizes[k].w + '" height="' + sizes[k].h + '" viewBox="0 0 ' + sizes[k].w + ' ' + sizes[k].h + '" font-family="' + FONT + '">')
        .replace(/<title id="[^"]*">[^<]*<\/title><desc id="[^"]*">[^<]*<\/desc>/, '');
      o += inner;
    });
    if (side) o += '<line x1="' + half + '" y1="8" x2="' + half + '" y2="' + (outH - 8) + '" stroke="' + GRID + '" stroke-width="1"/>';
    return o + '</svg>';
  }

  root.CpbCharts = {
    pyramidPair: pyramidPair,
    tempAxis: tempAxis, size: size, compact: compact, FONT: FONT, DEFAULT_AGES: DEFAULT_AGES,
    climographLayout: climographLayout, climograph: climograph,
    pyramidLayout: pyramidLayout, pyramid: pyramid
  };
})(typeof window !== 'undefined' ? window : globalThis);
