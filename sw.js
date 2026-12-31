// Service worker for the AsPerMyLessonPlan.com toolkit — enables a full
// offline install (PWA). Static, no build step: this file is hand-maintained
// like everything else in the repo.
//
// Strategy:
//   - PRECACHE_URLS below is a hand-curated list of every page + JS/CSS/font
//     asset the site currently ships (index.html, every Tools/*.html file,
//     and their vendored scripts/styles/fonts). It is cached in TWO TIERS:
//       * SHELL_URLS — a subset of PRECACHE_URLS — is cached at install: the
//         landing page, everything under _shared/, the icons and manifest, and
//         the ten tools a teacher reaches for standing in the room, with their
//         support files. This is what "installed" means: 82 of 257 entries,
//         ~2.6 of ~10.9 MB (measured 2026-09-05).
//         A vendored library belongs here only when a shell tool loads it with
//         a plain <script src> — jsqr, qrcode.js and jszip do. jsPDF (+
//         AutoTable) and SheetJS do not: no shell tool references jsPDF at
//         all, and the three that touch SheetJS (001, 006, 032) inject it on
//         demand behind an explicit "import a spreadsheet" click, already
//         handling the load failing. They were 1.23 MB — a third of the whole
//         install — bought for a keystroke nobody makes in the first seconds
//         after install, so as of v151 they arrive with the deferred pass
//         instead. Anything eagerly loaded by a shell page must stay here.
//       * Everything else in PRECACHE_URLS is fetched by a second, deferred
//         pass that never blocks install. _shared/sw-register.js posts
//         PRECACHE_REST once the page has been idle for a few seconds; the
//         handler below fills in whatever the precache does not hold yet. It
//         is idempotent (skips what is cached, runs once at a time) and it
//         reports progress to every open page as PRECACHE_PROGRESS, which
//         index.html shows as "N of M tools ready".
//     Until 2026-09-03 (CACHE_VERSION v137) install fetched all ~11 MB up
//     front, so a first visit on the school network paid the whole cost before
//     the worker settled. The offline promise after the deferred pass is the
//     same as before; the promise during it is narrower ("the shell and the
//     ten tools, and every tool you have already opened"), which is why the
//     readout exists.
//   - OPEN_ONCE (v603, AI-80) takes the heavy tools and three heavy libraries
//     out of PRECACHE_URLS altogether: a first visit used to pull 4.0 MB and
//     then 16.7 MB in the background. Opening such a page online makes the
//     worker fetch its listed files into the runtime cache (see the map's own
//     comment below); from then on it works offline. So the promise is "each
//     tool works offline after you have opened it once", and the readout says
//     how many tools are still waiting for that first open.
//   - Any same-origin GET request that lands anyway (a file missed above, or
//     one added later without updating this list) is cached opportunistically
//     the first time it succeeds online, so it still works offline next time.
//   - Requests to the small CDN allowlist (cdnjs) get the same
//     cache-first-then-network treatment. Legacy: as of v45 no shipping tool
//     hotlinks a library any more — every vendored library lives under
//     _shared/vendor/. Kept as a safety net, but don't add to it.
//   - Blank Map Generator downloads map images from Wikimedia at runtime.
//     Those are NOT precached (that would mean trying to cache the whole
//     internet) — instead they land in a capped runtime cache as they're
//     viewed, oldest evicted first once the cap is hit. (The tool itself
//     also keeps a full-quality copy in IndexedDB — see bmg-map-cache.js —
//     this is just an extra safety net at the network layer.)
//
// Bump CACHE_VERSION any time PRECACHE_URLS changes, so the old cache gets
// cleaned up on activate instead of lingering forever.
//
// CACHE NAMES. The precache and the same-origin runtime cache carry the
// version, so a deploy evicts every same-origin byte the old worker served —
// that is the point of a bump. The Wikimedia cache does NOT: it holds map
// images a teacher waited on the school network for, none of which change
// when this site does, and until v138 every bump threw them away. It has a
// stable name and is trimmed by count instead.
//
// UPDATES. This worker deliberately does NOT call skipWaiting() at install. A
// new version installs and then waits, and _shared/sw-register.js offers the
// teacher a "new version is ready" bar; only when they accept does it post
// SKIP_WAITING, handled below. The reason is that install-time skipWaiting()
// plus clients.claim() at activate means a deploy takes effect inside an
// already-open tab — a teacher three minutes into a timer, or mid-way through a
// projected activity, gets a different version's assets under their feet with
// no notice and no way back. clients.claim() stays: once a worker HAS been
// accepted (or is the first one, with no page to disrupt), it should control
// the page immediately.

const CACHE_VERSION = 'v1121';
const PRECACHE = `aplp-precache-${CACHE_VERSION}`;
const RUNTIME = `aplp-runtime-${CACHE_VERSION}`;
const WIKI_CACHE = 'aplp-wiki';   // stable across versions — see CACHE NAMES above
const WIKI_CACHE_MAX_ENTRIES = 50;
const SHARE_CACHE = 'aplp-share'; // the hand-off slot for the manifest share_target — see SHARE below
const CURRENT_CACHES = [PRECACHE, RUNTIME, WIKI_CACHE, SHARE_CACHE];

// SHARE. manifest.json declares a share_target: on a phone or Chromebook where
// the toolkit is installed, "Share" from a spreadsheet app or a mail client
// can send a CSV/TSV/text file to Class Roster Hub. The OS delivers it as a
// multipart POST to Tools/006-class-roster-hub.html — and there is no server
// to receive it, so this worker does. It reads the form, parks the text in
// SHARE_CACHE under one fixed key, and answers 303 to the same page with
// ?shared=roster; the page collects the text from the cache on load, deletes
// it, and opens its own column-mapping import dialog. Nothing leaves the
// device. The slot holds one share at a time and is cleared once consumed.
const SHARE_TARGET_PAGE = /\/Tools\/006-class-roster-hub\.html$/;
const SHARE_KEY = 'share/roster';

const WIKI_HOSTS = ['upload.wikimedia.org', 'commons.wikimedia.org'];
const CDN_ALLOWLIST = ['cdnjs.cloudflare.com'];

// The install tier. Every entry here MUST also appear in PRECACHE_URLS —
// check-precache.mjs fails otherwise — because PRECACHE_URLS stays the one
// list of "what works offline"; this is only the order of arrival. Keep it to
// the shell plus the handful of tools used from the front of the room: each
// entry here is downloaded before the worker is considered installed.
const SHELL_URLS = [
  "./",
  "Tools/004-Classroom%20Timer.html",
  "Tools/007-Name%20Picker.html",
  "Tools/032-School%20Calendar%20Visualizer.html",
  "Tools/005-Seating%20Chart%20Generator.html",
  "Tools/044-Sub%20Plan%20Builder.html",
  "Tools/lesson-plan-week-grid/lpw-core.js",
  "Tools/packet-builder/providers.js",
  "Tools/packet-builder/sections.js",
  "Tools/008-behavior-points-tracker.html",
  "Tools/behavior-points-tracker/seating-layout.js",
  "Tools/behavior-points-tracker/teams.js",
  "Tools/behavior-points-tracker/term.js",
  "Tools/behavior-points-tracker/store.js",
  "Tools/missing-work-tracker/leave-ask.js",
  "_shared/name-records.js",
  "Tools/006-class-roster-hub.html",
  "Tools/class-roster-hub/hub-names.js",
  "Tools/class-roster-hub/snapshot-view.js",
  "Tools/classroom-timer/ct-app.js",
  "Tools/classroom-timer/ct-engine.js",
  "Tools/classroom-timer/ct-board-core.js",
  "Tools/classroom-timer/ct-board.js",
  "Tools/classroom-timer/ct-mirror.js",
  "Tools/classroom-timer/ct-sounds.js",
  "Tools/classroom-timer/ct-store.js",
  "Tools/classroom-timer/mirror.html",
  "Tools/010-command-center-dashboard.html",
  "Tools/command-center/cc-remote.js",
  "Tools/command-center/remote.html",
  "Tools/002-group-team-generator.html",
  "Tools/grouping/group-names.js",
  "Tools/group-team-generator/gtg-memory.js",
  "Tools/group-team-generator/gtg-seating.js",
  "Tools/group-team-generator/gtg-teams.js",
  "Tools/001-hall-pass-log.html",
  "Tools/name-picker/fonts/bungee-latin-400-normal.woff2",
  "Tools/name-picker/fonts/bungee-latin-ext-400-normal.woff2",
  "Tools/name-picker/fonts/outfit-latin-400-normal.woff2",
  "Tools/name-picker/fonts/outfit-latin-600-normal.woff2",
  "Tools/name-picker/fonts/outfit-latin-700-normal.woff2",
  "Tools/name-picker/fonts/outfit-latin-ext-400-normal.woff2",
  "Tools/name-picker/fonts/outfit-latin-ext-600-normal.woff2",
  "Tools/name-picker/fonts/outfit-latin-ext-700-normal.woff2",
  "Tools/name-picker/fonts/press-start-2p-latin-400-normal.woff2",
  "Tools/name-picker/np-details.js",
  "Tools/name-picker/np-equity.js",
  "Tools/name-picker/np-mode-disappear.js",
  "Tools/name-picker/np-mode-draft.js",
  "Tools/name-picker/np-mode-jump.js",
  "Tools/name-picker/np-mode-multi.js",
  "Tools/name-picker/np-mode-slot.js",
  "Tools/name-picker/np-mode-tournament.js",
  "Tools/name-picker/np-pick.js",
  "Tools/name-picker/np-rollup.js",
  "Tools/name-picker/np-dashboard.js",
  "Tools/name-picker/np-dashboard-view.js",
  "Tools/name-picker/np-question-source.js",
  "Tools/name-picker/np-seat-equity.js",
  "Tools/name-picker/np-sound.js",
  "Tools/name-picker/np-store.js",
  "Tools/name-picker/np-ui.js",
  "Tools/name-picker/np-theme-packs.js",
  "Tools/name-picker/np-themes.js",
  "Tools/school-calendar/scv-ics.js",
  "Tools/school-calendar/scv-pacing.js",
  "Tools/school-calendar/scv-plan.js",
  "Tools/school-calendar/scv-seed.js",
  "Tools/school-calendar/scv-store.js",
  "Tools/school-calendar/scv-weeks.js",
  "Tools/seating-chart/scg-find-seat.js",
  "Tools/seating-chart/scg-photo.js",
  "Tools/seating-chart/scg-tents.js",
  "Tools/seating-chart/seating-explain.mjs",
  "Tools/seating-chart/seating-room.mjs",
  "Tools/seating-chart/seating-rules.mjs",
  "Tools/seating-chart/seating-handoff.mjs",
  "Tools/seating-chart/seating-solve.mjs",
  "Tools/seating-chart/seating.mjs",
  "_ds/industry-dbdf1714-c448-4b04-9ea3-c77c792b4c8a/styles.css",
  "_shared/a11y.css",
  "_shared/a11y.js",
  "_shared/backup-crypto.js",
  "_shared/chart-svg.js",
  "_shared/levels.js",
  "_shared/grade-bands.js",
  "_shared/no-repeat.js",
  "_shared/ss-glossary.js",
  "_shared/list-sentence.js",
  "_shared/math-notation.js",
  "_shared/math-notation.css",
  "_shared/rng.js",
  "_shared/paste-table.js",
  "_shared/base.css",
  "_shared/gvb-save.js",
  "_shared/handoffs.js",
  "_shared/safety-symbols.js",
  "_shared/ink-paper.css",
  "_shared/media-db.js",
  "_shared/print-area.css",
  "_shared/print-kit.css",
  "_shared/print-kit.js",
  "_shared/export.js",
  "_shared/bracket.js",
  "_shared/grouping.js",
  "_shared/geo-project.js",
  "_shared/question-bank.js",
  "_shared/contact-log.js",
  "_shared/countdown.js",
  "_shared/qr-draw.js",
  "_shared/qr-scan.js",
  "_shared/restore-kit.js",
  "_shared/roster.js",
  "_shared/rotation.js",
  "_shared/binder-stale.js",
  "_shared/book-titles.js",
  "_shared/class-text.js",
  "_shared/school-day.js",
  "_shared/seating-read.js",
  "_shared/sample-data.js",
  "_shared/share.js",
  "_shared/speak.js",
  "_shared/stage.js",
  "_shared/sim-kit.css",
  "_shared/sim-kit.js",
  "_shared/sim-vocab.js",
  "_shared/snapshot-sheet.css",
  "_shared/snapshot-sheet.js",
  "_shared/snapshot-tools.js",
  "_shared/state-link.js",
  "_shared/stations-bank.js",
  "_shared/stations-debrief.css",
  "_shared/stations-debrief.js",
  "_shared/stations.js",
  "_shared/store.js",
  "_shared/student-details.js",
  "_shared/student-flags.js",
  "_shared/student-snapshot.js",
  "_shared/today-plan.js",
  "_shared/undo.js",
  "_shared/sw-register.js",
  "_shared/theme.css",
  "_shared/tool-registry.js",
  "_shared/vendor/gabarito/gabarito-latin-wght-normal.woff2",
  "_shared/webrtc-pair.js",
  "_shared/remote-channel.js",
  "_shared/remote.js",
  "_shared/projector-remote.js",
  "_shared/vendor/jsqr/jsqr.js",
  "_shared/vendor/qrcode/qrcode.js",
  "_shared/vendor/jszip/jszip.min.js",
  "_shared/vendor/barlow/barlow.css",
  "_shared/vendor/barlow/barlow-condensed-latin-600-normal.woff2",
  "_shared/vendor/barlow/barlow-condensed-latin-700-normal.woff2",
  "_shared/vendor/barlow/barlow-condensed-latin-ext-600-normal.woff2",
  "_shared/vendor/barlow/barlow-condensed-latin-ext-700-normal.woff2",
  "_shared/vendor/barlow/barlow-latin-400-normal.woff2",
  "_shared/vendor/barlow/barlow-latin-500-normal.woff2",
  "_shared/vendor/barlow/barlow-latin-600-normal.woff2",
  "_shared/vendor/barlow/barlow-latin-700-normal.woff2",
  "_shared/vendor/barlow/barlow-latin-ext-400-normal.woff2",
  "_shared/vendor/barlow/barlow-latin-ext-500-normal.woff2",
  "_shared/vendor/barlow/barlow-latin-ext-600-normal.woff2",
  "_shared/vendor/barlow/barlow-latin-ext-700-normal.woff2",
  "assets/art/icons/tools.svg",
  "assets/art/shortcuts/t004-96.png",
  "assets/art/shortcuts/t005-96.png",
  "assets/art/shortcuts/t007-96.png",
  "assets/art/shortcuts/t010-96.png",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "assets/icons/icon-maskable-192.png",
  "assets/icons/icon-maskable-512.png",
  "index.html",
  "manifest.json",
];

const PRECACHE_URLS = [
  "./",
  "Tools/004-Classroom%20Timer.html",
  "Tools/007-Name%20Picker.html",
  "Tools/032-School%20Calendar%20Visualizer.html",
  "Tools/005-Seating%20Chart%20Generator.html",
  "Tools/044-Sub%20Plan%20Builder.html",
  "Tools/047-art-critique-worksheet-generator.html",
  "Tools/art-critique-worksheet-generator/acw-rubric.js",
  "Tools/art-critique-worksheet-generator/acw-words.js",
  "Tools/048-art-portfolio-label-maker.html",
  "Tools/art-portfolio-label-maker/apl-photos.js",
  "Tools/art-portfolio-label-maker/apl-studio.js",
  "Tools/008-behavior-points-tracker.html",
  "Tools/behavior-points-tracker/seating-layout.js",
  "Tools/behavior-points-tracker/teams.js",
  "Tools/behavior-points-tracker/term.js",
  "Tools/behavior-points-tracker/store.js",
  "Tools/049-book-tasting-menu-generator.html",
  "Tools/book-tasting-menu-generator/btmg-import.js",
  "Tools/book-tasting-menu-generator/btmg-plan.js",
  "Tools/020-bracket-tournament-generator.html",
  "Tools/bracket-tournament-generator/bt-store.js",
  "Tools/bracket-tournament-generator/bt-teams.js",
  "Tools/bracket-tournament-generator/bt-academic.js",
  "Tools/082-citation-generator.html",
  "Tools/citation-generator/cg-format.js",
  "Tools/citation-generator/cg-printables.js",
  "Tools/006-class-roster-hub.html",
  "Tools/051-classroom-label-maker.html",
  "Tools/classroom-label-maker/speak.html",
  "Tools/classroom-label-maker/clm-pron.js",
  "Tools/classroom-label-maker/clm-packs.js",
  "Tools/classroom-timer/ct-app.js",
  "Tools/classroom-timer/ct-engine.js",
  "Tools/classroom-timer/ct-board-core.js",
  "Tools/classroom-timer/ct-board.js",
  "Tools/classroom-timer/ct-mirror.js",
  "Tools/classroom-timer/ct-sounds.js",
  "Tools/classroom-timer/ct-store.js",
  "Tools/classroom-timer/mirror.html",
  "Tools/052-cognates-false-friends-builder.html",
  "Tools/cognates-false-friends-builder/cffb-starters.js",
  "Tools/cognates-false-friends-builder/cffb-worksheets.js",
  "Tools/088-braille-reading-trainer.html",
  "Tools/089-progress-report-parser.html",
  "Tools/braille-trainer/bt-core.js",
  "Tools/braille-trainer/bt-print.js",
  "Tools/010-command-center-dashboard.html",
  "Tools/command-center/cc-remote.js",
  "Tools/command-center/remote.html",
  "Tools/remote/remote.html",
  "Tools/remote/remote.js",
  "Tools/053-cultural-trivia-card-generator.html",
  "Tools/cultural-trivia-card-generator/ctcg-bank.js",
  "Tools/cultural-trivia-card-generator/ctcg-board.js",
  "Tools/054-current-events-discussion-guide-generator.html",
  "Tools/current-events-discussion-guide-generator/cedg-readability.js",
  "Tools/current-events-discussion-guide-generator/cedg-qsets.js",
  "Tools/current-events-discussion-guide-generator/cedg-claims.js",
  "Tools/056-dbq-source-packet-builder.html",
  "Tools/dbq-source-packet-builder/dbq-image.js",
  "Tools/dbq-source-packet-builder/dbq-psa-pull.js",
  "Tools/dbq-source-packet-builder/dbq-examples.js",
  "Tools/057-dichotomous-key-builder.html",
  "Tools/dichotomous-key-builder/dkb-starters.js",
  "Tools/dichotomous-key-builder/dkb-library.js",
  "Tools/dichotomous-key-builder/dkb-walk.js",
  "Tools/dichotomous-key-builder/dkb-present.js",
  "Tools/dichotomous-key-builder/dkb-image.js",
  "Tools/031-docx-merger.html",
  "Tools/docx-merger/dm-frame.js",
  "Tools/058-duty-roster-builder.html",
  "Tools/019-escape-room-builder.html",
  "Tools/escape-room-builder/er-board.js",
  "Tools/escape-room-builder/er-image.js",
  "Tools/escape-room-builder/er-sample.js",
  "Tools/escape-room-builder/lock.html",
  "Tools/escape-room-builder/monitor.html",
  "Tools/023-exit-ticket-generator.html",
  "Tools/exit-ticket-generator/etg-bank.js",
  "Tools/exit-ticket-generator/etg-sequence.js",
  "Tools/059-experiment-design-planner.html",
  "Tools/experiment-design-planner/edp-fair.js",
  "Tools/043-field-trip-permission-slip.html",
  "Tools/060-fitness-skill-assessment-tracker.html",
  "Tools/fitness-skill-assessment-tracker/fsat-core.js",
  "Tools/fitness-skill-assessment-tracker/fsat-import.js",
  "Tools/061-fraction-decimal-percent-drill-generator.html",
  "Tools/fraction-decimal-percent-drill-generator/fdp-sheets.js",
  "Tools/041-formula-sheet-builder.html",
  "Tools/formula-sheet-builder/fsb-image.js",
  "Tools/formula-sheet-builder/fsb-scaffold.js",
  "Tools/formula-sheet-builder/fsb-store.js",
  "Tools/formula-sheet-builder/fsb-templates.js",
  "Tools/017-gallery-walk-qr.html",
  "Tools/062-geography-bee-quiz-generator.html",
  "Tools/geography-bee-quiz-generator/gbq-bank.js",
  "Tools/geography-bee-quiz-generator/gbq-map.js",
  "Tools/geography-bee-quiz-generator/gbq-skill.js",
  "Tools/geography-bee-quiz-generator/gbq-labelset.js",
  "Tools/037-grade-distribution-visualizer.html",
  "Tools/grade-distribution-visualizer/gd-items.js",
  "Tools/063-grammar-mad-libs-generator.html",
  "Tools/grammar-mad-libs/ml-data.js",
  "Tools/grammar-mad-libs/ml-play.js",
  "Tools/012-graph-paper-generator.html",
  "Tools/graph-paper-generator/gpg-render.js",
  "Tools/graph-paper-generator/gpg-store.js",
  "Tools/002-group-team-generator.html",
  "Tools/grouping/group-names.js",
  "Tools/group-team-generator/gtg-memory.js",
  "Tools/group-team-generator/gtg-seating.js",
  "Tools/group-team-generator/gtg-teams.js",
  "Tools/001-hall-pass-log.html",
  "Tools/022-lab-group-role-randomizer.html",
  "Tools/lab-group-role-randomizer/lgrr-presets.js",
  "Tools/lab-group-role-randomizer/lgrr-rotate.js",
  "Tools/065-lab-report-template-builder.html",
  "Tools/013-lab-safety-contract-tracker.html",
  "Tools/lab-safety-contract-tracker/lsct-rules.js",
  "Tools/lab-safety-contract-tracker/lsct-scene.js",
  "Tools/026-math-drill-generator.html",
  "Tools/math-drill-generator/mdg-bank.js",
  "Tools/math-drill-generator/mdg-generate.js",
  "Tools/math-drill-generator/mdg-selfcheck.js",
  "Tools/math-drill-generator/mdg-store.js",
  "Tools/math-drill-generator/mdg-templates.js",
  "Tools/066-math-find-the-mistake-generator.html",
  "Tools/math-find-the-mistake-generator/mftm-bank.js",
  "Tools/math-find-the-mistake-generator/mftm-generate.js",
  "Tools/067-music-sightreading-generator.html",
  "Tools/music-sightreading-generator/msrg-audio.js",
  "Tools/music-sightreading-generator/msrg-rhythm.js",
  "Tools/name-picker/fonts/bungee-latin-400-normal.woff2",
  "Tools/name-picker/fonts/bungee-latin-ext-400-normal.woff2",
  "Tools/name-picker/fonts/outfit-latin-400-normal.woff2",
  "Tools/name-picker/fonts/outfit-latin-600-normal.woff2",
  "Tools/name-picker/fonts/outfit-latin-700-normal.woff2",
  "Tools/name-picker/fonts/outfit-latin-ext-400-normal.woff2",
  "Tools/name-picker/fonts/outfit-latin-ext-600-normal.woff2",
  "Tools/name-picker/fonts/outfit-latin-ext-700-normal.woff2",
  "Tools/name-picker/fonts/press-start-2p-latin-400-normal.woff2",
  "Tools/name-picker/np-details.js",
  "Tools/name-picker/np-equity.js",
  "Tools/name-picker/np-mode-disappear.js",
  "Tools/name-picker/np-mode-draft.js",
  "Tools/name-picker/np-mode-jump.js",
  "Tools/name-picker/np-mode-multi.js",
  "Tools/name-picker/np-mode-slot.js",
  "Tools/name-picker/np-mode-tournament.js",
  "Tools/name-picker/np-pick.js",
  "Tools/name-picker/np-rollup.js",
  "Tools/name-picker/np-dashboard.js",
  "Tools/name-picker/np-dashboard-view.js",
  "Tools/name-picker/np-question-source.js",
  "Tools/name-picker/np-seat-equity.js",
  "Tools/name-picker/np-sound.js",
  "Tools/name-picker/np-store.js",
  "Tools/name-picker/np-ui.js",
  "Tools/name-picker/np-theme-packs.js",
  "Tools/name-picker/np-themes.js",
  "Tools/027-novel-study-circles-manager.html",
  "Tools/novel-study-circles-manager/nsc-assess.js",
  "Tools/novel-study-circles-manager/nsc-role-packs.js",
  "Tools/024-number-talks-board.html",
  "Tools/number-talks-board/dot-images.js",
  "Tools/number-talks-board/sketch.js",
  "Tools/number-talks-board/nt-grade68.js",
  "Tools/number-talks-board/nt-wodb.js",
  "Tools/number-talks-board/nt-wodb-draw.js",
  "Tools/number-talks-board/nt-estimate.js",
  "Tools/085-parent-communication-templates.html",
  "Tools/parent-communication-templates/pct-es.js",
  "Tools/068-parent-contact-log.html",
  "Tools/parent-contact-log/pcl-core.js",
  "Tools/021-pe-tournament-stations.html",
  "Tools/069-pe-warmup-circuit-generator.html",
  "Tools/097-class-jobs-chart.html",
  "Tools/class-jobs-chart/cjc-core.js",
  "Tools/class-jobs-chart/cjc-packs.js",
  "Tools/091-student-data-anonymizer.html",
  "Tools/student-anonymizer/sda-core.js",
  "Tools/student-anonymizer/sda-io.js",
  "Tools/student-anonymizer/sda-pdf.js",
  "Tools/094-primary-secondary-sort.html",
  "Tools/primary-secondary-sort/pss-bank.js",
  "Tools/question-bank/qb-ss-civics.js",
  "Tools/question-bank/qb-ss-economics.js",
  "Tools/question-bank/qb-ss-us-history.js",
  "Tools/question-bank/qb-ss-world-history.js",
  "Tools/092-fluency-timing-sheet.html",
  "Tools/093-source-corroboration-matrix.html",
  "Tools/source-corroboration-matrix/scm-model.js",
  "Tools/source-corroboration-matrix/scm-example.js",
  "Tools/096-civilization-comparison-chart.html",
  "Tools/civilization-comparison-chart/ccc-data.js",
  "Tools/civilization-comparison-chart/ccc-model.js",
  "Tools/099-function-machine.html",
  "Tools/function-machine/fm-core.js",
  "Tools/101-factor-trees-charts.html",
  "Tools/factor-trees-charts/fc-core.js",
  "Tools/098-pythagorean-explorer.html",
  "Tools/pythagorean-explorer/pt-core.js",
  "Tools/pythagorean-explorer/pt-contexts.js",
  "Tools/110-slope-line-explorer.html",
  "Tools/slope-line-explorer/sl-core.js",
  "Tools/113-spelling-list-builder.html",
  "Tools/spelling-list-builder/sl-words.js",
  "Tools/spelling-list-builder/sl-core.js",
  "Tools/100-percent-bar-grid.html",
  "Tools/percent-bar-grid/pbg-core.js",
  "Tools/103-punnett-square-lab.html",
  "Tools/punnett/pn-model.js",
  "Tools/104-cell-explorer.html",
  "Tools/cell-explorer/ce-data.js",
  "Tools/106-chemical-equation-balancer.html",
  "Tools/equation-balancer/eb-model.js",
  "Tools/105-characterization-organizer.html",
  "Tools/characterization-organizer/chz-traits.js",
  "Tools/characterization-organizer/chz-model.js",
  "Tools/111-cer-argument-builder.html",
  "Tools/cer-paragraph-builder/cer-stems.js",
  "Tools/cer-paragraph-builder/cer-model.js",
  "Tools/112-poetry-toolkit.html",
  "Tools/poetry-toolkit/pt-syllables.js",
  "Tools/poetry-toolkit/pt-meter.js",
  "Tools/poetry-toolkit/pt-forms.js",
  "Tools/poetry-toolkit/pt-model.js",
  "Tools/107-daily-agenda.html",
  "Tools/daily-agenda-slide/das-core.js",
  "Tools/119-lesson-plan-week-grid.html",
  "Tools/124-missing-work-tracker.html",
  "Tools/missing-work-tracker/first-ids.js",
  "Tools/class-roster-hub/hub-names.js",
  "Tools/class-roster-hub/snapshot-view.js",
  "Tools/missing-work-tracker/mw-core.js",
  "Tools/missing-work-tracker/leave-ask.js",
  "Tools/lesson-plan-week-grid/lpw-core.js",
  "Tools/108-weekly-newsletter.html",
  "Tools/weekly-newsletter-builder/wnb-core.js",
  "Tools/109-puzzle-maker-from-a-list.html",
  "Tools/puzzle-maker/pm-render.js",
  "Tools/fluency-timing-sheet/ft-core.js",
  "Tools/fluency-timing-sheet/ft-passages.js",
  "Tools/fluency-timing-sheet/ft-prosody.js",
  "Tools/095-cycle-stepper.html",
  "Tools/cycle-stepper/cy-data.js",
  "Tools/102-moon-phases.html",
  "Tools/moon-phases/mp-model.js",
  "Tools/090-packet-builder.html",
  "Tools/packet-builder/providers.js",
  "Tools/packet-builder/sections.js",
  "Tools/pe-warmup-circuit-generator/circuit-run.js",
  "Tools/pe-warmup-circuit-generator/pwc-library.js",
  "Tools/070-peer-feedback-checklist-generator.html",
  "Tools/peer-feedback-checklist-generator/pfc-templates.js",
  "Tools/072-plot-diagram-builder.html",
  "Tools/plot-diagram-builder/pdb-layouts.js",
  "Tools/028-primary-source-analysis-generator.html",
  "Tools/primary-source-analysis-generator/psa-image.js",
  "Tools/029-prompt-builder.html",
  "Tools/prompt-builder/pb-library.js",
  "Tools/083-propaganda-analysis-worksheet-generator.html",
  "Tools/propaganda-analysis-worksheet-generator/pa-ads.js",
  "Tools/016-qr-code-generator.html",
  "Tools/qr-code-generator/bulk-rows.js",
  "Tools/018-qr-scavenger-hunt-builder.html",
  "Tools/014-roleplay-scenario-generator.html",
  "Tools/roleplay-scenario-generator/speaking.js",
  "Tools/003-rubric-builder.html",
  "Tools/rubric-builder/rb-gdv-handoff.js",
  "Tools/rubric-builder/rb-store.js",
  "Tools/rubric-builder/rb-templates.js",
  "Tools/school-calendar/scv-ics.js",
  "Tools/school-calendar/scv-pacing.js",
  "Tools/school-calendar/scv-plan.js",
  "Tools/school-calendar/scv-seed.js",
  "Tools/school-calendar/scv-store.js",
  "Tools/school-calendar/scv-weeks.js",
  "Tools/073-science-fair-project-tracker.html",
  "Tools/science-fair-project-tracker/sfpt-board.js",
  "Tools/science-fair-project-tracker/sfpt-ics.js",
  "Tools/science-fair-project-tracker/sfpt-judging.js",
  "Tools/074-science-safety-label-maker.html",
  "Tools/science-safety-label-maker/presets.js",
  "Tools/seating-chart/scg-find-seat.js",
  "Tools/seating-chart/scg-photo.js",
  "Tools/seating-chart/scg-tents.js",
  "Tools/seating-chart/seating-explain.mjs",
  "Tools/seating-chart/seating-room.mjs",
  "Tools/seating-chart/seating-rules.mjs",
  "Tools/seating-chart/seating-handoff.mjs",
  "Tools/seating-chart/seating-solve.mjs",
  "Tools/seating-chart/seating.mjs",
  "Tools/084-socratic-seminar-prep-organizer.html",
  "Tools/socratic-seminar-prep-organizer/ss-queue.js",
  "Tools/socratic-seminar-prep-organizer/ss-sheets.js",
  "Tools/075-staff-directory-builder.html",
  "Tools/staff-directory-builder/wallet-card.js",
  "Tools/033-ssr-log-tracker.html",
  "Tools/ssr-log-tracker/ssr-report.js",
  "Tools/ssr-log-tracker/ssr-dashboard.js",
  "Tools/ssr-log-tracker/ssr-notes.js",
  "Tools/045-sub-binder-generator.html",
  "Tools/076-sub-note-feedback-slip-generator.html",
  "Tools/077-testing-accommodations-card-generator.html",
  "Tools/testing-accommodations-card-generator/rooms.js",
  "Tools/078-unit-conversion-chart-builder.html",
  "Tools/unit-conversion-chart-builder/ucb-practice.js",
  "Tools/079-verb-conjugation-poster-generator.html",
  "Tools/verb-conjugation-poster-generator/irregulars.js",
  "Tools/080-virtual-manipulatives-board.html",
  "Tools/virtual-manipulatives-board/art/pieces.webp",
  "Tools/039-vocab-conjugation-drill.html",
  "Tools/vocab-flashcard-generator/vfg-layout.js",
  "Tools/vocab-flashcard-generator/vfg-printables.js",
  "Tools/127-plate-boundaries.html",
  "Tools/plate-boundaries/pb-model.js",
  "Tools/128-solar-system-scale.html",
  "Tools/solar-system-scale/ss-content.js",
  "Tools/solar-system-scale/ss-model.js",
  "Tools/130-text-structure-toolkit.html",
  "Tools/text-structure-toolkit/tst-data.js",
  "Tools/131-sentence-combining.html",
  "Tools/sentence-combining/sc-data.js",
  "Tools/132-mentor-sentence.html",
  "Tools/mentor-sentence/ms-bank.js",
  "Tools/mentor-sentence/ms-pick.js",
  "Tools/133-figurative-language-lab.html",
  "Tools/figurative-language-lab/fll-bank.js",
  "Tools/figurative-language-lab/fll-sort.js",
  "Tools/136-reading-sorts.html",
  "Tools/reading-sorts/rs-bank.js",
  "Tools/reading-sorts/rs-sort.js",
  "Tools/137-equation-balance.html",
  "Tools/equation-balance/eb-core.js",
  "Tools/139-states-of-matter.html",
  "Tools/states-of-matter/sm-model.js",
  "Tools/states-of-matter/sm-particles.js",
  "Tools/142-seasons-and-tilt.html",
  "Tools/seasons-and-tilt/st-model.js",
  "Tools/141-food-web.html",
  "Tools/food-web/fw-model.js",
  "Tools/food-web/fw-webs.js",
  "Tools/food-web/fw-icons.js",
  "Tools/food-web/fw-custom.js",
  "Tools/143-atom-builder.html",
  "Tools/atom-builder/ab-data.js",
  "Tools/atom-builder/ab-model.js",
  "Tools/atom-builder/ab-table.js",
  "Tools/144-energy-skate-ramp.html",
  "Tools/energy-skate-ramp/er-model.js",
  "Tools/140-forces-and-motion.html",
  "Tools/forces-and-motion/fm-model.js",
  "Tools/forces-and-motion/fm-graphs.js",
  "Tools/145-supply-and-demand.html",
  "Tools/supply-demand-simulator/sds-model.js",
  "Tools/supply-demand-simulator/sds-scenarios.js",
  "Tools/164-trade-ppf.html",
  "Tools/trade-ppf/ppf-model.js",
  "Tools/trade-ppf/ppf-presets.js",
  "Tools/trade-ppf/ppf-sheet.js",
  "Tools/146-natural-selection.html",
  "Tools/natural-selection/ns-model.js",
  "Tools/147-virtual-lab-bench.html",
  "Tools/lab-bench/lb-model.js",
  "Tools/lab-bench/lb-draw.js",
  "Tools/148-light-and-mirrors.html",
  "Tools/ray-box/rb-model.js",
  "Tools/149-circuit-builder.html",
  "Tools/circuit-builder/cb-solver.js",
  "Tools/circuit-builder/cb-presets.js",
  "Tools/circuit-builder/cb-board.js",
  "Tools/150-geoboard-lab.html",
  "Tools/geoboard-lab/gl-core.js",
  "Tools/151-time-zone-explorer.html",
  "Tools/time-zone-explorer/tze-model.js",
  "Tools/time-zone-explorer/tze-map.js",
  "Tools/152-trig-explorer.html",
  "Tools/trig-explorer/tr-core.js",
  "Tools/153-conference-scheduler.html",
  "Tools/conference-scheduler/csch-core.js",
  "Tools/154-classroom-library.html",
  "Tools/classroom-library/cl-core.js",
  "Tools/classroom-library/cl-read.js",
  "Tools/155-performance-program.html",
  "Tools/performance-program/pp-core.js",
  "Tools/161-text-dependent-questions.html",
  "Tools/text-dependent-questions/tdq-stems.js",
  "Tools/text-dependent-questions/tdq-core.js",
  "Tools/157-essay-planner.html",
  "Tools/essay-planner/ep-stems.js",
  "Tools/essay-planner/ep-model.js",
  "Tools/156-function-grapher.html",
  "Tools/function-grapher/fg-core.js",
  "Tools/159-angle-relationships.html",
  "Tools/angle-relationships/ar-core.js",
  "Tools/160-growing-patterns.html",
  "Tools/163-redistricting-grid.html",
  "Tools/redistricting-grid/rdg-model.js",
  "Tools/162-ela-warmup.html",
  "Tools/ela-warmup/ew-core.js",
  "Tools/daily-editing-warmup-generator/deg-bank.js",
  "Tools/growing-patterns/gp-patterns.js",
  "Tools/growing-patterns/gp-core.js",
  "Tools/158-debate-round-runner.html",
  "Tools/debate-round-runner/drr-formats.js",
  "Tools/debate-round-runner/drr-core.js",
  "Tools/134-economy-classroom-sim.html",
  "Tools/135-context-clues-practice.html",
  "Tools/context-clues-practice/cc-data.js",
  "Tools/context-clues-practice/cc-shades.js",
  "Tools/economy-classroom-sim/ecs-data.js",
  "Tools/economy-classroom-sim/ecs-engine.js",
  "Tools/115-electoral-college-map.html",
  "Tools/electoral-college-map/ecm-data.js",
  "Tools/electoral-college-map/ecm-logic.js",
  "Tools/electoral-college-map/ecm-map.js",
  "Tools/116-coordinates-battleship.html",
  "Tools/coordinates-battleship/cb-logic.js",
  "Tools/coordinates-battleship/cb-map.js",
  "Tools/coordinates-battleship/cb-plane.js",
  "Tools/117-map-scale-distance.html",
  "Tools/map-scale-distance/msd-logic.js",
  "Tools/map-scale-distance/msd-map.js",
  "Tools/118-constitution-cards.html",
  "Tools/constitution-cards/cc-data.js",
  "Tools/constitution-cards/cc-logic.js",
  "Tools/120-graphic-organizer-maker.html",
  "Tools/graphic-organizer-maker/go-core.js",
  "Tools/graphic-organizer-maker/go-examples.js",
  "Tools/121-probability-lab.html",
  "Tools/probability-lab/pl-core.js",
  "Tools/probability-lab/pl-sample.js",
  "Tools/probability-lab/pl-sample-ui.js",
  "Tools/122-tape-diagram-builder.html",
  "Tools/tape-diagram-builder/td-core.js",
  "Tools/tape-diagram-builder/td-examples.js",
  "Tools/tape-diagram-builder/td-generate.js",
  "Tools/123-attendance-lunch-count.html",
  "Tools/attendance-lunch-count/alc-core.js",
  "Tools/125-protractor-angle-maker.html",
  "Tools/protractor-angle-maker/pa-core.js",
  "Tools/138-transformations-board.html",
  "Tools/transformations-board/tb-core.js",
  "Tools/126-density-buoyancy.html",
  "Tools/density-buoyancy/db-model.js",
  "Tools/129-climograph-pyramid-builder.html",
  "Tools/climograph-pyramid-builder/cpb-charts.js",
  "Tools/climograph-pyramid-builder/cpb-koppen.js",
  "Tools/climograph-pyramid-builder/cpb-parse.js",
  "Tools/climograph-pyramid-builder/cpb-samples.js",
  "Tools/086-wiki-race.html",
  "Tools/081-word-problem-warmup-generator.html",
  "Tools/word-problem-warmup-generator/wp-twostep.js",
  "Tools/word-problem-warmup-generator/wp-topics.js",
  "Tools/word-problem-warmup-generator/wp-hs.js",
  "_ds/industry-dbdf1714-c448-4b04-9ea3-c77c792b4c8a/styles.css",
  "_shared/a11y.css",
  "_shared/a11y.js",
  "_shared/backup-crypto.js",
  "_shared/chart-svg.js",
  "_shared/levels.js",
  "_shared/grade-bands.js",
  "_shared/name-records.js",
  "_shared/no-repeat.js",
  "_shared/ss-glossary.js",
  "_shared/list-sentence.js",
  "_shared/math-notation.js",
  "_shared/math-notation.css",
  "_shared/rng.js",
  "_shared/paste-table.js",
  "_shared/base.css",
  "_shared/gvb-save.js",
  "_shared/handoffs.js",
  "_shared/safety-symbols.js",
  "_shared/ink-paper.css",
  "_shared/media-db.js",
  "_shared/print-area.css",
  "_shared/print-kit.css",
  "_shared/print-kit.js",
  "_shared/export.js",
  "_shared/bracket.js",
  "_shared/grouping.js",
  "_shared/geo-project.js",
  "_shared/word-list.js",
  "_shared/speak.js",
  "_shared/conjugate.js",
  "_shared/conjugate-es.js",
  "_shared/conjugate-de.js",
  "_shared/conjugate-fr.js",
  "_shared/conjugate-it.js",
  "_shared/conjugate-la.js",
  "_shared/question-bank.js",
  "_shared/contact-log.js",
  "_shared/countdown.js",
  "_shared/qr-draw.js",
  "_shared/qr-scan.js",
  "_shared/restore-kit.js",
  "_shared/roster.js",
  "_shared/rotation.js",
  "_shared/binder-stale.js",
  "_shared/book-titles.js",
  "_shared/class-text.js",
  "_shared/school-day.js",
  "_shared/seating-read.js",
  "_shared/sample-data.js",
  "_shared/share.js",
  "_shared/stage.js",
  "_shared/sim-kit.css",
  "_shared/sim-kit.js",
  "_shared/sim-vocab.js",
  "_shared/snapshot-sheet.css",
  "_shared/snapshot-sheet.js",
  "_shared/snapshot-tools.js",
  "_shared/state-link.js",
  "_shared/stations-bank.js",
  "_shared/stations-debrief.css",
  "_shared/stations-debrief.js",
  "_shared/stations.js",
  "_shared/store.js",
  "_shared/student-details.js",
  "_shared/student-flags.js",
  "_shared/student-snapshot.js",
  "_shared/today-plan.js",
  "_shared/undo.js",
  "_shared/sw-register.js",
  "_shared/theme.css",
  "_shared/tool-registry.js",
  "_shared/vendor/gabarito/gabarito-latin-wght-normal.woff2",
  "_shared/webrtc-pair.js",
  "_shared/remote-channel.js",
  "_shared/remote.js",
  "_shared/projector-remote.js",
  "_shared/vendor/jspdf/jspdf.plugin.autotable.min.js",
  "_shared/vendor/jsqr/jsqr.js",
  "_shared/vendor/qrcode/qrcode.js",
  "_shared/vendor/jszip/jszip.min.js",
  "_shared/vendor/barlow/barlow.css",
  "_shared/vendor/barlow/barlow-condensed-latin-600-normal.woff2",
  "_shared/vendor/barlow/barlow-condensed-latin-700-normal.woff2",
  "_shared/vendor/barlow/barlow-condensed-latin-ext-600-normal.woff2",
  "_shared/vendor/barlow/barlow-condensed-latin-ext-700-normal.woff2",
  "_shared/vendor/barlow/barlow-latin-400-normal.woff2",
  "_shared/vendor/barlow/barlow-latin-500-normal.woff2",
  "_shared/vendor/barlow/barlow-latin-600-normal.woff2",
  "_shared/vendor/barlow/barlow-latin-700-normal.woff2",
  "_shared/vendor/barlow/barlow-latin-ext-400-normal.woff2",
  "_shared/vendor/barlow/barlow-latin-ext-500-normal.woff2",
  "_shared/vendor/barlow/barlow-latin-ext-600-normal.woff2",
  "_shared/vendor/barlow/barlow-latin-ext-700-normal.woff2",
  "assets/art/icons/tools.svg",
  "assets/art/shortcuts/t004-96.png",
  "assets/art/shortcuts/t005-96.png",
  "assets/art/shortcuts/t007-96.png",
  "assets/art/shortcuts/t010-96.png",
  "assets/art/test/tile-256-dark.webp",
  "assets/art/test/tile-256-light.webp",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "assets/icons/icon-maskable-192.png",
  "assets/icons/icon-maskable-512.png",
  "assets/screenshots/landing-wide.png",
  "assets/screenshots/name-picker-narrow.png",
  "ideas-backlog.html",
  "index.html",
  "manifest.json",
  "works-with.html"
];

// OPEN ONCE (v603, AI-80). The tools too heavy to download for everyone, and
// the three vendored libraries too heavy to carry for pages that use them
// rarely, are NOT in PRECACHE_URLS. Each key is a page; the list is what that
// page needs besides itself. The first time the page is opened online, the
// fetch handler below serves it as usual and then fetches the files of its
// list into the runtime cache, so from then on it works offline: "each tool
// works offline after you have opened it once". A key that is also a precached
// page (011, 036, 089 and the others that load jsPDF, SheetJS or pdf.js) lists
// only the library; a key that is not precached lists the page too, and lists
// its own folder. check-precache.mjs holds this block to the tree: no
// OPEN_ONCE file is in PRECACHE_URLS, none is missing from disk, every library
// a page names is in its list, and no precached file is over 300,000 bytes.
// Measured on 2026-11-21: the line is a tool's own files (page plus its own
// folder) at 200,000 bytes, and a vendored library file at 300,000. 040 (E04, v683)
// is in by the page and the files only it loads (past 200,000 bytes with the two it
// shares; vfg-starters.js, E03 v743, joined them); vfg-layout.js and vfg-printables.js
// stay precached, as 109 loads them.
// 025 (E05, v710) crossed the line with its 112 reading and poetry prompts and their tags.
// 114 (AI-500, v1095) crossed it (211,595 bytes) with the fifth Scene, Light and its relatives, and we-spectrum.js.
const OPEN_ONCE = {
  "Tools/001-hall-pass-log.html": [
    "_shared/vendor/xlsx/xlsx.full.min.js"
  ],
  "Tools/006-class-roster-hub.html": [
    "_shared/vendor/xlsx/xlsx.full.min.js"
  ],
  "Tools/009-backup-restore.html": [
    "Tools/009-backup-restore.html",
    "Tools/backup-restore/br-pair.js",
    "Tools/backup-restore/br-rollover.js",
    "Tools/backup-restore/br-transfer.js"
  ],
  "Tools/011-image-to-pdf.html": [
    "Tools/011-image-to-pdf.html",
    "Tools/image-to-pdf/scan.js",
    "Tools/image-to-pdf/scan-ui.js",
    "Tools/image-to-pdf/scan-worker.js",
    "Tools/image-to-pdf/ocr.js",
    "_shared/vendor/pdfjs/pdf.min.js",
    "_shared/vendor/pdfjs/pdf.worker.min.js",
    "_shared/vendor/jspdf/jspdf.umd.min.js"
  ],
  "Tools/015-timeline-builder.html": [
    "Tools/015-timeline-builder.html",
    "Tools/timeline-builder/tlb-example.js",
    "Tools/timeline-builder/tlb-firstround.js",
    "Tools/timeline-builder/tlb-image.js",
    "Tools/timeline-builder/tlb-layout.js",
    "Tools/timeline-builder/tlb-meanwhile.js",
    "Tools/timeline-builder/tlb-places.js",
    "Tools/timeline-builder/tlb-starters.js",
    "Tools/timeline-builder/tlb-starters-2.js",
    "Tools/timeline-builder/tlb-store.js",
    "Tools/timeline-builder/tlb-story.js",
    "Tools/timeline-builder/tlb-worksheet.js"
  ],
  "Tools/025-writing-prompt-generator.html": [
    "Tools/025-writing-prompt-generator.html",
    "Tools/writing-prompt-generator/wpg-prompts.js",
    "Tools/writing-prompt-generator/wpg-rubric-link.js",
    "Tools/writing-prompt-generator/wpg-scaffold-data.js",
    "Tools/writing-prompt-generator/wpg-scaffolds.js",
    "Tools/writing-prompt-generator/wpg-spinner.js",
    "Tools/writing-prompt-generator/wpg-store.js",
    "Tools/writing-prompt-generator/wpg-tags.js"
  ],
  "Tools/030-review-game-board.html": [
    "Tools/030-review-game-board.html",
    "Tools/review-game-board/art/backdrop.webp",
    "Tools/review-game-board/art/cell.webp",
    "Tools/review-game-board/art/cell-hover.webp",
    "Tools/review-game-board/art/header.webp",
    "Tools/review-game-board/rgb-audio-db.js",
    "Tools/review-game-board/rgb-bank-editor.js",
    "Tools/review-game-board/rgb-play.js",
    "Tools/review-game-board/rgb-sample.js",
    "Tools/review-game-board/rgb-bank-store.js",
    "Tools/review-game-board/rgb-image.js",
    "Tools/review-game-board/rgb-store.js",
    "_shared/vendor/xlsx/xlsx.full.min.js"
  ],
  "Tools/032-School%20Calendar%20Visualizer.html": [
    "_shared/vendor/xlsx/xlsx.full.min.js"
  ],
  "Tools/034-schedule-browser.html": [
    "Tools/034-schedule-browser.html"
  ],
  "Tools/035-schedule-visualizer.html": [
    "Tools/035-schedule-visualizer.html",
    "Tools/schedule-visualizer/sv-access.js",
    "Tools/schedule-visualizer/sv-settings-editors.js",
    "Tools/schedule-visualizer/sv-snapshots.js",
    "Tools/schedule-visualizer/sv-storage.js",
    "Tools/schedule-visualizer/sv-autosave.js",
    "Tools/schedule-visualizer/sv-apply.js",
    "Tools/schedule-visualizer/sv-browser.js",
    "Tools/schedule-visualizer/sv-check.js",
    "Tools/schedule-visualizer/sv-checks-view.js",
    "Tools/schedule-visualizer/sv-congestion.js",
    "Tools/schedule-visualizer/sv-editor.js",
    "Tools/schedule-visualizer/sv-graph.js",
    "Tools/schedule-visualizer/sv-handoff.js",
    "Tools/schedule-visualizer/sv-model.js",
    "Tools/schedule-visualizer/sv-onboarding.js",
    "Tools/schedule-visualizer/sv-playback.js",
    "Tools/schedule-visualizer/sv-presentation.js",
    "Tools/schedule-visualizer/sv-recovery.js",
    "Tools/schedule-visualizer/sv-recovery-ui.js",
    "Tools/schedule-visualizer/sv-reports.js",
    "Tools/schedule-visualizer/sv-routes.js",
    "Tools/schedule-visualizer/sv-safety.js",
    "Tools/schedule-visualizer/sv-schedules-tab.js",
    "Tools/schedule-visualizer/sv-suggest.js",
    "Tools/schedule-visualizer/sv-viz.js",
    "Tools/schedule-visualizer/sv-whatif.js",
    "Tools/schedule-visualizer/sv-trace-image.js",
    "Tools/schedule-visualizer/sv.css",
    "Tools/schedule-visualizer/fonts/dm-mono-latin-400-normal.woff2",
    "Tools/schedule-visualizer/fonts/dm-mono-latin-500-normal.woff2",
    "Tools/schedule-visualizer/fonts/dm-sans-latin-400-normal.woff2",
    "Tools/schedule-visualizer/fonts/dm-sans-latin-500-normal.woff2",
    "Tools/schedule-visualizer/fonts/dm-sans-latin-600-normal.woff2",
    "Tools/schedule-visualizer/fonts/dm-sans-latin-700-normal.woff2",
    "Tools/schedule-visualizer/fonts/fonts.css",
    "Tools/schedule-visualizer/fonts/fraunces-latin-600-normal.woff2",
    "Tools/schedule-visualizer/fonts/public-sans-latin-400-normal.woff2",
    "Tools/schedule-visualizer/fonts/public-sans-latin-500-normal.woff2",
    "Tools/schedule-visualizer/fonts/public-sans-latin-600-normal.woff2",
    "Tools/schedule-visualizer/fonts/public-sans-latin-700-normal.woff2",
    "Tools/schedule-visualizer/fonts/published-fonts.js",
    "_shared/vendor/jspdf/jspdf.umd.min.js"
  ],
  "Tools/036-final_grade_checker.html": [
    "Tools/036-final_grade_checker.html",
    "Tools/final-grade-checker/grade-math.mjs",
    "Tools/final-grade-checker/scenario-math.mjs",
    "Tools/final-grade-checker/roster-join.mjs",
    "_shared/vendor/xlsx/xlsx.full.min.js",
    "_shared/vendor/jspdf/jspdf.umd.min.js"
  ],
  "Tools/038-data-chart-builder.html": [
    "Tools/038-data-chart-builder.html",
    "Tools/data-chart-builder/dcb-charts.js",
    "Tools/data-chart-builder/dcb-fit.js",
    "Tools/data-chart-builder/dcb-lab.js",
    "Tools/data-chart-builder/dcb-stats.js",
    "_shared/vendor/xlsx/xlsx.full.min.js"
  ],
  "Tools/040-vocab-flashcard-generator.html": [
    "Tools/040-vocab-flashcard-generator.html",
    "Tools/vocab-flashcard-generator/vfg-bank.js",
    "Tools/vocab-flashcard-generator/vfg-pictures.js",
    "Tools/vocab-flashcard-generator/vfg-starters.js",
    "Tools/vocab-flashcard-generator/vfg-store.js",
    "Tools/vocab-flashcard-generator/vfg-study.js"
  ],
  "Tools/050-civics-role-card-generator.html": [
    "Tools/050-civics-role-card-generator.html",
    "Tools/civics-role-card-generator/crcg-run.js",
    "Tools/civics-role-card-generator/crcg-store.js",
    "Tools/civics-role-card-generator/crcg-templates.js"
  ],
  "Tools/055-daily-editing-warmup-generator.html": [
    "Tools/055-daily-editing-warmup-generator.html",
    "Tools/daily-editing-warmup-generator/deg-import.js",
    "Tools/daily-editing-warmup-generator/deg-paragraphs.js",
    "Tools/daily-editing-warmup-generator/deg-rotation.js"
  ],
  "Tools/042-certificate-award-maker.html": [
    "Tools/042-certificate-award-maker.html",
    "Tools/certificate-award-maker/art/ribbon-blue.webp",
    "Tools/certificate-award-maker/art/ribbon-gold.webp",
    "Tools/certificate-award-maker/art/ribbon-green.webp",
    "Tools/certificate-award-maker/art/ribbon-red.webp",
    "Tools/certificate-award-maker/art/seal-blue.webp",
    "Tools/certificate-award-maker/art/seal-bronze.webp",
    "Tools/certificate-award-maker/art/seal-gold.webp",
    "Tools/certificate-award-maker/art/seal-green.webp",
    "Tools/certificate-award-maker/art/seal-red.webp",
    "Tools/certificate-award-maker/art/seal-silver.webp",
    "Tools/certificate-award-maker/cam-awards.js",
    "Tools/certificate-award-maker/cam-borders.js",
    "Tools/certificate-award-maker/cam-image.js",
    "Tools/certificate-award-maker/cam-store.js",
    "Tools/certificate-award-maker/cam-templates.js"
  ],
  "Tools/046-blank-map-generator.html": [
    "Tools/046-blank-map-generator.html",
    "Tools/blank-map-generator/bmg-choropleth.js",
    "Tools/blank-map-generator/bmg-colors.js",
    "Tools/blank-map-generator/bmg-datapacks.js",
    "Tools/blank-map-generator/bmg-commons.js",
    "Tools/blank-map-generator/bmg-coordsheet.js",
    "Tools/blank-map-generator/bmg-dropped.js",
    "Tools/blank-map-generator/bmg-geo-store.js",
    "Tools/blank-map-generator/bmg-geography.js",
    "Tools/blank-map-generator/bmg-hittest.js",
    "Tools/blank-map-generator/bmg-label-sets.js",
    "Tools/blank-map-generator/bmg-labels.js",
    "Tools/blank-map-generator/bmg-latlong.js",
    "Tools/blank-map-generator/bmg-live.js",
    "Tools/blank-map-generator/bmg-quiz-memory.js",
    "Tools/blank-map-generator/bmg-slices.js",
    "Tools/blank-map-generator/bmg-starters.js",
    "Tools/blank-map-generator/bmg-legend.js",
    "Tools/blank-map-generator/bmg-lines.js",
    "Tools/blank-map-generator/bmg-locator.js",
    "Tools/blank-map-generator/bmg-map-cache.js",
    "Tools/blank-map-generator/bmg-markers.js",
    "Tools/blank-map-generator/bmg-regions.js",
    "Tools/blank-map-generator/bmg-store.js",
    "Tools/blank-map-generator/bmg-vector.js",
    "Tools/blank-map-generator/bmg-viewer.js",
    "Tools/blank-map-generator/art/relief-world.webp",
    "Tools/blank-map-generator/data/world-land-110m.json",
    "Tools/blank-map-generator/data/world-countries-110m.json",
    "Tools/blank-map-generator/data/us-nation-10m.json",
    "Tools/blank-map-generator/data/us-states-10m.json",
    "_shared/vendor/jspdf/jspdf.umd.min.js"
  ],
  "Tools/049-book-tasting-menu-generator.html": [
    "_shared/vendor/xlsx/xlsx.full.min.js"
  ],
  "Tools/062-geography-bee-quiz-generator.html": [
    "Tools/blank-map-generator/bmg-latlong.js",
    "Tools/blank-map-generator/bmg-vector.js",
    "Tools/blank-map-generator/data/us-states-10m.json",
    "Tools/blank-map-generator/data/world-countries-110m.json"
  ],
  "Tools/064-historical-trading-card-maker.html": [
    "Tools/064-historical-trading-card-maker.html",
    "Tools/historical-trading-card-maker/htcm-store.js",
    "Tools/historical-trading-card-maker/htcm-image.js",
    "Tools/historical-trading-card-maker/htcm-render.js",
    "Tools/historical-trading-card-maker/htcm-frames.js",
    "Tools/historical-trading-card-maker/htcm-themes.js",
    "Tools/historical-trading-card-maker/htcm-theme-packs.js",
    "Tools/historical-trading-card-maker/htcm-photo.js",
    "Tools/historical-trading-card-maker/htcm-export.js",
    "Tools/historical-trading-card-maker/htcm-game.js",
    "_shared/vendor/jspdf/jspdf.umd.min.js"
  ],
  "Tools/071-picture-prompt-generator.html": [
    "Tools/071-picture-prompt-generator.html",
    "Tools/picture-prompt-generator/art/beach.webp",
    "Tools/picture-prompt-generator/art/bedroom.webp",
    "Tools/picture-prompt-generator/art/bus-stop.webp",
    "Tools/picture-prompt-generator/art/cafe.webp",
    "Tools/picture-prompt-generator/art/classroom.webp",
    "Tools/picture-prompt-generator/art/doctor.webp",
    "Tools/picture-prompt-generator/art/farm.webp",
    "Tools/picture-prompt-generator/art/kitchen.webp",
    "Tools/picture-prompt-generator/art/library.webp",
    "Tools/picture-prompt-generator/art/market.webp",
    "Tools/picture-prompt-generator/art/park.webp",
    "Tools/picture-prompt-generator/art/party.webp",
    "Tools/picture-prompt-generator/ppg-image.js"
  ],
  "Tools/087-class-screen.html": [
    "Tools/087-class-screen.html",
    "Tools/class-screen/cs-core.js",
    "Tools/class-screen/cs-remote.js",
    "Tools/class-screen/remote.html"
  ],
  "Tools/089-progress-report-parser.html": [
    "_shared/vendor/pdfjs/pdf.min.js",
    "_shared/vendor/pdfjs/pdf.worker.min.js"
  ],
  "Tools/091-student-data-anonymizer.html": [
    "_shared/vendor/pdfjs/pdf.min.js",
    "_shared/vendor/pdfjs/pdf.worker.min.js",
    "_shared/vendor/xlsx/xlsx.full.min.js",
    "_shared/vendor/jspdf/jspdf.umd.min.js"
  ],
  "Tools/114-wave-explorer.html": [
    "Tools/114-wave-explorer.html",
    "Tools/wave-explorer/we-audio.js",
    "Tools/wave-explorer/we-model.js",
    "Tools/wave-explorer/we-spectrum.js"
  ],
  "Tools/115-electoral-college-map.html": [
    "Tools/blank-map-generator/data/us-states-10m.json"
  ],
  "Tools/116-coordinates-battleship.html": [
    "Tools/blank-map-generator/bmg-vector.js",
    "Tools/blank-map-generator/data/world-countries-110m.json"
  ],
  "Tools/117-map-scale-distance.html": [
    "Tools/blank-map-generator/bmg-latlong.js",
    "Tools/blank-map-generator/bmg-vector.js",
    "Tools/blank-map-generator/data/us-states-10m.json",
    "Tools/blank-map-generator/data/world-countries-110m.json"
  ],
  "Tools/151-time-zone-explorer.html": [
    "Tools/blank-map-generator/data/world-land-110m.json"
  ],
  "Tools/153-conference-scheduler.html": [
    "_shared/vendor/xlsx/xlsx.full.min.js"
  ]
};

/* ── install: the shell tier only ─────────────────────────────────────── */

// Best-effort: one missing/renamed file shouldn't sink the whole install
// (cache.addAll is all-or-nothing, so add() individually).
function addAllSettled(cache, urls, label) {
  return Promise.allSettled(
    urls.map((url) =>
      cache.add(new Request(url, { cache: 'reload' })).catch((err) => {
        console.warn(`[sw] ${label} miss, skipping:`, url, err && err.message);
      })
    )
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(PRECACHE).then((cache) => addAllSettled(cache, SHELL_URLS, 'precache')));
  // No skipWaiting() here — see the UPDATES note at the top of this file. The
  // worker installs, waits, and sw-register.js asks before it takes over.
});

/* ── the deferred tier ────────────────────────────────────────────────── */

const TOOL_PAGE = /^Tools\/\d{3}-[^/]+\.html$/;
const absolute = (url) => new URL(url, self.location.href).href;

/** What the precache holds, as counts a page can show. `tools` counts the
 *  Tools/NNN-*.html pages themselves; a tool whose page is cached but whose
 *  support files are still arriving reads as cached for a few seconds, which
 *  is the honest granularity for a one-line readout. */
async function precacheStatus() {
  const cache = await caches.open(PRECACHE);
  const have = new Set((await cache.keys()).map((r) => r.url));
  const files = { cached: 0, total: PRECACHE_URLS.length };
  const tools = { cached: 0, total: 0 };
  for (const url of PRECACHE_URLS) {
    const hit = have.has(absolute(url));
    if (hit) files.cached++;
    if (TOOL_PAGE.test(url)) { tools.total++; if (hit) tools.cached++; }
  }
  // The open-once tools count toward the total and toward `cached` only once
  // the page and everything on its list are in the runtime cache: opened, and
  // finished warming. `openOnce` is how many of the total are in that group.
  const runtime = new Set(
    (await caches.has(RUNTIME)) ? (await (await caches.open(RUNTIME)).keys()).map((r) => r.url) : []
  );
  const precached = new Set(PRECACHE_URLS);
  const openOnce = { cached: 0, total: 0 };
  for (const page of Object.keys(OPEN_ONCE)) {
    if (!TOOL_PAGE.test(page) || precached.has(page)) continue;   // a precached page is counted above
    openOnce.total++;
    tools.total++;
    if (runtime.has(absolute(page)) && OPEN_ONCE[page].every((u) => runtime.has(absolute(u)))) { openOnce.cached++; tools.cached++; }
  }
  return {
    type: 'PRECACHE_PROGRESS',
    version: CACHE_VERSION,
    files,
    tools,
    openOnce,
    inProgress: !!restInFlight,
    done: files.cached >= files.total,
  };
}

function broadcast(message) {
  return self.clients.matchAll({ includeUncontrolled: true }).then((clients) => {
    for (const client of clients) client.postMessage(message);
  });
}

// One pass at a time. Every open page posts PRECACHE_REST a few seconds after
// it loads, so with three tabs open the second and third requests join the
// pass already running instead of starting their own. The worker can be shut
// down between messages; the next request simply resumes with whatever is
// still missing, because the pass starts from what the cache already holds.
let restInFlight = null;

function precacheRest() {
  if (restInFlight) return restInFlight;
  restInFlight = (async () => {
    const cache = await caches.open(PRECACHE);
    const have = new Set((await cache.keys()).map((r) => r.url));
    const todo = PRECACHE_URLS.filter((url) => !have.has(absolute(url)));
    if (!todo.length) return;
    let fetched = 0;
    // A few at a time: enough to finish in a minute or so on a school
    // connection, not so many that the page the teacher is actually using
    // has to compete for the socket pool.
    const lanes = Array.from({ length: 4 }, async () => {
      while (todo.length) {
        const url = todo.shift();
        try {
          await cache.add(new Request(url, { cache: 'reload' }));
        } catch (err) {
          console.warn('[sw] deferred precache miss, skipping:', url, err && err.message);
        }
        fetched++;
        if (fetched % 12 === 0) await broadcast(await precacheStatus());
      }
    });
    await Promise.all(lanes);
  })().catch((err) => {
    console.warn('[sw] deferred precache pass stopped:', err && err.message);
  }).then(async () => {
    restInFlight = null;
    await broadcast(await precacheStatus());
  });
  return restInFlight;
}

/* ── open once ────────────────────────────────────────────────────────── */

// A page in OPEN_ONCE was just opened. Fetch whatever its list names that the
// runtime cache does not hold yet (the page itself is already on its way into
// it through the fetch handler). Failures are skipped: the next open tries the
// missing ones again, because the pass starts from what the cache holds.
const warming = new Map();
function warmOpenOnce(key) {
  if (warming.has(key)) return warming.get(key);
  const job = (async () => {
    const cache = await caches.open(RUNTIME);
    const todo = [];
    for (const url of OPEN_ONCE[key]) {
      if (url === key) continue;
      if (!(await caches.match(absolute(url)))) todo.push(url);
    }
    const lanes = Array.from({ length: 3 }, async () => {
      while (todo.length) {
        const url = todo.shift();
        try {
          const response = await fetch(new Request(url, { cache: 'reload' }));
          if (response && response.ok) await cache.put(absolute(url), response);
        } catch (err) {
          console.warn('[sw] open-once miss, skipping:', url, err && err.message);
        }
      }
    });
    await Promise.all(lanes);
  })().catch((err) => {
    console.warn('[sw] open-once pass stopped:', err && err.message);
  }).then(async () => {
    warming.delete(key);
    await broadcast(await precacheStatus());
  });
  warming.set(key, job);
  return job;
}

/** The OPEN_ONCE key a navigation is for, or null. */
function openOnceKey(url) {
  const scope = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scope)) return null;
  const key = decodeURIComponent(url.pathname.slice(scope.length));
  return Object.prototype.hasOwnProperty.call(OPEN_ONCE, key) ? key : null;
}

/* ── messages from sw-register.js ─────────────────────────────────────── */

self.addEventListener('message', (event) => {
  const type = event.data && event.data.type;
  // The other half of the update contract. sw-register.js posts this when the
  // teacher accepts the update; nothing else sends it.
  if (type === 'SKIP_WAITING') { self.skipWaiting(); return; }
  if (type === 'PRECACHE_REST') { event.waitUntil(precacheRest()); return; }
  if (type === 'PRECACHE_STATUS') {
    event.waitUntil(precacheStatus().then((status) => {
      if (event.source) event.source.postMessage(status);
    }));
  }
  // 009's year rollover asks which other pages of this site are open before
  // it archives and again before it clears: an open tool holds last year in
  // memory and saves it back. Every window but the asker, controlled or not,
  // answered on the port the page sent (a reply it can match to its question).
  if (type === 'CLIENTS') {
    const port = event.ports && event.ports[0];
    const asker = event.source && event.source.id;
    event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const reply = { type: 'CLIENTS', clients: clients.filter((c) => c.id !== asker).map((c) => ({ url: c.url })) };
      if (port) port.postMessage(reply);
      else if (event.source) event.source.postMessage(reply);
    }));
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names
          .filter((name) => name.startsWith('aplp-') && !CURRENT_CACHES.includes(name))
          .map((name) => caches.delete(name))
      )
    ).then(() => self.clients.claim())
  );
});

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  while (keys.length > maxEntries) {
    await cache.delete(keys.shift());
  }
}

async function cacheFirst(request, cacheName, { trim } = {}) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok) {
    await cache.put(request, response.clone());
    if (trim) await trimCache(cacheName, trim);
  }
  return response;
}

/** The share_target POST (see SHARE above): stash the shared text, redirect
 *  to the page as a plain GET. Anything unreadable falls through to the page
 *  with ?shared=roster and nothing in the slot, which it treats as "no share". */
async function receiveShare(request) {
  try {
    const form = await request.formData();
    const file = form.get('roster');
    let text = '';
    let name = '';
    if (file && typeof file.text === 'function') {
      text = await file.text();
      name = file.name || '';
    }
    if (!text) text = String(form.get('text') || '');
    if (!name) name = String(form.get('title') || 'shared roster');
    if (text) {
      const cache = await caches.open(SHARE_CACHE);
      await cache.put(
        new Request(new URL(SHARE_KEY, self.registration.scope).href),
        new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Share-Name': encodeURIComponent(name), 'X-Share-At': String(Date.now()) } })
      );
    }
  } catch (err) {
    console.warn('[sw] could not read shared file:', err && err.message);
  }
  const target = new URL(request.url);
  target.search = '?shared=roster';
  return Response.redirect(target.href, 303);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method === 'POST' && url.origin === self.location.origin && SHARE_TARGET_PAGE.test(url.pathname)) {
    event.respondWith(receiveShare(request));
    return;
  }
  if (request.method !== 'GET') return;

  // The parent conference sign-up is a live booking page, not a tool: it must never
  // come from a cache, or a staff browser would show a stale schedule (v296).
  if (url.pathname.indexOf('/conference-signup/') !== -1) return;

  // Wikimedia map lookups/images: capped runtime cache, never precached.
  if (WIKI_HOSTS.includes(url.hostname)) {
    event.respondWith(
      cacheFirst(request, WIKI_CACHE, { trim: WIKI_CACHE_MAX_ENTRIES }).catch(() => fetch(request))
    );
    return;
  }

  // Allowlisted CDN libs (jsPDF/JSZip for the few tools without a vendored copy).
  if (CDN_ALLOWLIST.includes(url.hostname)) {
    event.respondWith(cacheFirst(request, RUNTIME).catch(() => fetch(request)));
    return;
  }

  // Everything else this SW should touch is same-origin.
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    const key = openOnceKey(url);
    if (key && navigator.onLine !== false) event.waitUntil(warmOpenOnce(key));
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response && response.ok && (response.type === 'basic' || response.type === 'default')) {
            const copy = response.clone();
            caches.open(RUNTIME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => {
          // Offline and not cached — for a navigation, fall back to the
          // precached index so the toolkit shell still loads.
          if (request.mode === 'navigate') return caches.match('index.html');
          return Promise.reject(new Error('offline and not cached'));
        });
    })
  );
});
