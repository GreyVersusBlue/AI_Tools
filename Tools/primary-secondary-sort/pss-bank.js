/* pss-bank.js — the sources 094 Primary vs Secondary Source Sort ships with
   (H20, AI-117, 2026-12-03), and the pure helpers that pick and order them.
   `window.PssBank`.

     PssBank.items          34 records, { id, text, answer, why, topic }
                            answer is 'primary', 'secondary' or 'depends'
     PssBank.TOPICS         [{ id, label }] in the order the menu shows them
     PssBank.ANSWERS        { primary: 'Primary', secondary: 'Secondary', depends: 'It depends' }
     PssBank.select({ topic, depends })   the items a run uses, bank order
     PssBank.order(list, rng)             a shuffled copy (Fisher-Yates from the end)
     PssBank.run({ topic, depends, seed }, rngOf)
                            select, then order with rngOf(seed): what both the
                            projector and the printed sheets use, so one seed
                            gives one order on both

   NO RECORD IS EVER STORED OR CHANGED. The page keeps only the teacher's
   choices (topic, the depends cards, the seed) in pss_settings_v1.

   The four "depends" cards are there because a document type is not always
   one or the other (the spec's "Do not"): whether a source is primary turns
   on the question being asked of it. Every other card is the usual
   middle-school reading: made at the time by someone there is primary; made
   later from other sources is secondary.

   Dated items were checked against the record by a second model before this
   shipped (HISTORY.md, AI-117). An undated "a soldier", "a teenager", "a 2004
   biography" is a made-up example of its kind, not a particular document.

   Plain global script; the Node suite runs it in a vm. */
(function (global) {
  'use strict';

  var TOPICS = [
    { id: 'colonial', label: 'Colonies and the Revolution' },
    { id: 'nineteenth', label: 'The 1800s' },
    { id: 'modern', label: '1900 to today' },
    { id: 'civil-rights', label: 'Civil rights' },
    { id: 'ancient', label: 'Ancient and medieval' }
  ];

  var ANSWERS = { primary: 'Primary', secondary: 'Secondary', depends: 'It depends' };

  var items = [
    // ---- primary (15) ----
    { id: 'p01', topic: 'colonial', answer: 'primary',
      text: 'A letter a soldier wrote to his family from Valley Forge in 1778.',
      why: 'Written at the time by someone who was there.' },
    { id: 'p02', topic: 'modern', answer: 'primary',
      text: 'A photograph of a farm in the Dust Bowl, taken in 1936.',
      why: 'Taken at the time, by someone standing on that farm.' },
    { id: 'p03', topic: 'colonial', answer: 'primary',
      text: 'The text of the Declaration of Independence, adopted in 1776.',
      why: 'The document itself, written by the people making the decision.' },
    { id: 'p04', topic: 'modern', answer: 'primary',
      text: 'A diary a teenager kept in London during the Blitz in 1940.',
      why: 'Written day by day by someone living through the bombing.' },
    { id: 'p05', topic: 'modern', answer: 'primary',
      text: 'A newspaper front page from December 8, 1941, reporting the attack on Pearl Harbor the day before.',
      why: 'Printed as the news broke, before anyone knew how the war would go.' },
    { id: 'p06', topic: 'colonial', answer: 'primary',
      text: 'The "Join, or Die" cartoon Benjamin Franklin printed in the Pennsylvania Gazette in 1754.',
      why: 'Made and printed at the time, to persuade the colonists who saw it.' },
    { id: 'p07', topic: 'civil-rights', answer: 'primary',
      text: 'A recording of the speeches given at the March on Washington in 1963.',
      why: 'The speakers’ own voices, recorded as they spoke.' },
    { id: 'p08', topic: 'nineteenth', answer: 'primary',
      text: 'A page from the 1850 United States census.',
      why: 'Filled in at the time by census takers who visited each household.' },
    { id: 'p09', topic: 'civil-rights', answer: 'primary',
      text: 'An interview recorded in 1995 with a person who marched for civil rights in the 1960s.',
      why: 'A participant’s own words, though recorded years later, so memory matters.' },
    { id: 'p10', topic: 'ancient', answer: 'primary',
      text: 'A coin minted during the reign of the emperor Augustus.',
      why: 'An object made and used at the time.' },
    { id: 'p11', topic: 'colonial', answer: 'primary',
      text: 'The Treaty of Paris, signed in 1783, which ended the American Revolution.',
      why: 'The agreement itself, written and signed by the people who made it.' },
    { id: 'p12', topic: 'modern', answer: 'primary',
      text: 'A poster hung in a factory in 1943, urging workers to help win the war.',
      why: 'Made at the time, for the workers who saw it.' },
    { id: 'p13', topic: 'civil-rights', answer: 'primary',
      text: 'The Supreme Court’s opinion in Brown v. Board of Education (1954).',
      why: 'The court’s decision in its own words.' },
    { id: 'p14', topic: 'nineteenth', answer: 'primary',
      text: 'Abraham Lincoln’s Gettysburg Address (1863).',
      why: 'Lincoln’s own words, given at the time.' },
    { id: 'p15', topic: 'colonial', answer: 'primary',
      text: 'The map of Virginia that John Smith published in 1612.',
      why: 'Drawn at the time by someone who explored the land.' },

    // ---- secondary (15) ----
    { id: 's01', topic: 'colonial', answer: 'secondary',
      text: 'Your textbook’s chapter on the American Revolution.',
      why: 'Written long afterward by authors who studied other sources.' },
    { id: 's02', topic: 'modern', answer: 'secondary',
      text: 'A documentary about the Dust Bowl, made in 2015.',
      why: 'Made decades later, from older photographs, films and interviews.' },
    { id: 's03', topic: 'colonial', answer: 'secondary',
      text: 'An encyclopedia article about the Declaration of Independence.',
      why: 'A summary written later by people who studied the document.' },
    { id: 's04', topic: 'nineteenth', answer: 'secondary',
      text: 'A biography of Harriet Tubman, published in 2004.',
      why: 'Written long after her life, from letters, records and other books.' },
    { id: 's05', topic: 'modern', answer: 'secondary',
      text: 'A magazine article from 2021 explaining why Japan attacked Pearl Harbor.',
      why: 'Written eighty years later, explaining the event from other sources.' },
    { id: 's06', topic: 'colonial', answer: 'secondary',
      text: 'A paragraph on a museum’s website describing the "Join, or Die" cartoon.',
      why: 'Written today about a cartoon made long ago.' },
    { id: 's07', topic: 'civil-rights', answer: 'secondary',
      text: 'A student’s essay comparing two civil rights speeches.',
      why: 'Written later by someone studying the speeches, not giving them.' },
    { id: 's08', topic: 'nineteenth', answer: 'secondary',
      text: 'A chart in a 2020 book, made from old census numbers.',
      why: 'Built later from primary records by someone who was not there.' },
    { id: 's09', topic: 'ancient', answer: 'secondary',
      text: 'A podcast episode from 2024 about the Roman Republic.',
      why: 'Made more than two thousand years later, from what historians have found.' },
    { id: 's10', topic: 'ancient', answer: 'secondary',
      text: 'A drawing in a textbook of a coin from the reign of Augustus.',
      why: 'A copy made later; the coin itself is the primary source.' },
    { id: 's11', topic: 'colonial', answer: 'secondary',
      text: 'A newspaper editorial from 2003 about the effects of the 1783 Treaty of Paris.',
      why: 'An opinion written more than two hundred years later.' },
    { id: 's12', topic: 'modern', answer: 'secondary',
      text: 'An article on a historian’s website about posters made during World War II.',
      why: 'Written later by someone studying the posters.' },
    { id: 's13', topic: 'civil-rights', answer: 'secondary',
      text: 'A law-review article from 1994 about the Brown v. Board of Education decision.',
      why: 'Written forty years later, analyzing the decision.' },
    { id: 's14', topic: 'nineteenth', answer: 'secondary',
      text: 'A picture book about Abraham Lincoln, published in 2010.',
      why: 'Written for readers today, long after Lincoln lived.' },
    { id: 's15', topic: 'colonial', answer: 'secondary',
      text: 'A page in a modern atlas showing the English colonies as they were in 1700.',
      why: 'Drawn today from old maps and records.' },

    // ---- it depends (4) ----
    { id: 'd01', topic: 'modern', answer: 'depends',
      text: 'A newspaper story about a protest, written the same day by a reporter who was there.',
      why: 'It turns on your question. For what the reporter saw, it is a primary source, and it stays one years from now. For the parts the reporter only heard from others, it passes on secondhand news, so for those it is secondary.' },
    { id: 'd02', topic: 'nineteenth', answer: 'depends',
      text: 'A textbook that reprints a letter written in 1863.',
      why: 'The textbook is secondary, but the letter printed inside it is a primary source.' },
    { id: 'd03', topic: 'ancient', answer: 'depends',
      text: 'A movie made today that is set in ancient Rome.',
      why: 'For learning about Rome it is not a primary source: it was made long after, and it mixes facts with a made-up story. It is a primary source only for how people today imagine Rome.' },
    { id: 'd04', topic: 'ancient', answer: 'depends',
      text: 'A history museum’s full-size replica of a Viking ship.',
      why: 'It turns on your question. For learning about the Vikings, the replica is secondary, built long after from what we know. For learning how museums today rebuild and show the past, it is a primary source.' }
  ];

  function topicOk(id) { return TOPICS.some(function (t) { return t.id === id; }); }

  /** The items a run uses, in bank order. `topic` '' or unknown is every topic. */
  function select(opts) {
    opts = opts || {};
    var topic = topicOk(opts.topic) ? opts.topic : '';
    return items.filter(function (it) {
      if (it.answer === 'depends' && !opts.depends) return false;
      return !topic || it.topic === topic;
    });
  }

  /** A shuffled copy of `list`: Fisher-Yates from the end, j = floor(rng() * (i + 1)). */
  function order(list, rng) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /** The run for a set of choices: selected, then shuffled by rngOf(seed). */
  function run(opts, rngOf) {
    opts = opts || {};
    return order(select(opts), rngOf(opts.seed));
  }

  global.PssBank = {
    items: items,
    TOPICS: TOPICS,
    ANSWERS: ANSWERS,
    select: select,
    order: order,
    run: run
  };

  /* The question bank's read-only set "094" (WH02, 2026-12-14). A no-op on 094's
     own page, which does not load _shared/question-bank.js. The 'depends' cards
     are not one-answer questions and are left out. */
  function bankQuestions() {
    var label = {};
    TOPICS.forEach(function (t) { label[t.id] = t.label; });
    return items.filter(function (it) { return it.answer !== 'depends'; }).map(function (it) {
      return { id: it.id, prompt: it.text + ' Primary or secondary source?', answer: ANSWERS[it.answer] + '. ' + it.why, unit: label[it.topic] };
    });
  }
  global.PssBank.bankQuestions = bankQuestions;

  if (global.QuestionBank && global.QuestionBank.registerSet) {
    global.QuestionBank.registerSet({
      id: '094', title: 'Primary or secondary? (094)', source: '094 Primary vs Secondary Source Sort',
      note: 'Is this source primary or secondary? The cards that depend on the question asked are left out.',
      questions: bankQuestions()
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
