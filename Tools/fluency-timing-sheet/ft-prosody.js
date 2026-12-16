/* ft-prosody.js — FtProsody, the four-level prosody scale of 092 Fluency Timing Sheet (WE11 part B).

   Data, no DOM, no storage. Four dimensions of expressive reading (phrasing, smoothness, pace,
   expression), four levels each, one line per level, written for this page (original wording; it follows
   the idea of a multidimensional fluency scale, not any published rubric's text). A level is a number
   from 1 to 4 that the teacher ticks while listening; it is never added up, never named "on level" or
   "below", and never compared with a norm: the teacher decides what it means (the spec's "Do not").

     FtProsody.dimensions()   [{ id, label, ask, levels: [{ level: 1..4, text }] }], in this order:
                              phrasing, smoothness, pace, expression (copies, safe to change)
     FtProsody.get(id)        one dimension, or null
     FtProsody.ids()          ['phrasing', 'smoothness', 'pace', 'expression'] */
(function (root) {
  'use strict';

  var DIMS = [
    { id: 'phrasing', label: 'Phrasing', ask: 'Are words grouped into meaningful phrases?', levels: [
      'Reads one word at a time, with little grouping.',
      'Reads in short, choppy bursts, often breaking phrases in the wrong places.',
      'Reads mostly in meaningful phrases; some groups are still split or run together.',
      'Reads in meaningful phrases and pauses where the punctuation calls for it.'
    ] },
    { id: 'smoothness', label: 'Smoothness', ask: 'How often does the reader stop, repeat or restart?', levels: [
      'Stops often, repeats words and pauses at length to sound things out.',
      'Pauses or repeats in several places; some words take a second try.',
      'Hesitates a few times but recovers from most quickly.',
      'Reads smoothly; any self-correction is brief and does not break the flow.'
    ] },
    { id: 'pace', label: 'Pace', ask: 'Does the speed fit the text?', levels: [
      'Reads far too slowly, or races, from start to finish.',
      'Too slow or too fast for most of the passage, or lurches between the two.',
      'Mostly steady, with a few stretches that drag or rush.',
      'Keeps a steady, natural speed that suits the passage.'
    ] },
    { id: 'expression', label: 'Expression', ask: 'Does the voice carry the meaning?', levels: [
      'Flat; reads as if working through a list of words.',
      'Some change in voice, but it does not match what the text means.',
      'The voice follows the meaning in places, such as questions or dialogue.',
      'The voice carries the meaning throughout, including questions, emphasis and dialogue.'
    ] }
  ];

  function copy(d) {
    return { id: d.id, label: d.label, ask: d.ask, levels: d.levels.map(function (t, i) { return { level: i + 1, text: t }; }) };
  }
  function dimensions() { return DIMS.map(copy); }
  function get(id) {
    for (var i = 0; i < DIMS.length; i++) if (DIMS[i].id === id) return copy(DIMS[i]);
    return null;
  }
  function ids() { return DIMS.map(function (d) { return d.id; }); }

  root.FtProsody = { dimensions: dimensions, get: get, ids: ids };
})(typeof window !== 'undefined' ? window : globalThis);
