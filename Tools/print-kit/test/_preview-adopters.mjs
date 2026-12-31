// _preview-adopters.mjs — the kit's print preview on the pages that
// adopted it after 074 (Path 7 P5): 076, 077, 051, 042 and 064, each a page
// with one print button; 043, the first with several (four sheets, four
// Print buttons, a Preview button in front of each); and 070, 023, 040, 018,
// 017 and 016, the last six. 018, 017 and 016 keep several areas inside one
// #printArea: the Preview button shows the asked-for area, and closing the
// preview puts the at-rest one back (PrintKit.preview's onClose).
//
//   node Tools/print-kit/test/smoke-preview-adopters-1.mjs [--only 051]   (the parts; see below)
//
// 074's own suite (Tools/science-safety-label-maker/test/smoke-preview.mjs)
// pins the dialog itself: its keys, its names, its focus, what it leaves
// behind. This one pins what an adopter can get wrong, light and dark, for
// every state that tool's smoke-print.mjs prints (076 to 043) or a part of
// them chosen to cover each button, grid and paper (070 to 016):
//   - "Preview pages" is a real button before the print button, opens the
//     dialog and never calls print()
//   - the preview's page count is Chromium's PDF page count for the same state
//   - every card, slip or certificate of the sheet is in the preview, none on
//     a page past the count, and a canvas (051's QR codes, 042's) shows the
//     pixels of the live one
//   - the paper is the one PrintKit.setPage() wrote for that tool
//   - closing it leaves #printArea, the style sheets and <html> as they were,
//     and on a page with several areas the area Ctrl+P prints is showing again
//   - its Print button closes it and prints once, through the tool's own
//     print, and the PDF of that print has the preview's page count
//   - a Preview button is off exactly when its Print button is
//   - with nothing to print the button says what Print says and opens nothing
//   - axe finds nothing serious with the preview open
//
// 046 (AI-41) is the first adopter whose sheet is a picture: its time-slices sheet is a canvas, put into
// #printArea as one <img> that fills a page 046 sizes itself. It keeps its own @media print block
// (`printBlock`), and closing the preview empties #printArea again (`clears`), so its sheet is held to
// "as on a fresh page" through `rest` instead of to "as it was while open".
//
// A new adopter gets an entry in TOOLS; one with several print buttons lists
// them in `buttons` and gives `pages` as a list in the same order. print() is
// stubbed. The PDF is Chromium's; nothing was printed on paper.
//
// This file is the shared half (AI-480). The 90 adopters of the kit's preview were one suite that took about
// 36 minutes on CI (a shard's limit is 60) and grew with every tool, so the table and the runner live here and
// the adopters are dealt out to the parts, smoke-preview-adopters-1.mjs and on, by PARTS below, balanced by the
// time each tool measured (seconds on CI, in PART_SECONDS; none over about 12 minutes). Each part is a suite of
// its own and names the pages it opens in its header, because the selector reads the suite's text, not this
// table. This file starts with `_`, so check-tests does not count it as a suite.
//
//   node Tools/print-kit/test/smoke-preview-adopters-1.mjs [--only 051]
//   npm run test:preview-adopters [-- --only 051]     every part, one after the other (--only runs the part that holds it)
//
// `--only NNN` runs that adopter wherever it sits and fails for a number nobody holds. A suite that ran no
// check fails. preview-adopters-parts.test.mjs fails when an adopter page is in no part or in two, when a part
// does not name exactly its pages, or when a part, package.json or suites.json is missing one.
//
// Adding an adopter: give it an entry in TOOLS, put its number in the lightest part of PARTS (and its page in
// that part's header; the parts test names the line to add).


/* global addNames -- 005's inline-script function, called inside page.evaluate() */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { WATER } from '../../puzzle-maker/test/_water-list.mjs';

/** The first port; part N listens on PORT0 + N - 1. */
export const PORT0 = 11280;
let BASE = '';

let passed = 0, failed = 0;
const fails = [];
const NAMES = [];
// PREVIEW_ADOPTERS_NAMES=<file> writes every check's name (not its got/want) there at exit: the before/after proof of the split.
if (process.env.PREVIEW_ADOPTERS_NAMES) process.on('exit', () => fs.writeFileSync(process.env.PREVIEW_ADOPTERS_NAMES, NAMES.join('\n') + '\n'));
const ok = (cond, label) => {
  NAMES.push(label.replace(/ \(got .*$/s, ''));
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

// ---- fixtures: made-up names and text only, the states each tool's
// smoke-print.mjs prints, with the page counts pinned there ---------------------

// 076
const LONG_PROMPT = 'Describe in detail everything that happened during the class period including transitions, behaviour, ' +
  'questions students asked, and what you would change next time if you were to teach this lesson again tomorrow morning';
const prompts = (n, text) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, text: text || `Prompt number ${i + 1}?` }));
const slip = (copyCount, n, extra = {}) => ({ copyCount, classPeriod: '', urgencyBox: true, prompts: prompts(n), ...extra });

// 077
const students = n => Array.from({ length: n }, (_, i) => `Student Number${String(i + 1).padStart(2, '0')}`);
const TYPES = ['Extended time', 'Separate setting', 'Read-aloud', 'Breaks as needed', 'Use of calculator', 'Preferential seating']
  .map((name, i) => ({ id: 'x' + i, name }));
function cardSet(n, { notes = {}, all = false, none = false } = {}) {
  const roster = students(n), assignments = {};
  if (!none) roster.forEach((name, i) => TYPES.forEach((t, k) => { if (all || (i + k) % 2 === 0) assignments[name + '|' + t.id] = true; }));
  return { roster, types: TYPES, assignments, notes };
}
const LONG_NOTE = Array(40).fill('Seat near the door; reader for all directions.').join(' ');

// 051
const LONG_WORD = { target: 'el sacapuntas eléctrico de la mesa del profesor', english: 'the electric pencil sharpener on the teacher’s desk (ask before using it)' };
function wordsOf(n, long) {
  const w = [];
  for (let i = 0; i < n; i++) w.push({ target: 'la palabra ' + (i + 1), english: 'word ' + (i + 1) });
  if (long) w.splice(1, 0, LONG_WORD);
  return w;
}

// 042
const roster = n => Array.from({ length: n }, (_, i) => 'Student ' + String.fromCharCode(65 + (i % 26)) + (i >= 26 ? '2' : '') + ' Sample');
const cert = extra => ({
  name: 'Honor Roll', theme: 'elegant', border: 'double-line', logo: '', mode: 'single', studentName: 'Avery Quill',
  batchNames: '', awardTitle: 'Certificate of Achievement', awardTitleCustom: '', reason: 'For outstanding effort',
  certDate: '2026-09-28', signature: 'Ms. Invented', signatureImage: '', qrUrl: '', orientation: 'landscape', perPage: 1,
  showGuides: false, stockInset: 0, ...extra,
});
const batch = (n, extra) => cert({ mode: 'batch', studentName: '', batchNames: roster(n).join('\n'), ...extra });
const LONG_REASON = new Array(30).join('For a very long reason indeed. ');

// 064
const LONG_CARD = {
  id: 'cx', name: 'Wilhelmina Featherstonehaugh-Abernathy of Quillhaven', image: null,
  stats: Array.from({ length: 9 }, (_, i) => ({ label: 'Stat ' + (i + 1), value: 'A made-up value that runs on for a while ' + i })),
  facts: Array.from({ length: 6 }, (_, i) => 'A made-up fact number ' + i + ' that is long enough to wrap over more than one line of the card back.'),
  theme: null, meta: { rarity: 'epic', setName: 'Invented Set', cardNo: 1, setSize: 9, stars: 4 },
};
const deck = (n, size, theme = 'classic', long = false) => ({
  v: 2, settings: { size, theme },
  cards: Array.from({ length: n }, (_, i) => (long && i === 0) ? LONG_CARD : ({
    id: 'c' + i, name: 'Figure ' + (i + 1), image: null,
    stats: [{ label: 'Born', value: String(1700 + i) }, { label: 'From', value: 'Port Azul' }],
    facts: ['Made-up fact ' + (i + 1) + '.'], theme: null,
    meta: { rarity: ['common', 'rare', 'epic', 'legendary'][i % 4], setName: 'Invented Set', cardNo: i + 1, setSize: n, stars: i % 6 },
  })),
});

// 043
const THREE = ['Aiden Sample', 'Bella Sample', 'Carlos Sample'];
const trip = over => Object.assign({
  name: 'Museum Trip', mode: 'batch', studentName: '', batchNames: THREE.join('\n'), blankCount: 5,
  collected: { 'Aiden Sample': { returned: true, payment: 'paid' } },
  chaperones: [{ name: 'Mr. Invented', phone: '555-0100' }], chaperoneAssignments: { 'Aiden Sample': 'Mr. Invented' },
  schoolTeacher: 'East Middle', destination: 'City Museum', tripStartDate: '2026-10-20', tripEndDate: '',
  departureTime: '08:30', returnTime: '14:15', purpose: 'Tour the local history wing.', cost: '$12', whatToBring: 'Lunch.',
  chaperoneName: '', chaperonePhone: '', emergencyInstructions: '', dueDate: '2026-10-15',
  secondLang: '', langLayout: 'facing', translations: { purpose: '', whatToBring: '', emergencyInstructions: '' },
}, over);
const LONG_TRIP = new Array(40).join('A made-up sentence about the trip that goes on. ');

// 070
const cats070 = (nc, ni) => Array.from({ length: nc }, (_, c) => ({
  id: 'c' + c, name: 'Category ' + (c + 1),
  items: Array.from({ length: ni }, (_, i) => ({ id: `i${c}_${i}`, text: `Checklist item ${i + 1} of category ${c + 1}` })),
}));
const checklist = (copyCount, ratingStyle, categories, assignmentName = 'Essay') => ({ assignmentName, copyCount, ratingStyle, categories });
// 070's "two stars and a wish" sheet (E10, AI-157, v685): the same checklist, another sheet style.
const starsWish = (...a) => ({ ...checklist(...a), sheetStyle: 'stars-wish' });
const klass = n => Array.from({ length: n }, (_, i) => `Student ${String(i + 1).padStart(2, '0')} Testname`);

// 023
const SHORT = 'Name one thing you learned today.';
const ESSAY = new Array(41).join('Explain how the river shaped the valley, with evidence from the lab. ');
const ticket = over => Object.assign({
  category: 'mine', perPage: 2, showName: true, showDate: true, includeMine: true, thinkTime: 0, slipMode: 'same',
  qrEnabled: false, qrUrl: '', batchMode: false, answerStyle: 'lines', answerSpace: 'auto', mode: 'shuffle',
}, over);
const triage = n => ({ groupSize: 3, students: roster(n).map((name, i) => ({ id: 't' + i, name, status: ['reteach', 'almost', 'got', ''][i % 4] })) });

// 040
const LONGDEF = 'the process by which green plants and some other organisms use sunlight to synthesize foods from carbon dioxide and water, generally involving the green pigment and generating oxygen as a byproduct';
function vocab(n, long) {
  const w = [];
  for (let i = 1; i <= n; i++) w.push(`term ${i} [turm ${i}] (noun): the made-up meaning of word number ${i} | An example sentence for word ${i}.`);
  if (long) w.splice(1, 0, `Extraordinarilylongmadeupword: ${LONGDEF} | ${LONGDEF}`);
  return w.join('\n');
}
const PUZZLE = 'Photosynthesis Mitosis Osmosis Ecosystem Enzyme Chlorophyll Nucleus Habitat Organism Membrane Protein Molecule Predator Climate Erosion Glacier Mineral Fossil Magma Sediment Orbit Gravity Comet Planet'
  .split(' ').map((t, i) => `${t}: the made-up meaning number ${i + 1} of this word`).join('\n');
const vlist = over => ({
  name: 'Made-up list', mode: 'flashcards', flashCols: 2, flashRows: 4, cardSizePreset: 'grid', flashLayout: 'duplex',
  wallPerPage: 2, wallShowDef: true, sortOrder: 'none', shuffle: false, showGuides: true, bingoCount: 4, bingoField: 'term', ...over,
});

// 018
const QTYPES = ['text', 'numeric', 'choice', 'photo'];
const LONG_STATION = {
  label: 'The long corridor behind the gymnasium storage room',
  content: 'Walk to the far end of the corridor, count every blue locker on the left side, then subtract the number of doors you passed on the way there and back again.',
  note: 'a long note for the key', qType: 'choice', choices: ['Fourteen lockers', 'Twenty-two lockers', 'Nine', 'None of these', 'Ask', 'Skip'],
  correctChoice: 2, numericAnswer: '', tolerance: '0', hint: 'count twice', hintPenalty: '1', codeWord: 'CORRIDOR',
};
function hunt(pp, n, t, long) {
  const stations = [];
  for (let i = 0; i < n; i++) {
    const qType = QTYPES[i % 4];
    stations.push({
      label: 'Stop ' + (i + 1), content: 'Clue number ' + (i + 1) + ' for the hunt', note: i % 3 ? '' : 'note ' + (i + 1), qType,
      choices: qType === 'choice' ? ['Red', 'Green', 'Blue'] : [], correctChoice: 1, numericAnswer: qType === 'numeric' ? '12' : '', tolerance: '0',
      hint: i % 5 ? '' : 'look up', hintPenalty: '2', codeWord: 'WORD' + (i + 1),
    });
  }
  if (long) stations.splice(1, 0, LONG_STATION);
  const teams = Array.from({ length: t }, (_, i) => ({ name: 'Crew ' + (i + 1), code: 'T' + String(i + 1).padStart(3, 'X'), marks: {}, attempts: {}, hintsUsed: {}, penaltyMs: 0 }));
  return { name: 'Test hunt', stations, cardsPerPage: String(pp), ecLevel: 'Q', showNumber: true, run: { teams, stagger: true } };
}


// 073: a tracker with judging set up for n made-up projects, scored unevenly so ranks tie and some are blank
const SFPT_CRIT = ['question', 'method', 'data', 'conclusion', 'board', 'presentation'];
const sfptTracker = n => ({
  id: 't1', name: 'Invented fair', roster: [], milestones: [{ id: 'm1', name: 'Board', due: '2027-02-12' }], done: {}, notes: {},
  judging: {
    criteria: SFPT_CRIT.map(id => ({ id, name: 'Criterion ' + id, max: 4, levels: [1, 2, 3, 4].map(k => `A made-up descriptor for level ${k} of ${id} that runs on over a line or two of the judge sheet.`) })),
    projects: Array.from({ length: n }, (_, i) => ({ name: 'Project ' + String(i + 1).padStart(2, '0') + ' Testname',
      scores: i % 5 === 4 ? {} : Object.fromEntries(SFPT_CRIT.map((id, k) => [id, (i + k) % 5 === 0 ? 4 : 2 + ((i * k) % 3)])) })),
  },
});
// 019's teacher monitor: a saved room and the record the monitor kept of its play
const T0_MON = Date.UTC(2026, 9, 28, 14, 0, 0);
function monitorRoom(n, t) {
  const stations = Array.from({ length: n }, (_, i) => ({
    id: 'st' + String(i).padStart(2, '0') + 'x',
    clue: 'Clue ' + (i + 1), answers: ['answer' + (i + 1)], hint: '', hintCost: 0, next: null,
  }));
  const teams = Array.from({ length: t }, (_, ti) => ({
    name: 'Crew ' + (ti + 1), code: '', attempts: {}, hintsUsed: {}, penaltyMs: 0,
    marks: Object.fromEntries(stations.map((st, i) => [st.id, { at: T0_MON + (i + 1) * 60000 + ti * 7000 }])),
  }));
  return { room: { name: 'Test room', roomId: 'r1', storyIntro: '', stations }, record: { v: 1, at: T0_MON + 3600000, raceStartAt: T0_MON, teams } };
}

// 017
const LONG_TEXT = 'Stand an arm’s length back, read the whole poster from the title down, and then write on your slip one claim the authors make, the evidence they give for it, and one question you would ask them if they were standing here.';
function walk(s) {
  const entries = [];
  for (let i = 0; i < s.n; i++) entries.push({
    name: 'Poster ' + (i + 1),
    value: i % 2 ? 'Look closely at exhibit ' + (i + 1) + ' and count the labels' : 'https://example.com/walk/poster-' + (i + 1),
    feedbackNotes: i % 3 === 0 ? 'Clear title.\nGraph needs units.\nNice colours ' + (i + 1) : '',
  });
  if (s.long) entries.splice(1, 0, { name: 'The very long name of a group project about river deltas', value: LONG_TEXT, feedbackNotes: Array.from({ length: 70 }, (_, k) => 'Comment number ' + (k + 1) + ' about the delta poster and its map').join('\n') });
  return {
    name: 'Test walk', cardsPerPage: String(s.pp), ecLevel: 'Q', showNumber: true, reactionsEnabled: s.n === 5, entries,
    feedbackEnabled: true, feedbackStyle: s.style, feedbackPrompt: s.long ? 'Name one thing this poster taught you and one thing you would change about it' : '',
    feedbackCopies: s.copies, feedbackPerPage: String(s.spp),
    timer: { minutes: 3, seconds: 0, rotations: Math.min(entries.length, 6) },
    walkGroups: Array.from({ length: s.t }, (_, i) => i === 2 ? 'A group with a long name, Table Seven by the window' : 'Walker ' + (i + 1)),
    routeCardsPerPage: String(s.rpp),
  };
}

// 016
const codeLines = n => Array.from({ length: n }, (_, i) => (i === 1 ? 'A much longer label for station two by the window' : 'Station ' + (i + 1)) + ', https://example.com/s/' + (i + 1)).join('\n');
const inventoryOf = n => Object.fromEntries(Array.from({ length: n }, (_, i) => ['asset-' + (i + 1), {
  label: 'Microscope ' + (i + 1), status: i % 3 ? 'in' : 'out', assignedTo: i % 3 ? '' : 'Table ' + (i + 1),
  checkedOutAt: i % 3 ? null : 1790000000000, checkedInAt: i % 3 ? 1790000000000 : null, history: [],
}]));

const LETTER = ['816px', '1056px'];
const DRR_LONG = 'Resolved: that the governments of every nation, large and small, ought to guarantee that all of their citizens may study in schools that start no earlier than nine in the morning, whatever the cost, because well-rested teenagers learn better and live healthier lives.';
// 084: a made-up seminar of n students, every other one in the outer circle
const SEMINAR_084 = (n, fishbowl) => {
  const pool = ['Aiden Smith', 'Priya Natarajan', 'Bella Cruz', 'Guadalupe Villanueva', 'Marcus Lee', 'Konstantinos Papadimitrakopoulos'];
  const roster = Array.from({ length: n }, (_, i) => ({ id: 's' + i, name: pool[i % pool.length] + (i >= pool.length ? ' ' + (i + 1) : '') }));
  return { name: 'Rivers', question: 'Who should decide how a river that crosses three states is shared in a drought year?', sourceTitle: 'Class reader', date: 'Friday, period 3',
    roster, order: roster.map(r => r.id), fishbowl, groups: Object.fromEntries(roster.map((r, i) => [r.id, i % 2 ? 'outer' : 'inner'])),
    tallies: Object.fromEntries(roster.map((r, i) => [r.id, { c: i % 5, b: i % 3, e: i % 2 }])) };
};
// 049 (E13 session 2): made-up books over `courses` genres, as one saved menu
const btmgMenu = (courses, each) => ({ books: Array.from({ length: courses * each }, (_, i) => ({
  id: 'b' + i, title: 'Made-up Book ' + (i + 1), author: 'Invented Author', genre: 'Course ' + (1 + (i % courses)), blurb: '', cover: null,
})) });
/* 112: a sonnet of invented filler lines and a long answer on every TPCASTT step, so the filled sheet runs on. */
const PT_LONG = 'This answer runs on for a while on purpose, so the box it sits in has to grow taller than the room the blank sheet gives it, and the sheet has to carry on over the page. '.repeat(3);
const PT_SONNET = { form: 'sonnet', title: 'A Long Invented Sonnet', overrides: {},
  lines: Array.from({ length: 14 }, (_, i) => 'This is an invented line number ' + (i + 1) + ' of ten beats'),
  analysis: Object.fromEntries(['title', 'paraphrase', 'connotation', 'attitude', 'shift', 'titleAgain', 'theme'].map(k => [k, PT_LONG])) };

const PT_MARKED = { form: 'free', title: 'A Marked Poem', overrides: {}, analysis: {}, lines: ['Tell me not in mournful numbers', 'Life is but an empty dream'],
  stresses: [[['tell', '/'], ['me', 'x'], ['not', '/'], ['in', 'x'], ['mournful', '/x'], ['numbers', '/x']], [['life', '/'], ['is', 'x'], ['but', '/'], ['an', 'x'], ['empty', '/x'], ['dream', '/']]] };

// 093: the built-in example, read from its own file, and a matrix of six made-up sources with long names
const SCM = (() => { const c = {}; c.window = c; vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(SITE, 'Tools/source-corroboration-matrix/scm-example.js'), 'utf8'), c); return c.ScmExample; })();
const scmExample = over => ({ ...SCM.doc(), ...over });
const SCM_SIX = {
  name: 'Six sources', level: 'academic', prefill: 'sources', title: 'A made-up question about six made-up sources that runs on for a while',
  intro: 'Made-up background. '.repeat(12).trim(),
  rows: Array.from({ length: 6 }, (_, i) => ({ title: `A made-up source number ${i + 1} with a long title that wraps over more than one line`, creator: 'An invented writer of Port Azul', date: String(1800 + i), type: 'letter', note: '' })),
};
// 097: a class of n invented students and `jobs` jobs (the first five of two slots once there are more than
// six), with or without the week drawn; the week is filled in order, not by the engine
const cjcClass = (n, jobs, drawn) => {
  const students = Array.from({ length: n }, (_, i) => ({ id: 's' + i, name: `Invented Student ${i + 1}${n > 6 ? ' Longername' : ''}`, rid: null }));
  const js = Array.from({ length: jobs }, (_, i) => ({ id: 'j' + i, title: jobs > 6 ? `Made-up job ${i + 1} with a longer title` : `Job ${i + 1}`, slots: jobs > 6 && i < 5 ? 2 : 1, note: i % 3 ? '' : 'A made-up note that runs on for a while to wrap.' }));
  const assign = {}; let k = 0;
  js.forEach(j => { assign[j.id] = []; for (let x = 0; x < j.slots && k < n; x++) assign[j.id].push(students[k++].id); });
  const weeks = drawn ? [{ monday: '2026-12-07', assign, idle: students.slice(k).map(s => s.id), absent: [] }] : [];
  return { rosterName: '', students, jobs: js, weeks };
};
// 105: the invented sample, read from its own file, and six made-up characters with long entries
const CHZ = (() => { const c = {}; c.window = c; vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(SITE, 'Tools/characterization-organizer/chz-model.js'), 'utf8'), c); return c.ChzModel; })();
const CHZ_SIX = {
  name: 'Six', title: 'A made-up novel',
  characters: Array.from({ length: 6 }, (_, i) => ({
    name: 'Made-up person ' + (i + 1),
    steal: { speech: 'Says made-up things. '.repeat(6).trim(), thoughts: 'Thinks made-up thoughts. '.repeat(6).trim(), effect: 'Others react. '.repeat(8).trim(), actions: 'Does made-up things. '.repeat(6).trim(), looks: 'Looks made up. '.repeat(6).trim() },
    traits: ['loyal', 'stubborn', 'curious'], start: 'Made-up start. '.repeat(4).trim(), end: 'Made-up end. '.repeat(4).trim(),
    changes: Array.from({ length: 12 }, (_, j) => ({ label: 'Ch. ' + (j + 1), note: 'A made-up change that runs on for a while ' + j, evidence: '"A made-up quote that runs on for a while," said someone.', page: String(10 + j) })),
  })),
};
// 107: the day on screen is today (the page opens on today), so the stored day is keyed by today's local date
// The key is worked out from the instant a page is set up (`open()` passes that instant to `store()` and pins the page's
// clock to it), never once at suite start: a run that crosses local midnight must not seed one day and open another (AI-337).
const dayKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const mondayKey = d => { const m = new Date(d); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return dayKey(m); };
const PK_NAMES = (n, stem) => Array.from({ length: n }, (_, i) => stem + String(i + 1).padStart(3, '0'));
const PK_TACG = n => { const roster = PK_NAMES(n, 'Pupil '); const types = [{ id: 't1', name: 'Extended time' }, { id: 't2', name: 'Read aloud' }]; return { roster, types, assignments: Object.fromEntries(roster.flatMap(r => types.map(t => [r + '|' + t.id, true]))), rooms: [{ id: 'r1', name: 'Room 12', capacity: 60, proctor: 'Mr. Proctor' }], roomOf: Object.fromEntries(roster.map(r => [r, 'r1'])) }; };
// PREVIEW_ADOPTERS_NOW (an ISO time, local when it has no zone) stands in for "now" in `open()`: how a run is made to start
// at Sunday 23:59:50 whatever the clock says.
const nowForPage = () => process.env.PREVIEW_ADOPTERS_NOW ? new Date(process.env.PREVIEW_ADOPTERS_NOW) : new Date();
const DA_LONG = n => 'A made-up line of agenda text that runs on. '.repeat(10).slice(0, n).trim();
const DA_DAY = { doNow: 'List two things you remember about the map.', objective: 'I can explain two causes of the fall of Rome.', homework: 'Read pages 40 to 44.', materials: 'Chapter 4 handout',
  agenda: [{ t: 'Do Now', min: 5, done: true }, { t: 'Notes on causes', min: 20 }, { t: 'Partner talk' }, { t: 'Exit ticket', min: 5 }] };
const DA_FULL = { doNow: DA_LONG(300), objective: DA_LONG(200), standard: 'SS.7.2', materials: DA_LONG(300), homework: DA_LONG(300),
  agenda: Array.from({ length: 8 }, (_, i) => ({ t: DA_LONG(140), min: 5 + i })) };
// 111: the made-up sample, read from its own file, and a paragraph with three long pieces of evidence
const CER = (() => { const c = {}; c.window = c; vm.createContext(c); for (const f of ['cer-stems.js', 'cer-model.js']) vm.runInContext(fs.readFileSync(path.join(SITE, 'Tools/cer-paragraph-builder', f), 'utf8'), c); return c.CerParagraph; })();
const CER_LONG = (() => {
  const d = CER.sample(); d.name = 'Long';
  d.evidence = [1, 2, 3].map(i => ({ text: 'A made-up finding that runs on for a while, number ' + i + ', ' + 'with more made-up words after it. '.repeat(5).trim(), source: 'a made-up source ' + i }));
  d.reasoning = 'Made-up reasoning that explains how the evidence supports the claim. '.repeat(5).trim();
  return d;
})();
// 161: a made-up set of n questions, teacher page left off so both sheets are measured alone
const TDQ_DOC = n => ({ name: 'Set', title: 'Hatchet', kind: 'literature', band: '6-8', names: '', skills: ['main-idea'], depths: ['find', 'infer', 'judge'], count: 9, showLabels: true, teacher: false,
  lines: { find: 3, infer: 4, judge: 6 }, nextN: n + 1,
  questions: Array.from({ length: n }, (_, i) => ({ n: i + 1, text: 'What does the text of \u201CHatchet\u201D say about question ' + (i + 1) + '? Find the words.', skill: 'main-idea', depth: ['find', 'infer', 'judge'][i % 3], src: '', auto: '', ci: -1 })) });
// 157: the made-up sample, read from its own files, and a plan with five bodies of three long pieces of evidence
const EP = (() => { const c = {}; c.window = c; vm.createContext(c); for (const f of ['ep-stems.js', 'ep-model.js']) vm.runInContext(fs.readFileSync(path.join(SITE, 'Tools/essay-planner', f), 'utf8'), c); return c.EpModel; })();
const EP_LONG = (() => {
  const d = EP.sample(); d.name = 'Long';
  const w = 'A made-up sentence that runs on for a while with more made-up words after it. '.repeat(3).trim();
  d.bodies = Array.from({ length: 5 }, (_, i) => ({ transition: 'In addition,', frame: 'writes', claim: 'Claim ' + (i + 1) + '. ' + w, explanation: w,
    evidence: [1, 2, 3].map(j => ({ text: w, source: 'a made-up source ' + j })) }));
  return d;
})();
// 119: the page opens on this week, so the week is keyed by this week's local Monday, worked out per page (see `dayKey`)
const LW_FULL = { topic: 'Lesson: the three branches', objective: 'I can explain how one branch checks another, with an example.', doNow: 'Write one rule at school and who makes it.',
  activities: 'Notes on the branches\nCard sort in pairs\nExit ticket', homework: 'Read pages 112 to 115 and answer question 3.' };
const LW_LONG = n => 'A made-up line of plan text that runs on. '.repeat(20).slice(0, n).trim();
const LW_CAP = { topic: LW_LONG(200), objective: LW_LONG(200), doNow: LW_LONG(300), activities: LW_LONG(600), homework: LW_LONG(300), materials: LW_LONG(300), standard: LW_LONG(80) };
// every field at its cap does not fit one page even at 6pt: the rows run on (a row taller than a page splits
// between fields, never inside one)
const LW_CAP_PAGES = 8;
const LW_DOC = (n, cell) => mon => {
  const rows = Array.from({ length: n }, (_, i) => ({ id: 'r' + (i + 1), name: 'Period ' + (i + 1), course: '' }));
  const cells = {};
  rows.forEach(r => { cells[r.id] = {}; for (let d = 1; d <= 5; d++) cells[r.id][d] = cell; });
  return { rows, weeks: { [mon]: { cells } } };
};
// 124 (G26): a class of n students and `per` assignments; the first k students are Missing every one
const MW_DOC = (n, k, per) => {
  const students = Array.from({ length: n }, (_, i) => ({ id: 'k' + (i + 1), name: 'Student ' + (i + 1) + ' Invented' }));
  const assignments = Array.from({ length: per }, (_, j) => ({ id: 'a' + (j + 1), title: 'Made-up assignment number ' + (j + 1) + ' with a long title', due: '2026-12-0' + (1 + (j % 8)) }));
  const cells = {};
  assignments.forEach(a => { cells[a.id] = {}; students.slice(0, k).forEach(st => { cells[a.id][st.id] = 'M'; }); });
  return { v: 1, current: 'Period 3 Science', teacher: 'Ms. Reed', sections: { 'Period 3 Science': { rosterName: '', students, assignments, cells } } };
};
const ONE = [{ preview: 'previewBtn', print: 'printBtn', what: '' }];
// The sims whose sheet is SimKit.observationSheet, printed through SimKit.mountPrint (AI-297): the kit wires the preview,
// so the page's own source names mountPrint once and PrintKit.preview never; the pieces are the observation sheet's own.
const KIT_PIECE = '.sim-sheet-title, .sim-sheet-top, .sim-sheet-table tbody tr, .sim-sheet-prompt';
const KIT_WIRING = /SimKit\.mountPrint\(\$\('print'\), \$\('preview'\), buildSheet\)/;

// 108: an issue whose six sections (eight with `n` past 1) each hold `n` copies of a made-up paragraph
const WNB_PARA = 'We measured, recorded and compared results, then wrote a claim with evidence about what we saw. ';
const WNB = n => ({
  week: '2026-09-14', title: 'Room 12 News', className: '7th Grade Science', teacher: 'Ms. Rivera',
  sections: ['This week', 'Coming up', 'Reminders', 'Homework', 'Shout-outs', 'Contact', ...(n > 1 ? ['Extra one', 'Extra two'] : [])]
    .map((heading, i) => ({ id: 's' + (i + 1), heading, on: true, body: WNB_PARA.repeat(n).slice(0, 1200) })),
});


// `store(state)` is what goes into localStorage before the page loads;
// `after(page, s)` sets what the tool does not save; `piece` is one printed
// thing, counted in the live sheet and in the preview; `pages` is the count
// that tool's smoke-print.mjs pins for the state (left out where it does not).
const RATIO_122 = { v: 1, problem: 'The ratio of red to blue marbles is 3 : 5. There are 40 marbles. How many of each?', money: false, showTotal: true,
  tapes: [{ label: 'Marbles', segments: [{ units: 3, label: 'Red', shade: 1 }, { units: 5, label: 'Blue', shade: 2 }] }],
  total: { tape: 0, label: '40 marbles', where: 'above' }, known: { where: 'total', value: '40' } };
// 123 (AI-194): a class of N students with a week of marks, fed in as alc_v1 (Store envelope); the roster is
// the section's own, so nothing else needs seeding. The day is set to a Wednesday so the week never depends on today.
const ALC_123 = n => ({ v: 1, current: 'Period 1', sections: { 'Period 1': { rosterName: 'Period 1',
  students: Array.from({ length: n }, (_, i) => ({ id: 'a' + i, name: 'Student ' + String(i + 1).padStart(2, '0') + ' Surname' })),
  days: { '2026-12-01': { a: Object.fromEntries(Array.from({ length: n }, (_, i) => ['a' + i, i % 7 === 0 ? 'A' : i % 5 === 0 ? 'T' : 'P'])), l: {} },
          '2026-12-02': { a: Object.fromEntries(Array.from({ length: n }, (_, i) => ['a' + i, 'P'])), l: Object.fromEntries(Array.from({ length: n }, (_, i) => ['a' + i, ['hot', 'cold', 'bag'][i % 3]])) } } } } });
// 047 (AI-418): a worksheet of four steps; `bank` is the word bank / stems choice, `copies` the number to print
const ACW_047 = s => ({ name: 'Crit', activityName: 'Portrait Walk', copyCount: s.copies || 2, mode: s.mode || 'other', ...(s.bank ? { bank: s.bank } : {}),
  steps: [['describe', 'Describe', 'What do you see? List the colors, shapes, materials, and subject matter.'], ['analyze', 'Analyze', 'How is the artwork organized?'],
    ['interpret', 'Interpret', 'What do you think the artist is trying to say?'], ['judge', 'Judge', 'Do you think this artwork is successful? Why or why not?']]
    .map(([key, label, prompt]) => ({ key, label, prompt, subs: (s.subs === 0 ? [] : [{ id: key + '1', text: 'A follow-up question for ' + label + '?' }]) })) });
// 048 (AI-418): a portfolio of `n` made-up pieces; every third has a statement past 300 characters when `long`
const APL_048 = s => ({ currentId: 'p1', list: [{ id: 'p1', name: 'Show', title: 'Rm 214 — Spring 2026', labelsPerPage: '6', ecLevel: 'Q', layout: s.layout, placardQr: !!s.qr,
  entries: Array.from({ length: s.n }, (_, i) => ({ id: 'e' + i, title: 'Made-up piece ' + (i + 1), artist: 'Student ' + (i + 1) + ' Invented', medium: 'Charcoal on paper', size: '9 x 12 in', image: '',
    description: s.long && i % 3 === 0 ? 'Charcoal on newsprint, left side unfinished on purpose so the eye moves there first. '.repeat(6) : 'A made-up statement about piece ' + (i + 1) + '.' })) }] });
// 153: a conference evening of 12 fifteen-minute slots from 4:00 PM, the first `n` booked (made-up names)
// 155: a concert with n pieces (n <= 3 is four panels, one sheet printed on both sides; 14 pieces with long lines are eight panels), a
// band of made-up students, three rehearsals.
const PP_155 = n => ({
  title: 'Spring Concert', kind: 'concert', date: '2027-03-08', time: '19:00', venue: 'The gym', director: 'Ms. Reed', firstNames: false, cover: { subtitle: '', note: '' },
  items: Array.from({ length: n }, (_, i) => ({ id: 'i' + (i + 1), title: 'Piece number ' + (i + 1), by: 'Some Composer', arr: n > 3 ? 'An Arranger' : '', group: n > 3 ? 'Concert Band' : '', performers: [], soloists: [], setChange: 'Chairs out', needs: { chairs: 10, stands: 5, mics: 0 } })),
  sections: [{ name: 'Band', roster: '', members: ['Student Number01', 'Student Number02', 'Student Number03'] }],
  rehearsals: [{ date: '2027-03-02', time: '15:30', place: 'Band room', note: '' }, { date: '2027-03-06', time: '10:00', place: 'The gym', note: '' }], thanks: 'Thank you.',
});
const CSCH_153 = n => ({
  title: 'Spring conferences', date: '2027-03-02', start: '16:00', end: '19:00', minutes: 15, breakEvery: 0, breakMinutes: 0, room: '12', roster: '',
  slots: Array.from({ length: 12 }, (_, i) => {
    const m = 16 * 60 + i * 15, booked = i < n;
    return { time: String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), mins: 15, studentId: null, name: booked ? 'Student Number' + String(i + 1).padStart(2, '0') : '',
      guardian: booked ? 'Guardian Number' + (i + 1) : '', lang: 'en', status: booked ? 'booked' : 'open', note: '' };
  }),
});

// 154: a library of `copies` copies of one book on the shelf, plus `students` copies of another each out to its own student, overdue,
// the students spread over `classes` classes (made-up names). Labels = copies + students; slips = students; sheets = classes.
const CL_154 = s => {
  const book = (id, title, n, status) => ({ id, kind: 'book', title, author: '', genre: '', copies: Array.from({ length: n }, (_, i) => ({ n: i + 1, code: `CL-${id}-${i + 1}`, status, note: '' })) });
  const items = [], loans = [];
  if (s.copies) items.push(book('i1', 'Ream of copy paper', s.copies, 'in'));
  if (s.students) {
    items.push(book('i2', 'Class set novel', s.students, 'out'));
    for (let i = 0; i < s.students; i++) loans.push({ id: 'l' + (i + 1), itemId: 'i2', copy: i + 1, borrower: { rid: '', name: 'Student Number' + String(i + 1).padStart(2, '0'), roster: 'Class ' + (1 + (i % s.classes)) }, out: '2026-01-01', due: '2026-01-15', back: '' });
  }
  return { v: 1, data: { v: 1, seq: 100, items, loans, settings: { bookDays: 14, equipmentDays: 1 } } };
};

/** Which adopters each part runs: dealt by the seconds each took alone (PART_SECONDS, on CI, from a run on Huginn scaled to the old suite's 2,181 s), about 7.3 minutes a part. */
export const PARTS = {
  1: ['063', '023', '040', '016', '094', '132', '134', '101', '105', '112', '110', '111', '157', '116', '084', '148', '114', '140', '142'],
  2: ['049', '064', '092', '097', '118', '120', '121', '098', '100', '107', '108', '117', '090', '141', '146', '147', '150', '126', '143'],
  3: ['076', '051', '070', '018', '096', '133', '122', '129', '109', '137', '082', '138', '159', '160', '102', '139', '013', '163', '006'],
  4: ['077', '019', '017', '046', '130', '135', '136', '123', '099', '113', '124', '151', '144', '088', '047', '048', '153', '158', '161'],
  5: ['042', '043', '073', '093', '131', '125', '083', '119', '145', '149', '152', '156', '128', '005', '155', '154', '162', '164', '103'],
};

const PAGES_103 = [2, 2, 2, 3];
export const TOOLS = [
  {
    // 006 (AI-497, WG01 b): the Student snapshot card's sheet. One portrait Letter page for one child (attendance, missing work, family
    // contacts; never a flag), built into #snapPrintArea (a child of <body>, apart from the roster's #printArea) when Preview or Print is
    // pressed, with the type sized to fit the page. Closing empties it and takes the @page rule and the --pk-* variables off again
    // (`clears`, `clearsPage`), so what Ctrl+P prints at rest is the class list (`rest`). Preview and Print are off until a student is
    // chosen. Every name and mark here is made up; the ids are fixed so the other tools' keys can be written beside the roster.
    n: '006', file: '006-class-roster-hub.html', printBlock: true, clears: true, clearsPage: true, areaId: 'snapPrintArea', piece: '.snap-sec', paper: LETTER,
    view: { width: 1280, height: 900 },
    buttons: [{ preview: 'snapPreviewBtn', print: 'snapPrintBtn', what: ' student snapshot', label: 'Preview pages', rest: true }],
    tagRe: b => new RegExp(`<button class="secondary small" id="${b.preview}" type="button" disabled>([^<]+)</button>\\s*<button [^>]*id="${b.print}"`),
    wiring: [/PrintKit\.preview\(\{\s*area: snapEls\.snapPrintArea, trigger: snapEls\.snapPreviewBtn, title: 'Student snapshot: pages',\s*onPrint: snapPrintNow,\s*onClose: snapClearSheet\s*\}\)/],
    store: () => {
      const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
      const P2 = 'Period 2 Geography', P4 = 'Period 4 Civics';
      const kids = [['cid-marco', 'Marco Polo'], ['cid-ida', 'Ida B Wells'], ['cid-sam', 'Sam Lee']];
      const days = {};
      for (let n = 1; n <= 14; n++) days[day(n)] = { a: { 'cid-marco': n % 3 === 0 ? 'T' : n % 5 === 0 ? 'E' : 'A' }, l: {} };
      const assignments = [], cells = {};
      for (let n = 0; n < 12; n++) { assignments.push({ id: 'm' + n, title: 'Worksheet ' + (n + 1), due: day(25 - n * 2) }); cells['m' + n] = n < 11 ? { 'cid-marco': 'M' } : {}; }
      const entries = [];
      for (let n = 1; n <= 7; n++) entries.push({ id: 'e' + n, student: 'Marco Polo', date: day(n * 3), method: n % 2 ? 'Phone call' : 'Email', reason: 'Check-in', initials: 'TM', outcome: 'Reached a guardian; a made-up plan for the weeks ahead.' });
      entries.push({ id: 'es1', student: 'Sam Lee', date: day(6), method: 'Email', reason: 'Check-in', initials: 'TM', outcome: 'Left a message' });
      return [
        ['np_rosters', JSON.stringify({ [P2]: kids.map(k => k[1]), [P4]: ['Sam Lee', 'Hypatia Alexandria'] })],
        ['crh_students_v1', JSON.stringify({ version: 1, rosters: { [P2]: { meta: {}, students: kids.map(([id, name]) => ({ id, name })), orphans: [] }, [P4]: { meta: {}, students: [{ id: 'cid-sam4', name: 'Sam Lee' }, { id: 'cid-hyp', name: 'Hypatia Alexandria' }], orphans: [] } } })],
        ['alc_v1', JSON.stringify({ v: 1, data: { v: 1, current: P2, sections: { [P2]: { rosterName: P2, students: kids.map(([id, name]) => ({ id, name })), days } } } })],
        ['mwt_v1', JSON.stringify({ v: 1, data: { v: 1, current: P2, sections: { [P2]: { rosterName: P2, students: [{ id: 'cid-marco', name: 'Marco Polo' }], assignments, cells } } } })],
        ['pcl_entries_v1', JSON.stringify(entries)],
        ['crh_flags_v1', JSON.stringify({ version: 1, flags: { 'cid-marco': { noCall: true } } })],
      ];
    },
    after: async (page, s) => {
      await page.selectOption('#rosterSwitch', 'Period 2 Geography');
      await page.waitForFunction(() => document.querySelectorAll('#snapStudent option').length > 2);
      await page.selectOption('#snapStudent', { label: s.who });
      if (s.tick) await page.check('#snapBody input[data-tick="contacts"]');      // family contacts print only when ticked
      if (s.notes) await page.check('#snapOutcomes');
    },
    rest: () => document.getElementById('snapPrintArea').children.length + '|' + document.getElementById('snapPrintArea').classList.contains('active'),
    states: [
      { name: 'a full child: eight absences, eleven missing, seven contacts ticked, a flag that stays on the screen', who: 'Marco Polo', tick: true, pages: 1 },
      { name: 'the same child, nothing ticked: the contacts are not shown', who: 'Marco Polo', pages: 1 },
      { name: 'the same child with what was said in family contacts ticked', who: 'Marco Polo', tick: true, notes: true, pages: 1 },
      { name: 'a child with no record in any of them', who: 'Ida B Wells', pages: 1 },
      { name: 'a child whose name another class shares: contacts held back', who: 'Sam Lee', pages: 1 },
    ],
  },
  {
    // 063 (AI-299): portrait Letter; the worksheet, and the answer key on a second page when ticked.
    n: '063', file: '063-grammar-mad-libs-generator.html', printBlock: true, piece: '#printStory .blank, #printKey tbody tr', paper: LETTER, several: true,
    buttons: [{ preview: 'previewBtn', print: 'printBtn', what: ' the worksheet', label: 'Preview pages' }],
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewBtn, onPrint: function \(\) \{ printIt\(\); \} \}\)/],
    store: () => [],
    after: async (page, s) => {
      await page.selectOption('#templateSelect', s.story);
      await page.selectOption('#blankLabelMode', s.mode);
      await page.setChecked('#includeKey', s.key);
    },
    states: [
      { name: 'a first visit', story: '0', mode: 'pos', key: false, pages: [1] },
      { name: 'the cooking contest, numbered, with its key', story: '8', mode: 'number', key: true, pages: [2] },
      { name: 'the class election with its key', story: '7', mode: 'pos', key: true, pages: [2] },
    ],
  },
  {
    n: '049', file: '049-book-tasting-menu-generator.html', printBlock: true,
    buttons: [
      { preview: 'previewBtn', print: 'printBtn', tab: '#tabCards', what: ' table cards', piece: '#printArea .tcard', paper: ['816px', '1056px'] },
      { preview: 'previewBtn', print: 'printBtn', tab: '#tabRotation', what: ' rotation chart', piece: '#printArea tbody tr', paper: ['1056px', '816px'] },
    ],
    store: s => s.state ? [['btmg_menus_list_v1', JSON.stringify(['Fall'])], ['btmg_menu_v1:Fall', JSON.stringify(s.state)], ['btmg_menu_current_v1', 'Fall']] : [],
    empty: { state: null, says: 'Add at least one book first.', prep: page => page.click('#tabCards') },
    states: [
      // pages: [table cards, rotation chart]
      { name: 'five courses', state: btmgMenu(5, 2), pages: [3, 1] },
      { name: 'two courses', state: btmgMenu(2, 3), pages: [1, 1] },
      { name: 'twelve courses', state: btmgMenu(12, 2), pages: [6, 1] },
      { name: 'one course of thirty books', state: btmgMenu(1, 30), pages: [1, 1] },
    ],
  },
  {
    n: '076', file: '076-sub-note-feedback-slip-generator.html', piece: '.pk-sheet', paper: LETTER, print: 'Print slips',
    store: s => s.state ? [['snfs_slip_v1', JSON.stringify(s.state)]] : [],
    states: [
      { name: 'two copies, four prompts', state: slip(2, 4), pages: 1 },
      { name: 'five copies, a class period', state: slip(5, 4, { classPeriod: '3rd Period' }), pages: 3 },
      { name: 'four copies, five prompts, no call-me box', state: slip(4, 5, { urgencyBox: false }), pages: 2 },
      { name: 'three copies, six prompts', state: slip(3, 6, { classPeriod: '3rd Period' }), pages: 3 },
      { name: 'four copies, five wordy prompts', state: slip(4, 5, { prompts: prompts(5, LONG_PROMPT) }), pages: 4 },
      { name: 'one copy', state: slip(1, 4), pages: 1 },
      { name: 'a saved count past the limit', state: slip(99, 4), pages: 10 },
      { name: 'a first visit', state: null },
    ],
  },
  {
    n: '077', file: '077-testing-accommodations-card-generator.html', piece: '.pk-card', paper: LETTER, print: 'Print cards',
    store: s => s.state ? [['tacg_cards_v1', JSON.stringify(s.state)]] : [],
    after: async (page, s) => {
      if (s.cols) await page.selectOption('#printColsSelect', s.cols);
      if (s.who) await page.selectOption('#printWhoSelect', s.who);
    },
    empty: { state: null, says: 'Save a roster first.' },
    states: [
      { name: '3 students, 3 across', state: cardSet(3, { notes: { 'Student Number01': '1.5x on unit tests' } }), cols: '3', pages: 1 },
      { name: '9 students, 3 across', state: cardSet(9), cols: '3', pages: 1 },
      { name: '10 students, 3 across', state: cardSet(10), cols: '3', pages: 2 },
      { name: '28 students, 3 across', state: cardSet(28), cols: '3', pages: 4 },
      { name: '28 students, 2 across', state: cardSet(28), cols: '2', pages: 5 },
      { name: '28 students, 4 across, every box ticked', state: cardSet(28, { all: true }), cols: '4', pages: 3 },
      { name: '12 students, 4 across', state: cardSet(12), cols: '4', pages: 1 },
      { name: '13 students, 4 across', state: cardSet(13), cols: '4', pages: 2 },
      { name: '7 students, 2 across, nothing ticked', state: cardSet(7, { none: true }), cols: '2', pages: 2 },
      { name: 'one student picked from 28', state: cardSet(28), cols: '3', who: 'Student Number05', pages: 1 },
      // a card as tall as its long note: 2 pages in Noto Sans, 3 at 4 across in DejaVu Sans, the PDF agreeing; not pinned
      { name: '9 students, a long note, 3 across', state: cardSet(9, { notes: { 'Student Number01': LONG_NOTE } }), cols: '3' },
      { name: '9 students, a long note, 4 across', state: cardSet(9, { notes: { 'Student Number01': LONG_NOTE } }), cols: '4' },
    ],
  },
  {
    n: '051', file: '051-classroom-label-maker.html', piece: '.label-card', paper: LETTER, print: 'Print labels + reference sheet', canvases: true,
    store: s => s.words ? [
      ['clm_lists_v1', JSON.stringify(['Invented list'])],
      ['clm_list_v1:Invented list', JSON.stringify({ name: 'Invented list', words: s.words, lang: 'es-ES' })],
      ['clm_current_v1', 'Invented list'],
    ] : [],
    empty: { words: null, says: 'Save a word list first.' },
    states: [
      { n: 1, pages: 2 }, { n: 3, pages: 2 }, { n: 4, pages: 2 }, { n: 14, long: true, pages: 2 }, { n: 18, pages: 2 },
      { n: 19, pages: 3 }, { n: 21, pages: 3 }, { n: 22, pages: 3 }, { n: 39, pages: 5 }, { n: 40, pages: 5 },
      { n: 61, pages: 7 }, { n: 120, pages: 12 },
    ].map(s => ({ ...s, words: wordsOf(s.n, s.long), name: `${s.long ? s.n + 1 : s.n} label${s.n === 1 ? '' : 's'}${s.long ? ', one long' : ''}` })),
  },
  {
    n: '042', file: '042-certificate-award-maker.html', piece: '.print-page', print: 'Print / Save as PDF',
    store: s => s.set ? [
      ['gvb-certificate-maker:list', JSON.stringify(['Honor Roll'])],
      ['gvb-certificate-maker:current', 'Honor Roll'],
      ['gvb-certificate-maker:data:Honor Roll', JSON.stringify(s.set)],
    ] : [],
    states: [
      { name: 'a first visit', set: null, pages: 1 },
      { name: 'one certificate, landscape', set: cert({}), pages: 1 },
      { name: 'one certificate, portrait', set: cert({ orientation: 'portrait' }), pages: 1, portrait: true },
      { name: 'one certificate at two per page', set: cert({ perPage: 2 }), pages: 1 },
      { name: 'one certificate for pre-printed stock, with guides and a QR code', set: cert({ stockInset: 0.75, showGuides: true, qrUrl: 'https://example.org/awards' }), pages: 1 },
      { name: 'a batch with no names', set: batch(0, {}), pages: 1 },
      { name: 'a batch of three', set: batch(3, {}), pages: 3 },
      { name: 'a batch of three at two per page', set: batch(3, { perPage: 2 }), pages: 2 },
      { name: 'a batch of four at two per page, portrait', set: batch(4, { perPage: 2, orientation: 'portrait' }), pages: 2, portrait: true },
      { name: 'a class of twenty-eight', set: batch(28, {}), pages: 28 },
      { name: 'a class of twenty-eight at two per page', set: batch(28, { perPage: 2 }), pages: 14 },
      { name: 'a batch of three with a reason too long for the certificate', set: batch(3, { theme: 'playful', border: 'stars', reason: LONG_REASON }), pages: 3 },
    ].map(s => ({ ...s, paper: s.portrait ? LETTER : [LETTER[1], LETTER[0]] })),
  },
  {
    n: '064', file: '064-historical-trading-card-maker.html', piece: '.pk-card', paper: LETTER, print: 'Print cards',
    // H08 (v638): the stats table is a second sheet with its own Preview
    calls: 2,
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewBtn, onPrint: printSheet \}\)/,
      /PrintKit\.preview\(\{ trigger: els\.previewTableBtn, onPrint: printTable \}\)/],
    buttons: [
      { preview: 'previewBtn', print: 'printBtn', what: '' },
      { preview: 'previewTableBtn', print: 'printTableBtn', what: ' stats table', label: 'Preview table', piece: '.stats-row' },
    ],
    after: async (page, s) => { if (s.blank) await page.check('#tableBlank'); },
    store: s => [
      ['htcm:list', JSON.stringify(['Invented deck'])],
      ['htcm:data:Invented deck', JSON.stringify(s.deck)],
      ['htcm:current', 'Invented deck'],
    ],
    empty: { deck: deck(0, 'standard'), says: 'Add at least one card first.' },
    states: [
      { size: 'standard', n: 1, pages: 2 }, { size: 'standard', n: 6, pages: 2 }, { size: 'standard', n: 7, pages: 4 }, { size: 'standard', n: 13, pages: 6 },
      { size: 'fill', n: 1, pages: 2 }, { size: 'fill', n: 6, pages: 2 }, { size: 'fill', n: 7, pages: 4 }, { size: 'fill', n: 13, pages: 6 },
      { size: 'reference', n: 1, pages: 2 }, { size: 'reference', n: 6, pages: 4 }, { size: 'reference', n: 7, pages: 4 }, { size: 'reference', n: 13, pages: 8 },
      { size: 'standard', n: 4, long: true, pages: 2 }, { size: 'fill', n: 4, theme: 'parchment', long: true, pages: 2 },
      { size: 'reference', n: 5, theme: 'blueprint', long: true, pages: 4 }, { size: 'standard', n: 9, theme: 'science', pages: 4 },
    ].map(s => ({ ...s, only: 'previewBtn', deck: deck(s.n, s.size, s.theme, s.long), name: `${s.n} ${s.size} card${s.n === 1 ? '' : 's'}${s.theme ? ', ' + s.theme : ''}${s.long ? ', one long' : ''}` })).concat([
      { name: 'a stats table of one card', n: 1, pages: 1 },
      { name: 'a stats table of eight cards', n: 8, pages: 1 },
      { name: 'a blank stats table of eight cards', n: 8, blank: true, pages: 1 },
      { name: 'a stats table of forty cards', n: 40, pages: 2 },
    ].map(s => ({ ...s, only: 'previewTableBtn', deck: deck(s.n, 'standard') }))),
  },
  {
    n: '043', file: '043-field-trip-permission-slip.html', piece: '.pk-sheet, .nothing-missing, .pk-card', paper: LETTER, several: true,
    buttons: [
      { preview: 'previewBtn', print: 'printBtn', what: ' slips', label: 'Preview pages' },
      { preview: 'previewMissingListBtn', print: 'printMissingListBtn', what: ' missing list', label: 'Preview missing list' },
      { preview: 'previewReminderSlipsBtn', print: 'printReminderSlipsBtn', what: ' reminder slips', label: 'Preview reminder slips' },
      { preview: 'previewChaperoneBtn', print: 'printChaperoneBtn', what: ' chaperone groups', label: 'Preview chaperone groups' },
      { preview: 'previewHeadcountBtn', print: 'printHeadcountBtn', what: ' headcount checklist', label: 'Preview headcount checklist' },
      { preview: 'previewLetterBtn', print: 'printLetterBtn', what: ' parent letter', label: 'Preview parent letter' },
      { preview: 'previewEmergencyBtn', print: 'printEmergencyBtn', what: ' emergency contact sheet', label: 'Preview emergency contact sheet' },
      { preview: 'previewTagsBtn', print: 'printTagsBtn', what: ' name tags', label: 'Preview name tags' },
      { preview: 'previewScheduleBtn', print: 'printScheduleBtn', what: ' day schedule', label: 'Preview day schedule' },
    ],
    store: s => s.state ? [
      ['gvb-field-trip:list', JSON.stringify(['Museum Trip'])],
      ['gvb-field-trip:current', 'Museum Trip'],
      ['gvb-field-trip:data:Museum Trip', JSON.stringify(s.state)],
    ] : [],
    states: [
      { name: 'a first visit', state: null, pages: [1, 1, 1, 1] },
      { name: 'a class of three', state: trip({}), pages: [3, 1, 1, 1] },
      { name: 'a class of twenty-eight', state: trip({ batchNames: roster(28).join('\n'), collected: {}, chaperoneAssignments: {} }), pages: [28, 1, 14, 1] },
      { name: 'one named student', state: trip({ mode: 'single', studentName: 'Bella Sample', batchNames: '' }), pages: [1, 1, 1, 1] },
      { name: 'five blank copies', state: trip({ mode: 'blank' }), pages: [5, 1, 1, 1] },
      { name: 'batch mode with no names', state: trip({ batchNames: '', collected: {}, chaperoneAssignments: {} }), pages: [1, 1, 1, 1] },
      { name: 'three, Spanish on a facing page', state: trip({ secondLang: 'es' }), pages: [6, 1, 1, 1] },
      { name: 'three, Spanish side by side', state: trip({ secondLang: 'es', langLayout: 'column' }) },
      { name: 'three, a long description', state: trip({ purpose: LONG_TRIP, whatToBring: LONG_TRIP }) },
      { name: 'everything returned', state: trip({ collected: { 'Aiden Sample': { returned: true, payment: 'paid' }, 'Bella Sample': { returned: true, payment: 'paid' }, 'Carlos Sample': { returned: true, payment: 'waived' } } }), pages: [3, 1, 1, 1] },
    ],
  },
  {
    n: '070', file: '070-peer-feedback-checklist-generator.html', piece: '.pk-sheet', paper: LETTER, calls: 1,
    wiring: [/wirePreview\(els\.previewBtn, renderBlanks, els\.printBtn\)/, /wirePreview\(els\.previewClassBtn, renderClassSet, els\.printClassBtn\)/,
      /PrintKit\.preview\(\{ trigger: previewBtn, onPrint: function \(\) \{ printBtn\.click\(\); \}, onClose: function \(\) \{ built = false; \} \}\)/],
    buttons: [
      { preview: 'previewBtn', print: 'printBtn', what: ' blanks', label: 'Preview checklists' },
      { preview: 'previewClassBtn', print: 'printClassBtn', what: ' class set', label: 'Preview one per student' },
    ],
    store: s => [...(s.state ? [['pfc_checklist_v1', JSON.stringify(s.state)]] : []),
      ...(s.klass ? [['np_rosters', JSON.stringify({ 'Period 3': klass(s.klass) })]] : [])],
    after: async (page, s) => {
      if (s.klass) await page.selectOption('#rosterSelect', 'Period 3');
      if (s.reviewer) await page.check('#withReviewer');
    },
    // a saved checklist with no categories loads the template, so they are deleted on the page
    empty: { state: checklist(2, 'check', cats070(2, 1)), says: 'Load a template or add a category first.',
      prep: async page => { for (let i = 0; i < 2; i++) await page.locator('[data-del-cat]').first().click(); } },
    off: { state: checklist(2, 'check', cats070(3, 3)), buttons: ['previewClassBtn'] },
    states: [
      { name: 'a first visit', state: null, pages: 3, only: 'previewBtn' },
      { name: 'five copies, six lines', state: checklist(5, 'check', cats070(3, 2), ''), pages: 3, only: 'previewBtn' },
      { name: 'four copies, yes / somewhat / no', state: checklist(4, 'three', cats070(3, 3)), pages: 2, only: 'previewBtn' },
      { name: 'four copies, sixteen lines', state: checklist(4, 'check', cats070(4, 4)), pages: 4, only: 'previewBtn' },
      { name: 'four copies, thirty lines', state: checklist(4, 'check', cats070(6, 5)), pages: 8, only: 'previewBtn' },
      { name: 'one copy', state: checklist(1, 'check', cats070(3, 3)), pages: 1, only: 'previewBtn' },
      { name: 'a saved count past the limit', state: checklist(99, 'check', cats070(3, 3)), pages: 30, only: 'previewBtn' },
      { name: 'a class of one', state: checklist(2, 'check', cats070(3, 3)), klass: 1, pages: 1, only: 'previewClassBtn' },
      { name: 'a class of seven, with reviewers', state: checklist(2, 'three', cats070(3, 3)), klass: 7, reviewer: true, pages: 4, only: 'previewClassBtn' },
      { name: 'a class of twenty-eight', state: checklist(2, 'check', cats070(3, 3)), klass: 28, pages: 14, only: 'previewClassBtn' },
      { name: 'a class of five, sixteen lines', state: checklist(2, 'check', cats070(4, 4)), klass: 5, pages: 5, only: 'previewClassBtn' },
      { name: 'stars and a wish, one copy', state: starsWish(1, 'check', cats070(3, 3)), pages: 1, only: 'previewBtn' },
      { name: 'stars and a wish, six blanks', state: starsWish(6, 'check', cats070(4, 2)), pages: 3, only: 'previewBtn' },
      { name: 'stars and a wish, a class of seven, with reviewers', state: starsWish(2, 'check', cats070(3, 3)), klass: 7, reviewer: true, pages: 4, only: 'previewClassBtn' },
    ],
  },
  {
    n: '023', file: '023-exit-ticket-generator.html', piece: '.pk-sheet', paper: LETTER, calls: 2,
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewBtn, onPrint: function \(\) \{ els\.printBtn\.click\(\); \} \}\)/,
      /trigger: els\.previewTriageBtn, onClose: renderHandout,\s+onPrint: function \(\) \{ els\.printTriageBtn\.click\(\); \}/],
    buttons: [
      { preview: 'previewBtn', print: 'printBtn', what: ' handout', label: 'Preview Handout', tab: '.tab-btn[data-tab="handout"]' },
      { preview: 'previewTriageBtn', print: 'printTriageBtn', what: ' reteach list', label: 'Preview Reteach List', tab: '.tab-btn[data-tab="triage"]', rest: true },
    ],
    store: s => [...(s.set ? [['gvb-exit-ticket:settings', JSON.stringify(s.set)], ['gvb-exit-ticket:customPrompts', JSON.stringify([{ id: 'c1', text: s.prompt || SHORT }])]] : []),
      ...(s.tri ? [['gvb-exit-ticket:triage', JSON.stringify(s.tri)]] : [])],
    after: async (page, s) => {
      if (s.set) { await page.fill('#customPrompt', s.prompt || SHORT); await page.click('#useCustomBtn'); }
      if (s.names) { await page.click('.tab-btn[data-tab="handout"]'); await page.fill('#batchNamesInput', s.names.join('\n')); }
    },
    // what Ctrl+P prints at rest: the handout, never the reteach list
    rest: () => String(document.querySelectorAll('#printArea .triage-print-page').length),
    // no count is pinned for a prompt too long for its slip: how many pages it runs to is the fonts' to decide
    // (4 and 28 in Noto Sans, 6 and 42 in DejaVu Sans), and the PDF's count is what the preview has to equal
    states: [
      { name: 'a first visit', set: null, pages: 1, only: 'previewBtn' },
      { name: 'four to a page, QR code and grid', set: ticket({ perPage: 4, qrEnabled: true, qrUrl: 'https://example.org/exit-ticket/period-3', answerStyle: 'grid' }), pages: 1, only: 'previewBtn' },
      { name: 'four to a page, a different prompt on each', set: ticket({ perPage: 4, slipMode: 'different', category: 'all' }), pages: 1, only: 'previewBtn' },
      { name: 'two to a page, a prompt too long for a half sheet', set: ticket({}), prompt: ESSAY, only: 'previewBtn' },
      { name: 'four to a page, a prompt too long for a quarter sheet', set: ticket({ perPage: 4 }), prompt: ESSAY, only: 'previewBtn' },
      { name: 'a class set with no names', set: ticket({ batchMode: true }), names: [], pages: 1, only: 'previewBtn', label: 'Preview Class Set' },
      { name: 'a class of three, two to a page', set: ticket({ batchMode: true }), names: roster(3), pages: 2, only: 'previewBtn', label: 'Preview Class Set' },
      { name: 'a class of twenty-eight, four to a page', set: ticket({ batchMode: true, perPage: 4 }), names: roster(28), pages: 7, only: 'previewBtn', label: 'Preview Class Set' },
      { name: 'a class of twenty-eight, four to a page, a long prompt', set: ticket({ batchMode: true, perPage: 4 }), prompt: ESSAY, names: roster(28), only: 'previewBtn', label: 'Preview Class Set' },
      { name: 'a reteach list for eight', set: ticket({ perPage: 4 }), tri: triage(8), pages: 1, only: 'previewTriageBtn' },
      { name: 'a reteach list for sixty', set: ticket({ perPage: 4 }), tri: triage(60), pages: 2, only: 'previewTriageBtn' },
    ],
  },
  {
    n: '040', file: '040-vocab-flashcard-generator.html', piece: '.page', paper: LETTER, calls: 1, view: { width: 778, height: 900 },
    wiring: [/wirePreview\(els\.previewBtn, renderSheet, els\.printBtn\)/, /wirePreview\(els\.previewAlignTestBtn, renderAlignTest, els\.alignTestBtn\)/,
      /if \(build\(\)\) PrintKit\.preview\(\{ trigger: previewBtn, onPrint: printBuilt \}\)/],
    buttons: [
      { preview: 'previewBtn', print: 'printBtn', what: '', label: 'Preview pages' },
      { preview: 'previewAlignTestBtn', print: 'alignTestBtn', what: ' alignment test', label: 'Preview alignment test page' },
    ],
    store: s => [
      ['gvb-vocab-flashcards:list', JSON.stringify(['Made-up list'])],
      ['gvb-vocab-flashcards:data:Made-up list', JSON.stringify(s.list)],
      ['gvb-vocab-flashcards:current', 'Made-up list'],
    ],
    empty: { list: vlist({ words: '' }), says: 'Add some words before printing. The list is empty.' },
    states: [
      { name: 'flashcards 2 x 4, 3 words', list: vlist({ words: vocab(3) }), pages: [2, 2] },
      { name: 'flashcards 2 x 4, 40 words', list: vlist({ words: vocab(40) }), pages: [10, 2] },
      { name: 'flashcards 3 x 5 grid, 10 words, one long', list: vlist({ flashCols: 3, flashRows: 5, words: vocab(9, true) }), pages: [2, 2] },
      { name: '3 x 5 index cards, 10 words, one long', list: vlist({ cardSizePreset: '3x5', words: vocab(9, true) }), pages: [6, 2] },
      { name: '4 x 6 index cards without guides, 3 words', list: vlist({ cardSizePreset: '4x6', showGuides: false, words: vocab(3) }), pages: [4, 2] },
      { name: 'fold-over 2 x 4, 40 words', list: vlist({ flashLayout: 'fold', words: vocab(40) }), pages: [5, 2] },
      { name: 'word wall one to a page, 3 words', list: vlist({ mode: 'wordwall', wallPerPage: 1, words: vocab(3) }), pages: 3, only: 'previewBtn' },
      { name: 'word wall two to a page, 10 words, one long', list: vlist({ mode: 'wordwall', wallPerPage: 2, words: vocab(9, true) }), pages: 5, only: 'previewBtn' },
      { name: 'word wall four to a page without definitions, 40 words', list: vlist({ mode: 'wordwall', wallPerPage: 4, wallShowDef: false, words: vocab(40) }), pages: 10, only: 'previewBtn' },
      { name: 'a word search', list: vlist({ mode: 'wordsearch', words: PUZZLE }), only: 'previewBtn' },
      { name: 'a crossword', list: vlist({ mode: 'crossword', words: PUZZLE }), only: 'previewBtn' },
      { name: 'four bingo cards', list: vlist({ mode: 'bingo', words: PUZZLE }), only: 'previewBtn' },
      { name: 'a matching quiz', list: vlist({ mode: 'matching', words: PUZZLE }), only: 'previewBtn' },
      { name: 'a Frayer page for each of twelve words', list: vlist({ mode: 'frayer', words: vocab(12) }), only: 'previewBtn' },
      { name: 'Frayer pages two to a page, filled in', list: vlist({ mode: 'frayer', words: vocab(12), study: { frayerFill: 'known', frayerPerPage: 2 } }), only: 'previewBtn' },
      { name: 'a fill in the blank sheet with its key', list: vlist({ mode: 'cloze', words: Array.from({ length: 30 }, (_, i) => `word${i + 1}: the made-up meaning ${i + 1} | A made-up sentence that uses word${i + 1} once.`).join('\n') }), only: 'previewBtn' },
      { name: 'a review schedule for forty words', list: vlist({ mode: 'schedule', words: vocab(40), study: { srStart: '2026-10-30', srPerDay: 4 } }), only: 'previewBtn' },
      { name: "one day's drill sheet", list: vlist({ mode: 'schedule', words: vocab(40), study: { srPart: 'day', srDay: 6, srPerDay: 4 } }), only: 'previewBtn' },
      { name: 'the word wall cards of one unit', list: vlist({ mode: 'wallsystem', words: vocab(10) }), only: 'previewBtn' },
      { name: 'the word wall index', list: vlist({ mode: 'wallsystem', words: vocab(40), study: { wallPart: 'index' } }), only: 'previewBtn' },
      { name: 'word parts cards for twelve words, three to a page', list: vlist({ mode: 'wordparts', words: vocab(12) }), pages: 4, only: 'previewBtn' },
      { name: 'word parts cards left blank, ten words, one long', list: vlist({ mode: 'wordparts', words: vocab(9, true), study: { partsFill: 'blank' } }), only: 'previewBtn' },
    ],
  },
  {
    n: '018', file: '018-qr-scavenger-hunt-builder.html', printBlock: true, paper: LETTER, calls: 1, canvases: true,
    wiring: [/PrintKit\.preview\(\{ trigger: pair\.preview, onClose: atRest, onPrint: function \(\) \{ pair\.print\.click\(\); \} \}\)/,
      /function atRest\(\) \{ showSection\(els\.printStationArea\); \}/, /window\.addEventListener\('afterprint', atRest\)/],
    buttons: [
      { preview: 'preview-stations-btn', print: 'print-stations-btn', what: ' station cards', label: 'Preview Station Cards', tab: '#tab-build', piece: '#print-station-area .p-card' },
      { preview: 'preview-answers-btn', print: 'print-answers-btn', what: ' answer key', label: 'Preview Answer Key', tab: '#tab-build', piece: '#print-answer-area tbody tr:not([aria-hidden])', rest: true },
      { preview: 'preview-clues-btn', print: 'print-clues-btn', what: ' clue cards', label: 'Preview Clue Cards (No Device)', tab: '#tab-build', piece: '#print-clues-area .p-card', rest: true },
      { preview: 'preview-teams-btn', print: 'print-teams-btn', what: ' team cards', label: 'Preview Team Cards', tab: '#tab-run', piece: '#print-teams-area .pk-card', rest: true },
      { preview: 'preview-routes-btn', print: 'print-routes-btn', what: ' route cards', label: 'Preview Route Cards', tab: '#tab-run', piece: '#print-routes-area .pk-card', rest: true },
      { preview: 'preview-answersheets-btn', print: 'print-answersheets-btn', what: ' answer sheets', label: 'Preview Answer Sheets', tab: '#tab-run', piece: '#print-answersheets-area .pk-card', rest: true },
      { preview: 'preview-debrief-btn', print: 'print-debrief-btn', what: ' debrief pages', label: 'Preview Debrief', tab: '#tab-run', piece: '#print-debrief-area .pk-card', rest: true },
    ],
    store: s => s.hunt ? [['qr-scavenger-hunt-sets', JSON.stringify({ current: s.hunt.name, sets: { [s.hunt.name]: s.hunt } })]] : [],
    rest: () => [...document.querySelectorAll('.print-only.active')].map(x => x.id).join(','),
    off: { hunt: null, buttons: ['preview-stations-btn', 'preview-answers-btn', 'preview-clues-btn'] },
    states: [
      { name: 'one to a page, 5 stations, 3 teams', hunt: hunt(1, 5, 3), pages: [5, 1, 5, 1, 2, 2] },
      { name: 'two to a page, 14 stations (one long), 9 teams', hunt: hunt(2, 13, 9, true), pages: [7, 2, 7, 3, 5, 5] },
      { name: 'four to a page, 1 station, 1 team', hunt: hunt(4, 1, 1), pages: [1, 1, 1, 1, 1, 1] },
      { name: 'four to a page, 30 stations, 12 teams', hunt: hunt(4, 30, 12), pages: [8, 2, 8, 3, 6, 12] },
      { name: 'six to a page, 6 stations, 2 teams', hunt: hunt(6, 6, 2), pages: [1, 1, 1, 1, 1, 1] },
      { name: 'nine to a page, 14 stations (one long), 9 teams', hunt: hunt(9, 13, 9, true) },
    ],
  },
  {
    n: '019', file: 'escape-room-builder/monitor.html', paper: LETTER, calls: 1,
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewDebriefBtn, onPrint: function \(\) \{ els\.printDebriefBtn\.click\(\); \} \}\)/],
    buttons: [
      { preview: 'previewDebriefBtn', print: 'printDebriefBtn', what: ' debrief pages', label: 'Preview Debrief', piece: '#printArea .pk-card' },
    ],
    store: s => s.mon ? [
      ['escape-room-builder:rooms', JSON.stringify({ v: 1, data: { current: s.mon.room.name, sets: { [s.mon.room.name]: s.mon.room } } })],
      ['escape-room-builder:monitor-record', JSON.stringify({ v: 1, data: s.mon.record })],
    ] : [],
    off: { mon: null, buttons: ['previewDebriefBtn'] },
    states: [
      { name: '4 stops, 2 crews', mon: monitorRoom(4, 2), pages: 4 },
      { name: '12 stops, 9 crews', mon: monitorRoom(12, 9) },
      { name: '1 stop, 1 crew', mon: monitorRoom(1, 1), pages: 2 },
    ],
  },
  {
    n: '017', file: '017-gallery-walk-qr.html', paper: LETTER, calls: 1, canvases: true,
    wiring: [/PrintKit\.preview\(\{ trigger: pair\.preview, onClose: atRest, onPrint: function \(\) \{ pair\.print\.click\(\); \} \}\)/,
      /function atRest\(\) \{ showSection\(null\); \}/, /window\.addEventListener\('afterprint', atRest\)/],
    buttons: [
      { preview: 'previewCodesBtn', print: 'printCodesBtn', what: ' QR codes', label: 'Preview QR Codes', piece: '#printQrArea .p-card', rest: true },
      { preview: 'previewRefBtn', print: 'printRefBtn', what: ' reference sheet', label: 'Preview Reference Sheet', piece: '#printRefArea tbody tr:not([aria-hidden])', rest: true },
      { preview: 'previewSlipsBtn', print: 'printSlipsBtn', what: ' feedback slips', label: 'Preview Feedback Slips', piece: '#printSlipsArea .s-card', rest: true },
      { preview: 'previewRouteCardsBtn', print: 'printRouteCardsBtn', what: ' route cards', label: 'Preview Route Cards', piece: '#printRouteCardsArea .r-card', rest: true },
      { preview: 'previewPacketsBtn', print: 'printPacketsBtn', what: ' feedback packets', label: 'Preview Feedback Packets', piece: '#printPacketsArea .pk-page', rest: true },
    ],
    store: s => s.walk ? [['gallery-walk-qr-sets', JSON.stringify({ current: s.walk.name, sets: { [s.walk.name]: s.walk } })]] : [],
    rest: () => [...document.querySelectorAll('.print-only.active')].map(x => x.id).join(',') + '|' + document.getElementById('printArea').classList.contains('sheet-asked'),
    off: { walk: null, buttons: ['previewCodesBtn', 'previewRefBtn', 'previewSlipsBtn', 'previewRouteCardsBtn', 'previewPacketsBtn'] },
    states: [
      { pp: 1, n: 1, spp: 2, style: 'stars', rpp: 4, copies: 6, t: 1, pages: [1, 1, 3, 0, 1] },
      { pp: 2, n: 5, spp: 4, style: 'rubric', rpp: 6, copies: 6, t: 4, pages: [3, 1, 8, 1, 2] },
      // The long entry's slips are two to a page here, one row. At six to a page (two rows) in a fontconfig
      // holding only DejaVu Sans the two rows come to 968.7 px on a 960 px page in the preview and in print
      // media, and the preview says 6 pages where Chromium's PDF says 5: the PDF sets the italic prompt in
      // another face and its rows fit. Recorded in BACKLOG.md, Path 7 P5, as a known difference; in huginn's
      // Noto Sans the two agree (5 and 5). Its code and packet counts are the fonts' to decide and not pinned.
      { pp: 4, n: 13, long: true, spp: 2, style: 'stars', rpp: 2, copies: 2, t: 11, pages: [null, 1, 14, 6, null] },
      { pp: 6, n: 6, spp: 2, style: 'sticky', rpp: 2, copies: 1, t: 6, pages: [1, 1, 3, 3, 2] },
      { pp: 8, n: 30, spp: 6, style: 'rubric', rpp: 6, copies: 3, t: 30, pages: [4, null, 15, 5, null] },
    ].map(s => ({ ...s, walk: walk(s), name: `${s.pp} codes to a page, ${s.long ? s.n + 1 : s.n} entr${s.n === 1 ? 'y' : 'ies'}, ${s.style} slips ${s.spp} to a page, routes ${s.rpp} to a page` })),
  },
  {
    n: '016', file: '016-qr-code-generator.html', calls: 1,
    wiring: [/window\.PrintKit\.preview\(\{ trigger: pair\.preview, onClose: atRest, onPrint: function \(\) \{ pair\.print\.click\(\); \} \}\)/,
      /wirePreview\('btn-preview', els\.btnPrint\)/, /wirePreview\('btn-bulk-preview', els\.btnBulkPrint\)/, /wirePreview\('btn-preview-inventory', els\.btnPrintInventory\)/],
    buttons: [
      { preview: 'btn-preview', print: 'btn-print', what: ' one code', label: 'Preview this code', piece: '#print-area img', rest: true },
      { preview: 'btn-bulk-preview', print: 'btn-bulk-print', what: ' grid', label: 'Preview grid', piece: '#print-area-bulk .pk-card', rest: true },
      { preview: 'btn-preview-inventory', print: 'btn-print-inventory', what: ' inventory', label: 'Preview inventory sheet', piece: '#print-area-inventory tbody tr:not([aria-hidden])', rest: true },
    ],
    store: s => s.inv ? [['qr-code-generator-inventory', JSON.stringify(inventoryOf(s.inv))]] : [],
    after: async (page, s) => {
      if (s.text) {
        if (s.caption) await page.fill('#caption-text', s.caption);
        await page.fill('#qr-text', s.text);
        await page.waitForFunction(() => !document.getElementById('btn-print').disabled, null, { timeout: 15000 });
      } else if (s.lines) {
        await page.click('label[for="mode-bulk"]');
        await page.selectOption('#bulk-sheet', s.sheet || 'custom');
        if (s.cols) await page.selectOption('#bulk-cols', String(s.cols));
        if (s.cut) await page.check('#bulk-cutlines');
        await page.fill('#bulk-text', codeLines(s.lines));
        await page.click('#btn-bulk-generate');
        await page.waitForFunction(() => /generated/.test(document.getElementById('bulk-status').textContent), null, { timeout: 60000 });
      } else await page.click('label[for="mode-scan"]');
    },
    // the body class a print button adds, which must be gone again
    rest: () => document.body.className.split(/\s+/).filter(c => /^print-/.test(c)).join(','),
    off: { off: true, buttons: ['btn-preview', 'btn-bulk-preview', 'btn-preview-inventory'] },
    states: [
      { name: 'a short link', text: 'https://example.com/a', pages: 1, only: 'btn-preview' },
      { name: 'a link with a caption under it', text: 'https://example.com/a', caption: 'Room 12 sign-in', pages: 1, only: 'btn-preview' },
      { name: 'a plain grid, 2 across, 13 codes', lines: 13, cols: 2, only: 'btn-bulk-preview' },
      { name: 'a plain grid, 3 across with cut lines, 40 codes', lines: 40, cols: 3, cut: true, only: 'btn-bulk-preview' },
      { name: 'a plain grid, 4 across, 3 codes', lines: 3, cols: 4, pages: 1, only: 'btn-bulk-preview' },
      { name: 'Avery 5160, 30 labels', lines: 30, sheet: 'avery5160', pages: 1, only: 'btn-bulk-preview' },
      { name: 'Avery 5160, 65 labels', lines: 65, sheet: 'avery5160', pages: 3, only: 'btn-bulk-preview' },
      { name: 'Avery 5163, 11 labels', lines: 11, sheet: 'avery5163', pages: 2, only: 'btn-bulk-preview' },
      { name: 'an inventory of 6', inv: 6, pages: 1, only: 'btn-preview-inventory' },
      { name: 'an inventory of 70', inv: 70, only: 'btn-preview-inventory' },
    ].map(s => ({ ...s, paper: LETTER })),
  },
  {
    n: '046', file: '046-blank-map-generator.html', calls: 1, printBlock: true, clears: true, view: { width: 1300, height: 950 },
    wiring: [/window\.PrintKit\.preview\(\{ area: el\('printArea'\), trigger: el\('btnSlicePreview'\), title, onClose: closed, onPrint: \(\) => \{ printing = true; window\.print\(\); \} \}\)/,
      /if \(document\.body\.classList\.contains\('printing-slices'\)\) clearSlicesSheet\(\);/],
    buttons: [{ preview: 'btnSlicePreview', print: 'btnSlicePrint', what: ' slices', label: 'Preview the slices', piece: '#printArea img', rest: true }],
    store: () => [],
    // a built-in map, then the slices, all through the page's own controls (046 saves a whole workspace)
    after: async (page, s) => {
      await page.selectOption('#baseMapSelect', 'usa-48');
      await page.click('#btnBaseMap');
      await page.waitForFunction(() => !document.getElementById('baseCanvas').hidden, null, { timeout: 30000 });
      if (s.format) await page.selectOption('#pageFormatSelect', s.format);
      if (s.flip) await page.click('#btnFlipOrientation');
      if (s.ratio) {
        await page.evaluate(([w, h]) => {
          for (const [id, v] of [['customRatioW', w], ['customRatioH', h]]) {
            const r = document.getElementById(id); r.value = String(v); r.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }, s.ratio);
      }
      await page.click('#btnSliceStart');
      for (let i = 1; i < s.n; i++) await page.click('#btnSliceAdd');
      await settle(page, 300);
    },
    rest: () => document.getElementById('printArea').children.length + '|' + document.body.classList.contains('printing-slices'),
    states: [
      { name: 'two slices on Letter', n: 2, pages: 1, paper: LETTER },
      { name: 'three slices on Letter turned', n: 3, flip: true, pages: 1, paper: [LETTER[1], LETTER[0]] },
      { name: 'four slices, widescreen (shown on Letter turned)', n: 4, format: 'widescreen', pages: 1, paper: [LETTER[1], LETTER[0]] },
      { name: 'five slices, a square custom page (shown on Letter)', n: 5, format: 'custom', ratio: [10, 10], pages: 1, paper: LETTER },
    ],
  },
  {
    // 073 (S28, AI-166): judge sheets (one landscape page per project), the results sheet and the display board
    // checklist, each built by its own Print button into #printArea, a Preview button in front of each
    n: '073', file: '073-science-fair-project-tracker.html', paper: LETTER, several: true, view: { width: 1300, height: 900 },
    buttons: [
      { preview: 'previewJudgeBtn', print: 'printJudgeBtn', what: ' judge sheets', label: 'Preview judge sheets', piece: '.jd-table tbody tr:not([aria-hidden])' },
      { preview: 'previewResultsBtn', print: 'printResultsBtn', what: ' results', label: 'Preview results', piece: '.jr-table tbody tr:not([aria-hidden])' },
      { preview: 'previewBoardBtn', print: 'printBoardBtn', what: ' board checklist', label: 'Preview checklist', piece: '.bc-list li' },
    ],
    store: s => [['sfpt_tracker_v1', JSON.stringify({ v: 2, data: { list: [sfptTracker(s.n)], currentId: 't1' } })]],
    states: [
      { name: 'three projects', n: 3, only: 'previewJudgeBtn', pages: 3, paper: [LETTER[1], LETTER[0]] },
      { name: 'twelve projects', n: 12, only: 'previewJudgeBtn', pages: 12, paper: [LETTER[1], LETTER[0]] },
      { name: 'three projects', n: 3, only: 'previewResultsBtn', pages: 1 },
      { name: 'forty projects (Project column wide enough to keep a name on one line: 2 pages, was 3)', n: 40, only: 'previewResultsBtn', pages: 2 },
      { name: 'a tracker with judging', n: 3, only: 'previewBoardBtn', pages: 1 },
    ],
  },
  {
    // 092 (AI-110): three sheets, each built by its own Print button into #printArea, a Preview button in front of each
    n: '092', file: '092-fluency-timing-sheet.html', piece: '.pk-sheet', paper: LETTER, several: true,
    buttons: [
      { preview: 'previewTeacherBtn', print: 'printTeacherBtn', what: ' teacher copy', label: 'Preview teacher copy' },
      { preview: 'previewStudentBtn', print: 'printStudentBtn', what: ' student copy', label: 'Preview student copy' },
      { preview: 'previewRecordBtn', print: 'printRecordBtn', what: ' record sheet', label: 'Preview record sheet' },
    ],
    store: s => s.set ? [['ft_settings_v1', JSON.stringify(s.set)]] : [],
    after: async (page, s) => {
      if (!s.paste) return;
      await page.check('#srcPaste');
      if (s.text) await page.fill('#pasteText', s.text);
    },
    off: { paste: true, buttons: ['previewTeacherBtn', 'previewStudentBtn'] },
    states: [
      { name: 'a first visit', set: null, pages: [1, 1, 1] },
      { name: 'grade 8, 8 words a line', set: { id: 'g8-debate', grade: '8', perLine: 8, seconds: 60 }, pages: [1, 1, 1] },
      { name: 'grade 7, 12 words a line', set: { id: 'g7-substitute', grade: 'all', perLine: 12, seconds: 60 }, pages: [1, 1, 1] },
      // WE09 (AI-386): the longest band passage, 346 words at 8 a line, is the closed-up teacher copy and still one page
      { name: 'grades 9-10, the longest passage, 8 words a line', set: { id: 'g9-ice-line', grade: '9', perLine: 8, seconds: 60 }, pages: [1, 1, 1] },
      { name: 'grades 11-12, 8 words a line', set: { id: 'g11-workshop', grade: '11', perLine: 8, seconds: 60 }, pages: [1, 1, 1] },
      // a pasted passage of 600 words runs on: its count is the PDF's, not pinned
      { name: 'a pasted passage of 600 words', paste: true, text: Array.from({ length: 60 }, (_, i) => `Made-up sentence number ${i + 1} has exactly ten words in it.`).join(' '), pages: [null, null, 1] },
    ],
  },
  {
    // 097 (AI-120): the wall chart on landscape Letter and the job slips eight to a portrait page, each with its Preview
    n: '097', file: '097-class-jobs-chart.html', paper: LETTER, several: true,
    buttons: [
      { preview: 'previewChartBtn', print: 'printChartBtn', what: ' wall chart', label: 'Preview wall chart', piece: '.cjc-job' },
      { preview: 'previewSlipsBtn', print: 'printSlipsBtn', what: ' job slips', label: 'Preview job slips', piece: '.cjc-slip' },
      { preview: 'previewCardsBtn', print: 'printCardsBtn', what: ' job cards', label: 'Preview job cards', piece: '.cjc-card' },
    ],
    store: s => [['cjc_v1', JSON.stringify({ v: 1, data: { v: 1, current: 'Invented class', classes: { 'Invented class': cjcClass(s.n, s.jobs, s.drawn) } } })]],
    states: [
      { name: 'six jobs, no week drawn yet', n: 6, jobs: 6, drawn: false, only: 'previewChartBtn', pages: 1, paper: [LETTER[1], LETTER[0]] },
      { name: 'six jobs for six students', n: 6, jobs: 6, drawn: true, only: 'previewChartBtn', pages: 1, paper: [LETTER[1], LETTER[0]] },
      { name: 'twenty long jobs for thirty students', n: 30, jobs: 20, drawn: true, only: 'previewChartBtn', pages: 1, paper: [LETTER[1], LETTER[0]] },
      { name: 'six students', n: 6, jobs: 6, drawn: true, only: 'previewSlipsBtn', pages: 1 },
      { name: 'thirty students, twenty-five with a job', n: 30, jobs: 20, drawn: true, only: 'previewSlipsBtn', pages: 4 },
      { name: 'six jobs as cards, four to a page', n: 6, jobs: 6, drawn: true, only: 'previewCardsBtn', pages: 2 },
      { name: 'twenty jobs as cards', n: 30, jobs: 20, drawn: true, only: 'previewCardsBtn', pages: 5 },
    ],
  },
  {
    // 093 (AI-116): landscape Letter; the student sheet (blank or sources filled in) and the teacher key, each with its Preview
    n: '093', file: '093-source-corroboration-matrix.html', piece: '.scm-sheet tbody tr:not([aria-hidden])', paper: [LETTER[1], LETTER[0]], several: true,
    buttons: [
      { preview: 'previewSheetBtn', print: 'printSheetBtn', what: ' student sheet', label: 'Preview student sheet' },
      { preview: 'previewKeyBtn', print: 'printKeyBtn', what: ' teacher key', label: 'Preview teacher key' },
    ],
    store: s => s.doc ? [['scm:list', JSON.stringify([s.doc.name])], ['scm:current', s.doc.name], ['scm:data:' + s.doc.name, JSON.stringify(s.doc)]] : [],
    states: [
      // a first visit has no example, so no key: its buttons are off; the example's key runs to two pages
      { name: 'a first visit (the blank grid)', doc: null, pages: [1, 0] },
      { name: 'the example, Academic, sources filled in', doc: scmExample({}), pages: [1, 2] },
      { name: 'the example, Honors, blank', doc: scmExample({ level: 'honors', prefill: 'blank' }), pages: [1, 2] },
      { name: 'the example, Honors GT, sources filled in', doc: scmExample({ level: 'gt' }), pages: [1, 2] },
      { name: 'six long sources, Academic', doc: SCM_SIX, pages: [1, 0] },
      { name: 'six long sources, Honors GT, blank', doc: { ...SCM_SIX, level: 'gt', prefill: 'blank' }, pages: [1, 0] },
    ],
  },
  {
    // 096 (AI-119): landscape Letter; up to four civilizations a page, so 3 or 4 on one page and 5 to 7 on two
    n: '096', file: '096-civilization-comparison-chart.html', piece: '.ccc-sheet tbody tr', paper: [LETTER[1], LETTER[0]],
    buttons: ONE,
    store: s => s.settings ? [['ccc:settings', JSON.stringify(s.settings)]] : [],
    states: [
      { name: 'a first visit (all seven, blank)', settings: null, pages: [2] },
      { name: 'four civilizations, blank', settings: { civs: ['sumer', 'egypt', 'greece', 'rome'], print: 'blank' }, pages: [1] },
      { name: 'four civilizations, filled', settings: { civs: ['sumer', 'egypt', 'greece', 'rome'], print: 'filled' }, pages: [1] },
      { name: 'three civilizations, filled', settings: { civs: ['indus', 'china', 'maya'], print: 'filled' }, pages: [1] },
      { name: 'all seven, filled', settings: { civs: ['sumer', 'egypt', 'indus', 'china', 'greece', 'rome', 'maya'], print: 'filled' }, pages: [2] },
    ],
  },
  {
    // 094 (AI-117): the cards (PrintKit.renderCards '4x3' and a key page) and the sort sheet (a table and the key), each built by its own Print button, a Preview button in front of each
    n: '094', file: '094-primary-secondary-sort.html', piece: '.pss-card, .pss-sheet tr', paper: LETTER, several: true,
    buttons: [
      { preview: 'previewCardsBtn', print: 'printCardsBtn', what: ' cards', label: 'Preview cards' },
      { preview: 'previewSortBtn', print: 'printSortBtn', what: ' sort sheet', label: 'Preview sort sheet' },
    ],
    store: s => s.set ? [['pss_settings_v1', JSON.stringify(s.set)]] : [],
    states: [
      { name: 'every topic, no depends cards', set: { topic: '', depends: false, seed: 4821 }, pages: [4, 2] },
      { name: 'every topic with the depends cards', set: { topic: '', depends: true, seed: 4821 }, pages: [4, 2] },
      { name: 'one topic', set: { topic: 'colonial', depends: false, seed: 99 }, pages: [2, 2] },
    ],
  },
  {
    // 118 (AI-180, AI-429): the cards (PrintKit.renderCards { cols: 4, perPage: 28 }: a page of fronts, then the backs with each row mirrored),
    // the scenario sheet (a table and the key), the founding words, the seven articles, the branches board (a sheet and its key) and the sort sheets (two sheets, two keys), each built by its own Print button, a Preview button in front of each
    n: '118', file: '118-constitution-cards.html', piece: '.cc-card, .cc-sheet tr, .cc-tcard, .cc-sheet .bank2 div, .caseset', paper: LETTER, several: true,
    buttons: [
      { preview: 'previewCardsBtn', print: 'printCardsBtn', what: ' cards', label: 'Preview cards' },
      { preview: 'previewSheetBtn', print: 'printSheetBtn', what: ' scenario sheet', label: 'Preview scenario sheet' },
      { preview: 'previewWordsBtn', print: 'printWordsBtn', what: ' words', label: 'Preview the words' },
      { preview: 'previewCaseCardsBtn', print: 'printCaseCardsBtn', what: ' case cards', label: 'Preview the case cards' },
      { preview: 'previewCaseSheetBtn', print: 'printCaseSheetBtn', what: ' matching sheet', label: 'Preview the matching sheet' },
      { preview: 'previewArticlesBtn', print: 'printArticlesBtn', what: ' articles', label: 'Preview the articles' },
      { preview: 'previewBoardBtn', print: 'printBoardBtn', what: ' branches board', label: 'Preview the branches board' },
      { preview: 'previewSortsBtn', print: 'printSortsBtn', what: ' sort sheets', label: 'Preview the sort sheets' },
    ],
    store: s => [['cc_settings_v1', JSON.stringify(s.set)]],
    states: [
      { name: 'all 27', set: { scope: 'all', mode: 'which', seed: 4821 }, pages: [2, 2, 1, 6, 2, 1, 2, 4] },
      { name: 'rights and voting', set: { scope: 'rights', mode: 'which', seed: 4821 }, pages: [2, 2, 1, 6, 2, 1, 2, 4] },
      { name: 'the Bill of Rights', set: { scope: 'bor', mode: 'which', seed: 99 }, pages: [2, 2, 1, 6, 2, 1, 2, 4] },
    ],
  },
  {
    // 120 (AI-189): one organizer, a .pk-page, or two .pk-half copies of it for two to a page; blank copies
    // put writing lines where the items were. The named save is fed in as go_list_v1 / go_data_v1:.
    n: '120', file: '120-graphic-organizer-maker.html', piece: '.go-sheet', paper: LETTER,
    store: s => [['go_list_v1', JSON.stringify(['P'])], ['go_current_v1', 'P'], ['go_data_v1:P', JSON.stringify(s.doc)]],
    after: async page => { await page.waitForSelector('body[data-ready="yes"]'); },
    states: [
      { name: 'a blank Venn diagram', doc: { v: 1, type: 'venn', title: 'Frogs and toads', count: 0, headings: { a: 'Frogs', b: 'Toads', c: 'Both' }, items: { left: '', both: '', right: '' }, showTitleLines: true, paper: 'letter', perPage: 1, mode: 'blank' }, pages: 1 },
      { name: 'a KWL chart, two to a page', doc: { v: 1, type: 'kwl', title: 'Ancient Egypt', count: 0, headings: { k: 'K', w: 'W', l: 'L' }, items: { k: 'The Nile', w: 'Pyramids?', l: '' }, showTitleLines: true, paper: 'letter', perPage: 2, mode: 'filled' }, pages: 1 },
      { name: 'a twelve-row T-chart, blank, two to a page', doc: { v: 1, type: 'tchart', title: 'Pros and cons', count: 12, headings: { a: 'Pros', b: 'Cons' }, items: {}, showTitleLines: true, paper: 'letter', perPage: 2, mode: 'blank' }, pages: 1 },
    ],
  },
  {
    // 130 (AI-202): a poster or an organizer per .pk-page, the five or the one picked in #printWhich, each built by its own
    // Print button with a Preview button in front; nothing is stored, so `after` picks the structures. AI-212 added the
    // passage worksheet and its key (a passage per item, running on; its page count is left unpinned, it moves with the font)
    n: '130', file: '130-text-structure-toolkit.html', piece: '.tst-sheet', paper: LETTER, several: true,
    buttons: [
      { preview: 'previewPostersBtn', print: 'printPostersBtn', what: ' posters', label: 'Preview posters' },
      { preview: 'previewOrgsBtn', print: 'printOrgsBtn', what: ' organizers', label: 'Preview organizers' },
      { preview: 'previewSheetBtn', print: 'printSheetBtn', what: ' worksheet and key', label: 'Preview worksheet', piece: '.tst-ws-items > li' },
    ],
    store: () => [],
    after: async (page, s) => {
      await page.waitForSelector('body[data-ready="yes"]');
      if (s.which) await page.selectOption('#printWhich', s.which);
    },
    states: [
      { name: 'all five structures', which: '', pages: [5, 5, null] },
      { name: 'compare and contrast only', which: 'compare-contrast', pages: [1, 1, null] },
    ],
  },
  {
    // 131 (AI-203): the worksheet and its answer key, each a .pk-page (a long worksheet runs on), built by Print on the
    // Worksheet tab; the stored settings open that tab and pick the routine and the length
    n: '131', file: '131-sentence-combining.html', piece: '.sc-sheet', paper: LETTER,
    buttons: [{ preview: 'previewBtn', print: 'printBtn', what: ' worksheet', label: 'Preview pages', tab: '#tab-sheet' }],
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewBtn, onPrint: printSheet \}\)/],
    store: s => s.settings ? [['sc_settings_v1', JSON.stringify(s.settings)]] : [],
    states: [
      { name: 'a first visit (eight combining sets)', settings: null, pages: [3] },
      { name: 'twelve sentences to name', settings: { tab: 'sheet', sheetKind: 'types', sheetCount: '12' }, pages: [3] },
      { name: 'four grade-6 compound sets', settings: { tab: 'sheet', sheetKind: 'combine', combine: 'compound', grade: '6', sheetCount: '8' }, pages: [2] },
    ],
  },
  {
    // 132 (AI-215): two sheets in one #printArea on the Print tab, each built by its own Print button with a Preview
    // button in front: the worksheet and its key (portrait, two pages) and the month planning calendar (landscape,
    // one page). The calendar follows the real clock (it starts today), and is one page in every month.
    n: '132', file: '132-mentor-sentence.html', piece: '.ms-sheet', paper: LETTER, calls: 2,
    buttons: [
      { preview: 'previewSheetBtn', print: 'printSheetBtn', what: ' worksheet', label: 'Preview worksheet', tab: '#tab-print' },
      { preview: 'previewCalBtn', print: 'printCalBtn', what: ' calendar', label: 'Preview calendar', tab: '#tab-print' },
    ],
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewSheetBtn, onPrint: printSheet \}\)/, /PrintKit\.preview\(\{ trigger: els\.previewCalBtn, onPrint: printCalendar \}\)/],
    store: s => s.settings ? [['ms_settings_v1', JSON.stringify(s.settings)]] : [],
    states: [
      { name: 'the first sentence', settings: { tab: 'print', craft: '', grade: '' }, pages: 2, only: 'previewSheetBtn' },
      { name: 'ten lines on A4', settings: { tab: 'print', craft: '', grade: '', lines: 10, paper: 'a4' }, pages: 2, paper: ['793.701px', '1122.52px'], only: 'previewSheetBtn' },
      { name: 'this month, every craft', settings: { tab: 'print', craft: '', grade: '' }, pages: 1, paper: [LETTER[1], LETTER[0]], only: 'previewCalBtn' },
      { name: 'this month, appositives only', settings: { tab: 'print', craft: 'appositive', grade: '' }, pages: 1, paper: [LETTER[1], LETTER[0]], only: 'previewCalBtn' },
    ],
  },
  {
    // 133 (AI-206): the worksheet (the ten devices, then the sentences; a long one runs on) and its answer key, each a
    // .pk-page, built by Print on the Worksheet tab; the stored settings open that tab and set the filters and the length.
    // AI-216: the second button, the device posters (one .fll-poster page each, whatever the Device and Grade filters say; WE06: one per device in the Device set, 21 by default)
    n: '133', file: '133-figurative-language-lab.html', piece: '.fll-sheet', paper: LETTER, calls: 2,
    buttons: [
      { preview: 'previewBtn', print: 'printBtn', what: ' worksheet', label: 'Preview pages', tab: '#tab-sheet' },
      { preview: 'posterPreviewBtn', print: 'posterPrintBtn', what: ' posters', label: 'Preview posters', tab: '#tab-sheet', piece: '.fll-poster' },
    ],
    wiring: [
      /PrintKit\.preview\(\{ trigger: els\.previewBtn, onPrint: printSheet \}\)/,
      /PrintKit\.preview\(\{ trigger: els\.posterPreviewBtn, onPrint: printPosters, title: 'Poster preview' \}\)/,
    ],
    store: s => s.settings ? [['fll_settings_v1', JSON.stringify(s.settings)]] : [],
    states: [
      { name: 'a first visit (eight sentences)', settings: null, pages: [2, 21] },
      // twenty in the mixed order (AI-216) run to 3 pages in Noto Sans and 4 in DejaVu Sans, the PDF agreeing; not pinned
      { name: 'twenty sentences', settings: { tab: 'sheet', sheetCount: '20' }, pages: [null, 21] },
      { name: 'the four grade-8 idioms', settings: { tab: 'sheet', device: 'idiom', grade: '8', sheetCount: '8' }, pages: [2, 21] },
    ],
  },
  {
    // 135 (AI-220): the worksheet (the five clue types, then the sentences with three answer lines each; a long one runs
    // on) and its answer key, each a .pk-page, built by Print on the Worksheet tab; the stored settings set the filters.
    n: '135', file: '135-context-clues-practice.html', piece: '.cc-sheet', paper: LETTER,
    buttons: [{ preview: 'previewBtn', print: 'printBtn', what: ' worksheet', label: 'Preview pages', tab: '#tab-sheet' }],
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewBtn, onPrint: printSheet \}\)/],
    store: s => s.settings ? [['ccp_settings_v1', JSON.stringify(s.settings)]] : [],
    states: [
      { name: 'a first visit (six sentences)', settings: null, pages: 2 },
      { name: 'the eight antonym rows', settings: { tab: 'sheet', type: 'antonym', grade: '', sheetCount: '8' }, pages: null },
      { name: 'the two grade-8 inference rows', settings: { tab: 'sheet', type: 'inference', grade: '8', sheetCount: '6' }, pages: 2 },
    ],
  },
  {
    // 136 (AI-221): one Preview and one Print button on the Print tab; for the chosen sort and grade, any of the cut-apart
    // cards (renderCards on the 2x4 preset, numbered), the one-page sort mat and the key table, each a .pk-page. The key's
    // length moves with the font, so only the cards alone are pinned; the rest are held to Chromium's PDF
    n: '136', file: '136-reading-sorts.html', piece: '.rs-pcard, .rs-band, .rs-key tbody tr:not([aria-hidden])', paper: LETTER,
    buttons: [{ preview: 'previewBtn', print: 'printBtn', what: ' cards, mat and key', label: 'Preview pages', tab: '#tab-print' }],
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewBtn, onPrint: printSheet \}\)/],
    store: s => [['rs_settings_v1', JSON.stringify(Object.assign({ tab: 'print' }, s.settings))]],
    states: [
      { name: 'topic, plot or theme: cards, mat and key', settings: { sort: 'theme' }, pages: [null] },
      { name: 'point of view: cards, mat and key', settings: { sort: 'pov' }, pages: [null] },
      { name: 'author\'s purpose, grade 8: the mat and key', settings: { sort: 'purpose', grade: '8', cards: false }, pages: [null] },
      { name: 'point of view: the cards alone', settings: { sort: 'pov', mat: false, key: false }, pages: [4] },
    ],
  },
  {
    // 134 (AI-209): one Preview and one Print button whose piece is the tab that is showing; five portrait pieces here
    // (household cards two to a page, the 16-card deck on the 2x4 preset, the price sheet, the debrief, the key) and the
    // landscape ledger in the entry after. The key's count is left unpinned: it runs to 3 or 4 pages by the font.
    n: '134', file: '134-economy-classroom-sim.html', piece: '.ecs-hh', paper: LETTER,
    buttons: [
      { preview: 'previewBtn', print: 'printBtn', what: ' household cards', tab: '[data-tab="households"]', piece: '.ecs-hh' },
      { preview: 'previewBtn', print: 'printBtn', what: ' event deck', tab: '[data-tab="events"]', piece: '.ecs-ev' },
      { preview: 'previewBtn', print: 'printBtn', what: ' price sheet', tab: '[data-tab="prices"]', piece: '.ecs-prices tbody tr:not([aria-hidden])' },
      { preview: 'previewBtn', print: 'printBtn', what: ' debrief', tab: '[data-tab="debrief"]', piece: '.ecs-q' },
      { preview: 'previewBtn', print: 'printBtn', what: ' teacher key', tab: '[data-tab="key"]', piece: '.ecs-keytable tbody tr:not([aria-hidden])' },
    ],
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewBtn, title: TABS\[S\.tab\], onPrint: function \(\) \{ els\.printBtn\.click\(\); \} \}\)/],
    store: s => [['ecs_settings_v1', JSON.stringify({ n: s.n, seed: 5, mode: 'deal' })]],
    states: [
      { name: 'eight households', n: 8, pages: [4, 2, 1, 1, 0] },
      { name: 'thirty-two households', n: 32, pages: [16, 2, 1, 1, 0] },
    ],
  },
  {
    // 134's teacher ledger: landscape, households down and the four months across, a table that runs on with its header
    n: '134', file: '134-economy-classroom-sim.html', piece: '.ecs-ledger tbody tr:not([aria-hidden])', paper: [LETTER[1], LETTER[0]],
    buttons: [{ preview: 'previewBtn', print: 'printBtn', what: ' teacher ledger', tab: '[data-tab="ledger"]' }],
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewBtn, title: TABS\[S\.tab\], onPrint: function \(\) \{ els\.printBtn\.click\(\); \} \}\)/],
    store: s => [['ecs_settings_v1', JSON.stringify({ n: s.n, seed: 5, mode: 'deal' })]],
    states: [
      { name: 'eight households', n: 8, pages: 1 },
      { name: 'thirty-two households', n: 32, pages: 2 },
    ],
  },
  {
    // 121 (AI-191): one .pk-page, the results (device, trials, sentence, chart, table) or a blank tally sheet. The settings are
    // stored; the run is not, so each state presses the run buttons (a seeded run, so the chart and table are the same each time).
    n: '121', file: '121-probability-lab.html', printBlock: true, piece: '.pl-sheet', paper: LETTER,
    store: s => [['plab_settings_v1', JSON.stringify(s.set)]],
    after: async (page, s) => {
      await page.waitForSelector('body[data-ready="yes"]');
      for (const n of s.runs || []) await page.click(`[data-run="${n}"]`);
    },
    states: [
      { name: 'the coin, no trials yet', set: { kind: 'coin' }, pages: 1 },
      { name: 'two dice after 1,000 trials', set: { kind: 'twodice', seeded: true, seed: 121 }, runs: [1000], pages: 1 },
      { name: 'a 12-section spinner after 1,000 trials', set: { kind: 'spinner', sectors: 12, seeded: true, seed: 5 }, runs: [1000], pages: 1 },
      { name: 'a blank tally sheet for two dice', set: { kind: 'twodice', printWhat: 'tally' }, pages: 1 },
      { name: 'a blank tally sheet for a 12-section spinner', set: { kind: 'spinner', sectors: 12, printWhat: 'tally' }, pages: 1 },
    ],
  },
  {
    // 122 (AI-192): one .pk-page, the problem, the picture and the steps when shown; or three empty boxes.
    // The open diagram is fed in as tapes_working_v1; the steps and the print choice are never stored.
    n: '122', file: '122-tape-diagram-builder.html', piece: '.td-page', paper: LETTER, calls: 2,
    // WM25: the diagram's preview, and the worksheet's own (its sheet is built by the worksheet button, so it has its own Print)
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewBtn, onPrint: printSheet \}\)/, /PrintKit\.preview\(\{ trigger: els\.sheetPreviewBtn, /],
    store: s => [['tapes_working_v1', JSON.stringify(s.doc)]],
    after: async (page, s) => {
      await page.waitForSelector('body[data-ready="yes"]');
      if (s.steps) await page.click('#stepsBtn');
      if (s.blank) await page.check('#modeBlank');
    },
    states: [
      { name: 'the ratio diagram', doc: RATIO_122, pages: 1 },
      { name: 'the ratio diagram with its steps', doc: RATIO_122, steps: true, pages: 1 },
      { name: 'a blank sheet', doc: RATIO_122, blank: true, pages: 1 },
    ],
  },
  {
    // 125 (AI-196): the measure-and-draw sheet and its key, one SVG per page the size of the kit's printable area in
    // inches, each built by its own Print button into #printArea, a Preview button in front of each. The sheet's
    // options are fed in as angle_settings_v1; the page count comes from the seeded layout (four pages for 8 and 8).
    n: '125', file: '125-protractor-angle-maker.html', piece: '.pa-page', paper: LETTER, calls: 2,
    buttons: [
      { preview: 'previewSheetBtn', print: 'printSheetBtn', what: ' sheet', label: 'Preview pages' },
      { preview: 'previewKeyBtn', print: 'printKeyBtn', what: ' key', label: 'Preview key' },
    ],
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewSheetBtn, onPrint: function \(\) \{ printWhat\(false\); \} \}\)/,
             /PrintKit\.preview\(\{ trigger: els\.previewKeyBtn, onPrint: function \(\) \{ printWhat\(true\); \} \}\)/],
    store: s => [['angle_settings_v1', JSON.stringify({ type: 'acute', snap: 1, nMeasure: s.m, nDraw: s.d, kinds: ['acute', 'right', 'obtuse'], seed: s.seed, lock: true, paper: s.paper125 || 'letter' })]],
    after: async page => { await page.waitForSelector('body[data-ready="yes"]'); await page.click('#modeSheet'); },
    states: [
      { name: 'four and four', m: 4, d: 4, seed: '7', pages: 2 },
      { name: 'six and six', m: 6, d: 6, seed: '99', pages: 3 },
      { name: 'eight and eight', m: 8, d: 8, seed: '4242', pages: 4 },
    ],
  },
  {
    // 123 (AI-194): the weekly sheet (a table, 32 students to a page) or today's lunch count (one half sheet).
    n: '123', file: '123-attendance-lunch-count.html', piece: '.alc-page', paper: LETTER,
    store: s => [['alc_v1', JSON.stringify({ v: 1, data: ALC_123(s.students) })]],
    after: async (page, s) => {
      await page.waitForSelector('body[data-ready="yes"]');
      await page.fill('#dateInput', '2026-12-02'); await page.dispatchEvent('#dateInput', 'change');
      await page.click('#tabPrint');
      if (s.lunch) await page.check('#modeLunch');
    },
    states: [
      { name: 'the weekly sheet for 28 students', students: 28, pages: 1 },
      { name: 'the weekly sheet for 40 students, two pages', students: 40, pages: 2 },
      { name: "today's lunch count, half a sheet", students: 28, lunch: true, pages: 1 },
    ],
  },
  {
    // 129 (AI-200): one .pk-page, a climograph or a population pyramid (the pasted data, or the blank sheet to plot). The page
    // keeps what is on it in cpb_current_v1, so each state feeds that key: a sample's own text through CpbSamples.
    n: '129', file: '129-climograph-pyramid-builder.html', piece: '.cpb-sheet', paper: LETTER,
    store: s => [['cpb_current_v1', JSON.stringify(s.cur)]],
    after: async page => { await page.waitForSelector('body[data-ready="yes"]'); },
    states: [
      { name: 'a blank climograph', cur: { kind: 'climograph', blank: true, blankC: { lo: -10, hi: 40, precip: 300 } }, pages: 1 },
      { name: 'a blank pyramid', cur: { kind: 'pyramid', blank: true, blankP: { axis: 5 } }, pages: 1 },
      { name: 'Miami\'s climograph with a long source line', cur: { kind: 'climograph', texts: { climograph: 'Month\tT\tP\n1\t68.6\t1.83\n2\t70.7\t2.15\n3\t73.1\t2.46\n4\t76.7\t3.36\n5\t80.1\t6.32\n6\t82.8\t10.51\n7\t84.1\t7.36\n8\t84.2\t9.58\n9\t83\t10.22\n10\t80.1\t7.65\n11\t74.8\t3.53\n12\t71.2\t2.44' }, clim: { title: 'Miami', tempUnit: 'F', precipUnit: 'in', south: false, dry: '2.4', source: 'NOAA NCEI, 1991-2020 U.S. Climate Normals, Miami Intl Airport, station USW00012839. A deliberately long source line that wraps on to a second and a third line of the picture.' } }, pages: 1 },
      { name: 'a pyramid of counts with a caption', cur: { kind: 'pyramid', texts: { pyramid: 'Age\tM\tF\n0-4\t30\t28\n5-9\t29\t27\n10-14\t25\t26\n15-19\t22\t21\n20-24\t20\t20\n25-29\t18\t19\n30-34\t15\t16\n35-39\t12\t13\n40-44\t10\t11\n45-49\t8\t9\n50-54\t6\t7\n55-59\t5\t6\n60-64\t4\t5\n65-69\t3\t4\n70-74\t2\t3\n75-79\t1\t2\n80+\t1\t2' }, pyr: { title: 'Invented sample', left: 'Male', right: 'Female', type: 'counts', show: 'percent', shape: 'growing quickly', source: 'Invented numbers for a test.' } }, pages: 1 },
    ],
  },
  {
    // 099 (AI-122): portrait Letter; the worksheet, and the answer key on a second page when ticked. The table is never
    // stored, so each state feeds its inputs through the page's own box.
    n: '099', file: '099-function-machine.html', printBlock: true, piece: '.fm-sheet tbody tr', paper: LETTER,
    buttons: [{ preview: 'previewBtn', print: 'printBtn', what: '' }],
    store: s => [['fmach:settings', JSON.stringify({ level: s.level, key: s.key })]],
    after: async (page, s) => {
      await page.fill('#seedInput', '4'); await page.dispatchEvent('#seedInput', 'change');
      for (const x of s.xs) { await page.fill('#xInput', String(x)); await page.press('#xInput', 'Enter'); }
    },
    states: [
      { name: 'four rows, level 2, with the key', level: 2, key: true, xs: [0, 1, 2, 5], pages: [2] },
      { name: 'four rows, level 2, no key', level: 2, key: false, xs: [0, 1, 2, 5], pages: [1] },
      { name: 'ten rows, level 3, with the key', level: 3, key: true, xs: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], pages: [2] },
      { name: 'one row, level 4, with the key', level: 4, key: true, xs: [4], pages: [2] },
    ],
  },
  {
    // 101 (AI-124): portrait Letter; the tab that is showing, as it shows. The sieve's step and Hide the
    // products are never stored, so each state presses them on the page.
    n: '101', file: '101-factor-trees-charts.html', piece: '.fc-sheet', paper: LETTER,
    buttons: [{ preview: 'previewBtn', print: 'printBtn', what: '' }],
    store: s => [['numkit:settings', JSON.stringify(s.settings)]],
    after: async (page, s) => {
      for (let i = 0; i < (s.steps || 0); i++) await page.click('#stepBtn');
      if (s.hide) await page.click('#hideBtn');
    },
    states: [
      { name: 'factor tree of 9,240', settings: { tab: 'tree', n: 9240, mode: 'show' }, pages: [1] },
      { name: 'GCF and LCM of 36 and 48', settings: { tab: 'gcf', a: 36, b: 48 }, pages: [1] },
      { name: 'hundreds chart, five steps into the sieve, multiples of 7', settings: { tab: 'hundred', mult: 7 }, steps: 5, pages: [1] },
      { name: 'multiplication chart 15 x 15, products hidden', settings: { tab: 'mul', size: 15 }, hide: true, pages: [1] },
    ],
  },
  {
    // 098 (AI-121): portrait Letter; the worksheet is twelve problems to a page (13 to 16 split evenly over two),
    // the key one page; both buttons live on the Worksheet tab
    n: '098', file: '098-pythagorean-explorer.html', printBlock: true, piece: '.pt-grid > li, .pt-key > li', paper: LETTER, calls: 2,
    buttons: [
      { preview: 'previewSheetBtn', print: 'printSheetBtn', what: ' worksheet', label: 'Preview worksheet', tab: '#tabSheet' },
      { preview: 'previewKeyBtn', print: 'printKeyBtn', what: ' key', label: 'Preview key', tab: '#tabSheet' },
    ],
    wiring: [
      /PrintKit\.preview\(\{ trigger: els\.previewSheetBtn, onPrint: function \(\) \{ printIt\('sheet'\); \} \}\)/,
      /PrintKit\.preview\(\{ trigger: els\.previewKeyBtn, onPrint: function \(\) \{ printIt\('key'\); \} \}\)/,
    ],
    store: s => s.settings ? [['pyth:settings', JSON.stringify(s.settings)]] : [],
    states: [
      { name: 'a first visit (twelve problems)', settings: null, pages: [1, 1] },
      { name: 'six whole-number problems', settings: { locked: true, seed: 31, count: 6, kinds: ['hyp-triple', 'leg-triple'] }, pages: [1, 1] },
      { name: 'thirteen nearest-tenth problems', settings: { locked: true, seed: 913, count: 13, kinds: ['hyp-tenth', 'leg-tenth'] }, pages: [2, 1] },
      { name: 'sixteen problems of every kind', settings: { locked: true, seed: 2026, count: 16, kinds: ['hyp-triple', 'leg-triple', 'hyp-tenth', 'leg-tenth'] }, pages: [2, 1] },
      // WM16 (AI-468): a sheet with a new kind has taller cards, nine to a page, split evenly
      { name: 'nine problems: converse, distance, special', settings: { locked: true, seed: 11, count: 9, kinds: ['converse', 'distance', 'special'] }, pages: [1, 1] },
      { name: 'twelve problems: converse, distance, special', settings: { locked: true, seed: 12, count: 12, kinds: ['converse', 'distance', 'special'] }, pages: [2, 1] },
      { name: 'sixteen problems of all eight kinds', settings: { locked: true, seed: 2027, count: 16, kinds: ['hyp-triple', 'leg-triple', 'hyp-tenth', 'leg-tenth', 'converse', 'distance', 'context', 'special'] }, pages: [2, 1] },
      { name: 'six word problems', settings: { locked: true, seed: 13, count: 6, kinds: ['context'] }, pages: [1, 1] },
      { name: 'ten word problems and special triangles', settings: { locked: true, seed: 14, count: 10, kinds: ['context', 'special'] }, pages: [2, 1] },
    ],
  },
  {
    // 100 (AI-123): portrait Letter, one page either way: this view (the equation, the grids and the bar)
    // or six blank grids, each button with its own preview. The numbers come from pbg:settings.
    n: '100', file: '100-percent-bar-grid.html', piece: '.pbg-sheet figure, .pbg-sheet svg.mon-svg', paper: LETTER, calls: 2,
    buttons: [
      { preview: 'previewBtn', print: 'printBtn', what: ' this view', label: 'Preview this view' },
      { preview: 'previewBlankBtn', print: 'printBlankBtn', what: ' blank grids', label: 'Preview blank grids' },
    ],
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewBtn, onPrint: function \(\) \{ printSheet\('view'\); \}, onClose: function \(\) \{ built = false; \} \}\)/,
      /PrintKit\.preview\(\{ trigger: els\.previewBlankBtn, onPrint: function \(\) \{ printSheet\('blank'\); \}, onClose: function \(\) \{ built = false; \} \}\)/],
    store: s => [['pbg:settings', JSON.stringify(s.settings)]],
    states: [
      { name: 'percent of, 35% of 80', settings: { tab: 'of', pct: { of: 350, discount: 250, extra: 80 }, whole: 8000 }, pages: [1, 1] },
      { name: 'percent of, 250% (three grids)', settings: { tab: 'of', pct: { of: 2500, discount: 250, extra: 80 }, whole: 8000 }, pages: [1, 1] },
      { name: 'percent change, 30 to 40', settings: { tab: 'change', old: 3000, now: 4000 }, pages: [1, 1] },
      { name: 'discount, 25% off $40', settings: { tab: 'discount', pct: { of: 350, discount: 250, extra: 80 }, price: 4000 }, pages: [1, 1] },
      { name: 'money, 30 years of interest (AI-473)', settings: { tab: 'money', mon: { panel: 'interest', years: 30 } }, pages: [1, 1] },
      { name: 'money, markup and commission (AI-473)', settings: { tab: 'money', mon: { panel: 'markup' } }, pages: [1, 1] },
      { name: 'money, percent error (AI-473)', settings: { tab: 'money', mon: { panel: 'error' } }, pages: [1, 1] },
    ],
  },
  {
    // 105 (AI-130): portrait Letter; the blank STEAL chart (one page), the filled charts (a page per character)
    // and this character's change tracker (eight empty rows when it has none), each with its Preview
    n: '105', file: '105-characterization-organizer.html', piece: '.chz-sheet tbody tr', paper: LETTER, several: true,
    buttons: [
      { preview: 'previewBlankBtn', print: 'printBlankBtn', what: ' blank chart', label: 'Preview blank chart' },
      { preview: 'previewFilledBtn', print: 'printFilledBtn', what: ' filled charts', label: 'Preview filled charts' },
      { preview: 'previewTrackBtn', print: 'printTrackBtn', what: ' tracker', label: 'Preview tracker' },
    ],
    store: s => s.doc ? [['chz:list', JSON.stringify([s.doc.name])], ['chz:current', s.doc.name], ['chz:data:' + s.doc.name, JSON.stringify(s.doc)]] : [],
    states: [
      { name: 'a first visit (one empty character)', doc: null, pages: [1, 1, 1] },
      { name: 'the sample (two characters)', doc: CHZ.sample(), pages: [1, 2, 1] },
      { name: 'six characters, long text, twelve tracker rows', doc: CHZ_SIX, pages: [1, 6, 1] },
    ],
  },
  {
    // 107 (AI-145, G28): the day on one portrait Letter page; a long day steps its type down to stay on one
    n: '107', file: '107-daily-agenda.html', piece: '.da-sheet h1, .da-sheet li', paper: LETTER, dated: true,
    store: (s, now) => s.day ? [['daily-agenda', JSON.stringify({ v: 1, data: { current: dayKey(now), defaults: { className: 'Period 3' }, days: { [dayKey(now)]: s.day } } })]] : [],
    states: [
      { name: 'a first visit', day: null, pages: 1 },
      { name: 'an ordinary day, four items', day: DA_DAY, pages: 1 },
      { name: 'every field at its cap, eight items', day: DA_FULL, pages: 1 },
      ],
    },
    {
    // 108 (AI-146): portrait Letter, one letter home. The pane on screen is the sheet; a usual issue is one page,
    // a long one steps its type down and still runs on to a second page, which the preview shows (never clipped).
    n: '108', file: '108-weekly-newsletter.html', piece: '.nl-sec', paper: LETTER,
    store: s => [['wnb:issues', JSON.stringify({ v: 1, current: '2026-09-14', issues: { '2026-09-14': WNB(s.words) }, template: null })]],
    states: [
      { name: 'a usual week (six sections)', words: 1, pages: 1 },
      { name: 'eight full sections', words: 9, pages: 2 },
    ],
  },
  {
    // 109 (AI-147): portrait Letter; the puzzle and its answer key, each a page; bingo a page per card and the
    // caller's list. Fifteen invented water-cycle words, as smoke-puzzle-maker.mjs types them
    n: '109', file: '109-puzzle-maker-from-a-list.html', piece: '.pm-ws-cell, .pm-cw-cell, .pm-bingo-cell, .pm-clue-list li, .pm-wordlist li, .pm-call-list li', paper: LETTER, several: true,
    buttons: [
      { preview: 'previewPuzzleBtn', print: 'printPuzzleBtn', what: ' puzzle', label: 'Preview puzzle' },
      { preview: 'previewKeyBtn', print: 'printKeyBtn', what: ' answer key', label: 'Preview answer key' },
    ],
    store: s => s.rec ? [['pm:last', JSON.stringify({ v: 1, data: { title: 'The water cycle', seed: null, bingoCount: 4, bingoField: 'term', ...s.rec } })]] : [],
    states: [
      { name: 'a word search of fifteen words', rec: { mode: 'wordsearch', text: WATER.join('\n') }, pages: [1, 1] },
      { name: 'a crossword of fifteen words', rec: { mode: 'crossword', text: WATER.join('\n') }, pages: [1, 1] },
      { name: 'four bingo cards of fifteen words', rec: { mode: 'bingo', text: WATER.join('\n') }, pages: [4, 1] },
      { name: 'twelve bingo cards, the clue on the card', rec: { mode: 'bingo', text: WATER.join('\n'), bingoCount: 12, bingoField: 'definition' }, pages: [12, 1] },
    ],
    off: { name: 'two words', rec: { mode: 'wordsearch', text: 'apple\npear' }, buttons: ['previewPuzzleBtn', 'previewKeyBtn'] },
  },
  {
    // 112 (AI-159, E20): portrait Letter; the form's blank template, the blank TPCASTT sheet and the filled one
    // (the poem and the answers), each with its Preview. A sonnet's template is fourteen lines on one page
    n: '112', file: '112-poetry-toolkit.html', piece: '.pt-sheet tr, .pt-sheet .pt-poem, .pt-marked .pm-row', paper: LETTER, several: true,
    buttons: [
      { preview: 'previewTemplateBtn', print: 'printTemplateBtn', what: ' template', label: 'Preview template' },
      { preview: 'previewBlankBtn', print: 'printBlankBtn', what: ' blank sheet', label: 'Preview blank sheet' },
      { preview: 'previewFilledBtn', print: 'printFilledBtn', what: ' filled sheet', label: 'Preview filled sheet' },
      { preview: 'previewMarkedBtn', print: 'printMarkedBtn', what: ' marked poem', label: 'Preview marked poem' },
    ],
    off: { name: 'no marks yet', doc: null, buttons: ['previewMarkedBtn'] },
    store: s => s.doc ? [['pt:list', JSON.stringify(['Poem'])], ['pt:current', 'Poem'], ['pt:data:Poem', JSON.stringify(s.doc)]] : [],
    states: [
      { name: 'a first visit (an empty haiku)', doc: null, pages: [1, 1, 1, 0] },
      { name: 'a five-line limerick, short answers', doc: { form: 'limerick', title: 'A Made-Up Limerick', lines: ['A line', 'a line', 'a line', 'a line', 'a line'], overrides: {}, analysis: { theme: 'Short.' } }, pages: [1, 1, 1, 0] },
      { name: 'a sonnet with long answers', doc: PT_SONNET, pages: [1, 1, 2, 0] },
      { name: 'a poem with stress marks (WE14)', doc: PT_MARKED, pages: [1, 1, 1, 1] },
    ],
  },
  {
    // 110 (AI-155): landscape Letter, one page: the plane, the slope, the equation and the table as they show.
    // The points are never stored, so every state prints the opening line; Hide is pressed on the page.
    n: '110', file: '110-slope-line-explorer.html', piece: '.sl-sheet tbody tr', paper: [LETTER[1], LETTER[0]],
    buttons: [{ preview: 'previewBtn', print: 'printBtn', what: ' this view', label: 'Preview this view' }],
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewBtn, onPrint: function \(\) \{ printIt\(\); \} \}\)/],
    store: s => s.settings ? [['slope_settings', JSON.stringify(s.settings)]] : [],
    after: async (page, s) => { if (s.hide) await page.click('#hideBtn'); },
    states: [
      { name: 'a first visit, slope-intercept', settings: null, pages: [1] },
      { name: 'standard form, the table from x = 6', settings: { half: false, form: 'standard', start: 6 }, pages: [1] },
      { name: 'point-slope, the equation hidden', settings: { half: true, form: 'point-slope', start: -10 }, hide: true, pages: [1] },
    ],
  },
  {
    // 137 (AI-259): portrait Letter, the worked solution: the start, each step done to both sides and the check.
    // The equation and the steps are never stored, so each state is typed on the page; a one-sided step is never printed.
    n: '137', file: '137-equation-balance.html', printBlock: true, piece: '.eb-sheet li, .eb-sheet .eb-check, .eb-sheet .eb-open', paper: LETTER,
    buttons: [{ preview: 'previewBtn', print: 'printBtn', what: ' the steps', label: 'Preview the steps' }],
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewBtn, onPrint: function \(\) \{ printIt\(\); \} \}\)/],
    store: () => [],
    after: async (page, s) => {
      if (s.load) { await page.fill('#eqInput', s.load); await page.click('#loadBtn'); }
      for (const [o, n] of s.ops || []) {
        const xs = o.endsWith('x');
        if (xs) await page.check('#xToggle'); else await page.uncheck('#xToggle');
        await page.fill('#amountInput', String(n));
        await page.click(`#opsRow [data-op="${xs ? o.slice(0, -1) : o}"]`);
      }
    },
    states: [
      { name: 'a first visit (2x + 3 = 11, no steps)', pages: [1] },
      { name: '5x − 4 = 3x + 8 solved', load: '5x - 4 = 3x + 8', ops: [['subx', 3], ['add', 4], ['div', 2]], pages: [1] },
      { name: 'thirty steps', load: '2x + 3 = 11', ops: [...Array(14)].flatMap(() => [['add', 1], ['sub', 1]]).concat([['sub', 3], ['div', 2]]), pages: [3] },
    ],
  },
  {
    // 111 (AI-158): portrait Letter; the blank organizer (stems on, two or three evidence boxes; one page) and
    // the finished paragraph (marked, then plain), each with its Preview
    n: '111', file: '111-cer-argument-builder.html', piece: '.cer-sheet h3, .cer-sheet .sbox, .cer-sheet .part, .cer-sheet .plain-h, .cer-sheet .plain span', paper: LETTER, several: true,
    buttons: [
      { preview: 'previewBlankBtn', print: 'printBlankBtn', what: ' blank organizer', label: 'Preview blank organizer' },
      { preview: 'previewFilledBtn', print: 'printFilledBtn', what: ' paragraph', label: 'Preview paragraph' },
    ],
    store: s => s.doc ? [['cer:list', JSON.stringify([s.doc.name])], ['cer:current', s.doc.name], ['cer:data:' + s.doc.name, JSON.stringify(s.doc)]] : [],
    after: async (page, s) => { if (s.evidence) await page.selectOption('#blankEvidence', s.evidence); },
    states: [
      { name: 'a first visit (nothing written)', doc: null, pages: [1, 1] },
      { name: 'the sample', doc: CER.sample(), pages: [1, 1] },
      { name: 'three long pieces of evidence, three evidence boxes', doc: CER_LONG, evidence: '3', pages: [1, 2] },
    ],
  },
  {
    // 157 (AI-456, WE03): portrait Letter; the blank organizer (two bodies, one page; five bodies and a reference page, more) and the
    // filled outline, each with its Preview
    n: '157', file: '157-essay-planner.html', piece: '.ep-sheet h3, .ep-sheet .sbox, .ep-sheet .oline', paper: LETTER, several: true,
    wiring: [/PrintKit\.preview\(\{ trigger: previewBtn, onPrint: function \(\) \{ printBtn\.click\(\); \}, onClose: function \(\) \{ built = false; \} \}\)/],
    buttons: [
      { preview: 'previewBlankBtn', print: 'printBlankBtn', what: ' blank organizer', label: 'Preview blank organizer' },
      { preview: 'previewFilledBtn', print: 'printFilledBtn', what: ' outline', label: 'Preview outline' },
    ],
    store: s => s.doc ? [['ep:list', JSON.stringify([s.doc.name])], ['ep:current', s.doc.name], ['ep:data:' + s.doc.name, JSON.stringify(s.doc)]] : [],
    after: async (page, s) => { if (s.bodies) await page.selectOption('#blankBodies', s.bodies); if (s.ref) await page.check('#printRef'); },
    states: [
      { name: 'a first visit (nothing written), two bodies', doc: null, bodies: '2', pages: [1, 1] },
      { name: 'the sample, two bodies', doc: EP.sample(), bodies: '2', pages: [1, 1] },
      { name: 'five long bodies, five blank bodies and the reference page', doc: EP_LONG, bodies: '5', ref: true, pages: [3, 3] },
    ],
  },
  {
    // 161 (AI-482, WE02): portrait Letter; the question sheet (answer lines by depth, no question split, the teacher page left off here) and the
    // teacher sheet, each with its Preview
    n: '161', file: '161-text-dependent-questions.html', piece: '.tdq-sheet h3, .tdq-sheet .tq, .tdq-sheet .trow', paper: LETTER, several: true,
    wiring: [/PrintKit\.preview\(\{ trigger: previewBtn, onPrint: function \(\) \{ printBtn\.click\(\); \}, onClose: function \(\) \{ built = false; \} \}\)/],
    buttons: [
      { preview: 'previewQBtn', print: 'printQBtn', what: ' question sheet', label: 'Preview question sheet' },
      { preview: 'previewTBtn', print: 'printTBtn', what: ' teacher sheet', label: 'Preview teacher sheet' },
    ],
    store: s => s.doc ? [['tdq:list', JSON.stringify([s.doc.name])], ['tdq:current', s.doc.name], ['tdq:data:' + s.doc.name, JSON.stringify(s.doc)]] : [],
    states: [
      { name: 'a first visit (nothing made)', doc: null, pages: [2, 1] },
      { name: 'six questions', doc: TDQ_DOC(6), pages: [2, 1] },
    ],
  },
  {
    // 113 (AI-160): four sheets, each on its own tab with a Preview button in front of its Print, portrait Letter,
    // one page each up to 20 words. A first visit makes a list with Math.random; the seeded states fix the words.
    n: '113', file: '113-spelling-list-builder.html', piece: '.sl-row', paper: LETTER, several: true,
    buttons: [
      { preview: 'previewListBtn', print: 'printListBtn', what: ' word list', label: 'Preview word list', tab: '#tab-list' },
      { preview: 'previewScrambleBtn', print: 'printScrambleBtn', what: ' scramble sheet', label: 'Preview scramble sheet', tab: '#tab-scramble' },
      { preview: 'previewFillBtn', print: 'printFillBtn', what: ' fill-in sheet', label: 'Preview fill-in sheet', tab: '#tab-fill' },
      { preview: 'previewKeyBtn', print: 'printKeyBtn', what: ' answer key', label: 'Preview answer key', tab: '#tab-key' },
    ],
    store: s => s.words ? [['spl_settings', JSON.stringify({ v: 1, data: { pattern: 'misspelled', grade: '8', count: 20, tab: 'list', name: s.title || '', from: '', words: s.words } })]] : [],
    off: { name: 'an empty list', words: [], buttons: ['previewListBtn', 'previewScrambleBtn', 'previewFillBtn', 'previewKeyBtn'] },
    states: [
      { name: 'a first visit (15 words)', words: null, pages: [1, 1, 1, 1] },
      { name: 'ten words of its own', words: ['glimm[e]r', 'w[ea]ther', 'rec[ei]pt', 'b[ou]nce', 'cr[y]pt', 'fl[oa]t', 'ch[ai]n', 'st[ea]m', 'cl[ou]d', 'thr[ea]d'], pages: [1, 1, 1, 1] },
      { name: 'twenty words, a long name', title: 'Week 14: words often misspelled, all twenty of them, for the test on Friday', words: ['bec[au]se', 'se[par]ate', 'to[mo]rrow', 'un[til]', 'li[brar]y', 'pro[bab]ly', 'calen[dar]', 'ne[cess]ary', 'defi[nite]ly', 'emba[rr]ass', 'gove[rnm]ent', 'envir[onm]ent', 'rest[aur]ant', 'w[ei]rd', 'a[ccomm]odate', 'con[sci]entious', 'r[hyth]m', 'mi[llenn]ium', 'privi[lege]', 'o[ccas]ionally'], pages: [1, 1, 1, 1] },
    ],
  },
  {
    // 083 (AI-170): the technique reference poster, portrait Letter, one page in every state. The worksheet and the
    // key keep their own Print buttons with no preview; the poster does not depend on the worksheet, so the example
    // loaded and a first visit print the same sheet.
    n: '083', file: '083-propaganda-analysis-worksheet-generator.html', piece: '.poster-entry', paper: LETTER,
    buttons: [{ preview: 'previewPosterBtn', print: 'printPosterBtn', what: ' poster', label: 'Preview poster' }],
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewPosterBtn, onPrint: printSheet, onClose: function \(\) \{ built = false; \} \}\)/],
    store: s => s.doc ? [['propa:list', JSON.stringify([s.doc.name])], ['propa:current', s.doc.name], ['propa:data:' + s.doc.name, JSON.stringify(s.doc)]] : [],
    states: [
      { name: 'a first visit', doc: null, pages: [1] },
      { name: 'the example loaded', doc: { name: 'I Want YOU (example)', level: 'honors', source: { title: 'I Want YOU for U.S. Army', creator: 'James Montgomery Flagg', date: '1917', origin: 'Library of Congress, Prints and Photographs Division (public domain)', imageDataUrl: '' } }, pages: [1] },
    ],
  },
  {
    // 082 (AI-295, E14 session 3): three sheets in one #printArea, portrait Letter: the list (1-inch margins,
    // through the kit since this session), the one-page "how to cite" chart in the list's style and the one-page
    // credibility checklist (half-inch margins). The chart and the checklist do not depend on the list.
    n: '082', file: '082-citation-generator.html', paper: LETTER, calls: 2,
    buttons: [
      { preview: 'previewListBtn', print: 'printBtn', what: ' list', piece: '#printArea .wc-entry', label: 'Preview list' },
      { preview: 'previewChartBtn', print: 'printChartBtn', what: ' chart', piece: '#printArea tr.cg-row', label: 'Preview chart' },
      { preview: 'previewCheckBtn', print: 'printCheckBtn', what: ' checklist', piece: '#printArea tr.cg-q', label: 'Preview checklist' },
    ],
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewListBtn, onPrint: printList, onClose: function \(\) \{ built = false; \} \}\)/, /PrintKit\.preview\(\{ trigger: previewBtn, onPrint: print, onClose: function \(\) \{ built = false; \} \}\)/],
    store: s => [['citegen:list', JSON.stringify([s.doc.name])], ['citegen:current', s.doc.name], ['citegen:data:' + s.doc.name, JSON.stringify(s.doc)]],
    states: [
      // pages: [list, chart, checklist]
      { name: 'three sources, MLA', doc: { name: 'Bridges', style: 'mla', sources: [
        { id: 'a', type: 'book', fields: { author: 'Example, Sample', title: 'A short history of bridges', publisher: 'Example Press', city: 'Springfield', year: '2015' } },
        { id: 'b', type: 'website', fields: { author: '', title: 'How bridges carry weight', container: 'Example Engineering Library', pubMonth: 'March', pubDay: '4', pubYear: '2021', url: 'https://example.org/bridges' } },
        { id: 'c', type: 'journal', fields: { author: 'Chen, Wei', title: 'Tides and small harbors', container: 'Example Journal of Oceans', volume: '12', issue: '3', year: '2019', pages: '110-125' } }] }, pages: [1, 1, 1] },
      { name: 'thirty annotated sources, APA', doc: { name: 'Long', style: 'apa', annotated: true, sources: Array.from({ length: 30 }, (_, i) => ({ id: 'l' + i, type: 'book',
        fields: { author: 'Author' + String(i).padStart(2, '0') + ', Sam', title: 'A book about rivers and roads, number ' + i, publisher: 'Example Press', year: '2010', annotation: 'What the book covers and how it will be used in the report, in a sentence or two.' } })) },
        // the list's count is 3 under the default fonts and 5 under DejaVu (CI), so it is held only to the PDF's count
        pages: [null, 1, 1] },
      { name: 'Chicago', doc: { name: 'C', style: 'chicago', sources: [{ id: 'a', type: 'book', fields: { author: 'Lee, Sam', title: 'Rivers', publisher: 'Example Press', year: '2001' } }] }, pages: [1, 1, 1] },
    ],
  },
  {
    // 116 (AI-173): portrait Letter; one team board a page (the map and grid, the fleet checklist, a ten-line log) for
    // each of two to four teams, and the call sheet of 20 on one page. The tall maps (South America, Africa) are held
    // to a page by the board's max-height; smoke-coord-battleship.mjs runs every map and step.
    n: '116', file: '116-coordinates-battleship.html', piece: '.cb-sheet h3, .cb-sheet tbody tr', paper: LETTER,
    buttons: [
      { preview: 'previewBoardsBtn', print: 'printBoardsBtn', what: ' team boards', label: 'Preview team boards' },
      { preview: 'previewCallsBtn', print: 'printCallsBtn', what: ' call sheet', label: 'Preview call sheet' },
    ],
    wiring: [
      /PrintKit\.preview\(\{ trigger: previewBtn, onPrint: \(\) => \{ printBtn\.click\(\); \} \}\)/,
      /wirePrint\(\$\('previewBoardsBtn'\), 'boards', \$\('printBoardsBtn'\)\);\s*wirePrint\(\$\('previewCallsBtn'\), 'calls', \$\('printCallsBtn'\)\);/,
    ],
    store: s => s.game ? [['cb_game_v1', JSON.stringify({ v: 1, data: s.game })]] : [],
    states: [
      { name: 'a first visit (two teams, North America)', game: null, pages: [2, 1] },
      { name: 'four teams on South America', game: { map: 'south-america', step: 10, teams: ['Team 1', 'Team 2', 'Team 3', 'Team 4'], shots: [], turn: 0, seed: 42 }, pages: [4, 1] },
      { name: 'three long team names on the world map', game: { map: 'world', step: 30, teams: ['The team with the longest name we could think of', 'Blue', 'Gold'], shots: [{ lat: 30, lon: -90, by: 0, at: 1, result: 'hit' }], turn: 1, seed: 999999 }, pages: [3, 1] },
    ],
  },
  {
    // 117 (AI-174): portrait Letter; the worksheet (map, bar, compass, questions) and the key, one page each, up to
    // twelve questions on any of the three maps. The map is drawn after its data loads, so `after` waits for it.
    n: '117', file: '117-map-scale-distance.html', piece: '.sheet h1, .sheet svg, .sheet .pq li, .sheet tbody tr', paper: LETTER, calls: 2,
    buttons: [
      { preview: 'previewSheetBtn', print: 'printSheetBtn', what: ' worksheet', label: 'Preview worksheet' },
      { preview: 'previewKeyBtn', print: 'printKeyBtn', what: ' key', label: 'Preview key' },
    ],
    wiring: [
      /PrintKit\.preview\(\{ trigger: els\.previewSheetBtn, onPrint: \(\) => printIt\('sheet'\), title: 'Worksheet preview' \}\)/,
      /PrintKit\.preview\(\{ trigger: els\.previewKeyBtn, onPrint: \(\) => printIt\('key'\), title: 'Key preview' \}\)/,
    ],
    store: s => s.doc ? [['msd_docs_v1', JSON.stringify({ v: 1, data: { names: ['W'], current: 'W' } })], ['msd_doc:W', JSON.stringify({ v: 1, data: Object.assign({ name: 'W' }, s.doc) })]] : [],
    after: async page => { await page.waitForSelector('body[data-ready="yes"]', { timeout: 20000 }); },
    states: [
      { name: 'a first visit (the USA, eight questions)', doc: null, pages: [1, 1] },
      { name: 'Europe, twelve questions in kilometers', doc: { map: 'europe', unit: 'km', count: 12, seed: 4242 }, pages: [1, 1] },
      { name: 'Africa, twelve questions, no names', doc: { map: 'africa', unit: 'mi', count: 12, seed: 99, names: false }, pages: [1, 1] },
    ],
  },
  {
    // 119 (AI-188, G30): the week on one landscape Letter page; the sheet's type steps down (10pt to 6pt) to stay on one.
    // The page opens on this week, so the stored week is keyed by this week's Monday.
    n: '119', file: '119-lesson-plan-week-grid.html', piece: '.lw-sheet h1, .lw-sheet .lw-topic, .lw-sheet .lw-f', paper: [LETTER[1], LETTER[0]], dated: true,
    store: (s, now) => s.doc ? [['lesson-week-grid', JSON.stringify({ v: 1, data: s.doc(mondayKey(now)) })]] : [],
    states: [
      { name: 'a first visit', doc: null, pages: 1 },
      { name: 'five classes, a full week', doc: LW_DOC(5, LW_FULL), pages: 1 },
      { name: 'eight classes, every field at its cap', doc: LW_DOC(8, LW_CAP), pages: LW_CAP_PAGES },
    ],
  },
  {
    // 124 (AI-195, G26): the Missing list's two sheets, both on Letter portrait: the class list (one table) and
    // the slips (two to a page, one per student with something Missing). Both buttons are on the Missing list view.
    n: '124', file: '124-missing-work-tracker.html', paper: LETTER, several: true, calls: 2,
    buttons: [
      { preview: 'previewClassBtn', print: 'printClassBtn', what: ' class list', label: 'Preview class list', piece: '.mw-sheet .mw-row:not(.mw-head)', tab: '#listTab' },
      { preview: 'previewSlipsBtn', print: 'printSlipsBtn', what: ' slips', label: 'Preview slips', piece: '.mw-slip', tab: '#listTab' },
    ],
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewClassBtn, onPrint: function \(\) \{ els\.printClassBtn\.click\(\); \} \}\)/,
      /PrintKit\.preview\(\{ trigger: els\.previewSlipsBtn, onPrint: function \(\) \{ els\.printSlipsBtn\.click\(\); \} \}\)/],
    store: s => s.doc ? [['mwt_v1', JSON.stringify({ v: 1, data: s.doc })]] : [],
    off: { doc: MW_DOC(6, 0, 4), buttons: ['previewClassBtn', 'previewSlipsBtn'] },
    states: [
      { name: 'six students, one missing three', doc: MW_DOC(6, 1, 3), pages: [1, 1] },
      { name: 'six students, five missing four', doc: MW_DOC(6, 5, 4), pages: [1, 3] },
      { name: 'thirty students, twenty-five missing two long titles', doc: MW_DOC(30, 25, 2), pages: [2, 13] },
      { name: 'four hundred students, forty missing two', doc: MW_DOC(400, 40, 2), pages: [3, 20] },
    ],
  },
  {
    // 090 (AI-363, WG10 fix): the packet; each section's page is one sheet, so a long list is cut into pages by the provider
    // and the preview's count is the PDF's. The presets are applied through the page's own menu, as a teacher does. The
    // sub plan's standing details give the Emergency page something to print; no calendar, no duties key and no seating
    // chart are seeded, so the count does not move with the day of the week the suite runs on.
    n: '090', file: '090-packet-builder.html', piece: '.pb-page', paper: LETTER, dated: true,
    wiring: [/PrintKit\.preview\(\{ trigger: byId\('previewBtn'\), onPrint: printPacket \}\)/],
    store: (s, now) => s.preset ? [
      ['np_rosters', JSON.stringify({ 'Period 1': PK_NAMES(s.students, 'Student Number '), 'Period 2': PK_NAMES(s.students, 'Pupil ') })],
      ['sdb_directory_v1', JSON.stringify(PK_NAMES(s.people, 'Person Name ').map((name, i) => ({ id: 'p' + i, name, room: 'Room ' + (100 + i), ext: '4' + String(i).padStart(3, '0'), subject: 'Art' })))],
      ['tacg_cards_v1', JSON.stringify(PK_TACG(s.proctored))],
      ['gvb-field-trip:list', JSON.stringify(['Zoo'])],
      ['gvb-field-trip:data:Zoo', JSON.stringify({ destination: 'City Zoo', tripStartDate: dayKey(now), tripEndDate: dayKey(now), collected: Object.fromEntries(PK_NAMES(s.trippers, 'Trip Kid ').map(n => [n, { returned: true }])) })],
      ['subPlanBuilder.standingDetails.v1', JSON.stringify({ teacherName: 'Ms. Example', roomNumber: '214', rosterLocation: 'Blue folder', fireRoute: 'Out the east door to the field', lockdownProcedure: 'Lights off, door locked', medicalAlerts: 'None this year', phoneNurse: '555-0100' })],
    ] : [],
    after: async (page, s) => { await page.selectOption('#presetSelect', 'b:' + s.preset); await page.click('#applyPresetBtn'); },
    states: [
      { name: 'PE sub day, 12 students, 8 people, 10 on the trip', preset: 'PE sub day', students: 12, people: 8, proctored: 0, trippers: 10, pages: 6 },
      { name: 'PE sub day, two classes of 40, 45 people, 120 on the trip', preset: 'PE sub day', students: 40, people: 45, proctored: 0, trippers: 120, pages: 13 },
      { name: 'Testing day, 12 students, 6 proctored', preset: 'Testing day', students: 12, people: 8, proctored: 6, trippers: 0, pages: 5 },
      { name: 'Testing day, two classes of 40, 60 in the room, 45 people', preset: 'Testing day', students: 40, people: 45, proctored: 60, trippers: 0, pages: 10 },
    ],
  },
  {
    // 138 (AI-260): landscape Letter, one page: the board, the steps and rules, the area and perimeter, the table.
    // The polygon is never stored, so `after` presses Example triangle and applies the moves; before that Print,
    // Preview and Snapshot are off.
    n: '138', file: '138-transformations-board.html', printBlock: true, piece: '.tb-print', calls: 2, paper: [LETTER[1], LETTER[0]],
    // WM14: Preview student sheet is the second button: the figure on a blank plane, and with steps a key page after it.
    buttons: [
      { preview: 'previewBtn', print: 'printBtn', what: ' board', label: 'Preview board' },
      { preview: 'sheetPreviewBtn', print: 'sheetPrintBtn', what: ' student sheet', label: 'Preview student sheet' },
    ],
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewBtn, onPrint: function \(\) \{ printIt\(\); \} \}\)/,
      /PrintKit\.preview\(\{ trigger: els\.sheetPreviewBtn, onClose: function \(\) \{ built = false; \}, onPrint: function \(\) \{ printSheet\(\); \} \}\)/],
    store: () => [],
    off: { off: true, buttons: ['previewBtn', 'sheetPreviewBtn'] },
    after: async (page, s) => {
      await page.waitForSelector('body[data-ready="yes"]');
      if (s.challenge) { await page.fill('#chSeed', String(s.challenge)); await page.click('#chStart'); } else await page.click('#exampleBtn');
      if (s.coords) await page.check('#optCoords');
      for (const m of s.moves) {
        await page.check(m.deg ? '#panelRotate' : '#panelDilate');
        if (m.deg) await page.check('#ang' + m.deg);
        else await page.fill('#valK', m.k);
        if (m.c) { await page.check('#cenP'); await page.fill('#valCx', m.c[0]); await page.fill('#valCy', m.c[1]); } else await page.check('#cenO');
        await page.click(m.chain ? (m.deg ? '#rotateImgBtn' : '#dilateImgBtn') : (m.deg ? '#rotateBtn' : '#dilateBtn'));
      }
    },
    states: [
      { name: 'the example triangle rotated 90° about (1, 1)', moves: [{ deg: 90, c: ['1', '1'] }], pages: [1, 2] },
      { name: 'a six-step chain, coordinates on', coords: true, moves: [{ k: '2' }, { deg: 90, chain: true }, { k: '1/2', c: ['1', '1'], chain: true }, { deg: 180, chain: true }, { k: '3', chain: true }, { deg: 270, c: ['-2', '3'], chain: true }], pages: [1, 2] },
      { name: 'the example triangle with no move: a sheet and no key', moves: [], pages: [1, 1] },
      { name: 'a Map A onto B challenge (seed 1234): the sheet with the target and its key', challenge: 1234, moves: [], pages: [1, 2] },
    ],
  },
  {
    // 145 (AI-267): portrait Letter; the blank graph sheet (two graphs), the 20 scenario cards on two pages of ten
    // to cut apart, and the answer key. Nothing is stored, so `after` picks what to print in the page's "Print" choice.
    n: '145', file: '145-supply-and-demand.html', piece: '.sds-graph, .sds-pcard, .sds-key tbody tr', paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [/PrintKit\.preview\(\{ trigger: \$\('preview'\), onPrint: function \(\) \{ printIt\(\); \} \}\)/],
    store: () => [],
    after: async (page, s) => { if (s.what) await page.selectOption('#printWhat', s.what); },
    states: [
      { name: 'the graph sheet, the cards and the key', pages: [4] },
      { name: 'the blank graph sheet', what: 'graph', pages: [1] },
      { name: 'the cards and the key', what: 'cards', pages: [3] },
    ],
  },
  {
    // 164 (AI-490, WH19): portrait Letter; the worksheet (a table, two blank graphs, questions with answer lines) and the answer
    // key on a page of its own, each with its Preview. The scenario on the board is the one printed; a scenario with equal
    // costs has no trade questions.
    n: '164', file: '164-trade-ppf.html', piece: '.ppf-sheet h3, .ppf-sheet table, .ppf-sheet .gbox, .ppf-sheet .tq, .ppf-sheet .ka', paper: LETTER, several: true,
    wiring: [/PrintKit\.preview\(\{ trigger: previewBtn, onPrint: function \(\) \{ printBtn\.click\(\); \}, onClose: function \(\) \{ built = false; \} \}\)/],
    buttons: [
      { preview: 'previewWBtn', print: 'printWBtn', what: ' worksheet', label: 'Preview worksheet' },
      { preview: 'previewKBtn', print: 'printKBtn', what: ' answer key', label: 'Preview answer key' },
    ],
    store: s => [['ppf_settings_v1', JSON.stringify({ v: 1, data: { preset: s.preset, custom: null, step: 0, rate: null, lots: null } })]],
    states: [
      { name: 'grain and machines', preset: 'grain-machines', pages: [2, 2] },
      { name: 'one country better at both', preset: 'better-at-both', pages: [2, 2] },
      { name: 'equal costs (no trade questions)', preset: 'equal-costs', pages: [2, 1] },
    ],
  },
  {
    // 084 (AI-268, G21 part B): four printables, a Preview button in front of each: the stems poster (one landscape
    // page), the observer sheets (a page an outer-circle student, else one), the reflection half-sheets (two a page)
    // and the participation table. The prep sheet keeps the page's own @page rule.
    n: '084', file: '084-socratic-seminar-prep-organizer.html', several: true, printBlock: true,
    buttons: [
      { preview: 'previewStemsBtn', print: 'printStemsBtn', what: ' stems poster', label: 'Preview stems poster', piece: '.ss-card', paper: [LETTER[1], LETTER[0]] },
      { preview: 'previewObserverBtn', print: 'printObserverBtn', what: ' observer sheets', label: 'Preview observer sheets', piece: '.ss-obs tbody tr:not([aria-hidden])', paper: LETTER },
      { preview: 'previewReflectBtn', print: 'printReflectBtn', what: ' reflection slips', label: 'Preview reflection slips', piece: '.ss-reflect', paper: LETTER },
      { preview: 'previewPartBtn', print: 'printPartBtn', what: ' participation', label: 'Preview participation', piece: '.ss-part tbody tr:not([aria-hidden])', paper: LETTER },
    ],
    store: s => [['socsem:list', JSON.stringify(['Rivers'])], ['socsem:current', 'Rivers'], ['socsem:data:Rivers', JSON.stringify(SEMINAR_084(s.n, s.bowl))]],
    states: [
      { name: 'a fishbowl of 10', n: 10, bowl: true, pages: [1, 5, 5, 1] },
      { name: 'a plain class of 28', n: 28, bowl: false, pages: [1, 1, 14, 1] },
      { name: 'a fishbowl of 36', n: 36, bowl: true, pages: [1, 18, 18, 2] },
      { name: 'a plain class of 36', n: 36, bowl: false, pages: [1, 2, 18, 2] },
    ],
  },
  {
    // 141 (AI-286): portrait Letter, one page: the web showing as a blank lane diagram with its word bank, the
    // "If ____ is removed, then ____ may ____ because ____" frame and a blank pyramid. The presets store nothing;
    // the teacher's own web is food-web:custom:v1. `after` picks the web in the page's Web picker.
    n: '141', file: '141-food-web.html', piece: '.fws h1, .fws .fws-bank li, .fws .fws-lane, .fws .fws-line, .fws .fws-pyr li', paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [/PrintKit\.preview\(\{ trigger: \$\('preview'\), onPrint: function \(\) \{ printIt\(\); \} \}\)/],
    store: s => s.custom ? [['food-web:custom:v1', JSON.stringify({ v: 1, data: s.custom })]] : [],
    after: async (page, s) => { await page.selectOption('#webSel', s.web); },
    states: [
      { name: 'the Ocean web', web: 'ocean', pages: [1] },
      { name: 'the Forest web', web: 'forest', pages: [1] },
      { name: 'a teacher\'s web', web: 'custom', pages: [1], custom: { name: 'Kelp forest', species: [
        { id: 'kelp', name: 'Kelp', kind: 'producer', eats: [] }, { id: 'phytoplankton', name: 'Phytoplankton', kind: 'producer', eats: [] },
        { id: 'sea-urchin', name: 'Sea urchin', kind: 'consumer', eats: ['kelp'] }, { id: 'zooplankton', name: 'Zooplankton', kind: 'consumer', eats: ['phytoplankton'] },
        { id: 'minnow', name: 'Minnow', kind: 'consumer', eats: ['zooplankton'] }] } },
    ],
  },
  {
    // 146 (AI-290): portrait Letter, one page: the observation sheet (the setup, the variation statement, the generation
    // table filled for the generations reached, blank axes, the claim, evidence and reasoning frame). Nothing is stored,
    // so `after` picks a preset and steps the run.
    n: '146', file: '146-natural-selection.html', piece: '.sim-sheet-title, .ns-sheet-fact, .sim-sheet-data tbody tr, .ns-blank, .sim-sheet-prompt', paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [/PrintKit\.preview\(\{ trigger: \$\('preview'\), onPrint: function \(\) \{ printIt\(\); \} \}\)/],
    store: () => [],
    after: async (page, s) => { await page.selectOption('#preset', s.preset); for (let i = 0; i < s.steps; i++) await page.evaluate(() => window.ns.step()); },
    states: [
      { name: 'the moths at the start', preset: 'clean', steps: 0, pages: [1] },
      { name: 'the clean-up at generation 14', preset: 'cleanup', steps: 42, pages: [1] },
      { name: 'the finches at generation 10', preset: 'drought', steps: 30, pages: [1] },
    ],
  },
  {
    // 147 (AI-293): portrait Letter; three Preview buttons: the worksheet (six items a page, then its key on a page of
    // its own), the key alone and the one-page "How to read" card. Nothing is stored, so `after` fills the worksheet form.
    n: '147', file: '147-virtual-lab-bench.html', paper: LETTER,
    buttons: [
      { preview: 'previewSheet', print: 'printSheet', what: ' worksheet', label: 'Preview worksheet', piece: '.lb-ws-item, .lb-key-table tbody tr' },
      { preview: 'previewKey', print: 'printKey', what: ' key', label: 'Preview key', piece: '.lb-key-table tbody tr' },
      { preview: 'previewCard', print: 'printCard', what: ' card', label: 'Preview card', piece: '.lb-card-item' },
    ],
    wiring: [/PrintKit\.preview\(\{ trigger: btn, onPrint: function \(\) \{ printIt\(which\); \} \}\)/],
    store: () => [],
    after: async (page, s) => { await page.evaluate(st => window.lb.writeSheetForm(st), s.sheet); },
    states: [
      { name: 'the default worksheet (10 items)', sheet: { count: 10, seed: 1, instruments: ['cyl10', 'cyl100', 'ruler'] }, pages: [3, 1, 1] },
      { name: 'six items', sheet: { count: 6, seed: 4242, instruments: ['cyl25', 'balance', 'thermo'] }, pages: [2, 1, 1] },
      { name: 'twenty items of every instrument', sheet: { count: 20, seed: 777, instruments: ['cyl10', 'cyl25', 'cyl50', 'cyl100', 'balance', 'thermo', 'ruler'] }, pages: [5, 1, 1] },
    ],
  },
  {
    // 148 (AI-294, S20 part 3): portrait Letter, one page: the observation sheet (the setup and the stage as it is, the
    // protractor grid, the table of incidence, reflection and refraction at three settings, the formulas, one prompt).
    // Nothing is stored, so `after` picks a preset and the page's "Sheet" choice (the student sheet or the teacher's key).
    n: '148', file: '148-light-and-mirrors.html', piece: '.sim-sheet-title, .sim-sheet-top, .rb-sheet-grid, .sim-sheet-data tbody tr, .rb-sheet-formulas, .sim-sheet-prompt', paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [/PrintKit\.preview\(\{ trigger: \$\('preview'\), onPrint: function \(\) \{ printIt\(\); \} \}\)/],
    store: () => [],
    after: async (page, s) => { await page.evaluate(p => window.rb.preset(p), s.preset); await page.selectOption('#sheetKind', s.kind); },
    states: [
      { name: 'the slab, the student sheet', preset: 'slab', kind: 'student', pages: [1] },
      { name: 'water to air, the teacher\'s key', preset: 'water', kind: 'key', pages: [1] },
      { name: 'the periscope, the teacher\'s key', preset: 'periscope', kind: 'key', pages: [1] },
    ],
  },
  {
    // 149 (AI-304, S07 part 3): portrait Letter, one page: the worksheet (a blank 18 by 10 board of dots with the parts
    // and their symbols beside it, the table of predictions and measurements, two sentences to complete). The sheet is
    // the same whatever is on the board, so the states only prove that: nothing is stored, `after` picks a circuit.
    n: '149', file: '149-circuit-builder.html', piece: '.sim-sheet-title, .cb-sheet-row, .sim-sheet-data tbody tr, .cb-sheet-line', paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [/PrintKit\.preview\(\{ trigger: \$\('preview'\), onPrint: function \(\) \{ printIt\(\); \} \}\)/],
    store: () => [],
    after: async (page, s) => { await page.evaluate(id => window.cb.load(id), s.preset); },
    states: [
      { name: 'the series pair on the board', preset: 'series', pages: [1] },
      { name: 'an empty board', preset: 'empty', pages: [1] },
    ],
  },
  {
    // 150 (AI-396, WM04 part 1): portrait Letter; the board as shown with a table of its bands (one page), four blank
    // 11 by 11 dot grids (one page), or both. Nothing is stored, so `after` loads an example and picks the page's "Print" choice.
    // AI-403 adds the Volume tab's second button: the count-the-cubes sheet (six boxes, the sheet page) and its key page, two pages by default.
    n: '150', file: '150-geoboard-lab.html', paper: LETTER,
    buttons: [
      { preview: 'preview', print: 'print', what: ' geoboard', tab: '#tabGeo', piece: '.gl-pboard svg, .gl-grid' },
      { preview: 'volPreview', print: 'volPrint', what: ' count the cubes', tab: '#tabVol', piece: '.gl-vcell, .gl-print tbody tr' },
    ],
    wiring: [/PrintKit\.preview\(\{ trigger: trigger, onPrint: function \(\) \{ printIt\(\); \} \}\)/, /previewIt\(\$\('preview'\)\)/],
    store: () => [],
    after: async (page, s) => { await page.selectOption('#exampleSel', s.example); await page.selectOption('#printWhat', s.what); },
    states: [
      { name: 'two bands, the board and the grids', example: 'two', what: 'both', pages: [2, 2] },
      { name: 'a slanted band, the board alone', example: 'parallelogram', what: 'board', pages: [1, 2] },
      { name: 'the blank grids alone', example: 'tri345', what: 'blank', pages: [1, 2] },
    ],
  },
  {
    // 151 (AI-443, WH09): portrait Letter; the "When it is 9:00 a.m. here" worksheet (a table of the pinned cities with blank time and day
    // cells) and its key page. Nothing is stored on a first visit, so `after` only picks the page's "Print" choice.
    n: '151', file: '151-time-zone-explorer.html', piece: '.tz-ws tbody tr, .tz-keyt tbody tr', paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [/PrintKit\.preview\(\{ trigger: \$\('preview'\), onPrint: printIt \}\)/],
    store: () => [],
    after: async (page, s) => { if (s.what) await page.selectOption('#printWhat', s.what); },
    states: [
      { name: 'the worksheet and its key', pages: [2] },
      { name: 'the worksheet alone', what: 'sheet', pages: [1] },
      { name: 'the key alone', what: 'key', pages: [1] },
    ],
  },
  {
    // 152 (AI-444, WM03): portrait Letter; the seeded trig worksheet (6 problems a page, each with its triangle drawn) and its key.
    // The Print box is on the Worksheet tab, so `after` opens that tab first, then picks the page's "Print" choice. Nothing is
    // stored. The opening sheet has 8 problems: two worksheet pages and one key page.
    n: '152', file: '152-trig-explorer.html', piece: '.tr-prob, .tr-keyl li', paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [/PrintKit\.preview\(\{ trigger: \$\('preview'\), onPrint: function \(\) \{ printIt\(\); \} \}\)/],
    store: () => [],
    after: async (page, s) => { await page.click('#tab-worksheet'); if (s.what) await page.selectOption('#printWhat', s.what); },
    states: [
      { name: 'the worksheet and its key', pages: [3] },
      { name: 'the worksheet alone', what: 'sheet', pages: [2] },
      { name: 'the key alone', what: 'key', pages: [1] },
    ],
  },
  {
    // 159 (AI-459, WM02): portrait Letter; the seeded angle worksheet (6 problems a page, each with its figure) and its key. The Print
    // box is on the Worksheet tab, so `after` opens that tab first, then picks the page's "Print" choice. Nothing is stored. The
    // opening sheet has 8 problems: two worksheet pages and one key page. The preview's onClose puts the print area back to
    // rebuilt-on-demand, so Ctrl+P after a closed preview prints the current sheet.
    n: '159', file: '159-angle-relationships.html', piece: '.ar-prob, .ar-keyl li', paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [/PrintKit\.preview\(\{ trigger: \$\('preview'\), onClose: function \(\) \{ built = false; \}, onPrint: function \(\) \{ printIt\(\); \} \}\)/],
    store: () => [],
    after: async (page, s) => { await page.click('#tab-worksheet'); if (s.what) await page.selectOption('#printWhat', s.what); },
    states: [
      { name: 'the worksheet and its key', pages: [3] },
      { name: 'the worksheet alone', what: 'sheet', pages: [2] },
      { name: 'the key alone', what: 'key', pages: [1] },
    ],
  },
  {
    // 160 (AI-463, WM05): portrait Letter; the seeded pattern worksheet (3 problems a page, each with three figures, a dashed box for
    // the fourth, a table to fill, the rule and a which-figure question) and its key. The Print box is on the Worksheet tab, so `after`
    // opens that tab first, then picks the page's "Print" choice. Nothing is stored. The opening sheet has 6 problems: two worksheet
    // pages and one key page. The preview's onClose puts the print area back to rebuilt-on-demand, so Ctrl+P after a closed preview
    // prints the current sheet.
    n: '160', file: '160-growing-patterns.html', printBlock: true, piece: '.gp-prob, .gp-keyl li', paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [/PrintKit\.preview\(\{ trigger: \$\('preview'\), onClose: function \(\) \{ built = false; \}, onPrint: function \(\) \{ printIt\(\); \} \}\)/],
    store: () => [],
    after: async (page, s) => { await page.click('#tab-worksheet'); if (s.what) await page.selectOption('#printWhat', s.what); },
    states: [
      { name: 'the worksheet and its key', pages: [3] },
      { name: 'the worksheet alone', what: 'sheet', pages: [2] },
      { name: 'the key alone', what: 'key', pages: [1] },
    ],
  },
  {
    // 162 (AI-483, WE12): landscape Letter; the week's sheet (five school days by four warm-ups, the sentences only) and its key on a
    // page of its own. Preview week print builds both into #printArea, and closing the preview (or finishing a print) empties
    // it again (`clears`), so the key is never in the page behind the board. Nothing is stored.
    n: '162', file: '162-ela-warmup.html', clears: true, piece: '.ew-sheet', paper: [LETTER[1], LETTER[0]],
    buttons: [{ preview: 'previewBtn', print: 'printBtn', what: ' week and key', label: 'Preview week print', rest: true }],
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewBtn, onPrint: printWeek, onClose: dropWeek \}\)/],
    store: () => [],
    // what Ctrl+P finds at rest: nothing built (beforeprint builds the sheet)
    rest: () => String(document.querySelectorAll('#printArea > *').length),
    states: [{ name: 'a first visit: the sheet and its key', pages: [2] }],
  },
  {
    // 163 (AI-489, WH18): portrait Letter; the blank grid (this grid's voters, the rules, room for the counts) and the outcomes and key on a page
    // of its own. The sheet is built when asked for and put away when the preview closes (`clears`). `what` picks the "What to print" choice.
    // Nothing the print needs is stored.
    n: '163', file: '163-redistricting-grid.html', clears: true, printBlock: true, piece: '.rdg-print h3, .rdg-print .plan', paper: LETTER,
    buttons: [{ preview: 'previewBtn', print: 'printBtn', what: '', rest: true }],
    wiring: [/PrintKit\.preview\(\{ trigger: previewBtn, onPrint: function \(\) \{ printBtn\.click\(\); \}, onClose: dropSheet \}\)/],
    store: () => [],
    rest: () => String(document.querySelectorAll('#printArea > *').length),
    after: async (page, s) => { if (s.what) await page.selectOption('#printWhat', s.what); },
    states: [
      { name: 'the blank grid alone (the default: the outcomes show results)', pages: [1] },
      { name: 'the blank grid, then the outcomes and key', what: 'both', pages: [2] },
      { name: 'the outcomes and key alone', what: 'key', pages: [1] },
    ],
  },
  {
    // 156 (AI-455, WM01): portrait Letter; a seeded sheet of 4 or 6 graphs, each with a box for its equation, on one page, and its
    // key on one page. `after` picks the number of graphs and the page's "Print" choice. Nothing is stored.
    n: '156', file: '156-function-grapher.html', piece: '.fg-one, .fg-keyl li', paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [/PrintKit\.preview\(\{ trigger: \$\('preview'\), onPrint: function \(\) \{ printIt\(\); \} \}\)/],
    store: () => [],
    after: async (page, s) => { await page.selectOption('#shCount', s.count || '6'); if (s.what) await page.selectOption('#printWhat', s.what); },
    states: [
      { name: 'six graphs and the key', pages: [2] },
      { name: 'four graphs and the key', count: '4', pages: [2] },
      { name: 'the sheet alone', what: 'sheet', pages: [1] },
      { name: 'the key alone', what: 'key', pages: [1] },
    ],
  },
  {
    // 102 (AI-297): a sim on the kit's SimKit.mountPrint (one Preview and one Print button, wired by the kit, so the page
    // itself calls no PrintKit.preview), portrait Letter, one page. Nothing is stored; `after` picks a preset.
    n: '102', file: '102-moon-phases.html', kit: true, piece: KIT_PIECE, paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [KIT_WIRING],
    store: () => [],
    after: async (page, s) => { if (s.preset) await page.selectOption('#preset', s.preset); },
    states: [
      { name: 'a full Moon (preset full)', preset: 'full', pages: [1] },
      { name: 'a solar eclipse (preset solar)', preset: 'solar', pages: [1] },
      { name: 'the Tides sheet and its key (preset spring, AI-495)', preset: 'spring', pages: 2 },
    ],
  },
  {
    // 103 (AI-492, fix pass 2): a sim on the kit's SimKit.mountPrint (one Preview and one Print button, wired by the kit, so the page
    // itself calls no PrintKit.preview), portrait Letter. Nothing is stored; `after` sets the cross through the page's own setCross
    // (the newer sets: cattle coat, ABO, X-linked) and, for the pedigree, picks the view and adds a child.
    n: '103', file: '103-punnett-square-lab.html', kit: true, piece: KIT_PIECE, paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [KIT_WIRING],
    store: () => [],
    after: async (page, s) => {
      if (s.cross) await page.evaluate(c => window.pn.setCross(Object.assign({ filled: false, draws: [] }, c)), s.cross);
      if (s.pedigree) { await page.check('[data-sim-control="view"] input[value="pedigree"]'); await page.click('[data-sim-control="addKid"] button'); }
    },
    states: [
      { name: 'a seed-shape cross (the older sets)', cross: { set: 'shape', p1: 'Rr', p2: 'Rr' }, pages: [PAGES_103[0]] },
      { name: 'ABO, type A x type B (raised letters on the grid)', cross: { set: 'abo', p1: 'Ai', p2: 'Bi' }, pages: [PAGES_103[1]] },
      { name: 'cattle coat, roan x roan', cross: { set: 'roan', p1: 'RW', p2: 'RW' }, pages: [PAGES_103[2]] },
      { name: 'color vision, carrier mother x father with typical vision, with its pedigree', cross: { set: 'xlinked', p1: 'Bb', p2: 'BY' }, pedigree: true, pages: [PAGES_103[3]] },
    ],
  },
  {
    // 114 (AI-297): a sim on the kit's SimKit.mountPrint (one Preview and one Print button, wired by the kit, so the page
    // itself calls no PrintKit.preview), portrait Letter, one page. Nothing is stored; `after` picks a preset.
    n: '114', file: '114-wave-explorer.html', kit: true, piece: KIT_PIECE, paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [KIT_WIRING],
    store: () => [],
    after: async (page, s) => { if (s.preset) await page.selectOption('#preset', s.preset); },
    states: [
      { name: 'a gentle wave (preset gentle)', preset: 'gentle', pages: [1] },
      { name: 'a sound wave (preset sound)', preset: 'sound', pages: [1] },
      /* AI-498: Two sources has a pool picture, a table of distances and a key on its own page: two pages */
      { name: 'two sources (preset s1), the sheet and its answer key', preset: 's1', pages: [2] },
      /* AI-500: Light and its relatives has a reference table, four waves to fill in and a key on its own page: two pages */
      { name: 'light and its relatives (preset e2), the sheet and its answer key', preset: 'e2', pages: [2] },
      { name: 'light and its relatives (preset e4), the sheet and its answer key', preset: 'e4', pages: [2] },
    ],
  },
  {
    // 126 (AI-297): a sim on the kit's SimKit.mountPrint (one Preview and one Print button, wired by the kit, so the page
    // itself calls no PrintKit.preview), portrait Letter, one page. Nothing is stored; `after` picks a preset.
    n: '126', file: '126-density-buoyancy.html', kit: true, piece: KIT_PIECE, paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [KIT_WIRING],
    store: () => [],
    after: async (page, s) => { if (s.preset) await page.selectOption('#preset', s.preset); },
    states: [
      { name: 'an aluminium cube (preset alcube)', preset: 'alcube', pages: [1] },
      { name: 'ice in salt water (preset icesalt)', preset: 'icesalt', pages: [1] },
    ],
  },
  {
    // 128 (AI-297): a sim on the kit's SimKit.mountPrint (one Preview and one Print button, wired by the kit, so the page
    // itself calls no PrintKit.preview), portrait Letter, one page. Nothing is stored; `after` picks a preset.
    n: '128', file: '128-solar-system-scale.html', kit: true, piece: KIT_PIECE, paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [KIT_WIRING],
    store: () => [],
    after: async (page, s) => { if (s.preset) await page.selectOption('#preset', s.preset); },
    states: [
      { name: 'the readable scale (preset readable)', preset: 'readable', pages: [1] },
      { name: 'Neptune (preset neptune)', preset: 'neptune', pages: [1] },
    ],
  },
  {
    // 139 (AI-297): a sim on the kit's SimKit.mountPrint (one Preview and one Print button, wired by the kit, so the page
    // itself calls no PrintKit.preview), portrait Letter, one page. Nothing is stored; `after` picks a preset.
    n: '139', file: '139-states-of-matter.html', kit: true, piece: KIT_PIECE, paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [KIT_WIRING],
    store: () => [],
    after: async (page, s) => { if (s.preset) await page.selectOption('#preset', s.preset); },
    states: [
      { name: 'half melted (preset melting)', preset: 'melting', pages: [1] },
      { name: 'the mystery substance (preset mystery)', preset: 'mystery', pages: [1] },
    ],
  },
  {
    // 140 (AI-297): a sim on the kit's SimKit.mountPrint (one Preview and one Print button, wired by the kit, so the page
    // itself calls no PrintKit.preview), portrait Letter, one page. Nothing is stored; `after` picks a preset.
    n: '140', file: '140-forces-and-motion.html', kit: true, piece: KIT_PIECE, paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [KIT_WIRING],
    store: () => [],
    after: async (page, s) => { if (s.preset) await page.selectOption('#preset', s.preset); },
    states: [
      { name: 'a push on a smooth floor (preset smooth)', preset: 'smooth', pages: [1] },
      { name: 'push, then coast (preset coast)', preset: 'coast', pages: [1] },
    ],
  },
  {
    // 142 (AI-297): a sim on the kit's SimKit.mountPrint (one Preview and one Print button, wired by the kit, so the page
    // itself calls no PrintKit.preview), portrait Letter, one page. Nothing is stored; `after` picks a preset.
    n: '142', file: '142-seasons-and-tilt.html', kit: true, piece: KIT_PIECE, paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [KIT_WIRING],
    store: () => [],
    after: async (page, s) => { if (s.preset) await page.selectOption('#preset', s.preset); },
    states: [
      { name: 'the June solstice (preset jun)', preset: 'jun', pages: [1] },
      { name: 'the Arctic Circle (preset arctic)', preset: 'arctic', pages: [1] },
    ],
  },
  {
    // 143 (AI-297): a sim on the kit's SimKit.mountPrint (one Preview and one Print button, wired by the kit, so the page
    // itself calls no PrintKit.preview), portrait Letter, one page. Nothing is stored; `after` picks a preset.
    n: '143', file: '143-atom-builder.html', kit: true, piece: KIT_PIECE, paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [KIT_WIRING],
    store: () => [],
    after: async (page, s) => { if (s.preset) await page.selectOption('#preset', s.preset); },
    states: [
      { name: 'a sodium ion (preset naion)', preset: 'naion', pages: [1] },
      { name: 'carbon-14 (preset c14)', preset: 'c14', pages: [1] },
    ],
  },
  {
    // 144 (AI-297): a sim on the kit's SimKit.mountPrint (one Preview and one Print button, wired by the kit, so the page
    // itself calls no PrintKit.preview), portrait Letter, one page. Nothing is stored; `after` picks a preset.
    n: '144', file: '144-energy-skate-ramp.html', kit: true, piece: KIT_PIECE, paper: LETTER,
    buttons: [{ preview: 'preview', print: 'print', what: '' }],
    wiring: [KIT_WIRING],
    store: () => [],
    after: async (page, s) => { if (s.preset) await page.selectOption('#preset', s.preset); },
    states: [
      { name: 'the half-pipe (preset halfpipe)', preset: 'halfpipe', pages: [1] },
      { name: 'on the Moon (preset moon)', preset: 'moon', pages: [1] },
    ],
  },
  {
    // 013 (AI-301): the "Spot the hazard" scene, two portrait Letter pages (the picture to circle on with twelve answer
    // lines, then the numbered key), built by the Print button into #printSceneArea; nothing is stored.
    n: '013', file: '013-lab-safety-contract-tracker.html', printBlock: true, areaId: 'printSceneArea', piece: '.scene-page', paper: LETTER,
    buttons: [{ preview: 'scenePreviewBtn', print: 'scenePrintBtn', what: ' scene sheets', label: 'Preview pages' }],
    wiring: [/PrintKit\.preview\(\{ area: els\.printSceneArea, trigger: e\.currentTarget, title: 'Spot the hazard', onPrint: function \(\) \{ window\.print\(\); \} \}\)/],
    store: () => [],
    states: [{ name: 'the scene and its key', pages: [2] }],
  },
  {
    // 088 (AI-351, WG22): four printables from the All signs view, each with its own Preview button and its own sheet,
    // built into #printArea by the button (the wall chart on landscape Letter, the rest portrait). Nothing is stored.
    n: '088', file: '088-braille-reading-trainer.html',
    buttons: [
      { preview: 'wallPreview', print: 'wallPrint', tab: 'button[data-view="signs"]', what: ' the wall chart', label: 'Preview pages', piece: '.bt-wall-cell', paper: ['1056px', '816px'] },
      { preview: 'chartPreview', print: 'chartPrint', tab: 'button[data-view="signs"]', what: ' the contraction chart', label: 'Preview pages', piece: '.bt-chart tbody tr:not([aria-hidden])', paper: LETTER },
      { preview: 'cardPreview', print: 'cardPrint', tab: 'button[data-view="signs"]', what: ' the flashcards', label: 'Preview pages', piece: '.bt-card:not(.bt-blank)', paper: LETTER },
      { preview: 'practicePreview', print: 'practicePrint', tab: 'button[data-view="signs"]', what: ' the practice sheet', label: 'Preview pages', piece: '.bt-prow, .bt-krow', paper: LETTER },
    ],
    wiring: [/PrintKit\.preview\(\{ trigger: btn, title: def\.title, onPrint: function \(\) \{ window\.print\(\); \} \}\)/],
    store: () => [],
    after: async (page, s) => {
      await page.click('button[data-view="signs"]');
      if (!(await page.$eval('#printCard', d => d.open))) await page.click('#printCard summary');
      if (s.kind) await page.selectOption('#chartKind', s.kind);
      if (s.set) await page.selectOption('#cardSet', s.set);
      if (s.level) await page.selectOption('#practiceLevel', s.level);
      if (s.words) await page.fill('#practiceWords', Array.from({ length: s.words }, (_, i) => ['cat', 'children', 'Mr.Lee', '42', 'the', 'and', 'internationalization'][i % 7] + (i > 6 ? i : '')).join(' '));
    },
    off: { off: true, buttons: ['practicePreview'] },
    states: [
      { name: 'the alphabet', only: 'wallPreview', pages: 1 },
      { name: 'every sign', only: 'chartPreview', kind: 'all', pages: 11 },
      { name: 'the shortforms', only: 'chartPreview', kind: 'shortforms', pages: 3 },
      { name: 'the groupsigns', only: 'chartPreview', kind: 'groupsigns', pages: 2 },
      { name: 'the first five letters', only: 'cardPreview', set: 'u1', pages: 2 },
      { name: 'the thirty-one shortforms of unit 22', only: 'cardPreview', set: 'u22', pages: 8 },
      { name: 'twenty words, two pages and a key', only: 'practicePreview', words: 20, level: 'uncontracted', pages: 3 },
      { name: 'twenty words, contracted', only: 'practicePreview', words: 20, level: 'contracted', pages: 3 },
      { name: 'three words', only: 'practicePreview', words: 3, level: 'uncontracted', pages: 2 },
    ],
  },
  {
    // 005 (AI-368): landscape Letter; the name tents (AI-362), one or two to a page, built by 005's Print name tents into
    // #tentPrint (not #printArea). 005 keeps its own @media print block and empties #tentPrint on closing (`clears`).
    n: '005', file: '005-Seating Chart Generator.html', printBlock: true, clears: true, areaId: 'tentPrint', piece: '.tent-card', paper: [LETTER[1], LETTER[0]],
    view: { width: 1280, height: 900 },
    buttons: [{ preview: 'tentPreviewBtn', print: 'tentPrintBtn', what: ' name tents', label: 'Preview pages', rest: true }],
    tagRe: b => new RegExp(`<button class="btn sm ghost" id="${b.preview}" type="button">([^<]+)</button>\\s*<button [^>]*id="${b.print}"`),
    wiring: [/PrintKit\.preview\(\{ area: el\('tentPrint'\), trigger: el\('tentPreviewBtn'\), title: 'Name tents', onPrint: printTents, onClose: clearTents \}\)/],
    store: () => [],
    after: async (page, s) => {
      const names = ['Avery Stone', 'Blake Rivers', 'Casey Lund', 'Sam Lee', 'Sam Kim', 'Dana Whitfield-Ortega', 'Emerson Cole', 'Frankie Day'].slice(0, s.n);
      await page.evaluate(() => { document.getElementById('tbPrint').style.display = 'flex'; });
      await page.fill('#nameInput', names.join('\n'));
      await page.evaluate(() => addNames());
      await page.selectOption('#tentPer', String(s.per));
    },
    // what Ctrl+P prints at rest: nothing of the tents
    rest: () => document.getElementById('tentPrint').children.length + '|' + document.body.classList.contains('print-tents'),
    states: [
      { name: 'six students, one to a tent page', n: 6, per: 1, pages: 6 },
      { name: 'six students, two to a page', n: 6, per: 2, pages: 3 },
      { name: 'seven students, two to a page', n: 7, per: 2, pages: 4 },
      { name: 'one student', n: 1, per: 1, pages: 1 },
      { name: 'eight students, two to a page', n: 8, per: 2, pages: 4 },
    ],
  },
  {
    // 047 + 048 (AI-418, WG21). 047: portrait Letter; each worksheet is a half sheet, two to a page, and the word bank and the stems
    // (Print word bank / Print stems) make a sheet longer. 048: its Placard (four to a page) and Table tent (one to a page, the top half
    // upside down) layouts, built into the kit area inside #printArea and cleared again on closing (`clears`); its Labels layout has no
    // preview and keeps its own print block, which smoke-reference-sheet.mjs holds.
    n: '047', file: '047-art-critique-worksheet-generator.html', printBlock: true, piece: '.half-sheet', paper: LETTER,
    wiring: [/PrintKit\.preview\(\{ trigger: els\.previewBtn, onPrint: function \(\) \{ els\.printBtn\.click\(\); \}, onClose: function \(\) \{ built = false; \} \}\)/],
    tagRe: b => new RegExp(`<button type="button" class="secondary" id="${b.preview}">([^<]+)</button>\\s*<button [^>]*id="${b.print}"`),
    store: s => [['acw_worksheets_list_v1', JSON.stringify(['Crit'])], ['acw_worksheet_current_v1', 'Crit'], ['acw_worksheet_data_v1:Crit', JSON.stringify(ACW_047(s))]],
    states: [
      // short worksheets (no follow-up lines): two half sheets share a page; the word bank or the stems make a sheet longer than half a page
      { name: 'two copies', copies: 2, subs: 0, pages: 1 },
      { name: 'five copies', copies: 5, subs: 0, pages: 3 },
      { name: 'ten copies', copies: 10, subs: 0, pages: 5 },
      { name: 'two copies, word bank and stems', copies: 2, subs: 0, bank: { words: true, stems: true }, pages: 2 },
      { name: 'three copies, stems', copies: 3, subs: 0, bank: { words: false, stems: true }, pages: 3 },
      { name: 'four copies, reflecting on my own work, stems and bank', copies: 4, mode: 'self', bank: { words: true, stems: true }, pages: 4 },
      { name: 'three copies, follow-up lines (a full page each)', copies: 3, pages: 3 },
    ],
  },
  {
    n: '048', file: '048-art-portfolio-label-maker.html', printBlock: true, clears: true, areaId: 'printArea', piece: '.apl-placard, .apl-tent', paper: LETTER,
    wiring: [/PrintKit\.preview\(\{\s*area: els\.printArea, trigger: els\.previewBtn,/],
    buttons: [{ preview: 'previewBtn', print: 'printBtn', what: '', rest: true }],
    tagRe: b => new RegExp(`<button id="${b.preview}" class="secondary" disabled type="button">([^<]+)</button>\\s*<button [^>]*id="${b.print}"`),
    store: s => [['apl_portfolios_v1', JSON.stringify(APL_048(s))]],
    rest: () => document.getElementById('kitArea').children.length + '|' + document.getElementById('printArea').className,
    off: { layout: 'placard', n: 0, buttons: ['previewBtn'] },
    states: [
      { name: 'twelve placards', layout: 'placard', n: 12, pages: 3 },
      { name: 'five placards', layout: 'placard', n: 5, pages: 2 },
      { name: 'four placards, QR codes', layout: 'placard', n: 4, qr: true, pages: 1 },
      { name: 'twelve placards, QR codes and long statements', layout: 'placard', n: 12, qr: true, long: true, pages: 3 },
      { name: 'one table tent', layout: 'tent', n: 1, pages: 1 },
      { name: 'twelve table tents', layout: 'tent', n: 12, pages: 12 },
    ],
  },
  {
    // 155 (AI-454, WG28): three sheets, each with its own Preview and Print: the folded program (landscape Letter, a side to a page,
    // two half-page panels on it: four panels are two pages, eight are four), the stage list and the rehearsal schedule (portrait).
    n: '155', file: '155-performance-program.html', piece: '.pp-panel', paper: LETTER, several: true,
    buttons: [
      { preview: 'previewProg', print: 'printProg', what: ' program', label: 'Preview program', piece: '.pp-panel', paper: [LETTER[1], LETTER[0]] },
      { preview: 'previewStage', print: 'printStage', what: ' stage list', label: 'Preview stage list', piece: '.pp-table tbody tr' },
      { preview: 'previewReh', print: 'printReh', what: ' rehearsal schedule', label: 'Preview rehearsal schedule', piece: '.pp-table tbody tr' },
    ],
    wiring: [/PrintKit\.preview\(\{ trigger: trigger, title: TITLES\[what\], onPrint: function \(\) \{ printIt\(what\); \} \}\)/],
    store: s => [['performance-program', JSON.stringify({ v: 1, data: { v: 1, current: 'e1', events: { e1: PP_155(s.n) } } })]],
    states: [
      { name: 'three pieces', n: 3, only: 'previewProg', pages: 2 },
      { name: 'fourteen pieces', n: 14, only: 'previewProg', pages: 4 },
      { name: 'three pieces', n: 3, only: 'previewStage', pages: 1 },
      { name: 'three pieces', n: 3, only: 'previewReh', pages: 1 },
    ],
  },
  {
    // 153 (AI-452, WG26): two sheets, each with its own Preview and Print pair, built into #printArea by the button: the one-page
    // schedule (a table, 12 rows for 12 slots) and the reminder slips (2x3 cards, six to a page, one per booked family). Portrait Letter.
    // The evening is fed in as the stored `conference-scheduler` envelope; nothing else is stored. Since AI-511 a Spanish slip stands beside its
    // English one, and there is a third sheet, in a closed <details>: a Student snapshot for each booked slot that is certainly a
    // student of 006 (none in the first states, so its buttons are off), wiped when the preview closes (`clears`, `rest`).
    n: '153', file: '153-conference-scheduler.html', piece: '.csch-table tbody tr:not([aria-hidden])', paper: LETTER,
    buttons: [
      { preview: 'previewSched', print: 'printSched', what: ' schedule', label: 'Preview schedule', piece: '.csch-table tbody tr:not([aria-hidden])' },
      { preview: 'previewSlips', print: 'printSlips', what: ' slips', label: 'Preview slips', piece: '.csch-slip' },
      { preview: 'previewSnaps', print: 'printSnaps', what: ' student snapshots', label: 'Preview snapshots', piece: '.snap-one .snap-sec', rest: true },
    ],
    clears: true,
    rest: () => document.querySelectorAll('#printArea .snap-one').length,
    wiring: [/PrintKit\.preview\(\{ trigger: trigger, onPrint: function \(\) \{ printIt\(what\); \}, onClose: function \(\) \{ snap\.open = null; snapWipe\(\); \} \}\)/],
    store: s => {
      const e1 = CSCH_153(s.n), kids = e1.slots.filter(x => x.name).map((x, i) => ({ id: 'cid' + i, name: x.name, preferred: '', say: '' }));
      if (s.es) e1.slots.slice(0, s.es).forEach(x => { x.lang = 'es'; });
      if (s.kids) e1.slots.forEach((x, i) => { if (x.name) x.studentId = 'cid' + i; });
      return [['conference-scheduler', JSON.stringify({ v: 1, data: { v: 1, current: 'e1', events: { e1 } } })], ...(s.kids ? [
        ['np_rosters', JSON.stringify({ 'Period 3': kids.map(k => k.name) })],
        ['crh_students_v1', JSON.stringify({ version: 1, rosters: { 'Period 3': { meta: {}, students: kids, orphans: [] } } })]] : [])];
    },
    after: async (page, s) => { await page.click('#snapBox > summary'); if (s.kids) await page.selectOption('#snapKind', 'all'); },
    off: { n: 0, buttons: ['previewSlips'] },
    states: [
      { name: 'twelve families', n: 12, pages: [1, 2, 0] },
      { name: 'seven families', n: 7, pages: [1, 2, 0] },
      { name: 'six families', n: 6, pages: [1, 1, 0] },
      { name: 'five families, two of them with a Spanish slip', n: 5, es: 2, only: 'previewSlips', pages: [1, 2, 0] },
      { name: 'four students of 006', n: 4, kids: true, only: 'previewSnaps', pages: [1, 1, 4] },
    ],
  },
  {
    // 154 (AI-453, WG27): three sheets, each with its own Preview and Print pair, built into #printArea by the button, on three tabs:
    // the copy labels (30 to a sheet of address labels, a QR canvas on each), the overdue slips (2x3 cards, six to a page, one per
    // student) and the year-end list (one sheet per class). Portrait Letter. The library is fed in as the stored `classroom-library`
    // envelope; nothing else is stored. The loans are overdue by months (due Jan 2026) and stay so for the rest of 2026 and after, so the slips do not depend on the day the suite runs.
    n: '154', file: '154-classroom-library.html', piece: '#printArea .cl-label', paper: LETTER,
    buttons: [
      { preview: 'previewLabels', print: 'printLabels', what: ' labels', label: 'Preview labels', piece: '.cl-label', tab: '#tabCatalog' },
      { preview: 'previewSlips', print: 'printSlips', what: ' overdue slips', label: 'Preview slips', piece: '.cl-slip', tab: '#tabLate' },
      { preview: 'previewYear', print: 'printYear', what: ' year-end list', label: 'Preview list', piece: '.cl-sheet', tab: '#tabYear' },
    ],
    wiring: [/PrintKit\.preview\(\{ trigger: trigger, onPrint: function \(\) \{ printIt\(what\); \} \}\)/],
    store: s => [['classroom-library', JSON.stringify(CL_154(s))]],
    off: { copies: 0, students: 0, classes: 1, buttons: ['previewLabels', 'previewSlips', 'previewYear'] },
    states: [
      { name: '31 labels, seven students, two classes', copies: 24, students: 7, classes: 2, pages: [2, 2, 2] },
      { name: '30 labels, six students, one class', copies: 24, students: 6, classes: 1, pages: [1, 1, 1] },
      { name: 'one copy, one student', copies: 1, students: 1, classes: 1, pages: [1, 1, 1] },
      { name: '61 labels, eleven students, two classes', copies: 50, students: 11, classes: 2, pages: [3, 2, 2] },
    ],
  },
  {
    // 158 (AI-457, WE04): the flow sheet (landscape Letter, one page), the outline cards (portrait Letter, two to a page) and the
    // teacher scoring sheet (landscape Letter), each with its Preview. A sideless format has no flow sheet, so its states name the
    // buttons they use.
    n: '158', file: '158-debate-round-runner.html', piece: '#printArea .drr-card', paper: LETTER, several: true,
    wiring: [
      /wirePrint\(els\.previewFlowBtn, els\.printFlowBtn, 'flow'\)/, /wirePrint\(els\.previewCardsBtn, els\.printCardsBtn, 'cards'\)/,
      /wirePrint\(els\.previewScoreBtn, els\.printScoreBtn, 'score'\)/,
      /PrintKit\.preview\(\{ trigger: previewBtn, onPrint: function \(\) \{ printBtn\.click\(\); \} \}\)/,
    ],
    buttons: [
      { preview: 'previewFlowBtn', print: 'printFlowBtn', what: ' flow sheet', label: 'Preview flow sheet', piece: '#printArea .drr-sheet.flow th', paper: ['1056px', '816px'] },
      { preview: 'previewCardsBtn', print: 'printCardsBtn', what: ' outline cards', label: 'Preview outline cards', piece: '#printArea .drr-card' },
      { preview: 'previewScoreBtn', print: 'printScoreBtn', what: ' scoring sheet', label: 'Preview scoring sheet', piece: '#printArea .drr-sheet.score tbody tr:not([aria-hidden])', paper: ['1056px', '816px'] },
    ],
    store: () => [],
    after: async (page, s) => {
      await page.selectOption('#fmt', s.fmt);
      if (s.topic) await page.fill('#topic', s.topic);
      for (const [i, v] of (s.names || []).entries()) await page.fill('#names-' + i, v);
      if (s.speakers) await page.fill('#names-speakers', s.speakers);
    },
    states: [
      { name: 'public-forum-lite, four names', fmt: 'pf', topic: 'Resolved: homework should be optional.', names: ['Ana Reyes\nBo Chen', 'Cy Lund\nDi Stone'], pages: [1, 4, 1] },
      { name: 'public-forum-lite, no names', fmt: 'pf', pages: [1, 4, 1] },
      { name: 'public-forum-lite, a long resolution and long names', fmt: 'pf', topic: DRR_LONG, names: ['Bartholomew Montgomery-Featherstonehaugh\nAlexandria Konstantinopoulos-Smythe', 'Maximilian Wolfeschlegelsteinhausenbergerdorff\nCharlotte Dubois-Villeneuve'], pages: [1, 4, 1] },
      { name: 'Lincoln-Douglas', fmt: 'ld', topic: 'Resolved: a just society values liberty over security.', names: ['Ana Reyes', 'Cy Lund'], pages: [1, 3, 1] },
      { name: 'four corners', fmt: 'corners', topic: 'Students should wear uniforms.', pages: [1, 4, 1] },
      { name: 'an impromptu round of fourteen speakers, cards', fmt: 'impromptu', speakers: Array.from({ length: 14 }, (_, i) => 'Speaker name ' + (i + 1)).join('\n'), only: 'previewCardsBtn', pages: 7 },
      { name: 'an impromptu round of fourteen speakers, scoring', fmt: 'impromptu', speakers: Array.from({ length: 14 }, (_, i) => 'Speaker name ' + (i + 1)).join('\n'), only: 'previewScoreBtn', pages: 2 },
      { name: 'a pitch round of three speakers, cards', fmt: 'pitch', speakers: 'Eli\nFay\nGus', only: 'previewCardsBtn', pages: 2 },
    ],
  },
];


async function open(browser, tool, s, theme, view) {
  const page = await prepPage(browser, BASE, view || tool.view || { width: 1100, height: 900 });
  await page.addInitScript(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  // a page that keys its saved state by the date gets one instant for both the key and its clock
  const now = nowForPage();
  if (tool.dated) await page.clock.setFixedTime(now);
  await page.addInitScript(([pairs, dark]) => {
    pairs.forEach(([k, v]) => { if (localStorage.getItem(k) === null) localStorage.setItem(k, v); });
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
  }, [tool.store(s, now), theme === 'dark']);
  await page.goto(`${BASE}/Tools/${tool.file.replace(/ /g, '%20')}`, { waitUntil: 'load' });
  await settle(page, 300);
  if (tool.after && !s.off) { await tool.after(page, s); await settle(page, 100); }
  return page;
}

const READY = 'dialog.pk-preview[data-pk-pages]';
async function openPreview(page, b = ONE[0]) {
  if (b.tab) await page.click(b.tab);
  await page.click('#' + b.preview);
  await page.waitForSelector(READY, { timeout: 30000 });
  await settle(page, 100);
}
const isOff = (page, id) => page.evaluate(i => document.getElementById(i).disabled, id);
const statesFor = (tool, b) => tool.states.filter(s => !s.only || s.only === b.preview);

/** What the open preview shows, beside the live sheet it was copied from. */
/* The sheet's own area is #printArea unless a tool says `areaId` (013's is #printSceneArea). */
let AREA = 'printArea';
const readPreview = (page, piece) => page.evaluate(([piece, areaId]) => {
  const dialog = document.querySelector('dialog.pk-preview');
  const frame = dialog.querySelector('iframe');
  const d = frame.contentDocument;
  const body = d.body;
  const keep = body.style.transform;
  body.style.transform = 'none';
  const pitch = body.getBoundingClientRect().width + 400;
  const pageOf = el => { const rs = el.getClientRects(); return rs.length ? Math.floor((rs[0].left + 0.5) / pitch) : -1; };
  const live = document.getElementById(areaId);
  const pieces = [...d.querySelectorAll(piece)].map(pageOf);
  const shots = c => { try { return c.width + 'x' + c.height + ':' + c.toDataURL().length + ':' + c.toDataURL().slice(-64); } catch (e) { return 'tainted'; } };
  const out = {
    pages: Number(dialog.getAttribute('data-pk-pages')),
    status: dialog.querySelector('.pk-preview-status').textContent,
    pieces, livePieces: live.querySelectorAll(piece).length,
    last: Math.max(-1, ...[...d.querySelectorAll('[data-pk-preview-root] *')].map(pageOf)),
    text: d.querySelector('[data-pk-preview-root]').textContent.replace(/\s+/g, ' ').length,
    // a header row repeated at the top of a later page is the preview's own
    extra: [...d.querySelectorAll('[data-pk-preview-root] tbody > tr[aria-hidden="true"]')].reduce((n, e) => n + e.textContent.replace(/\s+/g, ' ').length, 0),
    liveText: live.textContent.replace(/\s+/g, ' ').length,
    canvases: [...d.querySelectorAll('canvas')].map(shots),
    liveCanvases: [...live.querySelectorAll('canvas')].map(shots),
    paper: [dialog.querySelector('.pk-preview-sheet').style.width, dialog.querySelector('.pk-preview-sheet').style.height],
    printLabel: dialog.querySelector('.pk-preview-print') ? dialog.querySelector('.pk-preview-print').textContent : null,
    focusIn: dialog.contains(document.activeElement),
  };
  body.style.transform = keep;
  return out;
}, [piece, AREA]);

// `area` and `body` leave out which of several areas is showing: that is `rest`,
// read by the tool's own function and compared on its own.
const snapshot = (page, tool) => page.evaluate(([rest, areaId]) => ({
  rest: rest ? (0, eval)('(' + rest + ')')() : '',
  area: document.getElementById(areaId).outerHTML.replace(/ ?\b(active|sheet-asked)\b/g, '').replace(/ class=""/g, ''),
  sheets: [...document.styleSheets].map(s => (s.ownerNode.tagName + ':' + (s.href || s.ownerNode.textContent.length) + ':' + s.media.mediaText + ':' + s.cssRules.length)).join('|'),
  html: [...document.documentElement.attributes].map(a => a.name + '=' + a.value).join('|'),
  body: document.body.className.replace(/ ?\bprint-(bulk|inventory)\b/g, '') + '|' + (document.body.getAttribute('style') || ''),
  kids: document.body.children.length,
  dialogs: document.querySelectorAll('dialog.pk-preview, iframe.pk-preview-frame').length,
}), [tool && tool.rest ? String(tool.rest) : null, AREA]);

/** Run the adopters of one part (or the one `--only` names) and exit. */
export async function runPart(part) {
  const at = process.argv.indexOf('--only');
  const only = at > 0 ? process.argv[at + 1] : null;
  if (at > 0 && !only) { console.log('FAIL --only needs an adopter number'); process.exit(1); }
  const tools = only ? TOOLS.filter(t => t.n === only) : TOOLS.filter(t => PARTS[part].includes(t.n));
  if (!tools.length) { console.log(`FAIL no adopter ${only ? 'numbered ' + only : 'in part ' + part}: nothing was checked`); process.exit(1); }
  const PORT = PORT0 + part - 1;
  BASE = `http://127.0.0.1:${PORT}`;

  console.log(`the print preview (PrintKit.preview, SimKit.mountPrint on the sims) on ${tools.length} adopter${tools.length === 1 ? '' : 's'}${only ? '' : ', part ' + part}: ${tools.map(t => t.n).join(', ')}`);

  const server = await serve(PORT);
  const browser = await launch();

  for (const tool of tools) {
    const T = tool.n;
    AREA = tool.areaId || 'printArea';
    // ---- the page itself -------------------------------------------------------
    const src = fs.readFileSync(path.join(SITE, 'Tools', tool.file), 'utf8');
    const buttons = tool.buttons || ONE;
    for (const b of buttons) {
      const tagRe = tool.tagRe ? tool.tagRe(b) : new RegExp(`<button type="button" class="${tool.kit ? 'sim-btn' : '(?:btn-)?secondary'}[^"]*" id="${b.preview}"[^>]*>([^<]+)</button>\\s*<button [^>]*id="${b.print}"`);
      const tag = (src.match(tagRe) || [])[1];
      eq(tag, b.label || 'Preview pages', `${T}: a "${b.label || 'Preview pages'}" button, a real <button>, right before its print button`);
    }
    if (tool.wiring) {
      tool.wiring.forEach((re, i) => ok(re.test(src), `${T}: the preview is wired as the page's comment says (${i + 1} of ${tool.wiring.length})`));
    } else if (tool.several) {
      eq((src.match(/wirePreview\(els\.preview\w+, /g) || []).length, buttons.length, `${T}: each Preview button is wired to its own sheet`);
      ok(/PrintKit\.preview\(\{ trigger: previewBtn, onPrint: function \(\) \{ printBtn\.click\(\); \}(?:, onClose: function \(\) \{ built = false; \})? \}\)/.test(src), `${T}: and its Print presses the Print button it stands beside`);
    } else {
      ok(/PrintKit\.preview\(\{ trigger: els\.previewBtn, onPrint: printSheet(?:, onClose: function \(\) \{ built = false; \})? \}\)/.test(src), `${T}: it calls PrintKit.preview(), handing over the button and the tool's own print`);
    }
    if (tool.kit) eq((src.match(/PrintKit\.preview\(|SimKit\.mountPrint\(/g) || []).map(x => x.slice(0, 5)), ['SimKi'], `${T}: the sim kit's mountPrint wires the preview, once, and the page calls no PrintKit.preview() itself`);
    else eq((src.match(/PrintKit\.preview\(/g) || []).length, tool.calls || 1, `${T}: PrintKit.preview() is called from ${tool.calls === 2 ? 'two places' : 'one place'}`);
    if (!tool.printBlock) ok(!/@media\s+print/.test(src), `${T}: and the page still has no print block of its own`);

    // ---- the count is the PDF's, in every state --------------------------------
    for (const theme of ['light', 'dark']) {
      for (const s0 of tool.states) for (const [bi, b] of buttons.entries()) {
        if (s0.only && s0.only !== b.preview) continue;
        const s = { ...s0, pages: Array.isArray(s0.pages) ? s0.pages[bi] : s0.pages };
        const what = `${T} ${theme}, ${s.name}${b.what}`;
        const page = await open(browser, tool, s, theme);
        try {
          if (b.tab) await page.click(b.tab);
          if (await isOff(page, b.preview)) {
            // a sheet this state cannot print (017's routes with one station): both buttons are off
            ok(s.pages === 0 && await isOff(page, b.print), `${what}: Preview is off because Print is`);
            continue;
          }
          if (s.label) eq(await page.textContent('#' + b.preview), s.label, `${what}: the button is named for what Print would print`);
          const before = await snapshot(page, tool);
          await openPreview(page, b);
          const p = await readPreview(page, b.piece || tool.piece);
          eq(await page.evaluate(() => window.__printCalls), 0, `${what}: the preview did not call print()`);
          if (s.pages) eq(p.pages, s.pages, `${what}: the preview is ${s.pages} page${s.pages === 1 ? '' : 's'}`);
          eq(p.status, `Page 1 of ${p.pages}`, `${what}: and says so`);
          ok(p.livePieces > 0 && p.pieces.length === p.livePieces, `${what}: every piece of the sheet is in it (${p.pieces.length} of ${p.livePieces})`);
          ok(p.pieces.every(n => n >= 0 && n < p.pages), `${what}: each on a page of the count`);
          ok(p.pieces.every((n, i) => i === 0 || n >= p.pieces[i - 1]), `${what}: in order`);
          eq(p.last, p.pages - 1, `${what}: the last page of the count is the last page with anything on it`);
          eq(p.text - p.extra, p.liveText, `${what}: the text is the sheet's text`);
          eq(p.canvases, p.liveCanvases, `${what}: ${p.liveCanvases.length ? 'each canvas shows the live one\'s pixels' : 'no canvas, as on the sheet'}`);
          if (tool.canvases) ok(p.liveCanvases.length > 0 && new Set(p.canvases).size > 1 || p.liveCanvases.length === 1, `${what}: and they are drawn, not blank copies`);
          eq(p.paper, b.paper || s.paper || tool.paper, `${what}: on the paper setPage() wrote`);
          eq(p.printLabel, 'Print…', `${what}: the preview has its own Print`);
          ok(p.focusIn, `${what}: the focus is inside the dialog`);
          const open1 = await snapshot(page, tool);

          await page.keyboard.press('Escape');
          await settle(page, 100);
          const shut = await snapshot(page, tool);
          eq([shut.dialogs, await page.evaluate(() => document.activeElement.id)], [0, b.preview], `${what}: Escape closes it and the focus is back on the button`);
          if (b.rest) eq(shut.rest, before.rest, `${what}: and what Ctrl+P prints is what it was before the preview`);
          // 023's reteach list borrows #printArea and hands it back, so its sheet is not "as it was while open"
          // 046 empties its sheet on closing (`clears`), which `rest` holds instead
          const same = x => ({ ...x, dialogs: 0, kids: 0, rest: '', area: (T === '023' || tool.clears) && b.rest ? '' : x.area, body: tool.clears ? '' : x.body,
            // 006 takes the @page rule PrintKit.setPage() wrote and the --pk-* variables off again, so the roster's own print is as it was
            sheets: tool.clearsPage ? '' : x.sheets, html: tool.clearsPage ? '' : x.html });
          eq(same(shut), same(open1), `${what}: the sheet, the style sheets and <html> are as they were while it was open`);
          // The paper: open it again and press the preview's own Print, which is
          // how the sheet that was looked at is printed. print() is stubbed, so
          // the page is left as a print dialog would find it; the PDF is that print.
          await openPreview(page, b);
          const again = Number(await page.getAttribute('dialog.pk-preview', 'data-pk-pages'));
          await page.click('.pk-preview-print');
          await page.waitForFunction(() => window.__printCalls > 0, null, { timeout: 15000 }).catch(() => {});
          await settle(page, 100);
          eq([again, await page.evaluate(() => window.__printCalls), (await snapshot(page, tool)).dialogs], [p.pages, 1, 0], `${what}: opened again it has the same count, and its Print closes it and prints once`);
          await page.emulateMedia({ media: null });
          const pdf = pdfPageCount(await page.pdf({ preferCSSPageSize: true, printBackground: false }));
          eq(p.pages, pdf, `${what}: the preview's count is Chromium's PDF page count`);
        } finally { await page.context().close(); }
      }
    }

    // ---- its Print, axe, a phone -------------------------------------------------
    for (const [bi, b] of buttons.entries()) {
      const mine = statesFor(tool, b);
      const s0 = mine[Math.min(3, mine.length - 1)];
      const s = { ...s0, pages: Array.isArray(s0.pages) ? s0.pages[bi] : s0.pages };
      const page = await open(browser, tool, s, 'light');
      try {
        // What the page has without the preview is the a11y sweep's to hold
        // (023's reteach tab, seeded, has a contrast finding of its own).
        if (b.tab) await page.click(b.tab);
        const had = (await a11yScan(page, { impact: 'serious' })).map(v => v.id);
        await openPreview(page, b);
        const violations = await a11yScan(page, { impact: 'serious' });
        eq(violations.map(v => v.id).filter(id => !had.includes(id)), [], `${T}${b.what}: axe finds nothing serious that the preview brought`);
        await page.click('.pk-preview-print');
        await page.waitForFunction(() => window.__printCalls > 0, null, { timeout: 15000 }).catch(() => {});
        await settle(page, 150);
        eq([(await snapshot(page)).dialogs, await page.evaluate(() => window.__printCalls)], [0, 1], `${T}${b.what}: the preview's Print closes it and prints, once`);
        // Close, the third way out (Escape and Print are above)
        if (b.rest) {
          await openPreview(page, b);
          await page.click('.pk-preview-close');
          await settle(page, 100);
          const rest = await page.evaluate(r => (0, eval)('(' + r + ')')(), String(tool.rest));
          const fresh = await open(browser, tool, s, 'light');
          try {
            if (b.tab) await fresh.click(b.tab);
            eq(rest, await fresh.evaluate(r => (0, eval)('(' + r + ')')(), String(tool.rest)), `${T}${b.what}: Close leaves Ctrl+P what it is on a page where nothing was pressed`);
          } finally { await fresh.context().close(); }
        }
      } finally { await page.context().close(); }

      const phone = await open(browser, tool, s, 'light', { width: 375, height: 667 });
      try {
        const wasWide = await phone.evaluate(() => document.documentElement.scrollWidth);
        if (b.tab) await phone.click(b.tab);
        await phone.evaluate(id => document.getElementById(id).scrollIntoView({ block: 'center' }), b.preview);
        const box = await phone.evaluate(id => { const r = document.getElementById(id).getBoundingClientRect(); return { left: r.left, right: r.right, w: r.width }; }, b.preview);
        ok(box.w > 0 && box.left >= 0 && box.right <= Math.max(375, wasWide), `${T}${b.what} phone: the button is on the page (${Math.round(box.left)} to ${Math.round(box.right)})`);
        await openPreview(phone, b);
        const m = await phone.evaluate(wasWide => {
          const dialog = document.querySelector('dialog.pk-preview');
          const r = dialog.getBoundingClientRect();
          return {
            inView: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight,
            buttons: [...dialog.querySelectorAll('button')].every(x => { const q = x.getBoundingClientRect(); return q.left >= r.left && q.right <= r.right && q.width > 0; }),
            pages: Number(dialog.getAttribute('data-pk-pages')),
            sideways: document.documentElement.scrollWidth <= wasWide,
          };
        }, wasWide);
        ok(m.inView && m.buttons, `${T} phone: the dialog and its buttons are inside a 375 x 667 window`);
        if (s.pages) eq(m.pages, s.pages, `${T} phone: the count does not depend on the window`);
        ok(m.sideways, `${T} phone: the preview makes the page no wider than it was`);
      } finally { await phone.context().close(); }
    }

    // ---- a Preview button is off whenever its Print button is ----------------------
    if (tool.off) {
      const page = await open(browser, tool, tool.off, 'light');
      try {
        for (const id of tool.off.buttons) {
          const b = buttons.find(x => x.preview === id);
          if (b.tab) await page.click(b.tab);
          eq([await isOff(page, b.preview), await isOff(page, b.print)], [true, true], `${T}${b.what}: with nothing to print, Preview is off as Print is`);
        }
        eq(await page.locator('dialog.pk-preview').count(), 0, `${T}: and no preview is open`);
      } finally { await page.context().close(); }
    }

    // ---- nothing to preview ------------------------------------------------------
    if (tool.empty) {
      const page = await open(browser, tool, tool.empty, 'light');
      try {
        let said = '';
        if (tool.empty.prep) await tool.empty.prep(page);
        page.on('dialog', async dlg => { said = dlg.message(); await dlg.accept(); });
        await page.click('#previewBtn');
        await settle(page, 300);
        eq(said, tool.empty.says, `${T}: with nothing to print the button says so, as Print does`);
        eq([await page.locator('dialog.pk-preview').count(), await page.evaluate(() => window.__printCalls)], [0, 0], `${T}: and opens no preview and prints nothing`);
      } finally { await page.context().close(); }
    }
  }

  await browser.close();
  await new Promise(r => server.close(r));

  if (!passed && !failed) { console.log('FAIL the suite ran no check'); process.exit(1); }
  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed) { console.log('FAILED:\n  ' + fails.join('\n  ')); process.exit(1); }
  console.log(`PASS — ${passed} green`);
}
