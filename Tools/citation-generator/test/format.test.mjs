// format.test.mjs: CgFormat (Tools/citation-generator/cg-format.js), 082's formatting.
// The golden: every fixture in _fixtures.mjs, in MLA, APA and Chicago, must come out exactly as
// the page's own formatters wrote it before they moved into cg-format.js (golden-old.json,
// recorded by _record-golden.mjs from the page at a fixed commit), and so must the sort keys and
// the headings. The outputs that differ on purpose are in golden-changes.json ("fixture style"
// -> the new output), and only those: session 1 escaped a publisher holding & (book-escape mla);
// session 2 fixed the faults session 1 found and left (BACKLOG 082, HISTORY "AI-283"): no doubled
// period after an initial ("Rivera, M.."), the period inside a closing quotation mark, no comma
// between a Chicago month and year, "Jun." read as June, an editor's name first-name-first (APA
// "A. Lopez"), and in APA "(n.d.)" for a missing date, the title in the author's place when
// there is no author, and book, video, image and webpage titles in italics with the site's name
// in roman. Every other output must be byte for byte the golden's.
// The three session 2 types (podcast, speech, poem) are held to NEW_GOLDEN below; its MLA
// podcast, APA podcast and MLA speech lines are the spec's goldens, verbatim.
// Then the in-text citations (E14 session 1): named MLA 9 / APA 7 / Chicago 17 cases, the types
// that point to the bibliography, a field holding markup in every style and type, and each rule
// against a deliberately broken copy of the module, which must fail it.
//   node Tools/citation-generator/test/format.test.mjs   (npm run test:citation-format)
// Session 3 adds: the faults session 2's verifier found, each fixed on purpose (every moved output is
// in golden-changes.json; HISTORY "AI-295" lists them); a sweep that fills every type one field at a
// time, and with one field left blank, and finds no stray ", ," / ",." / "( )" / "Unknown" in any
// style; and CgPrintables (cg-printables.js): every chart row is CgFormat.format() and intext() of
// the placeholder source, one per type, and the checklist has its five headings.
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { FIXTURES, NEW_FIXTURES, STYLES } from './_fixtures.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = fs.readFileSync(process.env.CG_MUTANT || path.join(here, '..', 'cg-format.js'), 'utf8');
const GOLDEN = JSON.parse(fs.readFileSync(path.join(here, 'golden-old.json'), 'utf8'));
const CHANGED = JSON.parse(fs.readFileSync(path.join(here, 'golden-changes.json'), 'utf8'));

const PRINTABLES = fs.readFileSync(path.join(here, '..', 'cg-printables.js'), 'utf8');
let PR = null;
function load(src = SRC) {
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  vm.runInContext(PRINTABLES, ctx);
  PR = ctx.CgPrintables;
  return ctx.CgFormat;
}

const fails = [];
let passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else fails.push(msg); };

const C = load();

// ---- the golden ----
ok(Object.keys(GOLDEN.fixtures).length === FIXTURES.length, `golden has ${Object.keys(GOLDEN.fixtures).length} fixtures, _fixtures.mjs ${FIXTURES.length}`);
const types = new Set(FIXTURES.concat(NEW_FIXTURES).map(f => f.type));
ok(C.TYPE_ORDER.every(t => types.has(t)), 'every type has a fixture: missing ' + C.TYPE_ORDER.filter(t => !types.has(t)).join(', '));
for (const fx of FIXTURES) {
  const g = GOLDEN.fixtures[fx.name];
  if (!g) { fails.push(`${fx.name}: not in golden-old.json`); continue; }
  for (const s of STYLES) {
    const got = C.format(s, fx.type, fx.fields);
    const key = fx.name + ' ' + s;
    const want = key in CHANGED ? CHANGED[key] : g[s];
    ok(got === want, `${key}:\n     got ${JSON.stringify(got)}\n    want ${JSON.stringify(want)}`);
    if (key in CHANGED) ok(CHANGED[key] !== g[s], `${key}: golden-changes.json lists an output that did not change`);
    ok(C.format(s, fx.type, { ...fx.fields, intextPage: '99' }) === got, `${fx.name} ${s}: the reference entry ignores intextPage`);
  }
  ok(C.sortKeyFor(fx.fields) === g.sortKey, `${fx.name} sort key: ${C.sortKeyFor(fx.fields)} vs ${g.sortKey}`);
}
for (const s of STYLES) ok(C.headingFor(s) === GOLDEN.headings[s], `heading ${s}`);
for (const s of STYLES) ok(C.headingFor(s, true) === 'Annotated Bibliography', `annotated heading ${s}`);
ok(Object.keys(CHANGED).every(k => FIXTURES.some(f => k === f.name + ' mla' || k === f.name + ' apa' || k === f.name + ' chicago')), 'golden-changes.json names only real fixtures');

// ---- the session 2 types ----
// Chicago podcast and speech are in CgFormat.CHECK_MANUAL (not verifiable), so they have no line here.
const NEW_GOLDEN = {
  'podcast-full mla': 'Rivera, Maya, host. “The Last Lighthouse.” <i>Coastlines</i>, season 2, episode 5, Harbor Audio, 14 Mar. 2022, www.example.org/coastlines/e5.',
  'podcast-full apa': 'Rivera, M. (Host). (2022, March 14). The last lighthouse (No. 5) [Audio podcast episode]. In <i>Coastlines</i>. Harbor Audio. https://www.example.org/coastlines/e5',
  'podcast-nohost mla': '“Tides at Night.” <i>Coastlines</i>, 2021, www.example.org/coastlines/tides.',
  'podcast-nohost apa': 'Tides at night [Audio podcast episode]. (2021). In <i>Coastlines</i>. https://www.example.org/coastlines/tides',
  'speech-full mla': 'Park, Lena. “Why Maps Matter.” Annual Geography Fair, 9 May 2023, Lincoln Middle School, Springfield.',
  'speech-full apa': 'Park, L. (2023, May 9). <i>Why maps matter</i> [Speech]. Annual Geography Fair, Springfield.',
  'speech-recorded mla': 'Chen, Wei. “A City of Bridges.” Example Civic Lecture Series, Oct. 2019, Rivertown. www.example.org/lectures/bridges.',
  'speech-recorded apa': 'Chen, W. (2019, October). <i>A city of bridges</i> [Speech]. Example Civic Lecture Series, Rivertown. https://www.example.org/lectures/bridges',
  'poem-book mla': 'Okafor, Chidi. “Salt on the Window.” <i>Harbor Voices: New Poems</i>, edited by Ana Lopez, Example Press, 2017, p. 45.',
  'poem-book apa': 'Okafor, C. (2017). Salt on the window. In A. Lopez (Ed.), <i>Harbor Voices: New Poems</i> (p. 45). Example Press.',
  'poem-book chicago': 'Okafor, Chidi. “Salt on the Window.” In <i>Harbor Voices: New Poems</i>, edited by Ana Lopez, 45. Chicago: Example Press, 2017.',
  'poem-web mla': 'Lee, Sam. “What the River Keeps.” <i>Example Poetry Library</i>, 2021, www.example.org/poems/river.',
  'poem-web apa': 'Lee, S. (2021). <i>What the river keeps</i>. Example Poetry Library. https://www.example.org/poems/river',
  'poem-web chicago': 'Lee, Sam. “What the River Keeps.” Example Poetry Library, 2021. https://www.example.org/poems/river.',
};
for (const fx of NEW_FIXTURES) for (const s of STYLES) {
  const key = fx.name + ' ' + s, got = C.format(s, fx.type, fx.fields);
  const want = C.CHECK_MANUAL[s + ' ' + fx.type] ? null : NEW_GOLDEN[key];
  if (want === null) ok(/check the manual/.test(got), `${key}: says to check the manual`);
  else ok(got === want, `${key}:\n     got ${JSON.stringify(got)}\n    want ${JSON.stringify(want)}`);
  ok(C.format(s, fx.type, { ...fx.fields, intextPage: '99', annotation: 'A note.' }) === got, `${key}: the entry ignores intextPage and annotation`);
}
ok(['podcast', 'speech', 'poem'].every(t => C.TYPE_ORDER.includes(t) && C.TYPES[t]), 'the three types are in TYPES and TYPE_ORDER');
// Title case raises a lowercase first letter and lowers a capitalized minor word; it never lowers a name.
for (const [inp, kind, want] of [
  ['the last lighthouse', 'headline', 'The Last Lighthouse'],
  ['a tale Of two cities', 'headline', 'A Tale of Two Cities'],
  ['songs from the iPhone era', 'headline', 'Songs from the iPhone Era'],
  ['what NASA saw: a look back', 'headline', 'What NASA Saw: A Look Back'],
  ['plan a', 'headline', 'Plan A'],
  ['twenty-first-century maps', 'headline', 'Twenty-First-Century Maps'],
  ['tide pool', 'apa', 'Tide Pool'],
  ['life with bears', 'apa', 'Life With Bears'],
  ['life with bears', 'headline', 'Life with Bears'],
  ['the case of the McKay letters', 'apa', 'The Case of the McKay Letters'],
]) ok(C.titleCase(inp, kind) === want, `titleCase(${inp}, ${kind}) = ${C.titleCase(inp, kind)}, want ${want}`);
ok(JSON.stringify(C.annotationParas('One  line\nstill one.\n\n Two. \r\n\r\nThree')) === JSON.stringify(['One line still one.', 'Two.', 'Three']), 'annotationParas splits on blank lines');

// ---- in-text ----
const P = { intextPage: '45' };
const BOOK = { author: 'Rivera, Maya', title: 'The Long Road', publisher: 'Harbor Press', city: 'Boston', year: '2019' };
const ORG = { author: 'National Park Service', title: 'Trails of the West', publisher: 'Example Press', year: '2020' };
const NOAUTH = { author: '', title: 'The Impact of Global Warming in North America: A Survey', publisher: 'Example Press', year: '2018' };
const MAG = { author: 'Rivera, Maya', title: 'Why Owls Hunt at Night', container: 'Example Nature', pubMonth: 'March', pubDay: '14', pubYear: '2022', pages: '22-25' };
const JOUR = { author: 'Chen, Wei', title: 'Tides and Small Harbors', container: 'Example Journal of Oceans', volume: '12', issue: '3', year: '2019', pages: '110-125', url: 'https://doi.org/10.0000/example.123' };
const NEWS = { author: 'Okafor, Chidi', title: 'Town Votes on New Library', container: 'The Example Gazette', pubMonth: 'sept', pubDay: '3', pubYear: '2023' };
const WEB = { author: '', title: 'How Bridges Carry Weight', container: 'Example Engineering Library', publisher: '', pubMonth: 'March', pubDay: '4', pubYear: '2021', url: 'https://example.org/bridges', accessMonth: 'October', accessDay: '30', accessYear: '2026' };
const WEB_NODATE = { author: 'Lee, Sam', title: 'Visiting in Winter', container: 'Example Parks', url: 'https://www.example.org/winter', accessMonth: '1', accessDay: '5', accessYear: '2025' };
const INTERVIEW = { author: 'Rivera, Maya', interviewer: '', pubMonth: 'April', pubDay: '12', pubYear: '2024' };
const PODCAST = NEW_FIXTURES.find(f => f.name === 'podcast-full').fields;
const SPEECH = NEW_FIXTURES.find(f => f.name === 'speech-full').fields;
const POEM = NEW_FIXTURES.find(f => f.name === 'poem-book').fields;

// [style, type, fields, html, narrative]
const CASES = [
  ['mla', 'book', { ...BOOK, ...P }, '(Rivera 45)', null],
  ['mla', 'book', BOOK, '(Rivera)', null],
  ['mla', 'book', { ...ORG }, '(National Park Service)', null],
  ['mla', 'book', { ...NOAUTH, ...P }, '(<i>Impact of Global Warming</i> 45)', null],
  ['mla', 'magazine', { ...MAG, author: '', ...P }, '(“Why Owls Hunt at Night” 45)', null],
  ['mla', 'website', WEB, '(“How Bridges Carry Weight”)', null],
  ['mla', 'video', { author: 'Example Science Channel', title: 'How Tides Work', pubYear: '2020' }, '(“How Tides Work”)', null],
  ['mla', 'wikipedia', { title: 'Lighthouse', intextPage: '45' }, '(“Lighthouse”)', null],
  ['mla', 'book', { ...BOOK, intextPage: 'pp. 45-47' }, '(Rivera 45-47)', null],
  ['mla', 'interview', INTERVIEW, '(Rivera)', null],
  ['apa', 'book', { ...BOOK, ...P }, '(Rivera, 2019, p. 45)', 'Rivera (2019) … (p. 45)'],
  ['apa', 'book', { ...BOOK, year: '' }, '(Rivera, n.d.)', 'Rivera (n.d.)'],
  ['apa', 'book', { ...BOOK, intextPage: '45-47' }, '(Rivera, 2019, pp. 45-47)', 'Rivera (2019) … (pp. 45-47)'],
  ['apa', 'book', ORG, '(National Park Service, 2020)', 'National Park Service (2020)'],
  ['apa', 'book', NOAUTH, '(<i>The Impact of Global Warming</i>, 2018)', '<i>The Impact of Global Warming</i> (2018)'],
  ['apa', 'journal', { ...JOUR, author: '' }, '(“Tides and Small Harbors,” 2019)', '“Tides and Small Harbors” (2019)'],
  ['apa', 'magazine', MAG, '(Rivera, 2022)', 'Rivera (2022)'],
  ['apa', 'website', WEB, '(<i>How Bridges Carry Weight</i>, 2021)', '<i>How Bridges Carry Weight</i> (2021)'],
  ['apa', 'website', { ...WEB, author: 'National Park Service' }, '(National Park Service, 2021)', 'National Park Service (2021)'],
  ['apa', 'encyclopedia', { title: 'Glacier', container: 'Example Encyclopedia', year: '2012', intextPage: '45' }, '(“Glacier,” 2012, p. 45)', '“Glacier” (2012) … (p. 45)'],
  ['apa', 'video', { author: '', title: 'Clouds in Motion', pubYear: '2019' }, '(<i>Clouds in Motion</i>, 2019)', '<i>Clouds in Motion</i> (2019)'],
  ['apa', 'video', { author: 'Example Science Channel', title: 'How Tides Work', pubYear: '2020' }, '(Example Science Channel, 2020)', 'Example Science Channel (2020)'],
  ['apa', 'wikipedia', { title: 'Tide pool' }, '(“Tide Pool,” n.d.)', '“Tide Pool” (n.d.)'],
  ['apa', 'book', { ...NOAUTH, title: 'the impact Of warming' }, '(<i>The Impact of Warming</i>, 2018)', '<i>The Impact of Warming</i> (2018)'],
  // session 2 types
  ['mla', 'podcast', PODCAST, '(Rivera)', null],
  ['mla', 'podcast', { ...PODCAST, author: '' }, '(“Last Lighthouse”)', null],
  ['mla', 'speech', SPEECH, '(Park)', null],
  ['mla', 'poem', { ...POEM, ...P }, '(Okafor 45)', null],
  ['mla', 'poem', { ...POEM, author: '' }, '(“Salt on the Window”)', null],
  ['apa', 'podcast', PODCAST, '(Rivera, 2022)', 'Rivera (2022)'],
  ['apa', 'podcast', { ...PODCAST, author: '' }, '(“The Last Lighthouse,” 2022)', '“The Last Lighthouse” (2022)'],
  ['apa', 'speech', { ...SPEECH, author: '' }, '(<i>Why Maps Matter</i>, 2023)', '<i>Why Maps Matter</i> (2023)'],
  ['apa', 'poem', { ...POEM, ...P }, '(Okafor, 2017, p. 45)', 'Okafor (2017) … (p. 45)'],
  ['apa', 'speech', { ...SPEECH, intextPage: '45' }, '(Park, 2023)', 'Park (2023)'],
  ['apa', 'wikipedia', { title: 'Lighthouse', updatedYear: '2024' }, '(“Lighthouse,” 2024)', '“Lighthouse” (2024)'],
  ['apa', 'interview', INTERVIEW, '(M. Rivera, personal communication, April 12, 2024)', 'M. Rivera (personal communication, April 12, 2024)'],
  ['chicago', 'book', { ...BOOK, ...P }, '1. Maya Rivera, <i>The Long Road</i> (Boston: Harbor Press, 2019), 45.', null],
  ['chicago', 'book', { ...BOOK, city: '' }, '1. Maya Rivera, <i>The Long Road</i> (Harbor Press, 2019).', null],
  ['chicago', 'book', { ...BOOK, year: '' }, '1. Maya Rivera, <i>The Long Road</i> (Boston: Harbor Press, n.d.).', null],
  ['chicago', 'journal', { ...JOUR, year: '', url: '', ...P }, '1. Wei Chen, “Tides and Small Harbors,” <i>Example Journal of Oceans</i> 12, no. 3 (n.d.): 45.', null],
  ['chicago', 'book', { ...ORG, ...P }, '1. National Park Service, <i>Trails of the West</i> (Example Press, 2020), 45.', null],
  ['chicago', 'book', { ...NOAUTH }, '1. <i>The Impact of Global Warming in North America: A Survey</i> (Example Press, 2018).', null],
  ['chicago', 'journal', { ...JOUR, ...P }, '1. Wei Chen, “Tides and Small Harbors,” <i>Example Journal of Oceans</i> 12, no. 3 (2019): 45, https://doi.org/10.0000/example.123.', null],
  ['chicago', 'magazine', { ...MAG, ...P }, '1. Maya Rivera, “Why Owls Hunt at Night,” <i>Example Nature</i>, March 14, 2022, 45.', null],
  ['chicago', 'magazine', { ...MAG, pubMonth: '9', pubDay: '', pages: '' }, '1. Maya Rivera, “Why Owls Hunt at Night,” <i>Example Nature</i>, September 2022.', null],
  ['chicago', 'newspaper', NEWS, '1. Chidi Okafor, “Town Votes on New Library,” <i>Example Gazette</i>, September 3, 2023.', null],
  ['chicago', 'website', WEB, '1. “How Bridges Carry Weight,” Example Engineering Library, March 4, 2021, https://example.org/bridges.', null],
  ['chicago', 'book', { ...BOOK, publisher: '', year: '' }, '1. Maya Rivera, <i>The Long Road</i> (Boston: n.p., n.d.).', null],
  ['chicago', 'magazine', { ...MAG, title: 'Is the Owl Awake?', pubDay: '', pages: '' }, '1. Maya Rivera, “Is the Owl Awake?” <i>Example Nature</i>, March 2022.', null],
  ['chicago', 'website', WEB_NODATE, '1. Sam Lee, “Visiting in Winter,” Example Parks, accessed January 5, 2025, https://www.example.org/winter.', null],
];
for (const [s, type, f, html, narr] of CASES) {
  const r = C.intext(s, type, f);
  ok(r.html === html, `intext ${s} ${type} ${JSON.stringify(f).slice(0, 60)}:\n     got ${r.html}\n    want ${html}`);
  ok(r.narrative === narr, `intext ${s} ${type} narrative: got ${r.narrative}, want ${narr}`);
  ok(!r.empty && !r.seeBib, `intext ${s} ${type}: a citation, not a placeholder`);
}
// Chicago notes missing what they are built around say what to type (session 2).
for (const [type, f, want] of [
  ['book', { author: 'Rivera, Maya', publisher: 'Harbor Press' }, 'Type the title to see the note.'],
  ['journal', { author: 'Chen, Wei', title: 'Tides', volume: '12' }, 'Type the journal’s name to see the note.'],
  ['journal', { author: 'Chen, Wei', container: 'J' }, 'Type the article title to see the note.'],
  ['magazine', { author: 'Rivera, Maya' }, 'Type the article title and the magazine’s name to see the note.'],
  ['newspaper', { title: 'Rain', pubYear: '2020' }, 'Type the newspaper’s name to see the note.'],
  ['website', { author: 'Lee, Sam', container: 'Example Parks' }, 'Type the page title to see the note.'],
]) { const r = C.intext('chicago', type, f); ok(r.empty && r.html === want, `chicago ${type} with blanks: ${r.html}`); }
ok(C.intext('mla', 'book', BOOK).label === 'In text' && C.intext('apa', 'book', BOOK).label === 'In text' && C.intext('chicago', 'book', BOOK).label === 'First footnote', 'labels');
for (const type of C.TYPE_ORDER) {
  const r = C.intext('chicago', type, BOOK);
  ok(!!r.seeBib === !['book', 'magazine', 'newspaper', 'journal', 'website'].includes(type), `chicago ${type}: ${r.seeBib ? 'points to the bibliography' : 'a note'}`);
  if (r.seeBib) ok(/see the bibliography entry/.test(r.html), `chicago ${type}: says to see the bibliography entry`);
  for (const s of ['mla', 'apa']) ok(C.intext(s, type, {}).empty, `${s} ${type}: nothing typed says so`);
}
// Markup typed into any field of any type comes out as text, in every formatter.
const BAD = '<img src=x onerror=alert(1)>& ';
for (const type of C.TYPE_ORDER) {
  const f = {};
  for (const fld of C.TYPES[type].fields) {
    if (fld.kind === 'date') { f[fld.k + 'Month'] = BAD; f[fld.k + 'Day'] = BAD; f[fld.k + 'Year'] = BAD; } else f[fld.k] = BAD;
  }
  for (const fld of ['author', 'title']) { const g = { ...f, [fld]: 'Rivera, ' + BAD }; f[fld + 'X'] = g; }
  const variants = [f, { ...f, author: 'Rivera, ' + BAD }, { ...f, author: BAD + ', Maya' }];
  for (const v of variants) for (const s of STYLES) {
    const outs = [C.format(s, type, v), C.intext(s, type, v).html, C.intext(s, type, v).narrative || ''];
    for (const o of outs) ok(!/<(?!\/?i>)/.test(o), `${s} ${type}: markup in a field stays text: ${o.slice(0, 90)}`);
  }
}
ok(C.shortTitle('A Short History of Bridges', false) === 'A Short History of Bridges', 'shortTitle: an article is not counted');
ok(C.shortTitle('Ten Thousand Years Floods Droughts Ash', false) === 'Ten Thousand Years Floods Droughts Ash', 'shortTitle: no preposition, kept whole');
ok(C.toPlain('<i>Salt &amp; Pepper</i> “x” &lt;b&gt;') === 'Salt & Pepper "x" <b>', 'toPlain');

// ---- session 3 ----
// Titles typed in sentence case: APA prints them as typed, MLA and Chicago title-case them.
const S3 = [
  ['mla', 'book', { author: 'Rivera, Maya', title: 'The long road to North Bay', publisher: 'Harbor Press', year: '2019' }, 'Rivera, Maya. <i>The Long Road to North Bay</i>. Harbor Press, 2019.'],
  ['apa', 'book', { author: 'Rivera, Maya', title: 'The long road to North Bay', publisher: 'Harbor Press', year: '2019' }, 'Rivera, M. (2019). <i>The long road to North Bay</i>. Harbor Press.'],
  ['chicago', 'book', { author: 'Rivera, Maya', title: 'The long road to North Bay', publisher: 'Harbor Press', year: '2019' }, 'Rivera, Maya. <i>The Long Road to North Bay</i>. Harbor Press, 2019.'],
  // MLA: a DOI keeps https://doi.org/, a plain URL loses https://, after a comma
  ['mla', 'journal', { author: 'Chen, Wei', title: 'Tides', container: 'Example Journal', volume: '1', year: '2019', pages: '4', url: 'http://doi.org/10.0000/x' }, 'Chen, Wei. “Tides.” <i>Example Journal</i>, vol. 1, 2019, p. 4, https://doi.org/10.0000/x.'],
  ['mla', 'magazine', { author: 'Lee, Sam', title: 'Bats', container: 'Example Nature', pubMonth: '9', pubYear: '2021', pages: '8-9', url: 'HTTPS://www.example.org/bats' }, 'Lee, Sam. “Bats.” <i>Example Nature</i>, Sept. 2021, pp. 8-9, www.example.org/bats.'],
  ['mla', 'interview', { author: 'Rivera, Maya', interviewer: 'Lee, Sam', pubYear: '2024' }, 'Rivera, Maya. Interview by Sam Lee. 2024.'],
  // AI-306: an abbreviated month already ends in its period, so the entry does not end "Sept.."
  ['mla', 'interview', { author: 'Rivera, Maya', interviewer: '', pubMonth: 'Sept', pubDay: '3' }, 'Rivera, Maya. Personal interview. 3 Sept.'],
  ['mla', 'interview', { author: 'Rivera, Maya', interviewer: '', pubMonth: 'May', pubDay: '3' }, 'Rivera, Maya. Personal interview. 3 May.'],
  // AI-306: CMOS 17 14.144, a missing date is n.d. also when no publisher or place comes before it
  ['chicago', 'govdoc', { author: 'Lopez, Ana', title: 'Water Rights Ruling' }, 'Lopez, Ana. <i>Water Rights Ruling</i>. N.d.'],
  ['chicago', 'govdoc', { author: '', title: '' }, ''],
  ['mla', 'video', { author: '', title: 'Clouds', container: 'Example Video', pubYear: '2019', url: 'https://www.example.org/v' }, '“Clouds.” <i>Example Video</i>, 2019, www.example.org/v.'],
  ['mla', 'book', { author: 'Rivera, Maya', title: 'Rivers', publisher: 'Example Co.' }, 'Rivera, Maya. <i>Rivers</i>. Example Co.'],
  // Chicago: the site's name in roman, "The" off a newspaper's name, n.d., the access date, City: n.p.
  ['chicago', 'website', { author: '', title: 'Winter', container: 'Example Parks', url: 'https://www.example.org/w', accessMonth: '1', accessDay: '5', accessYear: '2025' }, '“Winter.” Example Parks. Accessed January 5, 2025. https://www.example.org/w.'],
  ['chicago', 'newspaper', { author: 'Lee, Sam', title: 'Rain', container: 'The Example Daily', pubMonth: 'June', pubDay: '30', pubYear: '2020' }, 'Lee, Sam. “Rain.” <i>Example Daily</i>, June 30, 2020.'],
  ['chicago', 'book', { author: 'Lee, Sam', title: 'Rivers', city: 'Boston' }, 'Lee, Sam. <i>Rivers</i>. Boston: n.p., n.d.'],
  ['chicago', 'wikipedia', { title: 'Tide pool', url: 'https://en.wikipedia.org/wiki/Tide_pool', accessMonth: 'March', accessDay: '1', accessYear: '2024' }, '“Tide Pool.” Wikipedia. Accessed March 1, 2024. https://en.wikipedia.org/wiki/Tide_pool.'],
  ['chicago', 'video', { author: '', title: 'Clouds', container: 'Example Video', pubYear: '2019' }, '“Clouds.” Example Video video. 2019.'],
  ['apa', 'journal', { author: 'Chen, Wei', title: 'Tides', container: '', volume: '12', issue: '3', year: '2019', pages: '4' }, 'Chen, W. (2019). Tides. <i>12</i>(3), 4.'],
];
for (const [s, type, f, want] of S3) {
  const got = C.format(s, type, f);
  ok(got === want, `session 3 ${s} ${type}:\n     got ${JSON.stringify(got)}\n    want ${JSON.stringify(want)}`);
}
ok(C.intext('mla', 'wikipedia', { title: 'Tide pool' }).html === '(“Tide Pool”)', 'MLA in-text title in title case, as the entry has it');
ok(C.intext('chicago', 'website', { title: 'how bridges work', container: 'example library' }).html === '1. “How Bridges Work,” Example Library.', 'Chicago note title and site in title case');
ok(C.intext('apa', 'book', { author: 'Rivera, Maya', year: '2019', intextPage: 'Page' }).html === '(Rivera, 2019, p. Page)', 'the word Page alone is kept as the page (the chart)');
ok(C.intext('apa', 'book', { author: 'Rivera, Maya', year: '2019', intextPage: 'page 45' }).html === '(Rivera, 2019, p. 45)', '"page 45" is the page 45');
ok(/sentence case/.test(C.TITLE_HINT) && /MLA and Chicago/.test(C.TITLE_HINT), 'the title hint says to type sentence case');

// Every type, filled one field at a time and with one field left blank: no stray punctuation.
const STRAY = [/,\s*,/, /,\s*\./, /\(\s*\)/, /\s,/, /\s\./, /\.\./, /Unknown/, /Last modified \./, /^[,.:;]/, /:\s*[,.]/, /\(\s*,/, /,\s*\)/];
const VAL = { author: 'Rivera, Maya', url: 'https://www.example.org/x', pages: '8', volume: '12', issue: '3', season: '2', episode: '5', edition: '2nd', editors: 'Lopez, Ana', interviewer: 'Lee, Sam', city: 'Boston', year: '2020', publisher: 'Example Co.' };
const fill = (o, g) => { if (g.kind === 'date') { o[g.k + 'Month'] = 'March'; o[g.k + 'Day'] = '4'; o[g.k + 'Year'] = '2021'; } else o[g.k] = VAL[g.k] || 'Sample text'; return o; };
let swept = 0;
for (const type of C.TYPE_ORDER) {
  const flds = C.TYPES[type].fields.filter(g => g.k !== 'intextPage');
  const sources = [{}];
  for (const g of flds) { sources.push(fill({}, g)); sources.push(flds.filter(h => h !== g).reduce(fill, {})); }
  for (const s of STYLES) for (const f of sources) {
    if (type === 'interview' && s === 'apa') continue;   // a sentence, not an entry
    const out = C.toPlain(C.format(s, type, f));
    const hit = STRAY.find(re => re.test(out));
    ok(!hit, `${s} ${type} ${JSON.stringify(f).slice(0, 70)}: stray ${hit} in ${out}`);
    swept++;
  }
}
ok(swept > 300, `the sweep formatted ${swept} sources`);

// ---- CgPrintables: the chart and the checklist ----
for (const s of STYLES) {
  const ch = PR.chart(s);
  ok(ch.rows.length === C.TYPE_ORDER.length && ch.rows.every((r, i) => r.type === C.TYPE_ORDER[i]), `${s} chart: one row per type, in the menu's order`);
  for (const r of ch.rows) {
    const f = PR.CHART_FIELDS[r.type];
    ok(r.entry === C.format(s, r.type, f), `${s} chart ${r.type}: the entry is CgFormat.format() of the placeholders`);
    const it = C.intext(s, r.type, f);
    ok(r.intext === (it.seeBib ? 'See the bibliography entry.' : it.html) && r.narrative === (it.narrative || ''), `${s} chart ${r.type}: the in-text column is CgFormat.intext()`);
    ok(!it.empty, `${s} chart ${r.type}: the placeholders make a citation`);
    ok(r.label === C.TYPES[r.type].label, `${s} chart ${r.type}: labelled as in the menu`);
    for (const k of Object.keys(f)) ok(C.TYPES[r.type].fields.some(g => g.k === k || (g.kind === 'date' && k.indexOf(g.k) === 0)), `${r.type}: placeholder field ${k} is one of the type's fields`);
  }
  ok(ch.heading === C.headingFor(s) && ch.tips.length === 3 && ch.title.length > 10, `${s} chart: heading, title and three tips`);
}
ok(/Last, First/.test(PR.chart('mla').rows[0].entry) && /Year/.test(PR.chart('apa').rows[0].entry), 'the chart shows placeholders');
ok(PR.chart('apa').rows[0].entry.indexOf('<i>Book title</i>') > -1 && PR.chart('mla').rows[0].entry.indexOf('<i>Book Title</i>') > -1, 'the chart shows each style\'s capitals');
ok(PR.chart('nonsense').style === 'mla', 'an unknown style charts MLA');
const K = PR.CHECKLIST;
ok(K.sections.map(x => x.heading).join('|') === 'Who made it?|When was it made?|Why was it made?|How do they know?|Who is it for?', 'checklist: the five headings');
ok(K.sections.every(x => x.items.length >= 2 && x.items.length <= 3 && x.items.every(q => /\?$/.test(q))), 'checklist: two or three questions each');
ok(K.answers.join() === 'Yes,Unsure,No' && K.verdict.choices.length === 3, 'checklist: yes / unsure / no and a verdict');
ok(!/CRAAP|SIFT|RADAR|CARS|5W/i.test(JSON.stringify(K)), 'checklist: no named published test');
// nodes(): only text and <i>; anything else that looks like a tag is text
{
  const made = [];
  const fake = { createDocumentFragment: () => { const f = { kids: [], appendChild(n) { this.kids.push(n); return n; } }; return f; },
    createElement: t => { made.push(t); return { tag: t, kids: [], appendChild(n) { this.kids.push(n); return n; } }; },
    createTextNode: t => ({ text: t }) };
  const fr = PR.nodes(fake, 'A <i>B &amp; C</i> &lt;img src=x&gt; <b>D</b>&mdash;');
  ok(made.join() === 'i', `nodes() makes only <i> (made ${made.join()})`);
  const flat = fr.kids.map(k => k.text != null ? k.text : '[' + k.kids.map(x => x.text).join('') + ']').join('');
  ok(flat === 'A [B & C] <img src=x> <b>D</b>\u2014', `nodes() text: ${flat}`);
}

// ---- mutants: each must break at least one check above ----
if (!process.env.CG_MUTANT) {
  const MUTANTS = [
    ['r() leaves fields raw', s => s.replace("function r(x) { return x ? esc(x) : ''; }", "function r(x) { return x ? String(x) : ''; }")],
    ['MLA page with p.', s => s.replace("(page ? ' ' + esc(page) : '')", "(page ? ' p. ' + esc(page) : '')")],
    ['APA always p.', s => s.replace("var pageBit = page ? ', ' + (isRange(page) ? 'pp. ' : 'p. ')", "var pageBit = page ? ', ' + ('p. ')")],
    ['APA no n.d.', s => s.replace("return y ? esc(y) : 'n.d.';", "return y ? esc(y) : '';")],
    ['MLA keeps the article', s => s.replace('return (dropArticle ? \'\' : article) + bare;', 'return article + bare;')],
    ['Chicago notes for every type', s => s.replace("if (!NOTE_TYPES[type]) {", "if (false) {")],
    ['Chicago name order Last First', s => s.replace("esc(a.first ? a.first + ' ' + a.last : a.last)", "esc(a.first ? a.last + ' ' + a.first : a.last)")],
    ['page for every type', s => s.replace("if (!hasPageField(type)) return '';", '')],
    ['APA quoted comma outside', s => s.replace("'“' + esc(t) + (comma ? ',' : '') + '”'", "'“' + esc(t) + '”' + (comma ? ',' : '')")],
    ['APA site name for an author', s => s.replace("if (type !== 'wikipedia' && a) lead = esc(a.org ? a.name : a.last);", "if (type !== 'wikipedia' && a) lead = esc(a.org ? a.name : a.last); else if (f.container) lead = esc(f.container);")],
    ['Chicago keeps The', s => s.replace("return String(t || '').replace(/^the\\s+/i, '');", "return String(t || '');")],
    ['Chicago month-year comma', s => s.replace("(day ? ', ' : ' ')", "', '")],
    ['doubled period after an initial', s => s.replace("function endDot(html) { return /[.?!]$/.test(html) ? html : html + '.'; }", "function endDot(html) { return html + '.'; }")],
    ['period outside the quotation mark', s => s.replace("function qdot(t) { return t ? '“' + esc(t) + (endsTerminal(t) ? '' : '.') + '”' : ''; }", "function qdot(t) { return t ? '“' + esc(t) + '”.' : ''; }")],
    ['APA entry no n.d.', s => s.replace("return y ? '(' + esc(y) + ').' : '(n.d.).';", "return y ? '(' + esc(y) + ').' : '';")],
    ['APA date before the title', s => s.replace("} else if (titlePart) { add(titlePart); add(date); }", "} else { add(date); add(titlePart); }")],
    ['APA book title roman', s => s.replace("lead(yearOnlyAPA(f.year), idot(f.title)); add(f.publisher ? endDot(esc(f.publisher)) : '');\n        break;\n      case 'bookChapter'", "lead(yearOnlyAPA(f.year), pdot(f.title)); add(f.publisher ? endDot(esc(f.publisher)) : '');\n        break;\n      case 'bookChapter'")],
    ['no title case', s => s.replace("    return parts.join('');\n  }", "    return t;\n  }")],
    ['title case lowers names', s => s.replace("if (/[A-Z]/.test(core.slice(1))) return piece;", "")],
    ['Jun. not June', s => s.replace(".toLowerCase().replace(/\\.$/, '');\n    if (!s) return null;", ".toLowerCase();\n    if (!s) return null;")],
    ['MLA keeps https://', s => s.replace("replace(/^https?:\\/\\//i, '')", "replace(/^$/, '')")],
    ['Chicago note with no title', s => s.replace("if (need.length) return", "if (false) return")],
    ['check-manual ignored', s => s.replace("if (CHECK_MANUAL[style + ' ' + type]) return checkManual(style);", '')],
    ['annotated heading', s => s.replace("if (annotated) return 'Annotated Bibliography';", '')],
    // session 3
    ['MLA Sep.', s => s.replace("abbr:'Sept.'", "abbr:'Sep.'")],
    ['MLA pp. for one page', s => s.replace("add(cont(italic(tc(f.container)), [mlaDate(f), pagesLabel(f.pages), url]));", "add(cont(italic(tc(f.container)), [mlaDate(f), f.pages ? 'pp. ' + esc(f.pages) : '', url]));")],
    ['MLA period before a URL', s => s.replace("if (container) return endDot(container + (rest ? ', ' + rest : ''));", "if (container) return endDot(container + (rest ? ', ' + rest : '')).replace(/, ([^,]*example\\.org[^,]*)$/, '. $1');")],
    ['MLA drops the DOI https', s => s.replace("if (/^https?:\\/\\/(dx\\.)?doi\\.org\\//i.test(u)) return esc(u.replace(/^http:/i, 'https:'));", '')],
    ['MLA uploaded by Unknown', s => s.replace("f.author ? 'uploaded by ' + esc(f.author) : ''", "'uploaded by ' + esc(f.author || 'Unknown')")],
    ['interviewer last name first', s => s.replace("add((f.interviewer ? 'Interview by ' + nameFirstLast(f.interviewer)", "add((f.interviewer ? 'Interview by ' + esc(f.interviewer)")],
    ['no title case for old types', s => s.replace("function tc(t) { return t ? titleCase(t) : ''; }", "function tc(t) { return t || ''; }")],
    ['Chicago site name italic', s => s.replace("add(f.container ? pdot(tc(f.container)) : '');", "add(f.container ? idot(tc(f.container)) : '');")],
    ['Chicago bibliography keeps The', s => s.replace("var paper = type === 'newspaper' ? stripArticleThe(f.container) : f.container;\n        var md", "var paper = f.container;\n        var md")],
    ['Chicago no n.d.', s => s.replace("var line = joinComma([who, r(f.year) || (who ? 'n.d.' : ((f.title || f.author) ? 'N.d.' : ''))]);", "var line = joinComma([who, r(f.year)]);")],
    ['Chicago no standalone N.d.', s => s.replace("((f.title || f.author) ? 'N.d.' : '')", "''")],
    ['MLA interview double period', s => s.replace("add(mlaDate(f) ? endDot(mlaDate(f)) : '');", "add(mlaDate(f) ? mlaDate(f) + '.' : '');")],
    ['Chicago Last modified blank', s => s.replace("if (f.updatedYear) add('Last modified ' + chicagoUpdatedDate(f) + '.');", "add('Last modified ' + chicagoUpdatedDate(f) + '.');")],
    ['APA In . with no book', s => s.replace("if (f.container) add('In ' + (f.editors ? nameAPAEditor(f.editors) + ' (Ed.), ' : '') + italic(f.container) + (f.pages ? ' (pp. '", "add('In ' + (f.editors ? nameAPAEditor(f.editors) + ' (Ed.), ' : '') + italic(f.container) + (f.pages ? ' (pp. '")],
    ['Page placeholder stripped', s => s.replace("replace(/^(pp?\\.\\s*|pages?\\s+)/i, '')", "replace(/^(pp?\\.|pages?)\\s*/i, '')")],
  ];
  const { execFileSync } = await import('node:child_process');
  for (const [name, m] of MUTANTS) {
    const src = m(SRC);
    if (src === SRC) { fails.push(`mutant "${name}" changed nothing`); continue; }
    // In the system's temp folder, never the repo: a killed run leaves nothing behind there.
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cg-mutant-'));
    const tmp = path.join(dir, 'cg-format.js');
    fs.writeFileSync(tmp, src);
    let died = false;
    try { execFileSync(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, CG_MUTANT: tmp }, stdio: 'pipe' }); } catch { died = true; }
    fs.rmSync(dir, { recursive: true, force: true });
    ok(died, `mutant "${name}" is caught`);
  }
}

// ---- report ----
if (fails.length) {
  console.log(`FAIL citation-format: ${fails.length} failed, ${passed} passed`);
  fails.forEach(f => console.log('  FAIL ' + f));
  process.exit(1);
}
console.log(`PASS citation-format: ${passed} checks`);
