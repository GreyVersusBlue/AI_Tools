/* cer-model.js — the record and the paragraph of 111 CER / Argument Paragraph
   Builder (E16, AI-158). Publishes window.CerParagraph. Pure: no storage, no
   DOM. Load cer-stems.js first.

   A paragraph record is
     { name, question, claim, evidence: [{ text, source }], reasoning,
       counterclaim, rebuttal,
       stems: { claim, evidence, reasoning, counterclaim, rebuttal } }
   with at most MAX_EVIDENCE (3) pieces of evidence. A stem is the full text of
   one of CerStems.STEMS[kind], or '' for no stem.

   normalize() is the one gate every record passes, from storage or from a
   share link: unknown fields are dropped, every value becomes a string cut to
   its limit, evidence is cut to three, and a stem that is not in the list
   becomes ''.

   build(record) returns { parts, text }: `parts` is the paragraph's sentences
   in order (claim, each piece of evidence, reasoning, counterclaim, rebuttal),
   empty ones skipped, each { kind, group, label, n, stem, sentence }; `text`
   is the sentences joined by single spaces. The question is not a sentence of
   the paragraph: the page shows it above.

   A sentence is the stem without its " ..." and then the writer's text with
   its first letter made lower-case, unless the first word looks like a name
   (lowerFirst() lists the signs: "I", NASA, Dr. Lee, Maya's, New York) or
   starts with a quote mark. A lone name with none of those signs ("Maya
   said") is lowered, the one case the rule gets wrong: put "(no stem)" on
   that part. The spec's rule and the second model's alternative (a list of
   openers) are weighed in HISTORY.md, AI-158.
   With no stem, the first letter is made a capital. A source is put in
   brackets before the full stop. A sentence with no end mark gets a full stop.

   SAMPLE is invented, and says so in its name and question; its numbers are
   made up (HISTORY.md, AI-158). */
(function (global) {
  'use strict';

  var S = global.CerStems;
  var MAX_EVIDENCE = 3;
  var MAX_TEXT = 1500;
  var KINDS = ['claim', 'reasoning', 'counterclaim', 'rebuttal'];

  function str(v, max) {
    if (v === null || v === undefined) return '';
    if (typeof v !== 'string' && typeof v !== 'number') return '';
    return String(v).slice(0, max || MAX_TEXT);
  }
  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }

  function blankEvidence() { return { text: '', source: '' }; }
  function defaultStems() {
    var out = {};
    S.STEM_KINDS.forEach(function (k) { out[k] = S.STEMS[k][0]; });
    return out;
  }
  function blankDoc(name) {
    return {
      name: str(name, 80) || 'New paragraph',
      question: '', claim: '', evidence: [blankEvidence()], reasoning: '', counterclaim: '', rebuttal: '',
      stems: defaultStems()
    };
  }

  function normalize(o, name) {
    var d = blankDoc(name || (isObj(o) ? o.name : ''));
    if (!isObj(o)) return d;
    d.question = str(o.question, 400);
    KINDS.forEach(function (k) { d[k] = str(o[k]); });
    d.evidence = (Array.isArray(o.evidence) ? o.evidence : []).slice(0, MAX_EVIDENCE).map(function (e) {
      var out = blankEvidence();
      if (isObj(e)) { out.text = str(e.text); out.source = str(e.source, 200); }
      else if (typeof e === 'string') out.text = str(e);
      return out;
    });
    var st = isObj(o.stems) ? o.stems : null;
    if (st) S.STEM_KINDS.forEach(function (k) { d.stems[k] = S.isStem(k, st[k]) ? st[k] : ''; });
    return d;
  }

  /* True when nothing has been written: the sample bar's test. Stems alone do
     not count, since every new paragraph has them. */
  function isEmpty(d) {
    if (!d) return true;
    if (d.question.trim()) return false;
    if (KINDS.some(function (k) { return d[k].trim(); })) return false;
    return d.evidence.every(function (e) { return !e.text.trim() && !e.source.trim(); });
  }

  /* After a stem the first letter is lowered, unless the first word looks
     like a name: "I" (and I'm), a word with a capital inside it (NASA,
     McKay), a title with a full stop (Dr. Lee), a possessive (Maya's class),
     or a capital word followed by another (New York, Ms Ortiz). */
  function lowerFirst(t) {
    var m = /^([A-Za-z][A-Za-z'’-]*)(\.?)(\s+(\S+))?/.exec(t);
    if (!m) return t;
    var w = m[1];
    if (!/^[A-Z]/.test(w)) return t;
    if (w === 'I' || /^I['’]/.test(w)) return t;
    if (/[A-Z]/.test(w.slice(1))) return t;
    if (m[2]) return t;
    if (/['’]s$/.test(w)) return t;
    if (m[4] && /^[A-Z][a-z]/.test(m[4])) return t;
    return t.charAt(0).toLowerCase() + t.slice(1);
  }
  function upperFirst(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  /* One sentence: a stem (or none), the writer's text and an optional source. */
  function sentence(stem, text, source) {
    var t = str(text).trim().replace(/\s+/g, ' ');
    if (!t) return '';
    var s;
    var lead = str(stem).replace(/\s*\.\.\.\s*$/, '').trim();
    if (lead) s = lead + ' ' + lowerFirst(t);
    else s = upperFirst(t);
    var src = str(source).trim().replace(/\s+/g, ' ');
    if (src) {
      var end = /([.!?])$/.exec(s);
      s = (end ? s.slice(0, -1) : s) + ' (' + src + ')' + (end ? end[1] : '.');
    }
    if (!/[.!?]["'”’)\]]*$/.test(s)) s += '.';
    return s;
  }

  function build(rec) {
    var d = normalize(rec, rec && rec.name);
    var parts = [];
    function add(kind, n, stem, text, source) {
      var s = sentence(stem, text, source);
      if (!s) return;
      var p = S.part(kind);
      parts.push({ kind: kind, group: p.group, label: p.label + (n ? ' ' + n : ''), n: n, stem: stem, sentence: s });
    }
    add('claim', 0, d.stems.claim, d.claim);
    var filled = d.evidence.filter(function (e) { return e.text.trim(); });
    filled.forEach(function (e, i) {
      var stem = d.stems.evidence;
      if (i > 0) stem = stem ? S.MORE_EVIDENCE[i - 1] : '';
      add('evidence', filled.length > 1 ? i + 1 : 0, stem, e.text, e.source);
    });
    add('reasoning', 0, d.stems.reasoning, d.reasoning);
    add('counterclaim', 0, d.stems.counterclaim, d.counterclaim);
    add('rebuttal', 0, d.stems.rebuttal, d.rebuttal);
    return { parts: parts, text: parts.map(function (p) { return p.sentence; }).join(' ') };
  }

  var SAMPLE = {
    name: 'Sample: a later start (made up)',
    question: 'Should our school day start later? (a made-up example)',
    claim: 'Our school day should start later.',
    evidence: [
      { text: 'In a survey of 120 eighth graders at our school, 84 said they feel tired during first period.', source: 'a made-up survey' },
      { text: 'Doctors recommend that teenagers sleep eight to ten hours a night.', source: 'American Academy of Sleep Medicine' }
    ],
    reasoning: 'If most students are tired in first period and teenagers need eight to ten hours of sleep, a later start would give them more time to sleep and help them pay attention in class.',
    counterclaim: 'A later start would make after-school sports end too late.',
    rebuttal: 'Practices could be shorter, so students would still get home at a reasonable hour.',
    stems: {
      claim: 'I argue that ...',
      evidence: 'For example, ...',
      reasoning: 'This matters because ...',
      counterclaim: 'Some people might argue that ...',
      rebuttal: 'However, ...'
    }
  };

  global.CerParagraph = {
    MAX_EVIDENCE: MAX_EVIDENCE,
    blankDoc: blankDoc,
    blankEvidence: blankEvidence,
    normalize: normalize,
    isEmpty: isEmpty,
    sentence: sentence,
    build: build,
    sample: function () { return normalize(JSON.parse(JSON.stringify(SAMPLE)), SAMPLE.name); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
