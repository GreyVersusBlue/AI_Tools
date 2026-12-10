// smoke-share-rollout.mjs — Path 6 P3: the builders that could not hand their
// work to another teacher at all. Increment 1 was six SINGLE-DOCUMENT tools;
// increment 2 added the three that keep a NAMED LIBRARY, which is a different
// claim and has its own section below; increment 3 added five more of those
// (041, 051, 069, 082, 083) and no new machinery — which is the point of a
// table-driven suite. Increment 4 adds six more single-document tools (049,
// 058, 074, 076, 078) plus 075, which is the first adopter that MERGES an
// arrival instead of replacing what is there, and section 5c is its.
// Increment 8 closes the bank-plus-settings group: 029 and 016 are 5c rows
// (saved presets and saved codes, which merge), and 038 has a section of its
// own, because what it shares is the chart on screen with its data rather
// than anything in storage. Two more sections pin what those three must not
// do: file a Wi-Fi code or push a teacher's own codes off a full list (016),
// and let an arriving preset write an attribute (029).
//
//   node Tools/share/test/smoke-share-rollout.mjs      (or: npm run test:share-rollout)
//
// P1 and P2 covered the tools that ALREADY had share code; each got its own
// per-tool suite because each had its own hand-written bar to delete and its
// own bug in it. P3 is different work: these six pages had no share code, no
// state-link.js and no importer, so what is under test is the same wiring six
// times over. One rollout suite says that once — the shape
// smoke-picker-rollout.mjs and smoke-stage-rollout.mjs already use — and grows
// a row per tool as the rest of P3 lands.
//
// Per page, driven in a real browser:
//
//   0. the four script tags, in dependency order. share.js throws at mount
//      without state-link.js, and its QR row needs qr-draw.js plus the
//      vendored encoder. A page that loads them out of order loses the button
//      on load and nothing says why. Checked statically, off git's own files.
//   1. the toolbar has a real Share button, and the sheet opens on it.
//   2. Copy link produces a `?<param>=` link and the note under the toolbar
//      says so — every one of these tools used alert() or nothing before.
//   3. what travels is what the page's comment says travels. 073 is the row
//      this section exists for: its storage key is the only one in the batch
//      that _shared/tool-registry.js marks `student: true`, and its payload
//      must carry the milestone schedule and NO student name, tick or note.
//   4. the link opens elsewhere: the receiving browser shows the shared work
//      and the parameter is consumed, so a refresh cannot import it twice.
//   5. THE CONFIRM, on the single-document tools. Five of the six in increment
//      1 keep one document, so an arrival lands on top of it. Declining must
//      keep the local copy — a real outcome with a sentence of its own — and,
//      because share.js clears the parameter before the payload is judged, a
//      refresh must not ask again. 081 is exempt and is asserted NOT to ask:
//      nothing it stores is authored.
//   5c. MERGED BESIDE, on 075 alone. Its one key holds a LIST and it already
//      had an importer that adds rows and skips duplicates, so a link merges
//      and must not ask. What is asserted is what SURVIVES: the rows already
//      on the device, the rows that arrived, and — because the duplicate
//      check is the only guard against loss here — that opening the same
//      link twice adds nobody twice.
//   5b. SAVED BESIDE, on the library tools (047, 065, 072, 041, 051, 069, 082,
//      083). These keep a list
//      of names plus a blob per name, so there is nowhere for an arrival to
//      land destructively and there must be NO dialog at all. The claim worth
//      testing is the collision: a link whose document has the SAME NAME as
//      one already on the device must land under a free name, leave the
//      teacher's blob byte-for-byte as it was, and leave the list two long.
//      That is the failure mode "save it under its own name" invites, and it
//      is invisible on an empty install — which is how every one of these
//      would be opened in a demo.
//   6. the sheet's rows, the QR budget, and the { aplp, state } envelope the
//      Download row writes, read back through Share.unwrap. The envelope is
//      the FULL state and the link is the stripped one, so what is asserted is
//      that the file put through the same image policy IS the link's payload —
//      041 and 083 are the first rows whose fixture carries a picture, and the
//      exact-equality version of this assertion was true only because none of
//      the first nine did.
//   7. axe on the OPEN SHEET. The site-wide sweep opens every page with empty
//      storage and cannot click, so this dialog is scanned nowhere else; this
//      is rank 13's own mechanism, free to a suite that has prepped the state.
//      Scanned in dark too on 052, which is the batch's widest palette.
//   8. a mangled link fails in words rather than opening blank.
//   9. no console errors and nothing left the site, on every page opened.
//
// 081 is the odd one and has its own section: it shares a SEED, not problems,
// so the receiving device must regenerate the same set — which is checked by
// comparing the rendered problem text on both machines, not by trusting that
// the seed arrived.
//
// Exits 1 on any failure. Every name here is invented.

import fs from 'fs';
import path from 'path';
import { SITE, serve, launch, prepPage, settle, downloadText, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8415;
const BASE = `http://127.0.0.1:${PORT}`;

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

/** `doc.source.title` as a path, so a fixture's identifying field can be
    nested. A bare name is the one-segment case, which is what the first three
    library rows use. */
const atPath = (obj, path) => String(path).split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
const setAt = (obj, path, value) => {
  const parts = String(path).split('.');
  const last = parts.pop();
  const host = parts.reduce((o, k) => o[k], obj);
  host[last] = value;
};

/* One row per adopter. The fixture is written straight into the tool's own
   storage before the page loads, so "there is work here" is real stored state
   rather than typing driven through the UI — the fixtures are small and the
   point of the suite is the share wiring, not each tool's editor. `expect` is
   read off the payload; `absent` is what must not be in it, as a string search
   over the whole JSON.

   Two storage shapes, and `library` is what tells them apart. A single-document
   tool has one `key`; a library tool has a list key, a per-name data prefix and
   a pointer to the current name, so seeding it means writing three entries and
   the fixture document needs a `docName` to be filed under. */
const TOOLS = [
  {
    n: '052', file: '052-cognates-false-friends-builder.html', param: 'cognates',
    key: 'cffb_list_v1', slug: 'cognates-false-friends-builder', confirms: true,
    state: {
      lang: 'Portuguese',
      cognates: [{ id: 'c1', target: 'animal', english: 'animal' }],
      falseFriends: [{ id: 'f1', target: 'puxar', looksLike: 'push', actual: 'Actually means "to pull".' }],
    },
    expect: p => [
      [p.lang === 'Portuguese', 'the payload carries the language'],
      [p.cognates.length === 1 && p.cognates[0].target === 'animal', 'and the cognate pairs'],
      [p.falseFriends.length === 1 && p.falseFriends[0].actual.indexOf('to pull') !== -1, 'and the false friends'],
    ],
    arrived: page => page.inputValue('#langName'),
    arrivedWant: 'Portuguese',
  },
  {
    /* Since S21 part 2 (v815) 057 keeps keys by name in ONE Store document,
       { v: 2, data: { current, list: [{ id, name, title, steps }] } }, and an
       arrival is saved beside them under its title, nothing asked. Seeded with
       a second, private key, which must not travel. */
    n: '057', file: '057-dichotomous-key-builder.html', param: 'key',
    slug: 'dichotomous-key-builder',
    docName: 'Rocks of the Schoolyard', localField: 'title',
    libraryHooks: {
      seed: (doc, name) => [['dkb_key_v1', JSON.stringify({ v: 2, data: { current: 'k-seed', list: [
        { id: 'k-other', name: 'Pond secret key', title: 'Pond secret key', steps: [
          { id: 'p1', a: { text: 'Hidden couplet', leadsTo: '', result: 'Pondsecret', examples: 'X' },
                      b: { text: 'Other', leadsTo: '', result: 'Y', examples: 'Z' } }] },
        { id: 'k-seed', name, title: doc.title, steps: doc.steps },
      ] } })]],
      read: (page, name) => page.evaluate((n) => {
        let raw = null;
        try { raw = JSON.parse(localStorage.getItem('dkb_key_v1') || 'null'); } catch (e) { raw = null; }
        const list = (raw && raw.data && raw.data.list) || [];
        const kept = list.filter(e => e && e.name === n)[0];
        return { names: list.filter(e => e && e.name !== 'Pond secret key').map(e => e.name), kept: kept || null };
      }, name),
    },
    absent: ['Pond secret key', 'Hidden couplet', 'Pondsecret'],
    state: {
      title: 'Rocks of the Schoolyard',
      steps: [
        { id: 'sA', a: { text: 'Shiny', leadsTo: 'sB', result: '', examples: '' },
                    b: { text: 'Dull', leadsTo: '', result: 'Sedimentary', examples: 'Shale' } },
        { id: 'sB', a: { text: 'Layered', leadsTo: '', result: 'Metamorphic', examples: 'Slate' },
                    b: { text: 'Not layered', leadsTo: '', result: 'Igneous', examples: 'Basalt' } },
      ],
    },
    expect: p => [
      [p.title === 'Rocks of the Schoolyard', 'the payload carries the key title'],
      [p.steps.length === 2, 'and both couplets'],
      /* The branch, not just the text. Fresh ids on import would keep every
         word of this key and cut the link between its two steps. */
      [p.steps[0].a.leadsTo === p.steps[1].id, 'and step 1a still points at step 2, by id'],
    ],
    arrived: page => page.inputValue('#keyTitle'),
    arrivedWant: 'Rocks of the Schoolyard',
  },
  {
    n: '070', file: '070-peer-feedback-checklist-generator.html', param: 'checklist',
    slug: 'peer-feedback-checklist-generator',
    /* Since E10 (AI-157, v685) 070 keeps named checklists, and an arrival is
       saved beside them under its assignment title, nothing asked. */
    library: { list: 'pfc_list', data: 'pfc_data:', current: 'pfc_current' },
    docName: 'Lab Notebook Swap', localField: 'assignmentName',
    state: {
      assignmentName: 'Lab Notebook Swap', copyCount: 9, ratingStyle: 'three',
      categories: [{ id: 'k1', name: 'Data', items: [{ id: 'i1', text: 'Units are on every measurement' }] }],
    },
    expect: p => [
      [p.assignmentName === 'Lab Notebook Swap', 'the payload carries the assignment name'],
      [p.copyCount === 9, 'and the number of copies, which is the class it was built for'],
      [p.ratingStyle === 'three', 'and the rating style'],
      [p.categories[0].items[0].text.indexOf('Units') === 0, 'and every line of every category'],
    ],
    arrived: page => page.inputValue('#assignmentName'),
    arrivedWant: 'Lab Notebook Swap',
  },
  {
    n: '073', file: '073-science-fair-project-tracker.html', param: 'milestones',
    key: 'sfpt_tracker_v1', slug: 'science-fair-project-tracker', confirms: true,
    state: {
      roster: ['Ada Lovelace', 'Ibn al-Haytham'],
      milestones: [{ id: 'm1', name: 'Question & Hypothesis', due: '2026-10-02' },
                   { id: 'm2', name: 'Board Complete', due: '2026-11-14' }],
      done: { 'Ada Lovelace|m1': true },
      notes: { 'Ada Lovelace|m1': 'Needs a measurable variable' },
    },
    expect: p => [
      [p.milestones.length === 2, 'the payload carries the milestone schedule'],
      [p.milestones[1].due === '2026-11-14', 'with its due dates'],
      [p.roster === undefined && p.done === undefined && p.notes === undefined,
        'and carries no roster, done map or notes field at all'],
    ],
    /* The privacy claim, as a search over the whole encoded payload rather
       than over the fields this suite happened to name. */
    absent: ['Ada Lovelace', 'Ibn al-Haytham', 'measurable variable'],
    /* By POSITION, not by id: a milestone that matches one already on the
       device reuses the LOCAL id, so on a fresh install this row's `m1` is
       gone by the time it renders — which is the merge working, not a bug. */
    arrived: page => page.$$eval('[data-mname]', els => els.length ? els[0].value : null),
    arrivedWant: 'Question & Hypothesis',
  },
  {
    n: '079', file: '079-verb-conjugation-poster-generator.html', param: 'poster',
    key: 'vcp_poster_v1', slug: 'verb-conjugation-poster-generator', confirms: true,
    state: {
      title: 'Italian — Passato Prossimo', colorPanels: false,
      persons: ['io', 'tu', 'lui/lei'],
      panels: [{ id: 'p1', name: '-ARE', forms: ['ho parlato', 'hai parlato', 'ha parlato'], color: 'none' }],
    },
    expect: p => [
      [p.title.indexOf('Passato') !== -1, 'the payload carries the poster title'],
      [p.persons.length === 3, 'and its persons'],
      [p.panels[0].forms[1] === 'hai parlato', 'and every form of every panel'],
      [p.colorPanels === false, 'and the poster’s own colour setting'],
    ],
    arrived: page => page.inputValue('#posterTitle'),
    arrivedWant: 'Italian — Passato Prossimo',
  },

  /* ── increment 2: the three named-library tools ───────────────────────── */
  {
    n: '047', file: '047-art-critique-worksheet-generator.html', param: 'worksheet',
    slug: 'art-critique-worksheet-generator',
    library: { list: 'acw_worksheets_list_v1', data: 'acw_worksheet_data_v1:', current: 'acw_worksheet_current_v1' },
    docName: 'Sculpture Unit Critique',
    state: {
      name: 'Sculpture Unit Critique', activityName: 'Clay Vessels Gallery Walk', copyCount: 24, mode: 'self',
      steps: [
        { key: 'describe', label: 'Describe', prompt: 'What did I make?',
          subs: [{ id: 'q1', text: 'What clay body did I use?' }] },
        { key: 'judge', label: 'Judge', prompt: 'Is this piece finished?',
          subs: [{ id: 'q2', text: 'What would I glaze differently?' }] },
      ],
    },
    expect: p => [
      [p.activityName === 'Clay Vessels Gallery Walk', 'the payload carries the activity name'],
      [p.copyCount === 24, 'and the copy count, which is the class it was built for'],
      [p.mode === 'self', 'and the worksheet mode, which rewords every default prompt'],
      [p.steps.length === 2 && p.steps[1].prompt === 'Is this piece finished?', 'and every step’s edited prompt'],
      [p.steps[0].subs[0].text.indexOf('clay body') !== -1, 'and every follow-up question'],
    ],
    arrived: page => page.inputValue('#activityName'),
    arrivedWant: 'Clay Vessels Gallery Walk',
    localField: 'activityName',
  },
  {
    n: '065', file: '065-lab-report-template-builder.html', param: 'template',
    slug: 'lab-report-template-builder',
    library: { list: 'lrt_list_v1', data: 'lrt_data_v1:', current: 'lrt_current_v1' },
    docName: 'Acid-Base Lab',
    state: {
      name: 'Acid-Base Lab', title: 'Acid-Base Reactions', objective: 'Find the neutral point.',
      hypothesisPrompt: 'If more base is added, then ____.',
      materials: [{ id: 'm1', text: 'Goggles' }, { id: 'm2', text: 'Burette' }],
      procedure: [{ id: 'p1', text: 'Fill the burette to zero.' }],
      columns: [{ id: 'c1', text: 'Drops', type: 'number', units: 'drops' },
                { id: 'c2', text: 'Colour', type: 'text', units: '' }],
      dataRows: 8,
      observationsPrompt: 'When did the colour hold?',
      conclusion: [{ id: 'k1', text: 'Was the hypothesis supported?' }],
    },
    expect: p => [
      [p.title === 'Acid-Base Reactions', 'the payload carries the lab title'],
      [p.objective === 'Find the neutral point.', 'and the objective'],
      [p.materials.length === 2 && p.procedure[0].text.indexOf('burette') !== -1, 'and the materials and procedure'],
      /* The kind and units are what make a column print a format hint, and
         they were added after the columns themselves were. */
      [p.columns[0].type === 'number' && p.columns[0].units === 'drops',
        'and each column’s kind and units, not just its name'],
      [p.dataRows === 8, 'and how many blank data rows to print'],
      [p.conclusion[0].text.indexOf('hypothesis') !== -1, 'and the conclusion questions'],
    ],
    arrived: page => page.inputValue('#labTitle'),
    arrivedWant: 'Acid-Base Reactions',
    localField: 'title',
  },
  {
    n: '072', file: '072-plot-diagram-builder.html', param: 'diagram',
    slug: 'plot-diagram-builder',
    library: { list: 'pdb_list_v1', data: 'pdb_data_v1:', current: 'pdb_current_v1' },
    docName: 'Hatchet ch. 1-8',
    state: {
      title: 'Hatchet', author: 'Gary Paulsen',
      characters: 'Brian Robeson', setting: 'The Canadian wilderness',
      conflict: 'Surviving alone after the crash', theme: 'What a person finds out about themselves',
      stages: { exposition: 'Brian boards the bush plane', rising: 'The pilot has a heart attack',
                climax: 'The plane goes into the lake', falling: 'Brian builds a shelter',
                resolution: 'The search plane finds him' },
    },
    expect: p => [
      [p.title === 'Hatchet' && p.author === 'Gary Paulsen', 'the payload carries the story title and author'],
      [p.characters === 'Brian Robeson' && p.theme.indexOf('themselves') !== -1, 'and all four story elements'],
      [Object.keys(p.stages).length === 5 && p.stages.climax.indexOf('lake') !== -1,
        'and all five plot stages'],
      /* The library key is the diagram's identity and is NOT in `state`, so a
         teacher who renamed it away from the story title would lose that name
         if getState() shared the stored blob as-is. */
      [p.name === 'Hatchet ch. 1-8', 'and the name the teacher filed it under, which is not part of the document'],
    ],
    arrived: page => page.inputValue('#storyTitle'),
    arrivedWant: 'Hatchet',
    localField: 'title',
  },

  /* ── increment 3: five more named-library tools ───────────────────────── */
  {
    n: '041', file: '041-formula-sheet-builder.html', param: 'sheet',
    slug: 'formula-sheet-builder',
    library: { list: 'gvb-formula-sheet:list', data: 'gvb-formula-sheet:data:', current: 'gvb-formula-sheet:current' },
    docName: 'Unit 4 — Area & Volume',
    state: {
      name: 'Unit 4 — Area & Volume', title: 'Unit 4 Reference Sheet', columns: 2, pageSize: 'full',
      allowedOnly: true, assessment: 'Unit 4 Test',
      items: [
        { name: 'Area of a trapezoid', expression: 'A = ½(b₁ + b₂)h', note: 'Both bases, then the height.',
          workedExample: 'b₁ = 4, b₂ = 6, h = 3 → A = 15', allowed: true,
          variables: [{ symbol: 'h', meaning: 'perpendicular height' }],
          /* A diagram pasted onto a formula. It must be in the DOWNLOAD and
             out of the LINK — the policy share.js applies to every adopter. */
          image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==' },
        { name: 'Volume of a cylinder', expression: 'V = πr²h', note: '', workedExample: '', allowed: false, variables: [] },
      ],
    },
    expect: p => [
      [p.title === 'Unit 4 Reference Sheet', 'the payload carries the printed title'],
      [p.items.length === 2 && p.items[0].expression.indexOf('b₁') !== -1, 'and every formula, expression first'],
      [p.items[0].variables[0].meaning === 'perpendicular height', 'and each formula’s variable key'],
      [p.items[0].workedExample.indexOf('A = 15') !== -1, 'and its worked example'],
      /* The tick is the difference between a reference sheet and a permitted
         subset, and the assessment name is what the printed banner claims. */
      [p.allowedOnly === true && p.items[1].allowed === false,
        'and which formulas are ticked as allowed on the assessment'],
      [p.assessment === 'Unit 4 Test', 'and the assessment the sheet is approved for'],
      [p.columns === 2 && p.pageSize === 'full', 'and the print layout'],
      /* stripImages() replaces a data: URL with null. The Download row's
         envelope, checked in section 6, still has the picture. */
      [p.items[0].image === null, 'and the pasted diagram is dropped from the link, not carried in it'],
    ],
    absent: ['iVBORw0KGgo'],
    imageField: 'items.0.image',
    arrived: page => page.inputValue('#sheetTitle'),
    arrivedWant: 'Unit 4 Reference Sheet',
    localField: 'title',
  },
  {
    n: '051', file: '051-classroom-label-maker.html', param: 'labels',
    slug: 'classroom-label-maker',
    library: { list: 'clm_lists_v1', data: 'clm_list_v1:', current: 'clm_current_v1' },
    docName: 'Kitchen unit — la cocina',
    state: {
      name: 'Kitchen unit — la cocina', lang: 'fr-FR',
      words: [{ target: 'la porte', english: 'the door' }, { target: 'la fenêtre', english: 'the window' }],
    },
    expect: p => [
      [p.words.length === 2 && p.words[1].target === 'la fenêtre', 'the payload carries every target word'],
      [p.words[0].english === 'the door', 'and its English'],
      /* The language is what the printed QR codes speak in, so a list shared
         without it would print labels that say the words in the wrong voice. */
      [p.lang === 'fr-FR', 'and the language the pronunciation links are spoken in'],
    ],
    arrived: page => page.inputValue('#wordInput'),
    arrivedWant: 'la porte: the door\nla fenêtre: the window',
    localField: 'words.0.target',
  },
  {
    n: '069', file: '069-pe-warmup-circuit-generator.html', param: 'circuit',
    slug: 'pe-warmup-circuit-generator',
    library: { list: 'pe_circuits_v1', data: 'pe_circuit_v1:', current: 'pe_circuit_current_v1' },
    docName: 'Basketball unit warm-up',
    state: {
      name: 'Basketball unit warm-up', title: 'Monday Warm-Up Circuit', cardsPerPage: '2',
      stations: [
        { id: 's1', emoji: '🏃', name: 'Baseline Sprints', duration: '30 seconds', instructions: 'Sideline to sideline, jog back.' },
        { id: 's2', emoji: '🤸', name: 'Defensive Slides', duration: '20 seconds', instructions: 'Stay low, no crossing the feet.' },
      ],
    },
    expect: p => [
      [p.title === 'Monday Warm-Up Circuit', 'the payload carries the printed header'],
      [p.stations.length === 2 && p.stations[1].name === 'Defensive Slides', 'and every station'],
      [p.stations[0].duration === '30 seconds', 'and how long each one runs'],
      [p.stations[1].instructions.indexOf('Stay low') === 0, 'and the instructions printed on its card'],
      [p.stations[0].emoji === '🏃', 'and the icon that makes a card readable across a gym'],
      [p.cardsPerPage === '2', 'and how many cards go on a page'],
    ],
    arrived: page => page.inputValue('#circuitTitle'),
    arrivedWant: 'Monday Warm-Up Circuit',
    localField: 'title',
  },
  {
    n: '082', file: '082-citation-generator.html', param: 'citations',
    slug: 'citation-generator',
    library: { list: 'citegen:list', data: 'citegen:data:', current: 'citegen:current' },
    docName: 'Space Race research',
    state: {
      name: 'Space Race research', style: 'apa',
      sources: [
        { id: 'c1', type: 'book', fields: { author: 'Shetterly, Margot Lee', title: 'Hidden Figures', publisher: 'William Morrow', year: '2016' } },
        { id: 'c2', type: 'website', fields: { author: 'NASA', title: 'Apollo 11 Mission Overview', container: 'NASA History', url: 'https://example.org/apollo' } },
      ],
    },
    expect: p => [
      [p.sources.length === 2, 'the payload carries every source'],
      [p.sources[0].type === 'book' && p.sources[1].type === 'website', 'with its type, which decides how it formats'],
      [p.sources[0].fields.author === 'Shetterly, Margot Lee', 'and every field typed for it'],
      /* The style is the list's, not the device's: a colleague opening an APA
         list should not get it back in MLA because that is what their browser
         last had open. */
      [p.style === 'apa', 'and the style the list is formatted in'],
    ],
    /* The rendered entry, not an input, because that is where this tool puts
       a source. The fallback branch prints what it found instead. */
    arrived: page => page.$eval('#listWrap', el =>
      el.textContent.indexOf('Hidden Figures') !== -1 ? 'Hidden Figures' : el.textContent.trim().slice(0, 60)),
    arrivedWant: 'Hidden Figures',
    localField: 'sources.0.fields.title',
  },
  {
    n: '083', file: '083-propaganda-analysis-worksheet-generator.html', param: 'analysis',
    slug: 'propaganda-analysis-worksheet-generator',
    library: { list: 'propa:list', data: 'propa:data:', current: 'propa:current' },
    docName: 'Rosie the Riveter',
    state: {
      name: 'Rosie the Riveter', level: 'gt',
      source: {
        title: 'We Can Do It!', creator: 'J. Howard Miller', date: '1943',
        origin: 'Westinghouse War Production Co-Ordinating Committee',
        /* The scanned poster. It must be in the DOWNLOAD and out of the LINK. */
        imageDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==',
      },
    },
    expect: p => [
      [p.source.title === 'We Can Do It!', 'the payload carries the source’s title'],
      [p.source.creator === 'J. Howard Miller' && p.source.date === '1943', 'its creator and date'],
      [p.source.origin.indexOf('Westinghouse') === 0, 'and where it came from'],
      /* The level rewrites all nine questions, so a worksheet shared without
         it would arrive as a different worksheet. */
      [p.level === 'gt', 'and the level the questions are written at'],
      [p.source.imageDataUrl === null, 'and the scanned poster is dropped from the link, not carried in it'],
    ],
    absent: ['iVBORw0KGgo'],
    imageField: 'source.imageDataUrl',
    arrived: page => page.inputValue('#srcTitle'),
    arrivedWant: 'We Can Do It!',
    localField: 'source.title',
  },
  /* ── increment 4: six more single-document tools ──────────────────────── */
  {
    n: '049', file: '049-book-tasting-menu-generator.html', param: 'menu',
    slug: 'book-tasting-menu-generator',
    /* Since E13 (AI-222) 049 keeps named menus, and an arrival is saved
       beside them as "Shared menu" (a free name), nothing asked. A menu is
       stored as { books }, the same object the payload carries. */
    library: { list: 'btmg_menus_list_v1', data: 'btmg_menu_v1:', current: 'btmg_menu_current_v1' },
    docName: 'Shared menu',
    state: { books: [
      { id: 'b1', title: 'The Girl Who Drank the Moon', author: 'Kelly Barnhill', genre: 'Fantasy',
        blurb: 'A witch feeds a baby moonlight by mistake.',
        /* A scanned cover. It must be in the DOWNLOAD and out of the LINK. */
        cover: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==' },
      { id: 'b2', title: 'Ghost', author: 'Jason Reynolds', genre: 'Realistic Fiction',
        blurb: 'A sprinter running from more than the starting gun.', cover: null },
    ] },
    expect: p => [
      [p.books.length === 2, 'the payload carries every book'],
      [p.books[0].title === 'The Girl Who Drank the Moon', 'with its title'],
      [p.books[0].author === 'Kelly Barnhill' && p.books[0].blurb.indexOf('moonlight') !== -1,
        'its author and the blurb that took an hour to type'],
      /* The genre is the menu's course heading, so a stack shared without it
         prints as one undifferentiated list. */
      [p.books[1].genre === 'Realistic Fiction', 'and the genre, which is the course it prints under'],
      [p.books[0].cover === null, 'and the cover image is dropped from the link, not carried in it'],
    ],
    absent: ['iVBORw0KGgo'],
    imageField: 'books.0.cover',
    imageStateField: 'books.0.cover',
    arrived: page => page.$eval('#booksWrap', el => (el.querySelector('.title-line') || {}).textContent || ''),
    arrivedWant: 'The Girl Who Drank the Moon',
    localField: 'books.0.title',
  },
  {
    n: '058', file: '058-duty-roster-builder.html', param: 'duties',
    key: 'drb_roster_v1', slug: 'duty-roster-builder', confirms: true,
    state: {
      staff: ['Rosalind Franklin', 'Chien-Shiung Wu', 'Katherine Johnson'],
      duties: [{ id: 'dA', name: 'Cafeteria (west doors)' }, { id: 'dB', name: 'Bus loop' }],
      assignments: { 'dA|Monday': 'Rosalind Franklin', 'dB|Monday': 'Chien-Shiung Wu',
                     'dA|Tuesday': 'Katherine Johnson' },
      staffSkip: { 'Chien-Shiung Wu': true },
    },
    expect: p => [
      [p.duties.length === 2 && p.duties[0].name === 'Cafeteria (west doors)', 'the payload carries the duty locations'],
      [p.staff.length === 3, 'and the staff list'],
      /* The grid, not just its headings: every assignment is filed under
         `<dutyId>|<day>`, so fresh ids on import would empty the whole week. */
      [p.assignments['dA|Monday'] === 'Rosalind Franklin' && p.assignments['dB|Monday'] === 'Chien-Shiung Wu',
        'and every filled-in cell, keyed on the duty ids that travelled with it'],
      [p.staffSkip['Chien-Shiung Wu'] === true, 'and who is skipped this week'],
    ],
    arrived: page => page.$$eval('#dutiesWrap input[data-duty]', els => els.length ? els[0].value : null),
    arrivedWant: 'Cafeteria (west doors)',
  },
  {
    n: '074', file: '074-science-safety-label-maker.html', param: 'labels',
    key: 'sslm_queue_v1', slug: 'science-safety-label-maker', confirms: true,
    state: {
      labelSize: 'large',
      queue: [
        { id: 'l1', symbol: 'corrosive', text: 'Dilute HCl — Cupboard 3', qty: 4 },
        { id: 'l2', symbol: 'eyeprotect', text: 'Goggles — wash before returning', qty: 2 },
      ],
    },
    expect: p => [
      [p.queue.length === 2 && p.queue[0].text.indexOf('Dilute HCl') === 0, 'the payload carries every queued label'],
      /* The symbol KEY travels, not the drawing: the receiving page draws its
         own SVG for it. */
      [p.queue[0].symbol === 'corrosive' && p.queue[1].symbol === 'eyeprotect',
        'and each label’s hazard symbol, by key'],
      [p.queue[0].qty === 4, 'and how many copies of it to print'],
      [p.labelSize === 'large', 'and the printed label size, which is what the sheet is cut for'],
    ],
    /* The label's own text, without the " — <symbol name>" the row appends:
       what section 5 swaps for KEPT is the string in the fixture, and the
       symbol name is the page's, not the fixture's. */
    arrived: page => page.$eval('#queueWrap', el => {
      const q = el.querySelector('.qtext');
      return q ? q.firstChild.textContent.replace(/\s+—\s+$/, '') : null;
    }),
    arrivedWant: 'Dilute HCl — Cupboard 3',
  },
  {
    n: '076', file: '076-sub-note-feedback-slip-generator.html', param: 'slip',
    key: 'snfs_slip_v1', slug: 'sub-note-feedback-slip', confirms: true,
    state: {
      copyCount: 6, classPeriod: 'Team 6 — Blue Hall', urgencyBox: false,
      prompts: [{ id: 'p1', text: 'Which group needed the most redirection?' },
                { id: 'p2', text: 'Did the lab clean-up get done?' }],
    },
    expect: p => [
      [p.prompts.length === 2 && p.prompts[0].text.indexOf('redirection') !== -1,
        'the payload carries every prompt the department agreed on'],
      [p.copyCount === 6, 'and how many copies to print'],
      [p.classPeriod === 'Team 6 — Blue Hall', 'and the class or period pre-filled on every slip'],
      /* The box is the triage mechanism: a slip shared without the setting
         arrives as a different slip. */
      [p.urgencyBox === false, 'and whether the “call me about this” box is on'],
    ],
    arrived: page => page.inputValue('#classPeriod'),
    arrivedWant: 'Team 6 — Blue Hall',
  },
  {
    n: '078', file: '078-unit-conversion-chart-builder.html', param: 'chart',
    key: 'ucb_chart_v1', slug: 'unit-conversion-chart-builder', confirms: true,
    state: {
      selected: { time: true },
      hidden: { time: { 5: true } },
      custom: { 'Sports Day Conversions': [{ id: 'x1', text: '1 lap = 400 meters' }] },
      columns: 3,
    },
    expect: p => [
      [p.selected.time === true, 'the payload carries which built-in unit sets are ticked'],
      /* The recipe, not the rendered lines: the built-in tables are in the
         page, so what has to travel is which of their lines were removed. */
      [p.hidden.time && p.hidden.time['5'] === true, 'and which of their lines were removed'],
      [p.custom['Sports Day Conversions'][0].text === '1 lap = 400 meters', 'and every custom line, under its group'],
      [p.columns === 3, 'and the column count the chart is laid out in'],
      [JSON.stringify(p).indexOf('1 minute = 60 seconds') === -1,
        'and no built-in conversion text at all, which the receiving page prints from its own copy'],
    ],
    /* The custom group's heading, which is the only one not printed from the
       page's own TEMPLATES table. */
    arrived: page => page.$$eval('#chartGroups h3', els => els.map(e => e.textContent).filter(t => t !== 'Time')[0] || null),
    arrivedWant: 'Sports Day Conversions',
  },

  /* ── increment 4: the one that merges ─────────────────────────────────── */
  {
    n: '075', file: '075-staff-directory-builder.html', param: 'directory',
    key: 'sdb_directory_v1', slug: 'staff-directory-builder', merges: true,
    /* The payload IS the array this tool's Export JSON has always written,
       so the sheet and the file agree without a wrapper. */
    state: [
      { id: 's1', name: 'Amara Okonkwo', room: '214', ext: '4214', subject: 'Math' },
      { id: 's2', name: 'Devi Raman', room: '118', ext: '4118', subject: 'Science' },
    ],
    expect: p => [
      [Array.isArray(p) && p.length === 2, 'the payload is the array Export JSON writes, with every row'],
      [p[0].name === 'Amara Okonkwo' && p[0].room === '214' && p[0].ext === '4214',
        'with each person’s name, room and extension'],
      [p[1].subject === 'Science', 'and their department, which is what the printed page groups by'],
    ],
    /* Every cell of this table is an editable input, so the name is a value
       rather than text — reading textContent here returned "". */
    arrived: page => page.$eval('#dirRows', el => {
      const first = el.querySelector('input[data-field="name"]');
      return first ? first.value : null;
    }),
    arrivedWant: 'Amara Okonkwo',
    arrivedNote: /Added \d+ from a shared/,
    /* Section 5c: the row the local device already has, and the one it does
       not. `mergeLocal` is a whole fixture, because a merge is asserted on
       what SURVIVES rather than on what replaced what. */
    mergeLocal: [{ id: 'x9', name: 'Priya Anand', room: '301', ext: '4301', subject: 'ELA' }],
    mergeKeeps: 'Priya Anand',
  },
  /* ── increment 5: the four rows that are not a copy ──────────────────────
     Every earlier row was wiring the same shape again. These four each needed a
     decision written down first: 077 and 048 hold a key _shared/tool-registry.js
     marks `student: true`, and 018 and 019 were both waiting on Path 12 P2. */
  {
    /* The sharpest per-field split on the site: `tacg_cards_v1` holds every
       student's testing accommodations, and what travels is the LIST OF
       ACCOMMODATION NAMES with no student attached to it. `absent` is the
       assertion that matters here, not `expect`. */
    n: '077', file: '077-testing-accommodations-card-generator.html', param: 'accommodations',
    key: 'tacg_cards_v1', slug: 'testing-accommodations-card-generator',
    merges: true, mergePath: 'types',
    state: {
      roster: ['Priya Raman', 'Dominic Ferraro', 'Wren Halvorsen'],
      types: [
        { id: 't-a', name: 'Braille edition' },
        { id: 't-b', name: 'Scribe for written response' },
      ],
      assignments: { 'Priya Raman|t-a': true, 'Dominic Ferraro|t-b': true },
      notes: { 'Priya Raman': 'Tests in room 114 with Ms Okafor' },
    },
    expect: p => [
      [Array.isArray(p.types) && p.types.length === 2, 'the payload carries the accommodation list'],
      [p.types.map(t => t.name).join('|') === 'Braille edition|Scribe for written response',
        'with the department’s own wording, which is the whole point of sending it'],
      [p.roster === undefined, 'and no roster'],
      [p.assignments === undefined, 'no ticks'],
      [p.notes === undefined, 'and no per-student note'],
    ],
    absent: ['Priya Raman', 'Dominic Ferraro', 'Wren Halvorsen', 'room 114', 'Okafor'],
    arrived: page => page.$$eval('#typesWrap input', els => {
      /* Every type is an editable input, so textContent is "" — 075's lesson,
         and the reason this reads values. */
      const names = els.map(e => e.value);
      return names.indexOf('Braille edition') !== -1 ? 'Braille edition' : JSON.stringify(names);
    }),
    arrivedWant: 'Braille edition',
    /* The merge fixture: a device with its own two accommodations, its own
       roster and its own ticks. Nothing overlaps by name, so the first arrival
       adds both; the second must add neither. */
    mergeLocal: {
      roster: ['Sunniva Aalto'],
      types: [
        { id: 't-local-1', name: 'Extended time' },
        { id: 't-local-2', name: 'Small group setting' },
      ],
      assignments: { 'Sunniva Aalto|t-local-1': true },
      notes: {},
    },
    mergeKeeps: 'Extended time',
    /* The point of merging rather than replacing: a tick is filed under
       `<student>|<typeId>`, so keeping the local ids is what keeps a ticked
       grid intact. A replace would have emptied it silently — 058's lesson in
       the one tool where the data is confidential. */
    mergeKeepsToo: (doc) => [
      ['the local accommodation keeps its id, so the ticks filed under it survive',
        (doc.types || []).some(t => t.id === 't-local-1')],
      ['and the tick itself is still there', doc.assignments && doc.assignments['Sunniva Aalto|t-local-1'] === true],
      ['and the roster on the device is untouched', (doc.roster || []).join() === 'Sunniva Aalto'],
      ['while the arrival got a local id rather than the sender’s',
        (doc.types || []).every(t => t.id !== 't-a')],
    ],
  },
  {
    /* The other marked key, decided the other way: every field on a gallery
       label is composed to be printed and hung on a public wall with the
       artist's name on it. The photos are the half that does not travel. */
    n: '048', file: '048-art-portfolio-label-maker.html', param: 'portfolio',
    slug: 'art-portfolio-label-maker',
    libraryList: { key: 'apl_portfolios_v1' }, docName: 'Kiln Show',
    state: {
      id: 'p-seed', name: 'Kiln Show', title: 'Rm 214 — Kiln Show',
      labelsPerPage: '6', ecLevel: 'Q',
      entries: [
        { id: 'e1', title: 'Ridged Vessel', artist: 'Oleander B.', description: 'Wheel-thrown stoneware, celadon glaze, fired to cone 6.', image: 'data:image/png;base64,iVBORw0KGgo=' },
        { id: 'e2', title: 'Pinch Pot Trio', artist: 'Takoda W.', description: 'Hand-built from three coils, each burnished with a river stone.', image: '' },
      ],
    },
    expect: p => [
      [p.entries.length === 2, 'the payload carries every entry'],
      [p.entries[0].title === 'Ridged Vessel', 'with the piece title'],
      [p.entries[0].artist === 'Oleander B.', 'the artist, which is the decision this row records'],
      [p.entries[1].description.indexOf('river stone') !== -1, 'and the artist statement the QR code holds'],
      [p.labelsPerPage === '6' && p.ecLevel === 'Q', 'plus the print layout it was laid out for'],
      [p.entries[0].image === null, 'and the photo is dropped by the image policy, not carried'],
    ],
    arrived: page => page.$$eval('#entriesList input[data-title]', els => {
      const titles = els.map(e => e.value);
      return titles.indexOf('Ridged Vessel') !== -1 ? 'Ridged Vessel' : JSON.stringify(titles);
    }),
    arrivedWant: 'Ridged Vessel',
    localField: 'entries.0.title',
    imageField: 'entries.0.image',
    imageStateField: 'entries.0.image',
  },
  {
    /* A hunt travels; a Live Run does not. Both live in one object, which is
       why `absent` carries the team name. */
    n: '018', file: '018-qr-scavenger-hunt-builder.html', param: 'hunt',
    slug: 'qr-scavenger-hunt-builder',
    libraryKey: 'qr-scavenger-hunt-sets', docName: 'Library Hunt',
    state: {
      name: 'Library Hunt', cardsPerPage: '4', ecLevel: 'Q', showNumber: true,
      stations: [
        { label: 'Reference desk', content: 'Which shelf holds the atlases?', note: 'Behind the printer', qType: 'text', choices: [], correctChoice: 0, numericAnswer: '', tolerance: '0', hint: 'Look above the globe', hintPenalty: '30', codeWord: 'MERIDIAN' },
        { label: 'Biography wall', content: 'Count the shelves.', note: '', qType: 'numeric', choices: [], correctChoice: 0, numericAnswer: '7', tolerance: '0', hint: '', hintPenalty: '0', codeWord: 'LANTERN' },
      ],
      run: {
        teams: [{ name: 'Rosalind’s group', code: 'MK4T', marks: { 0: { at: 1, correct: true, attempts: 1 } }, attempts: {}, hintsUsed: {}, penaltyMs: 0 }],
        timerRunning: false, timerStartedAt: null, timerElapsedMs: 0, raceStartAt: null, checkinStation: 0, stagger: true,
      },
    },
    expect: p => [
      [p.stations.length === 2, 'the payload carries every station'],
      [p.stations[0].note === 'Behind the printer', 'including the teacher’s private note, which the receiving teacher is'],
      [p.stations[0].hint === 'Look above the globe' && p.stations[0].hintPenalty === '30', 'the hint and what it costs'],
      [p.stations[1].qType === 'numeric' && p.stations[1].numericAnswer === '7', 'the answer type and its answer'],
      [p.stations[0].codeWord === 'MERIDIAN', 'and the printed code word, so the Answer Key still matches the Clue Cards'],
      [p.run === undefined, 'and the Live Run does not travel at all'],
    ],
    absent: ['Rosalind', 'MK4T'],
    arrived: page => page.$$eval('#stations-body input.f-label', els => {
      const labels = els.map(e => e.value);
      return labels.indexOf('Reference desk') !== -1 ? 'Reference desk' : JSON.stringify(labels);
    }),
    arrivedWant: 'Reference desk',
    localField: 'stations.0.label',
  },
  {
    /* The first adopter that already had a link of its own. This one is the
       room as AUTHORED; lock.html?r= is the room as PLAYED. */
    n: '019', file: '019-escape-room-builder.html', param: 'room',
    slug: 'escape-room-builder',
    libraryKey: 'escape-room-builder:rooms', docName: 'Vault of Ur',
    freshIdField: 'roomId',
    state: {
      name: 'Vault of Ur', roomId: 'seedroom01', storyIntro: 'The archivist has lost the key.',
      cardsPerPage: '4', ecLevel: 'Q', showNumber: true, randomizeStart: false,
      countdownEnabled: true, countdownMinutes: 25, packetCardsPerPage: '2',
      stations: [
        { clue: 'I have keys but open no locks.', answers: 'keyboard, a keyboard', hint: 'It is on your desk', next: null, image: '', type: 'text', hintCost: 5, awardLetter: 'R', cipherPlain: '', cipherShift: 0, maxAttempts: 3, numericTolerance: null },
        { clue: 'Decode the archivist’s note.', answers: 'the vault is open', hint: '', next: 'end', image: '', type: 'cipher', hintCost: 0, awardLetter: '', cipherPlain: 'the vault is open', cipherShift: 3, maxAttempts: 0, numericTolerance: null },
      ],
    },
    expect: p => [
      [p.stations.length === 2, 'the payload carries every station'],
      [p.stations[0].answers === 'keyboard, a keyboard', 'with the accepted answers the student link deliberately never shows in full'],
      [p.stations[0].hintCost === 5 && p.stations[0].maxAttempts === 3, 'the hint cost and the attempt cap'],
      [p.stations[0].awardLetter === 'R', 'the letter it awards toward a meta-puzzle'],
      [p.stations[1].next === 'end' && p.stations[1].cipherShift === 3, 'the branch target and the cipher shift'],
      [p.storyIntro.indexOf('archivist') !== -1 && p.countdownMinutes === 25, 'and the story intro and countdown'],
      [p.roomId === undefined, 'and NOT the roomId — a player’s progress is filed under it'],
    ],
    absent: ['seedroom01'],
    arrived: page => page.$$eval('#stationsList textarea.f-clue', els => {
      const clues = els.map(e => e.value);
      return clues.some(c => c.indexOf('keys but open no locks') !== -1)
        ? 'I have keys but open no locks.' : JSON.stringify(clues);
    }),
    arrivedWant: 'I have keys but open no locks.',
    localField: 'stations.0.clue',
  },
  {
    /* Increment 6, the bank-plus-settings group: a built-in bank that ships
       with the page, the teacher's own additions beside it, and device
       settings. What travels is the ADDITIONS — the built-ins are already on
       the other machine — and what must not is the SUBTRACTIONS, which is
       what `untouched` is here to prove. */
    n: '053', file: '053-cultural-trivia-card-generator.html', param: 'trivia',
    key: 'ctcg_custom_v1', slug: 'cultural-trivia-card-generator',
    merges: true, mergeNameOf: r => r.q,
    extraSeed: [['ctcg_hidden_v1', JSON.stringify(['b3', 'b11'])],
                ['ctcg_settings_v1', JSON.stringify({ category: 'francophone', cardCount: '18' })]],
    untouched: [['ctcg_hidden_v1', JSON.stringify(['b3', 'b11'])],
                ['ctcg_settings_v1', JSON.stringify({ category: 'francophone', cardCount: '18' })]],
    state: [
      { id: 'c-a', category: 'hispanic', q: 'Which Andean instrument is a bundle of stopped pipes?', a: 'The zampoña' },
      { id: 'c-b', category: 'francophone', q: 'Which Senegalese port city faces Gorée Island?', a: 'Dakar' },
    ],
    expect: p => [
      [Array.isArray(p.questions) && p.questions.length === 2, 'the payload carries the custom bank'],
      [p.questions[0].a === 'The zampoña', 'with the answer, not only the question'],
      [p.questions[1].category === 'francophone', 'and the category it is filed under'],
      [JSON.stringify(p).indexOf('Día de los Muertos') === -1,
        'and not one built-in question, which is already on the other device'],
      [p.hidden === undefined, 'the hidden built-ins do not travel — an arrival must not subtract'],
      [p.settings === undefined && p.cardCount === undefined, 'and neither do the filter and the card count'],
    ],
    arrived: page => page.$eval('#bankList', el =>
      el.textContent.indexOf('zampoña') !== -1 ? 'zampoña' : el.textContent.slice(0, 140)),
    arrivedWant: 'zampoña',
    mergeAdds: 'Which Andean instrument is a bundle of stopped pipes?',
    arrivedNote: /Added \d+ from a shared/,
    mergeLocal: [
      { id: 'c-mine', category: 'global', q: 'Which Japanese craft folds paper without cutting it?', a: 'Origami (the classical kind)' },
    ],
    mergeKeeps: 'Which Japanese craft folds paper without cutting it?',
  },
  {
    n: '055', file: '055-daily-editing-warmup-generator.html', param: 'editing',
    key: 'deg_custom_v1', slug: 'daily-editing-warmup-generator',
    merges: true, mergeNameOf: r => r.broken,
    extraSeed: [['deg_hidden_v1', JSON.stringify(['b2'])],
                ['deg_settings_v1', JSON.stringify({ category: 'homophones', sheetCount: '9' })]],
    untouched: [['deg_hidden_v1', JSON.stringify(['b2'])],
                ['deg_settings_v1', JSON.stringify({ category: 'homophones', sheetCount: '9' })]],
    state: [
      { id: 's-a', broken: 'the marching band play there first show friday', fixed: 'The marching band plays their first show Friday.', category: 'subject-verb' },
      { id: 's-b', broken: 'wheres the rubric you promised us', fixed: 'Where’s the rubric you promised us?', category: 'punctuation' },
    ],
    expect: p => [
      [Array.isArray(p.sentences) && p.sentences.length === 2, 'the payload carries the teacher’s own sentences'],
      [p.sentences[0].fixed.indexOf('plays their first show') !== -1, 'with the corrected version, which is the answer key'],
      [p.sentences[1].category === 'punctuation', 'and the error type it is filed under'],
      [JSON.stringify(p).indexOf('their going to the movies') === -1, 'and no built-in sentence'],
      [p.hidden === undefined && p.settings === undefined, 'and neither the hidden built-ins nor the filters'],
    ],
    arrived: page => page.$eval('#bankList', el =>
      el.textContent.indexOf('marching band') !== -1 ? 'marching band' : el.textContent.slice(0, 140)),
    arrivedWant: 'marching band',
    mergeAdds: 'the marching band play there first show friday',
    arrivedNote: /Added \d+ from a shared/,
    mergeLocal: [
      { id: 's-mine', broken: 'me and jamal was late to advisory', fixed: 'Jamal and I were late to advisory.', category: 'subject-verb' },
    ],
    mergeKeeps: 'me and jamal was late to advisory',
  },
  {
    /* The map half of this tool travels as a REGION NAME, not a picture: the
       receiving device draws its own from the same vendored map data. And the
       tournament is 018's Live Run in the tool that rule was written for. */
    n: '062', file: '062-geography-bee-quiz-generator.html', param: 'quiz',
    key: 'gbq_custom_v1', slug: 'geography-bee-quiz-generator',
    merges: true, mergeNameOf: r => r.q,
    extraSeed: [['gbq_disabled_v1', JSON.stringify(['b4'])],
                ['gbq_settings_v1', JSON.stringify({ category: 'capitals', region: 'africa', sheetCount: '14', format: 'mc', quizVersion: '3' })],
                ['gbq_tournament_v1', JSON.stringify({ teams: [{ name: 'Team Kestrel', score: 7 }, { name: 'Team Anorak', score: 4 }], turn: 1, asked: 6, points: 2 })]],
    untouched: [['gbq_disabled_v1', JSON.stringify(['b4'])],
                ['gbq_tournament_v1', JSON.stringify({ teams: [{ name: 'Team Kestrel', score: 7 }, { name: 'Team Anorak', score: 4 }], turn: 1, asked: 6, points: 2 })]],
    state: [
      { id: 'q-a', category: 'landmarks', area: 'south-america', q: 'Which salt flat in Bolivia is the largest on Earth?', a: 'Salar de Uyuni' },
      { id: 'q-b', category: 'maps', area: 'europe', q: 'Which country is shaded on this map?', a: 'Portugal', map: { dataset: 'world', region: 'Portugal', context: 'europe' } },
    ],
    expect: p => [
      [Array.isArray(p.questions) && p.questions.length === 2, 'the payload carries the custom bank'],
      [p.questions[0].a === 'Salar de Uyuni', 'with the answer'],
      [p.questions[1].map && p.questions[1].map.region === 'Portugal' && p.questions[1].map.dataset === 'world',
        'and a map question as a region name the other device can draw itself'],
      [JSON.stringify(p.questions[1]).length < 400, 'which is a few dozen bytes rather than a picture'],
      [JSON.stringify(p).indexOf('Team Kestrel') === -1, 'and the tournament in progress does not travel at all'],
      [p.disabled === undefined && p.settings === undefined, 'nor the disabled built-ins or the filters'],
    ],
    absent: ['Team Kestrel', 'Team Anorak'],
    arrived: page => page.$eval('#bankList', el =>
      el.textContent.indexOf('Salar de Uyuni') !== -1 ? 'Salar de Uyuni' : el.textContent.slice(0, 140)),
    arrivedWant: 'Salar de Uyuni',
    mergeAdds: 'Which salt flat in Bolivia is the largest on Earth?',
    arrivedNote: /Added \d+ from a shared/,
    mergeLocal: [
      { id: 'q-mine', category: 'capitals', area: 'asia', q: 'What is the capital of Kazakhstan?', a: 'Astana' },
    ],
    mergeKeeps: 'What is the capital of Kazakhstan?',
  },
  {
    /* The one tool in the group that writes its fields with innerHTML, on
       purpose — the built-ins are full of character entities and the add form
       makes <br> out of a newline. A link is the first input this site has
       had that did not come from the person at the keyboard, so an arriving
       field is escaped and only <br> and entities are put back. */
    n: '066', file: '066-math-find-the-mistake-generator.html', param: 'mistakes',
    key: 'mftm_custom_v1', slug: 'math-find-the-mistake-generator',
    merges: true, mergeNameOf: r => r.problem,
    extraSeed: [['mftm_disabled_builtins_v1', JSON.stringify(['b5', 'b14'])]],
    untouched: [['mftm_disabled_builtins_v1', JSON.stringify(['b5', 'b14'])]],
    state: [
      { id: 'p-a', band: 'middle', category: 'percents', problem: 'Increase 40 by 15%', work: '40 + 15 = 55', fix: '40 &times; 1.15 = 46', explain: 'A percent increase is multiplied, not added as a raw number.' },
      { id: 'p-b', band: 'high', category: 'exponents', problem: 'Simplify: (2x)&sup3;', work: '(2x)&sup3; = 2x&sup3;', fix: '(2x)&sup3; = 8x&sup3;', explain: 'The exponent applies to the 2 as well as the x.<br>2&sup3; = 8.' },
    ],
    expect: p => [
      [Array.isArray(p.problems) && p.problems.length === 2, 'the payload carries the custom problems'],
      [p.problems[0].work === '40 + 15 = 55', 'with the deliberately wrong working'],
      [p.problems[0].fix === '40 &times; 1.15 = 46', 'the correct solution, entities and all'],
      [p.problems[1].explain.indexOf('<br>') !== -1, 'and the line break the tool’s own editor made'],
      [p.problems[1].band === 'high', 'plus the grade band it is filed under'],
      [JSON.stringify(p).indexOf('Machu Picchu') === -1 && p.disabled === undefined,
        'and not the built-ins, nor which of them this teacher switched off'],
    ],
    arrived: page => page.$eval('#bankList', el =>
      el.textContent.indexOf('Increase 40 by 15%') !== -1 ? 'Increase 40 by 15%' : el.textContent.slice(0, 140)),
    arrivedWant: 'Increase 40 by 15%',
    arrivedNote: /Added \d+ from a shared/,
    mergeLocal: [
      { id: 'p-mine', band: 'elementary', category: 'fractions', problem: 'Add: 1/4 + 1/4', work: '1/4 + 1/4 = 2/8', fix: '1/4 + 1/4 = 1/2', explain: 'Add the numerators only; the denominator stays.' },
    ],
    mergeKeeps: 'Add: 1/4 + 1/4',
  },
  {
    /* Increment 7. The custom scenarios travel WITH the current class's
       fill-ins for them — the Spanish under the English prompts, which is the
       thing worth sending. Fills on the BUILT-IN scenarios stay: merging them
       onto the receiver's own would overwrite theirs. */
    n: '014', file: '014-roleplay-scenario-generator.html', param: 'scenarios',
    key: 'gvb-roleplay:custom', slug: 'roleplay-scenario-generator',
    merges: true, mergeNameOf: r => r.title,
    extraSeed: [
      ['gvb-roleplay:fills', JSON.stringify({ 'Period 4': {
        'f1': ['Quisiera un cortado', '', '', '', ''],
        'custom-seedA': ['Me gustaría reservar una mesa', 'Para cuatro personas'],
      } })],
      ['gvb-roleplay:frames', JSON.stringify({ 'Period 4': { 'custom-seedA': ['Quisiera reservar ___.', ''] } })],
      ['gvb-roleplay:roster', JSON.stringify({ 'Period 4': ['Ximena Aldana', 'Bartholomew Quist'] })],
      ['gvb-roleplay:criteria', JSON.stringify({ 'Period 4': 'Three full sentences each' })],
      ['gvb-roleplay:currentClass', 'Period 4'],
    ],
    untouched: [
      ['gvb-roleplay:roster', JSON.stringify({ 'Period 4': ['Ximena Aldana', 'Bartholomew Quist'] })],
      ['gvb-roleplay:criteria', JSON.stringify({ 'Period 4': 'Three full sentences each' })],
    ],
    state: [
      { id: 'custom-seedA', category: 'food', title: 'Booking a Table for a Birthday', roles: ['Caller', 'Restaurant host'],
        setup: 'Phone a restaurant to reserve a table for four on Saturday; the first time is full.',
        phrases: ['Ask for a table and say when', 'React to the first time being full and pick another'], custom: true },
    ],
    expect: p => [
      [Array.isArray(p.scenarios) && p.scenarios.length === 1, 'the payload carries the custom scenario'],
      [p.scenarios[0].phrases.length === 2 && p.scenarios[0].roles[1] === 'Restaurant host', 'with its phrases and roles'],
      [p.scenarios[0].fills && p.scenarios[0].fills[0] === 'Me gustaría reservar una mesa', 'and the current class’s fill-ins for it, which is the point'],
      [p.scenarios[0].frames && p.scenarios[0].frames[0] === 'Quisiera reservar ___.', 'and its sentence frames'],
      [JSON.stringify(p).indexOf('Quisiera un cortado') === -1, 'but not the fill-ins on a built-in scenario'],
      [JSON.stringify(p).indexOf('Ordering at a Caf') === -1, 'and no built-in scenario at all'],
    ],
    absent: ['Ximena Aldana', 'Bartholomew Quist', 'Three full sentences', 'Period 4'],
    /* The arrival is put on the stage, as saving from the add form does. */
    arrived: page => page.$eval('#stage h2', el => el.textContent),
    arrivedWant: 'Booking a Table for a Birthday',
    arrivedNote: /Added \d+ from a shared/,
    mergeLocal: [
      { id: 'custom-mine', category: 'travel', title: 'Lost Luggage at the Airport', roles: ['Traveller', 'Agent'],
        setup: 'Your suitcase did not arrive.', phrases: ['Explain what happened'], custom: true },
    ],
    mergeKeeps: 'Lost Luggage at the Airport',
    afterMerge: async (page) => {
      const got = await page.evaluate(() => {
        const custom = JSON.parse(localStorage.getItem('gvb-roleplay:custom') || '[]');
        const arrived = custom.filter(c => c.title === 'Booking a Table for a Birthday')[0];
        const fills = JSON.parse(localStorage.getItem('gvb-roleplay:fills') || '{}');
        const cls = localStorage.getItem('gvb-roleplay:currentClass') || 'My Class';
        return { id: arrived && arrived.id, fills: arrived ? (fills[cls] || {})[arrived.id] : null, cls };
      });
      return [
        ['the arrival got a local id rather than the sender’s', !!got.id && got.id !== 'custom-seedA'],
        [`and its fill-ins were filed under the class this device has open (${got.cls})`,
          Array.isArray(got.fills) && got.fills[0] === 'Me gustaría reservar una mesa'],
      ];
    },
  },
  {
    /* Two kinds of arrival in one tool: the My Prompts bank merges, a prompt
       set is saved beside. The tally, the triage names and the responses are
       the half that never travels. */
    n: '023', file: '023-exit-ticket-generator.html', param: 'prompts',
    key: 'gvb-exit-ticket:customPrompts', slug: 'exit-ticket-generator',
    merges: true, mergeNameOf: r => r.text,
    extraSeed: [
      ['gvb-exit-ticket:sets', JSON.stringify([{ id: 'set-seed', name: 'Week 3 Warm-Ups', startDate: '2026-09-14', cursor: 1,
        items: [{ id: 'si-1', category: 'science', text: 'Which variable did we hold constant today, and why?' },
                { id: 'si-2', category: 'custom', text: 'Sketch the setup from memory.' }] }])],
      ['gvb-exit-ticket:tally', JSON.stringify([3, 9, 2, 0])],
      ['gvb-exit-ticket:triage', JSON.stringify({ groupSize: 4, students: [{ id: 't1', name: 'Oluwaseun Adebayo', status: 'reteach' }] })],
      ['gvb-exit-ticket:discussion', JSON.stringify([{ id: 'd1', text: 'I think the pendulum swung slower because it was longer' }])],
    ],
    untouched: [
      ['gvb-exit-ticket:tally', JSON.stringify([3, 9, 2, 0])],
      ['gvb-exit-ticket:triage', JSON.stringify({ groupSize: 4, students: [{ id: 't1', name: 'Oluwaseun Adebayo', status: 'reteach' }] })],
      ['gvb-exit-ticket:discussion', JSON.stringify([{ id: 'd1', text: 'I think the pendulum swung slower because it was longer' }])],
    ],
    state: [
      { id: 'cp-a', text: 'What is one thing from today’s lab you would redo, and why?' },
      { id: 'cp-b', text: 'Write the claim your group settled on in one sentence.' },
    ],
    expect: p => [
      [Array.isArray(p.bank) && p.bank.length === 2, 'the payload carries the My Prompts bank'],
      [p.bank[1].text.indexOf('claim your group') !== -1, 'with the teacher’s own wording'],
      [Array.isArray(p.sets) && p.sets.length === 1 && p.sets[0].name === 'Week 3 Warm-Ups', 'and the planned prompt set'],
      [p.sets[0].items.length === 2 && p.sets[0].items[0].category === 'science', 'with its prompts and their categories'],
      [p.sets[0].cursor === undefined && p.sets[0].startDate === undefined, 'but not where this device is in it'],
      [p.tally === undefined && p.triage === undefined && p.discussion === undefined, 'and no tally, no triage, no response'],
    ],
    absent: ['Oluwaseun', 'Adebayo', 'pendulum', '[3,9,2,0]', 'reteach'],
    arrived: page => page.$eval('#bankList', el =>
      el.textContent.indexOf('claim your group') !== -1 ? 'claim your group' : el.textContent.slice(0, 140)),
    arrivedWant: 'claim your group',
    arrivedNote: /Added \d+ from a shared/,
    mergeLocal: [
      { id: 'cp-mine', text: 'Rate today from 1 to 5 and say why.' },
    ],
    mergeKeeps: 'Rate today from 1 to 5 and say why.',
    mergeAdds: 'What is one thing from today’s lab you would redo, and why?',
    afterMerge: async (page) => {
      /* The merge page is seeded with the SAME set the link carries, so this
         is the collision case: the arrival must take the suffixed name and the
         device's own copy, two prompts into its sequence, must be untouched. */
      const sets = await page.evaluate(() => JSON.parse(localStorage.getItem('gvb-exit-ticket:sets') || '[]'));
      const names = sets.map(x => x.name);
      const mine = sets.filter(x => x.name === 'Week 3 Warm-Ups')[0];
      const arrived = sets.filter(x => x.name === 'Week 3 Warm-Ups (2)')[0];
      return [
        ['the prompt set was saved beside the device’s own under a suffixed name: ' + JSON.stringify(names), !!mine && !!arrived],
        ['with fresh ids for the set and its items', !!arrived && arrived.id !== 'set-seed' && arrived.items.every(it => it.id !== 'si-1' && it.id !== 'si-2')],
        ['and its cursor at the start, since the sender’s progress is theirs', !!arrived && arrived.cursor === 0 && arrived.startDate === null],
        ['while the device’s own copy keeps its id, its cursor and its start date', !!mine && mine.id === 'set-seed' && mine.cursor === 1 && mine.startDate === '2026-09-14'],
      ];
    },
  },
  {
    /* 023's twin. The Writing Record — a per-student log with the teacher's
       conference note — is the half that never travels. */
    n: '025', file: '025-writing-prompt-generator.html', param: 'prompts',
    key: 'gvb-writing-prompts:custom', slug: 'writing-prompt-generator',
    merges: true, mergeNameOf: r => r.text,
    extraSeed: [
      ['gvb-writing-prompts:sets', JSON.stringify([{ id: 'set-seed', name: 'Memoir Unit', startDate: null, cursor: 2,
        items: [{ id: 'si-1', band: 'ms', genre: 'narrative', text: 'Write about a time you changed your mind.', rubricName: 'Narrative 6-8' }] }])],
      ['gvb-writing-prompts:record', JSON.stringify({ 'Priyanka Venkataraman': [
        { id: 'r1', date: '2026-09-09', promptText: 'Write about a time you changed your mind.', band: 'ms', genre: 'narrative', rubricName: null, note: 'Strong opening; work on paragraphing' }] })],
      ['gvb-writing-prompts:history', JSON.stringify([{ date: '2026-09-09', text: 'Write about a time you changed your mind.', band: 'ms', genre: 'narrative' }])],
    ],
    untouched: [
      ['gvb-writing-prompts:record', JSON.stringify({ 'Priyanka Venkataraman': [
        { id: 'r1', date: '2026-09-09', promptText: 'Write about a time you changed your mind.', band: 'ms', genre: 'narrative', rubricName: null, note: 'Strong opening; work on paragraphing' }] })],
    ],
    state: [
      { id: 'cp-a', text: 'Describe the sound of your street at 6 a.m.', band: 'both', genre: 'descriptive' },
      { id: 'cp-b', text: 'Argue for one change to the lunch schedule.', band: 'hs', genre: 'persuasive' },
    ],
    expect: p => [
      [Array.isArray(p.custom) && p.custom.length === 2, 'the payload carries the custom prompts'],
      [p.custom[1].band === 'hs' && p.custom[1].genre === 'persuasive', 'with the band and genre they are filed under'],
      [Array.isArray(p.sets) && p.sets.length === 1 && p.sets[0].name === 'Memoir Unit', 'and the planned prompt set'],
      [p.sets[0].items[0].rubricName === 'Narrative 6-8', 'including the rubric name each item points at'],
      [p.sets[0].cursor === undefined, 'but not where this device is in it'],
      [p.record === undefined && p.history === undefined, 'and no Writing Record and no history'],
    ],
    absent: ['Priyanka', 'Venkataraman', 'Strong opening', 'paragraphing', '2026-09-09'],
    arrived: page => page.$eval('#customPromptsList', el =>
      el.textContent.indexOf('6 a.m.') !== -1 ? '6 a.m.' : el.textContent.slice(0, 140)),
    arrivedWant: '6 a.m.',
    arrivedNote: /Added \d+ from a shared/,
    mergeLocal: [
      { id: 'cp-mine', text: 'Explain a rule at home you would rewrite.', band: 'ms', genre: 'expository' },
    ],
    mergeKeeps: 'Explain a rule at home you would rewrite.',
    mergeAdds: 'Describe the sound of your street at 6 a.m.',
    afterMerge: async (page) => {
      const sets = await page.evaluate(() => JSON.parse(localStorage.getItem('gvb-writing-prompts:sets') || '[]'));
      const mine = sets.filter(x => x.name === 'Memoir Unit')[0];
      const arrived = sets.filter(x => x.name === 'Memoir Unit (2)')[0];
      return [
        ['the prompt set was saved beside the device’s own under a suffixed name: ' + JSON.stringify(sets.map(x => x.name)), !!mine && !!arrived],
        ['with fresh ids and its cursor at the start', !!arrived && arrived.id !== 'set-seed' && arrived.items[0].id !== 'si-1' && arrived.cursor === 0],
        ['while the device’s own copy keeps its id and its cursor', !!mine && mine.id === 'set-seed' && mine.cursor === 2],
      ];
    },
  },
  {
    /* A library in one key, keyed by id in a list under { v, activeId, sets }
       — a fourth layout, hence libraryHooks. The images are the half that
       never travels, and here that is a decision as much as a policy. */
    n: '071', file: '071-picture-prompt-generator.html', param: 'prompts',
    slug: 'picture-prompt-task-generator', docName: 'Spanish 2 — past tense',
    libraryHooks: {
      seed: (doc) => [['ppg_prompt_sets_v1', JSON.stringify({ v: 1, activeId: doc.id, sets: [doc] })]],
      read: (page, name) => page.evaluate((n) => {
        let store = null;
        try { store = JSON.parse(localStorage.getItem('ppg_prompt_sets_v1') || 'null'); } catch (e) { store = null; }
        const sets = (store && store.sets) || [];
        return { names: sets.map(x => x && x.name), kept: sets.filter(x => x && x.name === n)[0] || null };
      }, name),
    },
    extraSeed: [['ppg_images_v1', JSON.stringify([{ id: 'img-1', src: 'data:image/png;base64,iVBORw0KGgo=', pinnedPrompts: { 'set-seed': 'p-1' } }])]],
    state: {
      id: 'set-seed', name: 'Spanish 2 — past tense', starter: null,
      prompts: [{ id: 'p-1', text: 'Describe lo que hicieron las personas ayer.' }, { id: 'p-2', text: '¿Qué pasó justo antes de esta foto?' }],
    },
    expect: p => [
      [p.name === 'Spanish 2 — past tense', 'the payload carries the set’s name'],
      [Array.isArray(p.prompts) && p.prompts.length === 2 && p.prompts[0] === 'Describe lo que hicieron las personas ayer.', 'and its prompts, as text'],
      [p.id === undefined && JSON.stringify(p).indexOf('p-1') === -1, 'but not its ids, which a pin on this device points at'],
      [JSON.stringify(p).indexOf('data:image') === -1 && p.images === undefined, 'and no image — the pictures are the half that stays'],
    ],
    absent: ['iVBORw0KGgo', 'img-1', 'pinnedPrompts'],
    arrived: page => page.$$eval('#promptsWrap input', els => {
      const texts = els.map(e => e.value);
      return texts.indexOf('¿Qué pasó justo antes de esta foto?') !== -1 ? '¿Qué pasó justo antes de esta foto?' : JSON.stringify(texts);
    }),
    arrivedWant: '¿Qué pasó justo antes de esta foto?',
    localField: 'prompts.1.text',
  },
  {
    /* Increment 8. The saved presets travel, {{placeholders}} and all, minus
       the "Your name" field — it is the sender's name and would go into the
       receiver's prompts. The draft, its placeholder values and the history
       (with the AI replies pasted into it) never do. An arrival is saved
       beside: a same-named preset with different fields takes " (2)". */
    n: '029', file: '029-prompt-builder.html', param: 'presets',
    key: 'promptBuilderCustomPresets_v1', slug: 'prompt-builder',
    merges: true, mergeNameOf: r => r.name,
    extraSeed: [
      ['promptBuilderDraft_v2', JSON.stringify({ name: 'Ms. Quillfeather', topic: 'the Dust Bowl', toolType: 'a lesson plan', dyn: {}, tokens: { unit: 'Unit 4' } })],
      ['promptBuilderHistory_v1', JSON.stringify([{ id: 'h1', text: 'Write a lesson plan on the Dust Bowl.', reply: 'Here is a draft lesson for Tobias Wrenfield', ts: 1757000000000 }])],
      ['promptBuilderMode_v1', 'advanced'],
    ],
    untouched: [
      ['promptBuilderHistory_v1', JSON.stringify([{ id: 'h1', text: 'Write a lesson plan on the Dust Bowl.', reply: 'Here is a draft lesson for Tobias Wrenfield', ts: 1757000000000 }])],
      ['promptBuilderMode_v1', 'advanced'],
    ],
    state: [
      { name: 'Weekly parent update', data: { name: 'Ms. Quillfeather', toolType: 'an email or letter', topic: 'what we covered in {{unit}}', tone: 'warm and encouraging', dyn: {} } },
      { name: 'Station rotation', data: { toolType: 'a classroom activity or project', topic: '{{topic}}', length: 'one 45-minute period', dyn: {} } },
    ],
    expect: p => [
      [Array.isArray(p.presets) && p.presets.length === 2, 'the payload carries both saved presets'],
      [p.presets[0].name === 'Weekly parent update' && p.presets[0].data.topic === 'what we covered in {{unit}}', 'with their names and fields, placeholders intact'],
      [p.presets[0].data.name === undefined, 'but not the sender’s name, which would go into the receiver’s prompts'],
      [p.draft === undefined && p.history === undefined && p.tokens === undefined, 'and no draft, no history and no placeholder values'],
    ],
    absent: ['Quillfeather', 'Dust Bowl', 'Unit 4', 'Tobias', 'Wrenfield'],
    arrived: page => page.$$eval('#customPresetRow [data-custom-i]', bs => {
      const names = bs.map(b => b.textContent);
      return names.indexOf('Station rotation') !== -1 ? 'Station rotation' : JSON.stringify(names);
    }),
    arrivedWant: 'Station rotation',
    arrivedNote: /Added \d+ from a shared/,
    mergeLocal: [
      { name: 'Weekly parent update', data: { toolType: 'an email or letter', topic: 'field trip reminders', dyn: {} } },
    ],
    mergeKeeps: 'Weekly parent update',
    afterMerge: async (page) => {
      const got = await page.evaluate(() => ({
        list: JSON.parse(localStorage.getItem('promptBuilderCustomPresets_v1') || '[]'),
        topic: document.getElementById('topic').value,
      }));
      const names = got.list.map(x => x.name);
      const mine = got.list.filter(x => x.name === 'Weekly parent update')[0];
      return [
        ['a same-named preset with different fields was saved beside under a suffixed name: ' + JSON.stringify(names),
          names.indexOf('Weekly parent update (2)') !== -1],
        ['while the device’s own keeps its fields', !!mine && mine.data.topic === 'field trip reminders'],
        ['and the teacher’s own presets stay first, in their order', names[0] === 'Weekly parent update'],
        /* loadFromParams() reads ANY parameter as a draft prefill, and wins over
           the saved draft when it finds one. If ?presets= were still in the URL
           when it ran, the draft on this device would not have been restored. */
        ['a presets link is not mistaken for a draft prefill: the saved draft is still on screen (' + JSON.stringify(got.topic) + ')',
          got.topic === 'the Dust Bowl'],
      ];
    },
  },
  {
    /* Increment 8. The Recently generated codes travel; the check-out
       inventory — an equipment list with who has each item — never does.
       Wi-Fi codes are the other half that stays, and have their own section
       below, because a row here asserts that every fixture code arrives. */
    n: '016', file: '016-qr-code-generator.html', param: 'codes',
    key: 'qr-code-generator-recent', slug: 'qr-code-generator',
    merges: true, mergeNameOf: r => r.label,
    extraSeed: [
      ['qr-code-generator-inventory', JSON.stringify({ 'EMS-CB-014': { label: 'Chromebook 14', status: 'out', assignedTo: 'Marisol Etxeberria',
        checkedOutAt: 1757000000000, checkedInAt: null, createdAt: 1757000000000, updatedAt: 1757000000000,
        history: [{ event: 'out', who: 'Marisol Etxeberria', ts: 1757000000000 }] } })],
      ['qr-code-generator-settings', JSON.stringify({ size: '320', fg: '#1a2b3c', bg: '#ffffff', ec: 'Q' })],
    ],
    untouched: [
      ['qr-code-generator-inventory', JSON.stringify({ 'EMS-CB-014': { label: 'Chromebook 14', status: 'out', assignedTo: 'Marisol Etxeberria',
        checkedOutAt: 1757000000000, checkedInAt: null, createdAt: 1757000000000, updatedAt: 1757000000000,
        history: [{ event: 'out', who: 'Marisol Etxeberria', ts: 1757000000000 }] } })],
      ['qr-code-generator-settings', JSON.stringify({ size: '320', fg: '#1a2b3c', bg: '#ffffff', ec: 'Q' })],
    ],
    state: [
      { label: 'Station 1 slides', text: 'https://example.org/station-1', caption: 'Scan for Station 1', ts: 1757000000002 },
      { label: 'Field trip sign-up', text: 'https://example.org/signup', caption: '', ts: 1757000000001 },
    ],
    expect: p => [
      [Array.isArray(p.codes) && p.codes.length === 2, 'the payload carries the saved codes'],
      [p.codes[0].label === 'Station 1 slides' && p.codes[0].text === 'https://example.org/station-1', 'with each label and what it encodes'],
      [p.codes[0].caption === 'Scan for Station 1', 'and its caption'],
      [p.codes[0].ts === undefined, 'but not when this device saved it'],
      [p.inventory === undefined && p.settings === undefined, 'and no inventory and no settings'],
    ],
    absent: ['Marisol', 'Etxeberria', 'Chromebook', 'EMS-CB-014', '#1a2b3c'],
    arrived: page => page.$eval('#recent-list', el =>
      el.textContent.indexOf('Station 1 slides') !== -1 ? 'Station 1 slides' : el.textContent.slice(0, 140)),
    arrivedWant: 'Station 1 slides',
    arrivedNote: /Added \d+ from a shared/,
    mergeLocal: [
      { label: 'Library catalogue', text: 'https://example.org/library', caption: '', ts: 1757000000009 },
    ],
    mergeKeeps: 'Library catalogue',
    afterMerge: async (page) => {
      const got = await page.evaluate(() => ({
        list: JSON.parse(localStorage.getItem('qr-code-generator-recent') || '[]'),
        text: document.getElementById('qr-text').value,
      }));
      return [
        ['the device’s own code stays on top of the list: ' + JSON.stringify(got.list.map(r => r.label)), got.list[0] && got.list[0].label === 'Library catalogue'],
        ['and with nothing being edited, the first code that arrived is on the canvas', got.text === 'https://example.org/station-1'],
      ];
    },
  },
  {
    /* Path 6 P4's rollout: 046 took the sheet so its hand-built ?timeline=
       link could become a declared handoff (smoke-send-to.mjs covers the
       Send row). Its projects are a named library inside ONE key, keyed by
       id in a list — libraryHooks. The active project travels; another
       project and the workspace's saved label sets never do, and the map
       picture is not in the project at all. */
    n: '046', file: '046-blank-map-generator.html', param: 'map',
    slug: 'blank-map-generator', docName: 'Silk Road stops',
    libraryHooks: {
      seed: (doc, name) => [['bmg_workspace_v1', JSON.stringify({
        __v: 1, activeId: 'proj-seed',
        labelSets: [{ id: 'ls-1', name: 'Pemberton private set', places: [{ name: 'Nowhere', lat: 1, lon: 2 }] }],
        projects: [
          { id: 'proj-other', name: 'Unit 9 quiz map', updatedAt: 1757000000000, data: { __v: 1, view: { x: 0, y: 0, scale: 1 }, labels: [{ id: 'l-9', x: 5, y: 5, text: 'Quizmap Secret' }], markers: [] } },
          { id: 'proj-seed', name, updatedAt: 1757000000001, data: doc },
        ],
      })]],
      read: (page, name) => page.evaluate((n) => {
        let w = null;
        try { w = JSON.parse(localStorage.getItem('bmg_workspace_v1') || 'null'); } catch (e) { w = null; }
        const projects = (w && w.projects) || [];
        const kept = projects.filter(p => p && p.name === n)[0];
        return { names: projects.filter(p => p && p.name !== 'Unit 9 quiz map').map(p => p.name), kept: kept ? kept.data : null };
      }, name),
    },
    state: {
      __v: 1, mapId: 'vector:asia:60,0,20,150:land+borders', view: { x: 0, y: 0, scale: 1 },
      labels: [{ id: 'l-1', x: 120, y: 80, text: 'Samarkand' }, { id: 'l-2', x: 300, y: 140, text: 'Kashgar' }],
      markers: [{ id: 'm-1', x: 200, y: 100, color: 'red', size: 'medium' }],
      worksheet: { title: 'Trade on the Silk Road' },
    },
    expect: p => [
      [p.name === 'Silk Road stops', 'the payload carries the project’s name'],
      [p.labels.length === 2 && p.labels[0].text === 'Samarkand', 'and its labels'],
      [p.markers.length === 1, 'and its markers'],
      [p.worksheet && p.worksheet.title === 'Trade on the Silk Road', 'and its worksheet settings'],
      [p.projects === undefined && p.labelSets === undefined, 'but no other project and no saved label sets'],
    ],
    absent: ['Quizmap Secret', 'Unit 9 quiz map', 'Pemberton private set'],
    arrived: page => page.evaluate(() => {
      const w = JSON.parse(localStorage.getItem('bmg_workspace_v1') || 'null');
      const active = w && w.projects.filter(p => p.id === w.activeId)[0];
      const sel = document.getElementById('projectSwitcher');
      const shown = sel && sel.selectedOptions[0] ? sel.selectedOptions[0].textContent : '';
      if (!active || shown.indexOf(active.name) === -1) return 'switcher shows ' + JSON.stringify(shown);
      return active.data.labels.map(l => l.text).indexOf('Samarkand') !== -1 ? 'Samarkand' : JSON.stringify(active.data.labels);
    }),
    arrivedWant: 'Samarkand',
    localField: 'labels.0.text',
  },
];

/* ── 0. static: the four tags, in dependency order ──────────────────────── */
console.log('Share rollout — Path 6 P3, the builders that could not share');

const ORDER = ['_shared/state-link.js', '_shared/vendor/qrcode/qrcode.js', '_shared/qr-draw.js', '_shared/share.js'];
for (const t of [...TOOLS,
                 { n: '081', file: '081-word-problem-warmup-generator.html' },
                 { n: '061', file: '061-fraction-decimal-percent-drill-generator.html' },
                 { n: '067', file: '067-music-sightreading-generator.html' },
                 { n: '038', file: '038-data-chart-builder.html' }]) {
  const html = fs.readFileSync(path.join(SITE, 'Tools', t.file), 'utf8');
  const at = ORDER.map(src => html.indexOf(`src="../${src}"`));
  ok(at.every(i => i !== -1), `${t.n}: loads all four share scripts: ${JSON.stringify(ORDER.filter((s, i) => at[i] === -1))}`);
  ok(at.every((v, i) => i === 0 || v > at[i - 1]),
    `${t.n}: loads them in dependency order (state-link, encoder, qr-draw, share): ${JSON.stringify(at)}`);
}

/* The string the local variant carries where the shared one carries its own
   identifying text. Nothing in any fixture contains it. */
const KEPT = 'Kept Local Copy';

const server = await serve(PORT);
const browser = await launch();
/* The pages of the section running now. Each section ends with retire(),
   which files every page's errors and offsite requests in `ledger` and closes
   its context: kept open to the end, ~200 contexts peaked above 5.8 GB and
   were OOM-killed on a 3.5 GB worker (AI-64). The copy is taken before the
   close, so what a close itself aborts is not mistaken for a finding, and
   section 9 reads the ledger, so no page's error goes unseen. */
const pages = [];
const ledger = [];
let opened = 0;
const retire = async () => {
  while (pages.length) {
    const [name, p] = pages.shift();
    ledger.push([name, p.__errs.slice(), p.__blocked.slice()]);
    await p.context().close().catch(() => {});
  }
};

/** Opens the sheet, clicks Copy link with a stubbed clipboard, and closes it —
    the sheet is a real modal and leaving it open makes the next click miss. */
const shareLink = async (p) => {
  await p.click('#shareBtn');
  await settle(p, 250);
  return p.evaluate(() => {
    let captured = null;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: (t) => { captured = t; return Promise.resolve(); } },
    });
    document.querySelector('.share-sheet button[data-share="copy"]').click();
    return new Promise(r => setTimeout(() => { window.Share.close(); r(captured); }, 60));
  });
};

/** The localStorage entries that put `doc` in front of the teacher: one for a
    single-document tool, three for a library tool (the list, the blob under
    `name`, and the pointer at it). */
const seedFor = (t, doc, name) => [...seedForDoc(t, doc, name), ...(t.extraSeed || [])];

/** Just the document's own entries, before the tool's OTHER keys are added.
    Increment 6's bank tools each write three or four keys and only one of
    them is the bank, so `extraSeed` is how the rest get onto the device —
    which is what makes "the arrival did not touch them" a real assertion. */
const seedForDoc = (t, doc, name) => {
  if (t.library) {
    return [[t.library.list, JSON.stringify([name])],
            [t.library.data + name, JSON.stringify(doc)],
            [t.library.current, name]];
  }
  /* Increment 5's third storage shape: a library that lives inside ONE key as
     { current, sets: { name: doc } } — 018 and 019 both. Seeded as the bare
     object, which is what 018 writes and what _shared/store.js reads for 019 as
     legacy version 0 before rewriting it as an envelope. */
  if (t.libraryKey) return [[t.libraryKey, JSON.stringify({ current: name, sets: { [name]: doc } })]];
  /* And 048's, which is a library too but keyed by id in a LIST rather than by
     name in a map — the same claim (an arrival lands beside, nothing is lost)
     over a third storage layout. */
  if (t.libraryList) return [[t.libraryList.key, JSON.stringify({ list: [doc], currentId: doc.id })]];
  /* Increment 7: a fourth layout (071 keeps { v, activeId, sets: [...] }) and
     no appetite for a fourth flag. A row that keeps its library some other way
     says how to seed it and how to read it back, and section 5b uses those. */
  if (t.libraryHooks) return t.libraryHooks.seed(doc, name);
  return [[t.key, JSON.stringify(doc)]];
};

/** The names filed in a one-key library and the document under `name`, read
    back out of storage. Handles both what the page was seeded with and the
    { v, data } envelope _shared/store.js rewrites it as on the first save. */
const readLibraryList = (page, key, name) => page.evaluate(([k, n]) => {
  let store = null;
  try { store = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { store = null; }
  const list = (store && store.list) || [];
  return { names: list.map(p => p && p.name), kept: list.filter(p => p && p.name === n)[0] || null };
}, [key, name]);

const readLibraryKey = (page, key, name) => page.evaluate(([k, n]) => {
  let parsed = null;
  try { parsed = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { parsed = null; }
  const store = (parsed && typeof parsed === 'object' && parsed.data && !parsed.sets) ? parsed.data : parsed;
  const sets = (store && store.sets) || {};
  return { names: Object.keys(sets), kept: sets[n] || null };
}, [key, name]);

/** Writes `pairs` into localStorage before the page's own script runs — ONCE,
    however many times the page is navigated.

    addInitScript fires on every navigation, so the obvious version silently
    re-seeds on reload and hands back the fixture instead of what the tool
    wrote. That made "a refresh does not file the same arrival twice" pass on a
    tool that had genuinely filed it twice, and fail on one that had not. The
    first entry's key is the sentinel: it exists on this origin from the first
    load onwards, whoever wrote it. */
const seed = (page, pairs) => page.addInitScript((entries) => {
  if (localStorage.getItem(entries[0][0]) !== null) return;
  for (const [k, v] of entries) localStorage.setItem(k, v);
}, pairs);

/** A page seeded with `pairs`, opened at `url`. */
const openSeeded = async (label, url, pairs) => {
  const page = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  opened++; pages.push([label, page]);
  await seed(page, pairs);
  await page.goto(url, { waitUntil: 'load' });
  await settle(page, 800);
  return page;
};

/** A page with the fixture already saved, as a teacher who has used the tool
    would have. */
const openWith = async (t, url) =>
  openSeeded(t.n, url || (BASE + '/Tools/' + t.file), seedFor(t, t.state, t.docName));

/* ── the ledger keeps an error after its page is closed ─────────────────── */
/* A page that throws, then is retired as every section's pages are: if
   retire() ever dropped or emptied what it records, this fails, where the
   check in section 9 would simply have nothing left to complain about. */
const CANARY = 'ledger-canary';
{
  const canary = await prepPage(browser, BASE, { width: 800, height: 600 });
  opened++; pages.push([CANARY, canary]);
  await canary.goto(BASE + '/Tools/' + TOOLS[0].file, { waitUntil: 'load' });
  await canary.evaluate(() => { setTimeout(() => { throw new Error('ledger canary'); }); });
  await settle(canary, 200);
  await retire();
  const row = ledger.find(r => r[0] === CANARY);
  ok(row && row[1].some(e => /ledger canary/.test(e)),
    'a page error is still on record after its page is closed: ' + JSON.stringify(row && row[1]));
  ok(canary.isClosed(), 'and the page really was closed');
}

for (const t of TOOLS) {
  console.log(`\n${t.n} — ${t.file}`);
  const PAGE_URL = BASE + '/Tools/' + t.file;
  const page = await openWith(t);

  /* ── 1/2. the button, the sheet, the link and the note ────────────────── */
  eq(await page.isVisible('#shareBtn'), true, `${t.n}: the toolbar has a Share button`);
  const url = await shareLink(page);
  ok(url && url.indexOf(t.param + '=') !== -1, `${t.n}: Copy link produces a ?${t.param}= link`);
  ok(/Link copied/.test(await page.textContent('#shareNote')),
    `${t.n}: and the note under the toolbar says so, where there was no message at all before`);

  /* ── 3. what travels ──────────────────────────────────────────────────── */
  const payload = await page.evaluate(([u, param]) =>
    window.StateLink.decodeState(new URL(u).searchParams.get(param)), [url, t.param]);
  for (const [cond, label] of t.expect(payload)) ok(cond, `${t.n}: ${label}`);
  const asText = JSON.stringify(payload);
  for (const needle of (t.absent || [])) {
    ok(asText.indexOf(needle) === -1, `${t.n}: ${JSON.stringify(needle)} is not anywhere in the payload`);
  }

  /* ── 4. it opens on an untouched device ───────────────────────────────── */
  const fresh = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  opened++; pages.push([t.n + '-fresh', fresh]);
  await fresh.goto(url, { waitUntil: 'load' });
  await settle(fresh, 700);
  eq(await t.arrived(fresh), t.arrivedWant, `${t.n}: an untouched device opens the shared work`);
  ok((t.arrivedNote || /Loaded a shared/).test(await fresh.textContent('#shareNote')),
    `${t.n}: and says so: ` + JSON.stringify(await fresh.textContent('#shareNote')));
  eq(new URL(fresh.url()).searchParams.get(t.param), null,
    `${t.n}: the parameter is consumed on open, so a refresh cannot import it twice`);

  /* ── 5. the confirm, on a device that already has work ────────────────── */
  if (t.confirms) {
    /* The same fixture with its one identifying string changed, so "which copy
       is on screen afterwards" has an answer. Doing it as a string swap over
       the encoded fixture keeps this generic across five tools whose documents
       have nothing else in common. */
    const local = JSON.stringify(t.state).split(t.arrivedWant).join(KEPT);
    ok(local !== JSON.stringify(t.state), `${t.n}: the local variant really differs from the shared one`);

    const mine = await prepPage(browser, BASE, { width: 1400, height: 1000 });
    opened++; pages.push([t.n + '-declines', mine]);
    const asked = [];
    mine.on('dialog', async d => { asked.push(d.message()); await d.dismiss(); });
    await seed(mine, [[t.key, local]]);
    await mine.goto(url, { waitUntil: 'load' });
    await settle(mine, 800);
    eq(asked.length, 1, `${t.n}: an arriving link asks before replacing saved work`);
    ok(/[Rr]eplace/.test(asked[0] || ''), `${t.n}: and the question says what it would replace: ${JSON.stringify(asked[0])}`);
    ok(/Kept the/.test(await mine.textContent('#shareNote')),
      `${t.n}: declining is a real outcome with a sentence of its own: ` +
      JSON.stringify(await mine.textContent('#shareNote')));
    eq(await t.arrived(mine), KEPT, `${t.n}: and the work already on the device is untouched`);

    /* share.js clears the parameter BEFORE the payload is judged, so a
       refresh of the page the teacher declined on must not ask again. */
    await mine.reload({ waitUntil: 'load' });
    await settle(mine, 700);
    eq(asked.length, 1, `${t.n}: a refresh after declining does not ask a second time`);
    eq(await t.arrived(mine), KEPT, `${t.n}: and still shows the local copy`);

    const yes = await prepPage(browser, BASE, { width: 1400, height: 1000 });
    opened++; pages.push([t.n + '-accepts', yes]);
    yes.on('dialog', async d => { await d.accept(); });
    await seed(yes, [[t.key, local]]);
    await yes.goto(url, { waitUntil: 'load' });
    await settle(yes, 800);
    ok(/Loaded a shared/.test(await yes.textContent('#shareNote')),
      `${t.n}: accepting loads the shared copy: ` + JSON.stringify(await yes.textContent('#shareNote')));
  }

  /* ── 5b. saved beside, on a device that already has a library ──────────── */
  if (t.library || t.libraryKey || t.libraryList || t.libraryHooks) {
    /* The collision case, which is the only one that can lose work here: the
       teacher already has a document filed under the SAME NAME the link wants,
       with different content in it. */
    const local = JSON.parse(JSON.stringify(t.state));
    setAt(local, t.localField, KEPT);
    if (Object.prototype.hasOwnProperty.call(local, 'name')) local.name = t.docName;
    ok(JSON.stringify(local) !== JSON.stringify(t.state),
      `${t.n}: the local variant really differs from the shared one`);

    const mine = await prepPage(browser, BASE, { width: 1400, height: 1000 });
    opened++; pages.push([t.n + '-beside', mine]);
    const asked = [];
    mine.on('dialog', async d => { asked.push(d.message()); await d.dismiss(); });
    await seed(mine, seedFor(t, local, t.docName));
    await mine.goto(url, { waitUntil: 'load' });
    await settle(mine, 900);

    eq(asked.length, 0,
      `${t.n}: an arriving link does not ask, because it takes nothing away: ` + JSON.stringify(asked));
    eq(await t.arrived(mine), t.arrivedWant, `${t.n}: the shared work is what is on screen`);
    ok(/Loaded a shared/.test(await mine.textContent('#shareNote')),
      `${t.n}: and the note says so: ` + JSON.stringify(await mine.textContent('#shareNote')));

    const after = t.libraryHooks
      ? await t.libraryHooks.read(mine, t.docName)
      : t.libraryList
      ? await readLibraryList(mine, t.libraryList.key, t.docName)
      : t.libraryKey
      ? await readLibraryKey(mine, t.libraryKey, t.docName)
      : await mine.evaluate(([listKey, dataPrefix, name]) => ({
        names: JSON.parse(localStorage.getItem(listKey) || '[]'),
        kept: JSON.parse(localStorage.getItem(dataPrefix + name) || 'null'),
      }), [t.library.list, t.library.data, t.docName]);
    eq(after.names.length, 2,
      `${t.n}: the saved list holds both, not one: ` + JSON.stringify(after.names));
    ok(after.names.indexOf(t.docName) !== -1,
      `${t.n}: the teacher’s own entry is still listed under its own name`);
    ok(after.names.some(n => n !== t.docName && n.indexOf(t.docName) === 0),
      `${t.n}: and the arrival took a suffixed name beside it: ` + JSON.stringify(after.names));
    eq(after.kept && atPath(after.kept, t.localField), KEPT,
      `${t.n}: and the document already saved under that name is untouched`);

    /* Same as the single-document tools: the parameter is gone, so a refresh
       cannot file a second copy of the same arrival. */
    await mine.reload({ waitUntil: 'load' });
    await settle(mine, 800);
    const names2 = t.libraryHooks
      ? (await t.libraryHooks.read(mine, t.docName)).names
      : t.libraryList
      ? (await readLibraryList(mine, t.libraryList.key, t.docName)).names
      : t.libraryKey
      ? (await readLibraryKey(mine, t.libraryKey, t.docName)).names
      : await mine.evaluate(k => JSON.parse(localStorage.getItem(k) || '[]'), t.library.list);
    eq(names2.length, 2, `${t.n}: a refresh does not file the same arrival a second time: ` + JSON.stringify(names2));

    /* 019 alone: the id the arrival must NOT carry over. lock.html keys a
       player's progress under `escape-room-progress:<roomId>`, so a copy that
       kept the sender's id would resume a student's half-finished run of a
       different teacher's room. Read off both documents in the library. */
    if (t.freshIdField) {
      const ids = await mine.evaluate(([k, field]) => {
        let parsed = null;
        try { parsed = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { parsed = null; }
        const store = (parsed && parsed.data && !parsed.sets) ? parsed.data : parsed;
        return Object.values((store && store.sets) || {}).map(d => d && d[field]);
      }, [t.libraryKey, t.freshIdField]);
      eq(ids.length, 2, `${t.n}: both rooms are there to compare ids: ` + JSON.stringify(ids));
      ok(ids[0] && ids[1] && ids[0] !== ids[1],
        `${t.n}: the arrival got its OWN ${t.freshIdField}, so a player's progress cannot carry across: ` +
        JSON.stringify(ids));
    }
  }

  /* ── 5c. merged beside, on the one tool whose arrival adds rows ───────── */
  if (t.merges) {
    /* 075 is the departure this section exists for: a single-document tool
       whose document is a LIST and which already had an importer that adds
       rows and skips duplicates. A link is the same document by another
       route, so it merges, it does not ask, and what must be asserted is that
       the rows already on the device are all still there afterwards. */
    const mine = await prepPage(browser, BASE, { width: 1400, height: 1000 });
    opened++; pages.push([t.n + '-merges', mine]);
    const asked = [];
    mine.on('dialog', async d => { asked.push(d.message()); await d.dismiss(); });
    await seed(mine, [[t.key, JSON.stringify(t.mergeLocal)], ...(t.extraSeed || [])]);
    await mine.goto(url, { waitUntil: 'load' });
    await settle(mine, 900);

    eq(asked.length, 0,
      `${t.n}: an arriving link does not ask, because it takes nothing away: ` + JSON.stringify(asked));
    ok(/Added \d+ from a shared/.test(await mine.textContent('#shareNote')),
      `${t.n}: and the note says how many it added: ` + JSON.stringify(await mine.textContent('#shareNote')));

    /* 075's merged list IS the stored document; 077's is one field of it
       (`types`), because the rest of 077's document is the half that must not
       travel at all. `mergePath` is which of the two this row is. */
    const listOf = (doc) => (t.mergePath ? atPath(doc, t.mergePath) : doc) || [];
    /* What names a row, so the two claims below can be written once: 075 and
       077 file people, increment 6's bank tools file questions. `mergeAdds`
       is the arriving row's name where that is not the same string section 4
       looks for on screen — a question is named by its whole text and no
       assertion should read a 90-character sentence out of a rendered list. */
    const nameOf = t.mergeNameOf || (r => r.name);
    const after = listOf(await mine.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), t.key));
    eq(after.length, listOf(t.mergeLocal).length + listOf(t.state).length,
      `${t.n}: the saved list holds both sides of the merge: ` + JSON.stringify(after.map(nameOf)));
    ok(after.some(r => nameOf(r) === t.mergeKeeps),
      `${t.n}: the row already on the device is still there`);
    ok(after.some(r => nameOf(r) === (t.mergeAdds || t.arrivedWant)),
      `${t.n}: and the shared rows are there beside it`);
    /* Increment 6's claim, and the reason those tools share the bank and not
       the whole of storage: an arrival that never stops to ask must only ADD,
       so the keys it has no business in are still byte-for-byte what they
       were — the hidden built-ins, the filters, a tournament in progress. */
    for (const [k, want] of (t.untouched || [])) {
      eq(await mine.evaluate(key => localStorage.getItem(key), k), want,
        `${t.n}: the arrival left ${k} exactly as it was`);
    }
    /* And for a tool whose arrival files into MORE than the merged key —
       014's fills for a new scenario, 023's and 025's prompt sets beside the
       bank — what landed there, read by the row itself. */
    if (t.afterMerge) {
      for (const [label, check] of await t.afterMerge(mine)) ok(check, `${t.n}: ${label}`);
    }
    if (t.mergeKeepsToo) {
      for (const [label, check] of t.mergeKeepsToo(await mine.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), t.key))) {
        ok(check, `${t.n}: ${label}`);
      }
    }

    /* The duplicate check is the guard against loss here, so it is what a
       second arrival of the same link must hit. */
    await mine.goto(url, { waitUntil: 'load' });
    await settle(mine, 900);
    const twice = listOf(await mine.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), t.key));
    eq(twice.length, after.length,
      `${t.n}: opening the same link twice adds nobody a second time: ` + JSON.stringify(twice.map(nameOf)));
    ok(/skipped \d+ already listed/.test(await mine.textContent('#shareNote')),
      `${t.n}: and says it skipped them: ` + JSON.stringify(await mine.textContent('#shareNote')));
  }

  /* ── 6. the rows, the QR budget and the download envelope ─────────────── */
  await page.click('#shareBtn');
  await settle(page, 250);
  const rows = await page.$$eval('.share-sheet-rows button', bs => bs.map(b => b.getAttribute('data-share')));
  ok(rows.includes('copy') && rows.includes('qr') && rows.includes('download'),
    `${t.n}: the sheet offers copy, QR and download: ${JSON.stringify(rows)}`);
  const qr = await page.evaluate(() => {
    const b = document.querySelector('.share-sheet button[data-share="qr"]');
    return { disabled: b.disabled, reason: (document.querySelector('.share-sheet-reason') || {}).textContent || '' };
  });
  if (!qr.disabled) {
    await page.click('.share-sheet button[data-share="qr"]');
    await settle(page, 250);
    ok(await page.evaluate(() => document.querySelector('.share-sheet-qr canvas').width) > 100,
      `${t.n}: a fixture-sized payload fits a scannable QR`);
  } else {
    ok(/(KB|modules|px)/.test(qr.reason),
      `${t.n}: an over-large payload greys the QR row out with a reason: ${JSON.stringify(qr.reason)}`);
  }
  /* Resolves when the blob's text has arrived, not after a fixed wait: 250 ms
     was not always enough on a CI runner for 083, whose file carries a
     picture. */
  const file = await downloadText(page, '.share-sheet button[data-share="download"]',
    { what: `${t.n}: the Download row's file` });
  const parsed = JSON.parse(file);
  eq(parsed.aplp.tool, t.slug, `${t.n}: the downloaded file says which tool it belongs to`);
  eq(parsed.aplp.param, t.param, `${t.n}: and which parameter it is a payload for`);
  /* The file is the FULL state and the link is the stripped one, so these two
     are equal only for a tool whose fixture has no picture in it — which was
     every row until 041 and 083 arrived with one. The general statement is
     that the file, put through the same policy the link went through, IS the
     link's payload; it holds for the image-free rows unchanged. */
  ok(await page.evaluate(([txt, want]) =>
    JSON.stringify(window.Share.stripImages(window.Share.unwrap(JSON.parse(txt))).value) === want,
    [file, JSON.stringify(payload)]),
    `${t.n}: Share.unwrap() reads that envelope back as the payload the link carries, once the same image policy is applied`);
  if (t.imageField) {
    /* And the other half of the policy: the picture the link dropped is in
       the downloaded file, which is the only way it travels at all. */
    eq(await page.evaluate(([txt, path]) =>
      String(path).split('.').reduce((o, k) => (o == null ? o : o[k]), window.Share.unwrap(JSON.parse(txt))),
      [file, t.imageField]), atPath(t.state, t.imageStateField || t.imageField),
      `${t.n}: and the picture the link dropped is in the downloaded file, whole`);
  }

  /* ── 7. axe on the open sheet ─────────────────────────────────────────── */
  const light = await a11yScan(page, { impact: 'serious', include: '.share-sheet' });
  eq(light.length, 0, `${t.n}: no serious/critical axe violations on the open sheet: ` +
    JSON.stringify(light.map(v => v.id)));
  await page.keyboard.press('Escape');
  await settle(page, 200);
  ok(!(await page.$('.share-sheet')), `${t.n}: Escape closes the sheet`);

  /* ── 8. a mangled link fails in words ─────────────────────────────────── */
  const broken = await prepPage(browser, BASE, { width: 1200, height: 900 });
  opened++; pages.push([t.n + '-broken', broken]);
  await broken.goto(`${PAGE_URL}?${t.param}=not-base64-%%%`, { waitUntil: 'load' });
  await settle(broken, 700);
  ok(/could not be read/.test(await broken.textContent('#shareNote')),
    `${t.n}: a mangled link says so rather than opening blank: ` +
    JSON.stringify(await broken.textContent('#shareNote')));
  eq(new URL(broken.url()).searchParams.get(t.param), null,
    `${t.n}: and is cleared even though it was unusable, so a refresh does not repeat the failure`);
  await retire();
}

/* ── 038: the chart travels WITH its data, and only that one ────────────── */
/* #252 left this row on a decision: a chart's settings are nothing without
   its numbers, and the saved-dataset library is a name->pasted-text map the
   page's own comment says can hold student data. Taken this way: the data in
   the box travels as part of the chart the teacher is looking at when they
   press Share (the sheet says so, and to check it for names), and the library
   never does. The box is not persisted, so an arrival replaces nothing and
   does not ask; it does not save the data into the library either. */
console.log('\n038 — 038-data-chart-builder.html (a chart, with the data in the box)');
{
  const PAGE_URL = BASE + '/Tools/038-data-chart-builder.html';
  const LIBRARY = JSON.stringify({ 'P3 reading scores': 'Student\tScore\nAnneliese Brightwater\t88\nCorwin Oduya\t72' });
  const SETTINGS = JSON.stringify({ hasHeaders: true, chartType: 'pie', showValues: false });
  const DATA = 'Condition\tReaction <b>Time</b> (s)\tSpread\nCold\t45\t3\nWarm\t31\t2\nHot\t22\t2';

  const sender = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  opened++; pages.push(['038', sender]);
  await seed(sender, [['data-chart-builder-datasets', LIBRARY]]);
  await sender.goto(PAGE_URL, { waitUntil: 'load' });
  await settle(sender, 600);
  eq(await sender.isVisible('#shareBtn'), true, '038: the preview card has a Share button');

  await sender.click('#shareBtn');
  await settle(sender, 250);
  await sender.evaluate(() => window.Share.close());
  ok(/Paste some data/.test(await sender.textContent('#shareNote')),
    '038: with nothing in the box, the button says what to do: ' + JSON.stringify(await sender.textContent('#shareNote')));

  await sender.fill('#data-input', DATA);
  await settle(sender, 500);
  await sender.click('label[for="type-line"]');
  await sender.fill('#chart-title', 'Reaction Time vs. Temperature');
  await sender.fill('#y-axis-label', 'Seconds');
  await sender.uncheck('#show-values');
  await sender.check('#grayscale-mode');
  await sender.check('#show-error-bars');
  await settle(sender, 300);
  await sender.selectOption('.err-col-select[data-col="1"]', '2');
  await settle(sender, 300);

  const url = await shareLink(sender);
  ok(url && url.indexOf('chart=') !== -1, '038: Copy link produces a ?chart= link');
  ok(/Link copied/.test(await sender.textContent('#shareNote')), '038: and the note says so');
  const payload = await sender.evaluate(u => window.StateLink.decodeState(new URL(u).searchParams.get('chart')), url);
  eq(payload.data, DATA, '038: the payload carries the data in the box, as pasted');
  eq(payload.chartType, 'line', '038: the chart type');
  eq(payload.title, 'Reaction Time vs. Temperature', '038: the title');
  eq(payload.yLabel, 'Seconds', '038: the axis label');
  ok(payload.showValues === false && payload.grayscale === true && payload.errorBars === true, '038: and the options');
  eq(JSON.stringify(payload.errorCols), JSON.stringify({ 1: 2 }), '038: including which column is each series’ error bar');
  const asText = JSON.stringify(payload);
  for (const needle of ['Anneliese', 'Brightwater', 'Corwin', 'P3 reading scores']) {
    ok(asText.indexOf(needle) === -1, `038: ${JSON.stringify(needle)} from the saved-dataset library is not in the payload`);
  }

  const receiver = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  opened++; pages.push(['038-receiver', receiver]);
  const asked = [];
  receiver.on('dialog', async d => { asked.push(d.message()); await d.dismiss(); });
  await seed(receiver, [['data-chart-builder-datasets', LIBRARY], ['data-chart-builder-settings', SETTINGS]]);
  await receiver.goto(url, { waitUntil: 'load' });
  await settle(receiver, 900);
  eq(asked.length, 0, '038: an arriving chart does not ask — the box is not saved, so nothing is replaced');
  ok(/Loaded a shared chart \(3 rows\)/.test(await receiver.textContent('#shareNote')),
    '038: and says what it loaded: ' + JSON.stringify(await receiver.textContent('#shareNote')));
  eq(await receiver.inputValue('#data-input'), DATA, '038: the receiving device has the data in its box');
  eq(await receiver.isChecked('#type-line'), true, '038: the chart type, though this device’s own default is pie');
  eq(await receiver.inputValue('#chart-title'), 'Reaction Time vs. Temperature', '038: the title');
  eq(await receiver.inputValue('#y-axis-label'), 'Seconds', '038: the axis label');
  eq(await receiver.isChecked('#show-values'), false, '038: the options');
  eq(await receiver.inputValue('.err-col-select[data-col="1"]'), '2', '038: and the error-bar column');
  ok(await receiver.$('#chart-stage svg') !== null, '038: and it drew the chart');
  /* The column header carried markup. Every sink this page writes it to
     escapes, and this is where a link that did not would show. */
  eq(await receiver.$$eval('#chart-stage b, #preview-table b, #value-cols-list b', els => els.length), 0,
    '038: markup in an arriving header is text, not elements');
  eq(await receiver.inputValue('#dataset-name'), 'Reaction Time vs. Temperature',
    '038: the dataset name is filled in, so keeping it is one click');
  eq(await receiver.evaluate(() => localStorage.getItem('data-chart-builder-datasets')), LIBRARY,
    '038: but the data was not saved into the library without being asked');
  eq(await receiver.evaluate(() => localStorage.getItem('data-chart-builder-settings')), SETTINGS,
    '038: and this device’s remembered defaults are untouched');
  eq(new URL(receiver.url()).searchParams.get('chart'), null, '038: the parameter is consumed on open');

  await sender.click('#shareBtn');
  await settle(sender, 250);
  const rows = await sender.$$eval('.share-sheet-rows button', bs => bs.map(b => b.getAttribute('data-share')));
  ok(rows.includes('copy') && rows.includes('qr') && rows.includes('download'),
    '038: the sheet offers copy, QR and download: ' + JSON.stringify(rows));
  ok(/student names/.test(await sender.textContent('.share-sheet')),
    '038: and the sheet itself says the data travels and to check it for student names');
  const sheetScan = await a11yScan(sender, { impact: 'serious', include: '.share-sheet' });
  eq(sheetScan.length, 0, '038: no serious/critical axe violations on the open sheet: ' + JSON.stringify(sheetScan.map(v => v.id)));
  await sender.keyboard.press('Escape');
  await settle(sender, 200);

  const broken = await prepPage(browser, BASE, { width: 1200, height: 900 });
  opened++; pages.push(['038-broken', broken]);
  await broken.goto(`${PAGE_URL}?chart=not-base64-%%%`, { waitUntil: 'load' });
  await settle(broken, 700);
  ok(/could not be read/.test(await broken.textContent('#shareNote')),
    '038: a mangled link says so: ' + JSON.stringify(await broken.textContent('#shareNote')));
  await retire();
}

/* ── 016: a Wi-Fi code never travels, and a full list loses nothing ─────── */
console.log('\n016 — 016-qr-code-generator.html (Wi-Fi codes, and a full Recent list)');
{
  const PAGE_URL = BASE + '/Tools/016-qr-code-generator.html';
  const sender = await openSeeded('016-wifi', PAGE_URL, [['qr-code-generator-recent', JSON.stringify([
    { label: 'Staff Wi-Fi', text: 'WIFI:T:WPA;S:EMS-Staff;P:hunter2secret;H:false;;', caption: '', ts: 2 },
    { label: 'Morning slides', text: 'https://example.org/morning', caption: '', ts: 1 },
  ])]]);
  const url = await shareLink(sender);
  const payload = await sender.evaluate(u => window.StateLink.decodeState(new URL(u).searchParams.get('codes')), url);
  eq(payload.codes.length, 1, '016: a Wi-Fi code is left out of the link');
  ok(JSON.stringify(payload).indexOf('hunter2secret') === -1, '016: so the network password is nowhere in it');

  /* A link made by hand that carries one anyway is not filed. */
  const crafted = await sender.evaluate(() => window.StateLink.encodeState({ codes: [
    { label: 'Sneaky', text: 'WIFI:T:WPA;S:x;P:y;;', caption: '' },
    { label: 'Hallway map', text: 'https://example.org/map', caption: '' }] }));
  /* And a full Recent list: ten of the teacher's own, which an arrival must
     not push off the end. */
  const ten = Array.from({ length: 10 }, (_, i) => ({ label: 'Mine ' + i, text: 'https://example.org/mine-' + i, caption: '', ts: 100 - i }));
  const full = await openSeeded('016-full', PAGE_URL + '?codes=' + crafted, [['qr-code-generator-recent', JSON.stringify(ten)]]);
  const list = await full.evaluate(() => JSON.parse(localStorage.getItem('qr-code-generator-recent') || '[]'));
  eq(list.length, 10, '016: a full Recent list stays at ten');
  eq(JSON.stringify(list.map(r => r.label)), JSON.stringify(ten.map(r => r.label)),
    '016: and holds exactly the teacher’s own ten, in order — the arrival did not push any off');
  ok(/left out 1 because/.test(await full.textContent('#shareNote')),
    '016: the note says one code would not fit, and why: ' + JSON.stringify(await full.textContent('#shareNote')));
  ok(list.every(r => !/^WIFI:/i.test(r.text)), '016: and the crafted Wi-Fi code was not filed');
  await retire();
}

/* ── 029: an arriving preset is text in every attribute it reaches ─────── */
/* 029's esc() went through textContent/innerHTML, which leaves quotes alone,
   and preset names and {{placeholder}} keys are written into attributes
   (aria-label, data-token, value). Nobody at this keyboard types a quote into
   their own preset name to attack themselves; a link is another matter. */
console.log('\n029 — 029-prompt-builder.html (an arriving preset in an attribute)');
{
  const PAGE_URL = BASE + '/Tools/029-prompt-builder.html';
  const maker = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  opened++; pages.push(['029-maker', maker]);
  await maker.goto(PAGE_URL, { waitUntil: 'load' });
  await settle(maker, 400);
  const evil = await maker.evaluate(() => window.StateLink.encodeState({ presets: [{
    name: 'x" onmouseover="window.__pwned=1',
    data: { toolType: 'a lesson plan', topic: '{{a" autofocus onfocus="window.__pwned=2}}', dyn: {} } }] }));
  const victim = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  opened++; pages.push(['029-victim', victim]);
  await victim.goto(PAGE_URL + '?presets=' + evil, { waitUntil: 'load' });
  await settle(victim, 800);
  ok(/Added 1 from a shared/.test(await victim.textContent('#shareNote')),
    '029: the preset arrived: ' + JSON.stringify(await victim.textContent('#shareNote')));
  /* Apply it, so the placeholder panel renders the key into data-token. */
  await victim.click('#customPresetRow [data-custom-i]');
  await settle(victim, 500);
  await victim.hover('#customPresetRow [data-custom-i]');
  await settle(victim, 200);
  eq(await victim.$$eval('[onmouseover], [onfocus]', els => els.length), 0,
    '029: no attribute was injected from the arriving name or placeholder');
  eq(await victim.evaluate(() => window.__pwned === undefined), true, '029: and nothing ran');
  eq(await victim.$eval('#customPresetRow [data-custom-i]', b => b.textContent), 'x" onmouseover="window.__pwned=1',
    '029: the name is shown as the text it is');
  await retire();
}

/* ── 046: an arriving shading key's colour is a colour, or it is dropped ── */
/* Path 6 P4's rollout found one sink on 046 that an arrival reaches: a
   choropleth key row's `hex` is written into a swatch's SVG markup
   (bmg-legend.js). bmg-store.js now keeps a row only if its hex is a real
   colour. Asserted on what the page STORES after the arrival — the render
   path needs a drawn base map, which this suite does not build. */
console.log('\n046 — 046-blank-map-generator.html (an arriving shading key)');
{
  const PAGE_URL = BASE + '/Tools/046-blank-map-generator.html';
  const maker = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  opened++; pages.push(['046-maker', maker]);
  await maker.goto(PAGE_URL + '?map=x', { waitUntil: 'load' });
  await settle(maker, 400);
  const evil = await maker.evaluate(() => window.StateLink.encodeState({
    name: 'Shaded', __v: 1, mapId: 'vector:europe:72,34,-25,45:land:choro:abc', view: { x: 0, y: 0, scale: 1 },
    labels: [], markers: [],
    choropleth: { enabled: true, text: 'France, 3', classes: 5, ramp: 'blues', legendRows: [
      { key: 'c0', label: 'low', hex: '#eff3ff' },
      { key: 'c1', label: 'high', hex: '#000"/><img src=x onerror="window.__pwned=1' },
    ] },
  }));
  const victim = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  opened++; pages.push(['046-victim', victim]);
  await victim.goto(PAGE_URL + '?map=' + evil, { waitUntil: 'load' });
  await settle(victim, 800);
  ok(/Loaded a shared map project/.test(await victim.textContent('#shareNote')),
    '046: the project arrived: ' + JSON.stringify(await victim.textContent('#shareNote')));
  const rows = await victim.evaluate(() => {
    const w = JSON.parse(localStorage.getItem('bmg_workspace_v1'));
    return w.projects.filter(p => p.id === w.activeId)[0].data.choropleth.legendRows.map(r => r.hex);
  });
  eq(JSON.stringify(rows), JSON.stringify(['#eff3ff']), '046: the real colour is kept and the one carrying markup is dropped');
  eq(await victim.evaluate(() => window.__pwned === undefined), true, '046: and nothing ran');
  await retire();
}

/* ── 081: the generator, where the SEED is the payload ──────────────────── */
console.log('\n081 — 081-word-problem-warmup-generator.html (a seed, not problems)');
{
  const PAGE_URL = BASE + '/Tools/081-word-problem-warmup-generator.html';
  const sender = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  opened++; pages.push(['081', sender]);
  await sender.goto(PAGE_URL, { waitUntil: 'load' });
  await settle(sender, 600);

  /* A set this suite chose, not the default one, so "the same problems came
     back" cannot pass by both machines happening to boot the same way. */
  await sender.uncheck('[data-op="multiplication"]');
  await sender.uncheck('[data-op="division"]');
  await sender.fill('#problemCount', '5');
  await sender.click('#generateBtn');
  await settle(sender, 400);

  const seed = await sender.inputValue('#seedDisplay');
  ok(/^\d+$/.test(seed), '081: a generated sheet has a numeric seed: ' + JSON.stringify(seed));
  const senderText = await sender.textContent('#sheetProblems');
  ok(senderText && senderText.length > 40, '081: and a printable sheet of problems');

  const url = await shareLink(sender);
  ok(url && url.indexOf('warmup=') !== -1, '081: Copy link produces a ?warmup= link');
  const payload = await sender.evaluate(u =>
    window.StateLink.decodeState(new URL(u).searchParams.get('warmup')), url);
  eq(String(payload.seed), seed, '081: the payload carries the seed on screen');
  eq(payload.problemCount, 5, 'and how many problems');
  ok(payload.ops.length === 2 && payload.ops.indexOf('addition') !== -1 && payload.ops.indexOf('subtraction') !== -1,
    '081: and exactly the operations that were ticked: ' + JSON.stringify(payload.ops));
  ok(payload.lockSeed === undefined,
    '081: the lock-the-seed checkbox is a device preference and does not travel');
  /* The problems themselves are NOT in the link — that is the whole design. */
  const firstProblem = (senderText || '').trim().split('\n')[0].trim().slice(0, 30);
  ok(firstProblem.length > 10 && JSON.stringify(payload).indexOf(firstProblem) === -1,
    '081: and no problem text is in the payload at all: ' + JSON.stringify(payload));

  /* Nothing here is authored, so arrival must NOT stop to ask. */
  const receiver = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  opened++; pages.push(['081-receiver', receiver]);
  const asked081 = [];
  receiver.on('dialog', async d => { asked081.push(d.message()); await d.dismiss(); });
  await receiver.goto(url, { waitUntil: 'load' });
  await settle(receiver, 800);
  eq(asked081.length, 0, '081: an arriving warm-up does not ask, because nothing here is anybody’s typing');
  ok(/Loaded a shared warm-up/.test(await receiver.textContent('#shareNote')), '081: and it says what it did');

  /* The claim the seed exists for, checked against the RENDERED problems on
     both machines rather than against the seed having arrived. */
  eq(await receiver.textContent('#sheetProblems'), senderText,
    '081: the receiving device regenerates the same problems, in the same order');
  eq(await receiver.textContent('#sheetKey'), await sender.textContent('#sheetKey'),
    '081: and the same answer key');
  eq(await receiver.inputValue('#problemCount'), '5', '081: with the same number of problems');
  eq(await receiver.inputValue('#seedDisplay'), seed, '081: from the same seed');
  eq(new URL(receiver.url()).searchParams.get('warmup'), null,
    '081: the parameter is consumed on open');

  /* The sheet's own rows, and axe on it — same claims as the five builders. */
  await sender.click('#shareBtn');
  await settle(sender, 250);
  const rows = await sender.$$eval('.share-sheet-rows button', bs => bs.map(b => b.getAttribute('data-share')));
  ok(rows.includes('copy') && rows.includes('qr') && rows.includes('download'),
    '081: the sheet offers copy, QR and download: ' + JSON.stringify(rows));
  ok(await sender.evaluate(() => !document.querySelector('.share-sheet button[data-share="qr"]').disabled),
    '081: a seed always fits a QR code — that is the point of sharing one');
  const scan = await a11yScan(sender, { impact: 'serious', include: '.share-sheet' });
  eq(scan.length, 0, '081: no serious/critical axe violations on the open sheet: ' +
    JSON.stringify(scan.map(v => v.id)));
  await sender.keyboard.press('Escape');
  await settle(sender, 200);

  /* An empty tool has nothing to share and says so instead of opening. */
  const blank = await prepPage(browser, BASE, { width: 1200, height: 900 });
  opened++; pages.push(['081-blank', blank]);
  await blank.addInitScript(() => {
    /* Every operation unticked in storage, so boot's generate() bails before a
       seed exists — the one state in which this tool has nothing to share. */
    localStorage.setItem('wpwg_settings_v1', JSON.stringify({ ops: [], gradeBand: 'middle', problemCount: 6 }));
  });
  const blankDialogs = [];
  blank.on('dialog', async d => { blankDialogs.push(d.message()); await d.accept(); });
  await blank.goto(PAGE_URL, { waitUntil: 'load' });
  await settle(blank, 600);
  await blank.click('#shareBtn');
  await settle(blank, 300);
  ok(!(await blank.$('.share-sheet')), '081: with nothing generated the sheet does not open');
  ok(/Generate a set of problems first/.test(await blank.textContent('#shareNote')),
    '081: and the note says what to do: ' + JSON.stringify(await blank.textContent('#shareNote')));

  const broken = await prepPage(browser, BASE, { width: 1200, height: 900 });
  opened++; pages.push(['081-broken', broken]);
  await broken.goto(PAGE_URL + '?warmup=not-base64-%%%', { waitUntil: 'load' });
  await settle(broken, 700);
  ok(/could not be read/.test(await broken.textContent('#shareNote')),
    '081: a mangled link says so rather than opening blank');
  await retire();
}

/* ── 066: the arriving field that is written with innerHTML ─────────────── */
/* Every other adopter escapes what it prints. 066 does not, on purpose — its
   problems are full of &minus; and &frac12; and its own editor turns a newline
   into <br> — so it is the one tool where a payload is markup by the time it
   reaches the board. A link is the first input on this site that did not come
   from the teacher at this keyboard; this is the assertion that says so. */
console.log('\n066 — an arriving field is escaped before it is written as HTML');
{
  const hostile = {
    problems: [{
      band: 'middle', category: 'other',
      problem: 'Simplify: 6 &divide; 2<img src=x onerror="window.__pwned=1">',
      work: '6 &divide; 2 = 4<script>window.__pwned=1<\/script>',
      fix: '6 &divide; 2 = 3', explain: 'Division, not subtraction.<br>Check it.',
    }],
  };
  const page = await prepPage(browser, BASE, { width: 1200, height: 900 });
  opened++; pages.push(['066-hostile', page]);
  await page.goto(BASE + '/Tools/066-math-find-the-mistake-generator.html', { waitUntil: 'load' });
  await settle(page, 500);
  const url = await page.evaluate(st => location.origin + location.pathname + '?' +
    'mistakes=' + encodeURIComponent(window.StateLink.encodeState(st)), hostile);
  const victim = await prepPage(browser, BASE, { width: 1200, height: 900 });
  opened++; pages.push(['066-hostile-receiver', victim]);
  await victim.goto(url, { waitUntil: 'load' });
  await settle(victim, 800);

  ok(/Added 1 from a shared/.test(await victim.textContent('#shareNote')),
    '066: the hostile payload is still filed, because it is an ordinary problem with markup in it');
  /* The projector shows the FIRST problem that passes the filters, and the
     built-ins come first — so narrow the filters to the one combination no
     built-in has (Other + middle) and the arrival is what is on the board. */
  await victim.evaluate(() => {
    document.querySelectorAll('#categoryFilterList input[data-cat]').forEach((cb) => {
      if (cb.getAttribute('data-cat') !== 'other') { cb.checked = false; cb.dispatchEvent(new Event('change', { bubbles: true })); }
    });
    document.querySelectorAll('#bandFilterList input[data-band]').forEach((cb) => {
      if (cb.getAttribute('data-band') !== 'middle') { cb.checked = false; cb.dispatchEvent(new Event('change', { bubbles: true })); }
    });
  });
  await settle(victim, 300);
  await victim.click('#revealBtn');
  await settle(victim, 200);
  eq(await victim.evaluate(() => window.__pwned === undefined), true,
    '066: and nothing in it ran');
  eq(await victim.evaluate(() => document.querySelectorAll('#displayProblem img, #bankList img').length), 0,
    '066: the <img> arrived as text rather than as an element');
  ok((await victim.textContent('#displayProblem')).indexOf('<img') !== -1,
    '066: it is on the board, visibly, as the characters that were sent: ' +
    JSON.stringify(await victim.textContent('#displayProblem')));
  eq(await victim.evaluate(() => document.querySelectorAll('#displayExplain br').length), 1,
    '066: while the <br> its own editor writes still comes through as a line break');
  ok((await victim.innerHTML('#displayWork')).indexOf('&divide;') === -1 &&
     (await victim.textContent('#displayWork')).indexOf('÷') !== -1,
    '066: and a character entity still renders as its character: ' +
    JSON.stringify(await victim.textContent('#displayWork')));
  await retire();
}

/* ── 062: the arriving map question is DRAWN, not carried ───────────────── */
/* The reason a map question costs about forty bytes of link is that what
   travels is a descriptor — which dataset, which region, which crop — and the
   receiving device renders it from the same vendored map data. Section 3
   asserts the descriptor is in the payload and section 4 that the question is
   filed; neither proves the receiving device can actually draw it, which is
   the whole claim. This does, through the tool's own map module. */
console.log('\n062 — an arriving map question is drawn from the receiving device’s own map data');
{
  const shared = { questions: [{ category: 'maps', area: 'europe', q: 'Which country is shaded on this map?', a: 'Portugal', map: { dataset: 'world', region: 'Portugal', context: 'europe' } }] };
  const sender = await prepPage(browser, BASE, { width: 1200, height: 900 });
  opened++; pages.push(['062-map-sender', sender]);
  await sender.goto(BASE + '/Tools/062-geography-bee-quiz-generator.html', { waitUntil: 'load' });
  await settle(sender, 700);
  const url = await sender.evaluate(st => location.origin + location.pathname + '?' +
    'quiz=' + encodeURIComponent(window.StateLink.encodeState(st)), shared);

  const receiver = await prepPage(browser, BASE, { width: 1200, height: 900 });
  opened++; pages.push(['062-map-receiver', receiver]);
  await receiver.goto(url, { waitUntil: 'load' });
  await settle(receiver, 900);

  const drawn = await receiver.evaluate(async () => {
    const hooks = window.__gbqTestHooks;
    const q = hooks.allQuestions().filter(x => x.custom && x.map)[0];
    if (!q) return 'the map question was not filed';
    const m = await hooks.mapModule();
    const res = await m.renderSnippet({ dataset: q.map.dataset, region: q.map.region, context: q.map.context, width: 300, ratio: 2.6 });
    if (!res || !res.url) return 'no snippet came back';
    return res.url.slice(0, 15) + ' ' + (res.width > 0 && res.height > 0 ? 'sized' : 'unsized');
  });
  eq(drawn, 'data:image/png; sized',
    '062: the receiving device draws the shared region from its own map data: ' + JSON.stringify(drawn));
  await retire();
}

/* ── 067: the recipe travels, the patterns do not ───────────────────────── */
/* 081 and 061 share a seed and the receiver regenerates the same sheet. 067
   has no seed — "New pattern" is Math.random — so what a link can carry is the
   SETTINGS, and the honest claim is the weaker one: the receiving device has
   the same time signature, measure count, pool, tempo, clef and range, and
   rolls its own warm-up from them. Two settings describe the device rather
   than the warm-up and must not travel: which panel was open, and whether
   this machine draws its note symbols or trusts its music font. */
console.log('\n067 — 067-music-sightreading-generator.html (a recipe, not patterns)');
{
  const PAGE_URL = BASE + '/Tools/067-music-sightreading-generator.html';
  const sender = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  opened++; pages.push(['067', sender]);
  await sender.goto(PAGE_URL, { waitUntil: 'load' });
  await settle(sender, 600);

  /* Settings this suite chose, away from every default. */
  await sender.selectOption('#timeSig', '3');
  await sender.selectOption('#numMeasures', '6');
  await sender.fill('#tempo', 'Dotted half = 60');
  await sender.uncheck('#rhythmPool input[value="half"]');
  await sender.check('#rhythmPool input[value="quarterRest"]');
  await sender.selectOption('#notationMode', 'drawn');
  await sender.click('#pitchTabBtn');
  await sender.selectOption('#clefSelect', 'bass');
  await sender.selectOption('#minNote', 'E2');
  await sender.selectOption('#maxNote', 'A3');
  await sender.click('#rhythmTabBtn');
  await settle(sender, 300);

  const url = await shareLink(sender);
  ok(url && url.indexOf('warmup=') !== -1, '067: Copy link produces a ?warmup= link');
  const payload = await sender.evaluate(u =>
    window.StateLink.decodeState(new URL(u).searchParams.get('warmup')), url);
  eq(payload.rhythm && payload.rhythm.timeSig, '3', '067: the payload carries the time signature (beats per measure)');
  eq(payload.rhythm && payload.rhythm.numMeasures, '6', '067: the measure count');
  eq(payload.rhythm && payload.rhythm.tempo, 'Dotted half = 60', '067: the tempo marking as typed');
  eq(JSON.stringify(payload.rhythm && payload.rhythm.pool), JSON.stringify(['quarter', 'eighthPair', 'quarterRest']),
    '067: exactly the note values that were ticked');
  eq(payload.pitch && payload.pitch.clef, 'bass', '067: the clef');
  ok(payload.pitch && payload.pitch.minNote === 'E2' && payload.pitch.maxNote === 'A3', '067: and the range');
  ok(payload.rhythm.notation === undefined, '067: whether this machine draws its symbols is this machine’s and does not travel');
  ok(payload.activeTab === undefined, '067: nor which panel was open');
  ok(JSON.stringify(payload).indexOf('♩') === -1 && payload.measures === undefined,
    '067: and no pattern is in the payload at all — there is no seed to regenerate one from');

  const receiver = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  opened++; pages.push(['067-receiver', receiver]);
  const asked = [];
  receiver.on('dialog', async d => { asked.push(d.message()); await d.dismiss(); });
  await receiver.addInitScript(() => {
    /* A device that had chosen "draw" for its own font reasons, and a
       different everything else. */
    localStorage.setItem('msrg_settings_v1', JSON.stringify({ v: 1, activeTab: 'pitch',
      rhythm: { timeSig: '4', numMeasures: '4', tempo: 'Quarter note = 120', pool: ['quarter'], notation: 'font' },
      pitch: { clef: 'treble', minNote: 'C4', maxNote: 'G5', numNotes: '8', showNames: true } }));
  });
  await receiver.goto(url, { waitUntil: 'load' });
  await settle(receiver, 800);
  eq(asked.length, 0, '067: an arriving recipe does not ask, because nothing here is anybody’s typing');
  ok(/Loaded shared warm-up settings/.test(await receiver.textContent('#shareNote')),
    '067: and it says what it did, and that the patterns are its own: ' + JSON.stringify(await receiver.textContent('#shareNote')));
  eq(await receiver.inputValue('#timeSig'), '3', '067: the receiving device has the time signature');
  eq(await receiver.inputValue('#numMeasures'), '6', '067: the measure count');
  eq(await receiver.inputValue('#tempo'), 'Dotted half = 60', '067: the tempo marking');
  eq(await receiver.isChecked('#rhythmPool input[value="quarterRest"]'), true, '067: the pool, ticked');
  eq(await receiver.isChecked('#rhythmPool input[value="half"]'), false, '067: and unticked');
  eq(await receiver.inputValue('#clefSelect'), 'bass', '067: the clef');
  eq(await receiver.inputValue('#minNote'), 'E2', '067: and the range survived the clef change');
  eq(await receiver.inputValue('#notationMode'), 'font', '067: while its own notation choice is left alone');
  eq(await receiver.$$eval('#rhythmDisplay .measure', ms => ms.length), 6,
    '067: and it rolled six measures of its own from those settings');
  eq(new URL(receiver.url()).searchParams.get('warmup'), null, '067: the parameter is consumed on open');

  await sender.click('#shareBtn');
  await settle(sender, 250);
  const rows = await sender.$$eval('.share-sheet-rows button', bs => bs.map(b => b.getAttribute('data-share')));
  ok(rows.includes('copy') && rows.includes('qr') && rows.includes('download'),
    '067: the sheet offers copy, QR and download: ' + JSON.stringify(rows));
  ok(await sender.evaluate(() => !document.querySelector('.share-sheet button[data-share="qr"]').disabled),
    '067: a recipe always fits a QR code');
  const scan = await a11yScan(sender, { impact: 'serious', include: '.share-sheet' });
  eq(scan.length, 0, '067: no serious/critical axe violations on the open sheet: ' + JSON.stringify(scan.map(v => v.id)));
  await sender.keyboard.press('Escape');
  await settle(sender, 200);

  const broken = await prepPage(browser, BASE, { width: 1200, height: 900 });
  opened++; pages.push(['067-broken', broken]);
  await broken.goto(PAGE_URL + '?warmup=not-base64-%%%', { waitUntil: 'load' });
  await settle(broken, 700);
  ok(/could not be read/.test(await broken.textContent('#shareNote')),
    '067: a mangled link says so rather than opening blank');
  await retire();
}

/* ── 061: the second generator, where the SEED is the payload ───────────── */
/* 081 was the first and this is its twin, three increments later: nothing
   here is authored, so the link carries the four numbers that regenerate the
   worksheet and the arrival does not stop to ask. The claim is checked
   against the RENDERED rows on both machines, not against the seed having
   arrived. */
console.log('\n061 — 061-fraction-decimal-percent-drill-generator.html (a seed, not rows)');
{
  const PAGE_URL = BASE + '/Tools/061-fraction-decimal-percent-drill-generator.html';
  const sender = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  opened++; pages.push(['061', sender]);
  await sender.goto(PAGE_URL, { waitUntil: 'load' });
  await settle(sender, 600);

  /* A sheet this suite chose, not the default one, so "the same rows came
     back" cannot pass by both machines happening to boot the same way. */
  await sender.selectOption('#difficulty', 'hard');
  await sender.selectOption('#givenForm', 'percent');
  await sender.fill('#rowCount', '9');
  await sender.click('#generateBtn');
  await settle(sender, 400);

  const seedValue = await sender.inputValue('#seedDisplay');
  ok(/^\d+$/.test(seedValue), '061: a generated sheet has a numeric seed: ' + JSON.stringify(seedValue));
  const senderRows = await sender.textContent('#worksheetTable');
  const senderKey = await sender.textContent('#keyTable');
  ok(senderRows && senderRows.length > 40, '061: and a worksheet of rows');

  const url = await shareLink(sender);
  ok(url && url.indexOf('drill=') !== -1, '061: Copy link produces a ?drill= link');
  ok(/Link copied/.test(await sender.textContent('#shareNote')),
    '061: and the note under the header says so');
  const payload = await sender.evaluate(u =>
    window.StateLink.decodeState(new URL(u).searchParams.get('drill')), url);
  eq(String(payload.seed), seedValue, '061: the payload carries the seed on screen');
  eq(payload.rowCount, 9, '061: and how many rows');
  eq(payload.difficulty, 'hard', '061: the difficulty');
  eq(payload.givenForm, 'percent', '061: and which form is given');
  ok(payload.lockSeed === undefined,
    '061: the lock-the-seed checkbox is a statement about the NEXT press of Generate and does not travel');
  /* The rows themselves are NOT in the link — that is the whole design. */
  /* Read the row off the ANSWER KEY: with "always percent" given, every
     fraction cell on the worksheet itself is deliberately blank. */
  const aFraction = (senderKey.match(/\d+\/\d+/) || [''])[0];
  ok(aFraction.length > 2 && JSON.stringify(payload).indexOf(aFraction) === -1,
    '061: and no row is in the payload at all: ' + JSON.stringify(payload));
  ok(JSON.stringify(payload).length < 120, '061: the whole worksheet is under 120 bytes of link');

  const receiver = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  opened++; pages.push(['061-receiver', receiver]);
  const asked = [];
  receiver.on('dialog', async d => { asked.push(d.message()); await d.dismiss(); });
  await receiver.goto(url, { waitUntil: 'load' });
  await settle(receiver, 800);
  eq(asked.length, 0, '061: an arriving sheet does not ask, because nothing here is anybody’s typing');
  ok(/Loaded a shared drill sheet/.test(await receiver.textContent('#shareNote')),
    '061: and it says what it did: ' + JSON.stringify(await receiver.textContent('#shareNote')));
  eq(await receiver.textContent('#worksheetTable'), senderRows,
    '061: the receiving device regenerates the same rows, in the same order');
  eq(await receiver.textContent('#keyTable'), senderKey, '061: and the same answer key');
  eq(await receiver.inputValue('#seedDisplay'), seedValue, '061: from the same seed');
  eq(await receiver.inputValue('#rowCount'), '9', '061: with the controls set to what made it');
  eq(await receiver.inputValue('#difficulty'), 'hard', '061: including the difficulty');
  eq(new URL(receiver.url()).searchParams.get('drill'), null, '061: the parameter is consumed on open');

  /* The failure this tool's own boot invites: generate() draws a NEW seed
     unless the seed is locked, so a receiver that rebuilt by calling it would
     show a different worksheet from the one it was sent — on a device whose
     stored settings say "lock" as much as on one that does not. */
  const locked = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  opened++; pages.push(['061-locked', locked]);
  await seed(locked, [['fdp_settings_v1', JSON.stringify(
    { difficulty: 'easy', givenForm: 'fraction', rowCount: 30, lockSeed: true, seed: 12345 })]]);
  await locked.goto(url, { waitUntil: 'load' });
  await settle(locked, 800);
  eq(await locked.inputValue('#seedDisplay'), seedValue,
    '061: a device with its own locked seed still shows the sheet it was sent');
  eq(await locked.textContent('#worksheetTable'), senderRows, '061: row for row');
  eq(await locked.isChecked('#lockSeed'), true,
    '061: and its own lock-the-seed setting is left alone, because that is this device’s');

  /* The sheet's own rows, the download envelope, and axe on it. */
  await sender.click('#shareBtn');
  await settle(sender, 250);
  const rows = await sender.$$eval('.share-sheet-rows button', bs => bs.map(b => b.getAttribute('data-share')));
  ok(rows.includes('copy') && rows.includes('qr') && rows.includes('download'),
    '061: the sheet offers copy, QR and download: ' + JSON.stringify(rows));
  ok(await sender.evaluate(() => !document.querySelector('.share-sheet button[data-share="qr"]').disabled),
    '061: a seed always fits a QR code — that is the point of sharing one');
  const scan = await a11yScan(sender, { impact: 'serious', include: '.share-sheet' });
  eq(scan.length, 0, '061: no serious/critical axe violations on the open sheet: ' +
    JSON.stringify(scan.map(v => v.id)));
  await sender.keyboard.press('Escape');
  await settle(sender, 200);

  const broken = await prepPage(browser, BASE, { width: 1200, height: 900 });
  opened++; pages.push(['061-broken', broken]);
  await broken.goto(PAGE_URL + '?drill=not-base64-%%%', { waitUntil: 'load' });
  await settle(broken, 700);
  ok(/could not be read/.test(await broken.textContent('#shareNote')),
    '061: a mangled link says so rather than opening blank');
  ok((await broken.textContent('#worksheetTable')).length > 20,
    '061: and the tool still generated its own sheet underneath it');
  await retire();
}

/* ── 9. no console noise, nowhere ───────────────────────────────────────── */
console.log('');
await retire();
eq(ledger.length, opened, `every page the suite opened reached the error check (${ledger.length} of ${opened})`);
for (const [name, errs, blocked] of ledger) {
  if (name === CANARY) continue;
  eq(errs.length, 0, `no page/console errors (${name}): ` + JSON.stringify(errs.slice(0, 3)));
  eq(blocked.length, 0, `nothing left the site (${name}): ` + JSON.stringify(blocked.slice(0, 3)));
}

await browser.close();
server.close();

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
