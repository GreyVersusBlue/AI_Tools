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
   bank's id is tdq:<the set's own id>:<n>, so deleting one never renumbers the rest and no two sets share a bank question), `src` the stem's id, `auto` the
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

  /** The title as typed, made fit to be set in quotation marks: spaces squashed; one pair of quotation marks
      around the WHOLE title taken off (a title that merely ends in a quotation keeps its closing mark:
      He said "Go"); quotation marks inside turned into single ones (a straight one opens after a space or an
      opening bracket and closes otherwise); a straight apostrophe between letters made curly; cut at TITLE_MAX. */
  function cleanTitle(s) {
    var t = squash(s);
    var a = t.charAt(0), z = t.charAt(t.length - 1);
    if (t.length >= 2 && /["\u201C\u201D]/.test(a) && /["\u201C\u201D]/.test(z) && !/["\u201C\u201D]/.test(t.slice(1, -1))) t = t.slice(1, -1).trim();
    t = t.replace(/["\u201C\u201D]/g, function (m, at) {
      if (m === '\u201C') return '\u2018';
      if (m === '\u201D') return '\u2019';
      var before = at === 0 ? ' ' : t.charAt(at - 1);
      return /[\s(\[\u2018\u2014-]/.test(before) ? '\u2018' : '\u2019';
    });
    t = t.replace(/([A-Za-z])'([A-Za-z])/g, '$1\u2019$2');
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
    // "Mr. and Mrs. Smith" is one name: an "and" after an honorific does not split
    var HON = '\u0001';
    var raw = String(s == null ? '' : s).replace(/\b(mr|mrs|ms|dr|mx|miss|messrs|mses)(\.?)\s+and\s+/gi, function (m, h, d) { return h + d + HON; });
    var parts = raw.split(/[,;\n\r&]+|\s+and\s+/i), out = [], seen = {};
    parts.forEach(function (p) {
      var n = squash(p.split(HON).join(' and ')).slice(0, NAME_MAX).trim();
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
    var t = cleanTitle(ctx.title), marked = /[?!][\u2019\u2018'"\u201D)]*$/.test(t);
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
    var order = shuffle(cells, rng), picked = [], inList = {};
    Object.keys(used).forEach(function (k) { inList[k] = true; });
    // A stem whose near twin is in the list (or already picked) is held back until nothing else is left.
    function blocked(st) { var t = S.TWIN_OF[st.id]; return !!t && !!inList[t]; }
    function take(c, lenient) {
      for (var j = 0; j < c.left.length; j++) {
        if (lenient || !blocked(c.left[j])) { var st = c.left.splice(j, 1)[0]; inList[st.id] = true; picked.push({ cell: c, stem: st }); return true; }
      }
      return false;
    }
    while (picked.length < wanted) {
      var progress = false;
      for (var i = 0; i < order.length && picked.length < wanted; i++) if (take(order[i], false)) progress = true;
      if (!progress) {
        for (var m = 0; m < order.length && picked.length < wanted; m++) if (take(order[m], true)) { progress = true; break; }
      }
      if (!progress) break;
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

  /** A set's own id, made once and kept in its record: the bank's ids use it, so no two sets (whatever
      their names, copies or renames) ever share a bank question. */
  function newSid(rng) {
    var r = typeof rng === 'function' ? rng : Math.random, out = 'm';
    while (out.length < 11) out += Math.floor(r() * 36).toString(36);
    return out;
  }
  function blankDoc(name, rng) {
    return {
      sid: newSid(rng), name: clip(squash(name) || 'New question set', NAME_LIMIT), title: '', kind: 'literature', band: '6-8', names: '',
      skills: ['main-idea', 'inference', 'theme'], depths: ['find', 'infer', 'judge'], count: 9,
      showLabels: true, lines: { find: LINES.find, infer: LINES.infer, judge: LINES.judge }, teacher: true,
      nextN: 1, questions: []
    };
  }

  /** The one gate every record passes: unknown fields dropped, values cut and checked. */
  function normalize(raw, fallbackName) {
    var r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    var d = blankDoc(typeof r.name === 'string' && squash(r.name) ? r.name : fallbackName);
    if (typeof r.sid === 'string' && /^[a-z0-9]{6,16}$/.test(r.sid)) d.sid = r.sid;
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

  /** The name a set is offered under in the bank until the teacher types one: the title, else the set's own name
      unless that is the default, else "Text-dependent questions". Never "New question set questions". */
  function defaultSetName(d) {
    var t = cleanTitle(d.title), n = squash(d.name), dflt = /^new question set( \(\d+\))?$/i.test(n);
    var base = t || (dflt ? 'Text-dependent' : n);
    return clip(/questions$/i.test(base) ? base : base + ' questions', 120);
  }

  /** The bank id of a question of set `d`. */
  function bankId(d, q) { return 'tdq:' + d.sid + ':' + q.n; }

  /** What a sent question's answer says: these are open-response questions, and the bank holds only what a
      teacher writes, so no answer is made up. A question with no words is not sent. A question already in `bank`
      (by id) goes with the bank's own answer, unit, tags and points, so only its words can change: what the
      teacher did to it in the bank stays. */
  function bankQuestions(d, bank) {
    var unit = cleanTitle(d.title) || d.name, have = {};
    (Array.isArray(bank) ? bank : []).forEach(function (q) { if (q && q.id) have[q.id] = q; });
    var out = [];
    d.questions.forEach(function (q) {
      if (!squash(q.text)) return;
      var id = bankId(d, q), there = have[id];
      if (there) {
        var keep = { id: id, prompt: q.text, answer: there.answer };
        ['unit', 'standard', 'difficulty', 'points'].forEach(function (k) { if (there[k] !== undefined && there[k] !== '') keep[k] = there[k]; });
        if (Array.isArray(there.tags)) keep.tags = there.tags.slice();
        if (Array.isArray(there.choices) && there.choices.length) keep.choices = there.choices.slice();
        out.push(keep);
        return;
      }
      var sk = S.skillOf(q.skill), dp = S.depthOf(q.depth);
      out.push({ id: id, prompt: q.text, answer: ANSWER, unit: clip(unit, 120), tags: [sk ? sk.label : q.skill, dp ? dp.label : q.depth] });
    });
    return out;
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

  /** True when the stored bank (`raw`, the string under gvb-question-bank) has anything the bank's reader would
      drop, so that saving over it would lose it (030's arrival card, bankHasUnreadable(), the same test). */
  function bankUnreadable(raw, QB) {
    if (raw == null || raw === '') return false;
    try {
      var o = JSON.parse(raw), d = o && o.data;
      if (!d || typeof d !== 'object' || Array.isArray(d)) return true;
      if (d.questions !== undefined && !Array.isArray(d.questions)) return true;
      if (d.sets !== undefined && !Array.isArray(d.sets)) return true;
      if (Array.isArray(d.questions) && (d.questions.length > QB.list().length || d.questions.some(function (q) {
        return !q || typeof q !== 'object' || Array.isArray(q) || (q.prompt !== undefined && typeof q.prompt !== 'string');
      }))) return true;
      if (Array.isArray(d.sets) && d.sets.length > QB.namedSets().length) return true;
      return false;
    } catch (e) { return true; }
  }

  /* ---- undo that keeps later work ---- */

  /** Removes question `i`; returns the op that puts it back: where it was, by the question before it. */
  function removeAt(questions, i) {
    var q = questions.splice(i, 1)[0];
    return { type: 'delete', q: q, prev: i > 0 ? questions[i - 1].n : 0, index: i };
  }
  /** Puts a deleted question back after the one it followed (or first), whatever has changed since. */
  function restoreDelete(questions, op) {
    var at = 0;
    if (op.prev) { for (var i = 0; i < questions.length; i++) if (questions[i].n === op.prev) { at = i + 1; break; } if (!at) at = Math.min(op.index, questions.length); }
    questions.splice(at, 0, op.q);
    return at;
  }
  /** Empties the list; returns the op that brings those questions back in front of anything made since. */
  function clearAll(questions) {
    var old = questions.splice(0, questions.length);
    return { type: 'clear', list: old };
  }
  function restoreClear(questions, op, room) {
    var have = {}; questions.forEach(function (q) { have[q.n] = true; });
    var back = op.list.filter(function (q) { return !have[q.n]; }).slice(0, room === undefined ? 1e9 : Math.max(0, room));
    Array.prototype.unshift.apply(questions, back);
    return back.length;
  }

  global.TdqCore = {
    TITLE_MAX: TITLE_MAX, NAME_MAX: NAME_MAX, NAMES_MAX: NAMES_MAX, TEXT_MAX: TEXT_MAX, QUESTIONS_MAX: QUESTIONS_MAX, NAME_LIMIT: NAME_LIMIT,
    LINES: LINES, ANSWER: ANSWER, NO_TITLE: NO_TITLE, NO_NAME: NO_NAME,
    cleanTitle: cleanTitle, titleText: titleText, parseNames: parseNames, possessive: possessive, fill: fill, usesName: usesName,
    pool: pool, generate: generate, remake: remake, refill: refill, blankDoc: blankDoc, normalize: normalize, isEmpty: isEmpty,
    newSid: newSid, defaultSetName: defaultSetName, bankId: bankId, bankQuestions: bankQuestions, bankPlan: bankPlan, bankUnreadable: bankUnreadable,
    removeAt: removeAt, restoreDelete: restoreDelete, clearAll: clearAll, restoreClear: restoreClear
  };
})(typeof window !== 'undefined' ? window : globalThis);
