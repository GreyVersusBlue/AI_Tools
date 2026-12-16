/* Rubric Builder — starter template config.
   Each template is a plain data object: a label, an ordered list of
   performance levels ({label, points}), and an ordered list of criteria
   ({name, cells: [one description string per level, same order as levels]}).
   These are just editable starting points — the picker and renderer don't
   care how many levels or criteria a template has.

   Optional fields (WG14, v920 and v922):
   - `group`: the picker's <optgroup> label, one of GROUPS below. A template
     without one is filed under 'General' (the three original templates).
   - a criterion's `comments: [str]`: ready comments for that criterion's
     comment bank. Loading the template copies them (at most MAX_COMMENTS)
     into the new criterion's `commentBank`, the same field a teacher's own
     "+ Add to bank" writes, so scoring and saved rubrics need nothing new.
     The subject starters, and since v922 the 4-Point Standard and the
     Check System too, carry six per criterion: two praise, two next step,
     two reteach, in that order.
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
          ],
          comments: [
            'Your details and evidence are strong and specific.',
            'You stayed focused on the topic the whole way through.',
            'Add a specific detail or example to support each main point.',
            'Cut any sentence that does not connect to the topic.',
            'Reread the prompt, underline what it asks you to do, and check that your work does it.',
            'Details and evidence are the facts, examples and quotations that support your main ideas.'
          ]
        },
        {
          name: 'Organization',
          cells: [
            'Ideas are logically sequenced with clear transitions and a strong introduction and conclusion.',
            'Ideas are generally organized with adequate transitions.',
            'Organization is inconsistent; transitions are weak or missing in places.',
            'Little to no organization; ideas are disconnected.'
          ],
          comments: [
            'Your ideas flow in a logical order.',
            'Your introduction and conclusion frame your work well.',
            'Add transitions such as "first," "also" and "as a result" between ideas.',
            'Start each paragraph with a sentence that tells what it is about.',
            'Plan with an outline before you write: beginning, middle and end.',
            'A paragraph holds one main idea; group the sentences about the same idea together.'
          ]
        },
        {
          name: 'Mechanics (Grammar & Spelling)',
          cells: [
            'Virtually free of grammar, spelling, and punctuation errors.',
            'A few errors that do not interfere with meaning.',
            'Several errors that sometimes interfere with meaning.',
            'Frequent errors that make the writing difficult to understand.'
          ],
          comments: [
            'Your writing is almost free of errors.',
            'Your spelling and punctuation make your work easy to read.',
            'Read your work aloud to catch missing words and errors.',
            'Check that every sentence starts with a capital letter and ends with punctuation.',
            'Mechanics are the rules for capitals, punctuation and spelling that make writing easy to read; review them on the editing checklist.',
            'Review the spelling and punctuation rules from class, then find one rule you missed in your own work.'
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
          ],
          comments: [
            'You put real effort into this.',
            'You went beyond what was asked.',
            'Push yourself to add one more detail or step next time.',
            'Look over your work before you turn it in to make sure it is your best.',
            'Effort means using your time to do your best work, not just to finish.',
            'Strong work finishes every part and shows real thinking; compare your work with an example and notice what the example has that yours does not.'
          ]
        },
        {
          name: 'Following Directions',
          cells: [
            'Followed all directions precisely.',
            'Followed most directions.',
            'Ignored or misunderstood most directions.'
          ],
          comments: [
            'You followed every direction.',
            'You read the directions carefully before you started.',
            'Check off each direction as you complete it.',
            'Reread the directions before you turn in your work.',
            'Underline the action words in the directions; they tell you what to do.',
            'Directions tell you exactly what to do and how to show it; put them in your own words before you begin so you know what is being asked.'
          ]
        },
        {
          name: 'Preparedness',
          cells: [
            'Came fully prepared with all materials.',
            'Came prepared with most materials.',
            'Came unprepared.'
          ],
          comments: [
            'You came ready with all your materials.',
            'You were ready to start right away.',
            'Pack your bag the night before with everything on the list.',
            'Check the board or agenda for what to bring.',
            'Go over the class materials list and think about why each item is needed for class.',
            'Being prepared means having your materials, your homework and your attention ready when class starts.'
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
            'Uses some unit vocabulary correctly, but misuses a few terms or uses everyday words where a science term is needed.',
            'Uses little or no unit vocabulary, or most of the terms used are incorrect.'
          ],
          comments: [
            'You used science vocabulary correctly throughout.',
            'Your word choice makes your explanation clear and precise.',
            'Replace everyday words like "stuff" with the science term from this unit.',
            'Add at least two vocabulary words from the word wall to your explanation.',
            'Check the meaning of each vocabulary word you used in your notes or the glossary.',
            'A science term has one exact meaning that an everyday word does not; match each term to its meaning before you use it.'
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
            'A lab report usually has the same sections in the same order: question and hypothesis, procedure, data, analysis, conclusion.',
            'A number without a unit is incomplete: 25 could mean 25 mL or 25 g, so the unit is part of the measurement.'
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
            'Formal style means no slang or texting language, and stating points directly instead of starting with "I think."',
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
            'A conclusion tells the audience you are finishing and repeats your main points in a few words so they remember them.'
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
            'Good delivery means the audience can hear you, keep up with your speed and feel you are talking to them, not reading to them.',
            'Notes are a reminder, not a script: a few key words on a card remind you what to say while your eyes stay on the audience.'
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
      key: 'group-project',
      label: 'Group project',
      group: 'General',
      levels: [
        { label: 'Exceeds', points: 4 },
        { label: 'Meets', points: 3 },
        { label: 'Approaching', points: 2 },
        { label: 'Beginning', points: 1 }
      ],
      criteria: [
        {
          name: 'Contribution',
          cells: [
            'Completes every assigned task fully and on time, contributes ideas often, and helps the group beyond the assigned role.',
            'Completes every assigned task and contributes ideas to the group.',
            'Completes only some assigned tasks, or contributes ideas only when asked.',
            'Completes few or none of the assigned tasks and rarely contributes ideas.'
          ],
          comments: [
            'You did your share of the work and more.',
            'Your ideas moved the project forward.',
            'Offer at least one idea at every group meeting.',
            'When your task is done, ask the group what you can take on next.',
            'In a group, each member is responsible for their own tasks; the group cannot finish if one part is missing.',
            'Contributing means doing your assigned part and sharing ideas, not just being there.'
          ]
        },
        {
          name: 'Collaboration',
          cells: [
            'Listens to and builds on others\' ideas, shares the work fairly, and helps the group settle disagreements respectfully.',
            'Listens to others, shares ideas respectfully, and works well with the group.',
            'Sometimes works with others, but may take over, drift off task, or argue in unhelpful ways.',
            'Rarely works with the group; ignores or interrupts others, or works alone.'
          ],
          comments: [
            'You listened carefully and built on your group members\' ideas.',
            'You helped your group settle a disagreement respectfully.',
            'Invite quieter group members to share their ideas.',
            'When you disagree, explain your reason and then ask for theirs.',
            'Good collaboration means everyone is heard: take turns speaking and listening.',
            'Reread the group norms and choose one to focus on at the next meeting.'
          ]
        },
        {
          name: 'Quality of product',
          cells: [
            'The final product is complete, accurate and carefully finished, and goes beyond the assignment\'s requirements.',
            'The final product is complete and accurate and meets all of the assignment\'s requirements.',
            'The final product is missing some requirements or has several errors.',
            'The final product is unfinished or does not meet most of the requirements.'
          ],
          comments: [
            'Your group\'s product is accurate, complete and carefully finished.',
            'Your product goes beyond what the assignment asked for.',
            'Check the final product against the requirements list before you turn it in.',
            'Ask another group to review your work, then fix what they find.',
            'Meeting requirements means every part the assignment asks for is there; the assignment sheet is the list to measure your product against.',
            'Quality means accurate and complete first: check facts and finish every part before adding decoration.'
          ]
        },
        {
          name: 'Time management',
          cells: [
            'Uses class time well, meets every deadline, and helps the group plan and stay on schedule.',
            'Uses class time well and meets deadlines.',
            'Sometimes wastes class time or misses a deadline, which slows the group down.',
            'Is often off task and misses deadlines, so the group cannot finish on time.'
          ],
          comments: [
            'You used class time well and met every deadline.',
            'You helped your group plan the work and stay on schedule.',
            'Set a goal at the start of each work session and check it at the end.',
            'Write the due date for each of your tasks in your planner.',
            'Break a big project into small tasks and give each one its own due date.',
            'A group checklist or calendar shows what is due and who is doing it; check it at the start of every session.'
          ]
        }
      ]
    },
    {
      key: 'art-critique',
      label: 'Art critique (describe, analyze, interpret, judge)',
      group: 'Arts',
      levels: [
        { label: 'Exceeds', points: 4 },
        { label: 'Meets', points: 3 },
        { label: 'Approaching', points: 2 },
        { label: 'Beginning', points: 1 }
      ],
      criteria: [
        {
          name: 'Describe',
          cells: [
            'Describes the subject, objects, colors, shapes and materials in thorough, specific detail, without giving opinions.',
            'Describes what is seen in the artwork in specific detail, without giving opinions.',
            'Describes some of what is seen, with few details, or mixes in opinions.',
            'Gives little or no description of what is seen.'
          ],
          comments: [
            'You noticed details that many viewers would miss.',
            'You described only what you see and saved your opinions for later.',
            'Describe the background and edges of the artwork, not just the center.',
            'Name the materials or medium the artist used.',
            'Describing means listing what you see, such as people, objects, colors and shapes, before deciding what it means.',
            'Save words like "beautiful" or "boring" for the Judge step; they are opinions, not description.'
          ]
        },
        {
          name: 'Analyze',
          cells: [
            'Explains in detail how the artist uses the elements of art and principles of design, such as color, line, balance and emphasis, and how they work together.',
            'Explains how the artist uses several elements of art and principles of design.',
            'Names one or two elements or principles but does not explain how they are used.',
            'Does not discuss the elements of art or the principles of design.'
          ],
          comments: [
            'You explained how the artist used color and line to lead the viewer\'s eye.',
            'You showed how the elements and principles work together.',
            'Explain where the emphasis is and how the artist created it.',
            'Explain how the artist created balance in the composition.',
            'Analyzing means explaining how the artwork is put together: which elements and principles the artist used, and where.',
            'Review the elements of art (line, shape, form, color, value, texture, space) and find each one in the artwork.'
          ]
        },
        {
          name: 'Interpret',
          cells: [
            'Gives a thoughtful interpretation of the artwork\'s meaning, mood or message, supported by several specific details from the artwork.',
            'Gives an interpretation of the artwork\'s meaning or mood, supported by details from the artwork.',
            'Gives an interpretation with little support, or one that does not fit the details of the artwork.',
            'Does not interpret the artwork\'s meaning or mood.'
          ],
          comments: [
            'Your interpretation is thoughtful and backed up by details from the artwork.',
            'You explained how the colors and setting create the mood.',
            'Point to a specific detail in the artwork that supports your interpretation.',
            'Reread the title and the date, and say how they change the meaning.',
            'Interpreting means explaining what the artwork means or how it makes a viewer feel, and why.',
            'Use your description and analysis as evidence, for example: "The dark colors suggest..."'
          ]
        },
        {
          name: 'Judge with reasons',
          cells: [
            'Makes a clear judgment about how successful the artwork is and supports it with several specific reasons drawn from the earlier steps.',
            'Makes a clear judgment about how successful the artwork is and supports it with reasons.',
            'Gives an opinion with weak or general reasons, such as "I like it."',
            'Gives no judgment, or gives an opinion with no reasons.'
          ],
          comments: [
            'Your judgment is supported by strong, specific reasons.',
            'You judged how well the artwork works, not only whether you like it.',
            'Add one more reason that refers back to your analysis.',
            'Explain whether the artist achieved what you think they set out to do.',
            'Judging means deciding whether the artwork succeeds and explaining why, using what you found in the first three steps.',
            'Liking an artwork and judging it are different: give reasons someone else could check by looking at the artwork.'
          ]
        },
        {
          name: 'Art vocabulary',
          cells: [
            'Uses art vocabulary accurately and often throughout the critique, which makes the writing precise.',
            'Uses art vocabulary accurately in most of the critique.',
            'Uses a few art vocabulary words, sometimes incorrectly, and often falls back on everyday words.',
            'Uses little or no art vocabulary.'
          ],
          comments: [
            'You used art vocabulary accurately throughout.',
            'Your precise art terms make the critique clear.',
            'Replace a general word like "nice" with an art term such as "contrast" or "texture."',
            'Use at least three terms from the elements and principles list.',
            'Write a definition of each term on the elements and principles chart in your own words.',
            'Check each art term you used against its definition to be sure it fits.'
          ]
        }
      ]
    },
    {
      key: 'pe-skill-performance',
      label: 'PE skill performance',
      group: 'PE',
      levels: [
        { label: 'Exceeds', points: 4 },
        { label: 'Meets', points: 3 },
        { label: 'Approaching', points: 2 },
        { label: 'Beginning', points: 1 }
      ],
      criteria: [
        {
          name: 'Skill technique (cues)',
          cells: [
            'Performs the skill with all of the critical cues, correctly and with control, almost every time.',
            'Performs the skill with most of the critical cues correctly.',
            'Performs the skill with some of the critical cues; technique often breaks down.',
            'Performs the skill with few or none of the critical cues.'
          ],
          comments: [
            'Your technique shows every critical cue.',
            'You performed the skill with control, time after time.',
            'Focus on the one cue you miss most often while you practice.',
            'Slow the skill down, get every cue right, then build up speed.',
            'Critical cues are the key steps of a skill; say each one out loud as you practice it.',
            'Watch the demonstration again, then practice one cue at a time.'
          ]
        },
        {
          name: 'Application in game play',
          cells: [
            'Uses the skill correctly and at the right moments during game play, and makes good choices about when and how to use it.',
            'Uses the skill correctly during game play most of the time.',
            'Uses the skill in game play only sometimes, or technique breaks down under pressure.',
            'Rarely uses the skill in game play.'
          ],
          comments: [
            'You used the skill at the right moment in the game.',
            'Your technique held up even under game pressure.',
            'Look for chances to use the skill during the game, not just in drills.',
            'Before you act, take a second to choose the best option.',
            'Practice the skill in a small-sided game, where you get more chances to use it.',
            'A skill in a game uses the same cues as in practice; think of one cue before each play.'
          ]
        },
        {
          name: 'Effort and participation',
          cells: [
            'Participates fully in every activity, works hard the whole time, and encourages others to do the same.',
            'Participates in every activity and works hard most of the time.',
            'Participates in some activities, or works hard only part of the time.',
            'Rarely participates, or puts in little effort.'
          ],
          comments: [
            'You gave full effort from warm-up to cool-down.',
            'Your energy encourages your classmates.',
            'Keep your effort up through the whole activity, not just the start.',
            'Set a personal goal for today\'s class and check it at the end.',
            'Participating means being ready on time and active in every part of class.',
            'Effort is about trying your best, not being the best; focus on your own improvement.'
          ]
        },
        {
          name: 'Sportsmanship and safety',
          cells: [
            'Always plays fairly, respects teammates and opponents, follows the rules and safety procedures, and helps others do the same.',
            'Plays fairly, respects others, and follows the rules and safety procedures.',
            'Sometimes argues, ignores a rule or safety procedure, or needs reminders.',
            'Often plays unfairly, disrespects others, or ignores safety procedures.'
          ],
          comments: [
            'You showed respect to teammates and opponents, win or lose.',
            'You followed every safety rule and helped others stay safe.',
            'Congratulate the other team at the end of every game.',
            'Accept the calls without arguing, even when you disagree.',
            'Review the class safety rules and explain why each one matters.',
            'Good sportsmanship means playing fair, respecting others and following the rules, whether you win or lose.'
          ]
        }
      ]
    },
    {
      key: 'wl-speaking',
      label: 'World language speaking (novice)',
      group: 'World language',
      levels: [
        { label: 'Exceeds', points: 4 },
        { label: 'Meets', points: 3 },
        { label: 'Approaching', points: 2 },
        { label: 'Beginning', points: 1 }
      ],
      criteria: [
        {
          name: 'Comprehensibility',
          cells: [
            'Is understood easily by a patient listener, with little or no need to repeat or rephrase.',
            'Is understood by a patient listener, with only occasional need to repeat or rephrase.',
            'Is understood only in part; the listener often has to guess or ask for repetition.',
            'Is very hard to understand, even for a patient listener.'
          ],
          comments: [
            'Your message was easy to understand.',
            'When you were not understood, you found another way to say it.',
            'Use short, simple sentences to keep your message clear.',
            'If you are missing a word, describe it with words you know.',
            'Practice your answer with a partner, then ask them to tell you in English what you said.',
            'Getting your message across comes first: keep it simple before you add detail.'
          ]
        },
        {
          name: 'Vocabulary range',
          cells: [
            'Uses a wide range of unit vocabulary, plus words from earlier units, accurately and appropriately.',
            'Uses unit vocabulary accurately and appropriately for the task.',
            'Uses a small range of words, repeats the same ones, or sometimes switches to English.',
            'Uses very few words in the language, or relies mostly on English.'
          ],
          comments: [
            'You used a wide range of words from this unit.',
            'You brought back words from earlier units.',
            'Add a describing word, such as a color, size or opinion, to each sentence.',
            'Aim to use three new unit words in your next speaking task.',
            'Review the unit vocabulary with flashcards before the next speaking task.',
            'Sort the unit words by topic so you can find them quickly while you speak.'
          ]
        },
        {
          name: 'Grammar accuracy',
          cells: [
            'Uses the unit\'s grammar structures accurately, with few errors even in longer sentences.',
            'Uses the unit\'s grammar structures with some errors that do not get in the way of meaning.',
            'Makes frequent grammar errors that sometimes get in the way of meaning.',
            'Makes grammar errors that get in the way of meaning most of the time.'
          ],
          comments: [
            'Your verb forms were accurate throughout.',
            'You used this unit\'s grammar correctly, even in longer sentences.',
            'Check that each verb form matches its subject.',
            'Record yourself, listen back, and fix one grammar pattern.',
            'Review the grammar notes for this unit and practice with the model sentences.',
            'Work on one structure at a time, such as verb endings, until it comes naturally.'
          ]
        },
        {
          name: 'Fluency',
          cells: [
            'Speaks smoothly with few pauses, links ideas into sentences, and keeps the conversation going.',
            'Speaks with some pauses and hesitation but keeps the message going.',
            'Speaks with frequent pauses and restarts that break up the message.',
            'Speaks in single words with long pauses, or cannot continue without help.'
          ],
          comments: [
            'You spoke smoothly and kept the conversation going.',
            'You linked your ideas into full sentences.',
            'Use connecting words for "and," "but" and "because" to link your ideas.',
            'Practice your answers aloud a few times before you speak.',
            'Learn a few phrases in the language to use while you think, instead of stopping.',
            'Start with short phrases you know well, then add one new word at a time.'
          ]
        },
        {
          name: 'Pronunciation',
          cells: [
            'Pronounces almost all words clearly and accurately; pronunciation never gets in the way of meaning.',
            'Pronounces most words accurately; a few errors do not get in the way of meaning.',
            'Mispronounces many words, which sometimes gets in the way of meaning.',
            'Mispronounces so many words that the message is very hard to understand.'
          ],
          comments: [
            'Your pronunciation was clear and accurate.',
            'You paid attention to the sounds that are different from English.',
            'Listen to the audio for each new word and repeat it before you use it.',
            'Record yourself and compare it with the model.',
            'Go back over the sound chart for this language and practice the sounds that are new to you, slowly at first.',
            'Each language has its own sounds; English letters do not always stand for the same sounds in another language.'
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
