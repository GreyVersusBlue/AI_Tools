// sc-data.test.mjs — sc-data.js of 131 Sentence Combining & Types (E18), pure Node.
//
//   node Tools/sentence-combining/test/sc-data.test.mjs   (npm run test:sentence-combining-data)
//
// Pins: the four targets in teaching order with the spec's definitions held in words; COMBINE is
// 40 rows, 10 per target, grades 3/3/4 (6/7/8), each { id, target, grade, parts (2 or 3 complete
// sentences), models (1 to 3), hint, why }; TYPES is 48 rows, 12 per type, 4 per grade, each
// { id, sentence, type, grade, marked, why }; ids unique, 'c'/'t' + a number, in order; clauses()
// reads every `marked` and taking the brackets out spells `sentence` exactly; the clause count by
// the simple rule matches the type (simple 1 ind 0 dep; compound 2+ ind 0 dep; complex 1 ind 1+ dep;
// compound-complex 2+ ind 1+ dep); every dependent clause starts with a marker word and NO marker
// word appears anywhere in a simple or compound row (so "dependent marker words present only in
// complex rows"); between two independent clauses stands ", <conjunction>" (", and then" allowed),
// a semicolon, or "; however,"; an introductory dependent clause is followed by a comma, and a
// dependent clause that follows its clause has none before it. For COMBINE: each model ends with a
// period and starts with a capital; a compound model joins with ", <conjunction> " or "; "; a complex
// model that opens with a marker has a comma after the clause, and one that does not has no comma
// before its marker; a simple model has no comma before and/or unless it is a series of three; a
// compound-complex model has a ", <conjunction> " and a marker; the hint's words appear in the
// first model; most content words of the parts reach the models. clauses() refuses malformed input.
// WE08 (AI-434): PHRASE_TARGETS (appositive, verbal, parallel) are a second list that target() also finds; TARGETS
// stays the four types. COMBINE is 70 rows: c0-c39 as before, then c40-c69, ten per phrase target, three at grade 8, four at
// 9 and three at 11, each the same record shape; every model keeps the parts' content words (a word is kept when the model has a
// word that shares its first four letters, so opened and opening count); an appositive model has a comma pair or a comma
// before a closing appositive; a verbal model OPENS with its phrase (an -ing, -ed or to word) and a comma follows; a parallel model
// has a series (commas and a final and) or a both/and or not only/but also pair. No phrase row appears in TYPES.
// No HTML entity text. Exits 1 on any failure.
import fs from 'node:fs';
import vm from 'node:vm';

const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(new URL('../sc-data.js', import.meta.url), 'utf8'), ctx);
const D = ctx.ScData;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const KEYS = ['simple', 'compound', 'complex', 'compound-complex'];
eq(D.TARGETS.map(t => t.key), KEYS, 'four targets in teaching order');
for (const t of D.TARGETS) for (const f of ['name', 'definition', 'rule']) ok(typeof t[f] === 'string' && t[f].length > 3, `${t.key} has a ${f}`);
ok(/one independent clause/i.test(D.target('simple').definition) && /compound subject or a compound predicate/i.test(D.target('simple').definition), 'simple: one independent clause, compound subject or predicate allowed');
ok(/two or more independent/i.test(D.target('compound').definition) && /no dependent/i.test(D.target('compound').definition), 'compound: two or more independent, no dependent');
ok(/one independent clause and one or more dependent/i.test(D.target('complex').definition), 'complex: one independent and one or more dependent');
ok(/two or more independent clauses and one or more dependent/i.test(D.target('compound-complex').definition), 'compound-complex: two or more independent and one or more dependent');
eq(D.target('nope'), null, 'target() of an unknown key is null');

const words = s => s.toLowerCase().match(/[a-z’']+/g) || [];
const MARK = new Set(D.MARKERS.filter(m => !m.includes(' ')));
const hasMarker = s => words(s).some(w => MARK.has(w)) || /\beven though\b/i.test(s);
const startsMarker = s => { const w = words(s); return MARK.has(w[0]) || (w[0] === 'even' && w[1] === 'though'); };
const CONJ = D.CONJUNCTIONS;
const noEntity = s => !/&[a-z#0-9]+;/i.test(s);

// ---- COMBINE ------------------------------------------------------------------
eq(D.COMBINE.length, 70, 'COMBINE has 70 rows (40 sentence-type sets, 30 phrase sets)');
D.COMBINE.forEach((r, i) => eq(r.id, 'c' + i, `combine row ${i} has id c${i}`));
for (const k of KEYS) {
  const rs = D.COMBINE.filter(r => r.target === k);
  eq(rs.length, 10, `${k}: 10 combining sets`);
  eq([6, 7, 8].map(g => rs.filter(r => r.grade === g).length), [3, 3, 4], `${k}: grades spread 3/3/4`);
}
for (const r of D.COMBINE.filter(r => KEYS.includes(r.target))) {
  const id = r.id;
  eq(Object.keys(r).sort(), ['grade', 'hint', 'id', 'models', 'parts', 'target', 'why'], `${id}: the record's shape`);
  ok(KEYS.includes(r.target), `${id}: a known target`);
  ok(r.parts.length >= 2 && r.parts.length <= 3, `${id}: 2 or 3 parts`);
  ok(r.models.length >= 1 && r.models.length <= 3, `${id}: 1 to 3 models`);
  for (const p of r.parts) ok(/^[A-Z][^]*\.$/.test(p) && !p.includes(','), `${id}: part "${p}" is a short sentence with a capital, a period and no comma`);
  for (const s of [...r.parts, ...r.models, r.hint, r.why]) ok(noEntity(s), `${id}: no entity text in "${s}"`);
  ok(r.why.length > 20, `${id}: has a why`);
  const m0 = r.models[0].toLowerCase();
  for (const h of r.hint.split(',').map(x => x.trim())) {
    if (h === 'commas and and') ok(/, and /.test(m0), `${id}: the hint's series is in the first model`);
    else ok(new RegExp('\\b' + h + '\\b').test(m0), `${id}: the hint "${h}" is in the first model`);
  }
  const partWords = new Set(words(r.parts.join(' ')).filter(w => w.length > 3));
  for (const m of r.models) {
    ok(/^[A-Z]/.test(m) && /\.$/.test(m) && !/\.\s/.test(m.replace(/\b(Mr|Mrs|Ms|Dr)\./g, 'X')), `${id}: "${m}" is one sentence, capital to period`);
    const mw = new Set(words(m));
    const reach = [...partWords].filter(w => mw.has(w)).length / partWords.size;
    ok(reach >= 0.6, `${id}: "${m}" keeps most of the parts' content words (${Math.round(reach * 100)}%)`);
    const conjJoin = new RegExp(', (' + CONJ.join('|') + ') ').test(m);
    if (r.target === 'simple') {
      ok(!hasMarker(m) && !m.includes(';'), `${id}: a simple model has no marker word and no semicolon`);
      const commas = (m.match(/,/g) || []).length;
      ok(commas === 0 || (commas >= 2 && /, and /.test(m)), `${id}: a simple model has no comma, or commas only in a series of three ("${m}")`);
    } else if (r.target === 'compound') {
      ok(!hasMarker(m), `${id}: a compound model has no marker word`);
      ok(conjJoin || /; /.test(m), `${id}: a compound model joins with a comma and a conjunction, or a semicolon ("${m}")`);
    } else if (r.target === 'complex') {
      ok(!conjJoin && !m.includes(';'), `${id}: a complex model has no comma-and-conjunction join and no semicolon`);
      if (startsMarker(m)) ok((m.match(/,/g) || []).length === 1, `${id}: an opening dependent clause takes one comma after it ("${m}")`);
      else ok(!m.includes(',') && hasMarker(m), `${id}: a following dependent clause takes no comma before it ("${m}")`);
    } else {
      ok(conjJoin && hasMarker(m), `${id}: a compound-complex model has a comma-and-conjunction join and a marker ("${m}")`);
      if (startsMarker(m)) ok((m.match(/,/g) || []).length === 2, `${id}: the opening dependent clause takes a comma, and so does the conjunction ("${m}")`);
      else ok((m.match(/,/g) || []).length === 1, `${id}: no comma before the following dependent clause, one before the conjunction ("${m}")`);
    }
  }
}

// ---- WE08: the phrase targets ----------------------------------------------------
const PKEYS = ['appositive', 'verbal', 'parallel'];
eq(D.PHRASE_TARGETS.map(t => t.key), PKEYS, 'three phrase targets, appositive, verbal, parallel');
eq(D.TARGETS.map(t => t.key), KEYS, 'TARGETS is still the four types, so the Name the type tab and checkMarked are untouched');
for (const t of D.PHRASE_TARGETS) {
  for (const f of ['name', 'definition', 'rule', 'task', 'write']) ok(typeof t[f] === 'string' && t[f].length > 3, `${t.key} has a ${f}`);
  eq(D.target(t.key), t, `target('${t.key}') finds the phrase target`);
  ok(noEntity(t.definition + t.rule + t.task + t.write), `${t.key}: no entity text`);
}
eq(D.PHRASE_TARGETS.map(t => t.name), ['Appositive', 'Participial / verbal phrase', 'Parallel structure'], 'the names a teacher sees');
ok(/^Combine these into one sentence/.test(D.target('appositive').task) && /^Write one sentence/.test(D.target('appositive').write), 'the task and write lines read as sentences');
ok(D.checkMarked('We ran home.', 'appositive', '[We ran home]ind.') !== '', 'checkMarked still refuses a phrase target as a type');
ok(D.TYPES.every(r => KEYS.includes(r.type)), 'no TYPES row uses a phrase target');
{
  const prefix = w => w.slice(0, 4);
  const STOP = new Set(['that', 'this', 'with', 'were', 'have', 'been', 'from', 'they', 'their', 'there', 'then', 'than', 'would', 'could', 'should', 'does', 'will', 'also']);
  for (const k of PKEYS) {
    const rs = D.COMBINE.filter(r => r.target === k);
    eq(rs.length, 10, `${k}: 10 combining sets`);
    eq([8, 9, 11].map(g => rs.filter(r => r.grade === g).length), [3, 4, 3], `${k}: three at grade 8, four at 9, three at 11`);
    eq(rs.map(r => r.id), Array.from({ length: 10 }, (_, i) => 'c' + (40 + PKEYS.indexOf(k) * 10 + i)), `${k}: its ids are consecutive in teaching order`);
    for (const r of rs) {
      const id = r.id;
      eq(Object.keys(r).sort(), ['grade', 'hint', 'id', 'models', 'parts', 'target', 'why'], `${id}: the record's shape`);
      ok(r.parts.length >= 2 && r.parts.length <= 3, `${id}: 2 or 3 parts`);
      ok(r.models.length >= 1 && r.models.length <= 3, `${id}: 1 to 3 models`);
      for (const p of r.parts) ok(/^[A-Z][^]*\.$/.test(p) && !p.includes(','), `${id}: part "${p}" is a short sentence with a capital, a period and no comma`);
      for (const s of [...r.parts, ...r.models, r.hint, r.why]) ok(noEntity(s) && !/['"]/.test(s), `${id}: no entity text and no straight quote in "${s}"`);
      ok(r.hint.length > 3 && r.why.length > 40, `${id}: has a hint and a why`);
      const partWords = [...new Set(words(r.parts.join(' ')).filter(w => w.length > 3 && !STOP.has(w)))];
      for (const m of r.models) {
        ok(/^[A-Z]/.test(m) && /\.$/.test(m) && !/\.\s/.test(m.replace(/\b(Mr|Mrs|Ms|Dr)\./g, 'X')), `${id}: "${m}" is one sentence, capital to period`);
        const mp = new Set(words(m).map(prefix));
        const missing = partWords.filter(w => !mp.has(prefix(w)) && !['was', 'were', 'wanted', 'hoped'].includes(w));
        eq(missing, [], `${id}: "${m}" keeps every content word of the parts`);
        if (k === 'appositive') {
          ok(/, [^,]+, [a-z]/.test(m) || /, [^,]+\.$/.test(m), `${id}: an appositive model has a comma pair, or a comma before a closing appositive ("${m}")`);
          ok(!/, (and|but|so|or|yet|for|nor) /.test(m), `${id}: no clause join in an appositive model`);
        } else if (k === 'verbal') {
          const first = (m.split(',')[0].match(/^[A-Za-z]+/) || [''])[0].toLowerCase();
          ok(m.includes(', ') && (/(ing|ed)$/.test(first) || first === 'to'), `${id}: a verbal model opens with its phrase and a comma follows ("${m}")`);
          ok(!/^(When|While|After|Before|Because|Although|If|Since)\b/.test(m), `${id}: and the phrase is not a clause with its own subject`);
        } else {
          const series = /, [^,]+, and [^,]+\.$/.test(m) || /, [^,]+, and [^,]+, and /.test(m);
          const pair = /\bboth\b.+\band\b|\bnot only\b.+\bbut also\b/.test(m);
          ok(series || pair, `${id}: a parallel model is a series with a final and, or a both/and or not only/but also pair ("${m}")`);
          if (pair) ok(!m.includes(','), `${id}: a pair takes no comma ("${m}")`);
        }
      }
    }
  }
}

// ---- TYPES --------------------------------------------------------------------
eq(D.TYPES.length, 48, 'TYPES has 48 rows');
D.TYPES.forEach((r, i) => eq(r.id, 't' + i, `type row ${i} has id t${i}`));
for (const k of KEYS) {
  const rs = D.TYPES.filter(r => r.type === k);
  eq(rs.length, 12, `${k}: 12 sentences`);
  eq([6, 7, 8].map(g => rs.filter(r => r.grade === g).length), [4, 4, 4], `${k}: 4 per grade`);
}
const sentences = new Set();
for (const r of D.TYPES) {
  const id = r.id;
  eq(Object.keys(r).sort(), ['grade', 'id', 'marked', 'sentence', 'type', 'why'], `${id}: the record's shape`);
  ok(!sentences.has(r.sentence), `${id}: the sentence is not repeated`); sentences.add(r.sentence);
  for (const s of [r.sentence, r.marked, r.why]) ok(noEntity(s), `${id}: no entity text`);
  ok(/^[A-Z]/.test(r.sentence) && /\.$/.test(r.sentence), `${id}: capital to period`);
  const c = D.clauses(r.marked);
  if (!ok(c, `${id}: marked is well formed`)) continue;
  eq(D.plain(r.marked), r.sentence, `${id}: the marked string spells the sentence exactly`);
  const ind = c.filter(p => p.kind === 'ind'), dep = c.filter(p => p.kind === 'dep');
  const want = { simple: [1, 1, 0, 0], compound: [2, 9, 0, 0], complex: [1, 1, 1, 9], 'compound-complex': [2, 9, 1, 9] }[r.type];
  eq(D.checkMarked(r.sentence, r.type, r.marked), '', `${id}: checkMarked() passes the built-in row`);
  ok(ind.length >= want[0] && ind.length <= want[1] && dep.length >= want[2] && dep.length <= want[3],
    `${id}: ${ind.length} independent and ${dep.length} dependent clauses fit ${r.type}`);
  if (r.type === 'simple' || r.type === 'compound') ok(!hasMarker(r.sentence), `${id}: no dependent marker word anywhere in a ${r.type} row`);
  for (const d of dep) ok(startsMarker(d.text), `${id}: the dependent clause "${d.text}" starts with a marker word`);
  for (const p of ind) ok(!startsMarker(p.text), `${id}: the independent clause "${p.text}" does not start with a marker word`);
  // what stands between clauses
  for (let i = 0; i < c.length; i++) {
    if (!c[i].kind) continue;
    let j = i + 1; let gap = '';
    if (j < c.length && !c[j].kind) { gap = c[j].text; j++; }
    if (j >= c.length) { eq(gap, '.', `${id}: the last clause ends with a period`); continue; }
    const a = c[i].kind, b = c[j].kind;
    if (a === 'ind' && b === 'ind') ok(new RegExp('^(, (' + CONJ.join('|') + ')( then)? |; |; however, )$').test(gap), `${id}: two independent clauses are joined by a comma and a conjunction, or a semicolon (got "${gap}")`);
    if (a === 'dep' && i === 0) eq(gap, ', ', `${id}: an introductory dependent clause is followed by a comma`);
    if (a === 'ind' && b === 'dep') eq(gap, ' ', `${id}: no comma before a dependent clause that follows`);
    /* a dependent clause that closes the first independent clause, then the second independent clause */
    if (a === 'dep' && b === 'ind' && i > 0) ok(new RegExp('^(, (' + CONJ.join('|') + ')( then)? |; )$').test(gap), `${id}: after a following dependent clause, the next independent clause is joined by a comma and a conjunction, or a semicolon (got "${gap}")`);
    if (a === 'dep' && b === 'dep') ok(false, `${id}: two dependent clauses side by side are not used`);
  }
  if (r.type === 'simple') ok(c.length === 2 && c[1].text === '.', `${id}: a simple row is one bracketed clause and its period`);
  ok(r.why.length > 20, `${id}: has a why`);
}

// ---- clauses() on bad input --------------------------------------------------
for (const bad of ['[a]', '[a]xyz.', 'a]ind.', '[a [b]ind]ind.', '[a', '[]ind.', null, 3]) eq(D.clauses(bad), null, `clauses(${JSON.stringify(bad)}) is null`);
eq(D.plain('[a'), '', 'plain() of a malformed string is empty');
eq(D.clauses('[We ran]ind [because it rained]dep.'), [{ text: 'We ran', kind: 'ind' }, { text: ' ', kind: '' }, { text: 'because it rained', kind: 'dep' }, { text: '.', kind: '' }], 'clauses() cuts a marked string into pieces');

// ---- checkMarked(): the add form's optional marked field (E18 part 2) ------------
{
  const S = 'Although it rained, we played outside.';
  eq(D.checkMarked(S, 'complex', '[Although it rained]dep, [we played outside]ind.'), '', 'a good complex marking passes');
  eq(D.checkMarked('  ' + S + ' ', 'complex', '[Although it rained]dep, [we played outside]ind.'), '', 'the sentence is compared trimmed');
  ok(/square brackets/.test(D.checkMarked(S, 'complex', '[Although it rained]dep, [we played outside].')), 'a clause with no label is refused as malformed');
  ok(/square brackets/.test(D.checkMarked(S, 'complex', '[Although it rained]dep, [we played [outside]ind]ind.')), 'a nested bracket is refused');
  ok(/punctuation and capitals included/.test(D.checkMarked(S, 'complex', '[Although it rained]dep [we played outside]ind.')), 'a marking that drops the comma does not spell the sentence');
  ok(/punctuation and capitals included/.test(D.checkMarked(S, 'complex', '[Although it rained]dep, [we played inside]ind.')), 'a marking with a changed word does not spell the sentence');
  ok(/1 independent and 1 dependent clause, which does not fit compound/.test(D.checkMarked(S, 'compound', '[Although it rained]dep, [we played outside]ind.')), 'a complex marking under compound is refused, with the counts');
  ok(/does not fit simple/.test(D.checkMarked(S, 'simple', '[Although it rained]ind, [we played outside]ind.')), 'two independent clauses do not fit simple');
  ok(/does not fit complex/.test(D.checkMarked(S, 'complex', '[Although it rained]ind, [we played outside]ind.')), 'no dependent clause does not fit complex');
  ok(/does not fit compound-complex/.test(D.checkMarked(S, 'compound-complex', '[Although it rained]dep, [we played outside]ind.')), 'one independent clause does not fit compound-complex');
  eq(D.checkMarked('We ran home.', 'simple', '[We ran home]ind.'), '', 'a simple marking passes');
  eq(D.checkMarked('We ran, and we won.', 'compound', '[We ran]ind, and [we won]ind.'), '', 'a compound marking passes');
  ok(/1 independent and 0 dependent clauses, which does not fit compound/.test(D.checkMarked('We ran home.', 'compound', '[We ran home]ind.')), 'one independent clause does not fit compound');
  ok(/does not fit complex/.test(D.checkMarked('We ran because it rained, and we won.', 'complex', '[We ran]ind [because it rained]dep, and [we won]ind.')), 'two independent clauses do not fit complex');
  ok(/does not fit simple/.test(D.checkMarked('We ran because it rained.', 'simple', '[We ran]ind [because it rained]dep.')), 'a dependent clause does not fit simple');
  ok(/four types/.test(D.checkMarked('We ran home.', 'nope', '[We ran home]ind.')), 'an unknown type is refused');
  ok(D.checkMarked('We ran home.', 'simple', null) !== '', 'no marking at all is not a pass (the page treats a blank field as no marking before calling)');
}

console.log(`sc-data: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
