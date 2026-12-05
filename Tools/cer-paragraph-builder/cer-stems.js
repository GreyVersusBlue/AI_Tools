/* cer-stems.js — the sentence stems and part labels of 111 CER / Argument
   Paragraph Builder (E16, AI-158). Publishes window.CerStems. Pure data: no
   storage, no DOM.

   STEMS holds five stems for each of the five parts a stem can open (claim,
   evidence, reasoning, counterclaim, rebuttal): 25 in all. Every stem begins a
   spoken or written sentence, has exactly one blank, and ends with " ..."; the
   blank is where the writer's own words go, so CerParagraph.build() drops the
   " ..." and puts the text there. The spec's "This shows that ... because ..."
   had two blanks; it became "This evidence shows that ..." so every stem has
   one place to write (HISTORY.md, AI-158).

   MORE_EVIDENCE is what opens a second and a third piece of evidence when the
   first one has a stem ("Also, ...", "In addition, ..."), so a paragraph does
   not say "For example," three times.

   PARTS is the six boxes in order. `group` is the colour and border family:
   claim, evidence, reasoning, counter (the counterclaim and the rebuttal share
   it); the question has none. `hint` is the line under each box on screen and
   on the blank organizer. Every word here was checked by a second model
   (HISTORY.md, AI-158). */
(function (global) {
  'use strict';

  var STEMS = {
    claim: [
      'My claim is that ...',
      'I believe that ...',
      'My position is that ...',
      'I argue that ...',
      'After reading, I conclude that ...'
    ],
    evidence: [
      'For example, ...',
      'According to the text, ...',
      'One piece of evidence is that ...',
      'The data show that ...',
      'In the article, the author states that ...'
    ],
    reasoning: [
      'This evidence shows that ...',
      'This matters because ...',
      'This supports my claim because ...',
      'This means that ...',
      'This connects to my claim because ...'
    ],
    counterclaim: [
      'Some people might argue that ...',
      'A different view is that ...',
      'Critics may say that ...',
      'It could be argued that ...',
      'One objection is that ...'
    ],
    rebuttal: [
      'However, ...',
      'Even so, ...',
      'That view overlooks the fact that ...',
      'Still, ...',
      'This objection does not hold up because ...'
    ]
  };

  var MORE_EVIDENCE = ['Also, ...', 'In addition, ...'];

  var PARTS = [
    { key: 'question', label: 'Question', group: '', hint: 'The question the paragraph answers.' },
    { key: 'claim', label: 'Claim', group: 'claim', hint: 'Your answer to the question, in one sentence.' },
    { key: 'evidence', label: 'Evidence', group: 'evidence', hint: 'A fact, quote or number that supports the claim, and where it came from.' },
    { key: 'reasoning', label: 'Reasoning', group: 'reasoning', hint: 'How the evidence supports the claim.' },
    { key: 'counterclaim', label: 'Counterclaim', group: 'counter', hint: 'A reasonable view that disagrees with your claim.' },
    { key: 'rebuttal', label: 'Rebuttal', group: 'counter', hint: 'Why your claim still holds up against that view.' }
  ];

  /* The four colour families, in the order the legend shows them, with the
     border style that tells them apart in greyscale. */
  var GROUPS = [
    { key: 'claim', label: 'Claim', border: 'solid' },
    { key: 'evidence', label: 'Evidence', border: 'double' },
    { key: 'reasoning', label: 'Reasoning', border: 'dashed' },
    { key: 'counter', label: 'Counterclaim and rebuttal', border: 'dotted' }
  ];

  var STEM_KINDS = ['claim', 'evidence', 'reasoning', 'counterclaim', 'rebuttal'];

  function part(key) {
    for (var i = 0; i < PARTS.length; i++) if (PARTS[i].key === key) return PARTS[i];
    return null;
  }
  function isStem(kind, text) {
    return !!STEMS[kind] && STEMS[kind].indexOf(text) > -1;
  }

  global.CerStems = {
    STEMS: STEMS,
    MORE_EVIDENCE: MORE_EVIDENCE,
    PARTS: PARTS,
    GROUPS: GROUPS,
    STEM_KINDS: STEM_KINDS,
    part: part,
    isStem: isStem
  };
})(typeof window !== 'undefined' ? window : globalThis);
