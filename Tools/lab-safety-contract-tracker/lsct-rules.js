/* lsct-rules.js — the ready "Lab Safety Rules" document for 013. `window.LabRules`.

   Improvement list S26 (2026-12-05). Twelve middle-school lab rules, each
   with the key of a hazard picture in _shared/safety-symbols.js
   (`SafetySymbols`). `none` means no picture fits the rule: 013 prints an
   empty space of the icon's size there, not SafetySymbols' plain box (that
   box means "equipment" on 074's labels). The spec asked for an `eyewash`
   picture on rule 5; SafetySymbols has no such key, so rule 5 is `none`
   until one is drawn there.

   The rules are a starting point. 013 copies them into a document the
   teacher can edit, reorder and delete from, and the editor says to adapt
   them to the school's chemical hygiene plan before printing. Nothing here is stored:
   a document that has been given rules carries its own copy.

   API (pure, no DOM, no storage):
     LabRules.RULES        the twelve, frozen, as { symbol, text }
     LabRules.copy()       a fresh, unfrozen copy of the twelve, for a document
     LabRules.DOC_LABEL    'Lab Safety Rules'
     LabRules.DOC_BODY     the sentence printed above the signature lines
     LabRules.ADAPT_NOTE   the line 013 shows the teacher beside the rules editor

   Plain global script; also `module.exports` for the Node suite
   (`npm run test:lab-rules`). */
(function (root) {
  'use strict';

  var RULES = [
    { symbol: 'eyeprotect', text: 'Wear safety goggles whenever chemicals, heat or glassware are in use.' },
    { symbol: 'none', text: 'Tie back long hair, secure loose clothing and jewelry, and wear closed-toe shoes.' },
    { symbol: 'none', text: 'Never eat, drink or chew gum in the lab, and never taste anything.' },
    { symbol: 'none', text: 'Follow your teacher’s directions, and do not start until you are told to.' },
    { symbol: 'eyewash', text: 'Know where the eyewash, fire extinguisher, first-aid kit and exits are, and never block them.' },
    { symbol: 'none', text: 'Tell your teacher right away about any spill, breakage or injury, however small.' },
    { symbol: 'none', text: 'Walk, never run, and keep walkways and your work area clear; bags go under desks, not in the aisle.' },
    { symbol: 'hot', text: 'Use heat and flames only as directed, and never leave them unattended.' },
    { symbol: 'none', text: 'Smell a chemical only when told to, by gently wafting the vapor toward your nose.' },
    { symbol: 'sharp', text: 'Handle glassware and sharp tools with care, and never pick up broken glass with your hands; tell your teacher.' },
    { symbol: 'none', text: 'Clean up your station and wash your hands with soap and water after every lab.' },
    { symbol: 'electrical', text: 'Keep water and wet hands away from electrical cords and outlets, and report any damaged cord.' }
  ];
  RULES.forEach(Object.freeze);
  Object.freeze(RULES);

  function copy() {
    return RULES.map(function (r) { return { symbol: r.symbol, text: r.text }; });
  }

  var api = {
    RULES: RULES,
    copy: copy,
    DOC_LABEL: 'Lab Safety Rules',
    DOC_BODY: 'I have read and understand these rules and will follow them.',
    ADAPT_NOTE: 'Review these rules and adapt them to your school’s chemical hygiene plan before you print them.'
  };
  root.LabRules = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
