/* providers.js — the sections 090 Packet Builder starts with (Path 10 P1).
   Registers into window.PacketSections (sections.js, which has the contract).
   Every provider here is data in, blocks out: it reads only through ctx.read(key),
   treats an unreadable key as "nothing saved", and never touches the DOM.

   Each provider's `storageKeys` must be in 090's `reads` in _shared/tool-registry.js
   and be a key its source tool's row declares; Tools/packet-builder/test/providers.test.mjs
   holds all three to each other.

   Source shapes these read (keep the shape or bump the key version; the source
   tools carry a comment saying so):
     subPlanBuilder.standingDetails.v1  044's standing details: teacherName, roomNumber,
       rosterLocation, absenceLocation, emergencyLocation, periods [{label, time}], keysLocation,
       whoToAsk, techFailureText, attendanceText, behaviorCustom, phoneNurse, phoneCounseling,
       phoneSupport, phoneOther, signOffName, fireRoute, lockdownProcedure, medicalAlerts.
     hall-pass-log-sections  001's { sets: { <section name>: { destinations: [{ label, overtimeMin,
       requiresNote }], oneOutAtATime, weeklyBudget } } }, the settings half only; the pass log itself
       (who went where) is never read.
     scv_calendar_v1  032's calendar, read through ctx.SchoolDay (_shared/school-day.js), which owns its shape.
     seating-chart-v1  005's chart: { sections: [{ name, students: [{ id, name }], desks: [{ id, x, y, rot }],
       assign: { deskId: studentId } }], mirror, numbered, rooms }, read through ctx.SeatingRead
       (_shared/seating-read.js), which owns the geometry. Names only: a student's note or flag is never printed.
     behavior-points-tracker-sections  008's { sets: { <section>: { tags: [{ label, delta }] } } }, the chip lists only.
     gvb-exit-ticket:customPrompts  023's saved bank: [{ text }].
     gvb-question-bank  the teacher's question bank ({ v, data: { questions: [{ id, prompt, tags }] } }); only the prompts of
       questions tagged do-now are read, never an answer.
     subPlanBuilder.lastAbsence.v1 { dates: [iso] } and subPlanBuilder.history.v1 [{ date, lessonTitle, overviewText,
       scheduleText, materialsNote, ... }]  044's dated plans.
     snfs_slip_v1  076's feedback slips: { v: 2, sets: [{ id, name, prompts: [{ text }] }], currentId } or the older bare { prompts }.
     daily-agenda  107's document through Store ({ v: 1, data: { current, days: { 'YYYY-MM-DD': { doNow, objective,
       standard, materials, homework, agenda: [{ t, min?, done? }] } }, defaults: { className } } }); only the day at
       ctx.todayISO is read, and never a tick.
     lesson-week-grid  119's document through Store ({ v: 1, data: { rows: [{ id, name }], weeks: { <Monday>: { cells:
       { <row id>: { 1-5: { topic, objective, doNow, activities, homework, materials, standard } } } } } } }), read through
       LessonWeek.dayCells() (Tools/lesson-plan-week-grid/lpw-core.js, which owns its shape and caps); only the day at ctx.todayISO
       is read. Lesson content, never student data.
     np_rosters  { <roster name>: [student names] }, with crh_students_v1's
       { version: 1, rosters: { <name>: { students: [{ name, preferred }] } } } for preferred names.
     sdb_directory_v1  075's staff directory, a bare array [{ id, name, room, ext, subject, email? }]; the email is never printed.
     tacg_cards_v1  077's { roster, types: [{ id, name }], assignments: { 'name|typeId': true }, notes, rooms?: [{ id, name, capacity,
       proctor, provides }], roomOf?: { name: roomId } }; notes are never read.
     cjc_v1  097's document through Store ({ v, data: { current, classes: { <name>: { students: [{ id, name }], jobs: [{ id, title }],
       cadence?, weeks: [{ monday, assign: { jobId: [studentId] } }] } } } }); a daily class keeps the day it drew in `monday`.
     drb_roster_v1  058's { staff, duties: [{ id, name }], assignments: { 'dutyId|Monday': name }, weeks, weekOverrides }; weeks 2 and up are
       058's own rotation of week 1 plus the hand edits (see dutiesToday), so a change to that rule in 058 is a change here.
     gvb-field-trip:list and the prefix gvb-field-trip:data:  043's trip names and, per trip, { destination, tripStartDate, tripEndDate,
       collected: { <student>: { returned, payment } } }, read through ctx.readPrefix; payment is never read. */
(function (root) {
  'use strict';
  var PS = root.PacketSections;
  if (!PS) return;

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function has(v) { return typeof v === 'string' && v.trim() !== ''; }

  var STANDING_KEY = 'subPlanBuilder.standingDetails.v1';
  var SUB_SETUP = 'Fill in your standing details once in Sub Plan Builder.';

  function standing(ctx) { var s = ctx.read(STANDING_KEY); return isObj(s) ? s : null; }

  function rows(pairs) { return pairs.filter(function (p) { return has(p[1]); }).map(function (p) { return [p[0], p[1].trim()]; }); }

  /* 044 stamps its standing details with the local date of their last save (`savedOn`). Printed under
     the sub plan and the emergency page, it is how a binder printed in September shows it predates
     an October room change. Absent on details saved before the stamp: then nothing is printed. */
  function stampNote(s) {
    return typeof s.savedOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.savedOn)
      ? [{ type: 'note', text: 'Details last saved ' + s.savedOn + '.' }] : [];
  }

  function standingBlocks(s) {
    var blocks = [];
    var facts = rows([
      ['Teacher', s.teacherName], ['Room', s.roomNumber], ['Roster', s.rosterLocation],
      ['Absence slips', s.absenceLocation], ['Sub folder', s.emergencyLocation],
      ['Keys', s.keysLocation], ['Who to ask', s.whoToAsk], ['If tech fails', s.techFailureText]
    ]);
    if (facts.length) blocks.push({ type: 'kv', rows: facts });
    var periods = Array.isArray(s.periods) ? s.periods.filter(isObj) : [];
    if (periods.length) {
      blocks.push({ type: 'h', text: 'Periods', level: 3 });
      blocks.push({ type: 'table', head: ['Period', 'Time'], rows: periods.map(function (p) { return [p.label, p.time]; }) });
    }
    var more = rows([
      ['Attendance', s.attendanceText], ['Behavior', s.behaviorCustom],
      ['Nurse', s.phoneNurse], ['Counseling', s.phoneCounseling], ['Support / office', s.phoneSupport],
      ['Other phone', s.phoneOther], ['Sign-off', s.signOffName]
    ]);
    if (more.length) blocks.push({ type: 'kv', rows: more });
    return blocks;
  }

  PS.register({
    id: 'sub-plan',
    title: 'Sub plan: standing details',
    sourceSlug: 'sub-plan-builder',
    setupHint: SUB_SETUP,
    storageKeys: [STANDING_KEY],
    load: standing,
    evaluate: function (ctx) {
      var s = standing(ctx);
      if (!s) return { available: false, status: 'No standing details saved yet.' };
      if (!standingBlocks(s).length) return { available: false, status: 'Standing details exist but are empty.' };
      return { available: true, status: 'Saved.' };
    },
    build: function (ctx) {
      var s = standing(ctx);
      return { pages: [{ title: 'Substitute information', blocks: s ? standingBlocks(s).concat(stampNote(s)) : [] }] };
    }
  });

  function emergencyRows(s) {
    return rows([['Fire / evacuation', s.fireRoute], ['Lockdown', s.lockdownProcedure], ['Medical alerts', s.medicalAlerts]]);
  }

  PS.register({
    id: 'emergency-info',
    title: 'Emergency information',
    sourceSlug: 'sub-plan-builder',
    setupHint: 'Add a fire route, lockdown procedure or medical alerts in Sub Plan Builder’s Emergency info card.',
    storageKeys: [STANDING_KEY],
    load: standing,
    evaluate: function (ctx) {
      var s = standing(ctx);
      if (!s) return { available: false, status: 'No standing details saved yet.' };
      if (!emergencyRows(s).length) return { available: false, status: 'No fire route, lockdown procedure or medical alerts entered yet.' };
      return { available: true, status: 'Saved.' };
    },
    build: function (ctx) {
      var s = standing(ctx);
      return { pages: [{ title: 'Emergency information', blocks: s ? [{ type: 'kv', rows: emergencyRows(s) }].concat(stampNote(s)) : [] }] };
    }
  });

  /* ---- hall pass procedure (001's settings, never its log) ---- */

  var HALL_KEY = 'hall-pass-log-sections';

  function hallSets(ctx) {
    var raw = ctx.read(HALL_KEY);
    if (!isObj(raw) || !isObj(raw.sets)) return [];
    return Object.keys(raw.sets).filter(function (n) { return isObj(raw.sets[n]); }).map(function (n) { return [n, raw.sets[n]]; });
  }

  PS.register({
    id: 'hall-pass-log',
    title: 'Hall pass procedure',
    sourceSlug: 'hall-pass-log',
    setupHint: 'Set up your hall pass destinations in Digital Hall Pass / Sign-Out Log.',
    storageKeys: [HALL_KEY],
    load: function (ctx) { var raw = ctx.read(HALL_KEY); return isObj(raw) && isObj(raw.sets) ? raw : null; },
    evaluate: function (ctx) {
      var n = hallSets(ctx).length;
      if (!n) return { available: false, status: 'No hall pass sections set up yet.' };
      return { available: true, status: 'Saved (' + n + (n === 1 ? ' section' : ' sections') + ').' };
    },
    build: function (ctx) {
      var sets = hallSets(ctx);
      return { pages: [{ title: 'Hall passes', blocks: sets.reduce(function (blocks, pair) {
        var sec = pair[1];
        var dests = Array.isArray(sec.destinations) ? sec.destinations.filter(isObj) : [];
        if (sets.length > 1) blocks.push({ type: 'h', text: pair[0], level: 3 });
        if (dests.length) {
          blocks.push({ type: 'table', head: ['Destination', 'Time limit', 'Note at sign-out?'], rows: dests.map(function (d) {
            return [d.label, d.overtimeMin ? d.overtimeMin + ' min' : '', d.requiresNote ? 'Yes' : 'No'];
          }) });
        } else {
          blocks.push({ type: 'p', text: 'No destinations configured.' });
        }
        var rules = [];
        if (sec.oneOutAtATime) rules.push('Only one student out at a time.');
        if (sec.weeklyBudget) rules.push('Weekly pass budget: ' + sec.weeklyBudget + '.');
        if (rules.length) blocks.push({ type: 'note', text: rules.join(' ') });
        return blocks;
      }, []) }] };
    }
  });

  /* ---- the school calendar, through SchoolDay ---- */

  var CAL_KEY = 'scv_calendar_v1';
  var AHEAD_DAYS = 28;

  function calendar(ctx) {
    var cal = ctx.read(CAL_KEY);
    return ctx.SchoolDay && ctx.SchoolDay.isCalendar(cal) ? cal : null;
  }
  function isoPlus(iso, n) {
    var p = iso.split('-');
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
    return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
  }

  PS.register({
    id: 'school-calendar',
    title: 'School calendar: today and the next four weeks',
    sourceSlug: 'school-calendar-visualizer',
    setupHint: 'Save your school year in School Calendar Visualizer.',
    storageKeys: [CAL_KEY],
    load: calendar,
    evaluate: function (ctx) {
      var cal = calendar(ctx);
      if (!cal) return { available: false, status: 'No school calendar saved yet.' };
      var label = typeof cal.meta.yearLabel === 'string' && cal.meta.yearLabel.trim() ? cal.meta.yearLabel.trim() : cal.meta.start + ' to ' + cal.meta.end;
      return { available: true, status: 'Saved (' + label + ').' };
    },
    build: function (ctx) {
      var cal = calendar(ctx), SD = ctx.SchoolDay, today = ctx.todayISO;
      var blocks = [];
      if (!cal) return { pages: [{ title: 'School calendar', blocks: blocks }] };
      blocks.push({ type: 'kv', rows: [['Today', today + ': ' + (SD.describe(cal, SD.dayOf(cal, today)) || 'No calendar for this date')]] });
      var rows = [];
      for (var i = 1; i <= AHEAD_DAYS; i++) {
        var iso = isoPlus(today, i), day = SD.dayOf(cal, iso);
        if (day.why === 'weekend' || day.why === 'outside' || day.why === 'invalid') continue;
        var words = SD.describe(cal, day);
        if (words !== 'A school day' && words !== (day.letter ? day.letter + ' day' : '')) rows.push([iso, words]);
      }
      blocks.push({ type: 'h', text: 'Coming up', level: 3 });
      blocks.push(rows.length ? { type: 'table', head: ['Date', 'What it is'], rows: rows } : { type: 'p', text: 'Nothing out of the ordinary in the next ' + AHEAD_DAYS + ' days.' });
      return { pages: [{ title: 'School calendar', blocks: blocks }] };
    }
  });

  /* ---- class rosters: one name list per class ---- */

  var ROSTERS_KEY = 'np_rosters';
  var RECORDS_KEY = 'crh_students_v1';

  /* ---- how many rows one printed sheet holds (AI-363) ----
     A page of a section is one sheet of paper, so a long list is cut into pages here, in the data, and 090's page
     count is the printer's. A budget is in "rows" of one line each, measured on Letter with a 0.6in margin in
     Chromium's PDF (a sheet holds 27 attendance rows, 28 roster or contact rows, 25 proctor rows, 38 trip lines) and
     held 3 or more under that for a name that wraps: a row whose text is wider than its column's `limits` entry
     (characters, deliberately low) counts as more than one. `npm run test:packet-paging` renders each at 40 to 120
     and holds the page count to the PDF's. */
  var PAGE_ROWS = { attendance: 24, roster: 26, contacts: 24, proctor: 20, trip: 32 };
  var WRAP_COST = 0.6;
  function rowUnits(row, limits) {
    var lines = 1;
    for (var c = 0; c < row.length; c++) {
      var lim = limits && limits[c];
      if (lim) lines = Math.max(lines, Math.ceil(String(row[c]).length / lim));
    }
    return 1 + WRAP_COST * (lines - 1);
  }
  /* How many leading rows fit in `room` units: at least one, so a page never comes out empty. */
  function rowsThatFit(rows, room, limits) {
    var used = 0, n = 0;
    while (n < rows.length) {
      var u = rowUnits(rows[n], limits);
      if (n > 0 && used + u > room) break;
      used += u; n++;
    }
    return n;
  }
  function chunkRows(rows, room, limits) {
    var out = [], at = 0;
    while (at < rows.length) {
      var n = rowsThatFit(rows.slice(at), room, limits);
      out.push(rows.slice(at, at + n));
      at += n;
    }
    return out;
  }
  function pageTitle(base, k, of) { return of > 1 ? base + ' (' + (k + 1) + ' of ' + of + ')' : base; }

  function rosterLists(ctx) {
    var raw = ctx.read(ROSTERS_KEY);
    if (!isObj(raw)) return [];
    var recs = ctx.read(RECORDS_KEY);
    var db = isObj(recs) && isObj(recs.rosters) ? recs.rosters : {};
    return Object.keys(raw).filter(function (n) { return Array.isArray(raw[n]); }).map(function (n) {
      var pref = {};
      var entry = isObj(db[n]) && Array.isArray(db[n].students) ? db[n].students : [];
      entry.forEach(function (r) { if (isObj(r) && has(r.name) && has(r.preferred)) pref[r.name.trim().toLowerCase()] = r.preferred.trim(); });
      var names = raw[n].filter(has).map(function (x) { return pref[x.trim().toLowerCase()] || x.trim(); });
      return { name: n, names: names };
    }).filter(function (r) { return r.names.length; });
  }

  PS.register({
    id: 'class-rosters',
    title: 'Class rosters',
    sourceSlug: 'class-roster-hub',
    setupHint: 'Add your classes in Class Roster Hub.',
    storageKeys: [ROSTERS_KEY, RECORDS_KEY],
    evaluate: function (ctx) {
      var n = rosterLists(ctx).length;
      if (!n) return { available: false, status: 'No rosters saved yet.' };
      return { available: true, status: 'Saved (' + n + (n === 1 ? ' class' : ' classes') + ').' };
    },
    build: function (ctx) {
      var pages = [];
      rosterLists(ctx).forEach(function (r) {
        var chunks = chunkRows(r.names.map(function (nm) { return ['', nm]; }), PAGE_ROWS.roster, [0, 60]), at = 0;
        chunks.forEach(function (chunk, k) {
          var from = at;
          at += chunk.length;
          pages.push({ title: r.name + (chunks.length > 1 ? ' (' + (k + 1) + ')' : ''), blocks: [
            { type: 'table', head: ['#', 'Student'], rows: chunk.map(function (row, j) { return [String(from + j + 1), row[1]]; }) }
          ] });
        });
      });
      return { pages: pages };
    }
  });

  /* ---- seating: one page per class, the room drawn from 005's chart ---- */

  var SEATING_KEY = 'seating-chart-v1';
  var DESK_W = 106, DESK_H = 70, FRONT_BAND = 62, NAME_PX = 15, NAME_MIN_PX = 8;

  /* 005 saves one chart with a list of sections (classes). Only sections that have a desk count. */
  function seatingSections(ctx) {
    var c = ctx.read(SEATING_KEY);
    if (!isObj(c) || !Array.isArray(c.sections)) return null;
    var list = c.sections.filter(function (s) { return isObj(s) && Array.isArray(s.desks) && s.desks.length; });
    return list.length ? { chart: c, sections: list } : null;
  }

  function num(n) { return String(Math.round(n * 10) / 10); }

  /* A name is fitted to the desk's width by size, never cut; markup in it is escaped here, because
     this string goes into an `html` block, the one block toHtml() does not escape. */
  function deskText(name, x, y) {
    var shown = String(name || '').trim().slice(0, 40);
    if (!shown) return '';
    var px = Math.max(NAME_MIN_PX, Math.min(NAME_PX, Math.floor((DESK_W - 8) / (shown.length * 0.56))));
    return '<text x="' + num(x + DESK_W / 2) + '" y="' + num(y + DESK_H / 2 + px * 0.35) + '" text-anchor="middle" font-size="' + px + '">' + PS.esc(shown) + '</text>';
  }

  function seatingSvg(SR, chart, section, title) {
    var mirror = chart.mirror === true, numbered = chart.numbered === true;
    var placed = SR.placeDesks(section, { mirror: mirror });
    var marks = SR.marksOf(chart, section, { mirror: mirror });
    var box = SR.bounds(placed, { frontBand: FRONT_BAND, marks: marks });
    if (!box) return '';
    var out = ['<svg class="pb-seating" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + PS.esc('Seating chart, ' + title) + '" viewBox="' +
      [box.vx, box.vy, box.vw, box.vh].map(num).join(' ') + '" width="100%" font-family="sans-serif">'];
    out.push('<rect x="' + num(box.minX - 4) + '" y="' + num(box.vy + 6) + '" width="' + num(box.maxX - box.minX + 8) + '" height="30" fill="none" stroke="#000" stroke-width="2"/>');
    out.push('<text x="' + num((box.minX + box.maxX) / 2) + '" y="' + num(box.vy + 27) + '" text-anchor="middle" font-size="16" font-weight="700">FRONT OF ROOM</text>');
    marks.forEach(function (m) {
      out.push('<g transform="rotate(' + num(m.rot) + ' ' + num(m.x + m.w / 2) + ' ' + num(m.y + m.h / 2) + ')"><rect x="' + num(m.x) + '" y="' + num(m.y) + '" width="' + num(m.w) + '" height="' + num(m.h) +
        '" fill="none" stroke="#000" stroke-width="1.5" stroke-dasharray="6 4"/>' +
        (m.label || m.kind ? '<text x="' + num(m.x + m.w / 2) + '" y="' + num(m.y + m.h / 2 + 4) + '" text-anchor="middle" font-size="12">' + PS.esc(m.label || m.kind) + '</text>' : '') + '</g>');
    });
    placed.forEach(function (d) {
      out.push('<g transform="rotate(' + num(d.rot) + ' ' + num(d.x + DESK_W / 2) + ' ' + num(d.y + DESK_H / 2) + ')">' +
        '<rect x="' + num(d.x) + '" y="' + num(d.y) + '" width="' + DESK_W + '" height="' + DESK_H + '" rx="6" fill="#fff" stroke="#000" stroke-width="2"/>' +
        (numbered ? '<text x="' + num(d.x + 6) + '" y="' + num(d.y + 14) + '" font-size="11">' + (d.index + 1) + '</text>' : '') +
        deskText(d.student ? d.student.name : '', d.x, d.y) + '</g>');
    });
    out.push('</svg>');
    return out.join('');
  }

  PS.register({
    id: 'seating',
    title: 'Seating charts',
    sourceSlug: 'seating-chart',
    setupHint: 'Build a seating chart in Seating Chart Generator.',
    storageKeys: [SEATING_KEY],
    load: function (ctx) { var c = ctx.read(SEATING_KEY); return isObj(c) && Array.isArray(c.sections) ? c : null; },
    evaluate: function (ctx) {
      var s = seatingSections(ctx);
      if (!s) return { available: false, status: 'No seating chart saved yet.' };
      if (!ctx.SeatingRead) return { available: false, status: 'The seating reader did not load.' };
      var n = s.sections.length;
      return { available: true, status: 'Saved (' + n + (n === 1 ? ' class' : ' classes') + ').' };
    },
    build: function (ctx) {
      var s = seatingSections(ctx), pages = [];
      if (!s || !ctx.SeatingRead) return { pages: pages };
      s.sections.forEach(function (sec) {
        var title = typeof sec.name === 'string' && sec.name.trim() ? sec.name.trim() : 'Class';
        var svg = seatingSvg(ctx.SeatingRead, s.chart, sec, title);
        if (!svg) return;
        var students = Array.isArray(sec.students) ? sec.students : [];
        var by = {};
        students.forEach(function (st) { if (isObj(st) && st.id) by[st.id] = st; });
        var assign = isObj(sec.assign) ? sec.assign : {};
        var seated = Object.keys(assign).filter(function (d) { return by[assign[d]] && has(by[assign[d]].name); }).length;
        pages.push({ title: 'Seating: ' + title, blocks: [
          { type: 'html', html: svg },
          { type: 'note', text: seated + ' of ' + students.length + ' students seated. Drawn from the front of the room.' }
        ] });
      });
      return { pages: pages };
    }
  });

  /* ---- behavior plan: 008's chip lists, never its points ---- */

  var BEHAVIOR_KEY = 'behavior-points-tracker-sections';

  function behaviorStore(ctx) { var raw = ctx.read(BEHAVIOR_KEY); return isObj(raw) && isObj(raw.sets) ? raw : null; }
  function behaviorSets(ctx) { var b = behaviorStore(ctx); return b ? Object.keys(b.sets).filter(function (n) { return isObj(b.sets[n]); }) : []; }

  PS.register({
    id: 'behavior-plan',
    title: 'Behavior plan',
    sourceSlug: 'behavior-points-tracker',
    setupHint: 'Set up your behaviors in Behavior Points Tracker.',
    storageKeys: [BEHAVIOR_KEY],
    load: behaviorStore,
    evaluate: function (ctx) {
      var n = behaviorSets(ctx).length;
      if (!n) return { available: false, status: 'No behavior tracker sections set up yet.' };
      return { available: true, status: 'Saved (' + n + (n === 1 ? ' section' : ' sections') + ').' };
    },
    build: function (ctx) {
      var b = behaviorStore(ctx), names = behaviorSets(ctx), blocks = [];
      names.forEach(function (name) {
        var tags = Array.isArray(b.sets[name].tags) ? b.sets[name].tags.filter(isObj) : [];
        if (names.length > 1) blocks.push({ type: 'h', text: name, level: 3 });
        blocks.push(tags.length
          ? { type: 'table', head: ['Behavior', 'Points'], rows: tags.map(function (t) { return [t.label, (t.delta > 0 ? '+' : '') + t.delta]; }) }
          : { type: 'p', text: 'No behaviors configured.' });
      });
      return { pages: [{ title: 'Behavior plan', blocks: blocks }] };
    }
  });

  /* ---- exit ticket and bell ringer prompts: the teacher's saved bank ---- */

  var PROMPTS_KEY = 'gvb-exit-ticket:customPrompts';
  var PROMPTS_SHOWN = 12;

  function prompts(ctx) { var raw = ctx.read(PROMPTS_KEY); return Array.isArray(raw) ? raw : []; }
  function promptTexts(ctx) { return prompts(ctx).filter(function (p) { return isObj(p) && has(p.text); }).map(function (p) { return p.text.trim(); }); }

  PS.register({
    id: 'exit-ticket',
    title: 'Exit ticket and bell ringer prompts',
    sourceSlug: 'exit-ticket-generator',
    setupHint: 'Save some prompts in Exit Ticket Generator.',
    storageKeys: [PROMPTS_KEY],
    load: prompts,
    evaluate: function (ctx) {
      var n = promptTexts(ctx).length;
      if (!n) return { available: false, status: 'No custom prompts saved yet.' };
      return { available: true, status: 'Saved (' + n + ' custom prompt' + (n === 1 ? '' : 's') + ').' };
    },
    build: function (ctx) {
      return { pages: [{ title: 'Exit ticket and bell ringer prompts', blocks: [
        { type: 'note', text: 'Your saved bank. Pick one before class; the tool does not remember which was used on a given day.' },
        { type: 'list', items: promptTexts(ctx).slice(0, PROMPTS_SHOWN) }
      ] }] };
    }
  });

  /* ---- the lessons 044 saved for the last absence ---- */

  var LAST_KEY = 'subPlanBuilder.lastAbsence.v1';
  var HISTORY_KEY = 'subPlanBuilder.history.v1';

  /* { dates: the absence's dates or null, history: 044's dated plans } */
  function absence(ctx) {
    var last = ctx.read(LAST_KEY), hist = ctx.read(HISTORY_KEY);
    return {
      dates: isObj(last) && Array.isArray(last.dates) && last.dates.length ? last.dates : null,
      history: Array.isArray(hist) ? hist : []
    };
  }
  function lessonsFor(ctx) {
    var a = absence(ctx);
    return (a.dates || []).map(function (d) {
      for (var i = 0; i < a.history.length; i++) if (isObj(a.history[i]) && a.history[i].date === d) return a.history[i];
      return null;
    }).filter(function (h) { return h && (has(h.lessonTitle) || has(h.overviewText) || has(h.scheduleText) || has(h.materialsNote)); });
  }

  PS.register({
    id: 'sub-plan-days',
    title: 'Lessons for the last absence',
    sourceSlug: 'sub-plan-builder',
    setupHint: 'Save a dated plan in Sub Plan Builder (tick “Also save this plan as a dated history entry”).',
    storageKeys: [LAST_KEY, HISTORY_KEY],
    load: absence,
    evaluate: function (ctx) {
      var a = absence(ctx);
      if (!a.dates) return { available: false, status: 'No absence set up in Sub Plan Builder yet.' };
      var n = lessonsFor(ctx).length;
      if (!n) return { available: false, status: 'No plan saved for the absence’s ' + (a.dates.length === 1 ? 'day' : 'days') + ' yet.' };
      return { available: true, status: 'Saved (' + n + ' of ' + a.dates.length + (a.dates.length === 1 ? ' day' : ' days') + ').' };
    },
    build: function (ctx) {
      return { pages: lessonsFor(ctx).map(function (h) {
        var blocks = [];
        var facts = rows([['Title', h.lessonTitle], ['Overview', h.overviewText], ['Schedule', h.scheduleText], ['Materials', h.materialsNote]]);
        if (facts.length) blocks.push({ type: 'kv', rows: facts });
        return { title: 'Lesson: ' + h.date, blocks: blocks };
      }) };
    }
  });

  /* ---- do-now prompts: the teacher's own bank, the questions tagged do-now ---- */

  var BANK_KEY = 'gvb-question-bank';
  var DONOW_MAX = 40, DONOW_TEXT = 300;

  function isDoNowTag(t) { return typeof t === 'string' && t.trim().toLowerCase().replace(/[\s_-]+/g, '-') === 'do-now'; }

  /* The bank is stored by _shared/question-bank.js as { v, data: { questions } } (Store's envelope) or, before that,
     the bare { questions }. A do-now is a question whose tags include "do-now"; its `prompt` is what the class sees,
     and the answer is never read. Seed sets live in memory only and are not here. Returns [{ id, prompt }], or [] . */
  function doNows(ctx) {
    var raw = ctx.read(BANK_KEY);
    var bank = isObj(raw) && isObj(raw.data) ? raw.data : raw;
    if (!isObj(bank) || !Array.isArray(bank.questions)) return [];
    var out = [];
    bank.questions.forEach(function (q, i) {
      if (out.length >= DONOW_MAX || !isObj(q) || !has(q.prompt) || !Array.isArray(q.tags) || !q.tags.some(isDoNowTag)) return;
      out.push({ id: has(q.id) ? q.id : 'q-noid-' + i, prompt: q.prompt.trim().slice(0, DONOW_TEXT) });
    });
    return out;
  }

  PS.register({
    id: 'do-now',
    title: 'Do-now prompts',
    sourceSlug: 'review-game-board',
    setupHint: 'Tag questions “do-now” in the Review Game Board’s question bank.',
    storageKeys: [BANK_KEY],
    load: doNows,
    evaluate: function (ctx) {
      var n = doNows(ctx).length;
      if (!n) return { available: false, status: 'No question tagged “do-now” in your bank yet.' };
      return { available: true, status: 'Saved (' + n + (n === 1 ? ' prompt' : ' prompts') + ').' };
    },
    build: function (ctx) {
      var d = doNows(ctx);
      return { pages: d.length ? [{ title: 'Do-now prompts', blocks: [{ type: 'list', items: d.map(function (x) { return x.prompt; }) }] }] : [] };
    }
  });

  /* ---- the substitute's feedback page: the questions on 076's current slip ---- */

  var SLIP_KEY = 'snfs_slip_v1';
  var SLIP_MAX = 12, SLIP_TEXT = 200;

  /* 076 saves { v: 2, sets: [{ id, name, prompts: [{ id, text }] }], currentId, ...the current slip's fields at the top }
     or, before saved slips, the bare { prompts }. Returns { name, prompts: [text] } for the slip in use, or null
     when none is saved or it has no question in it. An untouched 076 saves nothing, and that is null here too. */
  function slipPrompts(ctx) {
    var d = ctx.read(SLIP_KEY);
    if (!isObj(d)) return null;
    var set = d;
    if (d.v >= 2 && Array.isArray(d.sets)) {
      var sets = d.sets.filter(isObj);
      set = null;
      for (var i = 0; i < sets.length; i++) if (sets[i].id === d.currentId) set = sets[i];
      if (!set) set = sets[0] || null;
    }
    if (!isObj(set) || !Array.isArray(set.prompts)) return null;
    var prompts = set.prompts.map(function (p) { return isObj(p) ? p.text : p; }).filter(has)
      .map(function (t) { return t.trim().slice(0, SLIP_TEXT); }).slice(0, SLIP_MAX);
    return prompts.length ? { name: has(set.name) ? set.name.trim() : '', prompts: prompts } : null;
  }

  PS.register({
    id: 'sub-feedback',
    title: 'Substitute feedback page (they fill it in)',
    sourceSlug: 'sub-note-feedback-slip',
    setupHint: 'Write your questions in Sub Note / Feedback Slip Generator.',
    storageKeys: [SLIP_KEY],
    load: slipPrompts,
    evaluate: function (ctx) {
      var f = slipPrompts(ctx);
      if (!f) return { available: false, status: 'No feedback questions saved yet.' };
      return { available: true, status: 'Saved (' + f.prompts.length + (f.prompts.length === 1 ? ' question' : ' questions') + ').' };
    },
    build: function (ctx) {
      var f = slipPrompts(ctx);
      var boxes = f ? f.prompts.map(function (t) {
        return '<div class="pb-fb"><div class="pb-fb-label">' + PS.esc(t) + '</div><div class="pb-fb-box"></div></div>';
      }).join('') : '';
      return { pages: f ? [{ title: 'How did today go?', blocks: [
        { type: 'note', text: 'Please fill this in before you leave and leave it on the desk.' },
        { type: 'html', html: boxes }
      ] }] : [] };
    }
  });

  /* ---- the day's agenda: 107 Daily Agenda (G28) ---- */

  var AGENDA_KEY = 'daily-agenda';
  var AGENDA_ITEMS = 8, AGENDA_ITEM = 140, AGENDA_TEXT = 300, AGENDA_OBJ = 200, AGENDA_MIN = 240;

  function agendaText(v, max) { return has(v) ? v.replace(/\r\n?/g, '\n').trim().slice(0, max) : ''; }
  function agendaLine(v, max) { return has(v) ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''; }

  /* 107 stores through Store ({ v, data }); the day read is the one at ctx.todayISO (090: today; 044: its plan's
     date). Returns { date, className, doNow, objective, standard, materials, homework, agenda: [{ t, min? }] },
     or null when that day has nothing in it. Ticks stay on the board: a sub's copy starts fresh. */
  function agendaDay(ctx) {
    var raw = ctx.read(AGENDA_KEY);
    var doc = isObj(raw) && isObj(raw.data) ? raw.data : raw;
    var iso = ctx.todayISO;
    if (!isObj(doc) || !isObj(doc.days) || !has(iso) || !Object.prototype.hasOwnProperty.call(doc.days, iso)) return null;
    var d = doc.days[iso];
    if (!isObj(d)) return null;
    var agenda = (Array.isArray(d.agenda) ? d.agenda : []).map(function (it) {
      if (!isObj(it)) return null;
      var t = agendaLine(it.t, AGENDA_ITEM);
      if (!t) return null;
      var o = { t: t };
      if (typeof it.min === 'number' && isFinite(it.min) && Math.round(it.min) >= 1) o.min = Math.min(Math.round(it.min), AGENDA_MIN);
      return o;
    }).filter(Boolean).slice(0, AGENDA_ITEMS);
    var out = {
      date: iso,
      className: isObj(doc.defaults) ? agendaLine(doc.defaults.className, 60) : '',
      doNow: agendaText(d.doNow, AGENDA_TEXT), objective: agendaLine(d.objective, AGENDA_OBJ), standard: agendaLine(d.standard, 80),
      materials: agendaText(d.materials, AGENDA_TEXT), homework: agendaText(d.homework, AGENDA_TEXT), agenda: agenda
    };
    return out.doNow || out.objective || out.materials || out.homework || agenda.length ? out : null;
  }

  PS.register({
    id: 'daily-agenda',
    title: "Today's agenda",
    sourceSlug: 'daily-agenda',
    setupHint: 'Write today in Daily Agenda.',
    storageKeys: [AGENDA_KEY],
    load: agendaDay,
    evaluate: function (ctx) {
      var a = agendaDay(ctx);
      if (!a) return { available: false, status: 'No agenda saved for today.' };
      return { available: true, status: a.agenda.length ? 'Saved (' + a.agenda.length + (a.agenda.length === 1 ? ' item' : ' items') + ').' : 'Saved.' };
    },
    build: function (ctx) {
      var a = agendaDay(ctx);
      if (!a) return { pages: [] };
      var blocks = [];
      if (a.className) blocks.push({ type: 'note', text: a.className });
      if (a.doNow) blocks.push({ type: 'h', level: 3, text: 'Do Now' }, { type: 'p', text: a.doNow });
      if (a.objective) blocks.push({ type: 'h', level: 3, text: 'I can' }, { type: 'p', text: a.objective + (a.standard ? ' (' + a.standard + ')' : '') });
      if (a.agenda.length) blocks.push({ type: 'h', level: 3, text: 'Agenda' }, { type: 'list', items: a.agenda.map(function (it) { return it.t + (it.min ? ' (' + it.min + ' min)' : ''); }) });
      if (a.materials) blocks.push({ type: 'h', level: 3, text: 'Materials' }, { type: 'p', text: a.materials });
      if (a.homework) blocks.push({ type: 'h', level: 3, text: 'Homework' }, { type: 'p', text: a.homework });
      return { pages: [{ title: "Today's agenda", blocks: blocks }] };
    }
  });

  /* ---- the day's lesson plan: 119 Lesson Plan Week Grid (G30 session 2) ---- */

  var WEEK_KEY = 'lesson-week-grid';

  /* 119 stores through Store ({ v, data }). The reader is LessonWeek.dayCells(doc, iso), passed as ctx.LessonWeek or
     found on the page (a page that offers this section loads lpw-core.js first). Returns { date, cells: [{ rowId, name,
     cell: { topic, objective, doNow, activities, homework, materials, standard } }] } for the day at ctx.todayISO (090:
     today; 044: its plan's date), the classes that have something written for it, or null (no key, a broken
     document, a weekend, nothing written that day, or the reader not loaded). Never writes. */
  function weekDay(ctx) {
    var LW = ctx.LessonWeek || root.LessonWeek;
    if (!LW || typeof LW.dayCells !== 'function') return null;
    var raw = ctx.read(WEEK_KEY);
    var doc = isObj(raw) && isObj(raw.data) ? raw.data : raw;
    if (!isObj(doc) || !has(ctx.todayISO)) return null;
    var cells = LW.dayCells(doc, ctx.todayISO);
    return Array.isArray(cells) && cells.length ? { date: ctx.todayISO, cells: cells } : null;
  }

  PS.register({
    id: 'week-plan',
    title: "Today's lesson plan (from the week plan)",
    sourceSlug: 'lesson-plan-week-grid',
    setupHint: 'Write this week\u2019s plan in Lesson Plan Week Grid.',
    storageKeys: [WEEK_KEY],
    load: weekDay,
    evaluate: function (ctx) {
      var w = weekDay(ctx);
      if (!w) return { available: false, status: 'Nothing is written for today in the week plan.' };
      return { available: true, status: 'Written for ' + w.cells.length + (w.cells.length === 1 ? ' class' : ' classes') + ' today.' };
    },
    build: function (ctx) {
      var w = weekDay(ctx);
      if (!w) return { pages: [] };
      var blocks = [];
      w.cells.forEach(function (c) {
        if (has(c.name)) blocks.push({ type: 'h', level: 3, text: c.name });
        var kv = rows([['Topic', c.cell.topic], ['Objective', c.cell.objective], ['Standard', c.cell.standard], ['Do Now', c.cell.doNow]]);
        if (kv.length) blocks.push({ type: 'kv', rows: kv });
        var acts = String(c.cell.activities || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
        if (acts.length) blocks.push({ type: 'p', text: 'Activities' }, { type: 'list', items: acts });
        var more = rows([['Homework', c.cell.homework], ['Materials', c.cell.materials]]);
        if (more.length) blocks.push({ type: 'kv', rows: more });
      });
      return { pages: blocks.length ? [{ title: "Today's lesson plan", blocks: blocks }] : [] };
    }
  });

  /* ---- WG10: key contacts, proctor lists, class jobs, duties, who is on a trip, a blank attendance sheet ---- */

  var DIRECTORY_KEY = 'sdb_directory_v1';
  var TACG_KEY = 'tacg_cards_v1';
  var JOBS_KEY = 'cjc_v1';
  var DUTY_KEY = 'drb_roster_v1';
  var TRIP_LIST_KEY = 'gvb-field-trip:list';
  var TRIP_PREFIX = 'gvb-field-trip:data:';
  var CONTACT_TEXT = 80;

  function cleanLine(v, max) { return has(v) ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''; }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function isoOk(v) {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
    var p = v.split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return d.getUTCFullYear() === +p[0] && d.getUTCMonth() === +p[1] - 1 && d.getUTCDate() === +p[2];
  }
  var DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function dayName(iso) {
    var p = iso.split('-');
    return DAY_NAMES[new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay()];
  }
  /* The Monday on or before a date (a Sunday belongs to the week that just ended, as 097's weeks do). */
  function mondayOf(iso) {
    var back = (DAY_NAMES.indexOf(dayName(iso)) + 6) % 7;
    return isoPlus(iso, -back);
  }

  /* ---- key contacts: 075 Staff Directory ---- */

  /* 075 saves a bare array [{ id, name, room, ext, subject, email? }]. Returns [{ name, room, ext, subject }] sorted by
     name, a row with no name left out; the email is never printed. */
  function contacts(ctx) {
    var raw = ctx.read(DIRECTORY_KEY);
    if (!Array.isArray(raw)) return [];
    return raw.filter(function (p) { return isObj(p) && has(p.name); }).map(function (p) {
      return { name: cleanLine(p.name, CONTACT_TEXT), room: cleanLine(p.room, CONTACT_TEXT), ext: cleanLine(p.ext, CONTACT_TEXT), subject: cleanLine(p.subject, CONTACT_TEXT) };
    }).sort(function (a, b) {
      var x = a.name.toLowerCase(), y = b.name.toLowerCase();
      return x < y ? -1 : x > y ? 1 : 0;
    });
  }

  PS.register({
    id: 'key-contacts',
    title: 'Key contacts (staff directory)',
    sourceSlug: 'staff-directory-builder',
    setupHint: 'Add the people a sub may need to reach in Staff Directory Builder.',
    storageKeys: [DIRECTORY_KEY],
    load: function (ctx) { var c = contacts(ctx); return c.length ? c : null; },
    evaluate: function (ctx) {
      var n = contacts(ctx).length;
      if (!n) return { available: false, status: 'No staff directory saved yet.' };
      return { available: true, status: 'Saved (' + plural(n, 'person', 'people') + ').' };
    },
    build: function (ctx) {
      var rows = contacts(ctx).map(function (p) { return [p.name, p.room, p.ext, p.subject]; });
      var chunks = chunkRows(rows, PAGE_ROWS.contacts, [28, 14, 10, 22]);
      return { pages: chunks.map(function (chunk, k) {
        return { title: pageTitle('Key contacts', k, chunks.length), blocks: [{ type: 'table', head: ['Name', 'Room', 'Ext', 'Subject'], rows: chunk }] };
      }) };
    }
  });

  /* ---- proctor lists: 077 Testing Accommodations, one page per room that has a proctor ---- */

  var ROOM_STUDENTS = 60;

  /* 077 saves { roster: [name], types: [{ id, name }], assignments: { 'name|typeId': true }, notes, rooms?: [{ id, name,
     capacity, proctor, provides }], roomOf?: { name: roomId } }. Returns [{ room, proctor, students: [{ name, needs }] }] for
     each room with a proctor named, or null when the state has no room at all. A student is listed in the room roomOf puts
     them in, in roster order, with the accommodations ticked for them; the notes field is never read. */
  function proctorRooms(ctx) {
    var s = ctx.read(TACG_KEY);
    if (!isObj(s) || !Array.isArray(s.rooms)) return null;
    var types = Array.isArray(s.types) ? s.types.filter(function (t) { return isObj(t) && has(t.id) && has(t.name); }) : [];
    var assigned = isObj(s.assignments) ? s.assignments : {};
    var roomOf = isObj(s.roomOf) ? s.roomOf : {};
    var roster = Array.isArray(s.roster) ? s.roster.filter(has) : [];
    var rooms = s.rooms.filter(function (r) { return isObj(r) && has(r.id); });
    if (!rooms.length) return null;
    return rooms.filter(function (r) { return has(r.proctor); }).map(function (r) {
      var students = [];
      roster.forEach(function (n) {
        if (students.length >= ROOM_STUDENTS || roomOf[n] !== r.id) return;
        var needs = types.filter(function (t) { return !!assigned[n + '|' + t.id]; }).map(function (t) { return cleanLine(t.name, CONTACT_TEXT); });
        if (needs.length) students.push({ name: n.trim(), needs: needs });
      });
      return { room: has(r.name) ? cleanLine(r.name, CONTACT_TEXT) : 'Unnamed room', proctor: cleanLine(r.proctor, CONTACT_TEXT), students: students };
    });
  }

  PS.register({
    id: 'proctor-lists',
    title: 'Proctor lists (testing rooms)',
    sourceSlug: 'testing-accommodations-card-generator',
    setupHint: 'Add testing rooms with a proctor each, and place students, in Testing Accommodations Card Generator.',
    storageKeys: [TACG_KEY],
    load: proctorRooms,
    evaluate: function (ctx) {
      var rooms = proctorRooms(ctx);
      if (rooms === null) return { available: false, status: 'No testing rooms saved yet.' };
      if (!rooms.length) return { available: false, status: 'No testing room has a proctor named yet.' };
      return { available: true, status: 'Saved (' + plural(rooms.length, 'room', 'rooms') + ' with a proctor).' };
    },
    build: function (ctx) {
      var rooms = proctorRooms(ctx) || [], pages = [];
      rooms.forEach(function (r) {
        var rows = r.students.map(function (st) { return [st.name, st.needs.join(', '), '']; });
        var chunks = rows.length ? chunkRows(rows, PAGE_ROWS.proctor, [26, 36, 0]) : [[]];
        chunks.forEach(function (chunk, k) {
          var blocks = [{ type: 'h', level: 3, text: r.room + ' — proctor: ' + r.proctor + (k ? ' (continued)' : '') }, { type: 'p', text: 'Test / date: ______________________' }];
          if (rows.length) {
            blocks.push({ type: 'table', head: ['Student', 'Accommodations', 'Present'], rows: chunk });
            if (k === chunks.length - 1) blocks.push({ type: 'note', text: plural(rows.length, 'student', 'students') + ' placed in this room.' });
          } else {
            blocks.push({ type: 'p', text: 'No student is placed in this room yet.' });
          }
          pages.push({ title: pageTitle('Proctor list', k, chunks.length), blocks: blocks });
        });
      });
      return { pages: pages };
    }
  });

  /* ---- this week's class jobs: 097 Class Jobs Chart ---- */

  /* 097 saves through Store ({ v: 1, data: { current, classes: { <name>: { students: [{ id, name }], jobs: [{ id, title }],
     cadence?, weeks: [{ monday, assign: { jobId: [studentId] } }] } } } }). A weekly class's draw is the week whose `monday`
     is the Monday of ctx.todayISO; a daily class (cadence 'day') keeps the school day it drew in the same field, so it is
     the draw for ctx.todayISO itself. Returns [{ name, rows: [[job, students]] }] for the classes that have one. */
  function classJobs(ctx) {
    var raw = ctx.read(JOBS_KEY);
    var doc = isObj(raw) && isObj(raw.data) ? raw.data : raw;
    var iso = ctx.todayISO;
    if (!isObj(doc) || !isObj(doc.classes) || !isoOk(iso)) return [];
    var monday = mondayOf(iso), out = [];
    Object.keys(doc.classes).forEach(function (name) {
      var c = doc.classes[name];
      if (!isObj(c) || !Array.isArray(c.weeks) || !Array.isArray(c.jobs)) return;
      var want = c.cadence === 'day' ? iso : monday, wk = null;
      c.weeks.forEach(function (w) { if (!wk && isObj(w) && w.monday === want && isObj(w.assign)) wk = w; });
      if (!wk) return;
      var names = {};
      (Array.isArray(c.students) ? c.students : []).forEach(function (st) { if (isObj(st) && has(st.id) && has(st.name)) names[st.id] = st.name.trim(); });
      var rows = c.jobs.filter(function (j) { return isObj(j) && has(j.id) && has(j.title); }).map(function (j) {
        var ids = Array.isArray(wk.assign[j.id]) ? wk.assign[j.id] : [];
        return [cleanLine(j.title, CONTACT_TEXT), ids.map(function (id) { return names[id] || ''; }).filter(Boolean).join(', ')];
      });
      if (rows.length) out.push({ name: cleanLine(name, CONTACT_TEXT), daily: c.cadence === 'day', rows: rows });
    });
    return out;
  }

  PS.register({
    id: 'class-jobs-week',
    title: "This week's class jobs",
    sourceSlug: 'class-jobs-chart',
    setupHint: 'Draw this week’s jobs in Class Jobs Chart.',
    storageKeys: [JOBS_KEY],
    load: classJobs,
    evaluate: function (ctx) {
      var c = classJobs(ctx);
      if (!c.length) return { available: false, status: 'No class has jobs drawn for this week.' };
      return { available: true, status: 'Drawn for ' + plural(c.length, 'class', 'classes') + '.' };
    },
    build: function (ctx) {
      var c = classJobs(ctx);
      var blocks = [];
      c.forEach(function (cl) {
        blocks.push({ type: 'h', level: 3, text: cl.name + (cl.daily ? ' (today)' : '') });
        blocks.push({ type: 'table', head: ['Job', 'Students'], rows: cl.rows });
      });
      return { pages: blocks.length ? [{ title: "This week's class jobs", blocks: blocks }] : [] };
    }
  });

  /* ---- today's duties: 058 Duty Roster Builder ---- */

  var DUTY_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

  /* 058 saves { staff, duties: [{ id, name }], assignments: { 'dutyId|Monday': staffName }, weeks, weekOverrides: { '2':
     { 'dutyId|Monday': name } } }. Week 1 is `assignments`; every later week is the week before it with each person moved
     one duty down (the last duty wraps to the first), day by day, and then that week's hand edits on top, an edit to ''
     taking the cell empty. This is 058's own rule (derivedGrid / weekGrid), read here and never written. Returns
     { day, weeks, rows: [[duty, week 1, week 2...]] } for the weekday of ctx.todayISO, or null on a weekend or when nobody
     is on a duty that day. */
  function dutiesToday(ctx) {
    var raw = ctx.read(DUTY_KEY);
    if (!isObj(raw) || !Array.isArray(raw.duties) || !isoOk(ctx.todayISO)) return null;
    var day = dayName(ctx.todayISO);
    if (DUTY_DAYS.indexOf(day) < 0) return null;
    var duties = raw.duties.filter(function (d) { return isObj(d) && has(d.id) && has(d.name); });
    if (!duties.length) return null;
    var weeks = parseInt(raw.weeks, 10);
    weeks = weeks >= 1 && weeks <= 6 ? weeks : 4;
    var base = isObj(raw.assignments) ? raw.assignments : {};
    var over = isObj(raw.weekOverrides) ? raw.weekOverrides : {};
    var grids = [base];
    for (var n = 2; n <= weeks; n++) {
      var prev = grids[n - 2], g = {};
      duties.forEach(function (d, i) {
        var to = duties[(i + 1) % duties.length];
        DUTY_DAYS.forEach(function (dy) { var who = prev[d.id + '|' + dy]; if (has(who)) g[to.id + '|' + dy] = who; });
      });
      var edits = isObj(over[String(n)]) ? over[String(n)] : {};
      Object.keys(edits).forEach(function (k) { if (has(edits[k])) g[k] = edits[k]; else delete g[k]; });
      grids.push(g);
    }
    var any = false;
    var rows = duties.map(function (d) {
      var row = [cleanLine(d.name, CONTACT_TEXT)];
      grids.forEach(function (g) { var who = g[d.id + '|' + day]; if (has(who)) { any = true; row.push(cleanLine(who, CONTACT_TEXT)); } else row.push(''); });
      return row;
    });
    return any ? { day: day, weeks: weeks, rows: rows } : null;
  }

  PS.register({
    id: 'duties-today',
    title: "Today's duties",
    sourceSlug: 'duty-roster-builder',
    setupHint: 'Fill in the duty grid in Duty Roster Builder.',
    storageKeys: [DUTY_KEY],
    load: dutiesToday,
    evaluate: function (ctx) {
      if (isoOk(ctx.todayISO) && DUTY_DAYS.indexOf(dayName(ctx.todayISO)) < 0) return { available: false, status: 'Duties are Monday to Friday; today is ' + dayName(ctx.todayISO) + '.' };
      var d = dutiesToday(ctx);
      if (!d) return { available: false, status: 'Nobody is assigned a duty today in Duty Roster Builder.' };
      return { available: true, status: 'Saved (' + plural(d.rows.length, 'duty', 'duties') + ', ' + d.day + ').' };
    },
    build: function (ctx) {
      var d = dutiesToday(ctx);
      if (!d) return { pages: [] };
      var head = ['Duty'];
      for (var n = 1; n <= d.weeks; n++) head.push('Week ' + n);
      return { pages: [{ title: "Today's duties", blocks: [
        { type: 'h', level: 3, text: d.day },
        { type: 'table', head: head, rows: d.rows },
        { type: 'note', text: 'Duty Roster Builder numbers weeks, not dates: find this week’s column.' }
      ] }] };
    }
  });

  /* ---- who is on a trip today: 043 Field Trip Permission Slip ---- */

  var TRIP_STUDENTS = 200;

  /* 043 keeps its trip names in gvb-field-trip:list and each trip in gvb-field-trip:data:<name> as { destination,
     tripStartDate, tripEndDate, collected: { <student>: { returned, payment } } }. A trip is today's when
     tripStartDate <= ctx.todayISO <= tripEndDate (a blank end date is the start date). Only the students whose slip is
     returned are listed, in alphabetical order; payment is never read. Returns [{ name, destination, students }] in the
     list's order, read through ctx.readPrefix, or [] when the page gave none. */
  function tripsToday(ctx) {
    if (typeof ctx.readPrefix !== 'function' || !isoOk(ctx.todayISO)) return [];
    var names = ctx.read(TRIP_LIST_KEY);
    var data = ctx.readPrefix(TRIP_PREFIX);
    if (!Array.isArray(names) || !isObj(data)) return [];
    var out = [];
    names.forEach(function (name) {
      var t = has(name) && Object.prototype.hasOwnProperty.call(data, name) ? data[name] : null;
      if (!isObj(t) || !isoOk(t.tripStartDate)) return;
      var end = isoOk(t.tripEndDate) ? t.tripEndDate : t.tripStartDate;
      if (t.tripStartDate > ctx.todayISO || ctx.todayISO > end) return;
      var col = isObj(t.collected) ? t.collected : {};
      var students = Object.keys(col).filter(function (n) { return has(n) && isObj(col[n]) && col[n].returned === true; })
        .map(function (n) { return n.trim(); }).sort(function (a, b) { a = a.toLowerCase(); b = b.toLowerCase(); return a < b ? -1 : a > b ? 1 : 0; }).slice(0, TRIP_STUDENTS);
      out.push({ name: cleanLine(name, CONTACT_TEXT), destination: cleanLine(t.destination, 160), students: students });
    });
    return out;
  }

  PS.register({
    id: 'trip-today',
    title: 'Who is on a trip today',
    sourceSlug: 'field-trip-permission-slip',
    setupHint: 'Set the trip dates and tick returned slips in Field Trip Permission Slip Generator.',
    storageKeys: [TRIP_LIST_KEY],
    storagePrefixes: [TRIP_PREFIX],
    load: function (ctx) { var t = tripsToday(ctx); return t.length ? t : null; },
    evaluate: function (ctx) {
      var t = tripsToday(ctx);
      if (!t.length) return { available: false, status: 'No saved trip is happening today.' };
      return { available: true, status: plural(t.length, 'trip', 'trips') + ' today.' };
    },
    build: function (ctx) {
      var t = tripsToday(ctx);
      var pages = [], blocks = null, used = 0, budget = PAGE_ROWS.trip;
      function fresh() { var pg = { title: '', blocks: [] }; blocks = pg.blocks; used = 0; pages.push(pg); }
      t.forEach(function (trip) {
        var rest = trip.students.map(function (n) { return [n]; }), first = true;
        var named = !!(trip.destination && trip.name !== trip.destination);
        var headUnits = 2 + (named ? 1 : 0);
        do {
          if (!blocks || used + headUnits + 2 > budget) fresh();
          var n = rest.length ? rowsThatFit(rest, budget - used - headUnits - 1, [70]) : 0;
          blocks.push({ type: 'h', level: 3, text: (trip.destination || trip.name) + (first ? '' : ' (continued)') });
          if (named) blocks.push({ type: 'note', text: trip.name });
          used += headUnits;
          if (!trip.students.length) {
            blocks.push({ type: 'p', text: 'No returned slips marked yet.' });
            used += 1;
            break;
          }
          blocks.push({ type: 'list', items: rest.slice(0, n).map(function (r) { return r[0]; }) });
          used += rest.slice(0, n).reduce(function (sum, r) { return sum + rowUnits(r, [70]); }, 0);
          rest = rest.slice(n);
          first = false;
          if (!rest.length) { blocks.push({ type: 'note', text: plural(trip.students.length, 'student', 'students') + ' with a returned slip.' }); used += 1; }
          else fresh();
        } while (rest.length);
      });
      pages.forEach(function (p, k) { p.title = pageTitle('On a trip today', k, pages.length); });
      return { pages: pages };
    }
  });

  /* ---- a blank attendance sheet per class (123's columns; nothing of 123's is read) ---- */

  PS.register({
    id: 'attendance-blank',
    title: 'Blank attendance sheet (a page per class)',
    sourceSlug: 'class-roster-hub',
    setupHint: 'Add your classes in Class Roster Hub.',
    storageKeys: [ROSTERS_KEY, RECORDS_KEY],
    evaluate: function (ctx) {
      var n = rosterLists(ctx).length;
      if (!n) return { available: false, status: 'No rosters saved yet.' };
      return { available: true, status: 'Saved (' + plural(n, 'class', 'classes') + ').' };
    },
    build: function (ctx) {
      var pages = [];
      rosterLists(ctx).forEach(function (r) {
        var chunks = chunkRows(r.names.map(function (nm) { return [nm]; }), PAGE_ROWS.attendance, [36]);
        chunks.forEach(function (chunk, k) {
          pages.push({ title: 'Attendance: ' + r.name + (chunks.length > 1 ? ' (' + (k + 1) + ')' : ''), blocks: [
            { type: 'p', text: 'Date: ______________   P present, A absent, T tardy, E excused; lunch Hot, Cold, Bag.' },
            { type: 'table', head: ['Student', 'P', 'A', 'T', 'E', 'Hot', 'Cold', 'Bag'], rows: chunk.map(function (row) { return [row[0], '', '', '', '', '', '', '']; }) }
          ] });
        });
      });
      return { pages: pages };
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
