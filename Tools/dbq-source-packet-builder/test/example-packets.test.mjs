// example-packets.test.mjs — the data of 056's example packets (H07, AI-179).
//
//   node Tools/dbq-source-packet-builder/test/example-packets.test.mjs
//
// Pure Node, no browser. Holds dbq-examples.js to the rules the spec sets:
// at least three sources a packet, each 60 to 140 words by CedgReadability's
// own count (the count the page shows), a context, an essay prompt, a
// question per source, no empty citation, and every citation saying which
// kind of source it is: a verbatim excerpt ("verbatim") or an original
// composite ("Written for this packet"). An omission inside an excerpt is
// written "..." and nothing else. The excerpts themselves were checked word
// for word against their public-domain texts when they were written (the
// sources are listed in HISTORY.md, AI-179); this suite pins the words so a
// later edit cannot change a quotation silently.

import { createRequire } from 'node:module';
import crypto from 'node:crypto';

const require = createRequire(import.meta.url);
require('../../current-events-discussion-guide-generator/cedg-readability.js');
require('../dbq-examples.js');
const R = globalThis.CedgReadability;
const { packets } = globalThis.DbqExamples;

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) passed++; else { failed++; console.log('  FAIL ' + label); } };
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('056 example packets: data rules');

// The word counts the page shows, frozen. A change here is a change to a
// quotation or a composite, and needs the HISTORY note that says why.
const WORDS = {
  revolution: [93, 137, 113, 106],
  westward: [126, 124, 119, 134]
};
eq(packets.map(p => p.key).join(','), 'revolution,westward', 'two packets this session, in menu order');
const keys = new Set();
for (const p of packets) {
  ok(!keys.has(p.key), `${p.key}: key is unique`); keys.add(p.key);
  ok(!!p.label && !!p.title, `${p.key}: has a label and a title`);
  ok(p.context && p.context.trim().length > 80, `${p.key}: has a context paragraph`);
  ok(p.essayPrompt && p.essayPrompt.trim().length > 40, `${p.key}: has an essay prompt`);
  ok(p.sources.length >= 3, `${p.key}: at least three sources`);
  p.sources.forEach((s, i) => {
    const tag = `${p.key} source ${'ABCD'[i]} (${s.title})`;
    const a = R.analyze(s.text);
    ok(a.words >= 60 && a.words <= 140, `${tag}: 60 to 140 words (got ${a.words})`);
    eq(a.words, WORDS[p.key][i], `${tag}: word count matches the frozen count`);
    ok(a.enough, `${tag}: long enough for a reading estimate`);
    ok(!!s.title.trim(), `${tag}: has a title`);
    ok(!!s.citation.trim(), `${tag}: citation is not empty`);
    ok(!!s.question.trim() && /\?$/.test(s.question.trim()), `${tag}: one question, ending in "?"`);
    const verbatim = /verbatim/.test(s.citation);
    const composite = /Written for this packet/.test(s.citation);
    ok(verbatim !== composite, `${tag}: citation says exactly one of "verbatim" or "Written for this packet"`);
    if (composite) ok(/not a real document/.test(s.citation), `${tag}: a composite says it is not a real document`);
    if (verbatim && /\.\.\./.test(s.text)) ok(/omissions marked/.test(s.citation), `${tag}: an excerpt with cuts says omissions are marked`);
    ok(!/…/.test(s.text), `${tag}: omissions are written "...", not the ellipsis character`);
    ok(/\d{4}/.test(s.citation), `${tag}: citation has a year`);
  });
}

// Each packet: the composites are the minority; the spec's packets are
// three excerpts and one composite (Revolution) and four excerpts (Westward).
const kinds = p => p.sources.map(s => /verbatim/.test(s.citation) ? 'V' : 'C').join('');
eq(kinds(packets[0]), 'VVCV', 'Revolution: three excerpts and one composite');
eq(kinds(packets[1]), 'VVVV', 'Westward: four excerpts');

// The texts, pinned by hash: an excerpt is a quotation. `--print` lists the
// hashes for a deliberate edit, which also needs its HISTORY note.
const sha = t => crypto.createHash('sha256').update(t, 'utf8').digest('hex').slice(0, 16);
const TEXT_SHA_ALL = {
  revolution: ['b79c950da446ab99', 'd77b2b6d8090c108', '1d5bdf9c3b9adab9', 'c2682538ad3f97a7'],
  westward: ['d22003c98c9ad7a9', '833c7b19daf49342', '4684aa8d4da778e4', 'e294bfeaf4992aef']
};
for (const p of packets) {
  p.sources.forEach((s, i) => {
    const want = TEXT_SHA_ALL[p.key] && TEXT_SHA_ALL[p.key][i];
    if (process.argv.includes('--print')) console.log(p.key, i, sha(s.text));
    else eq(sha(s.text), want, `${p.key} source ${'ABCD'[i]}: text unchanged`);
  });
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
