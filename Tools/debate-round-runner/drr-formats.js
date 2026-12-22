/* drr-formats.js — the five round formats of 158 Debate & Speech Round Runner (WE04). `window.DrrFormats`.

   Data only. Every format is a CLASSROOM ADAPTATION of a familiar activity, shortened to fit a period; none of them is
   an official league rule set, and the page says so beside the format's name.

   A format is
     { id, name, short, adaptedFrom, blurb, topicLabel, sides, speakersPerSide, outline, prepSeconds, speeches | perSpeaker }

   sides            the names a round has: ['Aff','Neg'], the four corners, or [] for a format with no sides
   speakersPerSide  how many names the setup asks for under each side (the speech's `speaker` is an index into them)
   outline          the section labels of the speech-outline card a speaker writes on
   prepSeconds      each side's prep bank in seconds (0: this format has no prep bank, and the page shows no prep button)
   speeches         the order of a sided round, one entry per timed block:
                      { side, label, seconds, kind, speaker?, answers? }
                    side:   one of `sides`, or 'both' (a crossfire: one speaker from each team) or 'all' (everyone at once)
                    kind:   'speech' | 'cx' (cross-examination: `side` asks, `answers` answers) | 'crossfire' | 'confer' | 'move'
                            (a sideless round: 'think' | 'speech' | 'qa', and only 'speech' gets an outline card)
                    speaker: index into that side's names; for a 'both' block, the same index on each team (absent: all of them)
   perSpeaker       a sideless round repeats this list once for every speaker: [{ label, seconds, kind }] ('think' or 'speech')

   Times are seconds. A side that speaks the same total as the other, in the same order of turns, is checked by the suite
   (drr-core.test.mjs) and read by a second model before landing (see HISTORY, AI-457). */
(function (global) {
  'use strict';

  var FORMATS = [
    {
      id: 'ld',
      name: 'Classroom Lincoln-Douglas',
      short: 'One-on-one',
      adaptedFrom: 'one-on-one Lincoln-Douglas value debate',
      blurb: 'One student on each side argues a resolution about a value. The Affirmative speaks first and last, each side questions the other once, and each side has its own prep bank.',
      topicLabel: 'Resolution',
      outline: ['Opening claim', 'Reason 1 and its evidence', 'Reason 2 and its evidence', 'Answer to the other side', 'Closing line'],
      sides: ['Aff', 'Neg'],
      speakersPerSide: 1,
      prepSeconds: 180,
      speeches: [
        { side: 'Aff', label: 'Affirmative constructive', seconds: 240, kind: 'speech', speaker: 0 },
        { side: 'Neg', label: 'Neg questions Aff', seconds: 120, kind: 'cx', speaker: 0, answers: 'Aff' },
        { side: 'Neg', label: 'Negative constructive', seconds: 300, kind: 'speech', speaker: 0 },
        { side: 'Aff', label: 'Aff questions Neg', seconds: 120, kind: 'cx', speaker: 0, answers: 'Neg' },
        { side: 'Aff', label: 'First Affirmative rebuttal', seconds: 180, kind: 'speech', speaker: 0 },
        { side: 'Neg', label: 'Negative rebuttal', seconds: 240, kind: 'speech', speaker: 0 },
        { side: 'Aff', label: 'Second Affirmative rebuttal', seconds: 120, kind: 'speech', speaker: 0 }
      ]
    },
    {
      id: 'pf',
      name: 'Public-forum-lite',
      short: 'Two-on-two',
      adaptedFrom: 'two-on-two public forum debate',
      blurb: 'Two students on each team argue a resolution. Pro speaks first in every pair, each student gives two speeches, and there are three crossfires, the last one with all four speakers. Each team has its own prep bank.',
      topicLabel: 'Resolution',
      outline: ['Opening claim', 'Reason 1 and its evidence', 'Reason 2 and its evidence', 'Answer to the other side', 'Closing line'],
      sides: ['Pro', 'Con'],
      speakersPerSide: 2,
      prepSeconds: 120,
      speeches: [
        { side: 'Pro', label: 'Pro constructive', seconds: 180, kind: 'speech', speaker: 0 },
        { side: 'Con', label: 'Con constructive', seconds: 180, kind: 'speech', speaker: 0 },
        { side: 'both', label: 'Crossfire: first speakers', seconds: 120, kind: 'crossfire', speaker: 0 },
        { side: 'Pro', label: 'Pro rebuttal', seconds: 180, kind: 'speech', speaker: 1 },
        { side: 'Con', label: 'Con rebuttal', seconds: 180, kind: 'speech', speaker: 1 },
        { side: 'both', label: 'Crossfire: second speakers', seconds: 120, kind: 'crossfire', speaker: 1 },
        { side: 'Pro', label: 'Pro summary', seconds: 120, kind: 'speech', speaker: 0 },
        { side: 'Con', label: 'Con summary', seconds: 120, kind: 'speech', speaker: 0 },
        { side: 'both', label: 'Grand crossfire: all four', seconds: 120, kind: 'crossfire' },
        { side: 'Pro', label: 'Pro final focus', seconds: 60, kind: 'speech', speaker: 1 },
        { side: 'Con', label: 'Con final focus', seconds: 60, kind: 'speech', speaker: 1 }
      ]
    },
    {
      id: 'corners',
      name: 'Four-corners debate',
      short: 'Whole class',
      adaptedFrom: 'the four-corners discussion routine',
      blurb: 'Students stand in the corner that matches their view of a statement. Each corner confers, states its case, and answers another corner, then anyone who was persuaded may move. Nothing is counted and nobody is ranked.',
      topicLabel: 'Statement',
      outline: ['Opening claim', 'Reason 1 and its evidence', 'Reason 2 and its evidence', 'Answer to the other view', 'Closing line'],
      sides: ['Strongly agree', 'Agree', 'Disagree', 'Strongly disagree'],
      speakersPerSide: 1,
      prepSeconds: 0,
      speeches: [
        { side: 'all', label: 'Corners confer', seconds: 180, kind: 'confer' },
        { side: 'Strongly agree', label: 'States its case', seconds: 60, kind: 'speech', speaker: 0 },
        { side: 'Strongly disagree', label: 'States its case', seconds: 60, kind: 'speech', speaker: 0 },
        { side: 'Agree', label: 'States its case', seconds: 60, kind: 'speech', speaker: 0 },
        { side: 'Disagree', label: 'States its case', seconds: 60, kind: 'speech', speaker: 0 },
        { side: 'Strongly agree', label: 'Answers the other view', seconds: 45, kind: 'speech', speaker: 0 },
        { side: 'Strongly disagree', label: 'Answers the other view', seconds: 45, kind: 'speech', speaker: 0 },
        { side: 'Agree', label: 'Answers the other view', seconds: 45, kind: 'speech', speaker: 0 },
        { side: 'Disagree', label: 'Answers the other view', seconds: 45, kind: 'speech', speaker: 0 },
        { side: 'all', label: 'Move if you were persuaded', seconds: 60, kind: 'move' }
      ]
    },
    {
      id: 'impromptu',
      name: 'Impromptu speech',
      short: 'One speaker at a time',
      adaptedFrom: 'the impromptu speaking event',
      blurb: 'Each speaker gets a topic, thinks for one minute, and speaks for two. Speakers go in the order typed. There is no prep bank: the thinking minute is part of each turn.',
      topicLabel: 'Topic or prompt (optional)',
      outline: ['Opening line', 'Main point', 'Example or story', 'Closing line'],
      sides: [],
      speakersPerSide: 1,
      prepSeconds: 0,
      perSpeaker: [
        { label: 'Think time', seconds: 60, kind: 'think' },
        { label: 'Speech', seconds: 120, kind: 'speech' }
      ]
    },
    {
      id: 'pitch',
      name: 'Elevator pitch',
      short: 'One speaker at a time',
      adaptedFrom: 'the sixty-second elevator pitch',
      blurb: 'Each speaker pitches an idea, a book or a product in one minute, then takes questions from the class for thirty seconds.',
      topicLabel: 'The idea, book or product (optional)',
      outline: ['Hook', 'The problem', 'The idea', 'Why it matters', 'The ask'],
      sides: [],
      speakersPerSide: 1,
      prepSeconds: 0,
      perSpeaker: [
        { label: 'Pitch', seconds: 60, kind: 'speech' },
        { label: 'Questions from the class', seconds: 30, kind: 'qa' }
      ]
    }
  ];

  function byId(id) {
    for (var i = 0; i < FORMATS.length; i++) if (FORMATS[i].id === id) return FORMATS[i];
    return null;
  }

  global.DrrFormats = { FORMATS: FORMATS, byId: byId, DEFAULT_ID: 'pf' };
})(typeof window !== 'undefined' ? window : globalThis);
