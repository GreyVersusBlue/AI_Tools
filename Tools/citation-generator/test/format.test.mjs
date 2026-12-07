// format.test.mjs: CgFormat (Tools/citation-generator/cg-format.js), 082's formatting.
// The golden: every fixture in _fixtures.mjs, in MLA, APA and Chicago, must come out exactly as
// the page's own formatters wrote it before they moved into cg-format.js (golden-old.json,
// recorded by _record-golden.mjs from the page at a fixed commit), and so must the sort keys and
// the headings. One output differs, and it is listed below (ESCAPED): a publisher, year or date
// holding & < > used to reach the page's innerHTML unescaped; the module escapes it, so the HTML
// differs by that entity and the text a reader sees does not.
// Then the in-text citations (E14 session 1): named MLA 9 / APA 7 / Chicago 17 cases, the types
// that point to the bibliography, a field holding markup in every style and type, and each rule
// against a deliberately broken copy of the module, which must fail it.
//   node Tools/citation-generator/test/format.test.mjs   (npm run test:citation-format)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { FIXTURES, STYLES } from './_fixtures.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = fs.readFileSync(process.env.CG_MUTANT || path.join(here, '..', 'cg-format.js'), 'utf8');
const GOLDEN = JSON.parse(fs.readFileSync(path.join(here, 'golden-old.json'), 'utf8'));

function load(src = SRC) {
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.CgFormat;
}

const fails = [];
let passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else fails.push(msg); };

const C = load();

// The golden outputs the module changes on purpose, each with the change: only escaping.
const ESCAPED = {
  'book-escape mla': s => s.replace('Smith & Sons', 'Smith &amp; Sons'),
};

// ---- the golden ----
ok(Object.keys(GOLDEN.fixtures).length === FIXTURES.length, `golden has ${Object.keys(GOLDEN.fixtures).length} fixtures, _fixtures.mjs ${FIXTURES.length}`);
const types = new Set(FIXTURES.map(f => f.type));
ok(C.TYPE_ORDER.every(t => types.has(t)), 'every type has a fixture: missing ' + C.TYPE_ORDER.filter(t => !types.has(t)).join(', '));
for (const fx of FIXTURES) {
  const g = GOLDEN.fixtures[fx.name];
  if (!g) { fails.push(`${fx.name}: not in golden-old.json`); continue; }
  for (const s of STYLES) {
    const got = C.format(s, fx.type, fx.fields);
    const want = ESCAPED[fx.name + ' ' + s] ? ESCAPED[fx.name + ' ' + s](g[s]) : g[s];
    ok(got === want, `${fx.name} ${s}:\n     got ${JSON.stringify(got)}\n    want ${JSON.stringify(want)}`);
    ok(C.toPlain(got) === C.toPlain(g[s]), `${fx.name} ${s}: the text a reader sees is the golden's`);
    ok(C.format(s, fx.type, { ...fx.fields, intextPage: '99' }) === got, `${fx.name} ${s}: the reference entry ignores intextPage`);
  }
  ok(C.sortKeyFor(fx.fields) === g.sortKey, `${fx.name} sort key: ${C.sortKeyFor(fx.fields)} vs ${g.sortKey}`);
}
for (const s of STYLES) ok(C.headingFor(s) === GOLDEN.headings[s], `heading ${s}`);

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
  ['apa', 'wikipedia', { title: 'Tide pool' }, '(“Tide pool,” n.d.)', '“Tide pool” (n.d.)'],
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
  ['chicago', 'website', WEB_NODATE, '1. Sam Lee, “Visiting in Winter,” Example Parks, accessed January 5, 2025, https://www.example.org/winter.', null],
];
for (const [s, type, f, html, narr] of CASES) {
  const r = C.intext(s, type, f);
  ok(r.html === html, `intext ${s} ${type} ${JSON.stringify(f).slice(0, 60)}:\n     got ${r.html}\n    want ${html}`);
  ok(r.narrative === narr, `intext ${s} ${type} narrative: got ${r.narrative}, want ${narr}`);
  ok(!r.empty && !r.seeBib, `intext ${s} ${type}: a citation, not a placeholder`);
}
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
  ];
  const { execFileSync } = await import('node:child_process');
  for (const [name, m] of MUTANTS) {
    const src = m(SRC);
    if (src === SRC) { fails.push(`mutant "${name}" changed nothing`); continue; }
    const tmp = path.join(here, '.mutant-cg-format.js');
    fs.writeFileSync(tmp, src);
    let died = false;
    try { execFileSync(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, CG_MUTANT: tmp }, stdio: 'pipe' }); } catch { died = true; }
    fs.unlinkSync(tmp);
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
