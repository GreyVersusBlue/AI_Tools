// starters-logic.test.mjs — pure-logic checks for vfg-starters.js (improvement list E03): 040's
// starter word lists. No browser.
//
//   node Tools/vocab-flashcard-generator/test/starters-logic.test.mjs
//
// Holds the packs to the rules in the file's header (part 1, AI-204; part 2's roots and Tier-2
// packs, AI-214; part 3's literary terms and commonly confused words, AI-383; part 4's high-school
// Tier-2 and roots packs, AI-385): the ids and counts, the nine packs of parts 1 and 2 and the eleven
// of parts 1 to 3 byte for byte as they shipped (a SHA-256 of their JSON), the word shape (exactly
// WordList's less the id, unchanged by WordList.normalizeWord), the part of speech and tag sets,
// definitions of at most 15 words that never use the term, an example holding the term as spelled
// for every word that is not an affix (so Fill in the blank uses it, through vfg-study.js's own
// blankOut), no repeated term inside a pack, and asList() handing out a copy. The content itself
// was read by a second model; this suite cannot judge whether a definition is right.
//
// Exits 1 on any failure.

import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(dir, '..', '..', '..');
const shim = {};
new Function('window', fs.readFileSync(path.join(dir, '..', 'vfg-starters.js'), 'utf8'))(shim);
for (const f of ['vfg-printables.js', 'vfg-study.js']) new Function('global', fs.readFileSync(path.join(dir, '..', f), 'utf8'))(shim);
new Function('window', fs.readFileSync(path.join(root, '_shared', 'word-list.js'), 'utf8'))(shim);
const { VfgStarters: V, VfgStudy: S, WordList: WL } = shim;

let failures = 0, checks = 0;
function ok(cond, msg) { checks++; if (!cond) { failures++; console.error('FAIL: ' + msg); } }
function eq(a, b, msg) { ok(JSON.stringify(a) === JSON.stringify(b), msg + ' — got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)); }

ok(V && Array.isArray(V.packs), 'VfgStarters.packs is published');
ok(WL && typeof WL.normalizeWord === 'function', 'WordList.normalizeWord is reachable');

/* ---- the packs, their ids and counts (E03 part 1, then part 2, then part 3, then part 4) ----
   Fourteen packs: wishlist WE10 named five new ones; its part 1 (AI-383) added the literary terms and
   the confusables, its part 2 (AI-385) the two high-school Tier-2 packs and the high-school roots. */
const WANT = { argument: 30, informational: 30, affixes: 40,
  'roots-6': 20, 'roots-7': 20, 'roots-8': 20, 'tier2-6': 40, 'tier2-7': 40, 'tier2-8': 40,
  'literary-terms': 60, confusables: 40, 'tier2-9-10': 40, 'tier2-11-12': 40, 'roots-hs': 25,
  'es-classroom': 30, 'es-greetings': 20, 'es-numbers': 31, 'es-calendar-weather': 29, 'es-family': 20, 'es-food': 30, 'es-school-subjects': 15,
  'fr-classroom': 30, 'fr-greetings': 20, 'fr-numbers': 31, 'fr-calendar-weather': 29, 'fr-family': 20, 'fr-food': 30, 'fr-school-subjects': 15,
  'de-classroom': 30, 'de-greetings': 20, 'de-numbers': 31, 'de-calendar-weather': 29, 'de-family': 20, 'de-food': 30, 'de-school-subjects': 15 };
eq(V.packs.map((p) => p.id), Object.keys(WANT), 'the pack ids, in order (fourteen English, then the seven Spanish decks of WG15 parts a and b, the seven French and the seven German decks of part c)');
for (const p of V.packs) eq(p.words.length, WANT[p.id], `pack ${p.id} count`);
eq(V.packs.reduce((n, p) => n + p.words.length, 0), 1010, '1,010 words: 485 English (100, 180, 100, 105), 175 Spanish, 175 French and 175 German');
eq(V.packs.slice(14, 21).reduce((n, p) => n + p.words.length, 0), 175, 'the seven Spanish decks hold 175 words');
eq(V.packs.slice(21, 28).reduce((n, p) => n + p.words.length, 0), 175, 'the seven French decks hold 175 words');
eq(V.packs.slice(28, 35).reduce((n, p) => n + p.words.length, 0), 175, 'the seven German decks hold 175 words');
eq(V.packs.slice(14, 21).map((p) => p.lang).concat(V.packs.slice(21, 28).map((p) => p.lang), V.packs.slice(28).map((p) => p.lang)).join(''), 'es'.repeat(7) + 'fr'.repeat(7) + 'de'.repeat(7), 'the decks come Spanish, French, German, each with its lang');
eq(crypto.createHash('sha256').update(JSON.stringify(V.packs.slice(0, 14))).digest('hex'),
  crypto.createHash('sha256').update(JSON.stringify(V.packs.filter((p) => !p.lang))).digest('hex'), 'the fourteen English packs are the packs with no lang (and they come first)');
eq(crypto.createHash('sha256').update(JSON.stringify(V.packs.slice(0, 9))).digest('hex'),
  'a205c64e8e6836c2a1f028b8f17886ed642ce848ef0aa3e0031161212a83fca8', 'the nine earlier packs are exactly as they shipped (ids, names, words)');
eq(crypto.createHash('sha256').update(JSON.stringify(V.packs.slice(0, 11))).digest('hex'),
  '97690c369cbaecb6048d1965fa5b5c7fdf7f8ef0f3950d0355c1e4d6b7d6f78e', 'and so are the eleven of parts 1 to 3 (v919)');
eq(V.get('literary-terms').grade, '6–12', 'the literary terms are for grades 6 to 12');
eq(V.get('confusables').grade, '6–12', 'and so are the confusable words');
eq(['tier2-9-10', 'tier2-11-12', 'roots-hs'].map((id) => V.get(id).grade), ['9–10', '11–12', '9–12'], 'the high-school packs name their bands');
eq(V.get('roots-hs').note, V.get('roots-8').note, 'the high-school roots carry the same note as the other roots packs');
const aff = V.get('affixes').words;
eq(aff.filter((w) => w.partOfSpeech === 'prefix').length, 25, '25 prefixes');
eq(aff.filter((w) => w.partOfSpeech === 'suffix').length, 15, '15 suffixes');
eq(new Set(V.packs.map((p) => p.name)).size, V.packs.length, 'pack names are distinct (a name is the list name)');
for (const p of V.packs) {
  ok(typeof p.name === 'string' && p.name.trim() === p.name && p.name, `pack ${p.id} has a name`);
  ok(typeof p.description === 'string' && p.description.length > 10, `pack ${p.id} has a description`);
  ok(typeof p.grade === 'string' && p.grade, `pack ${p.id} has a grade`);
}
ok(V.get('nope') === null && V.asList('nope') === null, 'an unknown id is null');

/* ---- every word ---- */
const POS = new Set(['noun', 'verb', 'adjective', 'adverb', 'prefix', 'suffix', 'root', 'interjection', 'phrase', 'number']);
const TAGS = new Set(['greek', 'latin', 'prefix', 'suffix', 'tier2', 'argument', 'informational', 'literary', 'confusable', 'grade:6', 'grade:7', 'grade:8', 'grade:9-10', 'grade:11-12', 'grade:9-12', 'spanish', 'french', 'german', 'classroom', 'greetings', 'numbers', 'calendar-weather', 'family', 'food', 'school-subjects']);
const PACK_TAG = { argument: 'argument', informational: 'informational', 'literary-terms': 'literary' };
const ORD = ['first: ', '; second: ', '; third: '];
const KEYS = ['term', 'definition', 'example', 'partOfSpeech', 'tags'];
const MONTHS = {
  es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'] };
const GREETING_LOWER = ['bis später', 'bis morgen', 'gern geschehen', 'vielen Dank', 'freut mich', "wie geht's", 'es geht so', 'es tut mir leid'];
const LANG_TAG = { es: 'spanish', fr: 'french', de: 'german' };
const TOPICS = ['classroom', 'greetings', 'numbers', 'calendar-weather', 'family', 'food', 'school-subjects'];
const topicOf = (id) => id.slice(3);
/* terms whose English meaning is spelled the same (a cognate), so the English definition may hold the term */
const SAME_SPELLING = { fr: ['table', 'orange', 'fruit', 'art', 'cousin', 'hamburger', 'six'], de: ['Wind', 'Butter', 'Baby', 'Computer', 'Orange', 'Cousin', 'Hamburger', 'April', 'August', 'September', 'November'], es: [] };
const isAffix = (w) => w.partOfSpeech === 'prefix' || w.partOfSpeech === 'suffix';
const isRoot = (w) => w.partOfSpeech === 'root';
/* the tags a word in each banded pack must carry, exactly */
const banded = (id) => { const m = /^(roots|tier2)-([678]|9-10|11-12|hs)$/.exec(id); if (m && m[2] === 'hs') m[2] = '9-12'; return m; };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wholeWord = (text, word) => new RegExp('(^|[^\\p{L}\\p{M}\\p{N}])' + esc(word) + '(?![\\p{L}\\p{M}\\p{N}])', 'iu').test(text);
let words = 0, inCloze = 0;
const halvesSeen = new Set();
const rootsInCloze = [];
for (const p of V.packs) {
  const seen = new Set();
  for (const w of p.words) {
    words++;
    const at = `${p.id}/${w.term}`;
    const wantKeys = p.lang ? KEYS.concat('gender') : KEYS;
    eq(Object.keys(w).sort(), wantKeys.slice().sort(), `${at}: exactly the WordList fields less id${p.lang ? ' (a world-language word also has gender)' : ''}`);
    ok(!('id' in w), `${at}: no id`);
    const n = WL.normalizeWord(w);
    ok(n && n.id === '', `${at}: normalizeWord takes it and gives no id`);
    for (const k of wantKeys) eq(n[k], w[k], `${at}: normalizeWord leaves ${k} as written`);
    if (p.id === 'confusables') eq(w.partOfSpeech, '', `${at}: a confusable card has no part of speech (its halves differ)`);
    else ok(POS.has(w.partOfSpeech), `${at}: part of speech ${w.partOfSpeech}`);
    ok(w.tags.length > 0 && w.tags.every((t) => TAGS.has(t)), `${at}: tags from the fixed set (${w.tags})`);
    ok(!w.tags.some((t) => /^unit:/i.test(t)), `${at}: no unit: tag`);
    ok(!/[|\t\n]/.test(w.term + w.definition + w.example), `${at}: no character the 040 text form splits on`);
    const dw = w.definition.split(/\s+/).filter(Boolean).length;
    ok(dw >= 1 && dw <= 15, `${at}: definition is ${dw} words (at most 15)`);
    ok(w.definition === w.definition.trim() && !/\.$/.test(w.definition), `${at}: definition trimmed, no closing full stop`);
    if (w.partOfSpeech === 'verb') ok(/^to /.test(w.definition), `${at}: a verb's definition starts "to"`);
    ok((p.lang ? /^[¿¡\p{Lu}].*[.?!]$/u : /^[A-Z].*[.?!]$/).test(w.example), `${at}: the example is a sentence`);
    const lc = w.term.toLowerCase();
    ok(!seen.has(lc), `${at}: term is not repeated in the pack`);
    seen.add(lc);
    const band = banded(p.id);
    if (p.lang) {
      eq(p.id.slice(0, 2), p.lang, `${at}: the deck id starts with its lang`);
      eq(w.tags, [LANG_TAG[p.lang], topicOf(p.id)], `${at}: tagged ${LANG_TAG[p.lang]} and its topic`);
      ok(TOPICS.includes(topicOf(p.id)), `${at}: a known topic`);
      eq(p.grade, '6–8', `${at}: deck grade`);
      const isMonth = topicOf(p.id) === 'calendar-weather' && MONTHS[p.lang].includes(w.term);
      if (w.partOfSpeech === 'noun' && !isMonth) ok(w.gender === 'm' || w.gender === 'f' || (p.lang === 'de' && w.gender === 'n'), `${at}: a noun has a gender (${w.gender})`);
      else eq(w.gender, '', `${at}: a phrase, an adjective, an adverb, a number or a month has no gender (no article is printed)`);
      if (topicOf(p.id) === 'numbers') eq(w.partOfSpeech, 'number', `${at}: a number's part of speech is number`);
      else ok(w.partOfSpeech !== 'number', `${at}: only a number is part of speech number`);
      ok(!wholeWord(w.definition, w.term) || SAME_SPELLING[p.lang].includes(w.term), `${at}: the definition (English) does not use the term (unless the English is spelled the same)`);
      if (SAME_SPELLING[p.lang].includes(w.term)) ok(wholeWord(w.definition, w.term), `${at}: a listed same-spelling term really is spelled the same in its meaning`);
      const b = S.blankOut(w.example, w.term);
      if (w.term === 'verdura') ok(!b && /verduras/.test(w.example), `${at}: the one example that holds the plural, so Fill in the blank leaves it out (the pack's note says so)`);
      else ok(b && b.answer.toLowerCase() === w.term.toLowerCase(), `${at}: the example holds the term (case aside), so Fill in the blank finds it`);
      if (p.lang === 'de') {
        if (w.partOfSpeech === 'noun') ok(/^\p{Lu}/u.test(w.term), `${at}: a German noun is capitalised`);
        if (w.partOfSpeech === 'adverb' || w.partOfSpeech === 'adjective' || w.partOfSpeech === 'number') ok(/^\p{Ll}/u.test(w.term), `${at}: a German adverb, adjective or number is lower case`);
        ok(/^\p{Lu}/u.test(w.term) || GREETING_LOWER.includes(w.term) || w.partOfSpeech !== 'phrase', `${at}: a German phrase starts with a capital, except the lower-case greeting phrases listed in GREETING_LOWER`);
      } else ok(/^[\p{Ll}¿]/u.test(w.term), `${at}: a lower-case term`);
      ok(!/\s{2}|^\s|\s$/.test(w.term), `${at}: single spaces`);
      if (b) inCloze++;
    } else if (p.id === 'confusables') {
      const halves = w.term.split(' / ');
      ok(halves.length === 2 || halves.length === 3, `${at}: a pair or a trio, joined by " / "`);
      ok(halves.every((h) => /^[a-z]+(?:'[a-z]+)?(?: [a-z]+)?$/.test(h)), `${at}: each half is a plain lower-case word`);
      eq(new Set(halves).size, halves.length, `${at}: no half repeated`);
      for (const h of halves) { ok(!halvesSeen.has(h), `${at}: ${h} is on no other card`); halvesSeen.add(h); }
      ok(halves.every((h) => !wholeWord(w.definition, h)), `${at}: the definition uses none of the words`);
      let at0 = 0;
      const order = ORD.slice(0, halves.length).every((m) => { const i = w.definition.indexOf(m, at0); if (i < at0 || (m === ORD[0] && i !== 0)) return false; at0 = i + m.length; return true; });
      ok(order && !w.definition.includes(ORD[halves.length] || '\u0000'), `${at}: the definition takes each in turn, "first: ...; second: ..."${halves.length === 3 ? '; third: ...' : ''}`);
      ok(halves.some((h) => w.example.includes(h) && wholeWord(w.example, h)), `${at}: the example uses one of the words as spelled`);
      eq(w.tags, ['confusable'], `${at}: tagged confusable`);
      ok(!S.blankOut(w.example, w.term), `${at}: Fill in the blank leaves it out (the term is not one word in the sentence)`);
    } else if (band && band[1] === 'roots') {
      ok(isRoot(w), `${at}: part of speech root`);
      ok(w.tags.length === 2 && (w.tags[0] === 'greek' || w.tags[0] === 'latin') && w.tags[1] === 'grade:' + band[2], `${at}: tagged [greek|latin, grade:${band[2]}] (${w.tags})`);
      ok(/^[a-z]+$/.test(w.term), `${at}: a root is one lower-case spelling, no hyphen or slash`);
      ok(w.definition.endsWith(w.tags[0] === 'greek' ? ' (from Greek)' : ' (from Latin)'), `${at}: the definition names the language its tag names`);
      ok(!w.definition.toLowerCase().includes(lc), `${at}: the definition does not contain the root`);
      ok(w.example.toLowerCase().includes(lc), `${at}: the example has a word built on the root`);
      const b = S.blankOut(w.example, w.term);
      if (b) { inCloze++; rootsInCloze.push(w.term); }
    } else if (isRoot(w)) {
      ok(false, `${at}: a root outside a roots pack`);
    } else if (isAffix(w)) {
      const bare = w.term.replace(/-/g, '');
      ok((w.partOfSpeech === 'prefix') === /-$/.test(w.term) && (w.partOfSpeech === 'suffix') === /^-/.test(w.term), `${at}: an affix's hyphen is on the joining side`);
      ok(!wholeWord(w.definition, bare), `${at}: the definition does not use the affix`);
      ok(new RegExp(w.partOfSpeech === 'prefix' ? '\\b' + esc(bare) : esc(bare) + '\\b', 'i').test(w.example), `${at}: the example has a word built on the affix`);
      ok(w.tags.includes(w.partOfSpeech), `${at}: tagged ${w.partOfSpeech}`);
    } else {
      ok(!wholeWord(w.definition, w.term), `${at}: the definition does not use the term`);
      ok(!w.definition.toLowerCase().includes(lc), `${at}: the definition does not contain the term at all`);
      ok(w.example.includes(w.term) && wholeWord(w.example, w.term), `${at}: the example holds the term exactly as spelled`);
      const b = S.blankOut(w.example, w.term);
      ok(b && b.answer === w.term, `${at}: Fill in the blank finds the term in the example`);
      if (b) inCloze++;
      if (band) {
        eq(w.tags, ['tier2', 'grade:' + band[2]], `${at}: tagged tier2 and its grade`);
        ok(['noun', 'verb', 'adjective', 'adverb'].includes(w.partOfSpeech), `${at}: a Tier-2 word is a noun, verb, adjective or adverb`);
      } else eq(w.tags, [PACK_TAG[p.id]], `${at}: tagged ${PACK_TAG[p.id]}`);
    }
  }
}
eq(words, 1010, 'every word was read');
eq(halvesSeen.size, 83, 'the 40 confusable cards hold 83 words: 37 pairs and 3 trios');
eq(rootsInCloze, ['graph'], 'of the roots, only graph is a whole word in its sentence (the file\'s header says so)');
eq(inCloze, 60 + 200 + 1 + 60 + 174 + 175 + 175, 'the 260 argument, informational and Tier-2 words, the 60 literary terms, 174 of the 175 Spanish words and all 175 French and all 175 German words work in Fill in the blank, and graph');

/* ---- across packs ---- */
const allTerms = (pre) => V.packs.filter((p) => p.id.startsWith(pre)).flatMap((p) => p.words.map((w) => w.term.toLowerCase()));
eq(new Set(allTerms('roots-')).size, 85, 'no root is in two packs (the high-school 25 repeat none of grades 6 to 8)');
eq(new Set(allTerms('tier2-')).size, 200, 'no Tier-2 word is in two packs (the high-school 80 repeat none of grades 6 to 8, nor each other)');
const part1 = new Set(allTerms('argument').concat(allTerms('informational')));
eq(allTerms('tier2-').filter((t) => part1.has(t)), [], 'no Tier-2 word repeats an argument or informational word');
const elsewhere = new Set(allTerms('literary-terms').concat(allTerms('affixes'), [...halvesSeen]));
const hsTier2 = allTerms('tier2-9-10').concat(allTerms('tier2-11-12'));
eq(hsTier2.filter((t) => elsewhere.has(t)), [], 'no high-school Tier-2 word is a literary term, an affix or a word on a confusable card (grades 6 and 7 have effect and infer, which shipped before the confusables)');
const hsRoots = V.get('roots-hs').words;
eq(hsRoots.filter((w) => S.blankOut(w.example, w.term)).map((w) => w.term), [], 'no high-school root is a whole word in its sentence');
const langs = V.packs.filter((p) => p.id.startsWith('roots-')).flatMap((p) => p.words.map((w) => w.tags[0]));
ok(langs.filter((l) => l === 'greek').length >= 15 && langs.filter((l) => l === 'latin').length >= 15, 'both languages are well represented among the roots');
const hsLangs = hsRoots.map((w) => w.tags[0]);
ok(hsLangs.filter((l) => l === 'greek').length >= 10 && hsLangs.filter((l) => l === 'latin').length >= 10, 'and among the high-school roots');

/* ---- what the page hands the Word Lists review ---- */
for (const p of V.packs) {
  const l = V.asList(p.id);
  eq(l.name, p.name, `asList(${p.id}) is named for the pack`);
  eq(l.words, p.words, `asList(${p.id}) holds the pack's words`);
  eq(l.lang, p.lang, `asList(${p.id}) hands over the pack's lang (${p.lang || 'none'})`);
  ok(p.lang ? Object.keys(l).includes('lang') : !('lang' in l), `asList(${p.id}) has a lang key only when the pack has one`);
  l.words[0].term = 'changed'; l.words[0].tags.push('x');
  ok(p.words[0].term !== 'changed' && !p.words[0].tags.includes('x'), `asList(${p.id}) is a copy`);
}

/* ---- the Spanish decks: pinned counts per topic, genders and what the Word Lists store keeps ---- */
const es = V.packs.filter((p) => p.lang === 'es');
eq(es.length, 7, 'seven Spanish decks');
eq(es.map((p) => p.name), ['Spanish: Classroom objects', 'Spanish: Greetings and courtesy', 'Spanish: Numbers', 'Spanish: Calendar and weather', 'Spanish: Family', 'Spanish: Food', 'Spanish: School subjects'], 'deck names');
for (const p of es) ok(p.description.endsWith('Model-drafted, second-model checked.'), `${p.id}: the description ends "Model-drafted, second-model checked."`);
eq(V.get('es-calendar-weather').words.filter((w) => /^(lunes|martes|miércoles|jueves|viernes|sábado|domingo)$/.test(w.term)).length, 7, '7 days');
eq(V.get('es-calendar-weather').words.slice(7, 19).map((w) => w.term).length, 12, '12 months');
eq(V.get('es-numbers').words.slice(0, 21).map((w) => w.term).slice(0, 3), ['cero', 'uno', 'dos'], 'numbers start at cero');
const esTerms = es.flatMap((p) => p.words.map((w) => w.term));
eq(new Set(esTerms).size, 175, 'no Spanish term is on two decks');
// (What Add stores, the list's lang and each word's gender, needs the page's storage: smoke-starters.mjs checks it.)

eq(es.flatMap((p) => p.words).filter((w) => w.gender === 'm' || w.gender === 'f').length, 175 - 31 - 12 - 20, 'Spanish words with a gender: 175 less 31 numbers, 12 months and 20 greeting phrases');
eq(V.get('es-food').words.find((w) => w.term === 'verdura').example, 'Debemos comer verduras todos los días.', 'verdura: the example says verduras todos los días');

/* ---- the French and German decks (WG15 part c, AI-441): the same seven topics and counts as the Spanish ones ---- */
const NAMES = (L) => ['Classroom objects', 'Greetings and courtesy', 'Numbers', 'Calendar and weather', 'Family', 'Food', 'School subjects'].map((n) => L + ': ' + n);
const TOPIC_COUNT = [30, 20, 31, 29, 20, 30, 15];
for (const [code, L] of [['fr', 'French', 'french'], ['de', 'German', 'german']]) {
  const ds = V.packs.filter((p) => p.lang === code);
  eq(ds.map((p) => p.name), NAMES(L), `${L} deck names`);
  eq(ds.map((p) => p.id), TOPICS.map((t) => code + '-' + t), `${L} deck ids`);
  eq(ds.map((p) => p.words.length), TOPIC_COUNT, `${L} deck counts`);
  for (const p of ds) {
    ok(p.description.endsWith('Model-drafted, second-model checked.'), `${p.id}: the description ends "Model-drafted, second-model checked."`);
    ok(!/native/i.test(p.description) && !/native/i.test(p.name), `${p.id}: no native-speaker claim`);
    ok(p.description.includes(L), `${p.id}: the description names ${L}`);
  }
  const terms = ds.flatMap((p) => p.words.map((w) => w.term));
  eq(new Set(terms).size, 175, `no ${L} term is on two decks`);
  const cal = ds[3].words;
  eq(cal.slice(0, 7).map((w) => w.gender), Array(7).fill('m'), `${L}: the 7 days are masculine nouns`);
  eq(cal.slice(7, 19).map((w) => w.term), MONTHS[code], `${L}: the 12 months, in order`);
  eq(cal.slice(7, 19).map((w) => w.gender), Array(12).fill(''), `${L}: months carry no gender`);
  eq(cal.slice(19).map((w) => w.partOfSpeech), Array(10).fill('noun'), `${L}: 10 weather nouns`);
  eq(ds[2].words.slice(0, 3).map((w) => w.term), code === 'fr' ? ['zéro', 'un', 'deux'] : ['null', 'eins', 'zwei'], `${L}: numbers start at zero`);
  eq(ds[2].words.map((w) => w.term).slice(-3), code === 'fr' ? ['quatre-vingt-dix', 'cent', 'mille'] : ['neunzig', 'hundert', 'tausend'], `${L}: numbers end at 1,000`);
  eq(ds[2].words.map((w) => w.gender).join(''), '', `${L}: numbers carry no gender`);
  eq(ds[1].words.map((w) => w.gender).join(''), '', `${L}: greetings carry no gender`);
  eq(ds.flatMap((p) => p.words).filter((w) => w.gender !== '').length, 175 - 31 - 12 - 20, `${L}: words with a gender: 175 less 31 numbers, 12 months and 20 greeting words`);
  if (code === 'de') eq([...new Set(ds.flatMap((p) => p.words).map((w) => w.gender))].sort(), ['', 'f', 'm', 'n'], 'German uses m, f and n');
  else eq([...new Set(ds.flatMap((p) => p.words).map((w) => w.gender))].sort(), ['', 'f', 'm'], 'French uses m and f only');
}

/* Article-mode output of every French and German noun (read by the second model, AI-441): pinned */
const artOut = (code) => V.packs.filter((p) => p.lang === code).flatMap((p) => p.words.filter((w) => w.gender).map((w) => V.genderArticle(code, w.gender, w.term)));
const frOut = artOut('fr'), deOut = artOut('de');
eq([frOut.length, deOut.length], [112, 112], '112 French and 112 German nouns print an article');
ok(deOut.every((o, i) => /^(der|die|das) /.test(o)), 'German: every noun starts der, die or das');
eq(V.packs.filter((p) => p.lang === 'de').flatMap((p) => p.words.filter((w) => w.gender)).every((w) => V.genderArticle('de', w.gender, w.term) === { m: 'der ', f: 'die ', n: 'das ' }[w.gender] + w.term), true, 'German: der for m, die for f, das for n, then the noun as written');
eq(frOut.filter((o) => /^l'/.test(o)), ["l'horloge (f)", "l'ordinateur (m)", "l'étagère (f)", "l'orage (m)", "l'oncle (m)", "l'eau (f)", "l'œuf (m)", "l'orange (f)", "l'histoire (f)", "l'anglais (m)", "l'art (m)", "l'écriture (f)", "l'éducation physique (f)"], 'French: every elision, with its (m) or (f)');
eq(frOut.filter((o) => /^les /.test(o)), ['les mathématiques', 'les sciences'], 'French: the two plural-only subjects');
ok(frOut.includes('le hamburger') && frOut.includes('le petit déjeuner') && frOut.includes('le sac à dos'), 'French: an aspirated h and two-word nouns take le');
ok(frOut.filter((o) => !/^(l'|les )/.test(o)).every((o) => /^(le|la) /.test(o)), 'French: every other noun takes le or la, with no (m) or (f)');
eq(crypto.createHash('sha256').update(frOut.join('\n') + '\n--\n' + deOut.join('\n')).digest('hex'), '88b005027812b59142c82ceee179c45949f261ad598365588216d18130186fe7', 'all 224 Article-mode outputs are exactly as the second model read them');

/* ---- gender on cards: genderCode and genderArticle ---- */
const GA = V.genderArticle, GC = V.genderCode;
eq(['m', 'F', 'masc', 'fem', 'el', 'la', 'der', 'die', 'das', 'neuter', '', 'x', null].map(GC), ['m', 'f', 'm', 'f', 'm', 'f', 'm', 'f', 'n', 'n', '', '', ''], 'genderCode reads m/f/n and the free text Word Lists keeps');
eq([GA('es', 'm', 'libro'), GA('es', 'f', 'mesa')], ['el libro', 'la mesa'], 'es: el, la');
eq([GA('es', 'f', 'agua'), GA('es', 'f', 'aula')], ['el agua (f)', 'el aula (f)'], 'es: a feminine noun with a stressed a takes el and says (f)');
eq(GA('es', 'f', 'matemáticas'), 'las matemáticas', 'es: matemáticas is plural-only');
eq([GA('de', 'm', 'Tisch'), GA('de', 'f', 'Lampe'), GA('de', 'n', 'Haus')], ['der Tisch', 'die Lampe', 'das Haus'], 'de: der, die, das');
eq([GA('fr', 'm', 'livre'), GA('fr', 'f', 'table')], ['le livre', 'la table'], 'fr: le, la');
eq([GA('fr', 'm', 'ami'), GA('fr', 'f', 'école'), GA('fr', 'f', 'heure')], ["l'ami (m)", "l'école (f)", "l'heure (f)"], "fr: l' before a vowel or a mute h, with (m) or (f)");
eq(GA('fr', 'm', 'haricot'), 'le haricot', 'fr: an aspirated h takes le');
eq(['haine', 'hache', 'haut', 'hall', 'héron', 'hibou', 'héros', 'hasard', 'honte', 'hareng', 'hamac', 'harpe', 'hanche', 'homard', 'housse'].map((t) => GA('fr', 'm', t)),
  ['haine', 'hache', 'haut', 'hall', 'héron', 'hibou', 'héros', 'hasard', 'honte', 'hareng', 'hamac', 'harpe', 'hanche', 'homard', 'housse'].map((t) => 'le ' + t), 'fr: the aspirated h words take le/la, not l\'');
eq([GA('fr', 'f', 'haine'), GA('fr', 'f', 'harpe')], ['la haine', 'la harpe'], 'fr: and la for a feminine');
eq([GA('fr', 'f', 'heure'), GA('fr', 'm', 'hôtel')], ["l'heure (f)", "l'hôtel (m)"], 'fr: a mute h still elides');
eq([GA('fr', 'm', 'yaourt'), GA('fr', 'm', 'yoga')], ['le yaourt', 'le yoga'], 'fr: an initial y is not elided');
eq(GA('it', 'm', 'pneumatico'), 'lo pneumatico', 'it: pn- takes lo');
eq([GA('it', 'm', 'libro'), GA('it', 'm', 'zaino'), GA('it', 'f', 'scuola'), GA('it', 'm', 'amico'), GA('it', 'f', 'amica')], ['il libro', 'lo zaino', 'la scuola', "l'amico (m)", "l'amica (f)"], 'it: il, lo, la, l\'');
eq([GA('xx', 'm', 'foo'), GA('', 'f', 'bar'), GA('pt-BR', 'n', 'baz')], ['foo (m)', 'bar (f)', 'baz (n)'], 'an unknown language shows (m), (f) or (n)');
eq([GA('es', '', 'hola'), GA('es', 'x', 'hola'), GA('es', 'm', '')], ['hola', 'hola', ''], 'no gender: the term as it is');
eq([GA('es', 'm', 'el libro'), GA('fr', 'f', "l'école"), GA('de', 'm', 'der Tisch')], ['el libro', "l'école", 'der Tisch'], 'a term that already has its article is left alone');
eq(GA('es-MX', 'm', 'libro'), 'el libro', 'a region tag reads as its language');
eq(GA('es', 'n', 'cosa'), 'cosa (n)', 'es has no neuter: (n)');
eq(es.every((p) => p.words.every((w) => !w.gender || GA('es', w.gender, w.term).length > w.term.length)), true, 'every Spanish noun gets something in front of it or after it');

/* ---- the cloze sheet: the affix pack is left out word for word, the others are whole ---- */
const cl = S.cloze(V.get('affixes').words, {});
ok(!cl.ok && cl.skipped.length === 40, 'Fill in the blank leaves out every affix card, and says so');
const ci = S.cloze(V.get('informational').words, {});
ok(ci.ok && ci.rows.length === 30 && ci.skipped.length === 0, 'Fill in the blank uses every informational word');
const ca = S.cloze(V.get('argument').words, {});
ok(ca.ok && ca.rows.length === 30 && ca.skipped.length === 0, 'Fill in the blank uses every argument word');
for (const g of ['6', '7', '8', '9-10', '11-12']) {
  const ct = S.cloze(V.get('tier2-' + g).words, {});
  ok(ct.ok && ct.rows.length === 40 && ct.skipped.length === 0, `Fill in the blank uses every grade ${g} Tier-2 word`);
}
const cr6 = S.cloze(V.get('roots-6').words, {});
ok(!cr6.ok && cr6.skipped.length === 19, 'the grade 6 roots: one card in Fill in the blank, too few for a sheet, the other 19 listed as left out');
const clit = S.cloze(V.get('literary-terms').words, {});
ok(clit.ok && clit.rows.length === 60 && clit.skipped.length === 0, 'Fill in the blank uses every literary term');
const ccf = S.cloze(V.get('confusables').words, {});
ok(!ccf.ok && ccf.skipped.length === 40, 'Fill in the blank leaves out every confusable card, and says so');
ok(/Fill in the blank leaves it out/.test(V.get('confusables').note || ''), 'the confusables pack says so in its note, as the affix pack does');
const crh = S.cloze(hsRoots, {});
ok(!crh.ok && crh.skipped.length === 25, 'the high-school roots are all listed as left out of Fill in the blank');
const cr7 = S.cloze(V.get('roots-7').words, {});
ok(!cr7.ok && cr7.skipped.length === 20, 'the grade 7 roots are all listed as left out of Fill in the blank');

console.log(failures ? `starters-logic: ${failures} of ${checks} checks FAILED` : `starters-logic: all ${checks} checks passed`);
process.exit(failures ? 1 : 0);
