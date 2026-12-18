// starters.test.mjs — 052's starter lists (cffb-starters.js, WG16): pure Node, no browser.
//
//   node Tools/cognates-false-friends-builder/test/starters.test.mjs
//
// For each of the five languages: 50 true cognates, 20 false friends and 10 partial cognates;
// no word twice across the three lists; every field filled; every false friend's note starts
// 'Actually means "..."' (which is what the worksheets read); every partial has a note; the
// examples the page shipped before WG16 still come first, in their old order; and each list
// makes all three worksheets. Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const shim = {};
new Function('globalThis', fs.readFileSync(path.join(dir, '..', 'cffb-starters.js'), 'utf8'))(shim);
new Function('globalThis', fs.readFileSync(path.join(dir, '..', 'cffb-worksheets.js'), 'utf8'))(shim);
const S = shim.CffbStarters, W = shim.CffbWorksheets;

let failures = 0, checks = 0;
function ok(cond, msg) { checks++; if (!cond) { failures++; console.error('FAIL: ' + msg); } }
function eq(a, b, msg) { ok(JSON.stringify(a) === JSON.stringify(b), msg + ' — got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)); }

// The page's inline TEMPLATES before WG16, frozen: these must stay the first rows.
const OLD = {
  spanish: { lang: 'Spanish', c: ['actor', 'hospital', 'animal', 'color', 'familia', 'música'], f: ['embarazada', 'librería', 'éxito', 'sopa', 'realizar'] },
  french: { lang: 'French', c: ['animal', 'important', 'nation', 'musique', 'télévision'], f: ['attendre', 'librairie', 'pain', 'coin', 'sensible'] },
  german: { lang: 'German', c: ['Hotel', 'Radio', 'Musik', 'Familie', 'Kaffee', 'Universität'], f: ['bekommen', 'Gift', 'Rat', 'also', 'aktuell'] },
  italian: { lang: 'Italian', c: ['animale', 'importante', 'musica', 'nazione', 'televisione'], f: ['parenti', 'libreria', 'camera', 'fattoria', 'magazzino'] },
  portuguese: { lang: 'Portuguese', c: ['animal', 'importante', 'música', 'nação', 'televisão'], f: ['pretender', 'livraria', 'puxar', 'esquisito', 'novela'] }
};
const filled = v => typeof v === 'string' && v.trim() === v && v.length > 0;

eq(S.KEYS, ['spanish', 'french', 'german', 'italian', 'portuguese', 'blank'], 'the select’s six values, in order');
for (const key of Object.keys(OLD)) {
  const t = S.get(key);
  ok(!!t, key + ' exists');
  eq(t.lang, OLD[key].lang, key + ': language name');
  eq(t.cognates.length, 50, key + ': 50 true cognates');
  eq(t.falseFriends.length, 20, key + ': 20 false friends');
  eq(t.partials.length, 10, key + ': 10 partial cognates');
  ok(t.cognates.every(r => r.length === 2 && r.every(filled)), key + ': every cognate has a word and its English');
  ok(t.falseFriends.every(r => r.length === 3 && r.every(filled)), key + ': every false friend has a word, a look-alike and a note');
  ok(t.partials.every(r => r.length === 3 && r.every(filled)), key + ': every partial has a word, a shared meaning and a note');
  const bad = t.falseFriends.filter(r => !/^Actually means "[^"]+"/.test(r[2]));
  eq(bad.map(r => r[0]), [], key + ': every false friend’s note starts Actually means "…"');
  ok(t.falseFriends.every(r => W.meaningOf({ actual: r[2] }).length > 0), key + ': the worksheets can read every false friend’s meaning');
  const words = [...t.cognates, ...t.falseFriends, ...t.partials].map(r => r[0].toLocaleLowerCase());
  eq(words.filter((w, i) => words.indexOf(w) !== i), [], key + ': no word twice across the three lists');
  eq(t.cognates.slice(0, OLD[key].c.length).map(r => r[0]), OLD[key].c, key + ': the old cognate examples come first, in order');
  eq(t.falseFriends.slice(0, OLD[key].f.length).map(r => r[0]), OLD[key].f, key + ': the old false-friend examples come first, in order');
  // each list makes every worksheet kind, and the trap sheet has its Partly box
  const state = {
    lang: t.lang,
    cognates: t.cognates.map(r => ({ target: r[0], english: r[1] })),
    falseFriends: t.falseFriends.map(r => ({ target: r[0], looksLike: r[1], actual: r[2] })),
    partials: t.partials.map(r => ({ target: r[0], english: r[1], note: r[2] }))
  };
  for (const kind of W.KINDS) {
    const m = W.model(state, kind, 'A');
    ok(m.ok, key + ': makes a ' + kind + ' worksheet');
  }
  const trap = W.model(state, 'trap', 'A');
  eq(trap.rows.filter(r => r.answer === 'partial').length, 10, key + ': ten Partly answers on the trap key');
  ok(trap.partly === true, key + ': the trap sheet has a Partly box');
}
const blank = S.get('blank');
eq([blank.cognates, blank.falseFriends, blank.partials], [[['', '']], [['', '', '']], []], 'blank is one empty cognate row, one empty false friend, no partials');
eq(S.get('klingon'), null, 'an unknown key is null');

console.log(`${checks - failures}/${checks} checks passed`);
process.exit(failures ? 1 : 0);
