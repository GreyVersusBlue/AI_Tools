/* Rubric Builder — starter template config.
   Each template is a plain data object: a label, an ordered list of
   performance levels ({label, points}), and an ordered list of criteria
   ({name, cells: [one description string per level, same order as levels]}).
   These are just editable starting points — the picker and renderer don't
   care how many levels or criteria a template has.

   Optional fields (WG14, v918):
   - `group`: the picker's <optgroup> label, one of GROUPS below. A template
     without one is filed under 'General' (the three original templates).
   - a criterion's `comments: [str]`: ready comments for that criterion's
     comment bank. Loading the template copies them (at most MAX_COMMENTS)
     into the new criterion's `commentBank`, the same field a teacher's own
     "+ Add to bank" writes, so scoring and saved rubrics need nothing new.
     The subject starters carry six per criterion: two praise, two next
     step, two reteach, in that order.
   The subject starters are written for grades 6-8 and hold no target-language
   text. test:rubric-templates holds the shape. */
(function (global) {
  'use strict';

  var TEMPLATES = [
    {
      key: 'four-point-standard',
      label: '4-Point Standard (Excellent / Good / Fair / Poor)',
      levels: [
        { label: 'Excellent', points: 4 },
        { label: 'Good', points: 3 },
        { label: 'Fair', points: 2 },
        { label: 'Poor', points: 1 }
      ],
      criteria: [
        {
          name: 'Content',
          cells: [
            'Thoroughly and clearly addresses the topic with strong, specific details and evidence.',
            'Addresses the topic with mostly relevant details and evidence.',
            'Partially addresses the topic; details are limited, vague, or off-topic.',
            'Does not address the topic or provides no relevant details.'
          ]
        },
        {
          name: 'Organization',
          cells: [
            'Ideas are logically sequenced with clear transitions and a strong introduction and conclusion.',
            'Ideas are generally organized with adequate transitions.',
            'Organization is inconsistent; transitions are weak or missing in places.',
            'Little to no organization; ideas are disconnected.'
          ]
        },
        {
          name: 'Mechanics (Grammar & Spelling)',
          cells: [
            'Virtually free of grammar, spelling, and punctuation errors.',
            'A few errors that do not interfere with meaning.',
            'Several errors that sometimes interfere with meaning.',
            'Frequent errors that make the writing difficult to understand.'
          ]
        }
      ]
    },
    {
      key: 'check-system',
      label: 'Check System (Check+ / Check / Check−)',
      levels: [
        { label: 'Check+', points: 2 },
        { label: 'Check', points: 1 },
        { label: 'Check−', points: 0 }
      ],
      criteria: [
        {
          name: 'Effort',
          cells: [
            'Went above and beyond what was asked.',
            'Met the basic expectations.',
            'Put in minimal effort.'
          ]
        },
        {
          name: 'Following Directions',
          cells: [
            'Followed all directions precisely.',
            'Followed most directions.',
            'Ignored or misunderstood most directions.'
          ]
        },
        {
          name: 'Preparedness',
          cells: [
            'Came fully prepared with all materials.',
            'Came prepared with most materials.',
            'Came unprepared.'
          ]
        }
      ]
    },
    {
      key: 'cer',
      label: 'Claim, Evidence, Reasoning (CER)',
      group: 'Science',
      levels: [
        { label: 'Exceeds', points: 4 },
        { label: 'Meets', points: 3 },
        { label: 'Approaching', points: 2 },
        { label: 'Beginning', points: 1 }
      ],
      criteria: [
        {
          name: 'Claim',
          cells: [
            'States a clear, accurate claim that fully answers the question and is precise enough to test against the evidence.',
            'States a clear, accurate claim that answers the question.',
            'States a claim that only partly answers the question or is partly inaccurate.',
            'Does not state a claim, or the claim does not answer the question.'
          ],
          comments: [
            'Your claim answers the question directly and accurately.',
            'Your claim is specific, so a reader knows exactly what you found.',
            'Make your claim more precise: name the variable and what happened to it.',
            'Start with a one-sentence claim before you give any evidence.',
            'Reread the question and check that your claim answers that exact question.',
            'A claim is your answer to the question; it is not a fact copied from the data.'
          ]
        },
        {
          name: 'Evidence',
          cells: [
            'Gives enough relevant, accurate data from the investigation, with numbers and units, to fully support the claim.',
            'Gives relevant, accurate data that supports the claim.',
            'Gives some data, but it is limited, partly inaccurate, or not clearly connected to the claim.',
            'Gives no data, or the data does not support the claim.'
          ],
          comments: [
            'You used specific data with units to back up your claim.',
            'You chose the evidence that best supports your claim.',
            'Add at least one more piece of data to make your support stronger.',
            'Include the numbers and units, not just "it went up."',
            'Evidence is data from the investigation, not opinion or what you think will happen.',
            'Evidence has to match your claim: choose data that directly shows what your claim says happened.'
          ]
        },
        {
          name: 'Reasoning',
          cells: [
            'Explains clearly why the evidence supports the claim, using a correct science idea to link every piece of evidence to the claim.',
            'Explains why the evidence supports the claim using a correct science idea.',
            'Restates the evidence or gives an explanation that is incomplete or partly incorrect.',
            'Gives no reasoning, or the reasoning does not connect the evidence to the claim.'
          ],
          comments: [
            'Your reasoning explains the science behind why the evidence supports your claim.',
            'You connected each piece of evidence back to your claim.',
            'Name the science idea that explains your results.',
            'Use a "because" sentence to show how your evidence supports your claim.',
            'Reasoning answers "why does this evidence support my claim?" and does more than repeat the data.',
            'Review the science idea from this unit, then use it to explain your evidence.'
          ]
        },
        {
          name: 'Scientific vocabulary',
          cells: [
            'Uses unit vocabulary accurately and often, in a way that makes the explanation more precise.',
            'Uses unit vocabulary accurately.',
            'Uses a few unit vocabulary words, with some used incorrectly.',
            'Uses little or no unit vocabulary, or uses it incorrectly.'
          ],
          comments: [
            'You used science vocabulary correctly throughout.',
            'Your word choice makes your explanation clear and precise.',
            'Replace everyday words like "stuff" with the science term from this unit.',
            'Add at least two vocabulary words from the word wall to your explanation.',
            'Check the meaning of each vocabulary word you used in your notes or the glossary.',
            'Look over the unit word list and practice using each word in a sentence.'
          ]
        }
      ]
    },
    {
      key: 'lab-report',
      label: 'Lab report',
      group: 'Science',
      levels: [
        { label: 'Exceeds', points: 4 },
        { label: 'Meets', points: 3 },
        { label: 'Approaching', points: 2 },
        { label: 'Beginning', points: 1 }
      ],
      criteria: [
        {
          name: 'Question and hypothesis',
          cells: [
            'States a testable question and a hypothesis that predicts how the independent variable will affect the dependent variable, with a reason.',
            'States a testable question and a hypothesis that makes a clear prediction.',
            'States a question or hypothesis that is unclear, not testable, or missing a prediction.',
            'The question and the hypothesis are both missing, or neither can be tested.'
          ],
          comments: [
            'Your question is testable and clearly names what you will change and measure.',
            'Your hypothesis gives a prediction and a reason for it.',
            'Write your hypothesis as "If... then... because..."',
            'Make your question testable by naming what you will change and what you will measure.',
            'A hypothesis is a prediction you can test; it needs to say what you expect to happen.',
            'Review independent and dependent variables, then rewrite your question using both.'
          ]
        },
        {
          name: 'Procedure',
          cells: [
            'Lists clear, numbered steps that someone else could repeat exactly, including materials, amounts, controlled variables and safety steps.',
            'Lists clear, numbered steps and materials that someone else could follow.',
            'Lists steps that are incomplete, out of order, or hard to repeat.',
            'The procedure is missing or cannot be followed.'
          ],
          comments: [
            'Someone else could repeat your experiment from these steps.',
            'You included amounts, materials and safety steps.',
            'Add exact amounts and units to each step.',
            'Name the variables you kept the same in every trial.',
            'A procedure is a recipe for your experiment: another person should be able to follow it step by step and get the same kind of results.',
            'A procedure needs enough detail to repeat; check that each step says what, how much and how.'
          ]
        },
        {
          name: 'Data, tables and graphs',
          cells: [
            'Data is complete and accurate in a labeled table with units, and shown in the right type of graph with a title and labeled axes.',
            'Data is in a labeled table with units and shown in a graph with labeled axes.',
            'Data is incomplete, or the table or graph is missing titles, labels or units.',
            'Data is missing or cannot be read.'
          ],
          comments: [
            'Your table is organized and every column has a label and unit.',
            'Your graph has a title, labeled axes and a clear scale.',
            'Add units to every column heading in your table.',
            'Give your graph a title and label both axes.',
            'Put the independent variable on the x-axis and the dependent variable on the y-axis.',
            'Use a line graph for data that changes over time or a bar graph to compare groups.'
          ]
        },
        {
          name: 'Analysis',
          cells: [
            'Describes the patterns and trends in the data accurately, uses specific numbers, and points out any unusual results or sources of error.',
            'Describes the main pattern or trend in the data using specific numbers.',
            'Describes the data in general terms without specific numbers, or misreads part of it.',
            'Does not analyze the data, or the analysis is incorrect.'
          ],
          comments: [
            'You described the trend accurately and backed it up with numbers.',
            'You noticed an unusual result and suggested why it happened.',
            'Quote specific numbers from your data when you describe the trend.',
            'Name one possible source of error and how it might have affected your results.',
            'Analysis means describing what the data shows; compare the trials to find the pattern.',
            'Look at your graph: is the line going up, going down or staying the same? Describe that.'
          ]
        },
        {
          name: 'Conclusion',
          cells: [
            'States whether the data supports the hypothesis, explains why using evidence, and suggests a next experiment or improvement.',
            'States whether the data supports the hypothesis and explains why using evidence.',
            'States whether the hypothesis was supported but gives little or no evidence.',
            'The conclusion is missing or does not refer to the hypothesis.'
          ],
          comments: [
            'Your conclusion clearly answers your question using your evidence.',
            'You suggested a useful next experiment.',
            'Say whether your data supports or does not support your hypothesis, and why.',
            'Suggest one way to improve the experiment if you did it again.',
            'A conclusion goes back to the hypothesis; restate it and say whether the data supports it.',
            'A hypothesis that is not supported is still a good result; explain what the data showed instead.'
          ]
        },
        {
          name: 'Conventions',
          cells: [
            'Report is complete with all sections, has almost no errors in spelling, grammar or punctuation, and uses correct units and symbols.',
            'Report has all sections and only a few errors that do not affect meaning.',
            'Report is missing a section or has errors that sometimes make it hard to understand.',
            'Report is missing several sections or has many errors that make it hard to understand.'
          ],
          comments: [
            'Your report is complete, neat and easy to read.',
            'You wrote units and symbols correctly throughout.',
            'Proofread for spelling and punctuation before you turn it in.',
            'Check that every section heading is there, in order.',
            'Use the lab report checklist to make sure no section is missing.',
            'Write units after every measurement, for example 25 mL or 3.5 cm.'
          ]
        }
      ]
    },
    {
      key: 'argumentative-essay',
      label: 'Argumentative essay',
      group: 'ELA',
      levels: [
        { label: 'Exceeds', points: 4 },
        { label: 'Meets', points: 3 },
        { label: 'Approaching', points: 2 },
        { label: 'Beginning', points: 1 }
      ],
      criteria: [
        {
          name: 'Claim',
          cells: [
            'States a clear, arguable claim that takes a precise position on the topic and sets up the whole essay.',
            'States a clear, arguable claim that takes a position on the topic.',
            'States a claim that is vague, hard to find, or not really arguable.',
            'Does not state a claim, or the claim is off topic.'
          ],
          comments: [
            'Your claim takes a clear position that someone could disagree with.',
            'Your claim previews the reasons the rest of the essay develops.',
            'Make your claim more specific about what you believe and why.',
            'Put your claim at the end of your introduction so the reader cannot miss it.',
            'A claim is an opinion you can argue for, not a fact everyone already agrees with.',
            'Turn the prompt into a question, then answer it in one sentence: that is your claim.'
          ]
        },
        {
          name: 'Evidence',
          cells: [
            'Supports the claim with strong, relevant evidence from credible sources, quoted or paraphrased accurately and cited.',
            'Supports the claim with relevant evidence from sources, with citations.',
            'Uses some evidence, but it is weak, not clearly related, or not cited.',
            'Uses little or no evidence to support the claim.'
          ],
          comments: [
            'Your evidence is relevant and comes from credible sources.',
            'You introduced and cited each quotation clearly.',
            'Add one more piece of evidence to support one of your reasons.',
            'Introduce each quotation with who said it or where it comes from.',
            'Evidence is facts, statistics, examples or quotations from a source, not your own opinion.',
            'Go back to the texts and highlight details that prove your claim.'
          ]
        },
        {
          name: 'Reasoning and analysis',
          cells: [
            'Explains clearly and in depth how each piece of evidence supports the claim, building a logical argument.',
            'Explains how the evidence supports the claim.',
            'Explanations are brief or mostly repeat the evidence.',
            'Gives no explanation of how the evidence supports the claim.'
          ],
          comments: [
            'You explained how each piece of evidence proves your point.',
            'Your analysis shows strong thinking about the evidence.',
            'After each quotation, add two sentences explaining what it shows.',
            'Use phrases such as "This shows that..." to connect evidence to your claim.',
            'Analysis explains why the evidence matters; it does more than summarize the quotation.',
            'Ask yourself "So what?" after each piece of evidence, and write the answer.'
          ]
        },
        {
          name: 'Counterclaim and rebuttal',
          cells: [
            'States a strong opposing view fairly and gives a convincing rebuttal supported by evidence.',
            'States an opposing view and gives a rebuttal.',
            'Mentions an opposing view but the rebuttal is missing or weak.',
            'Does not include a counterclaim.'
          ],
          comments: [
            'You stated the other side fairly before you answered it.',
            'Your rebuttal uses evidence to show why your side is stronger.',
            'Add evidence to your rebuttal to make it more convincing.',
            'Use a sentence starter such as "Some people argue..." to bring in the counterclaim.',
            'A counterclaim is the opposing side\'s argument; a rebuttal explains why your claim is still stronger.',
            'Think about who would disagree with you and what their best reason would be.'
          ]
        },
        {
          name: 'Organization',
          cells: [
            'Has an engaging introduction, body paragraphs in a logical order, smooth transitions, and a conclusion that strengthens the argument.',
            'Has an introduction, organized body paragraphs, transitions, and a conclusion.',
            'Organization is uneven: paragraphs or transitions are missing or out of order.',
            'Little or no organization; ideas are hard to follow.'
          ],
          comments: [
            'Your essay is easy to follow from start to finish.',
            'Your transitions connect your ideas smoothly.',
            'Start each body paragraph with a topic sentence that supports your claim.',
            'Make your conclusion restate your claim in a new way and leave the reader with a final thought.',
            'Each body paragraph should focus on one reason that supports your claim.',
            'Use the essay outline: introduction with claim, reasons with evidence, counterclaim, conclusion.'
          ]
        },
        {
          name: 'Conventions',
          cells: [
            'Uses a formal style, varied sentences, and correct grammar, spelling, capitalization and punctuation throughout.',
            'Uses a formal style with few errors that do not affect meaning.',
            'Has errors or informal language that sometimes make it hard to understand.',
            'Has many errors that make the essay hard to understand.'
          ],
          comments: [
            'Your writing is formal and almost free of errors.',
            'You varied your sentences to keep the reader interested.',
            'Read your essay aloud to catch missing words and run-on sentences.',
            'Replace informal words like "stuff" and "really" with precise ones.',
            'Avoid "I think" and "I feel"; state your points directly.',
            'Review comma rules for introductory phrases, then check each paragraph.'
          ]
        }
      ]
    },
    {
      key: 'oral-presentation',
      label: 'Oral presentation',
      group: 'Speaking',
      levels: [
        { label: 'Exceeds', points: 4 },
        { label: 'Meets', points: 3 },
        { label: 'Approaching', points: 2 },
        { label: 'Beginning', points: 1 }
      ],
      criteria: [
        {
          name: 'Content',
          cells: [
            'Shows a deep understanding of the topic with accurate, well-chosen facts, examples and details.',
            'Shows a clear understanding of the topic with accurate facts and details.',
            'Shows some understanding, but information is limited or partly inaccurate.',
            'Shows little understanding; information is missing or inaccurate.'
          ],
          comments: [
            'Your information was accurate and showed you know the topic well.',
            'Your examples made your main points easy to understand.',
            'Add a specific example or fact to support each main point.',
            'Check that every fact you present is accurate and comes from a reliable source.',
            'A main point is an idea you want the audience to remember, and details such as facts and examples prove it.',
            'Reread your notes and ask, for each fact, which main point it supports.'
          ]
        },
        {
          name: 'Organization',
          cells: [
            'Has a clear introduction, main points in a logical order, smooth transitions, and a strong conclusion.',
            'Has an introduction, main points in order, and a conclusion.',
            'Has some structure, but parts are missing or out of order.',
            'Hard to follow; there is no clear beginning, middle or end.'
          ],
          comments: [
            'Your presentation was easy to follow from beginning to end.',
            'Your introduction grabbed the audience\'s attention.',
            'Tell the audience your main points at the start so they know what is coming.',
            'Use transitions such as "next" and "another reason" between points.',
            'Plan your presentation with an outline: introduction, main points and conclusion.',
            'End with a conclusion that sums up your main points.'
          ]
        },
        {
          name: 'Delivery (voice, eye contact)',
          cells: [
            'Speaks clearly at a good pace and volume, makes eye contact with the whole audience, and uses notes only as a reminder.',
            'Speaks clearly and loudly enough, makes eye contact, and does not read most of the presentation from notes.',
            'Is sometimes hard to hear or understand, makes little eye contact, or reads much of the presentation from notes.',
            'Is hard to hear or understand, makes no eye contact, or reads the whole presentation from notes.'
          ],
          comments: [
            'You spoke clearly and loudly enough for everyone to hear.',
            'You made eye contact with the whole room.',
            'Slow down a little so the audience can follow every point.',
            'Look up from your notes and make eye contact with different parts of the room.',
            'Practice out loud at home so you need your notes less.',
            'Use note cards with key words only, not full sentences to read.'
          ]
        },
        {
          name: 'Visual aids',
          cells: [
            'Visual aids are neat, easy to read from the back of the room, and add important information to the presentation.',
            'Visual aids are neat, readable and support the presentation.',
            'Visual aids are hard to read, cluttered, or only loosely connected to the topic.',
            'No visual aids, or they distract from the presentation.'
          ],
          comments: [
            'Your visuals were clear and easy to read from the back of the room.',
            'Your visuals added information that helped the audience understand.',
            'Use bigger text and fewer words on each slide or poster.',
            'Explain each visual when you show it instead of letting it speak for itself.',
            'A visual aid should support what you say, not repeat every word of it.',
            'Choose one clear picture, chart or diagram for each main point.'
          ]
        },
        {
          name: 'Time and Q&A',
          cells: [
            'Stays within the time limit and answers audience questions accurately and with confidence.',
            'Stays close to the time limit and answers most questions accurately.',
            'Is noticeably over or under the time limit, or has trouble answering questions.',
            'Is far over or under the time limit, or does not answer questions.'
          ],
          comments: [
            'You finished right on time.',
            'You answered questions with confidence and accurate information.',
            'Time yourself while you practice so you finish within the limit.',
            'If you do not know an answer, say so and tell the audience how you would find out.',
            'Plan about how long each part will take, then practice with a timer.',
            'Think of two questions the audience might ask and prepare answers ahead of time.'
          ]
        }
      ]
    },
    {
      key: 'blank',
      label: 'Blank (default levels, no criteria)',
      levels: [
        { label: 'Excellent', points: 4 },
        { label: 'Good', points: 3 },
        { label: 'Fair', points: 2 },
        { label: 'Poor', points: 1 }
      ],
      criteria: []
    }
  ];

  // The picker's <optgroup>s, in this order; a group with no template is not shown.
  var GROUPS = ['General', 'Science', 'ELA', 'Speaking', 'Arts', 'PE', 'World language'];
  // A loaded template fills at most this many comments into a criterion's bank.
  var MAX_COMMENTS = 12;

  function groupOf(t) {
    return (t && GROUPS.indexOf(t.group) !== -1) ? t.group : 'General';
  }

  /** The picker's grouping: [{ label, templates }] in GROUPS order, empty
      groups left out, templates in TEMPLATES order within a group. */
  function grouped() {
    return GROUPS.map(function (g) {
      return { label: g, templates: TEMPLATES.filter(function (t) { return groupOf(t) === g; }) };
    }).filter(function (g) { return g.templates.length; });
  }

  /** A fresh copy of a criterion's starter comments for its comment bank:
      non-empty strings only, at most MAX_COMMENTS. */
  function commentsFor(criterion) {
    var list = (criterion && Array.isArray(criterion.comments)) ? criterion.comments : [];
    return list.filter(function (c) { return typeof c === 'string' && c.trim(); })
      .map(function (c) { return c.trim(); })
      .slice(0, MAX_COMMENTS);
  }

  function byKey(key) {
    for (var i = 0; i < TEMPLATES.length; i++) if (TEMPLATES[i].key === key) return TEMPLATES[i];
    return null;
  }

  global.RubricTemplates = {
    TEMPLATES: TEMPLATES, GROUPS: GROUPS, MAX_COMMENTS: MAX_COMMENTS,
    byKey: byKey, groupOf: groupOf, grouped: grouped, commentsFor: commentsFor
  };
})(typeof window !== 'undefined' ? window : global);
