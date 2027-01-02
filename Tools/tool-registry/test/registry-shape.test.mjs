// registry-shape.test.mjs — _shared/tool-registry.js's data and its lookup
// helpers, under plain Node.
//
// check-registry.mjs already proves the registry matches the TREE (every key
// the code writes is declared, nothing declared is dead). This proves the other
// half: that the data is internally coherent and the helpers 009 and 010 now
// depend on actually answer correctly. The two are deliberately separate — a
// guard that walks the source and a suite that drives the module fail for
// different reasons, and the day one of them is wrong it is the disagreement
// that says so.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE } from '../../board-check/harness.mjs';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) =>
  ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const ctx = vm.createContext({});
vm.runInContext('var window = this;', ctx);
vm.runInContext(fs.readFileSync(path.join(SITE, '_shared', 'tool-registry.js'), 'utf8'), ctx,
  { filename: '_shared/tool-registry.js' });
const REG = ctx.ToolRegistry;

console.log('Tool registry — shape and lookups (Path 4 P2)');

/* ── 1. Every row is complete and points at a file that exists ────────── */
{
  ok(Array.isArray(REG.tools) && REG.tools.length >= 86,
    `1: the registry has a row per tool (${REG.tools && REG.tools.length})`);

  const bad = [];
  for (const t of REG.tools) {
    for (const f of ['slug', 'title', 'file', 'category']) {
      if (typeof t[f] !== 'string' || !t[f]) bad.push(`${t.slug || '?'}.${f}`);
    }
    if (t.file && !fs.existsSync(path.join(SITE, decodeURIComponent(t.file)))) {
      bad.push(`${t.slug}: ${t.file} not on disk`);
    }
  }
  eq(bad, [], '1: every row has slug/title/file/category and a real file');

  const numbered = fs.readdirSync(path.join(SITE, 'Tools'))
    .filter(n => /^\d{3}-.*\.html$/.test(n)).length;
  const rowsForNumbered = REG.tools.filter(t => /^Tools\/\d{3}-/.test(decodeURIComponent(t.file))).length;
  eq(rowsForNumbered, numbered, '1: one row per numbered tool page');
}

/* ── 2. Slugs and ownership are unique ───────────────────────────────── */
{
  const slugs = REG.tools.map(t => t.slug);
  eq(slugs.length, new Set(slugs).size, '2: no two rows share a slug');

  const owner = new Map();
  const dup = [];
  for (const t of REG.tools) {
    for (const k of t.keys || []) {
      if (owner.has('k:' + k.k)) dup.push(`${k.k} (${owner.get('k:' + k.k)} / ${t.slug})`);
      owner.set('k:' + k.k, t.slug);
    }
    for (const p of t.prefixes || []) {
      if (owner.has('p:' + p.p)) dup.push(`${p.p}* (${owner.get('p:' + p.p)} / ${t.slug})`);
      owner.set('p:' + p.p, t.slug);
    }
  }
  eq(dup, [], '2: no key or prefix is owned twice');
}

/* ── 3. A cross-tool write names a key somebody owns ─────────────────── */
{
  const ownedKeys = new Set(REG.tools.flatMap(t => (t.keys || []).map(k => k.k)));
  const ownedPrefixes = new Set(REG.tools.flatMap(t => (t.prefixes || []).map(p => p.p)));
  const orphans = [];
  for (const t of REG.tools) {
    for (const w of t.writes || []) {
      if (!ownedKeys.has(w) && !ownedPrefixes.has(w)) orphans.push(`${t.slug} -> ${w}`);
    }
  }
  eq(orphans, [], '3: every "writes" entry names an owned key or prefix');

  // the one that motivated the field
  const cc = REG.bySlug('command-center-dashboard');
  ok(cc && (cc.writes || []).includes('hall-pass-log-sections'),
    '3: 010 declares that it writes 001’s key');
  eq(REG.labelFor('hall-pass-log-sections'), 'Digital Hall Pass / Sign-Out Log',
    '3: ...and the key still groups under 001, the tool that owns it');
}

/* ── 4. lookupKey resolves exactly, then by the LONGEST prefix ───────── */
{
  eq(REG.labelFor('np_rosters'), 'Name Picker', '4: an exact key');
  eq(REG.classifyKey('np_rosters'), 'student', '4: ...classified per key');
  eq(REG.classifyKey('np_theme'), 'settings', '4: ...and its sibling is not student data');

  eq(REG.labelFor('gtg:data:Period 3'), 'Group / Team Generator', '4: a prefixed key resolves');
  eq(REG.classifyKey('gtg:data:Period 3'), 'student', '4: ...and carries the prefix’s classification');

  /* An exact key must beat any prefix that would also match it, or a tool with
     both loses its own key to a neighbour. Asserted over the whole registry
     rather than one example, because the ordering is what makes it true. */
  const misrouted = [];
  for (const t of REG.tools) {
    for (const k of t.keys || []) {
      const hit = REG.lookupKey(k.k);
      if (!hit || hit.tool.slug !== t.slug) misrouted.push(`${k.k} -> ${hit ? hit.tool.slug : 'nothing'} (owner ${t.slug})`);
    }
  }
  eq(misrouted, [], '4: every declared key resolves to its own owner');

  /* 009 classified gvb-command-center:excluded: as STUDENT data for as long as
     that list existed. It never could have matched anything: 010 keeps that in
     sessionStorage, which dies with the tab and no backup ever sees. There is
     deliberately no student-data rule for it here — asserted so nobody "fixes"
     it back in. It still resolves for labelling, through 010's own legacy
     prefix, which is what a leftover key deserves. */
  const excluded = REG.lookupKey('gvb-command-center:excluded:2026-09-04:Period 3');
  ok(excluded && excluded.tool.slug === 'command-center-dashboard',
    '4: a leftover excluded: key can still be named');
  eq(REG.classifyKey('gvb-command-center:excluded:2026-09-04:Period 3'), 'settings',
    '4: ...but is not student data — that rule was always dead');

  eq(REG.labelFor('nothing-writes-this'), null, '4: an unknown key has no owner');
  eq(REG.classifyKey('nothing-writes-this'), 'settings',
    '4: ...and is settings, so the year-end clear never touches it');
}

/* ── 4b. `legacy` names old data without widening what the guard accepts ─ */
{
  const legacyPrefixes = REG.tools.flatMap(t => (t.prefixes || []).filter(p => p.legacy).map(p => p.p));
  ok(legacyPrefixes.length >= 20,
    `4b: the old broad prefixes are kept for labelling (${legacyPrefixes.length})`);

  /* The whole point of narrowing: a key that only an old broad prefix would
     match must still be nameable, while check-registry.mjs (which ignores
     legacy entries) would refuse to call it covered. If these ever became the
     same set, a new key could be added to any of 20-odd tools and no guard
     would notice. */
  eq(REG.labelFor('gvb-review-board:somethingOldAndForgotten'), 'Quiz / Review Game Board',
    '4b: a leftover key under an old broad prefix is still named');
  const live = REG.tools.flatMap(t => (t.prefixes || []).filter(p => !p.legacy).map(p => p.p));
  ok(!live.some(p => 'gvb-review-board:somethingOldAndForgotten'.startsWith(p)),
    '4b: ...but no live prefix covers it, so a new key there still trips the guard');
}

/* ── 5. Write probes are marked, so a backup cannot capture one ──────── */
{
  const transient = REG.tools.flatMap(t => (t.keys || []).filter(k => k.transient).map(k => k.k));
  ok(transient.length >= 3, '5: the write probes are declared: ' + JSON.stringify(transient));
  ok(transient.every(k => /^__.+__$/.test(k)), '5: ...and every one of them looks like a probe');
  ok(REG.isTransient(transient[0]) && !REG.isTransient('np_rosters'),
    '5: isTransient tells them apart');
}

/* ── 6. Every IndexedDB database on the site is declared ─────────────── */
{
  const dbs = REG.databases().map(d => d.name).sort();
  eq(dbs, ['bmg-maps', 'gvb-media', 'rgb-audio', 'stviz-recovery'],
    '6: every database, not just the one 009 used to know');
  ok(REG.databases().every(d => d.tool && d.tool.title), '6: each names its tool');

  /* Which ones 009 ticks for the teacher is decided here, not there. A cache
     that re-downloads (bmg-maps) is left for them to choose; the shared media
     store holds photos nothing can replace, so it is ticked. */
  const onByDefault = REG.databases().filter(d => d.backupByDefault).map(d => d.name).sort();
  eq(onByDefault, ['gvb-media'], '6: only the irreplaceable one is backed up by default');
  ok(REG.databases().every(d => typeof d.backupByDefault === 'boolean'),
    '6: ...and every row answers the question, rather than leaving it undefined');
  /* The year archive (Path 3 P6) takes every database but a cache, so a
     database wrongly called a cache would be cleared out of nobody's archive. */
  eq(REG.databases().filter(d => d.cache).map(d => d.name), ['bmg-maps'],
    '6: the one cache is the map cache, and the year archive leaves only it out');
  ok(REG.databases().find(d => d.name === 'gvb-media').note.length > 20,
    '6: the shared media store says what it holds, so a backup can name it');
  /* 009 prints `note` under the database's name, and with none the teacher is
     shown `rgb-audio` and a checkbox. Two of the four were like that. */
  eq(REG.databases().filter(d => !(d.note.length > 20)).map(d => d.name), [],
    '6: every database says what it holds, not only the shared media store');
  ok(/re-download/.test(REG.databases().find(d => d.name === 'rgb-audio').note),
    '6: the clue recordings say that leaving them out loses them');
}

/* ── 7. href() is what 010 replaced five hardcoded filenames with ────── */
{
  eq(REG.href('classroom-timer'), '004-Classroom%20Timer.html',
    '7: the space is encoded — 010 had this one link unencoded');
  eq(REG.href('hall-pass-log'), '001-hall-pass-log.html', '7: and a plain name is unchanged');
  for (const slug of ['school-calendar-visualizer', 'class-roster-hub', 'seating-chart']) {
    ok(fs.existsSync(path.join(SITE, 'Tools', decodeURIComponent(REG.href(slug)))),
      `7: ${slug} resolves to a file that exists`);
  }
  let threw = false;
  try { REG.href('no-such-tool'); } catch (e) { threw = true; }
  ok(threw, '7: an unknown slug throws instead of returning a dead href');
}

/* ── 8. The categories are the ones index.html actually uses ─────────── */
{
  const idx = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const inIndex = new Set([...idx.matchAll(/<section class="cat"[^>]*data-cat="([^"]+)"/g)].map(m => m[1]));
  const unknown = [...new Set(REG.tools.map(t => t.category))].filter(c => !inIndex.has(c));
  eq(unknown, [], '8: no row invents a category the landing page does not have');
}

/* ── 9. The migration changed nothing a teacher can see ──────────────── */
{
  /* 009's STUDENT_KEYS and STUDENT_PREFIXES exactly as they stood before the
     registry replaced them (commit bcf8447). This is the whole reason to trust
     the swap: the year-end rollover deletes what classifyKey() calls student
     data, so a single difference here is somebody's roster either surviving a
     clear it should not have, or being deleted when it should not have been. */
  const OLD_STUDENT_KEYS = [
    'np_rosters', 'np_current', 'np_lucky', 'np_stats', 'np_history', 'np_hof', 'np_absent',
    'crh_students_v1', 'crh_archived_students', 'crh_archive_v1',
    'seating-chart-v1', 'behavior-points-tracker-sections', 'hall-pass-log-sections',
    'sslt_sections_v1', 'sslt_current_v1', 'lsct_sections_v1', 'lsct_current_v1',
    'lgrr_rosters', 'lgrr_current', 'gallery-walk-qr-sets',
    'novel-study-circles', 'novel-study-circles-current', 'pe-tournament-stations',
    'gtg-settings',
    'apl_portfolio_v1', 'fsat_tracker_v1', 'pcl_roster_v1', 'pcl_entries_v1',
    'sfpt_tracker_v1', 'tacg_cards_v1',
  ];
  const OLD_STUDENT_PREFIXES = [
    'gtg:', 'gvb-bracket:', 'gvb-grade-distribution:', 'gvb-command-center:excluded:',
    'gvb-exit-ticket:tally',
  ];
  const oldClassify = (k) =>
    (OLD_STUDENT_KEYS.includes(k) || OLD_STUDENT_PREFIXES.some(p => k.startsWith(p)))
      ? 'student' : 'settings';

  const probes = new Set([
    ...OLD_STUDENT_KEYS,
    ...REG.tools.flatMap(t => (t.keys || []).map(k => k.k)),
    ...OLD_STUDENT_PREFIXES.map(p => p + 'SAMPLE'),
    ...REG.tools.flatMap(t => (t.prefixes || []).map(p => p.p + 'SAMPLE')),
  ]);
  /* Keys no tool wrote when 009 still held the lists. The old rule could not
     classify a key that did not exist, so a difference here is not something a
     teacher can see change — it is a new key, and what matters about it is that
     a human decided whether it is student data. Naming it here IS that
     decision, and the assertion under this one keeps the list honest: only a
     key the registry marks `student` can diverge at all, because oldClassify
     calls anything it has never heard of settings. Add a line only with a
     reason.

       pcl_idnames_v1  Path 3 P4's id map in 068 Parent Contact Log:
                       {roster, ids:{id: name}}. A list of student names, so
                       the year-end rollover takes it with the rest. */
  /* conf-*: the parent conference sign-up's browser keys postdate 009's list; the
     three that hold a family's names are marked student data in the registry.
     crh_flags_v1: Path 3 P5's flags (v305), absent today and do not cold call
     by student id. Marks on named students, so the rollover deletes it whole. */
  const SINCE_THE_MIGRATION = ['pcl_idnames_v1', 'pcl_guardians_v1' /* 068's guardian name and preferred method by student name, WG09: student data, deleted at the rollover */, 'conf-who', 'conf-receipts', 'conf-demo-state', 'crh_flags_v1',
    'escape-room-builder:monitor-record' /* 019's teacher-monitor play record, v396 (Path 18 P4): team names, so student data */,
    'np_daily' /* 007's rollup of the picks np_history's 500-entry window let go, per day by student id, v455 (Path 15 P2): student data */,
    'gvb-roleplay:speaking' /* 014's speaking record, per class: marks naming pairs of students, v500 (AI-31); the year rollover keeps the criteria and drops the marks */,
    'subPlanBuilder.subSaid.v1' /* 044's "what the sub said", one typed note per date out, v446 (Path 10 P5): can name a student, so student data */,
    'np_skipped' /* 007's "Skip for today" list, { date, names }, v625 (G24): student names, so student data, deleted at the rollover like np_absent */,
    'np_ticks_off' /* 007's marks, v1128 (AI-513): student ids whose ticks in 006 count no more, no name; deleted at the rollover with the students */,
    'cjc_v1' /* 097's class jobs: each class's student names, jobs and 12 weeks, v646 (G27): student data; the rollover keeps the jobs and clears the students, weeks and memory */,
    'gvb-certificate-maker:awards' /* 042's year award log, [{ name, title, reason, iso }], v671 (G22): student names, so student data, deleted at the rollover */,
    'alc_v1' /* 123's attendance and lunch count, per class and day by roster id and name: student data, deleted at the rollover, v724 (G25) */,
    'mwt_v1' /* 124's missing-work tracker: each class's students and who owes what, v724 (G26): student data, deleted at the rollover */,
    'conference-scheduler' /* 153's conference evenings: each slot's student, id, guardian and private note, v1010 (WG26): student data; the rollover keeps each evening's settings and times and empties the slots' families and notes */,
    'performance-program' /* 155's concert programs: each piece's performers and soloists and each section's members, v1012 (WG28): student data; the rollover keeps the events and pieces and empties every performer name */,
    'classroom-library' /* 154's classroom books and equipment: every loan names a student, v1011 (WG27): student data; the rollover keeps the items and copies and drops the loans */,
    'drr:setups' /* 158's saved setups, by name: format, topic and each side's speaker names, v1015 (WE04): student data; the rollover keeps the format, topic and count and empties every name */,
    'drr:round' /* 158's round in progress, kept so a reload puts it back: format, topic, speaker names, place and clocks, v1015 (WE04): student data, deleted at the rollover */];

  /* Keys the old list DID have a chance to cover and did not, which a later
     session has deliberately reclassified. This is a different excuse from the
     one above and is kept apart from it on purpose: a key here IS something a
     teacher can see change, so the reason has to say what changes and why it is
     right. The assertion under this one makes the exemption one-directional —
     only a key the registry marks `student` may appear, so this list can excuse
     a settings→student correction and can never quietly excuse the dangerous
     direction, which is the whole point of section 9.

       apl_portfolios_v1  048's multi-portfolio store. The old list marks its
                          predecessor apl_portfolio_v1 (which the registry still
                          carries as `legacy: true`) student data, and 048's
                          load() migrates that blob INTO this key — same piece
                          titles, same artist names, same artist statements — so
                          the mark was lost in exactly the migration that moved
                          the data, and the two names classified the same records
                          two different ways. Every other migrated pair in
                          _shared/tool-registry.js (gtg:, gvb-grade-distribution:,
                          gvb-bracket:) marks both sides. What a teacher sees
                          change: the year-end rollover now takes last year's art
                          portfolios with the rest of last year's students, which
                          is what it already did to the leftovers of the same
                          content under the old name. Decided and marked in #248;
                          this shallow clone cannot date the key against the
                          pre-registry 009 list, so it is filed here rather than
                          claimed to be post-migration. */
  /*   gvb-roleplay:roster        014's per-class copy of a roster: { className:
                                  [studentName, ...] }. A list of student names.
       gvb-exit-ticket:triage     023's Paper Triage: { groupSize, students: [{
                                  id, name, status }] } — a student's name with a
                                  got / almost / reteach mark beside it, which is
                                  a per-student assessment record.
       gvb-writing-prompts:record 025's Writing Record: { [studentName]: [{ date,
                                  promptText, note, ... }] } — keyed by the
                                  student's name, with the teacher's conference
                                  note under each entry. The tool's own store
                                  comment calls it a per-student portfolio.
                                  All three were read for #252 (Path 6 P3's
                                  seventh increment) while deciding what a share
                                  link must never carry, and the same reading
                                  says the year-end rollover must take them:
                                  what a teacher sees change is that these three
                                  go with last year's students instead of
                                  surviving into the next class. */
  /*   The 2026-09-23 audit read all 191 keys and prefixes that were still
       unmarked. Five are student records whole, so the rollover now takes them:
       gvb-rubric-builder:scores:<rubric>   003's { studentName: { selections,
                                  overallComment } } — scored student work.
       pct:lastValues             085's fill-ins for the last letter written:
                                  Student, Parent/Guardian, Grade, Assignment.
       gvb-number-talks:strategyLibrary  024's strategies "for this year", each
                                  saved under a "Student name".
       socsem:data:<seminar>      084's seminar document: a dated session with
                                  its roster, speaking order and per-student
                                  tallies. The question text goes with it.
       gvb-field-trip:data:<trip> 043's slips for one dated trip: studentName,
                                  a pasted class list, slips collected and a
                                  chaperone per student. The trip text goes with it.
       What a teacher sees change: the year-end rollover lists and clears these
       with last year's students. Seven other keys mix student names into
       teacher content (certificate presets, civics simulations, review boards,
       016's checkout inventory, the sub plan's medical alerts, 038's datasets,
       018's live-run teams). They are deliberately NOT marked, because the
       rollover deletes whole keys and promises to keep templates. The fix is a
       tool change that splits the student field out; BACKLOG rank 6 carries it.
       (Since v301 the year rollover reduces those keys field by field instead,
       through BrRollover.RULES, and they stay unmarked.)
       gvb-exit-ticket:discussion 023's transcribed student responses, with no
                                  names. Devon, 2026-10-07, asked whether that
                                  is student data at a new year: "Oh, yeah
                                  wipe them" (v301). */
  const RECLASSIFIED_DELIBERATELY = ['apl_portfolios_v1', 'gvb-roleplay:roster', 'gvb-exit-ticket:triage', 'gvb-writing-prompts:record',
    'gvb-rubric-builder:scores:SAMPLE', 'pct:lastValues', 'gvb-number-talks:strategyLibrary', 'socsem:data:SAMPLE', 'gvb-field-trip:data:SAMPLE',
    'gvb-exit-ticket:discussion'];

  const changed = [...probes]
    .filter(k => !SINCE_THE_MIGRATION.includes(k))
    .filter(k => !RECLASSIFIED_DELIBERATELY.includes(k))
    .filter(k => oldClassify(k) !== REG.classifyKey(k));

  /* The one permitted difference among the keys that DID exist, and it is a fix
     rather than a regression: gvb-command-center:excluded: lives in
     sessionStorage, so no backup has ever contained it and the old rule could
     never fire. */
  eq(changed, ['gvb-command-center:excluded:SAMPLE'],
    '9: the registry classifies every key 009 knew about exactly as 009 did, except the one dead rule');

  const misfiled = [...SINCE_THE_MIGRATION, ...RECLASSIFIED_DELIBERATELY]
    .filter(k => REG.classifyKey(k) !== 'student');
  eq(misfiled, [],
    '9: every excused key is one the registry marks student data, so neither list can excuse the dangerous direction');

  const OLD_LABELLED = ['np_rosters', 'seating-chart-v1', 'scv_calendar_v1', 'ct_prefs',
    'gvb-review-board:current', 'gvb-timeline:current', 'escape-room-builder:rooms',
    'crh_students_v1', 'br_home_teacher', 'pe-tournament-stations'];
  const unnamed = OLD_LABELLED.filter(k => REG.labelFor(k) === null);
  eq(unnamed, [], '9: every key 009 used to name is still named');
}

/* ── 10. The year rollover's marks agree with its rules (Path 3 P6) ──────
   Each entry's `rollover` mark and BrRollover.RULES (br-rollover.js) say the
   same thing, so neither can be changed alone: a rule with no entry, an entry
   marked with no rule, or the two disagreeing. And every gvb-media namespace a
   tool uses is declared, with the student ones exactly those the rollover
   clears. */
{
  const rctx = vm.createContext({ window: { crypto: globalThis.crypto, TextEncoder }, document: { currentScript: null }, TextEncoder, setTimeout, clearTimeout });
  vm.runInContext('var self = window;', rctx);
  for (const f of ['_shared/tool-registry.js', 'Tools/backup-restore/br-rollover.js']) {
    vm.runInContext(fs.readFileSync(path.join(SITE, f), 'utf8'), rctx, { filename: f });
  }
  const RULES = rctx.window.BrRollover.RULES;
  const R = rctx.window.ToolRegistry;
  const MARK = { reduce: 'reduce', roster: 'reduce', index: 'reduce', ask: 'ask', keep: 'keep', delete: 'delete' };
  const VALUES = ['reduce', 'ask', 'keep', 'delete'];

  const noEntry = [], disagree = [];
  for (const r of RULES) {
    const name = r.key || r.prefix;
    const hit = R.lookupKey(r.key || r.prefix + '\u0001');
    const e = hit && hit.entry;
    if (!e || (r.key ? e.k !== r.key : e.p !== r.prefix)) { noEntry.push(name); continue; }
    const got = R.rolloverRule(r.key || r.prefix + 'x');
    if (got !== MARK[r.kind]) disagree.push(`${name}: rule ${r.kind}, registry ${got}`);
  }
  eq(noEntry, [], '10: every rollover rule has its own registry entry');
  eq(disagree, [], '10: every rule agrees with the entry\'s rollover mark (or its default)');

  const marked = [], badValue = [];
  for (const t of R.tools) {
    for (const e of [...(t.keys || []), ...(t.prefixes || [])]) {
      if (!('rollover' in e)) continue;
      const name = e.k || e.p;
      if (!VALUES.includes(e.rollover)) badValue.push(`${name}: ${e.rollover}`);
      const def = e.student ? 'delete' : 'keep';
      if (e.rollover === def) marked.push(`${name}: marked ${def}, which is its default`);
      if (!RULES.some(r => (e.k ? r.key === e.k : r.prefix === e.p))) marked.push(`${name}: marked ${e.rollover} with no rule`);
    }
  }
  eq(badValue, [], '10: a rollover mark is reduce, ask, keep or delete');
  eq(marked, [], '10: every mark has a rule and is not the default');
  eq(R.rolloverRule('no-such-key'), 'keep', '10: an unknown key is kept');
  eq(R.rolloverRule('np_history'), 'delete', '10: an unmarked student key is deleted');

  /* The namespaces in the tree: MediaDB.store/images({ ns: '…' }), or a
     file's `NAME = '…'` when it passes { ns: NAME }, or EscapeRoomImage.forNamespace('…', tool). */
  const found = new Set();
  const unresolved = [], seenDynamic = new Set();
  // The two { ns: name } sites whose name is not a constant, each with where its namespaces are found instead.
  const NS_DYNAMIC = {
    'Tools/009-backup-restore.html: ns': "the rollover's media.clear(ns), handed br-rollover.js's student namespaces, which the last check below holds",
    'Tools/escape-room-builder/er-image.js: NS': "create(NS, TOOL)'s parameter; its callers are the create( and forNamespace( rules below",
  };
  const walk = dir => {
    for (const d of fs.readdirSync(path.join(SITE, dir), { withFileTypes: true })) {
      const rel = path.join(dir, d.name);
      if (d.isDirectory()) { if (!/^(node_modules|test|vendor|\..*)$/.test(d.name)) walk(rel); continue; }   // a dot folder is untracked build output
      if (!/\.(js|mjs|html)$/.test(d.name)) continue;
      const src = fs.readFileSync(path.join(SITE, rel), 'utf8');
      for (const m of src.matchAll(/MediaDB\.(?:store|images)\(\{\s*ns:\s*'([a-z0-9-]+)'/g)) found.add(m[1]);
      for (const m of src.matchAll(/EscapeRoomImage\s*=\s*create\(\s*'([a-z0-9-]+)'/g)) found.add(m[1]);   // 019's own default store, which er-image.js builds at load
      for (const m of src.matchAll(/\.forNamespace\(\s*'([a-z0-9-]+)'/g)) found.add(m[1]);   // er-image.js's per-tool store (018's pictures)
      // { ns: <NAME> }: the namespace is that constant's literal in the same file (NS, GEO_NS…). A name the
      // file never assigns a literal is reported, so a namespace cannot hide behind one (AI-63, review L6).
      for (const m of src.matchAll(/MediaDB\.(?:store|images)\(\{\s*ns:\s*([A-Za-z_$][\w$]*)(?![\w$.])/g)) {
        const lit = [...src.matchAll(new RegExp('\\b' + m[1] + "\\s*=\\s*'([a-z0-9-]+)'", 'g'))].map(x => x[1]);
        if (lit.length) lit.forEach(n => found.add(n));
        else if (NS_DYNAMIC[rel + ': ' + m[1]]) seenDynamic.add(rel + ': ' + m[1]);
        else unresolved.push(rel + ': ns: ' + m[1]);
      }
    }
  };
  walk('Tools'); walk('_shared');
  eq(unresolved, [], '10: every { ns: NAME } in the tree resolves to a literal in its file');
  eq(Object.keys(NS_DYNAMIC).filter(k => !seenDynamic.has(k)), [], '10: every NS_DYNAMIC site is still in the tree');
  ok(found.has('bmg-geo'), "10: the scan sees 046's boundary files ({ ns: GEO_NS }), which it once missed");
  const declared = R.mediaNamespaces().map(n => n.ns);
  eq([...found].filter(n => !declared.includes(n)).sort(), [], '10: every gvb-media namespace a tool uses is declared');
  eq(declared.filter(n => !found.has(n)).sort(), [], '10: every declared namespace is used');
  const clears = [...fs.readFileSync(path.join(SITE, 'Tools/backup-restore/br-rollover.js'), 'utf8').matchAll(/media\.push\(\{ ns: '([a-z0-9-]+)', action: 'clear'/g)].map(m => m[1]);
  eq(R.mediaNamespaces().filter(n => n.student).map(n => n.ns), clears, '10: the student namespaces are exactly the ones the rollover clears');
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
