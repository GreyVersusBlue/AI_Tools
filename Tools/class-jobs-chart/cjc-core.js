/* cjc-core.js — 097 Class Jobs Chart's rules, pure (G27, AI-120).
   Publishes window.CjcCore (and module.exports for the Node suite). No DOM, no
   storage, no clock, no Math.random: every draw goes through _shared/grouping.js
   with the rng the caller hands in, and "today" is always an argument.

   THE DOCUMENT (key cjc_v1, through Store):
     { v: 1, current: <class name>, classes: { [name]: CLASS } }
   CLASS:
     { rosterName,                       the np_rosters name it was loaded from ('' when typed)
       students: [{ id, name, rid, gone }],   id is this tool's own and never changes;
                                          rid is the roster sidecar's id (crh_students_v1),
                                          which is how a rename in 006 is followed;
                                          gone: left the roster, kept while a week names them
       cadence: 'day'                     present ONLY for a class that rotates daily; absent means
                                          weekly, which is how every older document reads (cadenceOf)
       jobs: [{ id, title, slots (1-4), note, desc }],   desc: the plain steps printed on the job card
       weeks: [{ monday: 'YYYY-MM-DD', assign: { [jobId]: [studentId] },
                 idle: [studentId], absent: [studentId] }],   newest first, at most 12
       memory: <Grouping history> }       every week EXCEPT the newest: the newest is
                                          folded in when the next one is drawn, so a swap
                                          on the current chart never leaves the memory stale.
   A "week" record is one draw. In a weekly class its `monday` is that week's Monday; in a daily class (cadence
   'day') the same field holds the school day that was drawn, which is why the field keeps its name: the
   rollover rule and the saved documents read `weeks` and `monday`.
   Memory keys are 'i:<student id>' (history.identify with this tool's ids), so a
   name change keeps a student's jobs. */
(function (root) {
  'use strict';

  var MAX_WEEKS = 12;
  var MAX_SLOTS = 4;
  var MAX_JOBS = 40;
  var MAX_TITLE = 60;
  var MAX_NOTE = 120;
  var MAX_DESC = 300;
  var MAX_STUDENTS = 400;
  var DEFAULT_JOBS = ['Line leader', 'Door holder', 'Paper passer', 'Board eraser', 'Supply manager', 'Tech helper'];
  var DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
  var BAD = Object.create(null);
  BAD['__proto__'] = BAD.constructor = BAD.prototype = true;

  function G() { return root.Grouping; }
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function str(v, max) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''; }
  function goodId(v) { return typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v) && !BAD[v]; }

  /* ---- dates (pure arithmetic on 'YYYY-MM-DD', no time zone) ---- */
  function parseDay(iso) {
    var m = DAY_RE.exec(typeof iso === 'string' ? iso : '');
    if (!m) return null;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    var d = new Date(t);
    return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : null;
  }
  function fmtDay(t) { return new Date(t).toISOString().slice(0, 10); }
  /** The Monday of the week holding `iso` (a Sunday belongs to the week it ends). */
  function weekOf(iso) {
    var t = parseDay(iso);
    if (t === null) return null;
    var dow = new Date(t).getUTCDay();           // 0 Sunday .. 6 Saturday
    var back = dow === 0 ? 6 : dow - 1;
    return fmtDay(t - back * 86400000);
  }
  function addDays(iso, n) { var t = parseDay(iso); return t === null ? null : fmtDay(t + n * 86400000); }
  /** The Monday the next "New week" is for: this week's, or the one after the newest drawn week. */
  function nextMonday(cls, todayIso) {
    var mon = weekOf(todayIso);
    var newest = cls && cls.weeks && cls.weeks[0] ? cls.weeks[0].monday : null;
    if (newest && mon && newest >= mon) return addDays(weekOf(newest) || newest, 7);   // a daily class's date folds to its Monday
    return mon;
  }
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function longDate(iso) {
    var m = DAY_RE.exec(iso || '');
    return m ? MONTHS[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1] : '';
  }

  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function weekdayName(iso) { var t = parseDay(iso); return t === null ? '' : DAYS[new Date(t).getUTCDay()]; }
  /** 'week' (the default, and what every older document is) or 'day'. */
  function cadenceOf(cls) { return cls && cls.cadence === 'day' ? 'day' : 'week'; }
  function isWeekday(iso) { var t = parseDay(iso); if (t === null) return false; var d = new Date(t).getUTCDay(); return d !== 0 && d !== 6; }
  /** Is `iso` a day a daily draw may be for: a school day on the calendar when there is one, else a weekday. */
  function drawDay(iso, cal) {
    if (parseDay(iso) === null) return false;
    var SD = root.SchoolDay;
    if (cal && SD && typeof SD.isSchoolDay === 'function') {
      var inYear = typeof cal.meta === 'object' && cal.meta && iso >= cal.meta.start && iso <= cal.meta.end;
      if (inYear) return !!SD.isSchoolDay(cal, iso);
    }
    return isWeekday(iso);
  }
  /** The first draw day strictly after `iso`: SchoolDay.nextSchoolDay when the calendar has one, else the next weekday. */
  function nextDrawDay(iso, cal) {
    var SD = root.SchoolDay;
    if (cal && SD && typeof SD.nextSchoolDay === 'function') {
      var n = SD.nextSchoolDay(cal, iso);
      if (n) return n;
    }
    var d = addDays(iso, 1);
    while (d && !isWeekday(d)) d = addDays(d, 1);
    return d;
  }
  /** The date the next "New day" is for: today when it is a draw day nothing has used, else the day after the newest draw. */
  function nextDay(cls, todayIso, cal) {
    var newest = cls && cls.weeks && cls.weeks[0] ? cls.weeks[0].monday : null;
    if (parseDay(todayIso) === null) return null;
    if (!newest || newest < todayIso) {
      if (drawDay(todayIso, cal)) return todayIso;
      return nextDrawDay(todayIso, cal);
    }
    return nextDrawDay(newest, cal);
  }
  /** The date the next draw is for, by the class's cadence (week: nextMonday; day: nextDay). */
  function nextDate(cls, todayIso, cal) { return cadenceOf(cls) === 'day' ? nextDay(cls, todayIso, cal) : nextMonday(cls, todayIso); }

  /* ---- shape ---- */
  function blankDoc() { return { v: 1, current: '', classes: {} }; }
  function blankClass(rosterName) {
    return { rosterName: str(rosterName, 80), students: [], jobs: [], weeks: [], memory: G() ? G().history.empty() : null };
  }

  function cleanJob(j, used) {
    if (!isObj(j)) return null;
    var title = str(j.title, MAX_TITLE);
    if (!title) return null;
    var id = goodId(j.id) && !used[j.id] ? j.id : null;
    if (!id) return null;
    used[id] = true;
    var slots = Math.floor(Number(j.slots));
    var job = { id: id, title: title, slots: slots >= 1 ? Math.min(slots, MAX_SLOTS) : 1, note: str(j.note, MAX_NOTE) };
    var desc = str(j.desc, MAX_DESC);
    if (desc) job.desc = desc;          // only a job with steps carries the field, so older documents are unchanged
    return job;
  }

  /** Two jobs never share a title: the engine compares roles by name. */
  function uniqueTitles(jobs) {
    var seen = {};
    jobs.forEach(function (j) {
      var base = j.title, t = base, n = 2;
      while (seen['#' + t.toLowerCase()]) t = base + ' (' + (n++) + ')';
      seen['#' + t.toLowerCase()] = true;
      j.title = t;
    });
    return jobs;
  }

  function normalizeClass(c) {
    var out = blankClass(isObj(c) ? c.rosterName : '');
    if (!isObj(c)) return out;
    var sid = {};
    (Array.isArray(c.students) ? c.students : []).slice(0, MAX_STUDENTS * 2).forEach(function (s) {
      if (!isObj(s) || !goodId(s.id) || sid[s.id]) return;
      var nm = str(s.name, 120);
      if (!nm) return;
      sid[s.id] = true;
      var rec = { id: s.id, name: nm, rid: typeof s.rid === 'string' && s.rid.length <= 64 ? s.rid : null };
      if (s.gone === true) rec.gone = true;
      out.students.push(rec);
    });
    if (c.cadence === 'day') out.cadence = 'day';
    var used = {};
    out.jobs = uniqueTitles((Array.isArray(c.jobs) ? c.jobs : []).map(function (j) { return cleanJob(j, used); }).filter(Boolean).slice(0, MAX_JOBS));
    var jid = {};
    out.jobs.forEach(function (j) { jid[j.id] = true; });
    var mondays = {};
    out.weeks = (Array.isArray(c.weeks) ? c.weeks : []).map(function (w) {
      if (!isObj(w) || parseDay(w.monday) === null || mondays[w.monday]) return null;
      mondays[w.monday] = true;
      var assign = {};
      if (isObj(w.assign)) {
        Object.keys(w.assign).forEach(function (k) {
          if (!jid[k] || !Array.isArray(w.assign[k])) return;
          assign[k] = w.assign[k].filter(function (x) { return sid[x]; });
        });
      }
      function ids(list) { return (Array.isArray(list) ? list : []).filter(function (x) { return sid[x]; }); }
      return { monday: w.monday, assign: assign, idle: ids(w.idle), absent: ids(w.absent) };
    }).filter(Boolean).sort(function (a, b) { return a.monday < b.monday ? 1 : -1; }).slice(0, MAX_WEEKS);
    out.memory = G() ? G().history.normalize(c.memory) : null;
    return out;
  }

  function normalize(d) {
    var out = blankDoc();
    if (!isObj(d)) return out;
    if (isObj(d.classes)) {
      Object.keys(d.classes).slice(0, 80).forEach(function (n) {
        var name = str(n, 80);
        if (!name || BAD[name] || own(out.classes, name)) return;
        out.classes[name] = normalizeClass(d.classes[n]);
      });
    }
    out.current = typeof d.current === 'string' && own(out.classes, d.current) ? d.current : (Object.keys(out.classes)[0] || '');
    return out;
  }

  /* ---- students ---- */

  /** Brings the class's students in line with a roster: `incoming` is
      [{ name, id }] (id the sidecar's, or null). A student is the same student
      by sidecar id first, then by exact name; anyone else is new, with an id
      from `mint()`. Someone no longer on the roster is kept, marked gone, only
      while a stored week names them. Returns a new class. */
  function syncStudents(cls, incoming, mint) {
    var out = Object.assign({}, cls);
    var old = cls.students || [];
    var claimed = {};
    var list = (Array.isArray(incoming) ? incoming : []).filter(function (s) { return isObj(s) && str(s.name, 120); }).slice(0, MAX_STUDENTS);
    var res = new Array(list.length);
    list.forEach(function (s, i) {
      if (!s.id) return;
      for (var x = 0; x < old.length; x++) {
        if (!claimed[old[x].id] && old[x].rid && old[x].rid === s.id) { claimed[old[x].id] = true; res[i] = { id: old[x].id, name: str(s.name, 120), rid: s.id }; return; }
      }
    });
    list.forEach(function (s, i) {
      if (res[i]) return;
      var nm = str(s.name, 120);
      for (var x = 0; x < old.length; x++) {
        if (!claimed[old[x].id] && old[x].name === nm) {
          claimed[old[x].id] = true; res[i] = { id: old[x].id, name: nm, rid: s.id || old[x].rid || null }; return;
        }
      }
    });
    var taken = {};
    old.forEach(function (s) { taken[s.id] = true; });
    list.forEach(function (s, i) {
      if (res[i]) return;
      var id = mint();
      while (!goodId(id) || taken[id]) id = mint();
      taken[id] = true;
      res[i] = { id: id, name: str(s.name, 120), rid: s.id || null };
    });
    var named = namedInWeeks(cls);
    old.forEach(function (s) {
      if (claimed[s.id] || !named[s.id]) return;
      res.push({ id: s.id, name: s.name, rid: s.rid || null, gone: true });
    });
    out.students = res;
    return out;
  }

  function namedInWeeks(cls) {
    var n = {};
    (cls.weeks || []).forEach(function (w) {
      Object.keys(w.assign || {}).forEach(function (j) { w.assign[j].forEach(function (id) { n[id] = true; }); });
      (w.idle || []).concat(w.absent || []).forEach(function (id) { n[id] = true; });
    });
    return n;
  }

  function present(cls) { return (cls.students || []).filter(function (s) { return !s.gone; }); }
  function nameOf(cls, id) {
    var s = (cls.students || []).filter(function (x) { return x.id === id; })[0];
    return s ? s.name : '';
  }

  /* ---- jobs ---- */

  /** One role string per slot: a job with slots 2 is its title twice. */
  function expandRoles(jobs) {
    var roles = [];
    (Array.isArray(jobs) ? jobs : []).forEach(function (j) {
      for (var i = 0; i < j.slots; i++) roles.push(j.title);
    });
    return roles;
  }
  /** The usual six jobs, one slot each. `packJobs` (optional, CjcPacks' General jobs) lends each its steps by title. */
  function defaultJobs(mint, packJobs) {
    var used = {}, steps = {};
    (Array.isArray(packJobs) ? packJobs : []).forEach(function (p) { if (p && typeof p.title === 'string') steps[p.title.toLowerCase()] = str(p.desc, MAX_DESC); });
    return DEFAULT_JOBS.map(function (t) {
      var id = mint();
      while (!goodId(id) || used[id]) id = mint();
      used[id] = true;
      var job = { id: id, title: t, slots: 1, note: '' };
      if (steps[t.toLowerCase()]) job.desc = steps[t.toLowerCase()];
      return job;
    });
  }

  /** The class with the jobs of a pack added: [{ title, slots, note, desc }] from CjcPacks. A job whose title the
      class already lists (any capitals) is skipped, and adding stops at MAX_JOBS. Returns { cls, added: [titles],
      skipped: [titles], full: bool } and never changes `cls`; `mint()` makes each new job's id. */
  function addPack(cls, packJobs, mint) {
    var have = {};
    (cls.jobs || []).forEach(function (j) { have[j.title.toLowerCase()] = true; });
    var jobs = (cls.jobs || []).slice(), added = [], skipped = [], used = {}, full = false;
    jobs.forEach(function (j) { used[j.id] = true; });
    (Array.isArray(packJobs) ? packJobs : []).forEach(function (p) {
      var title = str(p && p.title, MAX_TITLE);
      if (!title) return;
      if (have[title.toLowerCase()]) { skipped.push(title); return; }
      if (jobs.length >= MAX_JOBS) { full = true; return; }
      var id = mint();
      while (!goodId(id) || used[id]) id = mint();
      var job = cleanJob({ id: id, title: title, slots: p.slots, note: p.note, desc: p.desc }, used);
      if (!job) return;
      have[title.toLowerCase()] = true;
      jobs.push(job); added.push(title);
    });
    return { cls: Object.assign({}, cls, { jobs: jobs }), added: added, skipped: skipped, full: full };
  }

  /* ---- the draw ---- */

  /** Who sits out, `count` of `ids`: the student whose last week off (idle or
      absent) is longest ago sits first, never off before that; then the one with
      fewer weeks off in the stored weeks; ties by `rng`. So with 6 students and
      4 jobs, the six take their two weeks off in turn, once each per three weeks. */
  function idleFirst(ids, weeks, count, rng) {
    if (!(count > 0)) return [];
    var info = {};
    ids.forEach(function (id) { info[id] = { last: Infinity, n: 0, tie: rng() }; });
    (weeks || []).forEach(function (w, i) {
      (w.idle || []).concat(w.absent || []).forEach(function (id) {
        if (!info[id]) return;
        if (info[id].last === Infinity) info[id].last = i;
        info[id].n++;
      });
    });
    return ids.slice().sort(function (a, b) {
      var A = info[a], B = info[b];
      if (A.last !== B.last) return A.last === Infinity ? -1 : B.last === Infinity ? 1 : B.last - A.last;
      if (A.n !== B.n) return A.n - B.n;
      return A.tie - B.tie;
    }).slice(0, count);
  }

  /** The memory with `week` folded in. */
  function recordWeek(memory, cls, week) {
    var H = G().history;
    var roles = [], jobs = {};
    (cls.jobs || []).forEach(function (j) { jobs[j.id] = j.title; });
    Object.keys(week.assign || {}).forEach(function (jid) {
      if (!jobs[jid]) return;
      week.assign[jid].forEach(function (sid) { roles.push({ key: 'i:' + sid, role: jobs[jid] }); });
    });
    var members = [];
    Object.keys(week.assign || {}).forEach(function (j) { week.assign[j].forEach(function (s) { members.push(s); }); });
    (week.idle || []).forEach(function (s) { members.push(s); });
    members = members.filter(function (s, i, a) { return a.indexOf(s) === i; }).map(function (s) { return { key: 'i:' + s, name: nameOf(cls, s) }; });
    return H.record(memory, [], { pairs: false, roles: [roles], members: members });
  }

  /** The memory keyed by this tool's ids, names brought up to date. */
  function identified(cls, memory) {
    var people = present(cls);
    var ids = {};
    people.forEach(function (s) { ids[s.name] = s.id; });
    return G().history.identify(memory, people.map(function (s) { return s.name; }), ids).history;
  }

  /**
   * newWeek(cls, mondayIso, rng, { absent: [studentId] }) → { cls, week, report }.
   * Folds the newest stored week into the memory, then: absent students are
   * left out and named; if more students than slots, idleFirst() picks who sits
   * out; Grouping.rotateRoles(..., { method: 'best', rng }) hands the slots to
   * the rest. If there are more slots than students, the slots left over are
   * handed round again, so every job is filled and some students have two (never
   * the same job twice in a week). Never changes `cls`.
   */
  function newWeek(cls, mondayIso, rng, opts) {
    opts = opts || {};
    var Gr = G();
    var monday = cadenceOf(cls) === 'day' ? (parseDay(mondayIso) === null ? null : mondayIso) : weekOf(mondayIso);
    if (!monday) return { cls: cls, week: null, report: { error: 'date' } };
    var newest = cls.weeks && cls.weeks[0];
    if (newest && newest.monday >= monday) return { cls: cls, week: null, report: { error: 'order', after: newest.monday } };
    var roles = expandRoles(cls.jobs);
    if (!roles.length) return { cls: cls, week: null, report: { error: 'jobs' } };
    var people = present(cls);
    var absentSet = {};
    (opts.absent || []).forEach(function (id) { absentSet[id] = true; });
    var here = people.filter(function (s) { return !absentSet[s.id]; }).map(function (s) { return s.id; });
    var absent = people.filter(function (s) { return absentSet[s.id]; }).map(function (s) { return s.id; });
    if (!here.length) return { cls: cls, week: null, report: { error: 'nobody' } };

    var memory = cls.memory || Gr.history.empty();
    if (newest) memory = recordWeek(memory, cls, newest);
    memory = identified(cls, memory);

    var idle = here.length > roles.length ? idleFirst(here, cls.weeks, here.length - roles.length, rng) : [];
    var idleSet = {};
    idle.forEach(function (id) { idleSet[id] = true; });
    var workers = here.filter(function (id) { return !idleSet[id]; });

    var given = [];        // [{ id, role }]
    var left = roles.slice();
    var mem = memory, guard = 0;
    while (left.length && guard++ < MAX_SLOTS * MAX_JOBS) {
      var res = Gr.rotateRoles([workers.map(function (id) { return 'i:' + id; })], left, mem, { method: 'best', rng: rng });
      var pass = [];
      res.byGroup[0].forEach(function (x) {
        if (x.role === null) return;
        pass.push({ id: x.key.slice(2), role: x.role });
        left.splice(left.indexOf(x.role), 1);
      });
      if (!pass.length) break;
      given = given.concat(pass);
      mem = Gr.history.record(mem, [], { pairs: false, roles: [pass.map(function (p) { return { key: 'i:' + p.id, role: p.role }; })] });
    }

    var assign = {}, byTitle = {};
    cls.jobs.forEach(function (j) { assign[j.id] = []; byTitle[j.title] = j; });
    given.forEach(function (g) { var j = byTitle[g.role]; if (j && assign[j.id].length < j.slots) assign[j.id].push(g.id); });
    Object.keys(assign).forEach(function (k) { assign[k].sort(function (a, b) { return order(a) - order(b); }); });
    function order(id) { for (var i = 0; i < cls.students.length; i++) if (cls.students[i].id === id) return i; return 1e9; }

    var week = { monday: monday, assign: assign, idle: idle.sort(function (a, b) { return order(a) - order(b); }), absent: absent };
    var out = Object.assign({}, cls, { memory: memory, weeks: [week].concat(cls.weeks || []).slice(0, MAX_WEEKS) });
    var counts = {};
    given.forEach(function (g) { counts[g.id] = (counts[g.id] || 0) + 1; });
    return {
      cls: out,
      week: week,
      report: {
        absent: absent.slice(),
        idle: week.idle.slice(),
        doubled: Object.keys(counts).filter(function (id) { return counts[id] > 1; }),
        repeats: repeatsOf(out)
      }
    };
  }

  /** Students holding this week a job they held the week before (when that is unavoidable). */
  function repeatsOf(cls) {
    var w = cls.weeks && cls.weeks[0], p = cls.weeks && cls.weeks[1];
    if (!w || !p) return [];
    var out = [];
    Object.keys(w.assign).forEach(function (j) {
      (w.assign[j] || []).forEach(function (id) { if (p.assign[j] && p.assign[j].indexOf(id) > -1 && out.indexOf(id) === -1) out.push(id); });
    });
    return out;
  }

  /** Swaps two places on the newest week. A place is { job: jobId } or
      { job: null } (the week off), with the student's id. Returns a new class,
      or null when the swap makes no sense. */
  function swap(cls, a, b) {
    var w = cls.weeks && cls.weeks[0];
    if (!w || !a || !b || a.id === b.id) return null;
    function listOf(week, place) { return place.job ? week.assign[place.job] : week.idle; }
    var week = { monday: w.monday, assign: {}, idle: w.idle.slice(), absent: w.absent.slice() };
    Object.keys(w.assign).forEach(function (k) { week.assign[k] = w.assign[k].slice(); });
    var la = listOf(week, a), lb = listOf(week, b);
    if (!la || !lb) return null;
    var ia = la.indexOf(a.id), ib = lb.indexOf(b.id);
    if (ia < 0 || ib < 0) return null;
    if (la === lb) return null;
    if (lb.indexOf(a.id) > -1 || la.indexOf(b.id) > -1) return null;   // would give one student a job twice
    la[ia] = b.id; lb[ib] = a.id;
    return Object.assign({}, cls, { weeks: [week].concat(cls.weeks.slice(1)) });
  }

  /** A student's jobs over the stored weeks, newest first: [{ monday, jobs: [title], off: 'idle'|'absent'|null }]. */
  function jobsOf(cls, id) {
    var titles = {};
    (cls.jobs || []).forEach(function (j) { titles[j.id] = j.title; });
    return (cls.weeks || []).map(function (w) {
      var jobs = Object.keys(w.assign).filter(function (j) { return w.assign[j].indexOf(id) > -1 && titles[j]; }).map(function (j) { return titles[j]; });
      var off = w.idle.indexOf(id) > -1 ? 'idle' : w.absent.indexOf(id) > -1 ? 'absent' : null;
      return { monday: w.monday, jobs: jobs, off: off };
    });
  }

  var api = {
    MAX_WEEKS: MAX_WEEKS, MAX_SLOTS: MAX_SLOTS, MAX_JOBS: MAX_JOBS, MAX_DESC: MAX_DESC, DEFAULT_JOBS: DEFAULT_JOBS.slice(),
    weekOf: weekOf, addDays: addDays, nextMonday: nextMonday, longDate: longDate,
    weekdayName: weekdayName, cadenceOf: cadenceOf, drawDay: drawDay, nextDrawDay: nextDrawDay, nextDay: nextDay, nextDate: nextDate, addPack: addPack,
    blankDoc: blankDoc, blankClass: blankClass, normalize: normalize, normalizeClass: normalizeClass,
    cleanJob: cleanJob, uniqueTitles: uniqueTitles, defaultJobs: defaultJobs,
    syncStudents: syncStudents, present: present, nameOf: nameOf,
    expandRoles: expandRoles, idleFirst: idleFirst, newWeek: newWeek, swap: swap, jobsOf: jobsOf, repeatsOf: repeatsOf
  };
  root.CjcCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
