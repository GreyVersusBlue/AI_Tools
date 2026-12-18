/* crcg-templates.js — the built-in simulations for the Government/Civics
   Simulation Role Card Generator.

   Each template is a whole class period, not just a set of cards: roles (with
   realistic copy counts, positions, talking points and private case files),
   an agenda with time boxes and a teacher script cue per phase, a ballot or
   vote card matched to the simulation type, a scoring rubric, and an exit
   reflection. Loading a template fills all of it in, so the kit demos from
   the defaults with nothing typed.

   Which roles get a ballot slip is a flag on the role (`ballot: true`), so
   the slip count follows that role's copies count with nothing to keep in
   sync: 12 jurors get 12 verdict slips, 15 Council members get 15 vote cards.

   Everything here is written for 7th grade and kept politically neutral. The
   two civics simulations that touch real institutions (the UN Security
   Council, the Constitutional Convention) use the real structure and rules
   with a neutral question on the floor, and name roles by their job rather
   than by country or by historical figure, so no student is asked to argue a
   real nation's or real person's position.

   Text here is user-facing print copy: plain warm language, and no em dashes
   in anything added after 2026-08-14 (the older strings predate that rule and
   are left alone rather than churned, since the smoke suites read them).

   Exposed as window.CrcgTemplates: { key: { label, title, roles, agenda,
   ballot, rubric, reflection } }. The tool's <select> is built from `label`. */
(function () {
  'use strict';

  /* Shared fact pattern for the Mock Trial template's case-file text: Judge,
     Prosecution, and Defense all get the same background (real mock trials
     hand every side the same discovery packet); the Witness gets a separate,
     personal statement instead. Jurors get none — they decide from what's
     presented in the room, not outside facts. */
  var MOCK_TRIAL_CASE = 'Case: In re Search of Locker #214, Roosevelt Middle School. On a Tuesday morning, an assistant principal received an anonymous tip that a student, Casey Bennett, was keeping a vape pen in locker #214. Without asking Casey first, the assistant principal opened the locker with the master key and found a vape pen wrapped in a jacket. School policy says lockers are school property and can be searched when there is reasonable suspicion. Casey says the tip was unreliable and the search violated their privacy.';

  /* Shared openings for the three H09 templates' case files. Every role in a
     template starts from the same facts, the way real parties share one
     record, and each role's own paragraph follows. The Tinker facts follow
     the opinion, 393 U.S. 503 (1969); the holding is kept out of every case
     file and revealed only in the last agenda cue. */
  var TINKER_FACTS = 'Case file: Tinker v. Des Moines Independent Community School District. In December 1965, a group of students and adults in Des Moines, Iowa decided to wear black armbands during the holiday season to mourn those killed in the Vietnam War and to support a truce. The principals of the city\'s schools heard about the plan, and on December 14 they adopted a rule: a student wearing an armband would be asked to remove it, and a student who refused would be suspended until coming back without it. On December 16, Mary Beth Tinker (13) and Christopher Eckhardt (16) wore armbands to school, and John Tinker (15) wore his the next day. All three were sent home and suspended, and they did not return until after New Year\'s Day, when the planned time for the armbands was over. Their parents sued the school district in federal court.';

  var GARDEN_BILL = 'H.R. 101, the School Garden Grant Act, is a made-up bill. It would give public middle schools grants of up to $5,000 each to build and run a vegetable garden, paid from a $10 million fund over two years. Each school that receives a grant would report once a year on what it grew and how classes used the garden.';

  var ELECTION_RULES = 'This election takes place in a made-up country with three states and an Electoral College like the one the United States uses. All of a state\'s electoral votes go to the candidate who wins the most votes in that state. The Large State has 7 electoral votes, the Medium State 5, and the Small State 3: 15 in all, so a candidate needs 8, a majority, to win. In the United States there are 538 electoral votes and a candidate needs 270. Every state but Maine and Nebraska gives all of its electoral votes to the candidate who wins the state.';

  /* Shared openings for the three H09 part 2 templates, in the same pattern. */
  var MAPLE_LOT = 'Ordinance 12 is a made-up ordinance in a made-up city. The city owns an empty lot on Maple Street, and Ordinance 12 says: "The lot at 400 Maple Street shall be made into a ________, to be finished within one year." The council must fill in the blank with one of three choices before it votes. A community garden, with plots residents can sign up for: about $40,000 to build and $5,000 a year to run. A small park and playground: about $180,000 to build and $12,000 a year to keep up. A 40-space parking lot: about $120,000 to build and $4,000 a year to keep up, and its meters would bring in about $15,000 a year. The city has set aside $150,000 for the lot.';

  var ROME_LAND = 'Case file: the Roman Senate, 133 BCE. Rome is a republic. Each year its citizens elect two consuls, who command the armies and preside over the Senate, and ten tribunes of the plebs, who protect the common people and can veto. The Senate, made up of former officials who sit for life, gives advice that officials were expected to follow, though it was not a law. Over the last two centuries Rome won wars across Italy and beyond, and it kept much of the conquered land as public land. An old law limited how much public land one holder could occupy to 500 iugera (about 310 acres), but it has not been enforced. Wealthy families now hold huge estates of public land, worked largely by people enslaved in Rome\'s wars. Meanwhile many small farmers, called away to fight for years at a time, came home to find their farms lost, and moved to Rome with no land and no work. The question on the floor: should public land held beyond the old limit be taken back and given in small farms to poor citizens and discharged soldiers?';

  var TRADE_BASICS = 'Aurelia, Brightmoor and Cardona are made-up countries. Four key words. A tariff is a tax a country charges on goods brought in from another country. A quota is a limit on how much of a good may be brought in. Comparative advantage means a country can make something at a lower opportunity cost than another country: it gives up less to make it. A trade-off is giving up one thing to get another. In one month a worker in Aurelia can grow 10 tons of grain or build 1 machine, and a worker in Brightmoor can grow 4 tons of grain or build 2 machines. So each machine costs Aurelia 10 tons of grain it could have grown, and costs Brightmoor only 2 tons. Aurelia has the comparative advantage in grain and Brightmoor in machines, and both can end up with more if each makes what it gives up least to make, and they trade.';

  /* Shared openings for the WH12 templates (2026-12-18). Same pattern as
     Tinker: every role starts from the same facts, the holding stays out of
     every case file and appears only in the last agenda cue. Facts follow the
     opinions: New Jersey v. T.L.O., 469 U.S. 325 (1985); Brown v. Board of
     Education of Topeka, 347 U.S. 483 (1954); Miranda v. Arizona, 384 U.S. 436
     (1966). Plain and non-graphic on purpose. */
  var TLO_FACTS = "Case file: New Jersey v. T.L.O. In March 1980, a teacher at Piscataway High School in New Jersey found two students smoking in a restroom, which broke a school rule. She took them to the principal's office, where they met with the assistant vice principal. One of them, a 14-year-old freshman called T.L.O. in court papers (her initials), said she did not smoke at all. The assistant vice principal opened her purse and found a pack of cigarettes. He also saw cigarette rolling papers and searched further. He found other items that made him believe she had been selling drugs to other students, and the police were called. The state brought a case against her in juvenile court. She asked the judge to throw out what the search found, because the Fourth Amendment forbids \"unreasonable searches and seizures.\" The case reached the Supreme Court as New Jersey v. T.L.O.";

  var BROWN_FACTS = "Case file: Brown v. Board of Education of Topeka. In the early 1950s, South Carolina, Virginia and Delaware required separate public schools for Black children and for white children, and Kansas let cities such as Topeka separate their elementary schools. In Topeka, Kansas, Oliver Brown's daughter Linda, a third grader, had to travel much farther to a school for Black children than she would have to a school for white children near her home. Oliver Brown and other parents tried to enroll their children in the nearer schools and were turned away because of their race. They sued the Topeka Board of Education. Families in the other three states brought similar suits, and the Supreme Court heard the four cases together under the name Brown v. Board of Education.";

  var MIRANDA_FACTS = "Case file: Miranda v. Arizona. In March 1963, police in Phoenix, Arizona arrested Ernesto Miranda at his home and took him to the police station in connection with a serious crime. A witness identified him there. Two officers then questioned him in a closed room for about two hours. He was not told that he could stay silent or that he could have a lawyer with him. At the end he signed a written statement admitting the crime. The statement was used as evidence at his trial, and he was convicted. His lawyer argued that the statement should not have been allowed. The Arizona Supreme Court upheld the conviction. The Supreme Court heard his case together with three others in which people were questioned by police while in custody.";

  /* The made-up hearing. Nothing here is a real person, court, case or party. */
  var HEARING_FACTS = "Case file: a confirmation hearing in a made-up country that works like the United States. The President has nominated Judge Morgan Ellery, 52, to fill an open seat on the Court of Appeals for the Third Lakes Circuit, a made-up federal court. In the United States, Article II of the Constitution says the President \"shall nominate, and by and with the Advice and Consent of the Senate, shall appoint\" federal judges. This made-up country does the same. The Senate Judiciary Committee holds a hearing and votes on whether to recommend the nominee, and then the full Senate votes. Purple and Orange are made-up parties. Neither is a real party, and neither has a position on anything in real life. Judge Ellery's record: 12 years as a trial judge, after 6 years in private law practice. In those 12 years Judge Ellery wrote about 300 opinions, and higher courts reversed 9 of them. In Hale v. Tamarack Water Authority (a made-up case), Judge Ellery ruled against the Tamarack city water authority and ordered it to repay customers $2 million. In a made-up speech in 2019, Judge Ellery said, \"A judge should follow the written law even when the result is one the judge dislikes.\" Two concerns have been raised: cases in Judge Ellery's courtroom wait an average of 11 months for a ruling, against 7 months for the district as a whole, and some lawyers say Judge Ellery can be sharp with those who come to court unprepared.";

  var DEFAULT_LEVELS =['4 Strong', '3 Solid', '2 Developing', '1 Beginning'];

  /* The three reflection prompts every template ships. They are the same
     questions in every simulation on purpose: students answer the same three
     across a year of simulations, so the answers get better. */
  function reflectionPrompts() {
    return [
      'What role did you play, and what was your job in the room?',
      'What was the strongest argument you heard from someone else? What made it strong?',
      'If we ran this again tomorrow, what would you argue differently?'
    ];
  }

  /* One Supreme Court simulation in the shape of Tinker's (WH12): the same
     six roles, copies, agenda times and five-point rubric, with the case's
     own facts, question, counsel and holding supplied by `o`. */
  function courtTemplate(o) {
    var a = o.sideA, b = o.sideB;
    return {
      label: o.label,
      title: o.title,
      roles: [
        { role: 'Chief Justice', position: 'Presides over the Court. Votes like every other Justice.', copies: 1, points: ['Read the question presented before argument begins', 'Keep each side to its time and call on Justices with questions', 'Lead the conference: you speak first, then each Justice in turn'], caseFile: o.facts + " You preside. Open the session by reading the question presented aloud: " + o.question + " Keep each side to its time. In conference you speak first, then each Justice speaks once before anyone speaks twice, and only the Justices are in the room. Your vote counts once, the same as every other Justice.", ballot: true },
        { role: 'Associate Justice', position: "One of the Court's nine. Hears both sides, then votes.", copies: 8, points: ['Write one question for each side before argument begins', 'Interrupt counsel with a question, as real Justices do', 'In conference, name the one fact or rule that decides it for you'], caseFile: o.facts + " You are one of the nine Justices. You decide the case from the facts above, the Constitution, and what counsel argue in the room. " + o.textRule + " Write one question for each side before argument starts, and ask it.", ballot: true },
        { role: a.role, position: a.position, copies: 2, points: a.points, caseFile: o.facts + a.file },
        { role: b.role, position: b.position, copies: 2, points: b.points, caseFile: o.facts + b.file },
        { role: 'Law Clerk', position: 'Neutral. Briefs the Justices on both sides before argument.', copies: 2, points: ["Summarize each side's best argument in two sentences", 'Explain how the lower courts ruled', 'Answer factual questions without saying which side should win'], caseFile: o.facts + " You are a law clerk. Real clerks help the Justices prepare, but they do not decide the case and they do not sit in conference. Before argument, give the Justices a short, fair briefing: each side's best argument in two sentences, and what the lower courts did. " + o.clerkLower + " If a Justice asks what you think, say it is the Court's decision to make." },
        { role: 'Court Reporter', position: 'Neutral. Keeps the record and reads back the vote.', copies: 1, points: ['Write down the main point each counsel makes', "Record each Justice's question in a few words", 'Count the votes and read the result back to the Court'], caseFile: 'You keep the record of the argument. Write down the main point each counsel makes and, in a few words, every question a Justice asks. When the Justices have voted, collect the vote cards, count them out loud, and read back the result as a number, such as "five to four." You do not argue and you do not vote.' }
      ],
      agenda: [
        { name: 'The Court is called to order', minutes: 3, cue: o.cues[0] },
        { name: 'Law clerks brief the Justices', minutes: 6, cue: o.cues[1] },
        { name: 'Argument for ' + o.sideAName, minutes: 8, cue: o.cues[2] },
        { name: 'Argument for ' + o.sideBName, minutes: 8, cue: o.cues[3] },
        { name: 'Conference', minutes: 10, cue: 'Only the Justices talk. The Chief Justice speaks first, then each Justice once. Vote cards are filled in and collected.' },
        { name: 'Decision, and what really happened', minutes: 10, cue: o.decision }
      ],
      ballot: {
        title: "Justice's Vote",
        question: o.ballot.question,
        instructions: 'Circle one, then write the one fact or rule that decided it for you.',
        options: o.ballot.options,
        names: true
      },
      rubric: [
        { name: 'Knows the facts of the case', top: 'States what happened and what each side did without reading the case file.' },
        { name: 'Uses the rule', top: 'Connects the argument to ' + o.amendment + ' or to a test a court could apply.' },
        { name: 'Answers the question asked', top: "Responds to a Justice's actual question instead of repeating the opening." },
        { name: 'Represents the side, not the self', top: 'Argues the assigned side even when it differs from their own opinion.' },
        { name: 'Civil tone', top: 'Disagrees with the argument and never with the person making it.' }
      ]
    };
  }

  var TEMPLATES = {
    mock_trial: {
      label: 'Mock Trial',
      title: 'Mock Trial: The Search of Locker #214',
      roles: [
        { role: 'Judge', position: 'Neutral — oversees the trial and ensures rules are followed', copies: 1, points: ['Introduce the case and both sides', 'Rule on objections', 'Instruct the jury before deliberation'], caseFile: MOCK_TRIAL_CASE },
        { role: 'Prosecution / Plaintiff Attorney', position: 'Arguing the defendant is responsible', copies: 2, points: ['Present opening statement', 'Call and question witnesses', 'Deliver closing argument summarizing the evidence'], caseFile: MOCK_TRIAL_CASE },
        { role: 'Defense Attorney', position: 'Arguing the defendant is not responsible', copies: 2, points: ['Present opening statement', 'Cross-examine opposing witnesses', 'Deliver closing argument creating reasonable doubt'], caseFile: MOCK_TRIAL_CASE },
        { role: 'Witness', position: 'Provides testimony for one side', copies: 4, points: ['Answer questions truthfully based on your assigned facts', 'Stay in character during cross-examination'], caseFile: 'You are the hall monitor who was standing near locker #214 that morning. You saw the assistant principal open the locker while Casey was still in first period, not present. You did not see or read the anonymous tip yourself. Under cross-examination, be honest that you don\'t know who sent the tip or whether it was reliable.' },
        { role: 'Juror', position: 'Neutral — decides the verdict', copies: 12, points: ['Listen carefully to all evidence', 'Discuss respectfully during deliberation', 'Reach a verdict based on the evidence presented'], caseFile: '', ballot: true }
      ],
      agenda: [
        { name: 'Set up the courtroom', minutes: 5, cue: 'Jury along one wall, attorney tables at the front, witnesses waiting outside the door.' },
        { name: 'Opening statements', minutes: 10, cue: 'Three minutes a side. Remind them an opening tells the story and saves the arguing for later.' },
        { name: 'Witness questioning', minutes: 15, cue: 'Prosecution calls first. Every witness gets a full cross before the next one is called.' },
        { name: 'Closing arguments', minutes: 8, cue: 'Three minutes a side. Ask each one to name the single fact that decides the case.' },
        { name: 'Jury deliberation', minutes: 10, cue: 'Jurors move to the back table. Everyone speaks once before anyone speaks twice.' },
        { name: 'Verdict and debrief', minutes: 7, cue: 'Read the verdict, then ask the room which piece of evidence actually moved them.' }
      ],
      ballot: {
        title: 'Juror Verdict Slip',
        question: 'Was the search of locker #214 allowed under the school policy?',
        instructions: 'Circle one, then write the one piece of evidence that decided it for you. Do not sign your name.',
        options: ['The search was allowed', 'The search was not allowed'],
        names: false
      },
      rubric: [
        { name: 'Prepared evidence', top: 'Points to a specific fact from the case file instead of a general opinion.' },
        { name: 'Responds to the other side', top: 'Answers the argument that was actually made, not an easier one.' },
        { name: 'Follows courtroom procedure', top: 'Waits to be recognized, objects properly, and stays in role the whole time.' },
        { name: 'Civil tone', top: 'Disagrees with the argument and never with the person making it.' }
      ]
    },

    debate: {
      label: 'Debate',
      title: 'Debate: Should students use cell phones at lunch?',
      roles: [
        { role: 'Affirmative Team', position: 'Arguing in favor of the resolution', copies: 3, points: ['Present a clear opening argument', 'Provide evidence supporting your position', 'Rebut the opposing team\'s points'], caseFile: 'Resolution: Students should be allowed to use cell phones during lunch. Your case: lunch is unstructured personal time, not instructional time. Allowing phones lets students contact family, listen to music, or use a translation app. Most students already carry phones in their backpacks, so supervised use during lunch only is a small, practical change.' },
        { role: 'Negative Team', position: 'Arguing against the resolution', copies: 3, points: ['Present a clear opening argument', 'Provide evidence against the resolution', 'Rebut the affirmative team\'s points'], caseFile: 'Resolution: Students should be allowed to use cell phones during lunch. Your case: lunch is one of the few times students talk face-to-face, and phones make that harder. Phones at lunch also make it easier to record other students without permission, or to see a hurtful message that followed someone from home. Keeping lunch phone-free protects that social time and cuts down on conflict.' },
        { role: 'Moderator', position: 'Neutral — keeps the debate on track', copies: 1, points: ['Introduce the resolution and both teams', 'Enforce time limits', 'Facilitate the audience Q&A if used'], caseFile: 'Your job is to keep the debate fair and on schedule, not to argue either side. Introduce the resolution and both teams, enforce the time limit for each speech, and remind teams to address the resolution instead of each other personally.' },
        { role: 'Judge / Scorer', position: 'Neutral — evaluates the debate', copies: 3, points: ['Score each team on evidence and delivery', 'Decide which team argued more persuasively'], caseFile: 'Score each team on three things: how clearly they explained their argument, how well they backed it up with evidence or real examples, and how directly they answered the other side\'s points. Give each category a score out of 5, then add them up. Don\'t score based on which side you personally agree with — score the reasoning and delivery.', ballot: true }
      ],
      agenda: [
        { name: 'Teams take their tables', minutes: 4, cue: 'Affirmative on the left, negative on the right, judges in the back with their slips.' },
        { name: 'Opening arguments', minutes: 10, cue: 'Four minutes a side, affirmative first. Judges score, they do not react.' },
        { name: 'Cross questions', minutes: 10, cue: 'Two minutes each way. Questions only, no speeches disguised as questions.' },
        { name: 'Rebuttals', minutes: 8, cue: 'Three minutes a side, negative first this time. New evidence is not allowed here.' },
        { name: 'Judges score and confer', minutes: 5, cue: 'Judges fill in their slips silently before they say a word to each other.' },
        { name: 'Decision and debrief', minutes: 8, cue: 'Judges announce and explain. Close by asking who changed their mind and why.' }
      ],
      ballot: {
        title: 'Judge Scoring Slip',
        question: 'Which side argued the resolution more persuasively?',
        instructions: 'Circle one, then write the one argument that decided it. Score the reasoning, not the side you agree with.',
        options: ['Affirmative', 'Negative'],
        names: true
      },
      rubric: [
        { name: 'Clear argument', top: 'States the claim in one sentence a listener could repeat back.' },
        { name: 'Prepared evidence', top: 'Backs the claim with a specific example, number, or source, not just an opinion.' },
        { name: 'Responds to the other side', top: 'Names the other team\'s actual argument and answers it directly.' },
        { name: 'Delivery and timing', top: 'Speaks up, looks at the room, and finishes inside the time limit.' },
        { name: 'Civil tone', top: 'Disagrees with the argument and never with the person making it.' }
      ]
    },

    legislative: {
      label: 'Legislative Simulation',
      title: 'Committee Session: Bill 24, the School Recess Extension Act',
      roles: [
        { role: 'Bill Sponsor', position: 'Supports passing the bill', copies: 1, points: ['Explain what the bill does and why it\'s needed', 'Answer questions from other members', 'Rally support for a yes vote'], caseFile: 'Bill 24, the School Recess Extension Act, would add 15 minutes of recess to the middle school day, taken from the daily advisory period. Research shows a longer break improves focus and cuts down on afternoon discipline referrals. Be ready to explain why the extra 15 minutes of recess matters more than that same time in advisory.', ballot: true },
        { role: 'Committee Chair', position: 'Neutral — runs the session', copies: 1, points: ['Recognize speakers in order', 'Keep discussion on topic and on time', 'Call for and record the final vote'], caseFile: 'Your job is neutral: you run the meeting, you don\'t argue for or against Bill 24. Recognize speakers in the order they raise their hand, and keep each turn to about a minute. Before debate starts, read the bill\'s one-sentence summary aloud: it adds 15 minutes of recess by shortening advisory.' },
        { role: 'Opposing Legislator', position: 'Opposes the bill as written', copies: 6, points: ['Raise specific concerns or objections', 'Propose an amendment if appropriate', 'Explain your reasoning for a no vote'], caseFile: 'Bill 24 would cut advisory time to add recess. Your case: advisory is used for makeup work, silent reading, and check-ins with a trusted adult, and losing 15 minutes of it hurts the students who need that support most. Propose an alternative, such as taking the extra recess time from lunch instead.', ballot: true },
        { role: 'Supporting Legislator', position: 'Supports the bill', copies: 6, points: ['Add supporting arguments beyond the sponsor\'s', 'Respond to the opposition\'s concerns'], caseFile: 'Bill 24 would add 15 minutes of recess by shortening advisory. Your case: students report advisory already runs short on structured activities most days, and unstructured recess time is proven to help kids focus for the rest of the school day. Back up the sponsor\'s argument with a reason of your own.', ballot: true }
      ],
      agenda: [
        { name: 'Chair calls the session to order', minutes: 3, cue: 'Chair reads the one-sentence summary of Bill 24 aloud before anyone speaks.' },
        { name: 'Sponsor presents the bill', minutes: 5, cue: 'Uninterrupted. Members write down questions instead of asking them yet.' },
        { name: 'Questions to the sponsor', minutes: 8, cue: 'Questions only. Chair keeps a speakers list so the same three voices do not take it over.' },
        { name: 'Open debate', minutes: 12, cue: 'One minute each, alternating for and against. Chair cuts off anyone who repeats a point already made.' },
        { name: 'Amendments', minutes: 8, cue: 'A member moves an amendment, someone seconds it, then a quick show of hands.' },
        { name: 'Roll-call vote and debrief', minutes: 9, cue: 'Collect the vote cards, count out loud, then ask who voted differently than they expected to.' }
      ],
      ballot: {
        title: 'Roll-Call Vote Card',
        question: 'On the passage of Bill 24, the School Recess Extension Act, as amended:',
        instructions: 'Circle your vote and write one sentence of reasoning. A roll-call vote is public, so put your name on it.',
        options: ['Yea', 'Nay', 'Present (abstain)'],
        names: true
      },
      rubric: [
        { name: 'Knows the bill', top: 'Can say what Bill 24 actually changes without reading the card word for word.' },
        { name: 'Prepared evidence', top: 'Brings a reason from the case file or from school life, not just a preference.' },
        { name: 'Responds to other members', top: 'Refers to something another member said and builds on it or answers it.' },
        { name: 'Follows the rules of debate', top: 'Waits to be recognized, keeps to the time, and speaks to the chair.' },
        { name: 'Civil tone', top: 'Disagrees with the argument and never with the person making it.' }
      ]
    },

    un_security_council: {
      label: 'UN Security Council Resolution Debate',
      title: 'UN Security Council: Draft Resolution on Earthquake Relief for Marovia',
      roles: [
        { role: 'Council President', position: 'Neutral. Chairs the session and calls the vote.', copies: 1, points: ['Open the session and read the draft resolution aloud', 'Keep the speakers list and hold each delegate to two minutes', 'Call the roll-call vote and announce the result'], caseFile: 'You chair this session. The presidency of the Council rotates every month, so today it is your job to run the room, not to argue. Read Draft Resolution 2026-1 aloud at the start: it would open a relief corridor into the Kesh Valley and send a 90-day monitoring team. Keep a speakers list, hold everyone to two minutes, and call the roll at the end. If a permanent member votes no, say plainly what that means: the resolution fails even with nine yes votes.' },
        { role: 'Permanent Member Delegate', position: 'Represents a permanent member. Holds a veto.', copies: 5, points: ['State whether your delegation supports the relief corridor', 'Explain what would have to change for you to vote yes', 'Use the veto only if you can explain the reason out loud'], caseFile: 'You represent one of the five permanent members of the Council. Your vote counts once, like everyone else\'s, but a no vote from you blocks the resolution no matter how many others vote yes. That power is the whole reason this seat exists, and it is also why other delegates will ask you to justify using it. Two real questions are on the table: aid needs to move fast, and a foreign monitoring team inside another country\'s borders is a serious step that country has to agree to. Decide which of those weighs more for your delegation, say so plainly, and name the one change that would move your vote.', ballot: true },
        { role: 'Elected Member Delegate', position: 'Represents a two-year elected member. One vote, no veto.', copies: 10, points: ['Ask the relief coordinator one question about what is actually needed', 'Say what your delegation needs added to the text to vote yes', 'Propose an amendment if the draft goes too far or not far enough'], caseFile: 'You hold one of the ten elected seats, which rotate every two years. You have one vote and no veto, so your influence comes from what you can get written into the text before the vote. Nine yes votes are needed for the resolution to pass. Read the draft with one question in mind: does it get food and clean water into the Kesh Valley quickly, and does it respect Marovia\'s right to decide what happens inside its own borders? Bring one specific change you want, such as a shorter monitoring period or a report back to the Council in 30 days.', ballot: true },
        { role: 'Delegate of the Affected State', position: 'Speaks for Marovia. Invited to address the session, no vote.', copies: 1, points: ['Describe what your country needs most in the first week', 'Say clearly what your government will and will not agree to', 'Respond to any amendment that changes what happens on your territory'], caseFile: 'You speak for the Republic of Marovia, where the earthquake hit. Council rules let a country under discussion address the session even though it is not a member, so you may speak but you do not vote. Your position: your people need the aid badly, and the roads into the Kesh Valley run through a region your government does not fully control. You want the relief corridor, and you want the monitoring team kept short and clearly limited, because a foreign team inside your borders is a hard thing to explain at home. Be specific about what your government can accept.' },
        { role: 'UN Relief Coordinator (briefer)', position: 'Neutral expert. Reports what aid workers on the ground need.', copies: 1, points: ['Give a two-minute briefing on conditions before debate starts', 'Answer factual questions without taking a side', 'Say honestly when the answer is that nobody knows yet'], caseFile: 'You are the neutral briefer. You do not argue for or against the resolution, and you do not vote. Your job is to tell the Council what is true right now: about 40,000 people in the Kesh Valley are cut off, the two main roads are blocked by landslides, and helicopters can reach only one of the four affected towns. Supplies are staged at the border and could move within 48 hours if the corridor opens. If a delegate asks something you do not know, say you do not know. That answer is worth more to the room than a guess.' },
        { role: 'Council Recorder', position: 'Neutral. Keeps the speakers list and records the vote.', copies: 1, points: ['Write down the order delegates ask to speak', 'Record every amendment as it is proposed', 'Read back the final tally of yes, no, and abstain'], caseFile: 'You keep the record. Write down the order delegates ask to speak and hand the list to the President. Note every amendment word for word as it is proposed, because the room will argue later about what it actually said. At the vote, collect the cards, count yes, no, and abstain out loud, and check whether any permanent member voted no before you announce the result.' }
      ],
      agenda: [
        { name: 'President opens the session', minutes: 4, cue: 'President reads Draft Resolution 2026-1 aloud. Nobody debates yet.' },
        { name: 'Briefing from the relief coordinator', minutes: 5, cue: 'Two-minute briefing, then factual questions only. Cut off anything that sounds like a speech.' },
        { name: 'Statement from Marovia', minutes: 4, cue: 'The affected state speaks before the members do, and does not vote.' },
        { name: 'Delegate statements', minutes: 14, cue: 'Two minutes each, in the order on the speakers list. Delegates say what would change their vote.' },
        { name: 'Amendments and negotiation', minutes: 10, cue: 'Let delegations talk across the table. Recorder writes each amendment down as proposed.' },
        { name: 'Roll-call vote and debrief', minutes: 8, cue: 'Nine yes votes to pass, and no veto. Ask afterward whether the veto helped or hurt the people in the valley.' }
      ],
      ballot: {
        title: 'Security Council Vote Card',
        question: 'On the adoption of Draft Resolution 2026-1, opening a relief corridor into the Kesh Valley:',
        instructions: 'Circle your vote and write one sentence of reasoning. Council votes are public, so sign your delegation. Nine yes votes are needed to pass, and a no from any permanent member blocks it.',
        options: ['Yes', 'No', 'Abstain'],
        names: true
      },
      rubric: [
        { name: 'Knows the draft resolution', top: 'Can say what the text actually authorizes without rereading the whole card.' },
        { name: 'Represents the seat, not the self', top: 'Argues the delegation\'s position even when it differs from their own opinion.' },
        { name: 'Prepared evidence', top: 'Uses a fact from the briefing or the case file to support the position.' },
        { name: 'Negotiates toward a vote', top: 'Names a specific change that would move their vote instead of just objecting.' },
        { name: 'Civil tone', top: 'Disagrees with the argument and never with the person making it.' }
      ]
    },

    constitutional_convention: {
      label: 'Constitutional Convention Compromise Session',
      title: 'Constitutional Convention, 1787: How Should States Be Represented?',
      roles: [
        { role: 'Presiding Officer', position: 'Neutral. Runs the session and does not debate.', copies: 1, points: ['Read the question on the floor before debate begins', 'Recognize delegates and hold each to one minute', 'Call the vote on the compromise plan and announce the count'], caseFile: 'You preside over the Convention. The presiding officer at the real Convention almost never spoke in debate, and neither do you today. Read the question on the floor at the start: should states be represented in Congress by population, or should every state have an equal voice? Recognize delegates in order, hold each to a minute, and stop anyone who repeats a point the room has already heard. Call the vote at the end and announce the count without commenting on it.' },
        { role: 'Large-State Delegate', position: 'Supports representation based on population.', copies: 7, points: ['Argue that a state with more people should have more votes', 'Use a number: compare two states\' populations out loud', 'Say what you could accept if the small states will not budge'], caseFile: 'You come from one of the larger states. Your case: a government that represents people should count people. In 1787 Virginia had roughly twelve times the free population of Delaware, and under the old Articles of Confederation each of them had exactly one vote in Congress. That meant a delegate from a small state spoke for far fewer people than you do, and could still cancel out your vote. You want representation in Congress based on population. Come ready with one comparison of two states to make the point concrete, and know in advance what you could live with if neither side gives way.', ballot: true },
        { role: 'Small-State Delegate', position: 'Supports an equal vote for every state.', copies: 7, points: ['Argue that every state is an equal partner in the union', 'Explain what happens to your state under population-only rules', 'Say what you could accept if the large states will not budge'], caseFile: 'You come from one of the smaller states. Your case: the states are entering this union as equals, and a state that gives up its independence should not be outvoted every time by three or four large neighbors. Under a population-only Congress, the largest states could pass anything they wanted without a single small-state vote. You want every state to have an equal voice. Come ready to say plainly what your state loses under population-only rules, and know in advance what you could live with if neither side gives way.', ballot: true },
        { role: 'Compromise Committee Member', position: 'Sent to find a plan both sides can accept.', copies: 8, points: ['Listen for what each side says it cannot give up', 'Draft a plan that gives each side its one non-negotiable', 'Present the plan to the floor in under two minutes'], caseFile: 'You sit on the committee the Convention sent out to break the deadlock. Your job is not to win for one side. Listen to both sides for the one thing each says it cannot give up, then build a plan around those two things. The historical answer, worked out by a committee much like yours, was a two-house Congress: one house with seats based on population, and one house where every state gets the same number of seats. You do not have to land on that answer, but you do have to bring a plan to the floor that gives both sides something real, and you have to be able to explain in one sentence why each side should accept it.', ballot: true },
        { role: 'Convention Secretary', position: 'Neutral. Records motions and the final vote.', copies: 1, points: ['Write down each plan exactly as it is proposed', 'Read a motion back when delegates disagree about its wording', 'Count and report the final vote'], caseFile: 'You keep the Convention\'s record. Write down each plan exactly as it is proposed, because the room will argue later about what it actually said, and you are the only one who will know. When two delegates disagree about the wording of a motion, read it back. At the end, collect the vote cards, count them, and report the total without adding your own opinion.' }
      ],
      agenda: [
        { name: 'Presiding officer states the question', minutes: 3, cue: 'Read the question on the floor. Population, or an equal vote per state?' },
        { name: 'Large-state delegates speak', minutes: 8, cue: 'One minute each. Push them to use an actual population comparison.' },
        { name: 'Small-state delegates speak', minutes: 8, cue: 'One minute each. Push them to say what their state loses, specifically.' },
        { name: 'Committee withdraws to draft a plan', minutes: 10, cue: 'Committee steps to the side table. Everyone else writes their one non-negotiable on a slip.' },
        { name: 'Committee presents the compromise', minutes: 6, cue: 'Two minutes to present, then questions from the floor. No speeches disguised as questions.' },
        { name: 'Vote and debrief', minutes: 10, cue: 'Collect the cards and count out loud. Then show them what the real Convention agreed to and compare.' }
      ],
      ballot: {
        title: 'Convention Vote Card',
        question: 'On the adoption of the compromise plan presented by the committee:',
        instructions: 'Circle your vote and write one sentence of reasoning. At the real Convention each state cast one vote. Here every delegate votes, so the room can see how close it was.',
        options: ['Aye', 'Nay', 'Abstain'],
        names: true
      },
      rubric: [
        { name: 'Knows the question on the floor', top: 'Can state the disagreement in one sentence without reading the card.' },
        { name: 'Represents the state, not the self', top: 'Argues the assigned position even when it differs from their own opinion.' },
        { name: 'Prepared evidence', top: 'Uses a specific comparison or fact from the case file, not just a preference.' },
        { name: 'Works toward a compromise', top: 'Names something they could give up, not only what they must have.' },
        { name: 'Civil tone', top: 'Disagrees with the argument and never with the person making it.' }
      ]
    },

    /* The three templates below (H09 part 1, 2026-12-06) follow the same house
       rules. The bill is fictional and not about any party's agenda; the
       election is between two fictional parties in a fictional country; the
       court case is a real decided case whose roles are jobs (counsel, justice,
       clerk), and the holding is revealed only in the last agenda cue. */
    supreme_court_tinker: {
      label: 'Supreme Court Case: Tinker v. Des Moines',
      title: 'Supreme Court: Tinker v. Des Moines Independent Community School District',
      roles: [
        { role: 'Chief Justice', position: 'Presides over the Court. Votes like every other Justice.', copies: 1, points: ['Read the question presented before argument begins', 'Keep each side to its time and call on Justices with questions', 'Lead the conference: you speak first, then each Justice in turn'], caseFile: TINKER_FACTS + ' You preside. Open the session by reading the question presented aloud: did the school district violate the students\' First Amendment right to free speech when it suspended them for wearing black armbands? Keep each side to its time. In conference you speak first, then each Justice speaks once before anyone speaks twice, and only the Justices are in the room. Your vote counts once, the same as every other Justice.', ballot: true },
        { role: 'Associate Justice', position: 'One of the Court\'s nine. Hears both sides, then votes.', copies: 8, points: ['Write one question for each side before argument begins', 'Interrupt counsel with a question, as real Justices do', 'In conference, name the one fact or rule that decides it for you'], caseFile: TINKER_FACTS + ' You are one of the nine Justices. You decide the case from the facts above, the words of the First Amendment, and what counsel argue in the room. The First Amendment says, in part, that "Congress shall make no law ... abridging the freedom of speech." Through the Fourteenth Amendment, it limits state and local governments too, including public schools. Your job is to decide where a public school\'s power to keep order ends and a student\'s right to speak begins. Write one question for each side before argument starts, and ask it.', ballot: true },
        { role: 'Counsel for the Students', position: 'Argues the school violated the students\' right to free speech.', copies: 2, points: ['Open with the question and your answer in one sentence', 'Show the armbands were silent and caused no disruption', 'Point out the school allowed other symbols but banned this one'], caseFile: TINKER_FACTS + ' You represent the students. Your case: wearing a black armband is a form of speech, and the First Amendment protects it. The armbands were quiet and passive. The students did not shout, march, or skip class, and the school had no evidence that anyone\'s classwork was interrupted. A few students made hostile remarks, but there were no threats or acts of violence. The school allowed students to wear other symbols, including political campaign buttons, and banned only this one, because of the message it carried. Be ready for a Justice to ask: if a school must wait for a disruption, how is it supposed to keep order?' },
        { role: 'Counsel for the School District', position: 'Argues the school acted within its power to keep order.', copies: 2, points: ['Open with the question and your answer in one sentence', 'Explain why school officials must be able to act before trouble starts', 'Point out that the trial court agreed with the district'], caseFile: TINKER_FACTS + ' You represent the school district. Your case: school officials are responsible for an orderly place to learn, and they must be able to act before trouble starts, not only after. The war was a deeply divisive subject in 1965, and a former student of one of the high schools had been killed in Vietnam. Officials expected that armbands about the war could lead to arguments, distraction, and even fights in the halls. The rule was announced before the armbands were worn, and it applied to every student who wore an armband. The federal trial court agreed that the rule was reasonable. Be ready for a Justice to ask: what actually happened at school that disrupted classes?' },
        { role: 'Law Clerk', position: 'Neutral. Briefs the Justices on both sides before argument.', copies: 2, points: ['Summarize each side\'s best argument in two sentences', 'Explain how the lower courts ruled', 'Answer factual questions without saying which side should win'], caseFile: TINKER_FACTS + ' You are a law clerk. Real clerks help the Justices prepare, but they do not decide the case and they do not sit in conference. Before argument, give the Justices a short, fair briefing: each side\'s best argument in two sentences, and what the lower courts did. The federal trial court dismissed the students\' case and found the rule reasonable. The court of appeals heard it with all of its judges, split evenly, and so left that ruling in place. If a Justice asks what you think, say it is the Court\'s decision to make.' },
        { role: 'Court Reporter', position: 'Neutral. Keeps the record and reads back the vote.', copies: 1, points: ['Write down the main point each counsel makes', 'Record each Justice\'s question in a few words', 'Count the votes and read the result back to the Court'], caseFile: 'You keep the record of the argument. Write down the main point each counsel makes and, in a few words, every question a Justice asks. When the Justices have voted, collect the vote cards, count them out loud, and read back the result as a number, such as "five to four." You do not argue and you do not vote.' }
      ],
      agenda: [
        { name: 'The Court is called to order', minutes: 3, cue: 'Chief Justice reads the question presented aloud. Counsel sit at their tables; Justices sit in a row at the front.' },
        { name: 'Law clerks brief the Justices', minutes: 6, cue: 'Two sentences per side, then how the lower courts ruled. Clerks do not say who should win.' },
        { name: 'Argument for the students', minutes: 8, cue: 'Counsel speak to the Justices, not the room. Justices may interrupt with questions at any time.' },
        { name: 'Argument for the school district', minutes: 8, cue: 'Same rules. Ask the Justices to save their strongest question for this side too.' },
        { name: 'Conference', minutes: 10, cue: 'Only the Justices talk. The Chief Justice speaks first, then each Justice once. Vote cards are filled in and collected.' },
        { name: 'Decision, and what really happened', minutes: 10, cue: 'Announce the room\'s result. Then reveal the real one: on February 24, 1969 the Court ruled 7 to 2 for the students. Students and teachers do not "shed their constitutional rights to freedom of speech or expression at the schoolhouse gate." A school may limit student speech if it can reasonably expect the speech to materially and substantially interfere with the work and discipline of the school. Justices Black and Harlan dissented.' }
      ],
      ballot: {
        title: 'Justice\'s Vote',
        question: 'Did the school violate the students\' First Amendment rights by punishing them for wearing armbands?',
        instructions: 'Circle one, then write the one fact or rule that decided it for you.',
        options: ['Yes, their rights were violated', 'No, the school acted within its power'],
        names: true
      },
      rubric: [
        { name: 'Knows the facts of the case', top: 'States what the students did and what the school did without reading the case file.' },
        { name: 'Uses the rule', top: 'Connects the argument to the words of the First Amendment or to a test a court could apply.' },
        { name: 'Answers the question asked', top: 'Responds to a Justice\'s actual question instead of repeating the opening.' },
        { name: 'Represents the side, not the self', top: 'Argues the assigned side even when it differs from their own opinion.' },
        { name: 'Civil tone', top: 'Disagrees with the argument and never with the person making it.' }
      ]
    },

    bill_to_law: {
      label: 'How a Bill Becomes a Law',
      title: 'How a Bill Becomes a Law: H.R. 101, the School Garden Grant Act',
      roles: [
        { role: 'Bill Sponsor (House)', position: 'The Representative who introduced the bill.', copies: 1, points: ['Introduce H.R. 101 and explain it in one minute', 'Answer questions at the committee hearing', 'Ask your fellow Representatives for a yes vote'], caseFile: GARDEN_BILL + ' You are the Representative who wrote and introduced H.R. 101. Only a member of Congress can introduce a bill, and you did it in the House, so the House acts on it first. Explain what the bill does in one minute, without reading this card. Expect hard questions about cost and about who waters the gardens in July. Decide in advance which amendment you could accept and which would make you vote against your own bill.', ballot: true },
        { role: 'House Committee Chair', position: 'Runs the House committee hearing and markup.', copies: 1, points: ['Hold the hearing: call the sponsor, then take questions', 'Run the markup: members move amendments, the committee votes', 'Report the bill to the full House, or let it stop here'], caseFile: GARDEN_BILL + ' You chair the House committee the bill was sent to. Most bills that are introduced never get past a committee, and you are the reason why: you decide whether the bill gets a hearing at all. Today it does. Run the hearing (the sponsor speaks, members ask questions), then the markup, where members propose changes to the wording and the committee votes on each one. Finish by asking the committee whether to report the bill to the full House.', ballot: true },
        { role: 'Representative', position: 'A member of the House. One vote, in the House only.', copies: 9, points: ['Ask the sponsor one question at the hearing', 'Propose or support one change to the wording', 'Vote on the bill when it reaches the House floor'], caseFile: GARDEN_BILL + ' You are a member of the House of Representatives. Decide how you will vote from the arguments, not from who is speaking. Supporters say gardens teach science, nutrition, and patience, and give students fresh food. People with doubts ask whether $10 million should go to gardens instead of other needs, and who will care for a garden over the summer. A majority of the House must vote yes for the bill to go on to the Senate.', ballot: true },
        { role: 'Senate Committee Chair', position: 'Runs the Senate committee that receives the bill.', copies: 1, points: ['Hold a short Senate hearing on the House-passed bill', 'Offer the Senate\'s amendment: a summer care plan', 'Serve on the conference committee if the texts differ'], caseFile: GARDEN_BILL + ' You chair the Senate committee that receives the bill after the House passes it. The Senate does not have to accept the House\'s wording. Your committee wants one change: every school that receives a grant must file a plan for who cares for the garden over the summer. If the Senate passes the bill with that change, the two chambers have passed different texts, and a conference committee from both chambers must agree on one version. Both chambers must then pass exactly the same text before it can go to the President.', ballot: true },
        { role: 'Senator', position: 'A member of the Senate. One vote, in the Senate only.', copies: 8, points: ['Listen to the House sponsor explain the bill', 'Decide whether to support the summer care plan amendment', 'Vote on the bill when it reaches the Senate floor'], caseFile: GARDEN_BILL + ' You are a Senator. The House has already passed this bill, but the Senate gives it a fresh look and a separate vote. Your committee chair wants to add a summer care plan. Decide whether that change makes the bill better or just makes it slower. A majority of the Senate must vote yes for the bill to pass the Senate.', ballot: true },
        { role: 'President', position: 'Signs or vetoes the bill once both chambers pass the same text.', copies: 1, points: ['Listen to the debate in both chambers without speaking', 'Sign the bill, or veto it and give your reasons in writing', 'Explain to the class what happens if you do neither'], caseFile: GARDEN_BILL + ' You are the President. You do not vote in either chamber, but nothing becomes law without passing through you. When both chambers have passed the same text, you have three choices. You can sign it, and it becomes law. You can veto it and send it back to the House with your reasons; Congress can then override you, but only with a two-thirds vote in each chamber (here, 8 of the 11 House members and 6 of the 9 Senators if everyone votes). Or you can do nothing: if Congress is in session, the bill becomes law without your signature after 10 days, not counting Sundays.' }
      ],
      agenda: [
        { name: 'The bill is introduced', minutes: 4, cue: 'The sponsor introduces H.R. 101 in the House, and it is sent to a committee. Point out that most bills stop at this next step.' },
        { name: 'House committee hearing and markup', minutes: 9, cue: 'Chair runs a hearing, then the markup. Each amendment is moved, seconded, and voted on by the committee.' },
        { name: 'House debate and vote', minutes: 9, cue: 'One minute per speaker, alternating for and against. Representatives vote; a majority passes it to the Senate.' },
        { name: 'Senate committee and Senate vote', minutes: 10, cue: 'The Senate committee adds the summer care plan. Senators debate briefly and vote on the bill as amended.' },
        { name: 'Conference: one text for both chambers', minutes: 7, cue: 'Sponsor, House chair, Senate chair, and two Senators agree on one text. Each chamber\'s conferees vote as a group: a majority of the 2 House members and a majority of the 3 Senate members must agree. Both chambers then pass that exact text.' },
        { name: 'The President acts, and debrief', minutes: 8, cue: 'Sign, veto, or wait. If it is vetoed, each chamber votes on an override by show of hands: two-thirds of each is needed.' }
      ],
      ballot: {
        title: 'Roll-Call Vote Card',
        question: 'On passage of H.R. 101, the School Garden Grant Act:',
        instructions: 'Use this card for your own chamber\'s vote. Circle your vote and write one sentence of reasoning. A roll-call vote is public, so put your name on it.',
        options: ['Yea', 'Nay', 'Present'],
        names: true
      },
      rubric: [
        { name: 'Knows the steps', top: 'Can name where the bill is right now and what has to happen next.' },
        { name: 'Knows the bill', top: 'Can say what H.R. 101 actually does without reading the card.' },
        { name: 'Prepared evidence', top: 'Gives a reason from the case file or from school life, not just a preference.' },
        { name: 'Follows the rules of debate', top: 'Waits to be recognized, keeps to the time, and speaks to the chair.' },
        { name: 'Civil tone', top: 'Disagrees with the argument and never with the person making it.' }
      ]
    },

    presidential_election: {
      label: 'Presidential Election (Electoral College)',
      title: 'Presidential Election: Harbor Party vs. Prairie Party',
      roles: [
        { role: 'Candidate, Harbor Party', position: 'Running for President. Needs 8 electoral votes to win.', copies: 1, points: ['Give a two-minute speech on your three plans', 'Visit each state table and listen to what its voters want', 'Decide which states to spend your time on, and say why'], caseFile: ELECTION_RULES + ' You are the Harbor Party\'s candidate. Your party\'s plans: build a new ferry line between the coastal towns, train workers for jobs at the port, and fix the old sea wall before the next big storm. You have only so much time for campaign stops, and each state is worth a different number of electoral votes. Remember that winning a state by one vote is worth exactly as much as winning it by every vote.' },
        { role: 'Candidate, Prairie Party', position: 'Running for President. Needs 8 electoral votes to win.', copies: 1, points: ['Give a two-minute speech on your three plans', 'Visit each state table and listen to what its voters want', 'Decide which states to spend your time on, and say why'], caseFile: ELECTION_RULES + ' You are the Prairie Party\'s candidate. Your party\'s plans: repave the farm-to-market roads, protect the river that farms draw water from, and open health clinics in small towns. You have only so much time for campaign stops, and each state is worth a different number of electoral votes. Remember that winning a state by one vote is worth exactly as much as winning it by every vote.' },
        { role: 'Campaign Manager, Harbor Party', position: 'Plans the Harbor Party\'s campaign. Does not vote.', copies: 1, points: ['Work out which states your candidate can win', 'Send your candidate where a few votes could flip a state', 'Keep a running count of where the votes are likely to go'], caseFile: ELECTION_RULES + ' You run the Harbor Party\'s campaign. Your job is arithmetic and strategy, not speeches. The Large State has the most voters and the most electoral votes, but a candidate can lose it and still win the election. Work out every combination of states that adds up to 8 electoral votes, and tell your candidate where to spend the next campaign stop.' },
        { role: 'Campaign Manager, Prairie Party', position: 'Plans the Prairie Party\'s campaign. Does not vote.', copies: 1, points: ['Work out which states your candidate can win', 'Send your candidate where a few votes could flip a state', 'Keep a running count of where the votes are likely to go'], caseFile: ELECTION_RULES + ' You run the Prairie Party\'s campaign. Your job is arithmetic and strategy, not speeches. The Large State has the most voters and the most electoral votes, but a candidate can lose it and still win the election. Work out every combination of states that adds up to 8 electoral votes, and tell your candidate where to spend the next campaign stop.' },
        { role: 'Large State Delegation', position: 'Counts the Large State\'s ballots and casts its 7 electoral votes.', copies: 1, points: ['Collect the ballots from the Large State\'s 5 voters', 'Count them out loud with a campaign manager watching', 'Announce which candidate gets all 7 electoral votes'], caseFile: ELECTION_RULES + ' You speak for the Large State, which has 5 voters and 7 electoral votes. Collect your state\'s ballots, count them out loud, and write the count on the board. The candidate with more votes in your state receives all 7 electoral votes. With 5 voters and two candidates your state cannot tie, so you do not vote.' },
        { role: 'Medium State Delegation', position: 'Counts the Medium State\'s ballots and casts its 5 electoral votes.', copies: 1, points: ['Collect the ballots from the Medium State\'s 4 voters', 'Count them out loud with a campaign manager watching', 'Announce which candidate gets all 5 electoral votes'], caseFile: ELECTION_RULES + ' You speak for the Medium State, which has 4 voters and 5 electoral votes. Collect your state\'s ballots, count them out loud, and write the count on the board. The candidate with more votes in your state receives all 5 electoral votes. With 4 voters a tie can happen; if it does, you cast the deciding vote, and you say which argument decided it. You do not vote otherwise.' },
        { role: 'Small State Delegation', position: 'Counts the Small State\'s ballots and casts its 3 electoral votes.', copies: 1, points: ['Collect the ballots from the Small State\'s 3 voters', 'Count them out loud with a campaign manager watching', 'Announce which candidate gets all 3 electoral votes'], caseFile: ELECTION_RULES + ' You speak for the Small State, which has 3 voters and 3 electoral votes. Collect your state\'s ballots, count them out loud, and write the count on the board. The candidate with more votes in your state receives all 3 electoral votes. Notice that your state is the smallest bloc in the room. In the real United States every state gets at least 3 electoral votes, however few people live there, which gives the smallest states a bigger share than their population alone would.' },
        { role: 'Voter, Large State', position: 'Lives in the Large State, home of the big port city.', copies: 5, points: ['Ask a candidate one question about your state', 'Listen to both candidates before you decide', 'Vote by secret ballot and hand it to your state\'s delegation'], caseFile: ELECTION_RULES + ' You live in the Large State. Many people here work at the port or in the city, and the old sea wall flooded two neighborhoods last spring. Some families also farm along the river outside the city. Listen to both candidates, ask one question about something your state needs, and vote for the candidate you think would do the most good. Your ballot is secret.', ballot: true },
        { role: 'Voter, Medium State', position: 'Lives in the Medium State, farm country along the river.', copies: 4, points: ['Ask a candidate one question about your state', 'Listen to both candidates before you decide', 'Vote by secret ballot and hand it to your state\'s delegation'], caseFile: ELECTION_RULES + ' You live in the Medium State. Most towns here are farm towns, the roads are full of potholes, and the nearest clinic can be an hour away. A ferry company also hires people from the river towns. Listen to both candidates, ask one question about something your state needs, and vote for the candidate you think would do the most good. Your ballot is secret.', ballot: true },
        { role: 'Voter, Small State', position: 'Lives in the Small State, a mix of coast and farmland.', copies: 3, points: ['Ask a candidate one question about your state', 'Listen to both candidates before you decide', 'Vote by secret ballot and hand it to your state\'s delegation'], caseFile: ELECTION_RULES + ' You live in the Small State. It has one fishing harbor and a few farm valleys, and with so few voters, candidates often skip it. Your state\'s 3 electoral votes can still decide a close election. Listen to both candidates, ask one question about something your state needs, and vote for the candidate you think would do the most good. Your ballot is secret.', ballot: true }
      ],
      agenda: [
        { name: 'Set up the states', minutes: 4, cue: 'Three state tables, each with its voters and its delegation. Write 7, 5, and 3 electoral votes on the board, and "8 to win."' },
        { name: 'Candidate speeches', minutes: 8, cue: 'Two minutes per candidate, then one question to each from the floor. Managers take notes.' },
        { name: 'Campaign stops', minutes: 12, cue: 'Candidates visit state tables, at most two minutes per stop. Managers decide the route. Ask who skipped a state, and why.' },
        { name: 'Town hall', minutes: 8, cue: 'Voters ask both candidates the same question. Each answers in one minute.' },
        { name: 'Voting and state counts', minutes: 6, cue: 'Secret ballots go to each state\'s delegation. Each delegation counts out loud and writes its count on the board.' },
        { name: 'Electoral count and debrief', minutes: 10, cue: 'Add the popular vote, then the electoral votes. Show that a candidate can win fewer votes and still win: winning the Large State 3 to 2 and the Small State 2 to 1 while losing the Medium State 0 to 4 is 5 of the 12 votes but 10 electoral votes. That has happened in U.S. elections, in 1876, 1888, 2000 and 2016. In 1824 no candidate had a majority of electoral votes, so the House of Representatives chose John Quincy Adams, who had fewer popular votes than Andrew Jackson.' }
      ],
      ballot: {
        title: 'Voter Ballot',
        question: 'For President, I vote for the candidate of the:',
        instructions: 'Circle one. Do not sign your name: a ballot is secret. Fold it and hand it to your own state\'s delegation.',
        options: ['Harbor Party', 'Prairie Party'],
        names: false
      },
      rubric: [
        { name: 'Knows the rules', top: 'Explains why 8 electoral votes win and how a state\'s votes are awarded.' },
        { name: 'Prepared evidence', top: 'Uses a fact from the case file or the board, not just a preference.' },
        { name: 'Listens and responds', top: 'Answers what a voter or candidate actually asked.' },
        { name: 'Stays in role', top: 'Speaks for the assigned party or state for the whole period.' },
        { name: 'Civil tone', top: 'Disagrees with the argument and never with the person making it.' }
      ]
    },

    /* H09 part 2 (2026-12-07): three more, under the same house rules. The
       council's ordinance and the trade talks are made up; the Roman Senate is
       a real debate of 133 BCE whose roles are jobs (consul, tribune, senator,
       veteran, scribe), with what really happened kept to the last agenda cue. */
    city_council: {
      label: 'City Council Meeting',
      title: 'City Council: Ordinance 12, the Maple Street Lot',
      roles: [
        { role: 'Mayor', position: 'Neutral. Runs the meeting and votes only to break a tie.', copies: 1, points: ['Call the meeting to order and read Ordinance 12 aloud', 'Hold every speaker to the time on the agenda', 'Vote only if the council ties, and say why'], caseFile: MAPLE_LOT + ' You are the Mayor, and you run the meeting. In this city the Mayor does not debate and votes only to break a tie. Read Ordinance 12 aloud at the start, keep the speakers list, and hold each resident to two minutes. When a council member moves to fill in the blank in the ordinance, ask for a second, then a show of hands. A tie can happen if a member abstains or is absent. If the final vote ties, you cast the deciding vote and say in one sentence which argument decided it.' },
        { role: 'City Clerk', position: 'Neutral. Keeps the record and calls the roll.', copies: 1, points: ['Write down each speaker\'s main point', 'Record every motion and amendment word for word', 'Call the roll and read back the final count'], caseFile: MAPLE_LOT + ' You are the City Clerk. You do not argue and you do not vote. Write down each speaker\'s main point in a few words, and record every motion exactly as it is made, because the council will argue later about what it said. At the vote, call each council member\'s name in turn, record Yea, Nay or Abstain, and read the count back to the room.' },
        { role: 'Council Member', position: 'Elected to represent a part of the city. One vote.', copies: 5, points: ['Ask the planner or the budget officer one question', 'Move or support an amendment that fills in the blank', 'Cast your vote in public and give one reason'], caseFile: MAPLE_LOT + ' You are one of five elected council members. You decide from what you hear tonight: the planner\'s facts, the budget officer\'s numbers and what residents say in public comment. Before the vote, the blank in Ordinance 12 must be filled in by an amendment, so be ready to move or support one. Remember that a garden, a park and a parking lot each help some people more than others, and that money spent here cannot be spent on something else.', ballot: true },
        { role: 'City Planner', position: 'Neutral expert. Explains what each choice would take.', copies: 1, points: ['Describe the lot and the three choices in two minutes', 'Explain what each choice would need to build and to run', 'Answer factual questions without saying which to pick'], caseFile: MAPLE_LOT + ' You are the City Planner, a neutral expert. Describe the lot in two minutes: about half an acre, empty for six years, two blocks from Maple Elementary and across the street from four small shops. A community garden would take about four months to build, a park and playground about ten months, and a 40-space parking lot about three months. Answer questions with facts. If someone asks which choice is best, say that is the council\'s decision.' },
        { role: 'Budget Officer', position: 'Neutral expert. Explains what each choice would cost.', copies: 1, points: ['Give the cost to build and the yearly cost of each choice', 'Explain what the city has set aside and where any extra would come from', 'Answer questions about money without taking a side'], caseFile: MAPLE_LOT + ' You are the Budget Officer, a neutral expert. Your job is to make the trade-offs plain, not to choose. The city has set aside $150,000 for the lot. Building the park and playground costs more than that, so the council would have to take the rest from another part of the budget or build it in two stages. The parking lot earns money from its meters, about $15,000 a year, which is more than it costs to keep up. Answer every question with a number when you have one.' },
        { role: 'Resident Speaker: Neighbor', position: 'Lives next to the lot. Speaks once in public comment.', copies: 1, points: ['Say what living next to the empty lot is like now', 'Say which choice you want and why', 'Ask the council one question'], caseFile: MAPLE_LOT + ' You have lived next door to the lot for twenty years. Weeds and trash pile up there, and it is dark at night. You would like something green, and you worry about car headlights and noise from a parking lot right outside your windows. Speak for two minutes in public comment.' },
        { role: 'Resident Speaker: Shop Owner', position: 'Runs a shop across the street. Speaks once in public comment.', copies: 1, points: ['Explain what parking means for the shops on Maple Street', 'Say which choice you want and why', 'Ask the council one question'], caseFile: MAPLE_LOT + ' You own a small bakery across the street. Customers tell you they drive past because they cannot find a place to park, and two shops on the block have closed in the last year. A parking lot could bring customers back, though more people walking by on their way to a park or garden could help your shop too. Speak for two minutes in public comment.' },
        { role: 'Resident Speaker: Parent', position: 'Has two children at the nearby school. Speaks once in public comment.', copies: 1, points: ['Explain where children in the neighborhood play now', 'Say which choice you want and why', 'Ask the council one question'], caseFile: MAPLE_LOT + ' You have two children at Maple Elementary, two blocks away. The nearest playground is a mile off, across a busy road, so neighborhood children mostly play on the sidewalk. You also want a safe place to drop your children off, because the street is crowded with cars every morning. Speak for two minutes in public comment.' },
        { role: 'Resident Speaker: Senior', position: 'A retired resident. Speaks once in public comment.', copies: 1, points: ['Explain what the neighborhood needs for older residents', 'Say which choice you want and why', 'Ask the council one question'], caseFile: MAPLE_LOT + ' You are retired and have lived in the neighborhood most of your life. There are few places to sit outside, and some older neighbors no longer drive. A garden plot or a bench in a park would be used every day, but you also know shop owners who are struggling. You ask about yearly costs, because you pay the city taxes that keep up whatever is built. Speak for two minutes in public comment.' },
        { role: 'Resident Speaker: Teenager', position: 'A high school student who lives nearby. Speaks once in public comment.', copies: 1, points: ['Explain what young people in the neighborhood do after school', 'Say which choice you want and why', 'Ask the council one question'], caseFile: MAPLE_LOT + ' You are 15 and live three blocks away. Teenagers in the neighborhood have nowhere to go after school except the shops, where they are not always welcome to hang around. A park with a basketball hoop or a garden that hires students for the summer would give them somewhere to be. Speak for two minutes in public comment.' },
        { role: 'Resident Speaker: Environment Group Member', position: 'Volunteers with a local environment group. Speaks once in public comment.', copies: 1, points: ['Explain what happens to rainwater and summer heat on the block', 'Say which choice you want and why', 'Ask the council one question'], caseFile: MAPLE_LOT + ' You volunteer with a neighborhood environment group. Pavement soaks up summer heat and sends rainwater rushing into the street, which flooded two basements on Maple Street last spring. Soil and trees soak up rain and cool the block. Your group has offered to help run a garden for free. Speak for two minutes in public comment.' }
      ],
      agenda: [
        { name: 'Call to order', minutes: 3, cue: 'The Mayor reads Ordinance 12 aloud, blank and all. The Clerk notes who is present.' },
        { name: 'Staff reports', minutes: 7, cue: 'The planner, then the budget officer, two minutes each, then factual questions from the council only.' },
        { name: 'Public comment', minutes: 14, cue: 'Six residents, two minutes each. Council members listen and write down one point from each.' },
        { name: 'Council discussion and amendment', minutes: 10, cue: 'A member moves to fill in the blank, another seconds it, and the council debates. Vote on the amendment by show of hands.' },
        { name: 'Roll-call vote', minutes: 5, cue: 'The Clerk calls each name. Members say Yea, Nay or Abstain aloud and hand in their vote cards.' },
        { name: 'Debrief', minutes: 8, cue: 'Ask who on the block gains from the decision and who gives something up. Then ask what a resident who disagrees could do next: speak again, write to the council, or vote in the next city election.' }
      ],
      ballot: {
        title: 'Council Vote Card',
        question: 'On adoption of Ordinance 12, with the blank filled in by amendment, setting the use of the Maple Street lot:',
        instructions: 'Write the use the amended ordinance names, circle your vote, and give one sentence of reasoning. A council vote is public, so put your name on it.',
        options: ['Yea', 'Nay', 'Abstain'],
        names: true
      },
      rubric: [
        { name: 'Knows the choices', top: 'Can state what each use would cost and who it would serve without reading the card.' },
        { name: 'Prepared evidence', top: 'Uses a number or fact from the staff reports or a resident\'s story.' },
        { name: 'Listens to residents', top: 'Refers to something a resident actually said and answers it.' },
        { name: 'Follows meeting rules', top: 'Waits to be recognized, moves and seconds properly, and keeps to time.' },
        { name: 'Civil tone', top: 'Disagrees with the argument and never with the person making it.' }
      ]
    },

    roman_senate: {
      label: 'Roman Senate, 133 BCE',
      title: 'Roman Senate, 133 BCE: Should Public Land Go to Poor Citizens and Veterans?',
      roles: [
        { role: 'Consul', position: 'Presides over the Senate. Puts the question and asks for opinions.', copies: 1, points: ['Read the question to the Senate before anyone speaks', 'Ask senators for their opinions, the senior senators first', 'Call the division and announce which side is larger'], caseFile: ROME_LAND + ' You are one of the two consuls elected for this year, and today you preside. Consuls called the Senate together, put a question to it and asked senators for their opinions, the most senior first. Read the question aloud: should public land go to poor citizens and discharged soldiers? Then call on senators one at a time. When debate is done, call a division: senators walk to the side of the room of the opinion they support, and you announce which side is larger. You keep order and do not argue a side.' },
        { role: 'Tribune of the Plebs', position: 'Elected by the common people. May veto.', copies: 1, points: ['Speak for the common citizens who elected you', 'Ask the senators what will happen to farmers who lost their land', 'Decide, after the division, whether to use your veto, and say why'], caseFile: ROME_LAND + ' You are a tribune of the plebs, one of ten officials elected each year by the common people to protect them. A tribune could not be harmed while in office, and could stop an act of another official, or a decree of the Senate, by saying one word: veto, "I forbid." Your power comes from the people, not from the Senate. Listen to both sides. After the division, decide whether to use your veto against what the Senate advised, and explain your choice to the room in one minute.' },
        { role: 'Senator Who Owns Large Estates', position: 'A wealthy senator whose family has farmed public land for generations.', copies: 5, points: ['Explain what your family has built on the land it holds', 'Warn what a land law could do to order in the Republic', 'Say what you could accept, if anything'], caseFile: ROME_LAND + ' You are a senator, and your family has worked a large stretch of public land for three generations. You have built farmhouses, planted vineyards and olive groves, and buried your ancestors there; some of the land was part of your daughters\' dowries. To you, taking it now is unfair, whatever an old law said. You also worry that a tribune who goes over the Senate\'s head to the people could make himself too powerful. Decide what you could accept, such as payment for buildings or a limit only on land taken in the future.', ballot: true },
        { role: 'Senator Open to Reform', position: 'A senator who thinks the land problem has to be fixed.', copies: 4, points: ['Explain why Rome needs small farmers', 'Point to the old limit on public land that was never enforced', 'Offer a plan the estate owners could accept'], caseFile: ROME_LAND + ' You are a senator, and you think Rome is in trouble. The legions are drawn from citizens who own property, and as small farms disappear there are fewer men who can serve. An old limit of 500 iugera (about 310 acres) of public land per holder has been ignored for years. You think enforcing it and giving the extra land to poor citizens in small farms would make Rome stronger. You also know your fellow senators hold much of that land, so come with a plan they might accept, such as letting holders keep some land as their own forever.', ballot: true },
        { role: 'Veteran', position: 'A citizen who served in the legions. May speak once if the Consul allows.', copies: 2, points: ['Tell the Senate what happened to your farm while you served', 'Say what a small farm would mean for your family', 'Answer one question from a senator'], caseFile: ROME_LAND + ' You served in the legions for years, far from Italy. While you were away, your family could not keep up the farm, and a rich neighbor bought it, or simply took it over. Now you live in Rome with no land and no steady work. In the real Senate only senators and officials spoke; here, as a teaching device, the Consul may invite you to address the house once. Say plainly what happened to you and what you are asking for.' },
        { role: 'Scribe', position: 'Neutral. Records each opinion and counts the division.', copies: 1, points: ['Write down each senator\'s opinion in a few words', 'Count each side of the division', 'Read the count back to the Consul'], caseFile: 'You are the Senate\'s scribe. You do not speak in debate and you do not vote. Write down each senator\'s opinion in a few words, in the order the Consul asks for them. At the division, count the senators standing on each side of the room and hand the numbers to the Consul. If the Tribune uses the veto, record that too.' }
      ],
      agenda: [
        { name: 'The Consul puts the question', minutes: 3, cue: 'The Consul reads the question aloud. Senators sit on benches along two sides of the room; the Tribune sits by the door, where tribunes once had their bench.' },
        { name: 'Opinions, senior senators first', minutes: 10, cue: 'The Consul calls on senators one at a time, one minute each. Each states an opinion and one reason.' },
        { name: 'The Tribune and the veterans speak', minutes: 7, cue: 'The Tribune speaks for the plebs, then the Consul invites each veteran to speak once. Point out that in the real Senate, ordinary citizens did not speak.' },
        { name: 'Open debate', minutes: 10, cue: 'Senators answer one another. Push each side to say what it could accept.' },
        { name: 'The division', minutes: 5, cue: 'Aye on one side of the room, Nay on the other. Senators walk to their side; the Scribe counts. Then the Tribune may veto.' },
        { name: 'What really happened, and debrief', minutes: 10, cue: 'In 133 BCE the tribune Tiberius Gracchus took his land law to the assembly of the plebs instead of the Senate. Another tribune vetoed it, and the assembly voted that tribune out of office; the law passed and a commission began dividing land. Later that year a crowd of senators and their supporters attacked Tiberius and his followers, and he was killed. Ask: what happens to a republic when a quarrel is settled by force?' }
      ],
      ballot: {
        title: 'Senator\'s Vote: The Division',
        question: 'Should public land be given to poor citizens and discharged soldiers?',
        instructions: 'The Senate did not vote by secret ballot. It voted by division: senators walked to one side of the room or the other, so everyone could see. Circle your side, write one reason, and walk to that side when the Consul calls the division.',
        options: ['Aye', 'Nay'],
        names: true
      },
      rubric: [
        { name: 'Knows the problem', top: 'Explains why small farmers lost their land without reading the case file.' },
        { name: 'Represents the role, not the self', top: 'Argues the assigned position even when it differs from their own opinion.' },
        { name: 'Prepared evidence', top: 'Uses a fact from the case file, such as the 500-iugera limit or the army\'s need for farmers.' },
        { name: 'Looks for a way through', top: 'Names something the other side could accept instead of only what they want.' },
        { name: 'Civil tone', top: 'Disagrees with the argument and never with the person making it.' }
      ]
    },

    trade_negotiation: {
      label: 'Trade Negotiation',
      title: 'Trade Negotiation: Aurelia, Brightmoor and Cardona',
      roles: [
        { role: 'Mediator', position: 'Neutral. Runs the talks and helps the sides find an agreement.', copies: 1, points: ['Open the talks, then explain the four key words after the opening statements', 'Ask each delegation what it most needs', 'Write the points everyone agrees on where the room can see them'], caseFile: TRADE_BASICS + ' You are the Mediator, from no country at the table. You do not take a side and you do not vote. After the opening statements, read the four key words aloud. During the talks, ask each delegation what it most needs, which is often not what it first demands. Write every point the delegations agree on where the room can see it. You know something the delegations do not: their bottom lines overlap, so an agreement is possible if each side gives something up.' },
        { role: 'Aurelia Negotiator', position: 'Represents Aurelia, a country that sells grain.', copies: 3, points: ['Get Brightmoor to cut its tariff on grain', 'Decide how far Aurelia will cut its own tariff on machines', 'Never accept a deal below your bottom line'], caseFile: TRADE_BASICS + ' You represent Aurelia. Aurelia has wide, flat farmland and grows more grain than it can eat; it buys most of its machines. Right now Brightmoor charges a 40% tariff on Aurelian grain, and Aurelia charges a 30% tariff on Brightmoor machines. Your goal: Brightmoor\'s grain tariff at 10% or lower. Your bottom line: you will not accept any deal that leaves Brightmoor\'s grain tariff above 20%. To get there, you may cut Aurelia\'s machine tariff, but not below 10%. You would also like Cardona to lower its 20% grain tariff.', ballot: true },
        { role: 'Brightmoor Negotiator', position: 'Represents Brightmoor, a country that sells machines.', copies: 3, points: ['Get Aurelia to cut its tariff on machines', 'Decide how far Brightmoor will cut its own tariff on grain', 'Never accept a deal below your bottom line'], caseFile: TRADE_BASICS + ' You represent Brightmoor. Brightmoor has factories and trained workers and builds more machines than it uses; it buys much of its food. Right now Aurelia charges a 30% tariff on Brightmoor machines, and Brightmoor charges a 40% tariff on Aurelian grain. Your goal: Aurelia\'s machine tariff at 5% or lower. Your bottom line: you will not accept any deal that leaves Aurelia\'s machine tariff above 15%. To get there, you may cut Brightmoor\'s grain tariff, but not below 15%. You would also like Cardona to drop its 20% machine tariff.', ballot: true },
        { role: 'Cardona Negotiator', position: 'Represents Cardona, a small country that buys both grain and machines.', copies: 3, points: ['Lower prices for Cardona\'s families without ruining its farmers', 'Offer a quota instead of a high tariff on grain', 'Never accept a deal below your bottom line'], caseFile: TRADE_BASICS + ' You represent Cardona, a small country with a few thousand farm families and no machine factories. Cardona buys grain from Aurelia and machines from Brightmoor, and charges a 20% tariff on both. Both big countries want to sell to you, which is your strength. Your goal: cheaper machines and cheaper bread for Cardona\'s families. Your bottom line: you will not accept any deal that cuts Cardona\'s grain tariff below 10%, because your farmers could not compete with Aurelia\'s grain. You can drop the machine tariff to 0%, since Cardona builds none. You could also offer a quota instead: only a set amount of Aurelian grain may come in each year, and none above it.', ballot: true },
        { role: 'Aurelia Lobbyist', position: 'Speaks for Aurelia\'s small machine workshops. Does not vote.', copies: 1, points: ['Tell Aurelia\'s negotiators what cheaper imported machines would do to your workshops', 'Push to keep Aurelia\'s machine tariff at 20% or more', 'Give one fact about the jobs at stake'], caseFile: TRADE_BASICS + ' You speak for Aurelia\'s small machine workshops, which employ about 2,000 people. Brightmoor\'s machines are cheaper and better, and the 30% tariff is the only thing that keeps your workshops in business. You want Aurelia\'s negotiators to keep that tariff at 20% or more. You only advise: your negotiators may not agree with you. You can talk to your own delegation at any time, and you get one minute in the opening statements. You do not vote.' },
        { role: 'Brightmoor Lobbyist', position: 'Speaks for Brightmoor\'s grain farmers. Does not vote.', copies: 1, points: ['Tell Brightmoor\'s negotiators what cheaper imported grain would do to your farms', 'Push to keep Brightmoor\'s grain tariff at 25% or more', 'Give one fact about the farms at stake'], caseFile: TRADE_BASICS + ' You speak for Brightmoor\'s grain farmers. Brightmoor\'s hilly land grows grain slowly and at a high cost, and the 40% tariff on Aurelian grain is what keeps about 5,000 farm families on their land. You want Brightmoor\'s negotiators to keep that tariff at 25% or more. You only advise: your negotiators may not agree with you. You can talk to your own delegation at any time, and you get one minute in the opening statements. You do not vote.' },
        { role: 'Cardona Lobbyist', position: 'Speaks for Cardona\'s grain farmers. Does not vote.', copies: 1, points: ['Tell Cardona\'s negotiators what cheaper Aurelian grain would do to your farms', 'Push for a quota rather than a big tariff cut', 'Give one fact about the farms at stake'], caseFile: TRADE_BASICS + ' You speak for Cardona\'s grain farmers. Their farms are small and their grain costs more to grow than Aurelia\'s. If the grain tariff falls too far, many will have to sell their land. You would rather see a quota, which lets in a fixed amount of cheap grain and no more, than a large tariff cut. You only advise: your negotiators may not agree with you. You can talk to your own delegation at any time, and you get one minute in the opening statements. You do not vote.' },
        { role: 'Consumer Advocate', position: 'Speaks for shoppers in all three countries. Does not vote.', copies: 1, points: ['Explain what tariffs do to the prices families pay', 'Push every delegation to cut tariffs', 'Ask who gains and who pays under each proposal'], caseFile: TRADE_BASICS + ' You speak for ordinary shoppers in all three countries. A tariff is paid when a good comes into the country, and that cost is usually passed on in the price, so tariffs usually make imported grain and machines cost more for families. You want every tariff as low as possible. Be fair, though: be ready to answer the lobbyists when they ask what happens to workers who lose their jobs. You get one minute in the opening statements and may speak to any delegation. You do not vote.' },
        { role: 'Trade Recorder', position: 'Neutral. Writes down the agreement word for word.', copies: 1, points: ['Write each proposal as it is made, with its numbers', 'Keep a table of every tariff the delegations agree to', 'Read the final agreement aloud before the vote'], caseFile: TRADE_BASICS + ' You are the Trade Recorder. You do not argue and you do not vote. Keep a table on the board with the four tariffs at the table (Aurelia\'s on machines, Brightmoor\'s on grain, and Cardona\'s on grain and on machines) and change a number only when every delegation agrees to it. Write down any quota with its amount. Before the vote, read the whole agreement aloud, number by number.' }
      ],
      agenda: [
        { name: 'Delegations meet', minutes: 6, cue: 'Each country\'s negotiators and lobbyist sit together and read their case files. The Recorder draws the tariff table on the board.' },
        { name: 'Opening statements', minutes: 10, cue: 'Each delegation has two minutes, then the lobbyists and the Consumer Advocate have one minute each. No offers yet.' },
        { name: 'The mediator explains the key words', minutes: 4, cue: 'Tariff, quota, comparative advantage, trade-off. Ask one student to explain comparative advantage with the grain and machine numbers.' },
        { name: 'Negotiation rounds', minutes: 15, cue: 'Delegations move between tables. Every five minutes, stop and let the Recorder update the table with anything agreed.' },
        { name: 'The agreement is read', minutes: 5, cue: 'The Recorder reads every number aloud. Delegations may ask for one last change only if all three agree.' },
        { name: 'Vote and debrief', minutes: 8, cue: 'Each negotiator votes. A delegation accepts if at least two of its three accept, and the deal holds only if all three delegations accept. Ask: who gained, who gave something up, and was it worth it?' }
      ],
      ballot: {
        title: 'Delegation Vote',
        question: 'Does your delegation accept the trade agreement as the Recorder read it?',
        instructions: 'Write your country, circle one, and give one reason. Your delegation accepts if at least two of its three negotiators circle Accept, and the agreement takes effect only if all three delegations accept.',
        options: ['Accept', 'Reject'],
        names: true
      },
      rubric: [
        { name: 'Uses the key words', top: 'Uses tariff, quota, comparative advantage or trade-off correctly in what they say.' },
        { name: 'Knows the bottom line', top: 'Never agrees to a number past the delegation\'s bottom line, and can explain why.' },
        { name: 'Prepared evidence', top: 'Backs a demand with a fact from the case file, such as a tariff rate or the jobs at stake.' },
        { name: 'Negotiates toward a deal', top: 'Offers something in return instead of only making demands.' },
        { name: 'Civil tone', top: 'Disagrees with the argument and never with the person making it.' }
      ]
    },

    /* Three more Supreme Court simulations (WH12, 2026-12-18), built from one
       shape that copies Tinker's: Chief Justice 1, Associate Justice 8, two
       counsel, two Law Clerks and a Court Reporter (16 seats, 9 votes, 45
       minutes). Real decided cases, roles by job only: no student plays a
       real person, and each holding is revealed only in the last cue. */
    supreme_court_tlo: courtTemplate({
      label: 'Supreme Court Case: New Jersey v. T.L.O.',
      title: 'Supreme Court: New Jersey v. T.L.O.',
      facts: TLO_FACTS,
      question: "did the assistant vice principal's search of the student's purse violate the Fourth Amendment?",
      textRule: "The Fourth Amendment says, in part, \"The right of the people to be secure in their persons, houses, papers, and effects, against unreasonable searches and seizures, shall not be violated.\" Through the Fourteenth Amendment, it limits state and local governments too. Your job is to decide whether it applies to a public school official at all and, if it does, what makes a school search reasonable.",
      sideA: { role: 'Counsel for New Jersey', position: "Argues the search was reasonable and the evidence may be used.", points: ['Open with the question and your answer in one sentence', 'Explain why schools need to act quickly without a warrant', 'Point to the teacher\'s report as the reason for the search'],
        file: " You represent the State of New Jersey. Your case: school officials are responsible for the safety and order of hundreds of students, and they cannot wait for a warrant each time a rule is broken. A teacher reported that the student was smoking, and the report gave the assistant vice principal a good reason to look for cigarettes. A school search should be judged by whether it was reasonable, not by the stricter rules used for police. Be ready for a Justice to ask: where does a school's power to search end, and who decides?" },
      sideB: { role: 'Counsel for the Student', position: "Argues the search of the purse was unreasonable.", points: ['Open with the question and your answer in one sentence', 'Explain why school officials are government officials who must follow the Fourth Amendment', 'Show the search went past what the teacher had seen'],
        file: " You represent the student. Your case: a public school official works for the government, so the Fourth Amendment limits what he may search. A student does not give up all privacy at the schoolhouse door, and a purse holds private things. The teacher saw two students smoking, but the student said she did not smoke, and a pack of cigarettes in a purse does not show who smoked in the restroom. Be ready for a Justice to ask: how is a school supposed to enforce its rules if it needs a warrant for every bag?" },
      clerkLower: "The juvenile court ruled that the search was reasonable and that the student had broken the law. A state appeals court agreed that the search was lawful. The New Jersey Supreme Court disagreed, said the search violated the Fourth Amendment, and threw out what it found.",
      cues: ['Chief Justice reads the question presented aloud. Counsel sit at their tables; Justices sit in a row at the front. Before this period, run the Mock Trial about locker #214 as the warm-up if your class has not done it.', 'Two sentences per side, then how the lower courts ruled. Clerks do not say who should win.', 'Counsel speak to the Justices, not the room. Justices may interrupt with questions at any time.', 'Same rules. Ask the Justices to save their strongest question for this side too.'],
      sideAName: 'New Jersey', sideBName: 'the student',
      decision: "Announce the room's result. Then reveal the real one: on January 15, 1985 the Court ruled 6 to 3 for New Jersey. The Fourth Amendment applies to public school officials, but they need no warrant or probable cause. A search is reasonable if there are reasonable grounds to suspect it will turn up evidence of a broken law or school rule, and the search is not excessive for the student's age and the rule broken. The purse search met that test.",
      ballot: { question: "Did the search of the student's purse violate the Fourth Amendment?", options: ['Yes, it was unreasonable', 'No, it was reasonable'] },
      amendment: 'the words of the Fourth Amendment'
    }),

    supreme_court_brown: courtTemplate({
      label: 'Supreme Court Case: Brown v. Board of Education',
      title: 'Supreme Court: Brown v. Board of Education of Topeka',
      facts: BROWN_FACTS,
      question: "does a state violate the Fourteenth Amendment's guarantee of equal protection when it runs separate public schools for Black and white students?",
      textRule: "The Fourteenth Amendment says, in part, that no state shall \"deny to any person within its jurisdiction the equal protection of the laws.\" Your job is to decide whether a state may keep separate public schools by race if the buildings, buses, courses and teachers are about equal, or whether the separation itself is the problem.",
      sideA: { role: 'Counsel for the Families', position: "Argues separate public schools by race are not equal under the law.", points: ['Open with the question and your answer in one sentence', 'Argue that being kept apart by race harms a child even if the buildings match', 'Tie your argument to the words \"equal protection of the laws\"'],
        file: " You represent the families, as a lawyer, not as any real person. Your case: the Fourteenth Amendment promises every person the equal protection of the laws, and public education is one of the most important things a state provides. Sending children to different schools because of their race tells them that they are not equal, and that harms them whether or not the buildings, buses and books match. Be ready for a Justice to ask: if the schools were truly equal in every way you can measure, what is the harm?" },
      sideB: { role: 'Counsel for the Boards of Education', position: "Argues separate schools that are equal meet the rule of Plessy v. Ferguson.", points: ['Open with the question and your answer in one sentence', 'Explain the rule from the earlier case, Plessy v. Ferguson (1896)', 'Argue that changing a rule this old is a job for the states and elected lawmakers'],
        file: " You represent the school boards, as a lawyer, not as any real person. You are asked to argue the rule from Plessy v. Ferguson, not to say that separation is good. Your case: in 1896 the Court decided in Plessy v. Ferguson that separate facilities for the races were allowed if they were equal. States have long run their own schools. A federal court in Kansas found that the Black and white schools in Topeka were about equal in buildings, transportation, courses and teachers. If the rule is to change, your side says, the states and elected lawmakers should change it. Be ready for a Justice to ask: can a school ever be called equal if children are placed in it because of their race?" },
      clerkLower: "In Kansas, a federal trial court found the schools for Black and white children about equal in buildings, buses, courses and teachers, and ruled for the Board of Education, relying on Plessy v. Ferguson. It also found that segregation harmed Black children, but said Plessy bound it. In South Carolina and Virginia, federal courts ordered the Black schools improved but kept them separate. The families in Kansas, South Carolina and Virginia appealed directly to the Supreme Court. In Delaware, the state courts ordered the children admitted to the white schools, and the school board appealed.",
      cues: ['Chief Justice reads the question presented aloud. Counsel sit at their tables; Justices sit in a row at the front. Remind the room that counsel argue an assigned side and are not stating their own beliefs.', 'Two sentences per side, then how the lower courts ruled. Clerks do not say who should win.', 'Counsel speak to the Justices, not the room. Justices may interrupt with questions at any time.', 'Same rules. Ask the Justices to save their strongest question for this side too.'],
      sideAName: 'the families', sideBName: 'the boards of education',
      decision: "Announce the room's result. Then reveal the real one: on May 17, 1954 the Court ruled 9 to 0 for the families. Chief Justice Warren wrote that education, where a state provides it, is a right that must be made available to all on equal terms, and that \"in the field of public education, the doctrine of 'separate but equal' has no place. Separate educational facilities are inherently unequal.\" Segregated public schools denied the families the equal protection of the laws. A year later the Court told the lower courts to see that schools ended segregation \"with all deliberate speed.\"",
      ballot: { question: "Does a state's use of separate public schools for Black and white students violate the Fourteenth Amendment's equal protection guarantee?", options: ['Yes, it violates it', 'No, it does not'] },
      amendment: 'the words of the Fourteenth Amendment'
    }),

    supreme_court_miranda: courtTemplate({
      label: 'Supreme Court Case: Miranda v. Arizona',
      title: 'Supreme Court: Miranda v. Arizona',
      facts: MIRANDA_FACTS,
      question: "can a statement made during police questioning in custody be used at trial if the person was never told of the right to stay silent and the right to a lawyer?",
      textRule: "The Fifth Amendment says, in part, that no person \"shall be compelled in any criminal case to be a witness against himself.\" The Sixth Amendment gives a person accused of a crime the right to the assistance of a lawyer. Through the Fourteenth Amendment, both limit state governments too. Your job is to decide what these words require of police before they question a person who is in custody.",
      sideA: { role: 'Counsel for Miranda', position: "Argues the statement should not have been used at trial.", points: ['Open with the question and your answer in one sentence', 'Explain why questioning in a closed room can pressure a person to speak', 'Point out that he was never told he could stay silent or have a lawyer'],
        file: " You represent Ernesto Miranda. Your case: the Fifth Amendment says no one can be forced to be a witness against himself. Police questioning in a closed room, with no lawyer and no one else present, puts heavy pressure on a person to talk. Miranda was never told that he could stay silent or that he could have a lawyer, so he could not choose to use those rights. A statement given that way should not be used against him. Be ready for a Justice to ask: nobody hit or threatened him, so what was forced?" },
      sideB: { role: 'Counsel for Arizona', position: "Argues the statement was freely given and may be used.", points: ['Open with the question and your answer in one sentence', 'Explain why police need to question people to solve crimes', 'Point to the line Miranda signed saying he knew his rights'],
        file: " You represent the State of Arizona. Your case: questioning people is one of the main ways police solve serious crimes, and the Constitution has never required police to give a list of warnings first. Nobody threatened or hurt Miranda. He talked for two hours and then signed a written statement, and the paper he signed said he made it voluntarily and with full knowledge of his legal rights. The question for a court is whether the statement was freely given, and your side says this one was. Be ready for a Justice to ask: if he did not know he could stay silent, how was it a free choice?" },
      clerkLower: "At trial the judge allowed the signed statement as evidence, and the jury convicted Miranda. The Arizona Supreme Court upheld the conviction, finding that he had not asked for a lawyer and that his statement was voluntary.",
      cues: ['Chief Justice reads the question presented aloud. Counsel sit at their tables; Justices sit in a row at the front. Say that the facts say only "a serious crime" and the class does not need the details.', 'Two sentences per side, then how the lower courts ruled. Clerks do not say who should win.', 'Counsel speak to the Justices, not the room. Justices may interrupt with questions at any time.', 'Same rules. Ask the Justices to save their strongest question for this side too.'],
      sideAName: 'Miranda', sideBName: 'Arizona',
      decision: "Announce the room's result. Then reveal the real one: on June 13, 1966 the Court ruled 5 to 4 for Miranda. Chief Justice Warren wrote that before police question a person in custody, they must warn the person that he has the right to remain silent, that anything he says can be used against him in court, that he has the right to a lawyer, and that a lawyer will be provided if he cannot afford one. Unless the person is warned and knowingly gives up those rights, what he says cannot be used as evidence against him. Four Justices dissented.",
      ballot: { question: "Can a statement made during police questioning in custody be used at trial if the person was not first told of the right to remain silent and the right to a lawyer?", options: ['Yes, it can be used', 'No, it cannot be used'] },
      amendment: 'the words of the Fifth and Sixth Amendments'
    }),

    senate_confirmation: {
      label: 'Senate Confirmation Hearing',
      title: 'Senate Confirmation Hearing: Judge Morgan Ellery, Third Lakes Circuit',
      roles: [
        { role: 'Committee Chair', position: 'Runs the hearing. Votes like every other member.', copies: 1, points: ['Open the hearing and swear in the Nominee and each witness', 'Give every Senator a turn, and keep each turn to one question and one follow-up', 'Call for the committee vote when the questions are finished'], caseFile: HEARING_FACTS + " You are a Purple Senator and you chair the Judiciary Committee, so you run the room. Open the hearing by reading the nomination aloud. Swear in the Nominee, who promises to tell the truth. Call on each Senator in turn, and keep every turn short so everyone gets one. Ask your question first, then the Ranking Member, then alternate between Purple and Orange Senators. When the questions and the witnesses are done, call for the vote. Your vote counts once, the same as every other member. Being the Chair does not tell you how to vote.", ballot: true },
        { role: 'Ranking Member', position: "The senior Orange Senator on the committee. Votes like everyone else.", copies: 1, points: ['Give a one-minute opening statement', 'Ask the Nominee one question about the record', 'Vote on whether to recommend the Nominee'], caseFile: HEARING_FACTS + " You are the Ranking Member: the most senior committee member from the Orange Party, which is not the Chair's party. You speak right after the Chair and you help the Chair keep the hearing fair. Read the record carefully and ask one question that a thoughtful person on either side would want answered. Your party label does not tell you how to vote. Decide from what you hear.", ballot: true },
        { role: 'Purple Senator', position: 'A member of the committee from the Purple Party. One vote.', copies: 5, points: ['Write one question for the Nominee before the hearing starts', 'Ask a follow-up if the first answer does not answer the question', 'Vote on whether to recommend the Nominee'], caseFile: HEARING_FACTS + " You are a Senator on the Judiciary Committee from the Purple Party. Purple is made up and has no position on this nominee. Your job is to find out whether this person would be a fair judge. Write one question about the record, such as the reversed opinions, the slow rulings, or the 2019 speech. Real nominees usually decline to promise how they would rule in a future case, so ask about how they think, not how they would decide a case that has not been brought.", ballot: true },
        { role: 'Orange Senator', position: 'A member of the committee from the Orange Party. One vote.', copies: 4, points: ['Write one question for the Nominee before the hearing starts', 'Ask a follow-up if the first answer does not answer the question', 'Vote on whether to recommend the Nominee'], caseFile: HEARING_FACTS + " You are a Senator on the Judiciary Committee from the Orange Party. Orange is made up and has no position on this nominee. Your job is to find out whether this person would be a fair judge. Write one question about the record, such as the Tamarack decision, the 11-month wait for rulings, or the sharpness some lawyers describe. Real nominees usually decline to promise how they would rule in a future case, so ask about how they think, not how they would decide a case that has not been brought.", ballot: true },
        { role: 'Nominee', position: 'Judge Morgan Ellery, the nominee. Answers questions. Does not vote.', copies: 1, points: ['Give a two-minute opening statement about your background', 'Answer each Senator\'s question honestly and in your own words', 'Explain what you would say to someone who disagrees with a ruling of yours'], caseFile: HEARING_FACTS + " You are Judge Morgan Ellery, a made-up person. Tell the committee about your 12 years as a trial judge and your 6 years in practice. Be honest about the two concerns: you can say why some cases waited, and what you would do to rule faster, and you can say you hold yourself to a high standard and believe lawyers must be prepared. Real nominees usually decline to promise how they would rule in a future case, because a judge must hear both sides first. You may say so politely and then explain how you would approach it. You do not vote.", ballot: false },
        { role: 'Bar Association Rater', position: 'Witness. Reports how a lawyers\' group rated the Nominee.', copies: 1, points: ['Tell the committee how the group rated the Nominee and why', 'Describe who the group talked to and what they said', 'Answer one question from a Senator'], caseFile: HEARING_FACTS + " You are a witness from the Lakes Bar Association, a made-up group of lawyers. Your committee interviewed 60 lawyers and judges who know Judge Ellery's work. You rate nominees as Well Qualified, Qualified or Not Qualified. You rated Judge Ellery Well Qualified. People praised Judge Ellery's knowledge of the law, fairness to both sides and careful written opinions. Some said rulings come slowly and that Judge Ellery can be impatient with unprepared lawyers. Tell the committee what you found. You do not vote.", ballot: false },
        { role: 'Former Colleague', position: 'Witness. Served beside the Nominee as a trial judge.', copies: 1, points: ['Tell the committee how you know the Nominee', 'Give one story that shows how the Nominee works', 'Answer one question from a Senator'], caseFile: HEARING_FACTS + " You are a witness who served as a trial judge down the hall from Judge Ellery for six years. You speak for yourself, not for any group. In your experience Judge Ellery reads every filing before court, treats both sides the same, and changes a ruling when shown a mistake. You also saw the sharp side: once Judge Ellery stopped a hearing when a lawyer had not read a key document. You think the slow rulings come from writing every opinion in full. Tell the committee what you saw. You do not vote.", ballot: false },
        { role: 'Committee Clerk', position: 'Neutral. Keeps the record and counts the vote.', copies: 1, points: ['Write down each question and the main point of each answer', 'Call the roll for the committee vote', 'Count the votes and read the result back to the committee'], caseFile: "You keep the record of the hearing. Write down each Senator's question in a few words and the main point of each answer. When the Chair calls for the vote, call each committee member's name in turn, collect the vote cards, count them out loud, and read the result back as a number, such as \"seven to four.\" The committee has 11 voting members, so a majority is 6. You do not question the Nominee and you do not vote.", ballot: false }
      ],
      agenda: [
        { name: 'The Chair opens the hearing', minutes: 4, cue: 'Chair reads the nomination aloud and swears in the Nominee. The Ranking Member gives a one-minute opening. Say aloud that Purple and Orange are made-up parties.' },
        { name: "The Nominee's opening statement", minutes: 5, cue: 'Two minutes from the Nominee about their background and record. Senators write down the question they plan to ask.' },
        { name: 'Senators question the Nominee', minutes: 12, cue: 'Each Senator asks one question and one follow-up, about one minute each. The Nominee may politely decline to say how they would rule in a future case, as real nominees do.' },
        { name: 'The witness panel', minutes: 8, cue: 'The Bar Association Rater speaks first, then the Former Colleague, about two minutes each. Senators may ask each witness one question.' },
        { name: 'Committee discussion and vote', minutes: 10, cue: 'Senators speak one at a time and name the fact that moved them. Then everyone fills in a vote card. The Clerk calls the roll, counts the cards aloud and reads the result.' },
        { name: 'What happens next, in the real Senate', minutes: 6, cue: 'In the real Senate, the committee votes at a later meeting, not on the day of the hearing, and any member may ask to hold the vote over for one week. If the committee reports a nominee, the full Senate may then vote, and a majority of the Senators voting must say yes. After that, the President signs the nominee\'s commission. Ask: which answer or witness moved you the most?' }
      ],
      ballot: {
        title: 'Committee Vote',
        question: 'Should the committee recommend Judge Morgan Ellery to the full Senate?',
        instructions: 'Write your name, circle one, and give one reason from the hearing. A majority of the 11 members decides. Purple and Orange are made-up parties, and your party label does not tell you how to vote.',
        options: ['Recommend', 'Do not recommend'],
        names: true
      },
      rubric: [
        { name: 'Knows the record', top: "States facts from the Nominee's record without reading the case file." },
        { name: 'Asks a real question', top: 'Asks something the record raises and follows up when the answer dodges the question.' },
        { name: 'Listens to the answer', top: 'Uses what the Nominee or a witness said in the vote and in the discussion.' },
        { name: 'Represents the role, not the self', top: 'Plays the assigned part fairly even when it differs from their own opinion.' },
        { name: 'Civil tone', top: 'Disagrees with the argument and never with the person making it.' }
      ]
    },

    blank: {
      label: 'Blank / Custom',
      title: 'My Simulation',
      roles: [
        { role: 'New Role', position: '', copies: 1, points: [''], caseFile: '', ballot: true }
      ],
      /* The blank template is an explicit choice, not a migration, so it ships
         a plain generic kit to build on rather than four empty sections. */
      agenda: [
        { name: 'Set up and explain roles', minutes: 5, cue: 'Hand out cards and case files. Give everyone a minute to read their own.' },
        { name: 'Opening statements', minutes: 10, cue: 'Each side or group speaks once, uninterrupted.' },
        { name: 'Open discussion', minutes: 15, cue: 'Keep a speakers list so the same few voices do not take it over.' },
        { name: 'Vote and debrief', minutes: 10, cue: 'Collect the slips, count out loud, then ask what changed anyone\'s mind.' }
      ],
      ballot: {
        title: 'Vote Slip',
        question: 'Write the question being voted on here.',
        instructions: 'Circle one and write one sentence of reasoning.',
        options: ['Yes', 'No', 'Abstain'],
        names: false
      },
      rubric: [
        { name: 'Prepared evidence', top: 'Supports the point with a specific fact instead of a general opinion.' },
        { name: 'Responds to the other side', top: 'Answers the argument that was actually made.' },
        { name: 'Stays in role', top: 'Argues the assigned position for the whole activity.' },
        { name: 'Civil tone', top: 'Disagrees with the argument and never with the person making it.' }
      ]
    }
  };

  /** A template expanded into a fresh v2 document, ids and all. `uid` comes
      from the store so both halves hand out the same kind of id. */
  function build(key, uid) {
    var t = TEMPLATES[key] || TEMPLATES.blank;
    return {
      v: 2,
      title: t.title,
      roles: t.roles.map(function (r) {
        return {
          id: uid(), role: r.role, position: r.position, copies: r.copies || 1,
          students: [], caseFile: r.caseFile || '', ballot: !!r.ballot,
          points: r.points.map(function (text) { return { id: uid(), text: text }; })
        };
      }),
      agenda: t.agenda.map(function (p) {
        return { id: uid(), name: p.name, minutes: p.minutes, cue: p.cue };
      }),
      ballot: {
        title: t.ballot.title, question: t.ballot.question,
        instructions: t.ballot.instructions, options: t.ballot.options.slice(),
        names: !!t.ballot.names, extra: 0
      },
      rubric: {
        levels: DEFAULT_LEVELS.slice(),
        criteria: t.rubric.map(function (c) { return { id: uid(), name: c.name, top: c.top }; })
      },
      reflection: {
        title: 'Simulation Reflection',
        prompts: reflectionPrompts().map(function (text) { return { id: uid(), text: text }; })
      },
      print: { agenda: true, cards: true, caseFiles: true, ballots: true, rubric: true, reflections: true }
    };
  }

  function options() {
    return Object.keys(TEMPLATES).map(function (k) { return { key: k, label: TEMPLATES[k].label }; });
  }

  window.CrcgTemplates = { build: build, options: options, DEFAULT_LEVELS: DEFAULT_LEVELS };
})();
