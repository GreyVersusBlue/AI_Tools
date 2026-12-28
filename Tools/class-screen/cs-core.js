/* cs-core.js — the pure logic behind 087 Class Screen. No DOM, no storage:
   the page owns both, and this file only answers questions about data.

     ClassScreenCore.parseYouTube(text)   → { id, list, start } | null
     ClassScreenCore.embedUrl(parsed)     → a youtube-nocookie.com embed URL
     ClassScreenCore.normalizeState(raw)  → a state the page can trust
     ClassScreenCore.clampRect(rect)      → a rect that stays on the board
     ClassScreenCore.formatClock(ms)      → "4:05", "1:02:03"
     ClassScreenCore.parseDuration(text)  → seconds | null
     ClassScreenCore.normalizeStrokes(l)  → drawing strokes the page can trust
     ClassScreenCore.makeGroups(names, by, n, rng) → [[name, …], …]
     ClassScreenCore.mediaIds(state)      → every IndexedDB picture id still in use
     ClassScreenCore.readPeriods(settings)→ 010's bell periods, cleaned
     ClassScreenCore.periodAt(list, mins) → { current, next }
     ClassScreenCore.fromTemplate(id)     → a new screen built from a starter
     ClassScreenCore.exportScreen(s, med) → the .json file's object
     ClassScreenCore.readImport(obj)      → { screen, media } | { error }
     ClassScreenCore.readCommand(msg)     → a phone-remote command, or null
     ClassScreenCore.readKey(e, where)    → a keyboard shortcut, or null
     ClassScreenCore.snapRect(r, mode)    → a rect on the snap grid (P11)
     ClassScreenCore.frameTool(id)        → { id, title, file } of a framable site tool, or null (P12)

   Positions are FRACTIONS of the board (0..1), never pixels, so a screen laid
   out on a laptop lands in the same place on a 1080p projector.

   normalizeState is the only thing standing between localStorage (which a
   teacher, an extension or an older build can have written anything into) and
   the page. It keeps what it recognises, clamps every number, caps every
   string and drops the rest. One bad widget loses that widget, never the
   screen; one bad screen loses that screen, never the others.

   Needs _shared/countdown.js loaded first (formatClock, parseDuration).

   Classic script publishing window.ClassScreenCore. The root package.json is
   "type": "module", so Node cannot require() this file; the unit test runs it
   in a vm context instead (test/core.test.mjs). */
(function (global) {
  'use strict';

  var TYPES = ['text', 'timer', 'stopwatch', 'clock', 'youtube', 'traffic', 'names', 'dice',
               'symbols', 'noise', 'draw', 'image', 'qr', 'groups', 'agenda', 'pie', 'sequence', 'bell', 'score', 'wheel', 'frame', 'jar', 'poll', 'coin', 'until', 'stations'];

  /* Default size of a new widget, as a fraction of the board. */
  var DEFAULT_SIZE = {
    text:      { w: 0.30, h: 0.25 },
    timer:     { w: 0.26, h: 0.34 },
    stopwatch: { w: 0.24, h: 0.26 },
    clock:     { w: 0.26, h: 0.20 },
    youtube:   { w: 0.36, h: 0.40 },
    traffic:   { w: 0.12, h: 0.40 },
    names:     { w: 0.28, h: 0.30 },
    dice:      { w: 0.24, h: 0.24 },
    symbols:   { w: 0.18, h: 0.30 },
    noise:     { w: 0.24, h: 0.36 },
    draw:      { w: 0.40, h: 0.45 },
    image:     { w: 0.30, h: 0.34 },
    qr:        { w: 0.20, h: 0.36 },
    groups:    { w: 0.40, h: 0.40 },
    agenda:    { w: 0.30, h: 0.40 },
    pie:       { w: 0.26, h: 0.46 },
    sequence:  { w: 0.34, h: 0.42 },
    bell:      { w: 0.30, h: 0.26 },
    score:     { w: 0.40, h: 0.40 },
    wheel:     { w: 0.34, h: 0.50 },
    frame:     { w: 0.50, h: 0.70 },
    jar:       { w: 0.28, h: 0.46 },
    poll:      { w: 0.40, h: 0.44 },
    coin:      { w: 0.22, h: 0.30 },
    until:     { w: 0.26, h: 0.28 },
    stations:  { w: 0.56, h: 0.50 }
  };

  var MIN_W = 0.08, MIN_H = 0.08;

  /* Layout comforts (Path 22 P11). Snap lands a widget's top-left corner (or,
     when resizing, its bottom-right corner) on a grid of 1/40 of the board.
     A widget's colour is one of these names, painted by the page from tokens;
     '' (no colour) is never stored, nor is a minimized flag that is off. */
  var SNAP_STEP = 0.025;
  var COLORS = ['blue', 'slate', 'warm', 'info'];
  var MAX_SCREENS = 30, MAX_WIDGETS = 40, MAX_TEXT = 5000, MAX_NAME = 60, MAX_URL = 500;
  var MAX_TIMER_S = 24 * 3600;
  var MAX_AGENDA = 12, MAX_AGENDA_ITEM = 120;
  var MAX_STEPS = 8, MAX_STEP_LABEL = 30;
  /* Another site tool shown in a frame (Path 22 P12). The list is fixed and the
     frame's address is built only from a row of it: the saved widget holds an
     `id`, never a URL, so nothing a teacher, a file or an older build writes can
     point the frame anywhere else. Each file is relative to Tools/, same origin.
     In id order. A row is a projector tool, precached or (a heavy tool, 055) an
     OPEN_ONCE page that the frame's first open saves (never 004, 007 or 010) that smoke-frame.mjs loads in the frame with no
     error and no axe violation (G11, v664); a new projector tool adds its own
     row in its own change and passes that loop. */
  var FRAME_TOOLS = [
    { id: '024', title: 'Number Talks', file: '024-number-talks-board.html' },
    { id: '055', title: 'Daily Editing', file: '055-daily-editing-warmup-generator.html' },
    { id: '066', title: 'Find the Mistake', file: '066-math-find-the-mistake-generator.html' },
    { id: '067', title: 'Sight-Reading', file: '067-music-sightreading-generator.html' },
    { id: '080', title: 'Virtual Manipulatives', file: '080-virtual-manipulatives-board.html' },
    { id: '081', title: 'Word Problems', file: '081-word-problem-warmup-generator.html' },
    { id: '092', title: 'Fluency Timing Sheet', file: '092-fluency-timing-sheet.html' },
    { id: '094', title: 'Primary vs Secondary Source Sort', file: '094-primary-secondary-sort.html' },
    { id: '095', title: 'Cycle Stepper', file: '095-cycle-stepper.html' },
    { id: '096', title: 'Civilization Comparison Chart', file: '096-civilization-comparison-chart.html' },
    { id: '097', title: 'Class Jobs Chart', file: '097-class-jobs-chart.html' },
    { id: '098', title: 'Pythagorean & Triangle Explorer', file: '098-pythagorean-explorer.html' },
    { id: '099', title: 'Function Machine', file: '099-function-machine.html' },
    { id: '100', title: 'Percent Bar & Grid', file: '100-percent-bar-grid.html' },
    { id: '101', title: 'Factor Trees & Number Charts', file: '101-factor-trees-charts.html' },
    { id: '102', title: 'Moon Phases & Eclipses', file: '102-moon-phases.html' },
    { id: '103', title: 'Punnett Square Lab', file: '103-punnett-square-lab.html' },
    { id: '104', title: 'Cell Explorer', file: '104-cell-explorer.html' },
    { id: '105', title: 'Characterization Organizer', file: '105-characterization-organizer.html' },
    { id: '106', title: 'Chemical Equation Balancer', file: '106-chemical-equation-balancer.html' },
    { id: '107', title: 'Daily Agenda', file: '107-daily-agenda.html' },
    { id: '110', title: 'Slope & Line Explorer', file: '110-slope-line-explorer.html' },
    { id: '111', title: 'CER / Argument Paragraph Builder', file: '111-cer-argument-builder.html' },
    { id: '112', title: 'Poetry Toolkit', file: '112-poetry-toolkit.html' },
    { id: '113', title: 'Spelling List Builder', file: '113-spelling-list-builder.html' },
    { id: '114', title: 'Wave Explorer', file: '114-wave-explorer.html' },
    { id: '115', title: 'Electoral College Map', file: '115-electoral-college-map.html' },
    { id: '118', title: 'Constitution & Amendments Cards', file: '118-constitution-cards.html' },
    { id: '120', title: 'Graphic Organizer Maker', file: '120-graphic-organizer-maker.html' },
    { id: '121', title: 'Probability Lab', file: '121-probability-lab.html' },
    { id: '122', title: 'Tape Diagram Builder', file: '122-tape-diagram-builder.html' },
    { id: '125', title: 'Projector Protractor & Angle Maker', file: '125-protractor-angle-maker.html' },
    { id: '126', title: 'Density and Buoyancy', file: '126-density-buoyancy.html' },
    { id: '127', title: 'Plate Boundaries', file: '127-plate-boundaries.html' },
    { id: '128', title: 'Solar System Scale', file: '128-solar-system-scale.html' },
    { id: '129', title: 'Climograph & Population Pyramid Builder', file: '129-climograph-pyramid-builder.html' },
    { id: '130', title: 'Text Structure Toolkit', file: '130-text-structure-toolkit.html' },
    { id: '131', title: 'Sentence Combining & Types', file: '131-sentence-combining.html' },
    { id: '132', title: 'Mentor Sentence of the Day', file: '132-mentor-sentence.html' },
    { id: '133', title: 'Figurative Language Lab', file: '133-figurative-language-lab.html' },
    { id: '135', title: 'Context Clues & Word Parts Practice', file: '135-context-clues-practice.html' },
    { id: '136', title: 'Reading Sorts', file: '136-reading-sorts.html' },
    { id: '137', title: 'Equation Balance', file: '137-equation-balance.html' },
    { id: '138', title: 'Transformations Board', file: '138-transformations-board.html' },
    { id: '139', title: 'States of Matter', file: '139-states-of-matter.html' },
    { id: '140', title: 'Forces & Motion', file: '140-forces-and-motion.html' },
    { id: '141', title: 'Food Web', file: '141-food-web.html' },
    { id: '142', title: 'Seasons & Tilt', file: '142-seasons-and-tilt.html' },
    { id: '143', title: 'Atom Builder', file: '143-atom-builder.html' },
    { id: '144', title: 'Energy Skate Ramp', file: '144-energy-skate-ramp.html' },
    { id: '145', title: 'Supply & Demand Simulator', file: '145-supply-and-demand.html' },
    { id: '146', title: 'Natural Selection', file: '146-natural-selection.html' },
    { id: '147', title: 'Virtual Lab Bench', file: '147-virtual-lab-bench.html' },
    { id: '148', title: 'Light & Mirrors', file: '148-light-and-mirrors.html' },
    { id: '149', title: 'Circuit Builder', file: '149-circuit-builder.html' },
    { id: '150', title: 'Geoboard & Area/Volume Lab', file: '150-geoboard-lab.html' },
    { id: '151', title: 'Time Zone Explorer', file: '151-time-zone-explorer.html' },
    { id: '152', title: 'Right-Triangle Trig & Unit Circle', file: '152-trig-explorer.html' },
    { id: '155', title: 'Concert & Performance Program Builder', file: '155-performance-program.html' },
    { id: '156', title: 'Function Families Grapher', file: '156-function-grapher.html' },
    { id: '157', title: 'Essay Planner', file: '157-essay-planner.html' },
    { id: '158', title: 'Debate & Speech Round Runner', file: '158-debate-round-runner.html' },
    { id: '159', title: 'Angle Relationships Explorer', file: '159-angle-relationships.html' },
    { id: '160', title: 'Growing Patterns and Sequences', file: '160-growing-patterns.html' },
    { id: '161', title: 'Text-Dependent Question Builder', file: '161-text-dependent-questions.html' },
    { id: '162', title: 'ELA Warm-up of the Day', file: '162-ela-warmup.html' },
    { id: '163', title: 'Redistricting Grid', file: '163-redistricting-grid.html' },
    { id: '164', title: 'Trade & Opportunity Cost (PPF)', file: '164-trade-ppf.html' }
  ];
  function frameTool(id) {
    for (var i = 0; i < FRAME_TOOLS.length; i++) if (FRAME_TOOLS[i].id === id) return { id: id, title: FRAME_TOOLS[i].title, file: FRAME_TOOLS[i].file };
    return null;
  }
  var MAX_WHEEL = 24, MAX_WHEEL_ITEM = 40;
  /* Ready-made lists the wheel's edit panel offers under "Start from a list".
     Choosing one only fills the entry box; the wheel changes on Set. Rules
     (core.test.mjs holds the mechanical ones): at most MAX_WHEEL items of at
     most MAX_WHEEL_ITEM characters, no repeats, the first 15 characters differ
     (the wheel shows 15); kind and school-appropriate, no food, no equipment,
     no touching anyone else, nothing about bodies or looks; a movement break
     carries its seated version in the same line; "Would you rather" items are
     "A or B?" with both halves harmless. Checked by a second model, then
     skimmed by Devon (G10, v626). */
  var WHEEL_LISTS = [
    { id: 'brain-breaks', title: 'Brain breaks', items: [
      'Stretch tall, or reach up from your seat',
      'Five slow deep breaths',
      'Shake out your hands',
      'Silent seated dance',
      'Draw a shape in the air',
      'Count backwards from 20',
      'Roll your shoulders five times',
      'March in place, or tap your feet',
      'Trace your name in the air',
      'Squeeze and relax your fists',
      'Name five things you can see',
      'Look far away, then up close',
      'Ten seconds of silence',
      'Wiggle your fingers, then rest',
      'Slowly look left, then right',
      'Pat a soft pattern on your knees',
      'Reach left, then reach right',
      'Seated twist, left then right',
      'Drum a soft beat on your desk',
      'Think of a happy memory',
      'Hum a tune very quietly',
      'Hold your arms out wide for ten seconds',
      'Ten jumping jacks, or seated arm jacks',
      'Eyes closed or down: name three sounds'
    ] },
    { id: 'would-you-rather', title: 'Would you rather', items: [
      'Fly or be invisible?',
      'Always snow or always sun?',
      'Talk to animals or speak every language?',
      'Live in space or under the sea?',
      'Visit the past or the future?',
      'Be a dragon or a unicorn?',
      'Read minds or see the future?',
      'Have a pet owl or a pet dolphin?',
      'Explore a jungle or a desert?',
      'Be super fast or super strong?',
      'Live in a treehouse or a castle?',
      'Never be bored or never be tired?',
      'Have a robot helper or a magic wand?',
      'Climb a mountain or sail an ocean?',
      'Be an athlete or a scientist?',
      'Teleport or breathe underwater?',
      'Only whisper or only sing?',
      'Write a book or make a movie?',
      'Shrink to ant size or grow giant?',
      'Be a wizard or a superhero?',
      'Ride a giant turtle or a giant eagle?',
      'Know every song or every story?',
      'Have a secret door or a secret map?',
      'Draw perfectly or sing perfectly?'
    ] },
    { id: 'partner-talk', title: 'Partner talk starters', items: [
      'Best thing you learned this week',
      'A place you would love to visit',
      'Something you are good at',
      'A book or show you would recommend',
      'A skill you want to learn',
      'Something that made you laugh lately',
      'Your dream job and why',
      'The best invention ever',
      'A goal for this month',
      'Explain today\'s lesson in one sentence',
      'A question you still have from class',
      'If you ran the school for a day',
      'Someone you look up to, and why',
      'Your favorite season and why',
      'Something kind someone did for you',
      'A game you could play all day',
      'An animal you would like to be',
      'A superpower you would choose',
      'The hardest part of today\'s work',
      'A moment you felt proud'
    ] }
  ];
  function wheelLists() {
    return WHEEL_LISTS.map(function (l) { return { id: l.id, title: l.title, items: l.items.slice() }; });
  }
  var MAX_TEAMS = 8, MAX_TEAM_NAME = 30, MAX_SCORE = 9999;
  /* Groups sent from 002 (G12): a group display holds them as `fixed`, at most
     MAX_FIXED groups of at most MAX_FIXED_MEMBERS names, each label at most
     MAX_FIXED_LABEL characters and each name at most MAX_NAME. */
  var MAX_FIXED = 20, MAX_FIXED_MEMBERS = 12, MAX_FIXED_LABEL = 30;
  /* A class goal (marble jar): one shared count toward a goal, with up to
     MAX_MARKS named milestones. The count may pass the goal. */
  var MAX_GOAL = 999, MAX_JAR = 9999, MAX_MARKS = 5, MAX_MARK_LABEL = 40;
  /* A poll: the teacher's own tally of a show of hands or a four-corners
     move, never a vote from a student's device (Devon, 2026-09-25: no
     student voting). A question and MIN_POLL..MAX_POLL options, each a
     label and a count. */
  /* A coin flip (G07): the side showing and a running tally of each. */
  var MAX_TALLY = 9999;
  function tally(v) { return typeof v === 'number' && isFinite(v) ? Math.round(num(v, 0, MAX_TALLY, 0)) : 0; }

  /* Days until (G07): a label and a typed date. Counts are whole calendar days
     between two local dates, worked on their Y-M-D parts: never Date.parse on a
     typed string and never a UTC "now" (the page passes SchoolDay.localISO). */
  var MAX_UNTIL_LABEL = 60, MAX_SCHOOL_SPAN = 400;
  var ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
  function dayNumber(iso) {
    var m = typeof iso === 'string' ? ISO_DATE_RE.exec(iso) : null;
    if (!m) return null;
    var y = +m[1], mo = +m[2], dd = +m[3];
    var back = new Date(Date.UTC(y, mo - 1, dd));
    if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== dd) return null;
    return Math.round(back.getTime() / 86400000);
  }
  function isIsoDate(iso) { return dayNumber(iso) !== null; }
  /** Whole days from `fromIso` to `toIso` (negative when it is past), or null. */
  function daysBetween(fromIso, toIso) {
    var a = dayNumber(fromIso), b = dayNumber(toIso);
    return a === null || b === null ? null : b - a;
  }
  /** What the widget shows for n days: the big text, the line under it, and a sentence. */
  function untilWords(n) {
    if (typeof n !== 'number' || !isFinite(n)) return { big: '–', words: 'Choose a date', said: 'No date chosen' };
    if (n === 0) return { big: 'Today', words: '', said: 'Today' };
    if (n === 1) return { big: 'Tomorrow', words: '', said: 'Tomorrow' };
    if (n === -1) return { big: '1', words: 'day ago', said: '1 day ago' };
    if (n > 0) return { big: String(n), words: 'days to go', said: n + ' days to go' };
    return { big: String(-n), words: 'days ago', said: -n + ' days ago' };
  }
  /** School days from `fromIso` (counted) up to `toIso` (not counted), by
      `isSchool(iso)`. null when the date is not ahead or is more than
      MAX_SCHOOL_SPAN days away, so the loop is bounded. */
  function countSchoolDays(fromIso, toIso, isSchool) {
    var a = dayNumber(fromIso), b = dayNumber(toIso);
    if (a === null || b === null || b <= a || b - a > MAX_SCHOOL_SPAN || typeof isSchool !== 'function') return null;
    var n = 0;
    for (var k = a; k < b; k++) {
      var dt = new Date(k * 86400000);
      var iso = dt.getUTCFullYear() + '-' + (dt.getUTCMonth() < 9 ? '0' : '') + (dt.getUTCMonth() + 1) + '-' + (dt.getUTCDate() < 10 ? '0' : '') + dt.getUTCDate();
      if (isSchool(iso)) n++;
    }
    return n;
  }

  var MAX_POLL_Q = 120, MIN_POLL = 2, MAX_POLL = 6, MAX_POLL_OPT = 30, MAX_POLL_N = 999;
  var POLL_PRESETS = [
    { id: 'corners', title: 'Four corners', opts: ['Strongly agree', 'Agree', 'Disagree', 'Strongly disagree'] },
    { id: 'yesno', title: 'Yes / No', opts: ['Yes', 'No'] },
    { id: 'abcd', title: 'A B C D', opts: ['A', 'B', 'C', 'D'] }
  ];
  function pollPresets() {
    return POLL_PRESETS.map(function (p) { return { id: p.id, title: p.title, opts: p.opts.slice() }; });
  }
  /* Options from a preset, every count at 0; null for an unknown id. */
  function pollPreset(id) {
    for (var i = 0; i < POLL_PRESETS.length; i++) {
      if (POLL_PRESETS[i].id === id) return POLL_PRESETS[i].opts.map(function (t) { return { t: t, n: 0 }; });
    }
    return null;
  }
  /* Each option's share of the total, as a whole percent and as a bar
     fraction. A total of 0 gives 0 for every option (no bar, no NaN). The
     whole percents are rounded by largest remainder, so they add to exactly
     100 whenever anything was counted. */
  function pollShares(opts) {
    var list = Array.isArray(opts) ? opts : [];
    var total = 0;
    list.forEach(function (o) { total += o && o.n > 0 ? o.n : 0; });
    if (!total) return { total: 0, shares: list.map(function () { return { frac: 0, pct: 0 }; }) };
    var raw = list.map(function (o) { return (o && o.n > 0 ? o.n : 0) * 100 / total; });
    var pct = raw.map(Math.floor);
    var left = 100 - pct.reduce(function (a, b) { return a + b; }, 0);
    raw.map(function (r, i) { return { i: i, rem: r - pct[i] }; })
      .sort(function (a, b) { return b.rem - a.rem || a.i - b.i; })
      .slice(0, left).forEach(function (x) { pct[x.i]++; });
    return { total: total, shares: list.map(function (o, i) { return { frac: (o && o.n > 0 ? o.n : 0) / total, pct: pct[i] }; }) };
  }
  function normalizePollOpts(list, dflt) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (o) {
      if (out.length >= MAX_POLL || !isObj(o) || typeof o.t !== 'string') return;
      var t = o.t.slice(0, MAX_POLL_OPT).trim();
      if (!t) return;
      var n = typeof o.n === 'number' && isFinite(o.n) ? Math.round(num(o.n, 0, MAX_POLL_N, 0)) : 0;
      out.push({ t: t, n: n });
    });
    return out.length >= MIN_POLL ? out : dflt;
  }
  var TEXT_SIZES = [1, 1.5, 2, 3, 4, 6];
  var LIGHTS = ['red', 'yellow', 'green'];

  /* Work symbols: what the room should sound like right now. */
  var SYMBOLS = ['silent', 'whisper', 'partner', 'group', 'hands', 'ask3'];

  /* Screen backgrounds. Every one is painted from ink-paper tokens, so each
     has a dark counterpart for free; 'image' is a teacher's picture kept in
     IndexedDB (media-db.js), never in this state. */
  var BACKGROUNDS = ['dots', 'grid', 'lines', 'plain', 'blue', 'slate', 'warm', 'image'];

  /* Drawing: pen colours are token names, resolved when painted, so a
     drawing made in light mode reads in dark mode too. Points are fractions
     of the widget, so a drawing scales with its widget. The cap keeps one
     busy drawing from filling localStorage: ~8,000 points is about 60 KB. */
  var PENS = ['ink', 'red', 'blue', 'green'];
  var PEN_SIZES = [2, 4, 8, 16];
  var MAX_POINTS = 8000, MAX_STROKES = 600;
  var MEDIA_ID_RE = /^[\w-]{1,60}$/;
  var PERIOD_ID_RE = /^[\w-]{1,40}$/;
  function num(v, lo, hi, dflt) {
    var n = typeof v === 'number' ? v : NaN;
    if (!isFinite(n)) return dflt;
    return Math.min(hi, Math.max(lo, n));
  }
  function str(v, max, dflt) {
    return typeof v === 'string' ? v.slice(0, max) : dflt;
  }
  function bool(v, dflt) { return typeof v === 'boolean' ? v : dflt; }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }

  /* ---- YouTube ---------------------------------------------------------- */

  var ID_RE = /^[A-Za-z0-9_-]{11}$/;
  var LIST_RE = /^[A-Za-z0-9_-]{10,64}$/;

  /* "90", "90s", "1m30s", "1h2m3s" → seconds. Anything else → 0. */
  function parseStart(t) {
    if (!t) return 0;
    t = String(t).trim();
    if (/^\d+$/.test(t)) return Math.min(MAX_TIMER_S, parseInt(t, 10));
    var m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t);
    if (!m || (!m[1] && !m[2] && !m[3])) return 0;
    return Math.min(MAX_TIMER_S, (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0));
  }

  /**
   * Accepts what a teacher actually pastes: a watch link, a youtu.be share
   * link, a Shorts or live link, an embed link, a playlist link, or a bare
   * 11-character video id. Returns null for anything else — including every
   * other host, which is what keeps this widget from becoming a general
   * "embed any URL" frame.
   */
  function parseYouTube(text) {
    if (typeof text !== 'string') return null;
    text = text.trim();
    if (!text || text.length > MAX_URL) return null;
    if (ID_RE.test(text)) return { id: text, list: '', start: 0 };

    var url;
    try {
      url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : 'https://' + text);
    } catch (e) { return null; }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;

    var host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
    var parts = url.pathname.split('/').filter(Boolean);
    var q = url.searchParams;
    var id = '';

    if (host === 'youtu.be') {
      id = parts[0] || '';
    } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (parts[0] === 'watch') id = q.get('v') || '';
      else if (['embed', 'shorts', 'live', 'v'].indexOf(parts[0]) !== -1) id = parts[1] || '';
      else if (parts[0] === 'playlist') id = '';
      else return null;
    } else {
      return null;
    }

    var list = q.get('list') || '';
    if (!LIST_RE.test(list)) list = '';
    if (id && !ID_RE.test(id)) return null;
    if (!id && !list) return null;
    return { id: id, list: list, start: parseStart(q.get('t') || q.get('start')) };
  }

  function embedUrl(p) {
    if (!p || (!p.id && !p.list)) return '';
    var base = 'https://www.youtube-nocookie.com/embed/';
    var params = ['rel=0', 'modestbranding=1'];
    if (p.list) params.push('list=' + encodeURIComponent(p.list));
    if (p.start > 0) params.push('start=' + Math.floor(p.start));
    if (p.id) return base + encodeURIComponent(p.id) + '?' + params.join('&');
    return base + 'videoseries?' + params.join('&');
  }

  /* ---- time ------------------------------------------------------------- */

  /* The countdown arithmetic, formatting and parsing are _shared/countdown.js's
     (Path 22 P5), so this page, 010 and 004 agree on them. These two names
     stay because the page and the suites already call them. */
  function formatClock(ms) { return global.Countdown.format(ms); }

  /* "5" → 300 (minutes), "4:30" → 270, "1:00:00" → 3600, "90s" → 90. */
  function parseDuration(text) { return global.Countdown.parse(text); }

  /* ---- geometry --------------------------------------------------------- */

  function clampRect(r) {
    var w = num(r && r.w, MIN_W, 1, 0.25);
    var h = num(r && r.h, MIN_H, 1, 0.25);
    return {
      x: num(r && r.x, 0, 1 - w, 0),
      y: num(r && r.y, 0, 1 - h, 0),
      w: w,
      h: h
    };
  }

  /* A rect moved onto the snap grid. 'move' snaps the top-left corner; 'resize'
     snaps the bottom-right corner (never below the minimum size). The result is
     clamped to the board, so a widget that cannot sit on a line stays inside. */
  function snapTo(v, step) { return Math.round(Math.round(v / step) * step * 1000) / 1000; }
  function snapRect(r, mode, step) {
    step = typeof step === 'number' && step > 0 ? step : SNAP_STEP;
    var x = num(r && r.x, 0, 1, 0), y = num(r && r.y, 0, 1, 0);
    var w = num(r && r.w, MIN_W, 1, 0.25), h = num(r && r.h, MIN_H, 1, 0.25);
    if (mode === 'resize') {
      var right = snapTo(x + w, step), bottom = snapTo(y + h, step);
      while (right - x < MIN_W - 1e-9) right += step;
      while (bottom - y < MIN_H - 1e-9) bottom += step;
      w = right - x; h = bottom - y;
    } else {
      x = snapTo(x, step); y = snapTo(y, step);
    }
    return clampRect({ x: x, y: y, w: w, h: h });
  }

  /* ---- state ------------------------------------------------------------ */

  function newId(prefix) {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function defaultData(type) {
    switch (type) {
      case 'text': return { text: '', size: 2 };
      case 'timer': case 'pie': return { duration: 300, endsAt: 0, remaining: 300, sound: true };
      case 'stopwatch': return { startedAt: 0, elapsed: 0 };
      case 'clock': return { h24: false, seconds: false, date: true };
      case 'youtube': return { url: '' };
      case 'traffic': return { light: 'green' };
      case 'names': return { roster: '' };
      case 'dice': return { count: 2, values: [1, 1] };
      case 'symbols': return { mode: 'silent' };
      case 'noise': return { sensitivity: 5, limit: 70 };
      case 'draw': return { strokes: [] };
      case 'image': return { mediaId: '', alt: '', fit: 'contain' };
      case 'qr': return { text: '' };
      case 'groups': return { roster: '', by: 'size', n: 4 };
      case 'agenda': return { items: [] };
      case 'frame': return { tool: '' };
      case 'jar': return { label: 'Class goal', goal: 50, count: 0, marks: [] };
      case 'poll': return { q: '', opts: [{ t: 'Agree', n: 0 }, { t: 'Disagree', n: 0 }] };
      case 'coin': return { side: 'heads', heads: 0, tails: 0 };
      case 'until': return { label: 'Days until…', date: '' };
      case 'stations': return { stations: ['Station 1', 'Station 2', 'Station 3', 'Station 4'], groups: [], source: 'typed', minutes: 5, seconds: 0,
        rotation: { count: 0, running: false, paused: false, endAt: null, remainingMs: null } };
      case 'wheel': return { items: ['Choice 1', 'Choice 2', 'Choice 3', 'Choice 4'] };
      case 'score': return { teams: [1, 2, 3, 4].map(function (n) { return { name: 'Team ' + n, score: 0 }; }) };
      case 'sequence': return { steps: DEFAULT_STEPS.map(function (x) { return { label: x.label, sec: x.sec }; }), i: 0, endsAt: 0, remaining: DEFAULT_STEPS[0].sec };
    }
    return {};
  }

  /* What a timer also does when it runs out (Path 22 P8): flash the board, set
     the traffic light, tick the next agenda item. null when none is on. The
     agenda flag is kept even on a page that has no agenda widget yet, so a
     link set on a later build survives a round trip through this one. */
  function normalizeLink(l) {
    if (!isObj(l)) return null;
    var out = { flash: bool(l.flash, false), light: LIGHTS.indexOf(l.light) !== -1 ? l.light : '', agenda: bool(l.agenda, false) };
    return out.flash || out.light || out.agenda ? out : null;
  }

  /* A sequence timer: steps run one after another, each { label, sec }. Typed
     as "Think 1:00, Pair 2:00, Share 3:00": the last word of each part is its
     length (the same forms the timer takes), the rest is its name. Parts split
     on commas, semicolons, new lines and arrows. */
  var DEFAULT_STEPS = [{ label: 'Think', sec: 60 }, { label: 'Pair', sec: 120 }, { label: 'Share', sec: 180 }];
  function parseSequence(text) {
    if (typeof text !== 'string') return { steps: [], error: 'Try Think 1:00, Pair 2:00, Share 3:00.' };
    var parts = text.split(/[,;\n]|->|→/).map(function (x) { return x.trim(); }).filter(Boolean);
    var steps = [], error = '';
    if (!parts.length) error = 'Try Think 1:00, Pair 2:00, Share 3:00.';
    parts.forEach(function (part, i) {
      if (error) return;
      var m = /^(.*\S)\s+(\S+)$/.exec(part);
      var sec = m ? global.Countdown.parse(m[2]) : null;
      if (!m || sec === null) { error = 'Step ' + (i + 1) + ' needs a name and a time, like Pair 2:00.'; return; }
      if (steps.length >= MAX_STEPS) { error = 'A sequence holds at most ' + MAX_STEPS + ' steps.'; return; }
      steps.push({ label: m[1].slice(0, MAX_STEP_LABEL), sec: sec });
    });
    return error ? { steps: [], error: error } : { steps: steps, error: '' };
  }
  function formatSequence(steps) {
    return (steps || []).map(function (x) { return x.label + ' ' + global.Countdown.format(x.sec * 1000); }).join(', ');
  }
  function normalizeSteps(list) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (x) {
      if (out.length >= MAX_STEPS || !isObj(x)) return;
      var label = str(x.label, MAX_STEP_LABEL, '').trim();
      var sec = typeof x.sec === 'number' && x.sec >= 0.5 ? Math.round(num(x.sec, 1, MAX_TIMER_S, 0)) : 0;
      if (label && sec > 0) out.push({ label: label, sec: sec });
    });
    return out.length ? out : DEFAULT_STEPS.map(function (x) { return { label: x.label, sec: x.sec }; });
  }

  /* A spinner wheel: up to MAX_WHEEL typed entries, one per segment. */
  function normalizeWheelItems(list, fallback) {
    if (!Array.isArray(list)) return fallback;
    var out = [];
    list.forEach(function (x) {
      if (out.length >= MAX_WHEEL) return;
      var t = str(x, MAX_WHEEL_ITEM, '').trim();
      if (t) out.push(t);
    });
    return out;
  }

  /* Where a spin lands. The wheel turns clockwise under a pointer at the top;
     segment i spans [i, i+1) * 360/n degrees measured clockwise from the top.
     `cur` is the wheel's accumulated rotation in degrees, `rng` returns [0, 1).
     The result always turns the wheel forward by at least `turns` full
     turns and stops inside the chosen segment (never on an edge). The caller
     keeps `angle` as the new rotation. */
  function spinTo(n, cur, rng, turns) {
    n = Math.max(1, Math.floor(n));
    var index = Math.min(n - 1, Math.floor(rng() * n));
    var seg = 360 / n, within = (0.1 + 0.8 * rng()) * seg;      // 10%..90% of the segment
    var want = (360 - (index * seg + within)) % 360;            // rotation (mod 360) that puts the stop under the pointer
    var have = ((cur % 360) + 360) % 360;
    var angle = cur + (turns || 5) * 360 + ((want - have) % 360 + 360) % 360;
    return { index: index, angle: angle };
  }
  /* The segment under the pointer at a rotation: spinTo's inverse. */
  function wheelAt(n, angle) {
    var a = ((-angle % 360) + 360) % 360;
    return Math.min(n - 1, Math.floor(a / (360 / n)));
  }

  /* A class goal's milestones: at most MAX_MARKS of { at, t }, `at` a whole
     number from 1 to the goal, `t` its label; sorted by `at`, one per `at`
     (the first kept), bad rows dropped. A blank label is kept as ''. */
  function normalizeMarks(list, goal) {
    var out = [], seen = {};
    (Array.isArray(list) ? list : []).forEach(function (m) {
      if (!isObj(m) || typeof m.at !== 'number' || !isFinite(m.at)) return;
      var at = Math.round(m.at);
      if (at < 1 || at > goal || seen[at]) return;
      seen[at] = true;
      out.push({ at: at, t: str(m.t, MAX_MARK_LABEL, '').trim() });
    });
    out.sort(function (a, b) { return a.at - b.at; });
    return out.slice(0, MAX_MARKS);
  }
  /* Typed one per line as "10 Extra recess": the leading whole number is where
     the milestone sits, the rest of the line is its label. A blank line is
     skipped; a line that does not start with a number, a number outside 1 to
     the goal, a repeated number or a sixth milestone is refused, naming the
     line, so nothing typed is lost quietly. */
  function parseMarks(text, goal) {
    goal = Math.round(num(goal, 1, MAX_GOAL, 50));
    if (typeof text !== 'string') return { marks: [], error: '' };
    var marks = [], seen = {}, error = '';
    text.split('\n').forEach(function (raw, i) {
      if (error) return;
      var line = raw.trim();
      if (!line) return;
      var m = /^(\d{1,4})(?:\s+(.*))?$/.exec(line);
      if (!m) { error = 'Line ' + (i + 1) + ' needs a number first, like 10 Extra recess.'; return; }
      var at = parseInt(m[1], 10);
      if (at < 1 || at > goal) { error = 'Line ' + (i + 1) + ': ' + at + ' is not between 1 and the goal, ' + goal + '.'; return; }
      if (seen[at]) { error = 'Line ' + (i + 1) + ': there is already a milestone at ' + at + '.'; return; }
      if (marks.length >= MAX_MARKS) { error = 'A goal holds at most ' + MAX_MARKS + ' milestones.'; return; }
      seen[at] = true;
      marks.push({ at: at, t: (m[2] || '').trim().slice(0, MAX_MARK_LABEL) });
    });
    if (error) return { marks: [], error: error };
    marks.sort(function (a, b) { return a.at - b.at; });
    return { marks: marks, error: '' };
  }
  function formatMarks(marks) {
    return (marks || []).map(function (m) { return m.t ? m.at + ' ' + m.t : String(m.at); }).join('\n');
  }

  /* A team scoreboard: up to MAX_TEAMS teams, each { name, score }. A team is a
     name the teacher types ("Team 1", "Table 3"), never a student; scores are
     whole numbers in either direction. Nothing here is student-facing: it is
     for the projector only. An empty list is a real state (all removed). */
  function normalizeTeams(list, fallback) {
    if (!Array.isArray(list)) return fallback;
    var out = [];
    list.forEach(function (t) {
      if (out.length >= MAX_TEAMS || !isObj(t)) return;
      var name = str(t.name, MAX_TEAM_NAME, '').trim() || 'Team ' + (out.length + 1);
      out.push({ name: name, score: Math.round(num(t.score, -MAX_SCORE, MAX_SCORE, 0)) });
    });
    return out;
  }

  /* A group display's given groups: [{ label, members }], a blank name and a
     group with nobody in it dropped, a blank label left blank (shown as
     "Group N"). null when nothing is left, so the field is only ever present
     with groups in it. */
  function normalizeFixed(list) {
    if (!Array.isArray(list)) return null;
    var out = [];
    list.forEach(function (g) {
      if (out.length >= MAX_FIXED || !isObj(g) || !Array.isArray(g.members)) return;
      var members = [];
      g.members.forEach(function (m) {
        if (members.length >= MAX_FIXED_MEMBERS || typeof m !== 'string') return;
        var t = m.trim().slice(0, MAX_NAME).trim();
        if (t) members.push(t);
      });
      if (!members.length) return;
      out.push({ label: str(g.label, MAX_FIXED_LABEL * 4, '').trim().slice(0, MAX_FIXED_LABEL).trim(), members: members });
    });
    return out.length ? out : null;
  }
  function fixedLabel(g, i) { return (g && g.label) || 'Group ' + (i + 1); }

  /* An agenda: up to MAX_AGENDA lines, each { t, done }. A blank line is dropped. Its widget data may also
     carry follow:true (WG03), set by the "Keep in step with Daily Agenda" tick. */
  function normalizeAgenda(list) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (it) {
      if (out.length >= MAX_AGENDA || !isObj(it)) return;
      var t = str(it.t, MAX_AGENDA_ITEM, '').trim();
      if (t) out.push({ t: t, done: bool(it.done, false) });
    });
    return out;
  }

  /* Stations (WG11): 2 to 8 station names, up to 8 group LABELS (never member
     names), a rotation length and the rotation clock _shared/rotation.js drives.
     The clock is made consistent here (running needs an endAt, paused needs the
     time left, never both); whether a running clock has expired is the page's
     question, asked once at load, which restores it paused and never rings. */
  var MIN_STATIONS = 2, MAX_STATIONS = 8, MAX_STATION_LABEL = 30, MAX_STATION_GROUPS = 8, MAX_ROTATION_MIN = 120;
  function labelList(list, max) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (x) {
      if (out.length >= max || typeof x !== 'string') return;
      out.push(x.trim().slice(0, MAX_STATION_LABEL).trim());
    });
    return out;
  }
  function normalizeStations(d, dd) {
    var names = labelList(d.stations, MAX_STATIONS).map(function (n, i) { return n || 'Station ' + (i + 1); });
    if (names.length < MIN_STATIONS) names = dd.stations.slice();
    var groups = labelList(d.groups, MAX_STATION_GROUPS).filter(function (g) { return g; });
    var minutes = Math.round(num(d.minutes, 0, MAX_ROTATION_MIN, dd.minutes));
    var seconds = Math.round(num(d.seconds, 0, 59, dd.seconds));
    if (!minutes && !seconds) { minutes = dd.minutes; seconds = dd.seconds; }
    var r = isObj(d.rotation) ? d.rotation : {};
    var total = (minutes * 60 + seconds) * 1000;
    var rot = {
      count: Math.round(num(r.count, 0, 1e6, 0)),
      running: bool(r.running, false),
      paused: bool(r.paused, false),
      endAt: typeof r.endAt === 'number' && isFinite(r.endAt) && r.endAt > 0 ? Math.min(r.endAt, 8.64e15) : null,
      remainingMs: typeof r.remainingMs === 'number' && isFinite(r.remainingMs) && r.remainingMs >= 0 ? Math.min(r.remainingMs, total) : null
    };
    if (rot.running && rot.endAt === null) rot.running = false;
    if (rot.running) { rot.paused = false; rot.remainingMs = null; }
    else {
      rot.endAt = null;
      if (rot.paused && rot.remainingMs === null) rot.paused = false;
      if (!rot.paused) rot.remainingMs = null;
    }
    return { stations: names, groups: groups, source: d.source === 'screen' ? 'screen' : 'typed', minutes: minutes, seconds: seconds, rotation: rot };
  }

  function normalizeData(type, d) {
    d = isObj(d) ? d : {};
    var dd = defaultData(type);
    switch (type) {
      case 'text':
        return { text: str(d.text, MAX_TEXT, ''), size: TEXT_SIZES.indexOf(d.size) !== -1 ? d.size : dd.size };
      case 'timer': case 'pie': {
        var duration = Math.round(num(d.duration, 1, MAX_TIMER_S, dd.duration));
        var t = {
          duration: duration,
          endsAt: num(d.endsAt, 0, 8.64e15, 0),
          remaining: num(d.remaining, 0, MAX_TIMER_S, duration),
          sound: bool(d.sound, true)
        };
        var link = normalizeLink(d.link);
        if (link) t.link = link;            // present only once a link is on, so an older save is unchanged
        return t;
      }
      case 'stopwatch':
        return { startedAt: num(d.startedAt, 0, 8.64e15, 0), elapsed: num(d.elapsed, 0, 8.64e15, 0) };
      case 'clock':
        return { h24: bool(d.h24, false), seconds: bool(d.seconds, false), date: bool(d.date, true) };
      case 'youtube':
        return { url: parseYouTube(str(d.url, MAX_URL, '')) ? d.url.trim() : '' };
      case 'traffic':
        return { light: LIGHTS.indexOf(d.light) !== -1 ? d.light : dd.light };
      case 'names':
        return { roster: str(d.roster, 200, '') };
      case 'dice': {
        var count = Math.round(num(d.count, 1, 6, 2));
        var vals = Array.isArray(d.values) ? d.values : [];
        var out = [];
        for (var i = 0; i < count; i++) {
          var v = vals[i];
          out.push(typeof v === 'number' && v >= 1 && v <= 6 ? Math.floor(v) : 1);
        }
        return { count: count, values: out };
      }
      case 'symbols':
        return { mode: SYMBOLS.indexOf(d.mode) !== -1 ? d.mode : dd.mode };
      case 'noise':
        return {
          sensitivity: Math.round(num(d.sensitivity, 1, 10, dd.sensitivity)),
          limit: Math.round(num(d.limit, 10, 100, dd.limit))
        };
      case 'draw':
        return { strokes: normalizeStrokes(d.strokes) };
      case 'image':
        return {
          mediaId: typeof d.mediaId === 'string' && MEDIA_ID_RE.test(d.mediaId) ? d.mediaId : '',
          alt: str(d.alt, 200, ''),
          fit: d.fit === 'cover' ? 'cover' : 'contain'
        };
      case 'qr':
        return { text: str(d.text, MAX_URL, '') };
      case 'groups': {
        var g = {
          roster: str(d.roster, 200, ''),
          by: d.by === 'count' ? 'count' : 'size',
          n: Math.round(num(d.n, 2, 12, dd.n))
        };
        /* Only once used, so a board that never had groups sent to it is unchanged. */
        var fixed = normalizeFixed(d.fixed);
        if (fixed) g.fixed = fixed;
        return g;
      }
      case 'agenda': {
        /* follow (WG03): the optional "keep in step with Daily Agenda" tick. Present only when true, so an
           agenda that never used it saves exactly what it did before. */
        var ag = { items: normalizeAgenda(d.items) };
        if (d.follow === true) ag.follow = true;
        return ag;
      }
      case 'frame':
        return { tool: typeof d.tool === 'string' && frameTool(d.tool) ? d.tool : '' };
      case 'wheel':
        return { items: normalizeWheelItems(d.items, dd.items) };
      case 'score':
        return { teams: normalizeTeams(d.teams, dd.teams) };
      case 'jar': {
        var goal = typeof d.goal === 'number' && isFinite(d.goal) ? Math.round(num(d.goal, 1, MAX_GOAL, dd.goal)) : dd.goal;
        return {
          label: str(d.label, MAX_NAME, dd.label).trim() || dd.label,
          goal: goal,
          count: typeof d.count === 'number' && isFinite(d.count) ? Math.round(num(d.count, 0, MAX_JAR, 0)) : 0,
          marks: normalizeMarks(d.marks, goal)
        };
      }
      case 'poll':
        return { q: str(d.q, MAX_POLL_Q, ''), opts: normalizePollOpts(d.opts, dd.opts) };
      case 'coin':
        return { side: d.side === 'tails' ? 'tails' : 'heads', heads: tally(d.heads), tails: tally(d.tails) };
      case 'until':
        return { label: str(d.label, MAX_UNTIL_LABEL, dd.label), date: isIsoDate(d.date) ? d.date : '' };
      case 'stations': return normalizeStations(d, dd);
      case 'sequence': {
        var steps = normalizeSteps(d.steps);
        var at = Math.min(steps.length - 1, Math.max(0, Math.round(num(d.i, 0, MAX_STEPS, 0))));
        var q = { steps: steps, i: at, endsAt: num(d.endsAt, 0, 8.64e15, 0), remaining: num(d.remaining, 0, MAX_TIMER_S, steps[at].sec) };
        var ql = normalizeLink(d.link);
        if (ql) q.link = ql;
        return q;
      }
    }
    return dd;
  }

  /* Strokes: { c: pen, s: size, p: [x0, y0, x1, y1, …] } with every point a
     fraction of the widget, rounded to 3 places. Bad points end a stroke
     rather than poisoning it; the point cap drops the newest strokes. */
  function normalizeStrokes(list) {
    var out = [], total = 0;
    if (!Array.isArray(list)) return out;
    for (var i = 0; i < list.length && out.length < MAX_STROKES; i++) {
      var st = list[i];
      if (!isObj(st) || !Array.isArray(st.p)) continue;
      var pts = [];
      for (var j = 0; j + 1 < st.p.length; j += 2) {
        var x = st.p[j], y = st.p[j + 1];
        if (typeof x !== 'number' || typeof y !== 'number' || !isFinite(x) || !isFinite(y)) break;
        pts.push(round3(Math.min(1, Math.max(0, x))), round3(Math.min(1, Math.max(0, y))));
      }
      if (pts.length < 2) continue;
      if (total + pts.length / 2 > MAX_POINTS) break;
      total += pts.length / 2;
      out.push({ c: PENS.indexOf(st.c) !== -1 ? st.c : 'ink', s: PEN_SIZES.indexOf(st.s) !== -1 ? st.s : PEN_SIZES[1], p: pts });
    }
    return out;
  }
  function strokePoints(strokes) {
    return (strokes || []).reduce(function (n, st) { return n + st.p.length / 2; }, 0);
  }

  /**
   * Splits `names` into groups, shuffled by `rng` (a fresh seed by default).
   * by 'size': groups of n, and a remainder too small to stand alone (under
   * half of n) is spread one each over the other groups rather than left as
   * a group of one. by 'count': exactly n groups (fewer if there are fewer
   * names), sizes differing by at most one.
   *
   * The split is _shared/grouping.js's since Path 13 P2 (v337): `sizeRule:
   * 'near'` is this rule, and Tools/grouping/test/parity.test.mjs holds it to
   * the old function. Members are keyed by position, so a name that appears
   * twice (two students of one name) is still two people, and a blank still
   * takes a place, as before; the engine would drop a repeated key.
   */
  function makeGroups(names, by, n, rng) {
    var list = (names || []).slice();
    n = Math.max(1, Math.floor(n) || 1);
    var opts = by === 'count' ? { count: n } : { size: n, sizeRule: 'near' };
    if (rng) opts.rng = rng;
    var members = list.map(function (nm, i) { return { key: String(i), name: nm }; });
    return global.Grouping.formGroups(members, opts).groups.map(function (g) {
      return g.map(function (k) { return list[+k]; });
    });
  }

  function normalizeWidget(w) {
    if (!isObj(w) || TYPES.indexOf(w.type) === -1) return null;
    var r = clampRect(w);
    var out = {
      id: typeof w.id === 'string' && /^[\w-]{1,40}$/.test(w.id) ? w.id : newId('w'),
      type: w.type,
      x: r.x, y: r.y, w: r.w, h: r.h,
      z: Math.round(num(w.z, 1, 10000, 1)),
      data: normalizeData(w.type, w.data)
    };
    /* Only once used, so a board that never used them is byte-for-byte what it was. */
    if (w.min === true) out.min = true;
    if (COLORS.indexOf(w.color) !== -1) out.color = w.color;
    return out;
  }

  function blankScreen(name) {
    return { id: newId('s'), name: name || 'Screen 1', bg: 'dots', bgImage: '', period: '', widgets: [] };
  }

  function normalizeScreen(s, i) {
    if (!isObj(s)) return null;
    var name = str(s.name, MAX_NAME, '').trim() || 'Screen ' + (i + 1);
    var widgets = [];
    var seen = {};
    (Array.isArray(s.widgets) ? s.widgets : []).forEach(function (w) {
      if (widgets.length >= MAX_WIDGETS) return;
      var n = normalizeWidget(w);
      if (!n) return;
      if (seen[n.id]) n.id = newId('w');
      seen[n.id] = true;
      widgets.push(n);
    });
    /* One frame per site tool on a screen: two live copies of one tool would write
       the same saved keys over each other, so a second one is asked to choose again. */
    var framed = {};
    widgets.forEach(function (w) {
      if (w.type !== 'frame' || !w.data.tool) return;
      if (framed[w.data.tool]) w.data.tool = ''; else framed[w.data.tool] = true;
    });
    return {
      id: typeof s.id === 'string' && /^[\w-]{1,40}$/.test(s.id) ? s.id : newId('s'),
      name: name,
      bg: BACKGROUNDS.indexOf(s.bg) !== -1 ? s.bg : 'dots',
      bgImage: typeof s.bgImage === 'string' && MEDIA_ID_RE.test(s.bgImage) ? s.bgImage : '',
      period: typeof s.period === 'string' && PERIOD_ID_RE.test(s.period) ? s.period : '',
      widgets: widgets
    };
  }

  function normalizeState(raw) {
    var screens = [];
    var seen = {};
    if (isObj(raw) && Array.isArray(raw.screens)) {
      raw.screens.forEach(function (s, i) {
        if (screens.length >= MAX_SCREENS) return;
        var n = normalizeScreen(s, i);
        if (!n) return;
        if (seen[n.id]) n.id = newId('s');
        seen[n.id] = true;
        screens.push(n);
      });
    }
    if (!screens.length) screens.push(blankScreen('Screen 1'));
    var current = isObj(raw) && typeof raw.current === 'string' && seen[raw.current] ? raw.current : screens[0].id;
    var out = { current: current, follow: isObj(raw) ? bool(raw.follow, false) : false, screens: screens };
    /* Page-wide comforts, kept only while on (P11). */
    if (isObj(raw) && raw.snap === true) out.snap = true;
    if (isObj(raw) && raw.projector === true) out.projector = true;
    return out;
  }

  /* Where a new widget goes: the first free spot in reading order (top-left
     first, the way a teacher fills a whiteboard), so a new widget never hides
     one that is already there. On a board too full for that, the spot that
     covers the least of the others. Centre-first was tried and packs worse:
     the first widget sits in the middle and splits the board, so one of each
     of the eight types no longer fits. Scanned on a 2% grid; rounded so saved
     numbers stay short. */
  function overlapArea(a, b) {
    var w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    var h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return w > 0 && h > 0 ? w * h : 0;
  }
  function round3(n) { return Math.round(n * 1000) / 1000; }
  function placeNew(type, existing) {
    var size = DEFAULT_SIZE[type] || { w: 0.25, h: 0.25 };
    existing = existing || [];
    var best = null, bestKey = null, STEP = 0.02, GAP = 0.01;
    for (var j = 0; GAP + j * STEP + size.h <= 1 - GAP + 1e-9; j++) {
      for (var i = 0; GAP + i * STEP + size.w <= 1 - GAP + 1e-9; i++) {
        var x = round3(GAP + i * STEP), y = round3(GAP + j * STEP);
        var cand = { x: x - GAP, y: y - GAP, w: size.w + 2 * GAP, h: size.h + 2 * GAP };
        var cover = 0;
        for (var k = 0; k < existing.length; k++) cover += overlapArea(cand, existing[k]);
        var key = [round3(cover * 100), j * 1000 + i];
        if (!bestKey || key[0] < bestKey[0] || (key[0] === bestKey[0] && key[1] < bestKey[1])) {
          bestKey = key; best = { x: x, y: y };
        }
      }
    }
    if (!best) best = { x: (1 - size.w) / 2, y: (1 - size.h) / 2 };
    return clampRect({ x: best.x, y: best.y, w: size.w, h: size.h });
  }

  /* Every media id the state still points at: image widgets and image
     backgrounds, on every screen. The page deletes IndexedDB records that are
     not in this list, so a removed image does not sit on the disk forever. */
  function mediaIds(state) {
    var ids = [];
    ((state && state.screens) || []).forEach(function (s) {
      if (s.bgImage && ids.indexOf(s.bgImage) === -1) ids.push(s.bgImage);
      (s.widgets || []).forEach(function (w) {
        if (w.type === 'image' && w.data && w.data.mediaId && ids.indexOf(w.data.mediaId) === -1) ids.push(w.data.mediaId);
      });
    });
    return ids;
  }

  /* ---- the bell schedule (owned by 010 Command Center) ----------------- */

  function minutesOf(hhmm) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ''));
    if (!m || +m[1] > 23 || +m[2] > 59) return null;
    return +m[1] * 60 + +m[2];
  }

  /* 010 stores { periods: [{ id, label, start: 'HH:MM', end: 'HH:MM', … }] }
     in 'gvb-command-center:settings'. This keeps the rows this page can use
     (a usable id and two real times, end after start), sorted by start. It
     never writes that key: the schedule is 010's. */
  function readPeriods(settings) {
    var out = [], seen = {};
    var list = isObj(settings) && Array.isArray(settings.periods) ? settings.periods : [];
    list.forEach(function (p) {
      if (!isObj(p) || typeof p.id !== 'string' || !PERIOD_ID_RE.test(p.id) || seen[p.id]) return;
      var s = minutesOf(p.start), e = minutesOf(p.end);
      if (s === null || e === null || e <= s) return;
      seen[p.id] = true;
      out.push({ id: p.id, label: str(p.label, MAX_NAME, '').trim() || p.id, start: p.start, end: p.end, s: s, e: e });
    });
    out.sort(function (a, b) { return a.s - b.s; });
    return out;
  }

  /* The period containing `mins` (minutes since midnight, fractions allowed),
     and the next one to start. The same rule as 010's periodAt: start is
     inside a period, end is not. */
  function periodAt(list, mins) {
    var current = null, next = null;
    (list || []).forEach(function (p) {
      if (mins >= p.s && mins < p.e) current = p;
      if (p.s > mins && !next) next = p;
    });
    return { current: current, next: next };
  }

  /* How long until the bell, for the bell countdown widget. `mins` is minutes
     since midnight (fractions allowed). Inside a period it is the time until
     that period ends; between periods, the time until the next one starts;
     after the last, none. Seconds are rounded up, so it never reads 0:00 with
     time left. Reads the same rows as periodAt and writes nothing. */
  function untilBell(list, mins) {
    var at = periodAt(list, mins);
    if (at.current) return { kind: 'ends', label: at.current.label, secs: Math.max(0, Math.ceil((at.current.e - mins) * 60 - 1e-6)) };
    if (at.next) return { kind: 'starts', label: at.next.label, secs: Math.max(0, Math.ceil((at.next.s - mins) * 60 - 1e-6)) };
    return { kind: 'none', label: '', secs: 0 };
  }

  function screenForPeriod(state, periodId) {
    if (!periodId) return null;
    var list = (state && state.screens) || [];
    for (var i = 0; i < list.length; i++) if (list[i].period === periodId) return list[i];
    return null;
  }

  /* ---- starter screens ------------------------------------------------- */

  function tw(type, x, y, w, h, data) {
    var d = defaultData(type);
    Object.keys(data || {}).forEach(function (k) { d[k] = data[k]; });
    return { type: type, x: x, y: y, w: w, h: h, data: d };
  }
  var TEMPLATES = [
    { id: 'donow', name: 'Do Now', widgets: function () { return [
      tw('text', 0.02, 0.03, 0.62, 0.62, { text: 'Do Now:\n', size: 3 }),
      tw('timer', 0.66, 0.03, 0.32, 0.42, { duration: 300, remaining: 300 }),
      tw('clock', 0.66, 0.48, 0.32, 0.2),
      tw('symbols', 0.02, 0.68, 0.2, 0.3, { mode: 'silent' })
    ]; } },
    { id: 'groupwork', name: 'Group work', widgets: function () { return [
      tw('groups', 0.02, 0.03, 0.56, 0.62),
      tw('timer', 0.6, 0.03, 0.38, 0.4, { duration: 900, remaining: 900 }),
      tw('symbols', 0.6, 0.46, 0.18, 0.34, { mode: 'group' }),
      tw('noise', 0.8, 0.46, 0.18, 0.34),
      tw('text', 0.02, 0.68, 0.56, 0.29, { text: 'Roles: reader, recorder, timekeeper, reporter', size: 2 })
    ]; } },
    { id: 'test', name: 'Test day', widgets: function () { return [
      tw('text', 0.02, 0.03, 0.96, 0.28, { text: 'Test in progress. Phones away, eyes on your own paper.', size: 3 }),
      tw('clock', 0.02, 0.34, 0.46, 0.3),
      tw('timer', 0.52, 0.34, 0.46, 0.3, { duration: 2700, remaining: 2700 }),
      tw('symbols', 0.02, 0.67, 0.22, 0.31, { mode: 'silent' }),
      tw('traffic', 0.86, 0.67, 0.12, 0.31, { light: 'red' })
    ]; } },
    { id: 'reading', name: 'Independent reading', widgets: function () { return [
      tw('timer', 0.02, 0.03, 0.46, 0.46, { duration: 1200, remaining: 1200 }),
      tw('symbols', 0.52, 0.03, 0.22, 0.46, { mode: 'whisper' }),
      tw('noise', 0.76, 0.03, 0.22, 0.46, { limit: 50 }),
      tw('text', 0.02, 0.53, 0.96, 0.44, { text: 'When the timer ends, log your pages and one sentence about what happened.', size: 2 })
    ]; } },
    { id: 'exit', name: 'Exit ticket', widgets: function () { return [
      tw('text', 0.02, 0.03, 0.6, 0.6, { text: 'Exit ticket:\n', size: 3 }),
      tw('qr', 0.64, 0.03, 0.34, 0.6),
      tw('timer', 0.02, 0.66, 0.4, 0.32, { duration: 180, remaining: 180 }),
      tw('clock', 0.44, 0.66, 0.3, 0.32)
    ]; } },
    { id: 'break', name: 'Brain break', widgets: function () { return [
      tw('youtube', 0.02, 0.03, 0.62, 0.7),
      tw('timer', 0.66, 0.03, 0.32, 0.4, { duration: 180, remaining: 180 }),
      tw('traffic', 0.66, 0.46, 0.12, 0.5, { light: 'green' }),
      tw('dice', 0.8, 0.46, 0.18, 0.3)
    ]; } }
  ];
  function fromTemplate(id) {
    var t = null;
    TEMPLATES.forEach(function (x) { if (x.id === id) t = x; });
    if (!t) return null;
    var list = t.widgets().map(function (w, i) { w.id = newId('w'); w.z = i + 1; return w; });
    var screen = normalizeScreen({ id: newId('s'), name: t.name, bg: 'dots', widgets: list }, 0);
    return screen;
  }

  /* ---- groups sent from 002 (G12) --------------------------------------- */

  /* 002's handoff payload, { v: 1, name, groups: [{ label, members }] }, is
     untrusted like a file. A link with more groups or bigger groups than a
     group display holds is refused whole rather than cut: a group shown
     without some of its members would be wrong on the board. Returns
     { screen, notes } or { error }. The screen is "<name> (groups)": a group
     display with exactly those groups and a scoreboard with one team per
     group (the first MAX_TEAMS, and a note says so when there are more). */
  var GROUPS_SUFFIX = ' (groups)';
  function fromGroups(payload) {
    if (!isObj(payload) || payload.v !== 1 || !Array.isArray(payload.groups)) {
      return { error: 'That link is not a set of groups Class Screen can open.' };
    }
    if (payload.groups.length > MAX_FIXED) {
      return { error: 'That link has ' + payload.groups.length + ' groups. A Class Screen group display holds at most ' + MAX_FIXED + ', so nothing was added.' };
    }
    var big = payload.groups.filter(function (g) { return isObj(g) && Array.isArray(g.members) && g.members.length > MAX_FIXED_MEMBERS; }).length;
    if (big) {
      return { error: 'That link has a group of more than ' + MAX_FIXED_MEMBERS + ' people. A Class Screen group display holds at most ' + MAX_FIXED_MEMBERS + ' to a group, so nothing was added.' };
    }
    var fixed = normalizeFixed(payload.groups);
    if (!fixed) return { error: 'That link had groups with nobody in them, so there was nothing to add.' };
    var title = str(payload.name, 200, '').trim().slice(0, MAX_NAME - GROUPS_SUFFIX.length - 3).trim() || 'Groups';
    var teams = fixed.slice(0, MAX_TEAMS).map(function (g, i) { return { name: fixedLabel(g, i).slice(0, MAX_TEAM_NAME), score: 0 }; });
    var groupsData = defaultData('groups');
    groupsData.fixed = fixed;
    var screen = normalizeScreen({ id: newId('s'), name: title + GROUPS_SUFFIX, bg: 'dots', widgets: [
      { id: newId('w'), type: 'groups', x: 0.02, y: 0.03, w: 0.6, h: 0.94, z: 1, data: groupsData },
      { id: newId('w'), type: 'score', x: 0.64, y: 0.03, w: 0.34, h: 0.94, z: 2, data: { teams: teams } }
    ] }, 0);
    var notes = [];
    if (fixed.length > MAX_TEAMS) notes.push('Showing ' + MAX_TEAMS + ' of ' + fixed.length + ' groups on the scoreboard.');
    return { screen: screen, notes: notes };
  }

  /* ---- a screen as a file ---------------------------------------------- */

  var EXPORT_KIND = 'gvb-class-screen';
  var DATA_URL_RE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+\/=]+$/;
  var MAX_IMPORT_MEDIA = 20 * 1024 * 1024;     // characters of data URL, all pictures together

  /* `media` is { id: dataUrl } for the pictures the screen points at. The
     screen's period link is dropped: a period id means something only on the
     machine whose bell schedule defined it. */
  function exportScreen(screen, media) {
    var copy = JSON.parse(JSON.stringify(screen));
    copy.period = '';
    var out = {};
    mediaIds({ screens: [copy] }).forEach(function (id) { if (media && typeof media[id] === 'string') out[id] = media[id]; });
    return { kind: EXPORT_KIND, version: 1, exportedAt: new Date().toISOString(), screen: copy, media: out };
  }

  /* Everything in the file is untrusted: the screen goes through
     normalizeScreen like localStorage does, gets fresh ids so it can never
     collide with a screen already here, and every picture must be an image
     data URL. Picture ids are remapped too, and `rename` maps old → new so
     the page can store the blobs under the new ids. */
  function readImport(obj) {
    if (!isObj(obj) || obj.kind !== EXPORT_KIND) return { error: 'That file is not a Class Screen export.' };
    if (obj.version !== 1) return { error: 'That file was made by a newer version of Class Screen.' };
    var screen = normalizeScreen(obj.screen, 0);
    if (!screen) return { error: 'That file has no screen in it.' };
    screen.id = newId('s');
    screen.period = '';
    screen.widgets.forEach(function (w) { w.id = newId('w'); });
    var media = {}, rename = {}, total = 0;
    var src = isObj(obj.media) ? obj.media : {};
    var dropped = 0;
    mediaIds({ screens: [screen] }).forEach(function (id) {
      var url = src[id];
      if (typeof url !== 'string' || !DATA_URL_RE.test(url) || total + url.length > MAX_IMPORT_MEDIA) { dropped++; return; }
      total += url.length;
      var nid = newId('img');
      rename[id] = nid;
      media[nid] = url;
    });
    if (screen.bgImage) {
      if (rename[screen.bgImage]) screen.bgImage = rename[screen.bgImage];
      else { screen.bgImage = ''; if (screen.bg === 'image') screen.bg = 'dots'; }
    }
    screen.widgets.forEach(function (w) {
      if (w.type === 'image' && w.data.mediaId) w.data.mediaId = rename[w.data.mediaId] || '';
    });
    return { screen: screen, media: media, dropped: dropped };
  }

  /* ---- the phone remote's commands -------------------------------------- */

  /* A command arrives from another device, so it is untrusted like a file:
     anything not in this vocabulary is dropped, and every argument is checked
     here before the page acts on it. Each one does what the matching button
     on the board does, to the topmost widget of that type on the screen. */
  var TIMER_ACTIONS = ['toggle', 'reset', 'add'];
  function readCommand(m) {
    if (!isObj(m) || typeof m.cmd !== 'string') return null;
    switch (m.cmd) {
      case 'screen': return typeof m.id === 'string' && /^[\w-]{1,40}$/.test(m.id) ? { cmd: 'screen', id: m.id } : null;
      case 'timer': return TIMER_ACTIONS.indexOf(m.action) !== -1 ? { cmd: 'timer', action: m.action } : null;
      case 'stopwatch': return m.action === 'toggle' || m.action === 'reset' ? { cmd: 'stopwatch', action: m.action } : null;
      case 'pick': return { cmd: 'pick' };
      case 'groups': return { cmd: 'groups' };
      case 'roll': return { cmd: 'roll' };
      case 'light': return LIGHTS.indexOf(m.color) !== -1 ? { cmd: 'light', color: m.color } : null;
      case 'symbol': return SYMBOLS.indexOf(m.mode) !== -1 ? { cmd: 'symbol', mode: m.mode } : null;
      case 'hello': return { cmd: 'hello' };
    }
    return null;
  }

  /* ---- keyboard and clicker shortcuts (Path 22 P7) ------------------------ */

  /* Which shortcut, if any, a keydown is. `e` is the event's key, repeat and
     modifier flags; `where` says what had focus: `typing` (a field that
     swallows keys: an input, a text box, a select, an editable region) and
     `control` (a button, link or summary, which Space already presses). Nothing
     fires while someone types, or with Ctrl, Cmd or Alt held (the browser's own
     shortcuts), or on a held key. A presentation clicker sends Right and Left,
     and PageDown and PageUp. */
  function readKey(e, where) {
    if (!isObj(e) || typeof e.key !== 'string') return null;
    where = isObj(where) ? where : {};
    if (where.typing || e.altKey) return null;
    /* Ctrl+Z (Cmd+Z) is undo; every other Ctrl or Cmd chord stays the browser's. */
    if (e.ctrlKey || e.metaKey) return (e.key === 'z' || e.key === 'Z') && !e.shiftKey && !e.repeat ? { act: 'undo' } : null;
    switch (e.key) {
      case '?': return { act: 'help' };
      case ' ': return e.repeat || where.control || e.shiftKey ? null : { act: 'timer' };
      case 'n': case 'N': return e.repeat ? null : { act: 'pick' };
      case 'ArrowRight': case 'PageDown': return e.shiftKey ? null : { act: 'next' };
      case 'ArrowLeft': case 'PageUp': return e.shiftKey ? null : { act: 'prev' };
    }
    return null;
  }

  var ClassScreenCore = {
    TYPES: TYPES,
    readCommand: readCommand,
    readKey: readKey,
    TEMPLATES: TEMPLATES.map(function (t) { return { id: t.id, name: t.name }; }),
    fromTemplate: fromTemplate,
    readPeriods: readPeriods,
    periodAt: periodAt,
    untilBell: untilBell,
    minutesOf: minutesOf,
    screenForPeriod: screenForPeriod,
    exportScreen: exportScreen,
    readImport: readImport,
    EXPORT_KIND: EXPORT_KIND,
    SYMBOLS: SYMBOLS,
    BACKGROUNDS: BACKGROUNDS,
    PENS: PENS,
    PEN_SIZES: PEN_SIZES,
    MAX_POINTS: MAX_POINTS,
    normalizeStrokes: normalizeStrokes,
    strokePoints: strokePoints,
    makeGroups: makeGroups,
    fromGroups: fromGroups,
    fixedLabel: fixedLabel,
    MAX_FIXED: MAX_FIXED,
    MAX_FIXED_MEMBERS: MAX_FIXED_MEMBERS,
    MAX_FIXED_LABEL: MAX_FIXED_LABEL,
    MAX_NAME: MAX_NAME,
    mediaIds: mediaIds,
    DEFAULT_SIZE: DEFAULT_SIZE,
    TEXT_SIZES: TEXT_SIZES,
    LIGHTS: LIGHTS,
    MIN_W: MIN_W,
    MIN_H: MIN_H,
    MAX_SCREENS: MAX_SCREENS,
    MAX_WIDGETS: MAX_WIDGETS,
    MAX_AGENDA: MAX_AGENDA,
    MAX_AGENDA_ITEM: MAX_AGENDA_ITEM,
    MAX_STEPS: MAX_STEPS,
    MAX_WHEEL: MAX_WHEEL,
    MAX_WHEEL_ITEM: MAX_WHEEL_ITEM,
    WHEEL_LISTS: wheelLists(),
    wheelLists: wheelLists,
    FRAME_TOOLS: FRAME_TOOLS.map(function (t) { return frameTool(t.id); }),
    frameTool: frameTool,
    spinTo: spinTo,
    wheelAt: wheelAt,
    MAX_TEAMS: MAX_TEAMS,
    MAX_TEAM_NAME: MAX_TEAM_NAME,
    MAX_SCORE: MAX_SCORE,
    MAX_GOAL: MAX_GOAL,
    MAX_JAR: MAX_JAR,
    MAX_MARKS: MAX_MARKS,
    MAX_MARK_LABEL: MAX_MARK_LABEL,
    parseMarks: parseMarks,
    MAX_POLL_Q: MAX_POLL_Q,
    MIN_POLL: MIN_POLL,
    MAX_POLL: MAX_POLL,
    MAX_POLL_OPT: MAX_POLL_OPT,
    MAX_POLL_N: MAX_POLL_N,
    POLL_PRESETS: pollPresets(),
    pollPreset: pollPreset,
    pollShares: pollShares,
    MAX_TALLY: MAX_TALLY,
    MAX_UNTIL_LABEL: MAX_UNTIL_LABEL,
    MIN_STATIONS: MIN_STATIONS,
    MAX_STATIONS: MAX_STATIONS,
    MAX_ROTATION_MIN: MAX_ROTATION_MIN,
    MAX_STATION_LABEL: MAX_STATION_LABEL,
    MAX_STATION_GROUPS: MAX_STATION_GROUPS,
    MAX_SCHOOL_SPAN: MAX_SCHOOL_SPAN,
    isIsoDate: isIsoDate,
    daysBetween: daysBetween,
    untilWords: untilWords,
    countSchoolDays: countSchoolDays,
    formatMarks: formatMarks,
    parseSequence: parseSequence,
    formatSequence: formatSequence,
    parseYouTube: parseYouTube,
    embedUrl: embedUrl,
    formatClock: formatClock,
    parseDuration: parseDuration,
    clampRect: clampRect,
    snapRect: snapRect,
    SNAP_STEP: SNAP_STEP,
    COLORS: COLORS,
    defaultData: defaultData,
    normalizeWidget: normalizeWidget,
    normalizeAgenda: normalizeAgenda,
    normalizeState: normalizeState,
    blankScreen: blankScreen,
    placeNew: placeNew,
    newId: newId
  };

  global.ClassScreenCore = ClassScreenCore;
})(typeof window !== 'undefined' ? window : globalThis);
