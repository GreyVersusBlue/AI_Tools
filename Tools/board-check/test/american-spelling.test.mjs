// american-spelling.test.mjs: AI-502. The site is written in American English. This is a pure
// test (no browser, no port) over the BUILT strings of the tool pages named in PAGES: the visible
// text of the page's HTML (text, title, aria-label, alt, placeholder, meta description) and
// every string literal in the page's own inline and local scripts (a sentence, an option, an
// announcement, a sheet line). It goes red on a British spelling in any of them.
//
//   node Tools/board-check/test/american-spelling.test.mjs
//   node Tools/board-check/test/american-spelling.test.mjs --count      (the visible British
//        spellings in EVERY tool page, per tool: number, word, how many; it changes nothing)
//
// To guard another tool, add its page file to PAGES. What the scan does NOT look at, on purpose:
// code names, element ids, class names, data-* attributes, CSS, hrefs and file names, comments,
// and a script's own keys: an old link and an old stored value must open as before. A string that
// is a stored value or a link parameter which has to keep a British spelling is listed in KEEP with
// the file and the exact string, so it is a recorded exception, not a silent one.
// No regex lookbehind anywhere.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const TOOLS = path.join(SITE, 'Tools');

// Pages that must be clean. Add the page's file name (in Tools/) to guard it.
export const PAGES = [
  // 102-moon-phases.html: one "centre" (its sheet's shadow line) is not repaired here (AI-502 touched 128 and 140 only); add 102 to this list when it is.
  '114-wave-explorer.html',
  '128-solar-system-scale.html',
  '140-forces-and-motion.html',
];

// A string that has to keep a British spelling because an old link or an old stored value uses it:
// { file: 'name.html or path of a script', text: the exact string }. Keep this list short.
export const KEEP = [
  { file: 'Tools/wave-explorer/we-model.js', text: 'travelling' },
  { file: 'Tools/114-wave-explorer.html', text: 'travelling' },   // the scene's link value and stored id; its label reads "Traveling"
];

const WORDS = [
  'metres?', 'kilometres?', 'centimetres?', 'millimetres?', 'centres?', 'centred', 'centring',
  'colours?', 'coloured', 'colouring', 'colourful', 'litres?', 'greys?', 'greyed', 'greyish', 'greying',
  'travell(?:ed|ing|ers?)', 'labell(?:ed|ing)', 'cancell(?:ed|ing|ation|ations)',
  'neighbours?', 'neighbourhoods?', 'neighbouring', 'behaviours?', 'behavioural',
  'favour(?:s|ed|ing|ite|ites)?', 'honour(?:s|ed|ing)?', 'humour', 'rumours?', 'harbours?', 'flavours?',
  'odours?', 'vapours?', 'armour', 'labour', 'saviour', 'endeavour(?:s|ed)?', 'tumours?',
  'organis(?:e|es|ed|ing|ation|ations)', 'recognis(?:e|es|ed|ing)', 'realis(?:e|es|ed|ing|ation)', 'summaris(?:e|es|ed|ing)',
  'emphasis(?:e|es|ed|ing)', 'apologis(?:e|es|ed|ing)', 'criticis(?:e|es|ed|ing|m)', 'minimis(?:e|es|ed|ing)',
  'maximis(?:e|es|ed|ing)', 'prioritis(?:e|es|ed|ing)', 'categoris(?:e|es|ed|ing)', 'normalis(?:e|es|ed|ing)',
  'visualis(?:e|es|ed|ing|ation)', 'customis(?:e|es|ed|ing)', 'memoris(?:e|es|ed|ing)', 'analys(?:e|es|ed|ing)',
  'utilis(?:e|es|ed|ing)', 'finalis(?:e|es|ed|ing)', 'specialis(?:e|es|ed|ing)', 'generalis(?:e|es|ed|ing)',
  'stabilis(?:e|es|ed|ing)', 'capitalis(?:e|es|ed|ing)', 'authoris(?:e|es|ed|ing)', 'characteris(?:e|es|ed|ing)',
  'symbolis(?:e|es|ed|ing)', 'idealis(?:e|es|ed|ing)', 'energis(?:e|es|ed|ing)', 'sympathis(?:e|es|ed|ing)',
  'modell(?:ed|ing|er|ers)', 'signall(?:ed|ing|er)', 'fuell(?:ed|ing)', 'levell(?:ed|ing|er)', 'channell(?:ed|ing)',
  'totall(?:ed|ing)', 'counsell(?:or|ors|ed|ing)', 'marvell(?:ous|ously)', 'equall(?:ed|ing)', 'quarrell(?:ed|ing)',
  'jewell(?:er|ers|ery)', 'tunnell(?:ed|ing)', 'shovell(?:ed|ing)', 'panell(?:ed|ing|ist|ists)', 'dialled', 'dialling',
  'rivall(?:ed|ing)', 'pedall(?:ed|ing)', 'enamell(?:ed|ing)', 'libell(?:ed|ing)', 'woollen',
  'defences?', 'offences?', 'licen[cs]es?d?', 'pretences?', 'practis(?:e|es|ed|ing)', 'tyres?', 'whilst', 'programmes?',
  'aluminium', 'judgement', 'ageing', 'cosy', 'moulds?', 'moulded', 'ploughs?', 'sulphur', 'sulphate', 'storeys?',
  'kerbs?', 'cheques?', 'draughts?', 'enrol', 'enrolment', 'fulfil', 'fulfilment', 'skilful', 'instalments?',
  'learnt', 'spelt', 'dreamt', 'burnt', 'spilt', 'smelt', 'mum', 'maths', 'catalogue', 'grammes?', 'pyjamas', 'sceptic(?:s|al)?',
  'manoeuvr(?:e|es|ed|ing)', 'fibres?', 'sombre', 'calibre', 'lustre', 'spectre', 'meagre',
];
// "licence" and "license" are both caught above only as a pair; "license" is American as a verb and
// a noun, so it is taken out again here: only "licence" is British.
const WORD_RE = new RegExp('(^|[^A-Za-z])(' + WORDS.filter((w) => !/^licen\[cs\]/.test(w)).concat(['licences?']).join('|') + ')(?![A-Za-z])', 'gi');
// The site's own name is a brand, not a spelling: never counted.
const BRAND_RE = /grey\s*versus\s*blue|greyversusblue|grey\s*vs\.?\s*blue/gi;

function decodeEntities(s) {
  return s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n)).replace(/&[a-z]+;/gi, ' ');
}

// The visible strings of an HTML text: text nodes and the attributes a reader sees or hears.
export function htmlStrings(html) {
  const out = [];
  let h = html.replace(/<!--[\s\S]*?-->/g, '');
  const title = h.match(/<title>([\s\S]*?)<\/title>/i);
  if (title) out.push(decodeEntities(title[1]));
  h = h.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/<style\b[\s\S]*?<\/style>/gi, '').replace(/<title>[\s\S]*?<\/title>/gi, '');
  const attrRe = /\b(aria-label|aria-description|aria-roledescription|alt|placeholder|title|label|summary)\s*=\s*("([^"]*)"|'([^']*)')/gi;
  let m;
  while ((m = attrRe.exec(h))) out.push(decodeEntities(m[3] !== undefined ? m[3] : m[4]));
  const meta = h.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
  if (meta) out.push(decodeEntities(meta[1]));
  const text = h.replace(/<[^>]*>/g, '\n');
  text.split('\n').forEach((t) => { const d = decodeEntities(t).trim(); if (d) out.push(d); });
  return out;
}

// Every string literal of a script (no comments, no regex bodies, no keys). A small tokenizer:
// quotes, template text (the ${...} parts are scanned for strings too), // and /* */ comments, and
// regex literals after a token that cannot end an expression.
export function jsStrings(src) {
  const out = [];
  let i = 0; const n = src.length; let prev = '';           // prev: last significant character
  function readString(q) {
    let s = ''; i++;
    while (i < n && src[i] !== q) {
      if (src[i] === '\\') { s += src[i + 1] === 'n' ? ' ' : src[i + 1]; i += 2; continue; }
      if (src[i] === '\n' && q !== '`') break;                 // unterminated: give up on this one
      s += src[i++];
    }
    i++;
    return s;
  }
  function readTemplate() {
    let s = ''; i++;
    while (i < n && src[i] !== '`') {
      if (src[i] === '\\') { s += src[i + 1]; i += 2; continue; }
      if (src[i] === '$' && src[i + 1] === '{') {
        out.push(s); s = ''; i += 2; let depth = 1;
        const start = i;
        while (i < n && depth) {
          const c = src[i];
          if (c === '{') depth++; else if (c === '}') depth--;
          else if (c === '\'' || c === '"') { readString(c); continue; }
          else if (c === '`') { readTemplate(); continue; }
          i++;
        }
        const inner = src.slice(start, i - 1);
        jsStrings(inner).forEach((x) => out.push(x));
        continue;
      }
      s += src[i++];
    }
    i++;
    out.push(s);
  }
  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
    if (c === '\'' || c === '"') { out.push(readString(c)); prev = 'a'; continue; }
    if (c === '`') { readTemplate(); prev = 'a'; continue; }
    if (c === '/' && !/[\w)\]]/.test(prev)) {                 // a regex literal: skip its body
      i++; let cls = false;
      while (i < n && (src[i] !== '/' || cls) && src[i] !== '\n') { if (src[i] === '\\') i++; else if (src[i] === '[') cls = true; else if (src[i] === ']') cls = false; i++; }
      i++; while (i < n && /[a-z]/.test(src[i])) i++; prev = 'a'; continue;
    }
    if (!/\s/.test(c)) prev = c;
    i++;
  }
  return out;
}

// The inline and local scripts a page loads (a relative src that exists in this repo, no URL).
function scriptsOf(file, html) {
  const found = [];
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    const src = (m[1].match(/\bsrc\s*=\s*"([^"]+)"/) || [])[1];
    if (src) {
      if (/^[a-z]+:|^\/\//i.test(src)) continue;
      const p = path.resolve(path.dirname(file), src.split('?')[0]);
      if (fs.existsSync(p)) found.push({ file: p, text: fs.readFileSync(p, 'utf8') });
    } else if (!/type\s*=\s*"(application\/(ld\+)?json|text\/template)"/i.test(m[1])) {
      found.push({ file, text: m[2], inline: true });
    }
  }
  return found;
}

// Hits for one page: [{ where, word, text }]. `shared` false leaves out the scripts under _shared/.
export function scanPage(name, { shared = false } = {}) {
  const file = path.join(TOOLS, name);
  const html = fs.readFileSync(file, 'utf8');
  const hits = [];
  const rel = (p) => path.relative(SITE, p).split(path.sep).join('/');
  const check = (where, text) => {
    if (KEEP.some((k) => k.file === where && k.text === text)) return;
    const t = text.replace(BRAND_RE, ' ');
    WORD_RE.lastIndex = 0; let m;
    while ((m = WORD_RE.exec(t))) hits.push({ where, word: m[2].toLowerCase(), text: text.length > 90 ? text.slice(0, 90) + '...' : text });
  };
  htmlStrings(html).forEach((s) => check(rel(file), s));
  scriptsOf(file, html).forEach((sc) => {
    const r = rel(sc.file);
    if (!shared && r.startsWith('_shared/')) return;
    jsStrings(sc.text).forEach((s) => check(r, s));
  });
  return hits;
}

const toolNumber = (name) => (name.match(/^(\d+)-/) || [null, name])[1];

if (process.argv.includes('--count')) {
  const all = fs.readdirSync(TOOLS).filter((f) => /^\d+-.*\.html$/.test(f)).sort();
  const rows = [];
  let total = 0;
  for (const f of all) {
    if (PAGES.includes(f)) continue;
    const byWord = {};
    scanPage(f).forEach((h) => { byWord[h.word] = (byWord[h.word] || 0) + 1; });
    const entries = Object.entries(byWord).sort((a, b) => b[1] - a[1]);
    if (entries.length) { const sum = entries.reduce((a, e) => a + e[1], 0); total += sum; rows.push(`${toolNumber(f)}: ` + entries.map((e) => `${e[0]} ${e[1]}`).join(', ')); }
  }
  const shared = {};
  for (const f of fs.readdirSync(path.join(SITE, '_shared')).filter((x) => x.endsWith('.js'))) {
    const hits = jsStrings(fs.readFileSync(path.join(SITE, '_shared', f), 'utf8')).flatMap((s) => { WORD_RE.lastIndex = 0; const r = []; let m; const t = s.replace(BRAND_RE, ' '); while ((m = WORD_RE.exec(t))) r.push(m[2].toLowerCase()); return r; });
    hits.forEach((w) => { shared[f + ' ' + w] = (shared[f + ' ' + w] || 0) + 1; });
  }
  console.log(rows.join('\n'));
  console.log('shared scripts: ' + (Object.entries(shared).map((e) => e.join(' ') + ' x' + '').join('; ') || 'none'));
  console.log(`${rows.length} tool pages, ${total} visible British spellings (the guarded pages excluded)`);
  process.exit(0);
}

// ── the test ─────────────────────────────────────────────────────────
let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) passed++; else { failed++; console.log('  FAIL ' + label); } };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('American spelling in what a teacher or class sees');

// the scanner itself, on strings it must and must not catch
{
  const hit = (s) => { WORD_RE.lastIndex = 0; return WORD_RE.test(s); };
  ['5 metres', 'Distance in kilometres', 'the centre of mass', 'a colour', 'Traveling and travelling', 'labelled', 'neighbour', 'behaviour', 'cancelled', 'Grey', 'a litre', 'organise', 'modelling', 'Whilst']
    .forEach((s) => ok(hit(s), `the scanner catches "${s}"`));
  ['5 meters', 'Distance in kilometers', 'the center of mass', 'a color', 'traveling', 'labeled', 'neighbor', 'behavior', 'canceled', 'Gray', 'a liter', 'organize',
    'metering', 'geometry', 'gray', 'a license', 'symmetrical', 'center', 'harbor', 'Harbor', 'the Grey versus Blue toolkit'.replace(BRAND_RE, ' '), 'parameters', 'diameter', 'barometer', 'thermometer']
    .forEach((s) => ok(!hit(s), `the scanner leaves "${s}"`));
  eq(jsStrings("var a = 'one'; // 'no'\n/* 'no' */ var b = \"two\" + `t${'three'}x`; var r = /'no'/g; x = 6 / 2; var c = 'four';"), ['one', 'two', 't', 'three', 'x', 'four'], 'the tokenizer reads strings, template parts, and skips comments, regex bodies and division');
  eq(htmlStrings('<title>A &amp; B</title><p class="metres" id="colour">Hello <b>there</b></p><button aria-label="Go" data-colour="x">Stop</button><script>var s = "metres";</script><style>.colour{}</style>'),
    ['A & B', 'Go', 'Hello', 'there', 'Stop'], 'the HTML scan reads text and the words a reader sees, never class, id, data-* or code');
}

for (const name of PAGES) {
  ok(fs.existsSync(path.join(TOOLS, name)), `${name} exists`);
  const hits = scanPage(name);
  eq(hits.map((h) => `${h.where}: "${h.word}" in ${JSON.stringify(h.text)}`), [], `${name}: no British spelling in the built strings`);
}
// each KEEP entry is still needed (a stale exception hides nothing but should not linger)
KEEP.forEach((k) => {
  const text = fs.readFileSync(path.join(SITE, k.file), 'utf8');
  ok(text.includes(k.text), `KEEP: ${k.file} still holds "${k.text}"`);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
