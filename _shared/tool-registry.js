/* tool-registry.js — the one machine-checked record of what every tool on this
   site saves, and where.

   Why this exists. Until now the only site-wide record lived inside 009 Backup
   & Restore as two hand-maintained arrays: KNOWN_GROUPS (76 rows, keyed on a
   display label and nothing else) and STUDENT_KEYS/STUDENT_PREFIXES (30 keys
   and 5 prefixes). Nothing checked either one, and both failed silently. A key
   the lists had never heard of showed up in a teacher's backup as "Other saved
   data" — unnamed — and, because anything unrecognised is treated as settings,
   the end-of-year rollover kept last year's students instead of clearing them.
   Four tools' keys had already been found missing after the fact.

   `Tools/board-check/check-registry.mjs` (npm run check:registry) resolves
   every localStorage call site in the tree back to a literal key or prefix and
   fails if this file does not declare it. The same script emits this data with
   --json, so the measurement and the guard are one code path rather than two
   that drift.

   WHAT A ROW MEANS.

     slug, title, file, category   from index.html, which is the only source on
                                   the site that carries all four.
     backupLabel                   present only where 009's teacher-facing name
                                   differs from the title, so the backup table
                                   keeps the wording teachers already know.
     keys      [{k, student?, transient?}]
     prefixes  [{p, student?}]     a family of keys built as PREFIX + something.
     share     {param}                the query parameter this tool's own
                                   Share.receive() reads (Path 6 P4). Present
                                   only on a tool that can open a shared link;
                                   _shared/handoffs.js resolves a "Send to…"
                                   through it, and handoffs.test.mjs fails if
                                   it disagrees with the page's source.

   `student` is per key, NOT per tool, and that is deliberate: the Name Picker's
   np_rosters is student data and its np_theme is not; 010's :excluded: list
   (held in sessionStorage, so in no row here) is and its :settings is not. A
   per-tool boolean cannot express either, and the
   end-of-year rollover — "keep my rubrics, drop last year's kids" — is exactly
   the question it has to answer. Anything not marked is settings, which is the
   conservative direction: the rollover never deletes a key it was not told
   about.

   `rollover` says what 009's "Start a new school year" does to the key, where
   that is not the default: a `student` entry is deleted, any other is kept.
   'reduce' (rewritten to keep its setup and lose the students: the roster
   shells, the mixed keys and the switchers' lists), 'ask' (free text that may
   name a student: the teacher chooses Keep or Clear), 'keep' (a student entry
   left alone, such as a switcher's current name). The rule that does it is in
   Tools/backup-restore/br-rollover.js's RULES, and registry-shape.test.mjs
   fails when a mark and a rule disagree. ToolRegistry.rolloverRule(key).

   `transient` marks a key that only ever exists for a moment — the write probes
   that ask whether storage works at all. It is real, it is written, and it must
   never appear in a backup.

   `legacy` marks a key or prefix nothing writes any more, kept so that a
   teacher who has used this site for a year still sees their leftover data
   under a name instead of under "Other saved data". Most of them are the old
   broad prefixes (gvb-review-board:, gtg:, …) that KNOWN_GROUPS used; the rows
   below declare the precise keys instead, because a broad prefix silently
   absorbs anything a tool adds later and leaves the guard with nothing to see.
   check-registry.mjs therefore does NOT count a legacy entry as coverage: a new
   key under an old prefix still has to be declared.

     idb       [{name, note?, backupByDefault?}]
                                   IndexedDB databases. Declared rather than
                                   discovered because indexedDB.databases() does
                                   not exist in Firefox, where enumeration
                                   silently returns nothing at all.
                                   `backupByDefault` marks one whose contents
                                   cannot be got back any other way, so 009
                                   ticks it for the teacher instead of leaving
                                   it to be noticed. Caches (bmg-maps) stay
                                   unticked: they re-download.
                                   `note` is the line 009 prints under the
                                   database's name. It is optional to this
                                   file's readers and required by
                                   registry-shape.test.mjs: a database with
                                   none shows as a bare internal name
                                   (rgb-audio and stviz-recovery did, until
                                   v240).
     reads / readPrefixes          another tool's keys this tool only reads.
                                   TWENTY-SIX rows read np_rosters (28 tool
                                   pages mention the key at all, counting its
                                   owner 007, its writer 006 and 009, which
                                   backs up every key generically). This said
                                   "twelve" until 2026-09-04 and was never
                                   right; it is one node -e away from checkable,
                                   so check it rather than carrying it forward.
                                   Two rows WRITE another tool's key: 010 writes
                                   hall-pass-log-sections, and `shared` writes
                                   np_rosters + crh_students_v1 on a tool's
                                   behalf via _shared/roster.js. Ownership is
                                   decided by who writes.
     dynamic                       a call site the extractor could not resolve
                                   to a literal, acknowledged here so that a
                                   human has looked at it once. Currently empty
                                   across all 86 tools.

   One thing to know before the storage rollout reaches them: 028 and 039 each
   define a PRIVATE object called `Store` (their own save/load/remove over a
   data prefix). Those are not _shared/store.js, and both will have to rename
   theirs before they can adopt the shared one.

   Plain global script, not an ES module, and the data is inline rather than
   fetched JSON: half this site's tools use classic scripts, and the offline
   copy runs from file://, where a fetch of a sibling JSON file is blocked.

*/
(function (global) {
  'use strict';

  var TOOLS = [
    {
      slug: 'shared',
      title: 'Shared — accessibility and theme preference',
      file: '_shared/a11y.js',
      category: 'platform',
      backupLabel: 'Shared — theme preference and school colours',
      keys: [
        /* Two write probes, both shared code's, both removed the instant they
           are written, both declared so a backup can recognise one rather than
           capture it. `__gvb_save_probe__` is _shared/gvb-save.js's and had
           never been declared: its write was `ls.setItem(probe, '1')` on a
           local alias, which check:registry's call-site scan could not see, so
           the guard had never asked for it. The probe is spelled out in full
           there now, so the scan sees it and this row can go stale if it ever
           stops being written. */
        { k: '__gvb_save_probe__', transient: true },
        { k: '__gvb_store_probe__', transient: true },
        { k: 'gvb-a11y-prefs' },
        { k: 'gvb-brand:settings.v1' }, // the school accent: a setting, not student data
        { k: 'gvb-home-cats' },
        { k: 'gvb-home-recent' }, // G01: the home page's last six tools opened from it, slugs only
        { k: 'gvb-home-view' }, // G03: the home page's view, 'subject' (default) or 'tasks'
        { k: 'gvb-remote:last' }, // G05: Tools/remote/remote.html's last board tool, { title, at }; no student data
        { k: 'gvb-tools-theme', legacy: true },
      ],
      /* The shared media store (_shared/media-db.js). ONE database for every
         tool's images, namespaced by a prefix on the record id rather than
         split into a database each: nine databases would be nine rows here and
         nine chances to leave one out of a backup, which is the failure this
         file exists to end. It is declared before it has records in it on
         purpose — 009 opens a declared database, finds it empty and deletes it
         again, so an empty declaration costs nothing and a missing one costs a
         teacher their photos. */
      idb: [
        { name: 'gvb-media', backupByDefault: true, note: 'Images teachers have added — student photos, source documents, logos. Nothing re-downloads these, so they are included in a backup unless you untick them.',
          /* Every namespace a tool keeps in it (MediaDB.store/images({ ns })).
             `student: true` is cleared by the year rollover, whole: Seating
             Chart's photos are the only student images on the site.
             (`bmg-geo` is 046's dropped boundary files, GeoJSON rather than an
             image, kept here so a backup has them: bmg-geo-store.js.)
             registry-shape.test.mjs fails on a namespace in the tree that is
             not listed here. ToolRegistry.mediaNamespaces(). */
          namespaces: [
            { ns: 'seating', student: true },
            { ns: 'bmg-geo' }, { ns: 'cam' }, { ns: 'class-screen' }, { ns: 'ct-sounds' }, { ns: 'dbq' }, { ns: 'dkb' }, { ns: 'escape-room' }, { ns: 'fsb' }, { ns: 'htcm' },
            { ns: 'labels' }, { ns: 'ppg' }, { ns: 'psa' }, { ns: 'rgb' }, { ns: 'scavenger-hunt' }, { ns: 'stviz-trace' }, { ns: 'tlb' }, { ns: 'vocab' },
          ] },
      ],
      /* _shared/roster.js writes both of these on a tool's behalf, so a
         call-site scan now attributes them here rather than to 006. Neither is
         OWNED here — np_rosters belongs to the Name Picker's row and
         crh_students_v1 to Class Roster Hub's, which is what decides how a
         backup labels them and whether the year-end clear takes them. */
      writes: [
        'np_rosters',
        'crh_students_v1',
        /* _shared/question-bank.js writes the site's question bank. It is
           OWNED by Review Game Board's row, the page a teacher edits it on,
           which is where a backup labels it. */
        'gvb-question-bank',
        /* _shared/book-titles.js writes the shared list of book titles (E08).
           OWNED by Novel Study Circles' row (027). */
        'gvb-book-titles',
      ],
    },
    {
      slug: 'name-picker',
      title: 'Name Picker',
      file: 'Tools/007-Name%20Picker.html',
      category: 'classroom-mgmt',
      share: { param: 'roster' },
      keys: [
        { k: 'np_absent', student: true },
        { k: 'np_crazy' },
        { k: 'np_current', student: true },
        { k: 'np_daily', student: true },
        { k: 'np_history', student: true },
        { k: 'np_hof', student: true },
        { k: 'np_lucky', student: true },
        { k: 'np_lucky_enabled' },
        { k: 'np_options' },
        { k: 'np_prompts', rollover: 'ask' },
        { k: 'np_retro_active' },
        { k: 'np_retro_unlocked' },
        { k: 'np_rosters', student: true, rollover: 'reduce' },
        { k: 'np_skipped', student: true },
        { k: 'np_stats', student: true },
        { k: 'np_theme' },
        { k: 'np_theme_packs' },
        /* AI-513: which students' ticks in 006 count no more, because a class list was changed here: { id: hash of the name }, no name (LeaveAsk.hub) */
        { k: 'np_ticks_off', student: true },
      ],
      /* Path 15 P4: the Prompts tab can draw its task from the teacher's question bank. Read with peek(), never written. */
      reads: [
        'gvb-question-bank',
      ],
    },
    {
      slug: 'seating-chart',
      title: 'Seating Chart Generator',
      file: 'Tools/005-Seating%20Chart%20Generator.html',
      category: 'classroom-mgmt',
      share: { param: 'section' },
      /* Student photos are not in this key since Path 4 P4: the chart holds
         `idb:` references and the images are in `gvb-media` (declared on the
         site row above) under the `seating/` namespace. They are student
         data; a year-end clear that empties this key leaves them as orphans,
         which the tool deletes on its next load. */
      keys: [
        { k: 'seating-chart-v1', student: true, rollover: 'reduce' },
      ],
      /* Live mode (Path 14 P5): a tap marks a student absent today in the
         flags sidecar (_shared/student-flags.js, by roster id), or, with the
         tap switch on Point or Pass, writes one point into 008's sections or
         starts a pass in 001's (seating-chart/seating-handoff.mjs). Each key
         stays its owner's; check:registry's HANDOFF check holds this list. */
      writes: [
        'behavior-points-tracker-sections',
        'crh_flags_v1',
        'hall-pass-log-sections',
      ],
      reads: [
        'crh_students_v1',
        'np_rosters',
      ],
    },
    {
      slug: 'classroom-timer',
      title: 'Classroom Timer',
      file: 'Tools/004-Classroom%20Timer.html',
      category: 'classroom-mgmt',
      keys: [
        { k: 'ct_prefs' },
        { k: 'ct_running_v1' },
      ],
      reads: [
        'scv_calendar_v1',
      ],
    },
    {
      slug: 'group-team-generator',
      title: 'Group / Team Generator',
      file: 'Tools/002-group-team-generator.html',
      category: 'classroom-mgmt',
      share: { param: 'groups' },
      keys: [
        { k: 'gtg-settings', student: true },
        { k: 'gtg:current', student: true, rollover: 'keep' },
        { k: 'gtg:list', student: true, rollover: 'reduce' },
      ],
      prefixes: [
        { p: 'gtg:', student: true, legacy: true },
        { p: 'gtg:data:', student: true, rollover: 'reduce' },
      ],
      reads: [
        'crh_students_v1',
        'np_rosters',
        'seating-chart-v1',
      ],
    },
    {
      slug: 'behavior-points-tracker',
      title: 'Behavior & Points Tracker',
      file: 'Tools/008-behavior-points-tracker.html',
      category: 'classroom-mgmt',
      share: { param: 'teams' },
      keys: [
        { k: 'behavior-points-tracker-sections', student: true, rollover: 'reduce' },
      ],
      reads: [
        'crh_students_v1',
        'np_rosters',
        'seating-chart-v1',
      ],
    },
    {
      slug: 'hall-pass-log',
      title: 'Digital Hall Pass / Sign-Out Log',
      file: 'Tools/001-hall-pass-log.html',
      category: 'classroom-mgmt',
      keys: [
        { k: 'hall-pass-log-sections', student: true, rollover: 'reduce' },
      ],
      reads: [
        'crh_students_v1',
        'np_rosters',
        'scv_calendar_v1',
      ],
    },
    {
      slug: 'class-roster-hub',
      title: 'Class Roster Hub',
      file: 'Tools/006-class-roster-hub.html',
      category: 'classroom-mgmt',
      share: { param: 'roster' },
      keys: [
        { k: 'crh_archive_v1', student: true, rollover: 'reduce' },
        { k: 'crh_archived_students', student: true },
        /* Path 3 P5's flags (absent today, do not cold call) by student id;
           _shared/student-flags.js. Never shared; deleted whole at rollover. */
        { k: 'crh_flags_v1', student: true },
        { k: 'crh_students_v1', student: true, rollover: 'reduce' },
      ],
      /* Still the tool that puts rosters on disk, but it does it through
         _shared/roster.js now, so the scan sees the write on the shared row
         above rather than here. Kept because ownership of the ACT is what this
         column records, and a reader asking "which tool writes my rosters"
         wants this answer, not "_shared/". */
      writes: [
        'np_rosters',
        'np_ticks_off',   // AI-513: cut down or taken off where a save does not fit; never filled here
        '__gvb_store_probe__',      // is there room left after a save with ticks?
      ],
      reads: [
        'seating-chart-v1',
        /* WG01 (b): the Student snapshot card reads one student's rows, through StudentSnapshot, for the teacher's
           screen and one printed page. It writes none of them and puts none in a share link, an export or a handoff.
           np_rosters and crh_students_v1 (the machine's rosters, for the same-name check) are this page's own. */
        'alc_v1',
        'mwt_v1',
        'pcl_entries_v1',
        'pcl_idnames_v1',
        'gvb-command-center:settings',
        // WG01 (c): the closed fold 'From other tools', printed only when the teacher ticks it.
        'behavior-points-tracker-sections',
        'hall-pass-log-sections',
        'sslt_sections_v1',
        'gvb-certificate-maker:awards',
        'fsat_tracker_v1',
        // the names somebody was kept apart from in 013; none of its records
        'lsct_sections_v1',
      ],
    },
    {
      slug: 'command-center-dashboard',
      title: 'Command Center (Daily Dashboard)',
      file: 'Tools/010-command-center-dashboard.html',
      category: 'classroom-mgmt',
      keys: [
        { k: 'gvb-command-center:settings' },
      ],
      prefixes: [
        { p: 'gvb-command-center:', legacy: true },
      ],
      writes: [
        'hall-pass-log-sections',
      ],
      reads: [
        'ct_prefs',
        'ct_running_v1',
        'np_rosters',
        'scv_calendar_v1',
        'seating-chart-v1',
        /* WG03: today's plan for the Do Now panel, read only, through TodayPlan (107 first, then 119's week plan). */
        'daily-agenda',
        'lesson-week-grid',
        /* WG04: the "Needs attention" panel reads these for counts only (never a name), through StudentSnapshot. */
        'crh_flags_v1',
        'mwt_v1',
        'pcl_entries_v1',
        'hall-pass-log-sections',
      ],
    },
    {
      slug: 'class-screen',
      title: 'Class Screen',
      file: 'Tools/087-class-screen.html',
      category: 'classroom-mgmt',
      share: { param: 'groups' },
      keys: [
        /* Teacher content (screens and widgets) that can hold student names a
           teacher sent from 002: a group display's `fixed` groups. Not marked
           student; the rollover strips only those names (G12, v668). */
        { k: 'cls-screen:state', rollover: 'reduce' },
      ],
      reads: [
        'gvb-command-center:settings',
        'np_rosters',
        'scv_calendar_v1',
        /* WG03: "Fill from Daily Agenda" on the Agenda widget, read only, through TodayPlan. */
        'daily-agenda',
        'lesson-week-grid',
      ],
    },
    {
      slug: 'duty-roster-builder',
      title: 'Duty Roster Builder',
      file: 'Tools/058-duty-roster-builder.html',
      category: 'classroom-mgmt',
      share: { param: 'duties' },
      keys: [
        { k: 'drb_roster_v1', rollover: 'reduce' },
      ],
      /* Path 3 P3 wired this tool's "Load from a saved roster" control to
         _shared/roster.js; it reads np_rosters and never writes it. */
      reads: [
        'np_rosters',
      ],
    },
    {
      slug: 'class-jobs-chart',
      title: 'Class Jobs Chart',
      file: 'Tools/097-class-jobs-chart.html',
      category: 'classroom-mgmt',
      /* One key per teacher: each class's students (names and this tool's own
         ids), its jobs, its last 12 weeks and the rotation memory. Names are
         student data; the rollover keeps each class's jobs and roster link
         and clears its students, weeks and memory. It reads the
         roster and its sidecar (to follow a rename) and 006's "Absent today"
         flags, and the school calendar (a daily class draws on school days only),
         and writes none of them. */
      keys: [
        { k: 'cjc_v1', student: true, rollover: 'reduce' },
      ],
      reads: [
        'crh_flags_v1',
        'crh_students_v1',
        'np_rosters',
        'scv_calendar_v1',
      ],
    },
    {
      slug: 'socratic-seminar-prep-organizer',
      title: 'Socratic Seminar Prep & Tracker',
      file: 'Tools/084-socratic-seminar-prep-organizer.html',
      category: 'classroom-mgmt',
      keys: [
        { k: 'socsem:current' },
        { k: 'socsem:list', rollover: 'reduce' },
      ],
      prefixes: [
        { p: 'socsem:data:', student: true, rollover: 'reduce' },   // a dated seminar: its roster, speaking order and per-student tallies (2026-09-23 audit); speakSeconds is the projected queue's turn length. Whose turn it is and the timer are never stored
      ],
      reads: [
        'np_rosters',
      ],
      writes: [
        'gvb-class-text', // WE13: the class text, written only by its editor in _shared/class-text.js (owned by 072)
        'gvb-book-titles', // WE13: class-text.js adds the class's title and author to the shared list (owned by 027)
      ],
    },
    {
      slug: 'schedule-browser',
      title: 'Schedule Browser',
      file: 'Tools/034-schedule-browser.html',
      category: 'scheduling-subs',
      backupLabel: 'Schedule Browser (sample school)',
      keys: [
        { k: 'br_home_teacher' },
        { k: 'br_personal_notes_v1' },
      ],
    },
    {
      slug: 'layout-visualizer',
      title: 'School Layout Visualizer',
      file: 'Tools/035-schedule-visualizer.html',
      category: 'scheduling-subs',
      /* Each floor's trace image is not in `stviz_blueprint` since Path 4 P4:
         `traceImage.dataUrl` holds an `idb:` reference and the images are in
         `gvb-media` (declared on the site row above) under the `stviz-trace/`
         namespace, and so do the snapshot slots taken since. A floor plan is
         teacher content, not student data. Images no saved blueprint or
         snapshot points at are deleted when the tool next loads. */
      keys: [
        { k: 'stviz_blueprint' },
        { k: 'stviz_checks' },   // Path 11 P5: accepted check findings, { v: 1, acks }
        { k: 'stviz_onboarded' },
        { k: 'stviz_schedules' },
        { k: 'STVIZ_SESSION_OPEN_v1' },
        { k: 'stviz_settings' },
        { k: 'stviz_viz_prefs' },
        { k: 'stviz_whatif' },
      ],
      prefixes: [
        { p: 'stviz_', legacy: true },
        { p: 'stviz_blueprint' },
        { p: 'stviz_settings' },
        { p: 'STVIZ_SNAPSHOT_' },
      ],
      /* 032's calendar, for "From the School Calendar" under the bell schedule
         editor (Path 9 P1): read through SchoolDay.read(), never written. */
      reads: [
        'scv_calendar_v1',
      ],
      idb: [
        { name: 'stviz-recovery', note: 'Automatic recovery points for the Schedule Visualizer, its last three. Safe to leave out: the layout itself is saved in ordinary storage and is already in the backup.' },
      ],
    },
    {
      slug: 'school-calendar-visualizer',
      title: 'School Calendar Visualizer',
      file: 'Tools/032-School%20Calendar%20Visualizer.html',
      category: 'scheduling-subs',
      keys: [
        /* `__scv_probe__` was here until scv-store.js adopted _shared/store.js;
           the blocked-storage probe is Store's `__gvb_store_probe__` now, and
           that one is declared on the `shared` row. */
        { k: 'scv_calendar_v1' },
        { k: 'scv_view_cols' },
        { k: 'scv_week_start' },
      ],
      /* 035's settings, for "Import from the Schedule Visualizer" on the bell
         schedules card (Path 9 P1). Read once on a click, never written. */
      reads: [
        'stviz_settings',
      ],
    },
    {
      slug: 'sub-plan-builder',
      title: 'Sub Plan Builder',
      file: 'Tools/044-Sub%20Plan%20Builder.html',
      category: 'scheduling-subs',
      share: { param: 'plan' },
      keys: [
        { k: 'subPlanBuilder.history.v1', rollover: 'ask' },
        { k: 'subPlanBuilder.lastAbsence.v1' },
        { k: 'subPlanBuilder.standingDetails.v1', rollover: 'reduce' },
        /* What the sub said, one typed note per date out. Not in the share link, history, .docx or text copy.
           The teacher types it, so it can name a student: student data, deleted at the year-end rollover. */
        { k: 'subPlanBuilder.subSaid.v1', student: true },
      ],
    },
    {
      slug: 'sub-binder-generator',
      title: 'Sub Binder / Day Bundle Generator',
      file: 'Tools/045-sub-binder-generator.html',
      category: 'scheduling-subs',
      share: { param: 'binder' },
      keys: [
        { k: 'gvb-sub-binder:included-sections.v1' },
        { k: 'gvb-sub-binder:today-lesson', rollover: 'ask' },
      ],
      reads: [
        'behavior-points-tracker-sections',
        'drb_roster_v1',
        'gvb-exit-ticket:customPrompts',
        'hall-pass-log-sections',
        'scv_calendar_v1',
        'sdb_directory_v1',
        'seating-chart-v1',
        'snfs_slip_v1',
        'subPlanBuilder.history.v1',
        'subPlanBuilder.lastAbsence.v1',
        'subPlanBuilder.standingDetails.v1',
      ],
    },
    {
      slug: 'packet-builder',
      title: 'Packet Builder',
      file: 'Tools/090-packet-builder.html',
      category: 'scheduling-subs',
      /* The layout and the presets are section ids only; no section's content
         is copied here (Path 10 P1). `reads` is the union of the providers'
         storageKeys in Tools/packet-builder/providers.js, and
         Tools/packet-builder/test/providers.test.mjs holds the two equal. */
      keys: [
        { k: 'gvb-packet:layout.v1' },
        { k: 'gvb-packet:presets.v1' },
        /* When the Emergency binder was last printed and a fingerprint of each source key then
           (_shared/binder-stale.js). No data is copied; index.html and 010 read it for the reminder. */
        { k: 'gvb-packet:evergreen.v1' },
      ],
      reads: [
        'behavior-points-tracker-sections',
        'cjc_v1',
        'crh_students_v1',
        'daily-agenda',
        'drb_roster_v1',
        'gvb-exit-ticket:customPrompts',
        'gvb-field-trip:data:',
        'gvb-field-trip:list',
        'gvb-question-bank',
        'hall-pass-log-sections',
        'lesson-week-grid',
        'np_rosters',
        'scv_calendar_v1',
        'sdb_directory_v1',
        'seating-chart-v1',
        'snfs_slip_v1',
        'subPlanBuilder.history.v1',
        'subPlanBuilder.lastAbsence.v1',
        'subPlanBuilder.standingDetails.v1',
        'tacg_cards_v1',
      ],
    },
    {
      slug: 'sub-note-feedback-slip',
      title: 'Sub Note / Feedback Slip Generator',
      file: 'Tools/076-sub-note-feedback-slip-generator.html',
      category: 'scheduling-subs',
      share: { param: 'slip' },
      keys: [
        { k: 'snfs_slip_v1' },
      ],
    },
    {
      slug: 'daily-agenda',
      title: 'Daily Agenda',
      file: 'Tools/107-daily-agenda.html',
      category: 'scheduling-subs',
      /* One document (G28): the days, each with its Do Now, objective, agenda
         (with ticks), materials and homework, and the class name. Lesson
         content, not student data. The Packet Builder's 'daily-agenda'
         provider reads it for 044 and 090; nothing else writes it. */
      keys: [
        { k: 'daily-agenda' },
      ],
      /* 'lesson-week-grid' is 119's week plan, read through LessonWeek.dayCells() for "Pull from the week plan"
         and never written (G30 session 2). */
      reads: [
        'lesson-week-grid',
        'scv_calendar_v1',
      ],
    },
    {
      slug: 'lesson-plan-week-grid',
      title: 'Lesson Plan Week Grid',
      file: 'Tools/119-lesson-plan-week-grid.html',
      category: 'scheduling-subs',
      /* One document (G30): the classes (rows) and up to 40 weeks of cells, each a
         topic, objective, Do Now, activities, homework, materials and standard.
         Lesson content, not student data. Its Fill reads 032's calendar plan and
         never writes it; readers of this key (G30 session 2) never write it. */
      keys: [
        { k: 'lesson-week-grid' },
      ],
      reads: [
        'scv_calendar_v1',
      ],
    },
    {
      slug: 'staff-directory-builder',
      title: 'Staff Directory / Quick-Reference Builder',
      file: 'Tools/075-staff-directory-builder.html',
      category: 'scheduling-subs',
      share: { param: 'directory' },
      keys: [
        { k: 'sdb_directory_v1', rollover: 'reduce' },
        { k: 'sdb_prefs_v1' },
      ],
      /* Path 3 P3 wired this tool's "Load from a saved roster" control to
         _shared/roster.js; it reads np_rosters and never writes it. */
      reads: [
        'np_rosters',
      ],
    },
    {
      slug: 'grade-checker',
      title: 'Final Grade Checker',
      file: 'Tools/036-final_grade_checker.html',
      category: 'assessment-grading',
      keys: [
        { k: 'final-grade-checker:settings-v1' },
      ],
      reads: [
        'np_rosters',
        'scv_calendar_v1',
      ],
    },
    {
      slug: 'rubric-builder',
      title: 'Rubric Builder',
      file: 'Tools/003-rubric-builder.html',
      category: 'assessment-grading',
      share: { param: 'rubric' },
      keys: [
        { k: 'gvb-rubric-builder:current' },
        { k: 'gvb-rubric-builder:list' },
      ],
      prefixes: [
        { p: 'gvb-rubric-builder:', legacy: true },
        { p: 'gvb-rubric-builder:data:' },
        { p: 'gvb-rubric-builder:scores:', student: true },   // { studentName: { selections, overallComment } } — scored work (2026-09-23 audit)
      ],
      writes: [
        'gvb-grade-distribution:current',
        'gvb-grade-distribution:data:',
        'gvb-grade-distribution:list',
      ],
      reads: [
        'np_rosters',
      ],
    },
    {
      slug: 'grade-distribution-visualizer',
      title: 'Grade Distribution Visualizer',
      file: 'Tools/037-grade-distribution-visualizer.html',
      category: 'assessment-grading',
      keys: [
        { k: 'gvb-grade-distribution:current', student: true, rollover: 'keep' },
        { k: 'gvb-grade-distribution:list', student: true, rollover: 'reduce' },
      ],
      prefixes: [
        { p: 'gvb-grade-distribution:', student: true, legacy: true },
        { p: 'gvb-grade-distribution:data:', student: true, rollover: 'reduce' },
      ],
    },
    {
      slug: 'exit-ticket-generator',
      title: 'Exit Ticket / Bell Ringer Generator',
      file: 'Tools/023-exit-ticket-generator.html',
      category: 'assessment-grading',
      /* The share link carries the My Prompts bank and the prompt sets —
         never a tally, a triage name, a response or a setting. */
      share: { param: 'prompts' },
      keys: [
        { k: 'gvb-exit-ticket:activeSet' },
        { k: 'gvb-exit-ticket:categoryTally', rollover: 'reduce' },
        { k: 'gvb-exit-ticket:customPrompts' },
        /* What students wrote, with no names on it. Devon, 2026-10-07, asked
           whether that is student data at a new year: "Oh, yeah wipe them".
           The category tally beside it is unmarked: its categories are setup,
           and the year rollover's own rule empties only its counts. */
        { k: 'gvb-exit-ticket:discussion', student: true },
        { k: 'gvb-exit-ticket:sets' },
        { k: 'gvb-exit-ticket:settings' },
        { k: 'gvb-exit-ticket:tally', student: true },
        /* { groupSize, students: [{ id, name, status }], savedOn?, dismissedOn? }
           — names with a got/almost/reteach mark beside each; `savedOn` is the
           local date a mark was last made and `dismissedOn` the date the
           Prompt & Display tab's reteach-count reminder was dismissed (G19). */
        { k: 'gvb-exit-ticket:triage', student: true },
      ],
      prefixes: [
        { p: 'gvb-exit-ticket:', legacy: true },
        /* 009's old list held this as a PREFIX, not a key, so a leftover
           gvb-exit-ticket:tally<something> counted as student data. Only the
           exact key exists today, but the family is kept so the year-end clear
           still removes an older one. */
        { p: 'gvb-exit-ticket:tally', student: true, legacy: true },
      ],
      reads: [
        'np_rosters',
      ],
    },
    {
      slug: 'testing-accommodations-card-generator',
      title: 'Testing Accommodations Reference Card Generator',
      file: 'Tools/077-testing-accommodations-card-generator.html',
      category: 'assessment-grading',
      /* The share link carries the accommodation NAMES only — never the roster,
         a tick or a note. The key stays student data; what travels is a subset
         of it that has no student in it at all. */
      share: { param: 'accommodations' },
      keys: [
        { k: 'tacg_cards_v1', student: true, rollover: 'reduce' },
      ],
      /* Path 3 P3 wired this tool's "Load from a saved roster" control to
         _shared/roster.js; it reads np_rosters and never writes it. */
      reads: [
        'np_rosters',
      ],
    },
    {
      slug: 'bracket-tournament-generator',
      title: 'Bracket / Tournament Generator',
      file: 'Tools/020-bracket-tournament-generator.html',
      category: 'games-rewards',
      share: { param: 'bracket' },
      keys: [
        { k: 'gvb-bracket:current', student: true, rollover: 'reduce' },
        { k: 'gvb-bracket:list', student: true, rollover: 'reduce' },
      ],
      prefixes: [
        { p: 'gvb-bracket:', student: true, legacy: true },
        { p: 'gvb-bracket:data:', student: true, rollover: 'reduce' },
      ],
      /* The site's question bank (Path 12 P2): 020's academic-tournament
         mode lists it and reads a match's questions from it, through
         _shared/question-bank.js's peek(), which writes nothing. 020 never
         writes the bank. The bank is OWNED by Review Game Board's row. */
      reads: [
        'gvb-question-bank',
        'gvb-review-board-bank:entries',
        'np_rosters',
      ],
    },
    {
      slug: 'review-game-board',
      title: 'Quiz / Review Game Board',
      file: 'Tools/030-review-game-board.html',
      category: 'games-rewards',
      /* Clue images are not in these keys since Path 4 P4: a clue's `image`
         holds an `idb:` reference and the pictures are in `gvb-media`
         (declared on the site row above) under the `rgb/` namespace. Teacher
         content (maps, cartoons, primary sources), not student data. Pictures
         no saved board points at are deleted when the tool next loads. Clue
         audio is separate, in `rgb-audio` below; the bank holds no pictures. */
      /* The question bank is the site's shared one since v265 (Path 12 P1):
         `gvb-question-bank`, written by _shared/question-bank.js and edited
         here. Teacher content, not student data. The bank's old key is read
         by that module on every load and never written or removed, so a
         backup made before v265 still restores. */
      /* The page RECEIVES a link and makes none: `?questions=` carries
         questions another tool sends for the bank (053's, through
         _shared/handoffs.js). They are shown, and stored in the bank only
         when the teacher says so; no key is written until then. */
      share: { param: 'questions' },
      keys: [
        { k: 'gvb-question-bank' },
        { k: 'gvb-review-board-bank:entries', legacy: true },
        { k: 'gvb-review-board:__probe' },
        { k: 'gvb-review-board:current' },
        { k: 'gvb-review-board:list' },
        { k: 'gvb-review-board:projector' },
      ],
      prefixes: [
        { p: 'gvb-review-board:', legacy: true },
        { p: 'gvb-review-board:data:', rollover: 'reduce' },
      ],
      idb: [
        { name: 'rgb-audio', note: 'Clue recordings for the Review Game Board. Nothing re-downloads these, so tick this to keep them: without it a restored board comes back with no audio.' },
      ],
      reads: [
        'np_rosters',
      ],
    },
    {
      slug: 'qr-scavenger-hunt-builder',
      title: 'QR Scavenger Hunt Builder',
      file: 'Tools/018-qr-scavenger-hunt-builder.html',
      category: 'games-rewards',
      share: { param: 'hunt' },
      /* The site's question bank (Path 12 P2, increment 6): the Question bank card lists it through
         _shared/question-bank.js's peek(), which writes nothing. The bank is OWNED by Review Game Board's row. */
      reads: [
        'gvb-question-bank',
        'gvb-review-board-bank:entries',
      ],
      keys: [
        { k: 'qr-scavenger-hunt-sets', rollover: 'reduce' },
        { k: 'qr-scavenger-hunt-settings' },
      ],
    },
    {
      slug: 'escape-room-builder',
      title: 'Digital Escape Room / Puzzle Lock Builder',
      file: 'Tools/019-escape-room-builder.html',
      category: 'games-rewards',
      share: { param: 'room' },
      /* The site's question bank (Path 12 P2, increment 6): the Question bank card lists it through
         _shared/question-bank.js's peek(), which writes nothing. The bank is OWNED by Review Game Board's row. */
      reads: [
        'gvb-question-bank',
        'gvb-review-board-bank:entries',
      ],
      /* Station clue images are not in this key since Path 4 P4: each station
         holds an `idb:` reference and the images are in `gvb-media` (declared
         on the site row above) under the `escape-room/` namespace. Rooms and
         their images are teacher content, not student data. Images no saved
         room points at are deleted when the tool next loads. */
      keys: [
        { k: 'escape-room-builder:rooms' },
        { k: 'escape-room-progress:' },
        /* The teacher monitor's record of a room's play (Path 18 P4): when each team moved off each station,
           under the team names the teacher typed, so it is student data. Kept on the teacher's device only. */
        { k: 'escape-room-builder:monitor-record', student: true },
      ],
      prefixes: [
        { p: 'escape-room-builder:', legacy: true },
      ],
    },
    {
      slug: 'qr-code-generator',
      title: 'QR Code Generator',
      file: 'Tools/016-qr-code-generator.html',
      category: 'games-rewards',
      /* The share link carries the Recently generated codes — never a Wi-Fi
         code (it holds the password), the inventory or a bulk list. */
      share: { param: 'codes' },
      keys: [
        { k: 'qr-code-generator-inventory', rollover: 'reduce' },
        { k: 'qr-code-generator-recent', rollover: 'ask' },
        { k: 'qr-code-generator-settings' },
      ],
      reads: [
        'np_rosters',
      ],
    },
    {
      slug: 'certificate-award-maker',
      title: 'Certificate & Award Maker',
      file: 'Tools/042-certificate-award-maker.html',
      category: 'games-rewards',
      /* The logo/crest and signature images are not in these keys since Path 4
         P4: a preset's `logo` and `signatureImage` hold an `idb:` reference
         (the field names were kept), and the images are in `gvb-media`
         (declared on the site row above) under the `cam/` namespace, 200 px
         PNGs stored once however many presets use them. Teacher content, not
         student data. Images nothing saved points at are deleted when the tool
         next loads. `:last` is the pre-presets single slot: it is promoted to a
         preset named "My Certificate" and then removed, which is why it is a
         key here and no longer only in `reads`. */
      keys: [
        { k: 'gvb-certificate-maker:current' },
        { k: 'gvb-certificate-maker:last', rollover: 'reduce' },
        { k: 'gvb-certificate-maker:list', rollover: 'reduce' },
        { k: 'gvb-certificate-maker:templates' },
        /* G22: the year's award log, [{ id, name, title, reason, iso }]. Names
           students, so the rollover deletes it whole. */
        { k: 'gvb-certificate-maker:awards', student: true },
      ],
      prefixes: [
        { p: 'gvb-certificate-maker:', legacy: true },
        { p: 'gvb-certificate-maker:data:', rollover: 'reduce' },
      ],
      /* G22: "Fill from a threshold" reads 008's points and 033's reading
         minutes; it never writes either. WG19 adds 060's `fsat_tracker_v1`
         (growth and benchmark bands), read the same way through FsatCore. */
      reads: [
        'np_rosters',
        'behavior-points-tracker-sections',
        'sslt_sections_v1',
        'fsat_tracker_v1',
      ],
    },
    {
      slug: 'image-to-pdf',
      title: 'Image → PDF Assembler',
      file: 'Tools/011-image-to-pdf.html',
      category: 'docs-comm',
      keys: [
        { k: 'image-to-pdf-settings' },
      ],
    },
    {
      slug: 'docx-merger',
      title: 'Word Doc Merger',
      file: 'Tools/031-docx-merger.html',
      category: 'docs-comm',
      keys: [
        { k: 'docx-merger-last-filelist' },
        { k: 'docx-merger-options' },
      ],
    },
    {
      slug: 'prompt-builder',
      title: 'Prompt Builder',
      file: 'Tools/029-prompt-builder.html',
      category: 'docs-comm',
      /* The share link carries the saved presets, minus the sender's name —
         never the draft, the placeholder values or the history. The draft
         has its own ?field= prefill link, which is not this. */
      share: { param: 'presets' },
      keys: [
        { k: 'promptBuilderCustomPresets_v1', rollover: 'ask' },
        { k: 'promptBuilderDraft_v2', rollover: 'ask' },
        { k: 'promptBuilderHistory_v1', rollover: 'ask' },
        { k: 'promptBuilderMode_v1' },
      ],
      prefixes: [
        { p: 'promptBuilder', legacy: true },
      ],
    },
    {
      slug: 'field-trip-permission-slip',
      title: 'Field Trip Permission Slip Generator',
      file: 'Tools/043-field-trip-permission-slip.html',
      category: 'docs-comm',
      keys: [
        { k: 'gvb-field-trip:current' },
        { k: 'gvb-field-trip:list', rollover: 'reduce' },
      ],
      prefixes: [
        { p: 'gvb-field-trip:', legacy: true },
        { p: 'gvb-field-trip:data:', student: true, rollover: 'reduce' },   // a dated trip: studentName, pasted class list, slips collected, chaperone per student (2026-09-23 audit)
      ],
      reads: [
        'np_rosters',
      ],
    },
    {
      slug: 'parent-contact-log',
      title: 'Parent/Guardian Contact Log',
      file: 'Tools/068-parent-contact-log.html',
      category: 'docs-comm',
      keys: [
        { k: 'pcl_entries_v1', student: true },
        /* WG09: { v:1, byName:{ <roster name>:{ guardian, prefer } } }, a guardian's name and the
           way they like to be reached, nothing else. Keyed by student name, so student data. */
        { k: 'pcl_guardians_v1', student: true },
        /* Path 3 P4's id map: `{roster, ids:{id: name}}`. It is a list of
           student names, so it is student data and the year-end rollover takes
           it with the rest. This tool is the one adopter of trackRenames that
           needed a key of its own — the other seven have a per-class state
           object to hang the map on and did not add a key.
           AI-499: `ids` may also hold 'was:<id>' lines (a name left contested) and 'now:<id>' lines (the
           new name while the teacher has not said whether it is the same student), and a `bare`
           field { class: [name] } the names a class gave without an id. An older build keeps the
           lines and drops the field. */
        { k: 'pcl_idnames_v1', student: true },
        { k: 'pcl_roster_v1', student: true },
      ],
      reads: [
        'crh_archive_v1',         // AI-499: whether anybody else has, or had, a name before contacts follow a rename
        'crh_archived_students',
        'crh_students_v1',
        'np_rosters',
      ],
    },
    {
      slug: 'missing-work-tracker',
      title: 'Missing-Work Tracker',
      file: 'Tools/124-missing-work-tracker.html',
      category: 'docs-comm',
      /* One document (G26): classes, each with its students (names, ids), its assignments and a
         cell per student and assignment (Missing, Late or Excused). Student data. */
      keys: [
        { k: 'mwt_v1', student: true },
      ],
      reads: [
        'np_rosters',
        'crh_students_v1',
        'pcl_roster_v1',
      ],
      /* "Log in the Parent Contact Log": appends entries to 068's pcl_entries_v1, only for names
         already on 068's roster, only when the teacher presses the button. */
      writes: [
        'pcl_entries_v1',
      ],
    },
    {
      slug: 'parent-communication-templates',
      title: 'Parent Communication Template Generator',
      file: 'Tools/085-parent-communication-templates.html',
      category: 'docs-comm',
      keys: [
        { k: 'pct:custom', rollover: 'ask' },
        { k: 'pct:lastValues', student: true, rollover: 'reduce' },   // the last letter's fill-ins: Student, Parent/Guardian, Grade… (2026-09-23 audit)
      ],
      reads: [
        'np_rosters',
        'pcl_roster_v1',    // WG06: the names 068 knows, so only those are logged
        'pcl_entries_v1',
      ],
      writes: ['pcl_entries_v1'],   // WG06: "Log this in the Parent Contact Log", on the teacher's click
    },
    {
      slug: 'conference-scheduler',
      title: 'Conference Scheduler',
      file: 'Tools/153-conference-scheduler.html',
      category: 'docs-comm',
      /* WG26 (AI-452): the teacher's own conference evening, on this device. One key, a Store envelope of
         { v:1, current, events:{ id:{ title, date, start, end, minutes, breakEvery, breakMinutes, room, roster, slots:[...] } } }.
         A slot holds a student's name, crh id, guardian and a private note, so it is student data; the rollover keeps
         each evening's settings and empties the slots' names, guardians and notes. It reads the roster and its sidecar
         and writes neither. It is NOT conference-signup/ (a Worker): it reads none of that tool's conf-* keys and makes
         no network call; the .xlsx a staff member exports from it is read in the browser, on the teacher's choosing. No share link. */
      keys: [
        { k: 'conference-scheduler', student: true, rollover: 'reduce' },
      ],
      /* AI-511: the Student snapshots for the booked slots, read through _shared/student-snapshot.js as 006's own card does; only
         read, and Command Center's projector switch hides the list. */
      reads: [
        'np_rosters',
        'crh_students_v1',
        'crh_archived_students',
        'crh_archive_v1',
        'crh_flags_v1',
        'alc_v1',
        'mwt_v1',
        'pcl_entries_v1',
        'pcl_idnames_v1',
        'behavior-points-tracker-sections',
        'hall-pass-log-sections',
        'sslt_sections_v1',
        'gvb-certificate-maker:awards',
        'fsat_tracker_v1',
        'lsct_sections_v1',
        'gvb-command-center:settings',
      ],
    },
    {
      slug: 'classroom-library',
      title: 'Classroom Library & Checkout',
      file: 'Tools/154-classroom-library.html',
      category: 'classroom-mgmt',
      /* WG27 (AI-453): the teacher's classroom books and loanable equipment, on this device. One key, a Store envelope of
         { v:1, seq, items:[{ id, kind, title, author, genre, copies:[{ n, code, status, note }] }],
           loans:[{ id, itemId, copy, borrower:{ rid, name, roster }, out, due, back }], settings }.
         A loan names a student, so the key is student data; the rollover keeps the items and copies and drops the loans.
         It reads the roster and its sidecar (a student is followed by the crh id) and 016's equipment list (one click, read
         once, never written). A saved book's title goes to the shared book list, whose owner stays 027. 033 reads this key
         through classroom-library/cl-read.js and never writes it. No share link: it would carry student names. */
      keys: [
        { k: 'classroom-library', student: true, rollover: 'reduce' },
      ],
      reads: [
        'np_rosters',
        'crh_students_v1',
        'gvb-book-titles',
        'qr-code-generator-inventory',
      ],
      writes: [
        'gvb-book-titles', // a saved book's title, author and genre, through _shared/book-titles.js (owned by 027); never a delete
      ],
    },
    {
      slug: 'performance-program',
      title: 'Concert & Performance Program Builder',
      file: 'Tools/155-performance-program.html',
      category: 'arts-pe',
      /* WG28 (AI-454): the teacher's own concert, play, art show or assembly, on this device. One key, a Store envelope of
         { v:1, current, events:{ id:{ title, kind, date, time, venue, director, firstNames, cover, items:[{ title, by, arr, group,
         performers, soloists, setChange, needs }], sections:[{ name, roster, members }], rehearsals, thanks } } }. Performers, soloists
         and section members are student names, so student data; the rollover keeps the events and pieces and empties every performer
         name. It reads the roster and its sidecar (and 032's calendar, for the countdown's school days) and writes none. No share link. */
      keys: [
        { k: 'performance-program', student: true, rollover: 'reduce' },
      ],
      reads: [
        'np_rosters',
        'crh_students_v1',
        'scv_calendar_v1',
      ],
    },
    {
      slug: 'debate-round-runner',
      title: 'Debate & Speech Round Runner',
      file: 'Tools/158-debate-round-runner.html',
      category: 'ela',
      /* WE04 (AI-457): drr_settings_v1 is the last format, the bell switch and the last scoring choice. drr:setups holds the setups
         the teacher saves BY NAME (format, topic, speaker names), so it is student data: the rollover keeps the format and topic and
         empties every name. drr:round is the round in progress, kept so a reload puts it back; it holds the names too, and the page
         removes it when the round is ended, so the rollover deletes it. It READS 003's saved rubrics (list and data) for the criteria
         of the scoring sheet and writes none of them; it never touches 003's scores. No share link. */
      keys: [
        { k: 'drr_settings_v1' },
        { k: 'drr:setups', student: true, rollover: 'reduce' },
        { k: 'drr:round', student: true },
      ],
      reads: [
        'gvb-rubric-builder:list', // 003's saved rubric names, read-only
      ],
      readPrefixes: [
        'gvb-rubric-builder:data:', // 003's saved rubrics (levels and criteria), read-only
      ],
    },
    {
      slug: 'citation-generator',
      title: 'Citation Generator',
      file: 'Tools/082-citation-generator.html',
      category: 'docs-comm',
      share: { param: 'citations' },
      keys: [
        { k: 'citegen:current' },
        { k: 'citegen:list' },
      ],
      prefixes: [
        { p: 'citegen:data:' },
      ],
    },
    {
      slug: 'graph-paper-generator',
      title: 'Graph Paper & Number Line Generator',
      file: 'Tools/012-graph-paper-generator.html',
      category: 'math',
      keys: [
        { k: 'gvb-graph-paper:current' },
        { k: 'gvb-graph-paper:list' },
      ],
      prefixes: [
        { p: 'gvb-graph-paper:', legacy: true },
        { p: 'gvb-graph-paper:data:' },
      ],
      reads: [
        'gvb-graph-paper:settings',
      ],
    },
    {
      slug: 'math-drill-generator',
      title: 'Math Fact Drill Sheet Generator',
      file: 'Tools/026-math-drill-generator.html',
      category: 'math',
      keys: [
        { k: 'gvb-math-drill:settings' },
      ],
    },
    {
      slug: 'formula-sheet-builder',
      title: 'Formula Reference Sheet Builder',
      file: 'Tools/041-formula-sheet-builder.html',
      category: 'math',
      share: { param: 'sheet' },
      /* Formula diagrams are not in these keys since Path 4 P4: each item's
         `image` holds an `idb:` reference and the images are in `gvb-media`
         (declared on the site row above) under the `fsb/` namespace. Teacher
         content, not student data. Diagrams no saved sheet points at are
         deleted when the tool next loads. */
      keys: [
        { k: 'gvb-formula-sheet:current' },
        { k: 'gvb-formula-sheet:list' },
      ],
      prefixes: [
        { p: 'gvb-formula-sheet:', legacy: true },
        { p: 'gvb-formula-sheet:data:' },
      ],
    },
    {
      slug: 'number-talks-board',
      title: 'Number Talks / Mental Math Routine Board',
      file: 'Tools/024-number-talks-board.html',
      category: 'math',
      keys: [
        { k: 'gvb-number-talks:myBank', rollover: 'ask' },
        { k: 'gvb-number-talks:settings' },   // WM24: wodbBand ('alg1' or 'geo') is the only new field, absent at grades 6-8
        { k: 'gvb-number-talks:strategyLibrary', student: true },   // this year's strategies, each under a "Student name" (2026-09-23 audit)
        { k: 'gvb-number-talks:stringHistory' },
      ],
      prefixes: [
        { p: 'gvb-number-talks:', legacy: true },
      ],
      reads: [
        'np_rosters',
      ],
    },
    {
      slug: 'virtual-manipulatives-board',
      title: 'Virtual Manipulatives Board',
      file: 'Tools/080-virtual-manipulatives-board.html',
      category: 'math',
      keys: [
        { k: 'vmb_boards_v1' },
        { k: 'vmb_snap_v1' },
        { k: 'vmb_working_v1' },
      ],
    },
    {
      slug: 'word-problem-warmup-generator',
      title: 'Word Problem Warm-Up Generator',
      file: 'Tools/081-word-problem-warmup-generator.html',
      category: 'math',
      share: { param: 'warmup' },
      /* wpwg_settings_v1: seed, gradeBand ('elementary', 'middle' or 'high'),
         ops, problemCount, lockSeed, and only when not the default: mode, kinds,
         eqFirst and topic (a 6-8 topic, a 9-12 topic, or 'mixed'). No student data. */
      keys: [
        { k: 'wpwg_settings_v1' },
      ],
    },
    {
      slug: 'pythagorean-explorer',
      title: 'Pythagorean & Triangle Explorer',
      file: 'Tools/098-pythagorean-explorer.html',
      category: 'math',
      /* The worksheet's sheet number, whether it is kept, the count and the
         kinds (the four find-the-side kinds, and from WM16 'converse',
         'distance', 'context' (word problems) and 'special'; settings saved before then name only the
         first four and read as before). The triangle on the Explore tab is
         not stored. */
      keys: [
        { k: 'pyth:settings' },
      ],
    },
    {
      slug: 'slope-line-explorer',
      title: 'Slope & Line Explorer',
      file: 'Tools/110-slope-line-explorer.html',
      category: 'math',
      /* WM15 (AI-471): ?line= opens the page with line 1 through two points,
         { a: [x1, y1], b: [x2, y2] }, each coordinate within 10 of zero
         (099 Function Machine's "Graph it"). Only line 1 is set. */
      share: { param: 'line' },
      /* Half-unit snapping, the equation's form and the table's start, and
         (WM12) the booleans "two" (second line), "prop" (proportional) and
         "shade" (inequalities), each written only while true, so a page with
         all three off saves the three fields it always saved. The points
         and the inequality signs are not stored. */
      keys: [
        { k: 'slope_settings' },
      ],
    },
    {
      slug: 'equation-balance',
      title: 'Equation Balance',
      file: 'Tools/137-equation-balance.html',
      category: 'math',
      /* The kind of equation New equation makes: one-step, two-step,
         both-sides, inequality or distribute (the last two AI-393). The
         equation and the steps are never stored. */
      keys: [
        { k: 'eqbal_settings_v1' },
      ],
    },
    {
      slug: 'tape-diagram-builder',
      title: 'Tape Diagram Builder',
      file: 'Tools/122-tape-diagram-builder.html',
      category: 'math',
      /* The open diagram: the problem text, the tapes and parts, the bracket
         and the one known amount. A teacher's own numbers; no student data.
         A practice problem (WM25) also carries gen: { kind, seed } beside the
         model: the generator makes the same problem again from them, so a reload
         brings it back (hidden again). Never the answer, the key or the steps. */
      keys: [
        { k: 'tapes_working_v1' },
      ],
    },
    {
      slug: 'protractor-angle-maker',
      title: 'Projector Protractor & Angle Maker',
      file: 'Tools/125-protractor-angle-maker.html',
      category: 'math',
      /* The kind of angle, the snap, and the measure-and-draw sheet's options and number. A teacher's
         own choices; no student data. */
      keys: [
        { k: 'angle_settings_v1' },
      ],
    },
    {
      slug: 'transformations-board',
      title: 'Transformations Board',
      file: 'Tools/138-transformations-board.html',
      category: 'math',
      /* Coordinates beside the vertices, decimals or fractions, the open panel (reflect, translate,
         rotate or dilate) and, only while it is on, `similar` (the "Similar challenges" box, WM14). The
         polygon, the chain of moves, the center and the challenge are never stored. A teacher's own
         choices; no student data. */
      keys: [
        { k: 'transb_settings_v1' },
      ],
    },
    {
      slug: 'climograph-pyramid-builder',
      title: 'Climograph & Population Pyramid Builder',
      file: 'Tools/129-climograph-pyramid-builder.html',
      category: 'social-studies',
      /* What is on the page (the pasted table, the options, the blank-sheet scales) and the datasets a
         teacher names and saves. Places and populations; no student data. WH20 (AI-437) added two optional
         fields inside cpb_current_v1: pyr.stage (0 to 5, the demographic-transition stage the teacher chose)
         and compare { on, a, b } (the two-pyramid view and which two); a state without them loads as before. */
      keys: [
        { k: 'cpb_current_v1' },
        { k: 'cpb_sets_v1' },
      ],
    },
    {
      slug: 'unit-conversion-chart-builder',
      title: 'Unit Conversion Reference Chart Builder',
      file: 'Tools/078-unit-conversion-chart-builder.html',
      category: 'math',
      share: { param: 'chart' },
      keys: [
        { k: 'ucb_chart_v1' },
      ],
    },
    {
      slug: 'math-find-the-mistake-generator',
      title: 'Math “Find the Mistake” Warm-Up Generator',
      file: 'Tools/066-math-find-the-mistake-generator.html',
      category: 'math',
      /* The share link carries the teacher's own problems only. */
      share: { param: 'mistakes' },
      keys: [
        { k: 'mftm_custom_v1' },
        { k: 'mftm_disabled_builtins_v1' },
      ],
    },
    {
      slug: 'fraction-decimal-percent-drill-generator',
      title: 'Fraction–Decimal–Percent Conversion Drill Generator',
      file: 'Tools/061-fraction-decimal-percent-drill-generator.html',
      category: 'math',
      /* The share link carries the seed the sheet was drawn from, not its
         rows — the receiving device regenerates the same worksheet. */
      share: { param: 'drill' },
      keys: [
        { k: 'fdp_settings_v1' },
      ],
    },
    {
      slug: 'function-machine',
      title: 'Function Machine',
      file: 'Tools/099-function-machine.html',
      category: 'math',
      /* The level (1 to 5), whether to print the answer key and, written
         only when it is not the first, the mode ("back" or "two"; the
         first is Guess the rule): the rule and the table are never stored. */
      keys: [
        { k: 'fmach:settings' },
      ],
    },
    {
      slug: 'percent-bar-grid',
      title: 'Percent Bar & Grid',
      file: 'Tools/100-percent-bar-grid.html',
      category: 'math',
      /* The tab, the numbers in the boxes (cents and tenths of a percent)
         and the two ticks; no student data. The tab is one of of, change,
         discount, extra or money (AI-473: "Money and error"; an unknown tab
         opens "of"). The Money tab's numbers sit under one `mon` field of
         the same key, written only once a Money field has been used: the
         panel (interest, markup, commission or error; an unknown one opens
         interest), principal ($1 to $1,000,000), cost and sales in cents, interest rate (0 to 50%), markup and commission in
         tenths of a percent, years 1 to 30, and the measured and accepted
         values in hundredths (they may be negative; accepted is never 0). */
      keys: [
        { k: 'pbg:settings' },
      ],
    },
    {
      slug: 'factor-trees-charts',
      title: 'Factor Trees & Number Charts',
      file: 'Tools/101-factor-trees-charts.html',
      category: 'math',
      /* The tab, the numbers typed and the chart choices (size, multiples
         highlight), nothing else: no student data, and the sieve's step,
         a built tree and the highlighted row are never stored. */
      keys: [
        { k: 'numkit:settings' },
      ],
    },
    {
      slug: 'vocab-flashcard-generator',
      title: 'Vocabulary Flashcard & Word Wall Generator',
      file: 'Tools/040-vocab-flashcard-generator.html',
      category: 'ela',
      share: { param: 'deck' },
      /* A picture on a card (rank 142) is a Blob in `gvb-media` (declared on the
         site row above) under the `vocab/` namespace, keyed by the term, downscaled
         to 480 px. No localStorage key holds one and no list record names one;
         a share link, a list file and Word Lists carry words only. Teacher content. */
      keys: [
        { k: 'gvb-vocab-flashcards:current' },
        { k: 'gvb-vocab-flashcards:list' },
        /* The shared word lists (Path 19 P1, _shared/word-list.js): 040's Word
           Lists hub owns them; 039, 014, 027, 051 and 052 read them in P2. */
        { k: 'gvb-word-lists' },
      ],
      prefixes: [
        { p: 'gvb-vocab-flashcards:', legacy: true },
        { p: 'gvb-vocab-flashcards:data:' },
      ],
      /* The site's question bank (Path 12 P2): 040 lists it, through
         _shared/question-bank.js's peek(), which writes nothing, and adds a
         list's cards to it only when the teacher presses Add in the Send
         review. The bank is OWNED by Review Game Board's row. */
      writes: [
        'gvb-question-bank',
      ],
      reads: [
        'gvb-question-bank',
        'gvb-review-board-bank:entries',
        'gvb-vocab-conj:list',
      ],
      readPrefixes: [
        'gvb-vocab-conj:data:',
      ],
    },
    {
      slug: 'writing-prompt-generator',
      title: 'Writing Prompt Generator',
      file: 'Tools/025-writing-prompt-generator.html',
      category: 'ela',
      /* The share link carries the custom prompts and the prompt sets —
         never the Writing Record, the history or the settings. */
      share: { param: 'prompts' },
      keys: [
        { k: 'gvb-writing-prompts:activeSet' },
        { k: 'gvb-writing-prompts:custom' },
        { k: 'gvb-writing-prompts:history' },
        /* { [studentName]: [{ date, promptText, note, ... }] } — the Writing
           Record, keyed by the student's name with a conference note per entry. */
        { k: 'gvb-writing-prompts:record', student: true },
        { k: 'gvb-writing-prompts:sets' },
        { k: 'gvb-writing-prompts:settings' },
      ],
      prefixes: [
        { p: 'gvb-writing-prompts:', legacy: true },
      ],
      writes: [
        'gvb-rubric-builder:current',
      ],
      reads: [
        'gvb-rubric-builder:list',
        'np_rosters',
      ],
      readPrefixes: [
        'gvb-rubric-builder:data:',
      ],
    },
    {
      slug: 'ssr-log-tracker',
      title: 'Silent Reading (SSR) Log Tracker',
      file: 'Tools/033-ssr-log-tracker.html',
      category: 'ela',
      keys: [
        { k: 'sslt_current_v1', student: true, rollover: 'keep' },
        { k: 'sslt_sections_v1', student: true, rollover: 'reduce' },
      ],
      writes: [
        'gvb-book-titles', // E08: a logged book's title and genre, through _shared/book-titles.js (owned by 027)
      ],
      reads: [
        'crh_students_v1',
        'np_rosters',
        'classroom-library', // WG27: the title of a student's open book loan, through classroom-library/cl-read.js; never written
      ],
    },
    {
      slug: 'novel-study-reading-circles',
      title: 'Novel Study / Reading Circles Manager',
      file: 'Tools/027-novel-study-circles-manager.html',
      category: 'ela',
      keys: [
        { k: 'novel-study-circles', student: true, rollover: 'reduce' },
        { k: 'novel-study-circles-current', student: true, rollover: 'keep' },
        { k: 'novel-study-units', rollover: 'reduce' },
        { k: 'novel-study-units-current' },
        // E08: the shared book titles (_shared/book-titles.js), { title, author, genre } only, no student;
        // 033 and 049 write it too. Not student data, so the rollover keeps it.
        { k: 'gvb-book-titles' },
      ],
      /* The vocabulary export writes a list into the shared word lists (Path 19 P2) and
         reads 040's old list names to keep the new one's name clear of them. */
      writes: [
        'gvb-review-board:current',
        'gvb-review-board:data:',
        'gvb-review-board:list',
        'gvb-word-lists',
      ],
      reads: [
        'crh_students_v1',
        'gvb-vocab-flashcards:list',
        'np_rosters',
      ],
    },
    {
      slug: 'daily-editing-warmup-generator',
      title: 'Daily Editing / DOL Warm-Up Generator',
      file: 'Tools/055-daily-editing-warmup-generator.html',
      category: 'ela',
      /* The share link carries the teacher's own sentences only. deg_seen_v1 is the no-repeat rotation:
         sentence ids and a cycle count, never a student. */
      share: { param: 'editing' },
      keys: [
        { k: 'deg_custom_v1' },
        { k: 'deg_hidden_v1' },
        { k: 'deg_seen_v1' },
        { k: 'deg_settings_v1' },
      ],
    },
    {
      slug: 'spelling-list-builder',
      title: 'Spelling List Builder',
      file: 'Tools/113-spelling-list-builder.html',
      category: 'ela',
      /* Words only, the teacher's: the pattern, grade and count picked, the
         open tab and the list being worked on; and the named lists. No
         student data. */
      keys: [
        { k: 'spl_settings' },
        { k: 'spl_lists' },
      ],
    },
    {
      slug: 'peer-feedback-checklist-generator',
      title: 'Peer Feedback / Editing Checklist Generator',
      file: 'Tools/070-peer-feedback-checklist-generator.html',
      category: 'ela',
      share: { param: 'checklist' },
      keys: [
        { k: 'pfc_checklist_v1', legacy: true },   // the one checklist kept before E10; moved in once as "My checklist", never written again
        { k: 'pfc_current' },
        { k: 'pfc_list' },
      ],
      prefixes: [
        { p: 'pfc_data:' },
      ],
      reads: [
        'gvb-rubric-builder:list',
        'pfc_checklist_v1',
      ],
      readPrefixes: [
        'gvb-rubric-builder:data:',
      ],
    },
    {
      slug: 'book-tasting-menu-generator',
      title: 'Book Tasting Menu Generator',
      file: 'Tools/049-book-tasting-menu-generator.html',
      category: 'ela',
      share: { param: 'menu' },
      keys: [
        { k: 'btmg_books_v1', legacy: true },   // the one stack kept before named menus (E13); moved in once as "My menu", never written again
        { k: 'btmg_legacy_moved_v1' },   // '1' once that move is done: an emptied list is never refilled from the old stack
        { k: 'btmg_menu_current_v1' },
        { k: 'btmg_menus_list_v1' },
        { k: 'btmg_slips_v1' },
      ],
      prefixes: [
        { p: 'btmg_menu_v1:' },
      ],
      writes: [
        'gvb-book-titles', // E08: an added book's title, author and genre, through _shared/book-titles.js (owned by 027)
      ],
    },
    {
      slug: 'grammar-mad-libs-generator',
      title: 'Grammar Mad Libs Generator',
      file: 'Tools/063-grammar-mad-libs-generator.html',
      category: 'ela',
      keys: [
        { k: 'gmlg_custom_banks_v1', legacy: true },   // read once and folded into the saved stories (v252); nothing writes it now
        { k: 'gmlg_custom_story_v1' },
      ],
    },
    {
      slug: 'graphic-organizer-maker',
      title: 'Graphic Organizer Maker',
      file: 'Tools/120-graphic-organizer-maker.html',
      category: 'ela',
      /* Named saves as 072 keeps them: the list of names, the open one, and
         each organizer (its type, title, headings, starter items and print
         settings). The teacher writes all of it; nothing a student writes is
         asked for or stored. */
      keys: [
        { k: 'go_current_v1' },
        { k: 'go_list_v1' },
      ],
      prefixes: [
        { p: 'go_data_v1:' },
      ],
      writes: [
        'gvb-class-text', // WE13: the class text, written only by its editor in _shared/class-text.js (owned by 072)
        'gvb-book-titles', // WE13: class-text.js adds the class's title and author to the shared list (owned by 027)
      ],
    },
    {
      slug: 'probability-lab',
      title: 'Probability Lab',
      file: 'Tools/121-probability-lab.html',
      category: 'math',
      /* Settings only: the device and its option, whether a seeded run is on and its seed,
         what to print, and (WM06) the custom spinner's sections (label, parts), the bag's
         colours (label, count) and the two Put it back switches, and (WM07) the Two stages
         pairing (cFirst and cSecond: kind and size), cWithout and the marked event's cells
         (cEvent, cell numbers). Teacher-typed labels, no student data. The results of a run are never stored. */
      keys: [
        { k: 'plab_settings_v1' },
        /* WM08 Sampling tab: the bag size and the sample size only. The hidden percent and every result stay in memory. */
        { k: 'plab_sampling_v1' },
      ],
    },
    {
      slug: 'plot-diagram-builder',
      title: 'Story Elements / Plot Diagram Builder',
      file: 'Tools/072-plot-diagram-builder.html',
      category: 'ela',
      share: { param: 'diagram' },
      keys: [
        { k: 'pdb_current_v1' },
        { k: 'pdb_diagram_v1', legacy: true },
        { k: 'pdb_list_v1' },
        /* WE13: the class text (_shared/class-text.js), { title, author, chapters, characters } with
           the book's characters, never a student. OWNED here; 105 and the later adopters declare it.
           Not student data, so the year-end rollover keeps it. */
        { k: 'gvb-class-text' },
      ],
      prefixes: [
        { p: 'pdb_data_v1:' },
      ],
      reads: [
        'pdb_diagram_v1',
      ],
      writes: [
        'gvb-book-titles', // WE13: class-text.js adds the class's title and author to the shared list (owned by 027)
      ],
    },
    {
      slug: 'lab-group-role-randomizer',
      title: 'Lab Group & Role Randomizer',
      file: 'Tools/022-lab-group-role-randomizer.html',
      category: 'science',
      share: { param: 'labgroups' },
      keys: [
        { k: 'lgrr_current', student: true, rollover: 'keep' },
        { k: 'lgrr_rosters', student: true, rollover: 'reduce' },
      ],
      reads: [
        'crh_students_v1',
        'lsct_sections_v1',
        'np_rosters',
      ],
    },
    {
      slug: 'lab-safety-contract-tracker',
      title: 'Lab Safety Contract Tracker',
      file: 'Tools/013-lab-safety-contract-tracker.html',
      category: 'science',
      keys: [
        { k: 'lsct_current_v1', student: true, rollover: 'keep' },
        { k: 'lsct_sections_v1', student: true, rollover: 'reduce' },
      ],
      reads: [
        'crh_students_v1',
        'np_rosters',
      ],
    },
    {
      slug: 'data-chart-builder',
      title: 'Data Table → Chart Builder',
      file: 'Tools/038-data-chart-builder.html',
      category: 'science',
      /* The share link carries the chart on screen WITH the data in the box
         — never the saved-dataset library. */
      share: { param: 'chart' },
      keys: [
        { k: 'data-chart-builder-datasets', rollover: 'ask' },
        { k: 'data-chart-builder-settings' },
      ],
    },
    {
      slug: 'lab-report-template-builder',
      title: 'Lab Report Template Builder',
      file: 'Tools/065-lab-report-template-builder.html',
      category: 'science',
      share: { param: 'template' },
      keys: [
        { k: 'lrt_current_v1' },
        { k: 'lrt_list_v1' },
        { k: 'lrt_template_v1' },
      ],
      prefixes: [
        { p: 'lrt_data_v1:' },
      ],
    },
    {
      slug: 'science-safety-label-maker',
      title: 'Science Safety Symbol & Equipment Label Maker',
      file: 'Tools/074-science-safety-label-maker.html',
      category: 'science',
      share: { param: 'labels' },
      keys: [
        { k: 'sslm_queue_v1' },
      ],
    },
    {
      slug: 'scientific-method-planner',
      title: 'Scientific Method / Experiment Design Planner',
      file: 'Tools/059-experiment-design-planner.html',
      category: 'science',
      share: { param: 'plan' },
      keys: [
        { k: 'edp_planner_v1' },
      ],
    },
    {
      slug: 'science-fair-project-tracker',
      title: 'Science Fair Project Tracker',
      file: 'Tools/073-science-fair-project-tracker.html',
      category: 'science',
      share: { param: 'milestones' },
      keys: [
        { k: 'sfpt_tracker_v1', student: true, rollover: 'reduce' },
      ],
      /* Path 3 P3 wired this tool's "Load from a saved roster" control to
         _shared/roster.js; it reads np_rosters and never writes it. */
      reads: [
        'np_rosters',
      ],
    },
    {
      slug: 'dichotomous-key-builder',
      title: 'Dichotomous Key Builder',
      file: 'Tools/057-dichotomous-key-builder.html',
      category: 'science',
      share: { param: 'key' },
      /* Specimen pictures (S21 part 4) are not in this key: a saved key's
         optional `specimenImages` maps a specimen name to an `idb:` reference,
         and the images are in `gvb-media` (declared on the site row above)
         under the `dkb/` namespace. Teacher content, not student data, so the
         year rollover keeps them. Pictures no saved key points at are deleted
         when the tool next loads. A share link never carries one. */
      keys: [
        { k: 'dkb_key_v1' },
      ],
    },
    {
      slug: 'blank-map-generator',
      title: 'Blank Map Generator',
      file: 'Tools/046-blank-map-generator.html',
      category: 'social-studies',
      share: { param: 'map' },
      keys: [
        { k: '__bmg_probe__', transient: true },
        { k: 'bmg_project_v1', legacy: true },
        { k: 'bmg_workspace_v1' },
        /* Quiz memory (Path 20 P5): per map project, which place names the class got or missed. Place names and counts
           only, no student: not student data, so the year rollover leaves it. Never inside a project or a share link. */
        { k: 'bmg_quiz_memory_v1' },
      ],
      idb: [
        { name: 'bmg-maps', cache: true, note: 'Cached map images for the Blank Map Generator. Safe to leave out — they download again when needed.' },
      ],
      reads: [
        'bmg_project_v1',
      ],
    },
    {
      slug: 'timeline-builder',
      title: 'Timeline Builder',
      file: 'Tools/015-timeline-builder.html',
      category: 'social-studies',
      share: { param: 'timeline' },
      /* Event photos are not in these keys since Path 4 P4: each event's
         `photo` holds an `idb:` reference and the images are in `gvb-media`
         (declared on the site row above) under the `tlb/` namespace. Teacher
         content, not student data. Photos no saved timeline points at are
         deleted when the tool next loads. */
      keys: [
        { k: 'gvb-timeline:current' },
        { k: 'gvb-timeline:list' },
      ],
      prefixes: [
        { p: 'gvb-timeline:', legacy: true },
        { p: 'gvb-timeline:data:' },
      ],
    },
    {
      slug: 'primary-source-analysis-generator',
      title: 'Primary Source Analysis Worksheet Generator',
      file: 'Tools/028-primary-source-analysis-generator.html',
      category: 'social-studies',
      share: { param: 'worksheet' },
      /* Uploaded Source A / B images are not in these keys since Path 4 P4:
         a worksheet's `imageDataUrl` / `sourceBImageDataUrl`, and a library
         entry's `imageDataUrl` (`gvb-primary-source:library`), hold an `idb:`
         reference (the field names were kept for old files and links), and
         the images are in `gvb-media` (declared on the site row above) under
         the `psa/` namespace, downscaled to 1600 px and stored once however
         many worksheets use them. Teacher content, not student data. Images
         nothing saved points at are deleted when the tool next loads. */
      keys: [
        { k: 'gvb-primary-source:current' },
        { k: 'gvb-primary-source:library' },
        { k: 'gvb-primary-source:list' },
      ],
      prefixes: [
        { p: 'gvb-primary-source:', legacy: true },
        { p: 'gvb-primary-source:data:' },
      ],
    },
    {
      slug: 'dbq-source-packet-builder',
      title: 'DBQ / Source Packet Builder',
      file: 'Tools/056-dbq-source-packet-builder.html',
      category: 'social-studies',
      share: { param: 'packet' },
      /* Uploaded source images are not in these keys since Path 4 P4: an image
         source in a packet or in the library (`dbq:bank`) holds an `idb:`
         reference, and the images are in `gvb-media` (declared on the site row
         above) under the `dbq/` namespace, kept at full size and stored once
         however many packets use them. Teacher content, not student data.
         Images nothing saved points at are deleted when the tool next loads. */
      keys: [
        { k: 'dbq_packet_v1', legacy: true },
        { k: 'dbq:bank' },
        { k: 'dbq:current' },
        { k: 'dbq:list' },
      ],
      prefixes: [
        { p: 'dbq:', legacy: true },
        { p: 'dbq:data:' },
      ],
      reads: [
        'dbq_packet_v1',
        'gvb-primary-source:library',    // 028's source library, read-only (the "From the Primary Source Analysis library" list)
      ],
    },
    {
      slug: 'historical-trading-card-maker',
      title: 'Historical Figure / Country Trading Card Maker',
      file: 'Tools/064-historical-trading-card-maker.html',
      category: 'social-studies',
      share: { param: 'deck' },
      /* Card photos are not in these keys since Path 4 P4: a card's
         `image.src` holds an `idb:` reference and the photos are in
         `gvb-media` (declared on the site row above) under the `htcm/`
         namespace; crop, shape and filter stay in the deck. Pictures of
         historical figures, flags and places — teacher content, not student
         data. Photos no saved deck points at are deleted when the tool next
         loads. The legacy keys still hold data URLs; they are a backup. */
      keys: [
        { k: 'htcm_cards_v1', legacy: true },
        { k: 'htcm_cards_v2', legacy: true },
        { k: 'htcm:current' },
        { k: 'htcm:game', rollover: 'ask' },
        { k: 'htcm:list' },
        { k: 'htcm:themepacks' },   // card theme packs a teacher imported (htcm-theme-packs.js); colours, a frame and fonts, no student data
      ],
      prefixes: [
        { p: 'htcm:', legacy: true },
        { p: 'htcm:data:', rollover: 'ask' },
      ],
      reads: [
        'htcm_card_size_v1',
        'htcm_cards_v1',
        'htcm_cards_v2',
        'np_rosters',
      ],
    },
    {
      slug: 'current-events-discussion-guide',
      title: 'Current Events Discussion Guide Generator',
      file: 'Tools/054-current-events-discussion-guide-generator.html',
      category: 'social-studies',
      share: { param: 'guide' },
      keys: [
        { k: 'cedg_current_v1' },
        { k: 'cedg_guide_v1', legacy: true },
        { k: 'cedg_guides_v1' },
        { k: 'cedg_qsets_v1' },
      ],
      prefixes: [
        { p: 'cedg_guide_v1:' },
      ],
      reads: [
        'cedg_guide_v1',
      ],
    },
    {
      slug: 'civics-simulation-role-cards',
      title: 'Government/Civics Simulation Role Card Generator',
      file: 'Tools/050-civics-role-card-generator.html',
      category: 'social-studies',
      share: { param: 'roles' },
      keys: [
        { k: 'crcg_roles_v1', legacy: true, rollover: 'reduce' },
        { k: 'crcg:current' },
        { k: 'crcg:list' },
      ],
      prefixes: [
        { p: 'crcg:', legacy: true },
        { p: 'crcg:data:', rollover: 'reduce' },
      ],
      reads: [
        'crcg_roles_v1',
        'np_rosters',
      ],
    },
    {
      slug: 'geography-bee-quiz-generator',
      title: 'Geography Bee / Map Skills Quiz Generator',
      file: 'Tools/062-geography-bee-quiz-generator.html',
      category: 'social-studies',
      /* The share link carries the custom questions only — never the
         disabled built-ins, the filters, or a tournament in progress. */
      share: { param: 'quiz' },
      keys: [
        { k: 'gbq_custom_v1' },
        { k: 'gbq_disabled_v1' },
        { k: 'gbq_settings_v1' },
        { k: 'gbq_tournament_v1' },
      ],
      /* Questions from a saved map label set (H10 step 4): 046's workspace is read, never written. */
      reads: [
        'bmg_workspace_v1',
      ],
    },
    {
      slug: 'electoral-college-map',
      title: 'Electoral College Map',
      file: 'Tools/115-electoral-college-map.html',
      category: 'social-studies',
      /* One record: the shading, the candidate names the teacher typed, the
         census, the third-candidate switch, the view (map or tiles, WH15),
         the House apportionment lab's choices (the optional `lab` field:
         open, census, size, sort; WH14) and the class mock election's
         per-state vote COUNTS. No student
         name is ever asked for. */
      keys: [
        { k: 'ecm_state_v1' },
      ],
    },
    {
      slug: 'redistricting-grid',
      title: 'Redistricting Grid',
      file: 'Tools/163-redistricting-grid.html',
      category: 'social-studies',
      /* The teacher's own named plans: { plans: [{ id, name, w, h, k, tol, voters, plan }], draft? } (made-up voters as P and O, a district
         number per cell). `draft` is the plan left on the grid ({ w, h, k, tol, voters, plan, hidden }), written a moment after a stroke
         and opened again on a reload; the last tab to write it wins, and no named plan is ever lost to it. No student, no real place.
         A record that cannot be read is never written over, and a second tab's save is read first and kept. */
      keys: [
        { k: 'rdg_plans_v1' },
      ],
    },
    {
      slug: 'coordinates-battleship',
      title: 'Coordinates Battleship',
      file: 'Tools/116-coordinates-battleship.html',
      category: 'social-studies',
      /* One record: the board (a map, or since WM23 a coordinate plane: board 'plane' and its
         size, 5 or 10), the map and the grid step, the team names the teacher typed (2 to 4),
         the shots (a map shot: latitude and longitude; a plane shot: x and y; each with the firing
         team, the target team, hit or miss and, on a map, the country at a hit) and the call
         sheet's number. A map game's record has no board field. Fleets live on paper and are never stored. */
      keys: [
        { k: 'cb_game_v1' },
      ],
    },
    {
      slug: 'map-scale-distance',
      title: 'Map Scale & Distance Generator',
      file: 'Tools/117-map-scale-distance.html',
      category: 'social-studies',
      /* Named worksheets, like 083's: the index (the names and which is open) and one record per
         worksheet (map, unit, question count, seed, question kinds, the names switch). Nothing
         about a student: the sheets are filled in on paper. */
      keys: [
        { k: 'msd_docs_v1' },
      ],
      prefixes: [
        { p: 'msd_doc:' },
      ],
    },
    {
      slug: 'constitution-cards',
      title: 'Constitution & Amendments Cards',
      file: 'Tools/118-constitution-cards.html',
      category: 'social-studies',
      /* Settings only: the scope (Bill of Rights, rights and voting, all 27),
         the projector mode (which, match, words or works), the shuffle number
         and, since WH10 (AI-429), the part of "How the Constitution works"
         (articles, checks, branch or powers; a value saved without it loads
         as articles) and, since WH11 (AI-430), the part of "Landmark cases"
         (match or which; a value saved without it loads as match). The amendments and
         scenarios are a fixed file (cc-data.js) and what the class says is
         never asked for or stored. */
      keys: [
        { k: 'cc_settings_v1' },
      ],
    },
    {
      slug: 'propaganda-analysis-worksheet-generator',
      title: 'Propaganda & Persuasion Analysis Worksheet Generator',
      file: 'Tools/083-propaganda-analysis-worksheet-generator.html',
      category: 'social-studies',
      share: { param: 'analysis' },
      keys: [
        { k: 'propa:current' },
        { k: 'propa:list' },
      ],
      prefixes: [
        { p: 'propa:data:' },
      ],
    },
    {
      slug: 'source-corroboration-matrix',
      title: 'Source Corroboration Matrix',
      file: 'Tools/093-source-corroboration-matrix.html',
      category: 'social-studies',
      share: { param: 'matrix' },
      /* Named matrices, like 083's worksheets: the sources, the question, the
         level and (for the built-in example) a sample key. Nothing about a
         student: the sheets are filled in on paper. */
      keys: [
        { k: 'scm:current' },
        { k: 'scm:list' },
      ],
      prefixes: [
        { p: 'scm:data:' },
      ],
    },
    {
      slug: 'civilization-comparison-chart',
      title: 'Civilization Comparison Chart',
      file: 'Tools/096-civilization-comparison-chart.html',
      category: 'social-studies',
      /* The teacher's choices only: which civilizations, which view, which
         category and which print. The chart's content is built in: fifteen
         civilizations since pack 2 (WH22, AI-392), the same key and shape, so
         a pick stored before it loads unchanged. "Make trading cards" sends to
         064 by the declared handoff (_shared/handoffs.js), not by storage. */
      keys: [
        { k: 'ccc:settings' },
      ],
    },
    {
      slug: 'wiki-race',
      title: 'Wiki Race',
      file: 'Tools/086-wiki-race.html',
      category: 'social-studies',
    },
    {
      slug: 'vocab-conjugation-drill',
      title: 'Vocab & Conjugation Drill Generator',
      file: 'Tools/039-vocab-conjugation-drill.html',
      category: 'world-language',
      share: { param: 'set' },
      keys: [
        { k: 'gvb-vocab-conj:current' },
        { k: 'gvb-vocab-conj:list' },
      ],
      prefixes: [
        { p: 'gvb-vocab-conj:', legacy: true },
        { p: 'gvb-vocab-conj:data:' },
      ],
      /* The shared word lists (Path 19 P2): this page reads 040's lists from them and writes its
         vocabulary into the list of the same name (term and definition only). 040's own keys are
         read once by word-list.js's importLegacy. */
      reads: [
        'gvb-vocab-flashcards:list',
        'gvb-word-lists',
      ],
      writes: [
        'gvb-word-lists',
      ],
      readPrefixes: [
        'gvb-vocab-flashcards:data:',
      ],
    },
    {
      slug: 'roleplay-scenario-generator',
      title: 'Immersion Roleplay Scenario Generator',
      file: 'Tools/014-roleplay-scenario-generator.html',
      category: 'world-language',
      /* The share link carries the teacher's own scenarios with their
         fill-ins — never the roster, the criteria or the built-in fills. */
      share: { param: 'scenarios' },
      keys: [
        { k: 'gvb-roleplay:criteria' },
        { k: 'gvb-roleplay:current' },
        { k: 'gvb-roleplay:currentClass' },
        { k: 'gvb-roleplay:custom' },
        { k: 'gvb-roleplay:fills' },
        { k: 'gvb-roleplay:filter' },
        { k: 'gvb-roleplay:frames' },
        { k: 'gvb-roleplay:levelFilter' },
        /* { className: [studentName, ...] } — a per-class copy of the roster. */
        { k: 'gvb-roleplay:roster', student: true, rollover: 'reduce' },
        /* { className: { criteria: [text], marks: [{ id, date, scenario, title, students, scores }] } } — 014's speaking record; names of students. */
        { k: 'gvb-roleplay:speaking', student: true, rollover: 'reduce' },
        { k: 'gvb-roleplay:ttsLang' },
        { k: 'gvb-roleplay:usefulFills' },
      ],
      prefixes: [
        { p: 'gvb-roleplay:', legacy: true },
      ],
      /* The shared word lists (Path 19 P2): a list fills a scenario's empty cards; read-only. */
      reads: [
        'gvb-word-lists',
        'np_rosters',
      ],
    },
    {
      slug: 'classroom-label-maker',
      title: 'Classroom Label Maker (Target Language)',
      file: 'Tools/051-classroom-label-maker.html',
      category: 'world-language',
      share: { param: 'labels' },
      keys: [
        { k: 'clm_current_v1' },
        { k: 'clm_lang_v1', legacy: true },
        { k: 'clm_lists_v1' },
        { k: 'clm_words_v1', legacy: true },
      ],
      prefixes: [
        { p: 'clm_list_v1:' },
      ],
      /* The shared word lists (Path 19 P2): a list can be added to the box; read-only. */
      reads: [
        'clm_lang_v1',
        'clm_words_v1',
        'gvb-word-lists',
      ],
    },
    {
      slug: 'verb-conjugation-poster-generator',
      title: 'Verb Conjugation Reference Poster Generator',
      file: 'Tools/079-verb-conjugation-poster-generator.html',
      category: 'world-language',
      share: { param: 'poster' },
      keys: [
        { k: 'vcp_columns_v1' },
        { k: 'vcp_poster_v1' },
      ],
    },
    {
      slug: 'cultural-trivia-card-generator',
      title: 'Cultural Trivia Card Generator',
      file: 'Tools/053-cultural-trivia-card-generator.html',
      category: 'world-language',
      /* The share link carries the CUSTOM questions only — the built-in bank
         ships with the page, and the hidden list and settings are this device's. */
      share: { param: 'trivia' },
      keys: [
        { k: 'ctcg_custom_v1' },
        { k: 'ctcg_hidden_v1' },
        { k: 'ctcg_settings_v1' },
      ],
    },
    {
      slug: 'picture-prompt-task-generator',
      title: 'Picture-Prompt Speaking/Writing Task Generator',
      file: 'Tools/071-picture-prompt-generator.html',
      category: 'world-language',
      /* The share link carries the active prompt set — never an image or a pin. */
      share: { param: 'prompts' },
      /* The pictures are not in these keys since Path 4 P4: each entry of
         `ppg_images_v1` keeps its id and pins, and its `src` holds an `idb:`
         reference; the images are in `gvb-media` (declared on the site row
         above) under the `ppg/` namespace. The teacher's own prompt photos,
         not student data. Pictures the list no longer points at are deleted
         when the tool next loads. */
      keys: [
        { k: 'ppg_images_v1' },
        { k: 'ppg_print_count_v1' },
        { k: 'ppg_prompt_sets_v1' },
        { k: 'ppg_prompts_v1' },
        /* Whether the twelve starter pictures (site files, never copied into
           storage) are in the pool, and the prompts pinned to them. */
        { k: 'ppg_starter_pictures_v1' },
      ],
    },
    {
      slug: 'cognates-false-friends-builder',
      title: 'Cognates & False Friends Reference List Builder',
      file: 'Tools/052-cognates-false-friends-builder.html',
      category: 'world-language',
      share: { param: 'cognates' },
      keys: [
        { k: 'cffb_list_v1' },
      ],
      /* The shared word lists (Path 19 P2): a list can be put in the bulk box; read-only. */
      reads: [
        'gvb-word-lists',
      ],
    },
    {
      slug: 'braille-reading-trainer',
      title: 'Braille Reading Trainer',
      file: 'Tools/088-braille-reading-trainer.html',
      category: 'world-language',
      /* One person's own lesson progress, review boxes and reading speeds. */
      keys: [
        { k: 'braille-trainer:state' },
      ],
    },
    {
      slug: 'conference-signup',
      title: 'Parent Conference Sign-up',
      file: 'conference-signup/index.html',
      category: 'platform',
      backupLabel: 'Parent conference sign-up (this browser)',
      /* The family-facing booking page and its staff desk live outside the
         toolkit (conference-signup/) and talk to a Worker, so the real bookings
         are on that server and none of them are in a backup. These keys are
         what a browser keeps about itself: who it is to the server (an
         unguessable id, not a login), the last parent name typed, the
         confirmations to show again, and, only in demo mode, the whole demo
         event. The names are family data, so they go at year-end. */
      keys: [
        { k: 'conf-token' },
        { k: 'conf-who', student: true },
        { k: 'conf-receipts', student: true },
        { k: 'conf-demo-state', student: true },
      ],
    },
    {
      slug: 'progress-report-parser',
      title: 'Progress Report Parser',
      file: 'Tools/089-progress-report-parser.html',
      category: 'assessment-grading',
      /* Grading rules only. The PDFs, students, notes and edits are held in
         memory and never stored. */
      keys: [
        { k: 'fpr-settings' },
      ],
    },
    {
      slug: 'student-data-anonymizer',
      title: 'Student Data Anonymizer',
      file: 'Tools/091-student-data-anonymizer.html',
      category: 'assessment-grading',
      /* Nothing at all, on purpose (Devon, 2026-11-13): the files, the students
         and the key are held in the tab's memory and gone when it closes. A key
         is seen only when the teacher chooses the file again. */
      keys: [],
    },
    {
      slug: 'fluency-timing-sheet',
      title: 'Fluency Timing Sheet',
      file: 'Tools/092-fluency-timing-sheet.html',
      category: 'ela',
      /* Settings only (Devon's default, 2026-12-03): the chosen passage, its
         grade filter, the words per line and the seconds. No student's score
         is kept: the calculator forgets, the record sheet is paper. A pasted
         passage is not stored either. */
      keys: [
        { k: 'ft_settings_v1' },
      ],
    },
    {
      slug: 'cycle-stepper',
      title: 'Cycle Stepper',
      file: 'Tools/095-cycle-stepper.html',
      category: 'science',
      /* Nothing (a sim writes no localStorage: SimKit.state). The cycle, the
         step and the label settings travel in a ?sim= link or a file. */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'punnett-square',
      title: 'Punnett Square Lab',
      file: 'Tools/103-punnett-square-lab.html',
      category: 'science',
      /* Nothing (a sim writes no localStorage: SimKit.state). The cross, whether
         the grid is shown and the seed of every Make press travel in a ?sim=
         link or a file, so the link makes the same offspring. */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'cell-explorer',
      title: 'Cell Explorer',
      file: 'Tools/104-cell-explorer.html',
      category: 'science',
      /* Nothing (a sim writes no localStorage: SimKit.state). The cell, the
         labels, the selected part and the quiz order's seed travel in a ?sim=
         link or a file. No settings key: the quiz keeps no score. */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'equation-balancer',
      title: 'Chemical Equation Balancer',
      file: 'Tools/106-chemical-equation-balancer.html',
      category: 'science',
      /* Nothing (a sim writes no localStorage: SimKit.state). The starter or
         the typed equation, the coefficients and the hint toggle travel in a
         ?sim= link or a file. No settings key. */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'weekly-newsletter',
      title: 'Weekly Newsletter Builder',
      file: 'Tools/108-weekly-newsletter.html',
      category: 'docs-comm',
      /* The last thirty weeks' letters home and the template "Start next
         week" begins from. The tool puts no student in it, but Shout-outs is
         free text a teacher may type a name into, so the rollover asks, the
         way it does for 007's prompts (br-rollover.js, kind E). 032's
         calendar is read through school-day.js for "Fill Coming up", never
         written. */
      keys: [
        { k: 'wnb:issues', rollover: 'ask' },
      ],
      /* "Fill from my plans" (WG08) reads, and never writes, 119's week plan and 107's days, 124's marks (only a count
         of Missing marks is used, never a name) and 043's trips (destination, start and slip due date only). */
      reads: [
        'scv_calendar_v1',
        'lesson-week-grid',
        'daily-agenda',
        'mwt_v1',
        'gvb-field-trip:list',
      ],
      readPrefixes: [
        'gvb-field-trip:data:',
      ],
    },
    {
      slug: 'puzzle-maker',
      title: 'Bingo, Word Search & Crossword Maker',
      file: 'Tools/109-puzzle-maker-from-a-list.html',
      category: 'ela',
      /* One record, the last puzzle made: the title, the typed word list, the
         mode, the seed and the bingo settings. A word list is the teacher's;
         nothing about a student. */
      keys: [
        { k: 'pm:last' },
      ],
    },
    {
      slug: 'characterization-organizer',
      title: 'Characterization Organizer',
      file: 'Tools/105-characterization-organizer.html',
      category: 'ela',
      share: { param: 'character' },
      /* Named organizers, like 093's matrices: STEAL charts, traits and change
         trackers for characters in a book. Nothing about a student: the sheets
         are filled in on paper. */
      keys: [
        { k: 'chz:current' },
        { k: 'chz:list' },
      ],
      prefixes: [
        { p: 'chz:data:' },
      ],
      writes: [
        'gvb-class-text', // WE13: the class text, written only by its editor in _shared/class-text.js (owned by 072)
        'gvb-book-titles', // WE13: class-text.js adds the class's title and author to the shared list (owned by 027)
      ],
    },
    {
      slug: 'cer-paragraph-builder',
      title: 'CER / Argument Paragraph Builder',
      file: 'Tools/111-cer-argument-builder.html',
      category: 'ela',
      share: { param: 'cer' },
      /* Named paragraphs, like 105's organizers: the teacher's model claim,
         evidence and reasoning paragraph and the stems chosen. Nothing about a
         student: the organizer is filled in on paper. */
      keys: [
        { k: 'cer:current' },
        { k: 'cer:list' },
      ],
      prefixes: [
        { p: 'cer:data:' },
      ],
      writes: [
        'gvb-class-text', // WE13: the class text, written only by its editor in _shared/class-text.js (owned by 072)
        'gvb-book-titles', // WE13: class-text.js adds the class's title and author to the shared list (owned by 027)
      ],
    },
    {
      slug: 'text-dependent-questions',
      title: 'Text-Dependent Question Builder',
      file: 'Tools/161-text-dependent-questions.html',
      category: 'ela',
      /* WE02 (AI-482): named sets of reading questions made from stems (tdq-stems.js) for a literature or an
         informational text. The set is the teacher's: a title, character names, the questions and the print
         settings; no student name and no student work. A literature title typed when questions are made is
         offered to the shared book list (owned by 027), and its questions are sent to the question bank (owned by 030)
         only when the teacher presses Add after a preview; nothing else of another tool's is written. */
      keys: [
        { k: 'tdq:current' },
        { k: 'tdq:list' },
      ],
      prefixes: [
        { p: 'tdq:data:' },
      ],
      writes: [
        'gvb-book-titles', // BookTitles.add() with a literature title, as 033 does
        'gvb-question-bank', // QuestionBank.importQuestions() after a preview, as 040 does (WE02 part B)
      ],
    },
    {
      slug: 'essay-planner',
      title: 'Essay Planner',
      file: 'Tools/157-essay-planner.html',
      category: 'ela',
      share: { param: 'essay' },
      /* WE03 (AI-456): named essay plans, like 111's paragraphs: the thesis pieces, the hook, two to five body
         paragraphs and the conclusion. The plan is the teacher's model; nothing about a student. It READS 111's saved
         paragraphs (cer:list and cer:data:<name>) to add one as a body paragraph, and writes none of them. */
      keys: [
        { k: 'ep:current' },
        { k: 'ep:list' },
      ],
      prefixes: [
        { p: 'ep:data:' },
      ],
      reads: [
        'cer:list', // 111's saved paragraph names, read-only
      ],
      readPrefixes: [
        'cer:data:', // 111's saved paragraphs, read-only
      ],
    },
    {
      slug: 'poetry-toolkit',
      title: 'Poetry Toolkit',
      file: 'Tools/112-poetry-toolkit.html',
      category: 'ela',
      share: { param: 'poem' },
      /* Named poems, like 105's organizers: the form, the title, the lines,
         the teacher's syllable counts for words in that poem, and a TPCASTT
         analysis. A poem is the teacher's model; nothing about a student. */
      keys: [
        { k: 'pt:current' },
        { k: 'pt:list' },
      ],
      prefixes: [
        { p: 'pt:data:' },
      ],
    },
    {
      slug: 'moon-phases',
      title: 'Moon Phases & Eclipses',
      file: 'Tools/102-moon-phases.html',
      category: 'science',
      /* Nothing (a sim writes no localStorage: SimKit.state). The Moon's
         position, the node, the tilt and the observer travel in a ?sim= link
         or a file. */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'wave-explorer',
      title: 'Wave Explorer',
      file: 'Tools/114-wave-explorer.html',
      category: 'science',
      /* Nothing (a sim writes no localStorage: SimKit.state). The amplitude,
         frequency, wavelength, wave type, the same-medium lock and the marked
         dot travel in a ?sim= link or a file; the tone never does. */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'plate-boundaries',
      title: 'Plate Boundaries',
      file: 'Tools/127-plate-boundaries.html',
      category: 'science',
      /* Nothing (a sim writes no localStorage: SimKit.state). The boundary,
         speed, time, angle of the sinking plate and the four switches travel
         in a ?sim= link or a file. */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'solar-system-scale',
      title: 'Solar System Scale',
      file: 'Tools/128-solar-system-scale.html',
      category: 'science',
      /* Nothing (a sim writes no localStorage: SimKit.state). The view, the
         Sun's size, the highlighted planet, the pace length and the walk
         position travel in a ?sim= link or a file. */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'density-buoyancy',
      title: 'Density and Buoyancy',
      file: 'Tools/126-density-buoyancy.html',
      category: 'science',
      /* Nothing (a sim writes no localStorage: SimKit.state). The object, the liquid or
         liquids, the salt and the mode travel in a ?sim= link or a file. */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'text-structure-toolkit',
      title: 'Text Structure Toolkit',
      file: 'Tools/130-text-structure-toolkit.html',
      category: 'ela',
      /* Nothing. The passages, posters and organizers are a fixed file
         (tst-data.js); which one is showing is in memory only. */
      keys: [],
    },
    {
      slug: 'sentence-combining',
      title: 'Sentence Combining & Types',
      file: 'Tools/131-sentence-combining.html',
      category: 'ela',
      /* The teacher's own combining sets and sentences, the built-in ids
         hidden, and the tab, filters and worksheet settings. No student
         data. The share link carries the teacher's own rows only. */
      share: { param: 'combining' },
      keys: [
        { k: 'sc_custom_v1' },
        { k: 'sc_hidden_v1' },
        { k: 'sc_settings_v1' },
      ],
    },
    {
      slug: 'mentor-sentence',
      title: 'Mentor Sentence of the Day',
      file: 'Tools/132-mentor-sentence.html',
      category: 'ela',
      /* Today's choice ({ date, id }), the ids this cycle has used, the
         teacher's own sentences, the built-in ids hidden, and the tab and
         filters. No student data. The share link carries the teacher's own
         sentences only. */
      share: { param: 'mentor' },
      keys: [
        { k: 'ms_state_v1' },
        { k: 'ms_seen_v1' },
        { k: 'ms_custom_v1' },
        { k: 'ms_hidden_v1' },
        { k: 'ms_settings_v1' },
      ],
      /* The month planning calendar skips 032's days off when a School
         Calendar is saved; it only reads it. */
      reads: [
        'scv_calendar_v1',
      ],
    },
    {
      slug: 'figurative-language-lab',
      title: 'Figurative Language Lab',
      file: 'Tools/133-figurative-language-lab.html',
      category: 'ela',
      /* The teacher's own sentences, the built-in ids hidden, and the tab,
         filters and worksheet settings. No student data. The share link
         carries the teacher's own sentences only. */
      share: { param: 'figurative' },
      keys: [
        { k: 'fll_custom_v1' },
        { k: 'fll_hidden_v1' },
        /* Built-in sentence ids this tool has shown (Reveal, or moved on from) and a cycle count, the same
           record shape as 055's deg_seen_v1 (_shared/no-repeat.js). 162 ELA Warm-up of the Day also writes it.
           Never a student. */
        { k: 'fll_seen_v1' },
        { k: 'fll_settings_v1' },
      ],
    },
    {
      slug: 'context-clues-practice',
      title: 'Context Clues & Word Parts Practice',
      file: 'Tools/135-context-clues-practice.html',
      category: 'ela',
      /* The teacher's own clue sentences, the built-in ids hidden, and the tab, filters, worksheet
         settings and the builder's three picks. No student data: nothing records an answer. */
      keys: [
        { k: 'ccp_custom_v1' },
        { k: 'ccp_hidden_v1' },
        /* As fll_seen_v1: built-in sentence ids shown and a cycle count; 162 also writes it. Never a student. */
        { k: 'ccp_seen_v1' },
        { k: 'ccp_settings_v1' },
      ],
      /* The word builder's menus add the prefixes, suffixes and roots in 040's word lists; read only. */
      reads: [
        'gvb-word-lists',
      ],
    },
    {
      slug: 'reading-sorts',
      title: 'Reading Sorts',
      file: 'Tools/136-reading-sorts.html',
      category: 'ela',
      /* The teacher's own cards ({ id, sort, text, answer }), the built-in ids hidden, and the tab,
         sort, grade, round size and print settings. No student data. The share link carries the
         teacher's own cards only. */
      share: { param: 'sorts' },
      keys: [
        { k: 'rs_custom_v1' },
        { k: 'rs_hidden_v1' },
        { k: 'rs_settings_v1' },
      ],
    },
    {
      slug: 'states-of-matter',
      title: 'States of Matter',
      file: 'Tools/139-states-of-matter.html',
      category: 'science',
      /* Nothing (a sim writes no localStorage: SimKit.state). The substance, the mystery substance's
         two points and whether they are hidden, the energy added, the heater and the speed arrows
         travel in a ?sim= link or a file (AI-278). */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'atom-builder',
      title: 'Atom Builder',
      file: 'Tools/143-atom-builder.html',
      category: 'science',
      /* Nothing (a sim writes no localStorage: SimKit.state). The protons, neutrons and electrons, whether
         the shells show and the highlighted family travel in a ?sim= link or a file (WS23). */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'forces-and-motion',
      title: 'Forces & Motion',
      file: 'Tools/140-forces-and-motion.html',
      category: 'science',
      /* Nothing (a sim writes no localStorage: SimKit.state). The mass, the push, the friction, a
         timed release and the acceleration graph travel in a ?sim= link or a file (AI-269). */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'seasons-and-tilt',
      title: 'Seasons & Tilt',
      file: 'Tools/142-seasons-and-tilt.html',
      category: 'science',
      /* Nothing (a sim writes no localStorage: SimKit.state). The date, the tilt, the latitude and
         the place travel in a ?sim= link or a file (WS23). */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'food-web',
      title: 'Food Web',
      file: 'Tools/141-food-web.html',
      category: 'science',
      share: { param: 'web' },
      /* The teacher's own web from Build my own (part 3, AI-286): { name, species: [{ id, name, kind,
         eats }] }, teacher content, not student data, so the year-end rollover keeps it. The presets
         store nothing; which species are taken out and how far the ripple has gone are in memory only.
         ?web= carries the same object, validated by WebModel.validate. */
      keys: [
        { k: 'food-web:custom:v1' },
      ],
    },
    {
      slug: 'energy-skate-ramp',
      title: 'Energy Skate Ramp',
      file: 'Tools/144-energy-skate-ramp.html',
      category: 'science',
      /* Nothing (a sim writes no localStorage: SimKit.state). The track (and a drawn track's six points),
         the place, friction, mass, start, the h = 0 line and the two Show choices travel in a ?sim= link
         or a file (AI-287). */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'supply-and-demand',
      title: 'Supply & Demand Simulator',
      file: 'Tools/145-supply-and-demand.html',
      category: 'social-studies',
      /* Nothing (a sim writes no localStorage: SimKit.state). Both lines, where the market started, the price
         control, the two switches and the card in the picker travel in a ?sim= link or a file (WS23); the undo
         list is in memory only and is not carried. The spec's sds_settings_v1 was not added (HISTORY, AI-239). */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'trade-ppf',
      title: 'Trade & Opportunity Cost (PPF)',
      file: 'Tools/164-trade-ppf.html',
      category: 'social-studies',
      /* WH19 (AI-490): the teacher's own numbers for the two made-up countries, the scenario on show, the step, the rate
         and the amount of the trade, in one key. No student name and no student work. A record the page cannot read
         is left as it is and never written over without the teacher's say; another tab's change is asked about. */
      keys: [
        { k: 'ppf_settings_v1' },
      ],
    },
    {
      slug: 'natural-selection',
      title: 'Natural Selection',
      file: 'Tools/146-natural-selection.html',
      category: 'science',
      /* Nothing (a sim writes no localStorage). The run (its seed, the moths, the chart) is in memory only.
         The example, the run's seed and the settings travel in a ?sim= link or a file (SimKit.state, AI-290). */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'virtual-lab-bench',
      title: 'Virtual Lab Bench',
      file: 'Tools/147-virtual-lab-bench.html',
      category: 'science',
      /* Nothing (a sim writes no localStorage). The instrument, the reading number, whether it is revealed and
         the count of reveals are in memory only. The instrument, the reading's number and the worksheet's settings
         (never the reading) travel in a ?sim= link or a file (SimKit.state, AI-293). */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'ray-box',
      title: 'Light & Mirrors',
      file: 'Tools/148-light-and-mirrors.html',
      category: 'science',
      /* Nothing (a sim writes no localStorage: SimKit.state). The object, where each piece is and how it is turned, the
         ray box, the angle, the material and the switches travel in a ?sim= link or a file (WS23). */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'circuit-builder',
      title: 'Circuit Builder',
      file: 'Tools/149-circuit-builder.html',
      category: 'science',
      /* Nothing (a sim writes no localStorage). The board, the chosen part and the two toggles are in memory only;
         the ?circuit= link (SimKit.state) and its downloaded file carry the board, the preset's id and the toggles. */
      share: { param: 'circuit' },
      keys: [],
    },
    {
      slug: 'geoboard-lab',
      title: 'Geoboard & Area/Volume Lab',
      file: 'Tools/150-geoboard-lab.html',
      category: 'math',
      /* Nothing (default, Devon 2026-12-13): the bands, the board size and the Count it, Decompose and Count pegs
         switches are in memory only, so a first visit and every later one open on an empty board. The Volume tab's box sizes, layers on and sheet number
         are in memory too (AI-403). No share link. */
      keys: [],
    },
    {
      slug: 'trig-explorer',
      title: 'Right-Triangle Trig & Unit Circle',
      file: 'Tools/152-trig-explorer.html',
      category: 'math',
      /* Nothing (a sim writes no localStorage: SimKit.state). The tab, the triangle's two legs, scale and reference angle,
         the unit circle's angle and snapping, and the worksheet's sheet number, size, kinds and problem shown travel in a
         ?sim= link or a file (AI-444). */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'function-grapher',
      title: 'Function Families Grapher',
      file: 'Tools/156-function-grapher.html',
      category: 'math',
      /* Nothing (a sim writes no localStorage: SimKit.state). The family, a, h and k, the trace point, the key-points switch,
         the table's first x, and the target and sheet numbers travel in a ?sim= link or a file (AI-455). */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'angle-relationships',
      title: 'Angle Relationships Explorer',
      file: 'Tools/159-angle-relationships.html',
      category: 'math',
      /* Nothing (a sim writes no localStorage: SimKit.state). The tab, the transversal's angle, the kind of pair and which pair is
         lit, the add-up angles and the triangle travel in a ?sim= link or a file (AI-459). */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'growing-patterns',
      title: 'Growing Patterns and Sequences',
      file: 'Tools/160-growing-patterns.html',
      category: 'math',
      /* Nothing (a sim writes no localStorage: SimKit.state). The tab, the pattern, and the worksheet's sheet number, size and problem
         travel in a ?sim= link or a file; what the teacher has revealed never does, so a link cannot give the prediction away (AI-463). */
      keys: [],
      share: { param: 'sim' },
    },
    {
      slug: 'ela-warmup',
      title: 'ELA Warm-up of the Day',
      file: 'Tools/162-ela-warmup.html',
      category: 'ela',
      /* Today's four (ids only: ewd_day_v1 = { days: { 'date|grade': { deg, ms, fll, ccp } } }, one record per date and grade, the newest 40, which also holds the school days dealt but never opened so the print and the board agree) and the grade,
         layout and paper chosen (ewd_settings_v1). No sentence, no answer and no student is stored. The four tools' own
         no-repeat records are the shared list: a sentence shown here is seen there and the other way round, so this page
         writes each of them (ids and a cycle count only) and reads each tool's hidden list and 032's School Calendar for the
         school days. Each stays its owner's. */
      keys: [
        { k: 'ewd_day_v1' },
        { k: 'ewd_settings_v1' },
      ],
      writes: [
        'deg_seen_v1',
        'ms_seen_v1',
        'fll_seen_v1',
        'ccp_seen_v1',
      ],
      reads: [
        'deg_hidden_v1',
        'ms_hidden_v1',
        'fll_hidden_v1',
        'ccp_hidden_v1',
        'scv_calendar_v1',
      ],
    },
    {
      slug: 'time-zone-explorer',
      title: 'Time Zone Explorer',
      file: 'Tools/151-time-zone-explorer.html',
      category: 'social-studies',
      /* The home city, the time the teacher picked (day and time as read in the home city, or null for Now) and the pinned
         cities, by name. A teacher's own choices; no student data. No share link. */
      keys: [
        { k: 'tze_settings_v1' },
      ],
    },
    {
      slug: 'economy-classroom-sim',
      title: 'Budget / Economy Classroom Simulation',
      file: 'Tools/134-economy-classroom-sim.html',
      category: 'social-studies',
      /* The setup (households, seed, events mode, paper), the tab and the ledger helper's numbers
         (event, plan, wants, save) by household NUMBER. Households are never named, so nothing here
         is student data. The share link carries the setup only. */
      share: { param: 'economy' },
      keys: [
        { k: 'ecs_settings_v1' },
      ],
    },
    {
      slug: 'primary-secondary-sort',
      title: 'Primary vs Secondary Source Sort',
      file: 'Tools/094-primary-secondary-sort.html',
      category: 'social-studies',
      /* Settings only: the topic filter, whether the "it depends" cards are
         in, and the shuffle number. The sources are a fixed file
         (pss-bank.js) and the class's answers on the projector are never
         stored. */
      keys: [
        { k: 'pss_settings_v1' },
      ],
    },
    {
      slug: 'pe-tournament-station-rotation',
      title: 'Tournament Bracket & Station Rotation',
      file: 'Tools/021-pe-tournament-stations.html',
      category: 'arts-pe',
      keys: [
        { k: 'pe-tournament-stations', student: true, rollover: 'reduce' },
      ],
      /* Path 3 P3 wired this tool's "Load from a saved roster" control to
         _shared/roster.js; it reads np_rosters and never writes it. */
      reads: [
        'np_rosters',
      ],
    },
    {
      slug: 'gallery-walk-qr',
      title: 'Gallery Walk QR Codes',
      file: 'Tools/017-gallery-walk-qr.html',
      category: 'arts-pe',
      keys: [
        { k: 'gallery-walk-qr-sets', student: true, rollover: 'reduce' },
      ],
      reads: [
        'np_rosters',
      ],
    },
    {
      slug: 'art-critique-worksheet-generator',
      title: 'Art Critique Worksheet Generator',
      file: 'Tools/047-art-critique-worksheet-generator.html',
      category: 'arts-pe',
      share: { param: 'worksheet' },
      keys: [
        { k: 'acw_worksheet_current_v1' },
        { k: 'acw_worksheet_v1', legacy: true },
        { k: 'acw_worksheets_list_v1' },
      ],
      prefixes: [
        { p: 'acw_worksheet_data_v1:' },
      ],
      reads: [
        'acw_worksheet_v1',
        'apl_portfolios_v1',
      ],
    },
    {
      slug: 'fitness-skill-assessment-tracker',
      title: 'Fitness & Skill Assessment Tracker',
      file: 'Tools/060-fitness-skill-assessment-tracker.html',
      category: 'arts-pe',
      keys: [
        { k: 'fsat_tracker_v1', student: true, rollover: 'reduce' },
      ],
      /* Path 3 P3 wired this tool's "Load from a saved roster" control to
         _shared/roster.js; it reads np_rosters and never writes it. "Fill from PE
         Stations" (WG18) reads 021's key, read only and only on the Write button;
         060 never writes pe-tournament-stations. */
      reads: [
        'np_rosters',
        'pe-tournament-stations',
      ],
    },
    {
      slug: 'attendance-lunch-count',
      title: 'Attendance & Lunch Count',
      file: 'Tools/123-attendance-lunch-count.html',
      category: 'classroom-mgmt',
      /* One section per class: the roster's student ids and names and, per day,
         a letter (P, A, T, E) and a lunch (hot, cold, bag). Student data, and
         all of it: the rollover deletes the key. No reason and no note is kept. */
      keys: [
        { k: 'alc_v1', student: true },
      ],
      /* Marking a student Absent or Excused for TODAY sets "absent today" in the
         flags sidecar (_shared/student-flags.js, by roster id, as 005's live
         mode does); any other mark clears it. Nothing else in that key is
         touched, and a back-dated change never writes it. WG02: the optional "Also list this in Missing-Work
         Tracker" tick adds one assignment and its Missing marks to 124's mwt_v1 (Store.set, MissingWork.clean). */
      writes: [
        'crh_flags_v1',
        'mwt_v1',
        'pcl_entries_v1',   // WG05: "Log a contact" in the Week view's Patterns box, on the teacher's click only
      ],
      /* WG02: "While you were out" slips read the day's plan from 107 and 119; the optional tick adds one
         "Make-up: <date>" assignment and a Missing mark per absent student to 124's document.
         WG05: Log a contact reads 068's roster (only names on it are logged) and its entries (to add one once). */
      reads: [
        'crh_students_v1',
        'np_rosters',
        'daily-agenda',
        'lesson-week-grid',
        'pcl_roster_v1',
        'pcl_entries_v1',
      ],
    },
    {
      slug: 'art-portfolio-label-maker',
      title: 'Student Art Portfolio Label & QR Tag Maker',
      file: 'Tools/048-art-portfolio-label-maker.html',
      category: 'arts-pe',
      share: { param: 'portfolio' },
      /* Both keys are student data, and until 2026-09-11 only the legacy one
         said so. load() migrates apl_portfolio_v1 INTO apl_portfolios_v1 — same
         piece titles, same artist names, same statements — so the mark was lost
         in exactly the migration that moved the data, and the year-end rollover
         would have kept last year's portfolios while deleting the leftovers of
         the same content under the old name. Every other migrated pair in this
         file (gtg:, gvb-grade-distribution:, gvb-bracket:) marks both sides. */
      keys: [
        { k: 'apl_portfolio_v1', student: true, legacy: true },
        { k: 'apl_portfolios_v1', student: true, rollover: 'reduce' },
      ],
      reads: [
        'apl_portfolio_v1',
        'np_rosters',
        'crh_students_v1',
      ],
    },
    {
      slug: 'music-sightreading-generator',
      title: 'Music Sight-Reading / Rhythm Warm-Up Generator',
      file: 'Tools/067-music-sightreading-generator.html',
      category: 'arts-pe',
      /* The share link carries the warm-up settings; the receiving device
         rolls its own patterns from them (there is no seed). */
      share: { param: 'warmup' },
      keys: [
        { k: 'msrg_settings_v1' },
      ],
    },
    {
      slug: 'pe-warmup-circuit-generator',
      title: 'PE Warm-Up Circuit Card Generator',
      file: 'Tools/069-pe-warmup-circuit-generator.html',
      category: 'arts-pe',
      share: { param: 'circuit' },
      keys: [
        { k: 'pe_circuit_current_v1' },
        { k: 'pe_circuit_v1', legacy: true },
        { k: 'pe_circuits_v1' },
      ],
      prefixes: [
        { p: 'pe_circuit_v1:' },
      ],
      reads: [
        'pe_circuit_v1',
      ],
    },
    {
      slug: 'backup-restore',
      title: 'Backup & Restore',
      file: 'Tools/009-backup-restore.html',
      category: 'platform',
      keys: [
        { k: 'br_last_backup_at' },
        /* The year rollover's journal (Tools/backup-restore/br-rollover.js):
           which runs were archived, checked and cleared, with hashes of what
           was removed and no name or value. Internal to 009 like the key
           above, so it is in no backup and the rollover never clears it. */
        { k: 'br_rollover_v1' },
      ],
      writes: ['np_ticks_off'],      // AI-513: a restore puts the marks of the file and of here together, where there is room
    },
  ];

  var byKey = null;

  function index() {
    if (byKey) return byKey;
    byKey = { keys: {}, prefixes: [] };
    for (var i = 0; i < TOOLS.length; i++) {
      var t = TOOLS[i];
      for (var j = 0; j < (t.keys || []).length; j++) {
        byKey.keys[t.keys[j].k] = { tool: t, entry: t.keys[j] };
      }
      for (var p = 0; p < (t.prefixes || []).length; p++) {
        byKey.prefixes.push({ tool: t, entry: t.prefixes[p] });
      }
    }
    /* Longest prefix first, so gvb-command-center:excluded: wins over
       gvb-command-center: for a key both would match. */
    byKey.prefixes.sort(function (a, b) { return b.entry.p.length - a.entry.p.length; });
    return byKey;
  }

  /**
   * The tool that owns `key` and the declaration that matched, or null.
   * Exact key first, then the longest matching prefix.
   */
  function lookupKey(key) {
    var ix = index();
    if (Object.prototype.hasOwnProperty.call(ix.keys, key)) return ix.keys[key];
    for (var i = 0; i < ix.prefixes.length; i++) {
      if (key.indexOf(ix.prefixes[i].entry.p) === 0) return ix.prefixes[i];
    }
    return null;
  }

  /** The teacher-facing name for whatever owns `key`, or null if nothing does. */
  function labelFor(key) {
    var hit = lookupKey(key);
    if (!hit) return null;
    return hit.tool.backupLabel || hit.tool.title;
  }

  /** 'student' or 'settings'. Unrecognised is 'settings' — the safe direction. */
  function classifyKey(key) {
    var hit = lookupKey(key);
    return hit && hit.entry.student ? 'student' : 'settings';
  }

  /** What the year rollover does to `key`: its entry's `rollover` mark, or
      'delete' for a student entry and 'keep' for any other (an unknown key
      included, the safe direction). */
  function rolloverRule(key) {
    var hit = lookupKey(key);
    if (!hit) return 'keep';
    return hit.entry.rollover || (hit.entry.student ? 'delete' : 'keep');
  }

  /** Every declared gvb-media namespace, as {ns, student}. */
  function mediaNamespaces() {
    var out = [];
    for (var i = 0; i < TOOLS.length; i++) {
      var dbs = TOOLS[i].idb || [];
      for (var j = 0; j < dbs.length; j++) {
        (dbs[j].namespaces || []).forEach(function (n) { out.push({ ns: n.ns, student: n.student === true }); });
      }
    }
    return out;
  }

  /** True for a write probe that must never end up in a backup. */
  function isTransient(key) {
    var hit = lookupKey(key);
    return !!(hit && hit.entry.transient);
  }

  /**
   * A tool's page as another page under Tools/ should link it — the registry's
   * `file` minus the leading "Tools/". Throws on an unknown slug rather than
   * returning a broken href, because the alternative is a dead link nobody
   * notices: 010 carried five of these hardcoded, one of them (004) with an
   * unencoded space that the other four had escaped.
   */
  function href(slug) {
    var t = bySlug(slug);
    if (!t) throw new Error('ToolRegistry: no tool with slug "' + slug + '"');
    return t.file.replace(/^Tools\//, '');
  }

  function bySlug(slug) {
    for (var i = 0; i < TOOLS.length; i++) if (TOOLS[i].slug === slug) return TOOLS[i];
    return null;
  }

  /** Every declared IndexedDB database, as {name, note, backupByDefault, cache, tool}.
      `cache: true` is a database that downloads again: the year archive leaves it out. */
  function databases() {
    var out = [];
    for (var i = 0; i < TOOLS.length; i++) {
      var dbs = TOOLS[i].idb || [];
      for (var j = 0; j < dbs.length; j++) {
        out.push({
          name: dbs[j].name, note: dbs[j].note || '',
          backupByDefault: dbs[j].backupByDefault === true, cache: dbs[j].cache === true, tool: TOOLS[i]
        });
      }
    }
    return out;
  }

  global.ToolRegistry = {
    tools: TOOLS,
    lookupKey: lookupKey,
    labelFor: labelFor,
    classifyKey: classifyKey,
    rolloverRule: rolloverRule,
    mediaNamespaces: mediaNamespaces,
    isTransient: isTransient,
    bySlug: bySlug,
    href: href,
    databases: databases
  };
})(window);
