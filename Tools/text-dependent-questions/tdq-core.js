/* tdq-core.js — the rules of 161 Text-Dependent Question Builder (WE02, AI-482). Publishes window.TdqCore.
   Pure: no storage, no DOM. Load tdq-stems.js first.

   SLOTS. A stem says {title}, {character} and {character’s}. A title is always set the same way, in
   curly double quotation marks (“The Giver”): on the screen, on the board, on paper and in the
   question bank's plain text. With no title typed the slot reads "the text"; with no character name
   typed it reads "the main character" (and "the main character’s"). A title the teacher typed with
   quotation marks of its own loses them (one pair is put back), a title with quotation marks inside
   gets single ones, and a title is cut at TITLE_MAX characters. A name is one person: the character
   line is split at commas, semicolons, line breaks, "&" and "and", so "Jem and Scout" is two names
   and every stem is about one of them (names are taken in turn); the possessive is always ’s
   ("James’s"). No stem has a slot at its start, and a slot is followed only by a space or by the stem's
   own ? , . or : (the stems test holds that): a title that ends in ? or ! keeps its one mark (…in
   “Who Am I?” Find the lines), any other takes a comma or full stop inside the quotation marks.

   GENERATE. generate() makes `count` questions from the chosen skills and depths for a kind and a
   grade band, never a stem that is already in the list (an edited question still remembers which
   stem it came from, so editing it does not free the stem), spread over every skill x depth chosen
   in turn so a short list still has all of them, and when the pool runs out it says how many it
   could make. It never touches the questions already in the list.

   A QUESTION is { n, text, skill, depth, src, auto, ci }: `n` the number it keeps for good (the
   bank's id uses it, so deleting one never renumbers the rest), `src` the stem's id, `auto` the
   words the stem made, `ci` which name a character stem used (-1 for none). While text equals auto,
   changing the title or the names rewrites it (refill()); once the teacher edits it, it is never
   rewritten. */
(function (global) {
  'use strict';

  var S = global.TdqStems;
  var TITLE_MAX = 120, NAME_MAX = 40, NAMES_MAX = 8, TEXT_MAX = 600, QUESTIONS_MAX = 60, NAME_LIMIT = 80;
  var LINES = { min: 1, max: 10, find: 3, infer: 4, judge: 6 };
  var ANSWER = 'Open response. Look for evidence from the text.';
  var NO_TITLE = 'the text', NO_NAME = 'the main character';
  var APOS = '’';

  function squash(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

  /** The title as typed, made fit to be set in quotation marks: spaces squashed, the quotation marks
      around the whole thing taken off, quotation marks inside turned into single ones, cut at TITLE_MAX. */
  function cleanTitle(s) {
    var t = squash(s);
    var again = true;
    while (again && t.length >= 2) {
      again = false;
      var a = t.charAt(0), z = t.charAt(t.length - 1);
      if ((a === '"' && z === '"') || (a === '“' && z === '”') || (a === '“' && z === '"') || (a === '"' && z === '”')) {
        t = t.slice(1, -1).trim(); again = true;
      }
    }
    t = t.replace(/^["“”]+/, '').replace(/["“”]+$/, '');
    var open = true;
    t = t.replace(/["“”]/g, function (m) {
      if (m === '“') return '‘';
      if (m === '”') return '’';
      open = !open; return open ? '’' : '‘';
    });
    return squash(t).slice(0, TITLE_MAX).trim();
  }
  /** What {title} becomes: the title in quotation marks, or "the text". */
  function titleText(title) {
    var t = cleanTitle(title);
    return t ? '“' + t + '”' : NO_TITLE;
  }

  /** The character names in a typed line: split at commas, semicolons, line breaks, & and the word and;
      each one squashed, cut, no repeats (any case), at most NAMES_MAX. */
  function parseNames(s) {
    var parts = String(s == null ? '' : s).split(/[,;\n\r&]+|\s+and\s+/i), out = [], seen = {};
    parts.forEach(function (p) {
      var n = squash(p).slice(0, NAME_MAX).trim();
      if (!n || seen[n.toLowerCase()] || out.length >= NAMES_MAX) return;
      seen[n.toLowerCase()] = true; out.push(n);
    });
    return out;
  }
  function nameText(name) { return name ? name : NO_NAME; }
  function possessive(name) { return (name ? name : NO_NAME) + APOS + 's'; }

  /** A stem with its slots filled: { title, name } (name '' for "the main character"). */
  function fill(text, ctx) {
    ctx = ctx || {};
    var t = cleanTitle(ctx.title), end = t.charAt(t.length - 1), marked = end === '?' || end === '!';
    var out = String(text)
      .split('{character' + APOS + 's}').join(possessive(ctx.name))
      .split('{character}').join(nameText(ctx.name));
    if (t) {
      var q = '\u201C' + t, close = '\u201D';
      // A title that ends in ? or ! keeps its own mark and the stem's ? , . after it are dropped (…in “Who Am I?” Find);
      // any other title takes a following comma or full stop inside the quotation marks (“Hatchet,”), and a ? or : stays outside.
      out = out.split('{title}?').join(marked ? q + close : q + close + '?')
        .split('{title},').join(marked ? q + close : q + ',' + close)
        .split('{title}.').join(marked ? q + close : q + '.' + close);
    }
    return out.split('{title}').join(titleText(ctx.title));
  }
  function usesName(stemText) { return String(stemText).indexOf('{character') !== -1; }

  function validDepths(list) {
    var out = [];
    S.DEPTHS.forEach(function (d) { if (Array.isArray(list) && list.indexOf(d.key) !== -1) out.push(d.key); });
    return out;
  }
  function validSkills(list, kind) {
    var out = [];
    S.skillsFor(kind).forEach(function (s) { if (Array.isArray(list) && list.indexOf(s.key) !== -1) out.push(s.key); });
    return out;
  }
  function bandOk(stem, band) { return band === 'both' || stem.band === band; }

  /** The stems a choice draws from. */
  function pool(o) {
    var skills = validSkills(o.skills, o.kind), depths = validDepths(o.depths);
    return S.STEMS.filter(function (s) {
      return s.kind === o.kind && skills.indexOf(s.skill) !== -1 && depths.indexOf(s.depth) !== -1 && bandOk(s, o.band);
    });
  }

  function shuffle(a, rng) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /** o: { kind, band ('6-8' | '9-12' | 'both'), skills, depths, title, names (typed line), count, have (the
      list's questions), nextN, rng }. Returns { questions, available (stems not yet used), made, wanted }. */
  function generate(o) {
    var rng = typeof o.rng === 'function' ? o.rng : Math.random;
    var have = Array.isArray(o.have) ? o.have : [];
    var used = {}, nameStart = 0;
    have.forEach(function (q) { if (q.src) used[q.src] = true; if (typeof q.ci === 'number' && q.ci >= 0) nameStart++; });
    var skills = validSkills(o.skills, o.kind), depths = validDepths(o.depths);
    var names = parseNames(o.names);
    var cells = [];
    skills.forEach(function (sk) {
      depths.forEach(function (dp) {
        var list = S.STEMS.filter(function (s) {
          return s.kind === o.kind && s.skill === sk && s.depth === dp && bandOk(s, o.band) && !used[s.id];
        });
        if (list.length) cells.push({ skill: sk, depth: dp, left: shuffle(list, rng) });
      });
    });
    var available = cells.reduce(function (a, c) { return a + c.left.length; }, 0);
    var wanted = Math.max(0, Math.min(QUESTIONS_MAX - have.length, Math.floor(o.count) || 0));
    var order = shuffle(cells, rng), picked = [];
    while (picked.length < wanted && order.some(function (c) { return c.left.length; })) {
      for (var i = 0; i < order.length && picked.length < wanted; i++) {
        if (order[i].left.length) picked.push({ cell: order[i], stem: order[i].left.shift() });
      }
    }
    // the depths climb within a batch: Find it, Infer it, Judge it; the shuffle decides the order inside each
    picked = shuffle(picked, rng);
    picked.sort(function (a, b) { return S.DEPTHS.map(function (d) { return d.key; }).indexOf(a.stem.depth) - S.DEPTHS.map(function (d) { return d.key; }).indexOf(b.stem.depth); });
    var n = o.nextN || 1, k = 0, out = [];
    picked.forEach(function (p) {
      var ci = -1, name = '';
      if (usesName(p.stem.text)) { ci = nameStart + k; k++; name = names.length ? names[ci % names.length] : ''; }
      var text = fill(p.stem.text, { title: o.title, name: name });
      out.push({ n: n++, text: text, skill: p.stem.skill, depth: p.stem.depth, src: p.stem.id, auto: text, ci: ci });
    });
    return { questions: out, available: available - out.length, made: out.length, wanted: wanted };
  }

  /** The question's words as the stem makes them now (for a question the teacher has not edited). */
  function remake(q, title, namesLine) {
    var stem = q.src ? S.byId(q.src) : null;
    if (!stem) return q.text;
    var names = parseNames(namesLine);
    return fill(stem.text, { title: title, name: q.ci >= 0 && names.length ? names[q.ci % names.length] : '' });
  }
  /** Rewrites every question the teacher has not edited; returns how many changed. */
  function refill(questions, title, namesLine) {
    var changed = 0;
    questions.forEach(function (q) {
      if (!q.src || q.text !== q.auto) return;
      var t = remake(q, title, namesLine);
      if (t !== q.text) { q.text = t; q.auto = t; changed++; }
    });
    return changed;
  }

  function clip(s, n) { return String(s == null ? '' : s).slice(0, n); }
  function pickKey(v, list, dflt) { for (var i = 0; i < list.length; i++) if (list[i].key === v) return v; return dflt; }

  function blankDoc(name) {
    return {
      name: clip(squash(name) || 'New question set', NAME_LIMIT), title: '', kind: 'literature', band: '6-8', names: '',
      skills: ['main-idea', 'inference', 'theme'], depths: ['find', 'infer', 'judge'], count: 9,
      showLabels: true, lines: { find: LINES.find, infer: LINES.infer, judge: LINES.judge }, teacher: true,
      nextN: 1, questions: []
    };
  }

  /** The one gate every record passes: unknown fields dropped, values cut and checked. */
  function normalize(raw, fallbackName) {
    var r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    var d = blankDoc(typeof r.name === 'string' && squash(r.name) ? r.name : fallbackName);
    d.title = clip(squash(r.title), TITLE_MAX);
    d.kind = pickKey(r.kind, S.KINDS, 'literature');
    d.band = r.band === 'both' ? 'both' : pickKey(r.band, S.BANDS, '6-8');
    d.names = clip(String(r.names == null ? '' : r.names).replace(/\r/g, ''), 300);
    var allSkills = S.SKILLS.map(function (s) { return s.key; });
    d.skills = Array.isArray(r.skills) ? allSkills.filter(function (k) { return r.skills.indexOf(k) !== -1; }) : d.skills;
    d.depths = Array.isArray(r.depths) ? validDepths(r.depths) : d.depths;
    var c = Math.floor(Number(r.count));
    d.count = isFinite(c) ? Math.max(1, Math.min(30, c)) : d.count;
    d.showLabels = r.showLabels !== false;
    d.teacher = r.teacher !== false;
    var L = r.lines && typeof r.lines === 'object' ? r.lines : {};
    S.DEPTHS.forEach(function (dp) {
      var v = Math.floor(Number(L[dp.key]));
      d.lines[dp.key] = isFinite(v) ? Math.max(LINES.min, Math.min(LINES.max, v)) : LINES[dp.key];
    });
    var qs = [], seenN = {}, top = 0;
    (Array.isArray(r.questions) ? r.questions : []).forEach(function (q) {
      if (!q || typeof q !== 'object' || qs.length >= QUESTIONS_MAX) return;
      var text = clip(String(q.text == null ? '' : q.text).replace(/\s+$/, '').replace(/^\s+/, ''), TEXT_MAX);
      if (!text) return;
      var skill = pickKey(q.skill, S.SKILLS, '');
      var depth = pickKey(q.depth, S.DEPTHS, '');
      if (!skill || !depth) return;
      var n = Math.floor(Number(q.n));
      if (!isFinite(n) || n < 1 || seenN[n]) n = 0;
      var src = typeof q.src === 'string' && S.byId(q.src) ? q.src : '';
      qs.push({ n: n, text: text, skill: skill, depth: depth, src: src,
        auto: typeof q.auto === 'string' ? clip(q.auto, TEXT_MAX) : '', ci: Math.floor(Number(q.ci)) >= 0 ? Math.floor(Number(q.ci)) : -1 });
      if (n) { seenN[n] = true; if (n > top) top = n; }
    });
    var next = Math.floor(Number(r.nextN));
    top = Math.max(top, isFinite(next) ? next - 1 : 0);
    qs.forEach(function (q) { if (!q.n) q.n = ++top; });
    d.questions = qs;
    d.nextN = top + 1;
    return d;
  }

  /** True when there is nothing in the record a teacher typed or made. */
  function isEmpty(d) { return !d.questions.length && !squash(d.title) && !squash(d.names); }

  /* ---- the question bank (part B) ---- */

  /** What a sent question's answer says: these are open-response questions, and the bank holds only
      what a teacher writes, so no answer is made up. */
  function bankQuestions(d) {
    var unit = cleanTitle(d.title) || d.name;
    return d.questions.map(function (q) {
      var sk = S.skillOf(q.skill), dp = S.depthOf(q.depth);
      return { id: 'tdq:' + d.name + ':' + q.n, prompt: q.text, answer: ANSWER, unit: clip(unit, 120), tags: [sk ? sk.label : q.skill, dp ? dp.label : q.depth] };
    }).filter(function (q) { return squash(q.prompt); });
  }

  /** What sending would do to a bank (a list of its questions), one by one by the bank's own merge():
      [{ question, what }], what being 'new', 'changed' (this id is there with other words), 'same' (as it is)
      or 'there' (the same words are there under another id). Stores nothing. */
  function bankPlan(QB, bank, questions) {
    var list = bank.slice();
    return questions.map(function (q) {
      var step = QB.merge(list, [q]);
      list = step.questions;
      return { question: q, what: step.added ? 'new' : step.updated ? 'changed' : step.same ? 'same' : 'there' };
    });
  }

  global.TdqCore = {
    TITLE_MAX: TITLE_MAX, NAME_MAX: NAME_MAX, NAMES_MAX: NAMES_MAX, TEXT_MAX: TEXT_MAX, QUESTIONS_MAX: QUESTIONS_MAX, NAME_LIMIT: NAME_LIMIT,
    LINES: LINES, ANSWER: ANSWER, NO_TITLE: NO_TITLE, NO_NAME: NO_NAME,
    cleanTitle: cleanTitle, titleText: titleText, parseNames: parseNames, possessive: possessive, fill: fill, usesName: usesName,
    pool: pool, generate: generate, remake: remake, refill: refill, blankDoc: blankDoc, normalize: normalize, isEmpty: isEmpty,
    bankQuestions: bankQuestions, bankPlan: bankPlan
  };
})(typeof window !== 'undefined' ? window : globalThis);
