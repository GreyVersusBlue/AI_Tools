// providers.test.mjs — the sections 090 Packet Builder starts with (Path 10 P1 step 3):
// each provider against saved-state fixtures (nothing, broken, whole), what it prints, and the
// registry contract: the keys the providers read are 090's `reads` in _shared/tool-registry.js, each
// is a key its source tool's row declares, and each source tool is a page that exists.
// Then the same checks against deliberate breaks of providers.js (MUTANTS): each must turn a check red.
//
//   node Tools/packet-builder/test/providers.test.mjs   (or: npm run test:packet-providers)
//
// Pure: the three scripts run in a vm context, and nothing reads storage or the clock.

if (!process.env.TZ) process.env.TZ = 'America/New_York';

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.join(here, '..', '..', '..');
const rd = f => fs.readFileSync(path.join(site, f), 'utf8');
const SECTIONS = rd('Tools/packet-builder/sections.js');
const PROVIDERS = rd('Tools/packet-builder/providers.js');
const SCHOOLDAY = rd('_shared/school-day.js');
const SEATREAD = rd('_shared/seating-read.js');
const LESSONWEEK = rd('Tools/lesson-plan-week-grid/lpw-core.js');
const REGISTRY = rd('_shared/tool-registry.js');

function load(providersSrc) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(SECTIONS, ctx);
  vm.runInContext(SCHOOLDAY, ctx);
  vm.runInContext(SEATREAD, ctx);
  vm.runInContext(LESSONWEEK, ctx);
  vm.runInContext(providersSrc, ctx);
  return ctx.window;
}
function loadRegistry() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(REGISTRY, ctx);
  return ctx.window.ToolRegistry;
}

const STANDING = {
  teacherName: 'Ms. Example', roomNumber: '214', rosterLocation: 'Blue folder', periods: [{ label: '1', time: '8:00-8:50' }],
  fireRoute: 'East door', lockdownProcedure: 'Lights off', medicalAlerts: 'None', phoneNurse: '555-0100', behaviorCustom: 'Be kind.'
};
const HALL = { sets: { 'Period 1': { destinations: [{ label: 'Restroom', overtimeMin: 5, requiresNote: false }, { label: 'Office', overtimeMin: 10, requiresNote: true }], oneOutAtATime: true, weeklyBudget: 4 } } };
const CAL = {
  __v: 2, meta: { start: '2026-08-17', end: '2027-06-04', yearLabel: '2026-27' },
  dayTypes: [{ id: 'nosc', label: 'No school', noSchool: true }, { id: 'half', label: 'Half day', half: true }],
  days: { '2026-10-30': { types: ['nosc'], label: 'Staff day' }, '2026-11-04': { types: ['half'] } }
};
const ROSTERS = { 'Period 1': ['Ann Lee', 'Bo Ray', ''], 'Period 2': ['Cy Day'], 'Bad': 'x' };
const RECORDS = { version: 1, rosters: { 'Period 1': { students: [{ name: 'Ann Lee', preferred: 'Annie' }, { name: 'Bo Ray', preferred: '' }] } } };

const CHART = {
  active: 's1', mirror: false, numbered: true,
  sections: [
    { id: 's1', name: 'Period 1', students: [{ id: 'a', name: 'Ann Lee', note: 'SECRET NOTE', flag: 'x' }, { id: 'b', name: 'Bo Ray' }],
      desks: [{ id: 'd1', x: 100, y: 100, rot: 0 }, { id: 'd2', x: 300, y: 100, rot: 0 }, { id: 'd3', x: 500, y: 100, rot: 90 }], assign: { d1: 'a', d2: 'b' } },
    { id: 's2', name: 'Empty room', students: [], desks: [], assign: {} },
    { id: 's3', name: 'Period 3', students: [], desks: [{ id: 'e1', x: 0, y: 0, rot: 0 }], assign: {} }
  ]
};

const BEHAVIOR = { sets: { 'Period 1': { tags: [{ label: 'On task', delta: 1 }, { label: 'Calling out', delta: -1 }] } } };
const PROMPTS = Array.from({ length: 14 }, (_, i) => ({ text: 'Prompt ' + (i + 1) }));
const LAST = { dates: ['2026-10-29', '2026-10-30'] };
const HISTORY = [{ date: '2026-10-29', lessonTitle: 'Fall of Rome', overviewText: 'Watch the video', scheduleText: '', materialsNote: 'Worksheet A' }, { date: '2026-10-30', lessonTitle: '', overviewText: '' }, { date: '2026-09-01', lessonTitle: 'Old' }];

const SLIP = { v: 2, currentId: 'b', sets: [{ id: 'a', name: 'General', prompts: [{ id: '1', text: 'What worked?' }] }, { id: 'b', name: 'Lab day', prompts: [{ id: '2', text: 'Did the lab run?' }, { id: '3', text: '  ' }, { id: '4', text: 'Who stayed late?' }] }] };

// WG10 fixtures: 2026-10-29 is a Thursday, its Monday 2026-10-26, 2026-10-31 a Saturday.
const DIRECTORY = [{ id: '1', name: 'Zed Wu', room: '101', ext: '201', subject: 'Math', email: 'zed@school.example' }, { id: '2', name: 'amy Ng', room: '102', ext: '202', subject: 'Art' }, { id: '3', name: '  ', room: '9' }, 'x'];
const TACG = {
  roster: ['Ann Lee', 'Bo Ray', 'Cy Day', 'Di Fox'], types: [{ id: 't1', name: 'Extended time' }, { id: 't2', name: 'Read aloud' }],
  assignments: { 'Ann Lee|t1': true, 'Ann Lee|t2': true, 'Bo Ray|t1': true, 'Cy Day|t2': true }, notes: { 'Ann Lee': 'SECRET NOTE' },
  rooms: [{ id: 'r1', name: 'Room 12', capacity: 5, proctor: 'Ms. Lee', provides: ['t1', 't2'] }, { id: 'r2', name: 'Library', proctor: '  ' }, { id: 'r3', name: 'Gym', proctor: 'Mr. Oh' }],
  roomOf: { 'Ann Lee': 'r1', 'Bo Ray': 'r1', 'Cy Day': 'r3', 'Di Fox': 'r1' }
};
const JOBS = { v: 1, data: { current: 'P1', classes: {
  P1: { students: [{ id: 's1', name: 'Ann' }, { id: 's2', name: 'Bo' }], jobs: [{ id: 'j1', title: 'Line leader' }, { id: 'j2', title: 'Door' }],
    weeks: [{ monday: '2026-10-26', assign: { j1: ['s1'], j2: ['s2', 's1', 's9'] } }, { monday: '2026-10-19', assign: { j1: ['s2'] } }] },
  Daily: { cadence: 'day', students: [{ id: 'a', name: 'Cy' }], jobs: [{ id: 'k', title: 'Pass papers' }], weeks: [{ monday: '2026-10-29', assign: { k: ['a'] } }] },
  Old: { students: [], jobs: [{ id: 'x', title: 'Old job' }], weeks: [{ monday: '2026-10-19', assign: {} }] }
} } };
const DUTIES = { staff: ['Amy', 'Ben', 'Cal'], duties: [{ id: 'd1', name: 'Hallway' }, { id: 'd2', name: 'Cafeteria' }, { id: 'd3', name: 'Bus loop' }],
  assignments: { 'd1|Thursday': 'Amy', 'd2|Thursday': 'Ben', 'd3|Thursday': 'Cal', 'd1|Monday': 'Zed' }, weeks: 3, weekOverrides: { '3': { 'd2|Thursday': 'Dee' } } };
const TRIPS = {
  'gvb-field-trip:list': ['Zoo', 'Museum', 'Old'],
  'gvb-field-trip:data:Zoo': { destination: 'City Zoo', tripStartDate: '2026-10-28', tripEndDate: '2026-10-30', collected: { 'Cy Day': { returned: true, payment: 'paid' }, 'Ann Lee': { returned: true, payment: 'unpaid' }, 'Bo Ray': { returned: false, payment: 'paid' } } },
  'gvb-field-trip:data:Museum': { destination: 'Art Museum', tripStartDate: '2026-10-29', tripEndDate: '', collected: { 'Di Fox': { returned: true } } },
  'gvb-field-trip:data:Old': { destination: 'Old Fort', tripStartDate: '2026-09-01', tripEndDate: '2026-09-02', collected: { 'Eve Fox': { returned: true } } },
  'gvb-field-trip:data:Orphan': { destination: 'Orphan Hill', tripStartDate: '2026-10-29', collected: { 'Eve Fox': { returned: true } } }
};

const plain = v => JSON.parse(JSON.stringify(v));
const ctxOf = (W, data) => ({ read: k => (k in data ? plain(data[k]) : undefined), readPrefix: p => Object.fromEntries(Object.keys(data).filter(k => k.startsWith(p) && k.length > p.length).map(k => [k.slice(p.length), plain(data[k])])), todayISO: '2026-10-29', SchoolDay: W.SchoolDay, SeatingRead: W.SeatingRead, LessonWeek: W.LessonWeek });

function checks(W, REG) {
  const PS = W.PacketSections;
  const out = [];
  const t = (name, fn) => { let ok = false, msg = ''; try { ok = fn() === true; } catch (e) { msg = e.message; } out.push({ name, ok, msg }); };
  const html = (id, data, today) => { const b = PS.build([id], { ...ctxOf(W, data), ...(today ? { todayISO: today } : {}) }); return PS.toHtml(b.sections); };
  const ev = (id, data) => PS.evaluate(ctxOf(W, data)).find(e => e.id === id);

  t('the nineteen sections are registered, in this order', () => PS.ids().join() === 'sub-plan,emergency-info,hall-pass-log,school-calendar,class-rosters,seating,behavior-plan,exit-ticket,sub-plan-days,do-now,sub-feedback,daily-agenda,week-plan,key-contacts,proctor-lists,class-jobs-week,duties-today,trip-today,attendance-blank');
  t('nothing saved: every section is unavailable', () => PS.evaluate(ctxOf(W, {})).every(e => !e.available && e.status.length > 0));
  t('a broken value reads as nothing saved', () => PS.evaluate(ctxOf(W, {
    'subPlanBuilder.standingDetails.v1': 'x', 'hall-pass-log-sections': [], 'scv_calendar_v1': { meta: 1 }, 'np_rosters': 7, 'crh_students_v1': 'x',
    'behavior-points-tracker-sections': 'x', 'gvb-exit-ticket:customPrompts': 7, 'subPlanBuilder.lastAbsence.v1': 'x', 'subPlanBuilder.history.v1': 'x', 'seating-chart-v1': 'x', snfs_slip_v1: 'x', 'daily-agenda': 'x', 'lesson-week-grid': 'x',
    sdb_directory_v1: 'x', tacg_cards_v1: 7, cjc_v1: 'x', drb_roster_v1: 'x', 'gvb-field-trip:list': 'x', 'gvb-field-trip:data:Zoo': 'x'
  })).every(e => !e.available));

  // the registry contract
  const reads = new Set(REG.bySlug('packet-builder').reads);
  const keys = new Set([...PS.storageKeys(), ...PS.storagePrefixes()]);
  t("the providers' keys and key prefixes are exactly packet-builder's `reads` in the tool registry", () => [...keys].sort().join() === [...reads].sort().join());
  t("each provider's keys are declared by its source tool's row", () => PS.list().every(p => {
    const row = REG.bySlug(p.sourceSlug);
    if (!row) return false;
    const have = new Set([].concat((row.keys || []).map(k => k.k), row.writes || [], row.reads || []));
    const pre = new Set((row.prefixes || []).map(x => x.p));
    return p.storageKeys.every(k => have.has(k)) && p.storagePrefixes.every(x => pre.has(x));
  }));
  t("each provider's source tool is a page that exists", () => PS.list().every(p => {
    const row = REG.bySlug(p.sourceSlug);
    return !!row && fs.existsSync(path.join(site, decodeURIComponent(row.file)));
  }));
  t('every provider has a setup hint', () => PS.list().every(p => p.setupHint.length > 10));
  t("the layout and presets keys are declared on packet-builder's row", () => {
    const k = REG.bySlug('packet-builder').keys.map(x => x.k);
    return k.includes(PS.LAYOUT_KEY) && k.includes(PS.PRESETS_KEY);
  });
  t("packet-builder's layout and presets are not student data", () => REG.bySlug('packet-builder').keys.every(k => !k.student));

  // sub plan and emergency
  t('sub plan: whole details are available and print the fields', () => {
    const d = { 'subPlanBuilder.standingDetails.v1': STANDING };
    const h = html('sub-plan', d);
    return ev('sub-plan', d).available && h.includes('Ms. Example') && h.includes('214') && h.includes('8:00-8:50') && h.includes('Be kind.') && h.includes('555-0100');
  });
  t('sub plan: empty details are unavailable, not a blank page', () => !ev('sub-plan', { 'subPlanBuilder.standingDetails.v1': {} }).available);
  t('sub plan: a blank field is left out', () => !html('sub-plan', { 'subPlanBuilder.standingDetails.v1': { teacherName: 'X', roomNumber: '  ' } }).includes('Room'));
  t('emergency: fire route, lockdown and medical alerts print', () => {
    const h = html('emergency-info', { 'subPlanBuilder.standingDetails.v1': STANDING });
    return h.includes('East door') && h.includes('Lights off') && h.includes('None') && !h.includes('Ms. Example');
  });
  t('emergency: details with no emergency fields are unavailable', () => !ev('emergency-info', { 'subPlanBuilder.standingDetails.v1': { teacherName: 'X' } }).available);

  // hall pass
  t('hall pass: destinations, limits and rules print', () => {
    const h = html('hall-pass-log', { 'hall-pass-log-sections': HALL });
    return h.includes('Restroom') && h.includes('5 min') && h.includes('Yes') && h.includes('Only one student out') && h.includes('Weekly pass budget: 4');
  });
  t('hall pass: a section name shows only with more than one', () => {
    const two = { sets: { A: HALL.sets['Period 1'], B: HALL.sets['Period 1'] } };
    return html('hall-pass-log', { 'hall-pass-log-sections': two }).includes('<h3 class="pb-h">A</h3>') && !html('hall-pass-log', { 'hall-pass-log-sections': HALL }).includes('Period 1');
  });
  t('hall pass: the pass log itself is never read', () => PS.list().find(p => p.id === 'hall-pass-log').storageKeys.join() === 'hall-pass-log-sections');
  t('hall pass: no sections is unavailable', () => !ev('hall-pass-log', { 'hall-pass-log-sections': { sets: {} } }).available);

  // calendar
  t('calendar: needs the calendar and SchoolDay', () => ev('school-calendar', { scv_calendar_v1: CAL }).available && !PS.build(['school-calendar'], { read: k => (k === 'scv_calendar_v1' ? CAL : undefined), todayISO: '2026-10-29', SchoolDay: null }).sections.length);
  t('calendar: today is described by SchoolDay', () => html('school-calendar', { scv_calendar_v1: CAL }).includes('2026-10-29: A school day'));
  t('calendar: a no-school day and a half day in the next four weeks are listed, an ordinary one is not', () => {
    const h = html('school-calendar', { scv_calendar_v1: CAL });
    return h.includes('2026-10-30') && h.includes('Staff day') && h.includes('2026-11-04') && h.includes('Half day') && !h.includes('2026-11-02');
  });
  t('calendar: a day three weeks ahead is listed', () => html('school-calendar', { scv_calendar_v1: { ...CAL, days: { ...CAL.days, '2026-11-19': { types: ['nosc'] } } } }).includes('2026-11-19'));
  t('calendar: a day past four weeks is not listed', () => !html('school-calendar', { scv_calendar_v1: { ...CAL, days: { ...CAL.days, '2026-12-01': { types: ['nosc'] } } } }).includes('2026-12-01'));
  t('calendar: the status names the year', () => ev('school-calendar', { scv_calendar_v1: CAL }).status.includes('2026-27'));

  // rosters
  t('rosters: one page per class, preferred names win, blanks go', () => {
    const b = PS.build(['class-rosters'], ctxOf(W, { np_rosters: ROSTERS, crh_students_v1: RECORDS }));
    const pages = b.sections[0].pages;
    const h = PS.toHtml(b.sections);
    return pages.length === 2 && h.includes('Annie') && !h.includes('Ann Lee') && h.includes('Bo Ray') && h.includes('Cy Day') && !h.includes('Bad');
  });
  t('rosters: a class of 90 runs over four pages and numbers straight through', () => {
    const big = { C: Array.from({ length: 90 }, (_, i) => 'S' + i) };
    const pages = PS.build(['class-rosters'], ctxOf(W, { np_rosters: big })).sections[0].pages;
    return pages.length === 4 && pages[3].blocks[0].rows[0][0] === '79' && pages[0].title === 'C (1)' && pages[0].blocks[0].rows.length === 26;
  });
  t('rosters: works without the preferred-name sidecar', () => html('class-rosters', { np_rosters: ROSTERS }).includes('Ann Lee'));
  t('rosters: all-empty rosters are unavailable', () => !ev('class-rosters', { np_rosters: { A: [], B: ['  '] } }).available);

  // seating
  t('seating: a chart with desks is available and the status counts classes with desks', () => { const e = ev('seating', { 'seating-chart-v1': CHART }); return e.available && e.status.includes('2 classes'); });
  t('seating: no chart, no sections and a broken chart are unavailable', () => [undefined, {}, { sections: [] }, { sections: [{ desks: [] }] }, 'x', { sections: 4 }].every(v => !ev('seating', v === undefined ? {} : { 'seating-chart-v1': v }).available));
  t('seating: without the reader the section is unavailable', () => !PS.evaluate({ read: k => (k === 'seating-chart-v1' ? plain(CHART) : undefined), todayISO: '2026-10-29' }).find(e => e.id === 'seating').available);
  t('seating: one page per class that has a desk, named for the class', () => {
    const pages = PS.build(['seating'], ctxOf(W, { 'seating-chart-v1': CHART })).sections[0].pages;
    return pages.length === 2 && pages[0].title === 'Seating: Period 1' && pages[1].title === 'Seating: Period 3';
  });
  t('seating: the page draws every desk, the seated names and FRONT OF ROOM', () => {
    const h = html('seating', { 'seating-chart-v1': CHART });
    return (h.match(/<rect [^>]*rx="6"/g) || []).length === 4 && h.includes('>Ann Lee<') && h.includes('>Bo Ray<') && h.includes('FRONT OF ROOM') && h.includes('viewBox="');
  });
  t('seating: a turned desk is rotated about its centre', () => html('seating', { 'seating-chart-v1': CHART }).includes('rotate(90 553 135)'));
  t('seating: the count line says how many are seated', () => html('seating', { 'seating-chart-v1': CHART }).includes('2 of 2 students seated'));
  t("seating: a student's note and flag are never printed", () => !/SECRET NOTE/.test(html('seating', { 'seating-chart-v1': CHART })));
  t('seating: numbered desks show their number, unnumbered do not', () => {
    const off = html('seating', { 'seating-chart-v1': { ...CHART, numbered: false } });
    return html('seating', { 'seating-chart-v1': CHART }).includes('font-size="11">3<') && !off.includes('font-size="11">3<');
  });
  t('seating: mirroring moves Ann (left) to the right of Bo', () => {
    const xOf = (h, n) => +h.match(new RegExp('<text x="([\\d.]+)"[^>]*>' + n + '<'))[1];
    const at = h => xOf(h, 'Ann Lee') < xOf(h, 'Bo Ray');
    return at(html('seating', { 'seating-chart-v1': CHART })) && !at(html('seating', { 'seating-chart-v1': { ...CHART, mirror: true } }));
  });
  t('seating: a long name is made smaller, not cut', () => {
    const long = { ...CHART, sections: [{ ...CHART.sections[0], students: [{ id: 'a', name: 'Maximiliano Bartholomew Smith' }], assign: { d1: 'a' } }] };
    const h = html('seating', { 'seating-chart-v1': long });
    const m = h.match(/font-size="(\d+)">Maximiliano/);
    return !!m && +m[1] < 15 && +m[1] >= 8;
  });
  t('seating: a name with markup is text, in the drawing too', () => {
    const bad = { ...CHART, sections: [{ ...CHART.sections[0], name: '<b>x</b>', students: [{ id: 'a', name: '<img src=x onerror=1>' }] }] };
    return !/<img|<b>/i.test(html('seating', { 'seating-chart-v1': bad }));
  });
  t('seating: the drawing is ink-safe (black on white, no colour)', () => !/#[0-9a-f]{3,6}/i.test(html('seating', { 'seating-chart-v1': CHART }).replace(/#(000|fff)\b/gi, '')));

  // behavior plan
  t('behavior: the chip list prints with signed points', () => {
    const h = html('behavior-plan', { 'behavior-points-tracker-sections': BEHAVIOR });
    return h.includes('On task') && h.includes('+1') && h.includes('Calling out') && h.includes('>-1<');
  });
  t('behavior: no sections is unavailable; two sections name themselves', () => {
    const two = { sets: { A: BEHAVIOR.sets['Period 1'], B: BEHAVIOR.sets['Period 1'] } };
    return !ev('behavior-plan', { 'behavior-points-tracker-sections': { sets: {} } }).available && html('behavior-plan', { 'behavior-points-tracker-sections': two }).includes('<h3 class="pb-h">A</h3>');
  });
  t('behavior: a section with no behaviors says so', () => html('behavior-plan', { 'behavior-points-tracker-sections': { sets: { A: { tags: [] } } } }).includes('No behaviors configured.'));

  // do-now prompts from the question bank
  const Q = (id, prompt, tags, answer) => ({ id, prompt, answer: answer || 'SECRET', tags });
  const BANK = { v: 1, data: { schema: 1, questions: [Q('a', 'Name two causes of the war.', ['do-now']), Q('b', 'Not for the opener', ['unit 3']), Q('c', 'List three things you know about <fractions>.', ['Unit 2', ' Do Now ']), Q('d', 'Snake', ['do_now']), Q('e', '  ', ['do-now'])] } };
  t('do-now: only questions tagged do-now, any case, space or underscore', () => PS.load('do-now', ctxOf(W, { 'gvb-question-bank': BANK })).map(x => x.id).join() === 'a,c,d');
  t('do-now: a bare bank (no envelope) is read too', () => PS.load('do-now', ctxOf(W, { 'gvb-question-bank': BANK.data })).length === 3);
  t('do-now: nothing tagged, no bank or a broken bank is unavailable', () => [undefined, 7, { questions: 'x' }, { data: { questions: [Q('b', 'x', ['unit'])] } }, { questions: [{ prompt: 'x', tags: 'do-now' }] }].every(v => !ev('do-now', v === undefined ? {} : { 'gvb-question-bank': v }).available));
  t('do-now: the page lists the prompts, escaped, and never an answer', () => { const h = html('do-now', { 'gvb-question-bank': BANK }); return h.includes('Name two causes') && h.includes('&lt;fractions&gt;') && !h.includes('<fractions>') && !h.includes('SECRET') && !h.includes('Not for the opener'); });
  t('do-now: at most forty prompts, each clipped to 300 characters', () => { const many = { questions: Array.from({ length: 60 }, (_, i) => Q('q' + i, 'x'.repeat(500), ['do-now'])) }; const l = PS.load('do-now', ctxOf(W, { 'gvb-question-bank': many })); return l.length === 40 && l[0].prompt.length === 300; });
  t('do-now: status counts the prompts', () => ev('do-now', { 'gvb-question-bank': BANK }).status.includes('3 prompts'));

  // exit ticket prompts
  t('exit ticket: the first twelve prompts print and the rest do not', () => {
    const h = html('exit-ticket', { 'gvb-exit-ticket:customPrompts': PROMPTS });
    return h.includes('Prompt 12<') && !h.includes('Prompt 13') && h.includes('does not remember which');
  });
  t('exit ticket: blank prompts do not count', () => !ev('exit-ticket', { 'gvb-exit-ticket:customPrompts': [{ text: ' ' }] }).available && !ev('exit-ticket', { 'gvb-exit-ticket:customPrompts': [{}] }).available && ev('exit-ticket', { 'gvb-exit-ticket:customPrompts': [{ text: 'x' }] }).status.includes('1 custom prompt)'));

  // lessons for the last absence
  t('lessons: one page per absence day that has a plan with something in it', () => {
    const b = PS.build(['sub-plan-days'], ctxOf(W, { 'subPlanBuilder.lastAbsence.v1': LAST, 'subPlanBuilder.history.v1': HISTORY }));
    const h = PS.toHtml(b.sections);
    return b.sections[0].pages.length === 1 && h.includes('Lesson: 2026-10-29') && h.includes('Fall of Rome') && h.includes('Worksheet A') && !h.includes('Old');
  });
  t('lessons: no absence, or no plan for its days, is unavailable', () =>
    !ev('sub-plan-days', { 'subPlanBuilder.history.v1': HISTORY }).available && !ev('sub-plan-days', { 'subPlanBuilder.lastAbsence.v1': { dates: ['2027-01-01'] }, 'subPlanBuilder.history.v1': HISTORY }).available);
  t('lessons: the status counts days with a plan', () => ev('sub-plan-days', { 'subPlanBuilder.lastAbsence.v1': LAST, 'subPlanBuilder.history.v1': HISTORY }).status.includes('1 of 2 days'));

  // the substitute's feedback page
  t('feedback: the slip in use supplies the questions, blanks skipped', () => {
    const f = PS.load('sub-feedback', ctxOf(W, { snfs_slip_v1: SLIP }));
    return f.name === 'Lab day' && f.prompts.join('|') === 'Did the lab run?|Who stayed late?';
  });
  t('feedback: an unknown currentId falls back to the first slip', () => PS.load('sub-feedback', ctxOf(W, { snfs_slip_v1: { ...SLIP, currentId: 'zz' } })).name === 'General');
  t('feedback: the older bare slip is read', () => PS.load('sub-feedback', ctxOf(W, { snfs_slip_v1: { prompts: [{ text: 'Old?' }, 'plain'] } })).prompts.join() === 'Old?,plain');
  t('feedback: nothing saved, no questions or a broken slip is unavailable', () => [undefined, { v: 2, sets: [] }, { v: 2, sets: [{ id: 'a', prompts: [{ text: ' ' }] }] }, { prompts: [] }, { v: 2, sets: 'x' }, 'x'].every(v => !ev('sub-feedback', v === undefined ? {} : { snfs_slip_v1: v }).available));
  t('feedback: at most twelve questions of at most 200 characters', () => {
    const many = { prompts: Array.from({ length: 20 }, (_, i) => ({ text: i === 0 ? 'x'.repeat(300) : 'q' + i })) };
    const f = PS.load('sub-feedback', ctxOf(W, { snfs_slip_v1: many }));
    return f.prompts.length === 12 && f.prompts[0].length === 200;
  });
  t('feedback: the page prints each question over a write-in box, as text', () => {
    const h = html('sub-feedback', { snfs_slip_v1: { prompts: [{ text: '<img src=x onerror=1>' }, { text: 'Fine?' }] } });
    return (h.match(/class="pb-fb-box"/g) || []).length === 2 && h.includes('Fine?') && !/<img/i.test(h) && h.includes('How did today go?');
  });
  t('feedback: status counts the questions', () => ev('sub-feedback', { snfs_slip_v1: SLIP }).status.includes('2 questions'));

  // the day's agenda from 107 Daily Agenda (G28); ctxOf's todayISO is 2026-10-29
  const AG = { v: 1, data: { current: '2026-10-29', defaults: { className: 'Period 3' }, days: {
    '2026-10-29': { doNow: 'Name two causes.', objective: 'I can  explain\nthe fall of Rome.', standard: 'SS.7.2', materials: 'Text', homework: 'Read p. 40',
      agenda: [{ t: 'Warm-up', min: 5, done: true }, { t: '  ' }, { t: 'Notes <b>', min: 20 }, 'bare', { t: 'Long', min: 900 }, { t: 'Bad min', min: '10' }] },
    '2026-10-28': { doNow: 'Yesterday' } } } };
  const ag = (v, today) => PS.load('daily-agenda', { ...ctxOf(W, v === undefined ? {} : { 'daily-agenda': v }), ...(today === undefined ? {} : { todayISO: today }) });
  t('agenda: the day at todayISO, with its fields', () => { const a = ag(AG); return a.date === '2026-10-29' && a.className === 'Period 3' && a.doNow === 'Name two causes.' && a.objective === 'I can explain the fall of Rome.' && a.homework === 'Read p. 40' && a.materials === 'Text' && a.standard === 'SS.7.2'; });
  t('agenda: items with words only, minutes 1-240 when a number, and never a tick', () => JSON.stringify(ag(AG).agenda) === JSON.stringify([{ t: 'Warm-up', min: 5 }, { t: 'Notes <b>', min: 20 }, { t: 'Long', min: 240 }, { t: 'Bad min' }]));
  t('agenda: another day is not today', () => ag(AG, '2026-10-28').doNow === 'Yesterday' && ag(AG, '2026-10-30') === null && ag(AG, '') === null);
  t('agenda: a bare document (no envelope) is read too', () => ag(AG.data).objective.startsWith('I can'));
  t('agenda: nothing saved, a broken document or an empty day is unavailable', () => [undefined, 'x', 7, { days: 'x' }, { data: { days: { '2026-10-29': 'x' } } }, { days: { '2026-10-29': { agenda: [{ t: ' ' }] } } }].every(v => ag(v) === null && !ev('daily-agenda', v === undefined ? {} : { 'daily-agenda': v }).available));
  t('agenda: at most eight items, each clipped to 140 characters', () => { const many = { days: { '2026-10-29': { agenda: Array.from({ length: 12 }, () => ({ t: 'x'.repeat(300) })) } } }; const a = ag(many); return a.agenda.length === 8 && a.agenda[0].t.length === 140; });
  t('agenda: the page prints every part, escaped, with the minutes', () => { const h = html('daily-agenda', { 'daily-agenda': AG }); return h.includes('Name two causes.') && h.includes('Notes &lt;b&gt; (20 min)') && !h.includes('<b>') && h.includes('Read p. 40') && h.includes('(SS.7.2)') && !h.includes('Yesterday'); });
  t('agenda: status counts the items, and says only Saved for a day with none', () => ev('daily-agenda', { 'daily-agenda': AG }).status === 'Saved (4 items).' && ev('daily-agenda', { 'daily-agenda': { days: { '2026-10-29': { doNow: 'x' } } } }).status === 'Saved.');

  // the day's lesson plan from 119 Lesson Plan Week Grid (G30 session 2); ctxOf's todayISO is Thursday 2026-10-29
  const WK = { v: 1, data: {
    rows: [{ id: 'r1', name: 'Period 1 Civics', course: '' }, { id: 'r2', name: 'Period 2 Science', course: '' }, { id: 'r3', name: 'Period 5 Empty', course: '' }],
    weeks: { '2026-10-26': { cells: {
      r1: { 4: { topic: 'Checks <b>and</b> balances', objective: 'I can name two checks.', standard: 'SS.7.C.3.3', doNow: 'Who makes rules?', activities: 'Notes\n\nCard sort', homework: 'Read p. 40', materials: 'Cards' }, 3: { topic: 'Wednesday only' } },
      r2: { 4: { topic: 'Cells' } },
      r3: { 5: { topic: 'Friday only' } } } } } } };
  const wk = (v, today) => PS.load('week-plan', { ...ctxOf(W, v === undefined ? {} : { 'lesson-week-grid': v }), ...(today === undefined ? {} : { todayISO: today }) });
  t('week plan: the classes with something written for the day, in the grid\'s order, as dayCells gives them', () => { const w = wk(WK); return w.date === '2026-10-29' && w.cells.length === 2 && w.cells[0].name === 'Period 1 Civics' && w.cells[0].cell.objective === 'I can name two checks.' && w.cells[1].cell.topic === 'Cells'; });
  t('week plan: another day, a weekend and a blank date', () => wk(WK, '2026-10-28').cells.length === 1 && wk(WK, '2026-10-30').cells[0].name === 'Period 5 Empty' && wk(WK, '2026-10-31') === null && wk(WK, '2026-11-02') === null && wk(WK, '') === null);
  t('week plan: a bare document (no envelope) is read too', () => wk(WK.data).cells.length === 2);
  t('week plan: nothing saved or a broken document is unavailable', () => [undefined, 'x', 7, [], { rows: 'x', weeks: 'x' }, { data: { rows: [], weeks: {} } }].every(v => wk(v) === null && !ev('week-plan', v === undefined ? {} : { 'lesson-week-grid': v }).available));
  t('week plan: without the reader loaded it is unavailable, not an error', () => { const c = ctxOf(W, { 'lesson-week-grid': WK }); delete c.LessonWeek; const keep = W.LessonWeek; W.LessonWeek = undefined; try { return PS.load('week-plan', c) === null; } finally { W.LessonWeek = keep; } });
  t('week plan: the page prints each class with its fields, escaped, one activity a line', () => {
    const h = html('week-plan', { 'lesson-week-grid': WK });
    return h.includes('Period 1 Civics') && h.includes('Checks &lt;b&gt;and&lt;/b&gt; balances') && !h.includes('<b>and') && h.includes('SS.7.C.3.3') && h.includes('Who makes rules?') && (h.match(/<li/g) || []).length === 2 && h.includes('Read p. 40') && h.includes('Cards') && !h.includes('Wednesday only') && !h.includes('Friday only');
  });
  t('week plan: status counts the classes', () => ev('week-plan', { 'lesson-week-grid': WK }).status === 'Written for 2 classes today.' && ev('week-plan', { 'lesson-week-grid': { rows: [{ id: 'r1', name: 'A' }], weeks: { '2026-10-26': { cells: { r1: { 4: { topic: 'x' } } } } } } }).status === 'Written for 1 class today.');
  t('week plan: reads, never writes (no storage call in the provider)', () => !/(setItem|removeItem|Store\.set)/.test(PROVIDERS));

  // WG10: key contacts
  t('contacts: a table of name, room, ext and subject, sorted by name, no email, a nameless row left out', () => {
    const d = { sdb_directory_v1: DIRECTORY };
    const h = html('key-contacts', d);
    return ev('key-contacts', d).available && h.includes('<th>Name</th><th>Room</th><th>Ext</th><th>Subject</th>') && h.indexOf('amy Ng') > 0 && h.indexOf('amy Ng') < h.indexOf('Zed Wu') &&
      h.includes('<td>201</td>') && !h.includes('zed@school') && !h.includes('<td>9</td>') && ev('key-contacts', d).status === 'Saved (2 people).';
  });
  t('contacts: nothing saved, an empty list or only nameless rows is unavailable', () => [undefined, [], [{ room: '1' }], 'x', {}].every(v => !ev('key-contacts', v === undefined ? {} : { sdb_directory_v1: v }).available));
  t('contacts: a name with markup is text', () => !/<img/i.test(html('key-contacts', { sdb_directory_v1: [{ name: '<img src=x onerror=1>', room: '1' }] })));

  // WG10: proctor lists
  t('proctor lists: one page per room that has a proctor, each with its students and their accommodations', () => {
    const d = { tacg_cards_v1: TACG };
    const b = PS.build(['proctor-lists'], ctxOf(W, d)).sections[0];
    const h = html('proctor-lists', d);
    return ev('proctor-lists', d).available && b.pages.length === 2 && h.includes('Room 12 — proctor: Ms. Lee') && h.includes('Gym — proctor: Mr. Oh') && !h.includes('Library') &&
      h.includes('<td>Ann Lee</td><td>Extended time, Read aloud</td><td></td>') && h.includes('<td>Bo Ray</td><td>Extended time</td>') && h.includes('<td>Cy Day</td><td>Read aloud</td>') &&
      h.indexOf('Cy Day') > h.indexOf('Gym') && !h.includes('Di Fox') && h.includes('2 students placed') && ev('proctor-lists', d).status === 'Saved (2 rooms with a proctor).';
  });
  t('proctor lists: a room of 120 students lists all 120, in order, and says 120 placed (AI-378: it used to stop at 60)', () => {
    const roster = Array.from({ length: 120 }, (_, i) => 'Pupil ' + String(i + 1).padStart(3, '0'));
    const d = { tacg_cards_v1: { roster, types: [{ id: 't1', name: 'Extended time' }], assignments: Object.fromEntries(roster.map(n => [n + '|t1', true])),
      rooms: [{ id: 'r1', name: 'Cafeteria', capacity: 60, proctor: 'Ms. Lee' }], roomOf: Object.fromEntries(roster.map(n => [n, 'r1'])) } };
    const h = html('proctor-lists', d);
    const got = [...h.matchAll(/<td>(Pupil \d{3})<\/td>/g)].map(m => m[1]);
    return got.length === 120 && got.join() === roster.join() && h.includes('120 students placed in this room.') && PS.build(['proctor-lists'], ctxOf(W, d)).sections[0].pages.length > 1;
  });
  t('proctor lists: a note on a student is never printed', () => !html('proctor-lists', { tacg_cards_v1: TACG }).includes('SECRET NOTE'));
  t('proctor lists: a state with no rooms, or rooms and no proctor, is unavailable (and says which)', () =>
    !ev('proctor-lists', { tacg_cards_v1: { roster: ['A'], types: [], assignments: {} } }).available && !ev('proctor-lists', { tacg_cards_v1: { ...TACG, rooms: [] } }).available &&
    /proctor/.test(ev('proctor-lists', { tacg_cards_v1: { ...TACG, rooms: [{ id: 'r1', name: 'A' }] } }).status) && !ev('proctor-lists', { tacg_cards_v1: { ...TACG, rooms: [{ id: 'r1', name: 'A' }] } }).available);
  t('proctor lists: a proctored room nobody is placed in still prints, and says so', () => {
    const h = html('proctor-lists', { tacg_cards_v1: { ...TACG, roomOf: {} } });
    return (h.match(/data-section="proctor-lists"/g) || []).length === 2 && h.includes('No student is placed in this room yet.');
  });

  // WG10: this week's class jobs
  t('class jobs: the week whose Monday is this Monday, the students by name inside the class, an unknown id left out', () => {
    const d = { cjc_v1: JOBS };
    const h = html('class-jobs-week', d);
    return ev('class-jobs-week', d).available && h.includes('<h3 class="pb-h">P1</h3>') && h.includes('<td>Line leader</td><td>Ann</td>') && h.includes('<td>Door</td><td>Bo, Ann</td>') && !h.includes('s9') && !h.includes('Old job');
  });
  t('class jobs: a daily class is the draw for today, not for the week', () => {
    const h = html('class-jobs-week', { cjc_v1: JOBS });
    return h.includes('Daily (today)') && h.includes('<td>Pass papers</td><td>Cy</td>') && !html('class-jobs-week', { cjc_v1: JOBS }, '2026-10-30').includes('Pass papers');
  });
  t('class jobs: Friday and Sunday belong to that Monday, the next Monday does not (the Sunday before reads the week before)', () => {
    const f = (iso) => PS.load('class-jobs-week', { ...ctxOf(W, { cjc_v1: JOBS }), todayISO: iso }).map(c => c.name).join();
    return f('2026-10-30') === 'P1' && f('2026-11-01') === 'P1' && f('2026-11-02') === '' && f('2026-10-25') === 'P1,Old';
  });
  t('class jobs: a bare document (no envelope) is read too; nothing drawn this week is unavailable', () =>
    ev('class-jobs-week', { cjc_v1: JOBS.data }).available && !ev('class-jobs-week', { cjc_v1: { v: 1, data: { classes: { Old: JOBS.data.classes.Old } } } }).available && !ev('class-jobs-week', { cjc_v1: { v: 1, data: { classes: {} } } }).available);

  // WG10: today's duties
  t("duties: Thursday's column for each of the weeks, rotated one duty down a week with the week's hand edit on top", () => {
    const d = { drb_roster_v1: DUTIES };
    const h = html('duties-today', d);
    return ev('duties-today', d).available && h.includes('<th>Duty</th><th>Week 1</th><th>Week 2</th><th>Week 3</th>') &&
      h.includes('<td>Hallway</td><td>Amy</td><td>Cal</td><td>Ben</td>') && h.includes('<td>Cafeteria</td><td>Ben</td><td>Amy</td><td>Dee</td>') && h.includes('<td>Bus loop</td><td>Cal</td><td>Ben</td><td>Amy</td>') &&
      !h.includes('Zed') && h.includes('<h3 class="pb-h">Thursday</h3>') && h.includes('numbers weeks, not dates');
  });
  t('duties: another weekday reads that day; a hand edit to nothing empties the cell', () => {
    const mon = PS.load('duties-today', { ...ctxOf(W, { drb_roster_v1: DUTIES }), todayISO: '2026-10-26' });
    const cleared = PS.load('duties-today', ctxOf(W, { drb_roster_v1: { ...DUTIES, weekOverrides: { '2': { 'd2|Thursday': '' } } } }));
    return mon.day === 'Monday' && mon.rows[0].join() === 'Hallway,Zed,,' && mon.rows[1].join() === 'Cafeteria,,Zed,' && mon.rows[2].join() === 'Bus loop,,,Zed' && cleared.rows[1].join() === 'Cafeteria,Ben,,Cal';
  });
  t('duties: a weekend is unavailable and says so; so is a day nobody is on duty', () => {
    const wk = ev('duties-today', { drb_roster_v1: DUTIES });
    const sat = PS.evaluate({ ...ctxOf(W, { drb_roster_v1: DUTIES }), todayISO: '2026-10-31' }).find(e => e.id === 'duties-today');
    const tue = PS.evaluate({ ...ctxOf(W, { drb_roster_v1: DUTIES }), todayISO: '2026-10-27' }).find(e => e.id === 'duties-today');
    return wk.available && !sat.available && sat.status.includes('Saturday') && !tue.available && PS.build(['duties-today'], { ...ctxOf(W, { drb_roster_v1: DUTIES }), todayISO: '2026-11-01' }).sections.length === 0;
  });
  t('duties: no key, no duties or a broken grid is unavailable; the week count defaults to 4 and stops at 6', () => {
    const w = n => PS.load('duties-today', ctxOf(W, { drb_roster_v1: { ...DUTIES, weeks: n } })).weeks;
    return [undefined, 'x', { duties: [] }, { duties: 'x' }].every(v => !ev('duties-today', v === undefined ? {} : { drb_roster_v1: v }).available) && w(undefined) === 4 && w(9) === 4 && w(6) === 6 && w(1) === 1;
  });

  // WG10: who is on a trip today
  t('trip: only the trips whose dates include today, the students with a returned slip, sorted, no payment', () => {
    const d = TRIPS;
    const h = html('trip-today', d);
    return ev('trip-today', d).available && ev('trip-today', d).status === '2 trips today.' && h.includes('<h3 class="pb-h">City Zoo</h3>') && h.indexOf('Ann Lee') < h.indexOf('Cy Day') && !h.includes('Bo Ray') &&
      h.includes('Art Museum') && h.includes('Di Fox') && !h.includes('Old Fort') && !h.includes('Orphan') && !/paid/.test(h) && h.includes('2 students with a returned slip');
  });
  t('trip: a blank end date is a one-day trip; the last day counts, the day after does not', () => {
    const at = iso => PS.load('trip-today', { ...ctxOf(W, TRIPS), todayISO: iso });
    return at('2026-10-30').map(x => x.name).join() === 'Zoo' && at('2026-10-28').map(x => x.name).join() === 'Zoo' && at('2026-10-31') === null && at('2026-10-27') === null;
  });
  t('trip: no trip today, a broken value, or a page that gave no readPrefix is unavailable', () => {
    const c = ctxOf(W, TRIPS); delete c.readPrefix;
    return !PS.evaluate(c).find(e => e.id === 'trip-today').available && !ev('trip-today', {}).available && !ev('trip-today', { 'gvb-field-trip:list': ['Zoo'], 'gvb-field-trip:data:Zoo': 'x' }).available &&
      !PS.evaluate({ ...ctxOf(W, TRIPS), todayISO: '2026-12-25' }).find(e => e.id === 'trip-today').available;
  });
  t('trip: a trip with no returned slip says so; the destination heads each one', () => {
    const h = html('trip-today', { 'gvb-field-trip:list': ['Zoo'], 'gvb-field-trip:data:Zoo': { destination: 'City Zoo', tripStartDate: '2026-10-29', collected: { 'Bo Ray': { returned: false } } } });
    return h.includes('City Zoo') && h.includes('No returned slips marked yet.');
  });
  t("trip: the provider names the prefix, and the registry's 043 row declares it", () => {
    const p = PS.list().find(x => x.id === 'trip-today');
    return p.storagePrefixes.join() === 'gvb-field-trip:data:' && p.storageKeys.join() === 'gvb-field-trip:list' && PS.list().filter(x => x.storagePrefixes.length).length === 1;
  });

  // WG10: the blank attendance sheet
  t('attendance: a page per class, the preferred name, eight blank columns, no data of 123 read', () => {
    const d = { np_rosters: ROSTERS, crh_students_v1: RECORDS };
    const b = PS.build(['attendance-blank'], ctxOf(W, d)).sections[0];
    const h = html('attendance-blank', d);
    return ev('attendance-blank', d).available && b.pages.length === 2 && b.pages[0].title === 'Attendance: Period 1' && h.includes('<th>Student</th><th>P</th><th>A</th><th>T</th><th>E</th><th>Hot</th><th>Cold</th><th>Bag</th>') &&
      h.includes('<td>Annie</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td>') && h.includes('<td>Bo Ray</td>') && !h.includes('Ann Lee') &&
      PS.list().find(x => x.id === 'attendance-blank').storageKeys.sort().join() === 'crh_students_v1,np_rosters';
  });
  t('attendance: more than 24 students runs onto a second page; no rosters is unavailable', () => {
    const big = { np_rosters: { Big: Array.from({ length: 45 }, (_, i) => 'S' + (i + 1)) } };
    return PS.build(['attendance-blank'], ctxOf(W, big)).sections[0].pages.length === 2 && !ev('attendance-blank', {}).available;
  });

  // the prefix reader a page builds
  t('prefix reader: the keys that start with the prefix, minus the prefix; a broken one is left out', () => {
    const store = { 'a:0': 'oops', 'a:1': '{"x":1}', 'b:1': '2', 'a:': '3' };
    const fake = { get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i] ?? null, getItem: k => (k in store ? store[k] : null) };
    return JSON.stringify(W.PacketSections.prefixReaderFor(fake)('a:')) === '{"1":{"x":1}}' && JSON.stringify(W.PacketSections.prefixReaderFor({ get length() { throw new Error('no'); } })('a:')) === '{}';
  });

  // load(): what 045 prints from
  t('load: each provider with a load returns the saved data, or null for nothing or a broken value', () => {
    const none = ctxOf(W, {}), bad = ctxOf(W, { 'subPlanBuilder.standingDetails.v1': 'x', 'hall-pass-log-sections': [], 'seating-chart-v1': { sections: 4 }, 'behavior-points-tracker-sections': { sets: 3 }, scv_calendar_v1: { meta: 1 } });
    const ids = ['sub-plan', 'emergency-info', 'hall-pass-log', 'school-calendar', 'seating', 'behavior-plan'];
    return ids.every(id => PS.load(id, none) === null && PS.load(id, bad) === null);
  });
  t('load: whole values come back as saved', () => {
    const c = ctxOf(W, { 'subPlanBuilder.standingDetails.v1': STANDING, 'hall-pass-log-sections': HALL, 'seating-chart-v1': CHART, 'behavior-points-tracker-sections': BEHAVIOR, scv_calendar_v1: CAL, 'gvb-exit-ticket:customPrompts': PROMPTS, 'subPlanBuilder.lastAbsence.v1': LAST, 'subPlanBuilder.history.v1': HISTORY });
    return PS.load('sub-plan', c).teacherName === 'Ms. Example' && PS.load('hall-pass-log', c).sets['Period 1'].weeklyBudget === 4 && PS.load('seating', c).sections.length === 3 &&
      PS.load('behavior-plan', c).sets['Period 1'].tags.length === 2 && PS.load('school-calendar', c).meta.yearLabel === '2026-27' && PS.load('exit-ticket', c).length === 14 &&
      PS.load('sub-plan-days', c).dates.length === 2 && PS.load('sub-plan-days', c).history.length === 3;
  });
  t('load: an empty seating list is still a chart (045 says "no chart" for it itself)', () => PS.load('seating', ctxOf(W, { 'seating-chart-v1': { sections: [] } })).sections.length === 0);
  t('load: the absence has no dates when the key is missing, empty or broken', () =>
    [undefined, { dates: [] }, { dates: 'x' }, 'x'].every(v => PS.load('sub-plan-days', ctxOf(W, v === undefined ? {} : { 'subPlanBuilder.lastAbsence.v1': v })).dates === null));
  t('load: a prompts bank that is not a list is an empty list', () => PS.load('exit-ticket', ctxOf(W, { 'gvb-exit-ticket:customPrompts': 7 })).length === 0);

  // text, never markup
  t('a saved field with markup is printed as text', () => {
    const bad = '<img src=x onerror=1>';
    const d = { 'subPlanBuilder.standingDetails.v1': { ...STANDING, teacherName: bad }, 'hall-pass-log-sections': { sets: { A: { destinations: [{ label: bad }] } } }, np_rosters: { [bad]: [bad] } };
    return ['sub-plan', 'hall-pass-log', 'class-rosters'].every(id => !/<img/i.test(html(id, d)));
  });
  return out;
}

const MUTANTS = [
  ['sub plan ignores a blank field check', s => s.replace("return pairs.filter(function (p) { return has(p[1]); })", 'return pairs')],
  ['emergency leaves out the lockdown line', s => s.replace("['Lockdown', s.lockdownProcedure], ", '')],
  ['hall pass reads the whole pass log', s => s.replace("storageKeys: [HALL_KEY],", "storageKeys: [HALL_KEY, 'hall-pass-log-log'],")],
  ['hall pass drops the time limit', s => s.replace("d.overtimeMin ? d.overtimeMin + ' min' : ''", "''")],
  ['hall pass shows the name always', s => s.replace('if (sets.length > 1) blocks.push', 'if (true) blocks.push')],
  ['calendar skips the SchoolDay check', s => s.replace('return ctx.SchoolDay && ctx.SchoolDay.isCalendar(cal) ? cal : null;', 'return cal || null;')],
  ['calendar looks 7 days ahead, not 28', s => s.replace('var AHEAD_DAYS = 28;', 'var AHEAD_DAYS = 7;')],
  ['calendar lists ordinary days too', s => s.replace("if (words !== 'A school day' && words !== (day.letter ? day.letter + ' day' : '')) rows.push", 'rows.push')],
  ['rosters ignore preferred names', s => s.replace("pref[x.trim().toLowerCase()] || x.trim()", 'x.trim()')],
  ['rosters keep blank names', s => s.replace("raw[n].filter(has).map", 'raw[n].map')],
  ['rosters never split a page', s => s.replace('roster: 26,', 'roster: 26000,')],
  ['rosters number each page from 1', s => s.replace('String(from + j + 1)', 'String(j + 1)')],
  ['rosters drop a bad entry badly', s => s.replace("filter(function (n) { return Array.isArray(raw[n]); })", 'filter(function () { return true; })')],
  ['seating prints a student note', s => s.replace("deskText(d.student ? d.student.name : '', d.x, d.y)", "deskText(d.student ? d.student.name + ' ' + d.student.note : '', d.x, d.y)")],
  ['seating draws no desk numbers', s => s.replace('(numbered ?', '(false ?')],
  ['seating ignores the mirror flag', s => s.replace('chart.mirror === true', 'false')],
  ['seating does not escape a name', s => s.replace("PS.esc(shown)", 'shown')],
  ['seating does not escape the class name', s => s.replace("PS.esc('Seating chart, ' + title)", "'Seating chart, ' + title")],
  ['seating never shrinks a name', s => s.replace('Math.min(NAME_PX, Math.floor((DESK_W - 8) / (shown.length * 0.56)))', 'NAME_PX')],
  ['seating keeps classes with no desks', s => s.replace('Array.isArray(s.desks) && s.desks.length;', 'true;')],
  ['seating drops the turn of a desk', s => s.replace("rotate(' + num(d.rot)", "rotate(' + 0")],
  ['seating reads the reader-less chart as available', s => s.replace("if (!ctx.SeatingRead) return { available: false, status: 'The seating reader did not load.' };", '')],
  ['behavior drops the plus sign', s => s.replace("(t.delta > 0 ? '+' : '') + t.delta", 't.delta')],
  ['behavior reads the tracker\'s points too', s => s.replace('storageKeys: [BEHAVIOR_KEY],', "storageKeys: [BEHAVIOR_KEY, 'behavior-points-tracker-points'],")],
  ['do-now takes every question', s => s.replace('!q.tags.some(isDoNowTag)', 'false')],
  ['do-now is case sensitive', s => s.replace('t.trim().toLowerCase().replace', 't.trim().replace')],
  ['do-now prints the answer', s => s.replace("prompt: q.prompt.trim().slice(0, DONOW_TEXT) });", "prompt: q.prompt.trim().slice(0, DONOW_TEXT) + ' ' + q.answer });")],
  ['agenda ignores the envelope', s => s.replace('isObj(raw) && isObj(raw.data) ? raw.data : raw;\n    var iso', 'raw;\n    var iso')],
  ['agenda reads any day', s => s.replace("var d = doc.days[iso];", "var d = doc.days[iso] || doc.days[Object.keys(doc.days)[0]];").replace("|| !Object.prototype.hasOwnProperty.call(doc.days, iso)) return null;", ") return null;")],
  ['agenda carries the ticks', s => s.replace('var o = { t: t };', 'var o = { t: t }; if (it.done) o.done = true;')],
  ['week plan ignores the envelope', s => s.replace("var doc = isObj(raw) && isObj(raw.data) ? raw.data : raw;\n    if (!isObj(doc) || !has(ctx.todayISO)) return null;\n    var cells", "var doc = raw;\n    if (!isObj(doc) || !has(ctx.todayISO)) return null;\n    var cells")],
  ['week plan reads any day', s => s.replace('LW.dayCells(doc, ctx.todayISO)', "LW.dayCells(doc, '2026-10-28')")],
  ['week plan is available with no class', s => s.replace('Array.isArray(cells) && cells.length ? { date: ctx.todayISO, cells: cells } : null', '{ date: ctx.todayISO, cells: cells || [] }')],
  ['week plan prints the topic unescaped', s => s.replace("rows([['Topic', c.cell.topic], ['Objective'", "rows([['Topic', c.cell.topic], ['Objective'").replace("blocks.push({ type: 'kv', rows: kv });", "blocks.push({ type: 'html', html: kv.map(function (r) { return r[0] + ': ' + r[1]; }).join('<br>') });")],
  ['week plan drops the activities', s => s.replace("if (acts.length) blocks.push({ type: 'p', text: 'Activities' }, { type: 'list', items: acts });", '')],
  ['week plan drops the homework', s => s.replace("['Homework', c.cell.homework], ", '')],
  ['week plan keeps blank activity lines', s => s.replace('.map(function (l) { return l.trim(); }).filter(Boolean);\n        if (acts.length)', '.map(function (l) { return l.trim(); });\n        if (acts.length)')],
  ['week plan counts one class as classes', s => s.replace("(w.cells.length === 1 ? ' class' : ' classes')", "' classes'")],
  ['agenda has no item cap', s => s.replace('.filter(Boolean).slice(0, AGENDA_ITEMS);', '.filter(Boolean);')],
  ['agenda does not cap minutes', s => s.replace('Math.min(Math.round(it.min), AGENDA_MIN)', 'Math.round(it.min)')],
  ['an empty agenda day is available', s => s.replace('return out.doNow || out.objective || out.materials || out.homework || agenda.length ? out : null;', 'return out;')],
  ['do-now has no cap', s => s.replace('out.length >= DONOW_MAX || ', '')],
  ['do-now does not clip', s => s.replace('.slice(0, DONOW_TEXT)', '')],
  ['do-now ignores the envelope', s => s.replace('isObj(raw.data) ? raw.data : raw', 'raw')],
  ['do-now keeps a blank prompt', s => s.replace('!has(q.prompt) || ', '')],
  ['exit ticket shows every prompt', s => s.replace('.slice(0, PROMPTS_SHOWN)', '')],
  ['exit ticket counts blank prompts', s => s.replace("filter(function (p) { return isObj(p) && has(p.text); })", 'filter(function (p) { return true; })')],
  ['lessons include a day with an empty plan', s => s.replace('return h && (has(h.lessonTitle) || has(h.overviewText) || has(h.scheduleText) || has(h.materialsNote));', 'return !!h;')],
  ['lessons include days outside the absence', s => s.replace('return (a.dates || []).map', 'return (a.dates || [""]).concat(a.history.map(function (x) { return x && x.date; })).map')],
  ['absence keeps an empty date list', s => s.replace('Array.isArray(last.dates) && last.dates.length ? last.dates : null', 'Array.isArray(last.dates) ? last.dates : null')],
  ['seating load demands a section to exist', s => s.replace('isObj(c) && Array.isArray(c.sections) ? c : null; },', 'isObj(c) && Array.isArray(c.sections) && c.sections.length ? c : null; },')],
  ['hall pass load returns the raw value', s => s.replace('return isObj(raw) && isObj(raw.sets) ? raw : null; },', 'return raw || null; },')],
  ['calendar load skips the SchoolDay check', s => s.replace('load: calendar,', 'load: function (ctx) { return ctx.read(CAL_KEY) || null; },')],
  ['standing load returns anything', s => s.replace('load: standing,\n    evaluate: function (ctx) {\n      var s = standing(ctx);\n      if (!s) return { available: false, status: \'No standing details saved yet.\' };\n      if (!standingBlocks', "load: function (ctx) { return ctx.read(STANDING_KEY) || null; },\n    evaluate: function (ctx) {\n      var s = standing(ctx);\n      if (!s) return { available: false, status: 'No standing details saved yet.' };\n      if (!standingBlocks")],
  ['feedback keeps blank questions', s => s.replace('.filter(has)\n      .map(function (t) { return t.trim().slice(0, SLIP_TEXT); })', '.map(function (t) { return String(t).trim().slice(0, SLIP_TEXT); })')],
  ['feedback ignores the slip in use', s => s.replace('if (sets[i].id === d.currentId) set = sets[i];', 'if (i === 0) set = sets[i];')],
  ['feedback has no cap', s => s.replace('.slice(0, SLIP_MAX);', ';')],
  ['feedback does not escape a question', s => s.replace("PS.esc(t) + '</div><div class=\"pb-fb-box\">", "t + '</div><div class=\"pb-fb-box\">")],
  ['feedback cannot read the older slip', s => s.replace('var set = d;', 'var set = null;')],
  ['contacts keep their saved order', s => s.replace('return x < y ? -1 : x > y ? 1 : 0;\n    });\n  }\n\n  PS.register({\n    id: \'key-contacts\'', 'return 0;\n    });\n  }\n\n  PS.register({\n    id: \'key-contacts\'')],
  ['contacts keep a nameless row', s => s.replace('return isObj(p) && has(p.name); }).map', 'return isObj(p); }).map')],
  ['contacts print the email', s => s.replace('subject: cleanLine(p.subject, CONTACT_TEXT) };', 'subject: cleanLine(p.subject, CONTACT_TEXT) + " " + p.email };')],
  ['proctor lists include a room with no proctor', s => s.replace('return rooms.filter(function (r) { return has(r.proctor); }).map', 'return rooms.map')],
  ['proctor lists print a student note', s => s.replace('students.push({ name: n.trim(), needs: needs });', "students.push({ name: n.trim(), needs: needs.concat(String((s.notes || {})[n] || '')) });")],
  ['proctor lists stop at sixty students', s => s.replace('if (roomOf[n] !== r.id) return;', 'if (students.length >= 60 || roomOf[n] !== r.id) return;')],
  ['proctor lists ignore the placement', s => s.replace('roomOf[n] !== r.id', 'false')],
  ['proctor lists list a student with no accommodation', s => s.replace('if (needs.length) students.push', 'students.push')],
  ['proctor lists drop the empty-room line', s => s.replace("'No student is placed in this room yet.'", "''")],
  ['class jobs read last week', s => s.replace('var monday = mondayOf(iso)', 'var monday = isoPlus(mondayOf(iso), -7)')],
  ['class jobs treat a daily class as weekly', s => s.replace("c.cadence === 'day' ? iso : monday", 'monday')],
  ['class jobs print an unknown id', s => s.replace("return names[id] || ''; }).filter(Boolean)", 'return names[id] || id; }).filter(Boolean)')],
  ['class jobs ignore the envelope', s => s.replace('isObj(raw.data) ? raw.data : raw;\n    var iso = ctx.todayISO;\n    if (!isObj(doc) || !isObj(doc.classes)', 'raw;\n    var iso = ctx.todayISO;\n    if (!isObj(doc) || !isObj(doc.classes)')],
  ['class jobs start the week on Sunday', s => s.replace('var back = (DAY_NAMES.indexOf(dayName(iso)) + 6) % 7;', 'var back = DAY_NAMES.indexOf(dayName(iso));')],
  ['duties never rotate', s => s.replace('to = duties[(i + 1) % duties.length]', 'to = d')],
  ['duties ignore the hand edits', s => s.replace('Object.keys(edits).forEach(function (k) { if (has(edits[k])) g[k] = edits[k]; else delete g[k]; });', '')],
  ['duties never empty a cell', s => s.replace('if (has(edits[k])) g[k] = edits[k]; else delete g[k];', 'if (has(edits[k])) g[k] = edits[k];')],
  ['duties always read Monday', s => s.replace('var day = dayName(ctx.todayISO);', "var day = 'Monday';")],
  ['duties drop the week-numbering note', s => s.replace('numbers weeks, not dates', 'numbers days')],
  ['duties allow any number of weeks', s => s.replace('weeks >= 1 && weeks <= 6 ? weeks : 4', 'weeks >= 1 ? weeks : 4')],
  ['duties are available on a weekend', s => s.replace("if (isoOk(ctx.todayISO) && DUTY_DAYS.indexOf(dayName(ctx.todayISO)) < 0) return { available: false, status: 'Duties are Monday to Friday; today is ' + dayName(ctx.todayISO) + '.' };", '')],
  ['trips ignore the dates', s => s.replace('if (t.tripStartDate > ctx.todayISO || ctx.todayISO > end) return;', '')],
  ['trips list students whose slip is not back', s => s.replace('col[n].returned === true', 'isObj(col[n])')],
  ['trips print the payment', s => s.replace('.map(function (n) { return n.trim(); })', '.map(function (n) { return n.trim() + " " + col[n].payment; })')],
  ['trips treat a blank end date as open', s => s.replace('isoOk(t.tripEndDate) ? t.tripEndDate : t.tripStartDate', "isoOk(t.tripEndDate) ? t.tripEndDate : '9999-12-31'")],
  ['trips read a trip that is not in the list', s => s.replace('names.forEach(function (name) {', 'Object.keys(data).forEach(function (name) {')],
  ['trips do not name their prefix', s => s.replace("storagePrefixes: [TRIP_PREFIX],", '')],
  ['attendance drops the Bag column', s => s.replace("'Hot', 'Cold', 'Bag'], rows", "'Hot', 'Cold'], rows")],
  ['attendance pre-fills a cell', s => s.replace("[row[0], '', '', '', '', '', '', '']", "[row[0], 'x', '', '', '', '', '', '']")],
  ['a provider is registered twice', s => s.replace("id: 'class-rosters',", "id: 'sub-plan',")],
  ['sub plan needs no details at all', s => s.replace("if (!standingBlocks(s).length) return { available: false, status: 'Standing details exist but are empty.' };", '')]
];

const REG = loadRegistry();
let failed = 0;
const base = checks(load(PROVIDERS), REG);
for (const c of base) if (!c.ok) { failed++; console.log('FAIL ' + c.name + (c.msg ? ' -- ' + c.msg : '')); }
console.log(`${base.length - failed}/${base.length} checks pass on providers.js`);

let survived = 0;
for (const [name, mutate] of MUTANTS) {
  const src = mutate(PROVIDERS);
  if (src === PROVIDERS) { survived++; console.log('FAIL mutant "' + name + '" did not change the source (its pattern is stale)'); continue; }
  let red = false;
  try { red = checks(load(src), REG).some(c => !c.ok); } catch (e) { red = true; }
  if (!red) { survived++; console.log('FAIL mutant survived: ' + name); }
}
console.log(`${MUTANTS.length - survived}/${MUTANTS.length} deliberate breaks caught`);
if (failed || survived) process.exit(1);
console.log('PASS providers.js');
