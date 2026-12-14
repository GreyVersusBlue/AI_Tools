/* cc-data.js — the content 118 Constitution & Amendments Cards ships with
   (H19, AI-180, 2026-12-05). `window.CcData`. Pure data; no function here
   touches storage or the page.

     CcData.AMENDMENTS   27 records, { n, year, name, short, plain, bor, quote? }
                         n 1 to 27 in order (never reordered); year is the
                         year the amendment was ratified; bor is true for the
                         Bill of Rights (1 to 10); plain is one sentence at
                         about a grade-7 reading level. The Second Amendment
                         has quote: true and its plain field is its own words,
                         in full: what it protects is argued about in courts
                         and in politics, so this tool does not paraphrase it
                         and gives it no scenario.
     CcData.TEXTS        3 records, { id, title, year, words, plain? }: the
                         Preamble and the First and Second Amendments in their
                         own words (public domain; the National Archives
                         transcription of the Constitution and the Bill of
                         Rights, spelling and capitals as ratified).
     CcData.SCENARIOS    24 records, { id, text, answer, why }: a situation,
                         the amendment number it turns on, and a one-line
                         reason. No scenario names a court case or a
                         question courts are still arguing over.
     CcData.SCOPES       [{ id, label, ns }] in menu order: the Bill of Rights
                         (1 to 10), rights and voting (1 to 10, 13, 14, 15,
                         19, 24, 26), all 27.

   Ratification years and every scenario's answer were checked by a second
   model against the National Archives' text before this shipped (HISTORY.md,
   AI-180). The 27th Amendment was proposed in 1789 and ratified in 1992. */
(function (global) {
  'use strict';

  var SECOND_WORDS = 'A well regulated Militia, being necessary to the security of a free State, the right of the people to keep and bear Arms, shall not be infringed.';

  var AMENDMENTS = [
    { n: 1, year: 1791, bor: true, name: 'First Amendment', short: 'Religion, speech, press, assembly, petition',
      plain: 'Congress cannot set up a national religion or block free worship, free speech, a free press, peaceful gatherings, or asking the government to fix a problem.' },
    { n: 2, year: 1791, bor: true, name: 'Second Amendment', short: 'Keep and bear arms', quote: true,
      plain: SECOND_WORDS },
    { n: 3, year: 1791, bor: true, name: 'Third Amendment', short: 'Housing soldiers',
      plain: 'In peacetime, soldiers cannot be housed in your home without your permission, and in wartime only in a way set by law.' },
    { n: 4, year: 1791, bor: true, name: 'Fourth Amendment', short: 'Searches and seizures',
      plain: 'Police need a good reason, and usually a judge’s warrant, before they search you or your home or take your things.' },
    { n: 5, year: 1791, bor: true, name: 'Fifth Amendment', short: 'Rights of a person accused',
      plain: 'You cannot be forced to be a witness against yourself, be tried twice for the same crime, or lose life, liberty or property without fair legal steps.' },
    { n: 6, year: 1791, bor: true, name: 'Sixth Amendment', short: 'A fair, speedy trial',
      plain: 'A person accused of a crime has the right to a quick, public trial by a fair jury, to hear the charges, to question witnesses, and to have a lawyer.' },
    { n: 7, year: 1791, bor: true, name: 'Seventh Amendment', short: 'Juries in lawsuits',
      plain: 'In a federal lawsuit over more than twenty dollars, either side can ask for a jury trial.' },
    { n: 8, year: 1791, bor: true, name: 'Eighth Amendment', short: 'Bail, fines and punishment',
      plain: 'Bail and fines cannot be too high, and punishments cannot be cruel and unusual.' },
    { n: 9, year: 1791, bor: true, name: 'Ninth Amendment', short: 'Rights the people keep',
      plain: 'Listing some rights in the Constitution does not mean the people have no other rights.' },
    { n: 10, year: 1791, bor: true, name: 'Tenth Amendment', short: 'Powers the states keep',
      plain: 'Powers the Constitution does not give the national government, and does not forbid to the states, belong to the states or to the people.' },
    { n: 11, year: 1795, bor: false, name: 'Eleventh Amendment', short: 'Lawsuits against a state',
      plain: 'Federal courts cannot hear a lawsuit against a state brought by a citizen of another state or of another country.' },
    { n: 12, year: 1804, bor: false, name: 'Twelfth Amendment', short: 'Electing the president and vice president',
      plain: 'Electors cast one vote for president and a separate vote for vice president.' },
    { n: 13, year: 1865, bor: false, name: 'Thirteenth Amendment', short: 'Slavery ended',
      plain: 'Slavery and forced labor are banned everywhere in the United States, except as punishment for a crime.' },
    { n: 14, year: 1868, bor: false, name: 'Fourteenth Amendment', short: 'Citizenship and equal protection',
      plain: 'People born or naturalized in the United States and “subject to the jurisdiction thereof” are citizens, and no state can deny any person fair legal steps or equal protection of the laws.' },
    { n: 15, year: 1870, bor: false, name: 'Fifteenth Amendment', short: 'Voting and race',
      plain: 'No citizen can be denied the vote because of race, color, or having once been enslaved.' },
    { n: 16, year: 1913, bor: false, name: 'Sixteenth Amendment', short: 'Income tax',
      plain: 'Congress can tax people’s incomes without dividing the tax among the states by population.' },
    { n: 17, year: 1913, bor: false, name: 'Seventeenth Amendment', short: 'Senators chosen by voters',
      plain: 'The voters of each state elect their U.S. senators directly, instead of the state legislature choosing them.' },
    { n: 18, year: 1919, bor: false, name: 'Eighteenth Amendment', short: 'Prohibition',
      plain: 'Making, selling or transporting alcoholic drinks was banned nationwide (the 21st Amendment repealed this in 1933).' },
    { n: 19, year: 1920, bor: false, name: 'Nineteenth Amendment', short: 'Women’s right to vote',
      plain: 'No citizen can be denied the vote because of sex.' },
    { n: 20, year: 1933, bor: false, name: 'Twentieth Amendment', short: 'When terms begin',
      plain: 'The president’s term starts on January 20 and Congress’s term on January 3, sooner after an election than before.' },
    { n: 21, year: 1933, bor: false, name: 'Twenty-first Amendment', short: 'Prohibition repealed',
      plain: 'The 18th Amendment is repealed, so alcohol is no longer banned nationwide, and each state can set its own alcohol laws.' },
    { n: 22, year: 1951, bor: false, name: 'Twenty-second Amendment', short: 'Two-term limit',
      plain: 'No one can be elected president more than twice, or more than once after serving over two years of someone else’s term.' },
    { n: 23, year: 1961, bor: false, name: 'Twenty-third Amendment', short: 'Electors for Washington, D.C.',
      plain: 'Washington, D.C. gets electors in presidential elections, but no more than the state with the fewest.' },
    { n: 24, year: 1964, bor: false, name: 'Twenty-fourth Amendment', short: 'No poll taxes',
      plain: 'No citizen can be denied the vote in a federal election for not paying a poll tax or any other tax.' },
    { n: 25, year: 1967, bor: false, name: 'Twenty-fifth Amendment', short: 'If the president cannot serve',
      plain: 'The vice president becomes president if the president dies, resigns or is removed, and acts as president while the president cannot do the job.' },
    { n: 26, year: 1971, bor: false, name: 'Twenty-sixth Amendment', short: 'Voting at 18',
      plain: 'Citizens 18 or older cannot be denied the vote because of their age.' },
    { n: 27, year: 1992, bor: false, name: 'Twenty-seventh Amendment', short: 'Congress’s pay',
      plain: 'A law changing what members of Congress are paid cannot take effect until after the next election for the House.' }
  ];

  var TEXTS = [
    { id: 'preamble', title: 'The Preamble', year: 1788,
      words: 'We the People of the United States, in Order to form a more perfect Union, establish Justice, insure domestic Tranquility, provide for the common defence, promote the general Welfare, and secure the Blessings of Liberty to ourselves and our Posterity, do ordain and establish this Constitution for the United States of America.',
      plain: 'Why the Constitution was written: to join the states more closely, make the law fair, keep the peace at home, defend the country, help people live well, and keep freedom for the future.' },
    { id: 'first', title: 'The First Amendment', year: 1791,
      words: 'Congress shall make no law respecting an establishment of religion, or prohibiting the free exercise thereof; or abridging the freedom of speech, or of the press; or the right of the people peaceably to assemble, and to petition the Government for a redress of grievances.',
      plain: AMENDMENTS[0].plain },
    { id: 'second', title: 'The Second Amendment', year: 1791,
      words: SECOND_WORDS }
  ];

  var SCENARIOS = [
    { id: 'sc01', answer: 1,
      text: 'Neighbors hold a peaceful rally at city hall to ask the city to fix a dangerous road.',
      why: 'The First Amendment protects gathering peacefully and asking the government to fix a problem.' },
    { id: 'sc02', answer: 1,
      text: 'A newspaper prints an article criticizing the mayor, and the government cannot shut the paper down for it.',
      why: 'Freedom of the press lets newspapers criticize people in government.' },
    { id: 'sc03', answer: 1,
      text: 'A family worships in a different way from its neighbors, and the government cannot stop them.',
      why: 'The First Amendment protects the free exercise of religion.' },
    { id: 'sc04', answer: 4,
      text: 'Officers want to search a house for stolen goods, so they first ask a judge for a warrant.',
      why: 'The Fourth Amendment protects against unreasonable searches and says how warrants are given.' },
    { id: 'sc05', answer: 5,
      text: 'A person accused of a crime refuses to answer questions that could be used against them in court.',
      why: 'The Fifth Amendment says no one can be forced to be a witness against themselves.' },
    { id: 'sc06', answer: 6,
      text: 'A person charged with a crime cannot afford a lawyer, so the court provides one.',
      why: 'The Sixth Amendment gives a person accused of a crime the right to a lawyer’s help; the Supreme Court has ruled that a state must provide one to a person who cannot pay.' },
    { id: 'sc07', answer: 5,
      text: 'A person is found not guilty of a crime, and the government cannot put them on trial again for the same crime.',
      why: 'The Fifth Amendment says no one can be tried twice for the same crime.' },
    { id: 'sc08', answer: 8,
      text: 'Bail for a small offense is set so high that no one could ever pay it.',
      why: 'The Eighth Amendment says bail cannot be excessive.' },
    { id: 'sc09', answer: 7,
      text: 'Two neighbors sue each other in federal court over who owns a strip of land worth thousands of dollars, and one of them asks for a jury.',
      why: 'The Seventh Amendment keeps the right to a jury in federal lawsuits over more than twenty dollars.' },
    { id: 'sc10', answer: 3,
      text: 'In peacetime, the army tries to make a family let soldiers live in their house.',
      why: 'The Third Amendment says soldiers cannot be housed in a home in peacetime without the owner’s permission.' },
    { id: 'sc11', answer: 10,
      text: 'A state sets its own rules for getting a driver’s license, a power the Constitution does not give the national government.',
      why: 'The Tenth Amendment leaves powers not given to the national government to the states or the people.' },
    { id: 'sc12', answer: 9,
      text: 'Someone argues that people have no right to something because it is not on the Constitution’s list of rights.',
      why: 'The Ninth Amendment says listing some rights does not take away others the people keep.' },
    { id: 'sc13', answer: 13,
      text: 'No person anywhere in the United States can be held as a slave.',
      why: 'The Thirteenth Amendment ended slavery in the United States.' },
    { id: 'sc14', answer: 14,
      text: 'A state refuses to protect some people under its laws the way it protects everyone else.',
      why: 'The Fourteenth Amendment says no state can deny any person the equal protection of the laws.' },
    { id: 'sc15', answer: 15,
      text: 'An election official turns a voter away because of the voter’s race.',
      why: 'The Fifteenth Amendment says the right to vote cannot be denied because of race or color.' },
    { id: 'sc16', answer: 16,
      text: 'Part of a worker’s pay goes to the federal government as income tax.',
      why: 'The Sixteenth Amendment gave Congress the power to tax incomes.' },
    { id: 'sc17', answer: 17,
      text: 'The voters of a state go to the polls to choose their U.S. senators.',
      why: 'Under the original Constitution, state legislatures chose senators; the Seventeenth Amendment lets the voters choose them.' },
    { id: 'sc18', answer: 19,
      text: 'A state cannot stop a citizen from voting because she is a woman.',
      why: 'The Nineteenth Amendment says the right to vote cannot be denied because of sex.' },
    { id: 'sc19', answer: 24,
      text: 'A voter is told she has to pay a fee before she can vote for president.',
      why: 'The Twenty-fourth Amendment bans poll taxes in federal elections.' },
    { id: 'sc20', answer: 26,
      text: 'An 18-year-old citizen registers and votes for the first time.',
      why: 'The Twenty-sixth Amendment protects the right to vote for citizens 18 and older.' },
    { id: 'sc21', answer: 22,
      text: 'A popular president who has already won two elections cannot be elected a third time.',
      why: 'The Twenty-second Amendment says no one can be elected president more than twice.' },
    { id: 'sc22', answer: 23,
      text: 'People who live in Washington, D.C. vote for president, and the city has electors.',
      why: 'The Twenty-third Amendment gives Washington, D.C. electors in presidential elections.' },
    { id: 'sc23', answer: 25,
      text: 'The president is too sick to do the job for a while, so the vice president serves as acting president.',
      why: 'The Twenty-fifth Amendment says what happens when a president cannot serve.' },
    { id: 'sc24', answer: 27,
      text: 'Congress votes to raise its own pay, but the raise cannot start until after the next House election.',
      why: 'The Twenty-seventh Amendment delays any change in Congress’s pay until after an election.' }
  ];

  var BOR = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  var SCOPES = [
    { id: 'bor', label: 'Bill of Rights (1 to 10)', ns: BOR },
    { id: 'rights', label: 'Rights and voting (1 to 10, 13, 14, 15, 19, 24, 26)', ns: BOR.concat([13, 14, 15, 19, 24, 26]) },
    { id: 'all', label: 'All 27 amendments', ns: AMENDMENTS.map(function (a) { return a.n; }) }
  ];

  global.CcData = {
    AMENDMENTS: AMENDMENTS,
    TEXTS: TEXTS,
    SCENARIOS: SCENARIOS,
    SCOPES: SCOPES
  };

  /* The question bank's read-only set "118" (WH02, 2026-12-14). A no-op on 118's
     own page, which does not load _shared/question-bank.js; 030, 018, 019 and
     020 load this file after it. 27 "what does it do" questions from `short`
     (the Second Amendment's `short` is its topic, not its quoted words) and 24
     "which amendment" questions from the scenarios. No new wording. */
  function bankQuestions() {
    var nameOf = {};
    AMENDMENTS.forEach(function (a) { nameOf[a.n] = a.name; });
    var out = AMENDMENTS.map(function (a) {
      return { id: 'am' + a.n, prompt: 'What does the ' + a.name + ' do?', answer: a.short, unit: 'Amendments' };
    });
    SCENARIOS.forEach(function (s) {
      out.push({ id: s.id, prompt: s.text + ' Which amendment?', answer: 'The ' + nameOf[s.answer], unit: 'Which amendment?' });
    });
    return out;
  }
  global.CcData.bankQuestions = bankQuestions;

  if (global.QuestionBank && global.QuestionBank.registerSet) {
    global.QuestionBank.registerSet({
      id: '118', title: 'Amendments (118)', source: '118 Constitution & Amendments Cards',
      note: 'What each amendment does, and which amendment a situation turns on.',
      questions: bankQuestions()
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
