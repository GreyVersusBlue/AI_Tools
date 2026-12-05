/* sfpt-judging.js — the science fair's judging rubric and score tally (073, S28 part 2).
   Publishes window.FairJudging (globalThis in Node: `import '../sfpt-judging.js'`, then
   globalThis.FairJudging).

     FairJudging.create(names)            -> a new `judging` field: the six default criteria and one
                                             project per name (a roster's, or typed project names)
     FairJudging.defaultCriteria()        -> six criteria, max 4 each (24 in all), four level descriptors
     FairJudging.clean(j)                 -> a judging field made safe to keep, or null
     FairJudging.check(criterion, value)  -> { ok, value, reason }: is this a score that criterion takes
     FairJudging.setScore(j, i, cid, v)   -> the same check, and the score written (or cleared by '')
     FairJudging.tally(j)                 -> { rows, means, max, ranked }: totals, ranks, per-criterion means
     FairJudging.maxTotal(j), LEVEL_NAMES

   Pure: no DOM, no storage. The page keeps the result as an optional `judging` field on the
   tracker, written only once the teacher opens judging, so a tracker that never had it re-saves
   byte for byte as before. The field is never in the share link (the link carries milestones
   only) and the year-end rollover keeps the criteria and drops the projects and their scores.

   RANKS are standard competition ranks: tied totals share a rank and the next rank skips
   (20, 20, 18 -> 1, 1, 3). A project with no score yet has no rank and is not in a mean. */
(function (root) {
  'use strict';

  var LEVEL_NAMES = ['Beginning', 'Developing', 'Proficient', 'Excellent'];
  var MAX_LIMIT = 20;          // a criterion's max is a whole number from 1 to this
  var MAX_CRITERIA = 12;
  var MAX_PROJECTS = 200;

  /* The rubric's words. Written for a middle-school fair (grades 6 to 8); a teacher can edit
     every one on the page, and an edited criterion keeps its id. Level 1 is "Beginning",
     level 4 "Excellent". */
  var DEFAULTS = [
    { id: 'question', name: 'Question and hypothesis', levels: [
      'The question is unclear or cannot be answered by an experiment. There is no hypothesis.',
      'The question can be tested, but the hypothesis is a guess with no reason given.',
      'The question is testable. The hypothesis predicts what will happen and gives a reason.',
      'The question is focused and testable. The hypothesis is an "if ... then ... because" statement that names the variables and uses background research.'
    ] },
    { id: 'method', name: 'Method and fair test', levels: [
      'The steps are missing or too unclear to follow. Variables are not identified.',
      'The steps are listed, but some are unclear. Only some variables are identified or controlled.',
      'The steps are clear enough to repeat. The independent and dependent variables are named, and most other variables are kept the same.',
      'Another student could repeat the steps exactly. One variable is changed at a time, the others are controlled, and there are repeated trials.'
    ] },
    { id: 'data', name: 'Data and analysis', levels: [
      'Little or no data is shown, or it does not match the question.',
      'Data is recorded, but the table or graph is missing, or is missing labels or units.',
      'Data is in a labeled table with units and shown in a graph that fits it. The student describes the pattern.',
      'Data from repeated trials is organized, labeled with units and graphed clearly (with averages where they fit). The student explains the pattern and anything unexpected.'
    ] },
    { id: 'conclusion', name: 'Conclusion', levels: [
      'There is no conclusion, or it does not connect to the data.',
      'The conclusion restates the results but does not say whether the hypothesis was supported.',
      'The conclusion says whether the hypothesis was supported and uses the data as evidence.',
      'The conclusion uses specific data as evidence, explains why the results happened, names sources of error, and suggests a next experiment.'
    ] },
    { id: 'board', name: 'Display board', levels: [
      'The board is missing major parts or is hard to read.',
      'Most parts are on the board, but it is crowded or hard to follow.',
      'All parts are on the board in a logical order, with a title, clear headings and readable text.',
      'The board is neat and easy to follow from across the room, with a clear title, labeled graphs and pictures that help explain the project.'
    ] },
    { id: 'presentation', name: 'Presentation', levels: [
      'The student cannot explain the project or answer questions about it.',
      'The student explains parts of the project but mostly reads from the board.',
      'The student explains the question, method and results clearly and answers most questions.',
      'The student explains the whole project with confidence in their own words, answers questions with evidence, and says what they learned.'
    ] }
  ];

  function text(v, cap) { return String(v == null ? '' : v).slice(0, cap || 2000); }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function intMax(v) {
    var n = Number(v);
    return Number.isInteger(n) && n >= 1 && n <= MAX_LIMIT ? n : null;
  }

  function defaultCriteria() {
    return DEFAULTS.map(function (c) { return { id: c.id, name: c.name, max: 4, levels: c.levels.slice() }; });
  }

  function create(names) {
    var seen = {};
    var projects = (Array.isArray(names) ? names : []).map(function (n) { return text(n, 200).trim(); })
      .filter(function (n) { if (!n || seen[n]) return false; seen[n] = true; return true; })
      .slice(0, MAX_PROJECTS)
      .map(function (n) { return { name: n, scores: {} }; });
    return { criteria: defaultCriteria(), projects: projects };
  }

  function maxTotal(j) {
    return (j && Array.isArray(j.criteria) ? j.criteria : []).reduce(function (s, c) { return s + (intMax(c.max) || 0); }, 0);
  }

  /** Is `value` a score `criterion` takes? A whole number from 0 to its max. '' or null means
      "no score" and is ok (it clears). Anything else is refused with the reason. */
  function check(criterion, value) {
    var max = criterion ? intMax(criterion.max) : null;
    if (max === null) return { ok: false, reason: 'That criterion has no maximum.' };
    if (value === '' || value === null || value === undefined) return { ok: true, value: null };
    var s = typeof value === 'string' ? value.trim() : value;
    var n = Number(s);
    if (s === '' || !Number.isFinite(n)) return { ok: false, reason: 'A score is a number.' };
    if (!Number.isInteger(n)) return { ok: false, reason: 'A score is a whole number.' };
    if (n < 0) return { ok: false, reason: 'A score cannot be below 0.' };
    if (n > max) return { ok: false, reason: 'The most this criterion gives is ' + max + '.' };
    return { ok: true, value: n };
  }

  function criterionOf(j, cid) {
    var cs = j && Array.isArray(j.criteria) ? j.criteria : [];
    for (var i = 0; i < cs.length; i++) if (cs[i].id === cid) return cs[i];
    return null;
  }

  function setScore(j, index, cid, value) {
    var p = j && Array.isArray(j.projects) ? j.projects[index] : null;
    if (!p) return { ok: false, reason: 'No such project.' };
    var r = check(criterionOf(j, cid), value);
    if (!r.ok) return r;
    if (!isObj(p.scores)) p.scores = {};
    if (r.value === null) delete p.scores[cid]; else p.scores[cid] = r.value;
    return r;
  }

  /** Totals, ranks and means. rows are in the projects' own order; `ranked` is the same rows
      best first (ties in their own order), unscored projects last. */
  function tally(j) {
    var criteria = j && Array.isArray(j.criteria) ? j.criteria : [];
    var projects = j && Array.isArray(j.projects) ? j.projects : [];
    var rows = projects.map(function (p, i) {
      var scores = isObj(p.scores) ? p.scores : {};
      var total = 0, count = 0;
      criteria.forEach(function (c) {
        var v = scores[c.id];
        if (check(c, v).ok && v !== null && v !== undefined && v !== '') { total += Number(v); count++; }
      });
      return { index: i, name: p.name, total: total, scored: count, complete: count === criteria.length && count > 0, rank: null };
    });
    var scored = rows.filter(function (r) { return r.scored > 0; });
    scored.forEach(function (r) {
      r.rank = 1 + scored.filter(function (o) { return o.total > r.total; }).length;
    });
    var ranked = scored.slice().sort(function (a, b) { return a.rank - b.rank || a.index - b.index; })
      .concat(rows.filter(function (r) { return !r.scored; }));
    var means = {};
    criteria.forEach(function (c) {
      var vals = projects.map(function (p) { return isObj(p.scores) ? p.scores[c.id] : undefined; })
        .filter(function (v) { return v !== null && v !== undefined && v !== '' && check(c, v).ok; });
      means[c.id] = vals.length ? vals.reduce(function (s, v) { return s + Number(v); }, 0) / vals.length : null;
    });
    return { rows: rows, ranked: ranked, means: means, max: maxTotal(j) };
  }

  /** What may be kept: known fields only, criteria with a name, a whole-number max and four
      descriptors; projects with a name and only scores a criterion takes. null when `j` is not
      a judging field at all. */
  function clean(j) {
    if (!isObj(j) || !Array.isArray(j.criteria)) return null;
    var ids = {};
    var criteria = j.criteria.filter(isObj).slice(0, MAX_CRITERIA).map(function (c, i) {
      var id = text(c.id, 60).replace(/[^A-Za-z0-9_-]/g, '') || ('c' + i);
      while (ids[id]) id += 'x';
      ids[id] = true;
      var levels = Array.isArray(c.levels) ? c.levels.slice(0, 4).map(function (l) { return text(l); }) : [];
      while (levels.length < 4) levels.push('');
      return { id: id, name: text(c.name, 200), max: intMax(c.max) || 4, levels: levels };
    });
    var projects = (Array.isArray(j.projects) ? j.projects : []).filter(isObj).slice(0, MAX_PROJECTS).map(function (p) {
      var scores = {};
      if (isObj(p.scores)) criteria.forEach(function (c) {
        var r = check(c, p.scores[c.id]);
        if (r.ok && r.value !== null) scores[c.id] = r.value;
      });
      return { name: text(p.name, 200), scores: scores };
    });
    return { criteria: criteria, projects: projects };
  }

  root.FairJudging = {
    LEVEL_NAMES: LEVEL_NAMES, MAX_LIMIT: MAX_LIMIT,
    create: create, defaultCriteria: defaultCriteria, clean: clean, check: check,
    setScore: setScore, tally: tally, maxTotal: maxTotal
  };
})(typeof window !== 'undefined' ? window : globalThis);
