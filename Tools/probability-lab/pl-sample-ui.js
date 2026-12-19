/* pl-sample-ui.js — the "Sampling" tab of 121 Probability Lab (WM08, AI-424). Loaded by 121-probability-lab.html after
   pl-sample.js (ProbSample), _shared/rng.js (Rng), _shared/print-kit.js (PrintKit) and _shared/stage.js (Stage).

   A hidden bag of marbles (100-10,000, a percent red the computer picks or the teacher types into a masked box) and
   "Take a sample" (n marbles, not put back): each sample's percent red is one dot on a dot plot (stacked dots, a 0-100
   axis, bins of 1 point), the middle of the dots is the class's estimate, and Reveal shows the bag's real percent.

   HIDDEN. The bag's percent red lives in this closure only: it is not written to the page until Reveal, not to storage,
   and not to a link. plab_sampling_v1 holds the bag size and the sample size, nothing else. Reload and you get a new
   bag. Results are never stored. The seed is for this visit only (it is not stored either).

   PRINT. "Recording sheet" (students): a table for 10 samples, a blank 0-100 axis and "my estimate". "Teacher copy": this
   run's dots and the estimate; the bag's percent only when it has been revealed. Both go through PrintKit into
   #printArea, like the page's other sheets. Everything the teacher types reaches the page through textContent. */
(function () {
  'use strict';
  var S = window.ProbSample;
  var root = document.getElementById('samplePanel');
  if (!S || !root) return;
  var KEY = 'plab_sampling_v1';
  var SVGNS = 'http://www.w3.org/2000/svg';
  var ids = ['tabRun', 'tabSample', 'runPanel', 'smSize', 'smPickAuto', 'smPickSet', 'smPctWrap', 'smPct', 'smSeeded', 'smSeed', 'smNew', 'smStatus',
    'smN', 'smStage', 'smBag', 'smTake1', 'smTake10', 'smClear', 'smReveal', 'smLast', 'smPlot', 'smEstimate', 'smRevealed', 'smStageBtn',
    'smPrintWhat', 'smPreview', 'smPrint', 'printArea'];
  var els = {};
  ids.forEach(function (id) { els[id] = document.getElementById(id); });

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function svg(tag, attrs, text) {
    var n = document.createElementNS(SVGNS, tag);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function fmtInt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function plural(n, one, many) { return n === 1 ? one : many; }

  /* ---------- settings: the bag size and the sample size. Never the percent, never results. ---------- */
  function loadSettings() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { raw = null; }
    raw = raw && typeof raw === 'object' ? raw : {};
    return { size: S.clampSize(raw.size), n: S.clampN(raw.n) };
  }
  var settings = loadSettings();
  function saveSettings() { try { localStorage.setItem(KEY, JSON.stringify({ size: settings.size, n: settings.n })); } catch (e) { /* storage full or blocked */ } }

  /* ---------- the run: the bag, the samples taken, whether it has been revealed ---------- */
  var pop = null;            // { size, red, pct }: the hidden bag, in memory only
  var reds = [];             // red marbles in each sample taken
  var revealed = false;
  var rng = Math.random;
  var seeded = false, seedValue = 1;
  var pickAuto = true;

  function status(msg) { els.smStatus.textContent = msg || ''; }

  function percents() { return reds.map(function (r) { return S.percent(r, settings.n); }); }

  function newBag() {
    rng = seeded ? window.Rng.make(seedValue) : Math.random;
    if (pickAuto) pop = S.pick(settings.size, rng);
    else {
      var typed = Number(els.smPct.value);
      if (els.smPct.value.trim() === '' || !isFinite(typed) || typed < 0 || typed > 100) {
        status('Type a percent red from 0 to 100 (it stays hidden). Until you do, the computer chose this bag.');
        pop = S.pick(settings.size, rng);
      } else { status(''); pop = S.population({ size: settings.size, pct: typed }); }
    }
    reds = []; revealed = false;
    els.smLast.textContent = '';
    draw();
  }

  function take(k) {
    var room = S.SAMPLES_MAX - reds.length, i;
    if (room <= 0) { status('That is ' + S.SAMPLES_MAX + ' samples, the most the dot plot holds. Clear the dots to start again.'); return; }
    status(k > room ? 'The dot plot holds ' + S.SAMPLES_MAX + ' samples, so only ' + room + ' more ' + plural(room, 'was', 'were') + ' taken.' : '');
    for (i = 0; i < Math.min(k, room); i++) reds.push(S.sample(pop, settings.n, rng));
    var last = reds[reds.length - 1];
    els.smLast.textContent = 'Sample ' + reds.length + ': ' + last + ' red out of ' + settings.n + (last * 100 % settings.n === 0 ? ' = ' : ' \u2248 ') + S.fmt(S.percent(last, settings.n)) + '%';
    draw();
  }

  /* ---------- the dot plot ---------- */
  function plotSvg(pcts, o) {
    var W = o.w, H = o.h, f = o.font, mx = Math.ceil(f * 1.4), plotW = W - 2 * mx;
    var top = o.markerPct != null ? Math.ceil(f * 1.8) : 10;
    var base = H - Math.ceil(26 + f * 2.4);
    var binW = plotW / 100;
    var b = S.bins(pcts), maxStack = 1, lastBin = -1, dMin = 100, i;
    for (i = 0; i <= 100; i++) {
      if (b[i] > maxStack) maxStack = b[i];
      if (b[i] > 0) { if (lastBin >= 0 && i - lastBin < dMin) dMin = i - lastBin; lastBin = i; }
    }
    var r = Math.min(f * 0.62, dMin * binW / 2 - 1, ((base - top - 4) / maxStack - 1) / 2);
    r = Math.max(2, r);
    var node = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'class': 'sm-svg' });
    node.setAttribute('aria-label', o.label);
    node.appendChild(svg('title', {}, o.label));
    function x(p) { return mx + p * binW; }
    var labelStep = 10;
    if (11 * 2.3 * f > plotW) labelStep = plotW >= 5 * 2.6 * f ? 25 : 50;
    var p;
    for (p = 0; p <= 100; p += 5) {
      var major = p % 10 === 0;
      node.appendChild(svg('line', { x1: x(p), x2: x(p), y1: base, y2: base + (major ? 9 : 5), 'class': 'sm-axis' }));
    }
    node.appendChild(svg('line', { x1: mx, x2: W - mx, y1: base, y2: base, 'class': 'sm-axis' }));
    var shown = {};
    for (p = 0; p <= 100; p += labelStep) { shown[p] = true; }
    if (labelStep === 25 || labelStep === 50) { shown[100] = true; }
    Object.keys(shown).forEach(function (k) {
      node.appendChild(svg('text', { x: x(Number(k)), y: base + 12 + f, 'text-anchor': 'middle', 'font-size': f, 'class': 'sm-txt' }, k));
    });
    node.appendChild(svg('text', { x: W / 2, y: base + 20 + f * 2.1, 'text-anchor': 'middle', 'font-size': f, 'class': 'sm-txt' }, 'Percent red in the sample'));
    for (i = 0; i <= 100; i++) {
      for (var k2 = 0; k2 < b[i]; k2++) {
        node.appendChild(svg('circle', { cx: x(i), cy: base - r - 1 - k2 * (2 * r + 1), r: r, 'class': 'sm-dot' }));
      }
    }
    if (o.markerPct != null) {
      var mxp = x(o.markerPct), txt = o.markerText, anchor = o.markerPct > 70 ? 'end' : o.markerPct < 30 ? 'start' : 'middle';
      node.appendChild(svg('line', { x1: mxp, x2: mxp, y1: top - 4, y2: base, 'class': 'sm-mark' }));
      node.appendChild(svg('text', { x: mxp + (anchor === 'end' ? -6 : anchor === 'start' ? 6 : 0), y: top - 8, 'text-anchor': anchor, 'font-size': f, 'class': 'sm-txt sm-marktxt' }, txt));
    }
    return node;
  }

  function plotLabel(pcts) {
    if (!pcts.length) return 'Dot plot of sample percents red, 0 to 100. No samples yet.';
    var e = S.estimate(pcts);
    return 'Dot plot of ' + e.n + ' sample ' + plural(e.n, 'percent', 'percents') + ' red, from ' + S.fmt(e.min) + ' to ' + S.fmt(e.max) +
      ', median ' + S.fmt(e.median) + ', mean ' + S.fmt(e.mean) + '.';
  }

  function stageActive() { return els.smStage.classList.contains('is-fullscreen'); }
  function plotBox() {
    var w = Math.max(280, Math.floor(els.smPlot.clientWidth || els.smStage.clientWidth - 40 || 600));
    var font = w < 640 ? 15 : Math.max(24, Math.round(w / 50));
    var h = Math.round(Math.min(400, Math.max(210, w * 0.4)));
    if (stageActive()) h = Math.round(Math.min(560, Math.max(220, window.innerHeight - 390, 0)));
    if (w < 640) h = Math.max(200, Math.round(w * 0.62));
    return { w: w, h: h, font: font };
  }

  function bagText() {
    if (!pop) return '';
    if (!revealed) return 'The bag holds ' + fmtInt(pop.size) + ' marbles. Percent red: hidden until Reveal.';
    return 'The bag holds ' + fmtInt(pop.size) + ' marbles. ' + fmtInt(pop.red) + ' are red: ' + S.fmt(pop.pct) + '% red.';
  }

  function estimateText(pcts) {
    if (!pcts.length) return 'Take a sample. Each sample puts one dot on the plot.';
    var e = S.estimate(pcts);
    var t = e.n + ' ' + plural(e.n, 'sample', 'samples') + ' of ' + settings.n + ' marbles. Middle of the dots: median ' + S.fmt(e.median) +
      '%, mean ' + S.fmt(e.mean) + '%. Lowest ' + S.fmt(e.min) + '%, highest ' + S.fmt(e.max) + '%.';
    if (e.n < 5) t += ' Take a few more samples before guessing.';
    return t;
  }

  function revealText(pcts) {
    if (!revealed) return '';
    var t = 'Revealed: ' + S.fmt(pop.pct) + '% of the ' + fmtInt(pop.size) + ' marbles are red (' + fmtInt(pop.red) + ' red).';
    if (pcts.length) {
      var e = S.estimate(pcts), d = Math.round((e.median - pop.pct) * 10) / 10;
      t += e.median === pop.pct ? ' The median of the dots is exactly that.' : d === 0 ? ' The median of the dots is the same to the nearest tenth.' : ' The median of the dots, ' + S.fmt(e.median) + '%, is ' + S.fmt(Math.abs(d)) + ' ' +
        plural(Math.abs(d), 'point', 'points') + (d > 0 ? ' above' : ' below') + ' it.';
    }
    return t;
  }

  function draw() {
    var pcts = percents();
    els.smBag.textContent = bagText();
    els.smEstimate.textContent = estimateText(pcts);
    els.smRevealed.textContent = revealText(pcts);
    els.smReveal.disabled = revealed || !pop;
    els.smClear.disabled = !reds.length;
    var box = plotBox();
    lastW = els.smPlot.clientWidth; lastFull = stageActive();
    clear(els.smPlot);
    els.smPlot.appendChild(plotSvg(pcts, {
      w: box.w, h: box.h, font: box.font, label: plotLabel(pcts),
      markerPct: revealed ? pop.pct : null, markerText: revealed ? 'Bag: ' + S.fmt(pop.pct) + '%' : ''
    }));
  }

  /* ---------- the controls ---------- */
  function showPick() { els.smPctWrap.hidden = pickAuto; }
  els.smSize.addEventListener('change', function () {
    var v = Math.round(Number(els.smSize.value));
    if (!isFinite(v) || v < S.SIZE_MIN || v > S.SIZE_MAX) {
      status('A bag holds ' + fmtInt(S.SIZE_MIN) + ' to ' + fmtInt(S.SIZE_MAX) + ' marbles.');
      v = S.clampSize(isFinite(v) ? v : settings.size);
    } else status('');
    els.smSize.value = v; settings.size = v; saveSettings(); newBag();
  });
  els.smN.addEventListener('change', function () {
    var v = Math.round(Number(els.smN.value)), had = reds.length;
    if (!isFinite(v) || v < S.N_MIN || v > S.N_MAX) {
      status('A sample is ' + S.N_MIN + ' to ' + S.N_MAX + ' marbles.');
      v = S.clampN(isFinite(v) ? v : settings.n);
    } else status('');
    els.smN.value = v;
    if (v !== settings.n) {
      settings.n = v; saveSettings();
      if (had) { reds = []; els.smLast.textContent = ''; status('Samples of ' + v + ' start a new plot, so the dots were cleared.'); }
    }
    draw();
  });
  [els.smPickAuto, els.smPickSet].forEach(function (r) {
    r.addEventListener('change', function () {
      pickAuto = els.smPickAuto.checked; showPick();
      if (pickAuto) { status(''); newBag(); } else { status('Type the percent red, then press Fill a new bag.'); els.smPct.focus(); }
    });
  });
  els.smPct.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); newBag(); } });
  els.smSeeded.addEventListener('change', function () { seeded = els.smSeeded.checked; newBag(); });
  els.smSeed.addEventListener('change', function () {
    var v = Math.floor(Number(els.smSeed.value));
    if (!isFinite(v) || v < 0 || v > 999999999) { v = seedValue; status('A seed is a whole number from 0 to 999,999,999.'); } else status('');
    els.smSeed.value = v; seedValue = v; if (seeded) newBag();
  });
  els.smNew.addEventListener('click', function () { newBag(); });
  els.smTake1.addEventListener('click', function () { take(1); });
  els.smTake10.addEventListener('click', function () { take(10); });
  els.smClear.addEventListener('click', function () { reds = []; els.smLast.textContent = ''; status(''); draw(); });
  els.smReveal.addEventListener('click', function () { revealed = true; draw(); });

  /* Space takes one sample, unless it is already doing something: a button, a box, a list */
  document.addEventListener('keydown', function (e) {
    if (root.hidden || e.key !== ' ' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'A' || (t && t.isContentEditable)) return;
    if (document.querySelector('dialog[open]')) return;
    e.preventDefault();
    take(1);
  });

  window.Stage.mount(els.smStage, {
    button: els.smStageBtn,
    labels: { enter: 'Present fullscreen', exit: 'Exit fullscreen' },
    enabled: function () { return !root.hidden; }
  });

  /* ---------- the tabs ---------- */
  var tabs = [els.tabRun, els.tabSample];
  function selectTab(which, focus) {
    var sampling = which === 'sample';
    els.runPanel.hidden = sampling; root.hidden = !sampling;
    tabs.forEach(function (t, i) {
      var on = (i === 1) === sampling;
      t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1;
      t.className = on ? '' : 'secondary';
    });
    if (focus) (sampling ? els.tabSample : els.tabRun).focus();
    if (sampling) draw();
  }
  els.tabRun.addEventListener('click', function () { selectTab('run'); });
  els.tabSample.addEventListener('click', function () { selectTab('sample'); });
  tabs.forEach(function (t, i) {
    t.addEventListener('keydown', function (e) {
      var to = e.key === 'ArrowRight' || e.key === 'ArrowLeft' ? 1 - i : e.key === 'Home' ? 0 : e.key === 'End' ? 1 : -1;
      if (to < 0) return;
      e.preventDefault(); selectTab(to === 1 ? 'sample' : 'run', true);
    });
  });

  /* the plot is drawn at its box, so a new box (a resized window, full screen) draws it again */
  var lastW = 0, lastFull = false, redrawTimer = 0;
  function redrawIfMoved() {
    if (root.hidden) return;
    var w = els.smPlot.clientWidth, full = stageActive();
    if (w !== lastW || full !== lastFull) { lastW = w; lastFull = full; draw(); }
  }
  function soon() { clearTimeout(redrawTimer); redrawTimer = setTimeout(redrawIfMoved, 80); }
  window.addEventListener('resize', soon);
  if (window.ResizeObserver) new window.ResizeObserver(soon).observe(els.smStage);

  /* ---------- printing ---------- */
  function nameDate(sheet) {
    var nd = el('div', 'pl-namedate');
    nd.appendChild(el('span', '', 'Name:')); nd.appendChild(el('span', '', 'Date:'));
    sheet.appendChild(nd);
  }
  function printPlot(pcts, opts) {
    var wrap = el('div', 'sm-printplot');
    wrap.appendChild(plotSvg(pcts, { w: 700, h: 250, font: 14, label: opts.label, markerPct: opts.markerPct, markerText: opts.markerText || '' }));
    return wrap;
  }
  function buildSheet() {
    window.PrintKit.setPage({ paper: 'letter', orientation: 'portrait', margin: '0.5in' });
    clear(els.printArea);
    var sheet = el('div', 'pl-sheet pk-page');
    var teacher = els.smPrintWhat.value === 'teacher', n = settings.n, pcts = percents();
    if (!teacher) {
      sheet.appendChild(el('h1', '', 'Sampling a hidden bag: recording sheet'));
      nameDate(sheet);
      sheet.appendChild(el('p', 'pl-meta', 'Take a handful of ' + n + ' marbles from the bag without looking. Count the red ones, write the number, and work out the percent red: red ÷ ' + n + ' × 100, rounded to the nearest whole percent. Put the marbles back, mix, and take another.'));
      var t = el('table', 'pl-table pl-tally sm-rec');
      var hr = t.createTHead().insertRow();
      ['Sample', 'Red marbles', 'Out of', 'Percent red'].forEach(function (h) { var th = el('th', '', h); th.scope = 'col'; hr.appendChild(th); });
      var tb = t.createTBody(), i;
      for (i = 1; i <= 10; i++) {
        var tr = tb.insertRow();
        var th = el('th', '', String(i)); th.scope = 'row'; th.style.textAlign = 'left'; tr.appendChild(th);
        tr.appendChild(el('td', 'countbox', '')); tr.appendChild(el('td', '', String(n))); tr.appendChild(el('td', 'countbox', ''));
      }
      sheet.appendChild(t);
      sheet.appendChild(el('p', 'pl-meta sm-gap', 'Make a dot above each percent. When two samples have the same percent, stack the dots.'));
      sheet.appendChild(printPlot([], { label: 'Blank dot plot, percent red from 0 to 100' }));
      var est = el('p', 'pl-evline');
      est.appendChild(document.createTextNode('My estimate of the percent red in the whole bag (the middle of my dots): '));
      est.appendChild(el('span', '', ' ')); est.appendChild(document.createTextNode(' %'));
      sheet.appendChild(est);
      var why = el('p', 'pl-evline');
      why.appendChild(document.createTextNode('I think this because ')); why.appendChild(el('span', 'wide', ' '));
      sheet.appendChild(why);
    } else {
      sheet.appendChild(el('h1', '', 'Sampling a hidden bag: teacher copy'));
      sheet.appendChild(el('p', 'pl-meta', 'Bag: ' + fmtInt(pop.size) + ' marbles. ' + (revealed ? fmtInt(pop.red) + ' red = ' + S.fmt(pop.pct) + '% red.' : 'Percent red: not revealed yet (press Reveal first to print it).')));
      sheet.appendChild(el('p', 'pl-meta', 'Samples: ' + pcts.length + ' of ' + n + ' marbles each, not put back.' + (seeded ? ' Seed: ' + seedValue + '.' : '')));
      sheet.appendChild(el('p', 'pl-meta', pcts.length ? estimateText(pcts).replace(' Take a few more samples before guessing.', '') : 'No samples yet.'));
      sheet.appendChild(printPlot(pcts, { label: plotLabel(pcts), markerPct: revealed ? pop.pct : null, markerText: revealed ? 'Bag: ' + S.fmt(pop.pct) + '%' : '' }));
      if (revealed) sheet.appendChild(el('p', 'pl-meta', revealText(pcts)));
      if (reds.length) sheet.appendChild(el('p', 'pl-meta sm-list', 'Red marbles in each sample: ' + reds.join(', ') + '.'));
    }
    els.printArea.appendChild(sheet);
    return true;
  }
  function printSheet() { if (buildSheet()) window.print(); }
  els.smPrint.addEventListener('click', printSheet);
  els.smPreview.addEventListener('click', function () {
    if (buildSheet()) window.PrintKit.preview({ trigger: els.smPreview, onPrint: printSheet });
  });
  els.smPrintWhat.addEventListener('change', function () { });
  /* registered after the page's own listener, so on this tab this sheet is the one that stays in #printArea */
  window.addEventListener('beforeprint', function () { if (!root.hidden) buildSheet(); });

  /* ---------- start ---------- */
  els.smSize.value = settings.size;
  els.smN.value = settings.n;
  els.smSeed.value = seedValue;
  showPick();
  newBag();
})();
