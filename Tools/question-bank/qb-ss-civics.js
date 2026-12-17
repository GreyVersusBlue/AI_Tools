/* qb-ss-civics.js — the question bank's read-only seed set "ss-civics": 60
   civics questions for the social studies classroom (wishlist 2026-12-13 WH01,
   set 1 of 4, AI-399). `window.SsBankCivics`. Pure data; nothing here touches
   storage or the page.

   No tool owns these questions: they exist only as a seed set. 030 Review Game
   Board, 018 QR Scavenger Hunt, 019 Escape Room, 020 Bracket Tournament and 040
   Vocabulary Flashcards load this file after their other seed files, and on
   those pages a teacher plays from the set or copies single questions into
   their own bank (QuestionBank.registerSet; nothing is stored). On a page
   without _shared/question-bank.js it only publishes SsBankCivics.

     SsBankCivics.SET_ID      'ss-civics'  (ids become 'seed:ss-civics:cv01' ...)
     SsBankCivics.UNITS       the seven units, in order, with their sizes
     SsBankCivics.BANDS       ['Grades 6-8', 'Grades 9-12'] (decision A1)
     SsBankCivics.rows()      copies of the rows [id, unit, band, prompt, answer]
     SsBankCivics.questions() the rows as bank questions
                              { id, prompt, answer, unit, tags: [band] }
     SsBankCivics.registered  what registerSet returned, or null

   THE RULES THE ROWS KEEP (Tools/question-bank/test/ss-sets.test.mjs holds
   the ones a script can see): an answer is a word or a short phrase and is
   right for its own prompt only, so the boards can draw the other answers as
   wrong choices; no row repeats one of 062 Geography Bee's civics and
   economics questions (bi200-bi259: the three branches' jobs, nine justices,
   435, 270, Marbury v. Madison and the rest) in substance; no current
   officeholder is named; nothing argued over in courts or politics is put as
   settled (the Second Amendment row gives its own words' subject and nothing
   more); a number that can change is right as of 2026 (27 amendments). About
   80% of the rows are tagged "Grades 6-8", the rest "Grades 9-12".

   Sources: the Constitution and its amendments (National Archives
   transcription), the Supreme Court's opinions in the cases named, and the
   USCIS civics test's wording where a question covers the same fact. Every
   prompt and answer was read against those by a second model before this
   shipped (HISTORY.md, AI-399).

   Plain global script; the Node suite runs it in a vm. */
(function (global) {
  'use strict';

  var SET_ID = 'ss-civics';
  var G68 = 'Grades 6-8', G912 = 'Grades 9-12';
  var BANDS = [G68, G912];

  var UNITS = [
    { name: 'Founding documents', count: 8 },
    { name: 'Three branches and checks', count: 10 },
    { name: 'Federalism and powers', count: 8 },
    { name: 'Bill of Rights and amendments', count: 10 },
    { name: 'Landmark cases', count: 8 },
    { name: 'Elections and parties', count: 8 },
    { name: 'Citizenship and state and local', count: 8 }
  ];

  var U1 = 'Founding documents', U2 = 'Three branches and checks', U3 = 'Federalism and powers',
    U4 = 'Bill of Rights and amendments', U5 = 'Landmark cases', U6 = 'Elections and parties',
    U7 = 'Citizenship and state and local';

  /* [id, unit, band, prompt, answer]. Ids are never reused or renumbered. */
  var ROWS = [
    // ---- Founding documents (8) ----
    ['cv01', U1, G68, 'Which English charter of 1215 limited the king’s power and became a model for the idea that rulers must obey the law?', 'Magna Carta'],
    ['cv02', U1, G912, 'Which English philosopher wrote that people have natural rights to life, liberty and property, an idea that shaped the Declaration of Independence?', 'John Locke'],
    ['cv03', U1, G68, 'What was the first plan of government for the United States, in force from 1781 until the Constitution replaced it?', 'The Articles of Confederation'],
    ['cv04', U1, G68, 'In which city did delegates write the Constitution in 1787?', 'Philadelphia'],
    ['cv05', U1, G68, 'Which agreement at the 1787 convention gave Congress a House based on population and a Senate with an equal vote for each state?', 'The Great (Connecticut) Compromise'],
    ['cv06', U1, G68, 'Which Virginia delegate is often called the Father of the Constitution?', 'James Madison'],
    ['cv07', U1, G68, 'What is the introduction to the Constitution that lists its goals, such as to “establish Justice” and “insure domestic Tranquility,” called?', 'The Preamble'],
    ['cv08', U1, G912, 'What collection of 85 essays by Alexander Hamilton, James Madison and John Jay argued for ratifying the Constitution?', 'The Federalist Papers'],

    // ---- Three branches and checks (10) ----
    ['cv09', U2, G68, 'What is the system that lets each branch of government limit the power of the other two called?', 'Checks and balances'],
    ['cv10', U2, G68, 'What is the principle of dividing government power among legislative, executive and judicial branches called?', 'Separation of powers'],
    ['cv11', U2, G68, 'Which chamber of Congress has the sole power to impeach, or formally charge, a federal official?', 'The House of Representatives'],
    ['cv12', U2, G68, 'Which chamber of Congress holds the trial of an impeached official?', 'The Senate'],
    ['cv13', U2, G68, 'Which official presides over the Senate and votes there only to break a tie?', 'The Vice President'],
    ['cv14', U2, G68, 'What is the title of the presiding officer of the House of Representatives, elected by its members?', 'The Speaker of the House'],
    ['cv15', U2, G68, 'How long is the term of a member of the House of Representatives?', 'Two years'],
    ['cv16', U2, G68, 'How long is the term of a U.S. senator?', 'Six years'],
    ['cv17', U2, G68, 'What is the group of the heads of the executive departments who advise the President called?', 'The Cabinet'],
    ['cv18', U2, G912, 'What is a directive the President issues to manage how the executive branch carries out the law called?', 'An executive order'],

    // ---- Federalism and powers (8) ----
    ['cv19', U3, G68, 'What are the powers the Constitution lists for the national government, such as declaring war and making treaties, called?', 'Delegated (enumerated or expressed) powers'],
    ['cv20', U3, G68, 'What are the powers kept by the states, such as running elections and setting up public schools, called?', 'Reserved powers'],
    ['cv21', U3, G68, 'What are the powers both the national and state governments hold, such as collecting taxes and setting up courts, called?', 'Concurrent powers'],
    ['cv22', U3, G68, 'Which amendment says powers not given to the national government are reserved to the states or to the people?', 'The 10th Amendment'],
    ['cv23', U3, G68, 'Which clause in Article VI makes federal law win over a conflicting state law?', 'The Supremacy Clause'],
    ['cv24', U3, G68, 'Which level of government has the power to coin money?', 'The national (federal) government'],
    ['cv25', U3, G912, 'What nickname is given to the Necessary and Proper Clause, which lets Congress make the laws needed to carry out its listed powers?', 'The elastic clause'],
    ['cv26', U3, G912, 'Which clause gives Congress the power to regulate trade among the states and with other nations?', 'The Commerce Clause'],

    // ---- Bill of Rights and amendments (10) ----
    ['cv27', U4, G68, 'Which amendment is about the right to keep and bear arms?', 'The 2nd Amendment'],
    ['cv28', U4, G68, 'Which amendment says soldiers may not be housed in a private home in peacetime without the owner’s consent?', 'The 3rd Amendment'],
    ['cv29', U4, G68, 'Which amendment protects people against unreasonable searches and seizures?', 'The 4th Amendment'],
    ['cv30', U4, G68, 'Which amendment says no one can be forced to be a witness against himself or herself in a criminal case?', 'The 5th Amendment'],
    ['cv31', U4, G68, 'Which amendment guarantees a person accused of a crime a speedy and public trial and the help of a lawyer?', 'The 6th Amendment'],
    ['cv32', U4, G68, 'Which amendment forbids cruel and unusual punishments and excessive bail?', 'The 8th Amendment'],
    ['cv33', U4, G68, 'Which amendment, ratified in 1868, guarantees every person equal protection of the laws?', 'The 14th Amendment'],
    ['cv34', U4, G68, 'Which amendment, ratified in 1870, says the right to vote cannot be denied because of race or color?', 'The 15th Amendment'],
    ['cv35', U4, G68, 'How many amendments does the Constitution have?', '27'],
    ['cv36', U4, G912, 'What share of the states must ratify a proposed amendment before it becomes part of the Constitution?', 'Three-fourths (38 of 50)'],

    // ---- Landmark cases (8) ----
    ['cv37', U5, G68, 'Which 1857 Supreme Court decision said Black Americans could not be U.S. citizens and that Congress could not ban slavery in the territories?', 'Dred Scott v. Sandford'],
    ['cv38', U5, G68, 'Which 1896 Supreme Court case upheld a state law requiring “separate but equal” railroad cars?', 'Plessy v. Ferguson'],
    ['cv39', U5, G68, 'Which 1954 Supreme Court case ruled that separate public schools for Black and white students are unconstitutional?', 'Brown v. Board of Education'],
    ['cv40', U5, G68, 'Which 1963 Supreme Court case ruled that a state must provide a lawyer to a person accused of a felony who cannot afford one?', 'Gideon v. Wainwright'],
    ['cv41', U5, G68, 'Which 1966 Supreme Court case requires police to tell a person in custody of the right to remain silent and to a lawyer before questioning?', 'Miranda v. Arizona'],
    ['cv42', U5, G68, 'Which 1969 Supreme Court case ruled that students who wore black armbands to school to protest the Vietnam War were protected by the First Amendment?', 'Tinker v. Des Moines'],
    ['cv43', U5, G912, 'Which 1819 Supreme Court case ruled that Congress could create a national bank and that a state could not tax it?', 'McCulloch v. Maryland'],
    ['cv44', U5, G912, 'Which 1974 Supreme Court case ruled that the President had to turn over tape recordings sought as evidence in a criminal trial?', 'United States v. Nixon'],

    // ---- Elections and parties (8) ----
    ['cv45', U6, G68, 'What is the body of electors that formally chooses the President and Vice President called?', 'The Electoral College'],
    ['cv46', U6, G68, 'How is the number of electoral votes a state has worked out?', 'Its House seats plus its two Senate seats'],
    ['cv47', U6, G68, 'What is an election in which a party’s voters choose its candidates for the general election called?', 'A primary election'],
    ['cv48', U6, G68, 'What is the written statement of a political party’s beliefs and goals called?', 'A party platform'],
    ['cv49', U6, G68, 'What is the large meeting, held every four years, where a political party officially names its candidate for President?', 'A national convention'],
    ['cv50', U6, G68, 'What is a party such as the Libertarian Party or the Green Party, outside the Democrats and Republicans, usually called?', 'A third (minor) party'],
    ['cv51', U6, G912, 'Which amendment, ratified in 1913, lets voters elect U.S. senators directly?', 'The 17th Amendment'],
    ['cv52', U6, G912, 'What is drawing election district lines to give one party or group an unfair advantage called?', 'Gerrymandering'],

    // ---- Citizenship and state and local (8) ----
    ['cv53', U7, G68, 'What civic duty asks citizens, when called, to sit on a group that hears a trial and decides the facts?', 'Jury duty'],
    ['cv54', U7, G68, 'With which federal agency must almost all men living in the U.S. be registered between the ages of 18 and 25, in case a military draft is ever needed?', 'The Selective Service System'],
    ['cv55', U7, G68, 'What is the lawmaking body of a state called?', 'The state legislature'],
    ['cv56', U7, G68, 'What is the elected head of a city government usually called?', 'The mayor'],
    ['cv57', U7, G68, 'What is the elected group that makes a city’s local laws, called ordinances?', 'The city council'],
    ['cv58', U7, G68, 'In most states, what is the unit of local government larger than a city or town, which often runs local courts and keeps land records?', 'A county'],
    ['cv59', U7, G912, 'In some states, what is the process by which citizens gather signatures to put a proposed law on the ballot for voters to decide?', 'An initiative'],
    ['cv60', U7, G912, 'In some states, what is the special election in which voters can remove an elected official before the term ends?', 'A recall election']
  ];

  function rows() {
    return ROWS.map(function (r) { return r.slice(); });
  }

  function questions() {
    return ROWS.map(function (r) {
      return { id: r[0], prompt: r[3], answer: r[4], unit: r[1], tags: [r[2]] };
    });
  }

  var api = {
    SET_ID: SET_ID,
    TITLE: 'Civics',
    UNITS: UNITS.map(function (u) { return { name: u.name, count: u.count }; }),
    BANDS: BANDS.slice(),
    rows: rows,
    questions: questions,
    registered: null
  };
  global.SsBankCivics = api;

  if (global.QuestionBank && global.QuestionBank.registerSet) {
    api.registered = global.QuestionBank.registerSet({
      id: SET_ID, title: 'Civics', source: 'the social studies question pack (AI_Tools)',
      note: 'Founding documents, the three branches, federalism, rights and amendments, landmark cases, elections, and citizenship and state and local government. Tagged by grade band.',
      questions: questions()
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
